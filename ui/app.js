// app.js - رابط کاربری گلسمورفیسم، فونت ایران‌سنس، آیکون‌های لوسید و منوی همبرگری
(function () {
  const APP_VERSION = "v0.6.1";
  let currentUser = null;
  let settings = {};
  let currentTab = "dash";
  let deferredPrompt = null;
  let searchQuery = {};
  let selectedMonth = "";
  let openDrawerGroups = {};
  let loadingCount = 0;
  let attState = { tid: "", cid: "", year: 0, month: 0, date: "" };
  let activeSelectPortal = null;

  let cache = {
    customers: [],
    sales: [],
    products: [],
    teachers: [],
    classes: [],
    students: [],
    payments: [],
    attendance: [],
    settlements: [],
    users: []
  };

  const DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
  const JM = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

  const PERMS_LIST = [
    { key: "crm", title: "مشتریان و CRM" },
    { key: "sales", title: "فروشگاه و انبار ساز" },
    { key: "students", title: "هنرجویان و ثبت‌نام" },
    { key: "classes", title: "کلاس‌ها و دوره‌ها" },
    { key: "teachers", title: "مدیریت اساتید" },
    { key: "attendance", title: "حضور و غیاب" },
    { key: "finance", title: "شهریه‌ها و صندوق" },
    { key: "settlement", title: "تسویه با اساتید" }
  ];

  // آیکون‌های استاندارد Lucide (بدون ایموجی، سریع و آفلاین)
  const ICONS = {
    "menu": '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    "x": '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    "music": '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    "moon": '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    "log-out": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    "database": '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>',
    "building-2": '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
    "layout-dashboard": '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    "users": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    "graduation-cap": '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
    "book-open": '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    "award": '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
    "check-square": '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    "shopping-bag": '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    "package": '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    "wallet": '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    "shield-check": '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    "settings": '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    "plus": '<path d="M5 12h14"/><path d="M12 5v14"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "search": '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    "edit-3": '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    "trash-2": '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
    "phone": '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    "download": '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    "upload": '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    "smartphone": '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
    "monitor": '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
    "lock": '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    "check": '<path d="M20 6 9 17l-5-5"/>',
    "x-circle": '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    "check-circle": '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    "printer": '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
    "map-pin": '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    "credit-card": '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
    "user": '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    "trending-up": '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>'
  };

  function icon(name, extraClass = "") {
    const paths = ICONS[name] || ICONS["music"];
    return `<svg class="lucide ${extraClass}" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  }

  const $ = (id) => document.getElementById(id);
  const fa = (n) => Number(n || 0).toLocaleString("fa-IR");
  const faPlain = (n) => String(Number(n || 0).toLocaleString("fa-IR")).replace(/٬/g, "");
  const esc = (s) => String(s ?? "").replace(/[&<>'"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[c]));
  const jsStr = (s) => esc(JSON.stringify(String(s ?? "")));
  const pad = (n) => String(n).padStart(2, "0");
  const todayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
  });

  function g2j(gy, gm, gd) {
    const g = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    const gy2 = gm > 2 ? gy + 1 : gy;
    let days = 355666 + 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + g[gm - 1];
    let jy = -1595 + 33 * Math.floor(days / 12053);
    days %= 12053;
    jy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) {
      jy += Math.floor((days - 1) / 365);
      days = (days - 1) % 365;
    }
    const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
    const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
    return [jy, jm, jd];
  }

  function j2g(jy, jm, jd) {
    const jy1 = jy + 1595;
    let days = -355668 + (365 * jy1) + Math.floor(jy1 / 33) * 8 + Math.floor(((jy1 % 33) + 3) / 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
    let gy = 400 * Math.floor(days / 146097);
    days %= 146097;
    if (days > 36524) {
      gy += 100 * Math.floor(--days / 36524);
      days %= 36524;
      if (days >= 365) days++;
    }
    gy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) {
      gy += Math.floor((days - 1) / 365);
      days = (days - 1) % 365;
    }
    let gd = days + 1;
    const salA = [0, 31, ((gy % 4 === 0 && gy % 100 !== 0) || (gy % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let gm = 0;
    for (gm = 1; gm <= 12 && gd > salA[gm]; gm++) gd -= salA[gm];
    return [gy, gm, gd];
  }

  function isJalaliLeap(jy) {
    const [gy, gm, gd] = j2g(jy, 12, 30);
    const [ry, rm, rd] = g2j(gy, gm, gd);
    return ry === jy && rm === 12 && rd === 30;
  }

  function jalaliMonthLength(jy, jm) {
    if (jm <= 6) return 31;
    if (jm <= 11) return 30;
    return isJalaliLeap(jy) ? 30 : 29;
  }

  function getJalaliParts(iso) {
    if (!iso) return null;
    const p = iso.slice(0, 10).split("-").map(Number);
    if (p.length !== 3 || p.some(isNaN)) return null;
    return g2j(p[0], p[1], p[2]);
  }

  function persianWeekdayIdx(gy, gm, gd) {
    return (new Date(gy, gm - 1, gd).getDay() + 1) % 7;
  }

  function getJalaliDateStr(iso) {
    if (!iso) return "";
    const p = iso.split("-").map(Number);
    if (p.length !== 3) return iso;
    const j = g2j(p[0], p[1], p[2]);
    return `${fa(j[0]).replace(/٬/g, "")}/${pad(j[1])}/${pad(j[2])}`;
  }

  function getJalaliMonthKey(iso) {
    if (!iso) return "";
    const p = iso.split("-").map(Number);
    const j = g2j(p[0], p[1], p[2]);
    return `${j[0]}-${pad(j[1])}`;
  }

  function getMonthOptions() {
    const list = [];
    const seen = new Set();
    for (let i = 0; i < 6; i++) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const k = getJalaliMonthKey(iso);
      if (!seen.has(k)) {
        seen.add(k);
        const [y, m] = k.split("-").map(Number);
        list.push({ key: k, label: `${JM[m - 1] || ""} ${fa(y).replace(/٬/g, "")}` });
      }
    }
    return list;
  }

  function toast(msg) {
    const t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t.style.display = "block";
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.style.display = "none"; }, 3500);
  }
  window.toast = toast;

  function filterList(list, tabKey, fields) {
    const q = (searchQuery[tabKey] || "").trim().toLowerCase();
    if (!q) return list;
    return list.filter(item => fields.some(f => String(item[f] || "").toLowerCase().includes(q)));
  }

  window.onSearch = function (tabKey, val) {
    searchQuery[tabKey] = val;
    renderMainOnly();
    const inp = $("search-" + tabKey);
    if (inp) {
      inp.focus();
      inp.setSelectionRange(val.length, val.length);
    }
  };

  function setGlobalLoading(active, msg) {
    const ov = $("loading-overlay");
    const txt = $("loading-text");
    if (!ov) return;
    if (active) {
      loadingCount++;
      if (txt && msg) txt.textContent = msg;
      document.body.classList.add("is-loading");
      ov.classList.add("active");
    } else {
      loadingCount = Math.max(0, loadingCount - 1);
      if (loadingCount === 0) {
        document.body.classList.remove("is-loading");
        ov.classList.remove("active");
      }
    }
  }

  // قفل خودکار صفحه هنگام ارسال تغییرات (POST/PUT/PATCH/DELETE) به سرور
  const _origApi = Store.api;
  Store.api = async function (method, endpoint, payload, opts) {
    const isMutation = method && method.toUpperCase() !== "GET";
    if (isMutation) setGlobalLoading(true, "در حال ثبت تغییرات در سرور...");
    try {
      return await _origApi(method, endpoint, payload, opts);
    } finally {
      if (isMutation) setGlobalLoading(false);
    }
  };

  /* ------------------- منوی کشویی اختصاصی داخل اپ ------------------- */
  function closeAllCustomSelects() {
    if (activeSelectPortal) {
      activeSelectPortal.portal?.remove();
      activeSelectPortal.trigger?.classList.remove("open");
      activeSelectPortal = null;
    }
  }

  function getSelectLabel(sel) {
    if (!sel || !sel.options || !sel.options.length) return "انتخاب کنید...";
    const opt = sel.options[sel.selectedIndex >= 0 ? sel.selectedIndex : 0];
    return opt ? opt.textContent : "انتخاب کنید...";
  }

  function refreshSelect(selectOrId) {
    const sel = typeof selectOrId === "string" ? $(selectOrId) : selectOrId;
    if (!sel) return;
    const wrap = sel.nextElementSibling;
    if (!wrap || !wrap.classList.contains("csel-wrap")) {
      enhanceSelects(sel.parentElement || document);
      return;
    }
    const lbl = wrap.querySelector(".csel-trigger-label");
    if (lbl) lbl.textContent = getSelectLabel(sel);
  }

  function openCustomSelectPortal(sel, trigger) {
    const wasSame = activeSelectPortal && activeSelectPortal.sel === sel;
    closeAllCustomSelects();
    if (wasSame) return;

    const portal = document.createElement("div");
    portal.className = "csel-portal";
    const opts = Array.from(sel.options).map((o, idx) => ({
      value: o.value,
      label: o.textContent,
      disabled: o.disabled,
      selected: idx === sel.selectedIndex || o.value === sel.value
    }));
    const needsSearch = opts.length > 7;
    portal.innerHTML = `
      ${needsSearch ? `
        <div class="csel-search-box">
          ${icon("search")}
          <input type="text" placeholder="جستجو در گزینه‌ها...">
        </div>
      ` : ""}
      <div class="csel-list"></div>
    `;
    const listEl = portal.querySelector(".csel-list");

    const renderOpts = (q = "") => {
      const needle = q.trim().toLowerCase();
      const filtered = needle ? opts.filter(o => o.label.toLowerCase().includes(needle)) : opts;
      if (!filtered.length) {
        listEl.innerHTML = `<div class="csel-empty">موردی یافت نشد.</div>`;
        return;
      }
      listEl.innerHTML = filtered.map(o => `
        <button type="button" class="csel-option ${o.selected ? "active" : ""}" data-val="${esc(o.value)}" ${o.disabled ? "disabled" : ""}>
          <span>${esc(o.label)}</span>
          ${o.selected ? icon("check", "icon-neon") : ""}
        </button>
      `).join("");
      listEl.querySelectorAll(".csel-option").forEach(btn => {
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          sel.value = btn.getAttribute("data-val") ?? "";
          refreshSelect(sel);
          closeAllCustomSelects();
          sel.dispatchEvent(new Event("change", { bubbles: true }));
        });
      });
    };

    renderOpts("");
    document.body.appendChild(portal);
    trigger.classList.add("open");
    activeSelectPortal = { sel, trigger, portal };

    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(rect.width, 190), vw - 24);
    portal.style.width = `${width}px`;

    let left = rect.left;
    if (left + width > vw - 12) left = vw - width - 12;
    if (left < 12) left = 12;
    portal.style.left = `${left}px`;

    const portalH = Math.min(portal.offsetHeight || 280, 320);
    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    if (spaceBelow >= portalH || spaceBelow >= spaceAbove) {
      portal.style.top = `${Math.min(rect.bottom + 6, vh - portalH - 8)}px`;
    } else {
      portal.style.top = `${Math.max(12, rect.top - portalH - 6)}px`;
    }

    const activeItem = listEl.querySelector(".csel-option.active");
    if (activeItem) activeItem.scrollIntoView({ block: "nearest" });

    if (needsSearch) {
      const searchInp = portal.querySelector(".csel-search-box input");
      searchInp?.addEventListener("input", (e) => renderOpts(e.target.value));
      searchInp?.addEventListener("click", (e) => e.stopPropagation());
    }
  }

  function enhanceSelects(root = document) {
    if (!root) return;
    root.querySelectorAll("select:not(.csel-enhanced)").forEach(sel => {
      sel.classList.add("native-select-hidden", "csel-enhanced");
      sel.setAttribute("tabindex", "-1");
      sel.setAttribute("aria-hidden", "true");

      const wrap = document.createElement("div");
      wrap.className = "csel-wrap";
      if (sel.classList.contains("btn-sm")) wrap.classList.add("csel-sm");
      if (sel.style.width === "auto") wrap.classList.add("csel-inline");

      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "csel-trigger";
      if (sel.disabled) trigger.disabled = true;
      trigger.innerHTML = `<span class="csel-trigger-label">${esc(getSelectLabel(sel))}</span>${icon("chevron-down", "csel-chevron")}`;
      trigger.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openCustomSelectPortal(sel, trigger);
      });

      sel.addEventListener("change", () => refreshSelect(sel));
      wrap.appendChild(trigger);
      sel.insertAdjacentElement("afterend", wrap);
    });
  }

  async function loadData() {
    setGlobalLoading(true, "در حال همگام‌سازی اطلاعات...");
    try {
      const activeB = Store.getActiveBranch();
      const query = activeB !== "all" ? `?b=${encodeURIComponent(activeB)}` : "";

      const promises = [
        Store.api("GET", "/c/customers" + query).catch(() => []),
        Store.api("GET", "/c/sales" + query).catch(() => []),
        Store.api("GET", "/c/products" + query).catch(() => []),
        Store.api("GET", "/c/teachers" + query).catch(() => []),
        Store.api("GET", "/c/classes" + query).catch(() => []),
        Store.api("GET", "/c/students" + query).catch(() => []),
        Store.api("GET", "/c/payments" + query).catch(() => []),
        Store.api("GET", "/c/attendance" + query).catch(() => []),
        Store.api("GET", "/c/settlements" + query).catch(() => [])
      ];
      if (currentUser && currentUser.role === "manager") {
        promises.push(Store.api("GET", "/users").catch(() => []));
      }

      const results = await Promise.all(promises);
      cache.customers = results[0] || [];
      cache.sales = results[1] || [];
      cache.products = results[2] || [];
      cache.teachers = results[3] || [];
      cache.classes = results[4] || [];
      cache.students = results[5] || [];
      cache.payments = results[6] || [];
      cache.attendance = results[7] || [];
      cache.settlements = results[8] || [];
      if (results[9]) cache.users = results[9];

      render();
    } catch (err) {
      toast("خطا در دریافت اطلاعات از سرور");
    } finally {
      setGlobalLoading(false);
    }
  }

  function canAccess(perm) {
    if (!currentUser) return false;
    if (currentUser.role === "manager") return true;
    if (currentUser.permissions && currentUser.permissions.includes("all")) return true;
    return Array.isArray(currentUser.permissions) && currentUser.permissions.includes(perm);
  }

  // کنترل نوار همبرگری و منوی بازشو شعبه
  window.openDrawer = function () {
    $("app-drawer")?.classList.add("open");
    $("drawer-backdrop")?.classList.add("open");
  };

  window.closeDrawer = function () {
    $("app-drawer")?.classList.remove("open");
    $("drawer-backdrop")?.classList.remove("open");
  };

  window.toggleBranchMenu = function (e) {
    e.stopPropagation();
    $("branch-menu")?.classList.toggle("open");
  };

  document.addEventListener("click", (e) => {
    const menu = $("branch-menu");
    if (menu && menu.classList.contains("open") && !e.target.closest(".branch-dropdown")) {
      menu.classList.remove("open");
    }
    if (activeSelectPortal && !e.target.closest(".csel-portal") && !e.target.closest(".csel-trigger")) {
      closeAllCustomSelects();
    }
  });

  window.addEventListener("resize", closeAllCustomSelects);
  window.addEventListener("scroll", (e) => {
    if (activeSelectPortal && !e.target?.closest?.(".csel-portal")) {
      closeAllCustomSelects();
    }
  }, true);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAllCustomSelects();
      closeDrawer();
      closeModal();
      $("branch-menu")?.classList.remove("open");
    }
  });

  window.setTab = function (tab) {
    currentTab = tab;
    closeDrawer();
    render();
  };

  window.switchBranch = function (branchKey) {
    if (currentUser.role !== "manager" && currentUser.branch !== "all" && currentUser.branch !== branchKey) {
      toast("دسترسی شما محدود به شعبه خودتان است.");
      return;
    }
    $("branch-menu")?.classList.remove("open");
    Store.setActiveBranch(branchKey);
    loadData();
  };

  // وضعیت نسخه دسکتاپ و موبایل (فقط در صفحه ورود)
  window.installPC = function () {
    toast("نسخه اختصاصی دسکتاپ آوای پارسیان هم‌اکنون فعال و متصل است.");
  };

  window.installMobile = function () {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then((choice) => {
        if (choice.outcome === "accepted") toast("اپلیکیشن روی گوشی نصب شد.");
        deferredPrompt = null;
      });
    } else {
      $("modal-container").innerHTML = `
        <div class="modal-overlay" onclick="closeModal()">
          <div class="modal-content" onclick="event.stopPropagation()">
            <div class="modal-header">
              <h3>${icon("smartphone", "icon-neon")} نصب اپلیکیشن روی موبایل</h3>
              <button class="icon-btn" onclick="closeModal()">${icon("x")}</button>
            </div>
            <div style="font-size:13px; line-height:1.9; color:var(--text-muted);">
              <p><b style="color:var(--text);">در گوشی اندروید (Chrome):</b> از منوی سه‌نقطه بالا گزینه <b>Install App</b> یا <b>افزودن به صفحه اصلی</b> را انتخاب کنید.</p>
              <p style="margin-top:8px;"><b style="color:var(--text);">در آیفون (Safari):</b> دکمه <b>Share</b> پایین صفحه را بزنید و گزینه <b>Add to Home Screen</b> را انتخاب کنید.</p>
            </div>
            <div style="margin-top:16px;">
              <button class="btn btn-primary" style="width:100%;" onclick="closeModal()">متوجه شدم</button>
            </div>
          </div>
        </div>
      `;
    }
  };

  window.closeModal = function () {
    closeAllCustomSelects();
    $("modal-container").innerHTML = "";
  };

  window.doLogout = async function () {
    closeAllCustomSelects();
    closeDrawer();
    await Store.logout();
    currentUser = null;
    attState = { tid: "", cid: "", year: 0, month: 0, date: "" };
    cache = { customers: [], sales: [], products: [], teachers: [], classes: [], students: [], payments: [], attendance: [], settlements: [], users: [] };
    renderAuth();
  };

  window.toggleTheme = function () {
    const curr = document.documentElement.getAttribute("data-theme") || "light";
    const next = curr === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("avaye_theme", next);
    renderHeader();
  };

  /* ------------------- رندر هدر شیشه‌ای ------------------- */
  function renderHeader() {
    const header = $("app-header");
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const themeIcon = isDark ? icon("sun") : icon("moon");

    if (!currentUser) {
      header.innerHTML = `
        <div class="header-bar">
          <div class="header-right">
            <div class="brand-mark">${icon("music", "icon-neon")}</div>
            <div class="brand-meta">
              <div class="brand-title">${esc(settings.academyName || "گالری و آموزشگاه موسیقی امیری")}</div>
              <div class="brand-sub">سامانه مدیریت یکپارچه شعبات · amirimusic.ir</div>
            </div>
          </div>
          <div class="header-left">
            <button class="icon-btn" onclick="toggleTheme()" title="تغییر حالت شب و روز">${themeIcon}</button>
          </div>
        </div>
      `;
      return;
    }

    const currentBranchKey = Store.getActiveBranch();
    const branches = settings.branches || {};
    const branchKeys = Object.keys(branches);
    const branchTitle = currentBranchKey === "all" ? "همه شعبات" : (branches[currentBranchKey] ? branches[currentBranchKey].name : currentBranchKey);

    header.innerHTML = `
      <div class="header-bar">
        <div class="header-right">
          <button class="hamburger-btn" onclick="openDrawer()" title="منوی بخش‌ها">${icon("menu")}</button>
          <div class="brand-mark">${icon("music", "icon-neon")}</div>
          <div class="brand-meta">
            <div class="brand-title">${esc(settings.shortName || "موسیقی امیری")}</div>
            <div class="brand-sub">${esc(currentUser.name)} · ${esc(branchTitle)}</div>
          </div>
        </div>

        <div class="header-left">
          ${currentUser.role === "manager" ? `
            <div class="branch-dropdown">
              <button class="branch-trigger" onclick="toggleBranchMenu(event)">
                ${icon("building-2", "icon-neon")}
                <span class="branch-label">${esc(branchTitle)}</span>
                ${icon("chevron-down")}
              </button>
              <div class="branch-menu" id="branch-menu">
                <button class="branch-option ${currentBranchKey === "all" ? "active" : ""}" onclick="switchBranch('all')">
                  <span>همه شعبات (تجمیعی)</span>
                  ${currentBranchKey === "all" ? icon("check", "icon-neon") : ""}
                </button>
                ${branchKeys.map(k => `
                  <button class="branch-option ${currentBranchKey === k ? "active" : ""}" onclick="switchBranch('${k}')">
                    <span>${esc(branches[k].name)}</span>
                    ${currentBranchKey === k ? icon("check", "icon-neon") : ""}
                  </button>
                `).join("")}
              </div>
            </div>
          ` : `
            <span class="badge-tag sky">${icon("map-pin")} ${esc(branchTitle)}</span>
          `}

          <button class="icon-btn" onclick="toggleTheme()" title="حالت شب و روز">${themeIcon}</button>
          <button class="icon-btn" onclick="openBackupModal()" title="مدیریت دیتابیس">${icon("database")}</button>
          <button class="icon-btn danger" onclick="doLogout()" title="خروج از حساب">${icon("log-out")}</button>
        </div>
      </div>
    `;
  }

  /* ------------------- رندر منوی کشویی همبرگری ------------------- */
  function renderDrawer() {
    const drawer = $("app-drawer");
    if (!drawer) return;
    if (!currentUser) {
      drawer.innerHTML = "";
      return;
    }

    const adminUsersCount = cache.users.filter(u => u.role === "admin" || u.role === "manager").length;
    let groups = [];
    if (currentUser.role === "manager") {
      groups = [
        { id: "overview", icon: "layout-dashboard", title: "داشبورد مدیریت", items: [{ id: "dash", icon: "layout-dashboard", title: "داشبورد مدیریت" }] },
        {
          id: "academy",
          icon: "graduation-cap",
          title: "آموزشگاه موسیقی",
          items: [
            { id: "students", icon: "graduation-cap", title: "هنرجویان", count: cache.students.length },
            { id: "classes", icon: "book-open", title: "کلاس‌ها و دوره‌ها", count: cache.classes.length },
            { id: "teachers", icon: "award", title: "اساتید آموزشگاه", count: cache.teachers.length },
            { id: "attendance", icon: "check-square", title: "حضور و غیاب" }
          ]
        },
        {
          id: "gallery",
          icon: "shopping-bag",
          title: "فروشگاه و گالری ساز",
          items: [
            { id: "sales", icon: "shopping-bag", title: "فروشگاه و فاکتورها", count: cache.sales.length },
            { id: "products", icon: "package", title: "انبار و موجودی سازها", count: cache.products.length },
            { id: "crm", icon: "users", title: "مشتریان و پیگیری", count: cache.customers.length }
          ]
        },
        {
          id: "finance_grp",
          icon: "wallet",
          title: "مالی و تنظیمات",
          items: [
            { id: "finance", icon: "wallet", title: "شهریه و تسویه اساتید" },
            { id: "users", icon: "shield-check", title: "مدیریت ادمین‌ها", count: adminUsersCount },
            { id: "settings", icon: "settings", title: "تنظیمات مجموعه" },
            { id: "profile", icon: "user", title: "تنظیمات شخصی" }
          ]
        }
      ];
    } else if (currentUser.role === "admin") {
      const overview = [{ id: "dash", icon: "layout-dashboard", title: "داشبورد شعبه" }];
      const acad = [];
      const shop = [];
      if (canAccess("students")) acad.push({ id: "students", icon: "graduation-cap", title: "هنرجویان", count: cache.students.length });
      if (canAccess("classes")) acad.push({ id: "classes", icon: "book-open", title: "کلاس‌ها", count: cache.classes.length });
      if (canAccess("teachers")) acad.push({ id: "teachers", icon: "award", title: "اساتید", count: cache.teachers.length });
      if (canAccess("attendance")) acad.push({ id: "attendance", icon: "check-square", title: "حضور و غیاب" });
      if (canAccess("sales")) {
        shop.push({ id: "sales", icon: "shopping-bag", title: "فروشگاه ساز", count: cache.sales.length });
        shop.push({ id: "products", icon: "package", title: "انبار سازها", count: cache.products.length });
      }
      if (canAccess("crm")) shop.push({ id: "crm", icon: "users", title: "مشتریان و CRM", count: cache.customers.length });

      groups.push({ id: "overview", icon: "layout-dashboard", title: "داشبورد شعبه", items: overview });
      if (acad.length) groups.push({ id: "academy", icon: "graduation-cap", title: "آموزشگاه موسیقی", items: acad });
      if (shop.length) groups.push({ id: "gallery", icon: "shopping-bag", title: "فروشگاه ساز", items: shop });
      if (canAccess("finance") || canAccess("settlement")) {
        groups.push({ id: "finance_grp", icon: "wallet", title: "امور مالی و تسویه", items: [{ id: "finance", icon: "wallet", title: "شهریه و تسویه" }] });
      }
      groups.push({ id: "account_grp", icon: "user", title: "تنظیمات شخصی", items: [{ id: "profile", icon: "user", title: "تنظیمات شخصی" }] });
    } else if (currentUser.role === "teacher") {
      groups = [{
        id: "teacher_grp",
        icon: "award",
        title: "پنل مدرس",
        items: [
          { id: "t_classes", icon: "book-open", title: "کلاس‌های من", count: cache.classes.length },
          { id: "t_students", icon: "graduation-cap", title: "هنرجویان من", count: cache.students.length },
          { id: "t_attendance", icon: "check-square", title: "ثبت حضور و غیاب" },
          { id: "t_settle", icon: "wallet", title: "کارکرد و تسویه من" },
          { id: "profile", icon: "user", title: "تنظیمات شخصی" }
        ]
      }];
    } else if (currentUser.role === "student") {
      groups = [{
        id: "student_grp",
        icon: "graduation-cap",
        title: "پورتال هنرجو",
        items: [
          { id: "s_classes", icon: "book-open", title: "کلاس‌های من" },
          { id: "s_attendance", icon: "check-square", title: "گزارش حضور و غیاب" },
          { id: "s_payments", icon: "credit-card", title: "سوابق شهریه" },
          { id: "s_profile", icon: "user", title: "پرونده شخصی" },
          { id: "profile", icon: "settings", title: "تنظیمات شخصی" }
        ]
      }];
    }

    const flat = groups.flatMap(g => g.items);
    if (!flat.some(i => i.id === currentTab)) {
      currentTab = flat[0] ? flat[0].id : "dash";
    }

    // باز نگه داشتن گروهی که تب فعلی داخل آن است
    groups.forEach(g => {
      if (g.items.some(i => i.id === currentTab) && openDrawerGroups[g.id] === undefined) {
        openDrawerGroups[g.id] = true;
      }
    });

    const roleLabel = { manager: "مدیر کل", admin: "ادمین شعبه", teacher: "مدرس", student: "هنرجو" }[currentUser.role] || currentUser.role;

    drawer.innerHTML = `
      <div class="drawer-head">
        <div style="display:flex; align-items:center; gap:8px; font-weight:800;">
          ${icon("music", "icon-neon")}
          <span>منوی سامانه</span>
        </div>
        <button class="icon-btn" onclick="closeDrawer()" title="بستن">${icon("x")}</button>
      </div>

      <div class="drawer-user-card" onclick="setTab('profile')" title="تنظیمات شخصی">
        <div class="stat-icon sky" style="width:38px; height:38px;">${icon("user")}</div>
        <div style="min-width:0; flex:1;">
          <div style="font-size:13px; font-weight:800;">${esc(currentUser.name)}</div>
          <div style="font-size:11px; color:var(--accent); font-weight:700;">${roleLabel} · تنظیمات شخصی</div>
        </div>
      </div>

      ${groups.map(g => {
        if (g.items.length === 1) {
          const it = g.items[0];
          const isActive = it.id === currentTab;
          return `
            <button class="drawer-category-btn ${isActive ? "open" : ""}" onclick="setTab('${it.id}')">
              <span class="cat-left">
                ${icon(g.icon, isActive ? "icon-neon" : "")}
                <span>${esc(g.title)}</span>
              </span>
            </button>
          `;
        }
        const isOpen = !!openDrawerGroups[g.id];
        return `
          <div class="drawer-group">
            <button class="drawer-category-btn ${isOpen ? "open" : ""}" onclick="toggleDrawerGroup('${g.id}')">
              <span class="cat-left">
                ${icon(g.icon, isOpen ? "icon-neon" : "")}
                <span>${esc(g.title)}</span>
              </span>
              ${icon("chevron-down", "cat-chevron")}
            </button>
            <div class="drawer-subitems ${isOpen ? "open" : ""}" id="dsub-${g.id}">
              ${g.items.map(it => `
                <button class="nav-item ${it.id === currentTab ? "active" : ""}" onclick="setTab('${it.id}')">
                  ${icon(it.icon)}
                  <span>${esc(it.title)}</span>
                  ${it.count !== undefined ? `<span class="nav-badge">${fa(it.count)}</span>` : ""}
                </button>
              `).join("")}
            </div>
          </div>
        `;
      }).join("")}

      <div class="version-pill">
        <span>نسخه نرم‌افزار</span>
        <b dir="ltr">${APP_VERSION}</b>
      </div>
    `;
  }

  window.toggleDrawerGroup = function (id) {
    openDrawerGroups[id] = !openDrawerGroups[id];
    renderDrawer();
  };

  /* ------------------- صفحه ورود (دارای دو دکمه نصب پیسی و موبایل) ------------------- */
  function renderAuth() {
    renderHeader();
    renderDrawer();
    $("app-main").innerHTML = `
      <div style="max-width:500px; margin:22px auto; width:100%;">
        <div class="install-grid">
          <div class="install-card pc" onclick="installPC()">
            <div class="install-left">
              <div class="install-icon-box">${icon("monitor", "lucide-lg")}</div>
              <div>
                <div class="install-title">نسخه اختصاصی کامپیوتر</div>
                <div class="install-sub">فعال و متصل به amirimusic.ir</div>
              </div>
            </div>
            ${icon("check-circle", "icon-neon")}
          </div>

          <div class="install-card mobile" onclick="installMobile()">
            <div class="install-left">
              <div class="install-icon-box">${icon("smartphone", "lucide-lg")}</div>
              <div>
                <div class="install-title">نصب نسخه موبایل</div>
                <div class="install-sub">اندروید و آیفون (اپ مستقل)</div>
              </div>
            </div>
            ${icon("download")}
          </div>
        </div>

        <div class="glass-card" style="padding:26px;">
          <div style="text-align:center; margin-bottom:20px;">
            <div class="brand-mark" style="width:54px; height:54px; margin:0 auto 12px;">
              ${icon("music", "lucide-lg icon-neon")}
            </div>
            <h1 style="font-size:18px; font-weight:800;">${esc(settings.academyName || "گالری و آموزشگاه موسیقی امیری")}</h1>
            <p style="font-size:12.5px; color:var(--text-muted); margin-top:4px;">شعبات گنبدکاووس و مینودشت</p>
          </div>

          <div class="form-group" style="margin-bottom:12px;">
            <label>نام کاربری</label>
            <input id="login-user" type="text" dir="ltr" placeholder="username" autocomplete="username">
          </div>

          <div class="form-group" style="margin-bottom:18px;">
            <label>رمز عبور</label>
            <input id="login-pass" type="password" dir="ltr" placeholder="••••••••" autocomplete="current-password">
          </div>

          <button class="btn btn-primary" style="width:100%; padding:11px;" onclick="handleLogin()">
            ${icon("lock")}
            <span>ورود به پنل مدیریت</span>
          </button>

          <div style="margin-top:18px; padding-top:14px; border-top:1px solid var(--glass-border-subtle); text-align:center; font-size:12px; color:var(--text-muted); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <span><a href="https://amirimusic.ir" target="_blank" style="color:var(--accent); text-decoration:none; font-weight:700;">amirimusic.ir</a> · ۰۹۳۹۱۲۳۰۹۷۷</span>
            <span class="badge-tag sky" dir="ltr">${APP_VERSION}</span>
          </div>
        </div>
      </div>
    `;
    $("login-pass")?.addEventListener("keydown", (e) => { if (e.key === "Enter") handleLogin(); });
  }

  window.handleLogin = async function () {
    const u = $("login-user").value.trim();
    const p = $("login-pass").value;
    if (!u || !p) return toast("نام کاربری و رمز عبور را وارد کنید.");
    setGlobalLoading(true, "در حال احراز هویت...");
    try {
      const res = await Store.login(u, p);
      if (res.ok) {
        currentUser = res.user;
        settings = Store.getSettings();
        toast(`خوش آمدید، ${currentUser.name}`);
        await loadData();
      } else {
        toast(res.error || "ورود ناموفق بود.");
      }
    } finally {
      setGlobalLoading(false);
    }
  };

  function renderMainOnly() {
    closeAllCustomSelects();
    const main = $("app-main");
    if (currentTab === "dash") renderDashboard(main);
    else if (currentTab === "students") renderStudents(main);
    else if (currentTab === "classes") renderClasses(main);
    else if (currentTab === "teachers") renderTeachers(main);
    else if (currentTab === "attendance") renderAttendance(main);
    else if (currentTab === "sales") renderSales(main);
    else if (currentTab === "products") renderProducts(main);
    else if (currentTab === "crm") renderCRM(main);
    else if (currentTab === "finance") renderFinance(main);
    else if (currentTab === "users") renderUsers(main);
    else if (currentTab === "settings") renderSettings(main);
    else if (currentTab === "profile") renderProfile(main);
    else if (currentTab === "t_classes") renderTeacherClasses(main);
    else if (currentTab === "t_students") renderTeacherStudents(main);
    else if (currentTab === "t_attendance") renderAttendance(main);
    else if (currentTab === "t_settle") renderFinance(main);
    else if (currentTab === "s_classes") renderStudentClasses(main);
    else if (currentTab === "s_attendance") renderStudentAttendance(main);
    else if (currentTab === "s_payments") renderStudentPayments(main);
    else if (currentTab === "s_profile") renderStudentProfile(main);
    enhanceSelects(main);
  }

  function render() {
    if (!currentUser) return renderAuth();
    renderHeader();
    renderDrawer();
    renderMainOnly();
  }

  /* ------------------- ۱. داشبورد ------------------- */
  function renderDashboard(container) {
    const totalSales = cache.sales.reduce((s, x) => s + (+x.total || 0), 0);
    const totalTuition = cache.payments.reduce((s, x) => s + (+x.amount || 0), 0);
    const presentToday = cache.attendance.filter(a => a.date === todayIso() && a.status === "حاضر").length;

    container.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon sky">${icon("trending-up", "lucide-lg icon-neon")}</div>
          <div>
            <div class="stat-label">مجموع درآمد (فروش + شهریه)</div>
            <div class="stat-value">${fa(totalSales + totalTuition)} <span style="font-size:11px; font-weight:400;">تومان</span></div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon indigo">${icon("graduation-cap", "lucide-lg")}</div>
          <div>
            <div class="stat-label">هنرجویان فعال</div>
            <div class="stat-value">${fa(cache.students.length)} نفر</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon amber">${icon("shopping-bag", "lucide-lg")}</div>
          <div>
            <div class="stat-label">فروش گالری ساز</div>
            <div class="stat-value">${fa(totalSales)} <span style="font-size:11px; font-weight:400;">تومان</span></div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon emerald">${icon("check-circle", "lucide-lg")}</div>
          <div>
            <div class="stat-label">حضور امروز</div>
            <div class="stat-value">${fa(presentToday)} نفر</div>
          </div>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(310px, 1fr)); gap:16px;">
        <div class="glass-card">
          <div class="card-header">
            <div class="card-title">${icon("building-2")} گزارش عملکرد شعبات</div>
          </div>
          <div class="table-wrapper">
            <table>
              <thead>
                <tr><th>شعبه</th><th>هنرجویان</th><th>کلاس‌ها</th><th>فروش ساز</th><th>شهریه</th></tr>
              </thead>
              <tbody>
                ${["gonbad", "minudasht"].map(b => {
                  const bName = b === "gonbad" ? "گنبدکاووس" : "مینودشت";
                  const stu = cache.students.filter(s => s.branchKey === b || s.branch === bName).length;
                  const cls = cache.classes.filter(k => k.branchKey === b || k.branch === bName).length;
                  const sal = cache.sales.filter(s => s.branchKey === b || s.branch === bName).reduce((t, x) => t + (+x.total || 0), 0);
                  const tui = cache.payments.filter(p => p.branchKey === b || p.branch === bName).reduce((t, x) => t + (+x.amount || 0), 0);
                  return `<tr><td><b>${esc(bName)}</b></td><td>${fa(stu)}</td><td>${fa(cls)}</td><td>${fa(sal)} تومان</td><td>${fa(tui)} تومان</td></tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="glass-card">
          <div class="card-header">
            <div class="card-title">${icon("package")} کالاهای موجود در گالری</div>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${cache.products.slice(0, 5).map(p => `
              <div style="display:flex; justify-content:space-between; align-items:center; background:var(--glass-bg-subtle); border:1px solid var(--glass-border-subtle); padding:9px 12px; border-radius:var(--radius-md);">
                <span style="font-size:12.5px; font-weight:700;">${esc(p.name)}</span>
                <span class="badge-tag sky">${fa(p.sellPrice)} تومان</span>
              </div>
            `).join("") || `<div style="color:var(--text-muted); font-size:13px;">محصولی ثبت نشده است.</div>`}
          </div>
        </div>
      </div>
    `;
  }

  /* ------------------- ۲. هنرجویان (جدول بالا + نوار بازشو ثبت‌نام در پایین) ------------------- */
  /* ------------------- ۲. هنرجویان (متصل به جداول آموزشگاه سایت) ------------------- */
  function renderStudents(container) {
    const classes = cache.classes;
    const list = filterList(cache.students, "students", ["name", "phone", "nid", "code", "branch", "slotLabel"]);
    const curMonth = getJalaliMonthKey(todayIso());
    const statusBadge = (s) => {
      if (s.status === "pre") return `<span class="badge-tag amber">پیش‌ثبت‌نام</span>`;
      if (s.status === "manual") return `<span class="badge-tag indigo">رزرو دستی</span>`;
      return `<span class="badge-tag sky">${esc(s.code || "قطعی")}</span>`;
    };

    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header">
          <div class="card-title">${icon("graduation-cap")} فهرست هنرجویان (${fa(list.length)})</div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <button class="btn btn-sm btn-glass" onclick="openExcelImportModal('students')">${icon("upload")} ورود از اکسل</button>
            <div class="search-bar">
              ${icon("search")}
              <input id="search-students" placeholder="جستجوی نام، کد هنرجویی، تلفن یا کد ملی..." value="${esc(searchQuery.students || "")}" oninput="onSearch('students', this.value)">
            </div>
          </div>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr><th>نام هنرجو</th><th>کد / وضعیت</th><th>شماره تماس</th><th>کلاس و ساعت</th><th>شهریه</th><th>وضعیت این ماه</th><th>شعبه</th><th>عملیات</th></tr>
            </thead>
            <tbody>
              ${list.length ? list.map(s => {
                const cls = classes.find(k => k.id === s.cid) || {};
                const payRec = cache.payments.find(p => p.sid === s.id && p.month === curMonth);
                return `
                  <tr>
                    <td><b>${esc(s.name)}</b></td>
                    <td>${statusBadge(s)}</td>
                    <td dir="ltr">${esc(s.phone || "-")}</td>
                    <td>
                      <div>${esc(cls.name || "-")}</div>
                      ${s.slotLabel ? `<div style="font-size:11px; color:var(--accent);">${esc(s.slotLabel)}</div>` : ""}
                    </td>
                    <td>${fa(s.fee)} تومان</td>
                    <td>
                      ${payRec
                        ? `<span class="badge-tag emerald">${icon("check")} پرداخت شده</span> <button class="btn btn-sm btn-glass" onclick="deleteDoc('payments',${jsStr(payRec.id)})" title="لغو پرداخت">${icon("x")}</button>`
                        : `<button class="btn btn-sm btn-primary" onclick="quickPayTuition(${jsStr(s.id)}, ${+s.fee || 0})">ثبت شهریه</button>`}
                    </td>
                    <td>${esc(s.branch || "-")}</td>
                    <td style="white-space:nowrap;">
                      <button class="btn btn-sm btn-glass" onclick="openEditStudent(${jsStr(s.id)})" title="ویرایش">${icon("edit-3")}</button>
                      <button class="btn btn-sm btn-rose" onclick="deleteDoc('students', ${jsStr(s.id)})" title="حذف">${icon("trash-2")}</button>
                    </td>
                  </tr>
                `;
              }).join("") : `<tr><td colspan="8" style="text-align:center; padding:24px; color:var(--text-muted);">هنرجویی یافت نشد.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <details class="glass-accordion">
        <summary>
          <span class="acc-title">${icon("plus")} ثبت‌نام هنرجوی جدید</span>
          ${icon("chevron-down", "acc-chevron")}
        </summary>
        <div class="accordion-body">
          <div class="form-grid">
            <div class="form-group"><label>نام و نام خانوادگی *</label><input id="st-name" placeholder="مثلاً: آرین کاظمی"></div>
            <div class="form-group"><label>شماره تماس</label><input id="st-phone" type="tel" dir="ltr" placeholder="0911..."></div>
            <div class="form-group">
              <label>کلاس آموزشی *</label>
              <select id="st-class" onchange="autoFillClassFee(this.value); loadSlotOptions('st-slot', this.value, '')">
                <option value="">-- انتخاب کلاس --</option>
                ${classes.map(k => `<option value="${esc(k.id)}" data-fee="${k.fee || 2000000}">${esc(k.name)} (${esc(k.branch || "")})</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label>روز و ساعت کلاس (اختیاری)</label>
              <select id="st-slot"><option value="">بدون رزرو ساعت</option></select>
            </div>
            <div class="form-group"><label>شهریه ماهانه (تومان) *</label><input id="st-fee" type="number" placeholder="۲۰۰۰۰۰۰"></div>
            <div class="form-group">
              <label>وضعیت ثبت‌نام</label>
              <select id="st-status"><option value="paid">ثبت‌نام قطعی</option><option value="pre">پیش‌ثبت‌نام</option></select>
            </div>
            <div class="form-group"><label>کد ملی</label><input id="st-nid" type="tel" dir="ltr" placeholder="۱۰ رقم"></div>
            <div class="form-group"><label>نام پدر</label><input id="st-father" placeholder="نام پدر"></div>
            <div class="form-group"><label>تاریخ تولد (شمسی)</label><input id="st-birth" placeholder="1385/04/12"></div>
            <div class="form-group"><label>موبایل ولی</label><input id="st-pphone" type="tel" dir="ltr" placeholder="0911..."></div>
            <div class="form-group"><label>آدرس / توضیحات</label><input id="st-addr" placeholder="نشانی یا یادداشت"></div>
          </div>
          <button class="btn btn-primary" onclick="addStudent()">${icon("check")} ثبت پرونده هنرجو</button>
        </div>
      </details>
    `;
  }

  window.loadSlotOptions = async function (selectId, cid, currentKey) {
    const sel = $(selectId);
    if (!sel) return;
    if (!cid || !Store.isServer()) {
      sel.innerHTML = `<option value="">بدون رزرو ساعت</option>`;
      refreshSelect(sel);
      return;
    }
    try {
      const slots = await Store.api("GET", `/slots?cid=${encodeURIComponent(cid)}`);
      let opts = `<option value="">بدون رزرو ساعت</option>`;
      (slots || []).forEach(sl => {
        const isCur = currentKey && sl.key === currentKey;
        if (!sl.busy || isCur) {
          opts += `<option value="${esc(sl.key)}" ${isCur ? "selected" : ""}>${esc(sl.label)}${isCur ? " (ساعت فعلی)" : ""}</option>`;
        }
      });
      sel.innerHTML = opts;
      refreshSelect(sel);
    } catch {
      sel.innerHTML = `<option value="">بدون رزرو ساعت</option>`;
      refreshSelect(sel);
    }
  };

  window.autoFillClassFee = function (cid) {
    const sel = $("st-class");
    const opt = sel?.options[sel.selectedIndex];
    if (opt && opt.dataset.fee) $("st-fee").value = opt.dataset.fee;
  };

  window.addStudent = async function () {
    const name = $("st-name").value.trim();
    const phone = $("st-phone").value.trim();
    const cid = $("st-class").value;
    const fee = +$("st-fee").value || 0;
    if (!name || !cid) return toast("نام هنرجو و کلاس الزامی است.");
    const cls = cache.classes.find(k => k.id === cid) || {};
    const branchKey = cls.branchKey || (Store.getActiveBranch() === "all" ? "gonbad" : Store.getActiveBranch());
    await Store.api("POST", "/c/students", {
      name, phone, cid, fee,
      status: $("st-status")?.value || "paid",
      slotKey: $("st-slot")?.value || "",
      nid: $("st-nid").value.trim(),
      father: $("st-father").value.trim(),
      birth: $("st-birth").value.trim(),
      parentPhone: $("st-pphone")?.value.trim() || "",
      address: $("st-addr").value.trim(),
      branchKey,
      branch: branchKey === "minudasht" ? "مینودشت" : "گنبدکاووس"
    });
    toast("هنرجو با موفقیت در سایت و اپ ثبت شد.");
    loadData();
  };

  window.openEditStudent = function (id) {
    const s = cache.students.find(x => x.id === id);
    if (!s) return;
    const curSlotKey = (s.slot && s.slotDay !== null && s.slotDay !== undefined && s.slotDay !== "") ? `${s.slotDay}@${s.slot}` : "";
    $("modal-container").innerHTML = `
      <div class="modal-overlay" onclick="closeModal()">
        <div class="modal-content" onclick="event.stopPropagation()">
          <div class="modal-header">
            <h3>${icon("edit-3", "icon-neon")} ویرایش هنرجو: ${esc(s.name)}</h3>
            <button class="icon-btn" onclick="closeModal()">${icon("x")}</button>
          </div>
          <div class="form-grid">
            <div class="form-group"><label>نام و نام خانوادگی</label><input id="es-name" value="${esc(s.name)}"></div>
            <div class="form-group"><label>شماره تماس</label><input id="es-phone" dir="ltr" value="${esc(s.phone || "")}"></div>
            <div class="form-group">
              <label>کلاس</label>
              <select id="es-cid" onchange="loadSlotOptions('es-slot', this.value, '')">
                ${cache.classes.map(k => `<option value="${esc(k.id)}" ${s.cid === k.id ? "selected" : ""}>${esc(k.name)} (${esc(k.branch || "")})</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label>روز و ساعت کلاس</label>
              <select id="es-slot"><option value="${esc(curSlotKey)}">${s.slotLabel ? esc(s.slotLabel) : "بدون رزرو ساعت"}</option></select>
            </div>
            <div class="form-group"><label>شهریه (تومان)</label><input id="es-fee" type="number" value="${+s.fee || 0}"></div>
            ${s.source !== "manual" ? `
              <div class="form-group">
                <label>وضعیت</label>
                <select id="es-status">
                  <option value="paid" ${s.status === "paid" ? "selected" : ""}>قطعی</option>
                  <option value="pre" ${s.status === "pre" ? "selected" : ""}>پیش‌ثبت‌نام</option>
                </select>
              </div>
            ` : `<input type="hidden" id="es-status" value="manual">`}
            <div class="form-group"><label>نام پدر</label><input id="es-father" value="${esc(s.father || "")}"></div>
            <div class="form-group"><label>کد ملی</label><input id="es-nid" dir="ltr" value="${esc(s.nid || "")}"></div>
            <div class="form-group"><label>تاریخ تولد</label><input id="es-birth" value="${esc(s.birth || "")}"></div>
            <div class="form-group"><label>موبایل ولی</label><input id="es-pphone" dir="ltr" value="${esc(s.parentPhone || "")}"></div>
            <div class="form-group" style="grid-column:1/-1;"><label>آدرس / یادداشت</label><input id="es-addr" value="${esc(s.address || "")}"></div>
          </div>
          <button class="btn btn-primary" style="width:100%;" onclick="saveEditStudent(${jsStr(id)})">${icon("check")} ذخیره تغییرات</button>
        </div>
      </div>
    `;
    loadSlotOptions("es-slot", s.cid, curSlotKey);
  };

  window.saveEditStudent = async function (id) {
    const payload = {
      name: $("es-name").value.trim(),
      phone: $("es-phone").value.trim(),
      cid: $("es-cid").value,
      slotKey: $("es-slot") ? $("es-slot").value : "",
      fee: +$("es-fee").value || 0,
      father: $("es-father").value.trim(),
      nid: $("es-nid").value.trim(),
      birth: $("es-birth")?.value.trim() || "",
      parentPhone: $("es-pphone")?.value.trim() || "",
      address: $("es-addr")?.value.trim() || ""
    };
    const stVal = $("es-status")?.value;
    if (stVal && stVal !== "manual") payload.status = stVal;
    await Store.api("PATCH", `/c/students/${id}`, payload);
    closeModal();
    toast("اطلاعات هنرجو در سایت و اپ به‌روزرسانی شد.");
    loadData();
  };

  window.quickPayTuition = async function (sid, amount) {
    const stu = cache.students.find(s => s.id === sid) || {};
    const branchKey = stu.branchKey || (Store.getActiveBranch() === "all" ? "gonbad" : Store.getActiveBranch());
    await Store.api("POST", "/c/payments", {
      sid,
      month: getJalaliMonthKey(todayIso()),
      amount,
      date: todayIso(),
      method: "کارتخوان",
      branchKey,
      branch: branchKey === "minudasht" ? "مینودشت" : "گنبدکاووس"
    });
    toast("پرداخت شهریه این ماه ثبت شد.");
    loadData();
  };

  /* ------------------- ۳. کلاس‌ها (متصل به دوره‌های آموزشگاه سایت) ------------------- */
  function renderClasses(container) {
    const teachers = cache.teachers;
    const list = filterList(cache.classes, "classes", ["name", "inst", "dayLabel", "day", "branch"]);
    const activeB = Store.getActiveBranch();
    const defBranch = activeB === "minudasht" ? "minudasht" : "gonbad";

    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header">
          <div class="card-title">${icon("book-open")} کلاس‌ها و دوره‌های آموزشی (${fa(list.length)})</div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <button class="btn btn-sm btn-glass" onclick="openExcelImportModal('classes')">${icon("upload")} ورود از اکسل</button>
            <div class="search-bar">
              ${icon("search")}
              <input id="search-classes" placeholder="جستجوی نام کلاس یا ساز..." value="${esc(searchQuery.classes || "")}" oninput="onSearch('classes', this.value)">
            </div>
          </div>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr><th>نام کلاس</th><th>ساز / توضیح</th><th>استاد</th><th>روز و ساعت</th><th>هنرجو</th><th>شهریه</th><th>شعبه</th><th>عملیات</th></tr>
            </thead>
            <tbody>
              ${list.length ? list.map(k => {
                const t = teachers.find(x => x.id === k.tid) || {};
                const cnt = cache.students.filter(s => s.cid === k.id).length;
                return `
                  <tr>
                    <td>
                      <b>${esc(k.name)}</b>
                      ${k.open === false ? `<span class="badge-tag rose" style="margin-right:4px;">بسته</span>` : ""}
                    </td>
                    <td>${esc(k.inst || "-")}</td>
                    <td>${esc(t.name || "-")}</td>
                    <td>${esc(k.dayLabel || k.day || "")} · ${esc(k.timeLabel || k.time || "")}</td>
                    <td><span class="badge-tag sky">${fa(cnt)} نفر</span></td>
                    <td>${fa(k.fee)} تومان</td>
                    <td>${esc(k.branch || "-")}</td>
                    <td style="white-space:nowrap;">
                      <button class="btn btn-sm btn-glass" onclick="openEditClass(${jsStr(k.id)})" title="ویرایش">${icon("edit-3")}</button>
                      <button class="btn btn-sm btn-rose" onclick="deleteDoc('classes', ${jsStr(k.id)})" title="حذف">${icon("trash-2")}</button>
                    </td>
                  </tr>
                `;
              }).join("") : `<tr><td colspan="8" style="text-align:center; padding:24px; color:var(--text-muted);">کلاسی یافت نشد.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <details class="glass-accordion">
        <summary>
          <span class="acc-title">${icon("plus")} تعریف کلاس آموزشی جدید</span>
          ${icon("chevron-down", "acc-chevron")}
        </summary>
        <div class="accordion-body">
          <datalist id="ac-inst-list">${(settings.instruments || []).map(i => `<option value="${esc(i)}">`).join("")}</datalist>
          <div class="form-grid">
            <div class="form-group"><label>عنوان کلاس در سایت و اپ *</label><input id="cls-name" placeholder="مثلاً: دوره گیتار — آقای بشارتلو"></div>
            <div class="form-group"><label>ساز / عنوان کوتاه کارت</label><input id="cls-inst" list="ac-inst-list" placeholder="مثلاً: گیتار ( 4 جلسه ای )"></div>
            <div class="form-group">
              <label>استاد مدرس *</label>
              <select id="cls-teacher">${teachers.map(t => `<option value="${esc(t.id)}">${esc(t.name)} (${esc(t.branch || "")})</option>`).join("")}</select>
            </div>
            <div class="form-group">
              <label>شعبه</label>
              <select id="cls-branch">
                <option value="gonbad" ${defBranch === "gonbad" ? "selected" : ""}>گنبدکاووس</option>
                <option value="minudasht" ${defBranch === "minudasht" ? "selected" : ""}>مینودشت</option>
              </select>
            </div>
            <div class="form-group">
              <label>روز برگزاری</label>
              <select id="cls-day">${DAYS.map(d => `<option value="${esc(d)}">${esc(d)}</option>`).join("")}</select>
            </div>
            <div class="form-group"><label>از ساعت</label><input id="cls-time" type="time" value="16:00"></div>
            <div class="form-group"><label>تا ساعت</label><input id="cls-timeto" type="time" value="21:00"></div>
            <div class="form-group"><label>تعداد جلسات</label><input id="cls-sessions" value="4" placeholder="مثلاً 4"></div>
            <div class="form-group"><label>شهریه ماهانه (تومان)</label><input id="cls-fee" type="number" value="2500000"></div>
          </div>
          <button class="btn btn-primary" onclick="addClass()">${icon("check")} ثبت کلاس جدید در سایت و اپ</button>
        </div>
      </details>
    `;
  }

  window.addClass = async function () {
    const name = $("cls-name").value.trim();
    const tid = $("cls-teacher").value;
    if (!name || !tid) return toast("عنوان کلاس و استاد الزامی است.");
    const branchKey = $("cls-branch")?.value || (Store.getActiveBranch() === "minudasht" ? "minudasht" : "gonbad");
    await Store.api("POST", "/c/classes", {
      name,
      inst: $("cls-inst").value.trim() || name,
      tid,
      day: $("cls-day").value,
      time: $("cls-time").value,
      timeTo: $("cls-timeto")?.value || "21:00",
      sessions: $("cls-sessions")?.value.trim() || "4",
      fee: +$("cls-fee").value || 0,
      branchKey,
      branch: branchKey === "minudasht" ? "مینودشت" : "گنبدکاووس"
    });
    toast("کلاس جدید در سایت و اپ ایجاد شد.");
    loadData();
  };

  window.openEditClass = function (id) {
    const k = cache.classes.find(x => x.id === id);
    if (!k) return;
    $("modal-container").innerHTML = `
      <div class="modal-overlay" onclick="closeModal()">
        <div class="modal-content" onclick="event.stopPropagation()">
          <div class="modal-header">
            <h3>${icon("edit-3", "icon-neon")} ویرایش کلاس: ${esc(k.name)}</h3>
            <button class="icon-btn" onclick="closeModal()">${icon("x")}</button>
          </div>
          <div class="form-grid">
            <div class="form-group"><label>عنوان کلاس</label><input id="ek-name" value="${esc(k.name)}"></div>
            <div class="form-group"><label>ساز / عنوان کوتاه</label><input id="ek-inst" list="ac-inst-list" value="${esc(k.inst || "")}"></div>
            <div class="form-group">
              <label>استاد</label>
              <select id="ek-tid">${cache.teachers.map(t => `<option value="${esc(t.id)}" ${k.tid === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>
            </div>
            <div class="form-group">
              <label>شعبه</label>
              <select id="ek-branch">
                <option value="gonbad" ${k.branchKey === "gonbad" ? "selected" : ""}>گنبدکاووس</option>
                <option value="minudasht" ${k.branchKey === "minudasht" ? "selected" : ""}>مینودشت</option>
              </select>
            </div>
            <div class="form-group">
              <label>روز</label>
              <select id="ek-day">${DAYS.map(d => `<option value="${esc(d)}" ${k.day === d ? "selected" : ""}>${esc(d)}</option>`).join("")}</select>
            </div>
            <div class="form-group"><label>از ساعت</label><input id="ek-time" type="time" value="${esc(k.time || "16:00")}"></div>
            <div class="form-group"><label>تا ساعت</label><input id="ek-timeto" type="time" value="${esc(k.timeTo || "21:00")}"></div>
            <div class="form-group"><label>تعداد جلسات</label><input id="ek-sessions" value="${esc(k.sessions || "")}"></div>
            <div class="form-group"><label>شهریه (تومان)</label><input id="ek-fee" type="number" value="${+k.fee || 0}"></div>
            <div class="form-group">
              <label>ثبت‌نام آنلاین سایت</label>
              <select id="ek-open">
                <option value="1" ${k.open !== false ? "selected" : ""}>باز</option>
                <option value="0" ${k.open === false ? "selected" : ""}>بسته</option>
              </select>
            </div>
          </div>
          <button class="btn btn-primary" style="width:100%;" onclick="saveEditClass(${jsStr(id)})">${icon("check")} ذخیره تغییرات</button>
        </div>
      </div>
    `;
  };

  window.saveEditClass = async function (id) {
    await Store.api("PATCH", `/c/classes/${id}`, {
      name: $("ek-name").value.trim(),
      inst: $("ek-inst").value.trim(),
      tid: $("ek-tid").value,
      branchKey: $("ek-branch").value,
      day: $("ek-day").value,
      time: $("ek-time").value,
      timeTo: $("ek-timeto").value,
      sessions: $("ek-sessions").value.trim(),
      fee: +$("ek-fee").value || 0,
      open: $("ek-open").value === "1"
    });
    closeModal();
    toast("کلاس در سایت و اپ به‌روزرسانی شد.");
    loadData();
  };

  /* ------------------- ۴. بخش اختصاصی اساتید (متصل به اساتید سایت) ------------------- */
  function renderTeachers(container) {
    const list = filterList(cache.teachers, "teachers", ["name", "instrument", "phone", "branch"]);
    const avgPct = cache.teachers.length
      ? Math.round(cache.teachers.reduce((s, t) => s + (+t.pct || 0), 0) / cache.teachers.length)
      : 0;
    const activeB = Store.getActiveBranch();
    const defBranch = activeB === "minudasht" ? "minudasht" : "gonbad";

    container.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon sky">${icon("award", "lucide-lg icon-neon")}</div>
          <div><div class="stat-label">اساتید فعال</div><div class="stat-value">${fa(cache.teachers.length)} استاد</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon indigo">${icon("book-open", "lucide-lg")}</div>
          <div><div class="stat-label">کلاس‌های تحت تدریس</div><div class="stat-value">${fa(cache.classes.length)} کلاس</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon emerald">${icon("trending-up", "lucide-lg")}</div>
          <div><div class="stat-label">میانگین درصد همکاری</div><div class="stat-value">${fa(avgPct)}٪</div></div>
        </div>
      </div>

      <div class="glass-card">
        <div class="card-header">
          <div class="card-title">${icon("award")} فهرست اساتید آموزشگاه (${fa(list.length)})</div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <button class="btn btn-sm btn-glass" onclick="openExcelImportModal('teachers')">${icon("upload")} ورود از اکسل</button>
            <div class="search-bar">
              ${icon("search")}
              <input id="search-teachers" placeholder="جستجوی نام استاد یا ساز تخصصی..." value="${esc(searchQuery.teachers || "")}" oninput="onSearch('teachers', this.value)">
            </div>
          </div>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr><th>نام استاد</th><th>تخصص / ساز</th><th>شماره تماس</th><th>درصد سهم</th><th>کلاس‌ها</th><th>هنرجویان</th><th>شعبه</th><th>عملیات</th></tr>
            </thead>
            <tbody>
              ${list.length ? list.map(t => {
                const tCls = cache.classes.filter(k => k.tid === t.id);
                const tClsIds = new Set(tCls.map(k => k.id));
                const tStu = cache.students.filter(s => tClsIds.has(s.cid)).length;
                return `
                  <tr>
                    <td><b>${esc(t.name)}</b></td>
                    <td>${esc(t.instrument || "-")}</td>
                    <td dir="ltr"><a href="tel:${esc(t.phone)}" style="color:var(--accent); text-decoration:none;">${esc(t.phone || "-")}</a></td>
                    <td><span class="badge-tag indigo">${fa(t.pct)}٪</span></td>
                    <td>${fa(tCls.length)} کلاس</td>
                    <td>${fa(tStu)} هنرجو</td>
                    <td>${esc(t.branch || "-")}</td>
                    <td style="white-space:nowrap;">
                      <button class="btn btn-sm btn-glass" onclick="openEditTeacher(${jsStr(t.id)})" title="ویرایش">${icon("edit-3")}</button>
                      <button class="btn btn-sm btn-rose" onclick="deleteDoc('teachers', ${jsStr(t.id)})" title="حذف">${icon("trash-2")}</button>
                    </td>
                  </tr>
                `;
              }).join("") : `<tr><td colspan="8" style="text-align:center; padding:24px; color:var(--text-muted);">استادی یافت نشد.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <details class="glass-accordion">
        <summary>
          <span class="acc-title">${icon("plus")} معرفی استاد جدید</span>
          ${icon("chevron-down", "acc-chevron")}
        </summary>
        <div class="accordion-body">
          <div class="form-grid">
            <div class="form-group"><label>نام و نام خانوادگی استاد *</label><input id="tch-name" placeholder="مثلاً: آقای پوریا صادقی"></div>
            <div class="form-group"><label>تخصص / عنوان (نمایش در سایت)</label><input id="tch-inst" placeholder="مثلاً: مدرس ویولن"></div>
            <div class="form-group"><label>شماره تماس</label><input id="tch-phone" type="tel" dir="ltr" placeholder="0911..."></div>
            <div class="form-group"><label>درصد سهم استاد</label><input id="tch-pct" type="number" value="45" min="1" max="100"></div>
            <div class="form-group">
              <label>شعبه پیش‌فرض</label>
              <select id="tch-branch">
                <option value="gonbad" ${defBranch === "gonbad" ? "selected" : ""}>گنبدکاووس</option>
                <option value="minudasht" ${defBranch === "minudasht" ? "selected" : ""}>مینودشت</option>
              </select>
            </div>
          </div>
          <button class="btn btn-primary" onclick="addTeacher()">${icon("check")} ثبت استاد در سایت و اپ</button>
        </div>
      </details>
    `;
  }

  window.addTeacher = async function () {
    const name = $("tch-name").value.trim();
    const pct = +$("tch-pct").value || 45;
    if (!name) return toast("نام استاد الزامی است.");
    const branchKey = $("tch-branch")?.value || (Store.getActiveBranch() === "minudasht" ? "minudasht" : "gonbad");
    await Store.api("POST", "/c/teachers", {
      name, instrument: $("tch-inst").value.trim(),
      phone: $("tch-phone").value.trim(), pct,
      branchKey, branch: branchKey === "minudasht" ? "مینودشت" : "گنبدکاووس"
    });
    toast("استاد در سایت و اپ اضافه شد.");
    loadData();
  };

  window.openEditTeacher = function (id) {
    const t = cache.teachers.find(x => x.id === id);
    if (!t) return;
    const bk = t.branchKey === "minudasht" ? "minudasht" : "gonbad";
    $("modal-container").innerHTML = `
      <div class="modal-overlay" onclick="closeModal()">
        <div class="modal-content" onclick="event.stopPropagation()">
          <div class="modal-header">
            <h3>${icon("edit-3", "icon-neon")} ویرایش استاد: ${esc(t.name)}</h3>
            <button class="icon-btn" onclick="closeModal()">${icon("x")}</button>
          </div>
          <div class="form-grid">
            <div class="form-group"><label>نام استاد</label><input id="et-name" value="${esc(t.name)}"></div>
            <div class="form-group"><label>تخصص / عنوان</label><input id="et-inst" value="${esc(t.instrument || "")}"></div>
            <div class="form-group"><label>تلفن</label><input id="et-phone" dir="ltr" value="${esc(t.phone || "")}"></div>
            <div class="form-group"><label>درصد سهم</label><input id="et-pct" type="number" value="${+t.pct || 45}"></div>
            <div class="form-group">
              <label>شعبه پیش‌فرض</label>
              <select id="et-branch">
                <option value="gonbad" ${bk === "gonbad" ? "selected" : ""}>گنبدکاووس</option>
                <option value="minudasht" ${bk === "minudasht" ? "selected" : ""}>مینودشت</option>
              </select>
            </div>
          </div>
          <button class="btn btn-primary" style="width:100%;" onclick="saveEditTeacher(${jsStr(id)})">${icon("check")} ذخیره تغییرات</button>
        </div>
      </div>
    `;
  };

  window.saveEditTeacher = async function (id) {
    await Store.api("PATCH", `/c/teachers/${id}`, {
      name: $("et-name").value.trim(),
      instrument: $("et-inst").value.trim(),
      phone: $("et-phone").value.trim(),
      pct: +$("et-pct").value || 45,
      branchKey: $("et-branch")?.value || "gonbad"
    });
    closeModal();
    toast("مشخصات استاد در سایت و اپ ذخیره شد.");
    loadData();
  };

  /* ------------------- ۵. حضور و غیاب آبشاری (استاد ← کلاس ← سال/ماه ← جلسه) ------------------- */
  function getClassScheduledDays(cls) {
    if (!cls) return [0];
    if (cls.days && typeof cls.days === "object" && Object.keys(cls.days).length) {
      return Object.keys(cls.days).map(Number).filter(n => n >= 0 && n <= 6);
    }
    if (typeof cls.dayIndex === "number" && cls.dayIndex >= 0 && cls.dayIndex <= 6) {
      return [cls.dayIndex];
    }
    const idx = DAYS.indexOf((cls.day || "").replace("سه شنبه", "سه‌شنبه"));
    return [idx >= 0 ? idx : 0];
  }

  function getClassSessionsInMonth(cls, jy, jm) {
    if (!cls || !jy || !jm) return [];
    const scheduledDays = new Set(getClassScheduledDays(cls));
    const maxD = jalaliMonthLength(jy, jm);
    const map = new Map();

    for (let d = 1; d <= maxD; d++) {
      const [gy, gm, gd] = j2g(jy, jm, d);
      const wd = persianWeekdayIdx(gy, gm, gd);
      const iso = `${gy}-${pad(gm)}-${pad(gd)}`;
      if (scheduledDays.has(wd)) {
        map.set(iso, { date: iso, dayNum: d, wd, scheduled: true });
      }
    }

    const clsStuIds = new Set(cache.students.filter(s => s.cid === cls.id).map(s => s.id));
    cache.attendance.forEach(a => {
      if (!a.date) return;
      if (a.cid !== cls.id && !clsStuIds.has(a.sid)) return;
      const jp = getJalaliParts(a.date);
      if (jp && jp[0] === jy && jp[1] === jm && !map.has(a.date)) {
        const [gy, gm, gd] = a.date.slice(0, 10).split("-").map(Number);
        map.set(a.date, { date: a.date, dayNum: jp[2], wd: persianWeekdayIdx(gy, gm, gd), scheduled: false });
      }
    });

    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }

  function renderAttendance(container) {
    const today = todayIso();
    const curJ = getJalaliParts(today) || [1405, 9, 1];
    if (!attState.year) attState.year = curJ[0];
    if (!attState.month) attState.month = curJ[1];

    const isTeacherRole = currentUser && currentUser.role === "teacher" && currentUser.meta && currentUser.meta.teacherId;
    let visibleTeachers = cache.teachers.slice();
    if (isTeacherRole) {
      const myTid = currentUser.meta.teacherId;
      visibleTeachers = visibleTeachers.filter(t => t.id === myTid || String(t.wpId) === String(myTid));
      if (!visibleTeachers.length) {
        visibleTeachers = [{ id: myTid, name: currentUser.name }];
      }
      attState.tid = visibleTeachers[0].id;
    } else if (attState.tid && !visibleTeachers.some(t => t.id === attState.tid)) {
      attState.tid = "";
    }

    if (!attState.tid && visibleTeachers.length === 1) {
      attState.tid = visibleTeachers[0].id;
    }

    const teacherClasses = attState.tid ? cache.classes.filter(k => k.tid === attState.tid) : [];
    if (attState.cid && !teacherClasses.some(k => k.id === attState.cid)) {
      attState.cid = "";
    }
    if (!attState.cid && teacherClasses.length === 1) {
      attState.cid = teacherClasses[0].id;
    }

    const selectedClass = teacherClasses.find(k => k.id === attState.cid) || null;
    const yearsSet = new Set([curJ[0] - 2, curJ[0] - 1, curJ[0], curJ[0] + 1]);
    cache.attendance.forEach(a => {
      const jp = getJalaliParts(a.date);
      if (jp) yearsSet.add(jp[0]);
    });
    const yearOpts = Array.from(yearsSet).sort((a, b) => b - a);

    const sessions = selectedClass ? getClassSessionsInMonth(selectedClass, attState.year, attState.month) : [];
    if (selectedClass && sessions.length && !sessions.some(s => s.date === attState.date)) {
      const todayMatch = sessions.find(s => s.date === today);
      const pastOrToday = sessions.filter(s => s.date <= today);
      attState.date = (todayMatch || pastOrToday[pastOrToday.length - 1] || sessions[0]).date;
    } else if (!selectedClass) {
      attState.date = "";
    }

    const studentsInClass = selectedClass ? cache.students.filter(s => s.cid === selectedClass.id) : [];
    const stuIdsInClass = new Set(studentsInClass.map(s => s.id));
    const dateRecords = attState.date
      ? cache.attendance.filter(a => a.date === attState.date && (a.cid === selectedClass?.id || stuIdsInClass.has(a.sid)))
      : [];

    const presentCnt = studentsInClass.filter(s => dateRecords.some(a => a.sid === s.id && a.status === "حاضر")).length;
    const absentCnt = studentsInClass.filter(s => dateRecords.some(a => a.sid === s.id && a.status === "غایب")).length;
    const unmarkedCnt = Math.max(0, studentsInClass.length - presentCnt - absentCnt);

    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header">
          <div class="card-title">${icon("check-square")} ثبت و بررسی حضور و غیاب</div>
          <span class="badge-tag sky">امروز: ${getJalaliDateStr(today)}</span>
        </div>

        <div class="att-filters-grid">
          <div class="form-group">
            <label class="att-step-label"><span class="att-step-num">۱</span> انتخاب استاد</label>
            <select id="att-teacher-select" onchange="onAttTeacherChange(this.value)" ${isTeacherRole ? "disabled" : ""}>
              <option value="">-- انتخاب استاد --</option>
              ${visibleTeachers.map(t => `<option value="${esc(t.id)}" ${attState.tid === t.id ? "selected" : ""}>${esc(t.name)}${t.branch ? ` (${esc(t.branch)})` : ""}</option>`).join("")}
            </select>
          </div>

          <div class="form-group">
            <label class="att-step-label"><span class="att-step-num">۲</span> انتخاب کلاس استاد</label>
            <select id="att-class-select" onchange="onAttClassChange(this.value)" ${!attState.tid ? "disabled" : ""}>
              <option value="">${!attState.tid ? "ابتدا استاد را انتخاب کنید" : (teacherClasses.length ? "-- انتخاب کلاس --" : "کلاسی برای این استاد ثبت نشده")}</option>
              ${teacherClasses.map(k => `<option value="${esc(k.id)}" ${attState.cid === k.id ? "selected" : ""}>${esc(k.name)}${k.dayLabel ? ` · ${esc(k.dayLabel)}` : ""}${k.branch ? ` (${esc(k.branch)})` : ""}</option>`).join("")}
            </select>
          </div>

          <div class="form-group">
            <label class="att-step-label"><span class="att-step-num">۳</span> سال شمسی</label>
            <select id="att-year-select" onchange="onAttYearChange(this.value)">
              ${yearOpts.map(y => `<option value="${y}" ${attState.year === y ? "selected" : ""}>سال ${faPlain(y)}</option>`).join("")}
            </select>
          </div>

          <div class="form-group">
            <label class="att-step-label"><span class="att-step-num">۴</span> ماه شمسی</label>
            <select id="att-month-select" onchange="onAttMonthChange(this.value)">
              ${JM.map((mName, idx) => `<option value="${idx + 1}" ${attState.month === idx + 1 ? "selected" : ""}>${esc(mName)}</option>`).join("")}
            </select>
          </div>

          <div class="form-group" style="grid-column:1/-1;">
            <label class="att-step-label"><span class="att-step-num">۵</span> انتخاب جلسه در ${esc(JM[attState.month - 1] || "")} ${faPlain(attState.year)}</label>
            <select id="att-session-select" onchange="onAttSessionChange(this.value)" ${!selectedClass ? "disabled" : ""}>
              <option value="">${!selectedClass ? "ابتدا کلاس را انتخاب کنید" : "-- انتخاب جلسه --"}</option>
              ${sessions.map((s, idx) => {
                const cnt = cache.attendance.filter(a => a.date === s.date && (a.cid === selectedClass.id || stuIdsInClass.has(a.sid))).length;
                const dLabel = `${DAYS[s.wd]} ${faPlain(attState.year)}/${pad(attState.month)}/${pad(s.dayNum)}`;
                const extra = `${s.date === today ? " (امروز)" : ""}${!s.scheduled ? " (فوق‌العاده)" : ""}${cnt > 0 ? ` · ${fa(cnt)} ثبت` : ""}`;
                return `<option value="${esc(s.date)}" ${attState.date === s.date ? "selected" : ""}>جلسه ${fa(idx + 1)} · ${dLabel} — ${esc(selectedClass.name)}${extra}</option>`;
              }).join("")}
            </select>
          </div>
        </div>

        ${selectedClass && attState.date ? `
          <div class="att-summary-bar">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:12.5px;">
              <b>${esc(selectedClass.name)}</b>
              <span class="badge-tag sky">${getJalaliDateStr(attState.date)}</span>
              <span class="badge-tag emerald">حاضر: ${fa(presentCnt)}</span>
              <span class="badge-tag rose">غایب: ${fa(absentCnt)}</span>
              <span class="badge-tag amber">ثبت‌نشده: ${fa(unmarkedCnt)}</span>
            </div>
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              ${studentsInClass.length ? `<button class="btn btn-sm btn-emerald" onclick="markAllAttPresent(${jsStr(selectedClass.id)}, ${jsStr(attState.date)})">${icon("check")} حاضر کردن همه</button>` : ""}
              ${(presentCnt + absentCnt) > 0 ? `<button class="btn btn-sm btn-rose" onclick="clearAllAttSession(${jsStr(selectedClass.id)}, ${jsStr(attState.date)})">${icon("x-circle")} پاک کردن همه</button>` : ""}
              <button class="btn btn-sm btn-glass" onclick="openCustomAttDayModal(${jsStr(selectedClass.id)})">${icon("plus")} جلسه در روز دیگر این ماه</button>
            </div>
          </div>

          ${studentsInClass.length ? `
            <div style="font-size:11.5px; color:var(--text-muted); margin-bottom:10px;">
              برای هنرجویانی که هنوز ثبت‌نام نشده‌اند یا غیبت موجه دارند، هیچ گزینه‌ای نزنید (یا با زدن مجدد گزینه فعال / دکمه «لغو» وضعیت را به «ثبت نشده» برگردانید).
            </div>
            <div class="table-wrapper">
              <table>
                <thead><tr><th>نام هنرجو</th><th>ساعت کلاس</th><th>تلفن</th><th>وضعیت جلسه</th><th>ثبت</th></tr></thead>
                <tbody>
                  ${studentsInClass.map(s => {
                    const rec = dateRecords.find(a => a.sid === s.id);
                    const st = rec ? rec.status : "";
                    return `
                      <tr>
                        <td><b>${esc(s.name)}</b></td>
                        <td>${esc(s.slotLabel || "-")}</td>
                        <td dir="ltr">${esc(s.phone || "-")}</td>
                        <td>
                          ${st === "حاضر" ? `<span class="badge-tag emerald">حاضر</span>` : st === "غایب" ? `<span class="badge-tag rose">غایب</span>` : `<span class="badge-tag amber">ثبت نشده</span>`}
                        </td>
                        <td style="white-space:nowrap;">
                          <button class="btn btn-sm ${st === "حاضر" ? "btn-emerald" : "btn-glass"}" onclick="markAtt(${jsStr(s.id)},${jsStr(selectedClass.id)},'حاضر',${jsStr(attState.date)})" title="${st === "حاضر" ? "کلیک مجدد برای برداشتن حضور" : "ثبت حضور"}">${icon("check")} حاضر</button>
                          <button class="btn btn-sm ${st === "غایب" ? "btn-rose" : "btn-glass"}" onclick="markAtt(${jsStr(s.id)},${jsStr(selectedClass.id)},'غایب',${jsStr(attState.date)})" title="${st === "غایب" ? "کلیک مجدد برای برداشتن غیبت" : "ثبت غیبت"}">${icon("x")} غایب</button>
                          ${rec ? `<button class="btn btn-sm btn-glass" onclick="clearAtt(${jsStr(rec.id)})" title="برداشتن وضعیت و بازگشت به ثبت نشده">${icon("x-circle")} لغو</button>` : ""}
                        </td>
                      </tr>
                    `;
                  }).join("")}
                </tbody>
              </table>
            </div>
          ` : `<div style="text-align:center; padding:24px; color:var(--text-muted);">هنرجویی در این کلاس ثبت‌نام نشده است.</div>`}
        ` : `
          <div style="text-align:center; padding:28px; color:var(--text-muted);">
            ${!attState.tid ? "ابتدا استاد مورد نظر را از منوی اول انتخاب کنید." : (!attState.cid ? "کلاس مورد نظر این استاد را انتخاب کنید." : "جلسه مورد نظر را انتخاب کنید.")}
          </div>
        `}
      </div>
    `;
  }

  window.onAttTeacherChange = function (tid) {
    attState.tid = tid;
    attState.cid = "";
    attState.date = "";
    renderMainOnly();
  };

  window.onAttClassChange = function (cid) {
    attState.cid = cid;
    attState.date = "";
    renderMainOnly();
  };

  window.onAttYearChange = function (y) {
    attState.year = +y || attState.year;
    attState.date = "";
    renderMainOnly();
  };

  window.onAttMonthChange = function (m) {
    attState.month = +m || attState.month;
    attState.date = "";
    renderMainOnly();
  };

  window.onAttSessionChange = function (d) {
    attState.date = d;
    renderMainOnly();
  };

  window.openCustomAttDayModal = function (cid) {
    const maxD = jalaliMonthLength(attState.year, attState.month);
    const daysOpts = [];
    for (let d = 1; d <= maxD; d++) {
      const [gy, gm, gd] = j2g(attState.year, attState.month, d);
      const wd = persianWeekdayIdx(gy, gm, gd);
      const iso = `${gy}-${pad(gm)}-${pad(gd)}`;
      daysOpts.push(`<option value="${esc(iso)}" ${attState.date === iso ? "selected" : ""}>${DAYS[wd]} ${faPlain(attState.year)}/${pad(attState.month)}/${pad(d)}</option>`);
    }
    $("modal-container").innerHTML = `
      <div class="modal-overlay" onclick="closeModal()">
        <div class="modal-content" onclick="event.stopPropagation()">
          <div class="modal-header">
            <h3>${icon("check-square", "icon-neon")} انتخاب تاریخ دلخواه در ${esc(JM[attState.month - 1] || "")} ${faPlain(attState.year)}</h3>
            <button class="icon-btn" onclick="closeModal()">${icon("x")}</button>
          </div>
          <div class="form-group" style="margin-bottom:16px;">
            <label>روز برگزاری جلسه فوق‌العاده / جبرانی</label>
            <select id="att-custom-day">${daysOpts.join("")}</select>
          </div>
          <button class="btn btn-primary" style="width:100%;" onclick="applyCustomAttDay()">${icon("check")} نمایش لیست این تاریخ</button>
        </div>
      </div>
    `;
  };

  window.applyCustomAttDay = function () {
    const val = $("att-custom-day")?.value;
    if (val) attState.date = val;
    closeModal();
    renderMainOnly();
  };

  window.markAtt = async function (sid, cid, status, targetDate) {
    const date = targetDate || attState.date || todayIso();
    const stu = cache.students.find(s => s.id === sid) || {};
    const branchKey = stu.branchKey || (Store.getActiveBranch() === "all" ? "gonbad" : Store.getActiveBranch());
    const existing = cache.attendance.find(a => a.sid === sid && a.date === date && (!a.cid || a.cid === cid));
    if (existing && existing.status === status) {
      await Store.api("DELETE", `/c/attendance/${encodeURIComponent(existing.id)}`);
      toast("ثبت حضور و غیاب این جلسه برداشته شد.");
      await loadData();
      return;
    }
    if (existing) {
      await Store.api("PATCH", `/c/attendance/${encodeURIComponent(existing.id)}`, { status, cid });
    } else {
      await Store.api("POST", "/c/attendance", {
        sid, cid, date, status, branchKey,
        branch: branchKey === "minudasht" ? "مینودشت" : "گنبدکاووس"
      });
    }
    toast(`وضعیت به «${status}» تغییر یافت.`);
    await loadData();
  };

  window.clearAtt = async function (attId) {
    if (!attId) return;
    await Store.api("DELETE", `/c/attendance/${encodeURIComponent(attId)}`);
    toast("وضعیت حضور و غیاب برداشته شد (ثبت نشده).");
    await loadData();
  };

  window.clearAllAttSession = async function (cid, targetDate) {
    const date = targetDate || attState.date || todayIso();
    const stuIds = new Set(cache.students.filter(s => s.cid === cid).map(s => s.id));
    const recs = cache.attendance.filter(a => a.date === date && (a.cid === cid || stuIds.has(a.sid)));
    if (!recs.length) return;
    if (!confirm(`آیا از پاک کردن وضعیت ${fa(recs.length)} هنرجو در این جلسه مطمئن هستید؟`)) return;
    for (const r of recs) {
      await Store.api("DELETE", `/c/attendance/${encodeURIComponent(r.id)}`);
    }
    toast("وضعیت حضور و غیاب این جلسه پاک شد.");
    await loadData();
  };

  window.markAllAttPresent = async function (cid, targetDate) {
    const date = targetDate || attState.date || todayIso();
    const list = cache.students.filter(s => s.cid === cid);
    if (!list.length) return;
    for (const s of list) {
      const existing = cache.attendance.find(a => a.sid === s.id && a.date === date && (!a.cid || a.cid === cid));
      if (existing && existing.status === "حاضر") continue;
      const branchKey = s.branchKey || (Store.getActiveBranch() === "all" ? "gonbad" : Store.getActiveBranch());
      if (existing) {
        await Store.api("PATCH", `/c/attendance/${encodeURIComponent(existing.id)}`, { status: "حاضر", cid });
      } else {
        await Store.api("POST", "/c/attendance", {
          sid: s.id, cid, date, status: "حاضر", branchKey,
          branch: branchKey === "minudasht" ? "مینودشت" : "گنبدکاووس"
        });
      }
    }
    toast("حضور همه هنرجویان این جلسه ثبت شد.");
    await loadData();
  };

  /* ------------------- ۶. فروشگاه و انبار ساز ------------------- */
  function renderProducts(container) {
    const list = filterList(cache.products, "products", ["name", "cat", "code", "branch"]);
    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header">
          <div class="card-title">${icon("package")} موجودی انبار سازها (${fa(list.length)})</div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <button class="btn btn-sm btn-glass" onclick="openExcelImportModal('products')">${icon("upload")} ورود از اکسل</button>
            <div class="search-bar">
              ${icon("search")}
              <input id="search-products" placeholder="جستجوی نام ساز یا دسته‌بندی..." value="${esc(searchQuery.products || "")}" oninput="onSearch('products', this.value)">
            </div>
          </div>
        </div>
        <div class="table-wrapper">
          <table>
            <thead><tr><th>نام ساز / محصول</th><th>دسته</th><th>موجودی</th><th>قیمت فروش</th><th>شعبه</th><th>عملیات</th></tr></thead>
            <tbody>
              ${list.map(p => `
                <tr>
                  <td><b>${esc(p.name)}</b></td>
                  <td>${esc(p.cat)}</td>
                  <td><span class="badge-tag ${p.stock > 0 ? "sky" : "rose"}">${fa(p.stock)} عدد</span></td>
                  <td><b>${fa(p.sellPrice)}</b> تومان</td>
                  <td>${esc(p.branch || "-")}</td>
                  <td style="white-space:nowrap;">
                    <button class="btn btn-sm btn-glass" onclick="openEditProduct(${jsStr(p.id)})" title="ویرایش">${icon("edit-3")}</button>
                    <button class="btn btn-sm btn-rose" onclick="deleteDoc('products', ${jsStr(p.id)})" title="حذف">${icon("trash-2")}</button>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <details class="glass-accordion">
        <summary>
          <span class="acc-title">${icon("plus")} افزودن ساز یا کالا به انبار</span>
          ${icon("chevron-down", "acc-chevron")}
        </summary>
        <div class="accordion-body">
          <div class="form-grid">
            <div class="form-group"><label>نام و مدل ساز *</label><input id="p-name" placeholder="مثلاً: گیتار یاماها C40"></div>
            <div class="form-group"><label>دسته‌بندی</label><select id="p-cat">${(settings.productCategories || []).map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}</select></div>
            <div class="form-group"><label>موجودی</label><input id="p-stock" type="number" value="1"></div>
            <div class="form-group"><label>قیمت فروش (تومان) *</label><input id="p-sell" type="number"></div>
            <div class="form-group"><label>کد کالا</label><input id="p-code" dir="ltr"></div>
          </div>
          <button class="btn btn-primary" onclick="addProduct()">${icon("check")} ثبت در انبار</button>
        </div>
      </details>
    `;
  }

  window.addProduct = async function () {
    const name = $("p-name").value.trim();
    const sellPrice = +$("p-sell").value || 0;
    if (!name || !sellPrice) return toast("نام کالا و قیمت الزامی است.");
    const branchKey = Store.getActiveBranch() === "all" ? "gonbad" : Store.getActiveBranch();
    await Store.api("POST", "/c/products", {
      name, cat: $("p-cat").value, stock: +$("p-stock").value || 1,
      sellPrice, code: $("p-code").value.trim(), branchKey,
      branch: branchKey === "minudasht" ? "مینودشت" : "گنبدکاووس"
    });
    toast("کالا به انبار اضافه شد.");
    loadData();
  };

  window.openEditProduct = function (id) {
    const p = cache.products.find(x => x.id === id);
    if (!p) return;
    $("modal-container").innerHTML = `
      <div class="modal-overlay" onclick="closeModal()">
        <div class="modal-content" onclick="event.stopPropagation()">
          <div class="modal-header">
            <h3>${icon("edit-3", "icon-neon")} ویرایش محصول: ${esc(p.name)}</h3>
            <button class="icon-btn" onclick="closeModal()">${icon("x")}</button>
          </div>
          <div class="form-grid">
            <div class="form-group"><label>نام کالا</label><input id="ep-name" value="${esc(p.name)}"></div>
            <div class="form-group"><label>موجودی</label><input id="ep-stock" type="number" value="${+p.stock || 0}"></div>
            <div class="form-group"><label>قیمت فروش (تومان)</label><input id="ep-sell" type="number" value="${+p.sellPrice || 0}"></div>
          </div>
          <button class="btn btn-primary" style="width:100%;" onclick="saveEditProduct(${jsStr(id)})">${icon("check")} ذخیره تغییرات</button>
        </div>
      </div>
    `;
  };

  window.saveEditProduct = async function (id) {
    await Store.api("PATCH", `/c/products/${id}`, {
      name: $("ep-name").value.trim(),
      stock: +$("ep-stock").value || 0,
      sellPrice: +$("ep-sell").value || 0
    });
    closeModal();
    toast("محصول به‌روزرسانی شد.");
    loadData();
  };

  function renderSales(container) {
    const list = filterList(cache.sales, "sales", ["product", "customer", "seller", "branch"]);
    const total = list.reduce((s, x) => s + (+x.total || 0), 0);
    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header">
          <div class="card-title">${icon("shopping-bag")} تاریخچه فروش (مجموع: ${fa(total)} تومان)</div>
          <div class="search-bar">
            ${icon("search")}
            <input id="search-sales" placeholder="جستجوی محصول یا خریدار..." value="${esc(searchQuery.sales || "")}" oninput="onSearch('sales', this.value)">
          </div>
        </div>
        <div class="table-wrapper">
          <table>
            <thead><tr><th>تاریخ</th><th>ساز / کالا</th><th>تعداد</th><th>مبلغ کل</th><th>خریدار</th><th>روش</th><th>شعبه</th><th>عملیات</th></tr></thead>
            <tbody>
              ${list.length ? list.map(s => `
                <tr>
                  <td>${esc(getJalaliDateStr(s.date) || s.date)}</td>
                  <td><b>${esc(s.product)}</b></td>
                  <td>${fa(s.qty)}</td>
                  <td><b>${fa(s.total)}</b> تومان</td>
                  <td>${esc(s.customer || "-")}</td>
                  <td><span class="badge-tag sky">${esc(s.payMethod || "کارتخوان")}</span></td>
                  <td>${esc(s.branch || "-")}</td>
                  <td><button class="btn btn-sm btn-rose" onclick="deleteDoc('sales', ${jsStr(s.id)})">${icon("trash-2")}</button></td>
                </tr>
              `).join("") : `<tr><td colspan="8" style="text-align:center; padding:24px; color:var(--text-muted);">فروشی ثبت نشده است.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <details class="glass-accordion">
        <summary>
          <span class="acc-title">${icon("plus")} صدور فاکتور فروش جدید</span>
          ${icon("chevron-down", "acc-chevron")}
        </summary>
        <div class="accordion-body">
          <div class="form-grid">
            <div class="form-group">
              <label>انتخاب از انبار</label>
              <select id="sale-prod-select" onchange="autoFillSalePrice()">
                <option value="">-- انتخاب ساز --</option>
                ${cache.products.map(p => `<option value="${esc(p.id)}" data-price="${p.sellPrice}" data-name="${esc(p.name)}">${esc(p.name)} (${fa(p.sellPrice)} تومان)</option>`).join("")}
              </select>
            </div>
            <div class="form-group"><label>نام کالا *</label><input id="sale-prod-name"></div>
            <div class="form-group"><label>تعداد</label><input id="sale-qty" type="number" value="1" min="1" oninput="calcSaleTotal()"></div>
            <div class="form-group"><label>قیمت واحد (تومان) *</label><input id="sale-price" type="number" oninput="calcSaleTotal()"></div>
            <div class="form-group"><label>مبلغ کل</label><input id="sale-total" readonly></div>
            <div class="form-group"><label>خریدار</label><input id="sale-customer" placeholder="نام خریدار"></div>
            <div class="form-group">
              <label>روش پرداخت</label>
              <select id="sale-method"><option>کارتخوان</option><option>نقدی</option><option>کارت به کارت</option></select>
            </div>
          </div>
          <button class="btn btn-primary" onclick="submitSale()">${icon("check")} ثبت فاکتور فروش</button>
        </div>
      </details>
    `;
  }

  window.autoFillSalePrice = function () {
    const sel = $("sale-prod-select");
    const opt = sel?.options[sel.selectedIndex];
    if (opt && opt.dataset.price) {
      $("sale-prod-name").value = opt.dataset.name || "";
      $("sale-price").value = opt.dataset.price;
      calcSaleTotal();
    }
  };

  window.calcSaleTotal = function () {
    const q = +$("sale-qty").value || 1;
    const p = +$("sale-price").value || 0;
    $("sale-total").value = fa(q * p) + " تومان";
  };

  window.submitSale = async function () {
    const prodId = $("sale-prod-select")?.value;
    const prodName = $("sale-prod-name").value.trim();
    const qty = +$("sale-qty").value || 1;
    const price = +$("sale-price").value || 0;
    if (!prodName || !price) return toast("نام کالا و قیمت الزامی است.");
    const branchKey = Store.getActiveBranch() === "all" ? "gonbad" : Store.getActiveBranch();
    await Store.api("POST", "/c/sales", {
      date: todayIso(), product: prodName, qty, price, total: qty * price,
      customer: $("sale-customer").value.trim() || "مشتری حضوری",
      seller: currentUser.name, payMethod: $("sale-method").value,
      branchKey, branch: branchKey === "minudasht" ? "مینودشت" : "گنبدکاووس"
    });
    if (prodId) {
      const prod = cache.products.find(p => p.id === prodId);
      if (prod && typeof prod.stock === "number") {
        await Store.api("PATCH", `/c/products/${prodId}`, { stock: Math.max(0, prod.stock - qty) });
      }
    }
    toast("فاکتور فروش ثبت شد.");
    loadData();
  };

  /* ------------------- ۷. مشتریان و CRM ------------------- */
  function renderCRM(container) {
    const list = filterList(cache.customers, "crm", ["name", "phone", "interest", "status", "branch"]);
    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header">
          <div class="card-title">${icon("users")} مشتریان و سرنخ‌ها (${fa(list.length)})</div>
          <div class="search-bar">
            ${icon("search")}
            <input id="search-crm" placeholder="جستجوی نام، تلفن یا ساز..." value="${esc(searchQuery.crm || "")}" oninput="onSearch('crm', this.value)">
          </div>
        </div>
        <div class="table-wrapper">
          <table>
            <thead><tr><th>نام</th><th>تلفن</th><th>منبع</th><th>علاقه‌مندی</th><th>وضعیت</th><th>شعبه</th><th>عملیات</th></tr></thead>
            <tbody>
              ${list.length ? list.map(c => `
                <tr>
                  <td><b>${esc(c.name)}</b></td>
                  <td dir="ltr"><a href="tel:${esc(c.phone)}" style="color:var(--accent); text-decoration:none;">${esc(c.phone)}</a></td>
                  <td>${esc(c.source)}</td>
                  <td>${esc(c.interest)}</td>
                  <td>
                    <select class="btn-sm" style="width:auto;" onchange="updateCustomerStatus(${jsStr(c.id)}, this.value)">
                      ${(settings.leadStatuses || []).map(st => `<option value="${esc(st)}" ${c.status === st ? "selected" : ""}>${esc(st)}</option>`).join("")}
                    </select>
                  </td>
                  <td>${esc(c.branch || "-")}</td>
                  <td><button class="btn btn-sm btn-rose" onclick="deleteDoc('customers', ${jsStr(c.id)})">${icon("trash-2")}</button></td>
                </tr>
              `).join("") : `<tr><td colspan="7" style="text-align:center; padding:24px; color:var(--text-muted);">موردی یافت نشد.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <details class="glass-accordion">
        <summary>
          <span class="acc-title">${icon("plus")} ثبت مراجع / سرنخ جدید</span>
          ${icon("chevron-down", "acc-chevron")}
        </summary>
        <div class="accordion-body">
          <div class="form-grid">
            <div class="form-group"><label>نام مراجع *</label><input id="crm-name"></div>
            <div class="form-group"><label>تلفن *</label><input id="crm-phone" type="tel" dir="ltr"></div>
            <div class="form-group"><label>منبع</label><select id="crm-source">${(settings.leadSources || []).map(s => `<option>${esc(s)}</option>`).join("")}</select></div>
            <div class="form-group"><label>علاقه‌مندی</label><select id="crm-interest">${(settings.instruments || []).map(i => `<option>${esc(i)}</option>`).join("")}</select></div>
            <div class="form-group"><label>مسئول</label><input id="crm-staff" value="${esc(currentUser.name)}"></div>
            <div class="form-group"><label>یادداشت</label><input id="crm-note"></div>
          </div>
          <button class="btn btn-primary" onclick="addCustomer()">${icon("check")} ثبت مراجع</button>
        </div>
      </details>
    `;
  }

  window.addCustomer = async function () {
    const name = $("crm-name").value.trim();
    const phone = $("crm-phone").value.trim();
    if (!name || !phone) return toast("نام و شماره تماس الزامی است.");
    const branchKey = Store.getActiveBranch() === "all" ? "gonbad" : Store.getActiveBranch();
    await Store.api("POST", "/c/customers", {
      name, phone, source: $("crm-source").value, interest: $("crm-interest").value,
      staff: $("crm-staff").value.trim(), note: $("crm-note").value.trim(),
      status: "جدید", branchKey, branch: branchKey === "minudasht" ? "مینودشت" : "گنبدکاووس"
    });
    toast("سرنخ ثبت شد.");
    loadData();
  };

  window.updateCustomerStatus = async function (id, status) {
    await Store.api("PATCH", `/c/customers/${id}`, { status });
    toast("وضعیت به‌روزرسانی شد.");
  };

  /* ------------------- ۸. مالی و محاسبه جلسات و تسویه ماهانه اساتید ------------------- */
  function calcTeacherMonth(t, monthKey) {
    const monthAtt = cache.attendance.filter(a => getJalaliMonthKey(a.date) === monthKey && a.status === "حاضر");
    const clsList = cache.classes.filter(k => k.tid === t.id);
    const clsMap = new Map(clsList.map(k => [k.id, k]));
    const clsIds = new Set(clsList.map(k => k.id));
    const stuMap = new Map(cache.students.map(s => [s.id, s]));
    const myAtt = monthAtt.filter(a => clsIds.has(a.cid) || (stuMap.get(a.sid) && clsIds.has(stuMap.get(a.sid).cid)));

    let autoGross = 0;
    myAtt.forEach(a => {
      const s = stuMap.get(a.sid) || {};
      const k = clsMap.get(a.cid || s.cid) || {};
      const spm = Math.max(1, +k.sessions || +settings.sessionsPerMonth || 4);
      const fee = +s.fee || +k.fee || 0;
      autoGross += Math.round(fee / spm);
    });
    const autoCount = myAtt.length;
    const override = (cache.settlements || []).find(x => x.tid === t.id && x.month === monthKey);
    const isManual = !!override;
    const sessionsCount = isManual ? (+override.sessions || 0) : autoCount;
    const unitRate = isManual ? (+override.rate || 0) : (autoCount ? Math.round(autoGross / autoCount) : 0);
    const gross = isManual ? (sessionsCount * unitRate) : autoGross;
    const pct = isManual ? (+override.pct || 0) : (+t.pct || 45);
    const teacherShare = Math.round(gross * pct / 100);
    const academyShare = gross - teacherShare;

    return { t, clsList, myAtt, stuMap, clsMap, sessionsCount, autoCount, unitRate, gross, pct, teacherShare, academyShare, isManual, override };
  }

  function renderFinance(container) {
    const mOpts = getMonthOptions();
    if (!selectedMonth) selectedMonth = mOpts[0].key;
    const monthPayments = cache.payments.filter(p => p.month === selectedMonth);
    const totalTuition = monthPayments.reduce((s, p) => s + (+p.amount || 0), 0);

    let visibleTeachers = cache.teachers;
    if (currentUser && currentUser.role === "teacher" && currentUser.meta && currentUser.meta.teacherId) {
      const myTid = currentUser.meta.teacherId;
      visibleTeachers = visibleTeachers.filter(t => t.id === myTid || String(t.wpId) === String(myTid));
    }

    const payouts = visibleTeachers.map(t => calcTeacherMonth(t, selectedMonth));
    const totalSessions = payouts.reduce((s, x) => s + x.sessionsCount, 0);
    const totalGross = payouts.reduce((s, x) => s + x.gross, 0);
    const totalTeacher = payouts.reduce((s, x) => s + x.teacherShare, 0);
    const totalAcademy = payouts.reduce((s, x) => s + x.academyShare, 0);
    const canEditSettle = currentUser && (currentUser.role === "manager" || canAccess("settlement") || canAccess("finance"));

    container.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon indigo">${icon("check-square", "lucide-lg icon-neon")}</div>
          <div><div class="stat-label">مجموع جلسات حاضر ماه</div><div class="stat-value">${fa(totalSessions)} جلسه</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon sky">${icon("trending-up", "lucide-lg")}</div>
          <div><div class="stat-label">جمع مبلغ کل جلسات</div><div class="stat-value">${fa(totalGross)} تومان</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon emerald">${icon("wallet", "lucide-lg")}</div>
          <div><div class="stat-label">جمع سهم اساتید</div><div class="stat-value">${fa(totalTeacher)} تومان</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon amber">${icon("building-2", "lucide-lg")}</div>
          <div><div class="stat-label">جمع سهم آموزشگاه</div><div class="stat-value">${fa(totalAcademy)} تومان</div></div>
        </div>
      </div>

      <div class="glass-card">
        <div class="card-header">
          <div>
            <div class="card-title">${icon("wallet")} محاسبه ماهانه جلسات و تسویه اساتید</div>
            <div style="font-size:11.5px; color:var(--text-muted); margin-top:4px;">شمارش خودکار بر اساس تعداد حضور هنرجویان در ماه (و امکان تنظیم دستی تعداد/نرخ/درصد برای هر استاد) · شهریه وصولی ثبت‌شده صندوق: <b>${fa(totalTuition)} تومان</b></div>
          </div>
          <div class="no-print" style="display:flex; gap:8px; align-items:center;">
            <select style="width:auto;" onchange="selectedMonthChange(this.value)">
              ${mOpts.map(m => `<option value="${esc(m.key)}" ${m.key === selectedMonth ? "selected" : ""}>${esc(m.label)}</option>`).join("")}
            </select>
            <button class="btn btn-sm btn-glass" onclick="window.print()">${icon("printer")} چاپ گزارش</button>
          </div>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>استاد</th>
                <th>نسبت تقسیم</th>
                <th>جلسات حاضر</th>
                <th>نرخ هر جلسه</th>
                <th>مبلغ کل جلسات</th>
                <th>سهم مدرس</th>
                <th>سهم آموزشگاه</th>
                <th class="no-print">عملیات</th>
              </tr>
            </thead>
            <tbody>
              ${payouts.length ? payouts.map(p => `
                <tr>
                  <td><b>${esc(p.t.name)}</b></td>
                  <td><span class="badge-tag indigo">${fa(p.pct)}٪ استاد / ${fa(100 - p.pct)}٪ آموزشگاه</span></td>
                  <td>
                    <b>${fa(p.sessionsCount)}</b> جلسه
                    ${p.isManual ? `<span class="badge-tag amber" style="margin-right:4px;">دستی</span>` : `<span class="badge-tag sky" style="margin-right:4px;">حضور و غیاب</span>`}
                  </td>
                  <td>${p.unitRate ? fa(p.unitRate) + " تومان" : "-"}</td>
                  <td><b>${fa(p.gross)}</b> تومان</td>
                  <td><b style="color:var(--emerald);">${fa(p.teacherShare)} تومان</b></td>
                  <td><b style="color:var(--accent);">${fa(p.academyShare)} تومان</b></td>
                  <td class="no-print" style="white-space:nowrap;">
                    <button class="btn btn-sm btn-glass" onclick="viewTeacherPayDetail(${jsStr(p.t.id)})">ریز جلسات</button>
                    ${canEditSettle ? `<button class="btn btn-sm btn-glass" onclick="openEditSettlement(${jsStr(p.t.id)})" title="تنظیم دستی / درصد">${icon("edit-3")}</button>` : ""}
                  </td>
                </tr>
              `).join("") : `<tr><td colspan="8" style="text-align:center; padding:24px; color:var(--text-muted);">استادی یافت نشد.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.selectedMonthChange = function (m) {
    selectedMonth = m;
    renderMainOnly();
  };

  window.openEditSettlement = function (tid) {
    const t = cache.teachers.find(x => x.id === tid);
    if (!t) return;
    const p = calcTeacherMonth(t, selectedMonth);
    const defaultRate = p.unitRate || (() => {
      const cls = p.clsList[0];
      return cls ? Math.round((+cls.fee || 0) / Math.max(1, +cls.sessions || 4)) : 625000;
    })();
    $("modal-container").innerHTML = `
      <div class="modal-overlay" onclick="closeModal()">
        <div class="modal-content" onclick="event.stopPropagation()">
          <div class="modal-header">
            <h3>${icon("edit-3", "icon-neon")} تنظیم تسویه ماهانه: ${esc(t.name)}</h3>
            <button class="icon-btn" onclick="closeModal()">${icon("x")}</button>
          </div>
          <p style="font-size:12px; color:var(--text-muted); margin-bottom:12px;">
            تعداد حضور ثبت‌شده در سیستم برای این ماه: <b>${fa(p.autoCount)} جلسه</b>.
            می‌توانید تعداد جلسات، نرخ هر جلسه یا درصد استاد را برای این ماه مستقیماً وارد کنید.
          </p>
          <div class="form-grid">
            <div class="form-group"><label>تعداد جلسات برگزارشده (حاضر)</label><input id="stl-sessions" type="number" min="0" value="${p.sessionsCount || p.autoCount}" oninput="previewSettleCalc()"></div>
            <div class="form-group"><label>نرخ هر جلسه (تومان)</label><input id="stl-rate" type="number" min="0" value="${defaultRate}" oninput="previewSettleCalc()"></div>
            <div class="form-group"><label>درصد سهم استاد (٪)</label><input id="stl-pct" type="number" min="0" max="100" value="${p.pct}" oninput="previewSettleCalc()"></div>
          </div>
          <div id="stl-preview" style="padding:12px; background:var(--glass-bg-subtle); border-radius:var(--radius-md); font-size:12.5px; margin-bottom:14px; line-height:1.9;"></div>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-primary" style="flex:1;" onclick="saveSettlementOverride(${jsStr(tid)})">${icon("check")} ذخیره محاسبه ماهانه</button>
            ${p.isManual ? `<button class="btn btn-rose" onclick="resetSettlementOverride(${jsStr(p.override.id)})">بازگشت به خودکار</button>` : ""}
          </div>
        </div>
      </div>
    `;
    previewSettleCalc();
  };

  window.previewSettleCalc = function () {
    const sess = +($("stl-sessions")?.value || 0);
    const rate = +($("stl-rate")?.value || 0);
    const pct = Math.min(100, Math.max(0, +($("stl-pct")?.value || 0)));
    const gross = sess * rate;
    const tShare = Math.round(gross * pct / 100);
    const aShare = gross - tShare;
    const el = $("stl-preview");
    if (el) {
      el.innerHTML = `
        جمع کل (${fa(sess)} × ${fa(rate)}): <b>${fa(gross)} تومان</b><br>
        سهم استاد (${fa(pct)}٪): <b style="color:var(--emerald);">${fa(tShare)} تومان</b><br>
        سهم آموزشگاه (${fa(100 - pct)}٪): <b style="color:var(--accent);">${fa(aShare)} تومان</b>
      `;
    }
  };

  window.saveSettlementOverride = async function (tid) {
    const sessions = Math.max(0, +($("stl-sessions")?.value || 0));
    const rate = Math.max(0, +($("stl-rate")?.value || 0));
    const pct = Math.min(100, Math.max(0, +($("stl-pct")?.value || 0)));
    const existing = (cache.settlements || []).find(x => x.tid === tid && x.month === selectedMonth);
    const payload = { tid, month: selectedMonth, sessions, rate, pct, branchKey: Store.getActiveBranch() === "minudasht" ? "minudasht" : "gonbad" };
    if (existing) await Store.api("PATCH", `/c/settlements/${existing.id}`, payload);
    else await Store.api("POST", "/c/settlements", payload);
    closeModal();
    toast("محاسبه ماهانه استاد ذخیره شد.");
    loadData();
  };

  window.resetSettlementOverride = async function (id) {
    await Store.api("DELETE", `/c/settlements/${id}`);
    closeModal();
    toast("محاسبه به حالت خودکار حضور و غیاب برگشت.");
    loadData();
  };

  window.viewTeacherPayDetail = function (tid) {
    const t = cache.teachers.find(x => x.id === tid);
    if (!t) return;
    const p = calcTeacherMonth(t, selectedMonth);
    const byStudent = new Map();
    p.myAtt.forEach(a => {
      const key = `${a.sid}|${a.cid || ""}`;
      if (!byStudent.has(key)) byStudent.set(key, { sid: a.sid, cid: a.cid, count: 0 });
      byStudent.get(key).count++;
    });

    const rowsHtml = Array.from(byStudent.values()).map(item => {
      const s = p.stuMap.get(item.sid) || {};
      const k = p.clsMap.get(item.cid || s.cid) || {};
      const spm = Math.max(1, +k.sessions || +settings.sessionsPerMonth || 4);
      const fee = +s.fee || +k.fee || 0;
      const rate = Math.round(fee / spm);
      const gross = rate * item.count;
      const tShare = Math.round(gross * p.pct / 100);
      const aShare = gross - tShare;
      return `<tr>
        <td><b>${esc(s.name || "هنرجو")}</b></td>
        <td>${esc(k.name || "-")}</td>
        <td>${fa(rate)} تومان</td>
        <td>${fa(item.count)} جلسه</td>
        <td>${fa(gross)} تومان</td>
        <td style="color:var(--emerald);"><b>${fa(tShare)} تومان</b></td>
        <td style="color:var(--accent);"><b>${fa(aShare)} تومان</b></td>
      </tr>`;
    }).join("");

    $("modal-container").innerHTML = `
      <div class="modal-overlay" onclick="closeModal()">
        <div class="modal-content" onclick="event.stopPropagation()" style="max-width:760px;">
          <div class="modal-header">
            <h3>${icon("wallet", "icon-neon")} ریز جلسات: ${esc(t.name)} (${fa(p.pct)}٪ / ${fa(100 - p.pct)}٪)</h3>
            <button class="icon-btn" onclick="closeModal()">${icon("x")}</button>
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:8px; margin-bottom:14px;">
            <div style="padding:10px; background:var(--glass-bg-subtle); border-radius:var(--radius-sm); font-size:12px;">تعداد کل جلسات: <b>${fa(p.sessionsCount)}</b></div>
            <div style="padding:10px; background:var(--glass-bg-subtle); border-radius:var(--radius-sm); font-size:12px;">مبلغ کل: <b>${fa(p.gross)} تومان</b></div>
            <div style="padding:10px; background:var(--glass-bg-subtle); border-radius:var(--radius-sm); font-size:12px;">سهم استاد: <b style="color:var(--emerald);">${fa(p.teacherShare)} تومان</b></div>
            <div style="padding:10px; background:var(--glass-bg-subtle); border-radius:var(--radius-sm); font-size:12px;">سهم آموزشگاه: <b style="color:var(--accent);">${fa(p.academyShare)} تومان</b></div>
          </div>
          ${p.isManual ? `<div style="margin-bottom:10px; padding:8px 12px; border-radius:var(--radius-sm); background:rgba(245,158,11,0.12); font-size:12px;">این ماه با تنظیم دستی (${fa(p.sessionsCount)} جلسه × ${fa(p.unitRate)} تومان) محاسبه شده است. جزئیات زیر مربوط به حضور و غیاب ثبت‌شده در اپ است:</div>` : ""}
          <div class="table-wrapper">
            <table>
              <thead><tr><th>هنرجو</th><th>کلاس</th><th>نرخ جلسه</th><th>حضور</th><th>مبلغ کل</th><th>سهم استاد</th><th>سهم آموزشگاه</th></tr></thead>
              <tbody>
                ${rowsHtml || `<tr><td colspan="7" style="text-align:center; padding:20px; color:var(--text-muted);">در این ماه حضور و غیابی برای کلاس‌های این استاد ثبت نشده است.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  };

  /* ------------------- ۹. مدیریت ادمین‌ها و مدیران (فقط کادر مدیریت و ادمین شعب) ------------------- */
  function renderUsers(container) {
    const adminsOnly = cache.users
      .filter(u => u.role === "admin" || u.role === "manager")
      .sort((a, b) => (a.role === "manager" ? -1 : 1) - (b.role === "manager" ? -1 : 1));
    const list = filterList(adminsOnly, "users", ["name", "username", "phone", "branch"]);

    const roleLabel = (r) => ({ manager: "مدیر کل", admin: "ادمین شعبه" }[r] || r);
    const branchLabel = (b) => b === "all" ? "همه شعب" : (b === "minudasht" ? "مینودشت" : "گنبدکاووس");

    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header">
          <div class="card-title">${icon("shield-check")} مدیریت ادمین‌ها و دسترسی‌ها (${fa(list.length)})</div>
          <div class="search-bar">
            ${icon("search")}
            <input id="search-users" placeholder="جستجوی نام، نام کاربری یا تلفن..." value="${esc(searchQuery.users || "")}" oninput="onSearch('users', this.value)">
          </div>
        </div>

        ${list.length ? `
          <div class="staff-grid">
            ${list.map(u => {
              const perms = u.role === "manager"
                ? [`<span class="badge-tag indigo">دسترسی کامل سیستم</span>`]
                : ((u.permissions || []).length
                  ? (u.permissions || []).map(k => `<span class="badge-tag sky">${esc((PERMS_LIST.find(x => x.key === k) || {}).title || k)}</span>`)
                  : [`<span class="badge-tag amber">بدون دسترسی بخشی</span>`]);
              return `
                <div class="staff-card">
                  <div class="staff-card-top">
                    <div style="min-width:0;">
                      <div style="font-size:14px; font-weight:800;">${esc(u.name || u.username)}</div>
                      <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">
                        <span dir="ltr">@${esc(u.username)}</span>
                        ${u.phone ? ` · <span dir="ltr">${esc(u.phone)}</span>` : ""}
                      </div>
                    </div>
                    <div style="display:flex; flex-direction:column; align-items:flex-end; gap:4px;">
                      <span class="badge-tag ${u.role === "manager" ? "indigo" : "emerald"}">${esc(roleLabel(u.role))}</span>
                      <span class="badge-tag sky">${esc(branchLabel(u.branch))}</span>
                    </div>
                  </div>
                  <div class="staff-perms">${perms.join("")}</div>
                  <div class="staff-card-actions">
                    ${u.username !== "amiri" ? `
                      <button class="btn btn-sm btn-glass" onclick="openEditUser(${jsStr(u.username)})">${icon("edit-3")} ویرایش دسترسی</button>
                      <button class="btn btn-sm btn-rose" onclick="deleteUserDoc(${jsStr(u.username)})" title="حذف">${icon("trash-2")}</button>
                    ` : `<span class="badge-tag indigo">مدیر ارشد (محافظت‌شده)</span>`}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : `<div style="text-align:center; padding:24px; color:var(--text-muted);">ادمینی با این مشخصات یافت نشد.</div>`}
      </div>

      <details class="glass-accordion">
        <summary>
          <span class="acc-title">${icon("plus")} افزودن ادمین یا مدیر جدید</span>
          ${icon("chevron-down", "acc-chevron")}
        </summary>
        <div class="accordion-body">
          <div class="form-grid">
            <div class="form-group"><label>نام و نام خانوادگی *</label><input id="u-name"></div>
            <div class="form-group"><label>شماره تماس</label><input id="u-phone" dir="ltr"></div>
            <div class="form-group"><label>نام کاربری *</label><input id="u-username" dir="ltr"></div>
            <div class="form-group"><label>رمز عبور *</label><input id="u-password" type="password" dir="ltr"></div>
            <div class="form-group">
              <label>نقش</label>
              <select id="u-role"><option value="admin" selected>ادمین شعبه</option><option value="manager">مدیر کل</option></select>
            </div>
            <div class="form-group">
              <label>شعبه</label>
              <select id="u-branch"><option value="gonbad">گنبدکاووس</option><option value="minudasht">مینودشت</option><option value="all">همه شعبات</option></select>
            </div>
          </div>
          <div style="margin:10px 0 14px;">
            <label style="font-weight:700; font-size:12px; display:block; margin-bottom:8px;">دسترسی‌های بخش‌ها (برای ادمین):</label>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:8px;">
              ${PERMS_LIST.map(p => `
                <label style="display:flex; align-items:center; gap:8px; background:var(--glass-bg-subtle); border:1px solid var(--glass-border-subtle); padding:7px 10px; border-radius:var(--radius-sm); cursor:pointer;">
                  <input type="checkbox" name="u-perm" value="${p.key}" checked style="width:auto;">
                  <span style="font-size:12px;">${p.title}</span>
                </label>
              `).join("")}
            </div>
          </div>
          <button class="btn btn-primary" onclick="addUser()">${icon("check")} ثبت ادمین جدید</button>
        </div>
      </details>
    `;
  }

  window.openEditUser = function (uname) {
    const u = cache.users.find(x => x.username === uname);
    if (!u) return;
    const curPerms = u.permissions || [];
    $("modal-container").innerHTML = `
      <div class="modal-overlay" onclick="closeModal()">
        <div class="modal-content" onclick="event.stopPropagation()">
          <div class="modal-header">
            <h3>${icon("edit-3", "icon-neon")} ویرایش ادمین: ${esc(u.name)}</h3>
            <button class="icon-btn" onclick="closeModal()">${icon("x")}</button>
          </div>
          <div class="form-grid">
            <div class="form-group"><label>نام</label><input id="eu-name" value="${esc(u.name || "")}"></div>
            <div class="form-group"><label>تلفن</label><input id="eu-phone" dir="ltr" value="${esc(u.phone || "")}"></div>
            <div class="form-group">
              <label>نقش</label>
              <select id="eu-role">
                <option value="admin" ${u.role === "admin" ? "selected" : ""}>ادمین شعبه</option>
                <option value="manager" ${u.role === "manager" ? "selected" : ""}>مدیر کل</option>
              </select>
            </div>
            <div class="form-group">
              <label>شعبه</label>
              <select id="eu-branch">
                <option value="gonbad" ${u.branch === "gonbad" ? "selected" : ""}>گنبدکاووس</option>
                <option value="minudasht" ${u.branch === "minudasht" ? "selected" : ""}>مینودشت</option>
                <option value="all" ${u.branch === "all" ? "selected" : ""}>همه شعبات</option>
              </select>
            </div>
            <div class="form-group" style="grid-column:1/-1;"><label>رمز عبور جدید (اختیاری)</label><input id="eu-pass" type="password" dir="ltr"></div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:14px;">
            ${PERMS_LIST.map(p => `
              <label style="display:flex; align-items:center; gap:8px; background:var(--glass-bg-subtle); padding:7px 10px; border-radius:var(--radius-sm); cursor:pointer;">
                <input type="checkbox" name="edit-perm" value="${p.key}" ${curPerms.includes(p.key) ? "checked" : ""} style="width:auto;">
                <span style="font-size:12px;">${p.title}</span>
              </label>
            `).join("")}
          </div>
          <button class="btn btn-primary" style="width:100%;" onclick="saveEditUser(${jsStr(uname)})">${icon("check")} ذخیره تغییرات</button>
        </div>
      </div>
    `;
  };

  window.saveEditUser = async function (uname) {
    const perms = Array.from(document.querySelectorAll("input[name='edit-perm']:checked")).map(el => el.value);
    const payload = {
      name: $("eu-name").value.trim(),
      phone: $("eu-phone").value.trim(),
      role: $("eu-role").value,
      branch: $("eu-branch").value,
      permissions: $("eu-role").value === "admin" ? perms : ["all"]
    };
    const pw = $("eu-pass").value.trim();
    if (pw) payload.password = pw;
    await Store.api("PATCH", `/users/${encodeURIComponent(uname)}`, payload);
    closeModal();
    toast("مشخصات ادمین به‌روزرسانی شد.");
    loadData();
  };

  window.addUser = async function () {
    const name = $("u-name").value.trim();
    const phone = $("u-phone").value.trim();
    const username = $("u-username").value.trim().toLowerCase();
    const password = $("u-password").value.trim();
    const role = $("u-role").value;
    const branch = $("u-branch").value;
    if (!name || !username || !password) return toast("نام، نام کاربری و رمز الزامی است.");
    const perms = Array.from(document.querySelectorAll("input[name='u-perm']:checked")).map(el => el.value);
    await Store.api("POST", "/users", {
      name, phone, username, password, role, branch,
      permissions: role === "admin" ? perms : ["all"]
    });
    toast("ادمین جدید با موفقیت اضافه شد.");
    loadData();
  };

  window.deleteUserDoc = async function (uname) {
    if (confirm(`آیا از حذف کاربر ${uname} مطمئن هستید؟`)) {
      await Store.api("DELETE", `/users/${encodeURIComponent(uname)}`);
      toast("کاربر حذف شد.");
      loadData();
    }
  };

  /* ------------------- ۱۰. تنظیمات مجموعه، تنظیمات شخصی و پورتال‌ها ------------------- */
  function renderProfile(container) {
    const roleLabel = { manager: "مدیر کل", admin: "ادمین شعبه", teacher: "مدرس", student: "هنرجو" }[currentUser.role] || currentUser.role;
    const branchLabel = currentUser.branch === "all" ? "همه شعبات" : (currentUser.branch === "minudasht" ? "مینودشت" : "گنبدکاووس");
    const theme = document.documentElement.getAttribute("data-theme") || "light";

    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header">
          <div class="card-title">${icon("user")} تنظیمات شخصی و حساب کاربری</div>
          <span class="badge-tag sky">${esc(roleLabel)} · ${esc(branchLabel)}</span>
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label>نام کاربری</label>
            <input value="${esc(currentUser.username || "")}" dir="ltr" disabled style="opacity:0.75;">
          </div>
          <div class="form-group">
            <label>نقش و شعبه</label>
            <input value="${esc(roleLabel)} — ${esc(branchLabel)}" disabled style="opacity:0.75;">
          </div>
          <div class="form-group">
            <label>نام و نام خانوادگی *</label>
            <input id="prof-name" value="${esc(currentUser.name || "")}" placeholder="نام کامل خود را وارد کنید">
          </div>
          <div class="form-group">
            <label>شماره تماس</label>
            <input id="prof-phone" type="tel" dir="ltr" value="${esc(currentUser.phone || "")}" placeholder="0911...">
          </div>
          <div class="form-group">
            <label>رمز عبور جدید (در صورت نیاز به تغییر)</label>
            <input id="prof-pass" type="password" dir="ltr" placeholder="حداقل ۶ کاراکتر" autocomplete="new-password">
          </div>
          <div class="form-group">
            <label>تکرار رمز عبور جدید</label>
            <input id="prof-pass2" type="password" dir="ltr" placeholder="تکرار رمز عبور" autocomplete="new-password">
          </div>
          <div class="form-group">
            <label>حالت نمایش برنامه</label>
            <select id="prof-theme" onchange="setThemeMode(this.value)">
              <option value="light" ${theme === "light" ? "selected" : ""}>روشن (مرواریدی)</option>
              <option value="dark" ${theme === "dark" ? "selected" : ""}>تاریک (حالت شب)</option>
            </select>
          </div>
        </div>

        <button class="btn btn-primary" onclick="savePersonalSettings()">${icon("check")} ذخیره اطلاعات شخصی</button>
      </div>
    `;
  }

  window.setThemeMode = function (mode) {
    const next = mode === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("avaye_theme", next);
    renderHeader();
  };

  window.savePersonalSettings = async function () {
    const name = ($("prof-name")?.value || "").trim();
    const phone = ($("prof-phone")?.value || "").trim();
    const pass = ($("prof-pass")?.value || "").trim();
    const pass2 = ($("prof-pass2")?.value || "").trim();
    if (!name) return toast("نام و نام خانوادگی نمی‌تواند خالی باشد.");
    if (pass && pass.length < 6) return toast("رمز عبور باید حداقل ۶ کاراکتر باشد.");
    if (pass !== pass2) return toast("رمز عبور جدید و تکرار آن یکسان نیست.");

    const payload = { name, phone };
    if (pass) payload.password = pass;

    try {
      const res = await Store.api("PATCH", "/profile", payload, { silent: true });
      if (res && res.username) {
        currentUser = { ...currentUser, ...res };
        Store.updateSessionUser(res);
      } else {
        currentUser = { ...currentUser, name, phone };
        Store.updateSessionUser({ name, phone });
      }
      toast("اطلاعات شخصی با موفقیت ذخیره شد.");
      if ($("prof-pass")) $("prof-pass").value = "";
      if ($("prof-pass2")) $("prof-pass2").value = "";
      renderHeader();
      renderDrawer();
    } catch (e) {
      if (currentUser && currentUser.role === "manager") {
        try {
          const updated = await Store.api("PATCH", `/users/${encodeURIComponent(currentUser.username)}`, payload);
          currentUser = { ...currentUser, ...(updated || { name, phone }) };
          Store.updateSessionUser(currentUser);
          toast("اطلاعات شخصی در سرور ذخیره شد.");
          if ($("prof-pass")) $("prof-pass").value = "";
          if ($("prof-pass2")) $("prof-pass2").value = "";
          renderHeader();
          renderDrawer();
          return;
        } catch (err2) {
          toast(err2.message || "خطا در ذخیره اطلاعات");
          return;
        }
      }
      toast(e.message || "برای ذخیره اطلاعات شخصی این نقش، مسیر /api/profile باید روی سرور سایت فعال باشد.");
    }
  };

  function renderSettings(container) {
    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header"><div class="card-title">${icon("settings")} تنظیمات مجموعه</div></div>
        <div class="form-grid">
          <div class="form-group"><label>نام مجموعه</label><input id="set-name" value="${esc(settings.academyName || "")}"></div>
          <div class="form-group"><label>نام کوتاه</label><input id="set-short" value="${esc(settings.shortName || "")}"></div>
          <div class="form-group"><label>نام مدیر</label><input id="set-mgr" value="${esc(settings.managerName || "")}"></div>
          <div class="form-group"><label>تلفن مرکزی</label><input id="set-phone" dir="ltr" value="${esc(settings.phone || "")}"></div>
        </div>
        <button class="btn btn-primary" onclick="saveGeneralSettings()">${icon("check")} ذخیره تنظیمات</button>
      </div>
    `;
  }

  window.saveGeneralSettings = async function () {
    await Store.saveSettings({
      academyName: $("set-name").value.trim(),
      shortName: $("set-short").value.trim(),
      managerName: $("set-mgr").value.trim(),
      phone: $("set-phone").value.trim()
    });
    settings = Store.getSettings();
    toast("تنظیمات ذخیره شد.");
    renderHeader();
  };

  function renderTeacherClasses(c) { renderClasses(c); }
  function renderTeacherStudents(container) {
    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header"><div class="card-title">${icon("graduation-cap")} هنرجویان من (${fa(cache.students.length)})</div></div>
        <div class="table-wrapper">
          <table>
            <thead><tr><th>نام</th><th>تلفن</th><th>نام پدر</th><th>کلاس</th></tr></thead>
            <tbody>
              ${cache.students.map(s => {
                const cls = cache.classes.find(k => k.id === s.cid);
                return `<tr><td><b>${esc(s.name)}</b></td><td dir="ltr">${esc(s.phone)}</td><td>${esc(s.father || "-")}</td><td>${esc(cls ? cls.name : s.cid)}</td></tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderStudentClasses(container) {
    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header"><div class="card-title">${icon("book-open")} کلاس‌های من</div></div>
        ${cache.classes.map(k => `<div style="padding:12px; background:var(--glass-bg-subtle); border-radius:var(--radius-md); margin-bottom:8px;"><b>${esc(k.name)}</b> · ${esc(k.day)} ساعت ${esc(k.time)}</div>`).join("")}
      </div>
    `;
  }

  function renderStudentAttendance(container) {
    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header"><div class="card-title">${icon("check-square")} حضور و غیاب من</div></div>
        <div class="table-wrapper"><table><thead><tr><th>تاریخ</th><th>وضعیت</th></tr></thead><tbody>
          ${cache.attendance.map(a => `<tr><td>${getJalaliDateStr(a.date)}</td><td>${esc(a.status)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>
    `;
  }

  function renderStudentPayments(container) {
    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header"><div class="card-title">${icon("credit-card")} سوابق شهریه من</div></div>
        <div class="table-wrapper"><table><thead><tr><th>ماه</th><th>تاریخ</th><th>مبلغ</th></tr></thead><tbody>
          ${cache.payments.map(p => `<tr><td>${esc(p.month)}</td><td>${getJalaliDateStr(p.date)}</td><td>${fa(p.amount)} تومان</td></tr>`).join("")}
        </tbody></table></div>
      </div>
    `;
  }

  function renderStudentProfile(container) {
    const s = cache.students[0] || {};
    container.innerHTML = `
      <div class="glass-card">
        <div class="card-header"><div class="card-title">${icon("user")} پرونده شخصی</div></div>
        <div class="form-grid">
          <div><b>نام:</b> ${esc(s.name || currentUser.name)}</div>
          <div><b>تلفن:</b> ${esc(s.phone || currentUser.phone)}</div>
          <div><b>شعبه:</b> ${esc(s.branch || "-")}</div>
        </div>
      </div>
    `;
  }

  window.deleteDoc = async function (col, id) {
    if (confirm("آیا از حذف این مورد اطمینان دارید؟")) {
      await Store.api("DELETE", `/c/${col}/${id}`);
      toast("مورد حذف شد.");
      loadData();
    }
  };

  window.openBackupModal = function () {
    $("modal-container").innerHTML = `
      <div class="modal-overlay" onclick="closeModal()">
        <div class="modal-content" onclick="event.stopPropagation()">
          <div class="modal-header">
            <h3>${icon("database", "icon-neon")} پایگاه داده و پشتیبان</h3>
            <button class="icon-btn" onclick="closeModal()">${icon("x")}</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:12px;">
            <div style="padding:12px; background:var(--glass-bg-subtle); border-radius:var(--radius-md); font-size:13px;">
              وضعیت اتصال: <b>${Store.isServer() ? "متصل به دیتابیس آنلاین سایت (amirimusic.ir)" : "عدم اتصال"}</b>
            </div>
            <button class="btn btn-primary" onclick="downloadBackup()">${icon("download")} دریافت نسخه پشتیبان (JSON)</button>
            <div>
              <label style="font-size:12px; font-weight:700; display:block; margin-bottom:6px;">بازیابی فایل پشتیبان:</label>
              <input type="file" accept=".json" onchange="restoreBackup(event)">
            </div>
          </div>
        </div>
      </div>
    `;
  };

  window.downloadBackup = async function () {
    const data = await Store.api("GET", "/backup");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `amiri-music-backup-${todayIso()}.json`;
    a.click();
    toast("فایل پشتیبان دریافت شد.");
  };

  window.restoreBackup = async function (e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        await Store.api("POST", "/restore", JSON.parse(ev.target.result));
        toast("بازیابی انجام شد.");
        closeModal();
        loadData();
      } catch { toast("فایل نامعتبر است."); }
    };
    reader.readAsText(file);
  };

  /* ------------------- ۱۱. ورود اطلاعات از فایل اکسل (همراه با اعتبارسنجی دقیق) ------------------- */
  let pendingExcelImport = null;

  function toLatinDigits(s) {
    return String(s ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  }
  function normText(s) {
    return String(s ?? "").replace(/\u200c/g, " ").replace(/\s+/g, " ").trim();
  }
  function hasLetters(s) {
    return /[\u0600-\u06FFa-zA-Z]/.test(String(s ?? ""));
  }
  function parseStrictInt(val) {
    if (typeof val === "number" && Number.isFinite(val)) return Math.round(val);
    const cleaned = toLatinDigits(String(val ?? "")).replace(/[,٬\s]/g, "").trim();
    if (!/^-?\d+$/.test(cleaned)) return null;
    return parseInt(cleaned, 10);
  }
  function parseExcelTime(val) {
    if (typeof val === "number" && val >= 0 && val < 1) {
      const mins = Math.round(val * 24 * 60);
      return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
    }
    const s = toLatinDigits(String(val ?? "")).trim();
    const m = s.match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    const h = +m[1], mi = +m[2];
    if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
    return `${pad(h)}:${pad(mi)}`;
  }
  function parseBranchVal(val) {
    const v = normText(val).toLowerCase();
    if (v === "گنبدکاووس" || v === "گنبد" || v === "gonbad") return "gonbad";
    if (v === "مینودشت" || v === "minudasht") return "minudasht";
    return null;
  }
  function isValidNid(nid) {
    if (!/^\d{10}$/.test(nid) || /^(\d)\1{9}$/.test(nid)) return false;
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += (+nid[i]) * (10 - i);
    const r = sum % 11;
    return (+nid[9]) === (r < 2 ? r : 11 - r);
  }

  const EXCEL_SCHEMAS = {
    teachers: {
      title: "اساتید",
      fileName: "sample-teachers.xlsx",
      cols: [
        { key: "name", header: "نام و نام خانوادگی", type: "متن", hint: "نام کامل استاد با حروف (نه فقط عدد)" },
        { key: "instrument", header: "تخصص / ساز", type: "متن", hint: "مثلاً: مدرس گیتار" },
        { key: "phone", header: "شماره تماس", type: "موبایل ۱۱ رقمی", hint: "با 09 شروع شود (مثلاً 09111234567)" },
        { key: "pct", header: "درصد سهم استاد", type: "عدد (۱ تا ۱۰۰)", hint: "فقط عدد بین ۱ تا ۱۰۰ (مثلاً 45 یا 60)" },
        { key: "branch", header: "شعبه", type: "متن دقیق", hint: "فقط «گنبدکاووس» یا «مینودشت»" }
      ],
      sample: ["آقای پوریا صادقی", "مدرس سنتور", "09111234567", 45, "گنبدکاووس"]
    },
    classes: {
      title: "کلاس‌ها و دوره‌ها",
      fileName: "sample-classes.xlsx",
      cols: [
        { key: "name", header: "عنوان کلاس", type: "متن", hint: "نام دوره و کلاس (مثلاً: دوره گیتار — آقای سرابی)" },
        { key: "inst", header: "ساز", type: "متن", hint: "نام ساز یا عنوان کوتاه (مثلاً: گیتار ( 4 جلسه ای ))" },
        { key: "teacherName", header: "نام استاد", type: "متن (مطابق لیست اساتید)", hint: "نام دقیق استادی که قبلاً در بخش اساتید ثبت شده است" },
        { key: "branch", header: "شعبه", type: "متن دقیق", hint: "فقط «گنبدکاووس» یا «مینودشت»" },
        { key: "day", header: "روز برگزاری", type: "روز هفته", hint: "شنبه، یکشنبه، دوشنبه، سه‌شنبه، چهارشنبه، پنجشنبه یا جمعه" },
        { key: "time", header: "از ساعت", type: "ساعت (HH:MM)", hint: "فرمت ۲۴ ساعته مثل 16:00" },
        { key: "timeTo", header: "تا ساعت", type: "ساعت (HH:MM)", hint: "بزرگ‌تر از ساعت شروع، مثل 21:00" },
        { key: "sessions", header: "تعداد جلسات", type: "عدد (۱ تا ۳۱)", hint: "تعداد جلسات ماهانه مثل 4 یا 5" },
        { key: "fee", header: "شهریه ماهانه", type: "عدد (تومان)", hint: "فقط عدد بدون حروف (مثلاً 2500000)" }
      ],
      sample: ["دوره گیتار تست — آقای سرابی (مینودشت)", "گیتار ( 4 جلسه ای )", "آقای سرابی", "مینودشت", "یکشنبه", "16:00", "20:00", 4, 2200000]
    },
    students: {
      title: "هنرجویان",
      fileName: "sample-students.xlsx",
      cols: [
        { key: "name", header: "نام و نام خانوادگی", type: "متن", hint: "نام و نام خانوادگی هنرجو با حروف" },
        { key: "phone", header: "شماره تماس", type: "موبایل ۱۱ رقمی", hint: "با 09 شروع شود (مثلاً 09111234567)" },
        { key: "className", header: "نام کلاس", type: "متن (مطابق لیست کلاس‌ها)", hint: "عنوان دقیق کلاسی که قبلاً در بخش کلاس‌ها ثبت شده است" },
        { key: "fee", header: "شهریه ماهانه", type: "عدد (تومان)", hint: "فقط عدد به تومان (مثلاً 2500000)" },
        { key: "nid", header: "کد ملی", type: "کد ملی ۱۰ رقمی معتبر", hint: "۱۰ رقم معتبر بدون خط تیره" },
        { key: "father", header: "نام پدر", type: "متن", hint: "نام پدر با حروف" },
        { key: "birth", header: "تاریخ تولد", type: "تاریخ شمسی", hint: "فرمت 1390/05/21" },
        { key: "status", header: "وضعیت ثبت‌نام", type: "متن دقیق", hint: "فقط «قطعی» یا «پیش‌ثبت‌نام»" },
        { key: "address", header: "آدرس", type: "متن", hint: "نشانی محل سکونت یا توضیح کوتاه" }
      ],
      sample: ["آرین کاظمی", "09115678901", "دوره گیتار — آقای سرابی (مینودشت)", 2750000, "0012345678", "رضا", "1390/05/21", "قطعی", "مینودشت، خیابان ولیعصر"]
    },
    products: {
      title: "محصولات فروشگاه",
      fileName: "sample-products.xlsx",
      cols: [
        { key: "name", header: "نام محصول", type: "متن", hint: "نام و مدل ساز یا کالا" },
        { key: "cat", header: "دسته‌بندی", type: "متن", hint: "مثلاً: گیتار، پیانو و کیبورد، لوازم جانبی و قطعات" },
        { key: "stock", header: "موجودی", type: "عدد صحیح (۰ یا بیشتر)", hint: "فقط عدد صحیح (مثلاً 5)" },
        { key: "sellPrice", header: "قیمت فروش", type: "عدد (تومان)", hint: "عدد بزرگ‌تر از صفر (مثلاً 7950000)" },
        { key: "buyPrice", header: "قیمت خرید", type: "عدد (تومان)", hint: "عدد صفر یا بیشتر (مثلاً 6400000)" },
        { key: "code", header: "کد کالا", type: "متن / کد", hint: "کد یکتای کالا مثل GTR-C40" },
        { key: "branch", header: "شعبه", type: "متن دقیق", hint: "فقط «گنبدکاووس» یا «مینودشت»" }
      ],
      sample: ["گیتار کلاسیک یاماها C40", "گیتار", 6, 7950000, 6400000, "GTR-C40", "گنبدکاووس"]
    }
  };

  window.openExcelImportModal = function (col) {
    const schema = EXCEL_SCHEMAS[col];
    if (!schema) return;
    pendingExcelImport = null;
    $("modal-container").innerHTML = `
      <div class="modal-overlay" onclick="closeModal()">
        <div class="modal-content" onclick="event.stopPropagation()" style="max-width:780px;">
          <div class="modal-header">
            <h3>${icon("upload", "icon-neon")} ورود گروهی ${esc(schema.title)} از فایل اکسل</h3>
            <button class="icon-btn" onclick="closeModal()">${icon("x")}</button>
          </div>
          <div style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px; line-height:1.8;">
            همه ستون‌های زیر باید در ردیف اول فایل اکسل موجود باشند و <b>تمام خانه‌ها در هر ردیف با فرمت صحیح پر شده باشند</b>:
          </div>
          <div class="table-wrapper" style="max-height:200px; overflow:auto; margin-bottom:12px;">
            <table>
              <thead><tr><th>نام ستون در اکسل</th><th>نوع داده</th><th>راهنما و شرط</th></tr></thead>
              <tbody>
                ${schema.cols.map(c => `<tr><td><b>${esc(c.header)}</b></td><td><span class="badge-tag sky">${esc(c.type)}</span></td><td style="font-size:11.5px;">${esc(c.hint)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-bottom:14px;">
            <button class="btn btn-glass" onclick="downloadExcelTemplate('${col}')">${icon("download")} دانلود فایل نمونه اکسل (.xlsx)</button>
            <label class="btn btn-primary" style="cursor:pointer; margin:0;">
              ${icon("upload")} انتخاب فایل اکسل (.xlsx / .csv)
              <input type="file" accept=".xlsx,.xls,.csv" style="display:none;" onchange="handleExcelFile('${col}', event)">
            </label>
          </div>
          <div id="excel-validation-result"></div>
        </div>
      </div>
    `;
  };

  window.downloadExcelTemplate = function (col) {
    const schema = EXCEL_SCHEMAS[col];
    if (!schema || typeof XLSX === "undefined") return toast("کتابخانه اکسل بارگذاری نشده است.");
    const rows = [schema.cols.map(c => c.header), schema.sample];
    if (col === "classes" && cache.teachers.length) rows[1][2] = cache.teachers[0].name;
    if (col === "students" && cache.classes.length) {
      rows[1][2] = cache.classes[0].name;
      rows[1][3] = cache.classes[0].fee || 2500000;
    }
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = schema.cols.map(() => ({ wch: 24 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, schema.title);
    XLSX.writeFile(wb, schema.fileName);
    toast("فایل نمونه اکسل دانلود شد.");
  };

  window.handleExcelFile = async function (col, evt) {
    const file = evt.target.files?.[0];
    const resBox = $("excel-validation-result");
    if (!file || !resBox) return;
    if (typeof XLSX === "undefined") return toast("کتابخانه اکسل بارگذاری نشده است.");

    const schema = EXCEL_SCHEMAS[col];
    pendingExcelImport = null;
    try {
      const buf = await file.arrayBuffer();
      const wb = /\.csv$/i.test(file.name)
        ? XLSX.read(new TextDecoder("utf-8").decode(buf), { type: "string" })
        : XLSX.read(buf, { type: "array" });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) {
        resBox.innerHTML = `<div style="padding:12px; border-radius:var(--radius-md); background:rgba(244,63,94,0.14); color:var(--rose);">فایل اکسل خالی است و هیچ شیتی ندارد.</div>`;
        return;
      }
      const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: "" });
      if (!aoa || aoa.length < 2) {
        resBox.innerHTML = `<div style="padding:12px; border-radius:var(--radius-md); background:rgba(244,63,94,0.14); color:var(--rose);">فایل باید علاوه بر ردیف عنوان (ردیف ۱)، حداقل یک ردیف داده داشته باشد.</div>`;
        return;
      }

      const headers = aoa[0].map(h => normText(h));
      const colIdx = {};
      const missingCols = [];
      schema.cols.forEach(c => {
        const idx = headers.findIndex(h => h === normText(c.header) || h.toLowerCase() === c.key.toLowerCase());
        if (idx === -1) missingCols.push(c.header);
        else colIdx[c.key] = idx;
      });
      if (missingCols.length) {
        resBox.innerHTML = `
          <div style="padding:12px; border-radius:var(--radius-md); background:rgba(244,63,94,0.14); font-size:12.5px; line-height:1.8;">
            <b style="color:var(--rose);">ستون‌های الزامی زیر در ردیف اول فایل اکسل پیدا نشدند:</b><br>
            ${missingCols.map(m => `• «<b>${esc(m)}</b>»`).join("<br>")}
            <div style="margin-top:6px; color:var(--text-muted);">پیشنهاد: فایل نمونه اکسل را دانلود کنید و داده‌ها را دقیقاً زیر همان ستون‌ها وارد کنید.</div>
          </div>`;
        return;
      }

      const errors = [];
      const validRows = [];
      const addErr = (rowNum, colHeader, val, msg, fix) => errors.push({ rowNum, colHeader, val: String(val ?? ""), msg, fix });

      const tByName = new Map(cache.teachers.map(t => [normText(t.name).toLowerCase(), t]));
      const cByName = new Map(cache.classes.map(c => [normText(c.name).toLowerCase(), c]));
      const seenNids = new Set();
      const seenCodes = new Set(cache.products.map(p => String(p.code || "").trim().toLowerCase()).filter(Boolean));

      for (let i = 1; i < aoa.length; i++) {
        const raw = aoa[i];
        if (!raw || raw.every(cell => String(cell ?? "").trim() === "")) continue;
        const rowNum = i + 1;
        const getVal = (k) => raw[colIdx[k]];
        const rowObj = {};
        let rowHasEmpty = false;

        schema.cols.forEach(c => {
          const v = getVal(c.key);
          if (String(v ?? "").trim() === "") {
            addErr(rowNum, c.header, "—", "این فیلد خالی است.", `مقدار معتبر (${c.type}) را در این خانه وارد کنید.`);
            rowHasEmpty = true;
          }
        });
        if (rowHasEmpty) continue;

        if (col === "teachers") {
          const name = normText(getVal("name"));
          const inst = normText(getVal("instrument"));
          const phone = toLatinDigits(String(getVal("phone"))).replace(/[\s-]/g, "");
          const pct = parseStrictInt(getVal("pct"));
          const bk = parseBranchVal(getVal("branch"));
          if (!hasLetters(name) || name.length < 2) addErr(rowNum, "نام و نام خانوادگی", name, "نام استاد باید متن معتبر با حروف باشد (نه فقط عدد).", "نام و نام خانوادگی استاد را با حروف بنویسید.");
          if (!hasLetters(inst)) addErr(rowNum, "تخصص / ساز", inst, "تخصص باید متن معتبر با حروف باشد.", "مثلاً بنویسید: مدرس گیتار");
          if (!/^09\d{9}$/.test(phone)) addErr(rowNum, "شماره تماس", getVal("phone"), "شماره موبایل معتبر نیست.", "شماره ۱۱ رقمی با 09 وارد کنید (مثلاً 09111234567).");
          if (pct === null || pct < 1 || pct > 100) addErr(rowNum, "درصد سهم استاد", getVal("pct"), "درصد باید عدد صحیح بین ۱ تا ۱۰۰ باشد.", "فقط عدد بدون علامت ٪ بنویسید (مثلاً 45).");
          if (!bk) addErr(rowNum, "شعبه", getVal("branch"), "نام شعبه معتبر نیست.", "دقیقاً «گنبدکاووس» یا «مینودشت» بنویسید.");
          Object.assign(rowObj, { name, instrument: inst, phone, pct, branchKey: bk, branch: bk === "minudasht" ? "مینودشت" : "گنبدکاووس" });
        } else if (col === "classes") {
          const name = normText(getVal("name"));
          const inst = normText(getVal("inst"));
          const tName = normText(getVal("teacherName"));
          const teacher = tByName.get(tName.toLowerCase());
          const bk = parseBranchVal(getVal("branch"));
          const dayRaw = normText(getVal("day"));
          const dayValid = DAYS.includes(dayRaw);
          const time = parseExcelTime(getVal("time"));
          const timeTo = parseExcelTime(getVal("timeTo"));
          const sessions = parseStrictInt(getVal("sessions"));
          const fee = parseStrictInt(getVal("fee"));
          if (!hasLetters(name)) addErr(rowNum, "عنوان کلاس", name, "عنوان کلاس باید متن معتبر باشد.", "نام دوره را با حروف بنویسید.");
          if (!hasLetters(inst)) addErr(rowNum, "ساز", inst, "نام ساز باید متن معتبر باشد.", "نام ساز را با حروف بنویسید.");
          if (!teacher) addErr(rowNum, "نام استاد", tName, "استاد در سیستم پیدا نشد.", "ابتدا استاد را در بخش اساتید ثبت کنید یا نام دقیقش را بنویسید.");
          if (!bk) addErr(rowNum, "شعبه", getVal("branch"), "شعبه نامعتبر است.", "فقط «گنبدکاووس» یا «مینودشت» بنویسید.");
          if (!dayValid) addErr(rowNum, "روز برگزاری", dayRaw, "نام روز هفته معتبر نیست.", "یکی از روزهای شنبه تا جمعه را دقیق بنویسید.");
          if (!time) addErr(rowNum, "از ساعت", getVal("time"), "فرمت ساعت شروع نامعتبر است.", "به شکل HH:MM مثل 16:00 بنویسید.");
          if (!timeTo) addErr(rowNum, "تا ساعت", getVal("timeTo"), "فرمت ساعت پایان نامعتبر است.", "به شکل HH:MM مثل 20:00 بنویسید.");
          if (time && timeTo && timeTo <= time) addErr(rowNum, "تا ساعت", `${time} - ${timeTo}`, "ساعت پایان باید بزرگ‌تر از ساعت شروع باشد.", "ساعت پایان را بعد از ساعت شروع قرار دهید.");
          if (sessions === null || sessions < 1 || sessions > 31) addErr(rowNum, "تعداد جلسات", getVal("sessions"), "تعداد جلسات باید عدد صحیح بین ۱ تا ۳۱ باشد.", "مثلاً عدد 4 یا 5 بنویسید.");
          if (fee === null || fee < 0) addErr(rowNum, "شهریه ماهانه", getVal("fee"), "شهریه باید عدد صحیح (بدون حروف) باشد.", "فقط مبلغ عددی به تومان وارد کنید (مثلاً 2500000).");
          Object.assign(rowObj, { name, inst, tid: teacher ? teacher.id : "", teacherName: tName, branchKey: bk, day: dayRaw, time, timeTo, sessions, fee });
        } else if (col === "students") {
          const name = normText(getVal("name"));
          const phone = toLatinDigits(String(getVal("phone"))).replace(/[\s-]/g, "");
          const className = normText(getVal("className"));
          const cls = cByName.get(className.toLowerCase());
          const fee = parseStrictInt(getVal("fee"));
          const nid = toLatinDigits(String(getVal("nid"))).replace(/\D/g, "");
          const father = normText(getVal("father"));
          const birth = toLatinDigits(String(getVal("birth"))).trim().replace(/-/g, "/");
          const statusRaw = normText(getVal("status"));
          const status = (statusRaw === "قطعی" || statusRaw.toLowerCase() === "paid") ? "paid" : ((statusRaw === "پیش‌ثبت‌نام" || statusRaw === "پیش ثبت نام" || statusRaw.toLowerCase() === "pre") ? "pre" : null);
          const address = normText(getVal("address"));
          if (!hasLetters(name) || name.length < 2) addErr(rowNum, "نام و نام خانوادگی", name, "نام هنرجو باید متن معتبر با حروف باشد.", "نام و نام خانوادگی را با حروف بنویسید.");
          if (!/^09\d{9}$/.test(phone)) addErr(rowNum, "شماره تماس", getVal("phone"), "شماره موبایل معتبر نیست.", "شماره ۱۱ رقمی با 09 وارد کنید.");
          if (!cls) addErr(rowNum, "نام کلاس", className, "کلاس در سیستم پیدا نشد.", "عنوان دقیق کلاس را مطابق بخش «کلاس‌ها و دوره‌ها» وارد کنید.");
          if (fee === null || fee < 0) addErr(rowNum, "شهریه ماهانه", getVal("fee"), "شهریه باید عدد صحیح (بدون حروف) باشد.", "مبلغ عددی به تومان وارد کنید.");
          if (!isValidNid(nid)) addErr(rowNum, "کد ملی", getVal("nid"), "کد ملی ۱۰ رقمی معتبر نیست.", "کد ملی ۱۰ رقمی صحیح را وارد کنید (در اکسل ستون کد ملی را Text بگذارید تا صفر اول حذف نشود).");
          else if (seenNids.has(nid)) addErr(rowNum, "کد ملی", nid, "این کد ملی در همین فایل اکسل تکرار شده است.", "تکرار ردیف را بررسی و حذف کنید.");
          else seenNids.add(nid);
          if (!hasLetters(father)) addErr(rowNum, "نام پدر", father, "نام پدر باید متن معتبر با حروف باشد.", "نام پدر را با حروف بنویسید.");
          if (!/^1[34]\d{2}\/(0?[1-9]|1[0-2])\/(0?[1-9]|[12]\d|3[01])$/.test(birth)) addErr(rowNum, "تاریخ تولد", getVal("birth"), "فرمت تاریخ تولد معتبر نیست.", "تاریخ شمسی به فرمت 1390/05/21 وارد کنید.");
          if (!status) addErr(rowNum, "وضعیت ثبت‌نام", statusRaw, "وضعیت ثبت‌نام نامعتبر است.", "دقیقاً «قطعی» یا «پیش‌ثبت‌نام» بنویسید.");
          if (!hasLetters(address) && address.length < 3) addErr(rowNum, "آدرس", address, "آدرس معتبر وارد نشده است.", "نشانی کامل‌تر یا توضیح متنی بنویسید.");
          Object.assign(rowObj, { name, phone, cid: cls ? cls.id : "", className, fee, nid, father, birth, status, address });
        } else if (col === "products") {
          const name = normText(getVal("name"));
          const cat = normText(getVal("cat"));
          const stock = parseStrictInt(getVal("stock"));
          const sellPrice = parseStrictInt(getVal("sellPrice"));
          const buyPrice = parseStrictInt(getVal("buyPrice"));
          const code = normText(getVal("code"));
          const bk = parseBranchVal(getVal("branch"));
          if (!hasLetters(name)) addErr(rowNum, "نام محصول", name, "نام محصول باید متن معتبر با حروف باشد.", "نام ساز یا محصول را بنویسید.");
          if (!hasLetters(cat)) addErr(rowNum, "دسته‌بندی", cat, "دسته‌بندی باید متن معتبر با حروف باشد.", "مثلاً بنویسید: گیتار");
          if (stock === null || stock < 0) addErr(rowNum, "موجودی", getVal("stock"), "موجودی باید عدد صحیح (۰ یا بیشتر) باشد.", "فقط عدد صحیح وارد کنید.");
          if (sellPrice === null || sellPrice <= 0) addErr(rowNum, "قیمت فروش", getVal("sellPrice"), "قیمت فروش باید عدد بزرگ‌تر از صفر باشد.", "مبلغ فروش را به عدد وارد کنید.");
          if (buyPrice === null || buyPrice < 0) addErr(rowNum, "قیمت خرید", getVal("buyPrice"), "قیمت خرید باید عدد صحیح (۰ یا بیشتر) باشد.", "مبلغ خرید را به عدد وارد کنید.");
          if (code.length < 2) addErr(rowNum, "کد کالا", code, "کد کالا خیلی کوتاه است.", "کد کالا مثل GTR-C40 بنویسید.");
          else if (seenCodes.has(code.toLowerCase())) addErr(rowNum, "کد کالا", code, "این کد کالا قبلاً ثبت شده یا در فایل تکراری است.", "کد یکتای دیگری وارد کنید.");
          else seenCodes.add(code.toLowerCase());
          if (!bk) addErr(rowNum, "شعبه", getVal("branch"), "شعبه نامعتبر است.", "دقیقاً «گنبدکاووس» یا «مینودشت» بنویسید.");
          Object.assign(rowObj, { name, cat, stock, sellPrice, buyPrice, code, branchKey: bk, branch: bk === "minudasht" ? "مینودشت" : "گنبدکاووس" });
        }

        if (!errors.some(e => e.rowNum === rowNum)) validRows.push(rowObj);
      }

      if (errors.length) {
        resBox.innerHTML = `
          <div style="padding:12px; border-radius:var(--radius-md); background:rgba(244,63,94,0.14); font-size:12.5px; margin-bottom:10px;">
            <b style="color:var(--rose);">فایل دارای ${fa(errors.length)} خطا است و ثبت نشد.</b>
            موارد زیر را در فایل اکسل اصلاح کرده و دوباره بارگذاری کنید:
          </div>
          <div class="table-wrapper" style="max-height:260px; overflow:auto;">
            <table>
              <thead><tr><th>ردیف اکسل</th><th>ستون</th><th>مقدار</th><th>مشکل</th><th>راهنمای اصلاح</th></tr></thead>
              <tbody>
                ${errors.slice(0, 60).map(e => `
                  <tr>
                    <td><b>${fa(e.rowNum)}</b></td>
                    <td>${esc(e.colHeader)}</td>
                    <td dir="ltr">${esc(e.val)}</td>
                    <td style="color:var(--rose);">${esc(e.msg)}</td>
                    <td style="font-size:11.5px;">${esc(e.fix)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        `;
        return;
      }

      if (!validRows.length) {
        resBox.innerHTML = `<div style="padding:12px; border-radius:var(--radius-md); background:rgba(245,158,11,0.14);">هیچ ردیف داده‌ای برای ثبت یافت نشد.</div>`;
        return;
      }

      pendingExcelImport = { col, rows: validRows };
      resBox.innerHTML = `
        <div style="padding:12px; border-radius:var(--radius-md); background:rgba(16,185,129,0.14); font-size:13px; margin-bottom:12px;">
          <b style="color:var(--emerald);">فایل کاملاً معتبر است!</b>
          تعداد <b>${fa(validRows.length)}</b> ردیف بدون خطا آماده ثبت در دیتابیس است.
        </div>
        <button class="btn btn-primary" style="width:100%;" onclick="confirmExcelImport()">${icon("check")} تایید و ثبت نهایی ${fa(validRows.length)} ردیف در سیستم</button>
      `;
    } catch (err) {
      resBox.innerHTML = `<div style="padding:12px; border-radius:var(--radius-md); background:rgba(244,63,94,0.14); color:var(--rose);">خطا در خواندن فایل اکسل: مطمئن شوید فایل سالم و با فرمت xlsx/xls/csv است.</div>`;
    }
  };

  window.confirmExcelImport = async function () {
    if (!pendingExcelImport) return;
    const { col, rows } = pendingExcelImport;
    const res = await Store.api("POST", `/import/${col}`, { rows });
    pendingExcelImport = null;
    closeModal();
    toast(`${fa(res.imported || rows.length)} ردیف با موفقیت وارد شد.`);
    loadData();
  };

  async function init() {
    document.documentElement.setAttribute("data-theme", localStorage.getItem("avaye_theme") || "light");
    const modalCont = $("modal-container");
    if (modalCont && typeof MutationObserver !== "undefined") {
      new MutationObserver(() => enhanceSelects(modalCont)).observe(modalCont, { childList: true });
    }
    const initial = await Store.init();
    currentUser = initial.user;
    settings = initial.settings;
    if (currentUser) await loadData();
    else renderAuth();
  }

  window.addEventListener("DOMContentLoaded", init);
})();
