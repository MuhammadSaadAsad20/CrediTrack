//! Credit rules. Pure functions: no database, no clock. The words follow GLOSSARY.md.

pub use chrono::NaiveDate as Day;
use chrono::{Days, Months};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::HashSet;

/// SECP's rules for digital nano loans, as the press reported them in 2024 and November 2026 (ADR 0005).
/// ml/features.py and ml/simulate.py use the same amounts, so train the model again after changing them.
pub const LIMIT_PER_APP: i64 = 50_000;
pub const LIMIT_ALL_APPS: i64 = 100_000;
pub const MAX_DAYS: i64 = 90;
/// Highest yearly charge in percent, all fees included. The lower one is for a Borrower who repaid this Lender's last loan in time.
pub const RATE_CAP: i64 = 90;
pub const RATE_CAP_REPEAT: i64 = 70;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Repayment {
    #[serde(default)]
    pub id: i64,
    pub due: Day,
    pub amount: i64,
    pub paid_on: Option<Day>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Loan {
    #[serde(default)]
    pub id: i64,
    pub lender: String,
    /// "report" is a Bureau Loan, "self" a Self-added Loan.
    #[serde(default)]
    pub source: String,
    /// "app" counts towards the SECP limits, "bnpl" does not.
    pub kind: String,
    pub borrowed: i64,
    pub taken: Day,
    pub repayments: Vec<Repayment>,
}

impl Loan {
    pub fn left(&self) -> i64 {
        self.repayments.iter().filter(|r| r.paid_on.is_none()).map(|r| r.amount).sum()
    }
    pub fn is_open(&self) -> bool {
        self.repayments.iter().any(|r| r.paid_on.is_none())
    }
}

pub fn days(a: Day, b: Day) -> i64 {
    (b - a).num_days()
}
/// Same day n months later, clamped to the end of a shorter month.
pub fn add_months(d: Day, n: i32) -> Day {
    if n >= 0 { d + Months::new(n as u32) } else { d - Months::new(n.unsigned_abs()) }
}
/// Letters and digits only, so "Rozi Credit", "rozicredit" and "ROZI-CREDIT" are one Lender.
pub fn name_key(s: &str) -> String {
    s.chars().filter(char::is_ascii_alphanumeric).map(|c| c.to_ascii_lowercase()).collect()
}
pub fn rs(n: i64) -> String {
    let d = n.abs().to_string();
    let mut out = String::new();
    for (i, c) in d.chars().enumerate() {
        if i > 0 && (d.len() - i).is_multiple_of(3) {
            out.push(',');
        }
        out.push(c);
    }
    format!("Rs {}{out}", if n < 0 { "-" } else { "" })
}

pub fn open_lenders(loans: &[Loan]) -> usize {
    loans.iter().filter(|l| l.is_open()).map(|l| name_key(&l.lender)).collect::<HashSet<_>>().len()
}
fn app_owed(loans: &[Loan]) -> i64 {
    loans.iter().filter(|l| l.kind == "app").map(Loan::left).sum()
}

/// Every unpaid Repayment with its Loan, most urgent first.
pub fn dues(loans: &[Loan]) -> Vec<(&Loan, &Repayment)> {
    let mut v: Vec<_> = loans.iter().flat_map(|l| l.repayments.iter().filter(|r| r.paid_on.is_none()).map(move |r| (l, r))).collect();
    v.sort_by_key(|(_, r)| r.due);
    v
}
pub fn overdue(loans: &[Loan], today: Day) -> i64 {
    dues(loans).iter().filter(|(_, r)| r.due < today).map(|(_, r)| r.amount).sum()
}

#[derive(Serialize)]
pub struct DebtCycle {
    pub newer: String,
    pub older: String,
    pub taken: Day,
    pub due: Day,
}

/// Debt Cycle: a still-open Loan, big enough to cover it, taken up to 5 days before a Repayment on an
/// older Loan. This is a timing pattern, not proof, so the app words it as "looks like".
pub fn debt_cycle(loans: &[Loan]) -> Option<DebtCycle> {
    for newer in loans.iter().filter(|l| l.is_open()) {
        for older in loans.iter().filter(|o| o.taken < newer.taken) {
            for r in &older.repayments {
                if (0..=5).contains(&days(newer.taken, r.due)) && newer.borrowed >= r.amount {
                    return Some(DebtCycle { newer: newer.lender.clone(), older: older.lender.clone(), taken: newer.taken, due: r.due });
                }
            }
        }
    }
    None
}

/// `key` names the sentence in the app; the other fields fill its blanks. The app holds the English and Urdu.
#[derive(Clone, Debug, Serialize)]
pub struct Reason {
    pub key: &'static str,
    pub points: f64,
    pub with: Value,
}

#[derive(Clone, Debug, Serialize)]
pub struct Health {
    pub score: i64,
    pub band: &'static str,
    pub factors: Vec<Reason>,
}
pub fn band_of(score: i64) -> &'static str {
    match score {
        ..40 => "Weak",
        40..60 => "Fair",
        60..80 => "Good",
        _ => "Strong",
    }
}

