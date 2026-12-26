//! Smart reminders, sent through Expo Push: Due Reminders 3, 2 and 1 days before, on the day and daily while late;
//! a monthly nudge to upload a fresh Credit Report; and a note when Credit Health drops.

use crate::{
    Api, App,
    borrower::{load_loans, snapshot},
    logic::{Day, days, remind_on, rs},
    pakistan_now,
};
use chrono::Timelike;
use serde_json::{Value, json};
use std::ops::Range;

/// Nobody wants a debt reminder at 3 am.
const HOURS: Range<u32> = 9..21;
const HEALTH_DROP: i32 = 5;

pub async fn run(app: App) {
    let mut tick = tokio::time::interval(std::time::Duration::from_secs(600));
    loop {
        tick.tick().await;
        let now = pakistan_now();
        if HOURS.contains(&now.hour())
            && let Err(e) = send_all(&app, now.date()).await
        {
            tracing::error!("reminders: {e:?}");
        }
    }
}

struct Note {
    id: i64,
    token: String,
    title: String,
    body: String,
}

/// Safe to run any number of times a day: a reminder is claimed by its row before it is sent.
pub async fn send_all(app: &App, day: Day) -> Api<usize> {
    let mut notes = vec![];
    let mut claim = async |borrower: i64, token: &Option<String>, kind: &str, lender: &str, due: Day, (title, body): (String, String)| -> Api<()> {
        let status = if token.is_some() { "sending" } else { "no_device" };
        let id = sqlx::query_scalar!("INSERT INTO reminders (borrower_id, kind, lender, due, day, status) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING RETURNING id", borrower, kind, lender, due, day, status).fetch_optional(&app.db).await?;
        if let (Some(id), Some(token)) = (id, token) {
            notes.push(Note { id, token: token.clone(), title, body });
        }
        Ok(())
    };

    let due = sqlx::query!(
        "SELECT b.id, b.push_token, b.lang, l.lender, r.due, sum(r.amount)::bigint AS \"amount!\" FROM repayments r JOIN loans l ON l.id = r.loan_id JOIN borrowers b ON b.id = l.borrower_id
         WHERE r.paid_on IS NULL AND r.due <= $1::date + 3 AND NOT b.blocked AND NOT b.demo GROUP BY b.id, l.lender, r.due",
        day
    )
    .fetch_all(&app.db)
    .await?;
    for r in due.iter().filter(|r| remind_on(r.due, day)) {
        claim(r.id, &r.push_token, "due", &r.lender, r.due, due_text(&r.lang, &r.lender, r.amount, days(day, r.due))).await?;
    }

    let old = sqlx::query!(
        "SELECT b.id, b.push_token, b.lang, max(s.day) AS \"last!\" FROM scores s JOIN borrowers b ON b.id = s.borrower_id WHERE s.from_report AND NOT b.blocked AND NOT b.demo
         GROUP BY b.id HAVING max(s.day) < $1 AND ($1::date - max(s.day)) % 30 = 0",
        day
    )
    .fetch_all(&app.db)
    .await?;
    for r in &old {
        let text = if r.lang == "ur" {
            ("نئی کریڈٹ رپورٹ شامل کریں", "آپ کی رپورٹ ایک مہینے سے پرانی ہے۔ تازہ رپورٹ اپ لوڈ کریں۔")
        } else {
            ("Time for a new credit report", "Yours is over a month old. Upload a fresh one to keep your Credit Health right.")
        };
        claim(r.id, &r.push_token, "report", "", r.last, (text.0.into(), text.1.into())).await?;
    }

    // Keeps the daily history going for Borrowers who have not opened the app, and spots drops.
    let quiet = sqlx::query!(
        "SELECT b.id, b.push_token, b.lang, (SELECT health FROM snapshots s WHERE s.borrower_id = b.id AND s.day < $1 ORDER BY s.day DESC LIMIT 1) AS before FROM borrowers b
         WHERE NOT b.blocked AND EXISTS (SELECT 1 FROM loans l WHERE l.borrower_id = b.id) AND NOT EXISTS (SELECT 1 FROM snapshots s WHERE s.borrower_id = b.id AND s.day = $1) LIMIT 2000",
        day
    )
    .fetch_all(&app.db)
    .await?;
    for r in &quiet {
        let loans = load_loans(&mut *app.db.acquire().await?, r.id).await?;
        snapshot(app, r.id, &loans, day).await?;
        let now = crate::logic::credit_health(&loans, day).map(|h| h.score as i32);
        if let (Some(before), Some(now)) = (r.before, now)
            && before - now >= HEALTH_DROP
        {
            claim(r.id, &r.push_token, "health", "", day, health_text(&r.lang, before, now)).await?;
        }
    }

    sqlx::query!("DELETE FROM otp_codes WHERE sent_at < now() - interval '1 day'").execute(&app.db).await?;
    let n = notes.len();
    for batch in notes.chunks(100) {
        push(app, batch).await?;
    }
    Ok(n)
}

