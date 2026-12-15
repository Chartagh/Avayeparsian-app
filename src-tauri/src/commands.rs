use serde_json::Value;
use tauri::State;

use crate::models::{CreateUserRequest, LoginRequest, SlotInfo, UpdateUserRequest, UserPublic};
use crate::service::AppService;

#[tauri::command]
pub fn cmd_login(state: State<AppService>, req: LoginRequest) -> Result<UserPublic, String> {
    state.login(&req.username, &req.password)
}

#[tauri::command]
pub fn cmd_logout(state: State<AppService>) -> Result<(), String> {
    state.logout()
}

#[tauri::command]
pub fn cmd_me(state: State<AppService>) -> Result<Value, String> {
    state.me()
}

#[tauri::command]
pub fn cmd_get_settings(state: State<AppService>) -> Result<Value, String> {
    state.get_settings()
}

#[tauri::command]
pub fn cmd_save_settings(state: State<AppService>, payload: Value) -> Result<Value, String> {
    state.save_settings(payload)
}

#[tauri::command]
pub fn cmd_list_users(state: State<AppService>) -> Result<Vec<UserPublic>, String> {
    state.list_users()
}

#[tauri::command]
pub fn cmd_create_user(state: State<AppService>, req: CreateUserRequest) -> Result<Value, String> {
    state.create_user(req)
}

#[tauri::command]
pub fn cmd_update_user(
    state: State<AppService>,
    username: String,
    req: UpdateUserRequest,
) -> Result<UserPublic, String> {
    state.update_user(&username, req)
}

#[tauri::command]
pub fn cmd_delete_user(state: State<AppService>, username: String) -> Result<Value, String> {
    state.delete_user(&username)
}

#[tauri::command]
pub fn cmd_summary(state: State<AppService>) -> Result<Value, String> {
    state.summary()
}

#[tauri::command]
pub fn cmd_slots(state: State<AppService>, cid: String) -> Result<Vec<SlotInfo>, String> {
    state.slots(&cid)
}

#[tauri::command]
pub fn cmd_import_rows(
    state: State<AppService>,
    col: String,
    rows: Vec<Value>,
) -> Result<Value, String> {
    state.import_rows(&col, rows)
}

#[tauri::command]
pub fn cmd_backup(state: State<AppService>) -> Result<Value, String> {
    state.backup()
}

#[tauri::command]
pub fn cmd_restore(state: State<AppService>, payload: Value) -> Result<Value, String> {
    state.restore(payload)
}

#[tauri::command]
pub fn cmd_col_list(
    state: State<AppService>,
    col: String,
    branch: Option<String>,
) -> Result<Vec<Value>, String> {
    state.col_list(&col, branch.as_deref())
}

#[tauri::command]
pub fn cmd_col_create(
    state: State<AppService>,
    col: String,
    branch: Option<String>,
    payload: Value,
) -> Result<Value, String> {
    state.col_create(&col, branch.as_deref(), payload)
}

#[tauri::command]
pub fn cmd_col_update(
    state: State<AppService>,
    col: String,
    id: String,
    branch: Option<String>,
    payload: Value,
) -> Result<Value, String> {
    state.col_update(&col, &id, branch.as_deref(), payload)
}

#[tauri::command]
pub fn cmd_col_patch(
    state: State<AppService>,
    col: String,
    id: String,
    payload: Value,
) -> Result<Value, String> {
    state.col_patch(&col, &id, payload)
}

#[tauri::command]
pub fn cmd_col_delete(state: State<AppService>, col: String, id: String) -> Result<Value, String> {
    state.col_delete(&col, &id)
}
