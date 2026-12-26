//! Sign-in (ADR 0003): an SMS code every time, then a session that ends after 5 idle minutes. The PIN only
//! unlocks a live session; it never starts one.

use crate::{Api, App, Fail, bad, lenders::Lender};
use argon2::{Argon2, PasswordHash, PasswordHasher, PasswordVerifier};
use axum::{
    Json,
    extract::{ConnectInfo, FromRequestParts, State},
    http::{StatusCode, header, request::Parts},
};
use hmac::{Hmac, KeyInit, Mac};
use jsonwebtoken::{Algorithm, DecodingKey, EncodingKey, Header, Validation, decode, encode};
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use serde_json::{Value, json};
use std::{net::SocketAddr, time::Instant};
use uuid::Uuid;

/// The app signs out at 5 minutes. It reports activity once a minute, so the server allows one more.
const IDLE_SECONDS: f64 = 6.0 * 60.0;
const CODE_MINUTES: f64 = 5.0;
const MAX_CODE_TRIES: i32 = 3;
pub const MAX_PIN_TRIES: i32 = 3;

pub fn mac(app: &App, purpose: &str, text: &str) -> Vec<u8> {
    let mut m = Hmac::<sha2::Sha256>::new_from_slice(app.cfg.secret.as_bytes()).expect("HMAC takes a key of any length");
    m.update(format!("{purpose}|{text}").as_bytes());
    m.finalize().into_bytes().to_vec()
}

/// Argon2 is slow on purpose, so it runs off the async threads.
pub async fn hash(secret: String) -> Api<String> {
    Ok(tokio::task::spawn_blocking(move || Argon2::default().hash_password(secret.as_bytes()).map(|h| h.to_string())).await?.map_err(|e| anyhow::anyhow!("{e}"))?)
}
pub async fn matches(secret: String, hash: String) -> Api<bool> {
    Ok(tokio::task::spawn_blocking(move || PasswordHash::new(&hash).is_ok_and(|h| Argon2::default().verify_password(secret.as_bytes(), &h).is_ok())).await?)
}

pub fn sign<T: Serialize>(app: &App, claims: &T) -> Api<String> {
    Ok(encode(&Header::default(), claims, &EncodingKey::from_secret(app.cfg.secret.as_bytes())?)?)
}
/// `who` keeps a Borrower's token from ever working as an admin's.
pub fn read_token<T: DeserializeOwned>(app: &App, parts: &Parts, who: &str) -> Option<T> {
    let token = parts.headers.get(header::AUTHORIZATION)?.to_str().ok()?.strip_prefix("Bearer ")?;
    let mut v = Validation::new(Algorithm::HS256);
    v.set_audience(&[who]);
    v.leeway = 0;
    decode(token, &DecodingKey::from_secret(app.cfg.secret.as_bytes()).ok()?, &v).ok().map(|d| d.claims)
}

/// Refuses the 31st call in an hour (301st in demo mode) from one address.
pub async fn limit(app: &App, from: SocketAddr, what: &'static str) -> Api<()> {
    let mut hits = app.hits.lock().await;
    if hits.len() > 10_000 {
        hits.retain(|_, (at, _)| at.elapsed().as_secs() < 3600);
    }
    let h = hits.entry((from.ip(), what)).or_insert((Instant::now(), 0));
    if h.0.elapsed().as_secs() >= 3600 {
        *h = (Instant::now(), 0);
    }
    h.1 += 1;
    if h.1 > if app.cfg.demo { 300 } else { 30 } { Err(Fail(StatusCode::TOO_MANY_REQUESTS, "too_many", json!({}))) } else { Ok(()) }
}

#[derive(Deserialize)]
pub struct Details {
    phone: String,
    cnic: String,
    consent: bool,
}
fn good_phone(p: &str) -> bool {
    p.len() == 10 && p.starts_with('3') && p.bytes().all(|b| b.is_ascii_digit())
}

