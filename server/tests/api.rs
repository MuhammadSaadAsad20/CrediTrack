//! The whole server against a real PostgreSQL. Each test gets its own empty database.
use axum::{
    Router,
    body::Body,
    extract::connect_info::MockConnectInfo,
    http::{Request, StatusCode},
    routing::post,
};
use chrono::Days;
use creditrack_server::{App, Config, Twilio, admin, app, reminders, router, today};
use serde_json::{Value, json};
use sqlx::PgPool;
use std::{
    net::SocketAddr,
    sync::{Arc, Mutex},
};
use tower::ServiceExt;

fn config(demo: bool) -> Config {
    Config { secret: "a-test-secret-that-is-long-enough-000".into(), demo, twilio: None, expo_url: "http://127.0.0.1:9/none".into(), origins: vec![] }
}
struct Client {
    app: App,
    router: Router,
}
impl Client {
    async fn new(db: PgPool, cfg: Config) -> Self {
        let app = app(db, cfg).unwrap();
        admin::import_list(&app, &serde_json::from_str(include_str!("../data/secp-list.json")).unwrap()).await.unwrap();
        for (name, category, status) in [("Rozi Credit", "Nano loans", "approved"), ("Qistly", "Buy now, pay later", "approved"), ("Qarzilla", "Nano loans", "not_approved")] {
            sqlx::query("INSERT INTO lenders (app, category, status, demo, updated) VALUES ($1, $2, $3, TRUE, now())").bind(name).bind(category).bind(status).execute(&app.db).await.unwrap();
        }
        let router = router(app.clone()).layer(MockConnectInfo(SocketAddr::from(([127, 0, 0, 1], 1))));
        Self { app, router }
    }
    async fn send(&self, method: &str, path: &str, token: &str, body: Body) -> (StatusCode, Value) {
        let req = Request::builder().method(method).uri(path).header("content-type", "application/json").header("authorization", format!("Bearer {token}")).body(body).unwrap();
        let res = self.router.clone().oneshot(req).await.unwrap();
        let status = res.status();
        let bytes = axum::body::to_bytes(res.into_body(), 10_000_000).await.unwrap();
        (status, serde_json::from_slice(&bytes).unwrap_or(Value::Null))
    }
    async fn json(&self, method: &str, path: &str, token: &str, body: Value) -> (StatusCode, Value) {
        self.send(method, path, token, Body::from(body.to_string())).await
    }
    async fn code(&self, phone: &str, cnic: &str) -> String {
        let (s, v) = self.json("POST", "/auth/code", "", json!({ "phone": phone, "cnic": cnic, "consent": true })).await;
        assert_eq!(s, 200, "{v}");
        v["demoCode"].as_str().unwrap().into()
    }
    async fn sign_in(&self, phone: &str) -> String {
        let code = self.code(phone, "3520212345671").await;
        let (s, v) = self.json("POST", "/auth/verify", "", json!({ "phone": phone, "code": code })).await;
        assert_eq!(s, 200, "{v}");
        v["token"].as_str().unwrap().into()
    }
    async fn admin(&self) -> String {
        admin::create(&self.app, "admin@creditrack.test", "a long admin password".into()).await.unwrap();
        let (_, v) = self.json("POST", "/admin/login", "", json!({ "email": "Admin@creditrack.test", "password": "a long admin password" })).await;
        v["token"].as_str().unwrap().into()
    }
}
fn qarzilla() -> Value {
    json!({ "lender": "Qarzilla", "borrowed": 12000, "taken": today() - Days::new(30), "firstDue": today() - Days::new(2), "months": 1, "each": 14400 })
}
const ALI: &str = "3001234567";

