use std::time::Duration;
use tauri::AppHandle;
use tauri_plugin_updater::UpdaterExt;

#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<Option<String>, String> {
    let updater = app
        .updater_builder()
        .configure_client(|c| c.connect_timeout(Duration::from_secs(10)))
        .build()
        .map_err(|e| e.to_string())?;
    let Some(update) = updater.check().await.map_err(|e| e.to_string())? else {
        return Ok(None);
    };
    update
        .download_and_install(|_, _| {}, || {})
        .await
        .map_err(|e| e.to_string())?;
    Ok(Some(update.version))
}