/// Credit Health, CrediTrack's own 0-100 measure (ADR 0002). Starts at 100 and takes off points for each thing
/// hurting the Borrower, and stays at Fair or below while a Repayment is late, however good the past record is.
/// The weights are our own judgement, not fitted to repayment data.
pub fn credit_health(loans: &[Loan], today: Day) -> Option<Health> {
    let first = loans.iter().map(|l| l.taken).min()?;
    let mut f = vec![];
    if let Some((l, r)) = dues(loans).first().filter(|(_, r)| r.due < today) {
        let late = days(r.due, today);
        f.push(Reason { key: "late", points: -(10.0 + f64::min(10.0, 0.3 * late as f64)), with: json!({ "lender": l.lender, "days": late }) });
    }
    if let Some(c) = debt_cycle(loans) {
        f.push(Reason { key: "cycle", points: -12.0, with: json!({ "newer": c.newer, "older": c.older }) });
    }
    let lenders = open_lenders(loans);
    if lenders > 1 {
        f.push(Reason { key: "lenders", points: -f64::min(16.0, 4.0 * (lenders - 1) as f64), with: json!({ "n": lenders }) });
    }
    let owed = app_owed(loans);
    if owed > 0 {
        let points = -10.0 * f64::min(1.0, owed as f64 / LIMIT_ALL_APPS as f64);
        f.push(Reason { key: "owed", points, with: json!({ "owed": rs(owed), "limit": rs(LIMIT_ALL_APPS) }) });
    }
    if days(first, today) < 365 {
        f.push(Reason { key: "short", points: -8.0, with: json!({}) });
    }
    let paid: Vec<_> = loans.iter().flat_map(|l| &l.repayments).filter_map(|r| r.paid_on.map(|p| p <= r.due)).collect();
    if !paid.is_empty() {
        let on_time = paid.iter().filter(|x| **x).count();
        let points = -20.0 * (1.0 - on_time as f64 / paid.len() as f64);
        f.push(Reason { key: "record", points: points + 0.0, with: json!({ "n": on_time, "of": paid.len() }) });
    }
    let most = if f.iter().any(|x| x.key == "late") { 59.0 } else { 100.0 };
    let score = (100.0 + f.iter().map(|x| x.points).sum::<f64>()).round().clamp(0.0, most) as i64;
    f.sort_by(|a, b| a.points.total_cmp(&b.points));
    Some(Health { score, band: band_of(score), factors: f })
}