#[sqlx::test]
async fn the_demo_story(db: PgPool) {
    let c = Client::new(db, config(true)).await;
    let t = c.sign_in(ALI).await;
    let (_, empty) = c.send("GET", "/me", &t, Body::empty()).await;
    assert_eq!((&empty["health"], &empty["risk"], empty["list"]["count"].as_i64()), (&Value::Null, &Value::Null, Some(30)));

    // Looking at a report saves nothing; saving it does.
    let pdf = include_bytes!("../../app/sample/ali-raza-sample-report.pdf");
    let (s, found) = c.send("POST", "/reports", &t, Body::from(&pdf[..])).await;
    assert_eq!((s.as_u16(), found["name"].as_str()), (200, Some("Ali Raza")), "{found}");
    assert_eq!(c.send("GET", "/me", &t, Body::empty()).await.1["loans"], json!([]));
    let (_, v) = c.send("POST", "/reports?sample=true&save=true", &t, Body::empty()).await;
    assert_eq!((v["health"]["score"].as_i64(), v["risk"]["level"].as_str(), v["borrower"]["name"].as_str()), (Some(87), Some("Moderate"), Some("Ali Raza")));
    assert!(v["risk"]["reasons"].as_array().unwrap().iter().any(|r| r["key"] == "thin_record"), "{}", v["risk"]);

    let (s, v) = c.json("POST", "/loans", &t, qarzilla()).await;
    assert_eq!((s.as_u16(), v["health"]["score"].as_i64(), v["nextStep"]["score"].as_i64(), v["risk"]["level"].as_str()), (200, Some(59), Some(82), Some("High")));
    assert_eq!(v["cycle"]["newer"], "Qarzilla");
    let loan = v["loans"].as_array().unwrap().iter().find(|l| l["lender"] == "Qarzilla").unwrap().clone();
    assert_eq!((loan["licensed"].as_bool(), loan["source"].as_str()), (Some(false), Some("self")));

    let (_, calc) = c.json("POST", "/calculator", &t, json!({ "lender": "Rozi Credit", "amount": 20000, "days": 30, "fees": 3600 })).await;
    assert_eq!((calc["total"].as_i64(), calc["level"].as_str(), calc["safeAmount"].as_i64()), (Some(23600), Some("High"), Some(36500)));
    assert_eq!((calc["fees"]["max"].as_i64(), calc["fees"]["ok"].as_bool(), calc["nano"].as_bool()), (Some(1479), Some(false), Some(true)));
    let (_, other) = c.json("POST", "/calculator", &t, json!({ "lender": "Qistly", "amount": 60000, "days": 180, "fees": 5000 })).await;
    assert_eq!((other["nano"].as_bool(), other["perApp"]["ok"].as_bool()), (Some(false), Some(true)));

    let pay = format!("/repayments/{}/pay", loan["repayments"][0]["id"]);
    let (_, v) = c.send("POST", &pay, &t, Body::empty()).await;
    assert_eq!(v["health"]["score"].as_i64(), Some(82));

    // A new report replaces the report's loans only.
    let (_, v) = c.send("POST", "/reports?sample=true&save=true", &t, Body::empty()).await;
    assert_eq!((v["loans"].as_array().unwrap().len(), v["scores"].as_array().unwrap().len()), (3, 1));
    let (_, v) = c.json("POST", "/scores", &t, json!({ "bureau": "DataCheck", "day": today(), "score": 500, "max": 600 })).await;
    assert_eq!((v["scores"].as_array().unwrap().len(), v["scores"][0]["fromReport"].as_bool()), (2, Some(false)));
    let (s, _) = c.send("DELETE", &format!("/loans/{}", loan["id"]), &t, Body::empty()).await;
    assert_eq!(s, 200);

    let (s, _) = c.send("DELETE", "/me", &t, Body::empty()).await;
    assert_eq!(s, 204);
    assert_eq!(c.send("GET", "/me", &t, Body::empty()).await.0, 401);
    for table in ["borrowers", "loans", "repayments", "scores", "sessions", "snapshots", "otp_codes"] {
        let n: i64 = sqlx::query_scalar(sqlx::AssertSqlSafe(format!("SELECT count(*) FROM {table}"))).fetch_one(&c.app.db).await.unwrap();
        assert_eq!(n, 0, "{table}");
    }
}

