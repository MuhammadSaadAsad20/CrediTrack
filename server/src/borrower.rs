//! What a signed-in Borrower can do. Every change answers with the whole refreshed overview, so the app never
//! works anything out for itself.

use crate::{
    Api, App, Fail,
    auth::{Borrower, lender_list, session_ended},
    bad,
    lenders::{Lender, Verdict, check},
    logic::{self, Day, Loan, Repayment},
    report,
    risk::Risk,
    today,
};
use axum::{
    Json,
    body::Bytes,
    extract::{Path, Query, State},
    http::StatusCode,
};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::PgConnection;
use std::sync::Arc;

pub async fn load_loans(db: &mut PgConnection, borrower: i64) -> Api<Vec<Loan>> {
    let loans = sqlx::query!("SELECT id, lender, source, kind, borrowed, taken FROM loans WHERE borrower_id = $1 ORDER BY id", borrower).fetch_all(&mut *db).await?;
    let mut out: Vec<Loan> = loans.into_iter().map(|l| Loan { id: l.id, lender: l.lender, source: l.source, kind: l.kind, borrowed: l.borrowed, taken: l.taken, repayments: vec![] }).collect();
    let rows = sqlx::query!("SELECT r.id, loan_id, due, amount, paid_on FROM repayments r JOIN loans l ON l.id = r.loan_id WHERE l.borrower_id = $1 ORDER BY due, r.id", borrower).fetch_all(&mut *db).await?;
    for r in rows {
        if let Some(l) = out.iter_mut().find(|l| l.id == r.loan_id) {
            l.repayments.push(Repayment { id: r.id, due: r.due, amount: r.amount, paid_on: r.paid_on });
        }
    }
    Ok(out)
}

/// The model tries 512 combinations, so it runs off the async threads.
pub async fn assess(app: &App, loans: &[Loan], day: Day) -> Api<Option<Risk>> {
    let (app, loans) = (Arc::clone(app), loans.to_vec());
    Ok(tokio::task::spawn_blocking(move || app.model.assess(&loans, day)).await??)
}

/// Saves today's Credit Health and risk. Returns the risk so callers do not run the model twice.
pub async fn snapshot(app: &App, borrower: i64, loans: &[Loan], day: Day) -> Api<Option<Risk>> {
    let risk = assess(app, loans, day).await?;
    match logic::credit_health(loans, day) {
        Some(h) => {
            sqlx::query!(
                "INSERT INTO snapshots (borrower_id, day, health, risk, overdue, debt_cycle) VALUES ($1, $2, $3, $4, $5, $6)
                 ON CONFLICT (borrower_id, day) DO UPDATE SET health = EXCLUDED.health, risk = EXCLUDED.risk, overdue = EXCLUDED.overdue, debt_cycle = EXCLUDED.debt_cycle",
                borrower,
                day,
                h.score as i32,
                risk.as_ref().map(|r| r.percent as i32),
                logic::overdue(loans, day),
                logic::debt_cycle(loans).is_some()
            )
            .execute(&app.db)
            .await?;
        }
        None => {
            sqlx::query!("DELETE FROM snapshots WHERE borrower_id = $1 AND day = $2", borrower, day).execute(&app.db).await?;
        }
    }
    Ok(risk)
}

