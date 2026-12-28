//! The Update button. This is the only part of Shemai that uses the internet:
//! it asks GitHub for the newest release and, when someone clicks Update, downloads it.
//! Every update must carry our signature or it is refused.
use serde_json::{json, Value};
use std::sync::Mutex;
use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Default)]
pub struct Updates(Mutex<Inner>);
#[derive(Default)]
struct Inner {
    phase: Phase,
    found: Option<Update>,
    progress: f64,
    error: String,
}
#[derive(Default, Clone, Copy, PartialEq)]
enum Phase { #[default] Idle, Checking, Current, Available, Downloading, Ready, Failed }

impl Updates {
    pub fn status(&self) -> Value {
        let s = self.0.lock().unwrap();
        let phase = match s.phase {
            Phase::Idle => "idle", Phase::Checking => "checking", Phase::Current => "current", Phase::Available => "available",
            Phase::Downloading => "downloading", Phase::Ready => "ready", Phase::Failed => "failed",
        };
        json!({ "phase": phase, "version": s.found.as_ref().map(|u| &u.version), "notes": s.found.as_ref().and_then(|u| u.body.as_ref()), "progress": s.progress, "error": s.error })
    }
    fn set(&self, f: impl FnOnce(&mut Inner)) {
        f(&mut self.0.lock().unwrap())
    }
    /// Moves to `next` unless something is already under way.
    fn begin(&self, next: Phase) -> bool {
        let mut s = self.0.lock().unwrap();
        if matches!(s.phase, Phase::Checking | Phase::Downloading | Phase::Ready) {
            return false;
        }
        s.phase = next;
        s.error.clear();
        true
    }
}

pub fn check(app: &AppHandle) {
    let app = app.clone();
    if !app.state::<Updates>().begin(Phase::Checking) {
        return;
    }
    tauri::async_runtime::spawn(async move {
        let found = match app.updater_builder().timeout(std::time::Duration::from_secs(20)).build() {
            Ok(u) => u.check().await,
            Err(e) => Err(e),
        };
        app.state::<Updates>().set(|s| match found {
            Ok(Some(u)) => { s.phase = Phase::Available; s.found = Some(u); }
            Ok(None) => { s.phase = Phase::Current; s.found = None; }
            Err(e) => { eprintln!("update check: {e}"); s.phase = Phase::Failed; s.found = None; s.error = "Couldn’t reach GitHub to check for updates. Try again when you’re online.".into(); }
        });
    });
}

/// Downloads, checks the signature and swaps the app. The page then saves and asks to restart.
pub fn install(app: &AppHandle) {
    let state = app.state::<Updates>();
    let Some(update) = state.0.lock().unwrap().found.clone() else { return };
    if let Some(reason) = cannot_replace() {
        return state.set(|s| { s.phase = Phase::Failed; s.error = reason.into(); });
    }
    if !state.begin(Phase::Downloading) {
        return;
    }
    state.set(|s| s.progress = 0.0);
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut got = 0usize;
        let progress = app.clone();
        let done = update.download_and_install(move |n, total| {
            got += n;
            let share = total.map_or(0.0, |t| got as f64 / t.max(1) as f64);
            progress.state::<Updates>().set(|s| s.progress = share.min(1.0));
        }, || {}).await;
        app.state::<Updates>().set(|s| match done {
            Ok(()) => s.phase = Phase::Ready,
            Err(e) => { eprintln!("update install: {e}"); s.phase = Phase::Failed; s.error = "The update didn’t finish. Nothing was changed, so you can try again.".into(); }
        });
    });
}

/// macOS runs a freshly downloaded app from a read-only place until it is moved.
pub fn cannot_replace() -> Option<&'static str> {
    let exe = std::env::current_exe().ok()?;
    let exe = exe.to_string_lossy();
    (exe.contains("/AppTranslocation/") || exe.starts_with("/Volumes/")).then_some("Quit Shemai, drag it into your Applications folder, open it from there, and then update.")
}