#[sqlx::test]
async fn one_borrower_cannot_touch_another(db: PgPool) {
    let c = Client::new(db, config(true)).await;
    let (a, b) = (c.sign_in(ALI).await, c.sign_in("3017654321").await);
    let (_, v) = c.json("POST", "/loans", &a, qarzilla()).await;
    let (loan, rep) = (&v["loans"][0]["id"], &v["loans"][0]["repayments"][0]["id"]);
    assert_eq!(c.send("POST", &format!("/repayments/{rep}/pay"), &b, Body::empty()).await.0, 404);
    assert_eq!(c.send("DELETE", &format!("/loans/{loan}"), &b, Body::empty()).await.0, 404);
    assert_eq!(c.send("GET", "/me", &b, Body::empty()).await.1["loans"], json!([]));
    assert_eq!(c.send("GET", "/me", &a, Body::empty()).await.1["loans"][0]["repayments"][0]["paidOn"], Value::Null);
    // A Borrower's token is not an admin's, an admin's is not a Borrower's, and no token is neither.
    let admin = c.admin().await;
    for path in ["/admin/overview", "/admin/borrowers", "/admin/lenders", "/admin/reminders", "/admin/model"] {
        assert_eq!(c.send("GET", path, &a, Body::empty()).await.0, 401, "{path}");
        assert_eq!(c.send("GET", path, "", Body::empty()).await.0, 401, "{path}");
        assert_eq!(c.send("GET", path, &admin, Body::empty()).await.0, 200, "{path}");
    }
    assert_eq!(c.send("GET", "/me", &admin, Body::empty()).await.0, 401);
}

#[sqlx::test]
async fn codes_and_pins(db: PgPool) {
    let c = Client::new(db, config(true)).await;
    let verify = async |code: &str| c.json("POST", "/auth/verify", "", json!({ "phone": ALI, "code": code })).await;
    let details = async |phone: &str, cnic: &str, consent: bool| c.json("POST", "/auth/code", "", json!({ "phone": phone, "cnic": cnic, "consent": consent })).await.1["error"].clone();
    assert_eq!(details("2001234567", "3520212345671", true).await, "phone");
    assert_eq!(details(ALI, "123", true).await, "cnic");
    assert_eq!(details(ALI, "3520212345671", false).await, "consent");

    // Three wrong tries burn the code, even if the fourth is right.
    let code = c.code(ALI, "3520212345671").await;
    let wrong = if code == "000000" { "111111" } else { "000000" };
    for expect in ["code_wrong", "code_wrong", "code_expired"] {
        assert_eq!(verify(wrong).await.1["error"], expect);
    }
    assert_eq!(verify(&code).await.1["error"], "code_expired");
    // A code works once.
    let code = c.code(ALI, "3520212345671").await;
    let (_, v) = verify(&code).await;
    assert_eq!(v["hasPin"], false);
    assert_eq!(verify(&code).await.0, 401);
    // The right code with someone else's CNIC does not open the account.
    let code = c.code(ALI, "3520299999999").await;
    assert_eq!(verify(&code).await.1["error"], "cnic_mismatch");

    let t = v["token"].as_str().unwrap();
    let pin = async |path: &str, p: &str| c.json("POST", path, t, json!({ "pin": p })).await;
    assert_eq!(pin("/me/pin", "12a4").await.0, 422);
    assert_eq!(pin("/me/pin", "4826").await.0, 204);
    assert_eq!(pin("/me/unlock", "1111").await.1["with"]["left"], 2);
    assert_eq!(pin("/me/unlock", "4826").await.0, 204);
    assert_eq!(pin("/me/unlock", "1111").await.1["with"]["left"], 2);
    assert_eq!(pin("/me/unlock", "2222").await.1["with"]["left"], 1);
    assert_eq!(pin("/me/unlock", "3333").await.1["error"], "pin_ended");
    assert_eq!(pin("/me/unlock", "4826").await.0, 401);

    // Secrets are stored only as hashes.
    let (cnic, pin): (Vec<u8>, String) = sqlx::query_as("SELECT cnic_mac, pin_hash FROM borrowers").fetch_one(&c.app.db).await.unwrap();
    assert!(cnic.len() == 32 && pin.starts_with("$argon2id$"));

    // Five idle minutes (and the one-minute allowance) end the session.
    let t = c.sign_in(ALI).await;
    let idle = async |minutes: i32| {
        sqlx::query("UPDATE sessions SET last_used = now() - make_interval(mins => $1)").bind(minutes).execute(&c.app.db).await.unwrap();
    };
    idle(5).await;
    assert_eq!(c.send("POST", "/me/seen", &t, Body::empty()).await.0, 204);
    idle(6).await;
    assert_eq!(c.send("GET", "/me", &t, Body::empty()).await.0, 401);
}

