pub mod auth;
pub mod db;
pub mod dinners;
pub mod error;
pub mod reservations;
pub mod taste;

use axum::{extract::State, http::{header, HeaderValue}, routing::{get, post}, Json, Router};
use axum_extra::extract::cookie::{Cookie, CookieJar};
use serde::Deserialize;
use serde_json::{json, Value};
use tower_http::{compression::CompressionLayer, services::ServeDir, set_header::SetResponseHeaderLayer};
use error::*;

#[derive(Clone)]
pub struct AppState {
    pub db: db::Pool,
    pub admin_password: Option<String>,
    pub secure_cookies: bool,
    /// Failed admin logins per client IP: ip -> (count, window start).
    pub login_failures: std::sync::Arc<std::sync::Mutex<std::collections::HashMap<String, (u32, std::time::Instant)>>>,
}

const LOGIN_MAX_FAILURES: u32 = 10;
const LOGIN_GLOBAL_MAX_FAILURES: u32 = 100;
const LOGIN_WINDOW: std::time::Duration = std::time::Duration::from_secs(10 * 60);

impl AppState {
    pub fn new(db_path: &str, admin_password: Option<String>, secure_cookies: bool) -> Result<Self, Box<dyn std::error::Error>> {
        let db = db::open(db_path)?;
        taste::migrate(&*db.get()?)?;
        Ok(Self { db, admin_password, secure_cookies, login_failures: Default::default() })
    }
}

#[derive(Deserialize)]
struct Login { password: Option<String> }

async fn login(State(state): State<AppState>, headers: axum::http::HeaderMap, jar: CookieJar, Json(b): Json<Login>) -> AppResult<(CookieJar, Json<Value>)> {
    // Caddy overwrites X-Forwarded-For with the real client address.
    let ip = auth::header_str(&headers, "x-forwarded-for").and_then(|v| v.split(',').next()).unwrap_or("direct").trim().to_string();
    let ok = match (&state.admin_password, &b.password) {
        (Some(expected), Some(given)) if !expected.is_empty() => auth::ct_eq(expected, given),
        _ => false,
    };
    {
        // One lock for check + update, so parallel guesses can't slip past the cap.
        let mut map = state.login_failures.lock().unwrap_or_else(|p| p.into_inner());
        map.retain(|_, (_, start)| start.elapsed() < LOGIN_WINDOW);
        // Backstop against IP rotation: a high global cap (the password is long and random,
        // so this only needs to stop a flood, not a determined guesser).
        let total: u32 = map.values().map(|(n, _)| *n).sum();
        // Strict for everyone (even a correct password) so the 429 can't act as an oracle;
        // a multi-IP flood can lock the admin out for one window, which is acceptable here.
        if total >= LOGIN_GLOBAL_MAX_FAILURES || map.len() >= 10_000 {
            return Err(AppError(axum::http::StatusCode::TOO_MANY_REQUESTS, "Too many attempts. Try again in a few minutes.".into()));
        }
        let entry = map.entry(ip.clone()).or_insert((0, std::time::Instant::now()));
        if entry.0 >= LOGIN_MAX_FAILURES {
            return Err(AppError(axum::http::StatusCode::TOO_MANY_REQUESTS, "Too many attempts. Try again in a few minutes.".into()));
        }
        if !ok {
            entry.0 += 1;
            return Err(unauthorized("Wrong password"));
        }
        map.remove(&ip);
    }
    let token = auth::new_session(&state)?;
    Ok((jar.add(auth::session_cookie(token, state.secure_cookies)), Json(json!({ "ok": true }))))
}

async fn logout(State(state): State<AppState>, jar: CookieJar) -> AppResult<(CookieJar, Json<Value>)> {
    if let Some(c) = jar.get(auth::COOKIE) {
        state.db.get()?.execute("DELETE FROM admin_sessions WHERE token = ?1", [c.value()])?;
    }
    Ok((jar.remove(Cookie::build(auth::COOKIE).path("/")), Json(json!({ "ok": true }))))
}

async fn me(State(state): State<AppState>, jar: CookieJar) -> AppResult<Json<Value>> {
    Ok(Json(json!({ "admin": auth::is_admin(&jar, &state)? })))
}

pub fn app(state: AppState, public_dir: &str) -> Router {
    let api = Router::new()
        .route("/dinners", get(dinners::list_upcoming))
        .route("/dinners/{id}", get(dinners::get_one))
        .route("/reservations", post(reservations::create))
        .route("/reservations/{id}", get(reservations::get_one))
        .route("/reservations/{id}/cancel", post(reservations::cancel))
        .route("/reservations/{id}/calendar.ics", get(reservations::calendar))
        .route("/admin/login", post(login))
        .route("/admin/logout", post(logout))
        .route("/admin/me", get(me))
        .route("/admin/dinners", get(dinners::admin_list).post(dinners::create))
        .route("/admin/dinners/{id}", axum::routing::put(dinners::update).delete(dinners::delete))
        .route("/admin/reservations/{id}/cancel", post(dinners::admin_cancel_reservation))
        .merge(taste::router())
        .fallback(|| async { AppError(axum::http::StatusCode::NOT_FOUND, "Not found".into()) })
        .layer(SetResponseHeaderLayer::overriding(header::CACHE_CONTROL, HeaderValue::from_static("no-store")))
        .with_state(state);

    Router::new()
        .nest("/api", api)
        .fallback_service(ServeDir::new(public_dir).precompressed_gzip())
        .layer(axum::extract::DefaultBodyLimit::max(100 * 1024))
        .layer(CompressionLayer::new())
}
