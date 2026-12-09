/* ===========================================================
   KeyClicker competitions: lobby, challenges and live races
   =========================================================== */
KCUI.boot().then(async (me) => {
  const esc = KCUI.esc, G = KCGame, api = KCApi, $ = (id) => document.getElementById(id);
  const view = $("view"), U = KC_CONFIG.UNLOCKS;
  const params = new URLSearchParams(location.search);
  const level = () => G.levelInfo(KCUI.profile.clickers).level;
  const isBot = (id) => String(id || "").startsWith("bot-");
  let cleanup = [];
  const clearAll = () => { cleanup.forEach((f) => { try { f(); } catch (e) {} }); cleanup = []; };

  /* ---------------- locked ---------------- */
  // Locked below level 3, except when a friend has invited you to a race.
  if (level() < U.competitions && !params.get("race")) {
    const li = G.levelInfo(KCUI.profile.clickers);
    view.innerHTML = `<div class="card locked-panel">
      <div class="lock-big"><i data-lucide="lock"></i></div>
      <h2 style="justify-content:center">${esc(t("lockedUntil", { l: U.competitions }))}</h2>
      <p class="muted">${esc(t("lockedBody", { cur: li.level }))}</p>
      <div class="progress-bar" style="max-width:360px;margin:1rem auto"><span style="width:${Math.round((li.level - 1 + li.pct / 100) / (U.competitions - 1) * 100)}%"></span></div>
      <a class="btn btn-primary" href="lesson.html?n=${KCUI.profile.lessons_completed}"><i data-lucide="play"></i>${esc(t("continueLesson", { n: KCUI.profile.lessons_completed + 1 }))}</a>
    </div>`;
    KCUI.icons(); return;
  }

  /* ---------------- lobby ---------------- */
  async function lobby() {
    clearAll();
    history.replaceState(null, "", "competitions.html");
    const p = await api.getProfile(true); KCUI.profile = p; KCUI.renderUserBits();
    const [friendships, matches] = await Promise.all([api.getFriendships(), api.getMatches(15)]);
    const friends = friendships.filter((f) => f.status === "accepted").map((f) => f.other);
    const incoming = matches.filter((m) => m.status === "pending" && m.opponent === p.id);
    const waiting = matches.filter((m) => m.status === "pending" && m.challenger === p.id);
    const finished = matches.filter((m) => m.status === "finished").slice(0, 8);
    const canDistract = level() >= U.distractions;

    view.innerHTML = `
      <div class="grid grid-4">
        <div class="card stat"><span class="stat-label"><i data-lucide="trophy"></i>${esc(t("wins"))}</span><span class="stat-value">${p.wins}</span></div>
        <div class="card stat"><span class="stat-label"><i data-lucide="frown"></i>${esc(t("losses"))}</span><span class="stat-value">${p.losses}</span></div>
        <div class="card stat"><span class="stat-label"><i data-lucide="flame"></i>${esc(t("winStreak"))}</span><span class="stat-value">${p.win_streak}</span></div>
        <div class="card stat"><span class="stat-label"><i data-lucide="medal"></i>${esc(t("bestStreak"))}</span><span class="stat-value">${p.best_streak}</span></div>
      </div>
      <div class="grid grid-2" style="margin-top:1.1rem">
        <div class="card">
          <h2><i data-lucide="swords"></i>${esc(t("challengeFriend"))}</h2>
          <label class="toggle" style="margin-bottom:1rem">
            <input type="checkbox" id="distract" ${canDistract ? "" : "disabled"}><span class="tg"></span>
            <span><b>🎉 ${esc(t("distractions"))}</b><br><span class="small muted">${esc(canDistract ? t("distractionsHint") : t("distractionsLocked", { l: U.distractions }))}</span></span>
          </label>
          ${friends.length ? friends.map((f) => `<div class="user-row">${KCUI.avatarHTML(f.avatar, "md")}
              <div class="ur-main"><div class="ur-name">${esc(f.username)}</div><div class="ur-sub">${esc(t("level"))} ${G.levelInfo(f.clickers || 0).level}</div></div>
              <div class="ur-actions"><button class="btn btn-primary btn-sm" data-vs="${esc(f.id)}"><i data-lucide="swords"></i>${esc(t("challenge"))}</button></div></div>`).join("")
            : `<div class="empty"><i data-lucide="users"></i>${esc(t("noFriendsComp"))}<br><a class="btn btn-soft btn-sm" style="margin-top:.6rem" href="friends.html"><i data-lucide="user-plus"></i>${esc(t("friends"))}</a></div>`}
          <hr style="border:0;border-top:1px solid var(--border);margin:1.1rem 0">
          <button class="btn btn-soft btn-block" id="botBtn"><i data-lucide="bot"></i>${esc(t("practiceBot"))}</button>
        </div>
        <div>
          <div class="card">
            <h2><i data-lucide="bell-ring"></i>${esc(t("incomingChallenges"))}</h2>
            ${incoming.length || waiting.length ? "" : `<div class="empty"><i data-lucide="inbox"></i>${esc(t("noChallenges"))}</div>`}
            ${incoming.map((m) => `<div class="user-row">${KCUI.avatarHTML(m.challenger_p.avatar, "md")}
              <div class="ur-main"><div class="ur-name">${esc(m.challenger_p.username)}</div><div class="ur-sub">${m.distractions ? "🎉 " + esc(t("distractions")) : ""} ${esc(KCUI.timeAgo(m.created_at))}</div></div>
              <div class="ur-actions"><button class="btn btn-primary btn-sm" data-accept="${m.id}"><i data-lucide="check"></i>${esc(t("accept"))}</button>
              <button class="btn btn-ghost btn-sm" data-decline="${m.id}"><i data-lucide="x"></i></button></div></div>`).join("")}
            ${waiting.map((m) => `<div class="user-row">${KCUI.avatarHTML(m.opponent_p.avatar, "md")}
              <div class="ur-main"><div class="ur-name">${esc(m.opponent_p.username)}</div><div class="ur-sub">${esc(t("waitingOpponent", { name: m.opponent_p.username }))}</div></div>
              <div class="ur-actions"><a class="btn btn-soft btn-sm" href="competitions.html?race=${m.id}"><i data-lucide="hourglass"></i></a>
              <button class="btn btn-ghost btn-sm" data-cancel="${m.id}"><i data-lucide="x"></i></button></div></div>`).join("")}
          </div>
          <div class="card" style="margin-top:1.1rem">
            <h2><i data-lucide="history"></i>${esc(t("raceHistory"))}</h2>
            ${finished.length ? `<ul class="activity">${finished.map((m) => {
              const mine = m.challenger === p.id, opp = mine ? m.opponent_p : m.challenger_p;
              const myW = mine ? m.challenger_wpm : m.opponent_wpm, oW = mine ? m.opponent_wpm : m.challenger_wpm;
              const res = m.winner == null ? "🤝" : m.winner === p.id ? "🏆" : "💪";
              return `<li><span style="font-size:1.2rem">${res}</span>${KCUI.avatarHTML(opp && opp.avatar)}<span style="flex:1"><b>${esc(opp ? opp.username : "?")}</b> · ${myW} vs ${oW} ${esc(t("wpm"))}</span><span class="small muted">${esc(KCUI.timeAgo(m.created_at))}</span></li>`;
            }).join("")}</ul>` : `<div class="empty"><i data-lucide="flag"></i>${esc(t("noChallenges"))}</div>`}
          </div>
        </div>
      </div>`;
    KCUI.icons();

    view.onclick = async (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const distract = $("distract") && $("distract").checked;
      try {
        if (b.dataset.vs) { b.disabled = true; const m = await api.createChallenge(b.dataset.vs, distract, distract ? myPacks() : []); openMatch(m.id); }
        if (b.dataset.accept) { await api.respondChallenge(b.dataset.accept, true); openMatch(b.dataset.accept); }
        if (b.dataset.decline) { await api.respondChallenge(b.dataset.decline, false); lobby(); }
        if (b.dataset.cancel) { await api.cancelChallenge(b.dataset.cancel); lobby(); }
        if (b.id === "botBtn") practiceBot(distract);
      } catch (ex) { b.disabled = false; KCUI.toast(esc(KCUI.errText(ex)), "bad"); }
    };
  }
  document.addEventListener("kc:changed", () => { if (!history.state && !params.get("race") && view.querySelector("#botBtn")) lobby(); });

  const myPacks = () => G.SHOP.filter((i) => i.type === "distraction" && G.owns(KCUI.profile, i.id)).map((i) => i.id);

  /* ---------------- open a match ---------------- */
  async function openMatch(id) {
    clearAll();
    history.replaceState({ race: id }, "", "competitions.html?race=" + encodeURIComponent(id));
    let m;
    try { m = await api.getMatch(id); } catch (e) { KCUI.toast(esc(KCUI.errText(e)), "bad"); return lobby(); }
    const p = KCUI.profile, mine = m.challenger === p.id;
    const opp = mine ? m.opponent_p : m.challenger_p;

    if (m.status === "declined" || m.status === "cancelled") { KCUI.toast(esc(t("raceCancelled")), "info"); return lobby(); }
    if (m.status === "finished") return showResult(m, null);
    if (m.status === "pending" && !mine) {
      view.innerHTML = `<div class="card locked-panel">${KCUI.avatarHTML(opp.avatar, "lg")}<h2 style="justify-content:center;margin-top:1rem">${t("challengeFrom", { name: esc(opp.username) })}</h2>
        <div style="display:flex;gap:.6rem;justify-content:center"><button class="btn btn-primary" id="acc"><i data-lucide="check"></i>${esc(t("accept"))}</button><button class="btn btn-ghost" id="dec"><i data-lucide="x"></i>${esc(t("decline"))}</button></div></div>`;
      KCUI.icons();
      $("acc").onclick = async () => { await api.respondChallenge(id, true); openMatch(id); };
      $("dec").onclick = async () => { await api.respondChallenge(id, false); lobby(); };
      return;
    }
    if (m.status === "pending" && mine) {
      view.innerHTML = `<div class="card locked-panel">${KCUI.avatarHTML(opp.avatar, "lg")}
        <h2 style="justify-content:center;margin-top:1rem">${esc(t("waitingOpponent", { name: opp.username }))}</h2>
        <p class="muted"><i data-lucide="loader-circle" class="spin"></i> ${esc(t("challengeSent", { name: opp.username }))}</p>
        <button class="btn btn-ghost" id="cancelW"><i data-lucide="x"></i>${esc(t("cancel"))}</button></div>`;
      KCUI.icons();
      $("cancelW").onclick = async () => { await api.cancelChallenge(id); lobby(); };
      const iv = setInterval(async () => {
        const mm = await api.getMatch(id).catch(() => null);
        if (mm && mm.status !== "pending") { clearInterval(iv); openMatch(id); }
      }, 2000);
      cleanup.push(() => clearInterval(iv));
      return;
    }
    // accepted → race!
    const meP = { id: p.id, name: p.username, avatar: p.avatar };
    const oppP = { id: opp.id, name: opp.username, avatar: opp.avatar };
    if (isBot(opp.id)) {
      const botWpm = (await botSpeed(opp.id)) || 40;
      return race({ text: m.text, distractions: m.distractions, packs: m.distraction_packs, me: meP, opp: oppP, driver: botDriver(botWpm),
        onDone: async (s, oppScore) => showResult(await api.finishMatch(id, s.wpm, s.accuracy, oppScore), s) });
    }
    return race({ text: m.text, distractions: m.distractions, packs: m.distraction_packs, me: meP, opp: oppP, driver: liveDriver(m, mine),
      onDone: async (s) => {
        const res = await api.finishMatch(id, s.wpm, s.accuracy);
        if (res && res.status === "finished") return showResult(res, s);
        await waitForFinish(id, s);
      } });
  }
  async function botSpeed(botId) {
    // demo bots carry a "best_wpm"; race at ~75–95% of it so they're beatable
    try { const d = JSON.parse(localStorage.getItem("kc_demo_db_v1")); const b = d.users.find((u) => u.id === botId); return Math.round(b.best_wpm * (0.55 + Math.random() * 0.25)); } catch (e) { return 40; }
  }

  async function waitForFinish(id, s) {
    view.querySelector(".race-status").innerHTML = `<i data-lucide="hourglass"></i> ${esc(t("waitingResult"))}`;
    KCUI.icons();
    const iv = setInterval(async () => {
      const mm = await api.getMatch(id).catch(() => null);
      if (mm && mm.status === "finished") { clearInterval(iv); showResult(mm, s); }
    }, 2000);
    cleanup.push(() => clearInterval(iv));
  }

  /* ---------------- practice vs KeyBot (not counted) ---------------- */
  async function practiceBot(distractions) {
    const results = await api.getResults(10);
    const avg = results.length ? results.reduce((s, r) => s + r.wpm, 0) / results.length : 25;
    const botWpm = Math.max(12, Math.round(avg * (0.85 + Math.random() * 0.3)));
    const p = KCUI.profile;
    race({ text: G.raceText(), distractions, packs: myPacks(), me: { id: p.id, name: p.username, avatar: p.avatar }, opp: { id: "keybot", name: "KeyBot", avatar: "emoji:🤖:#94A3B8" },
      driver: botDriver(botWpm), onDone: (s, o) => showPracticeResult(s, o, distractions) });
  }

  /* ---------------- drivers (how the opponent moves) ---------------- */
  function botDriver(wpm) {
    let iv, startAt, total, onProg, finished = false, acc = Math.round((93 + Math.random() * 6) * 10) / 10;
    return {
      ready(cb) { setTimeout(() => cb(3500), 300); },
      start(len, cb) {
        total = len; onProg = cb; startAt = Date.now();
        iv = setInterval(() => {
          const mins = (Date.now() - startAt) / 60000;
          const jitter = 0.85 + Math.random() * 0.3;
          const chars = Math.min(total, Math.round(wpm * 5 * mins * jitter));
          onProg({ pct: chars / total, wpm: Math.round(wpm * jitter) });
          if (chars >= total && !finished) { finished = true; clearInterval(iv); onProg({ pct: 1, wpm, done: true }); }
        }, 300);
        cleanup.push(() => clearInterval(iv));
      },
      score: () => ({ wpm, accuracy: acc }),
      send() {}, leave() { clearInterval(iv); }
    };
  }
  function liveDriver(m, iAmChallenger) {
    let ch, onProg, readyCb, startedAt = 0;
    return {
      ready(cb) {
        readyCb = cb;
        ch = api.joinRace(m.id, KCUI.profile.id, {
          onPresence(keys) {
            if (keys.length < 2 || !iAmChallenger) return;
            if (!startedAt) { startedAt = Date.now() + 3500; readyCb(3500); }
            ch.send({ type: "start", delay: Math.max(0, startedAt - Date.now()) });
          },
          onMessage(msg) {
            if (msg.type === "start" && !startedAt) { startedAt = Date.now() + msg.delay; readyCb(msg.delay); }
            if (msg.type === "progress" && onProg) onProg(msg);
            if (msg.type === "done" && onProg) onProg({ pct: 1, wpm: msg.wpm, done: true });
          }
        });
        cleanup.push(() => ch.leave());
      },
      start(len, cb) { onProg = cb; },
      send(payload) { if (ch) ch.send(payload); },
      leave() { if (ch) ch.leave(); }
    };
  }

  /* ---------------- the race ---------------- */
  function race({ text, distractions, packs, me, opp, driver, onDone }) {
    clearAll();
    view.innerHTML = `
      <div class="card">
        <div class="race-track">
          ${lane("me", me, true)}${lane("opp", opp, false)}
        </div>
        <div class="race-status muted center" style="margin-bottom:.8rem"><i data-lucide="loader-circle"></i> ${esc(t("waitingOpponent", { name: opp.name }))}</div>
        <div class="countdown" id="cd" hidden></div>
        <div class="typing-box" id="rbox"><div class="typing-text"></div></div>
        <div style="display:flex;justify-content:space-between;margin-top:1rem;flex-wrap:wrap;gap:.6rem">
          <span class="chip"><i data-lucide="target"></i><b id="rAcc">100</b>%</span>
          <button class="btn btn-ghost btn-sm" id="leave"><i data-lucide="door-open"></i>${esc(t("leaveRace"))}</button>
        </div>
      </div>`;
    KCUI.icons();
    $("leave").onclick = () => { driver.leave(); stopDistractions(); lobby(); };

    let typer, myDone = false, oppDone = false, oppLast = { pct: 0, wpm: 0 };
    const setLane = (who, pct, wpm) => {
      view.querySelector(`[data-lane=${who}] .lane-car`).style.left = `calc(${Math.min(100, pct * 100)}% * .92 + 4%)`;
      view.querySelector(`[data-lane=${who}] .lane-wpm`).textContent = who === "me" && !KCUI.prefs.liveWpm ? "" : wpm + " " + t("wpm");
    };
    typer = KCTyper($("rbox"), text, {
      locked: true,
      onProgress(s) {
        setLane("me", s.pct, s.wpm); $("rAcc").textContent = s.accuracy;
        driver.send({ type: "progress", pct: s.pct, wpm: s.wpm });
      },
      onFinish: async (s) => {
        myDone = true; stopDistractions();
        driver.send({ type: "done", wpm: s.wpm, accuracy: s.accuracy });
        view.querySelector(".race-status").innerHTML = `<i data-lucide="flag"></i> ${s.wpm} ${esc(t("wpm"))} · ${s.accuracy}%`;
        KCUI.icons();
        const fin = async () => { try { await onDone(s, driver.score ? driver.score() : null); } catch (e) { KCUI.toast(esc(KCUI.errText(e)), "bad"); } };
        if (driver.score && !oppDone) { // bot: wait for it to cross the line so the result feels fair
          const iv = setInterval(() => { if (oppDone) { clearInterval(iv); fin(); } }, 200);
          setTimeout(() => { clearInterval(iv); if (!oppDone) fin(); }, 60000);
        } else fin();
      }
    });

    driver.ready((delay) => {
      view.querySelector(".race-status").innerHTML = "";
      const cd = $("cd"); cd.hidden = false;
      const end = Date.now() + delay;
      const tick = () => {
        const left = Math.ceil((end - Date.now()) / 1000);
        if (left > 0) { cd.textContent = left; setTimeout(tick, 100); return; }
        cd.textContent = t("go"); setTimeout(() => (cd.hidden = true), 700);
        typer.enable();
        driver.start(text.length, (pr) => { oppLast = pr; setLane("opp", pr.pct, pr.wpm); if (pr.done) oppDone = true; });
        if (distractions && !KCUI.prefs.reduceMotion) startDistractions(packs);
      };
      tick();
    });
    cleanup.push(() => { typer.destroy(); stopDistractions(); });
  }
  function lane(key, u, isMe) {
    return `<div class="lane" data-lane="${key}">
      <div class="lane-name">${KCUI.avatarHTML(u.avatar)}${esc(isMe ? t("you") : u.name)}</div>
      <div class="lane-road"><span class="lane-car">${isMe ? G.carFor(KCUI.profile, KCUI.prefs) : "🚙"}</span><span class="lane-flag">🏁</span></div>
      <div class="lane-wpm">0 ${esc(t("wpm"))}</div></div>`;
  }

  /* ---------------- results ---------------- */
  async function showResult(m, s) {
    clearAll();
    const p = await api.getProfile(true); KCUI.profile = p; KCUI.renderUserBits();
    const mine = m.challenger === p.id;
    const full = m.challenger_p ? m : await api.getMatch(m.id);
    const opp = mine ? full.opponent_p : full.challenger_p;
    const my = { wpm: mine ? full.challenger_wpm : full.opponent_wpm, acc: mine ? full.challenger_acc : full.opponent_acc };
    const th = { wpm: mine ? full.opponent_wpm : full.challenger_wpm, acc: mine ? full.opponent_acc : full.challenger_acc };
    const won = full.winner === p.id, tie = full.winner == null;
    view.innerHTML = `<div class="card result-card">
      <div class="big-icon">${tie ? "🤝" : won ? "🏆" : "💪"}</div>
      <h2 style="justify-content:center">${esc(tie ? t("tie") : won ? t("youWin") : t("youLose", { name: opp.username }))}</h2>
      ${p.win_streak > 0 ? `<span class="badge badge-accent"><i data-lucide="flame"></i>${p.win_streak} ${esc(t("winStreak"))}</span>` : ""}
      <div class="result-stats">
        <div class="stat">${KCUI.avatarHTML(p.avatar, "md")}<b>${esc(t("you"))}</b><span class="stat-value">${my.wpm ?? "–"}</span><span class="small muted">${esc(t("wpm"))} · ${Math.round(my.acc ?? 0)}%</span></div>
        <div class="stat">${KCUI.avatarHTML(opp.avatar, "md")}<b>${esc(opp.username)}</b><span class="stat-value">${th.wpm ?? "–"}</span><span class="small muted">${esc(t("wpm"))} · ${Math.round(th.acc ?? 0)}%</span></div>
      </div>
      <div style="display:flex;gap:.6rem;justify-content:center;flex-wrap:wrap">
        <button class="btn btn-primary" id="again"><i data-lucide="rotate-ccw"></i>${esc(t("rematch"))}</button>
        <button class="btn btn-ghost" id="toLobby"><i data-lucide="arrow-left"></i>${esc(t("compTitle"))}</button>
      </div></div>`;
    KCUI.icons();
    $("toLobby").onclick = lobby;
    $("again").onclick = async () => { const nm = await api.createChallenge(opp.id, full.distractions, full.distractions ? myPacks() : []); openMatch(nm.id); };
  }
  function showPracticeResult(s, o, distractions) {
    clearAll();
    const won = s.wpm * s.accuracy > o.wpm * o.accuracy;
    view.innerHTML = `<div class="card result-card">
      <div class="big-icon">${won ? "🏆" : "🤖"}</div>
      <h2 style="justify-content:center">${esc(won ? t("youWin") : t("youLose", { name: "KeyBot" }))}</h2>
      <div class="result-stats">
        <div class="stat"><b>${esc(t("you"))}</b><span class="stat-value">${s.wpm}</span><span class="small muted">${esc(t("wpm"))} · ${s.accuracy}%</span></div>
        <div class="stat"><b>KeyBot</b><span class="stat-value">${o.wpm}</span><span class="small muted">${esc(t("wpm"))} · ${o.accuracy}%</span></div>
      </div>
      <div style="display:flex;gap:.6rem;justify-content:center;flex-wrap:wrap">
        <button class="btn btn-primary" id="again"><i data-lucide="rotate-ccw"></i>${esc(t("rematch"))}</button>
        <button class="btn btn-ghost" id="toLobby"><i data-lucide="arrow-left"></i>${esc(t("compTitle"))}</button></div></div>`;
    KCUI.icons();
    $("toLobby").onclick = lobby;
    $("again").onclick = () => practiceBot(distractions);
  }

  /* ---------------- fun distractions ---------------- */
  let dTimer = null;
  const layer = $("dLayer");
  let EMOJI_BASE = ["🎈", "🍕", "⭐", "🦄", "🍩", "🎉", "🐸", "💥", "🌮", "🪐"];
  let WALKERS_BASE = ["🦆", "🐢", "🐈", "🦖", "🐧", "🛸"];
  let SHOUTS_BASE = ["You got this!", "Don't look down!", "🍕 break?", "Faster!! 🚀", "Boo! 👻", "Nice combo!", "Keep going!"];
  let EMOJI = EMOJI_BASE, WALKERS = WALKERS_BASE, SHOUTS = SHOUTS_BASE;
  const effects = [
    () => { for (let i = 0; i < 14; i++) { const e = document.createElement("span"); e.className = "d-emoji"; e.textContent = EMOJI[Math.floor(Math.random() * EMOJI.length)]; e.style.left = Math.random() * 95 + "vw"; e.style.animationDuration = 2.5 + Math.random() * 2 + "s"; e.style.animationDelay = Math.random() * .8 + "s"; layer.appendChild(e); setTimeout(() => e.remove(), 5500); } },
    () => { const e = document.createElement("span"); e.className = "d-walker"; e.textContent = WALKERS[Math.floor(Math.random() * WALKERS.length)]; layer.appendChild(e); setTimeout(() => e.remove(), 6200); },
    () => { const e = document.createElement("div"); e.className = "d-bubble"; e.textContent = SHOUTS[Math.floor(Math.random() * SHOUTS.length)]; e.style.left = 10 + Math.random() * 70 + "vw"; e.style.top = 15 + Math.random() * 60 + "vh"; layer.appendChild(e); setTimeout(() => e.remove(), 2300); },
    () => { const b = $("rbox"); if (!b) return; b.classList.remove("shake"); void b.offsetWidth; b.classList.add("shake"); },
    () => { const tx = view.querySelector(".typing-text"); if (!tx) return; tx.classList.add("wobble"); setTimeout(() => tx.classList.remove("wobble"), 1000); },
    () => { const tx = view.querySelector(".typing-text"); if (!tx) return; tx.classList.add("rainbow"); setTimeout(() => tx.classList.remove("rainbow"), 1600); }
  ];
  function startDistractions(packs) {
    stopDistractions();
    const extra = (packs || []).map((id) => G.item(id)).filter(Boolean);
    EMOJI = extra.length ? extra.flatMap((p) => p.emojis).concat(EMOJI_BASE.slice(0, 4)) : EMOJI_BASE;
    WALKERS = WALKERS_BASE.concat(extra.flatMap((p) => p.walkers));
    SHOUTS = SHOUTS_BASE.concat(extra.flatMap((p) => p.shouts));
    const next = () => { dTimer = setTimeout(() => { effects[Math.floor(Math.random() * effects.length)](); next(); }, 3500 + Math.random() * 4000); };
    next();
  }
  function stopDistractions() { clearTimeout(dTimer); dTimer = null; layer.innerHTML = ""; }

  /* ---------------- start ---------------- */
  if (params.get("race")) openMatch(params.get("race"));
  else if (params.get("vs")) {
    try { const m = await api.createChallenge(params.get("vs"), false); openMatch(m.id); }
    catch (e) { KCUI.toast(esc(KCUI.errText(e)), "bad"); lobby(); }
  } else lobby();
});
