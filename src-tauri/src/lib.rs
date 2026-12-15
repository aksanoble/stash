mod google;

use tauri::{AppHandle, Emitter, Manager, RunEvent, WindowEvent};
#[cfg(target_os = "macos")]
use tauri_nspanel::ManagerExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

#[cfg(target_os = "macos")]
tauri_nspanel::tauri_panel! {
    panel!(QuickAddPanel {
        config: {
            can_become_key_window: true,
            is_floating_panel: true
        }
    })
}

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
    let _ = win.center();
    #[cfg(target_os = "macos")]
    if let Ok(panel) = app.get_webview_panel("quickadd") {
        panel.show_and_make_key();
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = win.show();
        let _ = win.set_focus();
    }
    let _ = win.emit("quickadd:open", ());
}

#[tauri::command]
fn hide_quick_add(app: AppHandle) {
    #[cfg(target_os = "macos")]
    if let Ok(panel) = app.get_webview_panel("quickadd") {
        panel.hide();
        return;
    }
    if let Some(win) = app.get_webview_window("quickadd") {
        let _ = win.hide();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = builder.plugin(tauri_nspanel::init());
    builder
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
            #[cfg(target_os = "macos")]
            {
                use tauri_nspanel::{CollectionBehavior, PanelLevel, StyleMask, WebviewWindowExt};
                let panel = app
                    .get_webview_window("quickadd")
                    .expect("quickadd window")
                    .to_panel::<QuickAddPanel>()?;
                if let Err(e) =
                    panel.add_style_mask(StyleMask::empty().nonactivating_panel().into())
                {
                    log::error!("could not make quick add non-activating: {e:?}");
                }
                panel.set_level(PanelLevel::Floating.value());
                panel.set_collection_behavior(
                    CollectionBehavior::new()
                        .can_join_all_spaces()
                        .full_screen_auxiliary()
                        .value(),
                );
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
