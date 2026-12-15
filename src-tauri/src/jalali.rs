use chrono::{Datelike, Local};

pub const ACAD_DAYS: [&str; 7] = [
    "شنبه",
    "یکشنبه",
    "دوشنبه",
    "سه‌شنبه",
    "چهارشنبه",
    "پنجشنبه",
    "جمعه",
];

/// تبدیل تاریخ میلادی به شمسی (الگوریتم دقیق مطابق نسخه وب و سرور)
pub fn g2j(gy: i32, gm: u32, gd: u32) -> (i32, u32, u32) {
    let g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    let gy2 = if gm > 2 { gy + 1 } else { gy };
    let mut days = 355666
        + 365 * gy
        + (gy2 + 3).div_euclid(4)
        - (gy2 + 99).div_euclid(100)
        + (gy2 + 399).div_euclid(400)
        + gd as i32
        + g_d_m[(gm - 1) as usize];

    let mut jy = -1595 + 33 * days.div_euclid(12053);
    days = days.rem_euclid(12053);
    jy += 4 * days.div_euclid(1461);
    days = days.rem_euclid(1461);
    if days > 365 {
        jy += (days - 1).div_euclid(365);
        days = (days - 1).rem_euclid(365);
    }
    let (jm, jd) = if days < 186 {
        (1 + days.div_euclid(31), 1 + days.rem_euclid(31))
    } else {
        (7 + (days - 186).div_euclid(30), 1 + (days - 186).rem_euclid(30))
    };
    (jy, jm as u32, jd as u32)
}

/// استخراج کلید ماه شمسی (YYYY-MM) از تاریخ میلادی ISO (YYYY-MM-DD)
pub fn jalali_month_from_iso(s: &str) -> String {
    let date_part = s.get(0..10).unwrap_or("");
    let mut parts = date_part.split('-');
    let (Some(ys), Some(ms), Some(ds)) = (parts.next(), parts.next(), parts.next()) else {
        return String::new();
    };
    let (Ok(gy), Ok(gm), Ok(gd)) = (ys.parse::<i32>(), ms.parse::<u32>(), ds.parse::<u32>()) else {
        return String::new();
    };
    if !(1..=12).contains(&gm) || !(1..=31).contains(&gd) {
        return String::new();
    }
    let (jy, jm, _) = g2j(gy, gm, gd);
    format!("{jy}-{jm:02}")
}

pub fn today_iso() -> String {
    let now = Local::now();
    format!("{:04}-{:02}-{:02}", now.year(), now.month(), now.day())
}

pub fn jalali_month_now() -> String {
    let now = Local::now();
    let (jy, jm, _) = g2j(now.year(), now.month(), now.day());
    format!("{jy}-{jm:02}")
}

pub fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

pub fn to_latin_digits(s: &str) -> String {
    s.chars()
        .map(|c| match c {
            '۰' | '٠' => '0',
            '۱' | '١' => '1',
            '۲' | '٢' => '2',
            '۳' | '٣' => '3',
            '۴' | '٤' => '4',
            '۵' | '٥' => '5',
            '۶' | '٦' => '6',
            '۷' | '٧' => '7',
            '۸' | '٨' => '8',
            '۹' | '٩' => '9',
            _ => c,
        })
        .collect()
}

pub fn norm_spaces(s: &str) -> String {
    s.replace('\u{200c}', " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

pub fn is_valid_nid(code: &str) -> bool {
    let digits = to_latin_digits(code);
    let bytes = digits.as_bytes();
    if bytes.len() != 10 || !bytes.iter().all(|b| b.is_ascii_digit()) {
        return false;
    }
    if bytes.iter().all(|&b| b == bytes[0]) {
        return false;
    }
    let sum: u32 = bytes[0..9]
        .iter()
        .enumerate()
        .map(|(i, &b)| ((b - b'0') as u32) * (10 - i as u32))
        .sum();
    let r = sum % 11;
    let check = (bytes[9] - b'0') as u32;
    check == if r < 2 { r } else { 11 - r }
}

pub fn norm_branch_opt(b: &str) -> Option<&'static str> {
    let t = norm_spaces(b).to_lowercase();
    match t.as_str() {
        "gonbad" | "گنبدکاووس" | "گنبد کاووس" | "گنبد" => Some("gonbad"),
        "minudasht" | "مینودشت" => Some("minudasht"),
        _ => None,
    }
}

pub fn norm_branch(b: &str, fallback: &str) -> String {
    if let Some(k) = norm_branch_opt(b) {
        k.to_string()
    } else if fallback == "minudasht" {
        "minudasht".to_string()
    } else {
        "gonbad".to_string()
    }
}

pub fn branch_label(bk: &str) -> &'static str {
    if bk == "minudasht" {
        "مینودشت"
    } else {
        "گنبدکاووس"
    }
}

pub fn day_index(d: &str) -> usize {
    let trimmed = d.trim();
    if let Ok(idx) = trimmed.parse::<usize>() {
        if idx < 7 {
            return idx;
        }
    }
    let normalized = trimmed.replace("سه شنبه", "سه‌شنبه");
    ACAD_DAYS
        .iter()
        .position(|&name| name == normalized)
        .unwrap_or(0)
}

pub fn valid_hhmm(s: &str) -> Option<String> {
    let latin = to_latin_digits(s.trim());
    let mut parts = latin.split(':');
    let (Some(hs), Some(ms)) = (parts.next(), parts.next()) else {
        return None;
    };
    if parts.next().is_some() {
        return None;
    }
    let (Ok(h), Ok(m)) = (hs.parse::<u32>(), ms.parse::<u32>()) else {
        return None;
    };
    if h > 23 || m > 59 {
        return None;
    }
    Some(format!("{h:02}:{m:02}"))
}
