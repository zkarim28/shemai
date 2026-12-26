//! Everything Shemai knows lives in one ordinary folder of readable files.
//! This mirrors server/storage.mjs exactly; test/contract.test.mjs runs the same checks on both.
use serde_json::{json, Map, Value};
use std::{
    fs, io,
    io::Write,
    path::{Path, PathBuf},
    sync::atomic::{AtomicU32, Ordering},
    time::SystemTime,
};
use unicode_normalization::UnicodeNormalization;

pub const FORMAT: u64 = 1;
const KEEP_BACKUPS: usize = 14;
const FOLDERS: [&str; 7] = ["Settings", "Planner", "Habits", "Goals", "Life", "Journal", "Notes"];
const ABOUT: &str = "This folder is your Shemai organizer.

  Settings   your name, theme and dashboard
  Planner    tasks and calendar
  Habits     habits, challenges and medals
  Goals      goals, life balance and weekly check-ins
  Life       people, books, money, lists and countdowns
  Journal    one file per day: water, sleep, mood and so on
  Notes      your notes, as ordinary Markdown files
  Backups    an automatic copy for each day you use Shemai (last 14)
  Trash      notes you deleted

It is all plain text and it never leaves this computer.
To move to another Mac, quit Shemai and copy this whole folder.
";

#[derive(Debug)]
pub enum Error {
    BadRequest(String),
    Conflict(Value),
    Io(io::Error),
}
impl From<io::Error> for Error {
    fn from(e: io::Error) -> Self {
        Error::Io(e)
    }
}
type Result<T> = std::result::Result<T, Error>;
fn bad<T>(text: impl Into<String>) -> Result<T> {
    Err(Error::BadRequest(text.into()))
}

pub fn local_date() -> String {
    chrono::Local::now().format("%Y-%m-%d").to_string()
}
fn stamp() -> String {
    chrono::Local::now().format("%Y-%m-%d %H.%M.%S").to_string()
}
fn iso(t: chrono::DateTime<chrono::Utc>) -> String {
    t.format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string()
}
fn iso_file(t: io::Result<SystemTime>) -> Value {
    t.map(|t| Value::String(iso(t.into()))).unwrap_or(Value::Null)
}
pub fn is_date(s: &str) -> bool {
    let b = s.as_bytes();
    let digits = |r: std::ops::Range<usize>| b[r].iter().all(u8::is_ascii_digit);
    b.len() == 10 && b[4] == b'-' && b[7] == b'-' && digits(0..4) && digits(5..7) && digits(8..10)
        && (1..=12).contains(&s[5..7].parse::<u8>().unwrap_or(0))
        && (1..=31).contains(&s[8..10].parse::<u8>().unwrap_or(0))
}
fn is_id(s: &str) -> bool {
    (8..=64).contains(&s.len()) && s.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-')
}

pub struct Storage {
    pub root: PathBuf,
    files: Map<String, Value>,
    objects: Vec<String>,
    problems: Vec<String>,
    backed_up: Option<String>,
}

impl Storage {
    pub fn open(root: PathBuf) -> Result<Self> {
        let map: Value = serde_json::from_str(include_str!("../../server/files.json")).expect("files.json");
        let mut s = Storage {
            root,
            files: map["files"].as_object().cloned().expect("files"),
            objects: map["objects"].as_array().expect("objects").iter().filter_map(|v| v.as_str().map(String::from)).collect(),
            problems: vec![],
            backed_up: None,
        };
        fs::create_dir_all(&s.root)?;
        fs::write(s.root.join("About this folder.txt"), ABOUT)?;
        s.backup(&local_date())?;
        Ok(s)
    }

    fn doc_file(&self, name: &str) -> Result<PathBuf> {
        match self.files.get(name).and_then(Value::as_str) {
            Some(f) => Ok(self.root.join(f)),
            None => bad("Unknown document."),
        }
    }
    fn day_file(&self, date: &str) -> Result<PathBuf> {
        if !is_date(date) {
            return bad("That is not a valid date.");
        }
        Ok(self.root.join("Journal").join(&date[..4]).join(&date[..7]).join(format!("{date}.json")))
    }
    fn right_kind(&self, name: &str, data: &Value) -> bool {
        if self.objects.iter().any(|o| o == name) { data.is_object() } else { data.is_array() }
    }

