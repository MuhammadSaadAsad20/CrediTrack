//! Missed-payment Risk. The model is trained by ml/train.py and shipped as ONNX (ADR 0001); Rust runs it and
//! explains each result with exact Shapley values, the same quantity the shap library calls SHAP.

use crate::logic::{Day, LIMIT_ALL_APPS, Loan, Reason, days, debt_cycle, dues, open_lenders};
use anyhow::{Result, anyhow};
use ort::{environment::Environment, session::Session, value::Tensor};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::sync::{LazyLock, Mutex};

const N: usize = 9;
const HORIZON: i64 = 30;
type Facts = [f32; N];

static ONNX: &[u8] = include_bytes!("../model/risk.onnx");
static CARD: &str = include_str!("../model/model.json");

#[derive(Deserialize)]
struct Card {
    background: Vec<Facts>,
    bands: Bands,
}
#[derive(Deserialize)]
struct Bands {
    moderate: f32,
    high: f32,
}

#[derive(Clone, Debug, Serialize)]
pub struct Risk {
    pub percent: i64,
    pub level: &'static str,
    /// Percentage points each fact adds or removes, compared with a typical simulated borrower.
    pub reasons: Vec<Reason>,
    /// That typical borrower's risk, so typical + all the points = percent.
    pub typical: i64,
}

/// The nine facts the model sees; ml/features.py computes the same nine. None when nothing is due within 30 days.
pub fn facts(loans: &[Loan], today: Day) -> Option<Facts> {
    let unpaid = dues(loans);
    let soon: i64 = unpaid.iter().filter(|(_, r)| days(today, r.due) <= HORIZON).map(|(_, r)| r.amount).sum();
    if soon == 0 {
        return None;
    }
    let paid: Vec<bool> = loans.iter().flat_map(|l| &l.repayments).filter_map(|r| r.paid_on.map(|p| p <= r.due)).collect();
    let on_time = paid.iter().filter(|x| **x).count();
    let app_owed: i64 = unpaid.iter().filter(|(l, _)| l.kind == "app").map(|(_, r)| r.amount).sum();
    let first = loans.iter().map(|l| l.taken).min()?;
    let share = |x: i64| (x as f32 / LIMIT_ALL_APPS as f32).min(3.0);
    Some([
        days(unpaid[0].1.due, today).clamp(0, 60) as f32,
        open_lenders(loans) as f32,
        share(app_owed),
        share(soon),
        (on_time + 1) as f32 / (paid.len() + 2) as f32,
        paid.len().min(24) as f32,
        debt_cycle(loans).is_some() as u8 as f32,
        loans.iter().filter(|l| days(l.taken, today) <= 60).count() as f32,
        (days(first, today) / 30).min(36) as f32,
    ])
}

/// Rounds the shares to whole points that still add up to `sum`: whoever rounding hurt most gets the spare point.
fn whole_points(phi: &[f64; N], sum: i64) -> [i64; N] {
    let mut points = phi.map(|x| (x * 100.0).round() as i64);
    let step = (sum - points.iter().sum::<i64>()).signum();
    while points.iter().sum::<i64>() != sum {
        let lost = |i: usize| (phi[i] * 100.0 - points[i] as f64) * step as f64;
        let i = (0..N).max_by(|a, b| lost(*a).total_cmp(&lost(*b))).unwrap_or(0);
        points[i] += step;
    }
    points
}

pub struct Model {
    session: Mutex<Session>,
    card: Card,
    /// The evaluation, shown as is in the admin panel.
    pub about: Value,
}

impl Model {
    pub fn load() -> Result<Self> {
        let card: Card = serde_json::from_str(CARD)?;
        let mut about: Value = serde_json::from_str(CARD)?;
        about.as_object_mut().ok_or_else(|| anyhow!("model.json"))?.remove("background");
        // Telemetry off: nothing about a Borrower or this server leaves it.
        static ENV: LazyLock<Result<Environment, String>> = LazyLock::new(|| ort::init().with_telemetry(false).build().map_err(|e| e.to_string()));
        let env = ENV.as_ref().map_err(|e| anyhow!("{e}"))?;
        let session = Session::builder(env)?.commit_from_memory(ONNX)?;
        Ok(Self { session: Mutex::new(session), card, about })
    }

