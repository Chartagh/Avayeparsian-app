use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserPublic {
    pub username: String,
    pub role: String,
    pub branch: Option<String>,
    pub name: String,
    pub phone: String,
    pub permissions: Vec<String>,
    pub meta: Value,
}

#[derive(Debug, Clone, Deserialize)]
pub struct LoginRequest {
    pub username: String,
    pub password: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateUserRequest {
    pub username: String,
    pub password: String,
    pub role: String,
    pub branch: Option<String>,
    pub name: Option<String>,
    pub phone: Option<String>,
    pub permissions: Option<Vec<String>>,
    pub meta: Option<Value>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateUserRequest {
    pub password: Option<String>,
    pub role: Option<String>,
    pub branch: Option<String>,
    pub name: Option<String>,
    pub phone: Option<String>,
    pub permissions: Option<Vec<String>>,
    pub meta: Option<Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SlotInfo {
    pub key: String,
    pub day: usize,
    pub day_name: String,
    pub start: String,
    pub end: String,
    pub label: String,
    pub busy: bool,
    pub busy_status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocRow {
    pub col: String,
    pub id: String,
    pub branch: String,
    pub data: String,
}
