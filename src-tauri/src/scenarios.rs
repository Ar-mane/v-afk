//! The user's scenario inventory, saved as JSON in the app's config folder.
//!
//! Pattern alphabet (one character = half a second):
//!   W A S D  hold that movement key (repeats merge into one longer hold)
//!   space    jump (every space is its own jump)
//!   .        do nothing

use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

/// Longest pattern accepted (240 chars = two minutes).
const MAX_LEN: usize = 240;
const MAX_SCENARIOS: usize = 100;
const FILE: &str = "scenarios.json";

const DEFAULTS: [&str; 10] = [
    "AAAAAAAAAAADDDDDDDDDD ",
    "ADADADADADADADADADAD",
    "SSSSSAAAAAAADDDDD ",
    "ADADADADADADADAD SSSS",
    "AAAAAAAAADDD ",
    "SSSSADADADADADSSSS ",
    " ADADADADADAD ",
    "WWWWWAAAAAAAADDDDDDDDSSSSS ",
    "SSADADADADADSS ",
    "DDDDDDAAAAAASSSS ",
];

#[derive(Clone, Serialize, Deserialize)]
pub struct Scenario {
    pub pattern: String,
    #[serde(default = "yes")]
    pub enabled: bool,
}

fn yes() -> bool {
    true
}

/// Uppercases a pattern and drops every character the bot cannot play.
pub fn clean_pattern(raw: &str) -> String {
    raw.chars()
        .map(|c| c.to_ascii_uppercase())
        .filter(|c| matches!(c, 'W' | 'A' | 'S' | 'D' | ' ' | '.'))
        .take(MAX_LEN)
        .collect()
}

/// Cleans every pattern and removes the ones left empty.
pub fn clean(list: Vec<Scenario>) -> Vec<Scenario> {
    list.into_iter()
        .map(|s| Scenario { pattern: clean_pattern(&s.pattern), enabled: s.enabled })
        .filter(|s| !s.pattern.is_empty())
        .take(MAX_SCENARIOS)
        .collect()
}

/// The patterns the bot may pick from.
pub fn active(list: &[Scenario]) -> Vec<String> {
    list.iter().filter(|s| s.enabled).map(|s| s.pattern.clone()).collect()
}

fn defaults() -> Vec<Scenario> {
    DEFAULTS.iter().map(|p| Scenario { pattern: (*p).to_owned(), enabled: true }).collect()
}

fn path(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|dir| dir.join(FILE))
}

/// Reads the saved inventory, falling back to the built-in scenarios.
pub fn load(app: &AppHandle) -> Vec<Scenario> {
    path(app)
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|text| serde_json::from_str::<Vec<Scenario>>(&text).ok())
        .map(clean)
        .unwrap_or_else(defaults)
}

pub fn save(app: &AppHandle, list: &[Scenario]) -> Result<(), String> {
    let file = path(app).ok_or("no config folder")?;
    let text = serde_json::to_string_pretty(list).map_err(|e| e.to_string())?;
    write_atomic(&file, &text).map_err(|e| e.to_string())
}

/// Writes a temp file next to `file`, then renames it over the old one,
/// so a crash mid-write never leaves a half-written inventory behind.
fn write_atomic(file: &Path, text: &str) -> std::io::Result<()> {
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir)?;
    }
    let tmp = file.with_extension("json.tmp");
    let mut out = fs::File::create(&tmp)?;
    out.write_all(text.as_bytes())?;
    out.sync_all()?;
    drop(out);
    fs::rename(&tmp, file)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cleans_patterns() {
        assert_eq!(clean_pattern("aaaWWs dd x9.\n"), "AAAWWS DD .");
        assert_eq!(clean_pattern(&"w".repeat(500)).len(), MAX_LEN);
    }

    #[test]
    fn drops_empty_and_keeps_disabled() {
        let list = clean(vec![
            Scenario { pattern: "xyz".into(), enabled: true },
            Scenario { pattern: "ad ".into(), enabled: false },
        ]);
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].pattern, "AD ");
        assert!(active(&list).is_empty());
    }

    #[test]
    fn saves_atomically_and_overwrites() {
        let dir = std::env::temp_dir().join(format!("vafk-test-{}", std::process::id()));
        let file = dir.join(FILE);
        write_atomic(&file, "[1]").unwrap();
        write_atomic(&file, "[2]").unwrap();
        assert_eq!(fs::read_to_string(&file).unwrap(), "[2]");
        assert!(!file.with_extension("json.tmp").exists());
        fs::remove_dir_all(dir).unwrap();
    }
}