    /// Returns None when missing. A damaged file is set aside, never overwritten.
    fn read_json(&mut self, file: &Path) -> Result<Option<Value>> {
        let bytes = match fs::read(file) {
            Ok(b) => b,
            Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(None),
            Err(e) => return Err(e.into()),
        };
        if let Ok(v) = serde_json::from_slice::<Value>(&bytes) {
            if v.get("data").is_some() {
                return Ok(Some(v));
            }
        }
        let name = |p: &Path| p.file_name().unwrap_or_default().to_string_lossy().into_owned();
        let stem = file.file_stem().unwrap_or_default().to_string_lossy();
        let aside = file.with_file_name(format!("{stem} (damaged {}).json", stamp()));
        fs::rename(file, &aside)?;
        self.problems.push(format!("{} could not be read, so it was set aside as “{}”. A recent copy is in Backups.", name(file), name(&aside)));
        Ok(None)
    }

    fn save(&mut self, file: PathBuf, base_rev: &Value, data: Value, date: Option<&str>) -> Result<Value> {
        self.daily_backup()?;
        let current = self.read_json(&file)?;
        let rev = current.as_ref().and_then(|c| c["rev"].as_u64()).unwrap_or(0);
        if base_rev.as_u64() != Some(rev) {
            let data = current.map(|mut c| c["data"].take()).unwrap_or(Value::Null);
            return Err(Error::Conflict(json!({ "rev": rev, "data": data })));
        }
        write_atomic(&file, wrap(rev + 1, data, date).as_bytes())?;
        Ok(json!({ "rev": rev + 1 }))
    }
    pub fn save_doc(&mut self, name: &str, base_rev: &Value, data: Value) -> Result<Value> {
        let file = self.doc_file(name)?;
        if !self.right_kind(name, &data) {
            return bad("Wrong kind of data.");
        }
        self.save(file, base_rev, data, None)
    }
    pub fn save_day(&mut self, date: &str, base_rev: &Value, data: Value) -> Result<Value> {
        let file = self.day_file(date)?;
        if !data.is_object() {
            return bad("Wrong kind of data.");
        }
        self.save(file, base_rev, data, Some(date))
    }

    pub fn load(&mut self) -> Result<Value> {
        let part = |v: Value| json!({ "rev": v["rev"].as_u64().unwrap_or(0), "data": v["data"] });
        let (mut docs, mut days) = (Map::new(), Map::new());
        for name in self.files.keys().cloned().collect::<Vec<_>>() {
            let file = self.doc_file(&name)?;
            if let Some(v) = self.read_json(&file)? {
                docs.insert(name, part(v));
            }
        }
        for year in list(&self.root.join("Journal"))?.into_iter().filter(|p| p.is_dir()) {
            for month in list(&year)?.into_iter().filter(|p| p.is_dir()) {
                for file in list(&month)?.into_iter().filter(|p| p.is_file()) {
                    let name = file.file_name().unwrap_or_default().to_string_lossy().into_owned();
                    let Some(date) = name.strip_suffix(".json").filter(|d| is_date(d)) else { continue };
                    if let Some(v) = self.read_json(&file)? {
                        days.insert(date.to_string(), part(v));
                    }
                }
            }
        }
        let notes: Vec<Value> = self.notes()?.into_iter().map(|(n, _)| Value::Object(n)).collect();
        Ok(json!({ "docs": docs, "days": days, "notes": notes, "problems": std::mem::take(&mut self.problems) }))
    }

    // ---- notes: Markdown with a small header -----------------------------
    fn notes(&self) -> Result<Vec<(Map<String, Value>, PathBuf)>> {
        let mut out = vec![];
        for file in list(&self.root.join("Notes"))? {
            if file.is_file() && file.extension().is_some_and(|e| e == "md") {
                let text = String::from_utf8_lossy(&fs::read(&file)?).into_owned();
                out.push((parse_note(&text, &file), file));
            }
        }
        Ok(out)
    }
    fn find_note(&self, id: &str) -> Result<Option<PathBuf>> {
        Ok(self.notes()?.into_iter().find(|(n, _)| n["id"] == id).map(|(_, f)| f))
    }
    pub fn save_note(&mut self, id: &str, note: Value) -> Result<Value> {
        if !is_id(id) {
            return bad("Bad note id.");
        }
        let Value::Object(mut note) = note else { return bad("Bad note.") };
        if !note.get("body").is_some_and(Value::is_string) || !note.get("title").map_or(true, Value::is_string) {
            return bad("Bad note.");
        }
        self.daily_backup()?;
        let title: String = note.get("title").and_then(Value::as_str).unwrap_or("").chars().take(300).collect();
        note.insert("id".into(), id.into());
        note.insert("title".into(), title.into());
        let old = self.find_note(id)?;
        let file = self.root.join("Notes").join(note_file_name(&note));
        write_atomic(&file, format_note(&note).as_bytes())?;
        if let Some(old) = old.filter(|o| *o != file) {
            // Same file under a differently normalised or cased name must not be removed.
            if fs::canonicalize(&old).ok() != fs::canonicalize(&file).ok() {
                fs::remove_file(old)?;
            }
        }
        Ok(json!({ "ok": true }))
    }
    pub fn trash_note(&mut self, id: &str) -> Result<Value> {
        if !is_id(id) {
            return bad("Bad note id.");
        }
        if let Some(old) = self.find_note(id)? {
            let dir = self.root.join("Trash");
            fs::create_dir_all(&dir)?;
            fs::rename(&old, dir.join(format!("{} {}", stamp(), old.file_name().unwrap_or_default().to_string_lossy())))?;
        }
        Ok(json!({ "ok": true }))
    }

