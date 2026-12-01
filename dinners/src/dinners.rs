use axum::{extract::{Path, State}, http::StatusCode, Json};
use axum_extra::extract::cookie::CookieJar;
use rusqlite::{Connection, OptionalExtension, Row};
use serde::Deserialize;
use serde_json::{json, Value};
use crate::{auth::require_admin, error::*, reservations::{clean, guest_names, seats_taken}, AppState};

/// tor's one-bedroom fits 6 to 10 now, maybe 12 in spring.
const MAX_SEATS: f64 = 12.0;

const COLS: &str = "d.id, d.date, d.title, d.theme, d.description, d.capacity, d.created_at, \
  (SELECT COALESCE(SUM(party_size),0) FROM reservations r WHERE r.dinner_id = d.id AND r.cancelled_at IS NULL)";

fn row_json(r: &Row) -> rusqlite::Result<Value> {
    let capacity: i64 = r.get(5)?;
    let taken: i64 = r.get(7)?;
    Ok(json!({ "id": r.get::<_, i64>(0)?, "date": r.get::<_, String>(1)?, "title": r.get::<_, String>(2)?,
        "theme": r.get::<_, Option<String>>(3)?, "description": r.get::<_, Option<String>>(4)?, "capacity": capacity,
        "created_at": r.get::<_, String>(6)?, "seats_taken": taken, "seats_left": (capacity - taken).max(0) }))
}

fn one(conn: &Connection, id: i64) -> AppResult<Value> {
    conn.query_row(&format!("SELECT {COLS} FROM dinners d WHERE d.id = ?1"), [id], row_json)
        .optional()?.ok_or_else(|| not_found("Dinner not found"))
}

/// Run blocking SQLite work off the async runtime.
async fn blocking<T: Send + 'static>(state: AppState, f: impl FnOnce(&mut Connection) -> AppResult<T> + Send + 'static) -> AppResult<T> {
    tokio::task::spawn_blocking(move || { let mut c = state.db.get()?; f(&mut c) }).await?
}

// ---------- public ----------
pub async fn list_upcoming(State(state): State<AppState>) -> AppResult<Json<Value>> {
    blocking(state, |c| {
        let mut s = c.prepare_cached(&format!(
            "SELECT {COLS} FROM dinners d WHERE d.date >= strftime('%Y-%m-%dT%H:%M','now','localtime','-6 hours') ORDER BY d.date"))?;
        let rows: Vec<Value> = s.query_map([], row_json)?.collect::<Result<_, _>>()?;
        Ok(Json(Value::Array(rows)))
    }).await
}

pub async fn get_one(State(state): State<AppState>, Path(id): Path<i64>) -> AppResult<Json<Value>> {
    blocking(state, move |c| Ok(Json(one(c, id)?))).await
}

// ---------- admin ----------
#[derive(Deserialize)]
pub struct DinnerInput { date: Option<String>, title: Option<String>, theme: Option<String>, description: Option<String>, capacity: Option<f64> }
struct Valid { date: String, title: String, theme: Option<String>, description: Option<String>, capacity: i64 }

fn validate(b: &DinnerInput) -> AppResult<Valid> {
    let date = clean(&b.date, 16);
    let ok_date = date.len() == 16 && date.bytes().enumerate().all(|(i, ch)| match i {
        4 | 7 => ch == b'-', 10 => ch == b'T', 13 => ch == b':', _ => ch.is_ascii_digit() });
    if !ok_date { return Err(bad("Pick a date and time")); }
    let title = clean(&b.title, 120);
    if title.is_empty() { return Err(bad("Give the dinner a title")); }
    let cap = b.capacity.unwrap_or(0.0);
    if cap.fract() != 0.0 || !(1.0..=MAX_SEATS).contains(&cap) { return Err(bad(format!("Seats should be 1 to {MAX_SEATS}"))); }
    let opt = |s: String| if s.is_empty() { None } else { Some(s) };
    Ok(Valid { date, title, theme: opt(clean(&b.theme, 120)), description: opt(clean(&b.description, 2000)), capacity: cap as i64 })
}

pub async fn admin_list(State(state): State<AppState>, jar: CookieJar) -> AppResult<Json<Value>> {
    require_admin(&jar, &state)?;
    blocking(state, |c| {
        let mut s = c.prepare(&format!("SELECT {COLS} FROM dinners d ORDER BY d.date"))?;
        let mut dinners: Vec<Value> = s.query_map([], row_json)?.collect::<Result<_, _>>()?;
        let mut rs = c.prepare_cached(
            "SELECT id, name, email, party_size, created_at, cancelled_at FROM reservations WHERE dinner_id = ?1 ORDER BY created_at, id")?;
        for d in dinners.iter_mut() {
            let id = d["id"].as_i64().unwrap_or_default();
            let mut list: Vec<Value> = rs.query_map([id], |r| Ok(json!({ "id": r.get::<_, i64>(0)?, "name": r.get::<_, String>(1)?,
                "email": r.get::<_, String>(2)?, "party_size": r.get::<_, i64>(3)?, "created_at": r.get::<_, String>(4)?,
                "cancelled_at": r.get::<_, Option<String>>(5)? })))?.collect::<Result<_, _>>()?;
            for r in list.iter_mut() { r["guests"] = json!(guest_names(c, r["id"].as_i64().unwrap_or_default())?); }
            d["reservations"] = Value::Array(list);
        }
        Ok(Json(Value::Array(dinners)))
    }).await
}

pub async fn create(State(state): State<AppState>, jar: CookieJar, Json(b): Json<DinnerInput>) -> AppResult<(StatusCode, Json<Value>)> {
    require_admin(&jar, &state)?;
    let v = validate(&b)?;
    blocking(state, move |c| {
        c.execute("INSERT INTO dinners (date, title, theme, description, capacity) VALUES (?1, ?2, ?3, ?4, ?5)",
            (&v.date, &v.title, &v.theme, &v.description, v.capacity))?;
        Ok((StatusCode::CREATED, Json(one(c, c.last_insert_rowid())?)))
    }).await
}

pub async fn update(State(state): State<AppState>, jar: CookieJar, Path(id): Path<i64>, Json(b): Json<DinnerInput>) -> AppResult<Json<Value>> {
    require_admin(&jar, &state)?;
    let v = validate(&b)?;
    blocking(state, move |c| {
        let taken = seats_taken(c, id)?;
        if v.capacity < taken { return Err(bad(format!("Already {taken} seats booked"))); }
        let n = c.execute("UPDATE dinners SET date=?1, title=?2, theme=?3, description=?4, capacity=?5 WHERE id=?6",
            (&v.date, &v.title, &v.theme, &v.description, v.capacity, id))?;
        if n == 0 { return Err(not_found("Dinner not found")); }
        Ok(Json(one(c, id)?))
    }).await
}

pub async fn delete(State(state): State<AppState>, jar: CookieJar, Path(id): Path<i64>) -> AppResult<Json<Value>> {
    require_admin(&jar, &state)?;
    blocking(state, move |c| { c.execute("DELETE FROM dinners WHERE id = ?1", [id])?; Ok(Json(json!({ "ok": true }))) }).await
}

pub async fn admin_cancel_reservation(State(state): State<AppState>, jar: CookieJar, Path(id): Path<i64>) -> AppResult<Json<Value>> {
    require_admin(&jar, &state)?;
    blocking(state, move |c| {
        c.execute("UPDATE reservations SET cancelled_at = datetime('now') WHERE id = ?1 AND cancelled_at IS NULL", [id])?;
        Ok(Json(json!({ "ok": true })))
    }).await
}
