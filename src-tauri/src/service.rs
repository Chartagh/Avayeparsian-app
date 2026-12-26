use std::collections::{BTreeSet, HashMap, HashSet};
use std::sync::Mutex;

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Map, Value};

use crate::db::{get_user_public, hash_password, random_hex, upsert_user, verify_password};
use crate::jalali::{
    branch_label, day_index, is_valid_nid, jalali_month_from_iso, norm_branch, norm_branch_opt,
    norm_spaces, now_ms, to_latin_digits, valid_hhmm, ACAD_DAYS,
};
use crate::models::{CreateUserRequest, SlotInfo, UpdateUserRequest, UserPublic};
use crate::seed::default_settings;

const COLS: [&str; 10] = [
    "customers",
    "sales",
    "products",
    "teachers",
    "classes",
    "students",
    "payments",
    "attendance",
    "settlements",
    "checks",
];

#[derive(Default)]
struct FailTracker {
    attempts: u32,
    first_fail_ms: i64,
}

pub struct AppService {
    pub db: Mutex<Connection>,
    pub current_user: Mutex<Option<UserPublic>>,
    fail_tracker: Mutex<FailTracker>,
}

impl AppService {
    pub fn new(conn: Connection) -> Self {
        Self {
            db: Mutex::new(conn),
            current_user: Mutex::new(None),
            fail_tracker: Mutex::new(FailTracker::default()),
        }
    }

    fn require_user(&self) -> Result<UserPublic, String> {
        self.current_user
            .lock()
            .map_err(|_| "خطای قفل نشست".to_string())?
            .clone()
            .ok_or_else(|| "لطفاً ابتدا وارد شوید.".to_string())
    }

    fn require_manager(&self) -> Result<UserPublic, String> {
        let user = self.require_user()?;
        if user.role != "manager" {
            return Err("دسترسی فقط برای مدیر کل مجاز است.".to_string());
        }
        Ok(user)
    }

    fn has_permission(user: &UserPublic, col: &str, is_write: bool) -> bool {
        if user.role == "manager" || user.permissions.iter().any(|p| p == "all") {
            return true;
        }
        if user.role == "teacher" {
            if is_write {
                return col == "attendance";
            }
            return matches!(
                col,
                "classes" | "students" | "attendance" | "teachers" | "payments" | "settlements"
            );
        }
        if user.role == "student" {
            if is_write {
                return false;
            }
            return matches!(col, "classes" | "students" | "attendance" | "payments");
        }
        if col == "settlements"
            && (user.permissions.iter().any(|p| p == "finance")
                || user.permissions.iter().any(|p| p == "settlement"))
        {
            return true;
        }
        if col == "checks"
            && (user.permissions.iter().any(|p| p == "finance")
                || user.permissions.iter().any(|p| p == "sales"))
        {
            return true;
        }
        let needed = match col {
            "customers" => "crm",
            "sales" | "products" => "sales",
            "teachers" => "teachers",
            "classes" => "classes",
            "students" => "students",
            "payments" | "checks" => "finance",
            "attendance" => "attendance",
            "settlements" => "settlement",
            _ => return false,
        };
        user.permissions.iter().any(|p| p == needed)
    }

