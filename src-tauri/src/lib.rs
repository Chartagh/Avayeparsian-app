pub mod commands;
pub mod db;
pub mod jalali;
pub mod models;
pub mod seed;
pub mod service;

use tauri::Manager;

use crate::db::init_db;
use crate::seed::seed_initial_data;
use crate::service::AppService;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| std::path::PathBuf::from("data"));
            let db_path = app_dir.join("app.db");
            let conn = init_db(&db_path).expect("failed to initialize SQLite database");
            seed_initial_data(&conn).expect("failed to seed initial data");
            app.manage(AppService::new(conn));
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
            commands::cmd_summary,
            commands::cmd_slots,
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
        .expect("error while running Avaye Parsian Tauri application");
}
