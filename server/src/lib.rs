pub mod admin;
pub mod auth;
pub mod borrower;
pub mod lenders;
pub mod logic;
pub mod reminders;
pub mod report;
pub mod risk;

use anyhow::{Context, Result, bail};
use axum::{
    Json, Router,
    extract::DefaultBodyLimit,
    http::{HeaderValue, Method, StatusCode, header},
    response::{IntoResponse, Response},
    routing::{delete, get, post, put},
};
use serde_json::{Value, json};
use sqlx::PgPool;
use std::{collections::HashMap, net::IpAddr, sync::Arc, time::Instant};
use tokio::sync::{Mutex, Semaphore};
use tower_http::cors::CorsLayer;

pub struct Config {
    /// Signs sessions and keys the CNIC and code hashes. Changing it signs everyone out and orphans every CNIC hash.
    pub secret: String,
    /// Shows sign-in codes on screen and offers the sample report. Never turn on for real borrowers.
    pub demo: bool,
    pub twilio: Option<Twilio>,
    pub expo_url: String,
    pub origins: Vec<String>,
}
pub struct Twilio {
    pub url: String,
    pub sid: String,
    pub token: String,
    pub from: String,
}

impl Config {
    pub fn from_env() -> Result<Self> {
        let var = |k: &str| std::env::var(k).ok().filter(|v| !v.trim().is_empty());
        let secret = var("CREDITRACK_SECRET").context("Set CREDITRACK_SECRET to a long random text.")?;
        if secret.len() < 32 {
            bail!("CREDITRACK_SECRET must be at least 32 characters.");
        }
        let demo = var("CREDITRACK_DEMO").as_deref() == Some("true");
        let twilio = match (var("TWILIO_ACCOUNT_SID"), var("TWILIO_AUTH_TOKEN"), var("TWILIO_FROM")) {
            (Some(sid), Some(token), Some(from)) => Some(Twilio { url: var("TWILIO_URL").unwrap_or("https://api.twilio.com".into()), sid, token, from }),
            _ => None,
        };
        if !demo && twilio.is_none() {
            bail!("Set the three TWILIO_ values so sign-in codes can be sent, or CREDITRACK_DEMO=true to show them on screen.");
        }
        Ok(Self {
            secret,
            demo,
            twilio,
            expo_url: var("EXPO_PUSH_URL").unwrap_or("https://exp.host/--/api/v2/push/send".into()),
            origins: var("CREDITRACK_ORIGINS").unwrap_or("http://localhost:3100,http://localhost:5173".into()).split(',').map(|s| s.trim().to_string()).collect(),
        })
    }
}

type Hits = HashMap<(IpAddr, &'static str), (Instant, u32)>;

pub struct Inner {
    pub db: PgPool,
    pub cfg: Config,
    pub model: risk::Model,
    pub http: reqwest::Client,
    /// Requests per address in the current hour, for the two endpoints anyone can call.
    pub hits: Mutex<Hits>,
    /// Reading a PDF is heavy work, so only a few run at once.
    pub pdf_slots: Semaphore,
}
pub type App = Arc<Inner>;

pub fn app(db: PgPool, cfg: Config) -> Result<App> {
    let http = reqwest::Client::builder().timeout(std::time::Duration::from_secs(15)).build()?;
    Ok(Arc::new(Inner { db, cfg, model: risk::Model::load()?, http, hits: Mutex::default(), pdf_slots: Semaphore::new(2) }))
}

/// Today in Pakistan (UTC+5 all year). Every due date is a Pakistani calendar day.
pub fn pakistan_now() -> chrono::NaiveDateTime {
    (chrono::Utc::now() + chrono::Duration::hours(5)).naive_utc()
}
pub fn today() -> logic::Day {
    pakistan_now().date()
}

/// An error the app can turn into a sentence: `error` is the key, `with` fills its blanks.
#[derive(Debug)]
pub struct Fail(pub StatusCode, pub &'static str, pub Value);
pub type Api<T> = Result<T, Fail>;

pub fn bad(key: &'static str) -> Fail {
    Fail(StatusCode::UNPROCESSABLE_ENTITY, key, json!({}))
}
impl IntoResponse for Fail {
    fn into_response(self) -> Response {
        (self.0, Json(json!({ "error": self.1, "with": self.2 }))).into_response()
    }
}
/// Anything unexpected is logged here and reaches the caller only as "server".
impl<E: Into<anyhow::Error>> From<E> for Fail {
    fn from(e: E) -> Self {
        tracing::error!("{:#}", e.into());
        Fail(StatusCode::INTERNAL_SERVER_ERROR, "server", json!({}))
    }
}

pub fn router(app: App) -> Router {
    let origins: Vec<HeaderValue> = app.cfg.origins.iter().filter_map(|o| o.parse().ok()).collect();
    let cors = CorsLayer::new().allow_origin(origins).allow_methods([Method::GET, Method::POST, Method::PUT, Method::PATCH, Method::DELETE]).allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE]);
    Router::new()
        .route("/health", get(|| async { "ok" }))
        .route("/auth/code", post(auth::send_code))
        .route("/auth/verify", post(auth::verify))
        .route("/me", get(borrower::me).patch(borrower::set_lang).delete(borrower::delete_me))
        .route("/me/pin", post(auth::set_pin))
        .route("/me/unlock", post(auth::unlock))
        .route("/me/seen", post(auth::seen))
        .route("/me/signout", post(auth::sign_out))
        .route("/me/push-token", put(borrower::push_token))
        .route("/reports", post(borrower::report).layer(DefaultBodyLimit::max(report::MAX_BYTES + 1024)))
        .route("/scores", post(borrower::add_score))
        .route("/loans", post(borrower::add_loan))
        .route("/loans/{id}", delete(borrower::delete_loan))
        .route("/repayments/{id}/pay", post(borrower::pay))
        .route("/repayments/{id}/reminded", post(borrower::reminded))
        .route("/lenders/check", get(borrower::lender_check))
        .route("/calculator", post(borrower::calculator))
        .route("/admin/login", post(admin::login))
        .route("/admin/overview", get(admin::overview))
        .route("/admin/lenders", get(admin::lenders).post(admin::add_lender))
        .route("/admin/lenders/import", post(admin::import))
        .route("/admin/lenders/{id}", put(admin::edit_lender).delete(admin::delete_lender))
        .route("/admin/borrowers", get(admin::borrowers))
        .route("/admin/borrowers/{id}/block", post(admin::block))
        .route("/admin/reminders", get(admin::reminders))
        .route("/admin/model", get(admin::model))
        .route("/admin/password", post(admin::password))
        .layer(cors)
        .with_state(app)
}
