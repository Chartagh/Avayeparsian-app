use rusqlite::{params, Connection};
use serde_json::{json, Value};

use crate::db::upsert_user;
use crate::jalali::{jalali_month_now, today_iso};

pub fn default_settings() -> Value {
    json!({
        "academyName": "گالری و آموزشگاه موسیقی امیری (آوای پارسیان)",
        "shortName": "موسیقی امیری",
        "managerName": "جواد امیری",
        "website": "amirimusic.ir",
        "instagram": "@amirimusic.ir",
        "phone": "09391230977",
        "currency": "تومان",
        "sessionsPerMonth": 4,
        "branches": {
            "gonbad": {
                "id": "gonbad",
                "name": "شعبه گنبدکاووس",
                "phone": "09391230977",
                "address": "گنبدکاووس، خیابان سرابی، اروند رود، جنب فروشگاه جانبو"
            },
            "minudasht": {
                "id": "minudasht",
                "name": "شعبه مینودشت",
                "phone": "01735224400",
                "address": "مینودشت، خیابان ولیعصر، ابتدای جمهوری"
            }
        },
        "instruments": [
            "گیتار (کلاسیک، پاپ، الکتریک)",
            "پیانو و کیبورد دیجیتال",
            "سنتور",
            "تار و سه‌تار",
            "ویولن (ایرانی و کلاسیک)",
            "سازهای کوبه‌ای (دف، تنبک، کاخن)",
            "آواز و صداسازی",
            "کالیمبا و هنگ‌درام",
            "موسیقی کودک (ارف)",
            "سایر سازها"
        ],
        "leadSources": [
            "اینستاگرام amirimusic.ir",
            "سایت amirimusic.ir",
            "مراجعه حضوری به گالری",
            "معرفی اساتید و هنرجویان",
            "دیوار و شیپور",
            "تماس تلفنی"
        ],
        "leadStatuses": [
            "جدید",
            "در حال مشاوره ساز",
            "بازدید حضوری / تست ساز",
            "ثبت‌نام در دوره / خرید موفق",
            "پایان پیگیری"
        ],
        "productCategories": [
            "گیتار",
            "پیانو و کیبورد",
            "سازهای سنتی و زهی",
            "سازهای کوبه‌ای",
            "ویولن و زهی آرشه‌ای",
            "کالیمبا و ملودیکا",
            "لوازم جانبی و قطعات",
            "کتاب‌ها و متدهای آموزشی"
        ]
    })
}

fn insert_doc(conn: &Connection, col: &str, id: &str, branch: &str, data: Value) -> Result<(), String> {
    let data_str = serde_json::to_string(&data).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO docs (col, id, branch, data) VALUES (?1, ?2, ?3, ?4)",
        params![col, id, branch, data_str],
    )
    .map_err(|e| format!("خطا در ثبت داده اولیه: {e}"))?;
    Ok(())
}

