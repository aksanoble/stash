use std::{fs, path::PathBuf, str::FromStr, sync::Mutex};

use serde_json::{Value, json};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

const DEFAULT: &str = "control+alt+Space";

#[derive(Default)]
pub struct Current(Mutex<Option<Shortcut>>);

fn settings_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|d| d.join("settings.json"))
}

fn read_settings(app: &AppHandle) -> Value {
    settings_path(app)
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_else(|| json!({}))
}

fn save(app: &AppHandle, shortcut: Option<Shortcut>) -> Result<(), String> {
    let path = settings_path(app).ok_or("Stash has no settings folder")?;
    let mut settings = read_settings(app);
    settings["quickAddShortcut"] = shortcut.map_or(Value::Null, |s| Value::String(s.to_string()));
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    fs::write(path, settings.to_string()).map_err(|e| e.to_string())
}

pub fn register_saved(app: &AppHandle) {
    let saved = match read_settings(app).get("quickAddShortcut") {
        Some(Value::Null) => None,
        Some(Value::String(s)) => Shortcut::from_str(s).ok(),
        _ => Shortcut::from_str(DEFAULT).ok(),
    };
    let Some(shortcut) = saved else { return };
    match app.global_shortcut().register(shortcut) {
        Ok(()) => *app.state::<Current>().0.lock().unwrap() = Some(shortcut),
        Err(e) => log::error!("could not register quick add shortcut: {e}"),
    }
}

#[tauri::command]
pub fn get_quick_add_shortcut(state: State<Current>) -> Option<String> {
    state.0.lock().unwrap().map(|s| s.to_string())
}

#[tauri::command]
pub fn set_quick_add_shortcut(
    app: AppHandle,
    state: State<Current>,
    shortcut: Option<String>,
) -> Result<Option<String>, String> {
    let next = shortcut
        .as_deref()
        .map(Shortcut::from_str)
        .transpose()
        .map_err(|_| "Stash doesn't recognise that shortcut.".to_string())?;
    let mut current = state.0.lock().unwrap();
    if *current != next {
        let global = app.global_shortcut();
        if let Some(old) = *current {
            let _ = global.unregister(old);
        }
        if let Some(new) = next
            && global.register(new).is_err()
        {
            if let Some(old) = *current {
                let _ = global.register(old);
            }
            return Err("That shortcut is in use by another app. Try a different one.".into());
        }
        *current = next;
    }
    save(&app, next)?;
    Ok(next.map(|s| s.to_string()))
}
