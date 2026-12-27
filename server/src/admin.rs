//! The admin panel: SECP's lender list and the Borrowers. Phone numbers and names are masked here on purpose;
//! an admin never needs to know who someone is.

use crate::{
    Api, App, Fail,
    auth::{hash, lender_list, limit, matches, read_token, sign},
    bad,
    logic::{Day, add_months, band_of, name_key},
    today,
};
use axum::{
    Json,
    extract::{ConnectInfo, FromRequestParts, Path, State},
    http::{StatusCode, request::Parts},
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{collections::HashSet, net::SocketAddr};

#[derive(Serialize, Deserialize)]
struct Claims {
    sub: String,
    aud: String,
    exp: i64,
}
pub struct Admin {
    pub id: i64,
}
impl FromRequestParts<App> for Admin {
    type Rejection = Fail;
    async fn from_request_parts(parts: &mut Parts, app: &App) -> Api<Self> {
        let denied = || Fail(StatusCode::UNAUTHORIZED, "session_ended", json!({}));
        let c: Claims = read_token(app, parts, "admin").ok_or_else(denied)?;
        let id: i64 = c.sub.parse().map_err(|_| denied())?;
        sqlx::query_scalar!("SELECT id FROM admins WHERE id = $1", id).fetch_optional(&app.db).await?.ok_or_else(denied)?;
        Ok(Self { id })
    }
}

pub async fn create(app: &App, email: &str, password: String) -> Api<()> {
    let h = hash(password).await?;
    sqlx::query!("INSERT INTO admins (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING", email.trim().to_lowercase(), h).execute(&app.db).await?;
    Ok(())
}

#[derive(Deserialize)]
pub struct Login {
    email: String,
    password: String,
}
pub async fn login(State(app): State<App>, ConnectInfo(from): ConnectInfo<SocketAddr>, Json(l): Json<Login>) -> Api<Json<Value>> {
    limit(&app, from, "admin").await?;
    let row = sqlx::query!("SELECT id, password_hash FROM admins WHERE email = $1", l.email.trim().to_lowercase()).fetch_optional(&app.db).await?;
    // An unknown email still costs one hash, so timing does not reveal which emails exist.
    let (id, stored) = match row {
        Some(r) => (r.id, r.password_hash),
        None => (0, hash("nobody".into()).await?),
    };
    if !matches(l.password, stored).await? || id == 0 {
        return Err(Fail(StatusCode::UNAUTHORIZED, "login", json!({})));
    }
    let token = sign(&app, &Claims { sub: id.to_string(), aud: "admin".into(), exp: chrono::Utc::now().timestamp() + 8 * 3600 })?;
    Ok(Json(json!({ "token": token })))
}

#[derive(Deserialize)]
pub struct Change {
    old: String,
    new: String,
}
pub async fn password(State(app): State<App>, a: Admin, Json(c): Json<Change>) -> Api<StatusCode> {
    if c.new.chars().count() < 12 {
        return Err(bad("short_password"));
    }
    let stored = sqlx::query_scalar!("SELECT password_hash FROM admins WHERE id = $1", a.id).fetch_one(&app.db).await?;
    if !matches(c.old, stored).await? {
        return Err(bad("login"));
    }
    let h = hash(c.new).await?;
    sqlx::query!("UPDATE admins SET password_hash = $1 WHERE id = $2", h, a.id).execute(&app.db).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn overview(State(app): State<App>, _: Admin) -> Api<Json<Value>> {
    let day = today();
    let b = sqlx::query!("SELECT count(*) AS \"all!\", count(*) FILTER (WHERE created_at > now() - interval '30 days') AS \"new!\", count(*) FILTER (WHERE demo) AS \"demo!\" FROM borrowers").fetch_one(&app.db).await?;
    // Each Borrower's latest snapshot from the last week.
    let latest = sqlx::query!("SELECT DISTINCT ON (borrower_id) health, risk FROM snapshots WHERE day > $1::date - 7 ORDER BY borrower_id, day DESC", day).fetch_all(&app.db).await?;
    let mut bands = json!({ "Strong": 0, "Good": 0, "Fair": 0, "Weak": 0 });
    for s in &latest {
        let k = band_of(s.health as i64);
        bands[k] = json!(bands[k].as_i64().unwrap_or(0) + 1);
    }
    let high = app.model.about["bands"]["high"].as_f64().unwrap_or(0.5) * 100.0;
    let rated = latest.iter().filter(|s| s.risk.is_some()).count();
    let sent = sqlx::query!("SELECT count(*) FILTER (WHERE status = 'sent') AS \"sent!\", count(*) FILTER (WHERE status = 'shown') AS \"shown!\", count(*) FILTER (WHERE status = 'no_device') AS \"no_device!\", count(*) FILTER (WHERE status = 'failed') AS \"failed!\" FROM reminders WHERE day = $1", day)
        .fetch_one(&app.db)
        .await?;
    let from = add_months(day, -5).format("%Y-%m-01").to_string().parse::<Day>()?;
    let months =
        sqlx::query!("SELECT to_char(due, 'YYYY-MM') AS \"month!\", count(*) AS \"due!\", count(*) FILTER (WHERE paid_on <= due) AS \"on_time!\" FROM repayments WHERE due >= $1 AND due < $2 GROUP BY 1 ORDER BY 1", from, day).fetch_all(&app.db).await?;
    Ok(Json(json!({
        "borrowers": b.all, "new": b.new, "demo": b.demo,
        "rated": rated, "highRisk": latest.iter().filter(|s| s.risk.is_some_and(|r| r as f64 >= high)).count(),
        "remindersToday": { "sent": sent.sent, "shown": sent.shown, "noDevice": sent.no_device, "failed": sent.failed },
        "onTime": months.iter().map(|m| json!({ "month": m.month, "due": m.due, "onTime": m.on_time })).collect::<Vec<_>>(),
        "bands": bands,
    })))
}

pub async fn lenders(State(app): State<App>, _: Admin) -> Api<Json<Value>> {
    let list = lender_list(&app).await?;
    let checks =
        sqlx::query!("SELECT name_key, min(name) AS \"name!\", bool_or(approved) AS \"approved!\", count(*) FILTER (WHERE day > $1::date - 7) AS \"week!\", count(*) AS \"all!\" FROM lender_checks GROUP BY name_key", today()).fetch_all(&app.db).await?;
    let names: HashSet<String> = list.iter().map(|l| name_key(&l.app)).collect();
    let rows: Vec<Value> = list
        .iter()
        .map(|l| {
            let mut v = json!(l);
            v["checks"] = json!(checks.iter().find(|c| c.name_key == name_key(&l.app)).map_or(0, |c| c.week));
            v
        })
        .collect();
    // Names Borrowers looked up that are nowhere on the list: worth a look by an admin.
    let mut unknown: Vec<_> = checks.iter().filter(|c| !c.approved && !names.contains(&c.name_key)).collect();
    unknown.sort_by_key(|c| -c.all);
    let updated = sqlx::query_scalar!("SELECT value FROM settings WHERE key = 'list_updated'").fetch_optional(&app.db).await?;
    Ok(Json(json!({
        "updated": updated, "lenders": rows, "checksWeek": checks.iter().map(|c| c.week).sum::<i64>(),
        "unknown": unknown.iter().take(20).map(|c| json!({ "name": c.name, "checks": c.all })).collect::<Vec<_>>(),
    })))
}

#[derive(Deserialize)]
pub struct Entry {
    app: String,
    #[serde(default)]
    company: String,
    #[serde(default)]
    category: String,
    status: String,
    #[serde(default)]
    permissions: Vec<String>,
}
impl Entry {
    fn check(&self) -> Api<()> {
        let fine = !name_key(&self.app).is_empty()
            && self.app.len() <= 80
            && self.company.len() <= 160
            && self.category.len() <= 60
            && ["approved", "not_approved", "removed", "under_review"].contains(&self.status.as_str())
            && self.permissions.iter().all(|p| ["contacts", "photos", "sms"].contains(&p.as_str()));
        if fine { Ok(()) } else { Err(bad("bad_input")) }
    }
}
/// The unique index on the name is what stops duplicates; this turns its error into a sentence.
fn taken(e: sqlx::Error) -> Fail {
    if e.as_database_error().is_some_and(|d| d.is_unique_violation()) { bad("lender_exists") } else { e.into() }
}
pub async fn add_lender(State(app): State<App>, _: Admin, Json(e): Json<Entry>) -> Api<StatusCode> {
    e.check()?;
    sqlx::query!("INSERT INTO lenders (app, company, category, status, permissions, updated) VALUES ($1, $2, $3, $4, $5, $6)", e.app.trim(), e.company.trim(), e.category.trim(), e.status, &e.permissions, today()).execute(&app.db).await.map_err(taken)?;
    Ok(StatusCode::CREATED)
}
pub async fn edit_lender(State(app): State<App>, _: Admin, Path(id): Path<i64>, Json(e): Json<Entry>) -> Api<StatusCode> {
    e.check()?;
    let n = sqlx::query!("UPDATE lenders SET app = $1, company = $2, category = $3, status = $4, permissions = $5, updated = $6 WHERE id = $7", e.app.trim(), e.company.trim(), e.category.trim(), e.status, &e.permissions, today(), id)
        .execute(&app.db)
        .await
        .map_err(taken)?;
    if n.rows_affected() == 0 { Err(Fail(StatusCode::NOT_FOUND, "not_found", json!({}))) } else { Ok(StatusCode::NO_CONTENT) }
}
pub async fn delete_lender(State(app): State<App>, _: Admin, Path(id): Path<i64>) -> Api<StatusCode> {
    sqlx::query!("DELETE FROM lenders WHERE id = $1", id).execute(&app.db).await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct List {
    pub updated: Day,
    #[serde(default)]
    pub source: Option<String>,
    pub lenders: Vec<ListRow>,
}
#[derive(Deserialize)]
pub struct ListRow {
    pub app: String,
    #[serde(default)]
    pub company: String,
    #[serde(default)]
    pub category: String,
}
pub async fn import(State(app): State<App>, _: Admin, Json(l): Json<List>) -> Api<Json<Value>> {
    let (added, removed) = import_list(&app, &l).await?;
    Ok(Json(json!({ "added": added, "removed": removed, "total": l.lenders.len() })))
}
/// Makes SECP's new list the approved list. An approved app that is no longer on it becomes "removed", not deleted,
/// so Borrowers who still owe it money are warned.
pub async fn import_list(app: &App, l: &List) -> Api<(usize, usize)> {
    let keys: Vec<String> = l.lenders.iter().map(|r| name_key(&r.app)).collect();
    let unique: HashSet<&String> = keys.iter().collect();
    if l.lenders.is_empty() || l.lenders.len() > 1000 || keys.iter().any(String::is_empty) || unique.len() != keys.len() || l.updated > today() || l.lenders.iter().any(|r| r.app.len() > 80 || r.company.len() > 160 || r.category.len() > 60) {
        return Err(bad("bad_list"));
    }
    let mut tx = app.db.begin().await?;
    let before: HashSet<String> = sqlx::query_scalar!("SELECT app FROM lenders WHERE status = 'approved' AND NOT demo").fetch_all(&mut *tx).await?.iter().map(|a| name_key(a)).collect();
    for r in &l.lenders {
        sqlx::query!(
            "INSERT INTO lenders (app, company, category, status, updated) VALUES ($1, $2, $3, 'approved', $4)
             ON CONFLICT (lower(regexp_replace(app, '[^A-Za-z0-9]', '', 'g'))) DO UPDATE SET app = EXCLUDED.app, company = EXCLUDED.company, category = EXCLUDED.category, status = 'approved', demo = FALSE, updated = EXCLUDED.updated",
            r.app.trim(),
            r.company.trim(),
            if r.category.trim().is_empty() { "Nano loans" } else { r.category.trim() },
            l.updated
        )
        .execute(&mut *tx)
        .await?;
    }
    let removed = sqlx::query!("UPDATE lenders SET status = 'removed', updated = $1 WHERE status = 'approved' AND NOT demo AND NOT (lower(regexp_replace(app, '[^A-Za-z0-9]', '', 'g')) = ANY($2))", l.updated, &keys).execute(&mut *tx).await?;
    for (key, value) in [("list_updated", Some(l.updated.to_string())), ("list_source", l.source.clone())] {
        if let Some(value) = value {
            sqlx::query!("INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", key, value).execute(&mut *tx).await?;
        }
    }
    tx.commit().await?;
    Ok((keys.iter().filter(|k| !before.contains(*k)).count(), removed.rows_affected() as usize))
}

pub async fn borrowers(State(app): State<App>, _: Admin) -> Api<Json<Value>> {
    let rows = sqlx::query!(
        "SELECT b.id, b.phone, b.name, b.blocked, b.demo, b.last_seen, s.health AS \"health?\", s.risk AS \"risk?\", s.overdue AS \"overdue?\", s.debt_cycle AS \"cycle?\",
           (SELECT count(*) FROM loans l WHERE l.borrower_id = b.id) AS \"loans!\"
         FROM borrowers b LEFT JOIN LATERAL (SELECT * FROM snapshots WHERE borrower_id = b.id ORDER BY day DESC LIMIT 1) s ON TRUE ORDER BY s.risk DESC NULLS LAST, b.id LIMIT 500"
    )
    .fetch_all(&app.db)
    .await?;
    let bands = &app.model.about["bands"];
    let level = |r: i32| {
        if r as f64 >= bands["high"].as_f64().unwrap_or(0.5) * 100.0 {
            "High"
        } else if r as f64 >= bands["moderate"].as_f64().unwrap_or(0.2) * 100.0 {
            "Moderate"
        } else {
            "Low"
        }
    };
    let mask = |name: &Option<String>| name.as_deref().map_or("No name".into(), |n| n.split_whitespace().map(|w| format!("{}***", w.chars().next().unwrap_or('?'))).collect::<Vec<_>>().join(" "));
    Ok(Json(json!(
        rows.iter()
            .map(|r| json!({
                "id": r.id, "phone": format!("+92 3** ****{}", &r.phone[7..]), "name": mask(&r.name), "blocked": r.blocked, "demo": r.demo, "lastSeen": r.last_seen, "loans": r.loans,
                "health": r.health, "band": r.health.map(|h| band_of(h as i64)), "risk": r.risk, "level": r.risk.map(level), "overdue": r.overdue, "cycle": r.cycle,
            }))
            .collect::<Vec<_>>()
    )))
}

#[derive(Deserialize)]
pub struct Block {
    blocked: bool,
}
/// Blocking ends every session at once; unblocking lets the Borrower sign in again. Nothing is deleted.
pub async fn block(State(app): State<App>, _: Admin, Path(id): Path<i64>, Json(b): Json<Block>) -> Api<StatusCode> {
    sqlx::query!("UPDATE borrowers SET blocked = $1 WHERE id = $2", b.blocked, id).execute(&app.db).await?;
    if b.blocked {
        sqlx::query!("DELETE FROM sessions WHERE borrower_id = $1", id).execute(&app.db).await?;
    }
    Ok(StatusCode::NO_CONTENT)
}

pub async fn reminders(State(app): State<App>, _: Admin) -> Api<Json<Value>> {
    let days = sqlx::query!("SELECT day, count(*) FILTER (WHERE status = 'sent') AS \"sent!\", count(*) FILTER (WHERE status = 'shown') AS \"shown!\", count(*) FILTER (WHERE status = 'no_device') AS \"no_device!\", count(*) FILTER (WHERE status IN ('failed', 'sending')) AS \"failed!\" FROM reminders WHERE day > $1::date - 14 GROUP BY day ORDER BY day", today()).fetch_all(&app.db).await?;
    let last = sqlx::query!("SELECT id, borrower_id, kind, lender, due, day, status FROM reminders ORDER BY id DESC LIMIT 100").fetch_all(&app.db).await?;
    Ok(Json(json!({
        "days": days.iter().map(|d| json!({ "day": d.day, "sent": d.sent, "shown": d.shown, "noDevice": d.no_device, "failed": d.failed })).collect::<Vec<_>>(),
        "last": last.iter().map(|r| json!({ "id": r.id, "borrower": r.borrower_id, "kind": r.kind, "lender": r.lender, "due": r.due, "day": r.day, "status": r.status })).collect::<Vec<_>>(),
    })))
}

pub async fn model(State(app): State<App>, _: Admin) -> Json<Value> {
    Json(app.model.about.clone())
}
