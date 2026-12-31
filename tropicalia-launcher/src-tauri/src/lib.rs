//! Tropicalia Universal Launcher — backend Tauri v2.

mod content;
mod controls;
mod curseforge;
mod download;
mod game;
mod java;
mod net;
mod paths;
mod server;
mod servers_dat;
mod system;
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
mod touch_theme;
mod tray;
mod updater;

use std::collections::HashMap;
use tauri::{Manager, WindowEvent};
use tokio::sync::Mutex;

pub struct AppState {
    pub http: reqwest::Client,
    /// instância → pid do jogo
    pub games: Mutex<HashMap<String, u32>>,
    pub servers: Mutex<HashMap<String, server::RunningServer>>,
    pub tray: std::sync::Mutex<Option<tray::TrayItems>>,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_dialog::init());

    // Atualização automática pelo apps.gustavolara.pro (src/lib/services/auto-update.ts).
    // No Android quem atualiza é o módulo nativo gl-updater.
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init());

    builder
        .manage(AppState {
            http: download::client(),
            games: Mutex::new(HashMap::new()),
            servers: Mutex::new(HashMap::new()),
            tray: std::sync::Mutex::new(None),
        })
        .setup(|app| {
            tray::setup(app.handle())?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // Com jogo ou servidor rodando, fechar a janela só esconde na bandeja (ou minimiza, sem bandeja).
            if let WindowEvent::CloseRequested { api, .. } = event {
                let state = window.app_handle().state::<AppState>();
                let busy = state.games.try_lock().map(|g| !g.is_empty()).unwrap_or(true)
                    || state.servers.try_lock().map(|s| !s.is_empty()).unwrap_or(true);
                if busy {
                    api.prevent_close();
                    tray::hide_main(window.app_handle());
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            curseforge::curseforge_get,
            controls::controls_apply,
            controls::controls_orientation,
            controls::controls_transfer,
            game::game_launch,
            game::game_kill,
            game::game_running,
            game::horizon_options_get,
            game::horizon_options_set,
            game::horizon_prepare_sync,
            content::content_list,
            content::content_toggle,
            content::content_delete,
            content::horizon_mods_state_get,
            content::horizon_native_mods,
            content::horizon_mods_state_set,
            content::horizon_mods_state_set_bulk,
            content::content_install,
            content::instance_delete,
            content::instance_clone,
            content::instance_export,
            content::mrpack_install,
            content::path_of,
            content::skin_save,
            content::skin_export,
            content::skin_use,
            content::skin_use_clear,
            content::skin_active,
            server::server_install,
            server::server_installed,
            server::server_set_eula,
            server::server_read_properties,
            server::server_write_properties,
            server::server_read_list,
            server::server_write_list,
            server::server_read_icon,
            server::server_write_icon,
            server::server_start,
            server::server_command,
            server::server_stop,
            server::server_running,
            server::server_delete,
            server::server_native_bundled,
            server::server_toml_read,
            server::server_toml_write,
            server::local_ips,
            net::server_ping,
            net::lan_scan,
            system::system_info,
            system::secret_set,
            system::secret_get,
            system::secret_delete,
            updater::apply_launcher_update,
            updater::android_update,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
