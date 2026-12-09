/* ===========================================================
   KeyClicker game logic: levels, clickers, lesson curriculum
   
   =========================================================== */
(function () {
  const G = {};

  /* ---------- Levels (infinite) ---------- */
  G.clickersForNext = (level) => 100 + 50 * (level - 1);
  G.levelInfo = function (total) {
    let level = 1, rest = Math.max(0, total | 0);
    while (rest >= G.clickersForNext(level)) { rest -= G.clickersForNext(level); level++; }
    const need = G.clickersForNext(level);
    return { level, into: rest, need, toNext: need - rest, pct: Math.round((rest / need) * 100) };
  };
  G.titleFor = function (level) {
    if (level >= 30) return { key: "stageLegend", icon: "👑" };
    if (level >= 15) return { key: "stagePro", icon: "🚀" };
    if (level >= 8) return { key: "stageAdvanced", icon: "⚡" };
    if (level >= 4) return { key: "stageIntermediate", icon: "🔥" };
    if (level >= 2) return { key: "stageBeginner", icon: "🌱" };
    return { key: "stageNoob", icon: "🐣" };
  };

  /* ---------- Clickers earned for a lesson ---------- */
  G.clickersEarned = function (index, wpm, accuracy, passed, alreadyCompleted) {
    const base = 10 + 2 * index;
    let earned = Math.round(base * (accuracy / 100) + wpm * 0.5);
    if (!passed) earned = Math.round(earned * 0.25);
    else if (alreadyCompleted) earned = Math.round(earned * 0.5);
    return Math.min(600, Math.max(1, earned));
  };

  /* ---------- Word & sentence banks ---------- */
  const WORDS = ("a add ask all as sad dad fall glass flash salad lad alas has half had gash dash lash flag shall hall " +
    "the and for are but not you all any can her was one our out day get has him his how man new now old see two way who boy did its let put say she too use " +
    "that with have this will your from they know want been good much some time very when come here just like long make many more only over such take than them well were " +
    "about after again could every first found great house large learn never other place right small sound still study their there these thing think three water where which world would write " +
    "keep type fast key click word quick jump light happy music river green paper dream smile ocean bright story friend school simple yellow purple orange garden " +
    "pique quiet equip upper ripe tire wire tore true pour rope trip wipe query pity tower power quote rout" ).split(/\s+/);

  const SENTENCES = [
    "Practice makes progress, not perfection.",
    "The quick brown fox jumps over the lazy dog.",
    "Keep your eyes on the screen and trust your fingers.",
    "Small steps every day add up to big results.",
    "A calm mind types faster than a rushed one.",
    "Every expert was once a beginner who kept going.",
    "Rest your fingers on the home row before you start.",
    "Good typists breathe, relax and keep a steady rhythm.",
    "The river carried the paper boat past the old mill.",
    "She packed a map, a torch and three sandwiches for the hike.",
    "Bright stars filled the sky above the quiet village.",
    "Music helps some people focus while they work.",
    "Our team won the match after a very close final game.",
    "Learning a new skill feels hard until one day it feels easy.",
    "The library opens at nine and closes at six on weekdays.",
    "Fresh bread smells amazing on a cold winter morning.",
    "He fixed the bike, oiled the chain and rode to school.",
    "Never stop being curious about how things work.",
    "The robot waved hello and asked if we wanted tea.",
    "A good story can take you anywhere in the world."
  ];
  const PUNCT_SENTENCES = [
    "Wait, what? You typed that already!",
    "Yes; it's true: practice really works.",
    "\"Ready?\" she asked. \"Let's go!\"",
    "Apples, pears, plums and grapes are on sale.",
    "Don't stop now: you're almost there!",
    "Is it late? No, it's only half past eight.",
    "We'll meet at noon (or a bit later), okay?"
  ];
  const NUMBER_SENTENCES = [
    "Room 12 has 30 chairs and 15 desks.",
    "The train leaves at 7:45 and arrives at 9:10.",
    "She scored 98 points in 3 rounds.",
    "Order 4 pizzas, 6 drinks and 2 salads.",
    "The year 2026 had 365 days and 52 weeks.",
    "Call 555 0199 before 5 pm on Friday."
  ];
  const SYMBOL_SENTENCES = [
    "Email us at hello@keyclicker.app for 20% off!",
    "Price: $49.99 (save $10) #deal",
    "Use a & b, then x + y = z.",
    "Score = (wpm * accuracy) / 100;",
    "Path: C:/games/keyclicker/save_01.txt",
    "Tag your friends with @name and #typing!"
  ];

  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (arr) => arr[rnd(arr.length)];
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function drill(keys, groups) {
    const chars = keys.replace(/\s/g, "").split("");
    const out = [];
    for (let i = 0; i < groups; i++) {
      const len = 2 + rnd(3);
      let g = "";
      if (i % 4 === 0) { const c = pick(chars); g = c.repeat(3); }
      else for (let j = 0; j < len; j++) g += pick(chars);
      out.push(g);
    }
    return out.join(" ");
  }
  function words(keys, count, caps) {
    const allowed = new Set(keys.split(""));
    let pool = WORDS.filter((w) => w.split("").every((c) => allowed.has(c)));
    if (pool.length < 6) return drill(keys, count);
    const out = [];
    for (let i = 0; i < count; i++) {
      let w = pick(pool);
      if (caps && Math.random() < 0.5) w = w[0].toUpperCase() + w.slice(1);
      out.push(w);
    }
    return out.join(" ");
  }
  const sentences = (bank, n) => shuffle(bank).slice(0, n).join(" ");

  /* ---------- Curriculum ---------- */
  // stage, title (English: lesson names stay in English as they describe keys), keys, kind, minAcc, wpm
  const C = [
    ["stageNoob", "F and J", "fj", "drill"],
    ["stageNoob", "D and K", "dkfj", "drill"],
    ["stageNoob", "S and L", "slfjdk", "drill"],
    ["stageNoob", "A and ;", "a;sldkfj", "drill"],
    ["stageNoob", "Home row mix", "asdfjkl;", "drill"],
    ["stageNoob", "G and H", "asdfghjkl;", "drill"],
    ["stageNoob", "Home row words", "asdfghjkl", "words"],
    ["stageNoob", "Home row rhythm", "asdfghjkl", "words"],
    ["stageBeginner", "E and I", "eiasdfghjkl", "drill"],
    ["stageBeginner", "R and U", "ruasdfghjklei", "drill"],
    ["stageBeginner", "T and Y", "tyasdfghjkleiru", "drill"],
    ["stageBeginner", "W and O", "woasdfghjkleiruty", "drill"],
    ["stageBeginner", "Q and P", "qpasdfghjkleirutywo", "drill"],
    ["stageBeginner", "Top row words", "qwertyuiopasdfghjkl", "words"],
    ["stageBeginner", "Top & home mix", "qwertyuiopasdfghjkl", "words"],
    ["stageBeginner", "Short words", "qwertyuiopasdfghjkl", "words"],
    ["stageIntermediate", "C and ,", "c,qwertyuiopasdfghjkl", "drill"],
    ["stageIntermediate", "V and M", "vmcqwertyuiopasdfghjkl", "drill"],
    ["stageIntermediate", "X and .", "x.vmcqwertyuiopasdfghjkl", "drill"],
    ["stageIntermediate", "Z and /", "z/xvmcqwertyuiopasdfghjkl", "drill"],
    ["stageIntermediate", "B and N", "bnzxcvmqwertyuiopasdfghjkl", "drill"],
    ["stageIntermediate", "All letters", "abcdefghijklmnopqrstuvwxyz", "words"],
    ["stageIntermediate", "Capital letters", "abcdefghijklmnopqrstuvwxyz", "caps"],
    ["stageIntermediate", "Common words", "abcdefghijklmnopqrstuvwxyz", "words"],
    ["stageAdvanced", "First sentences", "", "sentences"],
    ["stageAdvanced", "Punctuation", ",.;:!?'\"", "punct"],
    ["stageAdvanced", "Numbers 1–5", "12345", "numbers"],
    ["stageAdvanced", "Numbers 6–0", "67890", "numbers"],
    ["stageAdvanced", "Mixed sentences", "", "mixed"],
    ["stageAdvanced", "Longer sentences", "", "sentences3"],
    ["stagePro", "Symbols", "@#$%&*()+=/", "symbols"],
    ["stagePro", "Paragraph", "", "paragraph"],
    ["stagePro", "Speed run 35", "", "speed", 35],
    ["stagePro", "Speed run 45", "", "speed", 45],
    ["stagePro", "Speed run 55", "", "speed", 55],
    ["stagePro", "Pro paragraph", "", "paragraph", 50]
  ];
  const STAGE_RULES = {
    stageNoob: { acc: 85, wpm: 0, icon: "🐣" },
    stageBeginner: { acc: 88, wpm: 8, icon: "🌱" },
    stageIntermediate: { acc: 90, wpm: 12, icon: "🔥" },
    stageAdvanced: { acc: 92, wpm: 18, icon: "⚡" },
    stagePro: { acc: 94, wpm: 25, icon: "🚀" },
    stageLegend: { acc: 95, wpm: 40, icon: "👑" }
  };
  G.STAGES = Object.keys(STAGE_RULES).map((k) => ({ key: k, icon: STAGE_RULES[k].icon }));
  G.FIXED_COUNT = C.length;

  G.lessonMeta = function (index) {
    if (index < C.length) {
      const [stage, title, keys, kind, wpm] = C[index];
      const r = STAGE_RULES[stage];
      return { index, stage, title, keys, kind, minAcc: r.acc, targetWpm: wpm || r.wpm, icon: r.icon };
    }
    const k = index - C.length; // endless Legend lessons
    return {
      index, stage: "stageLegend", title: "Legend " + (k + 1), keys: "", kind: k % 3 === 2 ? "symbols-para" : "paragraph",
      minAcc: 95, targetWpm: Math.min(40 + k * 2, 140), icon: "👑"
    };
  };

  G.lessonText = function (index) {
    const m = G.lessonMeta(index);
    switch (m.kind) {
      case "drill": return drill(m.keys, index < 4 ? 10 : 14);
      case "words": return words(m.keys, index < 10 ? 10 : 14);
      case "caps": return words(m.keys, 14, true);
      case "sentences": return sentences(SENTENCES, 2);
      case "sentences3": return sentences(SENTENCES, 3);
      case "punct": return sentences(PUNCT_SENTENCES, 3);
      case "numbers": return sentences(NUMBER_SENTENCES, 3);
      case "mixed": return shuffle([pick(SENTENCES), pick(PUNCT_SENTENCES), pick(NUMBER_SENTENCES)]).join(" ");
      case "symbols": return sentences(SYMBOL_SENTENCES, 3);
      case "speed": return sentences(SENTENCES, 2);
      case "paragraph": return sentences(SENTENCES, 4);
      case "symbols-para": return shuffle([pick(SENTENCES), pick(SYMBOL_SENTENCES), pick(PUNCT_SENTENCES), pick(NUMBER_SENTENCES)]).join(" ");
      default: return sentences(SENTENCES, 2);
    }
  };
  G.raceText = () => sentences(SENTENCES, 2) + " " + pick(PUNCT_SENTENCES);

  /* ---------- Keyboard layout for the on-screen keyboard ---------- */
  G.KB_LAYOUTS = {
    qwerty: [
      ["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="],
      ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p", "[", "]"],
      ["a", "s", "d", "f", "g", "h", "j", "k", "l", ";", "'"],
      ["z", "x", "c", "v", "b", "n", "m", ",", ".", "/"]],
    azerty: [
      ["²", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", ")", "="],
      ["a", "z", "e", "r", "t", "y", "u", "i", "o", "p", "^", "$"],
      ["q", "s", "d", "f", "g", "h", "j", "k", "l", "m", "ù"],
      ["w", "x", "c", "v", "b", "n", ",", ";", ":", "!"]],
    qwertz: [
      ["^", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "ß", "´"],
      ["q", "w", "e", "r", "t", "z", "u", "i", "o", "p", "ü", "+"],
      ["a", "s", "d", "f", "g", "h", "j", "k", "l", "ö", "ä"],
      ["y", "x", "c", "v", "b", "n", "m", ",", ".", "-"]],
    dvorak: [
      ["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "[", "]"],
      ["'", ",", ".", "p", "y", "f", "g", "c", "r", "l", "/", "="],
      ["a", "o", "e", "u", "i", "d", "h", "t", "n", "s", "-"],
      [";", "q", "j", "k", "x", "b", "m", "w", "v", "z"]]
  };
  G.KB_ROWS = [
    ["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="],
    ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p", "[", "]"],
    ["a", "s", "d", "f", "g", "h", "j", "k", "l", ";", "'"],
    ["z", "x", "c", "v", "b", "n", "m", ",", ".", "/"]
  ];
  const SHIFTED = { "!": "1", "@": "2", "#": "3", "$": "4", "%": "5", "^": "6", "&": "7", "*": "8", "(": "9", ")": "0", "_": "-", "+": "=", ":": ";", "\"": "'", "<": ",", ">": ".", "?": "/", "~": "`" };
  G.baseKey = (ch) => (ch === " " ? " " : SHIFTED[ch] || ch.toLowerCase());

  /* ---------- Typing tests ---------- */
  G.TEST_MODES = [
    { id: "1m", kind: "time", minutes: 1, icon: "timer" }, { id: "2m", kind: "time", minutes: 2, icon: "timer" },
    { id: "3m", kind: "time", minutes: 3, icon: "timer" }, { id: "5m", kind: "time", minutes: 5, icon: "hourglass" },
    { id: "1p", kind: "page", pages: 1, icon: "file-text" }, { id: "2p", kind: "page", pages: 2, icon: "files" },
    { id: "3p", kind: "page", pages: 3, icon: "book-open" }
  ];
  G.WORDS_PER_PAGE = 120;
  G.testText = function (mode) {
    const words = mode.kind === "time" ? mode.minutes * 160 : mode.pages * G.WORDS_PER_PAGE;
    let out = [];
    while (out.length < words) out = out.concat(shuffle(SENTENCES.concat(PUNCT_SENTENCES, NUMBER_SENTENCES)).join(" ").split(" "));
    out = out.slice(0, words);
    let txt = out.join(" ");
    if (mode.kind === "page" && !/[.!?]$/.test(txt)) txt += ".";
    return txt;
  };
  G.testClickers = (wpm, acc, sec) => Math.min(80, Math.max(1, Math.round(wpm * (acc / 100) * Math.min(sec, 300) / 120)));

  /* ---------- Daily practice streak ---------- */
  G.today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  G.dayDiff = (a, b) => Math.round((new Date(a + "T12:00:00") - new Date(b + "T12:00:00")) / 86400000);
  /** Streak to show now: it resets to 0 if you missed yesterday. */
  G.dailyStreak = (p) => (p && p.last_practice && G.dayDiff(G.today(), String(p.last_practice).slice(0, 10)) <= 1 ? p.daily_streak || 0 : 0);
  G.practicedToday = (p) => !!(p && p.last_practice && String(p.last_practice).slice(0, 10) === G.today());

  /* ---------- Shop ---------- */
  G.SHOP = [
    { id: "pack_space", type: "icons", price: 300, icon: "🚀", emojis: ["🚀", "🪐", "👽", "🛸", "🌟"] },
    { id: "pack_food", type: "icons", price: 300, icon: "🍕", emojis: ["🍕", "🍩", "🌮", "🍔", "🍦"] },
    { id: "pack_ocean", type: "icons", price: 300, icon: "🐳", emojis: ["🐳", "🦈", "🐬", "🐠", "🦀"] },
    { id: "pack_legends", type: "icons", price: 600, icon: "🐉", emojis: ["🐉", "👑", "🧙", "🦸", "🥷"] },
    { id: "car_skate", type: "car", price: 150, icon: "🛹" },
    { id: "car_horse", type: "car", price: 200, icon: "🐎" },
    { id: "car_rocket", type: "car", price: 250, icon: "🚀" },
    { id: "car_ufo", type: "car", price: 300, icon: "🛸" },
    { id: "car_unicorn", type: "car", price: 400, icon: "🦄" },
    { id: "theme_galaxy", type: "theme", price: 400, bg: "#1B1340", icon: "🌌" },
    { id: "theme_sunset", type: "theme", price: 400, bg: "#6E2F3F", icon: "🌅" },
    { id: "theme_mint", type: "theme", price: 400, bg: "#DDF3E8", icon: "🌿" },
    { id: "theme_gold", type: "theme", price: 500, bg: "#3B3012", icon: "🏆" },
    { id: "dist_spooky", type: "distraction", price: 350, icon: "👻", emojis: ["👻", "🎃", "🦇", "🕷️", "💀"], walkers: ["🧟", "🦇"], shouts: ["Boo! 👻", "Spooky!", "🎃🎃🎃"] },
    { id: "dist_space", type: "distraction", price: 350, icon: "🪐", emojis: ["🪐", "☄️", "👽", "⭐", "🌙"], walkers: ["🛸", "👾"], shouts: ["Beam me up! 🛸", "Houston?", "👽 hi"] },
    { id: "dist_jungle", type: "distraction", price: 350, icon: "🦜", emojis: ["🍌", "🦜", "🌴", "🐒", "🥥"], walkers: ["🐒", "🦍", "🐊"], shouts: ["Ooh ooh! 🐒", "Banana break?", "Roar!"] }
  ];
  G.item = (id) => G.SHOP.find((i) => i.id === id);
  G.owns = (p, id) => !!(p && Array.isArray(p.owned) && p.owned.includes(id));
  G.balance = (p) => (p ? p.clickers - (p.clickers_spent || 0) : 0);
  G.ownedEmojis = (p) => G.SHOP.filter((i) => i.type === "icons" && G.owns(p, i.id)).flatMap((i) => i.emojis);
  G.carFor = (p, prefs) => { const c = prefs && prefs.car && G.item(prefs.car); return c && G.owns(p, c.id) ? c.icon : "🏎️"; };

  /* ---------- Achievements ---------- */
  // tpl = translation key with {n}; get(stats) = current value
  G.ACHIEVEMENTS = [
    { id: "lesson1", icon: "🎓", tpl: "achLessons", n: 1, get: (s) => s.lessons },
    { id: "lesson10", icon: "📚", tpl: "achLessons", n: 10, get: (s) => s.lessons },
    { id: "lesson36", icon: "🧠", tpl: "achLessons", n: 36, get: (s) => s.lessons },
    { id: "wpm30", icon: "🐢", tpl: "achWpm", n: 30, get: (s) => s.bestWpm },
    { id: "wpm50", icon: "🐇", tpl: "achWpm", n: 50, get: (s) => s.bestWpm },
    { id: "wpm80", icon: "🐆", tpl: "achWpm", n: 80, get: (s) => s.bestWpm },
    { id: "wpm100", icon: "⚡", tpl: "achWpm", n: 100, get: (s) => s.bestWpm },
    { id: "perfect", icon: "💯", tpl: "achPerfect", n: 1, get: (s) => s.perfect },
    { id: "level5", icon: "⭐", tpl: "achLevel", n: 5, get: (s) => s.level },
    { id: "level10", icon: "🌟", tpl: "achLevel", n: 10, get: (s) => s.level },
    { id: "level25", icon: "👑", tpl: "achLevel", n: 25, get: (s) => s.level },
    { id: "daily3", icon: "📅", tpl: "achDaily", n: 3, get: (s) => s.bestDaily },
    { id: "daily7", icon: "🗓️", tpl: "achDaily", n: 7, get: (s) => s.bestDaily },
    { id: "daily30", icon: "🔥", tpl: "achDaily", n: 30, get: (s) => s.bestDaily },
    { id: "test1", icon: "⏱️", tpl: "achTests", n: 1, get: (s) => s.tests },
    { id: "test10", icon: "⌛", tpl: "achTests", n: 10, get: (s) => s.tests },
    { id: "win1", icon: "🏁", tpl: "achWins", n: 1, get: (s) => s.wins },
    { id: "win10", icon: "🏆", tpl: "achWins", n: 10, get: (s) => s.wins },
    { id: "winstreak5", icon: "🔥", tpl: "achWinStreak", n: 5, get: (s) => s.bestWinStreak },
    { id: "friend1", icon: "🤝", tpl: "achFriends", n: 1, get: (s) => s.friends },
    { id: "friend5", icon: "🎉", tpl: "achFriends", n: 5, get: (s) => s.friends },
    { id: "buy1", icon: "🛍️", tpl: "achBuy", n: 1, get: (s) => s.owned },
    { id: "buy5", icon: "💎", tpl: "achBuy", n: 5, get: (s) => s.owned }
  ];
  G.statsFrom = (p, extra = {}) => ({
    lessons: p.lessons_completed || 0, bestWpm: p.best_wpm || 0, level: G.levelInfo(p.clickers).level,
    bestDaily: p.best_daily_streak || 0, tests: p.tests_done || 0, wins: p.wins || 0, bestWinStreak: p.best_streak || 0,
    owned: (p.owned || []).length, perfect: extra.perfect || 0, friends: extra.friends || 0
  });

  window.KCGame = G;
})();