pub fn seed_initial_data(conn: &Connection) -> Result<(), String> {
    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM users", [], |r| r.get(0))
        .map_err(|e| e.to_string())?;
    if count > 0 {
        return Ok(());
    }

    let settings_str = serde_json::to_string(&default_settings()).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO settings (key, val) VALUES ('general', ?1)",
        params![settings_str],
    )
    .map_err(|e| e.to_string())?;

    // کاربران پیش‌فرض رسمی آموزشگاه و گالری موسیقی امیری
    upsert_user(
        conn,
        "amiri",
        "amiri123456",
        "manager",
        Some("all"),
        "جواد امیری",
        "09391230977",
        &["all".to_string()],
        &json!({}),
    )?;
    upsert_user(
        conn,
        "yasin",
        "yasin123456",
        "admin",
        Some("gonbad"),
        "یاسین برخوردار",
        "09112765544",
        &[
            "students".into(),
            "classes".into(),
            "teachers".into(),
            "attendance".into(),
            "crm".into(),
        ],
        &json!({}),
    )?;
    upsert_user(
        conn,
        "hasti",
        "hasti123456",
        "admin",
        Some("minudasht"),
        "هستی حسینی",
        "09113798877",
        &[
            "sales".into(),
            "finance".into(),
            "settlement".into(),
            "crm".into(),
        ],
        &json!({}),
    )?;
    upsert_user(
        conn,
        "babak",
        "babak123456",
        "teacher",
        Some("gonbad"),
        "استاد بابک رضایی",
        "09114567890",
        &[],
        &json!({ "teacherId": "t_babak", "instrument": "گیتار" }),
    )?;
    upsert_user(
        conn,
        "ebrahimi",
        "ebrahimi123456",
        "teacher",
        Some("minudasht"),
        "استاد مهسا ابراهیمی",
        "09114992211",
        &[],
        &json!({ "teacherId": "t_mahsa", "instrument": "پیانو" }),
    )?;
    upsert_user(
        conn,
        "aryan",
        "aryan123456",
        "student",
        Some("gonbad"),
        "آرین کاظمی",
        "09115678901",
        &[],
        &json!({ "studentId": "s_aryan", "classId": "k_guitar_gonbad" }),
    )?;
    upsert_user(
        conn,
        "sara",
        "sara123456",
        "student",
        Some("minudasht"),
        "سارا محمدی",
        "09116789012",
        &[],
        &json!({ "studentId": "s_sara", "classId": "k_piano_minudasht" }),
    )?;

    // اساتید
    insert_doc(
        conn,
        "teachers",
        "t_babak",
        "gonbad",
        json!({
            "id": "t_babak",
            "name": "استاد بابک رضایی",
            "phone": "09114567890",
            "instrument": "گیتار (کلاسیک و پاپ)",
            "pct": 45,
            "branch": "گنبدکاووس",
            "branchKey": "gonbad"
        }),
    )?;
    insert_doc(
        conn,
        "teachers",
        "t_karimi",
        "gonbad",
        json!({
            "id": "t_karimi",
            "name": "استاد فرهاد کریمی",
            "phone": "09114887766",
            "instrument": "سنتور و ردیف نوازی",
            "pct": 45,
            "branch": "گنبدکاووس",
            "branchKey": "gonbad"
        }),
    )?;
    insert_doc(
        conn,
        "teachers",
        "t_mahsa",
        "minudasht",
        json!({
            "id": "t_mahsa",
            "name": "استاد مهسا ابراهیمی",
            "phone": "09114992211",
            "instrument": "پیانو و کیبورد دیجیتال",
            "pct": 50,
            "branch": "مینودشت",
            "branchKey": "minudasht"
        }),
    )?;
    insert_doc(
        conn,
        "teachers",
        "t_habibi",
        "minudasht",
        json!({
            "id": "t_habibi",
            "name": "استاد امیرحسین حبیبی",
            "phone": "09113334411",
            "instrument": "دف، تنبک و سازهای کوبه‌ای",
            "pct": 45,
            "branch": "مینودشت",
            "branchKey": "minudasht"
        }),
    )?;

    // کلاس‌ها و دوره‌ها
    insert_doc(
        conn,
        "classes",
        "k_guitar_gonbad",
        "gonbad",
        json!({
            "id": "k_guitar_gonbad",
            "name": "کلاس گیتار پاپ و فلامنکو",
            "inst": "گیتار (کلاسیک، پاپ، الکتریک)",
            "tid": "t_babak",
            "branch": "گنبدکاووس",
            "branchKey": "gonbad",
            "day": "دوشنبه",
            "dayIndex": 2,
            "dayLabel": "دوشنبه",
            "time": "16:00",
            "timeTo": "21:00",
            "timeLabel": "16:00 تا 21:00",
            "slotsOn": true,
            "slotLen": 30,
            "sessions": "4",
            "open": true,
            "fee": 900000
        }),
    )?;
    insert_doc(
        conn,
        "classes",
        "k_santur_gonbad",
        "gonbad",
        json!({
            "id": "k_santur_gonbad",
            "name": "کلاس نوازندگی سنتور",
            "inst": "سنتور",
            "tid": "t_karimi",
            "branch": "گنبدکاووس",
            "branchKey": "gonbad",
            "day": "چهارشنبه",
            "dayIndex": 4,
            "dayLabel": "چهارشنبه",
            "time": "16:00",
            "timeTo": "21:00",
            "timeLabel": "16:00 تا 21:00",
            "slotsOn": true,
            "slotLen": 30,
            "sessions": "4",
            "open": true,
            "fee": 850000
        }),
    )?;
    insert_doc(
        conn,
        "classes",
        "k_piano_minudasht",
        "minudasht",
        json!({
            "id": "k_piano_minudasht",
            "name": "کلاس پیانو کلاسیک و ایرانی",
            "inst": "پیانو و کیبورد دیجیتال",
            "tid": "t_mahsa",
            "branch": "مینودشت",
            "branchKey": "minudasht",
            "day": "سه‌شنبه",
            "dayIndex": 3,
            "dayLabel": "سه‌شنبه",
            "time": "16:00",
            "timeTo": "21:00",
            "timeLabel": "16:00 تا 21:00",
            "slotsOn": true,
            "slotLen": 30,
            "sessions": "4",
            "open": true,
            "fee": 1100000
        }),
    )?;
    insert_doc(
        conn,
        "classes",
        "k_percussion_minudasht",
        "minudasht",
        json!({
            "id": "k_percussion_minudasht",
            "name": "کلاس ریتم، دف و کاخن",
            "inst": "سازهای کوبه‌ای (دف، تنبک، کاخن)",
            "tid": "t_habibi",
            "branch": "مینودشت",
            "branchKey": "minudasht",
            "day": "پنجشنبه",
            "dayIndex": 5,
            "dayLabel": "پنجشنبه",
            "time": "16:00",
            "timeTo": "21:00",
            "timeLabel": "16:00 تا 21:00",
            "slotsOn": true,
            "slotLen": 30,
            "sessions": "4",
            "open": true,
            "fee": 800000
        }),
    )?;

    // محصولات گالری
    let products = [
        ("p_yamaha_c40", "gonbad", "گیتار کلاسیک یاماها C40 اصلی اندونزی", "گیتار", 6, 6400000, 7950000, "GTR-C40"),
        ("p_alhambra_1c", "gonbad", "گیتار کلاسیک الحمبرا مدل 1C ساخت اسپانیا", "گیتار", 2, 24000000, 28500000, "GTR-ALH1"),
        ("p_yamaha_p45", "minudasht", "پیانو دیجیتال یاماها P-45 همراه با پدال و صندلی", "پیانو و کیبورد", 3, 41000000, 46800000, "PNO-P45"),
        ("p_santur_sadeghi", "gonbad", "سنتور دو مهر صادقی چوب گردو همراه با مضراب و جعبه", "سازهای سنتی و زهی", 4, 5800000, 7400000, "STR-SDG"),
        ("p_setar_mafakheri", "gonbad", "سه‌تار مفاخری الگوی کاسه متوسط چوب توت", "سازهای سنتی و زهی", 5, 2100000, 2950000, "STR-MFK"),
        ("p_daf_habibi", "minudasht", "دف حبیبی مدل سفید خورشیدی با طوقه سبک", "سازهای کوبه‌ای", 8, 850000, 1250000, "PRC-HBB"),
        ("p_cajon_meinl", "minudasht", "کاخن اسنیر مئینل مدل Headliner", "سازهای کوبه‌ای", 3, 4800000, 6200000, "PRC-MNL"),
        ("p_kalimba_gecko", "gonbad", "کالیمبا ۱۷ تیغه چوب کوآ برند Gecko", "کالیمبا و ملودیکا", 7, 950000, 1450000, "KLM-GCK"),
        ("p_strings_daddario", "gonbad", "سیم گیتار کلاسیک داداریو مدل EJ45 هارد تنشن اصلی", "لوازم جانبی و قطعات", 20, 380000, 550000, "ACC-DDR"),
    ];
    for (id, bk, name, cat, stock, buy_p, sell_p, code) in products {
        let br_label = if bk == "minudasht" { "مینودشت" } else { "گنبدکاووس" };
        insert_doc(
            conn,
            "products",
            id,
            bk,
            json!({
                "id": id,
                "name": name,
                "cat": cat,
                "branch": br_label,
                "branchKey": bk,
                "stock": stock,
                "buyPrice": buy_p,
                "sellPrice": sell_p,
                "code": code
            }),
        )?;
    }

    // هنرجویان
    insert_doc(
        conn,
        "students",
        "s_aryan",
        "gonbad",
        json!({
            "id": "s_aryan",
            "code": "2031234567",
            "status": "paid",
            "name": "آرین کاظمی",
            "phone": "09115678901",
            "father": "رضا",
            "birth": "1384/05/12",
            "address": "گنبدکاووس، خیابان فردوسی، کوچه پنجم",
            "insta": "@aryan_kazemi",
            "nid": "2031234567",
            "cid": "k_guitar_gonbad",
            "slot": "17:00",
            "slotDay": 2,
            "slotLabel": "دوشنبه 17:00",
            "fee": 900000,
            "branch": "گنبدکاووس",
            "branchKey": "gonbad"
        }),
    )?;
    insert_doc(
        conn,
        "students",
        "s_sara",
        "minudasht",
        json!({
            "id": "s_sara",
            "code": "2049876543",
            "status": "paid",
            "name": "سارا محمدی",
            "phone": "09116789012",
            "father": "محسن",
            "birth": "1387/09/20",
            "address": "مینودشت، بلوار امام رضا، بن‌بست نسترن",
            "insta": "@sara_mohammadi",
            "nid": "2049876543",
            "cid": "k_piano_minudasht",
            "slot": "18:00",
            "slotDay": 3,
            "slotLabel": "سه‌شنبه 18:00",
            "fee": 1100000,
            "branch": "مینودشت",
            "branchKey": "minudasht"
        }),
    )?;
    insert_doc(
        conn,
        "students",
        "s_ali",
        "gonbad",
        json!({
            "id": "s_ali",
            "code": "2037654321",
            "status": "paid",
            "name": "علی شمس‌آبادی",
            "phone": "09117891234",
            "father": "محمد",
            "birth": "1382/03/15",
            "address": "گنبدکاووس، میدان یادبود، بهارستان ۴",
            "insta": "@ali_shams",
            "nid": "2037654321",
            "cid": "k_santur_gonbad",
            "slot": "16:30",
            "slotDay": 4,
            "slotLabel": "چهارشنبه 16:30",
            "fee": 850000,
            "branch": "گنبدکاووس",
            "branchKey": "gonbad"
        }),
    )?;
    insert_doc(
        conn,
        "students",
        "s_neda",
        "minudasht",
        json!({
            "id": "s_neda",
            "code": "2041122334",
            "status": "paid",
            "name": "ندا حسینی راد",
            "phone": "09118991200",
            "father": "قاسم",
            "birth": "1389/11/04",
            "address": "مینودشت، خیابان طالقانی",
            "insta": "@neda_music",
            "nid": "2041122334",
            "cid": "k_percussion_minudasht",
            "slot": "16:00",
            "slotDay": 5,
            "slotLabel": "پنجشنبه 16:00",
            "fee": 800000,
            "branch": "مینودشت",
            "branchKey": "minudasht"
        }),
    )?;

    let today_str = today_iso();
    let j_now = jalali_month_now();

    // فروش‌های ثبت‌شده
    insert_doc(
        conn,
        "sales",
        "sale_01",
        "gonbad",
        json!({
            "id": "sale_01",
            "date": today_str,
            "branch": "گنبدکاووس",
            "branchKey": "gonbad",
            "cat": "گیتار",
            "product": "گیتار کلاسیک یاماها C40 اصلی اندونزی",
            "qty": 1,
            "price": 7950000,
            "total": 7950000,
            "seller": "یاسین برخوردار",
            "customer": "محمدرضا نادری",
            "payMethod": "کارتخوان",
            "note": "فروش نقدی همراه با کاور رایگان و رگلاژ دسته"
        }),
    )?;
    insert_doc(
        conn,
        "sales",
        "sale_02",
        "minudasht",
        json!({
            "id": "sale_02",
            "date": today_str,
            "branch": "مینودشت",
            "branchKey": "minudasht",
            "cat": "سازهای کوبه‌ای",
            "product": "دف حبیبی مدل سفید خورشیدی با طوقه سبک",
            "qty": 1,
            "price": 1250000,
            "total": 1250000,
            "seller": "هستی حسینی",
            "customer": "ندا حسینی راد",
            "payMethod": "کارت به کارت",
            "note": "لوازم کلاسی دوره دف‌نوازی"
        }),
    )?;

    // CRM
    insert_doc(
        conn,
        "customers",
        "cust_01",
        "gonbad",
        json!({
            "id": "cust_01",
            "name": "حمید پورمند",
            "phone": "09121112233",
            "source": "اینستاگرام amirimusic.ir",
            "branch": "گنبدکاووس",
            "branchKey": "gonbad",
            "interest": "گیتار (کلاسیک، پاپ، الکتریک)",
            "staff": "یاسین برخوردار",
            "status": "در حال مشاوره ساز",
            "next": today_str,
            "note": "دنبال گیتار یاماها C40 برای شروع دوره است."
        }),
    )?;
    insert_doc(
        conn,
        "customers",
        "cust_02",
        "minudasht",
        json!({
            "id": "cust_02",
            "name": "زهرا میرزایی",
            "phone": "09123334455",
            "source": "مراجعه حضوری به گالری",
            "branch": "مینودشت",
            "branchKey": "minudasht",
            "interest": "پیانو و کیبورد دیجیتال",
            "staff": "هستی حسینی",
            "status": "ثبت‌نام در دوره / خرید موفق",
            "next": "",
            "note": "مشاوره و خرید پیانو دیجیتال P45 و ثبت‌نام در کلاس استاد ابراهیمی"
        }),
    )?;

    // شهریه‌ها
    let pay1_id = format!("s_aryan_{j_now}");
    insert_doc(
        conn,
        "payments",
        &pay1_id,
        "gonbad",
        json!({
            "id": pay1_id,
            "sid": "s_aryan",
            "month": j_now,
            "amount": 900000,
            "date": today_str,
            "branch": "گنبدکاووس",
            "branchKey": "gonbad",
            "method": "کارتخوان"
        }),
    )?;
    let pay2_id = format!("s_sara_{j_now}");
    insert_doc(
        conn,
        "payments",
        &pay2_id,
        "minudasht",
        json!({
            "id": pay2_id,
            "sid": "s_sara",
            "month": j_now,
            "amount": 1100000,
            "date": today_str,
            "branch": "مینودشت",
            "branchKey": "minudasht",
            "method": "آنلاین"
        }),
    )?;

    // حضور و غیاب
    let att1_id = format!("s_aryan_{today_str}");
    insert_doc(
        conn,
        "attendance",
        &att1_id,
        "gonbad",
        json!({
            "id": att1_id,
            "sid": "s_aryan",
            "cid": "k_guitar_gonbad",
            "date": today_str,
            "branch": "گنبدکاووس",
            "branchKey": "gonbad",
            "status": "حاضر"
        }),
    )?;
    let att2_id = format!("s_sara_{today_str}");
    insert_doc(
        conn,
        "attendance",
        &att2_id,
        "minudasht",
        json!({
            "id": att2_id,
            "sid": "s_sara",
            "cid": "k_piano_minudasht",
            "date": today_str,
            "branch": "مینودشت",
            "branchKey": "minudasht",
            "status": "حاضر"
        }),
    )?;

    Ok(())
}