async fn push(app: &App, notes: &[Note]) -> Api<()> {
    let body: Vec<Value> = notes.iter().map(|n| json!({ "to": n.token, "title": n.title, "body": n.body, "sound": "default", "channelId": "reminders" })).collect();
    let tickets: Vec<Value> = match app.http.post(&app.cfg.expo_url).json(&body).send().await {
        Ok(r) if r.status().is_success() => r.json::<Value>().await.ok().and_then(|v| v["data"].as_array().cloned()).unwrap_or_default(),
        _ => vec![],
    };
    for (i, n) in notes.iter().enumerate() {
        let t = tickets.get(i);
        let ok = t.is_some_and(|t| t["status"] == "ok");
        sqlx::query!("UPDATE reminders SET status = $1 WHERE id = $2", if ok { "sent" } else { "failed" }, n.id).execute(&app.db).await?;
        if t.is_some_and(|t| t["details"]["error"] == "DeviceNotRegistered") {
            sqlx::query!("UPDATE borrowers SET push_token = NULL WHERE push_token = $1", n.token).execute(&app.db).await?;
        }
    }
    Ok(())
}

/// Keeps an Urdu line right-to-left even when it starts with an English name.
const RTL: char = '\u{200f}';
pub fn due_text(lang: &str, lender: &str, amount: i64, days: i64) -> (String, String) {
    let sum = rs(amount);
    if lang == "ur" {
        return match days {
            ..0 => (format!("{RTL}{lender} کی قسط لیٹ ہے"), format!("{RTL}{sum} کی ادائیگی {} دن لیٹ ہے۔ جلد ادا کریں تاکہ کریڈٹ مزید خراب نہ ہو۔", -days)),
            0 => (format!("{RTL}{lender} کی قسط آج ہے"), format!("آج {sum} ادا کریں۔ ادا کرنے کے بعد ایپ میں نشان لگائیں۔")),
            _ => (format!("{RTL}{lender} کی قسط {days} دن میں ہے"), format!("{RTL}{sum} تیار رکھیں۔")),
        };
    }
    let plural = |n: i64| if n == 1 { "" } else { "s" };
    match days {
        ..0 => (format!("{lender} is {} day{} late", -days, plural(-days)), format!("Pay {sum} soon to stop it hurting your credit further.")),
        0 => (format!("{lender} is due today"), format!("Pay {sum} today, then mark it as paid in CrediTrack.")),
        _ => (format!("{lender} is due in {days} day{}", plural(days)), format!("Keep {sum} ready.")),
    }
}
fn health_text(lang: &str, before: i32, now: i32) -> (String, String) {
    if lang == "ur" {
        return ("آپ کی کریڈٹ ہیلتھ کم ہوئی ہے".into(), format!("یہ {before} سے {now} ہو گئی ہے۔ وجہ جاننے کے لیے ایپ کھولیں۔"));
    }
    ("Your Credit Health dropped".into(), format!("It went from {before} to {now}. Open CrediTrack to see why."))
}