pub async fn send_code(State(app): State<App>, ConnectInfo(from): ConnectInfo<SocketAddr>, Json(d): Json<Details>) -> Api<Json<Value>> {
    limit(&app, from, "code").await?;
    if !good_phone(&d.phone) {
        return Err(bad("phone"));
    }
    if d.cnic.len() != 13 || !d.cnic.bytes().all(|b| b.is_ascii_digit()) {
        return Err(bad("cnic"));
    }
    if !d.consent {
        return Err(bad("consent"));
    }
    let code = format!("{:06}", rand::random_range(0..1_000_000));
    // One statement, so two requests at once cannot both slip under the limits: 10 s apart, and 5 an hour.
    let per_hour = if app.cfg.demo { 60 } else { 5 };
    let saved = sqlx::query!(
        "INSERT INTO otp_codes (phone, cnic_mac, code_mac, expires_at) VALUES ($1, $2, $3, now() + make_interval(mins => $4::float8::int))
         ON CONFLICT (phone) DO UPDATE SET cnic_mac = EXCLUDED.cnic_mac, code_mac = EXCLUDED.code_mac, expires_at = EXCLUDED.expires_at, tries = 0, sent_at = now(),
           hour_count = CASE WHEN otp_codes.hour_start < now() - interval '1 hour' THEN 1 ELSE otp_codes.hour_count + 1 END,
           hour_start = CASE WHEN otp_codes.hour_start < now() - interval '1 hour' THEN now() ELSE otp_codes.hour_start END
         WHERE otp_codes.sent_at < now() - make_interval(secs => $6) AND (otp_codes.hour_count < $5 OR otp_codes.hour_start < now() - interval '1 hour')",
        d.phone,
        mac(&app, "cnic", &d.cnic),
        mac(&app, "code", &format!("{}|{code}", d.phone)),
        CODE_MINUTES,
        per_hour,
        if app.cfg.demo { 0.0 } else { 10.0 }
    )
    .execute(&app.db)
    .await?;
    if saved.rows_affected() == 0 {
        return Err(Fail(StatusCode::TOO_MANY_REQUESTS, "too_many", json!({})));
    }
    if let Some(t) = &app.cfg.twilio {
        let text = format!("{code} is your CrediTrack code. It works for 5 minutes. Never share it.");
        let sent = app.http.post(format!("{}/2010-04-01/Accounts/{}/Messages.json", t.url, t.sid)).basic_auth(&t.sid, Some(&t.token)).form(&[("To", format!("+92{}", d.phone)), ("From", t.from.clone()), ("Body", text)]).send().await;
        if !sent.is_ok_and(|r| r.status().is_success()) {
            tracing::error!("Twilio did not accept the message");
            return Err(Fail(StatusCode::BAD_GATEWAY, "sms_failed", json!({})));
        }
        return Ok(Json(json!({})));
    }
    Ok(Json(json!({ "demoCode": code })))
}

#[derive(Deserialize)]
pub struct Attempt {
    phone: String,
    code: String,
}

pub async fn verify(State(app): State<App>, ConnectInfo(from): ConnectInfo<SocketAddr>, Json(a): Json<Attempt>) -> Api<Json<Value>> {
    limit(&app, from, "verify").await?;
    // Counting the try first means guessing in parallel gains nothing.
    let row = sqlx::query!("UPDATE otp_codes SET tries = tries + 1 WHERE phone = $1 AND tries < $2 AND expires_at > now() RETURNING cnic_mac, code_mac, tries", a.phone, MAX_CODE_TRIES)
        .fetch_optional(&app.db)
        .await?
        .ok_or_else(|| Fail(StatusCode::UNAUTHORIZED, "code_expired", json!({})))?;
    if row.code_mac != mac(&app, "code", &format!("{}|{}", a.phone, a.code)) {
        let left = MAX_CODE_TRIES - row.tries;
        return Err(Fail(StatusCode::UNAUTHORIZED, if left > 0 { "code_wrong" } else { "code_expired" }, json!({ "left": left })));
    }
    // Used up: a code signs in once. The hourly count stays.
    sqlx::query!("UPDATE otp_codes SET expires_at = now() WHERE phone = $1", a.phone).execute(&app.db).await?;

    let b = sqlx::query!("INSERT INTO borrowers (phone, cnic_mac) VALUES ($1, $2) ON CONFLICT (phone) DO UPDATE SET last_seen = now() RETURNING id, cnic_mac, blocked, pin_hash IS NOT NULL AS \"has_pin!\"", a.phone, row.cnic_mac).fetch_one(&app.db).await?;
    if b.cnic_mac != row.cnic_mac {
        return Err(Fail(StatusCode::FORBIDDEN, "cnic_mismatch", json!({})));
    }
    if b.blocked {
        return Err(Fail(StatusCode::FORBIDDEN, "blocked", json!({})));
    }
    sqlx::query!("DELETE FROM sessions WHERE last_used < now() - make_interval(secs => $1)", IDLE_SECONDS).execute(&app.db).await?;
    let sid = Uuid::new_v4();
    sqlx::query!("INSERT INTO sessions (id, borrower_id) VALUES ($1, $2)", sid, b.id).execute(&app.db).await?;
    let token = sign(&app, &Claims { sid, aud: "borrower".into(), exp: chrono::Utc::now().timestamp() + 12 * 3600 })?;
    Ok(Json(json!({ "token": token, "hasPin": b.has_pin })))
}