    /// (typical risk, this Borrower's risk, each fact's share of the difference).
    /// Tries every subset of facts, filling the rest from each background borrower.
    pub fn explain(&self, x: &Facts) -> Result<(f64, f64, [f64; N])> {
        let bg = &self.card.background;
        let mut input = Vec::with_capacity((1 << N) * bg.len() * N);
        for set in 0..1usize << N {
            for b in bg {
                input.extend((0..N).map(|i| if set >> i & 1 == 1 { x[i] } else { b[i] }));
            }
        }
        let x = Tensor::from_array(([(1 << N) * bg.len(), N], input))?;
        let mut session = self.session.lock().map_err(|_| anyhow!("the model stopped working"))?;
        let out = session.run(ort::inputs![x])?;
        // Two columns per row: paid, missed.
        let missed: Vec<f32> = out["probabilities"].try_extract_tensor::<f32>()?.1.iter().skip(1).step_by(2).copied().collect();
        let v: Vec<f64> = missed.chunks(bg.len()).map(|c| c.iter().map(|p| *p as f64).sum::<f64>() / c.len() as f64).collect();
        // How often a set of this size comes just before fact i, over all orders: s! (N-1-s)! / N!
        let fact = |n: usize| (1..=n).product::<usize>() as f64;
        let weight: Vec<f64> = (0..N).map(|s| fact(s) * fact(N - 1 - s) / fact(N)).collect();
        let mut phi = [0.0; N];
        for (i, out) in phi.iter_mut().enumerate() {
            *out = (0..1usize << N).filter(|s| s >> i & 1 == 0).map(|s| weight[s.count_ones() as usize] * (v[s | 1 << i] - v[s])).sum();
        }
        Ok((v[0], v[(1 << N) - 1], phi))
    }

    pub fn assess(&self, loans: &[Loan], today: Day) -> Result<Option<Risk>> {
        let Some(x) = facts(loans, today) else { return Ok(None) };
        let (typical, p, phi) = self.explain(&x)?;
        let level = if p >= self.card.bands.high as f64 {
            "High"
        } else if p >= self.card.bands.moderate as f64 {
            "Moderate"
        } else {
            "Low"
        };
        let paid: usize = loans.iter().flat_map(|l| &l.repayments).filter(|r| r.paid_on.is_some()).count();
        let on_time = loans.iter().flat_map(|l| &l.repayments).filter(|r| r.paid_on.is_some_and(|p| p <= r.due)).count();
        let owed: i64 = loans.iter().filter(|l| l.kind == "app").map(Loan::left).sum();
        let soon: i64 = dues(loans).iter().filter(|(_, r)| days(today, r.due) <= HORIZON).map(|(_, r)| r.amount).sum();
        let words = |i: usize| -> (&'static str, Value) {
            match i {
                0 if x[0] > 0.0 => ("late_days", json!({ "lender": dues(loans)[0].0.lender, "days": days(dues(loans)[0].1.due, today) })),
                0 => ("not_late", json!({})),
                1 => ("lenders_open", json!({ "n": x[1] as i64 })),
                2 => ("app_owed", json!({ "amount": crate::logic::rs(owed) })),
                3 => ("due_soon", json!({ "amount": crate::logic::rs(soon) })),
                4 if paid == 0 => ("no_record", json!({})),
                // A short perfect record can still count against a Borrower: say it is short, not that paying on time is bad.
                4 if on_time == paid && phi[4] > 0.0 => ("thin_record", json!({ "n": paid })),
                4 => ("on_time", json!({ "n": on_time, "of": paid })),
                5 => ("payments_made", json!({ "n": paid })),
                6 if x[6] > 0.0 => ("cycle", json!({})),
                6 => ("no_cycle", json!({})),
                7 => ("new_loans", json!({ "n": x[7] as i64 })),
                _ => ("history", json!({ "n": x[8] as i64 })),
            }
        };
        let percent = ((p * 100.0).round() as i64).clamp(1, 99);
        let typical = (typical * 100.0).round() as i64;
        let points = whole_points(&phi, percent - typical);
        let mut reasons: Vec<Reason> = (0..N).map(|i| (words(i), points[i] as f64)).filter(|(_, pts)| *pts != 0.0).map(|((key, with), points)| Reason { key, points, with }).collect();
        reasons.sort_by(|a, b| b.points.abs().total_cmp(&a.points.abs()));
        // Never claim certainty: the model has only seen simulated borrowers.
        Ok(Some(Risk { percent, level, reasons, typical }))
    }
}
