//! Atualização no Android. No desktop quem atualiza é o tauri-plugin-updater, que confere a assinatura.

use std::fs;
use tauri::AppHandle;

/// Android: atualização pelo módulo nativo gl-updater (apps.gustavolara.pro), via MainActivity.
/// `status` devolve {current, available, versionName, size, …}; `install` abre o fluxo nativo
/// (modal de confirmação do download → permissão → aviso do Play Protect → instalação).
#[tauri::command]
pub async fn android_update(app: AppHandle, action: String) -> Result<serde_json::Value, String> {
    if !cfg!(target_os = "android") {
        return Err("Disponível só no Android".into());
    }
    let action = if action == "install" { "install" } else { "status" };
    let root = crate::paths::root(&app)?;
    let reply = root.join("tropicalia-update-status.json");
    if action == "status" {
        let _ = fs::remove_file(&reply);
    }
    let tmp = root.join("tropicalia-update-request.tmp");
    fs::write(&tmp, serde_json::json!({ "action": action }).to_string()).map_err(|e| e.to_string())?;
    fs::rename(&tmp, root.join("tropicalia-update-request.json")).map_err(|e| e.to_string())?;
    if action == "install" {
        return Ok(serde_json::json!({ "ok": true }));
    }
    let started = std::time::Instant::now();
    while started.elapsed().as_secs() < 25 {
        if let Ok(raw) = fs::read_to_string(&reply) {
            if let Ok(value) = serde_json::from_str::<serde_json::Value>(&raw) {
                let _ = fs::remove_file(&reply);
                return Ok(value);
            }
        }
        tokio::time::sleep(std::time::Duration::from_millis(250)).await;
    }
    Err("O verificador de atualizações não respondeu. Tente de novo.".into())
}
