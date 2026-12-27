use anyhow::{Context, Result, anyhow};
use creditrack_server::{App, Config, admin, app, borrower, logic, reminders, report, router, today};
use sqlx::PgPool;
use std::net::SocketAddr;
use tracing_subscriber::{
    filter::{LevelFilter, Targets},
    layer::SubscriberExt,
    util::SubscriberInitExt,
};

#[tokio::main]
async fn main() -> Result<()> {
    // Used by app/scripts/make-sample.ts:  sample-report 2027-01-05
    if let [_, cmd, day] = &std::env::args().collect::<Vec<_>>()[..]
        && cmd == "sample-report"
    {
        println!("{}", report::sample_text(day.parse()?));
        return Ok(());
    }
    // The model runtime and the database driver only speak up when something is wrong.
    let levels = Targets::new().with_default(LevelFilter::INFO).with_target("ort", LevelFilter::WARN).with_target("sqlx", LevelFilter::WARN);
    tracing_subscriber::registry().with(tracing_subscriber::fmt::layer().with_target(false)).with(levels).init();
    let url = std::env::var("DATABASE_URL").context("Set DATABASE_URL to a PostgreSQL database.")?;
    let db = PgPool::connect(&url).await.context("Could not reach the database.")?;
    sqlx::migrate!().run(&db).await?;
    let app = app(db, Config::from_env()?)?;
    prepare(&app).await.map_err(|e| anyhow!("{e:?}"))?;

    tokio::spawn(reminders::run(app.clone()));
    let port: u16 = std::env::var("PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8080);
    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port)).await?;
    tracing::info!("CrediTrack server on port {port}{}", if app.cfg.demo { " (demo mode: sign-in codes are shown on screen)" } else { "" });
    axum::serve(listener, router(app).into_make_service_with_connect_info::<SocketAddr>()).await?;
    Ok(())
}

/// First run: SECP's list, the admin account and, in demo mode, the invented lenders and simulated borrowers.
async fn prepare(app: &App) -> creditrack_server::Api<()> {
    if sqlx::query_scalar!("SELECT count(*) AS \"n!\" FROM lenders").fetch_one(&app.db).await? == 0 {
        admin::import_list(app, &serde_json::from_str(include_str!("../data/secp-list.json"))?).await?;
    }
    if let (Ok(email), Ok(password)) = (std::env::var("ADMIN_EMAIL"), std::env::var("ADMIN_PASSWORD")) {
        admin::create(app, &email, password).await?;
    }
    if app.cfg.demo {
        seed_demo(app).await?;
    }
    Ok(())
}

async fn seed_demo(app: &App) -> creditrack_server::Api<()> {
    let day = today();
    let none: &[String] = &[];
    let risky = ["contacts", "photos", "sms"].map(String::from);
    for (name, category, status, permissions) in [("Rozi Credit", "Nano loans", "approved", none), ("Qistly", "Buy now, pay later", "approved", none), ("Qarzilla", "Nano loans", "not_approved", &risky)] {
        sqlx::query!("INSERT INTO lenders (app, company, category, status, permissions, demo, updated) VALUES ($1, 'Fictional lender for the demo', $2, $3, $4, TRUE, $5) ON CONFLICT DO NOTHING", name, category, status, permissions, day)
            .execute(&app.db)
            .await?;
    }
    if sqlx::query_scalar!("SELECT count(*) AS \"n!\" FROM borrowers WHERE demo").fetch_one(&app.db).await? > 0 {
        return Ok(());
    }
    // The simulated borrowers from ml/, moved so their "today" is today.
    #[derive(serde::Deserialize)]
    struct Case {
        today: logic::Day,
        loans: Vec<logic::Loan>,
    }
    let cases: Vec<Case> = serde_json::from_str(include_str!("../model/golden.json"))?;
    let mut tx = app.db.begin().await?;
    // A few simulated histories run to dozens of loans; the panel shows the ordinary ones.
    for (i, mut c) in cases.into_iter().filter(|c| c.loans.len() <= 12).enumerate() {
        let shift = day - c.today;
        let id = sqlx::query_scalar!("INSERT INTO borrowers (phone, cnic_mac, name, demo) VALUES ($1, ''::bytea, 'Demo Borrower', TRUE) ON CONFLICT DO NOTHING RETURNING id", format!("300000{:04}", i)).fetch_optional(&mut *tx).await?;
        let Some(id) = id else { continue };
        for l in &mut c.loans {
            l.source = "self".into();
            l.taken += shift;
            l.repayments.iter_mut().for_each(|r| {
                r.due += shift;
                r.paid_on = r.paid_on.map(|p| p + shift);
            });
            borrower::save_loan(&mut tx, id, l).await?;
        }
        // They joined with their first loan and were last seen when they last borrowed or paid.
        let days = || c.loans.iter().flat_map(|l| l.repayments.iter().filter_map(|r| r.paid_on).chain([l.taken]));
        if let (Some(first), Some(last)) = (days().min(), days().max()) {
            sqlx::query!("UPDATE borrowers SET created_at = $1::date, last_seen = $2::date WHERE id = $3", first, last, id).execute(&mut *tx).await?;
        }
    }
    tx.commit().await?;
    let ids = sqlx::query_scalar!("SELECT id FROM borrowers WHERE demo").fetch_all(&app.db).await?;
    for id in ids {
        let loans = borrower::load_loans(&mut *app.db.acquire().await?, id).await?;
        borrower::snapshot(app, id, &loans, day).await?;
    }
    Ok(())
}
