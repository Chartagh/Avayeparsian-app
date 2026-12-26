pub mod commands;
pub mod db;
pub mod jalali;
pub mod models;
pub mod remote;
pub mod seed;
pub mod service;

use tauri::Manager;

use crate::remote::RemoteApi;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| std::path::PathBuf::from("data"));
            app.manage(RemoteApi::new(app_dir));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::cmd_login,
            commands::cmd_logout,
            commands::cmd_me,
            commands::cmd_get_settings,
            commands::cmd_save_settings,
            commands::cmd_list_users,
            commands::cmd_create_user,
            commands::cmd_update_user,
            commands::cmd_delete_user,
            commands::cmd_update_profile,
            commands::cmd_summary,
            commands::cmd_slots,
            commands::cmd_release_slots,
            commands::cmd_staff_list,
            commands::cmd_import_rows,
            commands::cmd_backup,
            commands::cmd_restore,
            commands::cmd_col_list,
            commands::cmd_col_create,
            commands::cmd_col_update,
            commands::cmd_col_patch,
            commands::cmd_col_delete,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Avaye Parsian application");
}