async fn overview(app: &App, id: i64) -> Api<Json<Value>> {
    let day = today();
    let b = sqlx::query!("SELECT phone, name, lang, push_token IS NOT NULL AS \"push!\" FROM borrowers WHERE id = $1", id).fetch_optional(&app.db).await?.ok_or_else(session_ended)?;
    let loans = load_loans(&mut *app.db.acquire().await?, id).await?;
    let scores = sqlx::query!("SELECT day, bureau, score, score_max, from_report FROM scores WHERE borrower_id = $1 ORDER BY day DESC, id DESC LIMIT 24", id).fetch_all(&app.db).await?;
    let sent = sqlx::query!("SELECT lender, due, day, status FROM reminders WHERE borrower_id = $1 AND kind = 'due' AND day > $2::date - 60 ORDER BY day", id, day).fetch_all(&app.db).await?;
    let list = lender_list(app).await?;
    let risk = snapshot(app, id, &loans, day).await?;
    let loans_json: Vec<Value> = loans
        .iter()
        .map(|l| {
            let mut v = json!(l);
            v["licensed"] = json!(check(&list, &l.lender).licensed);
            v
        })
        .collect();
    Ok(Json(json!({
        "today": day,
        "demo": app.cfg.demo,
        "borrower": { "phone": b.phone, "name": b.name, "lang": b.lang, "push": b.push },
        "loans": loans_json,
        "scores": scores.iter().map(|s| json!({ "day": s.day, "bureau": s.bureau, "score": s.score, "max": s.score_max, "fromReport": s.from_report })).collect::<Vec<_>>(),
        "health": logic::credit_health(&loans, day),
        "nextStep": logic::next_step(&loans, day),
        "history": logic::health_history(&loans, day),
        "timeline": logic::timeline(&loans, day),
        "risk": risk,
        "cycle": logic::debt_cycle(&loans),
        "reminders": sent.iter().map(|r| json!({ "lender": r.lender, "due": r.due, "day": r.day, "status": r.status })).collect::<Vec<_>>(),
        "list": list_info(app, &list).await?,
    })))
}
async fn list_info(app: &App, list: &[Lender]) -> Api<Value> {
    let get = async |key: &str| sqlx::query_scalar!("SELECT value FROM settings WHERE key = $1", key).fetch_optional(&app.db).await;
    Ok(json!({ "updated": get("list_updated").await?, "source": get("list_source").await?, "count": list.iter().filter(|l| l.status == "approved" && !l.demo).count() }))
}

pub async fn me(State(app): State<App>, b: Borrower) -> Api<Json<Value>> {
    overview(&app, b.id).await
}

#[derive(Deserialize)]
pub struct Lang {
    lang: String,
}
pub async fn set_lang(State(app): State<App>, b: Borrower, Json(l): Json<Lang>) -> Api<StatusCode> {
    if !["en", "ur"].contains(&l.lang.as_str()) {
        return Err(bad("bad_input"));
    }
    sqlx::query!("UPDATE borrowers SET lang = $1 WHERE id = $2", l.lang, b.id).execute(&app.db).await?;
    Ok(StatusCode::NO_CONTENT)
}

