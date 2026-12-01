use axum::{http::StatusCode, response::{IntoResponse, Response}, Json};
use serde_json::json;

/// Every handler error becomes `{ "error": "..." }` with a status code.
#[derive(Debug)]
pub struct AppError(pub StatusCode, pub String);

pub type AppResult<T> = Result<T, AppError>;

pub fn bad(msg: impl Into<String>) -> AppError { AppError(StatusCode::BAD_REQUEST, msg.into()) }
pub fn not_found(msg: impl Into<String>) -> AppError { AppError(StatusCode::NOT_FOUND, msg.into()) }
pub fn conflict(msg: impl Into<String>) -> AppError { AppError(StatusCode::CONFLICT, msg.into()) }
pub fn unauthorized(msg: impl Into<String>) -> AppError { AppError(StatusCode::UNAUTHORIZED, msg.into()) }

fn internal(e: impl std::fmt::Display) -> AppError {
    eprintln!("internal error: {e}");
    AppError(StatusCode::INTERNAL_SERVER_ERROR, "Something went wrong".into())
}

impl From<rusqlite::Error> for AppError { fn from(e: rusqlite::Error) -> Self { internal(e) } }
impl From<r2d2::Error> for AppError { fn from(e: r2d2::Error) -> Self { internal(e) } }
impl From<tokio::task::JoinError> for AppError { fn from(e: tokio::task::JoinError) -> Self { internal(e) } }

impl IntoResponse for AppError {
    fn into_response(self) -> Response { (self.0, Json(json!({ "error": self.1 }))).into_response() }
}