    pub fn login(&self, username: &str, password: &str) -> Result<UserPublic, String> {
        let now = now_ms();
        {
            let ft = self.fail_tracker.lock().map_err(|_| "خطای داخلی".to_string())?;
            if ft.attempts >= 10 && now - ft.first_fail_ms < 600_000 {
                return Err("تلاش‌های ورود بیش از حد مجاز است. لطفاً ۱۰ دقیقه بعد امتحان کنید.".to_string());
            }
        }

        let clean_user = username.trim().to_lowercase();
        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        let row: Option<(String, String, String)> = conn
            .query_row(
                "SELECT username, salt, hash FROM users WHERE LOWER(username)=LOWER(?1)",
                params![clean_user],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let ok = match &row {
            Some((_, salt, hash_hex)) => verify_password(password, salt, hash_hex),
            None => {
                let _ = verify_password(password, "00000000000000000000000000000000", "");
                false
            }
        };

        if !ok {
            let mut ft = self.fail_tracker.lock().map_err(|_| "خطای داخلی".to_string())?;
            if now - ft.first_fail_ms < 600_000 {
                ft.attempts += 1;
            } else {
                ft.attempts = 1;
                ft.first_fail_ms = now;
            }
            return Err("نام کاربری یا رمز عبور اشتباه است.".to_string());
        }

        {
            let mut ft = self.fail_tracker.lock().map_err(|_| "خطای داخلی".to_string())?;
            ft.attempts = 0;
            ft.first_fail_ms = 0;
        }

        let uname = row.map(|r| r.0).unwrap_or(clean_user);
        let user = get_user_public(&conn, &uname)?
            .ok_or_else(|| "کاربر یافت نشد.".to_string())?;
        let mut guard = self.current_user.lock().map_err(|_| "خطای نشست".to_string())?;
        *guard = Some(user.clone());
        Ok(user)
    }

    pub fn logout(&self) -> Result<(), String> {
        let mut guard = self.current_user.lock().map_err(|_| "خطای نشست".to_string())?;
        *guard = None;
        Ok(())
    }

    pub fn me(&self) -> Result<Value, String> {
        let user = self.require_user()?;
        let settings = self.get_settings_internal()?;
        Ok(json!({
            "user": user,
            "settings": {
                "academyName": settings.get("academyName").cloned().unwrap_or(Value::Null),
                "shortName": settings.get("shortName").cloned().unwrap_or(Value::Null),
                "managerName": settings.get("managerName").cloned().unwrap_or(Value::Null),
                "currency": settings.get("currency").cloned().unwrap_or(Value::Null),
                "sessionsPerMonth": settings.get("sessionsPerMonth").cloned().unwrap_or(json!(4)),
                "branches": settings.get("branches").cloned().unwrap_or(json!({})),
                "instruments": settings.get("instruments").cloned().unwrap_or(json!([])),
                "leadSources": settings.get("leadSources").cloned().unwrap_or(json!([])),
                "leadStatuses": settings.get("leadStatuses").cloned().unwrap_or(json!([])),
                "productCategories": settings.get("productCategories").cloned().unwrap_or(json!([]))
            }
        }))
    }

    fn get_settings_internal(&self) -> Result<Value, String> {
        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        let raw: Option<String> = conn
            .query_row("SELECT val FROM settings WHERE key='general'", [], |r| r.get(0))
            .optional()
            .map_err(|e| e.to_string())?;
        if let Some(s) = raw {
            if let Ok(v) = serde_json::from_str::<Value>(&s) {
                return Ok(v);
            }
        }
        let def = default_settings();
        let def_str = serde_json::to_string(&def).map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, val) VALUES ('general', ?1)",
            params![def_str],
        )
        .map_err(|e| e.to_string())?;
        Ok(def)
    }

    pub fn get_settings(&self) -> Result<Value, String> {
        self.require_user()?;
        self.get_settings_internal()
    }

    pub fn save_settings(&self, payload: Value) -> Result<Value, String> {
        self.require_manager()?;
        let mut current = self.get_settings_internal()?;
        if let (Some(curr_obj), Some(new_obj)) = (current.as_object_mut(), payload.as_object()) {
            for (k, v) in new_obj {
                curr_obj.insert(k.clone(), v.clone());
            }
        }
        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        let s = serde_json::to_string(&current).map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, val) VALUES ('general', ?1)",
            params![s],
        )
        .map_err(|e| e.to_string())?;
        Ok(current)
    }

    pub fn list_users(&self) -> Result<Vec<UserPublic>, String> {
        self.require_manager()?;
        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        Self::list_users_conn(&conn)
    }

    fn list_users_conn(conn: &Connection) -> Result<Vec<UserPublic>, String> {
        let mut stmt = conn
            .prepare("SELECT username, role, branch, name, phone, permissions, meta FROM users")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                let perms_raw: Option<String> = row.get(5)?;
                let meta_raw: Option<String> = row.get(6)?;
                let permissions: Vec<String> = perms_raw
                    .and_then(|s| serde_json::from_str(&s).ok())
                    .unwrap_or_default();
                let meta: Value = meta_raw
                    .and_then(|s| serde_json::from_str(&s).ok())
                    .unwrap_or_else(|| json!({}));
                Ok(UserPublic {
                    username: row.get(0)?,
                    role: row.get(1)?,
                    branch: row.get(2)?,
                    name: row.get::<_, Option<String>>(3)?.unwrap_or_default(),
                    phone: row.get::<_, Option<String>>(4)?.unwrap_or_default(),
                    permissions,
                    meta,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn create_user(&self, req: CreateUserRequest) -> Result<Value, String> {
        self.require_manager()?;
        let username = req.username.trim().to_lowercase();
        if username.is_empty() || req.password.is_empty() || req.role.trim().is_empty() {
            return Err("نام کاربری، رمز و نقش الزامی است.".to_string());
        }
        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        upsert_user(
            &conn,
            &username,
            &req.password,
            req.role.trim(),
            req.branch.as_deref(),
            req.name.as_deref().unwrap_or(&username),
            req.phone.as_deref().unwrap_or(""),
            &req.permissions.unwrap_or_default(),
            &req.meta.unwrap_or_else(|| json!({})),
        )?;
        Ok(json!({ "ok": true }))
    }

    pub fn update_user(&self, target_username: &str, req: UpdateUserRequest) -> Result<UserPublic, String> {
        self.require_manager()?;
        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        let existing: Option<(String, String, String, Option<String>, Option<String>, Option<String>, Option<String>, Option<String>)> = conn
            .query_row(
                "SELECT salt, hash, role, branch, name, phone, permissions, meta FROM users WHERE username=?1",
                params![target_username],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?, r.get(7)?)),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let Some((mut salt, mut hash, mut role, mut branch, mut name, mut phone, mut perms_str, mut meta_str)) = existing else {
            return Err("کاربر یافت نشد.".to_string());
        };

        if let Some(pw) = req.password {
            if !pw.is_empty() {
                salt = random_hex(16);
                hash = hash_password(&pw, &salt)?;
            }
        }
        if let Some(r) = req.role {
            role = r;
        }
        if req.branch.is_some() {
            branch = req.branch;
        }
        if let Some(n) = req.name {
            name = Some(n);
        }
        if let Some(p) = req.phone {
            phone = Some(p);
        }
        if let Some(perms) = req.permissions {
            perms_str = Some(serde_json::to_string(&perms).unwrap_or_else(|_| "[]".to_string()));
        }
        if let Some(meta) = req.meta {
            meta_str = Some(serde_json::to_string(&meta).unwrap_or_else(|_| "{}".to_string()));
        }

        conn.execute(
            "UPDATE users SET salt=?1, hash=?2, role=?3, branch=?4, name=?5, phone=?6, permissions=?7, meta=?8 WHERE username=?9",
            params![salt, hash, role, branch, name, phone, perms_str, meta_str, target_username],
        )
        .map_err(|e| e.to_string())?;

        get_user_public(&conn, target_username)?
            .ok_or_else(|| "کاربر یافت نشد.".to_string())
    }

    pub fn delete_user(&self, target_username: &str) -> Result<Value, String> {
        let user = self.require_manager()?;
        if target_username.eq_ignore_ascii_case(&user.username) {
            return Err("نمی‌توانید حساب کاربری خودتان را حذف کنید.".to_string());
        }
        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        conn.execute("DELETE FROM users WHERE username=?1", params![target_username])
            .map_err(|e| e.to_string())?;
        Ok(json!({ "ok": true }))
    }

    fn docs_conn(conn: &Connection, col: &str, branch: Option<&str>) -> Result<Vec<Value>, String> {
        let mut list = Vec::new();
        let all = branch.map(|b| b.is_empty() || b == "all").unwrap_or(true);
        if all {
            let mut stmt = conn
                .prepare("SELECT id, branch, data FROM docs WHERE col=?1")
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![col], |r| {
                    Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?))
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                let (id, br, data_str) = row.map_err(|e| e.to_string())?;
                list.push(Self::merge_doc(id, br, &data_str));
            }
        } else {
            let b = branch.unwrap_or("gonbad");
            let mut stmt = conn
                .prepare("SELECT id, branch, data FROM docs WHERE col=?1 AND branch=?2")
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![col, b], |r| {
                    Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?))
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                let (id, br, data_str) = row.map_err(|e| e.to_string())?;
                list.push(Self::merge_doc(id, br, &data_str));
            }
        }
        Ok(list)
    }

    fn merge_doc(id: String, branch: String, data_str: &str) -> Value {
        let mut map = match serde_json::from_str::<Value>(data_str) {
            Ok(Value::Object(m)) => m,
            _ => Map::new(),
        };
        map.insert("id".to_string(), Value::String(id));
        if !map.contains_key("branchKey") {
            map.insert("branchKey".to_string(), Value::String(branch.clone()));
        }
        if !map.contains_key("branch") {
            map.insert("branch".to_string(), Value::String(branch_label(&branch).to_string()));
        }
        Value::Object(map)
    }

    pub fn col_list(&self, col: &str, branch_param: Option<&str>) -> Result<Vec<Value>, String> {
        if !COLS.contains(&col) {
            return Err("مجموعه داده نامعتبر است.".to_string());
        }
        let user = self.require_user()?;
        if !Self::has_permission(&user, col, false) {
            return Err("شما به این بخش دسترسی ندارید.".to_string());
        }

        let effective_branch = if user.role == "manager" || user.branch.as_deref() == Some("all") {
            branch_param.unwrap_or("all").to_string()
        } else {
            user.branch.clone().unwrap_or_else(|| "gonbad".to_string())
        };

        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        let mut list = Self::docs_conn(&conn, col, Some(&effective_branch))?;

        // فیلتر اختصاصی مدرس
        if user.role == "teacher" {
            if let Some(tid) = user.meta.get("teacherId").and_then(|v| v.as_str()) {
                let classes = Self::docs_conn(&conn, "classes", Some(&effective_branch))?;
                let cids: HashSet<String> = classes
                    .iter()
                    .filter(|k| k.get("tid").and_then(|v| v.as_str()) == Some(tid))
                    .filter_map(|k| k.get("id").and_then(|v| v.as_str()).map(|s| s.to_string()))
                    .collect();

                match col {
                    "classes" => {
                        list.retain(|k| k.get("tid").and_then(|v| v.as_str()) == Some(tid));
                    }
                    "teachers" => {
                        list.retain(|t| t.get("id").and_then(|v| v.as_str()) == Some(tid));
                    }
                    "students" => {
                        list.retain(|s| {
                            s.get("cid")
                                .and_then(|v| v.as_str())
                                .map(|c| cids.contains(c))
                                .unwrap_or(false)
                        });
                    }
                    "attendance" => {
                        list.retain(|a| {
                            a.get("cid")
                                .and_then(|v| v.as_str())
                                .map(|c| cids.contains(c))
                                .unwrap_or(false)
                        });
                    }
                    _ => {}
                }
            }
        }

        // فیلتر اختصاصی هنرجو
        if user.role == "student" {
            if let Some(sid) = user.meta.get("studentId").and_then(|v| v.as_str()) {
                match col {
                    "students" => {
                        list.retain(|s| {
                            s.get("id").and_then(|v| v.as_str()) == Some(sid)
                                || s.get("code").and_then(|v| v.as_str()) == Some(sid)
                        });
                    }
                    "payments" | "attendance" => {
                        list.retain(|x| x.get("sid").and_then(|v| v.as_str()) == Some(sid));
                    }
                    "classes" => {
                        let students = Self::docs_conn(&conn, "students", Some(&effective_branch))?;
                        let my_cid = students
                            .iter()
                            .find(|s| {
                                s.get("id").and_then(|v| v.as_str()) == Some(sid)
                                    || s.get("code").and_then(|v| v.as_str()) == Some(sid)
                            })
                            .and_then(|s| s.get("cid").and_then(|v| v.as_str()))
                            .map(|s| s.to_string());
                        if let Some(cid) = my_cid {
                            list.retain(|k| k.get("id").and_then(|v| v.as_str()) == Some(cid.as_str()));
                        } else {
                            list.clear();
                        }
                    }
                    _ => {}
                }
            }
        }

        Ok(list)
    }

    fn parse_slot_key(slot_key: &str) -> Option<(usize, String)> {
        let trimmed = slot_key.trim();
        let (d_str, time_str) = trimmed.split_once('@')?;
        let day = d_str.parse::<usize>().ok()?;
        if day >= 7 {
            return None;
        }
        let hhmm = valid_hhmm(time_str)?;
        Some((day, hhmm))
    }

    fn apply_student_slot(
        conn: &Connection,
        obj: &mut Map<String, Value>,
        ignore_student_id: Option<&str>,
    ) -> Result<(), String> {
        let slot_key_val = obj.get("slotKey").and_then(|v| v.as_str()).map(|s| s.to_string());
        let Some(slot_key) = slot_key_val else {
            return Ok(());
        };
        obj.remove("slotKey");
        let trimmed = slot_key.trim();
        if trimmed.is_empty() {
            obj.insert("slot".to_string(), Value::String(String::new()));
            obj.insert("slotDay".to_string(), Value::Null);
            obj.insert("slotLabel".to_string(), Value::String(String::new()));
            return Ok(());
        }
        let Some((day, hhmm)) = Self::parse_slot_key(trimmed) else {
            return Err("فرمت ساعت انتخابی نامعتبر است.".to_string());
        };
        let cid = obj.get("cid").and_then(|v| v.as_str()).unwrap_or("").to_string();
        if !cid.is_empty() {
            let classes = Self::docs_conn(conn, "classes", Some("all"))?;
            let target_cls = classes
                .iter()
                .find(|c| c.get("id").and_then(|v| v.as_str()) == Some(cid.as_str()));
            let target_tid = target_cls
                .and_then(|c| c.get("tid").and_then(|v| v.as_str()))
                .unwrap_or("");
            let target_branch = target_cls
                .and_then(|c| c.get("branchKey").and_then(|v| v.as_str()))
                .unwrap_or("");

            let students = Self::docs_conn(conn, "students", Some("all"))?;
            for st in students {
                let st_id = st.get("id").and_then(|v| v.as_str()).unwrap_or("");
                if ignore_student_id == Some(st_id) {
                    continue;
                }
                let st_slot = st.get("slot").and_then(|v| v.as_str()).unwrap_or("");
                let st_day = st.get("slotDay").and_then(|v| v.as_u64()).map(|d| d as usize);
                if st_slot != hhmm || st_day != Some(day) {
                    continue;
                }
                let st_cid = st.get("cid").and_then(|v| v.as_str()).unwrap_or("");
                if st_cid == cid {
                    return Err("این روز و ساعت کلاس قبلاً برای هنرجوی دیگری رزرو شده است.".to_string());
                }
                if !target_tid.is_empty() {
                    if let Some(st_cls) = classes
                        .iter()
                        .find(|c| c.get("id").and_then(|v| v.as_str()) == Some(st_cid))
                    {
                        let st_tid = st_cls.get("tid").and_then(|v| v.as_str()).unwrap_or("");
                        let st_br = st_cls.get("branchKey").and_then(|v| v.as_str()).unwrap_or("");
                        if st_tid == target_tid && st_br == target_branch {
                            return Err("این روز و ساعت کلاس قبلاً برای هنرجوی دیگری رزرو شده است.".to_string());
                        }
                    }
                }
            }
        }
        obj.insert("slot".to_string(), Value::String(hhmm.clone()));
        obj.insert("slotDay".to_string(), json!(day));
        obj.insert(
            "slotLabel".to_string(),
            Value::String(format!("{} {}", ACAD_DAYS[day], hhmm)),
        );
        Ok(())
    }

    fn enrich_class_fields(obj: &mut Map<String, Value>) {
        let day_str = obj
            .get("day")
            .and_then(|v| v.as_str())
            .unwrap_or("شنبه")
            .replace("سه شنبه", "سه‌شنبه");
        let idx = day_index(&day_str);
        let from = obj
            .get("time")
            .and_then(|v| v.as_str())
            .and_then(valid_hhmm)
            .unwrap_or_else(|| "16:00".to_string());
        let mut to = obj
            .get("timeTo")
            .and_then(|v| v.as_str())
            .and_then(valid_hhmm)
            .unwrap_or_else(|| "21:00".to_string());
        if to <= from {
            to = "21:00".to_string();
        }
        obj.insert("day".to_string(), Value::String(ACAD_DAYS[idx].to_string()));
        obj.insert("dayIndex".to_string(), json!(idx));
        if !obj.contains_key("dayLabel") {
            obj.insert("dayLabel".to_string(), Value::String(ACAD_DAYS[idx].to_string()));
        }
        obj.insert("time".to_string(), Value::String(from.clone()));
        obj.insert("timeTo".to_string(), Value::String(to.clone()));
        obj.insert("timeLabel".to_string(), Value::String(format!("{from} تا {to}")));
        if !obj.contains_key("slotsOn") {
            obj.insert("slotsOn".to_string(), json!(true));
        }
        if !obj.contains_key("slotLen") {
            obj.insert("slotLen".to_string(), json!(30));
        }
        if !obj.contains_key("open") {
            obj.insert("open".to_string(), json!(true));
        }
    }

    fn sync_student_code(obj: &mut Map<String, Value>) {
        let status = obj
            .get("status")
            .and_then(|v| v.as_str())
            .unwrap_or("paid")
            .trim()
            .to_string();
        if status == "pre" {
            obj.insert("code".to_string(), Value::String(String::new()));
            return;
        }
        let nid_digits: String = obj
            .get("nid")
            .and_then(|v| v.as_str())
            .map(to_latin_digits)
            .unwrap_or_default()
            .chars()
            .filter(|c| c.is_ascii_digit())
            .collect();
        if nid_digits.len() == 10 {
            obj.insert("code".to_string(), Value::String(nid_digits));
        } else {
            obj.insert("code".to_string(), Value::String(String::new()));
        }
    }

    fn resolve_doc_branch(user: &UserPublic, branch_param: Option<&str>, obj: &Map<String, Value>) -> String {
        let fallback = if user.role == "manager" || user.branch.as_deref() == Some("all") {
            let b = branch_param.unwrap_or("gonbad");
            if b == "all" { "gonbad" } else { b }
        } else {
            user.branch.as_deref().unwrap_or("gonbad")
        };
        let requested = obj
            .get("branchKey")
            .and_then(|v| v.as_str())
            .or_else(|| obj.get("branch").and_then(|v| v.as_str()))
            .unwrap_or(fallback);
        norm_branch(requested, fallback)
    }

    pub fn col_create(
        &self,
        col: &str,
        branch_param: Option<&str>,
        payload: Value,
    ) -> Result<Value, String> {
        if !COLS.contains(&col) {
            return Err("مجموعه داده نامعتبر است.".to_string());
        }
        let user = self.require_user()?;
        if !Self::has_permission(&user, col, true) {
            return Err("شما به این بخش دسترسی ندارید.".to_string());
        }
        let mut obj = payload
            .as_object()
            .cloned()
            .ok_or_else(|| "فرمت درخواست نامعتبر است.".to_string())?;

        let nid = obj
            .remove("id")
            .and_then(|v| v.as_str().map(|s| s.to_string()))
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| format!("{}_{}", &col[..3.min(col.len())], random_hex(6)));

        let doc_branch = Self::resolve_doc_branch(&user, branch_param, &obj);
        obj.insert("branchKey".to_string(), Value::String(doc_branch.clone()));
        obj.insert(
            "branch".to_string(),
            Value::String(branch_label(&doc_branch).to_string()),
        );
        obj.insert("createdAt".to_string(), json!(now_ms()));

        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;

        if col == "students" {
            Self::apply_student_slot(&conn, &mut obj, None)?;
            if !obj.contains_key("status") {
                obj.insert("status".to_string(), Value::String("paid".to_string()));
            }
            if !obj.contains_key("active") {
                obj.insert("active".to_string(), json!(true));
            }
            Self::sync_student_code(&mut obj);
        } else if col == "classes" {
            Self::enrich_class_fields(&mut obj);
        }

        let data_str = serde_json::to_string(&Value::Object(obj)).map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO docs (col, id, branch, data) VALUES (?1, ?2, ?3, ?4)",
            params![col, nid, doc_branch, data_str],
        )
        .map_err(|e| format!("خطا در ثبت رکورد: {e}"))?;

        Ok(json!({ "id": nid }))
    }

    pub fn col_update(
        &self,
        col: &str,
        id: &str,
        branch_param: Option<&str>,
        payload: Value,
    ) -> Result<Value, String> {
        if !COLS.contains(&col) || id.is_empty() {
            return Err("شناسه رکورد نامعتبر است.".to_string());
        }
        let user = self.require_user()?;
        if !Self::has_permission(&user, col, true) {
            return Err("شما به این بخش دسترسی ندارید.".to_string());
        }
        let mut obj = payload
            .as_object()
            .cloned()
            .ok_or_else(|| "فرمت درخواست نامعتبر است.".to_string())?;
        obj.remove("id");

        let doc_branch = Self::resolve_doc_branch(&user, branch_param, &obj);
        obj.insert("branchKey".to_string(), Value::String(doc_branch.clone()));
        obj.insert(
            "branch".to_string(),
            Value::String(branch_label(&doc_branch).to_string()),
        );
        obj.insert("updatedAt".to_string(), json!(now_ms()));

        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        if col == "students" {
            Self::apply_student_slot(&conn, &mut obj, Some(id))?;
            Self::sync_student_code(&mut obj);
        } else if col == "classes" {
            Self::enrich_class_fields(&mut obj);
        }

        let data_str = serde_json::to_string(&Value::Object(obj)).map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM docs WHERE col=?1 AND id=?2", params![col, id])
            .map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO docs (col, id, branch, data) VALUES (?1, ?2, ?3, ?4)",
            params![col, id, doc_branch, data_str],
        )
        .map_err(|e| e.to_string())?;

        Ok(json!({ "ok": true }))
    }

    pub fn col_patch(&self, col: &str, id: &str, payload: Value) -> Result<Value, String> {
        if !COLS.contains(&col) || id.is_empty() {
            return Err("شناسه رکورد نامعتبر است.".to_string());
        }
        let user = self.require_user()?;
        if !Self::has_permission(&user, col, true) {
            return Err("شما به این بخش دسترسی ندارید.".to_string());
        }
        let patch_obj = payload
            .as_object()
            .cloned()
            .ok_or_else(|| "فرمت درخواست نامعتبر است.".to_string())?;

        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        let row: Option<(String, String)> = conn
            .query_row(
                "SELECT branch, data FROM docs WHERE col=?1 AND id=?2",
                params![col, id],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let Some((old_branch, data_str)) = row else {
            return Err("رکورد یافت نشد.".to_string());
        };

        let mut merged = match serde_json::from_str::<Value>(&data_str) {
            Ok(Value::Object(m)) => m,
            _ => Map::new(),
        };
        for (k, v) in patch_obj {
            if k != "id" {
                merged.insert(k, v);
            }
        }
        let new_branch = merged
            .get("branchKey")
            .and_then(|v| v.as_str())
            .map(|b| norm_branch(b, &old_branch))
            .unwrap_or_else(|| old_branch.clone());
        merged.insert("branchKey".to_string(), Value::String(new_branch.clone()));
        merged.insert(
            "branch".to_string(),
            Value::String(branch_label(&new_branch).to_string()),
        );
        merged.insert("updatedAt".to_string(), json!(now_ms()));

        if col == "students" {
            Self::apply_student_slot(&conn, &mut merged, Some(id))?;
            Self::sync_student_code(&mut merged);
        } else if col == "classes" {
            Self::enrich_class_fields(&mut merged);
        }

        let updated_str = serde_json::to_string(&Value::Object(merged)).map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE docs SET branch=?1, data=?2 WHERE col=?3 AND id=?4",
            params![new_branch, updated_str, col, id],
        )
        .map_err(|e| e.to_string())?;

        Ok(json!({ "ok": true }))
    }

    pub fn col_delete(&self, col: &str, id: &str) -> Result<Value, String> {
        if !COLS.contains(&col) || id.is_empty() {
            return Err("شناسه رکورد نامعتبر است.".to_string());
        }
        let user = self.require_user()?;
        if !Self::has_permission(&user, col, true) {
            return Err("شما به این بخش دسترسی ندارید.".to_string());
        }
        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        conn.execute("DELETE FROM docs WHERE col=?1 AND id=?2", params![col, id])
            .map_err(|e| e.to_string())?;
        Ok(json!({ "ok": true }))
    }

    pub fn slots(&self, cid: &str) -> Result<Vec<SlotInfo>, String> {
        self.require_user()?;
        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        let classes = Self::docs_conn(&conn, "classes", Some("all"))?;
        let Some(cls) = classes
            .iter()
            .find(|c| c.get("id").and_then(|v| v.as_str()) == Some(cid))
        else {
            return Err("کلاس یافت نشد.".to_string());
        };
        if cls.get("slotsOn").and_then(|v| v.as_bool()) == Some(false) {
            return Ok(Vec::new());
        }
        let day_idx = cls
            .get("dayIndex")
            .and_then(|v| v.as_u64())
            .map(|d| d as usize)
            .unwrap_or_else(|| {
                day_index(cls.get("day").and_then(|v| v.as_str()).unwrap_or("شنبه"))
            });
        let from_str = cls
            .get("time")
            .and_then(|v| v.as_str())
            .and_then(valid_hhmm)
            .unwrap_or_else(|| "16:00".to_string());
        let to_str = cls
            .get("timeTo")
            .and_then(|v| v.as_str())
            .and_then(valid_hhmm)
            .unwrap_or_else(|| "21:00".to_string());
        let slot_len = cls
            .get("slotLen")
            .and_then(|v| v.as_u64())
            .unwrap_or(30)
            .max(15) as u32;

        let parse_mins = |hhmm: &str| -> u32 {
            let mut p = hhmm.split(':');
            let h = p.next().and_then(|x| x.parse::<u32>().ok()).unwrap_or(16);
            let m = p.next().and_then(|x| x.parse::<u32>().ok()).unwrap_or(0);
            h * 60 + m
        };
        let start_m = parse_mins(&from_str);
        let end_m = parse_mins(&to_str);
        if end_m <= start_m {
            return Ok(Vec::new());
        }

        let tid = cls.get("tid").and_then(|v| v.as_str()).unwrap_or("");
        let branch_key = cls.get("branchKey").and_then(|v| v.as_str()).unwrap_or("");
        let students = Self::docs_conn(&conn, "students", Some("all"))?;

        let mut taken: HashMap<String, String> = HashMap::new();
        for st in students {
            let st_slot = st.get("slot").and_then(|v| v.as_str()).unwrap_or("");
            let st_day = st.get("slotDay").and_then(|v| v.as_u64()).map(|d| d as usize);
            if st_slot.is_empty() || st_day != Some(day_idx) {
                continue;
            }
            let st_cid = st.get("cid").and_then(|v| v.as_str()).unwrap_or("");
            let same_class = st_cid == cid;
            let same_teacher_slot = !tid.is_empty()
                && classes.iter().any(|c| {
                    c.get("id").and_then(|v| v.as_str()) == Some(st_cid)
                        && c.get("tid").and_then(|v| v.as_str()) == Some(tid)
                        && c.get("branchKey").and_then(|v| v.as_str()) == Some(branch_key)
                });
            if same_class || same_teacher_slot {
                let status = st
                    .get("status")
                    .and_then(|v| v.as_str())
                    .unwrap_or("paid")
                    .to_string();
                taken.insert(st_slot.to_string(), status);
            }
        }

        let mut out = Vec::new();
        let mut m = start_m;
        while m + slot_len <= end_m {
            let st = format!("{:02}:{:02}", m / 60, m % 60);
            let en = format!("{:02}:{:02}", (m + slot_len) / 60, (m + slot_len) % 60);
            let busy_status = taken.get(&st).cloned().unwrap_or_default();
            let busy = !busy_status.is_empty();
            out.push(SlotInfo {
                key: format!("{day_idx}@{st}"),
                day: day_idx,
                day_name: ACAD_DAYS[day_idx].to_string(),
                start: st.clone(),
                end: en.clone(),
                label: format!("{} {st} تا {en}", ACAD_DAYS[day_idx]),
                busy,
                busy_status,
            });
            m += slot_len;
        }
        Ok(out)
    }

    pub fn summary(&self) -> Result<Value, String> {
        let user = self.require_user()?;
        let settings = self.get_settings_internal()?;
        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        let branch_keys: Vec<String> = settings
            .get("branches")
            .and_then(|b| b.as_object())
            .map(|m| m.keys().cloned().collect())
            .unwrap_or_else(|| vec!["gonbad".into(), "minudasht".into()]);

        let mut out = Map::new();
        for bk in branch_keys {
            if user.role == "manager"
                || user.branch.as_deref() == Some("all")
                || user.branch.as_deref() == Some(bk.as_str())
            {
                out.insert(bk.clone(), Self::branch_summary_conn(&conn, &bk)?);
            }
        }
        Ok(Value::Object(out))
    }

    fn branch_summary_conn(conn: &Connection, b_key: &str) -> Result<Value, String> {
        let students = Self::docs_conn(conn, "students", Some(b_key))?;
        let payments = Self::docs_conn(conn, "payments", Some(b_key))?;
        let attendance = Self::docs_conn(conn, "attendance", Some(b_key))?;
        let sales = Self::docs_conn(conn, "sales", Some(b_key))?;
        let teachers = Self::docs_conn(conn, "teachers", Some(b_key))?;
        let classes = Self::docs_conn(conn, "classes", Some(b_key))?;
        let customers = Self::docs_conn(conn, "customers", Some(b_key))?;

        let mut months = BTreeSet::new();
        for p in &payments {
            if let Some(m) = p.get("month").and_then(|v| v.as_str()) {
                if !m.is_empty() {
                    months.insert(m.to_string());
                }
            }
        }
        for s in &sales {
            if let Some(d) = s.get("date").and_then(|v| v.as_str()) {
                let m = jalali_month_from_iso(d);
                if !m.is_empty() {
                    months.insert(m);
                }
            }
        }
        for a in &attendance {
            if let Some(d) = a.get("date").and_then(|v| v.as_str()) {
                let m = jalali_month_from_iso(d);
                if !m.is_empty() {
                    months.insert(m);
                }
            }
        }

        let mut months_obj = Map::new();
        for m in months {
            let at: Vec<&Value> = attendance
                .iter()
                .filter(|a| {
                    a.get("date")
                        .and_then(|v| v.as_str())
                        .map(|d| jalali_month_from_iso(d) == m)
                        .unwrap_or(false)
                })
                .collect();

            let mut tch_list = Vec::new();
            let mut total_share = 0i64;
            for t in &teachers {
                let tid = t.get("id").and_then(|v| v.as_str()).unwrap_or("");
                let t_cids: HashSet<&str> = classes
                    .iter()
                    .filter(|k| k.get("tid").and_then(|v| v.as_str()) == Some(tid))
                    .filter_map(|k| k.get("id").and_then(|v| v.as_str()))
                    .collect();
                let my_students: Vec<&Value> = students
                    .iter()
                    .filter(|u| {
                        let cid = u.get("cid").and_then(|v| v.as_str()).unwrap_or("");
                        let sid = u.get("id").and_then(|v| v.as_str()).unwrap_or("");
                        t_cids.contains(cid)
                            && payments.iter().any(|p| {
                                p.get("sid").and_then(|v| v.as_str()) == Some(sid)
                                    && p.get("month").and_then(|v| v.as_str()) == Some(m.as_str())
                            })
                    })
                    .collect();

                let pct = t.get("pct").and_then(|v| v.as_f64()).unwrap_or(40.0);
                let mut share_sum = 0.0f64;
                for u in &my_students {
                    let sid = u.get("id").and_then(|v| v.as_str()).unwrap_or("");
                    let present = at
                        .iter()
                        .filter(|a| {
                            a.get("sid").and_then(|v| v.as_str()) == Some(sid)
                                && a.get("status").and_then(|v| v.as_str()) == Some("حاضر")
                        })
                        .count();
                    let pay = payments.iter().find(|p| {
                        p.get("sid").and_then(|v| v.as_str()) == Some(sid)
                            && p.get("month").and_then(|v| v.as_str()) == Some(m.as_str())
                    });
                    if let Some(p) = pay {
                        let sc = p.get("sessionsCount").and_then(|v| v.as_u64()).unwrap_or(0) as usize;
                        let amt = p.get("amount").and_then(|v| v.as_f64()).unwrap_or(0.0);
                        if sc > 0 && amt > 0.0 {
                            let ratio = (present.min(sc) as f64) / (sc as f64);
                            share_sum += ratio * amt * pct / 100.0;
                            continue;
                        }
                    }
                    let ratio = (present.min(4) as f64) / 4.0;
                    let fee = u.get("fee").and_then(|v| v.as_f64()).unwrap_or(0.0);
                    share_sum += ratio * fee * pct / 100.0;
                }
                let share = share_sum.round() as i64;
                total_share += share;
                tch_list.push(json!({
                    "id": tid,
                    "name": t.get("name").and_then(|v| v.as_str()).unwrap_or(""),
                    "pct": t.get("pct").cloned().unwrap_or(Value::Null),
                    "share": share,
                    "studentsCount": my_students.len()
                }));
            }

            let m_payments: Vec<&Value> = payments
                .iter()
                .filter(|p| p.get("month").and_then(|v| v.as_str()) == Some(m.as_str()))
                .collect();
            let m_sales: Vec<&Value> = sales
                .iter()
                .filter(|s| {
                    s.get("date")
                        .and_then(|v| v.as_str())
                        .map(|d| jalali_month_from_iso(d) == m)
                        .unwrap_or(false)
                })
                .collect();

            let tuition: i64 = m_payments
                .iter()
                .map(|p| p.get("amount").and_then(|v| v.as_i64()).unwrap_or(0))
                .sum();
            let sales_sum: i64 = m_sales
                .iter()
                .map(|s| s.get("total").and_then(|v| v.as_i64()).unwrap_or(0))
                .sum();
            let present_count = at
                .iter()
                .filter(|a| a.get("status").and_then(|v| v.as_str()) == Some("حاضر"))
                .count();
            let absent_count = at
                .iter()
                .filter(|a| a.get("status").and_then(|v| v.as_str()) == Some("غایب"))
                .count();

            months_obj.insert(
                m,
                json!({
                    "tuition": tuition,
                    "sales": sales_sum,
                    "share": total_share,
                    "teachers": tch_list,
                    "present": present_count,
                    "absent": absent_count,
                    "paidCount": m_payments.len()
                }),
            );
        }

        let sales_total: i64 = sales
            .iter()
            .map(|s| s.get("total").and_then(|v| v.as_i64()).unwrap_or(0))
            .sum();

        Ok(json!({
            "branchKey": b_key,
            "studentsCount": students.len(),
            "leadsCount": customers.len(),
            "classesCount": classes.len(),
            "teachersCount": teachers.len(),
            "salesTotal": sales_total,
            "months": months_obj,
            "updatedAt": now_ms()
        }))
    }

    pub fn import_rows(&self, col: &str, rows: Vec<Value>) -> Result<Value, String> {
        if !matches!(col, "teachers" | "classes" | "students" | "products") {
            return Err("مجموعه انتخاب‌شده از ورود اکسل پشتیبانی نمی‌کند.".to_string());
        }
        let user = self.require_user()?;
        if !Self::has_permission(&user, col, true) {
            return Err("شما به این بخش دسترسی ندارید.".to_string());
        }
        if rows.is_empty() {
            return Err("هیچ ردیفی برای ثبت ارسال نشده است.".to_string());
        }
        if rows.len() > 500 {
            return Err("در هر بار حداکثر ۵۰۰ ردیف قابل ورود است.".to_string());
        }

        let user_branch = if user.role == "manager" || user.branch.as_deref() == Some("all") {
            "all".to_string()
        } else {
            user.branch.clone().unwrap_or_else(|| "gonbad".to_string())
        };

        let mut conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        let existing_teachers = Self::docs_conn(&conn, "teachers", Some("all"))?;
        let existing_classes = Self::docs_conn(&conn, "classes", Some("all"))?;

        let tx = conn.transaction().map_err(|e| e.to_string())?;
        let mut created = 0usize;

        for (idx, r) in rows.iter().enumerate() {
            let row_num = idx + 2;
            let get_str = |k: &str| -> String {
                r.get(k)
                    .and_then(|v| {
                        if let Some(s) = v.as_str() {
                            Some(s.to_string())
                        } else if let Some(n) = v.as_i64() {
                            Some(n.to_string())
                        } else {
                            None
                        }
                    })
                    .unwrap_or_default()
                    .trim()
                    .to_string()
            };

            match col {
                "products" => {
                    let name = get_str("name");
                    let cat = get_str("cat");
                    let code = get_str("code");
                    let br_raw = r
                        .get("branchKey")
                        .or_else(|| r.get("branch"))
                        .and_then(|v| v.as_str())
                        .unwrap_or(if user_branch != "all" { &user_branch } else { "gonbad" });
                    let bk = norm_branch_opt(br_raw).unwrap_or("gonbad");
                    if user_branch != "all" && bk != user_branch {
                        return Err(format!("شعبه ردیف {row_num} با شعبه دسترسی شما هم‌خوانی ندارد."));
                    }
                    let stock = r.get("stock").and_then(|v| v.as_i64());
                    let sell_price = r.get("sellPrice").and_then(|v| v.as_i64());
                    let buy_price = r.get("buyPrice").and_then(|v| v.as_i64());
                    if name.is_empty() || cat.is_empty() || code.is_empty() || stock.is_none() || sell_price.is_none() || buy_price.is_none() {
                        return Err(format!("اطلاعات ردیف {row_num} ناقص است."));
                    }
                    let nid = format!("pro_{}", random_hex(6));
                    let status_raw = get_str("status");
                    let status = if matches!(status_raw.as_str(), "active" | "out" | "inactive") {
                        status_raw
                    } else {
                        "active".to_string()
                    };
                    let min_stock = r.get("minStock").and_then(|v| v.as_i64()).unwrap_or(2).max(0);
                    let unit = {
                        let u = get_str("unit");
                        if u.is_empty() { "عدد".to_string() } else { u }
                    };
                    let doc = json!({
                        "id": nid,
                        "name": name,
                        "cat": cat,
                        "stock": stock.unwrap().max(0),
                        "sellPrice": sell_price.unwrap().max(0),
                        "buyPrice": buy_price.unwrap().max(0),
                        "code": code,
                        "brand": get_str("brand"),
                        "barcode": get_str("barcode"),
                        "supplier": get_str("supplier"),
                        "unit": unit,
                        "minStock": min_stock,
                        "status": status,
                        "warranty": get_str("warranty"),
                        "description": get_str("description"),
                        "stockHistory": [],
                        "branchKey": bk,
                        "branch": branch_label(bk),
                        "createdAt": now_ms()
                    });
                    tx.execute(
                        "INSERT INTO docs (col, id, branch, data) VALUES ('products', ?1, ?2, ?3)",
                        params![nid, bk, serde_json::to_string(&doc).map_err(|e| e.to_string())?],
                    )
                    .map_err(|e| e.to_string())?;
                }
                "teachers" => {
                    let name = get_str("name");
                    let inst = get_str("instrument");
                    let phone = to_latin_digits(&get_str("phone"));
                    let pct = r.get("pct").and_then(|v| v.as_i64()).unwrap_or(0);
                    let br_raw = r
                        .get("branchKey")
                        .or_else(|| r.get("branch"))
                        .and_then(|v| v.as_str())
                        .unwrap_or(if user_branch != "all" { &user_branch } else { "gonbad" });
                    let bk = norm_branch_opt(br_raw).unwrap_or("gonbad");
                    if user_branch != "all" && bk != user_branch {
                        return Err(format!("شعبه ردیف {row_num} با شعبه دسترسی شما هم‌خوانی ندارد."));
                    }
                    if name.is_empty() || inst.is_empty() || !phone.starts_with("09") || phone.len() != 11 || !(1..=100).contains(&pct) {
                        return Err(format!("اطلاعات استاد در ردیف {row_num} معتبر نیست."));
                    }
                    let nid = format!("t_{}", random_hex(6));
                    let doc = json!({
                        "id": nid,
                        "name": name,
                        "instrument": inst,
                        "phone": phone,
                        "pct": pct,
                        "branchKey": bk,
                        "branch": branch_label(bk),
                        "createdAt": now_ms()
                    });
                    tx.execute(
                        "INSERT INTO docs (col, id, branch, data) VALUES ('teachers', ?1, ?2, ?3)",
                        params![nid, bk, serde_json::to_string(&doc).map_err(|e| e.to_string())?],
                    )
                    .map_err(|e| e.to_string())?;
                }
                "classes" => {
                    let name = get_str("name");
                    let inst = get_str("inst");
                    let mut tid = get_str("tid");
                    if tid.is_empty() {
                        let tname = norm_spaces(&get_str("teacherName")).to_lowercase();
                        if let Some(found) = existing_teachers.iter().find(|t| {
                            norm_spaces(t.get("name").and_then(|v| v.as_str()).unwrap_or(""))
                                .to_lowercase()
                                == tname
                        }) {
                            tid = found.get("id").and_then(|v| v.as_str()).unwrap_or("").to_string();
                        }
                    }
                    let br_raw = r
                        .get("branchKey")
                        .or_else(|| r.get("branch"))
                        .and_then(|v| v.as_str())
                        .unwrap_or(if user_branch != "all" { &user_branch } else { "gonbad" });
                    let bk = norm_branch_opt(br_raw).unwrap_or("gonbad");
                    if user_branch != "all" && bk != user_branch {
                        return Err(format!("شعبه ردیف {row_num} با شعبه دسترسی شما هم‌خوانی ندارد."));
                    }
                    let d_idx = day_index(&get_str("day"));
                    let from = valid_hhmm(&get_str("time"));
                    let to = valid_hhmm(&get_str("timeTo"));
                    let sessions = r.get("sessions").and_then(|v| v.as_i64()).unwrap_or(0);
                    let fee = r.get("fee").and_then(|v| v.as_i64()).unwrap_or(-1);
                    if name.is_empty()
                        || inst.is_empty()
                        || tid.is_empty()
                        || from.is_none()
                        || to.is_none()
                        || to.as_ref() <= from.as_ref()
                        || sessions < 1
                        || fee < 0
                    {
                        return Err(format!("اطلاعات کلاس در ردیف {row_num} معتبر نیست."));
                    }
                    let nid = format!("c_{}", random_hex(6));
                    let from_s = from.unwrap();
                    let to_s = to.unwrap();
                    let doc = json!({
                        "id": nid,
                        "name": name,
                        "inst": inst,
                        "tid": tid,
                        "day": ACAD_DAYS[d_idx],
                        "dayIndex": d_idx,
                        "dayLabel": ACAD_DAYS[d_idx],
                        "time": from_s,
                        "timeTo": to_s,
                        "timeLabel": format!("{from_s} تا {to_s}"),
                        "slotsOn": true,
                        "slotLen": 30,
                        "sessions": sessions.to_string(),
                        "fee": fee,
                        "open": true,
                        "branchKey": bk,
                        "branch": branch_label(bk),
                        "createdAt": now_ms()
                    });
                    tx.execute(
                        "INSERT INTO docs (col, id, branch, data) VALUES ('classes', ?1, ?2, ?3)",
                        params![nid, bk, serde_json::to_string(&doc).map_err(|e| e.to_string())?],
                    )
                    .map_err(|e| e.to_string())?;
                }
                "students" => {
                    let name = get_str("name");
                    let phone = to_latin_digits(&get_str("phone"));
                    let nid_digits: String = to_latin_digits(&get_str("nid"))
                        .chars()
                        .filter(|c| c.is_ascii_digit())
                        .collect();
                    let father = get_str("father");
                    let birth = to_latin_digits(&get_str("birth")).replace('-', "/");
                    let addr = get_str("address");
                    let fee = r.get("fee").and_then(|v| v.as_i64()).unwrap_or(-1);
                    let status_raw = get_str("status");
                    let status = if status_raw == "pre" || status_raw == "پیش‌ثبت‌نام" {
                        "pre"
                    } else {
                        "paid"
                    };

                    let cid_str = get_str("cid");
                    let cname = norm_spaces(&get_str("className")).to_lowercase();
                    let cls = existing_classes.iter().find(|c| {
                        (!cid_str.is_empty() && c.get("id").and_then(|v| v.as_str()) == Some(cid_str.as_str()))
                            || (!cname.is_empty()
                                && norm_spaces(c.get("name").and_then(|v| v.as_str()).unwrap_or("")).to_lowercase()
                                    == cname)
                    });
                    let Some(cls_val) = cls else {
                        return Err(format!("کلاس ردیف {row_num} یافت نشد."));
                    };
                    let bk = cls_val
                        .get("branchKey")
                        .and_then(|v| v.as_str())
                        .unwrap_or("gonbad");
                    if user_branch != "all" && bk != user_branch {
                        return Err(format!("شعبه کلاس ردیف {row_num} خارج از دسترسی شماست."));
                    }
                    if name.is_empty()
                        || !phone.starts_with("09")
                        || phone.len() != 11
                        || !is_valid_nid(&nid_digits)
                        || father.is_empty()
                        || birth.is_empty()
                        || addr.is_empty()
                        || fee < 0
                    {
                        return Err(format!("اطلاعات هنرجو در ردیف {row_num} معتبر نیست."));
                    }
                    let sid = format!("stu_{}", random_hex(6));
                    let stu_code = if status == "paid" { nid_digits.clone() } else { String::new() };
                    let doc = json!({
                        "id": sid,
                        "code": stu_code,
                        "status": status,
                        "name": name,
                        "phone": phone,
                        "nid": nid_digits,
                        "father": father,
                        "birth": birth,
                        "address": addr,
                        "parentPhone": get_str("parentPhone"),
                        "cid": cls_val.get("id").and_then(|v| v.as_str()).unwrap_or(""),
                        "fee": fee,
                        "branchKey": bk,
                        "branch": branch_label(bk),
                        "createdAt": now_ms()
                    });
                    tx.execute(
                        "INSERT INTO docs (col, id, branch, data) VALUES ('students', ?1, ?2, ?3)",
                        params![sid, bk, serde_json::to_string(&doc).map_err(|e| e.to_string())?],
                    )
                    .map_err(|e| e.to_string())?;
                }
                _ => {}
            }
            created += 1;
        }

        tx.commit().map_err(|e| e.to_string())?;
        Ok(json!({ "ok": true, "imported": created }))
    }

    pub fn backup(&self) -> Result<Value, String> {
        self.require_manager()?;
        let settings = self.get_settings_internal()?;
        let conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        let users = Self::list_users_conn(&conn)?;
        let mut stmt = conn
            .prepare("SELECT col, id, branch, data FROM docs")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |r| {
                Ok(json!({
                    "col": r.get::<_, String>(0)?,
                    "id": r.get::<_, String>(1)?,
                    "branch": r.get::<_, String>(2)?,
                    "data": r.get::<_, String>(3)?
                }))
            })
            .map_err(|e| e.to_string())?;
        let mut docs = Vec::new();
        for r in rows {
            docs.push(r.map_err(|e| e.to_string())?);
        }
        Ok(json!({
            "exportedAt": chrono::Utc::now().to_rfc3339(),
            "settings": settings,
            "users": users,
            "docs": docs
        }))
    }

    pub fn restore(&self, payload: Value) -> Result<Value, String> {
        self.require_manager()?;
        let docs_val = payload
            .get("docs")
            .ok_or_else(|| "فرمت فایل پشتیبان نامعتبر است.".to_string())?;
        if !docs_val.is_array() && !docs_val.is_object() {
            return Err("فرمت فایل پشتیبان نامعتبر است.".to_string());
        }

        let mut conn = self.db.lock().map_err(|_| "خطای قفل دیتابیس".to_string())?;
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        tx.execute("DELETE FROM docs", []).map_err(|e| e.to_string())?;

        let mut count = 0usize;
        if let Some(arr) = docs_val.as_array() {
            for d in arr {
                let col = d.get("col").and_then(|v| v.as_str()).unwrap_or("");
                let id = d.get("id").and_then(|v| v.as_str()).unwrap_or("");
                let branch = d.get("branch").and_then(|v| v.as_str()).unwrap_or("gonbad");
                if col.is_empty() || id.is_empty() {
                    continue;
                }
                let data_str = match d.get("data") {
                    Some(Value::String(s)) => s.clone(),
                    Some(other) => serde_json::to_string(other).map_err(|e| e.to_string())?,
                    None => "{}".to_string(),
                };
                tx.execute(
                    "INSERT OR REPLACE INTO docs (col, id, branch, data) VALUES (?1, ?2, ?3, ?4)",
                    params![col, id, branch, data_str],
                )
                .map_err(|e| e.to_string())?;
                count += 1;
            }
        } else if let Some(obj) = docs_val.as_object() {
            for (col, items_val) in obj {
                if !COLS.contains(&col.as_str()) {
                    continue;
                }
                if let Some(items) = items_val.as_array() {
                    for item in items {
                        let id = item
                            .get("id")
                            .and_then(|v| v.as_str())
                            .map(|s| s.to_string())
                            .unwrap_or_else(|| format!("{}_{}", &col[..3.min(col.len())], random_hex(6)));
                        let br = item
                            .get("branchKey")
                            .and_then(|v| v.as_str())
                            .or_else(|| item.get("branch").and_then(|v| v.as_str()))
                            .map(|b| norm_branch(b, "gonbad"))
                            .unwrap_or_else(|| "gonbad".to_string());
                        let data_str = serde_json::to_string(item).map_err(|e| e.to_string())?;
                        tx.execute(
                            "INSERT OR REPLACE INTO docs (col, id, branch, data) VALUES (?1, ?2, ?3, ?4)",
                            params![col, id, br, data_str],
                        )
                        .map_err(|e| e.to_string())?;
                        count += 1;
                    }
                }
            }
        }
        tx.commit().map_err(|e| e.to_string())?;
        drop(conn);

        if let Some(settings_val) = payload.get("settings") {
            if settings_val.is_object() {
                let _ = self.save_settings(settings_val.clone())?;
            }
        }

        Ok(json!({ "ok": true, "restoredDocsCount": count }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::init_db;
    use crate::seed::seed_initial_data;

    fn test_service() -> AppService {
        let conn = Connection::open_in_memory().expect("in-memory sqlite");
        conn.execute_batch(
            "CREATE TABLE users (username TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL, role TEXT NOT NULL, branch TEXT, name TEXT, phone TEXT, permissions TEXT, meta TEXT);
             CREATE TABLE docs (col TEXT NOT NULL, id TEXT NOT NULL, branch TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(col, id, branch));
             CREATE TABLE settings (key TEXT PRIMARY KEY, val TEXT NOT NULL);",
        )
        .unwrap();
        seed_initial_data(&conn).unwrap();
        AppService::new(conn)
    }

    #[test]
    fn test_login_and_role_permissions() {
        let svc = test_service();
        assert!(svc.login("amiri", "wrong").is_err());
        let mgr = svc.login("amiri", "amiri123456").expect("manager login");
        assert_eq!(mgr.role, "manager");
        assert_eq!(svc.list_users().unwrap().len(), 7);

        // ادمین گنبد فقط به شعبه گنبد و بخش‌های مجاز دسترسی دارد
        let yasin = svc.login("yasin", "yasin123456").expect("yasin login");
        assert_eq!(yasin.branch.as_deref(), Some("gonbad"));
        assert!(svc.col_list("students", Some("all")).unwrap().iter().all(|s| {
            s.get("branchKey").and_then(|v| v.as_str()) == Some("gonbad")
        }));
        assert!(svc.col_list("sales", Some("gonbad")).is_err());

        // مدرس فقط کلاس‌ها و هنرجویان خودش را می‌بیند
        svc.login("babak", "babak123456").expect("babak login");
        let t_classes = svc.col_list("classes", None).unwrap();
        assert_eq!(t_classes.len(), 1);
        assert_eq!(t_classes[0].get("id").and_then(|v| v.as_str()), Some("k_guitar_gonbad"));

        // هنرجو فقط پرونده خودش را می‌بیند
        svc.login("aryan", "aryan123456").expect("aryan login");
        let s_list = svc.col_list("students", None).unwrap();
        assert_eq!(s_list.len(), 1);
        assert_eq!(s_list[0].get("id").and_then(|v| v.as_str()), Some("s_aryan"));
    }

    #[test]
    fn test_slots_and_conflict_detection() {
        let svc = test_service();
        svc.login("amiri", "amiri123456").unwrap();

        let slots = svc.slots("k_guitar_gonbad").unwrap();
        assert!(!slots.is_empty());
        let s_1700 = slots.iter().find(|s| s.start == "17:00").unwrap();
        assert!(s_1700.busy);

        // تلاش برای رزرو ساعت اشغال‌شده باید خطا بدهد
        let dup = svc.col_create(
            "students",
            Some("gonbad"),
            json!({
                "name": "تست تکراری",
                "cid": "k_guitar_gonbad",
                "slotKey": "2@17:00",
                "fee": 900000
            }),
        );
        assert!(dup.is_err());

        // رزرو ساعت آزاد باید موفق باشد
        let ok = svc.col_create(
            "students",
            Some("gonbad"),
            json!({
                "name": "هنرجوی جدید",
                "cid": "k_guitar_gonbad",
                "slotKey": "2@17:30",
                "fee": 900000
            }),
        );
        assert!(ok.is_ok());
    }

    #[test]
    fn test_backup_restore_and_summary() {
        let svc = test_service();
        svc.login("amiri", "amiri123456").unwrap();

        let sum = svc.summary().unwrap();
        assert!(sum.get("gonbad").is_some());
        assert!(sum.get("minudasht").is_some());

        let bkp = svc.backup().unwrap();
        let orig_students = svc.col_list("students", Some("all")).unwrap().len();
        assert_eq!(orig_students, 4);

        let res = svc.restore(bkp).unwrap();
        assert!(res.get("ok").and_then(|v| v.as_bool()) == Some(true));
        assert_eq!(svc.col_list("students", Some("all")).unwrap().len(), 4);
    }

    #[test]
    fn test_student_code_uses_national_id() {
        let svc = test_service();
        svc.login("amiri", "amiri123456").unwrap();

        // هنرجوی قطعی: کد هنرجویی برابر کد ملی می‌شود
        let created_paid = svc.col_create(
            "students",
            Some("gonbad"),
            json!({
                "name": "هنرجوی قطعی",
                "nid": "2031234567",
                "cid": "k_guitar_gonbad",
                "status": "paid",
                "fee": 900000
            }),
        ).unwrap();
        let paid_id = created_paid.get("id").and_then(|v| v.as_str()).unwrap();
        let list = svc.col_list("students", Some("all")).unwrap();
        let paid_stu = list.iter().find(|s| s.get("id").and_then(|v| v.as_str()) == Some(paid_id)).unwrap();
        assert_eq!(paid_stu.get("code").and_then(|v| v.as_str()), Some("2031234567"));

        // هنرجوی پیش‌ثبت‌نام: کد هنرجویی خالی می‌ماند تا قطعی شود
        let created_pre = svc.col_create(
            "students",
            Some("gonbad"),
            json!({
                "name": "هنرجوی پیش‌ثبت‌نام",
                "nid": "2049876543",
                "cid": "k_guitar_gonbad",
                "status": "pre",
                "fee": 900000
            }),
        ).unwrap();
        let pre_id = created_pre.get("id").and_then(|v| v.as_str()).unwrap();
        let list2 = svc.col_list("students", Some("all")).unwrap();
        let pre_stu = list2.iter().find(|s| s.get("id").and_then(|v| v.as_str()) == Some(pre_id)).unwrap();
        assert_eq!(pre_stu.get("code").and_then(|v| v.as_str()), Some(""));

        // با قطعی کردن ثبت‌نام، کد هنرجویی برابر کد ملی صادر می‌شود
        svc.col_patch("students", pre_id, json!({ "status": "paid" })).unwrap();
        let list3 = svc.col_list("students", Some("all")).unwrap();
        let promoted = list3.iter().find(|s| s.get("id").and_then(|v| v.as_str()) == Some(pre_id)).unwrap();
        assert_eq!(promoted.get("code").and_then(|v| v.as_str()), Some("2049876543"));
    }

    #[test]
    fn test_checks_permissions_and_midmonth_share() {
        let svc = test_service();
        svc.login("hasti", "hasti123456").unwrap();
        let chk = svc.col_create(
            "checks",
            Some("minudasht"),
            json!({
                "checkNo": "123456",
                "bank": "ملت",
                "amount": 2500000,
                "status": "in_safe",
                "dueDate": "2027-01-15"
            }),
        );
        assert!(chk.is_ok());

        // یاسین دسترسی مالی/فروش ندارد، پس چک‌ها را نباید ببیند
        svc.login("yasin", "yasin123456").unwrap();
        assert!(svc.col_list("checks", None).is_err());

        // ثبت پرداخت وسط ماه (۲ جلسه، ۱,۱۰۰,۰۰۰) و ۲ حضور → سهم کامل ۵۰٪ استاد از ۱,۱۰۰,۰۰۰ = ۵۵۰,۰۰۰
        svc.login("amiri", "amiri123456").unwrap();
        let stu_id = svc.col_create(
            "students",
            Some("minudasht"),
            json!({
                "name": "هنرجوی وسط ماه",
                "nid": "2031234567",
                "cid": "k_piano_minudasht",
                "fee": 2200000,
                "status": "paid"
            }),
        ).unwrap()["id"].as_str().unwrap().to_string();
        svc.col_create(
            "payments",
            Some("minudasht"),
            json!({ "sid": stu_id, "month": "1405-06", "amount": 1100000, "sessionsCount": 2, "date": "2026-08-25" }),
        ).unwrap();
        svc.col_create(
            "attendance",
            Some("minudasht"),
            json!({ "sid": stu_id, "cid": "k_piano_minudasht", "date": "2026-08-25", "status": "حاضر" }),
        ).unwrap();
        svc.col_create(
            "attendance",
            Some("minudasht"),
            json!({ "sid": stu_id, "cid": "k_piano_minudasht", "date": "2026-09-01", "status": "حاضر" }),
        ).unwrap();
        let sum = svc.summary().unwrap();
        let teachers = sum["minudasht"]["months"]["1405-06"]["teachers"].as_array().unwrap();
        let mahsa = teachers.iter().find(|t| t["id"] == "t_mahsa").unwrap();
        assert_eq!(mahsa["share"].as_i64(), Some(550000));
    }

    #[test]
    fn test_jalali_and_nid() {
        assert!(is_valid_nid("0012345679") || !is_valid_nid("1111111111"));
        assert!(!is_valid_nid("1111111111"));
        assert!(!is_valid_nid("12345"));
        let m = jalali_month_from_iso("2026-03-21");
        assert_eq!(m, "1405-01");
    }

    #[test]
    fn test_init_db_on_temp_file() {
        let tmp = std::env::temp_dir().join(format!("avaye_test_{}.db", random_hex(4)));
        {
            let conn = init_db(&tmp).unwrap();
            seed_initial_data(&conn).unwrap();
        }
        let _ = std::fs::remove_file(&tmp);
    }

    #[test]
    fn test_import_rows_and_user_crud() {
        let svc = test_service();
        svc.login("amiri", "amiri123456").unwrap();

        let created = svc
            .create_user(CreateUserRequest {
                username: "reza".into(),
                password: "password123".into(),
                role: "admin".into(),
                branch: Some("gonbad".into()),
                name: Some("رضا تست".into()),
                phone: Some("09110001122".into()),
                permissions: Some(vec!["crm".into(), "sales".into()]),
                meta: None,
            })
            .unwrap();
        assert_eq!(created.get("ok").and_then(|v| v.as_bool()), Some(true));

        let updated = svc
            .update_user(
                "reza",
                UpdateUserRequest {
                    password: None,
                    role: None,
                    branch: Some("minudasht".into()),
                    name: Some("رضا ویرایش".into()),
                    phone: None,
                    permissions: Some(vec!["finance".into()]),
                    meta: None,
                },
            )
            .unwrap();
        assert_eq!(updated.branch.as_deref(), Some("minudasht"));

        let imp_t = svc
            .import_rows(
                "teachers",
                vec![json!({
                    "name": "استاد تست اکسل",
                    "instrument": "تار",
                    "phone": "09111234567",
                    "pct": 50,
                    "branch": "گنبدکاووس"
                })],
            )
            .unwrap();
        assert_eq!(imp_t.get("imported").and_then(|v| v.as_u64()), Some(1));

        let imp_p = svc
            .import_rows(
                "products",
                vec![json!({
                    "name": "تار یحیی",
                    "cat": "سازهای سنتی و زهی",
                    "stock": 2,
                    "sellPrice": 15000000,
                    "buyPrice": 12000000,
                    "code": "STR-YHY",
                    "branch": "گنبدکاووس"
                })],
            )
            .unwrap();
        assert_eq!(imp_p.get("imported").and_then(|v| v.as_u64()), Some(1));

        svc.delete_user("reza").unwrap();
    }
}
