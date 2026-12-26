// store.js - لایه ارتباط یکپارچه با سرور مرکزی گالری و آموزشگاه موسیقی امیری (amirimusic.ir)
const Store = (() => {
  const STORAGE_KEY = "amiri_music_db_v3";
  const USER_KEY = "amiri_music_user";
  const SETTINGS_KEY = "amiri_music_settings";
  const BRANCH_KEY = "amiri_music_branch";

  const REAL_SETTINGS = {
    academyName: "گالری و آموزشگاه موسیقی امیری (آوای پارسیان)",
    shortName: "موسیقی امیری",
    managerName: "جواد امیری",
    website: "amirimusic.ir",
    instagram: "@amirimusic.ir",
    phone: "09391230977",
    currency: "تومان",
    sessionsPerMonth: 4,
    branches: {
      gonbad: {
        id: "gonbad",
        name: "شعبه گنبدکاووس",
        phone: "09391230977",
        address: "گنبدکاووس، خیابان سرابی، اروند رود، جنب فروشگاه جانبو"
      },
      minudasht: {
        id: "minudasht",
        name: "شعبه مینودشت",
        phone: "01735224400",
        address: "مینودشت، خیابان ولیعصر، ابتدای جمهوری"
      }
    },
    instruments: [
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
    leadSources: ["اینستاگرام amirimusic.ir", "سایت amirimusic.ir", "مراجعه حضوری به گالری", "معرفی اساتید و هنرجویان", "دیوار و شیپور", "تماس تلفنی"],
    leadStatuses: ["جدید", "در حال مشاوره ساز", "بازدید حضوری / تست ساز", "ثبت‌نام در دوره / خرید موفق", "پایان پیگیری"],
    productCategories: ["گیتار", "پیانو و کیبورد", "سازهای سنتی و زهی", "سازهای کوبه‌ای", "ویولن و زهی آرشه‌ای", "کالیمبا و ملودیکا", "لوازم جانبی و قطعات", "کتاب‌ها و متدهای آموزشی"]
  };

  let currentUser = null;
  let activeBranch = "all";
  let settings = null;
  const subscribers = [];

  function hasTauri() {
    return typeof window !== "undefined" && !!(window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke);
  }

  async function tauriInvoke(cmd, args = {}) {
    return await window.__TAURI__.core.invoke(cmd, args);
  }

  function getLocalSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { }
    return JSON.parse(JSON.stringify(REAL_SETTINGS));
  }

  function saveSessionUser(u) {
    currentUser = u;
    if (u) sessionStorage.setItem(USER_KEY, JSON.stringify(u));
    else sessionStorage.removeItem(USER_KEY);
  }

  async function login(username, password) {
    username = (username || "").trim().toLowerCase();
    password = (password || "").trim();

    if (hasTauri()) {
      try {
        const user = await tauriInvoke("cmd_login", { req: { username, password } });
        saveSessionUser(user);
        settings = await tauriInvoke("cmd_get_settings").catch(() => getLocalSettings());
        notifyAll();
        return { ok: true, user };
      } catch (err) {
        return { ok: false, error: typeof err === "string" ? err : (err?.message || "نام کاربری یا رمز عبور اشتباه است.") };
      }
    }

    return { ok: false, error: "ارتباط با سرویس مرکزی برقرار نشد." };
  }

  async function logout() {
    if (hasTauri()) {
      try {
        await tauriInvoke("cmd_logout");
      } catch (e) { }
    }
    saveSessionUser(null);
    notifyAll();
  }

  async function api(method, endpoint, payload, opts = {}) {
    const upperMethod = (method || "GET").toUpperCase();
    const activeB = getActiveBranch();

    if (!hasTauri()) {
      throw new Error("ارتباط با سرویس مرکزی برقرار نشد.");
    }

    try {
      const [rawPath, rawQuery] = endpoint.split("?");
      const parts = rawPath.split("/").filter(Boolean);
      const action = parts[0] || "";
      const params = new URLSearchParams(rawQuery || "");
      const branch = params.get("b") || activeB || "all";

      if (action === "me") {
        return await tauriInvoke("cmd_me");
      }
      if (action === "settings") {
        if (upperMethod === "GET") return await tauriInvoke("cmd_get_settings");
        return await tauriInvoke("cmd_save_settings", { payload: payload || {} });
      }
      if (action === "users") {
        const target = parts[1];
        if (upperMethod === "GET") return await tauriInvoke("cmd_list_users");
        if (upperMethod === "POST") return await tauriInvoke("cmd_create_user", { req: payload || {} });
        if (upperMethod === "PATCH" && target) {
          return await tauriInvoke("cmd_update_user", { username: decodeURIComponent(target), req: payload || {} });
        }
        if (upperMethod === "DELETE" && target) {
          return await tauriInvoke("cmd_delete_user", { username: decodeURIComponent(target) });
        }
      }
      if (action === "profile") {
        if (upperMethod === "PATCH" || upperMethod === "PUT" || upperMethod === "POST") {
          const updated = await tauriInvoke("cmd_update_profile", { payload: payload || {} });
          if (updated && updated.username) saveSessionUser(updated);
          return updated;
        }
      }
      if (action === "summary") {
        return await tauriInvoke("cmd_summary");
      }
      if (action === "slots") {
        if (parts[1] === "release" && upperMethod === "POST") {
          return await tauriInvoke("cmd_release_slots", { payload: payload || {} });
        }
        const cid = params.get("cid") || "";
        return await tauriInvoke("cmd_slots", { cid });
      }
      if (action === "staff-list") {
        return await tauriInvoke("cmd_staff_list");
      }
      if (action === "import" && parts[1]) {
        return await tauriInvoke("cmd_import_rows", { col: parts[1], rows: (payload && payload.rows) || [] });
      }
      if (action === "backup") {
        return await tauriInvoke("cmd_backup");
      }
      if (action === "restore") {
        return await tauriInvoke("cmd_restore", { payload: payload || {} });
      }
      if (action === "c" && parts[1]) {
        const col = parts[1];
        const id = parts[2] ? decodeURIComponent(parts[2]) : "";
        if (upperMethod === "GET" && !id) {
          return await tauriInvoke("cmd_col_list", { col, branch });
        }
        if (upperMethod === "POST" && !id) {
          return await tauriInvoke("cmd_col_create", { col, branch, payload: payload || {} });
        }
        if (upperMethod === "PUT" && id) {
          return await tauriInvoke("cmd_col_update", { col, id, branch, payload: payload || {} });
        }
        if (upperMethod === "PATCH" && id) {
          return await tauriInvoke("cmd_col_patch", { col, id, payload: payload || {} });
        }
        if (upperMethod === "DELETE" && id) {
          return await tauriInvoke("cmd_col_delete", { col, id });
        }
      }

      throw new Error("مسیر درخواست‌شده یافت نشد.");
    } catch (e) {
      const msg = typeof e === "string" ? e : (e?.message || "خطای غیرمنتظره");
      if (msg.includes("لطفاً ابتدا وارد شوید")) {
        saveSessionUser(null);
      } else if (!opts?.silent && typeof toast === "function") {
        toast(msg);
      }
      throw new Error(msg);
    }
  }

  function getActiveBranch() {
    if (currentUser && currentUser.role !== "manager" && currentUser.branch && currentUser.branch !== "all") {
      return currentUser.branch;
    }
    return activeBranch || localStorage.getItem(BRANCH_KEY) || "all";
  }

  function setActiveBranch(b) {
    activeBranch = b;
    localStorage.setItem(BRANCH_KEY, b);
    notifyAll();
  }

  function subscribe(fn) {
    subscribers.push(fn);
    return () => {
      const idx = subscribers.indexOf(fn);
      if (idx >= 0) subscribers.splice(idx, 1);
    };
  }

  function notifyAll() {
    subscribers.forEach(fn => {
      try { fn(); } catch (e) { }
    });
  }

  async function init() {
    if (hasTauri()) {
      try {
        const me = await tauriInvoke("cmd_me");
        if (me && me.user) {
          saveSessionUser(me.user);
          settings = await tauriInvoke("cmd_get_settings").catch(() => me.settings || getLocalSettings());
        }
      } catch (e) {
        saveSessionUser(null);
        settings = getLocalSettings();
      }
    } else {
      settings = getLocalSettings();
    }

    if (!localStorage.getItem(BRANCH_KEY)) {
      localStorage.setItem(BRANCH_KEY, "all");
    }
    activeBranch = localStorage.getItem(BRANCH_KEY) || "all";
    return {
      user: currentUser,
      settings: settings || getLocalSettings(),
      isServer: hasTauri(),
      accounts: []
    };
  }

  return {
    init,
    login,
    logout,
    api,
    getCurrentUser: () => currentUser,
    updateSessionUser: (u) => {
      if (u && typeof u === "object") {
        saveSessionUser({ ...(currentUser || {}), ...u });
        notifyAll();
      }
    },
    getActiveBranch,
    setActiveBranch,
    getSettings: () => settings || getLocalSettings(),
    saveSettings: async (s) => {
      const updated = await api("POST", "/settings", s);
      settings = updated;
      notifyAll();
      return updated;
    },
    subscribe,
    notifyAll,
    getAccounts: () => [],
    isServer: () => hasTauri()
  };
})();
