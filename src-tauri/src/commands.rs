use reqwest::Method;
use serde_json::{json, Value};
use tauri::State;

use crate::models::{CreateUserRequest, LoginRequest, UpdateUserRequest};
use crate::remote::RemoteApi;

fn encode_part(s: &str) -> String {
    let mut out = String::new();
    for b in s.as_bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(*b as char)
            }
            _ => out.push_str(&format!("%{:02X}", b)),
        }
    }
    out
}

#[tauri::command]
pub async fn cmd_login(state: State<'_, RemoteApi>, req: LoginRequest) -> Result<Value, String> {
    state.login(&req.username, &req.password).await
}

#[tauri::command]
pub async fn cmd_logout(state: State<'_, RemoteApi>) -> Result<(), String> {
    state.logout().await
}

#[tauri::command]
pub async fn cmd_me(state: State<'_, RemoteApi>) -> Result<Value, String> {
    state.request(Method::GET, "me", None).await
}

#[tauri::command]
pub async fn cmd_get_settings(state: State<'_, RemoteApi>) -> Result<Value, String> {
    state.request(Method::GET, "settings", None).await
}

#[tauri::command]
pub async fn cmd_save_settings(
    state: State<'_, RemoteApi>,
    payload: Value,
) -> Result<Value, String> {
    state.request(Method::POST, "settings", Some(payload)).await
}

#[tauri::command]
pub async fn cmd_list_users(state: State<'_, RemoteApi>) -> Result<Value, String> {
    state.request(Method::GET, "users", None).await
}

#[tauri::command]
pub async fn cmd_create_user(
    state: State<'_, RemoteApi>,
    req: CreateUserRequest,
) -> Result<Value, String> {
    let payload = serde_json::to_value(req).map_err(|e| e.to_string())?;
    state.request(Method::POST, "users", Some(payload)).await
}

#[tauri::command]
pub async fn cmd_update_user(
    state: State<'_, RemoteApi>,
    username: String,
    req: UpdateUserRequest,
) -> Result<Value, String> {
    let payload = serde_json::to_value(req).map_err(|e| e.to_string())?;
    let endpoint = format!("users/{}", encode_part(&username));
    state.request(Method::PATCH, &endpoint, Some(payload)).await
}

#[tauri::command]
pub async fn cmd_delete_user(
    state: State<'_, RemoteApi>,
    username: String,
) -> Result<Value, String> {
    let endpoint = format!("users/{}", encode_part(&username));
    state.request(Method::DELETE, &endpoint, None).await
}

#[tauri::command]
pub async fn cmd_update_profile(
    state: State<'_, RemoteApi>,
    payload: Value,
) -> Result<Value, String> {
    state.request(Method::PATCH, "profile", Some(payload)).await
}

#[tauri::command]
pub async fn cmd_summary(state: State<'_, RemoteApi>) -> Result<Value, String> {
    state.request(Method::GET, "summary", None).await
}

#[tauri::command]
pub async fn cmd_slots(state: State<'_, RemoteApi>, cid: String) -> Result<Value, String> {
    let endpoint = format!("slots?cid={}", encode_part(&cid));
    state.request(Method::GET, &endpoint, None).await
}

#[tauri::command]
pub async fn cmd_release_slots(
    state: State<'_, RemoteApi>,
    payload: Value,
) -> Result<Value, String> {
    state
        .request(Method::POST, "slots/release", Some(payload))
        .await
}

#[tauri::command]
pub async fn cmd_staff_list(state: State<'_, RemoteApi>) -> Result<Value, String> {
    state.request(Method::GET, "staff-list", None).await
}

#[tauri::command]
pub async fn cmd_import_rows(
    state: State<'_, RemoteApi>,
    col: String,
    rows: Vec<Value>,
) -> Result<Value, String> {
    let endpoint = format!("import/{}", encode_part(&col));
    state
        .request(Method::POST, &endpoint, Some(json!({ "rows": rows })))
        .await
}

#[tauri::command]
pub async fn cmd_backup(state: State<'_, RemoteApi>) -> Result<Value, String> {
    state.request(Method::GET, "backup", None).await
}

#[tauri::command]
pub async fn cmd_restore(state: State<'_, RemoteApi>, payload: Value) -> Result<Value, String> {
    state.request(Method::POST, "restore", Some(payload)).await
}

#[tauri::command]
pub async fn cmd_col_list(
    state: State<'_, RemoteApi>,
    col: String,
    branch: Option<String>,
) -> Result<Value, String> {
    let b = branch.unwrap_or_else(|| "all".to_string());
    let endpoint = format!("c/{}?b={}", encode_part(&col), encode_part(&b));
    state.request(Method::GET, &endpoint, None).await
}

#[tauri::command]
pub async fn cmd_col_create(
    state: State<'_, RemoteApi>,
    col: String,
    branch: Option<String>,
    payload: Value,
) -> Result<Value, String> {
    let b = branch.unwrap_or_else(|| "all".to_string());
    let endpoint = format!("c/{}?b={}", encode_part(&col), encode_part(&b));
    state.request(Method::POST, &endpoint, Some(payload)).await
}

#[tauri::command]
pub async fn cmd_col_update(
    state: State<'_, RemoteApi>,
    col: String,
    id: String,
    branch: Option<String>,
    payload: Value,
) -> Result<Value, String> {
    let b = branch.unwrap_or_else(|| "all".to_string());
    let endpoint = format!(
        "c/{}/{}?b={}",
        encode_part(&col),
        encode_part(&id),
        encode_part(&b)
    );
    state.request(Method::PUT, &endpoint, Some(payload)).await
}

#[tauri::command]
pub async fn cmd_col_patch(
    state: State<'_, RemoteApi>,
    col: String,
    id: String,
    payload: Value,
) -> Result<Value, String> {
    let endpoint = format!("c/{}/{}", encode_part(&col), encode_part(&id));
    state.request(Method::PATCH, &endpoint, Some(payload)).await
}

#[tauri::command]
pub async fn cmd_col_delete(
    state: State<'_, RemoteApi>,
    col: String,
    id: String,
) -> Result<Value, String> {
    let endpoint = format!("c/{}/{}", encode_part(&col), encode_part(&id));
    state.request(Method::DELETE, &endpoint, None).await
}