#[sqlx::test]
async fn refuses_bad_loans_reports_and_offers(db: PgPool) {
    let c = Client::new(db, config(true)).await;
    let t = c.sign_in(ALI).await;
    let tomorrow = json!(today() + Days::new(1));
    for (field, value) in [
        ("lender", json!("  ")),
        ("borrowed", json!(0)),
        ("borrowed", json!(20_000)),
        ("each", json!(-5)),
        ("each", json!(i64::MAX)),
        ("months", json!(0)),
        ("months", json!(61)),
        ("taken", tomorrow.clone()),
        ("firstDue", json!(today() - Days::new(30))),
        ("firstDue", json!("9999-01-01")),
    ] {
        let mut l = qarzilla();
        l[field] = value.clone();
        let (s, v) = c.json("POST", "/loans", &t, l).await;
        assert_eq!((s.as_u16(), v["error"].as_str()), (422, Some("bad_input")), "{field} {value}");
    }
    assert_eq!(c.send("POST", "/reports", &t, Body::from("not a pdf")).await.1["error"], "not_pdf");
    assert_eq!(c.send("POST", "/reports", &t, Body::from(vec![0; 6_000_000])).await.0, 413);
    assert_eq!(c.json("POST", "/calculator", &t, json!({ "lender": "", "amount": 0, "days": 30, "fees": 0 })).await.0, 422);
    assert_eq!(c.json("POST", "/scores", &t, json!({ "bureau": "X", "day": today(), "score": 700, "max": 600 })).await.0, 422);
    // A buy-now-pay-later Lender is recognised, so it does not count towards SECP's app-loan limits.
    let mut l = qarzilla();
    l["lender"] = json!("qistly");
    assert_eq!(c.json("POST", "/loans", &t, l).await.1["loans"][0]["kind"], "bnpl");
}

