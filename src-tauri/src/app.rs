use crate::{api, installer, storage::Storage, update};
use serde_json::{json, Value};
use std::{path::PathBuf, process::Command, sync::{atomic::{AtomicBool, Ordering}, Mutex}, time::Duration};
use tauri::{
    http::{header, Request, Response},
    menu::{AboutMetadata, Menu, MenuItem, PredefinedMenuItem, Submenu},
    webview::NewWindowResponse,
    window::Color,
    AppHandle, Manager, Theme, TitleBarStyle, Url, WebviewUrl, WebviewWindowBuilder, RunEvent, WindowEvent,
};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

const HOME: &str = "shemai://localhost/";
const ISSUES: &str = "https://github.com/zkarim28/shemai/issues/new/choose";
const CSP: &str = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

struct Store(Mutex<Storage>);
/// Set once the page has saved everything and it is safe to leave.
#[derive(Default)]
struct Leaving { answered: AtomicBool, restart: AtomicBool, asked: AtomicBool }

fn data_folder(app: &AppHandle) -> PathBuf {
    std::env::var_os("SHEMAI_DIR").map(PathBuf::from).unwrap_or_else(|| app.path().home_dir().expect("home folder").join("Shemai"))
}

fn open_outside(url: &Url) {
    if matches!(url.scheme(), "http" | "https" | "mailto") {
        let _ = Command::new("/usr/bin/open").arg(url.as_str()).spawn();
    }
}

/// After an update the new copy is started directly, and macOS leaves it behind the other windows. A window
/// can't bring itself forward (`set_focus` does nothing here), but opening the app again does.
fn come_forward(app: AppHandle) {
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(600));
        if app.get_webview_window("main").is_some_and(|w| w.is_focused().unwrap_or(true)) { return }
        let Ok(exe) = std::env::current_exe() else { return };
        if let Some(bundle) = exe.ancestors().find(|p| p.extension().is_some_and(|x| x == "app")) {
            let _ = Command::new("/usr/bin/open").arg(bundle).spawn();
        }
    });
}

fn reply(status: u16, kind: &str, body: Vec<u8>) -> Response<Vec<u8>> {
    Response::builder().status(status).header(header::CONTENT_TYPE, kind).header(header::CACHE_CONTROL, "no-store")
        .header("content-security-policy", CSP).header("x-content-type-options", "nosniff").body(body).expect("response")
}
fn reply_json((status, v): (u16, Value)) -> Response<Vec<u8>> {
    reply(status, "application/json", v.to_string().into_bytes())
}

fn serve(app: &AppHandle, req: Request<Vec<u8>>) -> Response<Vec<u8>> {
    let path = req.uri().path().to_string();
    if let Some(call) = path.strip_prefix("/api/") {
        if req.method() != "GET" && req.headers().get("x-shemai").map(|v| v.as_bytes()) != Some(b"1") {
            return reply_json((403, json!({ "error": "Forbidden" })));
        }
        let stored = api::handle(&mut app.state::<Store>().0.lock().unwrap_or_else(|e| e.into_inner()), req.method().as_str(), call, req.body());
        return reply_json(stored.unwrap_or_else(|| app_call(app, req.method().as_str(), call, req.body())));
    }
    let file = if path == "/" { "index.html" } else { path.trim_start_matches('/') };
    // The asset list falls back to index.html for unknown names; a missing script should be a plain 404.
    match app.asset_resolver().get(file.to_string()) {
        Some(a) if file.ends_with(".html") || !a.bytes.starts_with(b"<!doctype html>") => reply(200, &a.mime_type, a.bytes),
        _ => reply_json((404, json!({ "error": "Not found" }))),
    }
}

