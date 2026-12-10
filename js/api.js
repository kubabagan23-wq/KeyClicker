/* ===========================================================
   KeyClicker data layer
   - Live mode: Appwrite (accounts, database tables, realtime)
   - Demo mode: everything stored in this browser (localStorage)
   Every page talks to `KCApi` only, so both modes behave alike.
   =========================================================== */
(function () {
  const cfg = window.KC_CONFIG || {};
  const LIVE = !!(cfg.APPWRITE && cfg.APPWRITE.projectId && !cfg.APPWRITE.projectId.startsWith("YOUR_") && window.Appwrite);
  const SITE = location.href.replace(/[^/]*([?#].*)?$/, ""); // folder of the current page
  const G = window.KCGame;
  const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;

  const err = (key) => { const e = new Error(key); e.i18n = key; return e; };

  /* =========================================================
     LIVE (Appwrite)
     ========================================================= */
  function liveApi() {
    const A = window.Appwrite, C = cfg.APPWRITE;
    const client = new A.Client().setEndpoint(C.endpoint).setProject(C.projectId);
    const account = new A.Account(client), tdb = new A.TablesDB(client), Q = A.Query, P = A.Permission, R = A.Role;
    let rt = null; const realtime = () => (rt = rt || new A.Realtime(client));
    const DB = C.databaseId;
    const T = Object.assign({ profiles: "profiles", usernames: "usernames", results: "results", friendships: "friendships", matches: "matches" }, C.tables || {});
    const now = () => new Date().toISOString();
    const lower = (s) => String(s || "").trim().toLowerCase();
    const J = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
    let me = null, userCache = null, recovery = null;
    const profCache = {};

    const mapErr = (e) => {
      const ty = (e && e.type) || "", msg = (e && e.message) || "";
      if (/user_already_exists|already exists/i.test(ty + msg) && /email|user_already/i.test(ty + msg)) return err("emailInUse");
      if (/invalid.*email|email.*invalid/i.test(msg)) return err("invalidEmail");
      if (/password.*(8|length|short)/i.test(msg)) return err("errPasswordShort");
      if (/user_invalid_credentials|invalid credentials/i.test(ty + msg)) return err("errLogin");
      if (/rate_limit|too many/i.test(ty + msg)) return err("tooMany");
      if (/user_unauthorized|not authorized|missing scope/i.test(ty + msg)) return err("notAllowed");
      return e;
    };
    const rows = async (table, queries) => (await tdb.listRows({ databaseId: DB, tableId: table, queries })).rows;
    const getRow = (table, id) => tdb.getRow({ databaseId: DB, tableId: table, rowId: id });
    const createRow = (table, id, data, perms) => tdb.createRow({ databaseId: DB, tableId: table, rowId: id, data, permissions: perms });
    const updateRow = (table, id, data) => tdb.updateRow({ databaseId: DB, tableId: table, rowId: id, data });
    const deleteRow = (table, id) => tdb.deleteRow({ databaseId: DB, tableId: table, rowId: id });

    /* ---- profiles: username columns + everything else as JSON in "data" ---- */
    const fromProfileRow = (r) => ({ ...J(r.data, {}), id: r.$id, username: r.username, username_lower: r.username_lower });
    const pub = (p) => p && ({ id: p.id, username: p.username, avatar: p.avatar, clickers: p.clickers || 0, win_streak: p.win_streak || 0, best_wpm: p.best_wpm || 0, wins: p.wins || 0, allow_friend_requests: p.allow_friend_requests !== false });
    async function writeProfile(p) {
      const { id, email, username, username_lower, ...rest } = p;
      await updateRow(T.profiles, id, { username, username_lower: lower(username), data: JSON.stringify(rest) });
      profCache[id] = null;
    }
    async function profileOf(id) {
      if (profCache[id] && Date.now() - profCache[id].t < 30000) return profCache[id].p;
      let p; try { p = pub(fromProfileRow(await getRow(T.profiles, id))); } catch (e) { p = { id, username: "?", avatar: "" }; }
      profCache[id] = { p, t: Date.now() }; return p;
    }
    function daily(p) {
      const day = G.today(), last = p.last_practice;
      if (last === day) return {};
      const streak = last && G.dayDiff(day, last) === 1 ? (p.daily_streak || 0) + 1 : 1;
      return { daily_streak: streak, best_daily_streak: Math.max(p.best_daily_streak || 0, streak), last_practice: day };
    }
    async function emailFor(identifier) {
      const id = identifier.trim();
      if (id.includes("@")) return id;
      try { return (await getRow(T.usernames, lower(id))).email; } catch (e) { return null; }
    }
    async function endSession() { try { await account.deleteSession({ sessionId: "current" }); } catch (e) {} userCache = null; me = null; }

    /* ---- matches: plain columns, results as small JSON strings ---- */
    function fromMatchRow(r) {
      const info = J(r.info, {}), c = J(r.c_result, null), o = J(r.o_result, null);
      return {
        id: r.$id, challenger: r.challenger, opponent: r.opponent, status: r.status, started: !!r.started,
        text: info.text, distractions: !!info.distractions, distraction_packs: info.packs || [], created_at: info.created_at || r.$createdAt,
        challenger_wpm: c ? c.wpm : null, challenger_acc: c ? c.acc : null, opponent_wpm: o ? o.wpm : null, opponent_acc: o ? o.acc : null,
        winner: r.winner || null, finished_at: info.finished_at, c_settled: !!r.c_settled, o_settled: !!r.o_settled
      };
    }

    const api = {
      mode: "live",
      async getUser() {
        if (userCache) return userCache;
        try { const u = await account.get(); if (!u.emailVerification) return null; userCache = { id: u.$id, email: u.email }; return userCache; }
        catch (e) { return null; }
      },
      onAuthChange() {},

      async usernameAvailable(name) { try { await getRow(T.usernames, lower(name)); return false; } catch (e) { return true; } },
      async signUp({ username, email, password, avatar }) {
        if (!USERNAME_RE.test(username)) throw err("errUsername");
        if (!(await api.usernameAvailable(username))) throw err("errUsernameTaken");
        await endSession();
        let user;
        try { user = await account.create({ userId: A.ID.unique(), email, password, name: username }); } catch (e) { throw mapErr(e); }
        try { await account.createEmailPasswordSession({ email, password }); } catch (e) { throw mapErr(e); }
        const uid = user.$id;
        const own = [P.read(R.users()), P.update(R.user(uid)), P.delete(R.user(uid))];
        try {
          await createRow(T.usernames, lower(username), { uid, email }, [P.read(R.any()), P.update(R.user(uid)), P.delete(R.user(uid))]);
          await createRow(T.profiles, uid, {
            username, username_lower: lower(username),
            data: JSON.stringify({
              avatar: avatar || "emoji:🦊:#FFC24B", clickers: 0, clickers_spent: 0, owned: [], lessons_completed: 0, best_wpm: 0, wins: 0, losses: 0,
              win_streak: 0, best_streak: 0, language: KC_getLang(), theme: "#4C4A53", prefs: {}, allow_friend_requests: true,
              daily_streak: 0, best_daily_streak: 0, last_practice: null, tests_done: 0, created_at: now()
            })
          }, own);
        } catch (e) { await endSession(); throw /already exists|row_already_exists|document_already_exists/i.test((e.type || "") + e.message) ? err("errUsernameTaken") : mapErr(e); }
        await account.createVerification({ url: SITE + "verify.html" });
        await endSession();
        api._pending = { email, password };
        return { needsConfirm: true };
      },
      async resendConfirmation() {
        const pnd = api._pending; if (!pnd) return;
        await endSession();
        await account.createEmailPasswordSession(pnd);
        await account.createVerification({ url: SITE + "verify.html" });
        await endSession();
      },
      async confirmEmail(userId, secret) { await account.updateVerification({ userId, secret }); },
      async signIn({ identifier, password }) {
        const email = await emailFor(identifier);
        if (!email) throw err("errLogin");
        await endSession();
        try { await account.createEmailPasswordSession({ email, password }); } catch (e) { throw mapErr(e); }
        const u = await account.get();
        if (!u.emailVerification) { api._pending = { email, password }; await endSession(); throw err("emailNotConfirmed"); }
        // keep the username → email lookup current after an email change
        try { const p = fromProfileRow(await getRow(T.profiles, u.$id)); await updateRow(T.usernames, p.username_lower, { email: u.email }); } catch (e) {}
      },
      async signOut() { await endSession(); },
      async requestPasswordReset(identifier) {
        const email = await emailFor(identifier);
        if (!email) return; // don't reveal whether the account exists
        try { await account.createRecovery({ email, url: SITE + "reset.html" }); } catch (e) { if (!/user_not_found/i.test(e.type || "")) throw mapErr(e); }
      },
      async waitForRecovery() {
        const q = new URLSearchParams(location.search);
        if (q.get("userId") && q.get("secret")) { recovery = { userId: q.get("userId"), secret: q.get("secret") }; return true; }
        return false;
      },
      async updatePassword(password) {
        if (recovery) { try { await account.updateRecovery({ ...recovery, password }); recovery = null; return { reset: true }; } catch (e) { throw mapErr(e); } }
        // Changing it from Settings: Appwrite needs the old password, so we email a secure reset link instead.
        const u = await api.getUser();
        await account.createRecovery({ email: u.email, url: SITE + "reset.html" });
        return { emailed: true };
      },
      async updateEmail(email, password) {
        try {
          await account.updateEmail({ email, password });
          await account.createVerification({ url: SITE + "verify.html" });
          const p = await api.getProfile(true);
          await updateRow(T.usernames, p.username_lower, { email });
          userCache = null;
        } catch (e) { throw mapErr(e); }
      },

      async getProfile(force) {
        if (me && !force) return me;
        const user = await api.getUser(); if (!user) return null;
        try { me = { ...fromProfileRow(await getRow(T.profiles, user.id)), email: user.email }; } catch (e) { return null; }
        return me;
      },
      async updateProfile(patch) {
        const p = await api.getProfile(true);
        if (patch.username && patch.username !== p.username) {
          if (!USERNAME_RE.test(patch.username)) throw err("errUsername");
          if (lower(patch.username) !== p.username_lower) {
            if (!(await api.usernameAvailable(patch.username))) throw err("errUsernameTaken");
            const u = await api.getUser();
            await createRow(T.usernames, lower(patch.username), { uid: p.id, email: u.email }, [P.read(R.any()), P.update(R.user(p.id)), P.delete(R.user(p.id))]);
            await deleteRow(T.usernames, p.username_lower).catch(() => {});
          }
        }
        try { await writeProfile({ ...p, ...patch }); } catch (e) { throw mapErr(e); }
        return api.getProfile(true);
      },

      async saveResult(r) {
        const p = await api.getProfile(true), before = p.clickers;
        const earned = G.clickersEarned(r.lesson, r.wpm, r.accuracy, r.passed, r.lesson < p.lessons_completed);
        const res = { lesson_index: r.lesson, wpm: r.wpm, accuracy: r.accuracy, duration_sec: r.duration, errors: r.errors, key_errors: r.keyErrors || {}, passed: r.passed, clickers_earned: earned, created_at: now() };
        try {
          await createRow(T.results, A.ID.unique(), { user_id: p.id, kind: "lesson", data: JSON.stringify(res) }, [P.read(R.user(p.id)), P.delete(R.user(p.id))]);
          await writeProfile({ ...p, clickers: p.clickers + earned, best_wpm: Math.max(p.best_wpm || 0, r.wpm),
            lessons_completed: r.passed ? Math.max(p.lessons_completed, r.lesson + 1) : p.lessons_completed, ...daily(p) });
        } catch (e) { throw mapErr(e); }
        return { earned, profile: await api.getProfile(true), before };
      },
      async listResults(kind, limit) {
        const user = await api.getUser();
        const list = await rows(T.results, [Q.equal("user_id", user.id), Q.equal("kind", kind), Q.orderDesc("$createdAt"), Q.limit(limit)]);
        return list.map((r) => ({ id: r.$id, ...J(r.data, {}) }));
      },
      getResults(limit = 200) { return api.listResults("lesson", limit); },
      async saveTest(r) {
        const p = await api.getProfile(true);
        const earned = G.testClickers(r.wpm, r.accuracy, r.duration);
        const res = { mode: r.mode, wpm: r.wpm, accuracy: r.accuracy, duration_sec: r.duration, chars: r.chars, key_errors: r.keyErrors || {}, clickers_earned: earned, created_at: now() };
        try {
          await createRow(T.results, A.ID.unique(), { user_id: p.id, kind: "test", data: JSON.stringify(res) }, [P.read(R.user(p.id)), P.delete(R.user(p.id))]);
          await writeProfile({ ...p, clickers: p.clickers + earned, best_wpm: Math.max(p.best_wpm || 0, r.wpm), tests_done: (p.tests_done || 0) + 1, ...daily(p) });
        } catch (e) { throw mapErr(e); }
        return { earned, profile: await api.getProfile(true) };
      },
      getTests(limit = 100) { return api.listResults("test", limit); },
      async buyItem(id) {
        const item = G.item(id); if (!item) throw new Error("Unknown item");
        const p = await api.getProfile(true), owned = p.owned || [];
        if (!owned.includes(id)) {
          if (p.clickers - (p.clickers_spent || 0) < item.price) throw err("notEnough");
          const purchases = (p.purchases || []).concat({ item: id, price: item.price, at: now() });
          await writeProfile({ ...p, owned: owned.concat(id), clickers_spent: (p.clickers_spent || 0) + item.price, purchases });
        }
        return api.getProfile(true);
      },

      async searchUsers(q) {
        const user = await api.getUser();
        const list = await rows(T.profiles, [Q.startsWith("username_lower", lower(q)), Q.limit(16)]);
        return list.filter((r) => r.$id !== user.id).map((r) => pub(fromProfileRow(r))).slice(0, 15);
      },
      async getFriendships() {
        const user = await api.getUser();
        const list = await rows(T.friendships, [Q.or([Q.equal("requester", user.id), Q.equal("addressee", user.id)]), Q.limit(500)]);
        return Promise.all(list.map(async (f) => {
          const out = f.requester === user.id;
          return { id: f.$id, status: f.status, outgoing: out, other: await profileOf(out ? f.addressee : f.requester), created_at: f.$createdAt };
        }));
      },
      async sendFriendRequest(userId) {
        const user = await api.getUser();
        const target = await profileOf(userId);
        if (target.allow_friend_requests === false) throw err("notAccepting");
        if ((await api.getFriendships()).some((f) => f.other.id === userId)) return;
        try {
          await createRow(T.friendships, A.ID.unique(), { requester: user.id, addressee: userId, status: "pending" },
            [P.read(R.user(user.id)), P.read(R.user(userId)), P.update(R.user(userId)), P.delete(R.user(user.id)), P.delete(R.user(userId))]);
        } catch (e) { throw mapErr(e); }
      },
      async acceptFriend(id) { await updateRow(T.friendships, String(id), { status: "accepted" }); },
      async removeFriendship(id) { await deleteRow(T.friendships, String(id)); },

      async createChallenge(opponentId, distractions, packs) {
        const user = await api.getUser();
        const info = { text: G.raceText(), distractions: !!distractions, packs: packs || [], created_at: now() };
        const both = [P.read(R.user(user.id)), P.read(R.user(opponentId)), P.update(R.user(user.id)), P.update(R.user(opponentId))];
        let r;
        try { r = await createRow(T.matches, A.ID.unique(), { challenger: user.id, opponent: opponentId, status: "pending", info: JSON.stringify(info), started: false, c_settled: false, o_settled: false }, both); }
        catch (e) { throw mapErr(e); }
        return fromMatchRow(r);
      },
      async respondChallenge(id, accept) { await updateRow(T.matches, id, { status: accept ? "accepted" : "declined" }); },
      async cancelChallenge(id) { await updateRow(T.matches, id, { status: "cancelled" }).catch(() => {}); },
      async withPlayers(m) { return { ...m, challenger_p: await profileOf(m.challenger), opponent_p: await profileOf(m.opponent) }; },
      async getMatch(id) {
        let m = fromMatchRow(await getRow(T.matches, id));
        // Both scores are in but nobody has picked the winner yet: do it now.
        if (m.status === "accepted" && m.challenger_wpm != null && m.opponent_wpm != null) {
          const s1 = m.challenger_wpm * m.challenger_acc, s2 = m.opponent_wpm * m.opponent_acc;
          const winner = s1 > s2 ? m.challenger : s2 > s1 ? m.opponent : "";
          await updateRow(T.matches, id, { status: "finished", winner }).catch(() => {});
          m = { ...m, status: "finished", winner: winner || null };
        }
        if (m.status === "finished") m = await settle(m);
        return api.withPlayers(m);
      },
      async getMatches(limit = 10) {
        const user = await api.getUser();
        const list = await rows(T.matches, [Q.or([Q.equal("challenger", user.id), Q.equal("opponent", user.id)]), Q.orderDesc("$createdAt"), Q.limit(limit)]);
        const out = [];
        for (const r of list) { let m = fromMatchRow(r); if (m.status === "finished") m = await settle(m); out.push(await api.withPlayers(m)); }
        return out;
      },
      async finishMatch(id, wpm, accuracy) {
        const user = await api.getUser();
        let m = fromMatchRow(await getRow(T.matches, id));
        if (m.status === "accepted") {
          const mine = m.challenger === user.id ? "c_result" : "o_result";
          await updateRow(T.matches, id, { [mine]: JSON.stringify({ wpm: Math.min(wpm, 250), acc: Math.min(accuracy, 100) }) });
        }
        return api.getMatch(id);
      },
      /* Live race: each player writes progress into their own column (c_prog / o_prog); "started" begins the countdown. */
      joinRace(matchId, myId, handlers) {
        let isC = null, seenStart = false, lastOther = {}, timer = null, queued = null, sub = null, closed = false;
        const col = () => (isC ? "c_prog" : "o_prog");
        const handle = (r) => {
          if (isC === null) isC = r.challenger === myId;
          const mine = J(isC ? r.c_prog : r.o_prog, {}), other = J(isC ? r.o_prog : r.c_prog, {});
          handlers.onPresence && handlers.onPresence([mine.j && myId, other.j && "other"].filter(Boolean));
          if (other.p !== lastOther.p || other.w !== lastOther.w) handlers.onMessage && handlers.onMessage({ type: "progress", pct: other.p || 0, wpm: other.w || 0 });
          if (other.d && !lastOther.d) handlers.onMessage && handlers.onMessage({ type: "done", wpm: other.w || 0 });
          lastOther = other;
          if (r.started && !seenStart) { seenStart = true; handlers.onMessage && handlers.onMessage({ type: "start", delay: 3500 }); }
        };
        getRow(T.matches, matchId).then(async (r) => {
          isC = r.challenger === myId;
          const fresh = await updateRow(T.matches, matchId, { [col()]: JSON.stringify({ j: 1, p: 0, w: 0 }) });
          handle(fresh);
          sub = await realtime().subscribe(A.Channel.tablesdb(DB).table(T.matches).row(matchId), (ev) => { if (!closed) handle(ev.payload); });
          if (closed) sub.unsubscribe();
        });
        const flush = () => { timer = null; if (queued && isC !== null) { updateRow(T.matches, matchId, { [col()]: JSON.stringify(queued) }).catch(() => {}); queued = null; } };
        return {
          send(payload) {
            if (payload.type === "start") { if (!seenStart) updateRow(T.matches, matchId, { started: true }).catch(() => {}); return; }
            if (payload.type === "progress") { queued = { j: 1, p: Math.round(payload.pct * 1000) / 1000, w: payload.wpm }; if (!timer) timer = setTimeout(flush, 500); return; }
            if (payload.type === "done") { clearTimeout(timer); timer = null; queued = null; updateRow(T.matches, matchId, { [col()]: JSON.stringify({ j: 1, p: 1, w: payload.wpm, d: 1 }) }).catch(() => {}); }
          },
          leave() { closed = true; clearTimeout(timer); if (sub) sub.unsubscribe(); }
        };
      },

      async getNotifications() {
        const user = await api.getUser(); if (!user) return [];
        const [fr, mt] = await Promise.all([api.getFriendships(), api.getMatches(20)]);
        const out = [];
        fr.filter((f) => f.status === "pending" && !f.outgoing).forEach((f) => out.push({ type: "friend", id: f.id, user: f.other, at: f.created_at }));
        const fresh = (m) => Date.now() - new Date(m.created_at).getTime() < 30 * 60 * 1000;
        mt.filter((m) => m.status === "pending" && m.opponent === user.id && fresh(m)).forEach((m) => out.push({ type: "challenge", id: m.id, user: m.challenger_p, at: m.created_at, match: m }));
        mt.filter((m) => m.status === "accepted" && m.challenger === user.id && m.challenger_wpm == null && fresh(m)).forEach((m) => out.push({ type: "accepted", id: m.id, user: m.opponent_p, at: m.created_at, match: m }));
        return out;
      },
      subscribeChanges(cb) {
        let subs = [];
        Promise.all([
          realtime().subscribe(A.Channel.tablesdb(DB).table(T.friendships).row(), () => cb()),
          realtime().subscribe(A.Channel.tablesdb(DB).table(T.matches).row(), () => cb())
        ]).then((s) => (subs = s)).catch(() => {});
        return () => subs.forEach((s) => s.unsubscribe());
      },
      async deleteAccount() {
        const p = await api.getProfile(true);
        const mine = await rows(T.results, [Q.equal("user_id", p.id), Q.limit(1000)]);
        for (const r of mine) await deleteRow(T.results, r.$id).catch(() => {});
        for (const f of await api.getFriendships()) await deleteRow(T.friendships, f.id).catch(() => {});
        await deleteRow(T.usernames, p.username_lower).catch(() => {});
        await deleteRow(T.profiles, p.id).catch(() => {});
        await account.updateStatus(); // turns the login off for good
        await endSession();
      }
    };

    /* Count a finished race once per player: wins, losses and win streak. */
    async function settle(m) {
      const user = await api.getUser(); if (!user) return m;
      const isC = m.challenger === user.id, flag = isC ? "c_settled" : "o_settled";
      if (m[flag]) return m;
      try {
        await updateRow(T.matches, m.id, { [flag]: true });
        const p = await api.getProfile(true), upd = {};
        if (m.winner === user.id) { upd.wins = (p.wins || 0) + 1; upd.win_streak = (p.win_streak || 0) + 1; upd.best_streak = Math.max(p.best_streak || 0, upd.win_streak); }
        else if (m.winner) { upd.losses = (p.losses || 0) + 1; upd.win_streak = 0; }
        if (Object.keys(upd).length) await writeProfile({ ...p, ...upd });
      } catch (e) { console.warn(e); }
      return { ...m, [flag]: true };
    }
    return api;
  }

  /* =========================================================
     DEMO (localStorage)
     ========================================================= */
  function demoApi() {
    const KEY = "kc_demo_db_v1";
    const now = () => new Date().toISOString();
    const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
    const blank = (o) => Object.assign({ clickers: 0, lessons_completed: 0, best_wpm: 0, wins: 0, losses: 0, win_streak: 0, best_streak: 0, language: "en", theme: "#4C4A53", prefs: {}, allow_friend_requests: true, clickers_spent: 0, owned: [], daily_streak: 0, best_daily_streak: 0, last_practice: null, tests_done: 0, created_at: now() }, o);

    function seed() {
      const bots = [
        ["TypeTiger", "emoji:🐯:#FF9F43", 1400, 62], ["QwertyQueen", "emoji:👑:#A78BFA", 2600, 78], ["SpeedySam", "emoji:⚡:#5EE6A8", 600, 45],
        ["NinjaKeys", "emoji:🥷:#64748B", 3900, 92], ["LunaTypes", "emoji:🌙:#60A5FA", 300, 34], ["PixelPaws", "emoji:🐱:#F472B6", 900, 50]
      ];
      return {
        users: bots.map(([username, avatar, clickers, wpm]) => blank({ id: "bot-" + username, username, avatar, clickers, best_wpm: wpm, bot: true, confirmed: true, email: username.toLowerCase() + "@demo.keyclicker" })),
        results: [], tests: [], friendships: [], matches: [], session: null
      };
    }
    function load() {
      let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
      d = d || seed(); d.tests = d.tests || [];
      d.users.forEach((u) => { if (!Array.isArray(u.owned)) u.owned = []; u.clickers_spent = u.clickers_spent || 0; u.tests_done = u.tests_done || 0; u.daily_streak = u.daily_streak || 0; u.best_daily_streak = u.best_daily_streak || 0; });
      return d;
    }
    function bumpDaily(u) {
      const day = G.today(), last = u.last_practice;
      if (last === day) return;
      u.daily_streak = last && G.dayDiff(day, last) === 1 ? u.daily_streak + 1 : 1;
      u.best_daily_streak = Math.max(u.best_daily_streak, u.daily_streak);
      u.last_practice = day;
    }
    function save(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* storage may be blocked */ } }
    const db = () => load();
    const pub = (u) => u && ({ id: u.id, username: u.username, avatar: u.avatar, clickers: u.clickers, win_streak: u.win_streak, best_wpm: u.best_wpm, wins: u.wins, allow_friend_requests: u.allow_friend_requests !== false });
    const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms));
    const listeners = [];
    const fire = () => listeners.forEach((cb) => { try { cb(); } catch (e) {} });

    const api = {
      mode: "demo",
      async getUser() { const d = db(); const u = d.users.find((x) => x.id === d.session); return u ? { id: u.id, email: u.email } : null; },
      onAuthChange() {},
      async usernameAvailable(name) { return !db().users.some((u) => u.username.toLowerCase() === name.toLowerCase()); },
      async signUp({ username, email, password, avatar }) {
        await delay(300);
        if (!USERNAME_RE.test(username)) throw err("errUsername");
        const d = db();
        if (d.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) throw err("errUsernameTaken");
        if (d.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) throw new Error("An account with this email already exists.");
        const user = blank({ id: uid(), username, email, password, avatar, confirmed: false });
        d.users.push(user);
        // A friendly bot says hi so the notification bell has something to show.
        d.friendships.push({ id: uid(), requester: "bot-QwertyQueen", addressee: user.id, status: "pending", created_at: now() });
        save(d);
        return { needsConfirm: true };
      },
      async resendConfirmation() { await delay(300); },
      async demoConfirm(email) {
        const d = db(); const u = d.users.find((x) => x.email.toLowerCase() === email.toLowerCase());
        if (u) { u.confirmed = true; d.session = u.id; save(d); }
      },
      async signIn({ identifier, password }) {
        await delay(250);
        const d = db(); const id = identifier.trim().toLowerCase();
        const u = d.users.find((x) => !x.bot && (x.username.toLowerCase() === id || x.email.toLowerCase() === id));
        if (!u || u.password !== password) throw err("errLogin");
        if (!u.confirmed) throw err("emailNotConfirmed");
        d.session = u.id; save(d);
      },
      async signOut() { const d = db(); d.session = null; save(d); },
      async requestPasswordReset(identifier) {
        await delay(300);
        const d = db(); const id = identifier.trim().toLowerCase();
        const u = d.users.find((x) => !x.bot && (x.username.toLowerCase() === id || x.email.toLowerCase() === id));
        if (u) { d.resetFor = u.id; save(d); }
      },
      async waitForRecovery() { const d = db(); if (d.resetFor) { d.session = d.resetFor; save(d); return true; } return !!d.session; },
      async updatePassword(password) {
        const d = db(); const u = d.users.find((x) => x.id === (d.session || d.resetFor));
        if (!u) throw err("resetInvalid");
        u.password = password; d.session = u.id; delete d.resetFor; save(d);
      },
      async updateEmail(email) { const d = db(); const u = d.users.find((x) => x.id === d.session); u.email = email; save(d); },

      async getProfile() {
        const d = db(); const u = d.users.find((x) => x.id === d.session);
        if (!u) return null;
        const { password, ...rest } = u; return rest;
      },
      async updateProfile(patch) {
        await delay();
        const d = db(); const u = d.users.find((x) => x.id === d.session);
        if (patch.username) {
          if (!USERNAME_RE.test(patch.username)) throw err("errUsername");
          if (d.users.some((x) => x.id !== u.id && x.username.toLowerCase() === patch.username.toLowerCase())) throw err("errUsernameTaken");
        }
        Object.assign(u, patch); save(d);
        return api.getProfile();
      },

      async saveResult(r) {
        const d = db(); const u = d.users.find((x) => x.id === d.session);
        const before = u.clickers;
        const already = r.lesson < u.lessons_completed;
        const earned = G.clickersEarned(r.lesson, r.wpm, r.accuracy, r.passed, already);
        u.clickers += earned;
        if (r.passed) u.lessons_completed = Math.max(u.lessons_completed, r.lesson + 1);
        u.best_wpm = Math.max(u.best_wpm, r.wpm);
        bumpDaily(u);
        d.results.push({ id: uid(), user_id: u.id, lesson_index: r.lesson, wpm: r.wpm, accuracy: r.accuracy, duration_sec: r.duration, errors: r.errors, key_errors: r.keyErrors, passed: r.passed, clickers_earned: earned, created_at: now() });
        save(d);
        return { earned, profile: await api.getProfile(), before };
      },
      async saveTest(r) {
        const d = db(); const u = d.users.find((x) => x.id === d.session);
        const earned = G.testClickers(r.wpm, r.accuracy, r.duration);
        u.clickers += earned; u.best_wpm = Math.max(u.best_wpm, r.wpm); u.tests_done++; bumpDaily(u);
        d.tests.push({ id: uid(), user_id: u.id, mode: r.mode, wpm: r.wpm, accuracy: r.accuracy, duration_sec: r.duration, chars: r.chars, key_errors: r.keyErrors, clickers_earned: earned, created_at: now() });
        save(d);
        return { earned, profile: await api.getProfile() };
      },
      async getTests(limit = 100) {
        const d = db();
        return d.tests.filter((r) => r.user_id === d.session).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
      },
      async buyItem(id) {
        await delay();
        const d = db(); const u = d.users.find((x) => x.id === d.session); const item = G.item(id);
        if (!item) throw new Error("Unknown item");
        if (!u.owned.includes(id)) {
          if (u.clickers - u.clickers_spent < item.price) throw err("notEnough");
          u.owned.push(id); u.clickers_spent += item.price;
          (u.purchases = u.purchases || []).push({ item: id, price: item.price, at: now() }); save(d);
        }
        return api.getProfile();
      },
      async getResults(limit = 200) {
        const d = db();
        return d.results.filter((r) => r.user_id === d.session).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
      },

      async searchUsers(q) {
        await delay();
        const d = db(); q = q.toLowerCase();
        return d.users.filter((u) => u.id !== d.session && u.username.toLowerCase().startsWith(q)).slice(0, 15).map(pub);
      },
      async getFriendships() {
        const d = db(); const me = d.session;
        return d.friendships.filter((f) => f.requester === me || f.addressee === me).map((f) => {
          const out = f.requester === me;
          return { id: f.id, status: f.status, outgoing: out, other: pub(d.users.find((u) => u.id === (out ? f.addressee : f.requester))), created_at: f.created_at };
        }).filter((f) => f.other);
      },
      async sendFriendRequest(userId) {
        const d = db(); const me = d.session;
        if (d.friendships.some((f) => (f.requester === me && f.addressee === userId) || (f.addressee === me && f.requester === userId))) return;
        const target = d.users.find((u) => u.id === userId);
        if (target && target.allow_friend_requests === false) throw err("notAccepting");
        const bot = userId.startsWith("bot-");
        d.friendships.push({ id: uid(), requester: me, addressee: userId, status: bot ? "accepted" : "pending", created_at: now() });
        save(d); fire();
        return { autoAccepted: bot };
      },
      async acceptFriend(id) { const d = db(); const f = d.friendships.find((x) => x.id === id); if (f) f.status = "accepted"; save(d); fire(); },
      async removeFriendship(id) { const d = db(); d.friendships = d.friendships.filter((x) => x.id !== id); save(d); fire(); },

      async createChallenge(opponentId, distractions, packs) {
        const d = db();
        const m = { id: uid(), challenger: d.session, opponent: opponentId, status: opponentId.startsWith("bot-") ? "accepted" : "pending", text: G.raceText(), distractions: !!distractions, distraction_packs: packs || [], created_at: now(), winner: null };
        d.matches.push(m); save(d); fire();
        return m;
      },
      async respondChallenge(id, accept) { const d = db(); const m = d.matches.find((x) => x.id === id); if (m) m.status = accept ? "accepted" : "declined"; save(d); fire(); },
      async cancelChallenge(id) { const d = db(); const m = d.matches.find((x) => x.id === id); if (m) m.status = "cancelled"; save(d); },
      async getMatch(id) {
        const d = db(); const m = d.matches.find((x) => x.id === id); if (!m) throw new Error("Race not found");
        return { ...m, challenger_p: pub(d.users.find((u) => u.id === m.challenger)), opponent_p: pub(d.users.find((u) => u.id === m.opponent)) };
      },
      async getMatches(limit = 10) {
        const d = db();
        return d.matches.filter((m) => m.challenger === d.session || m.opponent === d.session).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit)
          .map((m) => ({ ...m, challenger_p: pub(d.users.find((u) => u.id === m.challenger)), opponent_p: pub(d.users.find((u) => u.id === m.opponent)) }));
      },
      /* Demo: the opponent is a bot, so the page passes the bot's score in. */
      async finishMatch(id, wpm, accuracy, botScore) {
        const d = db(); const m = d.matches.find((x) => x.id === id); const u = d.users.find((x) => x.id === d.session);
        m.challenger_wpm = wpm; m.challenger_acc = accuracy;
        m.opponent_wpm = botScore.wpm; m.opponent_acc = botScore.accuracy;
        const mine = wpm * accuracy / 100, theirs = botScore.wpm * botScore.accuracy / 100;
        m.status = "finished"; m.finished_at = now();
        if (Math.abs(mine - theirs) < 0.01) m.winner = null;
        else if (mine > theirs) { m.winner = u.id; u.wins++; u.win_streak++; u.best_streak = Math.max(u.best_streak, u.win_streak); }
        else { m.winner = m.opponent; u.losses++; u.win_streak = 0; }
        save(d);
        return m;
      },
      joinRace() { return null; },

      async getNotifications() {
        const d = db(); const me = d.session; if (!me) return [];
        const out = [];
        (await api.getFriendships()).filter((f) => f.status === "pending" && !f.outgoing).forEach((f) => out.push({ type: "friend", id: f.id, user: f.other, at: f.created_at }));
        return out;
      },
      subscribeChanges(cb) { listeners.push(cb); window.addEventListener("storage", cb); return () => {}; },
      async deleteAccount() {
        const d = db(); const me = d.session;
        d.users = d.users.filter((u) => u.id !== me);
        d.results = d.results.filter((r) => r.user_id !== me);
        d.tests = d.tests.filter((r) => r.user_id !== me);
        d.friendships = d.friendships.filter((f) => f.requester !== me && f.addressee !== me);
        d.matches = d.matches.filter((m) => m.challenger !== me && m.opponent !== me);
        d.session = null; save(d);
      }
    };
    return api;
  }

  window.KCApi = LIVE ? liveApi() : demoApi();
})();
