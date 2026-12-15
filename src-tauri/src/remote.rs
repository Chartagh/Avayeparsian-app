use std::path::PathBuf;
use std::time::Duration;

use reqwest::{header, Client, Method, StatusCode};
use serde_json::{json, Value};
use tokio::sync::Mutex;

pub const DEFAULT_API_BASE: &str = "https://amirimusic.ir/app/api";

pub struct RemoteApi {
    base_url: String,
    client: Client,
    cookie: Mutex<Option<String>>,
    cookie_path: PathBuf,
}

impl RemoteApi {
    pub fn new(app_dir: PathBuf) -> Self {
        let cookie_path = app_dir.join("session.cookie");
        let saved_cookie = std::fs::read_to_string(&cookie_path)
            .ok()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let client = Client::builder()
            .timeout(Duration::from_secs(30))
            .connect_timeout(Duration::from_secs(15))
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .unwrap_or_else(|_| Client::new());

        Self {
            base_url: DEFAULT_API_BASE.to_string(),
            client,
            cookie: Mutex::new(saved_cookie),
            cookie_path,
        }
    }

    async fn set_cookie(&self, val: Option<String>) {
        {
            let mut guard = self.cookie.lock().await;
            *guard = val.clone();
        }
        if let Some(c) = val {
            if let Some(parent) = self.cookie_path.parent() {
                let _ = std::fs::create_dir_all(parent);
            }
            let _ = std::fs::write(&self.cookie_path, c);
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                let _ = std::fs::set_permissions(&self.cookie_path, std::fs::Permissions::from_mode(0o600));
            }
        } else {
            let _ = std::fs::remove_file(&self.cookie_path);
        }
    }

    fn extract_session_cookie(headers: &header::HeaderMap) -> Option<Option<String>> {
        for val in headers.get_all(header::SET_COOKIE).iter() {
            if let Ok(s) = val.to_str() {
                let first = s.split(';').next().unwrap_or("").trim();
                if let Some(token) = first.strip_prefix("s=") {
                    if token.is_empty() || s.contains("Max-Age=0") {
                        return Some(None);
                    }
                    return Some(Some(format!("s={token}")));
                }
            }
        }
        None
    }

    pub async fn request(
        &self,
        method: Method,
        endpoint: &str,
        body: Option<Value>,
    ) -> Result<Value, String> {
        let clean = endpoint.trim_start_matches('/');
        let url = format!("{}/{}", self.base_url.trim_end_matches('/'), clean);

        let mut req = self.client.request(method, &url);
        req = req.header(header::ACCEPT, "application/json");
        if let Some(cookie_val) = self.cookie.lock().await.clone() {
            req = req.header(header::COOKIE, cookie_val);
        }
        if let Some(payload) = body {
            req = req.json(&payload);
        }

        let resp = req
            .send()
            .await
            .map_err(|e| format!("خطا در اتصال به سرور امیری موزیک: {e}"))?;

        let status = resp.status();
        if let Some(cookie_update) = Self::extract_session_cookie(resp.headers()) {
            self.set_cookie(cookie_update).await;
        }

        let text = resp
            .text()
            .await
            .map_err(|e| format!("خطا در دریافت پاسخ از سرور: {e}"))?;
        let parsed: Value = serde_json::from_str(&text).unwrap_or_else(|_| json!({}));

        if status == StatusCode::UNAUTHORIZED {
            if !clean.starts_with("login") {
                self.set_cookie(None).await;
            }
            let msg = parsed
                .get("error")
                .and_then(|v| v.as_str())
                .unwrap_or("لطفاً ابتدا وارد شوید.");
            return Err(msg.to_string());
        }

        if !status.is_success() {
            let msg = parsed
                .get("error")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
                .unwrap_or_else(|| format!("خطای سرور ({})", status.as_u16()));
            return Err(msg);
        }

        Ok(parsed)
    }

    pub async fn login(&self, username: &str, password: &str) -> Result<Value, String> {
        let res = self
            .request(
                Method::POST,
                "login",
                Some(json!({ "username": username, "password": password })),
            )
            .await?;
        res.get("user")
            .cloned()
            .ok_or_else(|| "پاسخ ورود نامعتبر بود.".to_string())
    }

    pub async fn logout(&self) -> Result<(), String> {
        let _ = self.request(Method::POST, "logout", Some(json!({}))).await;
        self.set_cookie(None).await;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_session_cookie() {
        let mut hm = header::HeaderMap::new();
        hm.append(
            header::SET_COOKIE,
            "s=abc123.sig456; HttpOnly; SameSite=Lax; Path=/app/; Max-Age=1209600"
                .parse()
                .unwrap(),
        );
        assert_eq!(
            RemoteApi::extract_session_cookie(&hm),
            Some(Some("s=abc123.sig456".to_string()))
        );

        let mut hm_clear = header::HeaderMap::new();
        hm_clear.append(
            header::SET_COOKIE,
            "s=; HttpOnly; SameSite=Lax; Path=/app/; Max-Age=0"
                .parse()
                .unwrap(),
        );
        assert_eq!(RemoteApi::extract_session_cookie(&hm_clear), Some(None));
    }
}
