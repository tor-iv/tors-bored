use axum::{body::Body, http::{Request, StatusCode}, Router};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tower::ServiceExt;
use tors_bored::{app, AppState};

struct T { app: Router, cookie: Option<String> }

impl T {
    fn new() -> Self {
        let state = AppState::new(":memory:", Some("test-pw".into()), false).unwrap();
        T { app: app(state, "public"), cookie: None }
    }
    async fn call(&mut self, method: &str, path: &str, body: Option<Value>, headers: &[(&str, &str)]) -> (StatusCode, Value) {
        let mut req = Request::builder().method(method).uri(path).header("content-type", "application/json");
        if let Some(c) = &self.cookie { req = req.header("cookie", c); }
        for (k, v) in headers { req = req.header(*k, *v); }
        let res = self.app.clone().oneshot(req.body(body.map(|b| Body::from(b.to_string())).unwrap_or_default()).unwrap()).await.unwrap();
        let status = res.status();
        if let Some(sc) = res.headers().get("set-cookie") {
            let sc = sc.to_str().unwrap();
            if !sc.contains("Max-Age=0") { assert!(sc.contains("HttpOnly") && sc.contains("Max-Age=1209600"), "{sc}"); }
            self.cookie = Some(sc.split(';').next().unwrap().to_string());
        }
        let bytes = res.into_body().collect().await.unwrap().to_bytes();
        (status, serde_json::from_slice(&bytes).unwrap_or(Value::Null))
    }
}

#[tokio::test]
async fn full_flow() {
    let mut t = T::new();

    // admin auth
    assert_eq!(t.call("POST", "/api/admin/dinners", Some(json!({})), &[]).await.0, StatusCode::UNAUTHORIZED);
    assert_eq!(t.call("POST", "/api/admin/login", Some(json!({"password": "nope"})), &[]).await.0, StatusCode::UNAUTHORIZED);
    assert_eq!(t.call("POST", "/api/admin/login", Some(json!({"password": "test-pw"})), &[]).await.0, StatusCode::OK);
    assert_eq!(t.call("GET", "/api/admin/me", None, &[]).await.1["admin"], true);

    // admin creates a themed dinner
    let (s, d) = t.call("POST", "/api/admin/dinners", Some(json!({"date": "2099-01-10T19:00", "title": "Dumplings", "theme": "dumpling party", "capacity": 5})), &[]).await;
    assert_eq!(s, StatusCode::CREATED);
    let did = d["id"].as_i64().unwrap();
    assert_eq!(d["seats_left"], 5);
    assert_eq!(t.call("POST", "/api/admin/dinners", Some(json!({"date": "soon", "title": "x", "capacity": 5})), &[]).await.0, StatusCode::BAD_REQUEST);
    assert_eq!(t.call("GET", "/api/dinners", None, &[]).await.1.as_array().unwrap().len(), 1);

    // guest + up to 3, not 4
    let (s, _) = t.call("POST", "/api/reservations", Some(json!({"dinner_id": did, "name": "A", "email": "a@x.com", "guests": ["b","c","d","e"]})), &[]).await;
    assert_eq!(s, StatusCode::BAD_REQUEST);
    let (s, r) = t.call("POST", "/api/reservations", Some(json!({"dinner_id": did, "name": "A", "email": "a@x.com", "guests": ["b","c","d"]})), &[]).await;
    assert_eq!(s, StatusCode::CREATED);
    assert_eq!(r["reservation"]["party_size"], 4);
    let rid = r["reservation"]["id"].as_i64().unwrap();
    let tok = r["reservation"]["token"].as_str().unwrap().to_string();
    assert_eq!(r["next"], format!("/menu-quiz.html?r={rid}&t={tok}"));
    let (s, _) = t.call("POST", "/api/reservations", Some(json!({"dinner_id": did, "name": "A", "email": "A@x.com"})), &[]).await;
    assert_eq!(s, StatusCode::CONFLICT, "same email twice");

    // capacity
    let (s, e) = t.call("POST", "/api/reservations", Some(json!({"dinner_id": did, "name": "Z", "email": "z@x.com", "guests": ["y"]})), &[]).await;
    assert_eq!(s, StatusCode::CONFLICT);
    assert_eq!(e["error"], "Only 1 seat left");
    assert_eq!(t.call("POST", "/api/reservations", Some(json!({"dinner_id": did, "name": "Z", "email": "z@x.com"})), &[]).await.0, StatusCode::CREATED);
    assert_eq!(t.call("GET", &format!("/api/dinners/{did}"), None, &[]).await.1["seats_left"], 0);

    // token-protected lookup + cancel
    assert_eq!(t.call("GET", &format!("/api/reservations/{rid}?t=wrong"), None, &[]).await.0, StatusCode::NOT_FOUND);
    let (s, got) = t.call("GET", &format!("/api/reservations/{rid}?t={tok}"), None, &[]).await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(got["reservation"]["guests"], json!(["b","c","d"]));
    assert_eq!(got["dinner"]["theme"], "dumpling party");
    assert!(got["reservation"].get("token").is_none());
    t.call("POST", &format!("/api/reservations/{rid}/cancel"), None, &[("x-reservation-token", &tok)]).await;
    assert_eq!(t.call("GET", &format!("/api/dinners/{did}"), None, &[]).await.1["seats_left"], 4);

    // can't shrink below bookings; admin sees everyone
    let (s, _) = t.call("PUT", &format!("/api/admin/dinners/{did}"), Some(json!({"date": "2099-01-10T19:00", "title": "D", "capacity": 0})), &[]).await;
    assert_eq!(s, StatusCode::BAD_REQUEST);
    let (_, list) = t.call("GET", "/api/admin/dinners", None, &[]).await;
    assert_eq!(list[0]["reservations"].as_array().unwrap().len(), 2);

    // logout ends the session
    t.call("POST", "/api/admin/logout", None, &[]).await;
    assert_eq!(t.call("GET", "/api/admin/me", None, &[]).await.1["admin"], false);
}

#[tokio::test]
async fn calendar_file() {
    let mut t = T::new();
    t.call("POST", "/api/admin/login", Some(json!({"password": "test-pw"})), &[]).await;
    let (_, d) = t.call("POST", "/api/admin/dinners", Some(json!({"date": "2099-03-04T19:30", "title": "Pi Night", "theme": "pi day", "capacity": 4})), &[]).await;
    let (_, r) = t.call("POST", "/api/reservations", Some(json!({"dinner_id": d["id"], "name": "A", "email": "a@x.com"})), &[]).await;
    let (id, tok) = (r["reservation"]["id"].as_i64().unwrap(), r["reservation"]["token"].as_str().unwrap().to_string());
    let req = Request::builder().uri(format!("/api/reservations/{id}/calendar.ics?t={tok}")).body(Body::empty()).unwrap();
    let res = t.app.clone().oneshot(req).await.unwrap();
    assert_eq!(res.status(), StatusCode::OK);
    assert!(res.headers()["content-type"].to_str().unwrap().starts_with("text/calendar"));
    let body = String::from_utf8(res.into_body().collect().await.unwrap().to_bytes().to_vec()).unwrap();
    assert!(body.contains("DTSTART:20990304T193000") && body.contains("DTEND:20990304T223000"), "{body}");
    assert!(body.contains("SUMMARY:Pi Night at tor's"));
    let bad = Request::builder().uri(format!("/api/reservations/{id}/calendar.ics?t=nope")).body(Body::empty()).unwrap();
    assert_eq!(t.app.clone().oneshot(bad).await.unwrap().status(), StatusCode::NOT_FOUND);
}
