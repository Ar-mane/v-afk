//! Anti-AFK input engine: plays short movement patterns on a background thread.

use serde::Serialize;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

/// How long one pattern character holds its key.
pub const MS_PER_CHAR: u64 = 500;
/// Pause between two scenarios.
const COOLDOWN_MS: u64 = 5_000;
/// Granularity of every wait, so Stop is effectively instant.
const TICK: Duration = Duration::from_millis(20);

#[derive(Clone, Copy, Serialize, Default, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Phase {
    #[default]
    Idle,
    Input,
    Cooldown,
}

/// Everything the UI needs to render, pushed as the `bot` event on every change.
#[derive(Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    running: bool,
    phase: Phase,
    /// Unix epoch ms when the session started (comparable to JS `Date.now()`).
    started_at: u64,
    /// Duration of the last finished session, shown while idle.
    last_session_ms: u64,
    cycles: u32,
    scenario: String,
    /// Index of the run currently being held, and its length in chars.
    pos: usize,
    run: usize,
    /// Label of the key currently held ("W", "A", "S", "D", "SPACE").
    key: Option<&'static str>,
    ms_per_char: u64,
    cooldown_ms: u64,
}

struct Shared {
    running: AtomicBool,
    snap: Mutex<Snapshot>,
    /// Patterns to pick from (see `scenarios.rs` for the alphabet).
    scenarios: Mutex<Vec<String>>,
}

pub struct Bot {
    shared: Arc<Shared>,
    worker: Mutex<Option<JoinHandle<()>>>,
}

impl Bot {
    pub fn new() -> Self {
        Self {
            shared: Arc::new(Shared {
                running: AtomicBool::new(false),
                snap: Mutex::new(Snapshot { ms_per_char: MS_PER_CHAR, cooldown_ms: COOLDOWN_MS, ..Default::default() }),
                scenarios: Mutex::new(Vec::new()),
            }),
            worker: Mutex::new(None),
        }
    }

    /// Replaces the patterns; a running bot uses them from its next scenario on.
    pub fn set_scenarios(&self, patterns: Vec<String>) {
        *self.shared.scenarios.lock().unwrap() = patterns;
    }

    pub fn snapshot(&self) -> Snapshot {
        self.shared.snap.lock().unwrap().clone()
    }

    pub fn is_running(&self) -> bool {
        self.shared.running.load(Ordering::SeqCst)
    }

    pub fn start(&self, app: &AppHandle) -> Snapshot {
        if self.shared.running.swap(true, Ordering::SeqCst) {
            return self.snapshot();
        }

        self.shared.update(app, |s| {
            s.running = true;
            s.phase = Phase::Input;
            s.started_at = now_ms();
            s.last_session_ms = 0;
            s.cycles = 0;
            s.scenario.clear();
            s.key = None;
        });

        let shared = Arc::clone(&self.shared);
        let app = app.clone();
        *self.worker.lock().unwrap() = Some(thread::spawn(move || shared.work(&app)));
        self.snapshot()
    }

    pub fn stop(&self, app: &AppHandle) -> Snapshot {
        if !self.shared.running.swap(false, Ordering::SeqCst) {
            return self.snapshot();
        }

        // The worker re-checks the flag every TICK, so this join is short.
        if let Some(handle) = self.worker.lock().unwrap().take() {
            let _ = handle.join();
        }
        input::release_all();

        self.shared.update(app, |s| {
            s.running = false;
            s.phase = Phase::Idle;
            s.last_session_ms = now_ms().saturating_sub(s.started_at);
            s.scenario.clear();
            s.key = None;
            s.pos = 0;
            s.run = 0;
        });
        self.snapshot()
    }
}

impl Shared {
    fn update(&self, app: &AppHandle, f: impl FnOnce(&mut Snapshot)) {
        let snap = {
            let mut s = self.snap.lock().unwrap();
            f(&mut s);
            s.clone()
        };
        let _ = app.emit("bot", snap);
    }

    fn running(&self) -> bool {
        self.running.load(Ordering::SeqCst)
    }

    /// Sleeps up to `ms`, waking early if the bot is stopped. Returns false if stopped.
    fn wait(&self, ms: u64) -> bool {
        let deadline = Instant::now() + Duration::from_millis(ms);
        while self.running() {
            let left = deadline.saturating_duration_since(Instant::now());
            if left.is_zero() {
                return true;
            }
            thread::sleep(left.min(TICK));
        }
        false
    }