/// Removes the account and everything tied to it, including the sign-in code record.
pub async fn delete_me(State(app): State<App>, b: Borrower) -> Api<StatusCode> {
    let mut tx = app.db.begin().await?;
    let phone = sqlx::query_scalar!("DELETE FROM borrowers WHERE id = $1 RETURNING phone", b.id).fetch_one(&mut *tx).await?;
    sqlx::query!("DELETE FROM otp_codes WHERE phone = $1", phone).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct Push {
    token: String,
}
pub async fn push_token(State(app): State<App>, b: Borrower, Json(p): Json<Push>) -> Api<StatusCode> {
    if !p.token.starts_with("ExponentPushToken[") || p.token.len() > 200 {
        return Err(bad("bad_input"));
    }
    // One phone, one Borrower: the last to sign in on it gets the reminders.
    sqlx::query!("UPDATE borrowers SET push_token = CASE WHEN id = $1 THEN $2 END WHERE id = $1 OR push_token = $2", b.id, p.token).execute(&app.db).await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct Upload {
    /// false shows what was found; true also saves it.
    #[serde(default)]
    save: bool,
    /// Ali's fictional report instead of a file, in demo mode.
    #[serde(default)]
    sample: bool,
}
pub async fn report(State(app): State<App>, b: Borrower, Query(q): Query<Upload>, body: Bytes) -> Api<Json<Value>> {
    let day = today();
    let text = if q.sample && app.cfg.demo {
        report::sample_text(day)
    } else {
        let _slot = app.pdf_slots.acquire().await?;
        tokio::task::spawn_blocking(move || report::read_pdf(&body)).await?.map_err(bad)?
    };
    let r = report::parse(&text).map_err(bad)?;
    if r.date > day {
        return Err(bad("bad_report"));
    }
    if !q.save {
        return Ok(Json(json!(r)));
    }
    let mut tx = app.db.begin().await?;
    sqlx::query!("UPDATE borrowers SET name = $1 WHERE id = $2", r.name, b.id).execute(&mut *tx).await?;
    save_score(&mut tx, b.id, r.date, &r.bureau, r.score, r.score_max, true).await?;
    // The newest report replaces the last one's Loans. Self-added Loans stay.
    sqlx::query!("DELETE FROM loans WHERE borrower_id = $1 AND source = 'report'", b.id).execute(&mut *tx).await?;
    for l in &r.loans {
        save_loan(&mut tx, b.id, l).await?;
    }
    tx.commit().await?;
    overview(&app, b.id).await
}

pub async fn save_loan(db: &mut PgConnection, borrower: i64, l: &Loan) -> Api<()> {
    let id = sqlx::query_scalar!("INSERT INTO loans (borrower_id, lender, source, kind, borrowed, taken) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id", borrower, l.lender, l.source, l.kind, l.borrowed, l.taken).fetch_one(&mut *db).await?;
    for r in &l.repayments {
        sqlx::query!("INSERT INTO repayments (loan_id, due, amount, paid_on) VALUES ($1, $2, $3, $4)", id, r.due, r.amount, r.paid_on).execute(&mut *db).await?;
    }
    Ok(())
}
async fn save_score(db: &mut PgConnection, borrower: i64, day: Day, bureau: &str, score: i32, max: i32, from_report: bool) -> Api<()> {
    sqlx::query!(
        "INSERT INTO scores (borrower_id, day, bureau, score, score_max, from_report) VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (borrower_id, day, bureau) DO UPDATE SET score = EXCLUDED.score, score_max = EXCLUDED.score_max, from_report = EXCLUDED.from_report",
        borrower,
        day,
        bureau,
        score,
        max,
        from_report
    )
    .execute(db)
    .await?;
    Ok(())
}

#[derive(Deserialize)]
pub struct Score {
    bureau: String,
    day: Day,
    score: i32,
    max: i32,
}
/// An Official Score the Borrower typed in, so its changes can be tracked.
pub async fn add_score(State(app): State<App>, b: Borrower, Json(s): Json<Score>) -> Api<Json<Value>> {
    let bureau = s.bureau.trim();
    if bureau.is_empty() || bureau.chars().count() > 60 || !(1..=1000).contains(&s.max) || !(0..=s.max).contains(&s.score) || s.day > today() || s.day < today() - chrono::Days::new(3650) {
        return Err(bad("bad_input"));
    }
    save_score(&mut *app.db.acquire().await?, b.id, s.day, bureau, s.score, s.max, false).await?;
    overview(&app, b.id).await
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewLoan {
    lender: String,
    borrowed: i64,
    taken: Day,
    first_due: Day,
    months: u32,
    each: i64,
}
pub async fn add_loan(State(app): State<App>, b: Borrower, Json(n): Json<NewLoan>) -> Api<Json<Value>> {
    let (lender, day) = (n.lender.trim().to_string(), today());
    let money = 1..=10_000_000;
    if lender.is_empty()
        || lender.chars().count() > 60
        || !money.contains(&n.borrowed)
        || !money.contains(&n.each)
        || !(1..=60).contains(&n.months)
        || n.taken > day
        || n.taken < day - chrono::Days::new(3650)
        || n.first_due <= n.taken
        || n.first_due > day + chrono::Days::new(3650)
        || n.each * (n.months as i64) < n.borrowed
    {
        return Err(bad("bad_input"));
    }
    if sqlx::query_scalar!("SELECT count(*) AS \"n!\" FROM loans WHERE borrower_id = $1", b.id).fetch_one(&app.db).await? >= 200 {
        return Err(bad("too_many_loans"));
    }
    let bnpl = check(&lender_list(&app).await?, &lender).known.is_some_and(|l| l.category.to_lowercase().starts_with("buy now"));
    let loan = Loan { id: 0, lender, source: "self".into(), kind: if bnpl { "bnpl" } else { "app" }.into(), borrowed: n.borrowed, taken: n.taken, repayments: logic::schedule(n.first_due, n.months, n.each) };
    let mut tx = app.db.begin().await?;
    save_loan(&mut tx, b.id, &loan).await?;
    tx.commit().await?;
    overview(&app, b.id).await
}

/// Only Self-added Loans: a Bureau Loan has to be corrected at the bureau.
pub async fn delete_loan(State(app): State<App>, b: Borrower, Path(id): Path<i64>) -> Api<Json<Value>> {
    let gone = sqlx::query!("DELETE FROM loans WHERE id = $1 AND borrower_id = $2 AND source = 'self'", id, b.id).execute(&app.db).await?;
    if gone.rows_affected() == 0 {
        return Err(Fail(StatusCode::NOT_FOUND, "not_found", json!({})));
    }
    overview(&app, b.id).await
}

pub async fn pay(State(app): State<App>, b: Borrower, Path(id): Path<i64>) -> Api<Json<Value>> {
    let done = sqlx::query!("UPDATE repayments r SET paid_on = COALESCE(r.paid_on, $1) FROM loans l WHERE r.id = $2 AND l.id = r.loan_id AND l.borrower_id = $3", today(), id, b.id).execute(&app.db).await?;
    if done.rows_affected() == 0 {
        return Err(Fail(StatusCode::NOT_FOUND, "not_found", json!({})));
    }
    overview(&app, b.id).await
}

/// A browser gets no push, so the app shows today's Due Reminder itself and says so here.
pub async fn reminded(State(app): State<App>, b: Borrower, Path(id): Path<i64>) -> Api<Json<Value>> {
    let day = today();
    let r = sqlx::query!("SELECT l.lender, r.due FROM repayments r JOIN loans l ON l.id = r.loan_id WHERE r.id = $1 AND l.borrower_id = $2 AND r.paid_on IS NULL", id, b.id).fetch_optional(&app.db).await?;
    let Some(r) = r.filter(|r| logic::remind_on(r.due, day)) else {
        return Err(Fail(StatusCode::NOT_FOUND, "not_found", json!({})));
    };
    sqlx::query!(
        "INSERT INTO reminders (borrower_id, kind, lender, due, day, status) VALUES ($1, 'due', $2, $3, $4, 'shown')
         ON CONFLICT (borrower_id, kind, lender, due, day) DO UPDATE SET status = 'shown' WHERE reminders.status IN ('no_device', 'failed')",
        b.id,
        r.lender,
        r.due,
        day
    )
    .execute(&app.db)
    .await?;
    overview(&app, b.id).await
}

#[derive(Deserialize)]
pub struct Name {
    name: String,
}
pub async fn lender_check(State(app): State<App>, b: Borrower, Query(q): Query<Name>) -> Api<Json<Value>> {
    let name: String = q.name.trim().chars().take(60).collect();
    let list = lender_list(&app).await?;
    let v: Verdict = check(&list, &name);
    let key = logic::name_key(&name);
    if key.len() >= 3 && v.suggestions.is_empty() {
        sqlx::query!("INSERT INTO lender_checks (borrower_id, name_key, name, day, approved) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", b.id, key, name, today(), v.licensed).execute(&app.db).await?;
    }
    Ok(Json(json!(v)))
}

pub async fn calculator(State(app): State<App>, b: Borrower, Json(o): Json<logic::Offer>) -> Api<Json<Value>> {
    if !(1..=10_000_000).contains(&o.amount) || !(0..=10_000_000).contains(&o.fees) || !(1..=3650).contains(&o.days) || o.lender.chars().count() > 60 {
        return Err(bad("bad_input"));
    }
    let day = today();
    let loans = load_loans(&mut *app.db.acquire().await?, b.id).await?;
    let list = lender_list(&app).await?;
    let lender = check(&list, &o.lender);
    let licensed = (!logic::name_key(&o.lender).is_empty()).then_some(lender.licensed);
    let nano = lender.known.is_none_or(|l| l.category.to_lowercase().starts_with("nano"));
    let risk = assess(&app, &loans, day).await?;
    Ok(Json(json!(logic::new_loan_check(&o, &loans, day, licensed, nano, risk.map(|r| r.level)))))
}
