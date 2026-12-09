/* ===========================================================
   KeyClicker typing engine (used by lessons and races)
   - Stop-on-error: a wrong key counts as an error and you must
     type the right key to move on (best for learning).
   =========================================================== */
window.KCTyper = function (box, text, opts = {}) {
  const textEl = box.querySelector(".typing-text");
  const input = document.createElement("textarea");
  input.className = "typing-hidden"; input.setAttribute("autocapitalize", "off"); input.setAttribute("autocomplete", "off");
  input.setAttribute("autocorrect", "off"); input.setAttribute("spellcheck", "false"); input.setAttribute("aria-label", "Typing input");
  box.appendChild(input);

  const chars = Array.from(text);
  let idx = 0, correct = 0, errors = 0, start = 0, done = false, enabled = !opts.locked, timer = null;
  const errAt = new Set(), keyErrors = {};

  textEl.innerHTML = chars.map((c, i) => `<span class="ch${c === " " ? " space" : ""}" data-i="${i}">${c === " " ? " " : c.replace(/[&<>]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[x]))}</span>`).join("");
  const spans = Array.from(textEl.children);

  function stats() {
    const mins = start ? (Date.now() - start) / 60000 : 0;
    const wpm = mins > 0 ? Math.round((idx / 5) / mins) : 0;
    const accuracy = correct + errors ? Math.round((correct / (correct + errors)) * 1000) / 10 : 100;
    return { wpm: Math.min(wpm, 250), accuracy, errors, index: idx, total: chars.length, pct: idx / chars.length, duration: start ? (Date.now() - start) / 1000 : 0, keyErrors };
  }
  function paint() {
    spans.forEach((s, i) => {
      s.classList.toggle("ok", i < idx && !errAt.has(i));
      s.classList.toggle("err", errAt.has(i) && i <= idx);
      s.classList.toggle("cur", i === idx && enabled && !done);
    });
    const cur = spans[idx];
    // Long texts (typing tests) scroll inside the box so the current line stays visible.
    if (cur && textEl.scrollHeight > textEl.clientHeight + 4) {
      const lh = parseFloat(getComputedStyle(textEl).lineHeight) || 40;
      textEl.scrollTop = Math.max(0, cur.offsetTop - lh);
    }
    if (opts.onNext) opts.onNext(chars[idx]);
  }
  function press(ch) {
    if (!enabled || done) return;
    if (!start) { start = Date.now(); timer = setInterval(() => opts.onTick && opts.onTick(stats()), 250); }
    const want = chars[idx];
    if (ch === want) { correct++; idx++; if (idx < chars.length && window.KCUI) KCUI.sound("key"); }
    else {
      errors++; errAt.add(idx);
      const k = want === " " ? "space" : want.toLowerCase();
      keyErrors[k] = (keyErrors[k] || 0) + 1;
      spans[idx].classList.add("err"); box.classList.remove("shake-mini"); void box.offsetWidth;
      if (window.KCUI) KCUI.sound("err");
      if (opts.onError) opts.onError(want, ch);
    }
    paint();
    if (opts.onProgress) opts.onProgress(stats());
    if (idx >= chars.length) finish();
  }
  function finish() {
    done = true; clearInterval(timer); paint();
    if (window.KCUI) KCUI.sound("done");
    if (opts.onFinish) opts.onFinish(stats());
  }

  input.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape" && opts.onEscape) { e.preventDefault(); opts.onEscape(); return; }
    if (e.key.length === 1) { e.preventDefault(); press(e.key); }
    else if (e.key === "Backspace" || e.key === "Tab") e.preventDefault();
  });
  input.addEventListener("input", () => { // mobile keyboards
    const v = input.value; input.value = "";
    for (const ch of v) press(ch);
  });
  const focus = () => { if (!done) { input.focus({ preventScroll: true }); box.classList.add("focused"); } };
  box.addEventListener("click", focus);
  input.addEventListener("blur", () => box.classList.remove("focused"));
  input.addEventListener("focus", () => box.classList.add("focused"));
  paint();

  return {
    focus, stats,
    stop() { if (!done) finish(); },
    enable() { enabled = true; paint(); focus(); },
    disable() { enabled = false; paint(); },
    destroy() { clearInterval(timer); input.remove(); },
    get done() { return done; }
  };
};

/* On-screen keyboard */
window.KCKeyboard = function (el, focusKeys) {
  const G = window.KCGame;
  const layout = (window.KCUI && KCUI.prefs && KCUI.prefs.layout) || "qwerty";
  const ROWS = G.KB_LAYOUTS[layout] || G.KB_ROWS;
  const HOME = { qwerty: "asdfjkl;", azerty: "qsdfjklm", qwertz: "asdfjklö", dvorak: "aoeuhtns" };
  const focus = new Set((focusKeys || "").split(""));
  const home = new Set((HOME[layout] || HOME.qwerty).split(""));
  el.className = "kb";
  el.innerHTML = ROWS.map((row, r) => `<div class="row">
      ${r === 1 ? '<span class="k wide">tab</span>' : r === 2 ? '<span class="k wider">caps</span>' : r === 3 ? '<span class="k wider" data-k="shift">shift</span>' : ""}
      ${row.map((k) => `<span class="k ${focus.has(k) ? "focus" : ""} ${home.has(k) ? "home" : ""}" data-k="${k === "\"" ? "&quot;" : k}">${k}</span>`).join("")}
      ${r === 0 ? '<span class="k wide">⌫</span>' : r === 2 ? '<span class="k wide">enter</span>' : r === 3 ? '<span class="k wider" data-k="shift">shift</span>' : ""}
    </div>`).join("") + `<div class="row"><span class="k space" data-k=" ">space</span></div>`;
  const keys = Array.from(el.querySelectorAll("[data-k]"));
  return {
    highlight(ch) {
      keys.forEach((k) => k.classList.remove("next"));
      if (ch == null) return;
      const base = G.baseKey(ch);
      keys.filter((k) => k.dataset.k === base).forEach((k) => k.classList.add("next"));
      if (ch !== base || /[A-Z]/.test(ch)) keys.filter((k) => k.dataset.k === "shift").forEach((k) => k.classList.add("next"));
    },
    heat(counts) {
      const max = Math.max(1, ...Object.values(counts));
      keys.forEach((k) => {
        const n = counts[k.dataset.k === " " ? "space" : k.dataset.k] || 0;
        if (n) { k.dataset.heat = n; k.style.background = `color-mix(in srgb, var(--bad) ${Math.round(25 + 65 * n / max)}%, var(--surface))`; k.title = n + " ✗"; }
      });
    }
  };
};
