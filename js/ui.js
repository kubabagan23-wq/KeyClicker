/* ===========================================================
   KeyClicker shared UI: theme, language, top bar, menu, footer,
   notifications, toasts, modals and the avatar picker.
   =========================================================== */
(function () {
  const api = window.KCApi, G = window.KCGame, cfg = window.KC_CONFIG;
  const UI = {};
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  UI.store = store;

  /* ---------- helpers ---------- */
  UI.esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  UI.$ = (sel, root = document) => root.querySelector(sel);
  UI.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  UI.icons = (root) => { if (window.lucide) window.lucide.createIcons({ attrs: { "aria-hidden": "true" } }); };
  UI.fmtTime = (sec) => { sec = Math.round(sec); const m = Math.floor(sec / 60), s = sec % 60; return m ? `${m}m ${s}s` : `${s}s`; };
  UI.timeAgo = (iso) => {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    const lang = KC_getLang();
    try {
      const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
      if (s < 60) return rtf.format(-Math.round(s), "second");
      if (s < 3600) return rtf.format(-Math.round(s / 60), "minute");
      if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
      return rtf.format(-Math.round(s / 86400), "day");
    } catch (e) { return new Date(iso).toLocaleDateString(); }
  };

  /* ---------- theme ---------- */
  function hexToRgb(h) { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map((c) => c + c).join(""); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgbToHex(r, g, b) { return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join(""); }
  function mix(hex, other, amt) { const a = hexToRgb(hex), b = hexToRgb(other); return rgbToHex(a[0] + (b[0] - a[0]) * amt, a[1] + (b[1] - a[1]) * amt, a[2] + (b[2] - a[2]) * amt); }
  function luminance(hex) { return hexToRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0); }
  UI.THEMES = [
    { name: "KeyClicker", bg: "#4C4A53" }, { name: "Midnight", bg: "#1E1B2E" }, { name: "Ocean", bg: "#1D3F66" },
    { name: "Forest", bg: "#2F4F45" }, { name: "Berry", bg: "#5A2E4A" }, { name: "Paper", bg: "#F3F1F6" }, { name: "Sky", bg: "#DCEBFA" }
  ];
  UI.applyTheme = function (bg) {
    if (!/^#[0-9a-fA-F]{6}$/.test(bg || "")) bg = "#4C4A53";
    const light = luminance(bg) > 0.4;
    const r = document.documentElement.style;
    r.setProperty("--bg", bg);
    if (light) {
      r.setProperty("--bg-deep", mix(bg, "#000000", 0.05));
      r.setProperty("--surface", mix(bg, "#FFFFFF", 0.65));
      r.setProperty("--surface-2", mix(bg, "#000000", 0.08));
      r.setProperty("--border", "rgba(0,0,0,.12)");
      r.setProperty("--text", "#1D1B22");
      r.setProperty("--muted", "rgba(29,27,34,.64)");
      r.setProperty("--accent", "#E39A00");
      r.setProperty("--accent-ink", "#1D1B22");
      r.setProperty("--good", "#13995F");
      r.setProperty("--bad", "#D63B4A");
      r.setProperty("--shadow", "0 8px 24px rgba(0,0,0,.08)");
    } else {
      r.setProperty("--bg-deep", mix(bg, "#000000", 0.22));
      r.setProperty("--surface", mix(bg, "#FFFFFF", 0.07));
      r.setProperty("--surface-2", mix(bg, "#FFFFFF", 0.14));
      r.setProperty("--border", "rgba(255,255,255,.12)");
      r.setProperty("--text", "#F5F3FA");
      r.setProperty("--muted", "rgba(245,243,250,.66)");
      r.setProperty("--accent", "#FFC24B");
      r.setProperty("--accent-ink", "#2E2C33");
      r.setProperty("--good", "#5EE6A8");
      r.setProperty("--bad", "#FF7A85");
      r.setProperty("--shadow", "0 10px 30px rgba(0,0,0,.22)");
    }
    store.set("kc_theme", bg);
  };
  UI.applyTheme(store.get("kc_theme"));

  /* ---------- preferences (saved on this device and in the profile) ---------- */
  UI.PREF_DEFAULTS = { sound: true, layout: "qwerty", fontSize: "m", liveWpm: true, notifFriends: true, notifChallenges: true, reduceMotion: false };
  UI.prefs = Object.assign({}, UI.PREF_DEFAULTS, (() => { try { return JSON.parse(store.get("kc_prefs")) || {}; } catch (e) { return {}; } })());
  UI.applyPrefs = function () {
    const root = document.documentElement;
    root.dataset.font = UI.prefs.fontSize;
    root.classList.toggle("reduce-motion", !!UI.prefs.reduceMotion);
  };
  UI.setPref = async function (key, value) {
    UI.prefs[key] = value;
    store.set("kc_prefs", JSON.stringify(UI.prefs));
    UI.applyPrefs();
    if (UI.profile) { try { UI.profile = await api.updateProfile({ prefs: UI.prefs }); } catch (e) { console.warn(e); } }
  };
  UI.applyPrefs();

  /* ---------- sound effects (made in the browser, no files needed) ---------- */
  let audio = null;
  UI.sound = function (type) {
    if (!UI.prefs.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
      const now = audio.currentTime;
      const tone = (freq, start, dur, vol, wave = "sine") => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = wave; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, now + start); g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
        o.connect(g).connect(audio.destination); o.start(now + start); o.stop(now + start + dur + 0.02);
      };
      if (type === "key") tone(1500 + Math.random() * 300, 0, 0.03, 0.04, "square");
      else if (type === "err") tone(140, 0, 0.14, 0.12, "sawtooth");
      else if (type === "done") { tone(660, 0, 0.12, 0.12); tone(880, 0.1, 0.12, 0.12); tone(1320, 0.2, 0.25, 0.12); }
      else if (type === "notify") { tone(880, 0, 0.1, 0.08); tone(1175, 0.09, 0.15, 0.08); }
    } catch (e) { /* audio not available */ }
  };

  /* ---------- language ---------- */
  UI.applyI18n = function (root = document) {
    UI.$$("[data-i18n]", root).forEach((el) => { el.textContent = t(el.dataset.i18n); });
    UI.$$("[data-i18n-html]", root).forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    UI.$$("[data-i18n-ph]", root).forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    UI.$$("[data-i18n-aria]", root).forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
    document.documentElement.lang = KC_getLang();
  };
  UI.setLang = async function (code) {
    store.set("kc_lang", code);
    if (UI.profile) { try { await api.updateProfile({ language: code }); } catch (e) {} }
    location.reload();
  };
  function langDropdown() {
    const cur = KC_LANGS.find((l) => l.code === KC_getLang()) || KC_LANGS[0];
    const wrap = document.createElement("div");
    wrap.className = "lang";
    wrap.innerHTML = `
      <button class="lang-btn" type="button" aria-haspopup="true" aria-label="${UI.esc(t("language"))}">
        <i data-lucide="languages"></i><span class="lang-name">${cur.flag} ${UI.esc(cur.name)}</span><i data-lucide="chevron-down"></i>
      </button>
      <div class="dropdown" role="menu">
        ${KC_LANGS.map((l) => `<button type="button" role="menuitem" data-lang="${l.code}" class="${l.code === cur.code ? "active" : ""}">
          <span class="flag">${l.flag}</span>${UI.esc(l.name)}<span class="lang-en">${l.code === "en" ? "" : l.en}</span></button>`).join("")}
      </div>`;
    wrap.querySelector(".dropdown").addEventListener("click", (e) => { const b = e.target.closest("[data-lang]"); if (b) UI.setLang(b.dataset.lang); });
    dropdownToggle(wrap.querySelector(".lang-btn"), wrap.querySelector(".dropdown"));
    return wrap;
  }
  function dropdownToggle(btn, menu) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = !menu.classList.contains("open");
      UI.$$(".dropdown.open").forEach((d) => d.classList.remove("open"));
      menu.classList.toggle("open", open);
    });
  }
  // Close menus when clicking outside them (clicks inside still reach their buttons)
  document.addEventListener("click", (e) => { if (!e.target.closest(".dropdown")) UI.$$(".dropdown.open").forEach((d) => d.classList.remove("open")); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") UI.$$(".dropdown.open").forEach((d) => d.classList.remove("open")); });

  /* ---------- avatar ---------- */
  UI.EMOJIS = ["🦊", "🐯", "🐼", "🐨", "🐸", "🦁", "🐵", "🐧", "🦉", "🐙", "🦄", "🐲", "🐱", "🐶", "🐰"];
  UI.COLORS = ["#FFC24B", "#FF9F43", "#FF7A85", "#F472B6", "#A78BFA", "#60A5FA", "#38BDF8", "#5EE6A8", "#A3E635", "#94A3B8"];
  UI.avatarHTML = function (avatar, size = "") {
    avatar = avatar || "emoji:🦊:#FFC24B";
    if (avatar.startsWith("emoji:")) {
      const [, emoji, color] = avatar.split(":");
      return `<span class="avatar ${size}" style="background:${UI.esc(color || "#FFC24B")}">${UI.esc(emoji)}</span>`;
    }
    return `<span class="avatar ${size}"><img src="${UI.esc(avatar)}" alt=""></span>`;
  };

  function resizeToDataUrl(source, w, h) {
    const size = 160, c = document.createElement("canvas");
    c.width = c.height = size;
    const s = Math.min(w, h), sx = (w - s) / 2, sy = (h - s) / 2;
    c.getContext("2d").drawImage(source, sx, sy, s, s, 0, 0, size, size);
    return c.toDataURL("image/jpeg", 0.85);
  }

  /** Avatar picker: gallery of icons + colour, upload from files, or take a photo. */
  UI.avatarPicker = function (container, initial, extraEmojis) {
    const EMOJIS = UI.EMOJIS.concat(extraEmojis || []);
    let value = initial || "emoji:" + UI.EMOJIS[Math.floor(Math.random() * UI.EMOJIS.length)] + ":" + UI.COLORS[0];
    let emoji = "🦊", color = UI.COLORS[0];
    if (value.startsWith("emoji:")) { [, emoji, color] = value.split(":"); }
    let stream = null;

    container.classList.add("avatar-picker");
    container.innerHTML = `
      <div class="ap-preview"><div class="ap-current"></div><div class="muted small" data-i18n="chooseIcon"></div></div>
      <div class="ap-tabs">
        <button type="button" class="btn btn-ghost btn-sm active" data-tab="gallery"><i data-lucide="smile"></i><span data-i18n="iconGallery"></span></button>
        <button type="button" class="btn btn-ghost btn-sm" data-tab="upload"><i data-lucide="image-up"></i><span data-i18n="uploadPhoto"></span></button>
        <button type="button" class="btn btn-ghost btn-sm" data-tab="camera"><i data-lucide="camera"></i><span data-i18n="takePhoto"></span></button>
      </div>
      <div class="ap-panel" data-panel="gallery">
        <div class="ap-grid" role="listbox">${EMOJIS.map((e) => `<button type="button" role="option" data-emoji="${e}" aria-label="${e}">${e}</button>`).join("")}</div>
        <div class="small muted" style="margin-top:.6rem" data-i18n="bgColor"></div>
        <div class="ap-colors">${UI.COLORS.map((c) => `<button type="button" data-color="${c}" style="background:${c}" aria-label="${c}"></button>`).join("")}</div>
      </div>
      <div class="ap-panel" data-panel="upload" hidden>
        <label class="ap-drop"><i data-lucide="upload-cloud" style="width:30px;height:30px;display:block;margin:0 auto .4rem"></i><span data-i18n="dropHere"></span>
          <input type="file" accept="image/*" hidden></label>
      </div>
      <div class="ap-panel ap-camera" data-panel="camera" hidden>
        <video autoplay playsinline muted></video>
        <div class="center"><button type="button" class="btn btn-primary btn-sm" data-act="snap"><i data-lucide="aperture"></i><span data-i18n="capture"></span></button></div>
        <p class="small muted center ap-cam-err" hidden data-i18n="cameraError"></p>
        <label class="btn btn-soft btn-sm ap-cam-fallback" hidden style="margin:.5rem auto 0;display:flex;width:max-content"><i data-lucide="camera"></i><span data-i18n="takePhoto"></span>
          <input type="file" accept="image/*" capture="user" hidden></label>
      </div>`;

    const render = () => {
      UI.$(".ap-current", container).innerHTML = UI.avatarHTML(value, "lg");
      UI.$$(".ap-grid button", container).forEach((b) => {
        b.style.background = color;
        b.classList.toggle("selected", value.startsWith("emoji:") && b.dataset.emoji === emoji);
      });
      UI.$$(".ap-colors button", container).forEach((b) => b.classList.toggle("selected", b.dataset.color === color));
    };
    const stopCam = () => { if (stream) { stream.getTracks().forEach((tr) => tr.stop()); stream = null; } };
    const fromFile = (file) => {
      if (!file || !file.type.startsWith("image/")) return;
      const img = new Image();
      img.onload = () => { value = resizeToDataUrl(img, img.naturalWidth, img.naturalHeight); URL.revokeObjectURL(img.src); render(); };
      img.src = URL.createObjectURL(file);
    };
    const showTab = async (tab) => {
      UI.$$(".ap-tabs button", container).forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
      UI.$$(".ap-panel", container).forEach((p) => (p.hidden = p.dataset.panel !== tab));
      stopCam();
      if (tab === "camera") {
        const errEl = UI.$(".ap-cam-err", container), fb = UI.$(".ap-cam-fallback", container), video = UI.$("video", container);
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 480, height: 480 } });
          video.srcObject = stream; video.hidden = false; errEl.hidden = true; fb.hidden = true;
        } catch (e) { video.hidden = true; errEl.hidden = false; fb.hidden = false; UI.$("[data-act=snap]", container).hidden = true; }
      }
    };

    container.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.tab) showTab(b.dataset.tab);
      if (b.dataset.emoji) { emoji = b.dataset.emoji; value = `emoji:${emoji}:${color}`; render(); }
      if (b.dataset.color) { color = b.dataset.color; if (value.startsWith("emoji:")) value = `emoji:${emoji}:${color}`; render(); }
      if (b.dataset.act === "snap") {
        const v = UI.$("video", container); if (!v.videoWidth) return;
        // mirror the selfie so it matches the preview
        const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
        const cx = c.getContext("2d"); cx.translate(c.width, 0); cx.scale(-1, 1); cx.drawImage(v, 0, 0);
        value = resizeToDataUrl(c, c.width, c.height); render(); stopCam(); showTab("gallery");
        UI.$$(".ap-tabs button", container).forEach((x) => x.classList.toggle("active", x.dataset.tab === "camera"));
      }
    });
    UI.$$("input[type=file]", container).forEach((inp) => inp.addEventListener("change", () => fromFile(inp.files[0])));
    const drop = UI.$(".ap-drop", container);
    ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("drag"); }));
    ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("drag"); }));
    drop.addEventListener("drop", (e) => fromFile(e.dataTransfer.files[0]));

    UI.applyI18n(container); UI.icons(); render();
    return { get: () => value, stop: stopCam };
  };

  /* ---------- toasts & modals ---------- */
  UI.toast = function (msg, type = "good") {
    let wrap = UI.$(".toast-wrap");
    if (!wrap) { wrap = document.createElement("div"); wrap.className = "toast-wrap"; wrap.setAttribute("role", "status"); document.body.appendChild(wrap); }
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.innerHTML = `<i data-lucide="${type === "bad" ? "alert-circle" : type === "info" ? "info" : "check-circle-2"}"></i><span></span>`;
    el.querySelector("span").innerHTML = msg;
    wrap.appendChild(el); UI.icons();
    setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .3s"; setTimeout(() => el.remove(), 300); }, 3200);
  };
  UI.modal = function ({ title, body, icon = "help-circle", confirm = t("save"), cancel = t("cancel"), danger = false, input = null }) {
    return new Promise((resolve) => {
      const back = document.createElement("div");
      back.className = "modal-back";
      back.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
        <h3><i data-lucide="${icon}"></i><span></span></h3><p class="muted modal-body"></p>
        ${input ? `<input class="input" type="${input === "password" ? "password" : "text"}" autocomplete="${input === "password" ? "current-password" : "off"}">` : ""}
        <div class="modal-actions">
          ${cancel ? `<button class="btn btn-ghost" data-r="0"></button>` : ""}
          <button class="btn ${danger ? "btn-danger" : "btn-primary"}" data-r="1"></button></div></div>`;
      back.querySelector("h3 span").textContent = title;
      back.querySelector(".modal-body").innerHTML = body;
      if (cancel) back.querySelector("[data-r='0']").textContent = cancel;
      back.querySelector("[data-r='1']").textContent = confirm;
      document.body.appendChild(back); UI.icons();
      const inp = back.querySelector("input");
      const okBtn = back.querySelector("[data-r='1']");
      if (inp) { okBtn.disabled = true; inp.addEventListener("input", () => (okBtn.disabled = input === "password" ? !inp.value : inp.value.trim() !== input)); inp.focus(); }
      else okBtn.focus();
      const close = (v) => { const val = inp ? inp.value : ""; back.remove(); resolve(v && input === "password" ? val : v); };
      back.addEventListener("click", (e) => { if (e.target === back) close(false); const b = e.target.closest("[data-r]"); if (b) close(b.dataset.r === "1"); });
      back.addEventListener("keydown", (e) => { if (e.key === "Escape") close(false); });
    });
  };

  /* ---------- level-up celebration ---------- */
  UI.levelUp = function (level) {
    const el = document.createElement("div");
    el.className = "levelup";
    el.innerHTML = `<div>🎉 ${UI.esc(t("levelUp"))}<br><span style="font-size:1.1rem">${UI.esc(t("level"))} ${level}</span></div>`;
    document.body.appendChild(el); setTimeout(() => el.remove(), 2700);
  };

  /* ---------- shared pieces ---------- */
  function brand(href) {
    return `<a class="brand" href="${href}" aria-label="KeyClicker"><img src="assets/favicon.svg" alt=""><span class="brand-text">Key<span class="brand-accent">Clicker</span></span></a>`;
  }
  function footer() {
    const f = document.createElement("footer");
    f.className = "footer";
    f.innerHTML = `
      <div>© ${new Date().getFullYear()} ${UI.esc(cfg.COMPANY)}. <span data-i18n="rights"></span></div>
      <nav>
        <a href="about.html"><i data-lucide="info"></i><span data-i18n="about"></span></a>
        <a href="privacy.html"><i data-lucide="shield-check"></i><span data-i18n="privacy"></span></a>
        <a href="mailto:${cfg.SUPPORT_EMAIL}"><i data-lucide="mail"></i>${UI.esc(cfg.SUPPORT_EMAIL)}</a>
      </nav>`;
    return f;
  }
  function demoBanner() {
    if (api.mode !== "demo") return null;
    const d = document.createElement("div"); d.className = "demo-banner"; d.setAttribute("data-i18n", "demoBanner"); return d;
  }

  /* ---------- public layout (welcome, login, about…) ---------- */
  async function bootPublic() {
    const user = await api.getUser().catch(() => null);
    const body = document.body;
    const header = document.createElement("header");
    header.className = "topbar";
    header.innerHTML = `<div class="topbar-left">${brand(user ? "dashboard.html" : "index.html")}</div><div class="topbar-right"></div>`;
    const right = header.querySelector(".topbar-right");
    right.appendChild(langDropdown());
    if (user) {
      right.insertAdjacentHTML("beforeend", `<a class="btn btn-primary" href="dashboard.html"><i data-lucide="layout-dashboard"></i><span class="hide-sm" data-i18n="home"></span></a>`);
    } else if (!body.dataset.hideAuth) {
      right.insertAdjacentHTML("beforeend", `
        <a class="btn btn-ghost" href="login.html"><i data-lucide="log-in"></i><span data-i18n="login"></span></a>
        <a class="btn btn-primary" href="signup.html"><i data-lucide="user-plus"></i><span class="hide-sm" data-i18n="signup"></span></a>`);
    }
    const main = UI.$("main");
    const banner = demoBanner();
    if (banner) body.prepend(banner);
    main.before(header);
    main.after(footer());
    UI.applyI18n(); UI.icons();
    return user;
  }

  /* ---------- app layout (dashboard & everything behind login) ---------- */
  const NAV = [
    { page: "dashboard", href: "dashboard.html", icon: "house", key: "home" },
    { page: "lessons", href: "lessons.html", icon: "graduation-cap", key: "lessons" },
    { page: "tests", href: "tests.html", icon: "timer", key: "tests" },
    { page: "progress", href: "progress.html", icon: "chart-line", key: "progress" },
    { page: "achievements", href: "achievements.html", icon: "award", key: "achievements" },
    { page: "friends", href: "friends.html", icon: "users", key: "friends" },
    { page: "competitions", href: "competitions.html", icon: "trophy", key: "competitions", unlock: "competitions" },
    { page: "shop", href: "shop.html", icon: "shopping-bag", key: "shop" },
    { page: "transactions", href: "transactions.html", icon: "receipt", key: "transactions" },
    { page: "settings", href: "settings.html", icon: "settings", key: "settings" }
  ];

  UI.renderUserBits = function () {
    const p = UI.profile; if (!p) return;
    const li = G.levelInfo(p.clickers);
    const slot = UI.$("#kc-userbits"); if (!slot) return;
    const daily = G.dailyStreak(p), today = G.practicedToday(p);
    slot.innerHTML = `
      <span class="chip daily ${today ? "on" : ""}" title="${UI.esc(t("dailyStreakTip", { n: daily }))}"><i data-lucide="calendar-check"></i>${daily}<span class="chip-label hide-sm">${UI.esc(t(daily === 1 ? "dayShortOne" : "daysShort"))}</span></span>
      ${p.win_streak > 0 ? `<span class="chip streak" title="${UI.esc(t("winStreakTip", { n: p.win_streak }))}"><i data-lucide="trophy"></i>${p.win_streak}<span class="chip-label hide-sm">${UI.esc(t(p.win_streak === 1 ? "winShortOne" : "winsShort"))}</span></span>` : ""}
      <span class="chip level" title="${UI.esc(t("toNextLevel", { n: li.toNext, l: li.level + 1 }))}"><span class="lvl">${UI.esc(t("level"))} ${li.level}</span><a class="clk" href="transactions.html" title="${UI.esc(t("balanceTip", { n: G.balance(p).toLocaleString(), t: p.clickers.toLocaleString() }))}" style="color:inherit;text-decoration:none"><i data-lucide="mouse-pointer-click"></i>${G.balance(p).toLocaleString()}</a></span>`;
    const chip = UI.$("#kc-userchip");
    chip.innerHTML = `${UI.avatarHTML(p.avatar)}<span class="uname">${UI.esc(p.username)}</span><i data-lucide="chevron-down" class="hide-sm"></i>`;
    UI.$$(".sidebar a[data-unlock]").forEach((a) => {
      const need = cfg.UNLOCKS[a.dataset.unlock];
      const lock = a.querySelector(".lock");
      if (lock) lock.hidden = li.level >= need;
    });
    UI.icons();
  };

  async function bootApp() {
    let profile = null;
    try { profile = await api.getProfile(); } catch (e) { console.error(e); }
    if (!profile) { location.replace("login.html"); return new Promise(() => {}); }
    UI.profile = profile;
    if (profile.language && !store.get("kc_lang")) store.set("kc_lang", profile.language);
    if (profile.theme && profile.theme !== store.get("kc_theme")) UI.applyTheme(profile.theme);
    if (profile.prefs && Object.keys(profile.prefs).length) {
      UI.prefs = Object.assign({}, UI.PREF_DEFAULTS, profile.prefs);
      store.set("kc_prefs", JSON.stringify(UI.prefs)); UI.applyPrefs();
    }

    const body = document.body, page = body.dataset.page;
    const header = document.createElement("header");
    header.className = "topbar";
    header.innerHTML = `
      <div class="topbar-left">
        <button class="icon-btn menu-toggle" type="button" data-i18n-aria="menu"><i data-lucide="menu"></i></button>
        ${brand("dashboard.html")}
      </div>
      <div class="topbar-right">
        <span class="kc-lang-slot"></span>
        <span id="kc-userbits" style="display:flex;gap:.5rem;align-items:center"></span>
        <div class="lang" style="position:relative">
          <button class="user-chip" id="kc-userchip" type="button" aria-haspopup="true"></button>
          <div class="dropdown" id="kc-usermenu">
            <a href="settings.html"><i data-lucide="settings"></i><span data-i18n="settings"></span></a>
            <a href="progress.html"><i data-lucide="chart-line"></i><span data-i18n="progress"></span></a>
            <a href="transactions.html"><i data-lucide="receipt"></i><span data-i18n="transactions"></span></a>
            <button type="button" data-act="logout"><i data-lucide="log-out"></i><span data-i18n="logout"></span></button>
          </div>
        </div>
        <div style="position:relative">
          <button class="icon-btn" id="kc-bell" type="button" data-i18n-aria="notifications"><i data-lucide="bell"></i><span class="notif-dot" hidden></span></button>
          <div class="dropdown notif-panel" id="kc-notifs"></div>
        </div>
      </div>`;
    header.querySelector(".kc-lang-slot").replaceWith(langDropdown());
    dropdownToggle(UI.$("#kc-userchip", header), UI.$("#kc-usermenu", header));
    dropdownToggle(UI.$("#kc-bell", header), UI.$("#kc-notifs", header));
    UI.$("[data-act=logout]", header).addEventListener("click", async () => { await api.signOut(); location.href = "index.html"; });

    const shell = document.createElement("div"); shell.className = "shell";
    const side = document.createElement("nav"); side.className = "sidebar"; side.setAttribute("aria-label", "Main");
    side.innerHTML = `<div class="side-label" data-i18n="menu"></div>` + NAV.map((n) => `
      <a href="${n.href}" class="${n.page === page ? "active" : ""}" ${n.unlock ? `data-unlock="${n.unlock}"` : ""}>
        <i data-lucide="${n.icon}"></i><span data-i18n="${n.key}"></span>
        ${n.unlock ? `<span class="lock" hidden><i data-lucide="lock"></i>${cfg.UNLOCKS[n.unlock]}</span>` : ""}
      </a>`).join("");
    const content = document.createElement("div"); content.className = "content";
    const main = UI.$("main");
    main.replaceWith(shell);
    shell.append(side, content);
    content.append(main, footer());
    shell.before(header);
    const banner = demoBanner(); if (banner) body.prepend(banner);
    header.querySelector(".menu-toggle").addEventListener("click", (e) => { e.stopPropagation(); side.classList.toggle("open"); });
    document.addEventListener("click", (e) => { if (!side.contains(e.target)) side.classList.remove("open"); });

    UI.applyI18n(); UI.renderUserBits(); UI.icons();
    UI.refreshNotifications();
    api.subscribeChanges(() => UI.refreshNotifications());
    setInterval(UI.refreshNotifications, 20000);
    return profile;
  }

  /* ---------- notifications ---------- */
  UI.refreshNotifications = async function () {
    const panel = UI.$("#kc-notifs"); if (!panel) return;
    let list = [];
    try { list = await api.getNotifications(); } catch (e) { console.warn(e); }
    list = list.filter((n) => (n.type === "friend" ? UI.prefs.notifFriends : UI.prefs.notifChallenges));
    const seen = Number(panel.dataset.count || 0);
    if (list.length > seen && panel.dataset.count !== undefined) UI.sound("notify");
    panel.dataset.count = list.length;
    const dot = UI.$("#kc-bell .notif-dot");
    dot.hidden = !list.length; dot.textContent = list.length;
    if (!list.length) { panel.innerHTML = `<div class="notif-empty"><i data-lucide="bell-off"></i><br>${UI.esc(t("noNotifications"))}</div>`; UI.icons(); return; }
    panel.innerHTML = `<div class="side-label" style="padding:.4rem .6rem">${UI.esc(t("notifications"))}</div>` + list.map((n) => {
      const name = UI.esc(n.user ? n.user.username : "?");
      const txt = n.type === "friend" ? t("friendRequestFrom", { name }) : n.type === "challenge" ? t("challengeFrom", { name }) : t("challengeAccepted", { name });
      const actions = n.type === "accepted"
        ? `<button class="btn btn-primary btn-sm" data-n="join" data-id="${n.id}">${UI.esc(t("join"))}</button>`
        : `<button class="btn btn-primary btn-sm" data-n="accept-${n.type}" data-id="${n.id}" aria-label="${UI.esc(t("accept"))}"><i data-lucide="check"></i></button>
           <button class="btn btn-ghost btn-sm" data-n="decline-${n.type}" data-id="${n.id}" aria-label="${UI.esc(t("decline"))}"><i data-lucide="x"></i></button>`;
      return `<div class="notif-item">${UI.avatarHTML(n.user && n.user.avatar)}<div class="notif-text">${txt}<div class="small muted">${UI.esc(UI.timeAgo(n.at))}</div></div><div class="notif-actions">${actions}</div></div>`;
    }).join("");
    UI.icons();
  };
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-n]"); if (!b) return;
    const id = b.dataset.id; b.disabled = true;
    try {
      if (b.dataset.n === "accept-friend") { await api.acceptFriend(id); UI.toast(t("friendAdded", { name: UI.esc(b.closest(".notif-item").querySelector("b").textContent) })); }
      if (b.dataset.n === "decline-friend") await api.removeFriendship(id);
      if (b.dataset.n === "accept-challenge") { await api.respondChallenge(id, true); location.href = "competitions.html?race=" + encodeURIComponent(id); return; }
      if (b.dataset.n === "decline-challenge") await api.respondChallenge(id, false);
      if (b.dataset.n === "join") { location.href = "competitions.html?race=" + encodeURIComponent(id); return; }
    } catch (err) { UI.toast(UI.esc(err.message), "bad"); }
    await UI.refreshNotifications();
    document.dispatchEvent(new CustomEvent("kc:changed"));
  });

  /* ---------- error text ---------- */
  UI.errText = (e) => (e && e.i18n ? t(e.i18n) : (e && e.message) || String(e));

  /* ---------- boot ---------- */
  UI.boot = function () {
    const run = () => (document.body.dataset.layout === "app" ? bootApp() : bootPublic());
    return new Promise((resolve) => {
      const go = () => run().then(resolve).catch((e) => { console.error(e); resolve(null); });
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
    });
  };

  window.KCUI = UI;
})();
