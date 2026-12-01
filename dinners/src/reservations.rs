use axum::{extract::{Path, Query, State}, http::{HeaderMap, StatusCode}, Json};
use rusqlite::{Connection, OptionalExtension, TransactionBehavior};
use serde::Deserialize;
use serde_json::{json, Value};
use crate::{auth, error::*, AppState};

pub const MAX_PLUS_ONES: usize = 3;

pub fn clean(s: &Option<String>, max: usize) -> String {
    s.as_deref().unwrap_or("").trim().chars().take(max).collect()
}
fn is_email(s: &str) -> bool {
    let Some((user, domain)) = s.split_once('@') else { return false };
    !user.is_empty() && !s.contains(char::is_whitespace) && domain.contains('.') && !domain.starts_with('.') && !domain.ends_with('.') && !domain.contains('@')
}

/// True when `token` is the secret for this reservation. Used by the menu game too.
pub fn check_token(conn: &Connection, reservation_id: i64, token: &str) -> bool {
    let stored: Option<String> = conn
        .query_row("SELECT token FROM reservations WHERE id = ?1", [reservation_id], |r| r.get(0))
        .optional().ok().flatten();
    stored.is_some_and(|s| auth::ct_eq(&s, token))
}

pub fn seats_taken(conn: &Connection, dinner_id: i64) -> rusqlite::Result<i64> {
    conn.query_row(
        "SELECT COALESCE(SUM(party_size),0) FROM reservations WHERE dinner_id = ?1 AND cancelled_at IS NULL",
        [dinner_id], |r| r.get(0))
}

#[derive(Deserialize)]
pub struct NewReservation { dinner_id: Option<i64>, name: Option<String>, email: Option<String>, guests: Option<Vec<String>> }

pub async fn create(State(state): State<AppState>, Json(body): Json<NewReservation>) -> AppResult<(StatusCode, Json<Value>)> {
    let name = clean(&body.name, 80);
    let email = clean(&body.email, 160).to_lowercase();
    let guests: Vec<String> = body.guests.unwrap_or_default().iter()
        .map(|g| g.trim().chars().take(80).collect::<String>()).filter(|g| !g.is_empty()).collect();
    if name.is_empty() { return Err(bad("Tell us your name")); }
    if !is_email(&email) { return Err(bad("That email looks off")); }
    if guests.len() > MAX_PLUS_ONES { return Err(bad(format!("You can bring up to {MAX_PLUS_ONES} guests"))); }
    let dinner_id = body.dinner_id.unwrap_or(0);
    let party = 1 + guests.len() as i64;
    let token = auth::random_hex(16);

    let st = state.clone();
    let (id, token, guests, name, email) = tokio::task::spawn_blocking(move || -> AppResult<_> {
        let mut conn = st.db.get()?;
        // IMMEDIATE takes the write lock up front, so the seat check and insert can't race.
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let cap: Option<i64> = tx.query_row("SELECT capacity FROM dinners WHERE id = ?1", [dinner_id], |r| r.get(0)).optional()?;
        let cap = cap.ok_or_else(|| not_found("Dinner not found"))?;
        let left = cap - seats_taken(&tx, dinner_id)?;
        if party > left {
            return Err(conflict(if left <= 0 { "This dinner is full".into() } else { format!("Only {left} seat{} left", if left == 1 { "" } else { "s" }) }));
        }
        let res = tx.execute(
            "INSERT INTO reservations (dinner_id, name, email, party_size, token) VALUES (?1, ?2, ?3, ?4, ?5)",
            (dinner_id, &name, &email, party, &token));
        if let Err(rusqlite::Error::SqliteFailure(e, _)) = &res {
            if e.code == rusqlite::ErrorCode::ConstraintViolation { return Err(conflict("You're already booked for this dinner")); }
        }
        res?;
        let id = tx.last_insert_rowid();
        {
            let mut add = tx.prepare("INSERT INTO reservation_guests (reservation_id, name) VALUES (?1, ?2)")?;
            for g in &guests { add.execute((id, g))?; }
        }
        tx.commit()?;
        Ok((id, token, guests, name, email))
    }).await??;

    Ok((StatusCode::CREATED, Json(json!({
        "reservation": { "id": id, "token": token, "dinner_id": dinner_id, "name": name, "email": email, "party_size": party, "guests": guests },
        "next": format!("/menu-quiz.html?r={id}&t={token}"),
    }))))
}

#[derive(Deserialize)]
pub struct TokenQuery { t: Option<String> }

fn token_from(headers: &HeaderMap, q: &TokenQuery) -> String {
    auth::header_str(headers, "x-reservation-token").map(str::to_string).or_else(|| q.t.clone()).unwrap_or_default()
}

pub async fn get_one(State(state): State<AppState>, Path(id): Path<i64>, Query(q): Query<TokenQuery>, headers: HeaderMap) -> AppResult<Json<Value>> {
    let token = token_from(&headers, &q);
    tokio::task::spawn_blocking(move || -> AppResult<Json<Value>> {
        let conn = state.db.get()?;
        if !check_token(&conn, id, &token) { return Err(not_found("Reservation not found")); }
        let r = conn.query_row(
            "SELECT id, dinner_id, name, email, party_size, created_at, cancelled_at FROM reservations WHERE id = ?1", [id],
            |r| Ok(json!({ "id": r.get::<_, i64>(0)?, "dinner_id": r.get::<_, i64>(1)?, "name": r.get::<_, String>(2)?,
                "email": r.get::<_, String>(3)?, "party_size": r.get::<_, i64>(4)?, "created_at": r.get::<_, String>(5)?,
                "cancelled_at": r.get::<_, Option<String>>(6)? })))?;
        let guests = guest_names(&conn, id)?;
        let dinner_id = r["dinner_id"].as_i64().unwrap_or_default();
        let dinner = conn.query_row("SELECT id, date, title, theme, description FROM dinners WHERE id = ?1", [dinner_id],
            |d| Ok(json!({ "id": d.get::<_, i64>(0)?, "date": d.get::<_, String>(1)?, "title": d.get::<_, String>(2)?,
                "theme": d.get::<_, Option<String>>(3)?, "description": d.get::<_, Option<String>>(4)? })))?;
        let mut r = r; r["guests"] = json!(guests);
        Ok(Json(json!({ "reservation": r, "dinner": dinner })))
    }).await?
}

pub fn guest_names(conn: &Connection, reservation_id: i64) -> rusqlite::Result<Vec<String>> {
    let mut s = conn.prepare_cached("SELECT name FROM reservation_guests WHERE reservation_id = ?1 ORDER BY id")?;
    s.query_map([reservation_id], |r| r.get(0))?.collect()
}

pub async fn cancel(State(state): State<AppState>, Path(id): Path<i64>, Query(q): Query<TokenQuery>, headers: HeaderMap) -> AppResult<Json<Value>> {
    let token = token_from(&headers, &q);
    tokio::task::spawn_blocking(move || -> AppResult<Json<Value>> {
        let conn = state.db.get()?;
        if !check_token(&conn, id, &token) { return Err(not_found("Reservation not found")); }
        conn.execute("UPDATE reservations SET cancelled_at = datetime('now') WHERE id = ?1 AND cancelled_at IS NULL", [id])?;
        Ok(Json(json!({ "ok": true })))
    }).await?
}
