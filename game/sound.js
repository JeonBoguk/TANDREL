/* 소리 (docs/AUDIO.md): 파일을 받아 두었다가 튼다. 파일은 audio/sfx(효과음) · audio/bgm(음악), 출처는 audio/CREDITS.md.
 * 부르는 쪽은 이름만 안다: Sound.play(이름) · Sound.music(곳) · Sound.frame(세계). 브라우저가 아니거나 파일을 못 받아도 조용할 뿐 멈추지 않는다 */
(function (root) {
  "use strict";
  /* 효과음 파일: 이름 → [벌 수, 크기]. 파일은 모두 같은 크기로 맞춰 두었고(tools/audio/sfx_build.py), 게임 안의 크기는 여기서만 정한다 */
  const FILES = {
    step_grass: [5, 0.3], step_dirt: [5, 0.26], step_stone: [5, 0.3], step_wood: [5, 0.34], step_snow: [5, 0.28],
    axe: [3, 0.9], pick: [3, 0.9], anvil: [3, 0.6], knock: [3, 0.9], stone: [3, 0.7], hoe: [3, 0.8], pot: [3, 0.55], thud: [3, 0.8], slam: [3, 1],
    door: [2, 0.6], door_shut: [3, 0.6], pickup: [3, 0.6], coin: [3, 0.45], coins: [3, 0.5],
    swing: [3, 0.6], hit: [3, 0.9], hit_mid: [3, 1], hit_big: [3, 1.2], roll: [2, 0.6], fall: [1, 1], magic: [1, 0.7],
    open: [2, 0.55], close: [2, 0.55], page: [3, 0.4], letter: [2, 0.5], tap: [3, 0.35], no: [2, 0.5], bell: [1, 0.6], good: [1, 0.55], great: [1, 0.65],
    plop: [3, 0.7], nib: [2, 0.5], bite: [1, 1], slap: [3, 0.6], reel: [2, 0.3], creak: [4, 0.4], snap: [1, 1], stick: [3, 0.9],
  };
  /* 부르는 이름이 파일 이름과 다르거나 세기 v(0~1)를 타는 것: v → [파일, 크기 배율, 빠르기]. 빠르기가 곧 높이다 */
  const KINDS = {
    knock: (v) => ["knock", 0.55 + v * 0.5, 0.94 + v * 0.12], stick: (v) => ["stick", 0.6 + v * 0.4, 1], cast: (v) => ["swing", 0.7 + v * 0.4, 0.85 + v * 0.3],
    creak: (v) => ["creak", 0.6 + v * 0.4, 0.85 + v * 0.35], reel: (v) => ["reel", 1, 0.9 + v * 0.5], drag2: (v) => ["reel", 0.8, 0.65 + v * 0.4], tick: (v) => ["tap", 0.5, 0.8 + v * 0.6],
    got: (v) => [v > 1 ? "great" : "good", 1, 1], hook: () => ["swing", 1.1, 1.35], dull: () => ["no", 0.8, 0.95], mute: () => ["pickup", 0.5, 0.9],
    whoosh: () => ["swing", 1, 1], small: () => ["hit", 1, 1], medium: () => ["hit_mid", 1, 1], large: () => ["hit_big", 1, 1],
  };
  /* 아직 음원이 없어 그 자리에서 만드는 것 (docs/AUDIO.md 4장). t = [파형, 처음 높이, 끝 높이, 길이, 크기], n = 걸러 낸 잡음 [높이, 끝 높이, 길이, 크기] */
  const SYNTH = {
    leap: () => ({ n: [[1800, 500, 0.24, 0.24]] }), drag: () => ({ n: [[1500, 500, 0.18, 0.16]] }), lift: () => ({ n: [[1300, 380, 0.3, 0.26]] }), hiss: () => ({ n: [[5200, 2600, 0.45, 0.1]] }),
    pluck: (v) => ({ t: [["triangle", v, v, 0.42, 0.15], ["sine", v * 2, v * 2, 0.2, 0.05], ["square", v * 3, v * 3, 0.03, 0.018]] }),
    bow: (v) => ({ t: [["triangle", v, v, 1, 0.14], ["sine", v * 1.5, v * 1.5, 0.9, 0.05], ["sine", v * 2, v * 2, 0.7, 0.035]] }),
  };
  const UI = new Set(["open", "close", "page", "letter", "no", "coin", "coins"]);   /* 이 소리가 난 누름에는 단추 소리를 겹치지 않는다 */

  /* 음악: 곡 이름 → [빠르기, 마디 수, 한 마디 박 수]. 악보는 audio/src/<이름>.abc, 파일은 audio/bgm/<이름>.mp3 */
  const SONGS = {
    title: [72, 16, 4], field: [66, 16, 4], battle: [152, 16, 4], lord: [138, 16, 4], realm: [56, 16, 4],
    tandrel_town: [112, 16, 4], tandrel_night: [112, 16, 4], tandrel_new: [96, 16, 4], tandrel_feast: [132, 16, 4], tandrel_funeral: [60, 16, 4],
    iron_town: [92, 16, 4], iron_night: [92, 16, 4], iron_new: [80, 16, 4], iron_feast: [120, 16, 4], iron_funeral: [54, 16, 4],
    silva_town: [60, 16, 2], silva_night: [60, 16, 2], silva_new: [52, 16, 2], silva_feast: [84, 16, 2], silva_funeral: [40, 16, 2],   /* 6/8: 점4분음표가 한 박 */
  };
  /* 게임에 넣은 곡. 지금은 비어 있다: 악보에서 뽑은 소리는 들어 볼 파일로만 두고, Flow Music 곡을 audio/bgm에 넣으면 여기에 이름을 적는다 */
  const READY = new Set([]);
  /* 곳 → [낮 곡, 밤 곡]. 밤 곡이 없으면 낮 곡을 그대로 튼다 */
  const BGM = {
    title: ["title"], field: ["field"], fight: ["battle"], lord: ["lord"], realm: ["realm"],
    "town:asteria": ["tandrel_town", "tandrel_night"], "town:ironhold": ["iron_town", "iron_night"], "town:silvaren": ["silva_town", "silva_night"],
    "new:asteria": ["tandrel_new"], "new:ironhold": ["iron_new"], "new:silvaren": ["silva_new"],
    "feast:asteria": ["tandrel_feast"], "feast:ironhold": ["iron_feast"], "feast:silvaren": ["silva_feast"],
    "funeral:asteria": ["tandrel_funeral"], "funeral:ironhold": ["iron_funeral"], "funeral:silvaren": ["silva_funeral"],
  };
  const songOf = (at, night) => { const S = BGM[at]; return S ? (night && S[1]) || S[0] : null; };
  const lengthOf = (song) => { const [bpm, bars, beats] = SONGS[song]; return bars * beats * 60 / bpm; };

  // ---------------------------------------------------------------- 소리판
  const vol = { music: 0.5, sfx: 0.8 };
  let AC = null, out = null, mus = null, fxs = null, talk = false;
  const web = !!(root.document && (root.AudioContext || root.webkitAudioContext));
  const ramp = (p, v, s) => { const t = AC.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + s); };
  const level = () => { if (AC) { ramp(mus.gain, vol.music * (talk ? 0.55 : 1), 0.3); ramp(fxs.gain, vol.sfx, 0.05); } };
  /** 첫 입력에서 소리를 연다 (휴대폰은 누르기 전에는 소리가 나지 않는다). 전화 같은 일로 멈췄으면 다음 입력에서 다시 연다 */
  function wake() {
    try {
      if (!AC) {
        AC = new (root.AudioContext || root.webkitAudioContext)();
        out = AC.createDynamicsCompressor(); out.threshold.value = -6; out.ratio.value = 12; out.attack.value = 0.002; out.release.value = 0.12; out.connect(AC.destination);   /* 여러 소리가 겹쳐도 깨지지 않게 */
        mus = AC.createGain(); fxs = AC.createGain(); mus.gain.value = 0; fxs.gain.value = vol.sfx; mus.connect(out); fxs.connect(out);
        level(); stock(); turn();
      }
      if (AC.state !== "running" && !document.hidden) AC.resume();
    } catch (e) { /* 소리 없이 */ }
  }
  function set(music, sfx) { vol.music = music; vol.sfx = sfx; level(); }
  /** 예전 설정의 소리 켜고 끄기(sound)를 음악 · 효과음 크기로 옮긴다 */
  function migrate(s) { if (s.sound === 0) s.music = s.sfx = 0; delete s.sound; return s; }

  // ---------------------------------------------------------------- 파일
  const bufs = {};
  /** 파일 하나를 받아 푼다. 못 받으면 null, 1분 뒤에 다시 받아 본다 */
  function load(path) {
    return bufs[path] || (bufs[path] = fetch("audio/" + path + ".mp3").then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).catch(() => { setTimeout(() => { delete bufs[path]; }, 60000); return null; }));
  }
  /** mp3는 풀면 앞에 빈 소리가 붙는다(브라우저마다 다르다): 소리가 시작되는 곳을 찾아 거기서부터 튼다 */
  function startOf(b) {
    if (b.on === undefined) { const d = b.getChannelData(0); let top = 0, i = 0; for (let k = 0; k < d.length; k++) top = Math.max(top, Math.abs(d[k])); while (i < d.length && Math.abs(d[i]) < top * 0.02) i++; b.on = Math.max(0, i / b.sampleRate - 0.002); }
    return b.on;
  }
  async function stock() { for (const [f, [n]] of Object.entries(FILES)) await Promise.all(Array.from({ length: n }, (_, k) => load(`sfx/${f}_${k + 1}`))); }   /* 효과음은 모두 합쳐 0.5MB: 소리를 연 뒤 차례로 받아 둔다 */

  // ---------------------------------------------------------------- 효과음
  const last = {}, turnOf = {}; let uiAt = -1;
  /** 이름 → { f 파일, g 크기, r 빠르기 } 또는 { s 합성 } 또는 null */
  function plan(kind, v = 0.5) {
    if (SYNTH[kind]) return { s: SYNTH[kind](v) };
    const [f, g, r] = KINDS[kind] ? KINDS[kind](v) : [kind, 0.75 + v * 0.5, 1];
    return FILES[f] ? { f, g: g * FILES[f][1], r } : null;
  }
  /** 소리 하나. v = 세기 0~1(하프와 활은 음높이 Hz, got은 1 · 2), x = 나에게서 떨어진 칸(왼쪽은 -), r = 빠르기를 더 바꿀 때 */
  function play(kind, { v, x = 0, r = 1 } = {}) {
    const P = plan(kind, v); if (!P || !AC || AC.state !== "running" || !vol.sfx) return false;
    const now = AC.currentTime, key = P.f || kind; if (now - (last[key] ?? -1) < 0.045) return false;   /* 같은 소리가 한꺼번에 터지지 않게 */
    last[key] = now; if (UI.has(key)) uiAt = now;
    const g = AC.createGain(), far = 1 / (1 + (x / 5) ** 2); let end = g;
    if (x && AC.createStereoPanner) { end = AC.createStereoPanner(); end.pan.value = Math.max(-0.7, Math.min(0.7, x / 12)); g.connect(end); }
    end.connect(fxs);
    if (P.s) { g.gain.value = far; synth(P.s, g); return true; }
    const n = FILES[P.f][0], k = turnOf[P.f] = n < 2 ? 0 : ((turnOf[P.f] ?? -1) + 1 + Math.floor(Math.random() * (n - 1))) % n;   /* 바로 앞의 벌은 다시 고르지 않는다 */
    g.gain.value = P.g * far * (0.9 + Math.random() * 0.2);
    load(`sfx/${P.f}_${k + 1}`).then((b) => {
      if (!b || AC.currentTime - now > 0.15) return;   /* 받느라 늦었으면 내지 않는다 */
      const s = AC.createBufferSource(); s.buffer = b; s.playbackRate.value = P.r * r * (0.95 + Math.random() * 0.1); s.connect(g); s.start(0, startOf(b));
    });
    return true;
  }
  function synth(S, to) {
    const t = AC.currentTime, env = (g0, d) => { const g = AC.createGain(); g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(to); return g; };
    for (const [type, f0, f1, d, g] of S.t || []) { const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(env(g, d)); o.start(t); o.stop(t + d); }
    for (const [f0, f1, d, g] of S.n || []) {
      const b = AC.createBuffer(1, Math.ceil(AC.sampleRate * d), AC.sampleRate), q = b.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1;
      const s = AC.createBufferSource(), f = AC.createBiquadFilter(); s.buffer = b; f.type = "bandpass"; f.Q.value = 0.9; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); s.connect(f); f.connect(env(g, d)); s.start(t);
    }
  }

  // ---------------------------------------------------------------- 음악
  const PAD = 0.1;   /* 곡 파일은 앞뒤에 0.1초씩 이어지는 소리를 덧댄다(loop_cut.py): mp3 앞의 빈 소리가 얼마든 도는 자리는 늘 곡 안이다 */
  let at = null, night = false, now = null, ask = 0;   /* now = { song, src, g, t0 } 지금 도는 곡 */
  /** 이 곳의 곡을 튼다. 같은 곡이면 그대로 두고, 바뀌면 1초 겹쳐 넘긴다. 밤 판은 낮 판과 같은 자리에서 넘어간다 */
  function music(where, dark = false) { if (where === at && dark === night) return; at = where; night = dark; turn(); }
  async function turn() {
    if (!AC) return;
    const want = songOf(at, night), song = READY.has(want) ? want : null; if (song === (now && now.song)) { ask++; return; }
    const my = ++ask, b = song ? await load("bgm/" + song) : null; if (my !== ask) return;   /* 받는 사이에 곳이 또 바뀌었다 */
    const t = AC.currentTime, old = now; now = null;
    if (old) { old.g.gain.cancelScheduledValues(t); old.g.gain.setValueAtTime(old.g.gain.value, t); old.g.gain.linearRampToValueAtTime(0, t + 1); old.src.stop(t + 1.05); }
    for (const p of Object.keys(bufs)) if (p.startsWith("bgm/") && p !== "bgm/" + song && !(BGM[at] || []).includes(p.slice(4))) delete bufs[p];   /* 푼 곡은 크다(2분에 40MB): 이 곳의 곡만 들고 있는다 */
    if (!b) return;
    const len = lengthOf(song), pair = old && Object.values(BGM).some((S) => S.includes(song) && S.includes(old.song)) && lengthOf(old.song) === len, pos = pair ? (t - old.t0) % len : 0;
    const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = b; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + len; src.connect(g); g.connect(mus);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (old ? 1 : 0.4)); src.start(t, PAD + pos); now = { song, src, g, t0: t - pos };
  }

  // ---------------------------------------------------------------- 세계를 보고 고르기 (화면이 장면마다 부른다)
  const STONE = new Set(["temple", "tower", "forge"]), OLD = new Set(["asteria", "ironhold", "silvaren"]);
  /** 발밑: 건물 안은 마루(신전 · 마탑 · 대장간은 돌), 밖은 땅의 종류 */
  function groundOf(w, G) {
    const bd = G.insideBuilding(w); if (bd) return STONE.has(bd.kind) ? "step_stone" : "step_wood";
    const T = G.T, c = G.MAP.getT(Math.floor(w.ppos.x), Math.floor(w.ppos.y));
    if (c === T.BRIDGE) return "step_wood"; if (c === T.PAVE || c === T.CLIFF) return "step_stone";
    if (c === T.GRASS || c === T.FLOOR) return w.season === "겨울" ? "step_snow" : "step_grass";
    return "step_dirt";
  }
  /** 이 마을의 음악을 정하는 나라: 갈라져 나온 나라는 떠나온 나라의 가락을 쓴다 */
  function rootNation(w, id) { for (let i = 0; i < 9 && id && !OLD.has(id); i++) id = (w.nations[id] || {}).from; return OLD.has(id) ? id : "asteria"; }
  /** 지금 서 있는 곳의 음악 자리 (BGM의 열쇠) */
  function whereOf(w, G) {
    const p = w.player, F = G.fight; if (!p || !p.alive || !w.ppos) return "field";
    if (F && !F.done && !F.hold) return F.kind === "lord" ? "lord" : "fight";
    const { x, y } = w.ppos, R = G.REALM; if (y <= R.y1 + 1 && Math.abs(x - R.gx) <= 47) return "realm";
    const id = G.townAt(x, y), t = id && w.towns[id]; if (!t || t.fallen) return "field";
    const nat = rootNation(w, t.nation), h = G.hour(w);
    for (const r of w.rites || []) if (r.kind === "funeral" && r.state === "planned" && r.day === w.day && r.town === id && h >= r.hour && h < r.hour + 3) { const q = G.placeOf(id, r.place); if (q && Math.hypot(q.x - x, q.y - y) < 9) return "funeral:" + nat; }
    if (((w.festivalToday || {})[id] && h >= 13 && h < 22) || G.stallOpen(w, id)) return "feast:" + nat;
    return (root.Asteria.CONTENT.towns.some((c) => c.id === id) ? "town:" : "new:") + nat;
  }
  const isDark = (w) => w.clock >= 780;   /* 저녁 7시부터 아침 6시까지 */
  const STRIDE = [1.29, 1.46];   /* 한 발에 걷는 칸: 그림의 발 딛는 때와 맞춘다 (render.js walkP) */
  const was = { w: null }; let walked = 0, look = 0, near = null;
  /** 장면마다 한 번: 발소리 · 문 · 동전 · 음악 자리. title = 메인 화면, walking = 걷는 중, run = 뛰는 중, talking = 대화 중 */
  function frame(w, { dt = 0, title = false, walking = false, run = false, talking = false } = {}) {
    if (!AC || !w) return;
    const G = root.Game, p = w.player, P = w.ppos;
    if (talking !== talk) { talk = talking; level(); }
    look -= dt; if (look <= 0) { look = 0.5; const q = title ? "title" : whereOf(w, G); if (q === near || q === "fight" || q === "lord") music(q, !title && isDark(w)); near = q; }   /* 마을 어귀를 오갈 때 곡이 뒤바뀌지 않게 두 번 같아야 바꾼다. 싸움은 곧바로 */
    if (title || !p || !p.alive || !P) { was.w = null; return; }
    const bd = G.insideBuilding(w), id = bd ? bd.id : -1, gold = Math.floor(p.gold);
    if (was.w === w && was.p === p) {
      const d = Math.hypot(P.x - was.x, P.y - was.y);
      if (d > 1.5) walked = 0;   /* 걸은 것이 아니라 옮겨졌다 (잠 · 마차 · 쓰러짐) */
      else {
        if (id !== was.id) play(id >= 0 ? "door" : "door_shut");
        walked = walking ? walked + d : 0; const stride = run ? STRIDE[1] : STRIDE[0]; if (walked >= stride) { walked -= stride; play(groundOf(w, G), { v: run ? 0.8 : 0.5 }); }
      }
      if (gold !== was.gold && was.day === w.day) play(Math.abs(gold - was.gold) > 1 ? "coins" : "coin");
    }
    was.w = w; was.p = p; was.x = P.x; was.y = P.y; was.id = id; was.gold = gold; was.day = w.day;
  }

  if (web) {
    for (const ev of ["pointerdown", "pointerup", "touchend", "keydown"]) root.addEventListener(ev, wake, { capture: true, passive: true });
    document.addEventListener("visibilitychange", () => { if (AC) try { if (document.hidden) AC.suspend(); else AC.resume(); } catch (e) { /* 소리 없이 */ } });
    document.addEventListener("click", (e) => { if (AC && e.target.closest && e.target.closest("button")) { const t = AC.currentTime; setTimeout(() => { if (uiAt < t) play("tap"); }, 0); } }, true);
  }
  root.Sound = { play, music, frame, set, migrate, plan, songOf, whereOf, groundOf, lengthOf, FILES, KINDS, SYNTH, SONGS, BGM, READY };
})(typeof window !== "undefined" ? window : globalThis);
