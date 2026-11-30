// Hide the console window in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod bot;
mod scenarios;

use bot::{Bot, Snapshot};
use scenarios::Scenario;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, RunEvent, State};

/// The full scenario list, including disabled ones, as last saved.
struct Inventory(Mutex<Vec<Scenario>>);

/// Keep the window above the game while the bot runs.
fn pin_window(app: &AppHandle, on_top: bool) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_always_on_top(on_top);
    }
}

#[tauri::command]
fn snapshot(bot: State<Bot>) -> Snapshot {
    bot.snapshot()
}

#[tauri::command]
fn toggle(app: AppHandle, bot: State<Bot>) -> Snapshot {
    let snap = if bot.is_running() { bot.stop(&app) } else { bot.start(&app) };
    pin_window(&app, bot.is_running());
    snap
}

#[tauri::command]
fn get_scenarios(inventory: State<Inventory>) -> Vec<Scenario> {
    inventory.0.lock().unwrap().clone()
}

/// Cleans, saves and applies the list; returns it as stored.
#[tauri::command]
fn save_scenarios(
    app: AppHandle,
    bot: State<Bot>,
    inventory: State<Inventory>,
    list: Vec<Scenario>,
) -> Result<Vec<Scenario>, String> {
    let list = scenarios::clean(list);
    scenarios::save(&app, &list)?;
    bot.set_scenarios(scenarios::active(&list));
    *inventory.0.lock().unwrap() = list.clone();
    Ok(list)
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

fn main() {
    tauri::Builder::default()
        // A second copy would press keys too: focus the running one instead.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .manage(Bot::new())
        .setup(|app| {
            let list = scenarios::load(app.handle());
            app.state::<Bot>().set_scenarios(scenarios::active(&list));
            app.manage(Inventory(Mutex::new(list)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![snapshot, toggle, get_scenarios, save_scenarios, quit])
        .build(tauri::generate_context!())
        .expect("failed to build V-AFK")
        .run(|app, event| {
            // Never leave a key held down when the app goes away.
            if let RunEvent::Exit = event {
                app.state::<Bot>().stop(app);
            }
        });
}