#[sqlx::test]
async fn the_admin_keeps_the_lender_list(db: PgPool) {
    let c = Client::new(db, config(true)).await;
    let (t, a) = (c.sign_in(ALI).await, c.admin().await);
    let check = async |name: &str| c.send("GET", &format!("/lenders/check?name={name}"), &t, Body::empty()).await.1;
    assert_eq!(check("Qarzilla").await["licensed"], false);
    assert_eq!(check("Nobody%20Knows").await["known"], Value::Null);
    assert_eq!(check("Paisayaar").await["licensed"], true);
    let (_, v) = c.send("GET", "/admin/lenders", &a, Body::empty()).await;
    assert_eq!((v["checksWeek"].as_i64(), v["unknown"][0]["name"].as_str()), (Some(3), Some("Nobody Knows")));

    let entry = json!({ "app": "New App", "company": "New Co", "category": "Nano loans", "status": "approved", "permissions": ["sms"] });
    assert_eq!(c.json("POST", "/admin/lenders", &a, entry.clone()).await.0, 201);
    assert_eq!(c.json("POST", "/admin/lenders", &a, json!({ "app": "new-app", "status": "approved" })).await.1["error"], "lender_exists");
    assert_eq!(c.json("POST", "/admin/lenders", &a, json!({ "app": "X", "status": "great" })).await.0, 422);
    assert_eq!(check("new%20app").await["licensed"], true);

    // Importing a shorter list keeps what fell off it, as "removed", and leaves the demo lenders alone.
    let (s, v) = c.json("POST", "/admin/lenders/import", &a, json!({ "updated": today(), "lenders": [{ "app": "Paisayaar", "company": "P" }, { "app": "Brand New" }] })).await;
    assert_eq!((s.as_u16(), v["added"].as_i64(), v["removed"].as_i64()), (200, Some(1), Some(30)));
    assert_eq!((check("New%20App").await["licensed"].clone(), check("New%20App").await["known"]["status"].clone()), (json!(false), json!("removed")));
    assert_eq!(check("Rozi%20Credit").await["licensed"], true);
    assert_eq!(c.json("POST", "/admin/lenders/import", &a, json!({ "updated": today(), "lenders": [{ "app": "Same" }, { "app": "same" }] })).await.1["error"], "bad_list");

    let (_, v) = c.send("GET", "/admin/borrowers", &a, Body::empty()).await;
    assert!(!v.to_string().contains(ALI) && v[0]["phone"].as_str().unwrap().ends_with("567"), "{v}");
    assert_eq!(c.json("POST", &format!("/admin/borrowers/{}/block", v[0]["id"]), &a, json!({ "blocked": true })).await.0, 204);
    assert_eq!(c.send("GET", "/me", &t, Body::empty()).await.0, 401);
    let code = c.code(ALI, "3520212345671").await;
    assert_eq!(c.json("POST", "/auth/verify", "", json!({ "phone": ALI, "code": code })).await.1["error"], "blocked");
    assert_eq!(c.json("POST", "/admin/login", "", json!({ "email": "admin@creditrack.test", "password": "wrong" })).await.0, 401);
}

/// A stand-in for Expo or Twilio that records what it is sent.
async fn fake(reply: Value) -> (String, Arc<Mutex<Vec<String>>>) {
    let seen = Arc::new(Mutex::new(vec![]));
    let log = seen.clone();
    let r = Router::new().fallback(post(move |body: String| {
        log.lock().unwrap().push(body);
        async move { axum::Json(reply) }
    }));
    let l = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let url = format!("http://{}", l.local_addr().unwrap());
    tokio::spawn(async move { axum::serve(l, r).await.unwrap() });
    (url, seen)
}

#[sqlx::test]
async fn reminders_go_out_once_a_day_until_paid(db: PgPool) {
    let (url, seen) = fake(json!({ "data": [{ "status": "ok" }, { "status": "ok" }] })).await;
    let c = Client::new(db, Config { expo_url: url, ..config(true) }).await;
    let t = c.sign_in(ALI).await;
    c.send("POST", "/reports?sample=true&save=true", &t, Body::empty()).await;
    let (_, v) = c.json("POST", "/loans", &t, qarzilla()).await;
    let late = v["loans"][2]["repayments"][0]["id"].clone();
    assert_eq!(c.json("PUT", "/me/push-token", &t, json!({ "token": "junk" })).await.0, 422);
    c.json("PUT", "/me/push-token", &t, json!({ "token": "ExponentPushToken[abc]" })).await;

    // Qarzilla is 2 days late and Rozi is due in 2 days. Qistly, in 5 days, waits.
    assert_eq!(reminders::send_all(&c.app, today()).await.unwrap(), 2);
    assert_eq!(reminders::send_all(&c.app, today()).await.unwrap(), 0);
    let body = seen.lock().unwrap().join("");
    assert!(body.contains("Qarzilla is 2 days late") && body.contains("Rozi Credit is due in 2 days") && !body.contains("Qistly"), "{body}");
    let (_, v) = c.send("GET", "/me", &t, Body::empty()).await;
    assert_eq!((v["reminders"].as_array().unwrap().len(), v["reminders"][0]["status"].as_str()), (2, Some("sent")));

    c.send("POST", &format!("/repayments/{late}/pay"), &t, Body::empty()).await;
    c.json("PATCH", "/me", &t, json!({ "lang": "ur" })).await;
    assert_eq!(reminders::send_all(&c.app, today() + Days::new(1)).await.unwrap(), 1);
    assert!(seen.lock().unwrap().last().unwrap().contains("Rozi Credit کی قسط"));
    // Signing out stops them reaching this phone.
    c.send("POST", "/me/signout", &t, Body::empty()).await;
    assert_eq!(reminders::send_all(&c.app, today() + Days::new(2)).await.unwrap(), 0);
}

