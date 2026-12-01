use axum::http::HeaderMap;
use axum_extra::extract::cookie::{Cookie, CookieJar, SameSite};
use crate::{error::*, AppState};

pub const COOKIE: &str = "tb_admin";
const SESSION_DAYS: i64 = 14;

pub fn random_hex(bytes: usize) -> String {
    let mut buf = vec![0u8; bytes];
    getrandom::fill(&mut buf).expect("os randomness");
    buf.iter().map(|b| format!("{b:02x}")).collect()
}

/// Constant-time string comparison.
pub fn ct_eq(a: &str, b: &str) -> bool {
    let (a, b) = (a.as_bytes(), b.as_bytes());
    if a.len() != b.len() { return false; }
    a.iter().zip(b).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

pub fn now() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs() as i64
}

pub fn session_cookie(token: String, secure: bool) -> Cookie<'static> {
    Cookie::build((COOKIE, token)).path("/").http_only(true).same_site(SameSite::Lax).secure(secure)
        .build()
        .tap_max_age(SESSION_DAYS)
}

trait MaxAge { fn tap_max_age(self, days: i64) -> Self; }
impl MaxAge for Cookie<'static> {
    // Set Max-Age by header string so we don't need a direct `time` dependency.
    fn tap_max_age(self, days: i64) -> Self {
        let raw = format!("{}; Max-Age={}", self.encoded(), days * 86400);
        Cookie::parse(raw).map(|c| c.into_owned()).unwrap_or(self)
    }
}

pub fn new_session(state: &AppState) -> AppResult<String> {
    let token = random_hex(24);
    let conn = state.db.get()?;
    conn.execute("DELETE FROM admin_sessions WHERE expires_at < ?1", [now()])?;
    conn.execute("INSERT INTO admin_sessions (token, expires_at) VALUES (?1, ?2)", (&token, now() + SESSION_DAYS * 86400))?;
    Ok(token)
}

pub fn is_admin(jar: &CookieJar, state: &AppState) -> AppResult<bool> {
    let Some(c) = jar.get(COOKIE) else { return Ok(false) };
    let conn = state.db.get()?;
    let n: i64 = conn.query_row(
        "SELECT COUNT(*) FROM admin_sessions WHERE token = ?1 AND expires_at > ?2", (c.value(), now()), |r| r.get(0))?;
    Ok(n > 0)
}

/// Call at the top of an admin-only handler: `require_admin(&jar, &state)?;`
pub fn require_admin(jar: &CookieJar, state: &AppState) -> AppResult<()> {
    if is_admin(jar, state)? { Ok(()) } else { Err(unauthorized("Admin login required")) }
}

pub fn header_str<'a>(h: &'a HeaderMap, name: &str) -> Option<&'a str> { h.get(name).and_then(|v| v.to_str().ok()) }