#[derive(Serialize, Deserialize)]
struct Claims {
    sid: Uuid,
    aud: String,
    exp: i64,
}

/// A signed-in Borrower. Asking for one in a handler is what protects the route.
pub struct Borrower {
    pub id: i64,
    pub session: Uuid,
}
pub fn session_ended() -> Fail {
    Fail(StatusCode::UNAUTHORIZED, "session_ended", json!({}))
}
impl FromRequestParts<App> for Borrower {
    type Rejection = Fail;
    async fn from_request_parts(parts: &mut Parts, app: &App) -> Api<Self> {
        let c: Claims = read_token(app, parts, "borrower").ok_or_else(session_ended)?;
        let row = sqlx::query!("UPDATE sessions s SET last_used = now() FROM borrowers b WHERE s.id = $1 AND b.id = s.borrower_id AND NOT b.blocked AND s.last_used > now() - make_interval(secs => $2) RETURNING b.id", c.sid, IDLE_SECONDS)
            .fetch_optional(&app.db)
            .await?
            .ok_or_else(session_ended)?;
        Ok(Self { id: row.id, session: c.sid })
    }
}

#[derive(Deserialize)]
pub struct Pin {
    pin: String,
}

pub async fn set_pin(State(app): State<App>, b: Borrower, Json(p): Json<Pin>) -> Api<StatusCode> {
    if p.pin.len() != 4 || !p.pin.bytes().all(|c| c.is_ascii_digit()) {
        return Err(bad("pin"));
    }
    let h = hash(p.pin).await?;
    sqlx::query!("UPDATE borrowers SET pin_hash = $1 WHERE id = $2", h, b.id).execute(&app.db).await?;
    Ok(StatusCode::NO_CONTENT)
}

/// Three wrong PINs end the session, so the next step is a new SMS code.
pub async fn unlock(State(app): State<App>, b: Borrower, Json(p): Json<Pin>) -> Api<StatusCode> {
    let row = sqlx::query!("UPDATE sessions s SET pin_tries = pin_tries + 1 FROM borrowers b WHERE s.id = $1 AND b.id = s.borrower_id AND s.pin_tries < $2 RETURNING s.pin_tries, b.pin_hash", b.session, MAX_PIN_TRIES)
        .fetch_optional(&app.db)
        .await?
        .ok_or_else(session_ended)?;
    if matches(p.pin, row.pin_hash.unwrap_or_default()).await? {
        sqlx::query!("UPDATE sessions SET pin_tries = 0 WHERE id = $1", b.session).execute(&app.db).await?;
        return Ok(StatusCode::NO_CONTENT);
    }
    if row.pin_tries >= MAX_PIN_TRIES {
        end(&app, b.session).await?;
        return Err(Fail(StatusCode::UNAUTHORIZED, "pin_ended", json!({})));
    }
    Err(Fail(StatusCode::FORBIDDEN, "pin_wrong", json!({ "left": MAX_PIN_TRIES - row.pin_tries })))
}

/// The app calls this while it is being used without needing data. The extractor does the work.
pub async fn seen(_: Borrower) -> StatusCode {
    StatusCode::NO_CONTENT
}
async fn end(app: &App, session: Uuid) -> Api<()> {
    sqlx::query!("DELETE FROM sessions WHERE id = $1", session).execute(&app.db).await?;
    Ok(())
}
pub async fn sign_out(State(app): State<App>, b: Borrower) -> Api<StatusCode> {
    // The phone may change hands, so it stops getting this Borrower's reminders.
    sqlx::query!("UPDATE borrowers SET push_token = NULL WHERE id = $1", b.id).execute(&app.db).await?;
    end(&app, b.session).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn lender_list(app: &App) -> Api<Vec<Lender>> {
    Ok(sqlx::query_as!(Lender, "SELECT id, app, company, category, status, permissions, demo, updated FROM lenders ORDER BY app").fetch_all(&app.db).await?)
}
