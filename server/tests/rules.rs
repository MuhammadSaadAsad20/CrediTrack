//! The credit rules, the model and the report reader. No database needed.
use chrono::{Days, NaiveDate};
use creditrack_server::{
    lenders::{Lender, check},
    logic::*,
    report::{parse, read_pdf, sample_text},
    risk::{Model, facts},
};

fn d(s: &str) -> Day {
    s.parse().unwrap()
}
fn plus(day: Day, n: i64) -> Day {
    if n >= 0 { day + Days::new(n as u64) } else { day - Days::new(-n as u64) }
}
const T: &str = "2026-12-14";
/// Ali's two report loans, with ids as the database would give them.
fn ali(t: Day) -> Vec<Loan> {
    number(parse(&sample_text(t)).unwrap().loans)
}
fn number(mut loans: Vec<Loan>) -> Vec<Loan> {
    let mut id = 0;
    for l in &mut loans {
        id += 1;
        l.id = id;
        for r in &mut l.repayments {
            id += 1;
            r.id = id;
        }
    }
    loans
}
fn ali_all(t: Day) -> Vec<Loan> {
    let mut v = ali(t);
    v.push(Loan { id: 0, lender: "Qarzilla".into(), source: "self".into(), kind: "app".into(), borrowed: 12_000, taken: plus(t, -30), repayments: vec![Repayment { id: 0, due: plus(t, -2), amount: 14_400, paid_on: None }] });
    number(v)
}

#[test]
fn months_clamp_to_the_end_of_a_short_month() {
    assert_eq!(add_months(d("2027-01-31"), 1), d("2027-02-28"));
    assert_eq!(add_months(d("2026-12-16"), 2), d("2027-02-16"));
    assert_eq!(rs(1_234_567), "Rs 1,234,567");
    assert_eq!((rs(0), rs(999), rs(1000)), ("Rs 0".into(), "Rs 999".into(), "Rs 1,000".into()));
}

#[test]
fn reads_the_sample_report() {
    let r = parse(&sample_text(d(T))).unwrap();
    assert_eq!((r.name.as_str(), r.score, r.score_max, r.date), ("Ali Raza", 412, 600, d("2026-12-10")));
    assert_eq!(r.loans.iter().map(Loan::left).collect::<Vec<_>>(), [13_500, 26_000]);
    assert_eq!(r.loans.iter().map(|l| l.kind.as_str()).collect::<Vec<_>>(), ["app", "bnpl"]);
}

#[test]
fn says_what_is_wrong_with_a_report_instead_of_guessing() {
    let good = sample_text(d(T));
    assert_eq!(parse("  \n").unwrap_err(), "no_text");
    assert_eq!(parse("Some other bureau report").unwrap_err(), "unknown_layout");
    for (from, to) in [("Taken on:", "Xx:"), ("412 out of 600", "n/a"), ("412 out of", "700 out of"), ("Rs 4,500", "4,500"), ("Not paid", "Maybe"), ("16 Dec 2026", "31 Feb 2026")] {
        assert!(good.contains(from), "{from}");
        assert_eq!(parse(&good.replace(from, to)).unwrap_err(), "bad_report", "{from}");
    }
    assert_eq!(read_pdf(b"hello").unwrap_err(), "not_pdf");
    assert_eq!(read_pdf(b"%PDF-1.7 broken").unwrap_err(), "not_pdf");
}

#[test]
fn reads_the_sample_pdf_made_by_a_browser() {
    let text = read_pdf(include_bytes!("../../app/sample/ali-raza-sample-report.pdf")).unwrap();
    let r = parse(&text).unwrap();
    assert_eq!((r.name.as_str(), r.score, r.loans.len()), ("Ali Raza", 412, 2));
    assert_eq!(r.loans.iter().map(|l| l.repayments.len()).collect::<Vec<_>>(), [4, 7]);
}

#[test]
fn sorts_dues_and_finds_the_debt_cycle() {
    let all = ali_all(d(T));
    let first: Vec<_> = dues(&all).iter().take(3).map(|(l, r)| (l.lender.clone(), days(d(T), r.due))).collect();
    assert_eq!(first, [("Qarzilla".to_string(), -2), ("Rozi Credit".into(), 2), ("Qistly".into(), 5)]);
    assert!(debt_cycle(&ali(d(T))).is_none());
    let c = debt_cycle(&all).unwrap();
    assert_eq!((c.newer.as_str(), c.older.as_str()), ("Qarzilla", "Rozi Credit"));
}

