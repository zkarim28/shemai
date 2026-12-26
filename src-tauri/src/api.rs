//! The same small API the browser version uses (server/server.mjs), answered inside the app.
use crate::storage::{Error, Storage};
use serde_json::{json, Value};

/// Handles storage requests. Returns None for anything that isn't one.
pub fn handle(storage: &mut Storage, method: &str, path: &str, body: &[u8]) -> Option<(u16, Value)> {
    let mut parts = path.splitn(2, '/');
    let (kind, key) = (parts.next().unwrap_or(""), parts.next().unwrap_or(""));
    let result = match (method, kind) {
        ("GET", "state") => storage.load().map(|mut s| {
            s["version"] = env!("CARGO_PKG_VERSION").into();
            s["folder"] = storage.root.to_string_lossy().into();
            s
        }),
        ("GET", "export") => storage.export_all(),
        ("DELETE", "note") => storage.trash_note(key),
        ("PUT", "doc" | "day" | "note") | ("POST", "import") => match serde_json::from_slice::<Value>(body) {
            Err(_) => Err(Error::BadRequest("Invalid JSON.".into())),
            Ok(mut b) => match kind {
                "doc" => { let data = b["data"].take(); storage.save_doc(key, &b["baseRev"], data) }
                "day" => { let data = b["data"].take(); storage.save_day(key, &b["baseRev"], data) }
                "note" => storage.save_note(key, b),
                _ => storage.import_all(b),
            },
        },
        _ => return None,
    };
    Some(match result {
        Ok(v) => (200, v),
        Err(Error::Conflict(current)) => (409, json!({ "current": current })),
        Err(Error::BadRequest(text)) => (400, json!({ "error": text })),
        Err(Error::Io(e)) => {
            eprintln!("{e}");
            let text = match e.kind() {
                std::io::ErrorKind::StorageFull => "Your disk is full.",
                std::io::ErrorKind::PermissionDenied => "Shemai is not allowed to write to its folder.",
                _ => "Something went wrong while saving.",
            };
            (500, json!({ "error": text }))
        }
    })
}