    fn work(&self, app: &AppHandle) {
        let mut rng = Rng::seeded();
        let mut last = String::new();

        while self.running() {
            let Some(scenario) = self.pick(&mut rng, &last) else {
                // Nothing enabled: idle until the user adds or enables a scenario.
                if !self.wait(1_000) {
                    break;
                }
                continue;
            };
            if !self.play(app, &scenario) {
                break;
            }
            last = scenario;

            self.update(app, |s| {
                s.cycles += 1;
                s.phase = Phase::Cooldown;
                s.key = None;
                s.pos = s.scenario.len();
                s.run = 0;
            });
            if !self.wait(COOLDOWN_MS) {
                break;
            }
        }
    }

    /// A random enabled pattern, avoiding the previous one when there is a choice.
    fn pick(&self, rng: &mut Rng, last: &str) -> Option<String> {
        let list = self.scenarios.lock().unwrap();
        let choices: Vec<&String> = list.iter().filter(|p| p.as_str() != last).collect();
        if choices.is_empty() {
            return list.first().cloned();
        }
        Some(choices[rng.below(choices.len())].clone())
    }

    /// Plays one pattern, holding each run of identical chars as a single key press.
    /// Every space is its own jump; `.` just waits.
    fn play(&self, app: &AppHandle, pattern: &str) -> bool {
        let bytes = pattern.as_bytes();
        let mut i = 0;

        while i < bytes.len() {
            if !self.running() {
                return false;
            }

            let symbol = bytes[i];
            let run = if symbol == b' ' { 1 } else { bytes[i..].iter().take_while(|&&b| b == symbol).count() };
            let key = input::key_for(symbol);

            self.update(app, |s| {
                s.phase = Phase::Input;
                if i == 0 {
                    s.scenario = pattern.to_owned();
                }
                s.pos = i;
                s.run = run;
                s.key = key.map(|k| k.label);
            });

            let hold = run as u64 * MS_PER_CHAR;
            let finished = match key {
                Some(k) => {
                    input::press(k.vk, false);
                    let finished = self.wait(hold);
                    input::press(k.vk, true);
                    finished
                }
                None => self.wait(hold),
            };
            if !finished {
                return false;
            }

            i += run;
        }
        true
    }
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// Tiny xorshift RNG; avoids pulling in the `rand` crate for one random index.
struct Rng(u64);

impl Rng {
    fn seeded() -> Self {
        let nanos =
            SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_nanos() as u64).unwrap_or(0x9E37_79B9_7F4A_7C15);
        Self(nanos | 1)
    }

    fn below(&mut self, n: usize) -> usize {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        (self.0 % n as u64) as usize
    }
}

mod input {
    #[derive(Clone, Copy)]
    pub struct Key {
        pub vk: u16,
        pub label: &'static str,
    }

    const SPACE: u16 = 0x20;

    pub fn key_for(symbol: u8) -> Option<Key> {
        let (vk, label) = match symbol {
            b'A' => (b'A' as u16, "A"),
            b'W' => (b'W' as u16, "W"),
            b'S' => (b'S' as u16, "S"),
            b'D' => (b'D' as u16, "D"),
            b' ' => (SPACE, "SPACE"),
            _ => return None,
        };
        Some(Key { vk, label })
    }

    pub fn release_all() {
        for vk in [b'A' as u16, b'W' as u16, b'S' as u16, b'D' as u16, SPACE] {
            press(vk, true);
        }
    }

    /// Sends a key event as a hardware scan code, which games reading raw input also see.
    #[cfg(windows)]
    pub fn press(vk: u16, up: bool) {
        use std::mem::size_of;
        use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
            MapVirtualKeyW, SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, KEYEVENTF_SCANCODE,
            MAPVK_VK_TO_VSC,
        };

        let scan = unsafe { MapVirtualKeyW(vk as u32, MAPVK_VK_TO_VSC) } as u16;
        let input = INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: vk,
                    wScan: scan,
                    dwFlags: KEYEVENTF_SCANCODE | if up { KEYEVENTF_KEYUP } else { 0 },
                    time: 0,
                    dwExtraInfo: 0,
                },
            },
        };
        unsafe { SendInput(1, &input, size_of::<INPUT>() as i32) };
    }

    #[cfg(not(windows))]
    pub fn press(_vk: u16, _up: bool) {}
}