fn app_call(app: &AppHandle, method: &str, call: &str, body: &[u8]) -> (u16, Value) {
    let body: Value = serde_json::from_slice(body).unwrap_or(Value::Null);
    let ok = (200, json!({ "ok": true }));
    match (method, call) {
        ("GET", "ping") => (200, json!({ "app": "shemai", "version": env!("CARGO_PKG_VERSION") })),
        ("GET", "update") => (200, app.state::<update::Updates>().status()),
        ("POST", "update/check") => { update::check(app); (200, app.state::<update::Updates>().status()) }
        ("POST", "update/install") => { update::install(app); (200, app.state::<update::Updates>().status()) }
        ("GET", "installer") => (200, json!({ "found": installer::found() })),
        ("POST", "installer/clean-up") => match installer::clean_up() { Ok(()) => ok, Err(e) => (500, json!({ "error": e })) },
        ("POST", "reveal") => { let _ = Command::new("/usr/bin/open").arg(data_folder(app)).spawn(); ok }
        ("POST", "request-change") => { if let Ok(u) = ISSUES.parse() { open_outside(&u) } ok }
        ("POST", "window") => {
            if let (Some(w), Some(c)) = (app.get_webview_window("main"), body["color"].as_str().and_then(|c| c.parse::<Color>().ok())) {
                let _ = w.set_background_color(Some(c));
                let _ = w.set_theme(Some(if body["dark"] == true { Theme::Dark } else { Theme::Light }));
            }
            ok
        }
        ("POST", "export-file") => {
            let name = format!("Shemai {}.json", crate::storage::local_date());
            let Some(file) = app.dialog().file().set_file_name(name).add_filter("Shemai export", &["json"]).blocking_save_file().and_then(|f| f.into_path().ok()) else { return (200, json!({ "saved": false })) };
            let all = app.state::<Store>().0.lock().unwrap_or_else(|e| e.into_inner()).export_all();
            match all.map(|v| crate::storage::write_atomic(&file, serde_json::to_string_pretty(&v).unwrap_or_default().as_bytes())) {
                Ok(Ok(())) => (200, json!({ "saved": true })),
                _ => (500, json!({ "error": "The export couldn’t be saved there." })),
            }
        }
        ("POST", "leave") => {
            let leaving = app.state::<Leaving>();
            leaving.answered.store(true, Ordering::SeqCst);
            let go = body["saved"] == true || app.dialog().message("Your latest changes couldn’t be saved. If you leave now, they’ll be lost.").title("Shemai").kind(MessageDialogKind::Warning)
                .buttons(MessageDialogButtons::OkCancelCustom("Leave anyway".into(), "Stay".into())).blocking_show();
            if go { finish(app) } else { leaving.asked.store(false, Ordering::SeqCst); leaving.restart.store(false, Ordering::SeqCst) }
            ok
        }
        ("POST", "restart") => { leave(app, true); ok }
        #[cfg(feature = "harness")]
        ("POST", "harness-quit") => { leave(app, false); ok }
        #[cfg(feature = "harness")]
        ("POST", "harness") => { use std::io::Write; if let Some(f) = std::env::var_os("SHEMAI_HARNESS_OUT") { let _ = writeln!(std::fs::OpenOptions::new().create(true).append(true).open(f).unwrap(), "{body}"); } ok }
        _ => (404, json!({ "error": "Not found" })),
    }
}

/// Ask the page to save first. If it doesn't answer, leave anyway after a few seconds.
fn leave(app: &AppHandle, restart: bool) {
    let leaving = app.state::<Leaving>();
    if restart { leaving.restart.store(true, Ordering::SeqCst) }
    if leaving.asked.swap(true, Ordering::SeqCst) { return }
    leaving.answered.store(false, Ordering::SeqCst);
    let Some(w) = app.get_webview_window("main") else { return finish(app) };
    let _ = w.eval("window.shemaiLeave ? window.shemaiLeave() : fetch('/api/leave', { method: 'POST', headers: { 'x-shemai': '1' }, body: '{\"saved\":true}' })");
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(6));
        if !app.state::<Leaving>().answered.load(Ordering::SeqCst) { finish(&app) }
    });
}
fn finish(app: &AppHandle) {
    if app.state::<Leaving>().restart.load(Ordering::SeqCst) { app.request_restart() } else { app.exit(0) }
}