#[sqlx::test]
async fn a_dead_phone_is_forgotten(db: PgPool) {
    let (url, _) = fake(json!({ "data": [{ "status": "error", "details": { "error": "DeviceNotRegistered" } }] })).await;
    let c = Client::new(db, Config { expo_url: url, ..config(true) }).await;
    let t = c.sign_in(ALI).await;
    c.json("POST", "/loans", &t, qarzilla()).await;
    c.json("PUT", "/me/push-token", &t, json!({ "token": "ExponentPushToken[abc]" })).await;
    reminders::send_all(&c.app, today()).await.unwrap();
    let (_, v) = c.send("GET", "/me", &t, Body::empty()).await;
    assert_eq!((v["reminders"][0]["status"].as_str(), v["borrower"]["push"].as_bool()), (Some("failed"), Some(false)));
    // An open browser shows that reminder instead, but not one for a payment that is not due yet or is someone else's.
    let shown = async |t: &str, id: &Value| c.send("POST", &format!("/repayments/{id}/reminded"), t, Body::empty()).await;
    let id = &v["loans"][0]["repayments"][0]["id"];
    assert_eq!(shown(&t, id).await.1["reminders"][0]["status"], "shown");
    assert_eq!(shown(&c.sign_in("3017654321").await, id).await.0, 404);
    let mut later = qarzilla();
    later["firstDue"] = json!(today() + Days::new(9));
    let (_, v) = c.json("POST", "/loans", &t, later).await;
    assert_eq!(shown(&t, &v["loans"][1]["repayments"][0]["id"]).await.0, 404);
}

#[sqlx::test]
async fn real_mode_sends_the_code_by_sms_and_never_shows_it(db: PgPool) {
    let (url, seen) = fake(json!({})).await;
    let c = Client::new(db, Config { twilio: Some(Twilio { url, sid: "AC1".into(), token: "t".into(), from: "+15005550006".into() }), ..config(false) }).await;
    let ask = async || c.json("POST", "/auth/code", "", json!({ "phone": ALI, "cnic": "3520212345671", "consent": true })).await;
    let (s, v) = ask().await;
    assert_eq!((s.as_u16(), v), (200, json!({})));
    let sms = seen.lock().unwrap()[0].clone();
    assert!(sms.contains("To=%2B923001234567"), "{sms}");
    // Asking again at once is refused, so nobody can run up the SMS bill.
    assert_eq!(ask().await.1["error"], "too_many");
    let code: String = sms.split("Body=").nth(1).unwrap().chars().take(6).collect();
    let (s, v) = c.json("POST", "/auth/verify", "", json!({ "phone": ALI, "code": code })).await;
    assert_eq!(s, 200, "{v}");
    // The sample report is a demo feature.
    assert_eq!(c.send("POST", "/reports?sample=true", v["token"].as_str().unwrap(), Body::empty()).await.1["error"], "not_pdf");
}
