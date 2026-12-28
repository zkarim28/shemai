//! The "Clean up" button. After installing, the disk image Shemai came on is no use to anyone: updates
//! never read it. While that disk is still open, Shemai offers to eject it and put its file in the Trash.
//! Looking only asks macOS which disk images are open. No folder is read until someone clicks.
use objc2_foundation::{NSFileManager, NSString, NSURL};
use plist::Value;
use std::{io::Cursor, path::{Path, PathBuf}, process::Command};

#[derive(Debug, PartialEq)]
struct Disk { mount: String, image: PathBuf }

fn open_disks() -> Vec<Disk> {
    // Running from the installer itself: it is still needed.
    if crate::update::cannot_replace().is_some() { return vec![] }
    Command::new("/usr/bin/hdiutil").args(["info", "-plist"]).output().map(|o| ours(&o.stdout)).unwrap_or_default()
}

/// Only disks called Shemai that came from a file called Shemai….dmg.
fn ours(info: &[u8]) -> Vec<Disk> {
    let Ok(info) = Value::from_reader(Cursor::new(info)) else { return vec![] };
    let images = info.as_dictionary().and_then(|d| d.get("images")?.as_array()).cloned().unwrap_or_default();
    images.iter().filter_map(|i| {
        let i = i.as_dictionary()?;
        let image = PathBuf::from(i.get("image-path")?.as_string()?);
        let file = image.file_name()?.to_str()?;
        if !file.starts_with("Shemai") || !file.to_lowercase().ends_with(".dmg") { return None }
        let mount = i.get("system-entities")?.as_array()?.iter().find_map(|e| e.as_dictionary()?.get("mount-point")?.as_string())?;
        // A second disk with the same name is mounted as "Shemai 1".
        let rest = mount.strip_prefix("/Volumes/Shemai")?;
        rest.trim_start().chars().all(|c| c.is_ascii_digit()).then(|| Disk { mount: mount.into(), image })
    }).collect()
}

pub fn found() -> bool { !open_disks().is_empty() }

pub fn clean_up() -> Result<(), String> {
    for d in open_disks() {
        if !Command::new("/usr/sbin/diskutil").args(["eject", &d.mount]).output().is_ok_and(|o| o.status.success()) {
            return Err("The installer disk is still in use. Close anything open from it, then try again.".into());
        }
        // It may have been thrown away already. Being refused a look is not the same as gone.
        let gone = std::fs::symlink_metadata(&d.image).is_err_and(|e| e.kind() == std::io::ErrorKind::NotFound);
        if !gone && !trash(&d.image) {
            let _ = Command::new("/usr/bin/open").arg("-R").arg(&d.image).spawn();
            return Err("The disk is ejected, but macOS didn’t let Shemai move the file. It’s selected in Finder, so you can drag it to the Trash.".into());
        }
    }
    Ok(())
}

fn trash(file: &Path) -> bool {
    let url = NSURL::fileURLWithPath(&NSString::from_str(&file.to_string_lossy()));
    NSFileManager::defaultManager().trashItemAtURL_resultingItemURL_error(&url, None).inspect_err(|e| eprintln!("installer: {e}")).is_ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    fn image(file: &str, mount: &str) -> String {
        format!("<dict><key>image-path</key><string>{file}</string><key>system-entities</key><array><dict><key>dev-entry</key><string>/dev/disk9</string></dict><dict><key>mount-point</key><string>{mount}</string></dict></array></dict>")
    }
    fn found(images: &[String]) -> Vec<String> {
        ours(format!("<?xml version=\"1.0\"?><plist version=\"1.0\"><dict><key>images</key><array>{}</array></dict></plist>", images.concat()).as_bytes()).into_iter().map(|d| d.mount).collect()
    }
    #[test]
    fn finds_only_shemai_installers() {
        assert_eq!(found(&[
            image("/Users/a/Downloads/obs-studio.dmg", "/Volumes/OBS Studio"),
            image("/Users/a/Downloads/Shemai.dmg", "/Volumes/Shemai"),
            image("/Users/a/Downloads/Shemai_1.0.0_universal (1).dmg", "/Volumes/Shemai 1"),
            image("/Users/a/Downloads/Other.dmg", "/Volumes/Shemai"),
            image("/Users/a/Shemai.dmg", "/Volumes/Backup"),
            image("/Users/a/Shemai photos.dmg", "/Volumes/Shemai photos"),
            image("/Users/a/Shemai.sparseimage", "/Volumes/Shemai"),
        ]), ["/Volumes/Shemai", "/Volumes/Shemai 1"]);
        assert!(found(&[]).is_empty());
        assert!(ours(b"nonsense").is_empty());
    }
}
