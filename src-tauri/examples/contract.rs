// Answers one JSON request per line, so test/contract.test.mjs can check the app's storage without a window.
use std::io::{stdin, BufRead};
fn main() {
    let mut storage = shemai_lib::storage::Storage::open(std::env::args().nth(1).expect("folder").into()).ok().expect("open");
    for line in stdin().lock().lines() {
        let q: serde_json::Value = serde_json::from_str(&line.unwrap()).unwrap();
        let body = q.get("body").map(|b| b.to_string()).unwrap_or_default();
        let (status, body) = shemai_lib::api::handle(&mut storage, q["method"].as_str().unwrap(), q["path"].as_str().unwrap(), body.as_bytes()).unwrap_or((404, serde_json::Value::Null));
        println!("{}", serde_json::json!({ "status": status, "body": body }));
    }
}
