//! Taste game + menu brief for tors-bored.com.
//!
//! Merged under /api by the main router:
//!   POST /api/taste                   guest saves one person's game answers
//!   GET  /api/dinners/{id}/taste      admin: raw answers + computed table summary
//!   POST /api/dinners/{id}/menu-brief admin: asks Claude for a menu brief
//!
//! The menu brief calls an LLM. Providers, picked by MENU_BRIEF_PROVIDER
//! (`deepseek`, `anthropic`, or unset = auto):
//!   - DeepSeek (OpenAI-compatible): DEEPSEEK_API_KEY, model MENU_BRIEF_DEEPSEEK_MODEL (default deepseek-chat)
//!   - Anthropic: ANTHROPIC_API_KEY, model MENU_BRIEF_MODEL (default claude-opus-5-5)
//! Auto tries DeepSeek first when its key is set, then falls back to Anthropic.
//! With no key at all, the endpoint still returns the computed summary.
//! Allergies and diets are always computed here in code, never left to the model.

use std::collections::BTreeMap;

use axum::{
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use axum_extra::extract::CookieJar;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::AppState;

const SCHEMA: &str = include_str!("menu_brief_schema.json");
const SYSTEM_PROMPT: &str = include_str!("menu_brief_prompt.txt");
const DEFAULT_MODEL: &str = "claude-opus-5-5";
const DEFAULT_DEEPSEEK_MODEL: &str = "deepseek-chat";

type ApiResult = Result<Json<Value>, Response>;

fn err(code: StatusCode, msg: impl Into<String>) -> Response {
    (code, Json(json!({ "error": msg.into() }))).into_response()
}
fn internal(e: impl std::fmt::Display) -> Response {
    eprintln!("taste: internal error: {e}");
    err(StatusCode::INTERNAL_SERVER_ERROR, "Something went wrong")
}

pub fn migrate(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS taste_answers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reservation_id INTEGER NOT NULL REFERENCES reservations(id),
            guest_name TEXT NOT NULL,
            is_plus_one INTEGER NOT NULL DEFAULT 0,
            answers TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            UNIQUE (reservation_id, guest_name)
        );
        CREATE TABLE IF NOT EXISTS menu_briefs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            dinner_id INTEGER NOT NULL REFERENCES dinners(id),
            brief TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );",
    )
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/taste", post(save_answers))
        .route("/dinners/{id}/taste", get(dinner_taste))
        .route("/dinners/{id}/menu-brief", post(menu_brief))
}

// ---------- answers ----------

/// What the game sends. Unknown fields are ignored; strings are clipped.
#[derive(Debug, Default, Deserialize, Serialize, Clone)]
#[serde(default, rename_all = "camelCase")]
pub struct Answers {
    pub vibe: Option<String>,
    pub theme_pick: Option<String>,
    pub spice: Option<u8>,
    pub adventurous: Option<u8>,
    pub loves: Vec<String>,
    pub meh: Vec<String>,
    pub nopes: Vec<String>,
    pub allergies: Vec<String>,
    pub allergy_notes: String,
    pub dietary: Vec<String>,
    pub dessert_pick: Option<String>,
    pub dream_bite: String,
    pub help_cook: Option<String>,
    pub bringing: Option<String>,
    pub bringing_note: String,
}

fn clip(s: &str, n: usize) -> String {
    s.chars().take(n).collect::<String>().trim().to_string()
}
fn clip_opt(s: &Option<String>, n: usize) -> Option<String> {
    s.as_deref().map(|x| clip(x, n)).filter(|x| !x.is_empty())
}
fn clip_list(v: &[String], max: usize) -> Vec<String> {
    v.iter().take(max).map(|x| clip(x, 60)).filter(|x| !x.is_empty()).collect()
}