    // ---- backups ---------------------------------------------------------
    fn daily_backup(&mut self) -> Result<()> {
        if self.backed_up.as_deref() != Some(&local_date()) {
            self.backup(&local_date())?;
        }
        Ok(())
    }
    pub fn backup(&mut self, label: &str) -> Result<()> {
        self.backed_up = Some(local_date());
        let backups = self.root.join("Backups");
        let dest = backups.join(label);
        let have: Vec<PathBuf> = list(&self.root)?.into_iter().filter(|p| p.is_dir() && !p.ends_with("Backups") && !p.ends_with("Trash")).collect();
        if have.is_empty() || dest.exists() {
            return Ok(());
        }
        let tmp = backups.join(format!("{label}.partial"));
        if tmp.exists() {
            fs::remove_dir_all(&tmp)?;
        }
        for dir in have {
            copy_dir(&dir, &tmp.join(dir.file_name().unwrap_or_default()))?;
        }
        fs::rename(&tmp, &dest)?;
        let mut daily: Vec<PathBuf> = list(&backups)?.into_iter().filter(|p| p.is_dir() && p.file_name().and_then(|n| n.to_str()).is_some_and(is_date)).collect();
        daily.sort();
        for old in daily.iter().take(daily.len().saturating_sub(KEEP_BACKUPS)) {
            fs::remove_dir_all(old)?;
        }
        Ok(())
    }

    pub fn export_all(&mut self) -> Result<Value> {
        let mut all = self.load()?;
        let strip = |v: &mut Value| Value::Object(v.as_object_mut().map(|m| m.iter_mut().map(|(k, v)| (k.clone(), v["data"].take())).collect()).unwrap_or_default());
        Ok(json!({ "app": "shemai", "format": FORMAT, "exportedAt": iso(chrono::Utc::now()), "docs": strip(&mut all["docs"]), "days": strip(&mut all["days"]), "notes": all["notes"].take() }))
    }

    /// Replaces what is here with an export, after keeping a full copy.
    pub fn import_all(&mut self, bundle: Value) -> Result<Value> {
        let (Some(docs), Some(days), Some(notes), true) = (bundle["docs"].as_object(), bundle["days"].as_object(), bundle["notes"].as_array(), bundle["app"] == "shemai") else {
            return bad("That file is not a Shemai export.");
        };
        if bundle["format"].as_u64().unwrap_or(0) > FORMAT {
            return bad("That export came from a newer Shemai. Update first, then import it.");
        }
        for (name, data) in docs {
            self.doc_file(name)?;
            if !self.right_kind(name, data) {
                return bad(format!("The {name} part of that export is damaged."));
            }
        }
        for (date, data) in days {
            self.day_file(date)?;
            if !data.is_object() {
                return bad(format!("The entry for {date} is damaged."));
            }
        }
        if !notes.iter().all(|n| n["id"].as_str().is_some_and(is_id) && n["body"].is_string()) {
            return bad("A note in that export is damaged.");
        }
        self.backup(&format!("Before import {}", stamp()))?;
        for dir in FOLDERS {
            let dir = self.root.join(dir);
            if dir.exists() {
                fs::remove_dir_all(dir)?;
            }
        }
        for (name, data) in docs {
            write_atomic(&self.doc_file(name)?, wrap(1, data.clone(), None).as_bytes())?;
        }
        for (date, data) in days {
            write_atomic(&self.day_file(date)?, wrap(1, data.clone(), Some(date)).as_bytes())?;
        }
        for n in notes.iter().filter_map(Value::as_object) {
            write_atomic(&self.root.join("Notes").join(note_file_name(n)), format_note(n).as_bytes())?;
        }
        Ok(json!({ "ok": true }))
    }
}