#[test]
fn health_drops_with_the_late_loan_and_recovers_when_it_is_paid() {
    let (t, all) = (d(T), ali_all(d(T)));
    let (before, after) = (credit_health(&ali(t), t).unwrap(), credit_health(&all, t).unwrap());
    assert_eq!((before.score, before.band, after.score, after.band), (87, "Strong", 59, "Fair"));
    let step = next_step(&all, t).unwrap();
    assert_eq!((step.lender.as_str(), step.score), ("Qarzilla", 82));
    assert!(credit_health(&[], t).is_none());
    let h = health_history(&all, t);
    assert_eq!((h.len(), h[5].score, h[0].score), (6, Some(59), None));
    assert_eq!(timeline(&all, t)[0].kind, "missed");
}

#[test]
fn a_late_payment_keeps_health_at_fair_however_good_the_record() {
    let t = d(T);
    let on_time = |n: i64| Repayment { id: 0, due: plus(t, -n), amount: 1_000, paid_on: Some(plus(t, -n)) };
    let late = |n: i64| Repayment { id: 0, due: plus(t, -n), amount: 1_000, paid_on: None };
    let loan = |r| Loan { id: 0, lender: "Bank".into(), source: "self".into(), kind: "bank".into(), borrowed: 20_000, taken: plus(t, -700), repayments: r };
    let one = number(vec![loan((2..20).map(|i| on_time(i * 30)).chain([late(1)]).collect())]);
    let h = credit_health(&one, t).unwrap();
    assert_eq!((h.score, h.band), (59, "Fair"));
    assert_eq!(next_step(&one, t).unwrap().band, "Strong");
    // With two late, paying one does not lift the score yet, but it is still the next step.
    let two = number(vec![loan((3..20).map(|i| on_time(i * 30)).chain([late(5), late(1)]).collect())]);
    assert_eq!((credit_health(&two, t).unwrap().score, next_step(&two, t).unwrap().score), (59, 59));
}

#[test]
fn tells_the_same_story_on_every_day_of_the_year() {
    for i in 0..366 {
        let t = plus(d("2027-01-01"), i);
        assert_eq!(credit_health(&ali_all(t), t).unwrap().score, 59, "{t}");
    }
}

#[test]
fn calculator_gives_the_true_cost_and_the_limits() {
    assert_eq!(yearly_rate(20_000, 3_600, 30).round(), 219.0);
    assert_eq!(yearly_rate(0, 100, 30), 0.0);
    let offer = |lender: &str, amount, fees| Offer { lender: lender.into(), amount, days: 30, fees };
    let c = new_loan_check(&offer("rozi credit", 20_000, 3_600), &ali_all(d(T)), d(T), Some(true), true, Some("High"));
    assert_eq!((c.total, c.level, c.safe_amount, c.per_app.after, c.per_app.ok, c.all_apps.after, c.all_apps.ok), (23_600, "High", 36_500, 33_500, true, 47_900, true));
    assert_eq!((c.fees.after, c.fees.max, c.fees.ok, c.rate_cap), (3_600, 1_479, false, 90));
    assert_eq!(c.reasons.iter().map(|r| r.key).collect::<Vec<_>>(), ["have_late", "over_rate", "same_lender", "risk_raised", "many_lenders"]);
    let level = |o: Offer, licensed| new_loan_check(&o, &[], d(T), licensed, true, None).level;
    assert_eq!(level(offer("Rozi Credit", 50_000, 0), Some(true)), "Low");
    assert_eq!(level(offer("Rozi Credit", 50_001, 0), Some(true)), "High");
    assert_eq!((level(offer("Rozi Credit", 20_000, 1_479), Some(true)), level(offer("Rozi Credit", 20_000, 1_480), Some(true))), ("Low", "High"));
    let long = |days| level(Offer { days, ..offer("Rozi Credit", 20_000, 0) }, Some(true));
    assert_eq!((long(90), long(91)), ("Low", "High"));
    // Buy now, pay later is not a nano loan, so none of SECP's nano-loan rules are applied to it.
    let bnpl = new_loan_check(&Offer { days: 180, ..offer("Qistly", 60_000, 40_000) }, &[], d(T), Some(true), false, None);
    assert_eq!((bnpl.nano, bnpl.level), (false, "Low"));
    assert_eq!(level(offer("Unknown", 1_000, 0), Some(false)), "High");
    assert_eq!(level(offer("", 1_000, 0), None), "Low");
}