impl Answers {
    pub fn cleaned(&self) -> Self {
        Self {
            vibe: clip_opt(&self.vibe, 20),
            theme_pick: clip_opt(&self.theme_pick, 60),
            spice: self.spice.filter(|x| *x <= 4),
            adventurous: self.adventurous.filter(|x| *x <= 4),
            loves: clip_list(&self.loves, 30),
            meh: clip_list(&self.meh, 30),
            nopes: clip_list(&self.nopes, 30),
            allergies: clip_list(&self.allergies, 15),
            allergy_notes: clip(&self.allergy_notes, 200),
            dietary: clip_list(&self.dietary, 10),
            dessert_pick: clip_opt(&self.dessert_pick, 60),
            dream_bite: clip(&self.dream_bite, 80),
            help_cook: clip_opt(&self.help_cook, 60),
            bringing: clip_opt(&self.bringing, 60),
            bringing_note: clip(&self.bringing_note, 80),
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaveBody {
    reservation_id: i64,
    guest_name: String,
    #[serde(default)]
    is_plus_one: bool,
    answers: Answers,
}

async fn save_answers(State(state): State<AppState>, headers: HeaderMap, Json(body): Json<SaveBody>) -> ApiResult {
    let token = headers.get("x-reservation-token").and_then(|v| v.to_str().ok()).unwrap_or("");
    let conn = state.db.get().map_err(internal)?;
    if token.is_empty() || !crate::reservations::check_token(&conn, body.reservation_id, token) {
        return Err(err(StatusCode::FORBIDDEN, "Reservation not found or token mismatch"));
    }
    let (booker, cancelled): (String, Option<String>) = conn
        .query_row("SELECT name, cancelled_at FROM reservations WHERE id = ?1", [body.reservation_id], |r| Ok((r.get(0)?, r.get(1)?)))
        .map_err(internal)?;
    if cancelled.is_some() {
        return Err(err(StatusCode::CONFLICT, "Reservation was cancelled"));
    }
    let name = clip(&body.guest_name, 80);
    let mut allowed = vec![booker];
    let mut stmt = conn.prepare("SELECT name FROM reservation_guests WHERE reservation_id = ?1").map_err(internal)?;
    for n in stmt.query_map([body.reservation_id], |r| r.get::<_, String>(0)).map_err(internal)? {
        allowed.push(n.map_err(internal)?);
    }
    if name.is_empty() || !allowed.contains(&name) {
        return Err(err(StatusCode::BAD_REQUEST, "guestName is not on this reservation"));
    }
    let answers = serde_json::to_string(&body.answers.cleaned()).map_err(internal)?;
    conn.execute(
        "INSERT INTO taste_answers (reservation_id, guest_name, is_plus_one, answers) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (reservation_id, guest_name) DO UPDATE
           SET answers = excluded.answers, is_plus_one = excluded.is_plus_one, created_at = datetime('now')",
        params![body.reservation_id, name, body.is_plus_one as i64, answers],
    )
    .map_err(internal)?;
    Ok(Json(json!({ "ok": true })))
}

// ---------- table data ----------

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Dinner {
    pub id: i64,
    pub date: String,
    pub title: String,
    pub theme: Option<String>,
    pub description: Option<String>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Guest {
    pub name: String,
    pub is_plus_one: bool,
    #[serde(flatten)]
    pub answers: Answers,
}

pub struct Table {
    pub dinner: Dinner,
    pub guests: Vec<Guest>,
    pub seats_booked: i64,
}

fn load_table(conn: &Connection, dinner_id: i64) -> rusqlite::Result<Option<Table>> {
    let dinner = conn
        .query_row(
            "SELECT id, date, title, theme, description FROM dinners WHERE id = ?1",
            [dinner_id],
            |r| Ok(Dinner { id: r.get(0)?, date: r.get(1)?, title: r.get(2)?, theme: r.get(3)?, description: r.get(4)? }),
        )
        .optional()?;
    let Some(dinner) = dinner else { return Ok(None) };
    let mut stmt = conn.prepare(
        "SELECT t.guest_name, t.is_plus_one, t.answers
         FROM taste_answers t JOIN reservations r ON r.id = t.reservation_id
         WHERE r.dinner_id = ?1 AND r.cancelled_at IS NULL ORDER BY t.id",
    )?;
    let guests = stmt
        .query_map([dinner_id], |r| {
            let raw: String = r.get(2)?;
            Ok(Guest { name: r.get(0)?, is_plus_one: r.get::<_, i64>(1)? != 0, answers: serde_json::from_str(&raw).unwrap_or_default() })
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    let seats_booked = conn.query_row(
        "SELECT COALESCE(SUM(party_size), 0) FROM reservations WHERE dinner_id = ?1 AND cancelled_at IS NULL",
        [dinner_id],
        |r| r.get(0),
    )?;
    Ok(Some(Table { dinner, guests, seats_booked }))
}

/// Deterministic summary. Allergies and diets live here so they are never lost.
pub fn summarize(guests: &[Guest]) -> Value {
    fn tally<'a>(it: impl Iterator<Item = &'a str>) -> Vec<(String, u32)> {
        let mut m: BTreeMap<String, u32> = BTreeMap::new();
        for x in it.filter(|x| !x.is_empty()) {
            *m.entry(x.to_string()).or_default() += 1;
        }
        let mut v: Vec<_> = m.into_iter().collect();
        v.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
        v
    }
    let avg = |f: fn(&Answers) -> Option<u8>| {
        let v: Vec<f64> = guests.iter().filter_map(|g| f(&g.answers)).map(f64::from).collect();
        (!v.is_empty()).then(|| (v.iter().sum::<f64>() / v.len() as f64 * 10.0).round() / 10.0)
    };
    json!({
        "responses": guests.len(),
        "allergies": guests.iter()
            .filter(|g| !g.answers.allergies.is_empty() || !g.answers.allergy_notes.is_empty())
            .map(|g| json!({ "guest": g.name, "allergies": g.answers.allergies, "notes": g.answers.allergy_notes }))
            .collect::<Vec<_>>(),
        "dietary": guests.iter().filter(|g| !g.answers.dietary.is_empty())
            .map(|g| json!({ "guest": g.name, "rules": g.answers.dietary })).collect::<Vec<_>>(),
        "spiceAvg": avg(|a| a.spice),
        "spiceMin": guests.iter().filter_map(|g| g.answers.spice).min(),
        "adventurousAvg": avg(|a| a.adventurous),
        "vibes": tally(guests.iter().filter_map(|g| g.answers.vibe.as_deref())),
        "themePicks": tally(guests.iter().filter_map(|g| g.answers.theme_pick.as_deref())),
        "loves": tally(guests.iter().flat_map(|g| g.answers.loves.iter().map(String::as_str))),
        "nopes": tally(guests.iter().flat_map(|g| g.answers.nopes.iter().map(String::as_str))),
        "desserts": tally(guests.iter().filter_map(|g| g.answers.dessert_pick.as_deref())),
        "helpers": guests.iter().filter(|g| g.answers.help_cook.as_deref().is_some_and(|h| h.to_lowercase().contains("work")))
            .map(|g| g.name.clone()).collect::<Vec<_>>(),
        "bringing": guests.iter().filter(|g| g.answers.bringing.is_some())
            .map(|g| json!({ "guest": g.name, "what": g.answers.bringing, "note": g.answers.bringing_note })).collect::<Vec<_>>(),
    })
}

async fn dinner_taste(State(state): State<AppState>, jar: CookieJar, Path(id): Path<i64>) -> ApiResult {
    crate::auth::require_admin(&jar, &state).map_err(IntoResponse::into_response)?;
    let conn = state.db.get().map_err(internal)?;
    let t = load_table(&conn, id).map_err(internal)?.ok_or_else(|| err(StatusCode::NOT_FOUND, "Dinner not found"))?;
    Ok(Json(json!({ "dinner": t.dinner, "guests": t.guests, "seatsBooked": t.seats_booked, "summary": summarize(&t.guests) })))
}

// ---------- menu brief (Claude Messages API over HTTP) ----------

fn brief_schema() -> Value {
    serde_json::from_str(SCHEMA).expect("menu_brief_schema.json is valid JSON")
}

/// The table as the JSON the model reads.
fn brief_input(t: &Table) -> String {
    let input = json!({
        "dinner": {
            "title": t.dinner.title,
            "date": t.dinner.date,
            "theme": t.dinner.theme.clone().unwrap_or_else(|| "No theme, host's choice".into()),
            "description": t.dinner.description.clone().unwrap_or_default(),
        },
        "seatsBooked": t.seats_booked,
        "responsesIn": t.guests.len(),
        "summary": summarize(&t.guests),
        "guests": t.guests,
    });
    format!("Here is the table for this dinner as JSON:\n\n{}", serde_json::to_string_pretty(&input).unwrap_or_default())
}

/// Builds the Anthropic Messages API request body. Public so it can be unit tested.
pub fn brief_request(t: &Table, model: &str) -> Value {
    let schema = brief_schema();
    json!({
        "model": model,
        "max_tokens": 16000,
        "system": SYSTEM_PROMPT,
        // On a safety decline the API retries on a fallback model in the same call.
        "fallbacks": "default",
        "output_config": { "effort": "medium", "format": { "type": "json_schema", "schema": schema } },
        "messages": [{
            "role": "user",
            "content": brief_input(t),
        }],
    })
}

/// Builds the DeepSeek (OpenAI-compatible) chat request. DeepSeek's JSON mode
/// doesn't enforce a schema, so the schema goes in the prompt and the reply is
/// checked in `check_brief`.
pub fn deepseek_request(t: &Table, model: &str) -> Value {
    let system = format!(
        "{SYSTEM_PROMPT}\nReply with a single json object that matches this JSON Schema exactly (all required keys, no extra keys):\n{}",
        serde_json::to_string(&brief_schema()).unwrap_or_default()
    );
    json!({
        "model": model,
        "max_tokens": 8000,
        "response_format": { "type": "json_object" },
        "messages": [
            { "role": "system", "content": system },
            { "role": "user", "content": brief_input(t) },
        ],
    })
}

/// Minimal shape check for providers without schema enforcement.
fn check_brief(brief: &Value) -> Result<(), String> {
    let schema = brief_schema();
    for key in schema["required"].as_array().into_iter().flatten().filter_map(|k| k.as_str()) {
        if brief.get(key).is_none() {
            return Err(format!("brief is missing \"{key}\""));
        }
    }
    if !brief["courses"].is_array() || !brief["mustAvoid"].is_array() {
        return Err("brief courses/mustAvoid are not lists".into());
    }
    Ok(())
}

async fn call_deepseek(body: &Value, api_key: &str) -> Result<Value, Response> {
    let res = reqwest::Client::new()
        .post("https://api.deepseek.com/chat/completions")
        .bearer_auth(api_key)
        .timeout(std::time::Duration::from_secs(300))
        .json(body)
        .send()
        .await
        .map_err(|e| err(StatusCode::BAD_GATEWAY, format!("Could not reach DeepSeek: {e}")))?;
    let status = res.status();
    let v: Value = res.json().await.map_err(|e| err(StatusCode::BAD_GATEWAY, format!("Bad response from DeepSeek: {e}")))?;
    if status.as_u16() == 429 {
        return Err(err(StatusCode::TOO_MANY_REQUESTS, "DeepSeek is rate limited, try again in a minute"));
    }
    if !status.is_success() {
        let msg = v["error"]["message"].as_str().unwrap_or("unknown error");
        return Err(err(StatusCode::BAD_GATEWAY, format!("DeepSeek API error ({status}): {msg}")));
    }
    let choice = &v["choices"][0];
    if choice["finish_reason"] == "length" {
        return Err(err(StatusCode::BAD_GATEWAY, "Menu brief was cut off"));
    }
    let text = choice["message"]["content"].as_str().unwrap_or("");
    let brief: Value = serde_json::from_str(text).map_err(|e| err(StatusCode::BAD_GATEWAY, format!("Brief was not valid JSON: {e}")))?;
    check_brief(&brief).map_err(|e| err(StatusCode::BAD_GATEWAY, e))?;
    Ok(json!({ "brief": brief, "model": v["model"], "provider": "deepseek" }))
}

async fn call_claude(body: &Value, api_key: &str) -> Result<Value, Response> {
    // One shared client would be nicer; reqwest clients are cheap to clone if
    // AppState grows one. A fresh client per admin click is fine at this volume.
    let res = reqwest::Client::new()
        .post("https://api.anthropic.com/v1/messages")
        .header("x-api-key", api_key)
        .header("anthropic-version", "2026-10-21")
        .header("anthropic-beta", "server-side-fallback-2026-07-01")
        .timeout(std::time::Duration::from_secs(300))
        .json(body)
        .send()
        .await
        .map_err(|e| err(StatusCode::BAD_GATEWAY, format!("Could not reach Claude: {e}")))?;
    let status = res.status();
    let v: Value = res.json().await.map_err(|e| err(StatusCode::BAD_GATEWAY, format!("Bad response from Claude: {e}")))?;
    if status.as_u16() == 429 {
        return Err(err(StatusCode::TOO_MANY_REQUESTS, "Claude is rate limited, try again in a minute"));
    }
    if !status.is_success() {
        let msg = v["error"]["message"].as_str().unwrap_or("unknown error");
        return Err(err(StatusCode::BAD_GATEWAY, format!("Claude API error ({status}): {msg}")));
    }
    match v["stop_reason"].as_str() {
        Some("refusal") => return Err(err(StatusCode::BAD_GATEWAY, "The model declined this request")),
        Some("max_tokens") => return Err(err(StatusCode::BAD_GATEWAY, "Menu brief was cut off")),
        _ => {}
    }
    let text: String = v["content"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|b| b["type"] == "text")
        .filter_map(|b| b["text"].as_str())
        .collect();
    let brief: Value = serde_json::from_str(&text).map_err(|e| err(StatusCode::BAD_GATEWAY, format!("Brief was not valid JSON: {e}")))?;
    Ok(json!({ "brief": brief, "model": v["model"], "provider": "anthropic" }))
}

async fn menu_brief(State(state): State<AppState>, jar: CookieJar, Path(id): Path<i64>) -> ApiResult {
    crate::auth::require_admin(&jar, &state).map_err(IntoResponse::into_response)?;
    // Load everything, then drop the connection before the slow network call.
    let table = {
        let conn = state.db.get().map_err(internal)?;
        load_table(&conn, id).map_err(internal)?.ok_or_else(|| err(StatusCode::NOT_FOUND, "Dinner not found"))?
    };
    if table.guests.is_empty() {
        return Err(err(StatusCode::BAD_REQUEST, "No taste answers yet for this dinner"));
    }
    let summary = summarize(&table.guests);
    let env = |k: &str| std::env::var(k).ok().filter(|v| !v.trim().is_empty());
    let deepseek_key = env("DEEPSEEK_API_KEY");
    let anthropic_key = env("ANTHROPIC_API_KEY");
    let provider = env("MENU_BRIEF_PROVIDER").unwrap_or_default().to_lowercase();
    let (try_deepseek, try_anthropic) = match provider.as_str() {
        "deepseek" => (deepseek_key.as_deref(), None),
        "anthropic" => (None, anthropic_key.as_deref()),
        _ => (deepseek_key.as_deref(), anthropic_key.as_deref()),
    };
    if try_deepseek.is_none() && try_anthropic.is_none() {
        return Ok(Json(json!({ "summary": summary, "brief": null, "note": "No LLM key is set (DEEPSEEK_API_KEY or ANTHROPIC_API_KEY), so only the computed summary is shown." })));
    }
    let mut first_error = None;
    let mut out = None;
    if let Some(key) = try_deepseek {
        let model = env("MENU_BRIEF_DEEPSEEK_MODEL").unwrap_or_else(|| DEFAULT_DEEPSEEK_MODEL.into());
        match call_deepseek(&deepseek_request(&table, &model), key).await {
            Ok(v) => out = Some(v),
            Err(e) => first_error = Some(e),
        }
    }
    if out.is_none() {
        if let Some(key) = try_anthropic {
            let model = env("MENU_BRIEF_MODEL").unwrap_or_else(|| DEFAULT_MODEL.into());
            out = Some(call_claude(&brief_request(&table, &model), key).await?);
        }
    }
    let Some(mut out) = out else { return Err(first_error.unwrap_or_else(|| internal("no provider ran"))) };
    out["summary"] = summary;
    let conn = state.db.get().map_err(internal)?;
    conn.execute("INSERT INTO menu_briefs (dinner_id, brief) VALUES (?1, ?2)", params![id, out.to_string()]).map_err(internal)?;
    Ok(Json(out))
}
