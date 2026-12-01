use r2d2_sqlite::SqliteConnectionManager;
use rusqlite::Connection;

pub type Pool = r2d2::Pool<SqliteConnectionManager>;

pub const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS dinners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,              -- local datetime, e.g. 2026-12-18T19:00
  title TEXT NOT NULL,
  theme TEXT,
  description TEXT,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS dinners_date ON dinners(date);
CREATE TABLE IF NOT EXISTS reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dinner_id INTEGER NOT NULL REFERENCES dinners(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  party_size INTEGER NOT NULL CHECK (party_size BETWEEN 1 AND 4),
  token TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  cancelled_at TEXT
);
CREATE INDEX IF NOT EXISTS reservations_dinner ON reservations(dinner_id);
CREATE UNIQUE INDEX IF NOT EXISTS one_booking_per_email
  ON reservations(dinner_id, lower(email)) WHERE cancelled_at IS NULL;
CREATE TABLE IF NOT EXISTS reservation_guests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reservation_id INTEGER NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  name TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS guests_reservation ON reservation_guests(reservation_id);
CREATE TABLE IF NOT EXISTS admin_sessions (
  token TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL      -- unix seconds
);
"#;

fn init(c: &mut Connection) -> rusqlite::Result<()> {
    c.execute_batch("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;")
}

/// Opens the pool. `path` of ":memory:" gives a private shared in-memory DB (tests).
pub fn open(path: &str) -> Result<Pool, Box<dyn std::error::Error>> {
    let (manager, size) = if path == ":memory:" {
        let name = format!("file:mem{}?mode=memory&cache=shared", crate::auth::random_hex(8));
        (SqliteConnectionManager::file(name).with_flags(
            rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE | rusqlite::OpenFlags::SQLITE_OPEN_CREATE | rusqlite::OpenFlags::SQLITE_OPEN_URI,
        ), 1)
    } else {
        if let Some(dir) = std::path::Path::new(path).parent() { std::fs::create_dir_all(dir).ok(); }
        (SqliteConnectionManager::file(path), 8)
    };
    let pool = r2d2::Pool::builder().max_size(size).build(manager.with_init(init))?;
    let conn = pool.get()?;
    if path != ":memory:" { conn.execute_batch("PRAGMA journal_mode = WAL;")?; }
    conn.execute_batch(SCHEMA)?;
    Ok(pool)
}