#[test]
fn a_repeat_borrower_gets_the_lower_cap_only_after_repaying_in_time() {
    let t = d(T);
    let loan = |taken: i64, due: i64, paid: Option<i64>| Loan {
        id: 0,
        lender: "Rozi Credit".into(),
        source: "self".into(),
        kind: "app".into(),
        borrowed: 10_000,
        taken: plus(t, taken),
        repayments: vec![Repayment { id: 0, due: plus(t, due), amount: 11_000, paid_on: paid.map(|p| plus(t, p)) }],
    };
    let cap = |loans: &[Loan]| new_loan_check(&Offer { lender: "ROZI-CREDIT".into(), amount: 10_000, days: 30, fees: 0 }, loans, t, Some(true), true, None).rate_cap;
    assert_eq!(cap(&[]), 90);
    assert_eq!(cap(&[loan(-60, -30, Some(-30))]), 70);
    assert_eq!(cap(&[loan(-60, -30, Some(-29))]), 90, "paid late");
    assert_eq!(cap(&[loan(-60, -30, None)]), 90, "still open");
    assert_eq!(cap(&[loan(-120, -90, Some(-90)), loan(-60, -30, Some(-20))]), 90, "only the latest loan counts");
    assert_eq!(new_loan_check(&Offer { lender: "".into(), amount: 10_000, days: 30, fees: 0 }, &[loan(-60, -30, Some(-30))], t, None, true, None).rate_cap, 90, "no lender named");
}

#[test]
fn reminds_from_three_days_before_until_paid() {
    let due = d("2026-12-20");
    let on: Vec<i64> = (-6..=5).filter(|n| remind_on(due, plus(due, *n))).collect();
    assert_eq!(on, [-3, -2, -1, 0, 1, 2, 3, 4, 5]);
}

fn list() -> Vec<Lender> {
    #[derive(serde::Deserialize)]
    struct F {
        updated: NaiveDate,
        lenders: Vec<R>,
    }
    #[derive(serde::Deserialize)]
    struct R {
        app: String,
        company: String,
        category: String,
    }
    let f: F = serde_json::from_str(include_str!("../data/secp-list.json")).unwrap();
    f.lenders.into_iter().map(|r| Lender { id: 0, app: r.app, company: r.company, category: r.category, status: "approved".into(), permissions: vec![], demo: false, updated: f.updated }).collect()
}
#[test]
fn lender_check_never_mistakes_a_listed_app_and_spots_copies() {
    let l = list();
    assert_eq!(l.len(), 30);
    for x in &l {
        for n in [x.app.clone(), x.app.replace(' ', ""), x.app.to_uppercase(), x.company.clone()] {
            assert!(check(&l, &n).licensed, "{n}");
        }
    }
    let v = check(&l, "Paisa Yar");
    assert_eq!((v.licensed, v.similar), (false, Some("Paisayaar")));
    assert_eq!(check(&l, "Something Else").similar, None);
    assert!(!check(&l, "").licensed && !check(&l, "!!!").licensed);
}

#[derive(serde::Deserialize)]
struct Golden {
    today: Day,
    loans: Vec<Loan>,
    features: Vec<f32>,
    probability: f64,
    shapley: Vec<f64>,
}
/// Rust must see the same facts, give the same risk and the same explanation as the Python that trained the model.
#[test]
fn model_agrees_with_python() {
    let model = Model::load().unwrap();
    let cases: Vec<Golden> = serde_json::from_str(include_str!("../model/golden.json")).unwrap();
    assert_eq!(cases.len(), 60);
    for (i, c) in cases.iter().enumerate() {
        let x = facts(&c.loans, c.today).unwrap();
        for (a, b) in x.iter().zip(&c.features) {
            assert!((a - b).abs() < 1e-4, "case {i}: {x:?} is not {:?}", c.features);
        }
        let (typical, p, phi) = model.explain(&x).unwrap();
        assert!((p - c.probability).abs() < 1e-5, "case {i}: {p} is not {}", c.probability);
        for (a, b) in phi.iter().zip(&c.shapley) {
            assert!((a - b).abs() < 1e-5, "case {i}: {phi:?}");
        }
        assert!((typical + phi.iter().sum::<f64>() - p).abs() < 1e-9);
        // The app shows it as a sum in whole points, so the whole points must add up too.
        let r = model.assess(&c.loans, c.today).unwrap().unwrap();
        assert_eq!(r.typical + r.reasons.iter().map(|r| r.points as i64).sum::<i64>(), r.percent, "case {i}");
    }
}
#[test]
fn risk_rises_with_the_late_loan_and_paying_never_raises_it() {
    let (model, t) = (Model::load().unwrap(), d(T));
    let level = |loans: &[Loan]| model.assess(loans, t).unwrap().unwrap();
    let (before, high) = (level(&ali(t)), level(&ali_all(t)));
    assert_eq!((before.level, high.level), ("Moderate", "High"));
    assert_eq!(high.reasons[0].key, "late_days");
    let paid = level(&mark_paid(&ali_all(t), dues(&ali_all(t))[0].1.id, t));
    assert!(paid.percent < high.percent, "{} {}", paid.percent, high.percent);
    assert!(model.assess(&[], t).unwrap().is_none());
}
