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

/// "2026-12-11T19:00" -> "20261211T190000" (floating local time), plus hours.
fn ics_time(date: &str, add_hours: u32) -> Option<String> {
    let (d, t) = date.split_once('T')?;
    let ymd: Vec<u32> = d.split('-').map(|x| x.parse().ok()).collect::<Option<_>>()?;
    let hm: Vec<u32> = t.split(':').map(|x| x.parse().ok()).collect::<Option<_>>()?;
    let (mut y, mut m, mut day, mut h) = (ymd[0], ymd[1], ymd[2], hm[0] + add_hours);
    if h >= 24 {
        h -= 24;
        day += 1;
        let dim = match m { 2 => if (y % 4 == 0 && y % 100 != 0) || y % 400 == 0 { 29 } else { 28 }, 4 | 6 | 9 | 11 => 30, _ => 31 };
        if day > dim { day = 1; m += 1; if m > 12 { m = 1; y += 1; } }
    }
    Some(format!("{y:04}{m:02}{day:02}T{h:02}{:02}00", hm[1]))
}

fn ics_escape(s: &str) -> String {
    s.replace('\\', "\\\\").replace(';', r"\;").replace(',', "\\,").replace('\n', "\\n")
}

/// Apple / Outlook calendar file for a reservation.
pub async fn calendar(State(state): State<AppState>, Path(id): Path<i64>, Query(q): Query<TokenQuery>, headers: HeaderMap) -> AppResult<axum::response::Response> {
    use axum::response::IntoResponse;
    let token = token_from(&headers, &q);
    let (date, title, theme, party) = tokio::task::spawn_blocking(move || -> AppResult<_> {
        let conn = state.db.get()?;
        if !check_token(&conn, id, &token) { return Err(not_found("Reservation not found")); }
        Ok(conn.query_row(
            "SELECT d.date, d.title, d.theme, r.party_size FROM reservations r JOIN dinners d ON d.id = r.dinner_id WHERE r.id = ?1",
            [id], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, Option<String>>(2)?, r.get::<_, i64>(3)?)))?)
    }).await??;
    let start = ics_time(&date, 0).ok_or_else(|| not_found("Bad date"))?;
    let end = ics_time(&date, 3).ok_or_else(|| not_found("Bad date"))?;
    let mut desc = format!("Party of {party}. Tor cooks, you bring good company (and a drink or a fun household item if you like).");
    if let Some(t) = &theme { desc = format!("Theme: {t}. {desc}"); }
    let location = std::env::var("DINNER_LOCATION").unwrap_or_default();
    let body = format!(
        "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//tors-bored//dinners//EN\r\nCALSCALE:GREGORIAN\r\nBEGIN:VEVENT\r\nUID:reservation-{id}@tors-bored.com\r\nDTSTAMP:{start}\r\nDTSTART:{start}\r\nDTEND:{end}\r\nSUMMARY:{}\r\nDESCRIPTION:{}\r\n{}END:VEVENT\r\nEND:VCALENDAR\r\n",
        ics_escape(&format!("{title} at tor's")), ics_escape(&desc),
        if location.is_empty() { String::new() } else { format!("LOCATION:{}\r\n", ics_escape(&location)) });
    Ok((
        [(axum::http::header::CONTENT_TYPE, "text/calendar; charset=utf-8"),
         (axum::http::header::CONTENT_DISPOSITION, "attachment; filename=\"tors-dinner.ics\"")],
        body,
    ).into_response())
}

#[cfg(test)]
mod tests {
    #[test]
    fn ics_times() {
        assert_eq!(super::ics_time("2026-12-11T19:00", 0).unwrap(), "20261211T190000");
        assert_eq!(super::ics_time("2026-12-31T22:30", 3).unwrap(), "20270101T013000");
        assert_eq!(super::ics_time("2028-02-28T23:00", 3).unwrap(), "20280229T020000");
    }
}
