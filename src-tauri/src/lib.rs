mod google;

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{AppHandle, Emitter, Manager, RunEvent, WindowEvent};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

static MAIN_WAS_FOCUSED: AtomicBool = AtomicBool::new(false);

fn quick_add_shortcut() -> Shortcut {
    Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::Space)
}

fn show_quick_add(app: &AppHandle) {
    let Some(win) = app.get_webview_window("quickadd") else {
        return;
    };
    if win.is_visible().unwrap_or(false) {
        hide_quick_add(app.clone());
        return;
    }
    let main_focused = app
        .get_webview_window("main")
        .and_then(|w| w.is_focused().ok())
        .unwrap_or(false);
    MAIN_WAS_FOCUSED.store(main_focused, Ordering::SeqCst);
    let _ = win.center();
    let _ = win.show();
    let _ = win.set_focus();
    let _ = win.emit("quickadd:open", ());
}

#[tauri::command]
fn hide_quick_add(app: AppHandle) {
    if let Some(win) = app.get_webview_window("quickadd") {
        let _ = win.hide();
    }
    #[cfg(target_os = "macos")]
    if !MAIN_WAS_FOCUSED.load(Ordering::SeqCst) {
        let _ = app.hide();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if shortcut == &quick_add_shortcut() && event.state() == ShortcutState::Pressed
                    {
                        show_quick_add(app);
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            hide_quick_add,
            google::google_sign_in,
            google::google_access_token,
            google::google_sign_out
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            if let Err(e) = app.global_shortcut().register(quick_add_shortcut()) {
                log::error!("could not register quick add shortcut: {e}");
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let RunEvent::Reopen { .. } = event {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
        });
}
