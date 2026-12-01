use tors_bored::{app, AppState};

fn env(k: &str) -> Option<String> { std::env::var(k).ok().filter(|v| !v.is_empty()) }

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let db_path = env("DB_FILE").unwrap_or_else(|| "data/tors-bored.db".into());
    let password = env("ADMIN_PASSWORD");
    let secure = env("COOKIE_SECURE").is_some_and(|v| v == "1" || v == "true");
    let state = AppState::new(&db_path, password.clone(), secure)?;

    if std::env::args().nth(1).as_deref() == Some("seed") {
        let c = state.db.get()?;
        c.execute_batch(r#"
          INSERT INTO dinners (date, title, theme, description, capacity) VALUES
            (strftime('%Y-%m-%dT19:00','now','localtime','+10 days'), 'Steamy Friday', 'hot pot night', 'Bubbling broth, too many dipping sauces, zero dishes to wash (for you).', 8),
            (strftime('%Y-%m-%dT19:00','now','localtime','+24 days'), 'Fold & Feast', 'dumpling party', 'Learn to pleat, or just eat. Both are valid.', 10),
            (strftime('%Y-%m-%dT11:00','now','localtime','+38 days'), 'Pancakes at Dusk', 'breakfast for dinner', NULL, 6);"#)?;
        println!("Seeded 3 dinners.");
        return Ok(());
    }
    if password.is_none() { eprintln!("ADMIN_PASSWORD is not set, so admin login is disabled."); }

    let public = env("PUBLIC_DIR").unwrap_or_else(|| "public".into());
    let addr = format!("{}:{}", env("HOST").unwrap_or_else(|| "127.0.0.1".into()), env("PORT").unwrap_or_else(|| "3000".into()));
    let listener = tokio::net::TcpListener::bind(&addr).await?;
    println!("tors-bored running at http://{addr}");
    axum::serve(listener, app(state, &public))
        .with_graceful_shutdown(async { tokio::signal::ctrl_c().await.ok(); })
        .await?;
    Ok(())
}
