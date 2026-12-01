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
    /// Failed admin logins in the current window: (count, window start). Global,
    /// not per-IP: there is one admin and one password.
    pub login_failures: std::sync::Arc<std::sync::Mutex<(u32, std::time::Instant)>>,
}

const LOGIN_MAX_FAILURES: u32 = 10;
const LOGIN_WINDOW: std::time::Duration = std::time::Duration::from_secs(10 * 60);

impl AppState {
    pub fn new(db_path: &str, admin_password: Option<String>, secure_cookies: bool) -> Result<Self, Box<dyn std::error::Error>> {
        let db = db::open(db_path)?;
        taste::migrate(&*db.get()?)?;
        Ok(Self { db, admin_password, secure_cookies, login_failures: std::sync::Arc::new(std::sync::Mutex::new((0, std::time::Instant::now()))) })
    }
}

#[derive(Deserialize)]
struct Login { password: Option<String> }

async fn login(State(state): State<AppState>, jar: CookieJar, Json(b): Json<Login>) -> AppResult<(CookieJar, Json<Value>)> {
    {
        let mut f = state.login_failures.lock().unwrap_or_else(|p| p.into_inner());
        if f.1.elapsed() > LOGIN_WINDOW { *f = (0, std::time::Instant::now()); }
        if f.0 >= LOGIN_MAX_FAILURES {
            return Err(AppError(axum::http::StatusCode::TOO_MANY_REQUESTS, "Too many attempts. Try again in a few minutes.".into()));
        }
    }
    let ok = match (&state.admin_password, &b.password) {
        (Some(expected), Some(given)) if !expected.is_empty() => auth::ct_eq(expected, given),
        _ => false,
    };
    if !ok {
        state.login_failures.lock().unwrap_or_else(|p| p.into_inner()).0 += 1;
        return Err(unauthorized("Wrong password"));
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