pub fn mark_paid(loans: &[Loan], repayment_id: i64, on: Day) -> Vec<Loan> {
    let mut v = loans.to_vec();
    v.iter_mut().flat_map(|l| &mut l.repayments).filter(|r| r.id == repayment_id).for_each(|r| r.paid_on = Some(on));
    v
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NextStep {
    pub loan_id: i64,
    pub lender: String,
    pub amount: i64,
    pub score: i64,
    pub band: &'static str,
}
/// The most urgent Repayment, and what Credit Health becomes if it is paid today. None when it is neither late nor any help.
pub fn next_step(loans: &[Loan], today: Day) -> Option<NextStep> {
    let (l, r) = *dues(loans).first()?;
    let after = credit_health(&mark_paid(loans, r.id, today), today)?;
    (r.due < today || after.score > credit_health(loans, today)?.score).then(|| NextStep { loan_id: l.id, lender: l.lender.clone(), amount: r.amount, score: after.score, band: after.band })
}

/// The Loans as they stood on an earlier day.
pub fn as_of(loans: &[Loan], day: Day) -> Vec<Loan> {
    let mut v: Vec<Loan> = loans.iter().filter(|l| l.taken <= day).cloned().collect();
    v.iter_mut().flat_map(|l| &mut l.repayments).for_each(|r| r.paid_on = r.paid_on.filter(|p| *p <= day));
    v
}

#[derive(Serialize)]
pub struct Point {
    pub day: Day,
    pub score: Option<i64>,
}
/// Credit Health on this day of each of the last six months, then today.
pub fn health_history(loans: &[Loan], today: Day) -> Vec<Point> {
    (0..6).rev().map(|i| add_months(today, -i)).map(|day| Point { day, score: credit_health(&as_of(loans, day), day).map(|h| h.score) }).collect()
}

#[derive(Serialize)]
pub struct Event {
    pub day: Day,
    /// taken, paid, paid_late or missed
    pub kind: &'static str,
    pub lender: String,
    pub amount: i64,
    pub days: i64,
}
/// The credit history timeline, newest first.
pub fn timeline(loans: &[Loan], today: Day) -> Vec<Event> {
    let mut v = vec![];
    for l in loans {
        let mut add = |day, kind, amount, days| v.push(Event { day, kind, lender: l.lender.clone(), amount, days });
        add(l.taken, "taken", l.borrowed, 0);
        for r in &l.repayments {
            match r.paid_on {
                Some(p) if p > r.due => add(p, "paid_late", r.amount, days(r.due, p)),
                Some(p) => add(p, "paid", r.amount, 0),
                None if r.due < today => add(r.due, "missed", r.amount, days(r.due, today)),
                None => {}
            }
        }
    }
    v.sort_by_key(|e| std::cmp::Reverse(e.day));
    v.truncate(100);
    v
}

pub fn schedule(first: Day, count: u32, each: i64) -> Vec<Repayment> {
    (0..count).map(|i| Repayment { id: 0, due: add_months(first, i as i32), amount: each, paid_on: None }).collect()
}

/// Whether an unpaid Repayment gets a Due Reminder today: 3, 2 and 1 days before, on the day, then daily while late.
pub fn remind_on(due: Day, today: Day) -> bool {
    today >= due - Days::new(3)
}

/// Simple yearly rate in percent: what the fees would come to over a full year.
pub fn yearly_rate(borrowed: i64, extra: i64, days: i64) -> f64 {
    if borrowed <= 0 || days <= 0 { 0.0 } else { extra as f64 / borrowed as f64 * (365.0 / days as f64) * 100.0 }
}

#[derive(Deserialize)]
pub struct Offer {
    pub lender: String,
    pub amount: i64,
    pub days: i64,
    pub fees: i64,
}
#[derive(Serialize)]
pub struct Limit {
    pub after: i64,
    pub max: i64,
    pub ok: bool,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Check {
    pub total: i64,
    pub rate: f64,
    /// SECP's nano-loan rules cover this Lender. If not, the limits below say nothing.
    pub nano: bool,
    pub per_app: Limit,
    pub all_apps: Limit,
    /// The interest and fees asked for, against the most SECP's yearly cap allows.
    pub fees: Limit,
    pub rate_cap: i64,
    /// The most this Lender could still lend within both limits.
    pub safe_amount: i64,
    pub level: &'static str,
    pub reasons: Vec<Reason>,
    pub pay_first: Option<String>,
}

/// Every Repayment was made by the day the last one was due, so SECP counts the Borrower as a repeat borrower.
fn repaid_in_time(l: &Loan) -> bool {
    let end = l.repayments.iter().map(|r| r.due).max();
    !l.repayments.is_empty() && l.repayments.iter().all(|r| r.paid_on.is_some_and(|p| Some(p) <= end))
}

/// New-loan Check: the true cost, the SECP limits, and how safe one more Loan is.
/// `licensed` is None when no Lender was named; `nano` is false for a Lender of another kind, such as buy now, pay later;
/// `risk` is today's Missed-payment Risk level.
pub fn new_loan_check(o: &Offer, loans: &[Loan], today: Day, licensed: Option<bool>, nano: bool, risk: Option<&str>) -> Check {
    let key = name_key(&o.lender);
    let all = app_owed(loans);
    let here: i64 = loans.iter().filter(|l| l.kind == "app" && name_key(&l.lender) == key).map(Loan::left).sum();
    let limit = |before: i64, max: i64| Limit { after: before + o.amount, max, ok: !nano || before + o.amount <= max };
    let (per_app, all_apps) = (limit(here, LIMIT_PER_APP), limit(all, LIMIT_ALL_APPS));
    let last_here = loans.iter().filter(|l| !key.is_empty() && name_key(&l.lender) == key).max_by_key(|l| l.taken);
    let rate_cap = if last_here.is_some_and(repaid_in_time) { RATE_CAP_REPEAT } else { RATE_CAP };
    let max_fees = o.amount * rate_cap * o.days / 36_500;
    let fees = Limit { after: o.fees, max: max_fees, ok: !nano || o.fees <= max_fees };
    let late = dues(loans).first().filter(|(_, r)| r.due < today).map(|(l, _)| l.lender.clone());

    let mut high = vec![];
    let mut moderate = vec![];
    let why = |key, with| Reason { key, points: 0.0, with };
    if let Some(l) = &late {
        high.push(why("have_late", json!({ "lender": l })));
    }
    if !per_app.ok {
        high.push(why("over_one", json!({ "limit": rs(LIMIT_PER_APP) })));
    }
    if !all_apps.ok {
        high.push(why("over_all", json!({ "limit": rs(LIMIT_ALL_APPS) })));
    }
    if !fees.ok {
        high.push(why("over_rate", json!({ "cap": format!("{rate_cap}%"), "fees": rs(max_fees) })));
    }
    if nano && o.days > MAX_DAYS {
        high.push(why("too_long", json!({ "days": MAX_DAYS })));
    }
    if licensed == Some(false) {
        high.push(why("not_listed", json!({ "lender": o.lender.trim() })));
    }
    if nano && last_here.is_some_and(Loan::is_open) {
        moderate.push(why("same_lender", json!({ "lender": o.lender.trim() })));
    }
    if risk.is_some_and(|r| r != "Low") {
        moderate.push(why("risk_raised", json!({})));
    }
    if open_lenders(loans) >= 2 {
        moderate.push(why("many_lenders", json!({})));
    }
    let level = if !high.is_empty() {
        "High"
    } else if !moderate.is_empty() {
        "Moderate"
    } else {
        "Low"
    };
    high.append(&mut moderate);
    Check { total: o.amount + o.fees, rate: yearly_rate(o.amount, o.fees, o.days), safe_amount: (LIMIT_PER_APP - here).min(LIMIT_ALL_APPS - all).max(0), nano, per_app, all_apps, fees, rate_cap, level, reasons: high, pay_first: late }
}