fn menu(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let item = |id: &str, text: &str, key: Option<&str>| MenuItem::with_id(app, id, text, true, key);
    let line = || PredefinedMenuItem::separator(app);
    let about = AboutMetadata { name: Some("Shemai".into()), version: Some(env!("CARGO_PKG_VERSION").into()), copyright: Some("MIT License".into()), ..Default::default() };
    Menu::with_items(app, &[
        &Submenu::with_items(app, "Shemai", true, &[
            &PredefinedMenuItem::about(app, Some("About Shemai"), Some(about))?, &item("check", "Check for Updates…", None)?, &line()?,
            &item("settings", "Settings…", Some("Cmd+,"))?, &line()?, &PredefinedMenuItem::hide(app, None)?, &PredefinedMenuItem::hide_others(app, None)?, &line()?,
            &item("quit", "Quit Shemai", Some("Cmd+Q"))?])?,
        &Submenu::with_items(app, "Edit", true, &[
            &PredefinedMenuItem::undo(app, None)?, &PredefinedMenuItem::redo(app, None)?, &line()?, &PredefinedMenuItem::cut(app, None)?, &PredefinedMenuItem::copy(app, None)?,
            &PredefinedMenuItem::paste(app, None)?, &PredefinedMenuItem::select_all(app, None)?])?,
        &Submenu::with_items(app, "Go", true, &[
            &item("today", "Today", Some("Cmd+1"))?, &item("week", "Calendar", Some("Cmd+2"))?, &item("habits", "Habits", Some("Cmd+3"))?, &item("goals", "Goals", Some("Cmd+4"))?, &item("notes", "Notes", Some("Cmd+5"))?])?,
        &Submenu::with_items(app, "Window", true, &[&PredefinedMenuItem::minimize(app, None)?, &PredefinedMenuItem::fullscreen(app, None)?, &item("close", "Close", Some("Cmd+W"))?])?,
        &Submenu::with_items(app, "Help", true, &[&item("request", "Request a Change…", None)?, &item("folder", "Show My Files", None)?])?,
    ])
}

pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .manage(update::Updates::default())
        .manage(Leaving::default())
        .register_asynchronous_uri_scheme_protocol("shemai", |ctx, req, responder| {
            let app = ctx.app_handle().clone();
            tauri::async_runtime::spawn_blocking(move || responder.respond(serve(&app, req)));
        })
        .menu(menu)
        .on_menu_event(|app, e| match e.id().as_ref() {
            "quit" | "close" => leave(app, false),
            "request" => { app_call(app, "POST", "request-change", b""); }
            "folder" => { app_call(app, "POST", "reveal", b""); }
            "check" => { if let Some(w) = app.get_webview_window("main") { let _ = w.eval("window.shemaiCheck?.()"); } }
            page @ ("today" | "week" | "habits" | "goals" | "notes" | "settings") => { if let Some(w) = app.get_webview_window("main") { let _ = w.eval(format!("location.hash = '#/{page}'")); } }
            _ => {}
        })
        .setup(|app| {
            let handle = app.handle().clone();
            match Storage::open(data_folder(&handle)) {
                Ok(s) => { app.manage(Store(Mutex::new(s))); }
                Err(e) => {
                    app.dialog().message(format!("Shemai couldn’t open its folder at {}.\n\n{e:?}", data_folder(&handle).display())).title("Shemai").kind(MessageDialogKind::Error).blocking_show();
                    std::process::exit(1);
                }
            }
            let home: Url = HOME.parse()?;
            #[allow(unused_mut)]
            let mut window = WebviewWindowBuilder::new(app, "main", WebviewUrl::CustomProtocol(home)).title("Shemai").inner_size(1360.0, 900.0).min_inner_size(480.0, 560.0)
                .title_bar_style(TitleBarStyle::Transparent).background_color(Color(0x4a, 0x24, 0x47, 0xff)).theme(Some(Theme::Dark))
                // The window only ever shows Shemai; links open in the normal browser.
                .on_navigation(|url| { let own = url.as_str().starts_with(HOME) || url.scheme() == "blob"; if !own { open_outside(url) } own })
                .on_new_window(|url, _| { open_outside(&url); NewWindowResponse::Deny });
            #[cfg(feature = "harness")]
            if let Some(f) = std::env::var_os("SHEMAI_HARNESS_JS") { window = window.initialization_script(std::fs::read_to_string(f)?); }
            window.build()?;
            Ok(())
        })
        .on_window_event(|w, e| if let WindowEvent::CloseRequested { api, .. } = e { api.prevent_close(); leave(w.app_handle(), false) })
        .build(tauri::generate_context!())
        .expect("Shemai could not start");
    // Quitting from the Dock or logging out ends the app without asking, but typing is saved within a second anyway.
    app.run(|app, e| if let RunEvent::Ready = e { come_forward(app.clone()) });
}
