use std::path::Path;
use rand::RngCore;
use rusqlite::{params, Connection, OptionalExtension};
use scrypt::{scrypt, Params};
use serde_json::Value;
use subtle::ConstantTimeEq;

use crate::models::UserPublic;

pub fn init_db(db_path: &Path) -> Result<Connection, String> {
    if let Some(parent) = db_path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("خطا در ایجاد پوشه دیتابیس: {e}"))?;
    }
    let conn = Connection::open(db_path).map_err(|e| format!("خطا در باز کردن دیتابیس: {e}"))?;
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS users (
            username TEXT PRIMARY KEY,
            salt TEXT NOT NULL,
            hash TEXT NOT NULL,
            role TEXT NOT NULL,
            branch TEXT,
            name TEXT,
            phone TEXT,
            permissions TEXT,
            meta TEXT
        );
        CREATE TABLE IF NOT EXISTS docs (
            col TEXT NOT NULL,
            id TEXT NOT NULL,
            branch TEXT NOT NULL,
            data TEXT NOT NULL,
            PRIMARY KEY(col, id, branch)
        );
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            val TEXT NOT NULL
        );
        ",
    )
    .map_err(|e| format!("خطا در ساخت جدول‌های دیتابیس: {e}"))?;
    Ok(conn)
}

pub fn random_hex(bytes_len: usize) -> String {
    let mut buf = vec![0u8; bytes_len];
    rand::thread_rng().fill_bytes(&mut buf);
    hex::encode(buf)
}

/// هش رمز عبور سازگار با Node.js scryptSync(pw, salt, 64)
pub fn hash_password(pw: &str, salt: &str) -> Result<String, String> {
    let params = Params::new(14, 8, 1, 64).map_err(|e| format!("خطا در پارامتر هش: {e}"))?;
    let mut output = [0u8; 64];
    scrypt(pw.as_bytes(), salt.as_bytes(), &params, &mut output)
        .map_err(|e| format!("خطا در هش رمز: {e}"))?;
    Ok(hex::encode(output))
}

pub fn verify_password(pw: &str, salt: &str, expected_hex: &str) -> bool {
    let Ok(computed_hex) = hash_password(pw, salt) else {
        return false;
    };
    let Ok(computed) = hex::decode(computed_hex) else {
        return false;
    };
    let Ok(expected) = hex::decode(expected_hex) else {
        return false;
    };
    if computed.len() != expected.len() {
        return false;
    }
    computed.ct_eq(&expected).into()
}

pub fn upsert_user(
    conn: &Connection,
    username: &str,
    password: &str,
    role: &str,
    branch: Option<&str>,
    name: &str,
    phone: &str,
    permissions: &[String],
    meta: &Value,
) -> Result<(), String> {
    let salt = random_hex(16);
    let hash = hash_password(password, &salt)?;
    let perm_str = serde_json::to_string(permissions).unwrap_or_else(|_| "[]".to_string());
    let meta_str = serde_json::to_string(meta).unwrap_or_else(|_| "{}".to_string());
    conn.execute(
        "INSERT OR REPLACE INTO users (username, salt, hash, role, branch, name, phone, permissions, meta)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![username, salt, hash, role, branch, name, phone, perm_str, meta_str],
    )
    .map_err(|e| format!("خطا در ذخیره کاربر: {e}"))?;
    Ok(())
}

pub fn get_user_public(conn: &Connection, username: &str) -> Result<Option<UserPublic>, String> {
    conn.query_row(
        "SELECT username, role, branch, name, phone, permissions, meta FROM users WHERE LOWER(username)=LOWER(?1)",
        params![username],
        |row| {
            let perms_raw: Option<String> = row.get(5)?;
            let meta_raw: Option<String> = row.get(6)?;
            let permissions: Vec<String> = perms_raw
                .and_then(|s| serde_json::from_str(&s).ok())
                .unwrap_or_default();
            let meta: Value = meta_raw
                .and_then(|s| serde_json::from_str(&s).ok())
                .unwrap_or_else(|| serde_json::json!({}));
            Ok(UserPublic {
                username: row.get(0)?,
                role: row.get(1)?,
                branch: row.get(2)?,
                name: row.get::<_, Option<String>>(3)?.unwrap_or_default(),
                phone: row.get::<_, Option<String>>(4)?.unwrap_or_default(),
                permissions,
                meta,
            })
        },
    )
    .optional()
    .map_err(|e| format!("خطا در خواندن کاربر: {e}"))
}
