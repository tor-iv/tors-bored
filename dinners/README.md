# tor's bored dinners (`dinners/`)

Reservation site for tors-bored.com. Guests browse upcoming dinners, "set their place" and bring up to 3 friends, then play a short taste game that feeds tor's menu brief. Tor creates dates, themes and seat counts in the host kitchen at `/admin.html`.

- **Backend:** Rust (axum + tokio), SQLite via rusqlite (bundled, WAL mode). One ~6 MB binary, ~11 MB RAM idle.
- **Frontend:** vanilla TypeScript in `web/`, compiled by `tsc` into `public/js/`. No framework, no bundler.

This lives in `dinners/` and is separate from the pottery app. Run commands from this folder. Compiled JS in `public/js/` is committed so the server needs no Node at deploy time.

## Run locally

```sh
# Needs Rust 1.95+ (rustup update) and Node 20+ for the TypeScript build.
(cd web && npm install && npm run build)    # TS -> public/js
cargo run --release -- seed                 # optional: 3 sample dinners
ADMIN_PASSWORD=choose-one cargo run --release
# open http://localhost:3000
```

`cargo test` runs the API tests (in-memory DB). `cd web && npm run check` type-checks the frontend.

## Config (env)

| var | what |
| --- | --- |
| `ADMIN_PASSWORD` | host login (admin disabled if unset) |
| `COOKIE_SECURE` | `1` behind HTTPS |
| `ANTHROPIC_API_KEY` | needed for the AI menu brief; without it you get the computed summary only |
| `MENU_BRIEF_MODEL` | default `claude-opus-5-5` |
| `DB_FILE` | default `data/tors-bored.db` |
| `HOST` / `PORT` | default `127.0.0.1:3000` |
| `PUBLIC_DIR` | default `public` |

## Deploy to a small Hetzner box

1. Build: `cargo build --release` (on the box, or cross-compile for `x86_64-unknown-linux-gnu`/`aarch64` to match the server) and `cd web && npm run build`.
2. Copy `target/release/tors-bored` and `public/` to `/opt/tors-bored/`, create `/opt/tors-bored/data/` and `.env` from `deploy/env.example`.
3. `deploy/tors-bored.service` → `/etc/systemd/system/`, then `systemctl enable --now tors-bored`.
4. Caddy in front for HTTPS: `deploy/Caddyfile`. Point the domain's A/AAAA records at the box.
5. Backups: `sqlite3 data/tors-bored.db ".backup backup.db"` on a cron.

## Layout

```
src/main.rs          startup, env, `seed` subcommand
src/lib.rs           router + AppState, admin login/logout
src/db.rs            schema + connection pool
src/auth.rs          admin sessions (SQLite-backed cookie), helpers
src/dinners.rs       public listing + admin CRUD
src/reservations.rs  booking (+3 max, capacity checked in an IMMEDIATE transaction), lookup, cancel
src/taste.rs         taste game answers + Claude menu brief (with its prompt/schema files)
web/src/*.ts         page scripts: home, dinner (set your place), booked, admin
web/game/            taste game (classic script, sets window.mountTasteGame)
public/              HTML, CSS, compiled JS
```

Each reservation gets a secret token. The confirmation link (`/menu-quiz.html?r=<id>&t=<token>`) is how a guest returns to their booking, plays the game, or cancels. Email confirmations aren't sent yet.