fn wrap(rev: u64, data: Value, date: Option<&str>) -> String {
    let mut v = json!({ "format": FORMAT, "rev": rev, "updatedAt": iso(chrono::Utc::now()) });
    if let Some(d) = date {
        v["date"] = d.into();
    }
    v["data"] = data;
    serde_json::to_string_pretty(&v).expect("json") + "\n"
}
fn list(dir: &Path) -> Result<Vec<PathBuf>> {
    match fs::read_dir(dir) {
        Ok(entries) => Ok(entries.collect::<io::Result<Vec<_>>>()?.into_iter().map(|e| e.path()).collect()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(vec![]),
        Err(e) => Err(e.into()),
    }
}
fn copy_dir(from: &Path, to: &Path) -> Result<()> {
    fs::create_dir_all(to)?;
    for p in list(from)? {
        let dest = to.join(p.file_name().unwrap_or_default());
        if p.is_dir() { copy_dir(&p, &dest)? } else { fs::copy(&p, &dest).map(drop)? }
    }
    Ok(())
}
pub fn write_atomic(file: &Path, bytes: &[u8]) -> Result<()> {
    static N: AtomicU32 = AtomicU32::new(0);
    let dir = file.parent().expect("parent");
    fs::create_dir_all(dir)?;
    let tmp = dir.join(format!("{}.{}-{}.tmp", file.file_name().unwrap_or_default().to_string_lossy(), std::process::id(), N.fetch_add(1, Ordering::Relaxed)));
    let done = (|| {
        let mut f = fs::File::create(&tmp)?;
        f.write_all(bytes)?;
        f.sync_all()?;
        fs::rename(&tmp, file)
    })();
    if done.is_err() {
        let _ = fs::remove_file(&tmp);
    }
    Ok(done?)
}

fn note_file_name(n: &Map<String, Value>) -> String {
    let title = n.get("title").and_then(Value::as_str).filter(|t| !t.is_empty()).unwrap_or("Untitled");
    let clean: String = title.nfc().map(|c| if "/\\:*?\"<>|".contains(c) || c < ' ' { ' ' } else { c }).collect();
    let clean = clean.split_whitespace().collect::<Vec<_>>().join(" ");
    let short: String = clean.trim_start_matches(['.', ' ']).chars().take(60).collect();
    let short = if short.trim().is_empty() { "Untitled" } else { short.trim() };
    format!("{short} ({}).md", &n["id"].as_str().unwrap_or("00000000")[..8])
}
fn format_note(n: &Map<String, Value>) -> String {
    let head: Vec<String> = n.iter().filter(|(k, _)| *k != "body" && *k != "file" && !k.is_empty() && k.bytes().all(|c| c.is_ascii_alphabetic())).map(|(k, v)| format!("{k}: {v}")).collect();
    format!("---\n{}\n---\n\n{}", head.join("\n"), n["body"].as_str().unwrap_or(""))
}
fn parse_note(text: &str, file: &Path) -> Map<String, Value> {
    let name = file.file_name().unwrap_or_default().to_string_lossy().into_owned();
    let stat = fs::metadata(file);
    let mut n = Map::new();
    if let Ok(s) = &stat {
        n.insert("createdAt".into(), iso_file(s.created()));
        n.insert("updatedAt".into(), iso_file(s.modified()));
    }
    let mut body = text;
    if let Some((head, rest)) = text.strip_prefix("---\n").and_then(|t| t.split_once("\n---\n")) {
        for (k, v) in head.lines().filter_map(|l| l.split_once(": ")).filter(|(k, _)| !k.is_empty()) {
            n.insert(k.into(), serde_json::from_str(v).unwrap_or_else(|_| v.into()));
        }
        body = rest.strip_prefix('\n').unwrap_or(rest);
    }
    // A Markdown file dropped in by hand has no header; give it a stable id from its name.
    if !n.get("id").and_then(Value::as_str).is_some_and(is_id) {
        let hex: String = name.bytes().map(|b| format!("{b:02x}")).collect();
        n.insert("id".into(), format!("file-{}", &hex[..hex.len().min(48)]).into());
    }
    let title = match n.get("title") {
        Some(Value::String(t)) => t.clone(),
        Some(v) if !v.is_null() => v.to_string(),
        _ => name.strip_suffix(".md").unwrap_or(&name).to_string(),
    };
    n.insert("title".into(), title.into());
    n.insert("body".into(), body.into());
    n
}
