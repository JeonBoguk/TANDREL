/* 화면: HUD, 단축바, 메뉴줄, 대화창, 건물 메뉴, 창들, 입력, 저장. */
(() => {
"use strict";
const A = window.Asteria, G = window.Game, S = window.Story;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat(3)) if (k !== null && k !== undefined && k !== false) el.append(k.nodeType ? k : String(k));
  return el;
}
const SVGNS = "http://www.w3.org/2000/svg";
function s(tag, attrs, ...kids) { const el = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v); for (const k of kids.flat()) if (k !== null && k !== undefined) el.append(k.nodeType ? k : String(k)); return el; }
const jo = A.jo;
// 터치 화면(휴대폰·태블릿)이면 화면 위 조작 패드를 쓴다
const touchMode = (window.matchMedia && matchMedia("(hover: none) and (pointer: coarse)").matches) || (navigator.maxTouchPoints > 0 && Math.min(innerWidth, innerHeight) < 820);
const icon = (id, size) => window.itemIcon(id, size || 24); // 아이템 도트 아이콘 (render.js)
const jobColor = (id) => (A.JOBS[id] && A.JOBS[id].color) || "#8a8f9a";
const following = (id) => (G.ext(W).follow || []).includes(id);
function toggleFollow(id) { const e = G.ext(W); e.follow = e.follow || []; const i = e.follow.indexOf(id); if (i >= 0) e.follow.splice(i, 1); else e.follow.push(id); }

let lastWin = null; /* Tab이 여는 쪽 */
let sandbox = null;   /* 싸움 시험(테스트 창): 들어가기 전 세계(직렬화). 싸움이 끝나면 그대로 되돌리고, 그동안 저장하지 않는다 */
let W = null, view = null, letterOn = null, lifeOn = null, tipOn = null; /* 열린 편지 · 삶을 바꾸는 일 판 (U4) */
let speed = 1, obsRun = false, obsSpeed = 2, waitKid = null;
let session = null, bmenu = null, win = null, winArg = null, epView = null, deal = null;   /* deal: 주민의 설비 주문과 흥정 (game.js gearAskNow) */
let keys = new Set(), path = [], pathThen = null, carry = 0, lastT = performance.now(), sinceSave = 0, hudT = 0, miniT = 0, hereT = 0, hereOpen = true;
let bagSel = null, bagCat = "all", misSel = null, misDone = false, infSel = null, craftSel = null, craftCat = "all", storySel = null, epSel = null, townSel = null, natSel = null, chronSel = null, mapFocus = null;
let endSeen = null, bioId = null, graphSel = null, storyFilter = "all", godView = false, pSearch = "", pMode = "alive";
const AUTO_KEY = "asteria.autosave.v3";

const playing = () => !!(W && W.player && W.player.controller === "player" && W.player.alive);
const blockingEp = () => W.episodes.find((e) => e.block);
let dreaming = false;   /* 잠드는 장면 중 (lightsOut) */
const busy = () => !!(dreaming || session || bmenu || win || epView || deal || blockingEp() || lifeOn || letterOn);
let titleOpen = false;
const portraitPhone = () => touchMode && matchMedia("(orientation: portrait)").matches;   /* 휴대폰은 가로만 (U6) */
const paused = () => !playing() || speed === 0 || busy() || document.hidden || titleOpen || portraitPhone();

// ------------------------------------------------------------ 저장
/* 저장 칸: 이 브라우저에 여러 세계를 따로 저장한다. 지금 하는 세계(slotId)는 자동 저장된다 */
const SLOT_INDEX = "asteria.slots.v1", SLOT_PREFIX = "asteria.slot.v1.", MAX_SLOTS = 8;
let slotId = null;
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { localStorage.setItem(k, v); }, del: (k) => { try { localStorage.removeItem(k); } catch (e) {} } };
function slotsList() { try { return JSON.parse(store.get(SLOT_INDEX)) || []; } catch (e) { return []; } }
function writeSlots(l) { try { store.set(SLOT_INDEX, JSON.stringify(l)); } catch (e) {} }
function newSlotId() { return Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
/* 저장 칸은 gzip으로 줄여 둔다: 이 사이트의 저장 공간(약 5MB)을 모든 칸이 나눠 쓰는데, 세계는 10년이면 2MB쯤 된다. 앞에 "gz:"가 없는 옛 저장도 그대로 읽는다 */
async function packSave(text) {
  if (!window.CompressionStream) return text;
  const b = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return "gz:" + btoa(s);
}
async function unpackSave(t) {
  if (!t.startsWith("gz:")) return t;
  const b = Uint8Array.from(atob(t.slice(3)), (c) => c.charCodeAt(0));
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}
let saving = Promise.resolve(), saveWarned = false, saveSeq = 0, taken = false;   /* taken: 다른 탭이 이 세계를 이어받았다. 여기서는 저장하지 않는다 */
const seen = {}, wrote = {};   /* 칸마다: 이 탭이 마지막으로 읽거나 쓴 저장의 시각 · 차례 */
const slotOf = (id) => slotsList().find((x) => x.id === id);
const movedOn = (id) => { const x = slotOf(id); return !!(x && seen[id] && x.savedAt !== seen[id]); };   /* 이 칸을 다른 탭이 나보다 뒤에 저장했나 */
function putSlot(meta, text, n) {
  const id = meta.id;
  if (n < (wrote[id] || 0)) return;   /* 앞선 저장이 나중 저장을 덮지 않게 */
  if (movedOn(id)) { if (id === slotId) yieldTab(); return; }
  store.set(SLOT_PREFIX + id, text); wrote[id] = n;
  writeSlots([{ ...meta, size: text.length }, ...slotsList().filter((x) => x.id !== id)]);
  seen[id] = (slotOf(id) || {}).savedAt;
}
/* leaving: 탭을 닫으면 압축이 끝나기 전에 페이지가 사라진다. 떠날 때는 압축하지 않고 바로 쓰고, 페이지가 살아 있으면 뒤이어 줄인 것으로 바꾼다 */
function autosave(leaving) {
  if (!W || sandbox || taken) return;   /* 시험 싸움 중엔 저장하지 않는다 */
  if (!slotId) claim(slotId = newSlotId());
  const p = W.player, data = W.serialize(), n = ++saveSeq;
  const meta = { id: slotId, name: W.name, seed: W.seed, date: W.date(), clock: G.clockText(W), player: p ? p.name + (p.alive ? "" : " (사망)") : "", job: p && p.alive ? W.jobName(p) : "", nations: new Set(Object.values(W.towns).map((t) => t.nation)).size, savedAt: Date.now() };
  if (leaving) try { putSlot(meta, data, n); } catch (e) {}   /* 공간이 모자라면 앞의 저장이 그대로 남는다 */
  saving = saving.then(() => packSave(data)).then((packed) => { putSlot(meta, packed, n); saveWarned = false; }).catch(() => {   /* 실패해도 앞서 저장된 것은 그대로 남는다. 모르고 창을 닫지 않게 한 번 알린다 */
    if (!saveWarned) { saveWarned = true; toast("브라우저 저장 공간이 부족해 자동 저장하지 못했다. 저장 슬롯을 비워야 한다.", "warn"); }
  });
}
/* 하고 있는 칸은 이 탭이 쥔다(브라우저 자물쇠: 탭이 닫히면 저절로 풀린다). 다른 탭이 쥐고 있으면 false, steal이면 가져온다.
   빼앗긴 탭은 저장을 멈추고 메인 화면으로 물러난다. 자물쇠가 없는 옛 브라우저는 묻지 않고, 저장할 때 movedOn으로 물러난다 */
let held = null, letGo = () => {};
function yieldTab() { if (taken) return; taken = true; held = null; if (!titleOpen) openTitle(); else renderTitle(); }
function claim(id, steal) {
  if (held === id || !navigator.locks) { held = id; return Promise.resolve(true); }
  return new Promise((res) => navigator.locks.request("asteria.slot." + id, steal ? { steal } : { ifAvailable: true }, (lock) => {
    if (!lock) return res(held === id);
    letGo(); held = id; res(true);
    return new Promise((r) => { letGo = r; });
  }).catch(() => { if (held === id) yieldTab(); res(true); }));
}
async function loadSlotLocal(id) { try { const t = store.get(SLOT_PREFIX + id); return t ? A.World.deserialize(await unpackSave(t)) : null; } catch (e) { return null; } }
async function openSlot(id) {   /* 칸 하나를 이 탭이 맡는다 */
  await saving;   /* 막 하던 저장이 끝난 뒤에 읽는다 */
  const k = SLOT_PREFIX + id, x = slotOf(id), t = store.get(k), w = await loadSlotLocal(id);
  if (!w) { toast("이 저장을 읽지 못했다.", "warn"); return null; }
  slotId = id; seen[id] = x && x.savedAt;
  if (!t.startsWith("gz:")) packSave(t).then((z) => { if (store.get(k) === t) store.set(k, z); }).catch(() => {});   /* 떠날 때 줄이지 못한 저장을 이제 줄인다 */
  return w;
}
function loadAuto() { // 옛 자동 저장을 저장 칸 하나로 옮긴다
  const old = store.get(AUTO_KEY);
  if (old && !slotsList().length) { try { const w = A.World.deserialize(old); slotId = newSlotId(); W = w; autosave(); saving.then(() => { if (slotOf(slotId)) store.del(AUTO_KEY); }); return w; } catch (e) {} }
  return null;
}
// ---- 설정 (이 브라우저에만 저장)
const SETTINGS_KEY = "asteria.settings.v1";
let settings = { speed: 1, autosave: 30, uiScale: 1, hints: true, shake: 1, flash: 1, music: 0.5, sfx: 0.8, keys: 2, ctlV: 2, stickFixed: 0, clockMap: 0, remind: 1 };   /* keys 2: 마우스(오른쪽 클릭 하나로 걷기 · 하기 · 공격, Q·W·E 마법, 롤 방식), 0: 방향키 + A·S·D 마법, 1: WASD + J·K·L 마법 */
try { Object.assign(settings, JSON.parse(store.get(SETTINGS_KEY)) || {}); } catch (e) {}
Sound.migrate(settings);
if (settings.ctlV !== 2) { settings.keys = 2; settings.ctlV = 2; }   /* 2026-12-08 PC 조작을 마우스 방식으로 (사용자 결정): 예전에 저장한 설정도 한 번 옮긴다. 키보드 방식은 설정에서 다시 고른다 */
if (!settings.saveV) { if (settings.autosave === 90) settings.autosave = 30; settings.saveV = 1; }   /* 2026-12-23 처음 값을 90초에서 30초로: 예전 처음 값이 적혀 있으면 한 번 옮긴다 */
const mouseMode = () => settings.keys === 2;
function saveSettings() { try { store.set(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {} applySettings(); }
function applySettings() { const tab = touchMode && Math.min(innerWidth, innerHeight) >= 600 ? 1.25 : 1;   /* 태블릿: 손가락으로 누를 만하게 판과 글자를 키운다 */
  document.documentElement.style.setProperty("--ui-zoom", String(settings.uiScale * tab)); G.shakeScale = settings.shake; G.flashOn = settings.flash !== 0; Sound.set(settings.music, settings.sfx); G.magicKeys = magicKeyList().map((k) => k.toUpperCase()).join("·"); if (G.placeStick) G.placeStick(); }
window.addEventListener("resize", () => applySettings());
applySettings();
/* 새 세계는 한 해(120일)를 미리 흘려 만든다. 화면이 멈추지 않게 워커에서 만들어 저장 글로 받고, 워커를 쓸 수 없으면 여기서 만든다. onPart(0~1) 만든 만큼 */
const BREW_JS = ["engine", "content", "pack-jeweler", "pack-magic", "game", "sound", "sims", "story", "play", "handwork", "making"];
let spare = null;   /* 처음 온 사람의 첫 화면 뒤에 보인 세계 { seed, save }: 새 게임이 기다리지 않고 이어받는다 */
async function freshWorld(seed, onPart) {
  let wk = null;
  try {
    const urls = BREW_JS.map((f) => [...document.scripts].map((s) => s.src).find((u) => new RegExp(`/${f}\\.js(\\?|$)`).test(u)));
    const src = `onmessage = (e) => { self.window = self; importScripts(...e.data.urls); postMessage({ save: Asteria.freshWorld(e.data.seed, "탄드렐", undefined, (p) => postMessage({ p })).serialize() }); };`, at = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
    wk = new Worker(at);
    const save = await new Promise((ok, no) => { wk.onerror = (e) => { e.preventDefault(); no(new Error(e.message)); }; wk.onmessage = (e) => { if (e.data.save) ok(e.data.save); else if (onPart && onPart(e.data.p) === false) ok(null); }; wk.postMessage({ urls, seed }); });
    URL.revokeObjectURL(at); return save;
  } catch (e) { console.warn("워커 없이 세계를 만든다", e); await new Promise((r) => requestAnimationFrame(() => setTimeout(r))); return A.freshWorld(seed, "탄드렐").serialize(); }
  finally { if (wk) wk.terminate(); }
}
function setWorld(w) {
  W = w; sandbox = null; taken = false; waitKid = null; G.setup(W);   /* 시험 싸움 중에 다른 세계를 열면 시험은 버린다 (남겨 두면 시험 전 세계가 새로 연 칸을 덮는다) */
  session = null; bmenu = null; epView = null; path = []; win = null; $("#win").hidden = true;
  if (W.ppos) view.cam = { x: W.ppos.x, y: W.ppos.y };
  hotSig = ""; $("#menubar").dataset.sig = "";
  autosave();
  renderAll(); renderCards();
  if (!playing()) openWin("born");
}

// ------------------------------------------------------------ 메인 루프
function frame(now) {
  requestAnimationFrame(frame);   /* 맨 앞에서 예약한다: 아래에서 오류가 나도 다음 장면은 그린다 */
  const dt = Math.min(0.08, (now - lastT) / 1000); lastT = now;
  if (W) {
    let walking = false;
    if (playing()) {
      if (!paused()) {
        carry += dt * 1 * speed + G.pendingMins; G.pendingMins = 0; // 현실 1초 = 게임 1분 (×2·×4로 빠르게)
        if (W.autoDays > 0 || G.blockedReason(W)) carry += dt * 60 * speed; else carry += dt * Play.flow * speed;   /* 함께 보내는 시간에는 세계가 빠르게 흐른다 */
        const whole = Math.floor(carry);
        if (whole >= 1) { carry -= whole; const d0 = W.day; G.tick(W, whole); if (W.day !== d0) onNewDay(); G.lvCheck(W); }
        Play.step(W, G.hitStop > 0 ? 0 : dt, playIn());
        walking = moveStep(dt); if (walking) { didCard("walk"); if (keys.has("run")) didCard("run"); }
        { const gdt = G.hitStop > 0 ? 0 : dt; if (Play.mate !== undefined) W.holdNpc = Play.mate; for (let i = Play.flow ? 3 : 1; i--;) G.updateWalkers(W, gdt); delete W.holdNpc; G.updateAnimals(W, gdt); G.updateFight(W, gdt); G.ruinFx(W, gdt); sandboxCheck(); } // 멈춤(hit-stop) 동안 사람·짐승·싸움이 선다. 내 걸음과 화면은 돈다
      } else if ((session || bmenu) && speed !== 0 && !document.hidden && !titleOpen && !win) { // 대화·건물 메뉴 중: 시간은 멈추지만 둘레 사람들은 가던 길을 마저 간다 (말 건 상대만 멈춘다)
        W.holdNpc = session ? session.nid : null; W.holdApart = !!session; G.updateWalkers(W, dt); G.ruinFx(W, 0); delete W.holdNpc; delete W.holdApart; /* 찾아오던 이웃은 이 동안 말을 걸지 않는다 (game.js k.seek) */
      }
      renderFight(); aimTick();
    } else {
      if (waitKid !== null && (!W.npcs[waitKid].alive || A.isAdult(W.npcs[waitKid]))) { waitKid = null; obsRun = false; renderSpeed(); openWin("born"); }   /* 기다리던 아이가 자랐다 */
      if (obsRun && !busy() && !titleOpen) { for (let i = 0; i < ({ 1: 1, 2: 3, 3: 12 })[obsSpeed]; i++) A.step(W); W.clock = 360; }   /* 창을 펴 둔 동안(태어나기 · 신문)에는 세월이 멈춘다 */
      G.updateWalkers(W, dt);
      if (win === "born") endSeen = W.player; else if (W.player && !W.player.alive && endSeen !== W.player && !busy() && !win && !titleOpen) openWin("born");   /* 삶이 끝나면 한 번 그 화면을 편다 (닫으면 세계를 지켜본다) */
    }
    G.updateProjectiles(dt);
    // 건물 메뉴(업무 창)는 그 자리에 있을 때만: 쓰러져 신전에서 깨거나, 붙잡혀 가거나, 죽거나, 마차를 타면 닫는다
    if (bmenu && playing() && (!W.player.alive || W.player.jail > 0 || W.player.trip || (!bmenu.anywhere && Math.hypot(bmenu.pl.x + 0.5 - W.ppos.x, bmenu.pl.y + 0.5 - W.ppos.y) > 3 && (bmenu.pl.b === undefined || (G.insideBuilding(W) || {}).id !== bmenu.pl.b)))) closeMenu();
    if (bmenu && !playing()) closeMenu();
    const e = G.ext(W);
    if (playing() && !busy() && e.round && e.round.ready) {
      const rd = G.takeReadyRound(W);
      if (rd) {
        if (rd.wk.steps) { bmenu = { pl: rd.pl, pick: "sim", sim: rd.wk, result: null, anywhere: true }; path = []; keys.clear(); renderTalk(); }
        else { const r = G.finishWork(W, rd.pl, rd.wk, null); if (!r.fin) toast(r.text); renderAll(); }
      }
    }
    if (playing() && !busy()) { const a = G.gearAskNow(W); if (a) { deal = { ...a, v: a.ask + 10, step: "ask" }; path = []; keys.clear(); renderTalk(); } }   /* 주민이 설비를 맞추러 왔다 */
    if (playing() && !busy() && e.ws && !Play.now && !walking) { const g = G.wsTakeGame(W); if (g) { thinkT = 0; $("#think").hidden = true; bmenu = { pl: g.pl, pick: "sim", sim: g.wk, result: null, anywhere: true }; path = []; keys.clear(); renderTalk(); } }   /* 일 단계: 미니게임 차례 (손맛은 일터 앞에서) */
    Sound.frame(W, { dt, title: titleOpen, walking, run: keys.has("run"), talking: !!(session || bmenu) });
    const marks = new Set([...W.episodes.map((x) => x.who), ...e.missions.filter((m) => !m.done).flatMap((m) => [m.ready ? m.from : null, m.to, m.b, m.target, m.tell ? m.mentor : null])].filter((x) => x !== null && x !== undefined));
    const navM = playing() && e.nav ? e.missions.find((m) => m.id === e.nav && !m.done) : null;
    if (e.nav && !navM) e.nav = null; // 끝난 미션의 길 안내는 멈춘다
    const rGoal = playing() ? G.roundGoal(W) || G.wsGoal(W) : null;
    view.draw(W, { dt, follow: playing(), lift: panelLift(), showPlayer: playing(), walking, running: walking && keys.has("run"), item: e.hot[e.sel], marks, wanted: e.wanted.level, target: aimTile(), wsTiles: playing() ? G.wsTiles(W) : null, nav: rGoal || (navM ? S.missionGoal(W, navM) : null) });
    if (G.fight && (G.fight.intro > 0 || $("#bossIntro"))) renderIntro(G.fight);   /* 등장 연출은 매 장면 */
    hudT -= dt; miniT -= dt; hereT -= dt;
    if (hudT <= 0) { hudT = 0.25; moreMarks(); if (tipOn) $("#tip").hidden = busy(); renderHud(); renderHotbar(); renderMail(); refreshHint(); }
    placeThink(dt); placeHint(); placeClickHint(dt); holdTick(dt);
    if (tellT > 0) { tellT -= dt; if (tellT <= 0 || win) { tellT = 0; $("#tell").hidden = true; } }
    if (miniT <= 0) { miniT = 0.5; renderMini(); }
    if (hereT <= 0) { hereT = 1; renderHere(); tutTick(); greetTick(); }
    sinceSave += dt; if (sinceSave > settings.autosave && !titleOpen) { sinceSave = 0; autosave(); }
    if (lHold && !Play.now && mouseMode() && playing() && view.mouse && !busy() && !G.blockedReason(W) && !aiming) { lHoldT -= dt; if (lHoldT <= 0) { lHoldT = 0.15; const [wx, wy] = view.toWorld(...view.mouse), f = G.fight && !G.fight.done ? foeAt(wx, wy) : null;   /* 왼쪽 버튼을 누르고 있으면: 적이면 계속 치고, 땅이면 커서를 따라 걷는다 */
      if (f) { G.face(W, Math.floor(f.x), Math.floor(f.y)); fightKey("f", { x: f.x, y: f.y }); } else if ((lHoldWalk || (G.fight && !G.fight.done)) && Math.hypot(wx - W.ppos.x, wy - W.ppos.y) > 0.6) walkTo(Math.floor(wx), Math.floor(wy), null, true, { x: wx, y: wy }); } }
    if (auto.on && playing() && !titleOpen && !document.hidden) { auto.wait -= dt; if (auto.wait <= 0 && !path.length) { auto.wait = 0.35; try { autoStep(); } catch (e) { autoError(e); } } }
    if (titleOpen && !playing()) { view.cam.x += dt * 0.6; }
  }
}
function moveStep(dt) {
  if (G.blockedReason(W)) { path = []; return false; }
  let dx = 0, dy = 0;
  if (keys.has("left")) dx -= 1; if (keys.has("right")) dx += 1; if (keys.has("up")) dy -= 1; if (keys.has("down")) dy += 1;
  if ((dx || dy || path.length) && Play.walkOff()) { path = []; return false; }   /* 물고기와 버티는 동안 방향은 낚싯대가 받는다 */
  if (dx || dy) { path = []; pathThen = null; return G.move(W, dx, dy, dt, keys.has("run")); }
  if (path.length) {
    while (path.length > 1 && clearLine(W.ppos.x, W.ppos.y, path[1][0], path[1][1])) path.shift();   /* 줄 당기기: 곧장 갈 수 있는 데까지 사이 칸을 건너뛴다 (대각선으로 곧게, ㄱ자로 꺾지 않게) */
    const [nx, ny] = path[0], ddx = nx - W.ppos.x, ddy = ny - W.ppos.y, d = Math.hypot(ddx, ddy);
    if (d < 0.12) { path.shift(); if (!path.length && pathThen) { const f = pathThen; pathThen = null; f(); } return true; }
    const step = Math.min(dt, d / 4.2), ux = ddx / d, uy = ddy / d;
    let ok = G.move(W, ux, uy, step, keys.has("run"));
    if (!ok) for (const a of [0.6, -0.6, 1.2, -1.2]) { const c = Math.cos(a), s2 = Math.sin(a); if (G.move(W, ux * c - uy * s2, ux * s2 + uy * c, step, keys.has("run"))) { ok = true; break; } }   /* 모서리 · 가림막에 걸리면 옆으로 비껴 간다 */
    if (ok) stuckT = 0; else if ((stuckT += dt) > 0.5) { path = []; pathThen = null; stuckT = 0; }   /* 한 박자 막혔다고 바로 서지 않는다 */
    return ok;
  }
  return false;
}
let stuckT = 0;
/** (x0, y0) → (x1, y1)을 곧게 걸을 수 있나: 몸 폭(양옆 0.3칸)으로 0.2칸마다 걸을 칸인지, 칸을 넘을 때 벽을 넘지 않는지, 싸움이면 가림막이 없는지 */
function clearLine(x0, y0, x1, y1) {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / 0.2)), px = -(y1 - y0) / (L || 1), py = (x1 - x0) / (L || 1);
  for (const o of [0, -0.3, 0.3]) {
    let cx = Math.floor(x0 + px * o), cy = Math.floor(y0 + py * o);
    for (let i = 1; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n + px * o, y = y0 + (y1 - y0) * i / n + py * o, tx = Math.floor(x), ty = Math.floor(y);
      if (tx !== cx || ty !== cy) { if (!G.walkable(W, tx, ty) || !G.crossOK(cx, cy, tx, ty) || (tx !== cx && ty !== cy && (!G.walkable(W, tx, cy) || !G.walkable(W, cx, ty)))) return false; cx = tx; cy = ty; }
      if (G.fight && !G.fight.done && G.coverAt(x, y, 0.25)) return false;
    }
  }
  return true;
}
let tapping = false;   /* 휴대폰에서 세상을 누르는 중: 걷기는 조이스틱만 한다. 두어 걸음 안의 것만 다가가서 한다 */
const TAP_R = 3;
function walkTo(x, y, then, quiet, exact) {
  let p = G.findPath(W, W.ppos.x, W.ppos.y, x, y, 20000, (gx, gy) => G.penPass(W, G.gateTown(gx, gy)));
  if (!p && !then) for (let r = 1; r <= 2 && !p; r++) for (let dy = -r; dy <= r && !p; dy++) for (let dx = -r; dx <= r && !p; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) p = G.findPath(W, W.ppos.x, W.ppos.y, x + dx, y + dy, 4000);   /* 바위 · 물처럼 설 수 없는 곳을 누르면 그 곁으로 */
  if (!p && !then) {   /* 지붕 · 벽처럼 넓게 막힌 곳을 누르면: 누른 곳에서 나 쪽으로 물러나며 처음 설 수 있는 칸까지라도 간다 (예전엔 아무 일도 없었다) */
    const L = Math.hypot(x + 0.5 - W.ppos.x, y + 0.5 - W.ppos.y);
    for (let d = 0.5; d < L && !p; d += 0.5) { const qx = Math.floor(x + 0.5 + (W.ppos.x - x - 0.5) * d / L), qy = Math.floor(y + 0.5 + (W.ppos.y - y - 0.5) * d / L); if (G.walkable(W, qx, qy)) { p = G.findPath(W, W.ppos.x, W.ppos.y, qx, qy, 4000); if (p) exact = null; } }
  }
  if (!p) { if (!quiet) toast("갈 수 없는 곳이다."); return false; }
  if (tapping) { let L = 0, a = [W.ppos.x, W.ppos.y]; for (const q of p) { L += Math.hypot(q[0] - a[0], q[1] - a[1]); a = q; } if (L > TAP_R) { toast("더 가까이 가야 한다."); return; } }
  if (p && p.length > 1) { for (let k = Math.min(p.length - 1, 40); k >= 1; k--) if (clearLine(W.ppos.x, W.ppos.y, p[k][0], p[k][1])) { p = p.slice(k); break; } }   /* 시작부터 곧장: 바로 갈 수 있는 가장 먼 점으로 (옆 칸 가운데로 먼저 비껴 가지 않게) */
  if (p && exact && G.walkable(W, Math.floor(exact.x), Math.floor(exact.y))) { if (p.length) p[p.length - 1] = [exact.x, exact.y]; else if (Math.hypot(exact.x - W.ppos.x, exact.y - W.ppos.y) > 0.15) p.push([exact.x, exact.y]); }   /* 누른 바로 그 자리까지 (칸 가운데가 아니라) */
  path = p; pathThen = then || null;
  if (exact && mouseMode() && p) G.moveMark = { x: p.length ? p[p.length - 1][0] : exact.x, y: p.length ? p[p.length - 1][1] : exact.y, t: 0.45 };   /* 누른 곳 표시 */
  if (!p.length && then) { pathThen = null; then(); }
}
function aimTile() {
  if (!playing() || !view.mouse) return null;
  const e = G.ext(W), it = e.hot[e.sel];
  if (!it || it === "hand" || (G.ITEMS[it] && (G.ITEMS[it].weapon || G.ITEMS[it].act === "throw"))) return null;
  const [wx, wy] = view.toWorld(...view.mouse);
  const tx = Math.floor(wx), ty = Math.floor(wy);
  return Math.hypot(tx + 0.5 - W.ppos.x, ty + 0.5 - W.ppos.y) < 2 ? [tx, ty] : null;
}
/** 잠드는 장면: 화면이 어두워진 사이에 시간이 흐르고, 다시 밝아진다 */
function lightsOut(fn) {
  if (dreaming) return; dreaming = true; path = []; keys.clear();
  const d = h("div", { class: "lightsout" }); $("#game").append(d); d.getBoundingClientRect(); d.classList.add("on");
  setTimeout(() => { dreaming = false; try { fn(); } finally { setTimeout(() => { d.classList.remove("on"); setTimeout(() => d.remove(), 700); }, 350); } }, 650);
}
function onNewDay() {
  if (playing()) { const e = G.ext(W), cur = e.hot[e.sel]; e.hot = e.hot.filter((id) => id === "hand" || id === "skill" || id === "spell" || (e.inv[id] || 0) > 0); e.sel = Math.max(0, e.hot.indexOf(e.hot.includes(cur) ? cur : "hand")); hotSig = ""; }   /* 다 쓴 물건 칸을 비운다 */
  const pp = W.papers[W.papers.length - 1];
  if (pp && pp.unread && pp.day === W.day && playing() && !G.blockedReason(W) && !busy()) openWin("paper", pp);
  autosave();
}

// ------------------------------------------------------------ 입력
/* 게임 화면에 키보드 포커스를 되돌린다. 아티팩트처럼 다른 페이지 안에 들어가 있으면 바깥이 포커스를 가져갈 수 있어서
 * 창 자체에도 포커스를 요청하고, 한 박자 뒤에 한 번 더 확인한다. */
function refocus() {
  const go = () => { if (titleOpen || (win && $("#win").contains(document.activeElement))) return; try { window.focus(); } catch (_) {} const c = $("#world"); if (c && document.activeElement !== c) c.focus({ preventScroll: true }); };
  go(); setTimeout(go, 30); setTimeout(go, 150);
}
/* Esc는 바깥(아티팩트 화면 등)이 먼저 가져가지 않도록 가장 먼저 받아서 처리한다 */
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !W || (e.target.closest && e.target.closest("input,select,textarea"))) return;
  if (!(win || bmenu || session || epView || deal || letterOn)) return;
  if (bmenu && bmenu.pick === "sim" && !win && ((window.Sims && Sims.running()) || bmenu.showing)) return;   /* 일터 화면: Esc는 그만두기(결과 판에선 닫기), Sims가 받는다 */
  e.preventDefault(); e.stopImmediatePropagation();
  if (letterOn) closeLetter(); else if (win) closeWin(); else if (bmenu) closeMenu(); else if (session) endSession(); else if (deal) dealEnd(G.gearAnswer(W, "no").text); else if (epView) { epView = null; renderTalk(); refocus(); }
}, true);
/* 키보드 포커스가 게임 밖으로 나가면(다른 탭·바깥 페이지) 알려 준다. 누르면 돌아온다 */
window.addEventListener("blur", () => { if (W && !titleOpen) $("#game").classList.add("nofocus"); keys.clear(); });
window.addEventListener("focus", () => $("#game").classList.remove("nofocus"));
document.addEventListener("pointerdown", () => $("#game").classList.remove("nofocus"), true);
/* 조작 (docs/UI_MAGIC_BOOK.md 5): 한 손은 걷고 다른 손은 마법. 0 = 방향키 + A·S·D, 1 = WASD(방향키도) + J·K·L */
const MOVE_ARROWS = { arrowleft: "left", arrowright: "right", arrowup: "up", arrowdown: "down", shift: "run" };
const MOVE_WASD = { ...MOVE_ARROWS, a: "left", d: "right", w: "up", s: "down" };
/** 구르기: 누르고 있는 방향(없으면 걷던 쪽)으로 */
function rollNow() {
  let dx = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0), dy = (keys.has("down") ? 1 : 0) - (keys.has("up") ? 1 : 0);
  if (mouseMode() && !dx && !dy && view.mouse) { const [wx, wy] = view.toWorld(...view.mouse); dx = wx - W.ppos.x; dy = wy - W.ppos.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; }   /* 마우스 방식: 커서 쪽으로 */
  if (G.fightRoll(W, dx, dy)) Sound.play("roll");
}
function magicKeyList() { return mouseMode() ? ["q", "w", "e"] : settings.keys === 1 ? ["j", "k", "l"] : ["a", "s", "d"]; }
const keymap = () => (settings.keys === 1 ? MOVE_WASD : MOVE_ARROWS);
const STICK_AT = [88, 88];   /* 고정 막대 자리: 막대 칸 왼쪽 아래에서 (px) */
document.addEventListener("keydown", (e) => {
  if (!W || (e.target.closest && e.target.closest("input,select,textarea"))) return;
  if (lifeOn || letterOn) return;   /* 편지·삶의 일 판이 열린 동안 놀이 키는 쉰다 */
  if (G.fight && G.fight.intro > 0) { if (!e.repeat) G.skipIntro(); e.preventDefault(); return; }   /* 보스 등장 연출: 아무 키나 건너뛴다 */
  const k = e.key.toLowerCase();
  if (k === "tab" && playing() && !titleOpen && (!win || !$("#win").contains(document.activeElement))) { e.preventDefault(); if (win) closeWin(); else openWin(lastWin || "info"); return; }   /* Tab: 수첩 (마지막에 본 쪽) */
  if (k === "escape" && aiming) { aiming = null; G.aim = null; return; }   /* 겨눔 그만두기 */
  if (k === "escape") { if (win) closeWin(); else if (bmenu) closeMenu(); else if (session) endSession(); else if (deal) dealEnd(G.gearAnswer(W, "no").text); else if (epView) { epView = null; renderTalk(); } return; }
  if (session || epView || blockingEp() || bmenu || deal) {
    if (deal && deal.step === "haggle" && ["arrowleft", "arrowright", "-", "+", "="].includes(k)) { e.preventDefault(); dealStep(k === "arrowleft" || k === "-" ? -5 : 5); return; }   /* 흥정 값 칸: ← → 또는 − + 로 5닢씩 */
    if (/^[1-9]$/.test(k)) { const opt = $$(".talk .opt")[+k - 1]; if (opt && !opt.disabled) { e.preventDefault(); opt.click(); } return; }
    // 방향키로 선택지를 옮기고, Space·Enter로 고른다 (나가기는 Esc 또는 '나가기')
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k) && !win) { e.preventDefault(); moveOptFocus(k); return; }
    if ((k === " " || k === "enter") && optFocus >= 0) { const opt = $$(".talk .opt")[optFocus]; if (opt && !opt.disabled) { e.preventDefault(); opt.click(); return; } }
    if (session && (k === " " || k === "e" || k === "enter") && talkNext()) { e.preventDefault(); return; }   /* ▼: 다음 말 */
    if (session && session.over && (k === " " || k === "e" || k === "enter")) { e.preventDefault(); endSession(); return; }
    return;
  }
  if (k === "shift" && G.fight && !G.fight.done && playing() && !win) { e.preventDefault(); if (!e.repeat) rollNow(); return; }   /* 싸움 중 Shift: 구르기 (docs/FIGHT_LAYOUT.md 7) */
  if (keymap()[k] && playing() && !win) { e.preventDefault(); keys.add(keymap()[k]); return; }
  if (mouseMode() && k === " " && G.fight && !G.fight.done && playing() && !win) { e.preventDefault(); if (!e.repeat) rollNow(); return; }   /* 마우스 방식: 싸움 중 Space는 커서 쪽 구르기 (치기는 왼쪽 클릭) */
  if (G.fight && !G.fight.done && playing() && !win && (k === " " || k === "f")) { e.preventDefault(); fightKey("f"); return; }
  if (G.fight && !G.fight.done && playing() && !win && ((k === "e" && !mouseMode()) || k === "enter")) { e.preventDefault(); G.fightRepair(W); return; }   /* 싸움 중 E: 곁의 목책 고치기 */ // 싸움 중: Space 공격 (평소처럼)
  if (mouseMode() && magicKeyList().includes(k) && playing() && !win && G.myMagic(W).length) {   /* 마우스 방식: 누르면 겨눔이 켜지고(사거리 · 범위), 왼쪽 클릭으로 나간다. 겨누는 동안에도 오른쪽 클릭으로 걷는다. 같은 키 · Esc는 그만두기 (롤의 일반 시전) */
    e.preventDefault(); if (e.repeat) return; const i = magicKeyList().indexOf(k);
    if (aiming && aiming.i === i) { aiming = null; G.aim = null; return; }
    aiming = null; G.aim = null; if (aimStart(i, "key", e)) aiming.sticky = true; else useSlot(i); return; }
  if (magicKeyList().includes(k) && playing() && !win && G.myMagic(W).length) { e.preventDefault(); if (e.repeat || (aiming && aiming.key === k)) return; if (!aimStart(magicKeyList().indexOf(k), "key", e)) useSlot(magicKeyList().indexOf(k)); return; }   /* 싸움 중엔 누르고 있는 동안 겨누고 떼면 나간다 */ // 장착한 마법 3개 (수첩 '마법' 장)
  const wk = { b: "codex", c: "info", i: "bag", k: "craft", m: "map", r: "rel", j: "story", n: "paperToday", q: "missions", u: "inf", p: "people", t: "towns", h: "help" }[k];
  if (wk) { e.preventDefault(); win === wk ? closeWin() : openWin(wk); return; }
  if (!playing() || win) return;
  if (/^[0-9]$/.test(k)) { const i = k === "0" ? 9 : +k - 1; const ex = G.ext(W); if (i < ex.hot.length) { ex.sel = i; renderHotbar(true); renderHud(); } return; }
  if (Play.now && [" ", "e", "enter", "f"].includes(k)) { e.preventDefault(); if (!e.repeat) Play.press(W, true, ...playAim()); return; }   /* 물가 놀이: 누르고 있기 · 떼기 */
  if (k === " " && G.ext(W).hot[G.ext(W).sel] === "rod" && fishFront()) { e.preventDefault(); return; }
  if (k === "e" || k === "enter") { e.preventDefault(); if (e.repeat) return; actKeyHeld = true; interactFront(); return; } // E: 말 걸기·들어가기·줍기… 앞에 있는 것에 맞게
  if (k === " ") { e.preventDefault(); strikeFront(); return; } // Space: 공격·도구 쓰기 (말을 걸거나 건물 메뉴를 열지 않는다)
  if (k === "f") { e.preventDefault(); attackFront(); }
});
document.addEventListener("keyup", (e) => { if (/^(e|enter| |f)$/i.test(e.key)) Play.press(W, false); if (/^(e|enter)$/i.test(e.key)) actKeyHeld = false; const m = MOVE_WASD[e.key.toLowerCase()]; if (m) keys.delete(m); if (aiming && !aiming.sticky && aiming.key === e.key.toLowerCase()) aimCast(); });
window.addEventListener("blur", () => { keys.clear(); Play.press(W, false); lHold = false; actKeyHeld = false; padHeld = false; });
document.addEventListener("pointerdown", (e) => { if (e.button === 2 && e.pointerType === "mouse" && e.target && e.target.id === "world") { lHold = true; lHoldT = 0.25; } });
document.addEventListener("pointerup", (e) => { if (e.button === 2) lHold = false; if (e.button === 2 || e.pointerType !== "mouse") Play.press(W, false); });
document.addEventListener("pointercancel", () => Play.press(W, false));
document.addEventListener("pointerdown", (e) => {   /* 휴대폰: 놀이 중엔 화면 어디를 누르고 있어도 손에 힘이 들어간다 */
  tapSkip = false;   /* 손가락이 미끄러져 뗀 손짓은 onWorldClick까지 오지 않는다: 새로 누를 때 푼다 */
  if (e.pointerType === "mouse" || !Play.now || !playing() || busy() || win || !e.target || e.target.id !== "world") return;
  const r = e.target.getBoundingClientRect(), [x, y] = view.toWorld(e.clientX - r.left, e.clientY - r.top); if (playTap(x, y)) tapSkip = true;
});
/** 물가 놀이 (play.js): 누르기 · 누르고 있기 · 떼기 하나로 한다. 마우스 오른쪽 · E · 휴대폰 큰 단추 · 화면이 모두 같은 길로 온다 */
let tapSkip = false;
document.addEventListener("pointerup", (e) => {   /* 체력판 · 시계 · 단축바 자리를 오른쪽 클릭해도 그 뒤의 땅으로 걷는다 */
  if (e.button !== 2 || touchMode || !playing() || busy() || win || !e.target.closest || !e.target.closest(".tl, .tr, .hotbar") || e.target.closest(".mgslot")) return;
  const r = $("#world").getBoundingClientRect(), s = [e.clientX - r.left, e.clientY - r.top], [wx, wy] = view.toWorld(...s); onWorldClick({ wx, wy, tx: Math.floor(wx), ty: Math.floor(wy), hit: view.pick(...s), right: true });
});
const playAim = () => (mouseMode() && !touchMode && view.mouse ? view.toWorld(...view.mouse) : []);
function playIn() {
  const dx = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0), dy = (keys.has("down") ? 1 : 0) - (keys.has("up") ? 1 : 0); if (dx || dy) return { dx, dy };
  const [x, y] = playAim(); return x === undefined ? null : { x, y };
}
/** 놀이 중에 세상을 눌렀다. 놀이가 받으면 true, 자리를 뜨려는 것(딴 땅을 누름)이면 false */
let playAt = null;   /* 일을 시작할 때 커서가 있던 화면 자리: 걸어가는 동안 화면이 밀려도 커서를 그대로 둔 채 누르면 그 일에 이어진다 */
function playTap(x, y) { const P = Play.now; if (!P) return false; if (P.X) { const same = playAt && view.mouse && Math.hypot(view.mouse[0] - playAt[0], view.mouse[1] - playAt[1]) < 16; if (!same && !(P.X.stay && P.X.stay(P)) && Math.hypot(x - W.ppos.x, y - W.ppos.y + 0.6) > (P.X.reach || 1.8)) return false; Play.press(W, true, x, y); return true; } if (P.kind === "build") { const h = G.siteAt(W, x, y, 0.3); if (!(h && h.s.key === P.key && (h.what === "pile") === (P.ph === "lift")) && Math.hypot(x - W.ppos.x, y - W.ppos.y + 0.6) > 1.6) return false; Play.press(W, true); return true; } if (P.F) { const F = P.F, near = Math.hypot(x - F.x - 0.5, y - F.y) < 2.4 || (F.kind === "bow" && x > W.ppos.x && x < F.x + 2 && Math.abs(y - F.y) < 2.5); if (P.over || !(P.on || near)) return false; Play.press(W, true); return true; } if (["ready", "wait", "back"].includes(P.ph) && !(P.bite > 0) && !Play.wet(x, y)) return false; return Play.press(W, true, x, y); }
/** 공사 터 (game.js 공사 터 · play.js site). 더미를 누르면 가서 들고, 터를 누르면 가서 내려놓고 짓는다. 누르고 있으면 닿자마자 이어진다 */
function siteGo(h) {
  const { s, what } = h, near = what === "pile" ? [s.pile[0] + 1, s.pile[1] + 0.6, 1.7] : null, run = () => {
    const r = Play.site(W, s, what, lHold || actKeyHeld || padHeld); if (r === true || r === "none") { renderHud(); return; }
    toast({ tired: "기력이 부족하다.", full: "더 들 수 없다.", empty: "남은 자재가 없다.", bare: "자재를 더 가져와야 한다." }[r]); };
  const P = W.ppos; if (near) { if (Math.hypot(near[0] - P.x, near[1] - P.y) < near[2]) return run(); const at = [[0, 1], [1, 1], [-1, 0], [2, 0]].map(([a, b]) => [s.pile[0] + a, s.pile[1] + b]).filter(([x, y]) => G.walkable(W, x, y)).sort((a, b) => Math.hypot(a[0] + 0.5 - P.x, a[1] + 0.5 - P.y) - Math.hypot(b[0] + 0.5 - P.x, b[1] + 0.5 - P.y))[0]; if (at) walkTo(at[0], at[1], run, true); return; }
  const spot = s.stand.slice(0, Math.max(1, s.stand.length - 1)), free = spot.filter(([x, y]) => ![...G.walkers.values()].some((k) => !k.inside && Math.hypot(k.x - x - 0.5, k.y - y - 0.5) < 0.8)), far = (a) => Math.hypot(a[0] + 0.5 - P.x, a[1] + 0.5 - P.y) + (a[1] < s.at[1] ? 6 : 0), at = (free.length ? free : spot).sort((a, b) => far(a) - far(b))[0];   /* 짓는 것에 가리지 않게 앞쪽부터 */ if (!at) return; if (Math.hypot(at[0] + 0.5 - P.x, at[1] + 0.5 - P.y) < 0.9) run(); else walkTo(at[0], at[1], run, true);
}
const siteWord = (h) => (h.what === "pile" ? "자재 들기" : Play.load ? "내려놓기" : "공사하기");
const siteTop = (h) => (h.what === "pile" ? [h.s.pile[0] + 1, h.s.pile[1] + 0.9, 26] : h.s.lot ? [h.s.lot.x + h.s.lot.w / 2, h.s.lot.y + h.s.lot.h, 60] : [h.s.at[0] + 0.5, h.s.at[1] + 0.9, 38]);
/** 메뉴 · 표지판에서 공사장으로: 그 마을에 있으면 자재 더미까지 걸어간다 */
/** 함께 보내는 시간 (game.js stayFor · play.js stay): 자리까지 걸어가 앉는다 */
function stayGo(S) {
  const go = () => { const no = Play.stay(W, S); if (no) toast(no); renderHud(); };
  if (!S.me || Math.hypot(S.me.x - W.ppos.x, S.me.y - W.ppos.y) < 0.3) return go(); if (walkTo(Math.floor(S.me.x), Math.floor(S.me.y), go, true) === false) { S.me = null; go(); }
}
/** 손으로 만들기 (making.js): 만들 자리까지 걸어가 시작한다. 재료는 그때 쓴다 */
function makeGo(id) {
  const m = Play.make(W, id); if (m.no) { toast(m.no); return; }
  goDo(m.x, m.y, 0.7, () => { m.run(); renderHotbar(true); renderHud(); });
}
/** 유적의 석판 · 흙더미: 손으로 들추고 판다 */
const findGo = (q) => (q.no ? toast(q.no) : makeGo(q.id));
function siteWalk(key) { const s = G.buildSites().find((q) => q.key === key); if (s) siteGo({ s, what: s.pile && !Play.load ? "pile" : "work" }); }
/** 잔칫날 광장의 겨루기 (game.js fairs · play.js). 소품을 누르면 그 자리에 가서 선다 */
const fairHit = (x, y) => G.fairs(W).find((F) => Math.abs(x - F.x - 0.5) < (F.kind === "bow" ? 0.7 : 0.6) && y > F.y - (F.kind === "bow" ? 1 : 0.5) && y < F.y + 1) || null;
function fairGo(F) {
  const T = W.towns[F.town]; if (!A.isAdult(W.player)) { toast("성인만 참가할 수 있다. 관람은 가능하다."); return; }
  if (!G.fairOpen(W, F)) { toast(W.clock < 420 ? "오후 1시에 시작한다." : `이미 끝났다. ${((T.champ || {})[F.kind] || {}).day === W.day ? `우승자는 ${W.npcs[T.champ[F.kind].id].name}` : ""}`); return; }
  const r = Play.fairStart(W, F); if (r === "dish") toast("출품할 음식이 없다."); else if (r === "fish") toast("오늘 이 마을에서 낚은 물고기가 없다."); else if (r === "none") toast("참가자가 아직 오지 않았다.");
}
const fairWalk = (F) => goDo(F.me[0] + 0.5, F.me[1] + 0.5, 0.9, () => fairGo(F), F.me);
const rodOut = () => { const e = G.ext(W), it = e.hot[e.sel] || "hand"; return (it === "rod" || it === "hand") && Play.canFish(W); };
const FACE = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/** 바라보는 쪽이 물이면 거기에 (E · Space · 큰 단추) */
function fishFront(look) { const [dx, dy] = FACE[G.ext(W).facing] || [0, 1], x = W.ppos.x + dx * 3, y = W.ppos.y + dy * 3; if (!rodOut() || Play.bankTo(W, x, y) === null) return false; return look || Play.press(W, true, x, y); }
/** 누른 물 앞에 서서 낚는다. 멀면 닿는 물가로 걸어간다. 도착했을 때 아직 누르고 있으면 그대로 힘을 모은다 */
function fishAt(x, y) {
  if (Play.bankTo(W, x, y) !== null) { if (touchMode) Play.ready(W, x, y); else Play.press(W, true, x, y); return; }
  const s = Play.bankSpot(W, x, y); if (!s) { toast("갈 수 없는 곳이다."); return; }
  walkTo(s[0], s[1], () => { if (lHold && !touchMode) Play.press(W, true, ...(playAim().length ? playAim() : [x, y])); else Play.ready(W, x, y); }, true);
}

/* 선택지 키보드 이동: 같은 줄(위치가 같은 것)끼리 칸, 위아래로 줄 */
let optFocus = -1;
function moveOptFocus(k) {
  const opts = $$(".talk .opt"); if (!opts.length) return;
  if (optFocus < 0 || optFocus >= opts.length) optFocus = 0;
  else {
    const cur = opts[optFocus], cols = opts.filter((o) => o.offsetTop === opts[0].offsetTop).length || 1;
    const d = { arrowleft: -1, a: -1, arrowright: 1, d: 1, arrowup: -cols, w: -cols, arrowdown: cols, s: cols }[k] || 0;
    optFocus = Math.max(0, Math.min(opts.length - 1, optFocus + d));
    if (cur === opts[optFocus] && (d === cols || d === -cols)) optFocus = Math.max(0, Math.min(opts.length - 1, optFocus + Math.sign(d)));
  }
  opts.forEach((o, i) => o.classList.toggle("kf", i === optFocus));
  opts[optFocus].scrollIntoView({ block: "nearest" });
}
/* 상호작용 키(E·Enter): 앞에 무엇이 있느냐에 따라 알맞은 일을 한다. Space는 strikeFront(공격·도구 쓰기)만.
 *  사람 → 말 걸기 (나와 싸우거나 나를 쫓는 사람에게 무기를 들고 있으면 공격) · 짐승 → 손에 든 것 쓰기(무기면 공격, 맨손이면 잡기)
 *  건물·작업대 → 들어가기·메뉴 · 그 밖 → 손에 든 도구 쓰기 (맨손이면 줍기·수확, 음식이면 먹기). 일부러 공격하려면 F */
const TOOL_WORD = { rod: "낚시", hand: "줍기", hoe: "갈기", can: "물 주기", axe: "베기", stone_axe: "베기", skill: "기술 쓰기" };
function actionAt() {
  const [tx, ty] = G.facingTile(W), e = G.ext(W), item = e.hot[e.sel] || "hand", it = G.ITEMS[item] || {};
  const inHouse = G.insideBuilding(W) && G.insideBuilding(W).kind === "house"; // 초대받은 집 안: 바로 앞 사람과만 말하고, 아니면 집 안에서 할 일을 연다
  const gt = G.objAt(W, tx, ty) === G.O.GATE ? G.gateTown(tx, ty) : null;   /* 우리 문 (docs/RANCH.md 4-1): 바로 앞이 문이면 곁의 사람 · 가축보다 먼저 */
  if (gt !== null) return gateIntent(tx, ty, gt, () => { toast(G.toggleGate(W, gt)); renderHud(); });
  const fm0 = (e.farm || {})[tx + "," + ty], fo0 = G.objAt(W, tx, ty);   /* 앞 칸에 칸 대상이 있으면 곁의 사람 · 짐승보다 먼저 (tasks/033): 그 칸 위에 선 사람 · 짐승만 앞선다 */
  const tileHas = !!(G.devSignAt(W, tx, ty) || G.stallAt(W, tx, ty) || G.monumentAt(W, tx, ty) || G.restAt(W, tx, ty).length || fo0 === G.O.TROUGH || fo0 === G.O.COOP
    || (item === "hand" && ((fm0 && fm0.crop && (fm0.crop.dead || fm0.crop.g >= (G.CROPS[fm0.crop.type] || {}).days)) || G.forageReady(W, tx, ty) || (G.sampleSpot && G.sampleSpot(W, tx, ty))))
    || (item === "can" && G.canSource(W, tx, ty)));
  { const F = G.fairs(W).find((q) => (q.x === tx && q.y === ty) || (q.kind === "bow" && Math.hypot(q.me[0] + 0.5 - W.ppos.x, q.me[1] + 0.5 - W.ppos.y) < 0.8)); if (F) return { label: A.GAMES[F.kind], at: [F.x + 0.5, F.y + 0.5, F.kind === "bow" ? 34 : 24], run: () => fairWalk(F) }; }
  const s0 = G.wsNow(W), tilling = !!(s0 && s0.armed && s0.tiles && G.MAP.getT(Math.floor(W.ppos.x), Math.floor(W.ppos.y)) === G.T.FIELD);   /* 밭일을 하는 중 밭 안: 곁의 사람이나 밭 메뉴로 단추가 바뀌지 않는다 */
  const n = G.npcAtTile(W, tx, ty) || (tileHas || inHouse || tilling ? null : (nearPlace() ? [nearestNPC(1.6)].find((x) => x && (navGoal() || {}).who === x.id) || null : nearestNPC(1.6))); // 건물 앞에서는 바로 앞 칸 사람에게만 말을 건다 (붐비는 곳에서도 메뉴가 열리게)
  const wa = G.wsHere(W, tx, ty, n ? n.id : null);   /* 일 단계: 금빛 칸·맡은 사람 앞이면 큰 단추가 그 행동(갈기·심기·건네기…)이 된다 */
  if (wa) return { label: wa.label, at: wa.at, hold: wa.hold, run: () => wsRun(wa) };
  const rd = n ? null : G.roadNear(W); if (rd) return { label: roadVerb(rd), run: roadMeet, at: [rd.x, rd.y, rd.kind === "bag" ? 16 : 40] };
  if (n) { const k = G.walkers.get(n.id); if ((it.weapon || (it.act === "spell" && G.ext(W).spell !== "light")) && k && (k.fight || k.chase)) return { label: it.weapon ? "공격" : "마법 시전", run: () => useTool(tx, ty) }; return { label: "말 걸기", run: () => openTalk(n.id), at: k ? [k.x, k.y, 40] : null }; }
  const an = G.animals.find((a) => Math.hypot(a.x - (tx + 0.5), a.y - (ty + 0.5)) < 1.1 && (!tileHas || (Math.floor(a.x) === tx && Math.floor(a.y) === ty)));
  if (an && an.out && !an.lead && !an.carry) return { at: [an.x, an.y, 16], label: an.type === "chicken" ? "안기" : "목줄 걸기", run: () => toast(G.leadAnimal(W, an)) };
  const fo = G.objAt(W, tx, ty), fp = fo === G.O.TROUGH || fo === G.O.COOP ? G.penOfObj(tx, ty) : null;   /* 여물통 · 닭장 (docs/RANCH.md 4 · 6) */
  if (fp && fo === G.O.TROUGH) return { at: [tx + 0.5, ty + 0.5, 14], label: "여물 주기", run: () => { toast(G.feedTrough(W, fp.key)); renderHotbar(true); } };
  if (fp && fo === G.O.COOP) { const eg = () => { const s = G.collectEggs(W, fp.key); if (!s) toast("아직 낳은 달걀이 없다."); renderHotbar(true); };   /* 주우면 달걀 아이콘이 날아간다 */ return { at: [tx + 0.5, ty + 0.5, 14], label: "달걀 줍기", run: eg }; }
  if (an && an.rec && !an.out) { const c = G.herdChore(W, an); return { at: [an.x, an.y, 16], label: c.label, run: () => { toast(c.run()); renderHotbar(true); } }; }
  if (an && G.ANIMAL[an.type].herd) return { at: [an.x, an.y, 16], label: "쓰다듬기", run: () => { G.popups.push({ kind: "heart", x: an.x, y: an.y, t: 0.9, max: 0.9 }); } }; // 마을 가축은 주인이 있다 (docs/RANCH.md)
  if (an && (it.weapon || it.act === "throw" || it.act === "spell")) return { label: it.act === "spell" ? "마법 시전" : "공격", run: () => useTool(tx, ty) };   // 맨손이면 짐승은 Space(주먹질)로 친다: E는 그대로 줍기
  if (item === "hand" && G.sampleSpot && G.sampleSpot(W, tx, ty)) return { label: "표본 채집", run: () => useTool(tx, ty), at: [tx + 0.5, ty + 0.5, 14] }; // 마탑 수습
  const inB = G.insideBuilding(W), myHome = inB && G.MAP.buildings.find((b) => b.town === W.player.home && b.kind === "inn");
  const myFurn = myHome && inB.id === myHome.id && ((e.furn || {})[G.furnKey(inB)] || []).some((f) => inB.x + f.rx === tx && inB.y + f.ry === ty);
  { const q = item === "hand" || it.act === "till" ? G.findAt(W, tx + 0.5, ty + 0.5, 1.1) : null; if (q) return { label: q.label, run: () => findGo(q), at: [q.x, q.y, 14] }; }
  const fm = item === "hand" && (e.farm || {})[tx + "," + ty];
  if (fm && fm.crop && (fm.crop.dead || (G.CROPS[fm.crop.type] && fm.crop.g >= G.CROPS[fm.crop.type].days)))
    return { label: fm.crop.dead ? "뽑기" : "수확", run: () => useTool(tx, ty), at: [tx + 0.5, ty + 0.5, 16] };
  { let h = !inHouse && (G.siteAt(W, tx + 0.5, ty + 0.5, 0.15) || G.siteAt(W, W.ppos.x, W.ppos.y, 0.7)); if (h && h.what === "pile" && Play.load && Play.full(W)) h = { s: h.s, what: "work" };   /* 더 들 수 없으면 터로 */
    if (h && !Play.now) return { label: siteWord(h), hold: true, run: () => siteGo(h), at: siteTop(h) }; }
  if (Play.now && Play.now.kind === "stay") return Play.now.S.work ? { label: "그만두기", run: () => Play.stop() } : { label: "일어나기", run: () => Play.press(W, true), at: null };
  if (Play.now && Play.now.X) return { label: Play.now.X.word, hold: true, run: () => Play.press(W, true), at: null };
  if (Play.now || fishFront(true)) return { label: "낚시", hold: true, run: () => (Play.now ? Play.press(W, true) : fishFront()), at: Play.now ? null : [tx + 0.5, ty + 0.5, 10] };
  const dvT = G.devSignAt(W, tx, ty);   /* 공사 표지판: 읽기 (docs/TOWN_GROWTH.md 4) */
  if (dvT) return { label: "읽기", run: () => { devTown = dvT; openWin("dev"); }, at: [tx + 0.5, ty + 0.5, 24] };
  const stl = G.stallAt(W, tx, ty);   /* 장날 노점 (docs/TOWN_GROWTH.md 13) */
  if (stl) return { label: G.stallOpen(W, stl.town) ? "거래하기" : "노점", run: () => openMenu({ kind: "stall", town: stl.town, i: stl.i, name: G.stallOpen(W, stl.town) ? `${G.stallSeller(W, stl.town, stl.i)}의 노점` : "장날 노점" }), at: [tx + 0.5, ty + 0.5, 24] };
  const mon = G.monumentAt(W, tx, ty), rest = G.restAt(W, tx, ty);   /* 기념비·잠든 곳: E로 읽기 (U7) */
  if (mon) return { label: "읽기", run: () => showStone(mon.title, [mon.line, `${mon.when}${mon.names.length ? " · " + mon.names.join(" · ") : ""}`]), at: [tx + 0.5, ty + 0.5, 34] };
  if (rest.length) return { label: "읽기", run: () => readRest(rest), at: [tx + 0.5, ty + 0.5, rest[0].kind === "pole" ? 34 : 20] };
  const pl = myFurn ? null : nearPlace(), eats = (it.food || it.energy) && (W.player.hunger > 0 || W.player.energy < 95) ? { label: "먹기", run: () => useTool(tx, ty) } : null;
  if (eats && pl) return eats;   /* 먹을 것을 들고 있으면 문 앞이나 가게 안에서도 먹는다 */
  const plB = pl && !inB && pl.b !== undefined ? G.MAP.buildings[pl.b] : null;   /* 들어갈 수 있는 건물은 문 앞에서 들어가기만: 할 일은 안에서 연다 */
  if (plB && G.canEnter(W, plB)) return { label: "들어가기", run: () => walkTo(plB.door[0], plB.y + plB.h - 1, null, true), at: [tx + 0.5, ty + 0.5, 14] };
  if (pl && !(tilling && pl.kind === "fields")) return { label: inB ? "이용하기" : pl.kind === "fields" ? "밭 보기" : pl.kind === "house" ? "살펴보기" : pl.name || "들어가기", run: () => openMenu(pl), at: [tx + 0.5, ty + 0.5, 14] };
  if (item === "can" && G.canSource(W, tx, ty) && !(G.ext(W).farm || {})[tx + "," + ty]) return { label: "물 채우기", run: () => useTool(tx, ty), at: [tx + 0.5, ty + 0.5, 14] };   /* 물가 · 우물 · 분수 (docs/TOWN_GROWTH.md 13) */
  if (Play.load) { const s = G.buildSites().find((q) => q.key === Play.load.key); if (s) return { label: "내려놓기", run: () => siteGo({ s, what: "work" }) }; }   /* 자재를 들고 있으면 단추 하나로 터까지 간다 */
  return { label: TOOL_WORD[item] || (it.weapon ? "휘두르기" : it.seed ? "심기" : it.food || it.energy ? "먹기" : "쓰기"), run: () => useTool(tx, ty) };
}
/** 길에서 만난 사람 · 떨어진 꾸러미 (story.js roadTalk) */
const roadVerb = (R) => (R.kind === "bag" ? "조사하기" : "말 걸기");
function roadMeet() { const r = S.roadTalk(W); if (r) toast(r); renderAll(); }
const roadWalk = (R) => (R.kind === "bag" ? goDo(R.x, R.y, 1.7, roadMeet) : walkNear(Math.floor(R.x), Math.floor(R.y), roadMeet));   /* 사람은 곁에 서서 만난다 */
const roadHit = (wx, wy) => { const R = G.ext(W).road; return R && Math.abs(wx - R.x) < 0.7 && wy > R.y - (R.kind === "bag" ? 0.8 : 2) && wy < R.y + 0.4 ? R : null; };
function interactFront() { didCard("act"); actionAt().run(); }
/** 휴대폰 큰 단추가 할 일 (docs/UI_HUD_V2.md 3): 싸움 중 → 공격 · 앞의 사람·문·일터·작물 → 그 일 · 곁에 덤비는 것 → 공격 · 그 밖 → 든 도구 쓰기 */
function padAction() {
  if (Play.now && Play.now.kind === "stay") return Play.now.S.work ? { label: "그만두기", run: () => Play.stop() } : { label: "일어나기", run: () => Play.press(W, true) };
  if (Play.now && Play.now.X) return { label: Play.now.X.word, hold: true, run: () => Play.press(W, true) };
  if (Play.now && Play.now.F) return { label: { bow: "당기기", arm: "힘주기", song: "연주" }[Play.now.kind] || "관람", hold: true, run: () => Play.press(W, true) };
  if (Play.now && Play.now.kind === "build") return { label: Play.now.ph === "lift" ? "들기" : Play.now.stone ? "놓기" : "망치질", hold: true, run: () => Play.press(W, true) };
  if (Play.now) return { label: ["wait", "fight", "thrash"].includes(Play.now.ph) ? "당기기" : "던지기", hold: true, run: () => Play.press(W, true) };
  if (G.fight && !G.fight.done) return G.fightRepair(W, true) ? { label: "고치기", run: () => G.fightRepair(W) } : { label: "공격", run: () => fightKey("f") };
  const a = actionAt(), [fx, fy] = G.facingTile(W), e = G.ext(W);
  if ((e.hot[e.sel] || "hand") === "hand" && /줍기|거두기|표본/.test(a.label) && holdable(fx, fy)) a.hold = true;
  if (a.at) return a;
  const P = W.ppos, near = (x, y) => Math.hypot(x - P.x, y - P.y) < 1.6;
  if (G.animals.some((x) => !G.ANIMAL[x.type].herd && near(x.x, x.y)) || G.visibleNPCs(W).some(({ k }) => (k.fight || k.chase) && near(k.x, k.y))) return { label: "공격", run: strikeFront };
  return a;
}
/** 세상 행동 한 번: 몸짓을 보이고, 일이 끝났으면 결과를 알린다 */
function wsRun(wa) {
  const r = wa.run(lHold || actKeyHeld || padHeld); playAt = Play.now && view.mouse ? [...view.mouse] : null; if (!r) return;
  if (r.mo) Sound.play({ till: "hoe", ham: "knock", crouch: "pickup", read: "page" }[r.mo]);
  if (r.mo && !["none", "walk", "stand", "job"].includes(r.mo)) { view.actMo = r.mo; view.actT = 0.9; }
  if (r.text && !r.fin) toast(r.text, r.done ? "good" : undefined);   /* 마친 일은 말풍선 없이 소리와 몸짓으로 (G.onRank) */
  renderHotbar(true); renderHud();
}
/* 마을 가축과 주민을 일부러 치기: 첫 번에는 묻기만 하고, 같은 상대에게 한 번 더 누르면 친다. 한번 시작하면 잠깐은 다시 묻지 않는다 */
let softAsk = { id: "", t: -1e9 };
function softAt(tx, ty) {
  const near = (x, y) => Math.hypot(x - tx - 0.5, y - ty - 0.5), inside = G.insideBuilding(W), m = mouseMode() && view.hover, mine = (x, y) => Math.hypot(x - W.ppos.x, y - W.ppos.y) < 1.8;
  if (m && m.k && m.npc !== undefined && A.isAdult(W.npcs[m.npc]) && mine(m.k.x, m.k.y)) return { n: W.npcs[m.npc], x: m.k.x, y: m.k.y };   /* 마우스로 가리킨 쪽이 먼저 */
  if (m && m.animal && G.ANIMAL[m.animal.type].herd && mine(m.animal.x, m.animal.y)) return { an: m.animal, x: m.animal.x, y: m.animal.y };
  const list = [...G.visibleNPCs(W).filter(({ n }) => A.isAdult(n)).map(({ n, k }) => ({ n, x: k.x, y: k.y })), ...(inside ? [] : G.animals.filter((a) => G.ANIMAL[a.type].herd).map((an) => ({ an, x: an.x, y: an.y })))];
  const P = W.ppos, fx = tx + 0.5 - P.x, fy = ty + 0.5 - P.y, fl = Math.hypot(fx, fy) || 1, front = (x, y) => { const dx = x - P.x, dy = y - P.y, d = Math.hypot(dx, dy); return d < 0.7 || (d < 1.9 && (dx * fx + dy * fy) / fl > d * 0.4); };   /* 걸어가는 사람도 맞게 칸이 아니라 앞쪽 부채꼴로 본다 */
  return list.filter((q) => front(q.x, q.y)).sort((a, b) => near(a.x, a.y) - near(b.x, b.y))[0] || null;
}
/** 방금 묻거나 치던 상대가 아직 곁에 있으면 그 사람: 다른 사람이 끼어들어도 엉뚱한 사람을 치지 않는다 */
function softNow(tx, ty) {
  if (performance.now() - softAsk.t < 6000) { const id = softAsk.id, v = id[0] === "n" ? G.visibleNPCs(W).find(({ n }) => "n" + n.id === id) : null, an = id[0] === "a" ? G.animals.find((a) => "a" + a.id === id) : null, b = v ? v.k : an; if (b && Math.hypot(b.x - W.ppos.x, b.y - W.ppos.y) < 1.9) return { ...(v ? { n: v.n } : { an }), x: b.x, y: b.y }; }
  return softAt(tx, ty);
}
function hitSoft(q) {
  const id = q.n ? "n" + q.n.id : "a" + q.an.id, k = q.n && G.walkers.get(q.n.id), now = performance.now(), own = q.an && q.an.rec && q.an.rec.town[0] === "@", w0 = G.ext(W).wanted;
  if (!(k && (k.fight || k.chase)) && (own || !(w0.level > 0 && w0.town === G.townAt(W.ppos.x, W.ppos.y))) && !(softAsk.id === id && now - softAsk.t < 6000)) { softAsk = { id, t: now }; if (k && !k.inside) k.hold = 1.5;   /* 겨눈 상대는 잠깐 멈칫한다 */ toast(own ? "내 가축이다. 한 번 더 공격하면 잡는다." : `한 번 더 공격하면 ${q.n ? "폭행" : "절도"}으로 수배된다.`.replace("절도으로", "절도로"), "warn"); return; }
  softAsk = { id, t: now }; if (k && !k.inside) k.hold = 0; thinkT = 0; G.face(W, Math.floor(q.x), Math.floor(q.y)); view.swing = view.swingMax = 0.26;
  G.hitSoft(W, q); renderHotbar(true); renderHud();
}
/** Space: 곁(1.6칸)에 덤비는 짐승이나 나와 싸우는 사람이 있으면 그쪽을 보고 친다. 없으면 앞 칸에 손에 든 도구를 쓴다(맨손이면 주먹질). 사람에게 말 걸기·건물 메뉴·줍기는 E */
function strikeFront(fist) {
  didCard("tool");
  const P = W.ppos, near = (x, y) => Math.hypot(x - P.x, y - P.y), e0 = G.ext(W), R = e0.hot[e0.sel] === "spell" ? SPELL_R : 1.6;   /* 마법은 멀리까지 겨눈다 */
  const an = G.animals.filter((a) => !G.ANIMAL[a.type].herd && !a.rec && near(a.x, a.y) < R && (R < 2 || a.state === "chase" || near(a.x, a.y) < 1.6)).sort((a, b) => near(a.x, a.y) - near(b.x, b.y))[0];
  const foe = an ? null : G.visibleNPCs(W).filter(({ k }) => (k.fight || k.chase) && near(k.x, k.y) < R && (R < 2 || e0.spell !== "light")).sort((a, b) => near(a.k.x, a.k.y) - near(b.k.x, b.k.y))[0];
  const t = an || (foe && foe.k);
  if (t) G.face(W, Math.floor(t.x), Math.floor(t.y));
  const [tx, ty] = G.facingTile(W);
  const e = G.ext(W), held = fist ? "hand" : e.hot[e.sel] || "hand", soft = !t && (held === "hand" || (G.ITEMS[held] || {}).weapon) && softNow(tx, ty);
  if (soft) return hitSoft(soft);
  if (foe && (held === "hand" || (G.ITEMS[held] || {}).weapon)) return hitSoft({ n: foe.n, x: foe.k.x, y: foe.k.y });
  if (held === "hand") { view.swing = 0.24; view.swingMax = 0.24; const r = G.punch(W, tx, ty); if (r) toast(r); renderHud(); return; }   // 맨손 Space: 주먹질 (줍기는 E)
  if (held === "spell" && t) return useTool(Math.floor(t.x), Math.floor(t.y));   // 마법은 떨어진 과녁에 바로
  useTool(tx, ty, !!an);
}
/** 지도 위 싸움의 손 */
/** 장착한 마법 한 칸을 쓴다. 싸움 중이면 그 마법, 싸움 밖이면 그 속성 주문을 손에 쥔다(Space로 부린다) */
/* 겨누기 (docs/UI_MAGIC_BOOK.md 8): 싸움 중 마법 글쇠·단추를 누르고 있으면 범위와 방향이 보이고, 떼면 나간다.
 * PC는 마우스 쪽으로, 휴대폰은 단추에서 끈 쪽으로. 짧게 누르거나 끌지 않으면 가까운 적에게(지금처럼). 내 둘레·나에게 거는 마법은 바로 나간다 */
let aiming = null;
function aimStart(i, src, ev) {
  const sh = G.spellAim(W, i); if (!sh || sh.type === "self" || !G.fight || G.fight.done) return false;
  aiming = { i, sh, src, t0: performance.now(), ox: ev ? ev.clientX : 0, oy: ev ? ev.clientY : 0, moved: false, aim: null, key: src === "key" ? ev.key.toLowerCase() : null };
  return true;
}
function aimPoint() {   /* 지금 겨눈 곳 (세계 좌표) 또는 null */
  const a = aiming; if (!a) return null;
  if (a.src === "key") { if (!view.mouse || (!mouseMode() && performance.now() - a.t0 < 120)) return null; const [wx, wy] = view.toWorld(...view.mouse); return { x: wx, y: wy }; }   /* 마우스 방식은 누르자마자 커서 쪽 */
  return a.moved ? a.aim : null;
}
function aimTick() {
  if (!aiming || !G.fight || G.fight.done || !playing()) { aiming = null; G.aim = null; return; }
  const a = aiming, sh = a.sh, me = W.ppos, P = aimPoint();
  let ax = me.x, ay = me.y;
  if (P) { const dx = P.x - me.x, dy = P.y - me.y, L = Math.hypot(dx, dy) || 1, k2 = sh.type === "line" ? sh.range / L : Math.min(1, sh.range / L); ax = me.x + dx * k2; ay = me.y + dy * k2; }
  else {   /* 아직 겨누지 않았으면 저절로 갈 곳(가까운 적)을 보여 준다 */
    const f = G.fight.foes.filter((x) => x.hp > 0).sort((p1, p2) => Math.hypot(p1.x - me.x, p1.y - me.y) - Math.hypot(p2.x - me.x, p2.y - me.y))[0];
    const dir = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[G.ext(W).facing] || [0, 1];
    if (sh.type === "line") { ax = me.x + dir[0] * sh.range; ay = me.y + dir[1] * sh.range; }
    else if (f) { const dx = f.x - me.x, dy = f.y - me.y, L = Math.hypot(dx, dy) || 1, k2 = Math.min(1, sh.range / L); ax = me.x + dx * k2; ay = me.y + dy * k2; }
  }
  G.aim = { x: me.x, y: me.y, el: sh.el, type: sh.type, r: sh.r, range: sh.range, ax, ay };
}
function aimCast() { const a = aiming; if (!a) return; const P = aimPoint(); aiming = null; G.aim = null; useSlot(a.i, P); }
function useSlot(i, aim) {
  const name = G.spellSlots(W)[i], E = window.MAGIC_EL || {}, key = magicKeyList()[i].toUpperCase();
  if (!name) { toast(`${key} 칸이 비어 있어요. 마법 탭에서 장착해요.`); return; }
  const info = G.spellInfo(name), e = G.ext(W), col = (E[info.el] || {}).color || "#a87ce8";
  if (G.fight && !G.fight.done) { const r = G.fightSpecial(W, i, aim || null); if (r) { view.castT = 0.45; view.castCol = col; Sound.play("magic"); }   /* 마법 이름은 띄우지 않는다: 그림이 말한다 */ renderHotbar(true); renderHud(); return; }
  e.spell = info.el; const hi = e.hot.indexOf("spell"); if (hi >= 0) e.sel = hi;
  toast(`${E[info.el].name} 주문을 준비했다. Space로 시전한다.`); renderHotbar(true); renderHud();
}
function fightKey(k, aim) { const r = k === "f" ? G.fightAttack(W, aim) : k === "g" ? G.fightSpecial(W) : G.fightCycle(W); if (r && k !== "f") toast(r); const E = window.MAGIC_EL || {}, el = G.ext(W).spell, ec = (E[el] && E[el].color) || "#a87ce8"; if (k === "f" && r) { if (r === "주문 시전") { view.castT = 0.36; view.castCol = ec; Sound.play("magic", { r: 1.15 }); } else { view.swing = 0.28; view.swingMax = 0.28; view.slashCol = r.includes("검기") ? ec : null; } } if (k === "g" && r) { if (r === "휘둘러 베기!") { view.swing = 0.32; view.swingMax = 0.32; view.slashCol = null; } else { view.castT = 0.45; view.castCol = ec; Sound.play("magic"); } } renderHud(); }
/** 싸움 띠: 숫자와 칸만 (남은 적 · 버틸 수 있는 횟수 · 남은 시간). 조작 안내 글은 없다 */
/** 보스 체력 막대 (docs/FIGHT_LAYOUT.md 9-1): 화면 아래 가운데 긴 막대(아이작 · 메이플스토리처럼). 마왕은 단계마다 세 칸, 셋째 단계 막이 서면 보랏빛. 요새 간부는 한 칸 */
function renderBossBar(F) {
  let bar = $("#bossBar");
  const boss = F && !F.done && !(F.intro > 0) && playing() ? F.foes.find((f) => (f.role === "lord" || f.role === "captain") && f.hp > 0) : null;
  if (!boss) { if (bar) bar.hidden = true; return; }
  if (!bar) { bar = h("div", { id: "bossBar", class: "bossbar" }, h("b"), h("div", { class: "track" }, h("i", { class: "fill" }), h("i", { class: "tick t1" }), h("i", { class: "tick t2" }))); $("#game").appendChild(bar); }
  bar.hidden = false;
  const nm = F.foeName || "간부"; if (bar.firstChild.textContent !== nm) bar.firstChild.textContent = nm;
  bar.querySelector(".fill").style.width = `${Math.max(0, boss.hp / boss.max) * 100}%`;
  bar.classList.toggle("lord", boss.role === "lord");
  bar.classList.toggle("guard", boss.role === "lord" && G.lordPhase(boss) === 3 && !(boss.broken > 0));
}
/* 보스 등장 연출 (참고: 엔터 더 건전 보스 카드 · 할로우 나이트 이름 자막 · 아이작 VS 화면): 위아래 검은 띠가 들어오고, 카메라가 마왕을 비추고,
   화면 아래쪽에 작은 칭호와 큰 이름이 떠오른다. 말풍선 · 설명 글은 없다. 아무 키 · 클릭이나 건너뛴다 */
function renderIntro(F) {
  let el = $("#bossIntro"); const T = F && !F.done && F.intro > 0 && playing() ? F.intro : 0;
  if (!T) { if (el && !el.hidden) { el.classList.remove("on", "card"); setTimeout(() => { if (!(G.fight && G.fight.intro > 0)) el.hidden = true; }, 450); } return; }
  if (!el) { el = h("div", { id: "bossIntro", class: "bossintro", "aria-live": "polite" }, h("i", { class: "bar top" }), h("i", { class: "bar bot" }), h("div", { class: "bcard" }, h("small"), h("b"), h("i", { class: "rule" }))); $("#game").appendChild(el); }
  const title = F.kind === "lord" ? "마왕" : "", nm = (F.foeName || "마왕").replace(/^마왕\s*/, "") || "마왕";   /* 이름에 붙은 칭호는 위 작은 줄로 */
  if (el.querySelector("b").textContent !== nm) { el.querySelector("b").textContent = nm; el.querySelector("small").textContent = title; }
  el.hidden = false; void el.offsetWidth;
  el.classList.toggle("on", T > 0.45); el.classList.toggle("card", T < 2.1 && T > 0.6);
}
function renderFight() {
  const F = G.fight, box = $("#fightHud");
  renderIntro(F);
  renderBossBar(F);
  $("#game").classList.toggle("fighting", !!(F && !F.done && playing()));   /* 싸움 중엔 이야기 띠를 접는다 */
  if (!F || F.hold || !playing()) { if (!box.hidden) { box.hidden = true; box.dataset.sig = ""; } return; }
  const live = F.foes.filter((f) => f.hp > 0 && f.role !== "flag").length, left = Math.max(0, Math.ceil(F.dur - F.t)), hp = Math.max(0, F.maxHit - F.hits);
  const sig = F.done ? "d" + F.done : `${live}|${hp}|${left}|${F.wave || 0}|${F.breach || 0}`;
  if (box.dataset.sig === sig) return; box.dataset.sig = sig; box.hidden = false;
  if (F.done) { box.replaceChildren(h("b", null, { won: "승리", time: "전투 종료", fled: "후퇴", down: "패배", breached: "방어 실패", left: "격퇴" }[F.done])); return; }
  const waves = F.waveN ? [h("span", { class: "fh pips", title: "웨이브" }, ...Array.from({ length: F.waveN }, (_, i) => h("i", { class: i < F.wave ? "on" : "" })))] : [];   /* 지키기: 물결 칸 */
  box.replaceChildren(...waves, h("span", { class: "fh foe", title: F.foeName }, h("i"), h("b", null, `${live}`), h("small", null, `/${F.foes.filter((f) => f.role !== "flag").length}`)),
    h("span", { class: "fh pips", title: "남은 체력" }, ...Array.from({ length: F.maxHit }, (_, i) => h("i", { class: i < hp ? "on" : "" }))),
    h("span", { class: "fh time" }, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`));
}
/** 공격 (F · 휴대폰 공격 단추): 무기와 주문은 그대로, 괭이 같은 도구를 들었으면 주먹으로 */
function attackFront() { const e = G.ext(W), it = G.ITEMS[e.hot[e.sel]] || {}; strikeFront(!it.weapon && it.act !== "spell"); }
const pick1 = (arr) => arr[Math.floor(Math.random() * arr.length)];
function nearestNPC(r) { let best = null, bd = r; for (const { n, k } of G.visibleNPCs(W)) { const d = Math.hypot(k.x - W.ppos.x, k.y - W.ppos.y); if (d < bd) { bd = d; best = n; } } return best; }
function nearPlace() {
  const px = W.ppos.x, py = W.ppos.y, t = G.townAt(px, py);
  const wp = G.warPosts(W).find((q) => q.kind === "post" && Math.hypot(q.x + 1 - px, q.y + 1 - py) < 2.2); if (wp) return wp;
  const st = G.stationPlaces(W).find((p) => Math.hypot(p.x + 0.5 - px, p.y + 0.5 - py) < 1.6);
  if (st) return st;
  const inB = G.insideBuilding(W);
  if (inB) return G.MAP.places.find((p) => p.b === inB.id) || null;
  const [fx, fy] = G.facingTile(W);
  const onField = G.MAP.getT(Math.floor(px), Math.floor(py)) === G.T.FIELD, faceField = G.MAP.getT(fx, fy) === G.T.FIELD;
  if (onField || faceField) {
    const ft = onField ? t : G.townAt(fx + 0.5, fy + 0.5);
    const fp = G.MAP.places.find((p) => p.kind === "fields" && p.town === ft);
    if (fp) return fp;
  }
  return G.MAP.places.filter((p) => (p.town === t || p.kind === "camp" || p.kind === "tower") && p.kind !== "square").find((p) => {
    if (p.kind === "camp") return Math.abs(px - (p.x + 0.5)) <= 6.5 && py >= p.y - 5.5 && py <= p.y + 1.8;
    const bd = p.b !== undefined ? G.MAP.buildings[p.b] : null;
    const cx = bd ? bd.x + bd.w / 2 : p.x + 0.5;
    return Math.hypot(cx - px, p.y + 0.5 - py) < (p.kind === "fields" ? 2.2 : 1.4);
  }) || null;
}
/* 줍기 · 거두기 · 표본은 꾹 눌러야 된다 (오른쪽 버튼 · E · 휴대폰 큰 단추를 누른 채로 0.7초). 떼면 그만둔다 */
const HOLD_T = 0.7; let holdJob = null, actKeyHeld = false, padHeld = false;
const holdable = (tx, ty) => { const fm = (G.ext(W).farm || {})[tx + "," + ty]; return G.forageReady(W, tx, ty) || (G.sampleSpot && G.sampleSpot(W, tx, ty)) || (fm && fm.crop && !fm.crop.dead && G.CROPS[fm.crop.type] && fm.crop.g >= G.CROPS[fm.crop.type].days); };
function holdTick(dt) {
  if (holdJob && (!(lHold || actKeyHeld || padHeld) || busy() || !playing() || Math.hypot(holdJob.tx + 0.5 - W.ppos.x, holdJob.ty + 0.5 - W.ppos.y) > 2.2)) holdJob = null;
  if (holdJob) { holdJob.t += dt; view.pickT = 0.35; if (holdJob.t >= HOLD_T) { const j = holdJob; holdJob = null; G.holdMark = null; useTool(j.tx, j.ty, true); return; } }
  G.holdMark = holdJob ? { x: holdJob.tx + 0.5, y: holdJob.ty + 0.5, p: holdJob.t / HOLD_T } : null;
}
function useTool(tx, ty, now) {
  const e = G.ext(W), it = G.ITEMS[e.hot[e.sel]];
  if (it && it.weapon && !now) { const q = softAt(tx, ty); if (q) return hitSoft(q); }
  if (!now && (e.hot[e.sel] || "hand") === "hand" && holdable(tx, ty)) { holdJob = { tx, ty, t: 0 }; const ddx = tx + 0.5 - W.ppos.x, ddy = ty + 0.5 - W.ppos.y; view.pickDir = Math.abs(ddx) >= Math.abs(ddy) ? (ddx < 0 ? "left" : "right") : ddy < 0 ? "up" : "down"; return; }
  { const q = (e.hot[e.sel] || "hand") === "hand" || (it && it.act === "till") ? G.findAt(W, tx + 0.5, ty + 0.5, 1.1) : null; if (q) return findGo(q); }
  if (it && it.weapon) { const E = window.MAGIC_EL || {}; view.swing = 0.28; view.swingMax = 0.28; view.slashCol = (G.hasManaRing && G.hasManaRing(W) && e.spell && E[e.spell]) ? E[e.spell].color : null; } else if (it && it.act === "spell") { const E = window.MAGIC_EL || {}; view.castT = 0.45; view.castCol = (E[e.spell] && E[e.spell].color) || "#a87ce8"; Sound.play("magic"); }
  const invSum = () => Object.values(e.inv || {}).reduce((a, b) => a + b, 0), before = invSum(), en = W.player.energy;
  const r = G.useAt(W, tx, ty) || ((e.hot[e.sel] || "hand") === "hand" && invSum() === before && !busy() ? "주울 것이 없다." : "");
  if (it && W.player.energy < en) Sound.play({ chop: "axe", till: "hoe" }[it.act]);
  if ((!it || e.hot[e.sel] === "hand") && invSum() > before) { view.pickT = 0.7; const ddx = tx + 0.5 - W.ppos.x, ddy = ty + 0.5 - W.ppos.y; view.pickDir = Math.abs(ddx) >= Math.abs(ddy) ? (ddx < 0 ? "left" : "right") : ddy < 0 ? "up" : "down"; }   // 맨손으로 주웠으면 줍는 쪽(네 방향)을 보고 숙였다 일어난다
  /* 물건이 들고 났으면 글 대신 날아가는 아이콘 · +n 그림으로 보인다: 혼잣말 거품은 안 될 때만 */
  if (r && invSum() === before && !(it && it.weapon && !r)) { if (!G.onLog || !W.todayLog.length || W.todayLog[W.todayLog.length - 1].text !== r) toast(r); }
  renderHotbar(true); renderHud();
}
/* 마우스 방식 (2026-12-09 사용자: "롤은 원래 우클릭인가? 그걸로 통일하고 싶네"): 오른쪽 클릭 하나로 이동 · 공격 · 말 걸기 · 들어가기, 누를 것 위엔 오른쪽 클릭 표시 팝업.
 * 누른 곳에 할 일이 있으면 그 일(멀면 걸어가서), 없으면 그 자리로 걷는다. 왼쪽 클릭은 겨눈 마법 쏘기와 사람 고르기(정보 보기)만. 휴대폰 · 키보드 방식은 예전 onWorldClick 그대로 */
/** 그 칸 앞에 서서 그 칸을 보고 E와 같은 일(actionAt)을 한다: 문 · 표지판 · 노점 · 비석 · 가축처럼 앞에 서야 하는 것 */
/** 그 칸을 보고 쓴다. 두 칸 떨어져 있거나 비스듬하면 바로 앞 칸이 그 칸이 아니라서, 맞닿은 칸으로 한 걸음 옮긴 뒤에 */
const actFacing = (tx, ty) => () => {
  const act = () => { G.face(W, tx, ty); interactFront(); }; G.face(W, tx, ty); const [fx, fy] = G.facingTile(W); if (fx === tx && fy === ty) return act();
  const s = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => [tx + dx, ty + dy]).filter(([x, y]) => G.walkable(W, x, y)).sort((a, b) => Math.hypot(a[0] + 0.5 - W.ppos.x, a[1] + 0.5 - W.ppos.y) - Math.hypot(b[0] + 0.5 - W.ppos.x, b[1] + 0.5 - W.ppos.y))[0];
  if (!s || walkTo(s[0], s[1], act, true) === false) act();
};
/** 우리 문: 두 칸 안이면 바로 여닫고, 멀면 문에 닿는 칸 가운데 가장 가까이 걸어갈 수 있는 곳까지 가서 여닫는다 (문 아래 칸이 울타리여도) */
/** (tx, ty) 칸에 닿는 둘레 칸 가운데 가장 가까이 걸어갈 수 있는 칸으로 가서 f. 앞이 울타리 · 벽 · 물로 막혀도 다른 쪽으로 돈다 */
function walkNear(tx, ty, f) {
  if (Math.hypot(tx + 0.5 - W.ppos.x, ty + 0.5 - W.ppos.y) < 2.2) return f();
  const spots = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => [tx + dx, ty + dy]).filter(([x, y]) => G.walkable(W, x, y))
    .map(([x, y]) => [x, y, G.findPath(W, W.ppos.x, W.ppos.y, x, y, 20000)]).filter((q) => q[2]).sort((a, b) => a[2].length - b[2].length);
  if (spots.length) walkTo(spots[0][0], spots[0][1], f, true); else toast("갈 수 없는 곳이다.");
}
/** 우리 문을 누르면: 여기서 할 일을 맡아 왔으면 그 일부터, 가축 돌보기를 하는 중이면 드나들고(문은 저절로 닫힌다), 아니면 여닫는다 */
function gateIntent(tx, ty, gt, toggle) {
  const rp = G.placeOf(gt, "ranch"), g = navGoal(), at = [tx + 0.5, ty + 0.5, 20], ws = G.ext(W).ws, inside = W.ppos.y > ty + 0.5;
  if (rp && g && !ws && Math.hypot(g.x - rp.x - 0.5, g.y - rp.y - 0.5) < 1) return { label: rp.name, at, run: () => menuAt(rp) };
  if (ws && ws.wid === "tend_pen" && !G.gateOpen(W, gt) && G.penPass(W, gt)) return { label: inside ? "나가기" : "들어가기", at, run: () => walkTo(tx, ty + (inside ? -1 : 1), null, true) };
  return { label: G.gateOpen(W, gt) ? "문 닫기" : "문 열기", at, run: toggle };
}
const gateGo = (tx, ty, gt) => walkNear(tx, ty, () => { toast(G.toggleGate(W, gt)); renderHud(); });
/** 마법 겨눌 것: 야생 짐승, 덤벼드는 사람. 가축 · 평범한 주민은 겨누지 않는다(빛 마법은 치료라 사람에게 그대로) */
const SPELL_R = 6;
function spellTarget(tool, hit) {
  if (!tool || tool.act !== "spell" || !hit) return null;
  if (hit.animal && !G.ANIMAL[hit.animal.type].herd && !hit.animal.rec) return hit.animal;
  if (hit.k && (hit.k.fight || hit.k.chase) && G.ext(W).spell !== "light") return hit.k;
  return null;
}
function goDo(x, y, r, f, at) { if (Math.hypot(x - W.ppos.x, y - W.ppos.y) < r) f(); else if (walkTo(Math.floor(x), Math.floor(y), f, true) === false) walkNear(at ? at[0] : Math.floor(x), at ? at[1] : Math.floor(y), f); }   /* at: 설 자리가 막히면 그 대상 칸 둘레로 */
/** 장소 판(밭 · 진지)은 그 자리(pl.x, pl.y)에서 3칸 넘게 떨어지면 저절로 닫힌다(frame): 넓은 밭 끝을 눌러도 판 앞으로 가서 연다 */
function menuAt(pl) { const go = () => openMenu(pl); if (Math.hypot(pl.x + 0.5 - W.ppos.x, pl.y + 0.5 - W.ppos.y) < 2.5) go(); else if (walkTo(pl.x, pl.y + 1, go, true) === false && walkTo(pl.x, pl.y, go, true) === false) toast("갈 수 없는 곳이다."); }
function foeAt(wx, wy) {
  const F = G.fight; if (!F || F.done) return null; let best = null, bd = 1e9;
  for (const f of F.foes) { if (f.hp <= 0) continue; const R = f.role === "lord" ? 1.9 : f.role === "captain" ? 1.3 : 0.9, cy = f.y - (f.role === "lord" ? 1.6 : f.role === "captain" ? 1.0 : 0.5), d = Math.hypot(f.x - wx, cy - wy); if (d < R && d < bd) { bd = d; best = f; } }
  return best;
}
/** 누른(가리킨) 곳에 할 일: { label, at: [x, y, 위로 띄울 높이], run } 또는 null(그 자리로 걷기) */
/** 건물 안 대표 물건: 이걸 누르면 그 건물의 할 일이 열린다 (주점 · 시장 계산대, 대장간 모루 · 화덕, 신전 제단, 길드 · 마탑 책상, 재봉 가게 베틀 · 재봉 탁자) */
const MAIN_FURN = { tavern: ["counter"], market: ["counter"], forge: ["anvil", "furnace"], temple: ["altar"], guild: ["desk"], tower: ["desk"], tailor: ["loom", "sewtable"], inn: ["bed", "chest"] };
const mainFurn = (bd) => bd && MAIN_FURN[bd.kind] ? G.furnitureIn(W, bd).filter((f) => !f.item && MAIN_FURN[bd.kind].includes(f.type)) : [];
/** 지금 길 안내가 가리키는 곳 (화면 화살표와 같은 것) */
function navGoal() { const e = G.ext(W), m = e.nav ? e.missions.find((q) => q.id === e.nav && !q.done) : null; return G.roundGoal(W) || G.wsGoal(W) || (m ? S.missionGoal(W, m) : null); }
/** 사람에게 쓰는 직업 재주인가 (연마 · 흥정 · 체포…). 빵 굽기 같은 재주는 사람을 눌러도 말을 건다 */
const skillAtFolk = () => /에게 쓰면/.test(G.SKILL[W.player.job].hint || "");
function clickIntent({ wx, wy, tx, ty, hit }) {
  const e = G.ext(W), item = e.hot[e.sel] || "hand", tool = G.ITEMS[item] || null, me = W.ppos;
  if (G.fight && !G.fight.done) {
    const f = foeAt(wx, wy); if (!f) return null;
    return { label: "공격", at: [f.x, f.y, f.role === "lord" ? 74 : f.role === "captain" ? 50 : 30], run: () => { G.face(W, Math.floor(f.x), Math.floor(f.y)); fightKey("f", { x: f.x, y: f.y }); } };
  }
  { const R = roadHit(wx, wy); if (R) return { label: roadVerb(R), at: [R.x, R.y, R.kind === "bag" ? 16 : 34], run: () => roadWalk(R) }; }
  if (Math.hypot(wx - me.x, wy - (me.y - 0.6)) < 0.55) {   /* 나를 누르면: 먹을 것을 들었으면 먹기, 건물 안이면 할 일 보기 */
    if (tool && (tool.food || tool.energy)) return { label: "먹기", at: [me.x, me.y, 30], run: () => useTool(Math.floor(me.x), Math.floor(me.y)) };
    const inB0 = G.insideBuilding(W), pl0 = inB0 && G.MAP.places.find((q) => q.b === inB0.id);
    if (pl0 && !mainFurn(inB0).length) return { label: "이용하기", at: [me.x, me.y, 30], run: () => openMenu(pl0) };   /* 대표 물건이 있는 건물은 그 물건에서 */
  }
  {   /* 일 단계(갈기 · 심기 · 물 주기 · 건네기…): 금빛 칸이나 맡은 사람을 누르면 걸어가서 그 행동. 예전엔 키보드만 이어져 있어 마우스로는 밭 메뉴만 열렸다 */
    const s = G.wsNow(W), wt = s && s.armed && s.mode === "world" ? G.wsTiles(W) : null, t = wt && wt.find((q) => !q.done && q.x === tx && q.y === ty);
    const go = (x, y, r, ax, ay, h) => ({ snap: !!t, label: s.name, at: [ax, ay, h], run: () => goDo(x, y, r, () => { const wa = G.wsHere(W, Math.floor(ax), Math.floor(ay), s.who ?? null); if (wa) wsRun(wa); }) });
    if (t) return go(tx + 0.5, ty + 0.5, 1.2, tx + 0.5, ty + 0.5, 16);
    if (s && s.armed && s.mode === "world" && s.who !== undefined && s.who !== null && hit && hit.npc === s.who && hit.k) return go(hit.k.x, hit.k.y, 1.6, hit.k.x, hit.k.y, 34);
    if (s && s.do === "hand") {   /* 손으로 하는 일(handwork.js): 그 자리 · 사람 · 짐승을 누르면 가서 한다 */
      const q = G.handSpots(W).find((o) => (o.npc !== undefined ? hit && hit.npc === o.npc : o.animal ? hit && hit.animal === o.animal : !o.any && Math.abs(o.x - wx) < (o.w || 0.9) && wy > o.y - (o.tall || 1.4) && wy < o.y + 0.7));
      if (q) { const [ax, ay] = q.stand || [q.x, q.y]; return { snap: !q.animal && q.npc === undefined, label: q.label, at: [q.x, q.y, q.h || 20], run: () => (q.far ? wsRun(q) : goDo(ax, ay, q.stand ? 0.7 : q.r || 1.5, () => wsRun(q), [Math.floor(q.x), Math.floor(q.y)])) }; }
      const a = !hit && G.handSpots(W).find((o) => o.aim); if (a && Math.hypot(wx - me.x, wy - me.y) < 9 && G.walkable(W, tx, ty)) return { label: a.label, at: [wx, wy, 6], run: () => goDo(wx, wy, 0.7, () => wsRun(a)) };   /* 땅을 짚는 일: 짚을 자리를 누르면 가서 짚는다 */
    }
    if (s && s.armed && s.mode === "world" && s.do === "carry") {   /* 그곳에서 하는 단계(나르기): 그 자리나 그 건물을 누르면 앞까지 걸어가서 한다 */
      const bPl = hit && hit.building ? G.MAP.places.find((q) => q.b === hit.building.id) : null;
      const k = s.spots.findIndex((sp) => Math.hypot(sp.x - wx, sp.y - wy) < 2 || (bPl && Math.hypot(bPl.x + 0.5 - sp.x, bPl.y + 0.5 - sp.y) < 1));
      if (k >= 0) { const sp = s.spots[k]; return { snap: true, label: s.name, at: [sp.x, sp.y, 20], run: () => goDo(sp.x, sp.y + 1, 1.2, () => { const wa = G.wsHere(W, Math.floor(sp.x), Math.floor(sp.y), null); if (wa) wsRun(wa); }) }; }
    }
  }
  { const tg = spellTarget(tool, hit); if (tg) return { label: "마법 시전", at: [tg.x, tg.y, 18], run: () => goDo(tg.x, tg.y, SPELL_R, () => useTool(Math.floor(tg.x), Math.floor(tg.y))) }; }
  if (tool && tool.act === "throw" && hit && hit.animal) { const a = hit.animal; return { label: "던지기", at: [a.x, a.y, 18], run: () => { const r = G.throwAt(W, a.x, a.y, item); if (r) toast(r); renderHotbar(true); renderHud(); } }; }
  if (hit && (hit.k || hit.animal)) {   /* 가리킨 칸에 칸 대상(문 · 표지판 · 노점 · 작물 · 작업대 …)이 있고 잡힌 사람 · 짐승의 발이 그 칸 밖이면 칸 대상 먼저 (tasks/033) */
    const b = hit.k || hit.animal;
    if (!(Math.floor(b.x) === tx && Math.floor(b.y) === ty) && !(hit.k && G.insideBuilding(W) && Math.abs(wx - b.x) < 0.45 && wy < b.y + 0.1 && wy > b.y - 1.7)) {   /* 가게 안에선 계산대 앞뒤에 선 사람의 몸을 누르면 사람 */ const ti = clickIntent({ wx, wy, tx, ty, hit: null }); if (ti && !ti.soft) return ti; }   /* 밭 위에 선 사람의 몸을 누르면 밭이 아니라 사람 */
  }
  if (hit && hit.npc !== undefined && hit.k) {
    const k = hit.k, n = hit.npc;
    if (tool && tool.weapon && (k.fight || k.chase)) return { label: "공격", at: [k.x, k.y, 34], run: () => goDo(k.x, k.y, 1.7, () => useTool(Math.floor(k.x), Math.floor(k.y))) };
    if (item === "skill" && skillAtFolk()) return { label: "기술 쓰기", at: [k.x, k.y, 34], run: () => goDo(k.x, k.y, 1.7, () => useTool(Math.floor(k.x), Math.floor(k.y))) };
    return { label: "말 걸기", at: [k.x, k.y, 34], run: () => goDo(k.x, k.y, 1.7, () => openTalk(n)) };
  }
  if (hit && hit.animal) {
    const a = hit.animal, D = G.ANIMAL[a.type] || {};
    if (D.herd || a.out) return { label: a.out && !a.lead && !a.carry ? (a.type === "chicken" ? "안기" : "목줄 걸기") : "쓰다듬기", at: [a.x, a.y, 18], run: () => goDo(a.x, a.y, 1.5, actFacing(Math.floor(a.x), Math.floor(a.y))) };
    return { label: tool && tool.weapon ? "공격" : "잡기", at: [a.x, a.y, 18], run: () => goDo(a.x, a.y, 1.6, () => useTool(Math.floor(a.x), Math.floor(a.y))) };
  }
  { const h = G.insideBuilding(W) ? null : G.siteAt(W, wx, wy); if (h && !(hit && hit.building && h.s.kind !== "job")) return { snap: true, label: siteWord(h), at: siteTop(h), run: () => siteGo(h) }; }
  const st = G.stationPlaces(W).find((q) => (q.x === tx || q.x + 1 === tx) && (q.y === ty || q.y - 1 === ty));
  if (st) return { snap: true, label: st.name || "이용하기", at: [st.x + 0.5, st.y + 0.5, 26], run: () => goDo(st.x + 0.5, st.y + 1.5, 1.6, () => openMenu(st), [st.x, st.y]) };
  const inB = G.insideBuilding(W);
  if (inB) {   /* 건물 안: 내 가구 → 쓰기, 안쪽 벽 → 할 일 보기, 바닥 → 걷기 (예전엔 바닥을 누르면 맨손 쓰기가 되어 바깥 풀을 뜯었다) */
    const furn = ((e.furn || {})[G.furnKey(inB)] || []).some((f) => inB.x + f.rx === tx && inB.y + f.ry === ty);
    if (furn) return { snap: true, label: "쓰기", at: [tx + 0.5, ty + 0.5, 20], run: () => goDo(tx + 0.5, ty + 0.5, 1.9, () => { G.face(W, tx, ty); useTool(tx, ty); }) };
    const pl = G.MAP.places.find((q) => q.b === inB.id), mf = mainFurn(inB), m = pl && mf.find((f) => inB.x + f.rx === tx && inB.y + f.ry === ty);
    if (m) { const fx = inB.x + m.rx, fy = inB.y + m.ry; return { snap: true, label: "이용하기", at: [fx + 0.5, fy + 0.5, 22], run: () => goDo(fx + 0.5, fy + 1.5, 1.6, () => { G.face(W, fx, fy); openMenu(pl); }, [fx, fy]) }; }
    if (pl && !mf.length && hit && hit.building && hit.building.id === inB.id && ty <= inB.y) return { label: "이용하기", at: [tx + 0.5, inB.y + 1, 18], run: () => openMenu(pl) };
    if (hit && hit.building && hit.building.id === inB.id) return null;
  }
  if (hit && hit.building && !(inB && hit.building.id === inB.id)) {
    const bd = hit.building, pl = G.MAP.places.find((q) => q.b === bd.id), [ex, ey] = G.entryOf(bd), cx = bd.x + bd.w / 2, top = (bd.h || 3) * 16;
    if (G.canEnter(W, bd)) return { label: bd.kind === "inn" && W.player.home === bd.town ? "내 집" : bd.kind === "house" ? "들어가기" : bd.name || "들어가기", at: [ex + 0.5, ey + 0.5, top], run: () => walkTo(ex, ey, () => walkTo(ex, ey - 1), true) };
    if (bd.kind === "house") return { label: "노크", at: [ex + 0.5, ey + 0.5, top], run: () => knockAt(bd) };
    if (pl) return { label: pl.name || bd.name || "보기", at: [cx, pl.y + 0.5, top], run: () => goDo(cx, pl.y + 0.5, 1.4, () => openMenu(pl)) };
    return null;
  }
  { const F = fairHit(wx, wy); if (F) return { snap: true, label: A.GAMES[F.kind], at: [F.x + 0.5, F.y + 0.5, F.kind === "bow" ? 34 : 24], run: () => fairWalk(F) }; }
  if (Play.wet(wx, wy) && rodOut()) return { label: "낚시", at: [wx, wy, 6], run: () => fishAt(wx, wy) };
  const o = G.objAt(W, tx, ty);
  if (o === G.O.GATE) { const gt = G.gateTown(tx, ty); if (gt !== null) return { snap: true, ...gateIntent(tx, ty, gt, () => gateGo(tx, ty, gt)) }; }
  if (G.devSignAt(W, tx, ty) || G.monumentAt(W, tx, ty) || (G.restAt(W, tx, ty) || []).length) return { snap: true, label: "읽기", at: [tx + 0.5, ty + 0.5, 26], run: () => goDo(tx + 0.5, ty + 1.5, 1.6, actFacing(tx, ty), [tx, ty]) };
  if (G.stallAt(W, tx, ty)) return { snap: true, label: G.stallOpen(W, G.stallAt(W, tx, ty).town) ? "거래하기" : "노점", at: [tx + 0.5, ty + 0.5, 26], run: () => goDo(tx + 0.5, ty + 1.5, 1.6, actFacing(tx, ty), [tx, ty]) };
  if (o === G.O.SIGN) { const pl = G.MAP.places.find((q) => q.kind === "fields" && Math.abs(q.x - tx) <= 2 && Math.abs(q.y - ty) <= 2); if (pl) return { snap: true, label: "밭 보기", at: [tx + 0.5, ty + 0.5, 22], run: () => menuAt(pl) }; }
  const wp = G.warPosts(W).find((q) => Math.abs(wx - q.x - 1) < 1.2 && wy > q.y - (q.kind === "post" ? 2.4 : 0.6) && wy < q.y + 1.2);   /* 국경 초소 · 불탄 자리 */
  if (wp) return wp.kind === "post" ? { label: wp.name, at: [wp.x + 1, wp.y + 1, 56], run: () => menuAt(wp) }
    : { label: "살펴보기", at: [wp.x + 1, wp.y + 1, 28], run: () => goDo(wp.x + 1, wp.y + 2, 2, () => toast(`${A.jo(A.nationName(W, wp.a), "과/와")} ${A.jo(A.nationName(W, wp.b), "이/가")} 전투를 벌인 곳이다. ${W.ago(wp.end)} 불탔다.`)) };
  if (o === G.O.TENT) { const pl = G.placeOf(G.FRONT, "camp"); if (pl) return { snap: true, label: "진지", at: [tx + 0.5, ty + 0.5, 26], run: () => menuAt(pl) }; }
  { const q = item === "hand" || (tool && tool.act === "till") ? G.findAt(W, wx, wy) : null; if (q) return { snap: true, label: q.label, at: [q.x, q.y, 14], run: () => findGo(q) }; }
  const fm = (e.farm || {})[tx + "," + ty], useHere = (label) => ({ label, at: [tx + 0.5, ty + 0.5, 16], run: () => goDo(tx + 0.5, ty + 0.5, 1.9, () => { G.face(W, tx, ty); useTool(tx, ty); }) });
  if (item === "hand") {
    if (fm && fm.crop && (fm.crop.dead || (G.CROPS[fm.crop.type] && fm.crop.g >= G.CROPS[fm.crop.type].days))) return useHere(fm.crop.dead ? "뽑기" : "수확");
    if (G.forageReady(W, tx, ty)) return useHere("줍기");
    if (G.sampleSpot && G.sampleSpot(W, tx, ty)) return useHere("표본 채집");
    if (G.MAP.getT(tx, ty) === G.T.FIELD) {   /* 맨손으로 밭 칸: 길 안내가 이 밭을 가리킬 때만 밭 메뉴, 아니면 걷는다 (밭을 가로질러 걷기만 해도 메뉴가 열렸다) */
      const pl = G.MAP.places.find((q) => q.kind === "fields" && q.town === G.townAt(tx + 0.5, ty + 0.5)), g = navGoal();
      if (pl && g && !G.wsNow(W) && Math.hypot(g.x - pl.x, g.y - pl.y) < 6) return { soft: true, label: "밭 보기", at: [tx + 0.5, ty + 0.5, 16], run: () => menuAt(pl) };
    }
    return null;
  }
  if (tool && !tool.weapon && !tool.food && !tool.energy && (fm || G.MAP.getT(tx, ty) === G.T.FIELD || o || (item === "can" && G.canSource(W, tx, ty)))) return useHere(TOOL_WORD[item] || (tool.seed ? "심기" : "쓰기"));   /* 연장은 밭 · 나무 · 바위 · 물가처럼 쓸 데가 있을 때만 */
  return null;
}
/** 누른 칸에 할 일이 없으면 커서에 가까운 옆 칸의 표지판 · 문 · 노점 · 작업대 같은 것을 대신 잡는다 (한 칸짜리를 정확히 누르기 어렵다) */
function intentNear(a) {
  const it = clickIntent(a); if (it || (a.hit && (a.hit.npc !== undefined || a.hit.animal))) return it;
  const near = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = a.tx + dx, ny = a.ty + dy, d = Math.hypot(a.wx - (nx + 0.5), a.wy - (ny + 0.5)); if (d < 0.95) near.push([d, nx, ny]); }
  for (const [, nx, ny] of near.sort((x, y) => x[0] - y[0])) { const n = clickIntent({ wx: nx + 0.5, wy: ny + 0.5, tx: nx, ty: ny, hit: null }); if (n && n.snap) return n; }
  return null;
}
let lHold = false, lHoldT = 0, lHoldWalk = false;   /* 오른쪽 버튼을 누르고 있으면: 땅이면 커서를 따라 걷고, 싸움에서 적이면 계속 친다 */
function mouseClick(a) {
  if (!a.right) { if (a.hit && a.hit.npc !== undefined && (!G.fight || G.fight.done)) { bioId = a.hit.npc; openWin("people"); } return; }   /* 왼쪽 클릭: 사람을 고르면 정보만 (롤처럼) */
  if (aiming) { aiming = null; G.aim = null; }   /* 겨누다 오른쪽 클릭: 겨눔을 접고 그리로 간다 (롤처럼) */
  if (!playing()) { if (a.hit && a.hit.npc !== undefined) { bioId = a.hit.npc; openWin("people"); } return; }
  if (busy() || G.blockedReason(W)) return;
  didCard("act");
  if (playTap(a.wx, a.wy)) { lHoldWalk = false; return; }
  const it = intentNear(a);
  if (touchMode) { tapping = true; try { if (it) it.run(); } finally { tapping = false; } return; }   /* 휴대폰: 땅을 눌러도 걷지 않는다 (2026-12-31 사용자) */
  lHoldWalk = !it;
  if (it) it.run(); else walkTo(a.tx, a.ty, null, true, { x: a.wx, y: a.wy });
}
function onWorldClick({ wx, wy, tx, ty, hit, right }) {
  if (G.fight && G.fight.intro > 0) { G.skipIntro(); return; }
  if (mouseMode() && !touchMode && !(aiming && !right)) return mouseClick({ wx, wy, tx, ty, hit, right });
  if (aiming && !right) { aimCast(); return; }   /* 겨누는 중 왼쪽 클릭: 그 자리로 시전 */
  if (!playing()) { if (hit && hit.npc !== undefined) { bioId = hit.npc; openWin("people"); } return; }
  if (tapSkip) { tapSkip = false; return; }
  if (busy() || G.blockedReason(W)) return;
  if (G.fight && !G.fight.done) { if (right && !touchMode) walkTo(tx, ty, null, true, { x: wx, y: wy }); else { G.face(W, tx, ty); fightKey("f", { x: wx, y: wy }); } return; }   /* 싸움: 오른쪽 클릭 걷기, 왼쪽 클릭 그쪽 치기 */
  if (touchMode) return mouseClick({ wx, wy, tx, ty, hit, right: true });   /* 휴대폰도 한 번 누르기로 같은 일을 한다 (예전엔 금빛 칸을 눌러도 밭 메뉴가 떴다) */
  const e = G.ext(W), item = e.hot[e.sel] || "hand", tool = G.ITEMS[item];
  const reach = (x, y) => Math.hypot(x - W.ppos.x, y - W.ppos.y);
  if (right) { walkTo(tx, ty, null, mouseMode(), { x: wx, y: wy }); return; }
  didCard("act");
  { const R = roadHit(wx, wy); if (R) { roadWalk(R); return; } }
  { const F = fairHit(wx, wy); if (F) { fairWalk(F); return; } }
  if (Play.wet(wx, wy) && !hit && rodOut()) { fishAt(wx, wy); return; }
  if (tool && tool.act === "throw") { // 던지는 물건은 멀리서도 클릭한 곳으로 던진다
    const tgt = hit && hit.animal ? [hit.animal.x, hit.animal.y] : [tx + 0.5, ty + 0.5];
    const r = G.throwAt(W, tgt[0], tgt[1], item); if (r) toast(r); renderHotbar(true); renderHud(); return;
  }
  { const tg = spellTarget(tool, hit); if (tg) { if (reach(tg.x, tg.y) < SPELL_R) useTool(Math.floor(tg.x), Math.floor(tg.y)); else walkTo(tg.x, tg.y); return; } }
  if (hit && hit.npc !== undefined) {
    const k = hit.k;
    if ((tool && tool.weapon) || (item === "skill" && skillAtFolk())) { if (reach(k.x, k.y) < 1.7) useTool(Math.floor(k.x), Math.floor(k.y)); else walkTo(k.x, k.y, item === "skill" ? () => useTool(Math.floor(k.x), Math.floor(k.y)) : null); return; }
    if (reach(k.x, k.y) < 1.7) openTalk(hit.npc); else walkTo(k.x, k.y, () => openTalk(hit.npc));
    return;
  }
  if (hit && hit.animal) { const a = hit.animal; if (reach(a.x, a.y) < 1.7) useTool(Math.floor(a.x), Math.floor(a.y)); else walkTo(a.x, a.y); return; }
  { const h = G.insideBuilding(W) ? null : G.siteAt(W, wx, wy); if (h && !(hit && hit.building && h.s.kind !== "job")) { siteGo(h); return; } }
  const st = G.stationPlaces(W).find((p) => (p.x === tx || p.x + 1 === tx) && (p.y === ty || p.y - 1 === ty));
  if (st) { if (reach(st.x + 0.5, st.y + 0.5) < 1.6) openMenu(st); else walkTo(st.x, st.y + 1, () => openMenu(st)); return; }
  const inB = G.insideBuilding(W);
  if (hit && hit.building && inB && hit.building.id === inB.id && ty > inB.y) { // 건물 안을 누름: 바닥이면 걸어가고, 가구·내 물건이면 쓴다
    const it = G.ITEMS[item];
    if ((it && it.furniture) || item === "hand") { if (reach(tx + 0.5, ty + 0.5) < 1.9) { G.face(W, tx, ty); useTool(tx, ty); } else walkTo(tx, ty); return; }
    walkTo(tx, ty); return;
  }
  if (hit && hit.building) {
    const bd = hit.building;
    if (bd.kind === "house") {
      const hpl = G.MAP.places.find((p) => p.b === bd.id), job = G.ext(W).missions.some((m) => !m.done && !m.ready && m.type === "build" && m.town === bd.town && m.hid === bd.hid);
      if (G.canEnter(W, bd)) { const [ex, ey] = G.entryOf(bd); walkTo(ex, ey, () => walkTo(ex, ey - 1)); return; }
      if (!job) return knockAt(bd);
      if (reach(bd.x + bd.w / 2, hpl.y + 0.5) < 1.4) openMenu(hpl); else walkTo(hpl.x, hpl.y, () => openMenu(hpl)); return;
    }
    const pl = G.MAP.places.find((p) => p.b === bd.id);
    if (pl && G.canEnter(W, bd)) { const [ex, ey] = G.entryOf(bd); walkTo(ex, ey, () => walkTo(ex, ey - 1)); return; }
    if (pl) { if (reach(bd.x + bd.w / 2, pl.y + 0.5) < 1.4) openMenu(pl); else walkTo(pl.x, pl.y, () => openMenu(pl)); }
    return;
  }
  if (G.objAt(W, tx, ty) === G.O.SIGN) { const pl = G.MAP.places.find((p) => p.kind === "fields" && Math.abs(p.x - tx) <= 2 && Math.abs(p.y - ty) <= 2); if (pl) { reach(tx + 0.5, ty + 0.5) < 1.8 ? openMenu(pl) : walkTo(tx, ty + 1, () => openMenu(pl)); return; } }
  if (G.objAt(W, tx, ty) === G.O.TENT) { const pl = G.placeOf(G.FRONT, "camp"); if (pl) { reach(tx + 0.5, ty + 0.5) < 2.2 ? openMenu(pl) : walkTo(tx, ty + 1, () => openMenu(pl)); return; } }
  { const q = item === "hand" || (tool && tool.act === "till") ? G.findAt(W, wx, wy) || G.findAt(W, tx + 0.5, ty + 0.5) : null; if (q) { findGo(q); return; } }
  const near = reach(tx + 0.5, ty + 0.5) < 1.9;
  const farm = e.farm[tx + "," + ty];
  if (item !== "hand" && tool && !tool.weapon) { if (near) useTool(tx, ty); else walkTo(tx, ty, () => useTool(tx, ty)); return; }
  if (tool && tool.weapon) { G.face(W, tx, ty); useTool(tx, ty); return; }
  if (G.forageReady(W, tx, ty) || farm) { if (near) useTool(tx, ty); else walkTo(tx, ty, () => useTool(tx, ty)); return; }
  if (G.MAP.getT(tx, ty) === G.T.FIELD) {
    const ft = G.townAt(tx + 0.5, ty + 0.5), pl = G.MAP.places.find((p) => p.kind === "fields" && p.town === ft);
    if (pl && !G.wsNow(W)) { if (near) openMenu(pl); else walkTo(tx, ty, () => openMenu(pl)); return; }
  }
  walkTo(tx, ty);
}

// ------------------------------------------------------------ HUD
const clamp01 = (x) => Math.max(0, Math.min(1, x));
/** 위 오른쪽 판의 작은 하늘: 낮엔 해, 밤엔 달이 반원을 따라 돌고, 흐림·비·눈을 도트로 (30×16, 2배로 보인다) */
function drawWeather() {   /* 위 오른쪽 날씨 칸: 해·구름·비·눈·달 그림 하나 (game/ui/ic_*.png) */
  const hr = 6 + W.clock / 60, wk = W.weather ? W.weather.kind : "", night = hr < 6 || hr >= 19;
  const k = wk === "눈" ? "snow" : wk === "비" ? "rain" : night ? "moon" : wk === "흐림" ? "suncloud" : "sun";
  const el = $("#wx"); if (el && el.dataset.k !== k) { el.dataset.k = k; el.style.backgroundImage = `url(ui/ic_${k}.png)`; }
}
function drawClockFace() {   /* 24시간 시계 (시계판은 game/ui/almanac.png 안, 가운데 (98, 35)): 바늘 하나가 하루에 한 바퀴, 정오가 위·자정이 아래.
   안쪽 원판은 낮(6~19시) 하늘색·밤 남색으로 실제 길이만큼 칠해 두고, 바늘 끝에 해나 달을 단다 */
  const c = $("#clockc"); if (!c || !W || settings.clockMap) return; const x = c.getContext("2d"), t = 360 + W.clock, hr = (t / 60) % 24;
  const key = Math.floor(t / 5); if (c.dataset.k === String(key)) return; c.dataset.k = String(key);
  const DAY0 = 6, DAY1 = 19, isDay = (h) => h >= DAY0 && h < DAY1, ang = (h) => (((h + 12) % 24) / 24) * Math.PI * 2, R = 16;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 60, 60); x.setTransform(1, 0, 0, 1, 4, 4);   /* 캔버스는 60점(시계 테 안쪽 끝까지), 시계판은 가운데 52점 */
  for (let y = 0; y < 52; y++) for (let xx = 0; xx < 52; xx++) {
    const dx = xx + 0.5 - 26, dy = y + 0.5 - 26, d = Math.hypot(dx, dy); if (d > R) continue;
    const ph = ((Math.atan2(dx, -dy) / (Math.PI * 2)) * 24 + 36) % 24, lit = dx + dy < -4;
    x.fillStyle = d > R - 1 ? "#5a3a22" : isDay(ph) ? (lit ? "#b8e0f0" : "#9ccbe2") : (lit ? "#34407a" : "#26305e"); x.fillRect(xx, y, 1, 1); }
  const at = (a, r) => [Math.round(26 + Math.sin(a) * r), Math.round(26 - Math.cos(a) * r)];
  x.fillStyle = "#f4eedd"; for (const [h, r] of [[20.5, 11], [22, 5], [23.2, 12], [1, 8], [2.6, 12], [4, 6]]) { const [px, py] = at(ang(h), r); x.fillRect(px, py, 1, 1); }   /* 밤 쪽 별 */
  const a = ang(hr), hand = (len, col, wdt) => { x.fillStyle = col; for (let r = 0; r <= len; r += 0.5) { const [px, py] = at(a, r); x.fillRect(px - (wdt >> 1), py - (wdt >> 1), wdt, wdt); } };
  hand(7, isDay(hr) ? "#3a2416" : "#c99a3a", 2);   /* 바늘: 낮엔 짙은 밤색, 밤엔 놋쇠색이라 남색 위에서도 보인다 */
  const [mx, my] = at(a, 12);
  if (isDay(hr)) { x.fillStyle = "#b86a1c"; x.fillRect(mx - 3, my - 2, 6, 4); x.fillRect(mx - 2, my - 3, 4, 6); x.fillStyle = "#f6d25a"; x.fillRect(mx - 2, my - 2, 4, 4); }
  else { const M = ["..###..", ".###...", "###....", "###....", "###....", ".###...", "..###.."];   /* 초승달 */
    M.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === "#") { x.fillStyle = i + j < 5 ? "#fffbe0" : "#efe2a0"; x.fillRect(mx - 3 + i, my - 3 + j, 1, 1); } })); }
  x.fillStyle = "#3a2416"; x.fillRect(24, 24, 4, 4); x.fillStyle = "#c99a3a"; x.fillRect(25, 25, 2, 2);
}
/* 시계 뒷면 둘레 지도 (docs/UI_HUD_V2.md 4): 시계 얼굴 전체(나무 테 안쪽 끝, 반지름 29점)에 나를 가운데, 위가 북쪽. 한 칸 = 한 점.
 * 흰 화살 = 나(보는 쪽), 금빛 = 갈 곳(원 밖이면 테두리에 화살), 파란 점 = 식구·찾는 사람. 그림은 수첩 지도의 바탕을 그대로 쓴다 */
let mapPix = null;
function drawClockMap() {
  const c = $("#clockc"); if (!c || !W || !W.ppos || !settings.clockMap || !window.mapBase) return;
  const base = window.mapBase(W); if (!mapPix || mapPix.src !== base) mapPix = { src: base, d: base.getContext("2d").getImageData(0, 0, base.width, base.height).data, w: base.width, h: base.height };
  const x = c.getContext("2d"), R = 29, P = W.ppos, px0 = Math.floor(P.x) - 30, py0 = Math.floor(P.y) - 30, img = x.createImageData(60, 60), D = img.data, M = mapPix;
  for (let y = 0; y < 60; y++) for (let xx = 0; xx < 60; xx++) {
    const d = Math.hypot(xx + 0.5 - 30, y + 0.5 - 30); if (d > R) continue;
    const o = (y * 60 + xx) * 4, tx = px0 + xx, ty = py0 + y;
    let r = 0x2a, g = 0x6c, b = 0xb0;
    if (d > R - 1) { r = 0x5a; g = 0x3a; b = 0x22; } else if (tx >= 0 && ty >= 0 && tx < M.w && ty < M.h) { const k = (ty * M.w + tx) * 4; r = M.d[k]; g = M.d[k + 1]; b = M.d[k + 2]; }
    D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = 255;
  }
  x.setTransform(1, 0, 0, 1, 0, 0); x.putImageData(img, 0, 0);
  const at = (wx, wy) => [Math.floor(wx) - px0, Math.floor(wy) - py0], inside = (sx, sy, m) => Math.hypot(sx + 0.5 - 30, sy + 0.5 - 30) <= R - m;
  const dot = (sx, sy, col) => { x.fillStyle = "#1d1620"; x.fillRect(sx - 1, sy - 1, 3, 3); x.fillStyle = col; x.fillRect(sx, sy, 1, 1); };
  const e = G.ext(W), seen = new Set();
  const ppl = [];
  if (playing()) for (const f of S.familyList(W, W.player)) if (f.x.alive) ppl.push(f.x.id);
  for (const m of e.missions) if (!m.done) for (const id of [m.to, m.from]) if (id !== null && id !== undefined && W.npcs[id] && W.npcs[id].alive && W.npcs[id] !== W.player) ppl.push(id);
  for (const id of ppl) { if (seen.has(id)) continue; seen.add(id); const k = G.walkers.get(id); if (!k || k.inside) continue; const [sx, sy] = at(k.x, k.y); if (inside(sx, sy, 2)) dot(sx, sy, "#6aa8f0"); }
  const nm = e.nav && e.missions.find((m) => m.id === e.nav && !m.done), ng = (playing() && G.roundGoal(W)) || (nm && S.missionGoal(W, nm));
  if (ng) { const [gx, gy] = at(ng.x, ng.y);
    if (inside(gx, gy, 3)) { x.fillStyle = "#1d1620"; x.fillRect(gx - 2, gy - 2, 5, 5); x.fillStyle = "#f2c94c"; x.fillRect(gx - 1, gy - 1, 3, 3); }
    else { const a = Math.atan2(gy - 30, gx - 30), ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;   /* 원 밖: 테두리 안쪽에 바깥을 가리키는 금빛 화살 */
      for (let t = 0; t <= 3; t++) for (let s2 = -t; s2 <= t; s2++) { const rr = R - 2 - t, qx = Math.round(30 + ux * rr + vx * s2 * 0.8 - 0.5), qy = Math.round(30 + uy * rr + vy * s2 * 0.8 - 0.5); x.fillStyle = Math.abs(s2) === t || t === 3 ? "#5a3a10" : "#f2c94c"; x.fillRect(qx, qy, 1, 1); } } }
  const ARW = { up: ["..#..", ".#o#.", "#ooo#", "#####"], down: ["#####", "#ooo#", ".#o#.", "..#.."] }, f = e.facing || "down";
  const pat = f === "left" || f === "right" ? ARW.up.map((_, i) => [0, 1, 2, 3].map((j) => ARW.up[3 - j][i]).join("")) : ARW[f];   /* 옆 보기는 위 화살을 눕힌다 */
  const rows = f === "right" ? pat.map((r) => [...r].reverse().join("")) : pat;
  const hgt = rows.length, wid = rows[0].length;
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === ".") return; x.fillStyle = ch === "#" ? "#1d1620" : "#fff8e8"; x.fillRect(30 - (wid >> 1) + i, 30 - (hgt >> 1) + j, 1, 1); }));
}
function flipClock() {   /* 시계 ↔ 지도: 0.3초 동안 가로로 좁아졌다 넓어진다. 다시 누를 때까지 그대로 둔다 */
  const c = $("#clockc"); if (!c || c.classList.contains("shut")) return;
  c.classList.add("shut");
  setTimeout(() => { settings.clockMap = settings.clockMap ? 0 : 1; saveSettings(); c.dataset.k = ""; if (settings.clockMap) drawClockMap(); else drawClockFace(); c.classList.remove("shut"); c.setAttribute("aria-label", settings.clockMap ? "주변 지도 (누르면 시계)" : "시계 (누르면 주변 지도)"); }, 150);
}
function setupClock() {
  const c = $("#clockc"); if (!c) return; let lp = null, longed = false;
  c.setAttribute("role", "button"); c.setAttribute("aria-hidden", "false"); c.setAttribute("aria-label", settings.clockMap ? "주변 지도 (누르면 시계)" : "시계 (누르면 주변 지도)");
  c.addEventListener("pointerdown", () => { longed = false; clearTimeout(lp); lp = setTimeout(() => { longed = true; if (playing()) openWin("map"); }, 550); });   /* 길게 누르면 수첩 지도 */
  const up = () => clearTimeout(lp); c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up); c.addEventListener("pointerleave", up);
  c.addEventListener("click", () => { if (longed) { longed = false; return; } flipClock(); });
  c.addEventListener("dblclick", () => { if (playing()) openWin("map"); });   /* PC: 두 번 누르면 수첩 지도 */
}
function renderHud() {
  $("#clock").textContent = playing() || W.dayOpen ? G.clockText(W) : "—";
  $("#coin").textContent = playing() && W.player ? String(Math.floor(W.player.gold)) : ""; $("#coin").title = "소지금"; $("#coin").classList.toggle("long", $("#coin").textContent.length > 4); drawWeather(); drawClockFace();
  { const d = W.date(), sp = d.indexOf(" "), rest = `${d.slice(sp + 1)}${W.holiday ? " · " + W.holiday.name : ""}${W.day < W.droughtUntil ? " · 가뭄" : ""}`;   /* 날씨는 그림, 전선은 마우스를 올리면. 휴대폰은 해(년)를 뺀다 */
    if ($("#date").dataset.t !== d + rest) { $("#date").dataset.t = d + rest; $("#date").replaceChildren(h("span", null, h("span", { class: "yr" }, d.slice(0, sp) + " "), rest)); } }
  $("#date").title = `${W.weather ? W.weather.kind + " · " : ""}${W.war.active ? `전선 ${Math.round(W.war.front)}` : "평화"}`;
  renderQuests(); renderMenubar();
  if (playing() && G.ext(W).jobPick && !busy() && !(window.Sims && Sims.running())) { G.ext(W).jobPick = false; setTimeout(() => { if (!busy()) openWin("jobpick"); }, 400); } // 다 거들어 봤다: 일 고르는 창
  const p = W.player, e = G.ext(W);
  if (!playing()) { $("#bl").replaceChildren(); $("#handname").textContent = ""; return; }
  /* 상태판 그림(game/ui/status.png)의 막대 홈 셋에 채움만 얹는다. 아이콘은 그림에 있다 */
  const bar = (lab, v, max, col, row) => h("span", { class: "fill r" + row, role: "meter", "aria-label": lab, "aria-valuenow": Math.round(v), "aria-valuemin": 0, "aria-valuemax": max, title: `${lab} ${Math.max(0, Math.round(v))}/${max}` },
    h("span", { style: `width:${clamp01(v / max) * 100}%;background:${col}` }));
  const br = G.blockedReason(W);
  const note = [e.wanted.level ? h("span", { class: "wanted", title: "수배" }, "★".repeat(e.wanted.level)) : null,
    p.hunger >= 2 ? h("span", { style: "color:var(--red)" }, p.hunger >= 4 ? "몹시 배고픔" : "배고픔") : null, br ? h("span", null, br) : null].filter(Boolean);
  const st = h("div", { class: "stats" },
    bar("체력", p.health, 10, "#e5574a", 1), bar("기력", p.energy, 100, p.energy > 30 ? "#6cc26a" : "#e0b03a", 2),
    bar("배부름", Math.max(0, 4 - (p.hunger || 0)) * 25, 100, (p.hunger || 0) < 2 ? "#e0a050" : (p.hunger || 0) < 3 ? "#e0b03a" : "#e5574a", 3),
    note.length ? h("div", { class: "frame plaque snote" }, ...note) : null,   /* 수배·배고픔·막힌 까닭은 판 아래 쪽지로 */
    p.jail > 0 ? h("div", { class: "frame plaque snote row", style: "gap:6px" }, // 감옥: 하루를 보내거나 보석금을 낸다
      h("button", { class: "wbtn", type: "button", onclick: () => { toast(G.jailDay(W)); renderAll(); } }, "하루 넘기기"),
      h("button", { class: "wbtn", type: "button", disabled: p.gold < G.bailOf(W), onclick: () => { toast(G.bail(W)); renderAll(); } }, `보석금 ${G.bailOf(W)}닢`)) : null);
  const bl = $("#bl");
  if (!bl.firstChild || bl.dataset.pid !== String(p.id)) { bl.dataset.pid = String(p.id); bl.replaceChildren(h("button", { class: "portrait", type: "button", title: `${p.name} · ${A.RACES[p.race].name} ${W.jobName(p)} (C)`, onclick: () => openWin("info") }, portraitCanvas(p, 64)), st); }
  else bl.replaceChild(st, bl.children[1]);
  const id = e.hot[e.sel], it = G.ITEMS[id];
  $("#handname").textContent = it ? (id === "skill" ? G.SKILL[p.job].name : `${it.name}${!it.tool ? ` ×${e.inv[id] || 0}` : ""}`) : "";
}
function renderQuests() {
  const e = G.ext(W), job = playing() ? G.workNow(W) : null, act = e.missions.filter((m) => !m.done && !m.quiet).sort((a, b) => (b.id === e.nav) - (a.id === e.nav));   /* 지금 하는 일, 안내 중인 미션, 나머지 */
  const sig = act.map((m) => S.missionTitle(W, m) + S.missionWhere(W, m)).join("|") + playing() + "|" + e.nav + (job ? job.name + job.now : "");
  if ($("#questBody").dataset.sig === sig) return;
$("#questBody").dataset.sig = sig;
  // 미션을 누르면 그 미션으로 길 안내를 켜고 끈다 (자세한 것은 '전체' → 미션 탭)
  if (job) act.length = Math.min(act.length, 2);
  $("#questBody").replaceChildren(...(job ? [h("button", { class: "q nav", type: "button", title: "누르면 자세히", onclick: () => { misSel = "job"; openWin("missions"); } }, h("span", { class: "qt" }, "▸ " + job.name), h("span", { class: "where" }, job.now))] : []),
    ...(act.length || job ? act.slice(0, 3).map((m) => h("button", { class: "q" + (e.nav === m.id && !job ? " nav" : ""), type: "button", title: "누르면 자세히", "aria-pressed": String(e.nav === m.id),
      onclick: () => { if (m.type === "story" && m.job === "hand" && W.player.job === "hand" && !m.tell && !S.trialWork(W)) { openWin("jobpick"); return; } misSel = m.id; openWin("missions"); } },   /* 누르면 그 미션 자세히 (길 안내는 그 쪽 버튼) */
      h("span", { class: "qt" }, (e.nav === m.id && !job ? "▸ " : "") + S.missionLine(W, m)), h("span", { class: "where" }, S.missionWhere(W, m))))
    : [h("div", { class: "muted small q" }, playing() ? "할 일 없음" : "—")]), h("button", { class: "qall", type: "button", title: "미션 전체", onclick: () => openWin("missions") }, "전체"));
}
let hotSig = "";
function renderHotbar(force) {
  if (!playing()) { $("#hotbar").hidden = true; return; }
  $("#hotbar").hidden = false;
  const e = G.ext(W);
  const mm = G.myMagic(W), sl = mm.length ? G.spellSlots(W) : null, mk = magicKeyList();
  const sig = e.hot.join() + "|" + e.sel + "|" + e.hot.map((id) => e.inv[id] || 0).join() + "|" + (sl ? sl.join() + mk.join() : "") + "|" + G.canLeft(W);
  if (sig === hotSig && !force) return; hotSig = sig;
  const EL = window.MAGIC_EL || {};
  if (touchMode) {   /* 휴대폰: 아래 가운데 도구 줄 여섯 칸. 누르면 든다. 넘치면 '+'가 가방을 연다 (마법은 큰 단추 둘레) */
    const six = e.hot.slice(0, 6);
    $("#hotbar").replaceChildren(...six.map((id, i) => { const it = G.ITEMS[id], n = e.inv[id] || 0;
      return h("button", { class: "slot" + (!it.tool && !n ? " empty" : ""), type: "button", "aria-pressed": String(i === e.sel), "aria-label": it.name, onclick: () => { e.sel = i; didCard("tool"); renderHotbar(true); renderHud(); } }, icon(id), !it.tool ? h("span", { class: "n" }, String(n)) : id === "can" ? h("span", { class: "n can" + (G.canLeft(W) ? "" : " out") }, String(G.canLeft(W))) : null); }),
      ...(e.hot.length > 6 ? [h("button", { class: "slot more", type: "button", "aria-label": "가방", onclick: () => openWin("bag") }, "+")] : []));   /* replaceChildren에 null을 넘기면 'null' 글자가 찍힌다 */
    return;
  }
  const skills = sl ? [h("span", { class: "sep", "aria-hidden": "true" })].concat(sl.map((nm, i) => { const inf = nm && G.spellInfo(nm), col = inf && EL[inf.el] ? EL[inf.el].color : "", key = mk[i].toUpperCase();
    return h("button", { class: "slot skill" + (nm ? "" : " empty"), type: "button", title: `${key}: ${nm || "비어 있음"}`, "aria-label": `마법 ${key} ${nm || "비어 있음"}`, onclick: () => useSlot(i), style: col ? `border-color:${col}` : "" },
      h("span", { class: "k" }, key), nm ? spellIcon(nm, 36) : null); })) : [];
  $("#hotbar").replaceChildren(...e.hot.map((id, i) => {
    const it = G.ITEMS[id], n = e.inv[id] || 0;
    return h("button", { class: "slot" + (!it.tool && !n ? " empty" : ""), type: "button", "aria-pressed": String(i === e.sel), title: `${it.name}${it.tool ? "" : ` ×${n}`}`, "aria-label": `${i + 1}번 ${it.name}`, onclick: () => { e.sel = i; renderHotbar(true); renderHud(); $("#world").focus(); } },
      h("span", { class: "k" }, i === 9 ? "0" : String(i + 1)), icon(id), !it.tool ? h("span", { class: "n" }, String(n)) : id === "can" ? h("span", { class: "n can" + (G.canLeft(W) ? "" : " out") }, String(G.canLeft(W))) : null);
  }), ...skills);
}
function renderMini() {
  const e = G.ext(W), marks = [];
  for (const m of e.missions) if (!m.done) for (const id of [m.to, m.b, m.target]) if (id !== null && id !== undefined && W.npcs[id] && W.npcs[id].alive) { const k = G.walkers.get(id); if (k) marks.push({ x: k.x, y: k.y, color: "#ffd75a" }); }
  if (playing()) for (const f of S.familyList(W, W.player)) { const k = G.walkers.get(f.x.id); if (k && f.x.alive) marks.push({ x: k.x, y: k.y, color: "#ff9ac8" }); }
  if (e.trackUntil > G.absMin(W)) for (const a of G.animals) marks.push({ x: a.x, y: a.y, color: "#ff6a5a", r: 1.6 });
  const hb = playing() && G.homeBuilding ? G.homeBuilding(W) : null;
  if (hb) marks.push({ x: hb.x + hb.w / 2, y: hb.y + hb.h / 2, color: "#7CB7E8", shape: "home" });
  const nm = e.nav && e.missions.find((m) => m.id === e.nav && !m.done), ng = (playing() && G.roundGoal(W)) || (nm && S.missionGoal(W, nm));
  if (ng) marks.push({ x: ng.x, y: ng.y, color: "#7be07b", r: 3.5 });
  window.drawMap($("#minimap"), W, { marks, scale: 2 }); drawClockMap();
  const p = W.player;
  let where = "탄드렐 전도";
  if (playing()) {
    const t = G.townAt(W.ppos.x, W.ppos.y), pl = nearPlace();
    const tile = G.MAP.tile[G.MAP.I(Math.floor(W.ppos.x), Math.floor(W.ppos.y))];
    where = p.at_war ? "전선 진지" : t ? `${W.towns[t].name}${pl ? " · " + (pl.kind === "inn" && p.home === pl.town ? "내 집" : pl.name) : ""}` : tile === G.T.FLOOR ? "깊은 숲" : tile === G.T.WASTE ? "북쪽 황무지" : tile === G.T.SAND ? "모래사장" : "들판";
  }
  $("#where").textContent = where;
}
function renderHere() {
  if (!hereOpen) return;
  const list = playing() ? G.peopleHere(W) : [];
  const p = W.player;
  const t = playing() && W.ppos ? G.townAt(W.ppos.x, W.ppos.y) : null;
  $("#hereTitle").textContent = t ? `${W.towns[t].name}의 사람들 (${list.length})` : "주변 인물";
  const col = (x) => { const v = A.opinion(p, x.id); return v >= 40 ? "#8fdc8a" : v >= 10 ? "#c9e88a" : v <= -40 ? "#ff6a5a" : v <= -10 ? "#ffb27a" : "#9aa6bd"; };
  $("#hereBody").replaceChildren(...(list.length ? list.slice(0, 30).map(({ n, k, act }) => h("button", { type: "button", title: `${n.name}에게 가기`, onclick: () => (k.inside ? visitAt(n.id) : walkTo(k.x, k.y, () => openTalk(n.id))) },
    h("span", { class: "dot", style: `background:${col(n)}` }), h("span", { class: "who" }, following(n.id) ? h("span", { class: "star", "aria-label": "관심 인물" }, "★") : null, h("span", { class: "nm" }, n.name), " ", h("span", { class: "act" }, `${W.jobName(n)}${S.relTag(p, n) ? " · " + S.relTag(p, n) : ""}`)), h("span", { class: "act", title: act }, act)))
    : [h("div", { class: "muted small", style: "padding:6px" }, playing() ? "주변에 아무도 없다." : "캐릭터가 있어야 보인다.")]));
}
function renderSpeed() {
  const el = $("#speed");
  if (playing()) el.replaceChildren(...[[0, "❚❚"], [1, "×1"], [2, "×2"], [4, "×4"]].map(([v, l]) => h("button", { type: "button", "aria-pressed": String(speed === v), "aria-label": v ? `속도 ${l}` : "멈춤", onclick: () => { speed = v; renderSpeed(); $("#world").focus(); } }, l)));
  else el.replaceChildren(h("button", { type: "button", "aria-pressed": String(obsRun), onclick: () => { obsRun = !obsRun; renderSpeed(); } }, obsRun ? "❚❚" : "▶ 흐르게"), ...[[1, "느림"], [2, "보통"], [3, "빠름"]].map(([v, l]) => h("button", { type: "button", "aria-pressed": String(obsSpeed === v), onclick: () => { obsSpeed = v; renderSpeed(); } }, l)));
}
function renderMenubar() {
  const eps = W.episodes.filter((e) => !e.block).length, unread = W.papers.some((p) => p.unread);
  const sig = `${eps}|${unread}|${playing()}|${groupOf(win)}|${win === "bag"}`;
  if ($("#menubar").dataset.sig === sig) return;
  $("#menubar").dataset.sig = sig;
  const g = groupOf(win);
  const btn = (id, label, key, extra = {}) => h("button", { class: "mbtn" + (extra.primary ? " primary" : "") + (["info", "news", "paperToday", "people", "map", "codex"].includes(id) ? " nb" : ""), type: "button", "aria-pressed": String(g === (GROUP_OF[id] || id)), onclick: () => (g === (GROUP_OF[id] || id) ? closeWin() : openWin(id)) }, label, key ? h("kbd", null, key) : null, extra.badge ? h("span", { class: "badge" }, extra.badge) : null);
  $("#menubar").replaceChildren(
    h("button", { class: "mbtn openbook", type: "button", onclick: () => openWin(lastWin || "info") }, "수첩 열기"),
    btn("info", "나", "C"),
    playing() ? h("button", { class: "mbtn nb", type: "button", "aria-pressed": String(win === "bag"), onclick: () => (win === "bag" ? closeWin() : openWin("bag")) }, "가방", h("kbd", null, "I")) : "", // null은 글자 "null"로 찍힌다
    btn(eps ? "news" : "paperToday", "소식", "N", { badge: eps ? String(eps) : unread ? "새" : null }),
    btn("people", "세계", "P"),
    btn("map", "지도", "M"),
    btn("codex", "도감", "B"),
    h("span", { class: "msep", "aria-hidden": "true" }),
    playing() ? h("button", { class: "mbtn", type: "button", onclick: (ev) => { if (G.blockedReason(W) || busy()) return; const b = ev.currentTarget, B = G.insideBuilding(W), home = B && B.kind === "inn" && B.town === W.player.home; const day = G.napTo(W) === 780; if (!b.dataset.ask) { b.dataset.ask = 1; b.textContent = day ? "저녁까지 눈 붙이기" : home ? "집에서 자기" : "바닥에서 자기"; b.classList.add("primary"); if (apptToday()) toast(apptToday(), "warn"); ev.stopPropagation(); return; }   /* 한 번 더 눌러야 잔다: 메뉴는 펴 둔다 */ delete b.dataset.ask; b.textContent = "여기서 자기"; b.classList.remove("primary"); lightsOut(() => { if (day) toast(G.nap(W)); else { G.sleep(W, home ? "home" : "rough"); onNewDay(); } renderAll(); }); } }, "여기서 자기") : h("button", { class: "mbtn primary", type: "button", onclick: () => openWin("born") }, W.player ? "다시 시작" : "태어나기"),
    btn("help", "안내", "H"), btn("test", "테스트"),
    h("button", { class: "mbtn", type: "button", onclick: () => openTitle() }, "메뉴"));
}
function portraitCanvas(n, size) { return window.drawPortrait(n, size, n.controller === "player"); }

// ------------------------------------------------------------ 대화
/** 집 문 앞으로 가서 두드린다. 안에 있는 사람이 나와(또는 문 너머에서) 제 말로 대답한다 (game.js knock) */
function knockAt(bd, id) {
  const [, dy] = bd.door, cx = bd.x + bd.w / 2, y = dy + 0.35, x = [cx + 0.95, cx - 0.95].find((q) => G.walkable(W, Math.floor(q), dy)) ?? cx;   /* 문 옆에 비켜서서 두드린다: 나오는 사람과 겹치지 않는다 */
  const go = () => {
    if (!playing() || busy() || G.blockedReason(W)) return;
    path = []; keys.clear(); G.ext(W).facing = x > cx ? "left" : x < cx ? "right" : "up"; view.actMo = "knock"; view.actT = 0.9;
    [0, 240, 480].forEach((t) => setTimeout(() => Sound.play("knock"), t));
    setTimeout(() => {
      if (!playing() || busy() || Math.hypot(W.ppos.x - x, W.ppos.y - y) > 1.2) return;   /* 두드리고 가 버렸다 */
      const r = G.knock(W, bd, id); renderHud();
      if (r) openTalk(r.who, r.talk ? undefined : "door", r.say); else think("아무도 없는 것 같다.");
    }, 950);
  };
  if (Math.hypot(x - W.ppos.x, y - W.ppos.y) < 0.2) go(); else walkTo(Math.floor(x), dy, go, false, { x, y });
}
/** 건물 안에 있는 사람을 찾아간다: 집이면 문을 두드리고, 드나드는 건물이면 들어가서 말을 건다 */
function visitAt(id) {
  const bd = G.insideOf(W, id); if (!bd || bd === G.insideBuilding(W)) return;
  if (!G.canEnter(W, bd)) return knockAt(bd, id);
  const [ex, ey] = G.entryOf(bd);
  walkTo(ex, ey, () => { const k = G.walkers.get(id); if (G.insideBuilding(W) === bd && k && k.bd === bd.id) goDo(k.x, k.y, 1.7, () => openTalk(id)); }, true);
}
/** 아래 창이 나와 상대를 가리면 그만큼 화면을 올린다 (화면 높이에 대한 비율) */
function panelLift() {
  const b = !$("#talk").hidden ? $("#talk") : $("#craft .simwrap"); if (!b || !W.ppos || !b.getClientRects().length) return 0;
  const h = innerHeight, top = b.getBoundingClientRect().top, k = session && G.walkers.get(session.nid), low = k ? Math.max(0, Math.min(2, k.y - W.ppos.y)) : 0, tile = (view.toBuf(0, 1)[1] - view.toBuf(0, 0)[1]) * view.px;
  return top < 96 ? 0 : Math.max(0, h / 2 + (0.6 + low) * tile - top) / h;   /* 창이 화면을 거의 다 덮으면 올릴 자리가 없다 */
}
function openTalk(id, opener, line) {
  if (!playing() || busy() || G.blockedReason(W)) return;
  const x = W.npcs[id], k = G.walkers.get(id);
  if (!x || !x.alive) return;
  if (k && k.inside && opener !== "door" && !G.visibleNPCs(W).some((v) => v.n.id === id)) return visitAt(id);
  if (A.asleep(W, x) && !opener && !line) { G.say(id, S.voice(x, "졸려요… 나중에 이야기해요.")); return; }
  if (k && (k.fight || k.chase)) return;
  path = []; keys.clear();
  if (k && W.ppos) { k.dir = Math.abs(W.ppos.x - k.x) > Math.abs(W.ppos.y - k.y) ? (W.ppos.x > k.x ? "right" : "left") : W.ppos.y > k.y ? "down" : "up"; G.face(W, Math.floor(k.x), Math.floor(k.y)); }
  session = S.talk(W, id, opener || "talk", line); session.live = true;
  renderTalk();
}
function renderTalk() {
  const box = $("#talk");
  optFocus = -1;
  const ep = blockingEp();
  $("#game").classList.toggle("talking", !!(session || epView || ep || bmenu || deal));   /* 대화 중엔 HUD를 접는다 */
  if (!(bmenu && bmenu.pick === "sim")) craftOff();
  if (!session && !epView && !ep && !bmenu && !deal) { box.hidden = true; box.replaceChildren(); return; }   /* 숨길 때 비운다: 끝난 일 조작 화면(.simwrap)이 남아 있으면 휴대폰 조이스틱·단추가 계속 숨는다 */
  box.hidden = false;
  if (ep || epView) return renderEp(ep || epView);
  if (bmenu) return renderMenu();
  if (deal) return renderDeal();
  const x = W.npcs[session.nid], tag = S.relTag(W.player, x);
  const pages = talkPages(), pg = Math.min(session.pg || 0, pages.length - 1), more = session.over || pg < pages.length - 1, l = pages[pg] || { text: "" };
  const opts = more ? [] : session.options.map(   /* 끝인사는 고를 것 없이 넘기면 닫힌다 */
    (o, i) => h("button", { class: "opt" + (o.cls ? " " + o.cls : ""), type: "button", title: o.hint || "", "data-foot": o.more || o.label === "잘 있어요" || o.label === "처음으로" ? "1" : null, "data-grp": o.grp || null, onclick: () => { session.mark = session.lines.length; session.pg = 0; o.go(); if (session && (session.stay || session.make || session.win)) return endSession(); if (session && session.slept) { session = null; renderTalk(); onNewDay(); renderAll(); return; } renderTalk(); renderHud(); renderHotbar(true); renderQuests(); } },
      h("b", null, o.label === "처음으로" ? "‹ 처음으로" : o.label)));
  talkBox(x.name, `${A.RACES[x.race].name} ${A.careerName ? A.careerName(W, x) : W.jobName(x)}${tag ? " · " + tag : ""}`, portraitCanvas(x, 96), l.who === "sys" ? h("i", null, l.text) : l.text, more, opts, null, endSession);
  if (l.who === "sys") box.firstChild.classList.add("tells");   /* 해설: 얼굴과 이름을 거둔다 */
}
/** 지금 보여 줄 말들: 마지막으로 고른 뒤에 나온 말(내 말 되풀이는 뺀다). 한 쪽에 한 마디 */
function talkPages() { const L = session.lines.slice(session.mark || 0).filter((l) => l.who !== "me"); const cut = (l) => sayChunks(l.text).map((t) => ({ ...l, text: t })); return L.length ? L.flatMap(cut) : session.lines.filter((l) => l.who !== "me").slice(-1).flatMap((l) => cut(l).slice(-1)); }   /* 새 말이 없으면 마지막 말의 끝 토막만 남긴다 */
/** 긴 말은 한 쪽에 두 문장(60자)까지 나눠 넘긴다: 한 번에 글이 너무 많이 나오지 않게 */
function sayChunks(t) {
  if (typeof t !== "string" || t.length <= 60) return [t];
  const out = []; let cur = "", n = 0;
  for (const sn of t.split(/(?<=[.!?…])\s+/)) { if (cur && (n >= 2 || cur.length + sn.length > 60)) { out.push(cur); cur = ""; n = 0; } cur = cur ? cur + " " + sn : sn; n++; }
  if (cur) out.push(cur);
  return out;
}
function talkNext() { if (session && (session.pg || 0) < talkPages().length - 1) { session.pg = (session.pg || 0) + 1; renderTalk(); return true; } if (session && session.over) { endSession(); return true; } return false; }
/** 대화 판 (docs/TALK_CHOICES.md 12): 테두리는 판 하나. 얼굴 · 이름 · 말 · 닫기는 판 안에 테 없이, 고를 말은 판 안의 글줄.
 *  고른 줄만 연두 띠와 ▶. '다른 말…' · '잘 있어요' · '처음으로'는 아래 작은 줄. '다른 말…' 안은 무리(묻기 · 주고받기 · 마음 · 거친 말)마다 한 칸씩.
 *  대화 · 대기 중인 요청이 같이 쓴다. 줄 번호(1~9 키)는 판에 놓인 차례대로 */
let pressAt = 0, optsAt = 0;   /* 말을 넘기거나 땅을 누르던 손가락 아래에 고를 말이 막 나타나면 0.3초는 받지 않는다 (잘못 고르지 않게) */
for (const k of ["pointerdown", "pointerup"]) document.addEventListener(k, () => { pressAt = performance.now(); }, true);
document.addEventListener("click", (e) => {
  if (e.isTrusted && e.target.closest && e.target.closest("#talk .opt") && performance.now() - optsAt < 500) { e.stopPropagation(); e.preventDefault(); }
}, true);
const fresh = (box) => { if (!box.querySelector(".opt") && performance.now() - pressAt < 500) optsAt = performance.now(); };
function talkBox(name, sub, face, text, more, opts, head, onClose) {
  const box = $("#talk"); box.className = "talk one";
  if (opts.length) fresh(box);
  const x = onClose ? h("button", { class: "tx", type: "button", "aria-label": "닫기", onclick: (ev) => { ev.stopPropagation(); onClose(); } }, "×") : null;
  const main = opts.filter((o) => !o.dataset.foot && !o.dataset.grp), foot = opts.filter((o) => o.dataset.foot), grouped = opts.filter((o) => o.dataset.grp);
  const groups = []; for (const o of grouped) { const g = o.dataset.grp; let G0 = groups.find((q) => q.g === g); if (!G0) groups.push(G0 = { g, list: [] }); G0.list.push(o); }
  [...main, ...groups.flatMap((q) => q.list), ...foot].forEach((o, i) => { const b0 = o.querySelector("b"); if (!b0) return; const old = b0.querySelector(".k"); if (old) old.remove(); if (i < 9) b0.prepend(h("span", { class: "k" }, String(i + 1))); });
  const list = opts.length ? h("div", { class: "tlist" },
    main.length ? h("div", { class: "trows" }, main) : null,
    groups.length ? h("div", { class: "tgrid", style: `--n:${groups.length}` }, groups.map((q) => h("div", { class: "tcol" }, h("small", null, q.g), q.list))) : null,
    foot.length ? h("div", { class: "tfoot" }, foot) : null) : null;
  box.replaceChildren(h("div", { class: "tpanel" + (more ? " more" : ""), onclick: more ? () => talkNext() : null },
    h("div", { class: "thead" }, face ? h("div", { class: "tface" }, face) : null,
      h("div", { class: "tinfo" }, h("div", { class: "tn" }, h("b", null, name), sub ? h("small", null, sub) : null), h("div", { class: "tsay" }, text))),
    x, more ? h("span", { class: "tnext", "aria-label": "다음" }, "▼") : null, head || null, list));
}
/** 말 고르기(sims.js talk)는 일터 화면 대신 마을 위 평소 대화창에서 손님과 말을 주고받는다. 닫는 함수를 돌려준다 */
if (window.Sims) Sims.talkWin = ({ who, sub, text, choices, pick }) => {
  const box = $("#talk"); box.hidden = false;
  talkBox(who ? who.name : "손님", sub || "", who ? portraitCanvas(who, 96) : null, text, false,
    choices.map(([say, tone], i) => h("button", { class: "opt", type: "button", onclick: () => pick(i) }, h("b", null, say), h("span", { class: "oc" }, tone))), null,
    () => { const q = $("#craft .simquit"); if (q) q.click(); });   /* ×: 휴대폰에선 대화창이 아래 그만두기 단추를 가린다 */
  box.classList.add("oncraft"); $("#craft").classList.add("talkonly");   /* 말은 사람 앞에서: 일터 화면을 감추고 마을 위에 대화창만 */
  return () => { box.classList.remove("oncraft"); $("#craft").classList.remove("talkonly"); box.hidden = true; box.replaceChildren(); };
};
/** 주민의 설비 주문 (일의 고리 2단계): 맡기 · 값 부르기(− / + 칸, 두 번까지) · 거절. 값의 끝은 game.js dealTop */
function dealEnd(text) { deal = null; if (text) toast(text, "good"); renderTalk(); renderAll(); refocus(); }
function dealStep(d) { deal.v = Math.max(5, deal.v + d); renderTalk(); }
function renderDeal() {
  const x = W.npcs[deal.from], gd = G.GEAR[deal.gid];
  const opt = (k, label, fn) => h("button", { class: "opt", type: "button", onclick: fn }, h("b", null, h("span", { class: "k" }, k), label));
  const offer = () => { const r = G.gearAnswer(W, "offer", deal.v); if (!r.counter) return dealEnd(r.text); deal.say = r.text; deal.step = "counter"; renderTalk(); };
  const opts = deal.step === "ask" ? [opt("1", "맡을게요", () => dealEnd(G.gearAnswer(W, "yes").text)), opt("2", "이 정도는 받고 싶어요", () => { deal.step = "haggle"; renderTalk(); }), opt("3", "지금은 일이 밀려서요", () => dealEnd(G.gearAnswer(W, "no").text))]
    : deal.step === "haggle" ? [opt("1", "이 가격 제시", offer), opt("2", "그만두기", () => dealEnd(G.gearAnswer(W, "no").text))]
    : [opt("1", "그 가격에 맡을게요", () => dealEnd(G.gearAnswer(W, "counter").text)), opt("2", "다시 제시", () => { deal.step = "haggle"; renderTalk(); }), opt("3", "그만두기", () => dealEnd(G.gearAnswer(W, "no").text))];
  const row = deal.step === "haggle" ? h("div", { class: "dealrow" },
    h("button", { class: "dealb", type: "button", "aria-label": "5닢 내리기", onclick: () => dealStep(-5) }, "−"),
    h("b", { class: "dealv" }, `금화 ${deal.v}`),
    h("button", { class: "dealb", type: "button", "aria-label": "5닢 올리기", onclick: () => dealStep(5) }, "+"),
    h("small", null, `보통 ${gd.price}닢`)) : null;
  talkBox(x.name, `${W.jobName(x)} · ${gd.name} 주문`, portraitCanvas(x, 96), deal.say, false, opts, row, () => dealEnd(G.gearAnswer(W, "no").text));
}
function endSession() { const st = session && session.stay, mk = session && session.make, wn = session && session.win; if (session) { S.endTalk(W, session); session = null; } renderTalk(); renderAll(); refocus(); if (st) stayGo(st); if (mk) makeGo(mk); if (wn) openWin(wn); }
// 대화 선택지·단축바·메뉴 버튼을 누른 뒤에도 키보드가 바로 게임에 먹도록 초점을 돌려 둔다
document.addEventListener("click", (e) => {
  if (!e.target.closest || !e.target.closest(".talk .opt, .slot, .mbtn, .tab")) return;
  setTimeout(() => { if (!win || !$("#win").contains(document.activeElement)) $("#world").focus({ preventScroll: true }); }, 0);
});
function renderEp(ep) {
  const x = ep.who !== null && ep.who !== undefined ? W.npcs[ep.who] : ep.kind === "road" ? G.roadPerson(W, G.ext(W).road) : ep.kind === "bandits" && G.fight ? G.fight.foes[0].n : null;
  talkBox(ep.title, `${W.date(ep.day)} ${ep.t}`, x ? portraitCanvas(x, 96) : icon(ep.kind === "road" ? "lost_bag" : "scroll_rune", 48), ep.text, false,
    [...ep.choices.map((c, i) => h("button", { class: "opt", type: "button", title: c.hint || "", onclick: () => { const r = S.resolve(W, ep.id, c.id); epView = null; if (r) toast(r); renderTalk(); renderAll(); } },
      h("b", null, h("span", { class: "k" }, String(i + 1)), c.label, /^금화 \d+$/.test(c.hint || "") ? [" ", coin(c.hint.slice(3))] : null))),   /* 드는 돈 · 받는 돈은 동전으로 보인다 */
    ...(!ep.block ? [h("button", { class: "opt", type: "button", onclick: () => { epView = null; renderTalk(); } }, h("b", null, "나중에 정하기"))] : [])], null, ep.block ? null : () => { epView = null; renderTalk(); });
}

// ------------------------------------------------------------ 건물
function openMenu(pl) { if (busy()) return; path = []; keys.clear(); bmenu = { pl, result: null, pick: null }; renderTalk(); }
function closeMenu() { if (window.Sims) Sims.stop(); bmenu = null; craftOff(); renderTalk(); renderAll(); refocus(); }
/** 일터 화면 (전체 화면, 배치도대로): 일을 시작하면 마을 화면이 어두워지며 바뀐다 */
function craftOff() { const c = $("#craft"); if (c && !c.hidden) { c.hidden = true; c.replaceChildren(); } }
/** 오늘 아직 남은 내 약속 한마디 (자기 전에 알려 준다) */
const apptToday = () => { const p = W.player, ap = (W.appts || []).find((a) => a.state === "planned" && a.day === W.day && (a.a === p.id || a.b === p.id)); return ap ? `${ap.hour}시에 ${W.npcs[ap.a === p.id ? ap.b : ap.a].name}${A.jo(W.npcs[ap.a === p.id ? ap.b : ap.a].name, "과/와").slice(W.npcs[ap.a === p.id ? ap.b : ap.a].name.length)} 약속이 있다.` : ""; };
function renderMenu() {
  const pl = bmenu.pl, p = W.player;
  optFocus = -1;
  if (bmenu.pick === "sim") { // 업무 조작 화면: 진행 중에는 다시 그리지 않는다
    if (!$("#talk").classList.contains("oncraft")) $("#talk").hidden = true;   /* 말 고르기 중이면 대화창은 그대로 */
    if ($("#craft .simwrap") && ((window.Sims && Sims.running()) || bmenu.showing)) return;
    const wk = bmenu.sim, host = h("div", { class: "simwrap" }), cr = $("#craft");
    cr.replaceChildren(host); cr.hidden = false;
    /* 만든 물건이 있으면 같은 화면 가운데에 결과 판. 닫으면 마을로 (건물 메뉴에서 시작했으면 그 메뉴로) */
    const showResult = (r, anywhere) => {
      const leave = () => { if (!bmenu) return craftOff(); bmenu.showing = false; bmenu.pick = null; bmenu.sim = null; craftOff();
        if (anywhere) closeMenu(); else { bmenu.result = r.fin ? null : r.text; renderTalk(); } renderAll(); refocus(); };
      if (r.fin && !r.rank) return leave();
      bmenu.showing = true; Sims.finish(host, r, leave);
    };
    Sims.run(host, wk, A.workLv(p, wk), (res) => {
      if (!bmenu) return;
      const anywhere = !!bmenu.anywhere;
      if (res && res.auto) {   /* 맡긴 일도 내 인물이 일터에서 한다 */
        bmenu.pick = null; bmenu.sim = null; closeMenu();
        stayGo(G.autoStay(W, pl, wk, (r) => { renderHotbar(true); renderHud(); if (r.text && !r.fin) toast(r.text); renderAll(); })); return;
      }
      if (wk.ws) {   /* 일 단계의 미니게임 판: 끝나면 다음 단계로 (그만두면 일을 접는다) */
        const r = res ? G.wsGameDone(W, res.scores, res.added) : G.wsCancel(W);
        renderHotbar(true); renderHud();
        if (r.done && r.text) return showResult(r, anywhere);   /* 일 전체가 끝났다 */
        bmenu.pick = null; bmenu.sim = null; closeMenu(); if (r.text && !r.fin) toast(r.text, "good"); renderAll(); return;   /* 다음 단계는 지도에서 */
      }
      if (res) { const r = G.finishWork(W, pl, wk.id, res.scores, null, null, null, res.added); renderHotbar(true); renderHud(); return showResult(r, anywhere); }
      bmenu.pick = null; bmenu.sim = null; craftOff();
      if (anywhere) { closeMenu(); return; }
      renderTalk(); renderHotbar(true); renderHud(); refocus();
    }, { client: wk.client ? A.workClient(W, p, wk) : null, vocab: wk.skill ? A.KNOW(wk.skill).vocab : null, me: p, cond: G.workCond(W, p, wk), shelf: G.mixShelf(W, wk), mixLook: (added) => G.mixLook(wk, added) });
    return;
  }
  const inv = pl.kind === "house" ? G.inviteAt(W, G.MAP.buildings[pl.b]) : null;
  const name = pl.kind === "inn" && p.home === pl.town ? "내 집" : inv ? `${W.npcs[inv.to].name}의 집` : pl.kind === "house" ? "주민의 집" : pl.name;
  const placeIcon = window.itemIcon({ tavern: "meal", forge: "axe", temple: "potion", guild: "sword", market: "old_coin", inn: "chair", fields: "wheat", camp: "spear", post: "spear", tower: "spell", station: "table", house: "chair" }[pl.kind] || "chair", 44);
  let opts;
  if (bmenu.pick === "board") {
    const list = (G.ext(W).board || {})[pl.town] || [];
    opts = [...list.map((m, i) => h("button", { class: "opt quest", type: "button", onclick: () => { toast(S.takeBoard(W, pl.town, i)); renderMenu(); renderQuests(); } }, h("b", null, S.missionTitle(W, m)), h("span", null, [m.why, m.reward ? `금화 ${m.reward}` : "보수 없음"].filter(Boolean).join(" · ")))),
      h("button", { class: "opt", type: "button", onclick: () => { const r = S.deliverToBoard(W); if (r.gold) sfx("coins"); toast(r.n ? `의뢰 ${r.n}건을 확인받았다. ${r.gold ? `보수는 금화 ${r.gold}닢이다.` : "금고가 비어 보수는 없었다."}` : "보고할 의뢰가 없다."); renderMenu(); } }, h("b", null, "의뢰 보고하기"), h("span", null, "끝낸 의뢰를 확인받고 보수를 받는다")),
      h("button", { class: "opt", type: "button", onclick: () => { bmenu.pick = null; renderMenu(); } }, h("b", null, "← 돌아가기"))];
    if (!list.length) opts.unshift(h("div", { class: "muted small" }, "오늘 게시판엔 남은 의뢰가 없다. 내일 아침 새로 붙는다."));
  } else if (bmenu.pick === "report") {
    const crimes = G.knownCrimes(W);
    opts = [...crimes.map((c) => h("button", { class: "opt", type: "button", onclick: () => { bmenu.result = G.reportCrime(W, c.e.id); bmenu.pick = null; renderMenu(); } }, h("b", null, c.e.text), h("span", null, `${W.date(c.e.day)} · ${S.sourceText(W, c.j)}${c.j.s === "told" || c.j.s === "paper" ? " (증거가 약하다)" : ""}`))),
      h("button", { class: "opt", type: "button", onclick: () => { bmenu.pick = null; renderMenu(); } }, h("b", null, "← 돌아가기"))];
    if (!crimes.length) opts.unshift(h("div", { class: "muted small" }, "신고할 만한 범죄를 알지 못한다."));
  } else {
    const verbs = G.buildingMenu(W, pl).filter((v) => !(pl.kind === "market" && /^(buy|sell|soldout):/.test(v.id)));   /* 시장 사고팔기는 '물건 보기' 수첩에서 (9-5) */
    opts = verbs.map((v, i) => h("button", { class: "opt", type: "button", title: v.hint || "", disabled: !v.ok, onclick: () => {
      if (/^(job|pioneer):/.test(v.id) && bmenu.confirm !== v.id) { bmenu.confirm = v.id; bmenu.result = `직업을 바꾼다: ${v.label}. 한 번 더 누르면 바뀐다.`; renderMenu(); return; }   /* 결과 글을 넘기려고 1을 누르다 직업이 바뀌던 것 */
      if (v.id === "debt:borrow" && bmenu.confirm !== v.id) { bmenu.confirm = v.id; bmenu.result = `${v.label}. 이자가 붙고, 네 계절 뒤에 갚는다. 한 번 더 누르면 빌린다.`; renderMenu(); return; }
      if (/^side:/.test(v.id) && bmenu.confirm !== v.id) { bmenu.confirm = v.id; bmenu.result = `${v.hint}. 한 번 더 누르면 정해진다.`; renderMenu(); return; }
      if (v.id === "t_learn" && /금화/.test(v.label) && bmenu.confirm !== v.id) { bmenu.confirm = v.id; bmenu.result = `${v.label}. 세 시간 걸린다. 한 번 더 누르면 시작한다.`; renderMenu(); return; }
      if (/^sleep:/.test(v.id) && (W.clock < 720 || apptToday()) && bmenu.confirm !== v.id) { bmenu.confirm = v.id; bmenu.result = `${apptToday() || "아직 낮이다."} 한 번 더 누르면 내일 아침까지 잔다.`; renderMenu(); return; }
      bmenu.confirm = null;
      if (v.id === "nap" || /^sleep:/.test(v.id)) { closeMenu(); lightsOut(() => { const r = G.doBuilding(W, pl, v.id, "stay"); if (r.slept) onNewDay(); else if (r.text) toast(r.text); renderAll(); }); return; }
      const r = G.doBuilding(W, pl, v.id, "stay");
      if (r.stay) { closeMenu(); renderAll(); stayGo(r.stay); return; }   /* 그 자리에 앉아 함께 보낸다 */
      if (r.make) { closeMenu(); renderAll(); makeGo(r.make); return; }   /* 손으로 만든다 */
      if (!bmenu) { renderAll(); return; }   /* 일하다 쓰러져 메뉴가 닫혔다 */
      if (r.board) { bmenu.pick = "board"; renderMenu(); return; }
      if (r.craft) { bmenu = null; renderTalk(); openWin("craft"); return; }
      if (r.win) { if (r.text) toast(r.text, "good"); if (r.win === "order") ord.town = pl.town; if (r.win === "design") edS = null; closeMenu(); openWin(r.win, r.arg); return; }   /* 재봉 가게 의뢰서 · 옷장 */
      if (r.report) { bmenu.pick = "report"; renderMenu(); return; }
      if (r.jobmake) { const J = A.JOBS[p.job]; jmDraft = G.jobDraft(W, J && J.creator === p.id ? p.job : null); closeMenu(); openWin("jobmake"); return; }
      if (r.site) { closeMenu(); if (r.text) toast(r.text); renderAll(); siteWalk(r.site); return; }   /* 공사장으로 */
      if (r.round) { closeMenu(); renderAll(); return; }   /* 일 시작: 메뉴를 닫고 화살표를 따라 걷는다. 자세한 것은 미션 창에 */
      if (r.sim) { if (r.text) line(r.text); bmenu.pick = "sim"; bmenu.sim = r.sim; bmenu.result = null; renderMenu(); return; }
      if (r.knock !== undefined) { closeMenu(); knockAt(G.MAP.buildings[r.knock]); return; }
      if (r.fight) { closeMenu(); renderAll(); return; } // 지도 위 싸움이 시작됐다 (말로 알리지 않는다)
      bmenu.result = r.fin ? null : r.text; renderMenu(); renderHotbar(true); renderHud();
    } }, h("b", null, i < 9 ? h("span", { class: "k" }, String(i + 1)) : null, v.label), h("span", { class: "oc" }, v.ok ? `${v.min ? `${v.min >= 60 ? Math.floor(v.min / 60) + "시간" + (v.min % 60 ? ` ${v.min % 60}분` : "") : v.min + "분"}` : ""}` : v.why || (/금화 (\d+)/.test(v.label) && W.player.gold < +/금화 (\d+)/.exec(v.label)[1] ? "금화가 모자란다" : "지금은 할 수 없다"))));
    // 이 건물 안(같은 층)에서 일하는 사람에게 말 걸기: 좁은 실내라 바로 앞 칸에 설 수 없어도 말을 걸 수 있게
    const inB = G.insideBuilding(W);
    if (inB && inB.id === pl.b) for (const { n, k } of G.visibleNPCs(W).filter((v) => v.k.inside && v.k.bd === inB.id))
      opts.push(h("button", { class: "opt", type: "button", onclick: () => { closeMenu(); openTalk(n.id); } }, h("b", null, `${n.name}에게 말 걸기`), h("span", null, G.activity(W, n))));
    opts.push(h("button", { class: "opt", type: "button", onclick: closeMenu }, h("b", null, "나가기")));
  }
  const sign = h("div", { class: "sign" }, placeIcon, h("b", null, name), h("small", null, pl.kind === "station" ? (G.recipes(W).some((c) => c.r.station === pl.station && !c.unknown) ? "재료를 모아 오면 만들 수 있다" : "배운 제작법이 없다") : pl.kind === "post" ? A.nationName(W, pl.side) : pl.town ? W.towns[pl.town].name : ""), h("button", { class: "tclose", type: "button", "aria-label": "나가기", onclick: closeMenu }, "×"));
  if (bmenu.result) talkBox(name, null, null, bmenu.result, false, opts, null, closeMenu);
  else { const box = $("#talk"); box.className = "talk menuonly"; fresh(box); box.replaceChildren(h("div", { class: "topts" }, sign, h("div", { class: "opts" }, opts))); }
}

// ------------------------------------------------------------ 알림
/* 알림. 휴대폰은 화면이 좁아 한 번에 하나씩: 나머지는 줄을 서서 앞의 것이 사라지면 뜬다 (한꺼번에 화면 가운데를 덮지 않게) */
const toastQ = [];
/** 휴대폰: 알림을 왼쪽 위 칸(시계·상태·미션) 바로 아래에 띄워 미션 칸을 가리지 않게 */
function placeToasts() {
  const box = $("#toasts"), tl = $(".tl"), game = $("#game");
  if (!box || !tl || !game || !matchMedia("(max-width: 760px) and (min-height: 501px)").matches) { if (game) game.style.removeProperty("--toast-top"); return; }
  const z = parseFloat(getComputedStyle(box).zoom) || 1, y = tl.getBoundingClientRect().bottom - game.getBoundingClientRect().top + 6;
  game.style.setProperty("--toast-top", `${Math.round(y / z)}px`);
}
addEventListener("resize", placeToasts);
addEventListener("orientationchange", () => setTimeout(() => { window.scrollTo(0, 0); placeToasts(); }, 250));   /* 휴대폰을 돌린 뒤 화면이 아래로 밀려 있지 않게 */
addEventListener("resize", () => { if (window.scrollY) window.scrollTo(0, 0); });
/** 한 줄 알림 띠: 제목 화면·수첩을 편 동안처럼 내 머리 위에 거품을 띄울 수 없을 때만 */
function line(text, tone) {
  if (!text) return;
  placeToasts();
  const box = $("#toasts"), narrow = matchMedia("(max-width: 760px) and (min-height: 501px)").matches;
  if ((box.lastChild && box.lastChild.textContent === text) || toastQ.some((q) => q[0] === text)) return;
  if (narrow && box.children.length) { toastQ.push([text, tone]); if (toastQ.length > 4) toastQ.shift(); return; }
  const t = h("div", { class: "toast" + (tone ? " " + tone : "") }, text);
  box.append(t);
  setTimeout(() => { t.remove(); const nx = toastQ.shift(); if (nx) line(nx[0], nx[1]); }, narrow ? 3400 : 4600);
  while (box.children.length > 4) box.firstChild.remove();
}

// ------------------------------------------------------------ 알림 (U4): 소식의 무게가 모양을 정한다 (docs/UI_U4_NOTICE.md)
/* 놀이 화면 가운데는 비워 둔다. 내 손끝의 결과는 머리 위 생각 거품, 얻은 물건은 칸으로 날아가는 아이콘,
   나에게 온 것은 봉투(열 때까지 남고 사흘 뒤 수첩 '소식 › 편지'로), 삶을 바꾸는 일만 화면을 어둡게 한다 */
function toast(text, tone) {
  if (!text) return;
  if (tone === "warn" || tone === "bad") Sound.play("no");
  if (playing() && W.ppos && !win && !titleOpen && !lifeOn && !letterOn) { if (!sayNear(text)) think(text, tone); } else line(text, tone);
}
let thinkT = 0;
/* 휴대폰은 큰 버튼에 동사가 떠 있으니, 튜토리얼('하기' 카드)을 마친 뒤엔 '…를 눌러요' 안내를 빼고 나머지만 보인다. PC는 그대로 */
const pressLess = (text) => (touchMode && W && tut().cards.act ? String(text).replace(/\s*[^.。]*‘[^’]+’[을를] 눌러요\.?/g, "").trim() : text);
function think(text, tone) {   /* 생각 거품: 내 머리 위 짧은 글. 길이만큼 조금 더 머문다 */
  text = pressLess(text); if (!text) return;
  const b = $("#think"); b.className = "think" + (tone === "warn" || tone === "bad" ? " warn" : ""); b.textContent = text; b.hidden = false;
  thinkT = Math.min(6, 1.8 + text.length * 0.07); placeThink(0);
}
function headAt(dy) {   /* 내 머리 위 dy(버퍼 픽셀) 자리의 화면 좌표 (#game 기준) */
  const [sx, sy] = view.toBuf(W.ppos.x, W.ppos.y), r = $("#world").getBoundingClientRect(), g = $("#game").getBoundingClientRect();
  return [r.left - g.left + sx * view.px, r.top - g.top + (sy - dy) * view.px];
}
function placeThink(dt) {
  const b = $("#think"); if (b.hidden) return; const busy = !!(Play.now && Play.now.X); b.style.visibility = busy ? "hidden" : ""; if (busy) return;   /* 손을 놀리는 동안은 머리 위에 눈금이 있다: 다 하고 나서 보인다 */
  thinkT -= dt; if (thinkT <= 0 || !playing() || !W.ppos) { b.hidden = true; return; }
  const [x, y] = headAt(Play.now ? 50 : 34); b.style.left = `${Math.round(x)}px`; b.style.top = `${Math.round(y)}px`;
}
let flyLast = {};
function flyIcon(id) {   /* 얻은 물건: 아이콘이 내 머리 위에서 단축바 칸(없으면 수첩)으로 날아가 들어가고, 그 칸이 한 번 반짝인다 */
  if (!playing() || !W.ppos || win || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const now = performance.now(); if (now - (flyLast[id] || 0) < 250) return; flyLast[id] = now;
  const i = G.ext(W).hot.indexOf(id), slot = i >= 0 ? $("#hotbar").children[i] : null, to = slot && slot.getClientRects().length ? slot : $("#bookBtn");
  if (!to || !to.getClientRects().length) return;
  const [x0, y0] = headAt(30), g = $("#game").getBoundingClientRect(), t = to.getBoundingClientRect(), dx = t.left - g.left + t.width / 2 - x0, dy = t.top - g.top + t.height / 2 - y0;
  const el = h("div", { class: "flyicon", style: `left:${x0}px;top:${y0}px` }, icon(id, 24)); $("#game").append(el);
  el.animate([{ transform: "translate(-50%,-50%)" }, { transform: `translate(calc(-50% + ${dx * 0.35}px), calc(-50% + ${dy * 0.35 - 50}px))`, offset: 0.4 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.8)` }], { duration: 620, easing: "ease-in" })
    .onfinish = () => { el.remove(); to.classList.remove("ping"); void to.offsetWidth; to.classList.add("ping"); };
}
function placeBand(name) {   /* 마을에 들어서면 위쪽에 이름이 잠깐 (글자가 떠오르지 않고 제자리에서 나타났다 사라진다) */
  const b = $("#placeband"); b.textContent = name; b.classList.remove("on"); void b.offsetWidth; b.classList.add("on"); b.onanimationend = () => b.classList.remove("on");   /* 창을 여닫을 때 다시 나오지 않게 */
}
/* 봉투: G.ext(W).mail에 남는다(저장된다). seal = red 답할 일·위험 / gold 미션·보상 / blue 도감·배움·공사 / green 반가운 일 */
function mailbox() { const e = G.ext(W); return e.mail || (e.mail = []); }
function post(m) {
  const box = mailbox(); m.id = (box.length ? box[box.length - 1].id : 0) + 1; m.d = W.day; m.read = !!m.read;
  const sp = !m.ep && !m.codex && /(?:^|[.!)…] )([^:.!()“”‘’]{1,24}): “([^”]*)”/.exec(m.t || "");   /* "이름: “말”"이 있으면 그 사람이 보낸 편지 */
  if (sp) { m.from = sp[1].trim(); const nm = m.from.split(" ").pop(), n = Object.values(W.npcs).find((x) => x.name === nm && x.alive); if (n) m.who = n.id; }
  box.push(m); while (box.length > 80) box.shift(); renderMail(); if (!m.read) { tipWant("mail"); Sound.play("letter", { v: 0.2 }); }
}
function liveMail() { return playing() ? mailbox().filter((m) => !m.read && W.day - m.d < 3 && (!m.ep || W.episodes.some((x) => x.id === m.ep))) : []; }
const SEAL_NAME = { red: "급한 소식", gold: "좋은 소식", blue: "알림", green: "반가운 소식" };
function letterTitle(m) { return m.codex ? `도감: ${(G.ITEMS[m.codex[0]] || {}).name || "새 물건"}${m.codex.length > 1 ? ` 외 ${m.codex.length - 1}개` : ""}` : m.title || (m.from ? `${m.from}에게서` : SEAL_NAME[m.seal] || "편지"); }
function renderMail() {
  const box = $("#mail"), list = playing() && !titleOpen ? liveMail() : [], sig = list.map((m) => m.id + (m.codex ? m.codex.length : "")).join();
  if (box.dataset.sig === sig) return; box.dataset.sig = sig;
  box.replaceChildren(...list.slice(-3).map((m) => h("button", { class: "env " + m.seal, type: "button", title: letterTitle(m), "aria-label": `편지: ${letterTitle(m)}`, onclick: () => openLetter(m) })),
    ...(list.length > 3 ? [h("span", { class: "more", "aria-hidden": "true" }, `+${list.length - 3}`)] : []));
}
function letterBody(m) {   /* 편지 한 장의 속 (봉투를 열었을 때와 수첩 '편지' 쪽이 같이 쓴다) */
  const ep = m.ep ? W.episodes.find((x) => x.id === m.ep) : null, who = m.who !== undefined && m.who !== null ? W.npcs[m.who] : null;
  const text = m.codex ? null : ep ? ep.text : m.t;
  return [h("div", { class: "lhead" }, who ? h("span", { class: "pface" }, portraitCanvas(who, 40)) : null,
      h("div", null, h("b", null, letterTitle(m)), h("div", { class: "faint" }, W.date(m.d)))),
    text ? h("p", { class: "ltext" }, text) : null,
    m.codex ? h("div", { class: "bgrid small" }, m.codex.map((id) => h("button", { class: "bslot", type: "button", title: G.ITEMS[id].name, onclick: () => { m.read = true; closeLetter(); openWin("codex", id); } }, icon(id, 24)))) : null];
}
function openLetter(m) {
  letterOn = m; path = []; keys.clear(); Sound.play("letter");
  const ep = m.ep ? W.episodes.find((x) => x.id === m.ep) : null;
  const done = (fn) => () => { m.read = true; closeLetter(); if (fn) fn(); };
  const goto = ep ? () => { epSel = ep.id; openWin("news"); } : m.go ? () => openWin(...m.go) : null;
  $("#letter").replaceChildren(h("div", { class: "letter" }, h("i", { class: "seal " + m.seal, "aria-hidden": "true" }), ...letterBody(m),
    ep ? h("div", { class: "choices" }, ep.choices.map((c) => h("button", { class: "wbtn", type: "button", title: c.hint || "", onclick: done(() => { const r = S.resolve(W, ep.id, c.id); if (r) toast(r); renderAll(); }) }, c.label))) : null,
    h("div", { class: "lfoot" }, goto ? h("button", { class: "linkbtn", type: "button", onclick: done(goto) }, "수첩에서 보기") : null,
      h("button", { class: "linkbtn", type: "button", onclick: () => closeLetter() }, "나중에 보기"),
      ep ? null : h("button", { class: "wbtn gold", type: "button", onclick: done() }, "닫기"))));
  $("#letter").hidden = false; const b = $("#letter .wbtn"); if (b) b.focus();
}
function closeLetter() { letterOn = null; $("#letter").hidden = true; renderMail(); refocus(); }
/* 삶을 바꾸는 일: 세상이 멈추고 화면이 어두워진다. 그 사람 얼굴 + 한 줄 + 날짜·곳 + 버튼 하나. 하루 둘까지(넘치면 빨간 봉투) */
const lifeQ = []; let lifeDay = -1, lifeN = 0;
function lifeCard(c) {
  if (W.day !== lifeDay) { lifeDay = W.day; lifeN = 0; }
  if (++lifeN > 2 && !c.ep) { post({ t: [c.title, c.sub].filter(Boolean).join(" "), seal: "red" }); return; }
  lifeQ.push(c); if (!lifeOn) nextLife();
}
function nextLife() {
  lifeOn = lifeQ.shift() || null; const box = $("#life");
  if (!lifeOn) { box.hidden = true; refocus(); return; }
  const c = lifeOn, n = c.who !== undefined && c.who !== null ? W.npcs[c.who] : W.player, ep = c.ep ? W.episodes.find((x) => x.id === c.ep) : null;
  const town = W.towns[W.player.town];
  const next = (fn) => () => { if (fn) fn(); nextLife(); renderAll(); };
  box.replaceChildren(h("div", { class: "lifecard" }, n ? h("div", { class: "pframe big" }, portraitCanvas(n, 112)) : null,
    h("h2", null, c.title), h("p", null, [c.sub, `${W.date(W.day)}${town ? ` · ${town.name}` : ""}`].filter(Boolean).join(" · ")),
    ep ? h("div", { class: "choices" }, ep.choices.map((x) => h("button", { class: "wbtn", type: "button", title: x.hint || "", onclick: next(() => { const r = S.resolve(W, ep.id, x.id); if (r) line(r); }) }, x.label)))
      : h("button", { class: "wbtn", type: "button", onclick: next() }, "확인")));
  box.hidden = false; const b = box.querySelector(".wbtn"); if (b) b.focus();
}
function lifeFromLog(text, tone) {   /* 엔진 기록 한 줄을 판으로: 첫 문장이 제목, 나머지가 아래 줄 */
  const m = /^(.+?[.!…])\s+(.+)$/.exec(text);
  lifeCard({ title: m ? m[1] : text, sub: m ? m[2] : "", good: tone === "good" });
}

/* 머리 위 말풍선 (U5, docs/UI_U5_TALK.md): 짧은 말은 그 사람 머리 위에. 그림은 render.js가 k.say·k.sayT로 그린다 */
function sayNear(text) {   /* "이름: “말”" 꼴이고 말이 짧고 그 사람이 가까이 보이면 머리 위로 띄운다 */
  const m = /^([^:“”]{1,30}): “([^”]{1,36})”$/.exec(text || ""); if (!m || !playing() || !W.ppos) return false;
  const nm = m[1].trim().split(" ").pop(), n = Object.values(W.npcs).find((x) => x.name === nm && x.alive), k = n && G.walkers.get(n.id);
  const bd = G.insideBuilding(W); if (!k || (k.inside ? !bd || k.bd !== bd.id : bd) || Math.hypot(k.x - W.ppos.x, k.y - W.ppos.y) > 8) return false;
  k.say = m[2]; k.sayT = Math.min(5, 2 + m[2].length * 0.08); return true;
}
const greeted = new Map(); let greetCd = 0;
function greetTick() {   /* 곁을 지나는 주민이 하루 한 번 인사한다. 사이가 나쁘면 하지 않는다 (규칙으로 고른다) */
  if (!playing() || busy() || !W.ppos || (G.fight && !G.fight.done) || (Play.now && Play.now.X) || --greetCd > 0) return;   /* 손을 쓰는 동안에는 말풍선이 게이지를 가린다 */
  const p = W.player, hr = 6 + W.clock / 60, wet = /비|눈|폭풍/.test((W.weather || {}).kind || "");
  for (const [id, k] of G.walkers) {
    const n = W.npcs[id]; if (!n || !n.alive || n === p || k.inside || A.asleep(W, n) || k.chase || k.come || k.fight || k.exit || k.flee > 0 || W.war.storm || k.sayT > 0 || greeted.get(id) === W.day || (G.ext(W).hi || {})[id] === W.day) continue;
    if (Math.hypot(k.x - W.ppos.x, k.y - W.ppos.y) > 2.2 || Math.random() > 0.35) continue;
    const t = A.opinion(n, p.id); greeted.set(id, W.day); if (t <= -20) continue;
    const pool = (W.towns[k.town] || {}).ruin ? ["무사했군요", "다시 지어야죠", t >= 20 ? "살아 있어서 다행이에요" : "다들 고생이 많아요"] : t >= 20 ? ["오늘도 나왔네요!", `${p.name} 씨, 안녕하세요!`] : [hr >= 28 ? "일찍 나왔네요" : hr >= 22 ? "밤길 조심해요" : hr < 11 ? "좋은 아침이에요" : hr < 17 ? "안녕하세요" : "좋은 저녁이에요", hr >= 22 ? "늦게까지 다니네요" : wet ? "날이 궂네요" : "날이 좋네요"];
    k.say = pool[Math.floor(Math.random() * pool.length)]; k.sayT = 2.5; greetCd = 4; return;
  }
}
// ------------------------------------------------------------ 초반 안내 (docs/UI_TUTORIAL.md): 해 보면서 익힌다
/* G.ext(W).tut = { cards: {walk: 날}, tips: {id: 날}, t0: 시작한 날, off: 안내 끄기, last: 마지막 쪽지(게임 분), season } */
function tut() { const e = G.ext(W); return e.tut || (e.tut = { cards: {}, tips: {}, t0: W.day }); }
const CARDS = touchMode ? [["walk", "조이스틱", "이동"], ["tool", "단축바", "도구 선택"], ["act", "큰 버튼", "상호작용"], ["book", "수첩 아이콘", "수첩"]]
  : mouseMode() ? [["walk", "우클릭", "이동"], ["act", "우클릭", "상호작용"], ["tool", "Space", "공격"], ["run", "Shift", "달리기"], ["book", "Tab", "수첩"]]
  : [["walk", "", "이동"], ["run", "Shift", "달리기"], ["act", "E", "상호작용"], ["tool", "Space", "공격"], ["book", "Tab", "수첩"]];
const cardDone = new Map();   /* 방금 해 본 카드: 줄을 긋고 잠깐 보여 준 뒤 지운다 */
function didCard(k) {
  if (!playing() || titleOpen) return; const t = tut(); if (t.cards[k]) return;
  t.cards[k] = W.day + 1; cardDone.set(k, performance.now()); renderCards(); setTimeout(renderCards, 1300);
}
/* 조작 안내 (PC): 한 장의 작은 판에 도트 글쇠와 한 단어. 걷기 글쇠는 실제 배치대로 묶어 보인다(↑ / ← ↓ →).
 * 해 본 줄은 초록 표시와 함께 옅어져 사라지고, 다 하면 판이 없어진다. 휴대폰은 카드 없이 큰 버튼 글자가 대신한다 */
function keycap(t, wide) { return h("span", { class: "kc" + (wide ? " wide" : "") }, t); }
function renderCards() {
  const box = $("#cards"); if (!box) return;
  const t = playing() && !titleOpen ? tut() : null, now = performance.now();
  const zone = $(".stickzone"); if (zone) zone.classList.toggle("teach", !!t && !t.off && !t.cards.walk);
  const list = t && !t.off ? CARDS.filter(([k]) => (!t.cards[k] && (k !== "run" || W.day <= t.t0)) || now - (cardDone.get(k) || 0) < 1200) : [];
  box.classList.toggle("ctl", !touchMode); box.hidden = !list.length;
  box.replaceChildren(...list.map(([k, keyz, verb]) => {
    const done = !!t.cards[k];
    if (touchMode) return h("div", { class: "tcard" + (done ? " done" : "") }, h("span", { class: "keys" }, h("kbd", null, keyz)), h("b", null, verb));   /* 태블릿: 예전 카드 */
    let keys;
    if (k === "walk" && !keyz) { const [u, l, d, r] = settings.keys === 1 ? ["W", "A", "S", "D"] : ["↑", "←", "↓", "→"];   /* 글쇠 배치 그대로 */
      keys = h("span", { class: "kcl" }, h("i"), keycap(u), h("i"), keycap(l), keycap(d), keycap(r)); }
    else keys = h("span", { class: "keys" }, keycap(keyz, keyz.length > 1));
    return h("div", { class: "crow" + (done ? " done" : "") }, keys, h("b", null, verb), done ? h("span", { class: "ok", "aria-label": "완료" }) : null);
  }));
}
let hintA = null;
function refreshHint() { hintA = !touchMode && playing() && !busy() && !titleOpen && !(G.fight && !G.fight.done) ? actionAt() : null; }
/* 마우스 오른쪽 클릭 그림 (9×12 도트): 오른쪽 단추만 색칠 */
let mouseIco = null;
function mouseIcon() {
  if (mouseIco) return mouseIco.cloneNode();
  const rows = ["..kkkkk..", ".kwwkLLk.", "kwwwkLLLk", "kwwwkLLLk", "kwwwkLLLk", "kkkkkkkkk", "kwwwwwwwk", "kwwwwwwwk", "kwwwwwwwk", "kwwwwwwwk", ".kwwwwwk.", "..kkkkk.."], P = { k: "#3a2416", L: "#d8783a", w: "#faf4e2" };
  const c = document.createElement("canvas"); c.width = 9; c.height = 12; const g = c.getContext("2d");
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P[ch]) { g.fillStyle = P[ch]; g.fillRect(x, y, 1, 1); } }));
  mouseIco = h("img", { class: "mico", src: c.toDataURL(), alt: "오른쪽 클릭" }); return mouseIco.cloneNode();
}
let hoverI = null, hoverKey = "", hoverT = 0;
function placeClickHint(dt) {   /* 마우스 방식: 가리킨 곳에 할 일이 있으면 그 위에 [오른쪽 클릭 그림] 동사 */
  let b = $("#clickhint");
  if (!b) { b = h("div", { id: "clickhint", class: "keyhint click", hidden: true }); $("#game").appendChild(b); }
  const fp = playing() && !touchMode && Play.now && Play.now.kind === "fish" && (G.ext(W).fishN || 0) < 3 ? { ready: "던지기", wait: Play.now.bite > 0 ? "당기기" : "", fight: "당기기" }[Play.now.ph] : "";   /* 처음 세 마리까지: 지금 누를 것을 찌(던지기 전에는 나) 위에 */
  if (fp && W.ppos) {
    if (b.dataset.t !== "f" + fp) { b.dataset.t = "f" + fp; b.replaceChildren(mouseMode() ? mouseIcon() : h("kbd", null, "E"), fp); }
    const q = Play.now.ph === "ready" ? W.ppos : Play.now.ph === "fight" && Play.now.f ? Play.now.f : Play.now, [sx, sy] = view.toBuf(q.x, q.y), r = $("#world").getBoundingClientRect(), g = $("#game").getBoundingClientRect();
    b.style.left = `${Math.round(r.left - g.left + sx * view.px)}px`; b.style.top = `${Math.round(r.top - g.top + (sy - (q === W.ppos ? 46 : 16)) * view.px)}px`; b.hidden = false; hoverI = null; view.hoverTile = null; return;
  }
  const on = mouseMode() && !touchMode && playing() && !Play.now && !busy() && !titleOpen && view.mouse && !aiming && !(G.fight && G.fight.intro > 0);
  if (!on) { if (!b.hidden) b.hidden = true; hoverI = null; view.hoverTile = null; return; }
  const [wx, wy] = view.toWorld(...view.mouse), tx = Math.floor(wx), ty = Math.floor(wy), hit = view.hover, key = `${tx},${ty},${hit && (hit.npc ?? (hit.animal && hit.animal.id) ?? (hit.building && hit.building.id))},${G.ext(W).sel}`;
  hoverT -= dt || 0;
  if (key !== hoverKey || hoverT <= 0) { hoverKey = key; hoverT = 0.2; try { hoverI = intentNear({ wx, wy, tx, ty, hit }); } catch (er) { hoverI = null; } }
  view.hoverTile = hoverI && hoverI.at && (hoverI.snap || (hit && hit.building)) ? [Math.floor(hoverI.at[0]), Math.floor(hoverI.at[1])] : null;   /* 한 칸짜리 대상은 칸 귀퉁이로 표시 */
  if (!hoverI || !hoverI.at) { if (!b.hidden) b.hidden = true; return; }
  if (b.dataset.t !== hoverI.label) { b.dataset.t = hoverI.label; b.replaceChildren(mouseIcon(), hoverI.label); }
  const [x, y, dy] = hoverI.at, [sx, sy] = view.toBuf(x, y), r = $("#world").getBoundingClientRect(), g = $("#game").getBoundingClientRect();
  b.style.left = `${Math.round(r.left - g.left + sx * view.px)}px`; b.style.top = `${Math.round(r.top - g.top + (sy - dy) * view.px)}px`; b.hidden = false;
}
function placeHint() {   /* 키 표시: 앞에 할 수 있는 일(사람·건물·짐승·다 자란 작물)이 있으면 그 위에 'E 동사' */
  const b = $("#keyhint");
  if (mouseMode() && !touchMode) { if (!b.hidden) b.hidden = true; return; }   /* 마우스 방식은 가리킨 곳 표시(placeClickHint)가 대신한다 */
  if (Play.now || !hintA || !hintA.at || !W || !W.ppos) { if (!b.hidden) b.hidden = true; return; }
  const txt = hintA.label; if (b.dataset.t !== txt) { b.dataset.t = txt; b.replaceChildren(h("kbd", null, mouseMode() ? "클릭" : "E"), txt); }
  const [x, y, dy] = hintA.at, [sx, sy] = view.toBuf(x, y), r = $("#world").getBoundingClientRect(), g = $("#game").getBoundingClientRect();
  b.style.left = `${Math.round(r.left - g.left + sx * view.px)}px`; b.style.top = `${Math.round(r.top - g.top + (sy - dy) * view.px)}px`; b.hidden = false;
}
/** 아래에 더 있는 목록: 바닥에 ▾ */
function moreMarks() {
  for (const el of $$(".talk .opts, .win .body, .win .page, .win .plist, .ttbox.sub > *, .bookpop")) el.classList.toggle("below", el.scrollHeight - el.clientHeight > 12 && el.scrollTop + el.clientHeight < el.scrollHeight - 12 && /auto|scroll/.test(getComputedStyle(el).overflowY));
}
let tellT = 0;
function hideTell() { tellT = 0; $("#tell").hidden = true; }
function tellLine(text) {   /* 약속 시간 알림: 화면 아래 한 줄로 9초. 미션이나 남의 말은 여기 띄우지 않는다 (사람이 와서 대화로 한다) */
  const b = $("#tell"); b.textContent = text; b.hidden = false; tellT = 9;
  post({ t: text, seal: "gold", read: true });
}
/* 처음 보는 일 쪽지: 처음 한 번, 한 단어 + 한 줄(해요체). 그림은 지금 있는 아이콘. 게임 한 시간에 하나까지 */
const TIPS = {
  book: ["수첩", "리본을 누르면 탭이 바뀌어요", "ui/book.png"], mail: ["편지", "봉투를 누르면 읽을 수 있어요", "ui/env_gold.png"],
  night: ["밤", "자정이 넘으면 기력이 줄어요", "ui/ic_moon.png"], hunger: ["허기", "음식을 들고 E를 눌러요", "ui/ic_fd.png"],
  energy: ["기력", "자거나 먹으면 회복돼요", "ui/ic_en.png"], fight: ["전투", "Space로 공격해요", "ui/ic_hp.png"],
  wanted: ["수배", "마을을 떠나 있으면 해제돼요", "ui/ic_arrow.png"], money: ["돈", "시장에 물건을 팔아 벌어요", "ui/ic_coin.png"],
  season: ["계절", "작물마다 자라는 계절이 달라요", "ui/ic_suncloud.png"], craft: ["제작", "재료가 다 모였어요 (K)", "ui/ic_scroll.png"],
};
const tipQ = [];
function tipWant(id) { if (!playing()) return; const t = tut(); if (t.off || t.tips[id] || tipQ.includes(id) || tipOn === id) return; tipQ.push(id); }
function tipCard(id, again) {   /* 쪽지 한 장. again: 수첩 '안내'에서 다시 볼 때 (세상을 멈추지 않는다) */
  const [title, line0, img] = TIPS[id], line = touchMode ? ({ hunger: "음식을 고르고 큰 버튼을 눌러요", fight: "큰 버튼으로 공격해요", craft: "재료가 다 모였어요" }[id] || line0) : mouseMode() ? ({ hunger: "음식을 들고 내 캐릭터를 우클릭해요", fight: "적을 우클릭해 공격해요" }[id] || line0) : line0;   /* 마우스 방식 글 */
  return h("div", { class: "tipcard" + (again ? " again" : "") }, h("i", { class: "seal gold", "aria-hidden": "true" }),
    h("span", { class: "tpic", style: `background-image:url(${img})`, "aria-hidden": "true" }), h("div", null, h("b", null, title), h("p", null, line)));
}
function showTip(id) {
  tipOn = id; const t = tut(); t.tips[id] = W.day + 1; t.last = G.absMin(W);
  const close = () => { if (tipOn !== id) return; tipOn = null; $("#tip").hidden = true; };
  setTimeout(close, 5500);   /* 쪽지는 세상을 멈추지 않고 잠시 뒤 스스로 접힌다 */
  $("#tip").replaceChildren(h("div", { class: "tipwrap", onclick: close }, tipCard(id), h("button", { class: "wbtn tipx", type: "button", "aria-label": "닫기" }, "×")));   /* 작은 쪽지: 아무 데나 누르면 닫힌다. 안내 끄기는 수첩 '안내' 장에 */
  $("#tip").hidden = false; const b = $("#tip .wbtn"); if (b) b.focus();
}
let tutN = 0;
function tutTick() {   /* 1초마다: 처음 일어난 일을 살피고, 밀린 쪽지를 한 장 꺼낸다 */
  if (!playing() || titleOpen) return; const p = W.player, e = G.ext(W), t = tut(), hr = 6 + W.clock / 60;
  if (t.off) return;
  if (hr >= 22 || hr < 4) tipWant("night");
  if ((p.hunger || 0) >= 2) tipWant("hunger");
  if (p.energy < 15) tipWant("energy");
  if (G.fight && !G.fight.done && !G.fight.hold) tipWant("fight");
  if (e.wanted.level > 0) tipWant("wanted");
  if (W.day > t.t0 && hr >= 8) tipWant("money");
  if (t.season && t.season !== W.season) tipWant("season"); t.season = W.season;
  if (++tutN % 5 === 0 && !t.tips.craft && G.recipes(W).some((c) => c.ok && !c.unknown && (!c.r.station || c.r.station === "home"))) tipWant("craft");
  if (Play.now) { if (tipOn) { delete t.tips[tipOn]; tipQ.unshift(tipOn); tipOn = null; $("#tip").hidden = true; } return; }   /* 일하는 동안에는 접어 두었다가 다시 꺼낸다 (게이지를 가린다) */
  if (tipQ[0] === "mail" && !mailbox().some((m) => !m.read)) { t.tips.mail = W.day + 1; tipQ.shift(); }   /* 스스로 읽었으면 봉투 안내는 필요 없다 */
  if (!tipQ.length || tipOn || lifeOn || letterOn || session || bmenu || epView || !t.cards.walk) return;   /* 걸어 보기 전에는 쪽지를 띄우지 않는다 */
  if (t.last !== undefined && G.absMin(W) - t.last < 60 && tipQ[0] !== "book" && tipQ[0] !== "fight") return;
  showTip(tipQ.shift());
}

// ------------------------------------------------------------ 창
/* 창은 수첩 한 권이다(U3). 책갈피 리본 여섯: 나 · 가방 · 소식(내가 알게 된 것) · 세계(세계 자체) · 지도 · 도감. 리본 안에서는 쪽 머리 탭으로 옮겨 다닌다.
   리본 색은 game/ui/ribbon0~5.png 순서. 도움말·저장·직업 고르기 같은 창은 리본 없이 같은 수첩에 뜬다 */
const GROUPS = {
  me: { title: "나", tabs: [["info", "정보", "C"], ["magic", "마법"], ["rel", "관계", "R"], ["missions", "미션", "Q"], ["inf", "영향력", "U"]] },
  bag: { title: "가방", tabs: [["bag", "가방", "I"], ["craft", "제작", "K"]] },
  news: { title: "소식", tabs: [["paperToday", "신문", "N"], ["story", "이야기", "J"], ["news", "대기 중인 요청"], ["mail", "편지"]] },
  world: { title: "세계", tabs: [["people", "인물", "P"], ["towns", "마을", "T"], ["dev", "발전"], ["nations", "나라"], ["chron", "연대기"]] },
  map: { title: "지도", tabs: [["map", "탄드렐 전도", "M"]] },
  codex: { title: "도감", tabs: [["codex", "도감", "B"]] },
};
function ribbons() {   /* 수첩 오른쪽 가장자리의 책갈피 리본. 지금 펼친 장의 리본이 더 길게 나온다 */
  const cur = groupOf(win), eps = W.episodes.filter((e) => !e.block).length, unread = W.papers.some((p) => p.unread);
  const first = { me: "info", bag: playing() ? "bag" : "craft", news: eps ? "news" : "paperToday", world: "people", map: "map", codex: "codex" };
  return h("nav", { class: "ribbons", "aria-label": "수첩 장" }, Object.keys(first).map((g, i) => h("button", { type: "button", class: "ribbon", style: `border-image-source:url(ui/ribbon${i}.png)`, "aria-current": String(cur === g), onclick: () => openWin(first[g]) },
    GROUPS[g].title, g === "news" && (eps || unread) ? h("span", { class: "dot", "aria-label": "새 소식" }) : null)));
}
const GROUP_OF = {};
for (const [g, d] of Object.entries(GROUPS)) for (const [id] of d.tabs) GROUP_OF[id] = g;
GROUP_OF.paper = "news"; GROUP_OF.paperList = "news";
const groupOf = (id) => (id ? GROUP_OF[id] || id : null);
function openWin(id, arg) {
  if (id === "paperToday" && !arg) arg = W.papers[W.papers.length - 1];
  if (session) { S.endTalk(W, session); session = null; } bmenu = null; if (!blockingEp()) { epView = null; $("#talk").hidden = true; }
  if (id === "codex" && arg) { codexSel = arg; codexCat = arg.startsWith("k:") ? (A.KNOW(arg.slice(2)).lost ? "magic" : "tech") : G.catOf(arg); }
  Sound.play(win ? "page" : "open");
  if (playing() && GROUP_OF[id]) { lastWin = id; didCard("book"); tipWant("book"); }
  win = id; winArg = arg; path = []; keys.clear(); if ((id === "paper" || id === "paperToday") && arg) arg.unread = false; renderWin(); renderMenubar();
}
function closeWin() { if (win) Sound.play("close"); win = null; devTown = null; $("#win").hidden = true; $("#game").classList.remove("winopen"); renderAll(); refocus(); }
function tabStrip() {
  const g = GROUPS[groupOf(win)];
  if (!g || g.tabs.length < 2) return null;
  const eps = W.episodes.filter((e) => !e.block).length;
  const cur = win === "paper" || win === "paperList" ? "paperToday" : win;
  return h("div", { class: "tabs", role: "tablist" }, g.tabs.map(([id, label, key]) => h("button", { type: "button", role: "tab", class: "tab", "aria-selected": String(cur === id), onclick: () => openWin(id) },
    label, id === "news" && eps ? h("span", { class: "badge" }, String(eps)) : null, key ? h("kbd", null, key) : null)));
}
function renderWin() {
  const box = $("#win");
  if (!win) { box.hidden = true; return; }
  if (win === "jobmake" && window.Sims && Sims.running() && $("#win .simwrap")) return; // 시험 중에는 다시 그리지 않는다
  const titles = { market: "시장", order: "재봉 가게", closet: "옷장", design: "도안 판", tjob: "재봉 의뢰", jobmake: "직업 만들기", codex: "도감", map: "탄드렐 전도", help: "안내", born: "", test: "테스트 단계", jobpick: "직업 선택" };
  const fn = { market: winMarket, dev: winDev, order: winOrder, closet: winCloset, design: winDesign, tjob: winTailorJob, jobpick: winJobPick, codex: winCodex, test: winTest, info: winInfo, magic: winMagic, bag: winBag, craft: winCraft, map: winMap, rel: winRel, news: winNews, mail: winMail, story: winStory, paperList: winPaper, paper: winPaper, paperToday: winPaper, missions: winMissions, inf: winInfluence, people: winPeople, towns: winTowns, nations: winNations, chron: winChron, help: winHelp, born: winBorn, jobmake: winJobMake }[win];
  const g = GROUPS[groupOf(win)];
  box.hidden = false;
  const scroll = box.querySelector(".body") && box.dataset.win === win ? box.querySelector(".body").scrollTop : 0;
  box.dataset.win = win;
  $("#game").classList.add("winopen");
  const content = fn(), two = content && content[0] && content[0].classList && content[0].classList.contains("spread");
  box.classList.toggle("spreadwin", !!two);
  box.replaceChildren(...(g ? [ribbons()] : []), h("div", { class: "title" }, h("span", null, g ? g.title : titles[win]), h("button", { class: "x", type: "button", onclick: closeWin, "aria-label": "닫기" }, "✕ 닫기")), ...[tabStrip()].filter(Boolean), h("div", { class: "body" + (win === "map" ? " mapwin" : "") + (win === "born" ? " born" : "") }, content));
  box.querySelector(".body").scrollTop = scroll;
  if (win === "map") requestAnimationFrame(drawFullMap);
}
/** 펼친 두 쪽(U3, docs/UI_U3_PAGES.md): 왼쪽 쪽은 고르는 곳, 오른쪽 쪽은 고른 것의 자세한 쪽. 가운데에 고리 줄 */
/* ---- 재봉 가게 (docs/TAILOR.md): 의뢰서와 옷장 */
const ORD_COLS = ["#f4f0e6", "#c04a4a", "#6f8f33", "#4a6aa8", "#e0c060", "#6a4a8a", "#7a5230", "#3a3a42"];
let ord = { base: "shirt", pat: "flower", c1: 3, c2: 0, town: null, wool: false };
/** 도안을 입힌 나 (그림만, 저장하지 않는다) */
function personIn(designs, dir, scale) {
  const p = W.player, lk = { ...(p.look || {}), dz: { ...((p.look || {}).dz || {}) } };
  for (const d of designs) { lk.dz[d.slot] = d.id; lk[d.slot] = d.base; }
  const c = window.drawPerson({ ...p, look: lk }, dir, scale, true); c.classList.add("pv"); return c;
}
function patSwatch(pat, c1, c2) {   /* 무늬 칸: 12×12 판에 무늬를 그대로 */
  const c = document.createElement("canvas"); c.width = c.height = 12; const x = c.getContext("2d");
  const g = G.makeDesign(W, { base: "shirt", pat, c1, c2, seed: 1 }, false), cols = [c1, c2, "#e0c060"];
  for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { x.fillStyle = cols[+g.f[j * g.fw + i]] || c1; x.fillRect(i, j, 1, 1); }
  c.className = "patsw"; return c;
}
function winOrder() {
  const t = G.tailorOf(W, ord.town), P = G.PATTERNS, B = G.DESIGN_BASE_NAME;
  const pick = (k, v) => () => { ord[k] = v; renderWin(); };
  const left = [pghead("의뢰서"),
    h("div", { class: "ordrow" }, h("b", null, "틀"), h("div", { class: "chips" }, Object.keys(B).map((k) => h("button", { type: "button", class: "chip" + (ord.base === k ? " on" : ""), "aria-pressed": String(ord.base === k), onclick: pick("base", k) }, B[k])))),
    h("div", { class: "ordrow" }, h("b", null, "무늬"), h("div", { class: "pats" }, Object.keys(P).map((k) => h("button", { type: "button", class: "pat" + (ord.pat === k ? " on" : ""), "aria-pressed": String(ord.pat === k), onclick: pick("pat", k) }, patSwatch(k, ORD_COLS[ord.c1], ORD_COLS[ord.c2]), h("span", null, P[k]))))),
    ...[["c1", "바탕 색"], ["c2", "무늬 색"]].map(([k, lab]) => h("div", { class: "ordrow" }, h("b", null, lab), h("div", { class: "sws" }, ORD_COLS.map((c, i) => h("button", { type: "button", class: "sw" + (ord[k] === i ? " on" : ""), style: `background:${c}`, "aria-label": `${lab} ${i + 1}`, onclick: pick(k, i) })))))];
  left.push(h("div", { class: "ordrow" }, h("b", null, "감"), h("div", { class: "chips" }, [[false, "천"], [true, "털실 2"]].map(([v, lab]) => h("button", { type: "button", class: "chip" + (ord.wool === v ? " on" : ""), "aria-pressed": String(ord.wool === v), onclick: pick("wool", v) }, lab)))));   /* 털옷은 겨울 추위를 막는다 (docs/RANCH.md 7-1) */
  const spec = { base: ord.base, pat: ord.pat, c1: ORD_COLS[ord.c1], c2: ORD_COLS[ord.c2], wool: ord.wool };
  const pv = G.makeDesign(W, { ...spec, seed: t ? t.id : 1 }, false);
  const price = t ? G.tailorPrice(t) : 0;
  const right = [pghead("입혀 보기"),
    h("div", { class: "ordpv" }, personIn([pv], "down", 4), personIn([pv], "up", 4)),
    h("div", { class: "ordinfo" }, h("b", null, pv.name), t ? h("span", null, `${t.name} · 실력 ${"★".repeat(G.tailorStars(t))}${"☆".repeat(3 - G.tailorStars(t))}`) : null, h("span", null, `금화 ${price} · 이틀`)),
    h("div", { class: "mgbtns" }, h("button", { class: "wbtn", type: "button", onclick: closeWin }, "그만두기"),
      h("button", { class: "wbtn gold", type: "button", disabled: !t || W.player.gold < price || (ord.wool && !((G.ext(W).inv || {}).yarn >= 2)), onclick: () => { const r = G.orderOutfit(W, ord.town, spec); toast(r.text, r.ok ? "good" : undefined); if (r.ok) { closeWin(); renderHud(); } } }, "주문하기"))];
  return [spread(left, right, "tailorwin")];
}
function winCloset() {
  const ds = G.myDesigns(W), lk = W.player.look || {}, worn = lk.dz || {};
  const card = (d) => { const on = worn[d.slot] === d.id;
    return h("div", { class: "dcard" + (on ? " on" : "") }, personIn([d], "down", 2), h("b", null, d.name), h("span", { class: "small muted" }, d.by),
      h("button", { class: "wbtn" + (on ? "" : " gold"), type: "button", onclick: () => { if (on) G.takeOffDesign(W, d.slot); else G.wearDesign(W, d.id); renderWin(); renderHud(); } }, on ? "벗기" : "입기")); };
  const left = [pghead("옷장"), ds.length ? h("div", { class: "dgrid" }, ds.map(card)) : h("p", { class: "faint" }, "맞춘 옷이 없어요. 재봉 가게에서 주문해요.")];
  const right = [pghead("거울"), h("div", { class: "ordpv" }, personIn([], "down", 4), personIn([], "up", 4))];
  return [spread(left, right, "tailorwin")];
}
/* ---- 도안 판 (docs/TAILOR.md 4): 재봉사만. 실제 옷 크기 판에 한 점씩, 칠한 색 위에 틀의 그림자가 얹힌다 */
const SYM32 = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ", TONE32 = [-0.42, -0.2, 0, 0.14];
const shadeHex = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)); return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""); };
function bandOf(R) {   /* art/person32.js partBand와 같은 셈: 칠하는 칸이 가장 많이 이어진 줄 묶음 */
  const n = (r) => (r.match(/[0-3]/g) || []).length; let best = null, cur = null;
  R.forEach((r, y) => { const k = n(r); if (k) { if (!cur) cur = { y0: y, y1: y, s: 0 }; cur.y1 = y; cur.s += k; } else if (cur) { if (!best || cur.s > best.s) best = cur; cur = null; } });
  if (cur && (!best || cur.s > best.s)) best = cur; if (!best) return null;
  let x0 = 99, x1 = -1; for (let y = best.y0; y <= best.y1; y++) for (let x = 0; x < R[y].length; x++) { const c = R[y][x]; if (c >= "0" && c <= "3") { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }
  return [x0, best.y0, x1 - x0 + 1, best.y1 - best.y0 + 1];
}
let edS = null;   /* { d, side, tool, sym, ci, undo, oid } */
function edStart(d, oid) { edS = { d: { ...d }, side: "f", tool: "pen", sym: true, ci: 11, undo: [], oid: oid || null }; }
function edView() { const S = edS, pt = window.PARTS32 && window.PARTS32[S.d.base] && window.PARTS32[S.d.base].views[S.side === "f" ? "down" : "up"]; if (!pt) return null; return { pt, bb: bandOf(pt.rows), gw: S.d[S.side + "w"], gh: S.d[S.side + "h"] }; }
function edCell(V, rx, ry) {   /* 판 칸 (rx, ry) → 도안 칸 번호, 칠할 수 없으면 -1 */
  const ch = (V.pt.rows[ry] || "")[rx]; if (!(ch >= "0" && ch <= "3")) return -1;
  const [bx, by, bw, bh] = V.bb; if (ry < by || ry >= by + bh || rx < bx || rx >= bx + bw) return -1;
  const gx = Math.round((bw > 1 ? (rx - bx) / (bw - 1) : 0) * (V.gw - 1)), gy = Math.round((bh > 1 ? (ry - by) / (bh - 1) : 0) * (V.gh - 1));
  return gy * V.gw + gx;
}
function edDraw(cv) {
  const S = edS, V = edView(); if (!V) return; const [bx, by, bw, bh] = V.bb, cs = Math.max(12, Math.min(26, Math.floor(Math.min(400 / (bw + 2), 330 / (bh + 2))))), X0 = bx - 1, Y0 = by - 1, W = bw + 2, H = bh + 2, g = S.d[S.side];
  cv.width = W * cs; cv.height = H * cs; const x = cv.getContext("2d");
  x.fillStyle = "#e9dcbd"; x.fillRect(0, 0, cv.width, cv.height);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const rx = X0 + i, ry = Y0 + j, ch = (V.pt.rows[ry] || "")[rx]; if (!ch || ch === ".") continue;
    const k = edCell(V, rx, ry); let col;
    if (k >= 0) { const c = g[k]; col = shadeHex(c === "." ? "#f4f0e6" : S.d.cols[parseInt(c, 36)], TONE32[+ch]); }
    else if (ch >= "0" && ch <= "3") col = shadeHex("#d8d0c0", TONE32[+ch]); else col = V.pt.pal[SYM32.indexOf(ch)] || "#26180f";
    x.fillStyle = col; x.fillRect(i * cs, j * cs, cs, cs);
    if (k >= 0) { x.strokeStyle = "rgba(58,36,22,0.18)"; x.strokeRect(i * cs + 0.5, j * cs + 0.5, cs - 1, cs - 1); }
  }
  cv._map = { X0, Y0, cs, V };
}
function edApply(cv, ev) {
  const S = edS, m = cv._map; if (!m) return; const r = cv.getBoundingClientRect(), sx = cv.width / r.width;
  const rx = m.X0 + Math.floor(((ev.clientX - r.left) * sx) / m.cs), ry = m.Y0 + Math.floor(((ev.clientY - r.top) * sx) / m.cs), k = edCell(m.V, rx, ry); if (k < 0) return;
  const gw = m.V.gw, gh = m.V.gh, arr = [...S.d[S.side]], put = (i, c) => { arr[i] = c; if (S.sym) { const gx = i % gw, gy = Math.floor(i / gw); arr[gy * gw + (gw - 1 - gx)] = c; } };
  const ink = S.tool === "erase" ? "." : S.ci.toString(36);
  if (S.tool === "pick") { const c = arr[k]; S.ci = c === "." ? 0 : parseInt(c, 36); S.tool = "pen"; renderWin(); return; }
  if (S.tool === "fill") { const from = arr[k]; if (from === ink) return; const st = [k], seen = new Set(); while (st.length) { const i = st.pop(); if (seen.has(i) || arr[i] !== from) continue; seen.add(i); put(i, ink); const gx = i % gw, gy = Math.floor(i / gw); if (gx > 0) st.push(i - 1); if (gx < gw - 1) st.push(i + 1); if (gy > 0) st.push(i - gw); if (gy < gh - 1) st.push(i + gw); } }
  else put(k, ink);
  S.d[S.side] = arr.join(""); edDraw(cv);
}
function edPreview() { const d = G.setPreview(edS.d); return h("div", { class: "ordpv" }, personIn([d], "down", 4), personIn([d], "up", 4)); }
function winDesign() {
  if (!G.isTailor(W)) return [h("p", { class: "faint" }, "도안 판은 재봉사만 열 수 있어요.")];
  if (!edS) {   /* 새 도안: 기본 틀 고르기 · 내 도안 고치기 */
    const mine = G.designsOf(W).filter((d) => d.mine);
    const left = [pghead("기본 틀"), h("div", { class: "dgrid" }, Object.keys(G.DESIGN_SIZE).map((b) => { const d = G.blankDesign(b);
      return h("button", { type: "button", class: "dcard", onclick: () => { edStart(d); renderWin(); } }, personIn([G.setPreview(d)], "down", 2), h("b", null, G.DESIGN_BASE_NAME[b])); }))];
    const right = [pghead("내 도안"), mine.length ? h("div", { class: "dgrid" }, mine.map((d) => h("button", { type: "button", class: "dcard", onclick: () => { edStart(d); renderWin(); } }, personIn([d], "down", 2), h("b", null, d.name)))) : h("p", { class: "faint" }, "아직 만든 도안이 없어요.")];
    return [spread(left, right, "tailorwin")];
  }
  const S = edS, o = S.oid ? G.tjobOf(W).orders.find((x) => x.id === S.oid) : null;
  const cv = document.createElement("canvas"); cv.className = "edcv"; edDraw(cv);
  let down = false;
  cv.addEventListener("pointerdown", (ev) => { ev.preventDefault(); down = true; try { cv.setPointerCapture(ev.pointerId); } catch (e) {} S.undo.push({ f: S.d.f, b: S.d.b }); if (S.undo.length > 40) S.undo.shift(); edApply(cv, ev); });
  cv.addEventListener("pointermove", (ev) => { if (down && (S.tool === "pen" || S.tool === "erase")) edApply(cv, ev); });
  const up = () => { if (!down) return; down = false; const pv = $("#win .tailorwin .ordpv"); if (pv) pv.replaceWith(edPreview()); const sh = $("#win .edshare"); if (sh && o) sh.textContent = `지금 ${Math.round(G.colorShare(S.d, o.ci) * 100)}%`; };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  const TOOLS = [["pen", "펜"], ["erase", "지우개"], ["fill", "채우기"], ["pick", "스포이트"]];
  const left = [pghead(`도안 · ${G.DESIGN_BASE_NAME[S.d.base]}`),
    o ? h("div", { class: "edorder" }, h("b", null, o.what), h("span", null, G.orderText(o)), h("span", { class: "edshare" }, `지금 ${Math.round(G.colorShare(S.d, o.ci) * 100)}%`)) : null,
    h("div", { class: "chips" }, [["f", "앞"], ["b", "뒤"]].map(([k, l]) => h("button", { type: "button", class: "chip" + (S.side === k ? " on" : ""), onclick: () => { S.side = k; renderWin(); } }, l))),
    h("div", { class: "edwrap" }, cv),
    h("div", { class: "edtools" }, ...TOOLS.map(([k, l]) => h("button", { type: "button", class: "chip" + (S.tool === k ? " on" : ""), onclick: () => { S.tool = k; renderWin(); } }, l)),
      h("button", { type: "button", class: "chip" + (S.sym ? " on" : ""), "aria-pressed": String(S.sym), onclick: () => { S.sym = !S.sym; renderWin(); } }, "대칭"),
      h("button", { type: "button", class: "chip", disabled: !S.undo.length, onclick: () => { const u = S.undo.pop(); if (u) { S.d.f = u.f; S.d.b = u.b; renderWin(); } } }, "되돌리기"))];
  const right = [pghead("입혀 보기"), edPreview(),
    h("div", { class: "sws edpal" }, S.d.cols.map((c, i) => h("button", { type: "button", class: "sw" + (S.ci === i ? " on" : ""), style: `background:${c}`, "aria-label": `색 ${i + 1}`, onclick: () => { S.ci = i; if (S.tool === "erase" || S.tool === "pick") S.tool = "pen"; renderWin(); } }))),
    h("div", { class: "ordrow" }, h("b", null, "이름"), h("input", { class: "field", maxlength: 12, value: S.d.name || "", placeholder: G.DESIGN_BASE_NAME[S.d.base], oninput: (e) => { S.d.name = e.target.value; } })),
    h("div", { class: "mgbtns" }, h("button", { class: "wbtn", type: "button", onclick: () => { edS = null; renderWin(); } }, "닫기"),
      h("button", { class: "wbtn gold", type: "button", onclick: () => { const nd = G.saveDesign(W, S.d); if (!nd) return; S.d = { ...nd };
        if (S.oid) { const r = G.fillOrder(W, S.oid, nd.id); toast(r.text, r.ok ? "good" : undefined); if (r.ok) { edS = null; openWin("tjob"); renderHud(); return; } }
        else toast("도안을 저장했어요.", "good"); renderWin(); } }, o ? "완성하기" : "저장"))];
  return [spread(left, right, "tailorwin")];
}
/* ---- 재봉사 일: 왼쪽 주문 쪽지, 오른쪽 진열대 (걸이 여섯) */
function winTailorJob() {
  const T = G.tjobOf(W), orders = G.tailorOrders(W), mine = G.designsOf(W).filter((d) => d.mine);
  const left = [pghead("주문서"), orders.length ? h("div", { class: "tjorders" }, orders.map((o) => h("div", { class: "tjorder" },
      h("b", null, o.what), h("span", { class: "small muted" }, (W.npcs[o.who] || {}).name || ""), h("span", { class: "tjcond" }, G.orderText(o)), h("span", { class: "tjpay" }, `${o.pay}닢`),
      h("button", { class: "wbtn gold", type: "button", onclick: () => { edStart(G.blankDesign(o.base), o.id); openWin("design"); } }, "그리기")))) : h("p", { class: "faint" }, "오늘 들어온 주문을 모두 처리했어요."),
    h("p", { class: "small muted" }, `총수입 ${T.earned}닢`)];
  const hung = T.shelf.map((id) => G.designOf(id)).filter(Boolean), rest = mine.filter((d) => !T.shelf.includes(d.id));
  const right = [pghead(`진열대 · ${G.racksOf(W, W.player.town)}`), h("div", { class: "dgrid" + (G.racksOf(W, W.player.town) > 6 ? " many" : "") }, ...hung.map((d) => h("div", { class: "dcard" }, personIn([d], "down", 2), h("b", null, d.name), h("span", { class: "small muted" }, `착용 ${G.wearers(W, d.id)}명`),
      h("button", { class: "wbtn", type: "button", onclick: () => { G.unhangDesign(W, d.id); renderWin(); } }, "진열 해제"))),
    ...Array.from({ length: Math.max(0, G.racksOf(W, W.player.town) - hung.length) }, () => h("div", { class: "dcard empty" }, h("span", { class: "small muted" }, "빈자리")))),
    rest.length && hung.length < G.racksOf(W, W.player.town) ? h("div", { class: "tjrest" }, h("span", { class: "small" }, "진열할 수 있는 도안"), ...rest.map((d) => h("button", { type: "button", class: "chip", onclick: () => { G.hangDesign(W, d.id); renderWin(); } }, d.name))) : null];
  return [spread(left, right, "tailorwin")];
}
/* ---- 마을 발전 (docs/TOWN_GROWTH.md): 공사 표지판 · 발전표 */
let devTown = null;
function devBar(cur, max, col) { return h("span", { class: "devbar" }, h("span", { style: `width:${Math.round(Math.min(1, max ? cur / max : 0) * 100)}%;background:${col}` })); }
function winDev() {
  const town = devTown || W.player.town, d = G.devOf(W, town), p = d.proj, F = G.DEV_FAC, tw = W.towns[town] || {};
  const left = [];   /* 제목 없이: 이 마을의 지금 공사 (수첩 '세계' 장의 '발전' 탭) */
  if (p) {
    left.push(h("div", { class: "devrow" }, window.drawDevIcon(p.fac, p.to, 72), h("div", { class: "devinfo" }, h("b", { class: "devname" }, `${tw.name} · ${G.devName(p)}`),
      h("div", { class: "devline" }, h("b", null, "모금액"), devBar(p.fund, p.need, p.started ? "#4f7a3a" : "#c99a3a"), h("span", null, p.started ? "모금 완료" : `${Math.floor(p.fund)} / ${p.need}닢`)),
      h("div", { class: "devline" }, h("b", null, "공사"), devBar(p.got, p.work, "#6a8ac0"), h("span", null, p.started ? `${Math.floor(p.got / p.work * 100)}%` : "모금 후 시작")))));
    { const nm = (id) => (W.npcs[id] ? W.npcs[id].name : ""), top = (o, k) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, k).map(([id]) => nm(id)).filter(Boolean).join(" · "), crew = p.started ? G.siteCrew(W, town).map(nm).filter(Boolean).join(" · ") : "", gave = top(p.by, 3);
      left.push(h("div", { class: "devline" }, h("b", null, p.started ? "일꾼" : "기부자"), h("span", null, (p.started ? crew : gave) || "없음"), null)); }
    left.push(h("div", { class: "mgbtns" },
      p.started ? null : h("button", { class: "wbtn", type: "button", disabled: W.player.gold < 1, onclick: () => { const r = G.devDonate(W, town, 10); toast(r.text, r.ok ? "good" : undefined); renderWin(); renderHud(); } }, "기부 (10닢)"),
      p.started ? h("button", { class: "wbtn gold", type: "button", disabled: G.townAt(W.ppos.x, W.ppos.y) !== town, onclick: () => { closeWin(); siteWalk("dev:" + town); } }, "공사장으로 가기") : null));
  } else left.push(h("p", { class: "faint" }, "모든 시설이 완공됐어요."));
  const right = [h("div", { class: "devgrid" }, ...Object.keys(F).map((f) => h("div", { class: "devfac" + (f === "bridge" && !(G.MAP.creeks || {})[town] ? " none" : "") }, h("b", null, F[f].name, f === "bridge" && !(G.MAP.creeks || {})[town] ? h("small", null, " 냇물 없음") : null),
    ...[1, 2, 3].map((s) => h("div", { class: "devcell" + (d.lv[f] === s ? " on" : d.lv[f] > s ? " past" : " next"), title: F[f].st[s - 1] + (F[f].use[s - 1] ? " · " + F[f].use[s - 1] : "") }, window.drawDevIcon(f, s, 60), h("span", null, F[f].st[s - 1]), F[f].use[s - 1] ? h("small", null, F[f].use[s - 1]) : null)))))];
  return [spread(left, right, "devwin")];
}
function spread(left, right, cls) { return h("div", { class: "spread" + (cls ? " " + cls : "") }, h("section", { class: "page l" }, left), h("span", { class: "gutter", "aria-hidden": "true" }), h("section", { class: "page r" }, right)); }
const pghead = (text, extra) => h("div", { class: "pghead" + (String(text).length > 14 ? " long" : "") }, h("span", null, text), extra || null);   /* 긴 제목은 본문 크기로 */
/** 나와의 사이를 말 한마디로. 숫자·하트·막대로 보이지 않는다(수치를 올리는 공략 놀이가 되므로).
   내 마음은 플레이어가 정하는 것이라 적지 않고, 가족·연인 같은 꼬리표나 상대가 나를 대하는 모습만 적는다 */
function relWord(p, n) {
  const tag = S.relTag(p, n); if (tag) return tag;
  const t = A.opinion(n, p.id); if (Math.abs(t) < 15 && Math.abs(A.opinion(p, n.id)) < 8) return "모르는 사이";
  return t >= 50 ? "친한 사이" : t >= 20 ? "가까운 사이" : t > -20 ? "아는 사이" : t > -50 ? "서먹한 사이" : "적대적인 사이";
}
/** 쪽 탭(나무 탭 줄): items = [[값, 글, 아이콘 id?]] */
function ptabs(items, cur, pick) {
  return h("div", { class: "ptabs", role: "tablist" }, items.map(([v, l, ic]) => h("button", { type: "button", role: "tab", class: "ptab", "aria-selected": String(cur === v), title: l, onclick: () => pick(v) }, ic ? icon(ic, 20) : null, h("span", null, l))));
}
/** 자세히 쪽 머리: 둥근 판 큰 아이콘 + 이름 + 한 줄 */
function bigItem(id, name, sub) {
  return [h("div", { class: "bbig" }, id ? icon(id, 64) : h("span", { class: "bglyph" }, name.slice(0, 1))), h("div", { class: "bname" }, name), sub ? h("div", { class: "bsub" }, sub) : null];
}
/** 재료 줄: 아이콘 이름 ······ 가진 수 / 필요한 수 */
function needRows(needs) {
  return h("div", { class: "needrows" }, needs.map(([id, n]) => { const have = G.haveN(W, id), it = G.ITEMS[id];
    return h("div", { class: "needrow" + (have >= n ? " ok" : "") }, icon(id, 24), h("span", { class: "nm" }, it ? it.name : id), h("span", { class: "lead" }), h("b", null, `${Math.min(have, n)} / ${n}`)); }));
}
/** 얼굴 버튼: 누르면 세계 › 인물의 그 사람 */
function faceBtn(n, label, size) {
  return h("button", { class: "facebtn", type: "button", title: n.name, onclick: () => { bioId = n.id; openWin("people"); } }, h("span", { class: "pface" }, portraitCanvas(n, size || 36)), h("span", { class: "fl" }, label || n.name));
}
/** 고르기 줄 (왼쪽 쪽 목록 한 줄) */
function pickRow(sel, onpick, kids, cls) {
  return h("div", { class: "prow" + (sel ? " sel" : "") + (cls ? " " + cls : ""), role: "button", tabindex: 0, onclick: onpick, onkeydown: (e) => { if (e.key === "Enter") onpick(); } }, ...kids);
}
/** 이웃들의 호감을 말로 */
function tg2word(v) { return v >= 40 ? "매우 좋음" : v >= 15 ? "좋음" : v > -15 ? "보통" : "나쁨"; }
function craftCatOf(r) { return r.build ? "build" : G.ITEMS[r.out] && (G.ITEMS[r.out].food || G.ITEMS[r.out].heal) ? "food" : "tool"; }
function winInfo() {   /* 왼쪽 쪽: 신분증(얼굴·이름·칭호·겨레·나이·사는 곳·돈·명성) + 가족 얼굴, 오른쪽 쪽: 솜씨(성격·직업 기술·마법·아는 것) */
  if (!playing()) return [h("p", null, "캐릭터가 없다.")];
  const p = W.player, e = G.ext(W), fam = S.familyList(W, p);
  const icI = (k) => h("i", { class: "ic", style: `background-image:url(ui/ic_${k}.png)` });
  const left = [pghead("나"),
    h("div", { class: "idcard" }, h("div", { class: "pframe" }, portraitCanvas(p, 96)),
      h("div", { class: "idtext" }, h("div", { class: "idname" }, p.name), p.title ? h("div", { class: "bioline gold" }, p.title) : null, h("div", { class: "bioline gold" }, W.jobName(p) + (p.side && A.JOBS[p.side] ? ` · 부업 ${A.JOBS[p.side].name}` : "")),
        h("div", { class: "bioline" }, `${A.RACES[p.race].name} · ${A.age(p)}세 · ${p.home ? `${W.towns[p.home].name} 거주` : "집 없음"}`),
        p.origin ? h("div", { class: "bioline" }, ((p.origin === "after" ? p.after : S.ORIGINS.find((x) => x.id === p.origin)) || {}).name) : null,
        h("div", { class: "idnums" }, h("span", null, icI("coin"), `${Math.floor(p.gold)}닢`)),
        (() => { const L = A.leaseOf && A.leaseOf(W, p); return L ? h("div", { class: "bioline" }, L.lessor === null ? `소유 ${A.LEASE_NAME[L.kind]}` : `임차 ${A.LEASE_NAME[L.kind]} · 임대료 ${L.rent}닢 · 다음 납부 ${W.date(L.due)}`) : null; })(),
        (() => { const R = A.landsOf ? A.landsOf(W, p).filter((a) => typeof a.lessor === "number") : []; return R.length ? h("div", { class: "bioline" }, `임대 중인 ${A.LEASE_NAME[R[0].kind]} · 계절마다 ${R.reduce((t, a) => t + a.rent, 0)}닢`) : null; })(),
        (() => { const H = A.hireOfHand && A.hireOfHand(W, p.id), M = A.hiresOf ? A.hiresOf(W, p.id) : [];   /* 고용 (지시서 016) */
          if (H) { const b = W.npcs[H.boss], a = W.assets[H.asset]; return h("div", { class: "bioline" }, `${b ? b.name : "주인"}네 ${a ? A.LEASE_NAME[a.kind] : "일터"} 일꾼 · 일당 ${H.wage}닢`); }
          return M.length ? h("div", { class: "bioline" }, `고용한 일꾼 ${M.length}명 · 일당 ${M.reduce((t, x) => t + x.wage, 0)}닢`) : null; })(),
        p.job === "hand" ? h("button", { class: "linkbtn", type: "button", onclick: () => openWin("jobpick") }, "직업 선택") : null),
      e.wanted.level ? h("div", { class: "stamp" }, `수배 ${"★".repeat(e.wanted.level)}`, h("small", null, W.towns[e.wanted.town].name)) : null),
    ...(() => { const t = W.towns[p.town], L = (G.ext(W).askLog || {})[p.town]; if (!t || !L) return [];   /* 시세 (지시서 027): 오늘 아침 값과 지난번 값 */
      const ids = Object.keys(L.ask).filter((id) => G.ITEMS[id] && (t.stock || {})[id] > 0).sort((a, b) => (t.stock[b] || 0) - (t.stock[a] || 0)).slice(0, 6);
      if (!ids.length) return [];
      return [h("h3", null, `시세 · ${t.name}`), h("div", { class: "pricelist" }, ids.map((id) => { const v = Math.round(L.ask[id]), o = L.prev[id] !== undefined ? Math.round(L.prev[id]) : v;
        return h("div", { class: "bioline" }, `${G.ITEMS[id].name} ${v}닢`, v !== o ? h("span", { class: v > o ? "up" : "down", style: `color:var(${v > o ? "--red" : "--green"})` }, v > o ? " ▲" : " ▼") : null); }))]; })(),
    ...(() => { const L = S.matchedLines(W); if (!L.length) return [];   /* 이어 준 사람들 (지시서 031) */
      return [h("h3", null, "맺어 준 인연"), ...L.map((x) => { const d = W.day - x.day; return h("div", { class: "bioline" }, `${x.text} · ${d === 0 ? "오늘" : d === 1 ? "어제" : d + "일 전"} · ${x.word}`); })]; })(),
    h("h3", null, "가족"),
    fam.length ? h("div", { class: "faces" }, fam.map((f) => faceBtn(f.x, f.rel + (f.x.alive ? "" : " (사망)")))) : h("p", { class: "faint" }, "아직 가족이 없다."),
    ...repSection(p),
    ...(() => { const Ds = A.debtsOf ? A.debtsOf(W, p) : [], Ls = A.lentBy ? A.lentBy(W, p) : [];   /* 빚과 빌려준 돈은 개요가 아니라 여기에 한 곳씩 (여러 곳일 수 있다) */
      if (!Ds.length && !Ls.length) return [];
      return [h("h3", null, "빚"),
        ...Ds.map((d) => h("div", { class: "bioline" }, `${A.fromName(W, d)} ${d.left}닢 · 상환일 ${W.date(d.due)}${d.late ? ` · ${d.late}계절 연체` : ""}`)),
        ...Ls.map((d) => h("div", { class: "bioline faint" }, `${(W.npcs[d.to] || {}).name || "누군가"}에게 빌려준 돈 ${d.left}닢 · ${W.date(d.due)}`))]; })(),
    p.goal ? [h("h3", null, "목표"), h("p", { class: "bioline", style: "color:var(--red)" }, `${W.npcs[p.goal.target].name}에게 복수하기`)] : null];
  const seg = (v, col) => { const n = Math.round(Math.max(0, Math.min(1, (v + 1) / 2)) * 10); return h("span", { class: "segs" }, [...Array(10)].map((_, i) => h("i", { style: i < n ? `background:${col}` : "" }))); };
  const mm = G.myMagic(W), EL = window.MAGIC_EL || {};
  if (mm.length) G.ensureSpell(W);
  const catT = G.staffTierOf ? G.staffTierOf(W) : 1, bm = !!(G.hasManaRing && G.hasManaRing(W));
  const right = [pghead("능력"),
    h("h3", null, "성격"), h("div", { class: "traits2" }, [["탐욕", "greed", "#c8963a"], ["친절", "kindness", "#6c9a4a"], ["용기", "bravery", "#b9563f"], ["야망", "ambition", "#5a74a8"]].map(([l, k, c]) => [h("span", null, l), seg(p.traits[k] * 2 - 1, c)]), h("span", null, "기분"), seg((p.mood ?? A.moodBase(p)) * 2 - 1, "#b07a92"), S.natureOf(p).map(([l, v]) => [h("span", null, l), h("span", null, v)])),
    h("h3", null, "직업 기술"), h("div", { class: "skillrow" }, h("span", { class: "badge2" }, icon("skill", 28)), h("div", null, h("b", null, G.SKILL[p.job].name), G.SKILL[p.job].hint ? h("div", { class: "faint" }, G.SKILL[p.job].hint) : null)),
    mm.length ? [h("h3", null, `마법 · 촉매 ${catT}계층${bm ? " · 마력 반지" : ""}`), h("div", { class: "mgmini" }, G.spellSlots(W).map((nm, i) => h("button", { type: "button", class: "mgslot", title: nm || "비어 있음", onclick: () => openWin("magic") }, h("span", { class: "mgc" }, nm ? spellIcon(nm, 40) : null), h("kbd", null, magicKeyList()[i].toUpperCase()))))] : null,
    h("h3", null, "지식"), (() => { const ks = A.CONTENT.knowledge.filter((k) => A.knows(p, k.id));   /* 아는 것만 (모르는 것의 수는 알려 주지 않는다) */
      return ks.length ? h("div", { class: "badges" }, ks.map((k) => h("button", { type: "button", class: "badge2 kbadge" + (k.lost ? " lost" : ""), title: `${k.name}${A.skillLv(p, k.id) >= 2 ? ` · ${A.SKILL_LV_NAME[A.skillLv(p, k.id)]}` : ""}`, onclick: () => openWin("codex", "k:" + k.id) }, k.name.slice(0, 2)))) : h("p", { class: "faint" }, "아직 없다."); })()];
  return [spread(left, right)];
}
/* 수첩 '마법' 장 (docs/UI_MAGIC_BOOK.md): 왼쪽 속성 고리와 아는 마법 동전, 오른쪽 장착한 마법 3개과 고른 마법 미리보기 */
let magicEl = null, magicSel = null;
/* 속성 문장(16×16 도트): 불꽃·눈송이·번개·바위·바람·잎·해·달. 밝은 면은 왼쪽 위, 그늘은 오른쪽 아래, 짙은 외곽선 */
const EMBLEM = {
  fire: ".......#..............##..............###............####...........#####..#........######.##......##########......###########....############....#####..#####....####....####....####....####.....####..####.......########.........######.....................",
  frost: ".......##............#.##.#...........####.......#.....##.....#...##...##...##.....##..##..##.......########......############....############......########.......##..##..##.....##...##...##...#.....##.....#.......####...........#.##.#............##.......",
  storm: ".........................####...........####...........####...........####...........####...........#########......#########...........####...........####...........####...........###............##.............#.............................................",
  earth: "......................................................##.............####...........######..........#######..#.....#########.##...############....#############..##############..##############.################................................................",
  wind: ".....................................######.........##....##...............##....#########.##.............##.....############.....................#########................##..............##..........##.##............###.....................................",
  verdant: ".............................##...........#####........########......##########.....###########....###########.....##########.....##########......#########.......########........#######.........#.####.........#..............#...............................",
  light: ".......##........#.....##.....#...#..........#.......######.........########.......##########...##.##########.####.##########.##...##########.......########.........######.......#..........#...#.....##.....#........##.......................................",
  shadow: ".....#####.........######.........#####..........#####...........####...........#####...........####............####............#####............#####.......#...######....###....###########......#########.........#####......................................"
};
const EMBLEM_TONE = { fire: ["#f0b050", "#d8782e", "#a8462a"], frost: ["#e4f0f0", "#86b2c6", "#4a7c9c"], storm: ["#f4eab4", "#d6bc66", "#8a7440"], earth: ["#caa674", "#9c784e", "#6a4b39"],
  wind: ["#e4eee4", "#a8c0b0", "#6a867c"], verdant: ["#a8cc80", "#71a05c", "#3e6840"], light: ["#fffbe6", "#ece0a0", "#b0944a"], shadow: ["#b494b8", "#8a6a94", "#5a4466"] };
function elEmblem(el, px) {
  const c = document.createElement("canvas"); c.width = c.height = 18; c.className = "spico"; c.style.width = c.style.height = px + "px";
  const m = EMBLEM[el], T = EMBLEM_TONE[el]; if (!m || !T) return c;
  const x = c.getContext("2d"), on = (i, j) => i >= 0 && j >= 0 && i < 16 && j < 16 && m[j * 16 + i] === "#";
  x.fillStyle = "#2a2226";
  for (let j = -1; j <= 16; j++) for (let i = -1; i <= 16; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) x.fillRect(i + 1, j + 1, 1, 1);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) if (on(i, j)) { x.fillStyle = !on(i - 1, j) || !on(i, j - 1) ? T[0] : !on(i + 1, j) || !on(i, j + 1) ? T[2] : T[1]; x.fillRect(i + 1, j + 1, 1, 1); }
  return c;
}
const SPICON = new Map(), iconWait = [];
/** 마법 동전 그림: 그 마법 효과에서 가장 꽉 찬 한 장면을 떠 온다(처음 한 번 굽고 기억) */
function spellIcon(name, px) {
  const c = document.createElement("canvas"); c.width = c.height = 72; c.className = "spico"; c.style.width = c.style.height = px + "px";
  const put = () => { const src = SPICON.get(name); if (src) c.getContext("2d").drawImage(src, 0, 0); };
  if (SPICON.has(name)) put(); else { iconWait.push([name, put]); if (iconWait.length === 1) setTimeout(iconRun, 0); }
  return c;
}
async function iconRun() {
  if (!window.SFX) { setTimeout(iconRun, 300); return; }
  await window.SFX.ready;
  const [nm, cb] = iconWait.shift();
  if (!SPICON.has(nm)) { try { SPICON.set(nm, bakeIcon(nm)); } catch (e) { SPICON.set(nm, null); } }
  cb(); for (let i = iconWait.length - 1; i >= 0; i--) if (SPICON.has(iconWait[i][0])) iconWait.splice(i, 1)[0][1]();
  if (iconWait.length) setTimeout(iconRun, 0);
}
function bakeIcon(name) {
  const S = window.SFX, Wd = 200, Hd = 160, it = S.play(name, { x: 50, y: 120, tx: 150, ty: 118, seed: 7 }), best = document.createElement("canvas"), tmp = document.createElement("canvas");
  best.width = tmp.width = Wd; best.height = tmp.height = Hd; const bx = best.getContext("2d"), tx = tmp.getContext("2d", { willReadFrequently: true });
  let top = -1, mx = Wd / 2, my = Hd / 2;
  for (let t = 0, k = 0; it && !it.done() && t < 6; t += 1 / 30, k++) {
    it.update(1 / 30); if (k % 3) continue;
    tx.clearRect(0, 0, Wd, Hd); it.draw(tx, 1); const d = tx.getImageData(0, 0, Wd, Hd).data; let n = 0, sx = 0, sy = 0;
    for (let i = 3; i < d.length; i += 8) if (d[i]) { n++; const q = (i - 3) / 4; sx += q % Wd; sy += (q / Wd) | 0; }
    if (n > top) { top = n; mx = sx / (n || 1); my = sy / (n || 1); bx.clearRect(0, 0, Wd, Hd); bx.drawImage(tmp, 0, 0); }
  }
  const out = document.createElement("canvas"); out.width = out.height = 72; const ox = out.getContext("2d");
  if (top > 60) { ox.drawImage(best, Math.round(mx - 36), Math.round(my - 36), 72, 72, 0, 0, 72, 72); return out; }
  /* 장면이 거의 빈 마법(내달리기): 속성 빛깔 겹화살 */
  const col = ((window.MAGIC_EL || {})[(G.spellInfo(name) || {}).el] || {}).color || "#e8e4dc";
  for (const [x0, c] of [[18, "#2a2226"], [20, col], [34, "#2a2226"], [36, col]]) { ox.fillStyle = c; for (let y = 0; y < 13; y++) { const w = c === col ? 6 : 10; ox.fillRect(x0 + (y < 7 ? y : 12 - y) * 2 - (c === col ? 0 : 2), 23 + y * 2, w, 2); } }
  return out;
}
/** 미리보기 땅: 게임 바닥과 같은 풀 결(tex/grass.png, R = 명암 번호)을 지금 계절 색 넷으로 칠한다. 인물은 실제 게임 그림(내 모습 · 마왕군 병사) */
const GRASS_PV = { 봄: ["#5a6630", "#7a7e38", "#9b9540", "#aea654"], 여름: ["#46592c", "#5e7034", "#78883e", "#8c9a4c"], 가을: ["#665c2e", "#827838", "#9c9042", "#ada050"], 겨울: ["#8c9aa2", "#aab6bc", "#d2dade", "#eaeff1"] };
let grassTex = null;
function loadGrassTex(cb) {
  if (grassTex) { cb(); return; }
  const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d"); x.drawImage(im, 0, 0); grassTex = { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data }; cb(); }; im.src = "tex/grass.png";
}
function previewStage(Wd, Hd, me, foe, cx, tx) {
  const c = document.createElement("canvas"); c.width = Wd; c.height = Hd; const x = c.getContext("2d");
  const pal = (GRASS_PV[W.season] || GRASS_PV.봄).map((h2) => [1, 3, 5].map((k) => parseInt(h2.slice(k, k + 2), 16)));
  const paint = () => {
    const img = x.createImageData(Wd, Hd), o = img.data, T = grassTex;
    for (let y = 0; y < Hd; y++) for (let xx = 0; xx < Wd; xx++) {
      const i = (y * Wd + xx) * 4;
      if (T) { const q = ((y % T.h) * T.w + (xx % T.w)) * 4, g = T.d[q + 3] === 254 ? [T.d[q], T.d[q + 1], T.d[q + 2]] : pal[Math.max(0, Math.min(3, T.d[q]))]; o[i] = g[0]; o[i + 1] = g[1]; o[i + 2] = g[2]; }
      else { o[i] = pal[2][0]; o[i + 1] = pal[2][1]; o[i + 2] = pal[2][2]; }
      o[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    for (const [n, fx, fy, dir, pl] of [[me, cx, Hd - 12, "right", true], [foe, tx, Hd - 14, "left", false]]) {
      x.fillStyle = "rgba(42,34,38,0.3)"; x.beginPath(); x.ellipse(fx, fy, 12, 3.5, 0, 0, Math.PI * 2); x.fill();
      if (n && window.drawPerson) { const p = window.drawPerson(n, dir, 1, pl); x.drawImage(p, Math.round(fx - p.width / 2), fy - p.height + 2); }
    }
  };
  paint(); if (!grassTex) loadGrassTex(paint);
  return c;
}
/** 고른 마법이 시전자(나)와 목표(마왕군 병사) 사이에서 되풀이된다 */
function magicPreview(name) {
  /* 판의 픽셀 수를 보이는 폭(CSS px)에 맞춘다: 기기마다 폭이 달라도 1:1이라 도트가 뭉개지지 않는다 */
  let Wd = 320, Hd = 120, cx = 70, tx = 250, bg = null;
  const c = h("canvas", { class: "mgpv", width: Wd, height: Hd }), me = { inst: null, wait: 0.3, last: performance.now() };
  let foe = null; try { foe = G.soldierLook(W, null, 1, true); } catch (e) {}
  const fit = () => { const cw = Math.round(c.clientWidth) || 320; if (bg && cw === Wd) return; Wd = Math.max(150, cw); Hd = Math.round(touchMode && innerHeight <= 500 ? Math.max(62, Math.min(84, Wd * 0.22)) : Math.max(80, Math.min(120, Wd * 0.3)));   /* 가로로 긴 판 */ cx = Math.round(Wd * 0.2); tx = Math.round(Wd * 0.8); c.width = Wd; c.height = Hd; bg = previewStage(Wd, Hd, W.player, foe, cx, tx); me.inst = null; };
  const tick = (now) => {
    if (!c.isConnected && me.started) return; me.started = true; if (c.isConnected) fit();
    const x = c.getContext("2d"), dt = Math.min(0.05, (now - me.last) / 1000); me.last = now;
    if (!bg) { requestAnimationFrame(tick); return; }
    x.drawImage(bg, 0, 0);
    if (window.SFX && window.SFX.SPELLS[name]) {
      if (!me.inst || me.inst.done()) { me.wait += dt; if (me.wait > 0.5) { me.inst = window.SFX.play(name, { x: cx, y: Hd - 12, tx, ty: Hd - 14, seed: 5 }); me.wait = 0; } }
      if (me.inst) { me.inst.update(dt); me.inst.draw(x, 1); }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick); return c;
}
/** 가장 가까운 마탑이 있는 쪽: '북쪽 ○○의 ' */
function towerWay() {
  const P = W.ppos, q = P && G.MAP.places.filter((x) => x.kind === "tower").sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y))[0]; if (!q) return "";
  const dx = q.x - P.x, dy = q.y - P.y; return `가장 가까운 곳은 ${Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "동" : "서") : dy > 0 ? "남" : "북"}쪽 ${q.name || ((window.MAGIC_EL || {})[q.el] || {}).tower || "마탑"}이에요. `;
}
function winMagic() {
  const mm = G.myMagic(W), EL = window.MAGIC_EL || {};
  if (!mm.length) return [spread([pghead("마법"), h("p", { class: "faint" }, `아직 배운 마법이 없어요. ${towerWay()}마탑에서 배울 수 있어요.`)], [])];
  const firstOf = (el) => (G.spellsOf(el).find((s) => s.tier <= G.magicTier(W, el)) || {}).name;
  if (!mm.some((m) => m.id === magicEl)) magicEl = (mm.find((m) => m.id === G.ext(W).spell) || mm[0]).id;
  const slots = G.spellSlots(W), keysU = magicKeyList().map((k) => k.toUpperCase()), ut = G.magicTier(W, magicEl);
  if (!magicSel || !G.knowsSpell(W, magicSel)) magicSel = slots.find(Boolean) || firstOf(magicEl);
  const sel = G.spellInfo(magicSel), at = slots.indexOf(magicSel), can = G.canSwapSpells(W), tags = ((window.SFX && window.SFX.SPELLS[magicSel]) || {}).tags || [];
  const left = [pghead("마법"),
    h("div", { class: "mgtop" }, h("div", { class: "mgels" }, mm.map((m) => h("button", { type: "button", class: "mgel", "aria-pressed": String(m.id === magicEl), onclick: () => { magicEl = m.id; magicSel = firstOf(m.id); renderWin(); } }, h("span", { class: "mgc" }, elEmblem(m.id, 36)), h("span", null, EL[m.id].name)))),
      h("small", { class: "faint" }, `촉매 ${G.staffTierOf(W)}계층`)),
    h("div", { class: "mgcoins" }, G.spellsOf(magicEl).map((s) => { const lk = s.tier > ut, j = slots.indexOf(s.name);
      return h("button", { type: "button", class: "mgcoin" + (lk ? " lock" : ""), disabled: lk, "aria-pressed": String(s.name === magicSel), onclick: () => { magicSel = s.name; renderWin(); } },
        h("span", { class: "mgc" }, spellIcon(s.name, 52), j >= 0 ? h("b", { class: "key" }, keysU[j]) : null), h("span", { class: "nm" }, lk ? `${s.tier}계층` : s.name)); }))];
  /* 칸에 놓기 (docs/UI_MAGIC_BOOK.md 7 나): 고른 마법이 아직 칸에 없으면 칸 셋이 빛나고, 칸을 누르면 들어간다. 든 칸은 길게 누르면(PC는 오른쪽 클릭) 빠진다 */
  const arm = can && !!sel && at < 0, redo = () => { renderHotbar(true); renderWin(); };
  const slotBtn = (nm, i) => {
    const b = h("button", { type: "button", class: "mgslot" + (nm && nm === magicSel ? " cur" : ""), "aria-label": `${keysU[i]} 칸 ${nm || "비어 있음"}` },
      h("span", { class: "mgc" }, nm ? spellIcon(nm, 64) : h("b", { class: "plus" }, "+")), h("span", { class: "nm" }, nm || "비어 있음"), h("kbd", null, keysU[i]));
    let t = null, long = false;
    const clear = () => { clearTimeout(t); t = null; };
    b.addEventListener("pointerdown", () => { long = false; if (!nm || !can) return; t = setTimeout(() => { long = true; G.unequipSpell(W, i); redo(); }, 550); });
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, clear);
    b.addEventListener("contextmenu", (e) => { e.preventDefault(); clear(); if (nm && can) { G.unequipSpell(W, i); redo(); } });
    b.addEventListener("click", () => { if (long) return; if (arm) { G.equipSpell(W, magicSel, i); redo(); return; } if (nm) { magicSel = nm; magicEl = G.spellInfo(nm).el; renderWin(); } });
    return b;
  };
  const hint = !can ? "쉼터에서 바꿀 수 있어요" : arm ? "칸을 누르면 장착돼요" : at >= 0 ? "길게 누르면 해제돼요" : "";
  const right = [h("div", { class: "mgslots" + (arm ? " arm" : "") }, slots.map(slotBtn)), h("p", { class: "mghint" }, hint),
    sel ? h("div", { class: "mgdet" }, magicPreview(magicSel), h("div", { class: "mginfo" }, h("h3", { class: "mgname" }, magicSel), h("p", { class: "mgmeta" }, h("b", { class: "mgel_" + sel.el }, EL[sel.el].name), ...tags.map((tg) => h("span", { class: "mgtag" }, tg)), h("b", null, `${sel.sp.tier}계층`)), h("p", null, sel.sp.desc))) : null];
  return [spread(left, right, "mgbook")];
}
/** 마을이 보는 나 (docs/TALK_CHOICES.md 10): 숫자 없이, 나를 부르는 말과 그 말이 어디서 퍼졌는지, 무리마다 한 줄 */
function repSection(p) {
  const T = W.towns[p.town]; if (!T) return [];
  const rows = S.repOf(W, p.town), groups = S.repGroups(W, p.town);
  return [h("h3", null, `${T.name}에서의 평판`),
    rows.length ? h("div", { class: "reprows" }, rows.map((r) => h("div", { class: "reprow" }, h("b", null, r.title), h("small", null, `${r.from} · ${r.spread}`)))) : h("p", { class: "faint" }, "아직 알려진 평판이 없다."),
    groups.length ? h("div", { class: "repgroups" }, groups.map((g) => h("div", { class: "repg" }, h("span", null, g.name), h("span", { class: "lead" }), h("b", null, g.word)))) : null];
}
const BAG_CATS = [["all", "전체", "bag"], ["food", "음식", "bread"], ["tool", "도구", "axe"], ["stuff", "재료", "stone"]];
const bagCatOf = (it) => (it.food || it.heal ? "food" : it.tool ? "tool" : "stuff");
function winBag() {   /* 왼쪽 쪽: 분류 탭 + 가진 만큼의 칸 + 단축바 칸(물건을 고르고 칸을 누르면 넣고 뺀다), 오른쪽 쪽: 고른 물건 */
  const e = G.ext(W), all = Object.keys(e.inv).filter((id) => e.inv[id] > 0 && G.ITEMS[id]);
  const ids = all.filter((id) => bagCat === "all" || bagCatOf(G.ITEMS[id]) === bagCat);
  if (!all.includes(bagSel)) bagSel = ids[0] || all[0] || null;
  const slots = ids.map((id) => { const it = G.ITEMS[id];
    return h("button", { class: "bslot", type: "button", "aria-pressed": String(id === bagSel), title: it.name, "aria-label": `${it.name}${it.tool ? "" : ` ${e.inv[id]}개`}`, onclick: () => { bagSel = id; renderWin(); } },
      icon(id, 32), !it.tool ? h("span", { class: "n" }, String(e.inv[id])) : null); });
  while (slots.length < Math.max(6, Math.ceil(slots.length / 6) * 6)) slots.push(h("span", { class: "bslot empty", "aria-hidden": "true" }));   /* 칸은 가진 만큼(줄 단위로)만 */
  const putHot = (i) => {   /* 단축바 칸 i를 누르면: 고른 물건이 그 칸에 있으면 빼고, 아니면 그 칸에 넣는다 */
    if (!bagSel) return;
    if (e.hot[i] === bagSel) e.hot.splice(i, 1);
    else { const at = e.hot.indexOf(bagSel); if (at >= 0) e.hot.splice(at, 1); if (i < e.hot.length) e.hot[i] = bagSel; else if (e.hot.length < 10) e.hot.push(bagSel); }
    e.sel = Math.max(0, Math.min(e.sel, e.hot.length - 1)); renderHotbar(true); renderWin();
  };
  const hot = [...Array(10)].map((_, i) => { const id = e.hot[i];
    return h("button", { class: "bslot hot" + (id ? "" : " empty"), type: "button", "aria-pressed": String(!!id && id === bagSel), title: id ? `${G.ITEMS[id].name} (누르면 ${id === bagSel ? "해제" : "선택한 물건 등록"})` : "빈 칸 (누르면 선택한 물건 등록)", onclick: () => putHot(i) },
      h("span", { class: "k" }, i === 9 ? "0" : String(i + 1)), id ? icon(id, 32) : null); });
  const left = [pghead("가방", h("span", null, `${all.length}가지`)),
    ptabs(BAG_CATS.map(([c, l, ic]) => [c, l, ic]), bagCat, (c) => { bagCat = c; renderWin(); }),
    h("div", { class: "bgrid" }, slots),
    h("h3", null, "단축바"), h("div", { class: "bgrid" }, hot), h("p", { class: "faint" }, "물건을 선택하고 칸을 누르면 등록된다. 다시 누르면 해제된다.")];
  if (!bagSel) return [spread(left, [pghead("　"), h("p", { class: "faint" }, "가방이 비었다.")])];
  const id = bagSel, it = G.ITEMS[id], name = id === "skill" ? G.SKILL[W.player.job].name : it.name, src = G.sourcesOf(W, id);
  const stat = (ic, v, t) => (v ? h("span", { class: "bstat", title: t }, h("i", { class: "ic", style: `background-image:url(ui/ic_${ic}.png)` }), String(v)) : null);
  const act = (it.food || it.heal) ? ["먹기", () => { toast(G.eat(W, id)); renderWin(); renderHotbar(true); }] : it.teaches ? ["읽기", () => { toast(G.readScroll(W, id), "good"); renderWin(); renderHotbar(true); }] : null;
  const right = [pghead(name), ...bigItem(id, name, it.hint || src[0] || ""),
    h("div", { class: "bstats" }, stat("fd", it.food, "배부름"), stat("en", it.energy, "기력"), stat("hp", it.heal, "체력"), stat("coin", it.sell, "판매가")),
    !it.tool ? h("p", { class: "faint", style: "text-align:center" }, `${e.inv[id]}개 보유`) : null,
    h("div", { class: "pagefoot" },
      h("button", { class: "linkbtn", type: "button", onclick: () => openWin("codex", id === "skill" ? "k:job" : id) }, "도감에서 보기"),
      !it.tool ? h("button", { class: "linkbtn danger", type: "button", onclick: () => { G.take(W, id, 1); renderHotbar(true); renderWin(); } }, "1개 버리기") : null,
      act ? h("button", { class: "wbtn gold", type: "button", onclick: act[1] }, act[0]) : null)];
  return [spread(left, right)];
}
/* ---- 시장 수첩 (docs/ECONOMY.md 9-5): 왼쪽 쪽 책갈피 칸 + 물건 칸(한 줄 둘, 굴림), 오른쪽 쪽 그림 · 두 문장 설명 · 값 ▲▼% · 내놓는 사람 · 개수 고르기 + 사기 */
const MK_CATS = [["food", "음식", "bread"], ["tool", "도구", "axe"], ["mat", "재료", "wood"], ["cons", "소모품", "salve"], ["etc", "기타", "gem"], ["sell", "판매", "old_coin"]];
let mkCat = null, mkSel = null, mkQty = 1, mkAt = 0;
const coin = (v) => h("span", { class: "coin" }, h("i", { class: "cic", "aria-hidden": "true" }), String(v));   /* 값은 동전 그림 + 숫자 ('닢' 대신) */
function winMarket() {
  const pl = winArg, t = pl && W.towns[pl.town], p = W.player;
  if (!t) return [h("p", { class: "faint" }, "이 마을에는 시장이 없다.")];
  const goods = G.marketGoods(W, pl.town), sells = G.marketSells(W);
  const listOf = (c) => (c === "sell" ? sells : goods.filter((g) => g.cat === c));
  if (!MK_CATS.some(([c]) => c === mkCat)) mkCat = (MK_CATS.find(([c]) => listOf(c).length) || MK_CATS[0])[0];
  const list = listOf(mkCat), sell = mkCat === "sell";
  if (!list.some((g) => g.id === mkSel)) { mkSel = list[0] ? list[0].id : null; mkQty = 1; }
  const cells = list.map((g) => h("button", { class: "mcell" + (!sell && g.stock === 0 ? " out" : ""), type: "button", "aria-pressed": String(g.id === mkSel), onclick: () => { if (mkSel !== g.id) { mkSel = g.id; mkQty = 1; } renderWin(); } },
    h("span", { class: "mpic" }, icon(g.id, 40)), h("b", null, G.ITEMS[g.id].name), h("span", { class: "mpr" }, !sell && g.stock === 0 ? "품절" : coin(g.price)), sell ? h("span", { class: "mn" }, `×${g.n}`) : null));
  const left = [pghead(`${t.name} 시장`, coin(Math.floor(p.gold))),
    ptabs(MK_CATS, mkCat, (c) => { mkCat = c; mkSel = null; renderWin(); }),
    h("div", { class: "mgrid" }, cells.length ? cells : h("p", { class: "faint" }, sell ? "팔 물건이 없다." : "판매 중인 물건이 없다."))];
  if (!mkSel) return [spread(left, [pghead("　"), h("p", { class: "faint" }, "물건을 선택하면 정보가 표시된다.")], "marketwin")];
  const g = list.find((x) => x.id === mkSel), it = G.ITEMS[g.id];
  const max = sell ? g.n : Math.max(0, Math.min(g.stock, Math.floor(p.gold / g.price)));
  mkQty = Math.max(1, Math.min(mkQty, Math.max(1, max)));
  const chg = !sell && g.prev ? Math.round((g.price - g.prev) / g.prev * 100) : 0;
  const trend = sell ? null : chg > 0 ? h("span", { class: "up" }, `▲ ${chg}%`) : chg < 0 ? h("span", { class: "down" }, `▼ ${-chg}%`) : h("span", { class: "flat" }, "–");
  const label = () => [coin(g.price * mkQty)];   /* 버튼엔 값만 (사기 · 팔기 글자 없이) */
  const go = h("button", { class: "wbtn gold mgo", type: "button", "aria-label": sell ? "팔기" : "사기", disabled: max < 1, onclick: () => {
    if (performance.now() - mkAt < 250) return; mkAt = performance.now();   /* 두 번 눌러도 한 번만 산다 */
    const r = G.doBuilding(W, pl, (sell ? "sell:" : "buy:") + g.id, mkQty); if (r.text) toast(r.text); mkQty = 1; renderWin(); renderHotbar(true); renderHud(); } }, ...label());
  const setQ = (v) => { mkQty = Math.max(1, Math.min(Math.max(1, max), Math.floor(v) || 1)); inp.value = String(mkQty); go.replaceChildren(...label()); };
  const inp = h("input", { type: "text", inputmode: "numeric", class: "mqin", value: String(mkQty), "aria-label": "수량", oninput: (ev) => setQ(+ev.target.value.replace(/\D/g, "")), onfocus: (ev) => ev.target.select() });
  const right = [pghead("　"), h("div", { class: "mdetail" }, ...bigItem(g.id, it.name, ""),
    h("div", { class: "mdescs" }, ...G.itemDesc(W, g.id).map((x) => h("p", { class: "mdesc" }, x))),
    h("p", { class: "mprice" }, h("b", null, coin(g.price)), " ", trend, sell ? `  보유 ${g.n}개` : Number.isFinite(g.stock) ? `  재고 ${g.stock}` : ""),
    sell ? null : h("p", { class: "faint mwho" }, `판매자: ${G.sellersOf(W, g.id).join(" · ") || "-"}`),
    !sell && g.stock > 0 && p.gold < g.price ? h("p", { class: "faint" }, `금화가 ${Math.ceil(g.price - p.gold)}닢 모자란다.`) : null,
    h("div", { class: "mqty" }, h("button", { class: "wbtn", type: "button", "aria-label": "1개 줄이기", onclick: () => setQ(mkQty - 1) }, "−"), inp, h("button", { class: "wbtn", type: "button", "aria-label": "1개 늘리기", onclick: () => setQ(mkQty + 1) }, "+"), go))];
  return [spread(left, right, "marketwin")];
}
const CRAFT_CATS = [["all", "전체", "bag"], ["food", "음식", "bread"], ["tool", "도구", "axe"], ["build", "설치", "table"]];
/** 재료 칩: 가진 수/필요한 수. 도감에 있으면 눌러서 본다 */
function needChip(id, n) {
  const have = G.ext(W).inv[id] || 0, known = G.codexHas(W, id);
  return h(known ? "button" : "span", { class: "need" + (have >= n ? " have" : ""), type: known ? "button" : undefined, onclick: known ? () => openWin("codex", id) : undefined }, icon(id, 14), ` ${G.ITEMS[id].name} ${Math.min(have, n)}/${n}`);
}
function winCraft() {   /* 왼쪽 쪽: 아는 만드는 법 격자(만들 수 있는 것만 또렷하게), 오른쪽 쪽: 재료 '가진 수 / 필요한 수'와 만들기 버튼 */
  if (!playing()) return [h("p", null, "캐릭터가 없다.")];
  const all = G.recipes(W).filter((c) => (!c.r.station || c.r.station === "home") && !c.unknown);
  const list = all.filter((c) => craftCat === "all" || craftCatOf(c.r) === craftCat);
  if (!all.some((c) => c.r.id === craftSel)) craftSel = (list[0] || all[0] || { r: {} }).r.id ?? null;
  const cells = list.map((c) => { const r = c.r, nm = r.build ? r.name : G.ITEMS[r.out].name;
    return h("button", { class: "bslot" + (c.ok ? "" : " dim"), type: "button", "aria-pressed": String(r.id === craftSel), title: nm, onclick: () => { craftSel = r.id; renderWin(); } }, icon(r.build ? "table" : r.out, 32), (r.n || 1) > 1 ? h("span", { class: "n" }, "×" + r.n) : null); });
  while (cells.length < Math.max(6, Math.ceil(cells.length / 6) * 6)) cells.push(h("span", { class: "bslot empty", "aria-hidden": "true" }));
  const left = [pghead("제작"), ptabs(CRAFT_CATS, craftCat, (c) => { craftCat = c; renderWin(); }), h("div", { class: "bgrid" }, cells),
    h("p", { class: "faint" }, "재료가 부족하면 흐리게 표시된다. 작업대가 필요한 물건은 집 작업대에서 제작한다.")];
  const c = all.find((x) => x.r.id === craftSel);
  if (!c) return [spread(left, [pghead("　"), h("p", { class: "faint" }, "배운 제작법이 없다.")])];
  const r = c.r, nm = r.build ? r.name : G.ITEMS[r.out].name;
  const right = [pghead(nm + ((r.n || 1) > 1 ? ` ×${r.n}` : "")), ...bigItem(r.build ? "table" : r.out, nm, r.build ? "" : (G.ITEMS[r.out].hint || "")),
    h("h3", null, "재료"), needRows(Object.entries(r.needs)),
    h("p", { class: "faint", style: "text-align:center" }, c.where || `소요 시간 ${r.mins >= 60 ? r.mins / 60 + "시간" : r.mins + "분"} · 기력 ${r.energy || 0}`),
    h("div", { class: "pagefoot" }, !r.build && G.codexHas(W, r.out) ? h("button", { class: "linkbtn", type: "button", onclick: () => openWin("codex", r.out) }, "도감에서 보기") : null,
      h("button", { class: "wbtn gold", type: "button", disabled: !c.ok, onclick: () => { closeWin(); makeGo("craft:" + r.id); } }, c.half ? "이어서 제작" : r.build ? "설치" : "제작"))];
  return [spread(left, right)];
}
let mapZ = 1, mapAt = null, mapV = null;   /* 지도 확대와 가운데 자리 */
function mapZoomBy(d) { mapZ = Math.max(1, Math.min(6, d > 0 ? mapZ * 1.5 : mapZ / 1.5)); if (mapZ < 1.05) { mapZ = 1; mapAt = null; } drawFullMap(); }
function mapDrag(ev) {
  if (mapZ <= 1 || !mapV) return; ev.preventDefault(); const cv = ev.currentTarget, r = cv.getBoundingClientRect(), x0 = ev.clientX, y0 = ev.clientY, s = mapV.s, c = { x: (r.width / 2 - mapV.ox) / s, y: (r.height / 2 - mapV.oy) / s };
  cv.setPointerCapture(ev.pointerId); cv.onpointermove = (q) => { mapAt = { x: c.x - (q.clientX - x0) / s, y: c.y - (q.clientY - y0) / s }; drawFullMap(); }; cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = null; };
}
function drawFullMap() {
  const cv = $("#fullmap"); if (!cv) return;
  const e = G.ext(W), marks = [];
  for (const m of e.missions) if (!m.done) { const id = m.to ?? m.b ?? m.target ?? m.from; const x = id !== undefined && id !== null ? W.npcs[id] : null; if (x && x.alive && !x.at_war) { const k = G.walkers.get(id); const [tx, ty] = k ? [k.x, k.y] : G.TOWN_POS[x.town]; marks.push({ x: tx, y: ty, color: "#ffd75a", label: x.name }); } }
  if (playing()) for (const f of S.familyList(W, W.player)) if (f.x.alive && !f.x.at_war) { const k = G.walkers.get(f.x.id); const [tx, ty] = k ? [k.x, k.y] : G.TOWN_POS[f.x.town]; marks.push({ x: tx, y: ty, color: "#ff9ac8", label: `${f.rel} ${f.x.name}` }); }
  if (W.war.active) { const c = G.placeOf(G.FRONT, "camp"); marks.push({ x: c.x, y: c.y, color: "#ff6a5a", label: "전선 진지" }); }
  for (const q of G.warPosts(W)) marks.push({ x: q.x + 1, y: q.y + 0.5, shape: q.kind, color: q.kind === "post" ? A.crestIn(W, q.side).field : null, label: q.i === 1 ? (q.kind === "post" ? "국경 초소" : "격전지") : null });   /* 나라끼리 싸우는 자리와 불탄 자리 */
  if (playing()) for (const [id, k] of G.walkers) { const n = W.npcs[id]; if (!n || !n.alive || k.inside || n.at_war || n === W.player) continue;   /* 바깥에 나와 있는 주민 (색은 하나: 사이를 점 색으로 드러내지 않는다) */
    const f = mapFocus === id; marks[f ? "push" : "unshift"]({ x: k.x, y: k.y, r: f ? 5 : 2.5, color: f ? "#ffd75a" : "#e8e0d0", label: f || following(id) ? n.name : null }); }
  for (const t of G.MAP.places.filter((q) => q.kind === "tower")) marks.push({ x: t.x, y: t.y, color: ((window.MAGIC_EL || {})[t.el] || {}).color || "#c8b8f0", label: t.name });
  const hb = playing() && G.homeBuilding ? G.homeBuilding(W) : null;
  if (hb) marks.push({ x: hb.x + hb.w / 2, y: hb.y + hb.h / 2, color: "#7CB7E8", shape: "home", label: "내 집" });
  if (!mapV && touchMode) { const r = cv.getBoundingClientRect(), a = r.width / G.MW, b = r.height / G.MH; mapZ = Math.max(1, Math.max(a, b) / Math.min(a, b)); }   /* 휴대폰: 옆이 비지 않게 꽉 채워 연다 */
  mapV = window.drawMap(cv, W, { full: true, marks, zoom: mapZ, at: mapAt });
}
/* 도감: 내가 얻어 본 것, 내가 아는 것만 있다. 전체가 몇 개인지는 알려 주지 않는다 */
function winMap() {   /* 두 쪽에 걸친 큰 지도. 왼쪽 가장자리에 주민 얼굴 세로줄(누르면 지도에서 그 사람), 아래 범례 한 줄 */
  const p = W.player, outside = playing() ? [...G.walkers].filter(([id, k]) => W.npcs[id] && W.npcs[id].alive && !k.inside && !W.npcs[id].at_war && W.npcs[id] !== p).map(([id]) => W.npcs[id]) : [];
  const fam = playing() ? new Set(S.familyList(W, p).map((f) => f.x.id)) : new Set(), sc = A.storyScore(W);
  const faces = outside.sort((a, b) => (following(b.id) - following(a.id)) || (fam.has(b.id) - fam.has(a.id)) || (sc.get(b.id) || 0) - (sc.get(a.id) || 0)).slice(0, 12);
  const key = (c, t) => h("span", { class: "mkey" }, h("i", { style: `background:${c}` }), t);
  return [h("div", { class: "spread full" },
    h("div", { class: "mapfaces" }, h("div", { class: "faint" }, "마을 밖 인물"), faces.length ? faces.map((n) => h("button", { class: "facebtn" + (mapFocus === n.id ? " on" : ""), type: "button", title: `${n.name} · ${W.jobName(n)}`, onclick: () => { mapFocus = mapFocus === n.id ? null : n.id; renderWin(); } }, h("span", { class: "pface" }, portraitCanvas(n, 32)), h("span", { class: "fl" }, (following(n.id) ? "★" : "") + n.name))) : h("p", { class: "faint" }, "없음")),
    h("div", { class: "mapbox" }, h("canvas", { id: "fullmap", "aria-label": "전체 지도", onwheel: (ev) => { ev.preventDefault(); mapZoomBy(ev.deltaY < 0 ? 1 : -1); }, onpointerdown: mapDrag }),
      h("div", { class: "mapzoom" }, h("button", { type: "button", class: "wbtn", "aria-label": "확대", onclick: () => mapZoomBy(1) }, "+"), h("button", { type: "button", class: "wbtn", "aria-label": "축소", onclick: () => mapZoomBy(-1) }, "−")),
      h("div", { class: "mkeys" }, key("#ffd75a", "나·미션"), key("#7CB7E8", "내 집"), key("#ff9ac8", "가족"), key("#e8e0d0", "주민"), key("#ff6a5a", "전선"), W.natWar ? [W.natWar.a, W.natWar.b].map((id) => key(A.crestIn(W, id).field, A.nationName(W, id))) : null)))];
}
function winRel() {   /* 왼쪽 쪽: 관계도(가족 포함), 오른쪽 쪽: 고른 사람 · 사이 말 한마디 · 관계에 영향을 준 사건 */
  if (!playing()) return [h("p", null, "캐릭터가 있어야 관계도가 생긴다.")];
  const p = W.player, { nodes, edges } = S.relGraph(W, 14);
  if (!nodes.length) return [spread([pghead("관계도"), h("p", { class: "faint" }, "아직 가까운 사람이 없다. 주민들과 대화해 보자.")], [pghead("　")])];
  const Wd = 420, Hd = 440, cx = Wd / 2, cy = Hd / 2, pos = {};
  const sorted = nodes.slice().sort((a, b) => b.theirs - a.theirs);   /* 거리·색은 상대가 나를 대하는 모습으로 (내 마음은 그리지 않는다) */
  sorted.forEach((n, i) => { const ang = -Math.PI / 2 + (i / sorted.length) * Math.PI * 2, r = 64 + (100 - Math.min(100, Math.abs(n.theirs))) * 0.9; pos[n.id] = [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]; });
  const col = (v) => (v >= 20 ? "#5f9a48" : v <= -20 ? "#b9563f" : "#9c8462");
  const g = [];
  for (const e of edges) { const [x1, y1] = pos[e.a], [x2, y2] = pos[e.b]; g.push(s("line", { x1, y1, x2, y2, stroke: col(e.v), "stroke-width": 1.5, "stroke-opacity": 0.45, "stroke-dasharray": e.tag ? "" : "3 3" })); }
  for (const n of nodes) { const [x, y] = pos[n.id]; g.push(s("line", { x1: cx, y1: cy, x2: x, y2: y, stroke: col(n.theirs), "stroke-width": 2.5, "stroke-linecap": "round" })); }
  g.push(s("circle", { cx, cy, r: 26, fill: "#f4eedd", stroke: "#3a2416", "stroke-width": 3 }), s("text", { x: cx, y: cy + 5, "text-anchor": "middle", "font-family": "Galmuri11, sans-serif", "font-size": 13, "font-weight": 700, fill: "#3a2416" }, p.name.slice(0, 3)));
  const selId = graphSel !== null && W.npcs[graphSel] && pos[graphSel] ? graphSel : sorted[0].id;
  for (const n of nodes) {
    const [x, y] = pos[n.id], sel = selId === n.id;
    const grp = s("g", { class: "node", tabindex: 0, role: "button", "aria-label": `${n.name} 관계 보기` }, s("circle", { cx: x, cy: y, r: sel ? 21 : 18, fill: sel ? "#e2edcf" : "#f4eedd", stroke: col(n.theirs), "stroke-width": sel ? 4 : 3 }),
      s("text", { x, y: y + 4.5, "text-anchor": "middle", "font-family": "Galmuri11, sans-serif", "font-size": 12, fill: "#3a2416" }, n.name.length > 3 ? n.name.slice(0, 3) : n.name),
      n.tag ? s("text", { x, y: y + 34, "text-anchor": "middle", "font-size": 12, "font-family": "Galmuri11, sans-serif", fill: "#6b3f10" }, n.tag) : null);
    const pk = () => { graphSel = n.id; renderWin(); };
    grp.addEventListener("click", pk); grp.addEventListener("keydown", (e) => { if (e.key === "Enter") pk(); });
    g.push(grp);
  }
  const x = W.npcs[selId], rs = S.reasons(W, x.id);
  const left = [pghead("관계도"), h("div", { class: "graph" }, s("svg", { viewBox: `0 0 ${Wd} ${Hd}`, role: "img", "aria-label": "나를 가운데 둔 관계도" }, ...g)),
    h("p", { class: "faint" }, "가까이 있을수록 친한 사이. 초록 선은 우호, 빨간 선은 적대.")];
  const right = [pghead(x.name),
    h("div", { class: "who" }, h("span", { class: "pframe sm" }, portraitCanvas(x, 64)), h("div", null, h("div", { class: "bioline gold" }, relWord(p, x)), h("div", { class: "bioline" }, `${A.RACES[x.race].name} ${W.jobName(x)} · ${x.alive ? (x.at_war ? "전선" : W.towns[x.town].name) : "사망"}`))),
    h("h3", null, "관계에 영향을 준 사건"),
    rs.length ? h("div", { class: "lines" }, rs.map(({ e }) => h("div", { class: "line" }, h("span", { class: "d" }, W.date(e.day)), h("span", { class: "t" }, e.text)))) : h("p", { class: "faint" }, "특별한 사건은 없었다."),
    h("div", { class: "pagefoot" }, h("button", { class: "wbtn", type: "button", onclick: () => { bioId = x.id; openWin("people"); } }, "인물 정보 보기"))];
  return [spread(left, right)];
}
let mailSel = null;
function winMail() {   /* 편지: 받은 봉투가 모두 여기 남는다. 왼쪽 쪽 목록(안 읽은 것 점), 오른쪽 쪽 편지 한 장 */
  const list = mailbox().slice().reverse();
  if (!list.some((m) => m.id === mailSel)) mailSel = list[0] ? list[0].id : null;
  const left = [pghead("편지"), list.length ? h("div", { class: "plist" }, list.map((m) => pickRow(m.id === mailSel, () => { mailSel = m.id; m.read = true; renderWin(); renderMail(); }, [
    h("i", { class: "envmini " + m.seal, "aria-hidden": "true" }), h("span", { class: "pnm" }, h("b", null, letterTitle(m)), h("span", { class: "faint clip" }, `${W.date(m.d)}${m.read ? "" : " · 새 편지"}`))])))
    : h("p", { class: "faint" }, "아직 받은 편지가 없다.")];
  const m = list.find((x) => x.id === mailSel); if (m) m.read = true;
  return [spread(left, m ? [pghead(" "), h("div", { class: "letter inbook" }, h("i", { class: "seal " + m.seal, "aria-hidden": "true" }), ...letterBody(m),
    m.ep && W.episodes.some((x) => x.id === m.ep) ? h("div", { class: "pagefoot" }, h("button", { class: "wbtn gold", type: "button", onclick: () => { epSel = m.ep; openWin("news"); } }, "답장하기")) : null)] : [pghead(" ")])];
}
function winNews() {   /* 대기 중인 요청: 왼쪽 쪽 목록, 오른쪽 쪽 글 + 고르기 */
  const eps = W.episodes.filter((e) => !e.block);
  if (!eps.some((x) => x.id === epSel)) epSel = eps[0] ? eps[0].id : null;
  const left = [pghead("대기 중인 요청"), eps.length ? h("div", { class: "plist" }, eps.map((ep) => pickRow(epSel === ep.id, () => { epSel = ep.id; renderWin(); }, [h("span", { class: "mark new" }, "!"), h("span", { class: "pnm" }, h("b", null, ep.title), h("span", { class: "faint" }, `${W.date(ep.day)} ${ep.t}`))])))
    : h("p", { class: "faint" }, "대기 중인 요청이 없다."), ];
  const ep = eps.find((x) => x.id === epSel), rest = ep ? ep.expires - W.day : 0;
  if (!ep) return [spread(left, [pghead("　")])];
  const right = [pghead(ep.title), h("p", { class: "story" }, ep.text), h("p", { class: "faint" }, rest > 0 ? `${W.date(ep.expires)}까지 답할 수 있다.` : "오늘까지 답할 수 있다."),
    h("div", { class: "choices" }, ep.choices.map((c) => h("button", { class: "wbtn", type: "button", title: c.hint || "", onclick: () => { const r = S.resolve(W, ep.id, c.id); if (r) toast(r); renderWin(); } }, c.label)))];
  return [spread(left, right)];
}
function winStory() {   /* 왼쪽 쪽: 출처 탭 + 날짜 한 줄 목록, 오른쪽 쪽: 고른 이야기 전문 · 날짜 · 나오는 사람 */
  const p = W.player, god = !playing() || godView, rows = [];
  if (god) { for (let i = W.events.length - 1; i >= 0 && rows.length < 150; i--) { const e = W.events[i]; if (e && e.imp >= 3) rows.push({ e, j: null }); } }
  else { const seen = new Set(); for (let i = W.journal.length - 1; i >= 0 && rows.length < 200; i--) { const j = W.journal[i], e = W.events[j.e]; if (!e || seen.has(e.id) || (storyFilter !== "all" && j.s !== storyFilter)) continue; seen.add(e.id); rows.push({ e, j }); } }
  if (!rows.some((r) => r.e.id === storySel)) storySel = rows[0] ? rows[0].e.id : null;
  const left = [pghead("이야기", playing() ? h("button", { class: "linkbtn", type: "button", onclick: () => { godView = !godView; renderWin(); } }, godView ? "내가 아는 이야기" : "신의 시점") : null),
    god ? h("p", { class: "faint" }, playing() ? "신의 시점: 세상의 큰 일을 모두 본다." : "캐릭터가 없어서 세계의 큰 일을 보여 준다.") : ptabs(STORY_SRC, storyFilter, (v) => { storyFilter = v; renderWin(); }),
    rows.length ? h("div", { class: "plist" }, rows.map(({ e, j }) => pickRow(storySel === e.id, () => { storySel = e.id; renderWin(); }, [h("span", { class: "pnm" }, h("b", null, W.date(j ? j.d : e.day)), h("span", { class: "clip" }, e.text))])))
      : h("p", { class: "faint" }, "아직 아는 이야기가 없다.")];
  const r = rows.find((x) => x.e.id === storySel);
  if (!r) return [spread(left, [pghead("　")])];
  const e = r.e, ppl = [e.actor, e.target].filter((id, i, a) => id !== undefined && id !== null && W.npcs[id] && a.indexOf(id) === i).map((id) => W.npcs[id]);
  const right = [pghead("이야기"), h("p", { class: "story" }, e.text),
    h("div", { class: "lines" }, h("div", { class: "line" }, h("span", { class: "d" }, "발생일"), h("span", { class: "t" }, W.date(e.day))),
      r.j ? h("div", { class: "line" }, h("span", { class: "d" }, "알게 된 날"), h("span", { class: "t" }, `${W.date(r.j.d)} · ${S.sourceText(W, r.j)}`)) : (playing() ? h("div", { class: "line" }, h("span", { class: "d" }, "나"), h("span", { class: "t" }, p.known.has(e.id) ? "알고 있음" : "모름")) : null),
      e.town && W.towns[e.town] ? h("div", { class: "line" }, h("span", { class: "d" }, "장소"), h("span", { class: "t" }, W.towns[e.town].name)) : null),
    ppl.length ? [h("h3", null, "관련 인물"), h("div", { class: "faces" }, ppl.map((n) => faceBtn(n)))] : null];
  return [spread(left, right)];
}
function winPaper() {   /* 신문: 왼쪽 쪽 날짜별 목록(새 것 점), 오른쪽 쪽 그 날 신문 */
  if (!W.papers.length) return [spread([pghead("신문"), h("p", { class: "faint" }, "아침 6시가 되면 신문이 온다.")], [pghead("　")])];
  const pp = winArg && W.papers.includes(winArg) ? winArg : W.papers[W.papers.length - 1]; pp.unread = false;
  const head = (q) => { const top = W.events[q.items[0]]; return top ? top.text : (q.local || []).length && W.events[q.local[0]] ? W.events[q.local[0]].text : "조용한 하루"; };
  const left = [pghead("신문"), h("div", { class: "plist" }, W.papers.slice().reverse().slice(0, 60).map((q) => pickRow(q === pp, () => { winArg = q; q.unread = false; renderWin(); }, [
    h("span", { class: "mark" + (q.unread ? " new" : "") }, q.unread ? "●" : ""), h("span", { class: "pnm" }, h("b", null, W.date(q.day)), h("span", { class: "faint clip" }, head(q)))])))];
  const items = pp.items.map((id) => W.events[id]).filter(Boolean), top = items[0], bySec = {};
  for (const e of items.slice(1)) (bySec[S.paperSection(e.kind)] = bySec[S.paperSection(e.kind)] || []).push(e);
  const tn = (e) => (e.town && W.towns[e.town] ? `[${W.towns[e.town].name}] ` : "");
  const right = [h("article", { class: "paper" },
    h("div", { class: "mast" }, h("h2", null, "탄드렐 조간"), pp.special ? h("div", { class: "special" }, pp.special) : null, h("div", null, h("span", null, W.date(pp.day)), h("span", null, `${pp.season}호`), pp.active ? h("span", null, `${pp.lord}의 군대와 대치 · 전선 ${pp.front}`) : null)),
    top ? [h("div", { class: "sec" }, S.paperSection(top.kind)), h("h4", null, tn(top) + top.text)] : (pp.local || []).length ? null : h("p", null, "간밤에 탄드렐은 조용했다."),
    Object.entries(bySec).map(([sec, es]) => [h("div", { class: "sec" }, sec), h("ul", null, es.map((e) => h("li", null, tn(e) + e.text)))]),
    (pp.local || []).length ? [h("div", { class: "sec" }, "우리 동네 단신"), h("ul", null, pp.local.map((id) => W.events[id]).filter(Boolean).map((e) => h("li", null, tn(e) + e.text)))] : null,
    (pp.follow || []).length || (pp.diary || []).length ? [h("div", { class: "sec" }, "관심 인물 소식"), h("ul", null, (pp.follow || []).map((id) => W.events[id]).filter(Boolean).map((e) => h("li", null, h("b", null, e.text))), (pp.diary || []).map((d) => h("li", null, d.text)))] : null)];
  return [spread(left, right)];
}
const STORY_SRC = [["all", "전체"], ["seen", "목격"], ["told", "소문"], ["paper", "신문"], ["self", "경험"]];
/** 미션에 필요한 물건 */
function missionNeeds(m) {
  if (m.type === "fetch") return [[m.item, m.n]];
  if (m.type === "build" && !m.started) return Object.entries(m.needs);
  return [];
}
/** 영향력: 마을과 나라에서 내 말이 얼마나 먹히는지. 숫자 대신 말과 막대로 */
function winInfluence() {
  if (!playing()) return [h("p", null, "캐릭터가 있어야 영향력이 생긴다.")];
  const p = W.player, inf = p.inf || { t: {}, n: {} };
  const ago = (tid) => { const d = (p.deed || {})[tid]; return d === undefined ? null : W.day - d; };
  const state = (here, active, v, goal) => (!here ? "부재로 감소 중" : !active ? "활동 부족으로 감소 중" : goal > v + 0.5 ? "상승 중" : goal < v - 0.5 ? "감소 중" : "유지 중");
  const towns = [...new Set([p.town, ...Object.keys(inf.t)])].filter((t) => W.towns[t]);
  const nats = [...new Set([W.towns[p.town] && W.towns[p.town].nation, ...Object.keys(inf.n)])].filter((n) => n && W.nations && W.nations[n]);
  const keys = [...towns.map((t) => "t:" + t), ...nats.map((n) => "n:" + n)];
  if (!keys.includes(infSel)) infSel = keys[0];
  const tInfo = (tid) => { const v = A.influence(p, tid), here = p.town === tid && !p.away, tg = A.infTarget(W, p, tid), d = ago(tid), active = d !== null && d <= A.INF_ACTIVE; return { v, here, tg, d, st: state(here, active, v, here ? (active ? tg.v : tg.v * 0.5) : 0) }; };
  const left = [pghead("영향력"), h("h3", null, "마을"),
    h("div", { class: "plist" }, towns.map((tid) => { const t = tInfo(tid); return pickRow(infSel === "t:" + tid, () => { infSel = "t:" + tid; renderWin(); }, [h("span", { class: "pnm" }, h("b", null, W.towns[tid].name), h("span", { class: "faint" }, t.st)), meter(t.v / 100, "#c8963a")]); })),
    nats.length ? [h("h3", null, "나라"), h("div", { class: "plist" }, nats.map((nid) => pickRow(infSel === "n:" + nid, () => { infSel = "n:" + nid; renderWin(); }, [h("span", { class: "pnm" }, h("b", null, A.nationName(W, nid))), meter(A.nationInfluence(p, nid) / 100, "#c8963a")])))] : null];
  let right;
  if (infSel.startsWith("t:")) {
    const tid = infSel.slice(2), T = W.towns[tid], t = tInfo(tid), ch = T.chief !== null && T.chief !== undefined ? W.npcs[T.chief] : null;
    const rank = W.residents(tid, true).filter((x) => A.isAdult(x)).sort((a, b) => A.influence(b, tid) - A.influence(a, tid)).indexOf(p) + 1;
    const N = W.nations && W.nations[T.nation], k = N && N.ruler !== null && N.ruler !== undefined ? W.npcs[N.ruler] : null;
    right = [pghead(T.name), h("div", { class: "bigmeter" }, meter(t.v / 100, "#c8963a")), h("div", { class: "bioline gold", style: "text-align:center" }, t.st),
      t.here ? [h("h3", null, "영향력 요인"), h("div", { class: "lines" },
        h("div", { class: "line" }, h("span", { class: "t" }, `주민 평판: ${tg2word(t.tg.rel)}`)),
        h("div", { class: "line" }, h("span", { class: "t" }, `직책: ${t.tg.office ? (t.tg.why.length ? t.tg.why.join(", ") : "있음") : "없음"}`)),
        h("div", { class: "line" }, h("span", { class: "t" }, `지지자: ${t.tg.follow ? `${t.tg.follow}명` : "없음"}`)))] : null,
      h("h3", null, "활동"), h("div", { class: "lines" },
        h("div", { class: "line" }, h("span", { class: "t" }, `마지막 활동: ${t.d === null ? "없음" : t.d === 0 ? "오늘" : `${t.d}일 전`}`)),
        t.here && rank ? h("div", { class: "line" }, h("span", { class: "t" }, `마을 영향력 ${rank}위`)) : null,
        ch ? h("div", { class: "line" }, h("span", { class: "t" }, ch === p ? "내가 이 마을의 촌장이다." : `촌장: ${ch.name}`)) : null,
        k && k.alive && k.town === tid ? h("div", { class: "line" }, h("span", { class: "t" }, `국왕 거주지: ${N.rulerTitle || "국왕"} ${k.name}`)) : null),
      h("p", { class: "faint" }, `이 마을에 살면서 최근 ${A.INF_ACTIVE}일 안에 기록에 남을 활동을 하면 오른다. 떠나거나 활동을 쉬면 줄어든다. 마을에서 가장 높으면 촌장으로 추대된다.`)];
  } else {
    const nid = infSel.slice(2), N = W.nations[nid], king = N.ruler !== null && N.ruler !== undefined ? W.npcs[N.ruler] : null;
    right = [pghead(A.nationName(W, nid)), h("div", { class: "bigmeter" }, meter(A.nationInfluence(p, nid) / 100, "#c8963a")),
      king && king.alive ? h("div", { class: "who" }, h("span", { class: "pframe sm" }, portraitCanvas(king, 48)), h("div", { class: "bioline" }, `${N.rulerTitle || "국왕"} ${king.name}`)) : null];
  }
  return [spread(left, right)];
}
function winMissions() {   /* 왼쪽 쪽: 미션 줄(마친 미션은 접어 둠), 오른쪽 쪽: 한 건 자세히 + '길 안내' 버튼 하나 */
  const e = G.ext(W), act = e.missions.filter((m) => !m.done && !m.quiet), done = e.missions.filter((m) => m.done).slice(-10).reverse();
  const due = Object.values(W.towns).flatMap((t) => [...G.boxAt(W, t.id).list.map(([k, v]) => [`${t.name} 길드`, k, v]), ...(G.tillAt(W, t.id).gold > 0 ? [[`${t.name} 일터`, "수입", G.tillAt(W, t.id).gold]] : [])]);
  const job = G.workNow(W);
  if (misSel === "job" ? !job : !act.some((m) => m.id === misSel)) misSel = job ? "job" : (act.find((m) => m.id === e.nav) || act[0] || {}).id ?? null;
  const left = [pghead("미션", h("span", null, `부탁 ${act.filter((m) => !["story", "arc", "report"].includes(m.type) && !m.ready).length} / 6`)),
    job ? h("div", { class: "plist" }, pickRow(misSel === "job", () => { misSel = "job"; renderWin(); }, [h("span", { class: "mark" }, "▸"), h("span", { class: "pnm" }, h("b", null, job.name), h("span", { class: "faint" }, job.now))], "mrow")) : null,
    act.length ? h("div", { class: "plist" }, act.map((m) => pickRow(misSel === m.id, () => { misSel = m.id; renderWin(); }, [
      h("span", { class: "mark" }, e.nav === m.id && !job ? "▸" : "·"), h("span", { class: "pnm" }, h("b", null, S.missionTitle(W, m)), h("span", { class: "faint" }, [S.missionWhere(W, m), m.reward ? `금화 ${m.reward}` : ""].filter(Boolean).join(" · ")))], "mrow")))
      : job ? null : h("p", { class: "faint" }, "진행 중인 미션이 없다. 게시판을 보거나 이웃의 부탁을 들어 보자."),
    done.length ? [h("button", { class: "foldbtn", type: "button", "aria-expanded": String(misDone), onclick: () => { misDone = !misDone; renderWin(); } }, `완료한 미션 ${done.length} ${misDone ? "▾" : "▸"}`),
      misDone ? h("div", { class: "lines" }, done.map((m) => h("div", { class: "line" }, h("span", { class: "d" }, W.date(m.day)), h("span", { class: "t faint" }, `${m.gaveUp ? "(포기) " : m.failed ? "(실패) " : m.off ? "(취소) " : ""}${S.missionTitle(W, m)}`)))) : null] : null,
    due.length ? [h("h3", null, "받을 돈"), h("div", { class: "lines" }, due.map(([at, what, v]) => h("div", { class: "line" }, h("span", { class: "d" }, at), h("span", { class: "t" }, `${what} ${v}닢`))))] : null];
  if (misSel === "job") {
    const n = W.npcs[job.who];
    return [spread(left, [pghead(job.name), n ? h("div", { class: "who" }, h("span", { class: "pframe sm" }, portraitCanvas(n, 48)), h("div", null, h("div", { class: "bioline" }, n.name), h("div", { class: "faint" }, W.towns[n.town].name))) : null,
      job.note ? h("div", { class: "faint" }, job.note) : null, job.now ? h("div", { class: "todo" }, "▸ ", job.now) : null,
      job.list.length > 1 ? [h("h3", null, "진행"), h("div", { class: "lines" }, job.list.map((q) => h("div", { class: "line" }, h("span", { class: "d" }, q.done ? "완료" : q.on ? "진행 중" : ""), h("span", { class: "t" + (q.done ? " faint" : "") }, `${q.t} ${q.n || ""}`.trim()))))] : null])];
  }
  const m = act.find((x) => x.id === misSel);
  if (!m) return [spread(left, [pghead("　")])];
  const giver = m.from !== null && m.from !== undefined ? W.npcs[m.from] : null, goal = S.missionGoal(W, m), needs = missionNeeds(m);
  const right = [pghead(S.missionTitle(W, m)),
    giver ? h("div", { class: "who" }, h("span", { class: "pframe sm" }, portraitCanvas(giver, 48)), h("div", null, h("div", { class: "bioline" }, `${giver.name}의 부탁`), h("div", { class: "faint" }, S.missionWhere(W, m)))) : h("div", { class: "faint" }, S.missionWhere(W, m)),
    h("div", { class: "todo" }, "▸ ", goal ? goal.label : m.type === "probe" ? "단서에 맞는 사람 찾기" : "진행 방법을 찾아보자"),
    m.clues && m.clues.length ? [h("h3", null, "단서"), h("div", { class: "lines" }, S.clueLines(W, m).map((c) => h("div", { class: "line" }, h("span", { class: "d" }, c.who), h("span", { class: "t" }, c.t))))] : null,
    needs.length ? [h("h3", null, "필요한 것"), needRows(needs)] : null,
    m.reward ? [h("h3", null, "보상"), h("div", { class: "bstats" }, h("span", { class: "bstat" }, h("i", { class: "ic", style: "background-image:url(ui/ic_coin.png)" }), String(m.reward)))] : null,
    h("div", { class: "pagefoot" },
      m.ready ? null : h("button", { class: "linkbtn danger", type: "button", onclick: () => { S.giveUp(W, m); if (e.nav === m.id) e.nav = null; renderWin(); renderQuests(); } }, "포기"),
      h("button", { class: "wbtn" + (e.nav === m.id ? "" : " gold"), type: "button", "aria-pressed": String(e.nav === m.id), onclick: () => { e.nav = e.nav === m.id ? null : m.id; renderWin(); renderQuests(); } }, e.nav === m.id ? "길 안내 끄기" : "길 안내 켜기"))];
  return [spread(left, right)];
}
let codexCat = "mat", codexSel = null;
function codexEntries(cat) {
  const p = W.player, e = G.ext(W), c = e.codex || {};
  if (cat === "race") return A.racesInWorld(W).map((r) => ({ key: "r:" + r.id, name: r.name }));   /* 겨레 (나라·직업 쪽에서 옮겨 옴) */
  if (cat === "magic" || cat === "tech") {
    const ks = A.CONTENT.knowledge.filter((k) => !!k.lost === (cat === "magic") && p && A.knows(p, k.id)).map((k) => ({ key: "k:" + k.id, name: k.name }));
    if (cat === "tech" && p) ks.unshift({ key: "k:job", name: G.SKILL[p.job].name });
    return ks;
  }
  return Object.keys(c).filter((id) => G.ITEMS[id] && G.catOf(id) === cat).sort((a, b) => c[a].d - c[b].d).map((id) => ({ key: id, name: G.ITEMS[id].name, id }));
}
function codexDetail(key) {   /* 오른쪽 쪽: 큰 아이콘 · 이름 · 분류와 처음 얻은 날 · 수치 · 얻는 법 · 재료 · 쓰이는 곳 */
  const p = W.player, e = G.ext(W);
  const rgrid = (rs) => h("div", { class: "bgrid small" }, rs.map((r) => r.build ? h("span", { class: "bslot", title: r.name }, icon("table", 24)) : h(G.codexHas(W, r.out) ? "button" : "span", { class: "bslot", type: "button", title: G.ITEMS[r.out].name, onclick: G.codexHas(W, r.out) ? () => openWin("codex", r.out) : undefined }, icon(r.out, 24))));
  if (key.startsWith("r:")) {
    const r = A.racesInWorld(W).find((x) => "r:" + x.id === key); if (!r) return [];
    const n = W.alive().filter((x) => x.race === r.id).length, cu = r.culture;
    return [pghead(r.name), ...bigItem(null, r.name, r.mix ? "두 종족의 혼혈" : r.hidden ? "새로 등장한 종족" : ""),
      h("div", { class: "lines" }, h("div", { class: "line" }, h("span", { class: "d" }, "인구"), h("span", { class: "t" }, `${n}명`)),
        cu ? h("div", { class: "line" }, h("span", { class: "d" }, "중요한 가치"), h("span", { class: "t" }, ({ honor: "명예", wealth: "재물", harmony: "조화", lore: "지식", wild: "자연", craft: "기술" })[cu.value])) : null,
        cu ? h("div", { class: "line" }, h("span", { class: "d" }, "명절"), h("span", { class: "t" }, `${cu.festival.season} ‘${cu.festival.name}’`)) : null),
      (() => { const ev = W.events.filter((x) => x && ["race_born", "contact"].includes(x.kind) && x.text.includes(r.name)); return ev.length ? [h("h3", null, "종족의 역사"), h("div", { class: "lines" }, ev.slice(-6).reverse().map((x) => h("div", { class: "line" }, h("span", { class: "d" }, W.date(x.day)), h("span", { class: "t" }, x.text))))] : null; })()];
  }
  if (key.startsWith("k:")) {
    const kid = key.slice(2);
    if (kid === "job") { const sk = G.SKILL[p.job]; return [pghead(sk.name), ...bigItem("skill", sk.name, `직업 기술 · ${W.jobName(p)}`), sk.hint ? h("p", { class: "story" }, sk.hint) : null]; }
    const K = A.KNOW(kid), rs = A.CONTENT.recipes.filter((r) => r.know === kid);
    return [pghead(K.name), ...bigItem(null, K.name, `${K.lost ? "마법" : "기술"} · ${A.SKILL_LV_NAME[Math.max(1, A.skillLv(p, kid))]}`), K.desc ? h("p", { class: "story" }, K.desc) : null, rs.length ? [h("h3", null, "제작 가능"), rgrid(rs)] : null];
  }
  const id = key, it = G.ITEMS[id], ent = (e.codex || {})[id] || { ways: [] };
  const known = G.knownRecipes(W), makes = known.filter((r) => r.out === id), uses = known.filter((r) => r.needs[id]);
  const crop = Object.values(G.CROPS).find((c) => c.item === id || "seed_" + c.item === id || (id === "seed_berry" && c.item === "strawberry"));
  const stat = (ic, v, t) => (v ? h("span", { class: "bstat", title: t }, h("i", { class: "ic", style: `background-image:url(ui/ic_${ic}.png)` }), String(v)) : null);
  return [pghead(it.name), ...bigItem(id, it.name, `${(G.CODEX_CATS.find(([k]) => k === G.catOf(id)) || [, ""])[1]} · ${W.date(ent.d)} 첫 획득`),
    h("div", { class: "bstats" }, stat("fd", it.food, "배부름"), stat("en", it.energy, "기력"), stat("hp", it.heal, "체력"), stat("coin", it.sell, "판매가"), it.weapon ? h("span", { class: "bstat" }, `공격 ${it.weapon}`) : null, crop && it.seed ? h("span", { class: "bstat" }, `${crop.seasons.join("·")} · ${crop.days}일`) : null),
    A.MATS[id] ? [h("h3", null, "품종"), h("p", { class: "story" }, `${G.ITEMS[A.MATS[id].base].name} 대신 쓴다. ${A.MATS[id].how}.`),
      h("h3", null, "산지"), (() => { const k = G.srcKnown(W, id); return k.length ? h("p", null, k.join(", ")) : h("p", { class: "faint" }, "아직 알 수 없다. 시장이나 소식에서 알아낼 수 있다."); })()] : null,
    (() => { const vs = Object.keys(A.MATS).filter((v) => A.MATS[v].base === id && (e.codex || {})[v]); return vs.length ? [h("h3", null, "획득한 품종"), h("div", { class: "lines" }, vs.map((v) => h("button", { type: "button", class: "linkbtn", onclick: () => { codexSel = v; renderWin(); } }, G.ITEMS[v].name)))] : null; })(),
    (e.fishBest || {})[id] ? [h("h3", null, "최대 크기"), h("p", null, `${e.fishBest[id]}cm`)] : null,
    ent.ways.length ? [h("h3", null, "획득 방법"), h("div", { class: "lines" }, ent.ways.map((wy) => h("div", { class: "line" }, h("span", { class: "d" }, wy.how), h("span", { class: "t" }, wy.at.join(", ")))))] : null,
    (() => { const ws = A.CONTENT.works.filter((x) => x.mix && (x.gives || {})[id]), mx = Object.entries(e.mixed || {}).filter(([k, o]) => o === id || ws.some((x) => k.startsWith(x.id + ":")));   /* 솥에 더 넣어 본 것 */
      return mx.length ? [h("h3", null, "추가해 본 재료"), h("div", { class: "lines" }, mx.map(([k, o]) => h("div", { class: "line" }, h("span", { class: "d" }, (([b, t]) => b.split("+").map((x) => G.ITEMS[x].name).join(" · ") + (t ? (t === "late" ? " (끓은 후)" : " (끓기 전)") : ""))(k.split(":")[1].split("|"))), h("span", { class: "t" }, G.ITEMS[o].name))))] : null; })(),
    G.mixDish(id) ? [h("h3", null, "요리 이름"), h("div", { class: "ordrow" }, h("input", { class: "field", maxlength: 12, value: (e.dishName || {})[id] || "", placeholder: G.ITEMS[id].name0 || G.ITEMS[id].name, "aria-label": "요리 이름",   /* 솥에서 찾아낸 맛: 내가 이름을 붙인다 (비우면 원래 이름) */
      onchange: (ev) => { if (G.nameDish(W, id, ev.target.value)) { renderWin(); renderHotbar(true); } } }))] : null,
    makes.length ? [h("h3", null, "재료"), ...makes.map((r) => needRows(Object.entries(r.needs))), makes.some((r) => r.station === "workbench") ? h("p", { class: "faint" }, "집 작업대에서 제작한다.") : null] : null,
    uses.length ? [h("h3", null, "용도"), rgrid(uses)] : null];
}
function winCodex() {   /* 왼쪽 쪽: 분류 탭 + 얻은 것 격자, 오른쪽 쪽: 고른 것 */
  if (!playing()) return [h("p", null, "캐릭터가 없다.")];
  const cats = [...G.CODEX_CATS, ["race", "종족"]];
  const list = codexEntries(codexCat);
  if (!list.some((x) => x.key === codexSel)) codexSel = list[0] ? list[0].key : null;
  const left = [pghead("도감"), ptabs(cats.map(([k, l]) => [k, l]), codexCat, (k) => { codexCat = k; codexSel = null; renderWin(); }),
    list.length ? h("div", { class: "bgrid" }, list.map((x) => h("button", { type: "button", class: "bslot", "aria-pressed": String(codexSel === x.key), title: x.name, onclick: () => { codexSel = x.key; renderWin(); } }, x.id ? icon(x.id, 32) : h("span", { class: "bglyph sm" }, x.name.slice(0, 2)))))
      : h("p", { class: "faint" }, "아직 비어 있다. 새로 얻거나 배우면 등록된다.")];
  return [spread(left, codexSel ? codexDetail(codexSel) : [pghead("　")])];
}
let pTown = "", pJob = "";
function winPeople() {   /* 왼쪽 쪽: 보기 탭 + 찾기 + 얼굴·이름·사이 줄, 오른쪽 쪽: 고른 사람의 인물 수첩 */
  const sc = A.storyScore(W), p = playing() ? W.player : null;
  const list = W.npcs.filter((n) => (pMode === "all" || (pMode === "follow" ? following(n.id) : (pMode === "alive") === n.alive)) && (!pSearch || n.name.includes(pSearch))
      && (!pTown || (n.alive && !n.at_war && n.town === pTown)) && (!pJob || n.job === pJob))
    .sort((a, b) => (following(b.id) - following(a.id)) || (sc.get(b.id) || 0) - (sc.get(a.id) || 0)).slice(0, 80);
  if ((bioId === null || !W.npcs[bioId]) && list.length) bioId = list[0].id;
  const sel = (label, val, opts, set) => h("select", { "aria-label": label, onchange: (e) => { set(e.target.value); renderWin(); } }, opts.map(([v, l]) => h("option", { value: v, selected: val === v }, l)));
  const left = [pghead("인물", h("span", null, `${list.length}명`)),
    ptabs([["alive", "주민"], ["follow", "관심 ★"], ["dead", "고인"]], pMode, (v) => { pMode = v; bioId = null; renderWin(); })   /* 탭을 바꾸면 그 탭의 첫 사람 */,
    h("div", { class: "filters" }, h("input", { type: "search", placeholder: touchMode ? "이름" : "이름 (엔터)", "aria-label": "이름 검색", value: pSearch, onchange: (e) => { pSearch = e.target.value; renderWin(); } }),
      sel("마을", pTown, [["", "모든 마을"], ...Object.values(W.towns).map((t) => [t.id, t.name])], (v) => { pTown = v; }),
      sel("직업", pJob, [["", "모든 직업"], ...A.CONTENT.jobs.map((j) => [j.id, j.name])], (v) => { pJob = v; })),
    h("div", { class: "plist" }, list.map((n) => pickRow(bioId === n.id, () => { bioId = n.id; renderWin(); }, [
      h("span", { class: "pface" }, portraitCanvas(n, 32)),
      h("span", { class: "pnm" }, h("b", null, n.name, n.controller === "player" ? " · 나" : ""), h("span", { class: "faint" }, `${p && A.hiresOf && A.hiresOf(W, p.id).some((x) => x.hand === n.id) ? "내 일꾼 · " : ""}${(() => { const U = A.unionOf && A.unionOf(W, n); return U ? (U.head === n.id ? "조합장 · " : `${U.name} · `) : ""; })()}${W.jobName(n)} · ${n.alive ? (n.at_war ? "전선" : W.towns[n.town].name) : "사망"}`)),
      p && n.id !== p.id ? h("span", { class: "rel" }, relWord(p, n)) : h("span"),
      h("button", { class: "starbtn", type: "button", "aria-pressed": String(following(n.id)), "aria-label": `${n.name} 관심 인물`, onclick: (e) => { e.stopPropagation(); toggleFollow(n.id); renderWin(); } }, following(n.id) ? "★" : "☆")], n.alive ? "" : "dead")))];
  const right = bioId !== null && W.npcs[bioId] ? [bioCard(W.npcs[bioId])] : [pghead("　"), h("p", { class: "faint" }, "왼쪽에서 인물을 선택하면 정보가 표시된다.")];
  return [spread(left, right, "rfirst")];   /* 휴대폰: 고른 사람이 목록 위에 */
}
/** 곳간을 말 세 단계로: 한 사람당 비축이 겨울 날 만큼(40일치)이면 가득, 15일치면 보통, 그보다 적으면 부족 (engine.js FOOD.winter·keep) */
const storeWord = (t, pop) => { const d = (t.store || 0) / Math.max(1, pop); return d >= 40 ? ["가득", "good"] : d >= 15 ? ["보통", "mid"] : ["부족", "bad"]; };
const MOOD = (t, price) => (t.fallen ? ["함락", "bad"] : price >= 4 ? ["기근", "bad"] : t.worry ? ["식량 불안", "mid"] : price >= 2 ? ["식량 부족", "mid"] : Object.entries(t.stock || {}).reduce((a, [id, k]) => a + (G.ITEMS[id] && G.ITEMS[id].food && !G.ITEMS[id].raw ? k : 0), 0) < 5 ? ["음식 부족", "mid"] : ["풍족", "good"]);
const TRAIT_WORDS = [["kindness", 0.68, "다정함"], ["kindness", -0.25, "냉정함"], ["greed", 0.68, "계산적"], ["bravery", 0.72, "용감함"], ["bravery", -0.3, "소심함"], ["ambition", 0.72, "야심가"], ["ambition", -0.2, "소박함"]];
function traitWords(n) { return TRAIT_WORDS.filter(([k, v]) => (v > 0 ? n.traits[k] >= v : n.traits[k] <= -v)).map(([, , l]) => l); }
function meter(v, col) { return h("span", { class: "meter" }, h("span", { style: `width:${Math.round(v * 100)}%;background:${col || "var(--gold)"}` })); }
/** 인물 수첩: 이 사람에 대해 '내가 아는 것'만 보여 준다. 캐릭터가 없으면 신의 시점으로 전부 보인다. */
/* 이야기 (U7, docs/UI_U7_STORY.md): 어떻게 알게 된 일인가. 본 것·신문은 그대로, 들은 것·모르는 것은 '~라고 한다', 내가 한 일은 '나' */
const SRC_WORD = { seen: "목격", rumor: "소문", me: "나" };
function srcMap() { return playing() ? new Map(W.journal.map((j) => [j.e, j.s])) : null; }
function srcOf(e, src) {
  if (!playing() || godView) return "seen";
  const p = W.player; if (e.actor === p.id || e.target === p.id) return "me";
  const s = src && src.get(e.id); if (s === "told") return "rumor"; if (s || p.known.has(e.id)) return "seen"; return "rumor";
}
/* 글 속 이름·곳·직업에 색을 입힌다 (사람 = 파랑, 누르면 그 사람 / 곳 = 초록 / 직업 = 갈색) */
let hiCache = null;
function hiText(t, e) {
  if (!hiCache || hiCache.w !== W) {
    const towns = Object.values(W.towns).map((x) => x.name), jobs = A.CONTENT.jobs.map((j) => j.name);
    hiCache = { w: W, kind: new Map([...towns.map((x) => [x, "place"]), ...jobs.map((x) => [x, "job"])]), re: null, list: [...towns, ...jobs] }; }
  const ppl = [e.actor, e.target].filter((id) => id !== null && id !== undefined && W.npcs[id]).map((id) => W.npcs[id]);
  const words = [...ppl.map((n) => n.name), ...hiCache.list].filter(Boolean).sort((a, b) => b.length - a.length);
  if (!words.length) return t;
  const re = new RegExp(`(${words.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g"), out = [];
  for (const part of t.split(re)) {
    const who = ppl.find((n) => n.name === part), k = who ? "who" : hiCache.kind.get(part);
    out.push(!k ? part : who ? h("button", { class: "hi who", type: "button", onclick: () => { bioId = who.id; pMode = who.alive ? "alive" : "dead"; openWin("people"); } }, part) : h("span", { class: "hi " + k }, part));
  }
  return out;
}
const rumorText = (t) => t.replace(/다\.?$/, "다고 한다");
function memCard(n) {   /* 나와의 기억: 이 사람과 내가 함께 겪은 일 (새것부터) */
  if (!playing() || n.id === W.player.id) return null;
  const p = W.player, src = srcMap(), mem = W.lifeOf(n.id, 0).filter((e) => e.actor === p.id || e.target === p.id).slice(-8).reverse();
  if (!mem.length) return null;
  return h("div", { class: "card soft" }, h("div", { class: "ttl" }, "함께한 기록"), h("div", { class: "lines" }, mem.map((e) => { const m = srcOf(e, src);
    return h("div", { class: "line" + (m === "rumor" ? " rumor" : "") }, h("span", { class: "d" }, W.date(e.day)), h("span", { class: "t" }, m === "rumor" ? rumorText(e.text) : e.text)); })));
}
function restCard(n) {   /* 잠든 이의 쪽 맨 위: 겨레 풍습대로 남은 자리 (묘비·나무·돌무덤·바람 장대·들꽃 봉분·마을 책) */
  const r = G.restOf(W, n.id); if (!r) return h("div", { class: "restcard stone" }, h("b", null, n.name), h("small", null, `${W.date(n.death_day)} 사망`));
  const here = playing() && r.x !== undefined && G.townAt(W.ppos.x, W.ppos.y) === r.town;
  return h("div", { class: "restcard " + r.kind }, h("i", { class: "restpic " + r.kind, "aria-hidden": "true" }),
    h("div", null, h("b", null, r.name), h("small", null, r.age !== undefined ? `${r.died} · 향년 ${r.age}세` : `${r.born} – ${r.died}`), h("small", null, r.job), h("p", null, `“${r.line}”`),
      h("div", { class: "restwhere" }, `${W.towns[r.town] ? W.towns[r.town].name + " · " : ""}${r.where}`,
        here ? h("button", { class: "linkbtn", type: "button", onclick: () => { closeWin(); walkTo(r.x, r.y + 1, null, true); } }, "찾아가기") : null)));
}
/** 행적: 살면서 남을 돕거나 해친 일을 무거운 것부터 (AFTERLIFE.md S2). 남이 모르는 일은 본인 쪽에만 보인다 */
function deedCard(n, title, all) {
  const ls = A.deedLines(n, all).slice(0, 5);
  return ls.length ? h("div", { class: "card soft" }, h("div", { class: "ttl" }, title), h("div", { class: "lines" }, ls.map((d) => h("div", { class: "line" }, h("span", { class: "t" }, d.text))))) : null;
}
/* 비석을 읽으면 화면 위에 새긴 글 (셀레스테 추모비처럼). 잠시 뒤 사라지고, 누르면 바로 닫힌다 */
let stoneT = null;
function showStone(title, lines) {
  const b = $("#stone"); b.replaceChildren(h("b", null, `— ${title} —`), ...lines.filter(Boolean).map((l) => h("p", null, l))); b.hidden = false;
  clearTimeout(stoneT); stoneT = setTimeout(() => { b.hidden = true; }, 7000);
}
function readRest(list) {
  if (list[0].kind === "pole") { showStone("바람 장대", [list.slice(-6).map((r) => r.name).join(" · "), "바람이 되었다"]); return; }
  const r = list[0]; showStone(r.name, [`${r.died} · ${r.age !== undefined ? r.age + "세 · " : ""}${r.job}`, `“${r.line}”`]);
}
/** 알아낸 가치관 · 좋아하는 것 (031): 대화 · 선물로 알게 된 것만 */
function knownLikes(n) {
  const e = G.ext(W), v = (e.knowVal || {})[n.id], it = (e.likes || {})[n.id];
  const ls = [v ? ["중요한 가치", ({ honor: "명예", wealth: "재물", harmony: "조화", lore: "지식", wild: "자연", craft: "기술" })[v]] : null, it && G.ITEMS[it] ? ["좋아하는 선물", G.ITEMS[it].name] : null].filter(Boolean);
  return ls.length ? h("div", { class: "lines" }, ls.map(([d, t]) => h("div", { class: "line" }, h("span", { class: "d" }, d), h("span", { class: "t" }, t)))) : null;
}
function bioCard(n) {
  const hs = Object.entries(n.heritage || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); // 혈통: 섞인 경우에만, 가족 칸 안에
  const mixed = hs.length > 1 ? hs.map(([k, v]) => `${A.RACES[k] ? A.RACES[k].name : k} ${Math.round(v * 100)}%`).join(" · ") : "";
  const p = W.player, pov = playing() && n.id !== p.id;
  const life = W.lifeOf(n.id, 2).filter((e) => !pov || p.known.has(e.id));
  const fam = S.familyList(W, n);
  const canTake = n.alive && A.isAdult(n) && n.controller !== "player";
  const mine = pov ? A.opinion(p, n.id) : 0, theirs = pov ? A.opinion(n, p.id) : 0;
  const acquainted = !pov || Math.abs(mine) >= 8 || Math.abs(theirs) >= 15 || life.some((e) => e.actor === p.id || e.target === p.id) || S.knowsDream(W, n);
  const dreamKnown = n.dream && (!pov || S.knowsDream(W, n));
  const k = G.walkers.get(n.id), here = playing() && k && !k.inside && n.alive && !n.at_war && n.town === G.townAt(W.ppos.x, W.ppos.y);
  const status = !n.alive ? `${W.date(n.death_day)}에 ${n.death_cause} 세상을 떠났다` : n.at_war ? (n.role === "hero" ? "용사로서 전선에 있다" : "전선에서 싸우는 중") : n.jail > 0 ? `${W.towns[n.town].name} 감옥에 갇혀 있다` : `${W.towns[n.town].name}에 산다${G.lifeState(W, n) ? ` · ${G.lifeState(W, n)}` : ""}${here ? ` · 지금 ${G.activity(W, n)}` : ""}`;
  const tag = pov ? S.relTag(p, n) : "";
  const tw = acquainted ? [...traitWords(n), ...(pov ? S.mindTold(W, n) : A.mindsOf(n).map((k) => A.mindWord(n, k, "word")))] : [];
  const dreamBox = h("div", { class: "card soft" }, h("div", { class: "ttl" }, h("span", null, "꿈"), dreamKnown ? h("span", { class: "small muted" }, `${W.ago(n.dream.since)}부터`) : null),
    !n.alive ? h("p", { class: "small muted" }, "이루지 못한 꿈으로 남았다.")
      : !A.isAdult(n) ? h("p", { class: "small muted" }, "아직 어린아이다.")
      : !n.dream ? h("p", { class: "small muted" }, pov && !acquainted ? "아직 모른다. 말을 걸어 ‘꿈이 뭐예요?’라고 물어보자." : "지금은 특별한 꿈이 없다.")
      : dreamKnown ? [h("div", { class: "dream" }, A.dreamName(n)), h("div", { class: "small muted" }, A.DREAMS[n.dream.id].text(n, W, n.dream)), h("div", { class: "row", style: "margin-top:6px" }, meter(A.dreamProgress(n, W), "#8fdc8a"), h("span", { class: "small num" }, `${Math.round(A.dreamProgress(n, W) * 100)}%`))]
      : h("p", { class: "small muted" }, "꿈이 있는 것 같지만 아직 듣지 못했다. ‘꿈이 뭐예요?’라고 물어보자."));
  const relBox = pov ? h("div", { class: "card soft" }, h("div", { class: "ttl" }, h("span", null, "나와의 관계")), h("div", null, relWord(p, n)), knownLikes(n)) : null;   /* 말 한마디만 (relWord) */
  return h("div", { class: "bio" },
    h("div", { class: "biohead" }, portraitCanvas(n, 76),
      h("div", { style: "min-width:0;flex:1" },
        h("div", { class: "bioname" }, h("span", { class: "nm" }, n.name),   /* 관심 인물은 이름 옆 별 하나 (목록의 별과 같은 것) */
          n.id !== (p && p.id) ? h("button", { class: "starbtn", type: "button", "aria-pressed": String(following(n.id)), "aria-label": `${n.name} 관심 인물`, title: "관심 인물의 소식은 작은 일까지 매일 아침 신문에 실린다", onclick: () => { toggleFollow(n.id); renderWin(); } }, following(n.id) ? "★" : "☆") : null),
        h("div", { class: "bioline" }, `${A.RACES[n.race].name} ${A.careerName ? A.careerName(W, n) : W.jobName(n)}${n.side && A.JOBS[n.side] && A.isAdult(n) ? `(부업 ${A.JOBS[n.side].name})` : ""} · ${A.age(n)}세 · 명성 ${Math.round(n.fame)}`),
        h("div", { class: "bioline" }, status),
        n.title ? h("div", { class: "bioline gold" }, n.title) : null,
        n.pioneer ? h("div", { class: "bioline gold" }, `이 세계 최초의 ${A.JOBS[n.pioneer].name}`) : null,
        n.follows !== undefined && n.follows !== null && W.npcs[n.follows] ? h("div", { class: "bioline" }, `${W.npcs[n.follows].name}의 건국에 참여 중`) : null,
        n.bio ? h("div", { class: "bioline quote" }, `“${n.bio}”`) : null,
        h("div", { class: "chips" }, tw.length ? tw.map((t) => h("span", { class: "chip" }, t)) : h("span", { class: "bioline faint" }, pov ? "아직 잘 모르는 인물이다." : ""), n.dream && dreamKnown ? h("span", { class: "chip green" }, "꿈: " + A.dreamName(n)) : null)),
    ),
    !n.alive ? restCard(n) : null,   /* 잠든 이: 풍습대로 남은 자리 (U7) */
    !n.alive ? deedCard(n, "생전의 업적", !pov) : pov ? null : deedCard(n, "주요 업적", true),   /* 산 남의 행적은 '내가 아는 일'로만 안다 */
    dreamBox, relBox, memCard(n),   /* 순서: 머리 → (잠든 곳) → 행적 → 꿈 → 나와의 사이 → 나와의 기억 → 가족 → 내가 아는 일 → 버튼 */
    (fam.length || mixed) ? h("div", { class: "card soft" }, h("div", { class: "ttl" }, "가족"),
      fam.length ? h("div", { class: "faces" }, fam.map((f) => h("button", { class: "facebtn", type: "button", title: f.x.name, onclick: () => { bioId = f.x.id; renderWin(); } }, h("span", { class: "pface" }, portraitCanvas(f.x, 36)), h("span", { class: "fl" }, f.rel + (f.x.alive ? "" : " (사망)"))))) : null,
      mixed ? h("div", { class: "faint" }, `혈통 ${mixed}`) : null) : null,
    h("div", { class: "card soft" }, h("div", { class: "ttl" }, pov ? `내가 아는 ${n.name}의 행적` : "일대기"),
      life.length ? h("div", { class: "lines" }, life.slice(-30).reverse().map((e) => h("div", { class: "line" }, h("span", { class: "d" }, W.date(e.day)), h("span", { class: "t" }, e.text))))
        : h("p", { class: "faint" }, pov ? "아직 아는 내용이 없다." : "기록이 없다.")),
    here || canTake ? h("div", { class: "pagefoot" },   /* 닫기는 창 오른쪽 위 하나뿐 */
      canTake ? h("button", { class: "linkbtn", type: "button", onclick: () => takeOver(n) }, "이 인물로 플레이") : null,
      here ? h("button", { class: "wbtn gold", type: "button", onclick: () => { const id = n.id; closeWin(); walkTo(k.x, k.y, () => openTalk(id)); } }, "대화하러 가기") : null) : null);
}
function winNations() {   /* 왼쪽 쪽: 마계·전쟁 띠 + 나라 줄 (+ 나라 사이), 오른쪽 쪽: 한 나라. 겨레는 도감, 처음 생긴 일은 연대기로 옮겼다 */
  const nations = {};
  for (const t of Object.values(W.towns)) (nations[t.nation] = nations[t.nation] || []).push(t);
  const nm = (id) => A.nationName(W, id), L = A.lordOf(W), R = A.realmOf(W), K = A.kingsMood(W), NW = W.natWar, live = A.liveNations(W);
  const lost = A.lostTowns(W), aim = lost.length && W.war.active ? A.aimOf(W) : null;
  const who = (id) => (W.npcs[id] ? faceBtn(W.npcs[id]) : null);
  const keys = [...Object.keys(nations), ...(live.length > 1 ? ["ties"] : [])];
  if (!keys.includes(natSel)) natSel = keys[0];
  const dreamer = W.alive().find((n) => n.dream && n.dream.id === "nation"), gone = Object.values(W.nations).filter((N) => N.ended !== undefined && N.ended !== null);
  const left = [pghead("나라"),
    h("div", { class: "warband" + (W.war.active ? " war" : "") }, h("b", null, W.war.needLord ? "북쪽 마계" : L.name), h("span", null, W.war.active ? `전쟁 중 · 전선 ${Math.round(W.war.front)}` : "평화"),
      h("div", { class: "faint" }, W.war.needLord ? "이전 마왕이 쓰러진 뒤 새 마왕이 아직 나타나지 않았다." : `성격: ${A.lordWords(L).join(" · ")}. 마계의 물자는 ${A.realmWord(R.wealth)}고 한다.${K.kings.length ? ` 왕들은 ${K.resolve > 0.6 ? "전쟁을 원한다" : K.mercy > 0.6 ? "화친을 바란다" : "신중하다"}.` : ""}${W.war.active ? ` 마탑의 결계는 ${A.wardWord(A.wardOf(W))}.${W.war.drive ? " 총공세가 한창이다." : ""}` : ""}${lost.length ? ` 점령당한 마을은 ${lost.map((t) => t.name).join(", ")}.${aim ? ` 다음은 ${aim.name} 쪽이라고 한다.` : ""}` : ""}`)),
    h("div", { class: "plist" }, Object.entries(nations).map(([nid, ts]) => { const N = W.nations[nid] || {};
      return pickRow(natSel === nid, () => { natSel = nid; renderWin(); }, [h("span", { class: "pnm" }, h("b", null, nm(nid)), h("span", { class: "faint" }, `마을 ${ts.length} · 주민 ${ts.reduce((s, t) => s + W.residents(t.id).length, 0)}`)), h("span", { class: "mood" }, N.founder !== null && N.founder !== undefined ? (N.from ? "독립국" : "신생국") : null)]); }),
      live.length > 1 ? pickRow(natSel === "ties", () => { natSel = "ties"; renderWin(); }, [h("span", { class: "pnm" }, h("b", null, "외교 관계"), h("span", { class: "faint" }, NW ? "왕국 전쟁 중" : "국가 간 우호도"))], "mrow") : null),
    dreamer ? h("p", { class: "faint" }, `${W.towns[dreamer.town].name}의 ${jo(dreamer.name, "이/가")} 새 나라를 세우려 한다. 찾아가서 꿈을 물으면 참여할 수 있다.`) : null,
    gone.length ? h("p", { class: "faint" }, "멸망한 나라: ", gone.map((N) => `${N.name} (${W.date(N.since)} ~ ${W.date(N.ended)})`).join(", ")) : null];
  let right;
  if (natSel === "ties") {
    const pairs = []; for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) pairs.push([live[i], live[j], A.tieOf(W, live[i], live[j])]);
    pairs.sort((x, y) => x[2] - y[2]);
    right = [pghead("외교 관계"),
      NW ? h("div", { class: "warband war" }, h("b", null, `${nm(NW.a)} 대 ${nm(NW.b)}`), h("span", null, NW.front >= 60 ? "열세" : NW.front <= 40 ? "우세" : "접전"), h("div", { class: "faint" }, `${W.towns[NW.town] ? W.towns[NW.town].name + " 쟁탈전 · " : ""}개전 ${W.day - NW.since}일째 · 전사 ${NW.dead[NW.a] || 0}명 대 ${NW.dead[NW.b] || 0}명`)) : null,
      h("div", { class: "lines" }, pairs.map(([a, b, v]) => { const bl = A.tieBaseline(W, a, b), lb = A.bandWithMargin((W.tieBands || {})[a < b ? `${a}|${b}` : `${b}|${a}`], v);
        return h("div", { class: "line" }, h("span", { class: "t" }, h("b", null, `${nm(a)} · ${nm(b)}`), bl.why.length ? h("div", { class: "faint" }, bl.why.slice(0, 2).join(", ")) : null), h("span", { class: "mood " + ({ 우호: "good", 무난: "", 긴장: "mid", 적대: "bad" })[lb] }, lb)); })),
      A.humanWoe(W) > 0.35 ? h("p", { class: "bioline", style: "color:var(--red)" }, "인간 세계가 혼란스럽다. 마계가 이 틈을 노릴 수 있다.") : null];
  } else {
    const N = W.nations[natSel] || {}, ts = nations[natSel], f = N.founder !== null && N.founder !== undefined;
    const king = N.ruler !== undefined && N.ruler !== null && W.npcs[N.ruler] && W.npcs[N.ruler].alive ? W.npcs[N.ruler] : null;
    right = [pghead(nm(natSel)), h("div", { class: "townhead" }, h("span", { class: "faint" }, N.race && A.RACES[N.race] ? `${A.RACES[N.race].name}의 나라` : ""), f ? h("span", { class: "mood big" }, N.from ? `${nm(N.from)}에서 독립` : "신생국") : null),
      h("h3", null, "마을"), h("div", { class: "chips" }, ts.map((t) => h("button", { class: "chip", type: "button", onclick: () => { townSel = t.id; openWin("towns"); } }, t.name))),
      king ? [h("h3", null, N.rulerTitle || "국왕"), h("div", { class: "faces" }, who(king.id))] : null,
      f ? [h("h3", null, "건국자"), h("div", { class: "faces" }, who(N.founder)), h("p", { class: "faint" }, `${W.date(N.since)} 건국${W.npcs[N.founder] && W.npcs[N.founder].title ? ` · ${W.npcs[N.founder].title}` : ""}`)] : null];
  }
  return [spread(left, right)];
}
/** 마을 재고: 지금 있는 마을은 눈앞의 것, 다른 마을은 가 봤거나 짐꾼에게 들은 만큼만 */
function stockLine(t) {
  const p = W.player, here = p && !p.outside && !p.trip && p.town === t.id;
  const seen = here ? { day: W.day, stock: t.stock || {} } : (G.ext(W).stockSeen || {})[t.id];
  if (!seen) return h("div", { class: "small muted" }, "재고: 정보 없음");
  const items = Object.entries(seen.stock).filter(([id]) => G.ITEMS[id]).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const when = here ? "" : ` (${W.day - seen.day === 0 ? "오늘" : W.day - seen.day + "일 전"} ${seen.how && seen.how !== "seen" ? seen.how + "에게 들음" : "직접 확인"})`;
  return h("div", { class: "small muted" }, `재고${when} ${items.length ? items.map(([id, k]) => `${G.ITEMS[id].name} ${k}${here ? `(${A.stockPrice(W, t, id)}닢)` : ""}`).join(" · ") : "없음"}`);
}
function winTowns() {   /* 왼쪽 쪽: 마을 줄, 오른쪽 쪽: 한 마을 (상태 도장 · 숫자 셋 · 시장 · 하는 일 · 이름난 사람 · 요즘 일) */
  const p = playing() ? W.player : null, sc = A.storyScore(W), towns = Object.values(W.towns);
  if (!W.towns[townSel]) townSel = p && W.towns[p.town] ? p.town : towns[0].id;
  const left = [pghead("마을"), h("div", { class: "plist" }, towns.map((t) => { const m = MOOD(t, W.foodPrice(t));
    return pickRow(townSel === t.id, () => { townSel = t.id; renderWin(); }, [h("span", { class: "pnm" }, h("b", null, t.name + (p && p.home === t.id ? " · 내 집" : "")), h("span", { class: "faint" }, `${A.nationName(W, t.nation)} · 주민 ${W.residents(t.id).length}`)), h("span", { class: "mood " + m[1] }, m[0])]); }))];
  const t = W.towns[townSel], res = W.residents(t.id), adults = res.filter(A.isAdult), price = W.foodPrice(t), m = MOOD(t, price);
  const recent = W.events.filter((e) => e && e.town === t.id && e.imp >= 3 && W.day - e.day <= 30 && (!p || p.known.has(e.id))).slice(-3).reverse();
  const notable = adults.slice().sort((a, b) => (sc.get(b.id) || 0) - (sc.get(a.id) || 0)).slice(0, 5);
  const jobs = {}; for (const n of adults) jobs[n.job] = (jobs[n.job] || 0) + 1;
  const here = p && !p.outside && !p.trip && p.town === t.id, seen = here ? { day: W.day, stock: t.stock || {} } : (G.ext(W).stockSeen || {})[t.id];
  const stock = seen ? Object.entries(seen.stock).filter(([id]) => G.ITEMS[id]).sort((a, b) => b[1] - a[1]).slice(0, 8) : [];
  const right = [pghead(t.name), h("div", { class: "townhead" }, h("span", { class: "faint" }, `${A.nationName(W, t.nation)}${t.border ? " · 국경" : ""}`), h("span", { class: "mood big " + m[1] }, m[0])),
    h("div", { class: "bstats" }, h("span", { class: "bstat", title: "주민" }, "주민 ", h("span", { class: "lv num" }, String(res.length))), h("span", { class: "bstat", title: "곳간 비축량 (전 주민이 겨울을 날 수 있으면 가득)" }, "곳간 ", h("span", { class: "lv " + storeWord(t, res.length)[1] }, storeWord(t, res.length)[0])), h("span", { class: "bstat", title: t.tLog ? `지난 계절 수입 ${t.tLog.in} · 지출 ${t.tLog.out}` : "마을 금고" }, "금고 ", h("span", { class: "lv num" }, String(Math.floor(t.treasury || 0))))),   /* 단계 말은 색으로 숫자와 구분 */   /* 먹을 것 사정은 위 도장(넉넉함·빠듯함·굶주림) 하나로. 숫자로 다시 적지 않는다 */
    h("h3", null, here ? "시장 (지금)" : seen ? `시장 (${W.day - seen.day === 0 ? "오늘" : W.day - seen.day + "일 전"} ${seen.how && seen.how !== "seen" ? seen.how + "에게 들음" : "직접 확인"})` : "시장"),
    stock.length ? h("div", { class: "bgrid small" }, stock.map(([id, k]) => h("span", { class: "bslot", title: `${G.ITEMS[id].name} ${k}${here ? ` · ${A.stockPrice(W, t, id)}닢` : ""}` }, icon(id, 24), h("span", { class: "n" }, String(k))))) : h("p", { class: "faint" }, seen ? "물건이 없다." : "직접 방문하거나 짐꾼에게 들어야 알 수 있다."),
    h("h3", null, "직업 분포"), h("div", { class: "chips" }, Object.entries(jobs).sort((a, b) => b[1] - a[1]).map(([j, c]) => h("span", { class: "chip" }, `${A.JOBS[j].name} ${c}`))),
    t.agri && (t.agri.ids.length || t.agri.breed) ? h("p", { class: "faint" }, `농법 ${t.agri.ids.map((id) => (A.CONTENT.innovations.find((x) => x.id === id) || {}).name).join("·")}${t.agri.breed ? ` · ${t.agri.breed}대 개량` : ""}`) : null,
    h("h3", null, "주요 인물"), h("div", { class: "faces" }, notable.map((n) => faceBtn(n, (following(n.id) ? "★ " : "") + n.name))),
    h("h3", null, "최근 소식"), recent.length ? h("div", { class: "lines" }, recent.map((e) => h("div", { class: "line" }, h("span", { class: "d" }, W.ago(e.day)), h("span", { class: "t" }, e.text)))) : h("p", { class: "faint" }, p ? "아직 들은 소식이 없다." : "최근 소식이 없다.")];
  return [spread(left, right)];
}
function takeOver(n) {
  G.liveAs(W, n);
  view.cam = { x: W.ppos.x, y: W.ppos.y }; speed = 1; obsRun = false; waitKid = null; hotSig = ""; $("#bl").dataset.pid = ""; bornMode = null;
  S.welcomePaper(W);
  autosave(); closeWin();
}
let chronTown = "all";
function winChron() {   /* 왼쪽 쪽: 마을 탭 + 해 목록 + 원한의 사슬·처음 생긴 일, 오른쪽 쪽: 고른 것 */
  const all = W.chronicle.slice().reverse().map((id) => W.events[id]).filter(Boolean);
  const towns = [...new Set(all.map((e) => e.town).filter((t) => t && W.towns[t]))];
  if (chronTown !== "all" && !towns.includes(chronTown)) chronTown = "all";
  const evs = all.filter((e) => chronTown === "all" || e.town === chronTown).slice(0, 400);
  const yearOf = (e) => (String(W.date(e.day)).match(/^(\d+)년/) || [])[1] || "?";
  const years = []; for (const e of evs) { const y = yearOf(e); if (!years.length || years[years.length - 1].y !== y) years.push({ y, list: [] }); years[years.length - 1].list.push(e); }
  if (!(chronSel === "feud" || chronSel === "first" || years.some((g) => g.y === chronSel))) chronSel = years[0] ? years[0].y : "first";
  const left = [pghead("연대기"),
    towns.length > 1 ? ptabs([["all", "전체"], ...towns.map((t) => [t, W.towns[t].name])], chronTown, (v) => { chronTown = v; renderWin(); }) : null,
    years.length ? h("div", { class: "plist" }, years.map((g) => pickRow(chronSel === g.y, () => { chronSel = g.y; renderWin(); }, [h("span", { class: "pnm" }, h("b", null, `${g.y}년`)), h("span", { class: "faint" }, `${g.list.length}건`)]))) : h("p", { class: "faint" }, chronTown === "all" ? "아직 기록된 사건이 없다." : "이 마을에는 아직 기록된 사건이 없다."),
    h("div", { class: "plist", style: "margin-top:10px" },
      pickRow(chronSel === "feud", () => { chronSel = "feud"; renderWin(); }, [h("span", { class: "pnm" }, h("b", null, "복수의 역사"))], "mrow"),
      pickRow(chronSel === "first", () => { chronSel = "first"; renderWin(); }, [h("span", { class: "pnm" }, h("b", null, "새로 생긴 직업"))], "mrow"))];
  const whoL = (id) => (id !== undefined && id !== null && W.npcs[id] ? h("button", { class: "linkbtn", type: "button", onclick: () => { bioId = id; openWin("people"); } }, W.npcs[id].name) : null);
  let right;
  if (chronSel === "feud") { const chains = A.feuds(W, 5);
    right = [pghead("복수의 역사"), chains.length ? chains.map((ch) => h("div", { class: "lines chain" }, ch.map((e) => h("div", { class: "line" }, h("span", { class: "d" }, W.date(e.day)), h("span", { class: "t" + (e.kind === "vow" ? " faint" : "") }, e.text))))) : h("p", { class: "faint" }, "아직 이어진 복수가 없다.")];
  } else if (chronSel === "first") { const born = W.events.filter((e) => e && e.kind === "job_born");
    right = [pghead("새로 생긴 직업"), born.length ? h("div", { class: "lines" }, born.map((e) => h("div", { class: "line" }, h("span", { class: "d" }, W.date(e.day)), h("span", { class: "t" }, e.text)))) : h("p", { class: "faint" }, "아직 없다. 수요가 쌓이면 누군가 새 직업을 시작한다."),
      h("p", { class: "faint" }, `아직 등장하지 않은 직업: ${A.CONTENT.jobs.filter((j) => !W.jobOpen(j.id)).map((j) => j.name).join(", ") || "없음"}`)];
  } else { const g = years.find((x) => x.y === chronSel), src = srcMap(), list = g.list.slice().reverse();   /* 한 해 = 책 한 장: 일어난 차례대로, 첫 글자는 머리글자 */
    let season = null;   /* 계절마다 작은 머리말, 줄에는 날만 */
    right = [pghead(`${chronSel}년의 기록`), h("div", { class: "chapter" }, list.map((e) => { const m = srcOf(e, src), t = m === "rumor" ? rumorText(e.text) : e.text;
      const d = W.date(e.day).replace(/^\d+년 /, ""), se = d.split(" ")[0], head = se !== season ? h("h4", { class: "cseason" }, se) : null; season = se;
      return [head, h("p", { class: "cline " + m }, hiText(t, e), " ", h("span", { class: "cwhen" }, d.replace(/^\S+ /, "")), h("span", { class: "cmark " + m }, SRC_WORD[m]))]; }))];
  }
  return [spread(left, right)];
}
let helpSel = null;
const KB = [["Tab", "Q", "W", "E", "R"], ["A", "S", "D", "F", "G", "H"], ["Shift", "Z", "X", "C", "V"]];
const KB_WORD = { W: "이동", E: "상호작용", Shift: "달리기", Tab: "수첩", H: "안내", F: "공격" };
function winHelp() {   /* 수첩 '안내' 장: 왼쪽 쪽 조작(키보드 그림, 쓰는 키에 한 단어), 오른쪽 쪽 지금까지 본 쪽지 (docs/UI_TUTORIAL.md) */
  const k = (a, b) => [h("span", null, a.split(" ").map((x) => h("kbd", null, x))), h("span", null, b)];
  const kw = mouseMode() ? (playing() && G.myMagic(W).length ? { ...KB_WORD, Q: "마법", W: "마법", E: "마법" } : { ...KB_WORD, W: "", Q: "미션" }) : settings.keys === 1 ? KB_WORD : { ...KB_WORD, W: "", A: "마법", S: "마법", D: "마법" }, lit = new Set([...(settings.keys === 1 ? ["W", "A", "S", "D"] : []), ...Object.keys(kw).filter((x) => kw[x])]);
  const left = [pghead("조작"),
    touchMode ? h("div", { class: "lines" }, [["조이스틱", "이동"], ["큰 버튼", "상호작용 (버튼에 표시된 행동)"], ["공격", "앞에 있는 상대 공격"], ["달리기", "켜고 끄기 (기력 소모)"], ["단축바", "도구 선택"], ["수첩 아이콘", "수첩 열기"]].map(([a, b]) => h("div", { class: "line" }, h("span", { class: "d" }, a), h("span", { class: "t" }, b))))
      : [h("div", { class: "kbd" }, KB.map((row, r) => h("div", { class: "kbrow", style: `margin-left:${r * 16}px` }, row.map((x) => h("span", { class: "kb" + (lit.has(x) ? " on" : "") + (x.length > 1 ? " wide" : "") }, h("kbd", null, x), kw[x] ? h("small", null, kw[x]) : null)))),
          h("div", { class: "kbrow" }, h("span", { class: "kb on space" }, h("kbd", null, "Space"), h("small", null, "공격")))),
        h("p", { class: "faint" }, mouseMode() ? `우클릭: 땅은 이동 · 사람과 물건은 상호작용 · 적은 공격 · ${playing() && G.myMagic(W).length ? "Q W E 마법(누르고 좌클릭) · " : ""}Space 공격 · 도구 (싸움에선 구르기) · 1 ~ 0 단축바 · 휠 확대` : `${settings.keys === 1 ? "W A S D" : "방향키"} 걷기 · ${magicKeyList().join(" ").toUpperCase()} 마법 · 1 ~ 0 단축바 · 휠 확대`)],
    h("details", { class: "morekeys" }, h("summary", null, "더 보기"), h("div", { class: "keys" }, k(settings.keys === 1 ? "W A S D" : "← ↑ ↓ →", "걷기"), k(magicKeyList().join(" ").toUpperCase(), "장착한 마법 3개"), k("Shift", "달리기 (기력 소모). 전투 중에는 구르기"), k("E", "상호작용: 사람에게 말 걸기, 건물 들어가기, 들고 있는 도구 사용. Enter로도 된다"), k("Space", "공격·도구 사용: 가까운 짐승을 먼저 공격한다. 주문을 준비했으면 6칸 안의 짐승에게 시전한다. 맨손이면 주먹으로 공격한다 (줍기는 E)"), k("Z X V G", "마법 칸 (마법을 익히면 생긴다. ‘나’ 창에서 특기·속성 바꾸기를 넣는다)"), k("F", "공격: 도구를 들고 있어도 주먹으로 공격한다. 주민과 가축을 공격하면 수배된다"), k("1 … 0", "단축바 고르기"),
      ...(mouseMode() ? [k("우클릭", "땅은 이동 · 사람과 물건은 상호작용 · 적은 공격 (누르고 있으면 계속 이동)"), k("좌클릭", "조준한 마법 시전 · 인물 정보 보기")] : [k("좌클릭", "도구 사용 · 이동 · 말 걸기"), k("우클릭", "이동")]), k("휠", "확대 · 축소"), k("C I K R Q", "나: 정보·가방·제작·관계·미션"), k("N J", "소식: 신문·이야기"), k("P T", "세계: 인물·마을"), k("M B H", "지도 · 도감 · 도움말"), k("Esc", "창 닫기")))];
  const t = playing() ? tut() : { tips: {} }, seen = Object.keys(TIPS).filter((id) => t.tips[id]);
  if (!seen.includes(helpSel)) helpSel = seen[0] || null;
  const right = [pghead("확인한 안내"),
    seen.length ? h("div", { class: "plist" }, seen.map((id) => pickRow(helpSel === id, () => { helpSel = id; renderWin(); }, [h("span", { class: "tpic sm", style: `background-image:url(${TIPS[id][2]})` }), h("span", { class: "pnm" }, h("b", null, TIPS[id][0]))]))) : h("p", { class: "faint" }, "새로운 안내를 확인하면 여기에 저장돼요."),
    helpSel ? tipCard(helpSel, true) : null,
    playing() ? h("div", { class: "pagefoot" }, h("button", { class: "linkbtn", type: "button", onclick: () => { t.off = !t.off; renderWin(); renderCards(); } }, t.off ? "안내 켜기" : "안내 끄기")) : null];
  return [spread(left, right)];
}
/* 태어나기. 이 세계에 이미 내 인물이 있었다면(죽었거나 바꾸려는 경우) 기본은 '새로운 세계에서 처음부터'.
 * 새 세계는 새 저장 칸에 만든다(칸이 가득 차면 만들지 않고 하나를 지우라고 알린다). 원하면 '이 세계에서 이어 살기'도 고를 수 있다. */
let bornMode = null;
// ------------------------------------------------------------ 직업 만들기
let jmDraft = null;
function winJobMake() {
  const p = W.player, d = jmDraft || (jmDraft = G.jobDraft(W, null)), wd = d.work, J = G.JOBMAKE;
  const re = () => renderWin(), touch = () => { d.tried = false; const box = $("#jmErr"); if (box) box.replaceChildren(...errView()); };
  const errView = () => { const er = G.checkJobDraft(W, d); return er.length ? er.map((x) => h("li", null, x)) : [h("li", { class: "ok" }, d.tried ? "등록할 수 있다" : "테스트를 마치면 등록할 수 있다")]; };
  const sel = (val, opts, set, label) => h("select", { class: "field", "aria-label": label, onchange: (e) => { set(e.target.value); d.tried = false; re(); } }, opts.map(([v, l]) => h("option", { value: v, selected: String(val) === String(v) }, l)));
  const txt = (val, max, set, ph) => h("input", { class: "field", value: val, maxlength: max, placeholder: ph, oninput: (e) => { set(e.target.value); touch(); } });
  const known = A.knownSkills(p).map((k) => [k, A.KNOW(k).name]);
  const tools = Object.keys(G.HANDS).filter(G.toolReady).map((t) => [t, G.HANDS[t].name]);
  const items = Object.keys(G.ITEMS).filter((id) => G.codexHas(W, id)).map((id) => [id, G.ITEMS[id].name]);
  const bagRow = (bag, label) => {
    let pick = items[0] ? items[0][0] : "", n = 1;
    return h("div", { class: "jmrow" }, h("span", { class: "small muted" }, label),
      h("div", { class: "chips" }, Object.entries(bag).map(([id, k]) => h("button", { type: "button", class: "chip", onclick: () => { delete bag[id]; d.tried = false; re(); }, "aria-label": `${G.ITEMS[id].name} 빼기` }, `${G.ITEMS[id].name} ×${k} ✕`))),
      items.length ? h("div", { class: "jmadd" }, h("select", { class: "field", "aria-label": label + " 고르기", onchange: (e) => { pick = e.target.value; } }, items.map(([v, l]) => h("option", { value: v }, l))),
        h("input", { class: "field num", type: "number", min: 1, max: 9, value: 1, "aria-label": "수량", oninput: (e) => { n = Math.max(1, Math.min(9, +e.target.value || 1)); } }),
        h("button", { type: "button", class: "wbtn", onclick: () => { if (pick) { bag[pick] = n; d.tried = false; re(); } } }, "추가")) : h("span", { class: "small muted" }, "도감에 있는 물건만 고를 수 있다"));
  };
  const trialHost = h("div", { class: "jmtrial" });
  const startTrial = () => {
    const er = G.checkJobDraft(W, d).filter((x) => !/금화/.test(x));
    if (er.length) { toast(er[0], "warn"); return; }
    const wk = G.draftWork(d, "draft", "draft");
    trialHost.hidden = false;
    setTimeout(() => trialHost.scrollIntoView({ block: "nearest" }), 50);
    Sims.run(trialHost, wk, A.workLv(p, wk), (res) => { if (res) { d.tried = true; d.trialQ = res.scores ? A.workQuality(wk, res.scores) : null; } trialHost.hidden = true; re(); }, { client: null, vocab: A.KNOW(d.skill).vocab || null, me: p });
  };
  return [
    !d.addTo ? h("section", { class: "jm" }, h("h3", null, "직업"),
      h("div", { class: "jmgrid" },
        h("label", null, "이름", txt(d.name, 10, (v) => { d.name = v; }, "예: 향 조향사")),
        h("label", null, "기반 기술", sel(d.skill, known, (v) => { d.skill = v; }, "기반 기술")),
        h("label", null, "일터", sel(d.place, J.places, (v) => { d.place = v; }, "일터")),
        h("label", null, "모자", sel(d.hat, J.hats, (v) => { d.hat = v; }, "모자")),
        h("label", null, "손에 든 도구", sel(d.prop || "", J.props, (v) => { d.prop = v; }, "손에 든 도구"))),
      h("div", { class: "jmrow" }, h("span", { class: "small muted" }, "색"), h("div", { class: "swatches" }, J.colors.map((c) => h("button", { type: "button", class: "swatch", style: `background:${c}`, "aria-pressed": String(d.color === c), "aria-label": c, onclick: () => { d.color = c; re(); } }))))) 
      : h("p", { class: "muted small" }, `${A.JOBS[d.addTo].name}에 업무를 추가한다.`),
    h("section", { class: "jm" }, h("h3", null, "업무"),
      h("div", { class: "jmgrid" },
        h("label", null, "업무 이름", txt(wd.name, 12, (v) => { wd.name = v; }, "예: 향 섞기")),
        h("label", null, "소요 시간", sel(wd.mins, J.mins.map((m) => [m, m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? " 30분" : ""}` : `${m}분`]), (v) => { wd.mins = +v; }, "시간")),
        h("label", null, "업무 종류", sel(wd.kind, [["make", "제작 (재료 → 물건)"], ["serve", "서비스 (손님 응대)"]], (v) => { wd.kind = v; }, "종류")),
        wd.kind === "serve" ? h("label", null, "내용", sel(wd.serve, Object.entries(J.serve).map(([k, s]) => [k, s.name]), (v) => { wd.serve = v; wd.client = ""; }, "서비스")) : h("span")),
      wd.kind === "make" ? [bagRow(wd.needs, "재료"), bagRow(wd.gives, "결과물"),
        h("div", { class: "small muted" }, `가치: 결과 ${Math.round(G.itemValue(wd.gives))} ≤ 재료 ${Math.round(G.itemValue(wd.needs))} + 인건비 ${Math.round(wd.mins / 30)}`)]
        : wd.serve === "bond" ? h("label", { class: "jmone" }, "손님", sel(wd.client || "foreign", [["foreign", "다른 나라 사람"], ...A.racesInWorld(W).map((r) => ["race:" + r.id, r.name])], (v) => { wd.client = v; }, "손님")) : null),
    h("section", { class: "jm" }, h("h3", null, `단계 ${wd.steps.length} / ${J.maxSteps}`),
      wd.steps.map((s, i) => h("div", { class: "jmstep" }, h("b", null, String(i + 1)),
        txt(s.name, 10, (v) => { s.name = v; }, G.HANDS[s.tool] ? G.HANDS[s.tool].name : "단계 이름"),
        sel(s.tool, tools, (v) => { s.tool = v; }, "조작"), sel(s.level, J.levels.map(([l], k) => [k, l]), (v) => { s.level = +v; }, "난이도"),
        h("button", { type: "button", class: "wbtn", disabled: wd.steps.length <= 1, "aria-label": `${i + 1}단계 삭제`, onclick: () => { wd.steps.splice(i, 1); d.tried = false; re(); } }, "삭제"),
        h("div", { class: "small muted howline" }, G.HANDS[s.tool] ? G.HANDS[s.tool].how : ""))),
      wd.steps.length < J.maxSteps ? h("button", { type: "button", class: "wbtn", onclick: () => { wd.steps.push({ name: "", tool: tools[0][0], level: 1 }); d.tried = false; re(); } }, "단계 추가") : null),
    h("section", { class: "jm" }, h("ul", { class: "jmerr", id: "jmErr" }, errView()), trialHost,
      h("div", { class: "jmbtns" },
        h("button", { type: "button", class: "wbtn", onclick: startTrial }, "테스트"),
        h("button", { type: "button", class: "wbtn gold", disabled: !d.tried || G.checkJobDraft(W, d).length > 0, onclick: () => {
          const r = G.createJob(W, d); toast(r.text, r.ok ? "good" : "warn"); if (r.ok) { jmDraft = null; autosave(); closeWin(); renderAll(); } } }, d.addTo ? "업무 등록하기" : `등록하기 (금화 ${J.cost})`))),
  ];
}
function birth(opts) {
    G.newLife(W, opts);
    if (opts.look) { W.player.gender = opts.gender; W.player.look = { ...(W.player.look || {}), ...opts.look }; W.player.look.sig = lookSig(W.player.look); }   /* 거울에서 고른 생김새 */
    else if (opts.gender) { W.player.gender = opts.gender; const L = W.player.look || {}; const pool = opts.gender === "여자" ? ["long", "pony", "bun", "bob"] : opts.gender === "남자" ? ["short", "spiky", "curly"] : null; if (pool && !pool.includes(L.style)) W.player.look = { ...L, style: pool[Math.floor(Math.random() * pool.length)] }; } // 부를 말에 따라 머리 모양
    view.cam = { x: W.ppos.x, y: W.ppos.y }; speed = settings.speed; obsRun = false; hotSig = ""; $("#bl").dataset.pid = ""; bornMode = null; waitKid = null;
    S.takeOrigin(W, opts.origin); S.welcomePaper(W); S.firstWord(W, S.beginStory(W));   /* 첫 일은 촌장이 다가와 대화로 말한다 (길 안내가 켜진다) */
    autosave(); closeWin(); renderCards();   /* 조작은 왼쪽 위 조작 카드가 알려 준다 (docs/UI_TUTORIAL.md) */
  }
/* 새 삶: 직업을 고르는 서류 대신, 고른 마을의 촌장과 마주 앉는다. 촌장이 이름·겨레·부를 말·잘하는 일을 묻고,
 * 같은 일 하는 선배가 있으면 그 사람에게, 없으면 자기가 일러 주겠다며 여관 방을 내준다. 새 세계는 마을을 고르는 순간 빚는다 */
let iv = null; // 면담 { mode, step: town|name|race|gender|look|origin|done, town, name, race, gender, look, origin, busy }
const originPerk = (o) => (o.id === null ? "" : [o.skill ? A.KNOW(o.skill).name : "", o.gold ? `금화 ${o.gold}닢` : "", ...Object.entries(o.bag || {}).map(([id, k]) => `${G.ITEMS[id].name}${k > 1 ? ` ${k}` : ""}`), o.friends ? `아는 사람 ${o.friends}명` : "", o.towns ? `가 본 마을 ${o.towns}곳` : "", o.foe ? "빚쟁이" : ""].filter(Boolean).join(" · "));   /* 이 출신이면 가지고 시작하는 것 */
const JOB_ASK_WORD = { farmer: "작물을 재배해 판매한다", baker: "빵을 구워 판매한다", blacksmith: "도구와 무기를 만든다", merchant: "물건을 사고판다", guard: "마을을 순찰하고 지킨다", adventurer: "마을 밖을 탐험한다", alchemist: "약초로 약을 만든다", priest: "기도하고 주민을 돌본다", cook: "요리를 만들어 판매한다", jeweler: "보석을 세공한다", doctor: "환자를 치료한다", builder: "집과 시설을 짓는다", courier: "편지와 물건을 배달한다", mercenary: "보수를 받고 싸운다", herder: "가축을 기른다", tailor: "옷을 만들고 수선한다" };
const RACE_WORD = (r) => [r.lifespan ? `수명 ${r.lifespan[0]}~${r.lifespan[1]}년` : "", r.adultAge ? `${r.adultAge}세에 성인` : "", r.traits && r.traits.bravery > 0.1 ? "용감함" : r.traits && r.traits.kindness > 0.05 ? "너그러움" : r.traits && r.traits.greed > 0.05 ? "계산에 밝음" : ""].filter(Boolean).join(" · ");
/* 거울 (docs/UI_CHARACTER.md): 겨레를 고른 뒤 생김새를 고른다. 자리·고를 거리는 A.CONTENT.lookSlots·wardrobe에서 그리므로
 * 목록에 한 줄을 더하면 여기에도 저절로 생긴다. 고른 값은 iv.look에 두었다가 태어날 때 W.player.look에 얹는다 */
let mirTab = "머리";
const nickName = () => {   /* 꾸밈말 + 이름말 + 두 자리 수, 이 세계에 없는 이름 */
  const N = A.CONTENT.nick, used = new Set((W ? W.npcs : []).map((n) => n.name));
  for (let i = 0; i < 30; i++) { const nm = pick1(N.a) + pick1(N.b); if (nm.length <= 10 && !used.has(nm)) return nm; }
  return pick1(N.b) + String(Math.floor(Math.random() * 100));
};
const lookSig = (L) => { const t = JSON.stringify(L, (k, v) => (k === "sig" ? undefined : v)); let x = 7; for (let i = 0; i < t.length; i++) x = (x * 31 + t.charCodeAt(i)) | 0; return "m" + (x >>> 0).toString(36); };
const hexHsl = (hx) => { const r = parseInt(hx.slice(1, 3), 16) / 255, g = parseInt(hx.slice(3, 5), 16) / 255, b = parseInt(hx.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l]; const s2 = d / (1 - Math.abs(2 * l - 1)); let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; return [(hh + 360) % 360, s2, l]; };
const hslHex = (hh, s2, l) => { const c = (1 - Math.abs(2 * l - 1)) * s2, x = c * (1 - Math.abs(((hh / 60) % 2) - 1)), m = l - c / 2, [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join(""); };
/** 처음 보여 줄 외형: 마주 앉은 촌장과 머리 모양이 같으면 다시 고른다 */
const firstLook = (chief) => { let L; for (let i = 0; i < 12; i++) { L = A.randomLook({ race: iv.race }); if (!chief.look || L.style !== chief.look.style) break; } return L; };
function mirPerson(L) {   /* 미리보기용 사람 (세계에는 넣지 않는다) */
  const r = A.RACES[iv.race] || {}, look = { ...L }; look.sig = lookSig(look);
  return { id: 900001, race: iv.race, job: null, grown: true, age_days: (A.adultAge(iv.race) + 3) * 120, lifespan: (r.lifespan || [70])[1] || 70, look, controller: "player" };
}
const mirHow = (it) => { const f = it.from || ""; if (f.startsWith("job:")) { const j = A.JOBS[f.slice(4)]; return j ? `${j.name} 직업 전용` : "직업 전용"; } return f === "hero" ? "영웅 전용" : f === "shop" ? "상점 판매" : "추후 해금"; };
const diceBtn = (label, go) => h("button", { class: "dicebtn", type: "button", title: label, "aria-label": label, onclick: go }, h("img", { src: "ui/ic_dice.png", alt: "" }));
function mirRedraw() {   /* 다시 그려도 오른쪽 쪽 스크롤은 그대로 */
  const pg = $("#win .mirror .page.r"), y = pg ? pg.scrollTop : 0; renderWin(); const pg2 = $("#win .mirror .page.r"); if (pg2) pg2.scrollTop = y;
}
function mirSet(patch) { Object.assign(iv.look, patch); mirRedraw(); }
/* 옷 칸 그림: 사람을 옷 색만 달리해 두 번 그려 바뀐 칸(= 그 옷)만 남기고 외곽선을 두른다. 색이 정해진 모자는 쓴 것과 안 쓴 것을 견준다.
 * 그림을 따로 그리지 않아도 목록에 옷을 더하면 칸 그림이 저절로 생긴다 */
function itemPic(L, slot, id) {
  const s = A.CONTENT.lookSlots.find((x) => x.id === slot) || {}, it = A.wardrobeItem(slot, id) || {};
  const base = { ...L, hat: null, over: null, beard: null, style: "bun", ...(slot === "bottom" ? { top: "shirt" } : {}), [slot]: id };
  const raw = (patch) => window.drawPerson(mirPerson({ ...base, ...patch }), "down", 1, true);
  const keyed = !!it.tint && s.color, src = raw({});
  const A1 = keyed ? raw({ [s.color]: "#ff00ff" }) : src, B1 = keyed ? raw({ [s.color]: "#00ff00" }) : raw({ [slot]: null });
  const w = src.width, hh = src.height, px = (c) => c.getContext("2d").getImageData(0, 0, w, hh).data, a = px(A1), b = px(B1), c = px(src);
  const m = new Uint8Array(w * hh); let x0 = w, y0 = hh, x1 = -1, y1 = -1;
  for (let i = 0; i < w * hh; i++) { const k = i * 4; if (a[k + 3] && (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2] || a[k + 3] !== b[k + 3])) { m[i] = 1; const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  const out = document.createElement("canvas"); out.style.imageRendering = "pixelated";
  if (x1 < 0) { out.width = out.height = 1; return out; }
  const ow = x1 - x0 + 3, oh = y1 - y0 + 3; out.width = ow; out.height = oh;
  const ctx = out.getContext("2d"), img = ctx.createImageData(ow, oh), d = img.data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < hh && m[y * w + x];
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) { const sx = x + x0 - 1, sy = y + y0 - 1, k = (y * ow + x) * 4;
    if (on(sx, sy)) { const q = (sy * w + sx) * 4; d[k] = c[q]; d[k + 1] = c[q + 1]; d[k + 2] = c[q + 2]; d[k + 3] = 255; }
    else if (on(sx - 1, sy) || on(sx + 1, sy) || on(sx, sy - 1) || on(sx, sy + 1)) { d[k] = 38; d[k + 1] = 24; d[k + 2] = 15; d[k + 3] = 255; } }
  ctx.putImageData(img, 0, 0);
  const z = Math.max(1, Math.floor(Math.min(56 / ow, 56 / oh))); out.style.width = ow * z + "px"; out.style.height = oh * z + "px";
  return out;
}
function winMirror(say, back) {
  const L = iv.look, slots = A.lookSlotsFor(iv.race), tabs = [...new Set(slots.map((s) => s.tab))];
  if (!tabs.includes(mirTab)) mirTab = tabs[0];
  const stage = () => { const n = mirPerson(L), a = window.drawPerson(n, "down", 5, true), b = window.drawPerson(n, "up", 5, true);
    a.classList.add("mirbig"); b.classList.add("mirbig"); return [a, b]; };   /* 앞 · 뒤를 한눈에 (도트라 얼굴은 따로 키우지 않는다) */
  const dice = diceBtn("외형 무작위", () => { iv.look = A.randomLook({ race: iv.race }); mirRedraw(); });
  const left = [h("div", { class: "mirbox" }, h("div", { class: "mirstage" }, ...stage()), dice),   /* 주사위는 미리보기 오른쪽 위 그림 단추 */
    h("div", { class: "mirfoot" }, back,
      h("button", { class: "wbtn gold", type: "button", onclick: () => { iv.step = "origin"; renderWin(); } }, "확인"))];
  const thumb = (patch, face, eyes, slot) => { if (slot) { const id = patch[slot]; return id == null ? h("span", { class: "mirnone" }) : itemPic(L, slot, id); }   /* 옷은 그 옷만 */
    const n = mirPerson({ ...L, ...(face && !("hat" in patch) ? { hat: null } : {}), ...patch });
    if (eyes) { const src = window.drawPortrait(n, 112, true), c = document.createElement("canvas"); if (src.dataset && src.dataset.p2d === "1") { c.width = 112; c.height = 56; const g = c.getContext("2d"), sw = src.width; g.imageSmoothingEnabled = true; g.drawImage(src, sw * 0.22, sw * 0.36, sw * 0.56, sw * 0.28, 0, 0, 112, 56); c.style.width = "56px"; c.style.height = "28px"; c.style.imageRendering = "auto"; c.dataset.p2d = "1"; return c; } c.width = 28; c.height = 14; c.getContext("2d").drawImage(src, 14, 28, 28, 14, 0, 0, 28, 14); c.style.width = "56px"; c.style.height = "28px"; c.style.imageRendering = "pixelated"; return c; }   /* 눈·눈썹은 눈가만 크게 */
    return face ? window.drawPortrait(n, 56, true) : window.drawPerson(n, "down", 2, true); };   /* 얼굴 칸은 모자를 벗겨 보인다 */
  const colorRow = (s) => {
    const cur = L[s.color] || "#888888", [hh, ss, ll] = hexHsl(cur), sw = A.swatchesFor(iv.race, s.swatch || s.color);
    const setC = (hx, redraw) => { L[s.color] = hx; if (redraw) mirRedraw(); else { const st = $("#win .mirstage"); if (st) st.replaceChildren(...stage()); const sw2 = $(`#win .mirsw[data-k="${s.color}"]`); if (sw2) sw2.style.background = hx; } };
    const hue = h("input", { type: "range", class: "mirhue", min: 0, max: 359, value: Math.round(hh), "aria-label": "색조" }), lit = h("input", { type: "range", class: "mirlit", min: 8, max: 92, value: Math.round(ll * 100), "aria-label": "밝기", style: `--c:${hslHex(hh, Math.max(ss, 0.18), 0.5)}` });
    const live = () => setC(hslHex(+hue.value, Math.max(ss, 0.18), +lit.value / 100), false);
    for (const r of [hue, lit]) { r.addEventListener("input", live); r.addEventListener("change", () => mirRedraw()); }
    return h("div", { class: "mircol" }, h("div", { class: "mirsws" }, h("span", { class: "mirsw now", "data-k": s.color, style: `background:${cur}`, title: "지금 색" }),
      sw.map((c) => h("button", { class: "mirsw" + (c === cur ? " on" : ""), type: "button", style: `background:${c}`, "aria-label": c, onclick: () => setC(c, true) }))),
      hue, lit);   /* 막대 바탕이 색조·밝기를 보여 주므로 글자는 달지 않는다 */
  };
  const rows = slots.filter((s) => s.tab === mirTab).map((s) => {
    if (s.kind === "toggle") return h("div", { class: "mirrow" }, h("div", { class: "mirlab" }, s.name), h("div", { class: "mirgrid" }, [false, true].map((v) =>   /* 없는 모습 · 있는 모습을 나란히 */
      h("button", { class: "mircell" + (!!L[s.id] === v ? " on" : ""), type: "button", "aria-label": `${s.name} ${v ? "있음" : "없음"}`, title: `${s.name} ${v ? "있음" : "없음"}`, onclick: () => mirSet({ [s.id]: v }) }, thumb({ [s.id]: v }, true, s.thumb === "eyes")))));
    const face = s.thumb !== "body" && s.thumb !== "item";
    const items = s.kind === "color" ? [] : A.wardrobeFor(s.id, { race: iv.race, job: null }, G.closetIds(W));
    const cell = (id, name, it) => h("button", { class: "mircell" + (L[s.id] === id ? " on" : "") + (it && it.locked ? " lock" : ""), type: "button", disabled: !!(it && it.locked), title: it && it.locked ? mirHow(it) : name,
      "aria-label": name, onclick: () => mirSet({ [s.id]: id }) }, thumb({ [s.id]: id }, face, s.thumb === "eyes", s.thumb === "item" ? s.id : null));   /* 생김새는 그림만 (이름은 손을 올리면) */
    const chosen = items.find((it) => it.id === L[s.id]), byItem = items.some((it) => "tint" in it);   /* 색을 고를 수 있는지는 고른 옷이 정한다 (금속 투구는 못 고른다) */
    const tint = s.color && (s.kind === "color" || (L[s.id] != null && (!byItem || (chosen && chosen.tint))));
    return h("div", { class: "mirrow" }, h("div", { class: "mirlab" }, s.name),
      tint ? colorRow(s) : null,   /* 색은 모양 칸 위에: 옷이 늘어 칸이 길어져도 색이 그 부위 이름 곁에 남는다 */
      items.length ? h("div", { class: "mirgrid" + (s.thumb === "body" ? " wide" : "") }, s.none ? cell(null, "없음", null) : null, items.map((it) => cell(it.id, it.name, it))) : null);
  });
  const right = [h("div", { class: "mirhead" }, h("div", { class: "tabs mirtabs" }, tabs.map((t) => h("button", { class: "tab", type: "button", "aria-selected": String(t === mirTab), onclick: () => { mirTab = t; renderWin(); const pg = $("#win .mirror .page.r"); if (pg) pg.scrollTop = 0; } }, t)))), ...rows];   /* 위 띠는 쪽 너비 가득, 내려도 칸이 비치지 않게 */
  return [spread(left, right, "mirror")];
}
/** 가족으로 이어 살기: 어른이면 바로, 아이면 자랄 때까지 세계를 흘려보낸 뒤 다시 이 화면으로 온다 */
function kinPick(p, kin) {
  const left = A.legacyOf(W, p), k = kin.find((q) => q.x.id === iv.kin) || kin.find((q) => A.isAdult(q.x)) || kin[0], x = k.x, years = Math.ceil(A.adultAge(x.race) - A.age(x)), T = W.towns[x.town];
  const grown = A.isAdult(x);
  return [left.length ? h("p", null, `유산: ${left.join(" · ")}`) : null,
    h("div", { class: "kinrow" }, h("div", { class: "faces" }, kin.map((q) => h("button", { class: "facebtn" + (q === k ? " on" : ""), type: "button", "aria-pressed": String(q === k), title: `${q.rel} ${q.x.name}`, onclick: () => { iv.kin = q.x.id; renderWin(); } }, h("span", { class: "pface" }, portraitCanvas(q.x, 36)), h("span", { class: "fl" }, q.x.name), h("span", { class: "fl" }, q.rel)))),
    h("div", { class: "kinof" }, h("b", null, `${x.name}, ${Math.floor(A.age(x))}세`), h("p", null, grown ? `${T ? T.name + "의 " : ""}${A.JOBS[x.job].name}. 유산과 집안의 인간관계를 모두 이어받는다.` : `아직 어린이다. ${years}년 뒤 성인이 된다.`),
    grown ? h("button", { class: "wbtn gold", type: "button", onclick: () => takeOver(x) }, "이 인물로 이어 하기")
      : h("button", { class: "wbtn gold", type: "button", onclick: () => { waitKid = x.id; obsSpeed = 3; obsRun = true; closeWin(); renderSpeed(); toast(`${jo(x.name, "이/가")} 성인이 될 때까지 시간이 흐른다.`); } }, "성인이 될 때까지 지켜보기")))];
}
function winBorn() {
  const p = W.player, pastLife = !!p, kin = p && !p.alive ? A.kinList(W, p) : [];
  const mode = pastLife ? bornMode || (kin.length ? "kin" : "new") : "here";
  if (!iv || iv.mode !== mode) iv = { mode, step: "town" };
  const races = mode === "new" ? A.CONTENT.races.filter((r) => !r.hidden && !r.mix) : A.racesInWorld(W);
  const feat = (t) => { const c = A.CONTENT.towns.find((x) => x.id === t.id) || {}; if (c.tag) return [c.tag, c.line]; const j = Object.entries(t.job_bias || c.job_bias || {}).sort((a, b) => b[1] - a[1])[0];   /* 마을 특징: 한 낱말 + 한 줄 (세계에서 세운 마을은 많은 일로) */
    return ["새 마을", j && A.JOBS[j[0]] ? `${jo(A.JOBS[j[0]].name, "이/가")} 많은 마을` : "새로 세워진 마을"]; };
  const towns = (mode === "new" ? A.CONTENT.towns.map((t) => ({ id: t.id, name: t.name, nid: t.nation, nation: A.CONTENT.nations[t.nation], races: t.races, job_bias: t.job_bias })) : Object.values(W.towns).filter((t) => !t.fallen).map((t) => ({ id: t.id, name: t.name, nid: t.nation, nation: A.nationName(W, t.nation), races: t.races, job_bias: t.job_bias }))).map((t) => ({ ...t, feat: feat(t) }));
  if (mode === "new" && !iv.seed) iv.seed = randSeed();   /* 새 세계는 시드를 먼저 정해, 보이는 깃발이 그 세계의 깃발이 되게 */
  const wseed = mode === "new" ? iv.seed : W.seed, crests = A.crestsOf(wseed, [...new Set(towns.map((t) => t.nid))]);
  const nations = new Set(Object.values(W.towns).map((t) => t.nation)).size, born = (W.founded || []).length;
  const choose = pastLife && iv.step === "town" ? h("div", { class: "tabs", style: "padding:0;background:none;border:0;margin:6px 0 10px" },
    [kin.length ? ["kin", "가족으로 이어 하기"] : null, ["new", "새로운 세계에서 시작"], ["here", "이 세계의 새 인물로"]].filter(Boolean).map(([m, l]) =>
      h("button", { type: "button", class: "tab", "aria-selected": String(mode === m), onclick: () => { bornMode = m === "kin" ? null : m; renderWin(); } }, l))) : null;
  const explain = !pastLife || iv.step !== "town" ? null : mode === "new"
    ? h("p", { class: "small muted", style: "margin:0 0 8px" }, "새 시드로 세계를 만들고 새 인물로 시작한다. 지금 세계는 불러오기 목록에 남는다.")
    : h("p", { class: "small muted", style: "margin:0 0 8px" }, `‘${W.name}’ ${W.year}년째 · 나라 ${nations}개${born ? ` (그중 ${born}개는 신생국)` : ""} · 주민 ${W.alive().length}명. 세계의 역사는 그대로 이어지고, 새로운 인물로 시작한다.`);
  const head = p && !p.alive ? h("p", { style: "margin-top:0" }, `${p.name}의 삶이 끝났다. ${W.date(p.death_day)}, ${p.death_cause} 세상을 떠났다.`) : null, lived = p && !p.alive && iv.step === "town" ? h("p", { class: "small" }, A.deedLines(p, true).slice(0, 4).map((d) => d.text).join(" · ")) : null;
  const btn = (label, hint, go, gold) => h("button", { class: "opt" + (gold ? " quest" : ""), type: "button", onclick: go }, h("b", null, label), hint ? h("span", null, hint) : null);
  const next = (patch) => { Object.assign(iv, patch); renderWin(); };
  const peek = (id) => { if (G.TOWN_POS[id]) { const [tx, ty] = G.TOWN_POS[id]; view.cam = { x: tx + 0.5, y: ty + 0.5 }; } };   /* 마을에 손을 올리면 뒤 풍경이 그 마을로 */
  const townBtn = (t, go) => h("button", { class: "tpick", type: "button", title: `${t.feat[1]}${t.races ? " · " + Object.keys(t.races).map((r) => (A.RACES[r] || {}).name).filter(Boolean).join("·") : ""}`, onclick: go, onmouseenter: () => peek(t.id), onfocus: () => peek(t.id) },
    window.drawSigil(A.sigilOf(wseed, t), crests[t.nid], 2), h("span", { class: "tpname" }, h("b", null, t.name), h("small", null, [t.feat[0], (A.RACES[Object.entries(t.races || {}).sort((a, b) => b[1] - a[1]).map(([r]) => r)[0]] || {}).name].filter(Boolean).join(" · "))));   /* 마을 휘장 + 이름 + 특징 한 낱말 */
  const natCols = (go) => { const by = new Map(); for (const t of towns) { if (!by.has(t.nid)) by.set(t.nid, []); by.get(t.nid).push(t); }   /* 나라마다 세로 칸: 깃발 · 이름 · 한 줄 · 마을들 */
    return h("div", { class: "nats" }, [...by].map(([nid, ts]) => h("section", { class: "nat" }, window.drawBanner(crests[nid], 3), h("b", { class: "natn" }, ts[0].nation),
      h("span", { class: "natl" }, A.CONTENT.nationLines[nid] || "신생 국가"), h("div", { class: "ntowns" }, ts.map((t) => townBtn(t, () => go(t))))))); };
  if (mode === "kin") return [head, lived, choose, ...kinPick(p, kin)];
  // 1) 마을 고르기 (새 세계면 이때 세계를 빚는다)
  if (iv.step === "town") {
    return [head, lived, choose, explain, h("p", { style: "margin-top:0" }, "어느 마을에서 시작할까?"),
      natCols((t) => {
        if (iv.busy) return;
        if (mode !== "new") { next({ town: t.id, step: "name" }); return; }
        if (slotsList().length >= MAX_SLOTS) { toast(`저장 칸이 가득 찼다 (${MAX_SLOTS}개). 불러오기에서 하나를 삭제해야 한다.`, "warn"); return; }   /* 지금 세계를 덮어쓰지 않는다 */
        iv.busy = true; renderWin(); const me = iv, seed = iv.seed || randSeed();
        freshWorld(seed, () => iv === me).then((save) => {
          if (!save || iv !== me) return;   /* 기다리다 창을 닫았다 */
          if (W.player && W.player.alive) autosave(); // 떠나는 세계는 제 칸에 남는다
          slotId = newSlotId();
          setWorld(A.World.deserialize(save));
          bornMode = null; iv = { mode: W.player ? "new" : "here", step: "name", town: t.id };
          if (!W.player) iv.mode = "here";
          renderWin();
        });
      }),
      iv.busy ? h("p", { class: "small muted" }, "새로운 세계를 생성하는 중…") : null,
      h("p", { class: "small muted" }, "창을 닫으면 캐릭터 없이 세계를 관전한다.")];
  }
  // 2~5) 촌장과의 면담
  const T = W.towns[iv.town], ch = S.chiefOf(W, iv.town);
  if (G.TOWN_POS[iv.town] && !W.player) { const [tx, ty] = G.TOWN_POS[iv.town]; view.cam = { x: tx + 0.5, y: ty + 0.5 }; } // 면담하는 동안 그 마을이 뒤에 보인다
  if (!T || !ch) { iv = null; return [h("p", null, "그 마을에는 안내해 줄 사람이 없다. 다른 마을을 선택하자.")]; }
  const c = ch.n, cr = A.RACES[c.race] || {};
  const say = (text) => h("div", { class: "row", style: "gap:12px;align-items:flex-start;margin:0 0 12px" }, portraitCanvas(c, 64),
    h("div", { style: "min-width:0;flex:1 1 0" }, h("div", { class: "small muted" }, `${T.name}의 ${ch.title} ${c.name} · ${cr.name || ""}`), h("p", { style: "margin:4px 0 0" }, S.voice(c, text))));
  const back = h("button", { class: "mirback", type: "button", title: "이전 질문", "aria-label": "이전 질문", onclick: () => next({ step: { name: "town", race: "name", gender: "race", look: "gender", origin: "look", done: "origin" }[iv.step] }) }, "<");   /* 뒤로는 큰 < 하나 */
  if (iv.step === "name") {
    if (!iv.name) iv.name = nickName();
    const input = h("input", { class: "field", id: "bName", maxlength: 10, placeholder: "10글자까지", value: iv.name });
    const dice = diceBtn("이름 무작위", () => { input.value = iv.name = nickName(); input.focus(); });
    const form = h("form", { class: "reply" }, input, dice, h("button", { class: "wbtn gold", type: "submit" }, "말하기"));   /* 이름 칸은 촌장에게 하는 내 대답 */
    form.addEventListener("submit", (e) => { e.preventDefault(); const nm = input.value.trim().slice(0, 10) || (iv.name = nickName()); if (nm) next({ name: nm, step: "race" }); });
    setTimeout(() => { input.focus(); input.select(); }, 30);   /* 바로 치면 미리 적힌 이름을 갈아 쓴다 */
    return [say(`어서 와요. 저는 ${T.name} ${ch.title} ${jo(c.name, "이에요/예요")}. 오느라 고생했죠? 이름이 뭐예요?`), form, back];
  }
  if (iv.step === "race") return [say(`${iv.name}… 좋은 이름이네요. 어느 종족이에요?`), h("div", { class: "opts" }, races.map((r) => btn(r.name, RACE_WORD(r), () => next({ race: r.id, step: "gender" })))), back];
  if (iv.step === "gender") {
    const same = iv.race === c.race, rn = (A.RACES[iv.race] || {}).name || "";
    const react = same ? `저랑 같은 ${jo(cr.name || "", "이네요/네요")}. 반가워요.` : Object.keys(T.races || {}).includes(iv.race) ? `우리 마을에도 ${jo(rn, "이/가")} 여럿 살아요. 금방 익숙해질 거예요.` : `우리 마을엔 ${jo(rn, "이/가")} 드물어서 다들 신기해할 거예요. 너무 신경 쓰지 마요.`;
    return [say(`${react} 마을 장부에 적을 건데, 성별은 어떻게 적을까요?`), h("div", { class: "opts" }, [["남자", ""], ["여자", ""], ["말하지 않겠다", "이름만 적어 주세요"]].map(([g, hint]) => btn(g, hint, () => { mirTab = "머리"; next({ gender: g, step: "look", look: iv.look && iv.lookRace === iv.race ? iv.look : (iv.lookRace = iv.race, firstLook(c)) }); }))), back];
  }
  if (iv.step === "look") return winMirror(say, back);
  if (iv.step === "origin") return [say("여기 오기 전에는 어떻게 지냈어요?"), h("div", { class: "opts" }, [...(mode === "here" && S.afterLife(W) ? [S.afterLife(W)] : []), ...S.ORIGINS, { id: null, name: "말하지 않겠다", line: "지난 일은 묻지 말아 주세요" }].map((o) => btn(o.name, [o.line, originPerk(o)].filter(Boolean).join(" · "), () => next({ origin: o.of !== undefined ? o : o.id, step: "done" }), o.of !== undefined))), back];
  // 5) 마무리: 당장 일을 정하지 않는다. 며칠 이것저것 거들어 보고 고른다 (마법사는 여기서 고르는 일이 아니다: 마탑에서)
  const pals = S.originFriends(W, iv.town, iv.origin), ack = iv.origin ? (iv.origin.of !== undefined ? "그랬군요. 그 이름은 저도 들어 봤어요." : (S.ORIGINS.find((x) => x.id === iv.origin) || {}).ack || "그랬군요.") : "지난 일은 묻지 않을게요.",
    pal = pals.length > 1 ? ` 참, ${T.name}에 ${jo(iv.name, "을/를")} 안다는 사람이 ${["", "", "둘", "셋"][pals.length]}이나 있어요.` : pals.length ? ` 참, ${A.JOBS[pals[0].job].name} ${jo(pals[0].name, "이/가")} ${jo(iv.name, "을/를")} 안대요. 한번 찾아가 봐요.` : "";
  return [say(`${ack}${pal} 며칠 이 일 저 일 거들어 보고, 맞는 일로 자리를 잡으면 돼요. 이웃도 사귀고요. 방은 여관에 마련해 뒀어요.`),
    h("button", { class: "wbtn gold full", type: "button", onclick: () => { const o = { name: iv.name, race: iv.race, job: "hand", town: iv.town, gender: iv.gender, look: iv.look, origin: iv.origin, from: ((iv.origin && iv.origin.of !== undefined ? iv.origin : S.ORIGINS.find((x) => x.id === iv.origin)) || {}).name }; iv = null; birth(o); } }, `${T.name}에서 시작하기`), back];
}
/* 일손이 제 일을 정하는 창: 거들어 본 일이 먼저 나온다. 마법사는 없다(마탑에서 된다) */
let jobSel = null;   /* 일 고르기: 카드를 고르면 오른쪽에 그 일 옷을 입은 내 모습과 정보판. 정하기는 정보판 단추로 (한 번 눌러 평생 일이 정해지지 않게) */
const JOB_EMBLEM = { farmer: "hoe", herder: "milk", baker: "bread", cook: "meal", blacksmith: "axe", builder: "wood", tailor: "wool", jeweler: "gem", alchemist: "salve", merchant: "old_coin", guard: "sword", priest: "potion", doctor: "herb", adventurer: "relic", courier: "letter", mercenary: "sword" };
const jobEmblem = (id) => { const wk = A.worksOf(id).find((x) => x.gives); return JOB_EMBLEM[id] || (wk && Object.keys(wk.gives)[0]) || "lost_bag"; };   /* 새로 생긴 직업은 만드는 물건, 없으면 짐 꾸러미 */
const JOB_GROUPS = [["식량", ["farmer", "herder", "baker", "cook"]], ["제작", ["blacksmith", "builder", "tailor", "jeweler", "alchemist"]], ["서비스", ["merchant", "guard", "priest", "doctor", "adventurer", "courier", "mercenary"]]];
function winJobPick() {
  const jobs = S.firstJobs(W), p = W.player, ex = G.ext(W);
  if (!jobs.some((j) => j.id === jobSel)) jobSel = (jobs.find((j) => j.tried) || jobs[0] || {}).id;
  const sel = jobs.find((j) => j.id === jobSel);
  const card = (j) => h("button", { class: "jpcard" + (j.id === jobSel ? " on" : "") + (j.tried ? " tried" : ""), type: "button", onclick: () => { jobSel = j.id; renderWin(); } },
    h("span", { class: "jptag" }, j.tried ? "경험 있음" : ""), h("span", { class: "jpemb" }, icon(jobEmblem(j.id), 40)), h("b", null, j.name));
  const used = new Set(), groups = JOB_GROUPS.map(([name, ids]) => [name, ids.map((id) => jobs.find((j) => j.id === id)).filter(Boolean)]);
  groups.forEach(([, js]) => js.forEach((j) => used.add(j.id)));
  const rest = jobs.filter((j) => !used.has(j.id)); if (rest.length) groups.push(["기타", rest]);
  const grid = h("div", { class: "jpgrid" }, groups.filter(([, js]) => js.length).map(([name, js]) => h("div", { class: "jpgroup" }, h("div", { class: "jpglabel" }, name), h("div", { class: "jpcards" }, js.map(card)))));
  if (!sel) return [h("p", { class: "faint" }, "선택할 수 있는 직업이 없다.")];
  const J = A.JOBS[sel.id], town = W.towns[p.town], pl = G.MAP.places.find((q) => q.town === p.town && q.kind === J.workplace);
  const dm = A.jobDemand(W, J, p.town), inc = (J.income || [1, 2]).map((v) => Math.max(1, Math.round(v * Math.min(1.6, Math.max(0.5, dm)))));
  const peers = W.residents(p.town, true).filter((n) => n.controller !== "player" && A.isAdult(n) && n.job === sel.id);
  const fig = window.drawPerson ? window.drawPerson({ ...p, job: sel.id, dz: null, look: p.look && { ...p.look, topC: undefined, hat: undefined, dz: null } }, "down", 3, true) : null;   /* 내가 고른 윗옷 · 모자 대신 그 일의 옷 색 · 모자로 입혀 본다 */
  const fact = (k, v) => h("div", { class: "jpfact" }, h("span", null, k), h("b", null, v));
  const side = h("div", { class: "jpside" },
    h("div", { class: "jpstage" }, fig),
    h("div", { class: "jpplate" },
      h("div", { class: "jpname" }, icon(jobEmblem(sel.id), 24), h("b", null, sel.name)),
      h("div", { class: "jpask" }, JOB_ASK_WORD[sel.id] || (A.worksOf(sel.id)[0] || {}).hint || ""),
      fact("일터", pl ? pl.name : "마을 밖"),
      fact("예상 수입", `일 ${inc[0]}~${inc[1]}닢`),
      fact(`${town.name} ${sel.name}`, `${peers.length}명`),
      h("button", { class: "wbtn gold full", type: "button", onclick: () => { const r = S.chooseFirstJob(W, sel.id); jobSel = null; ex.jobPick = false; closeWin(); if (r) toast(r, "good"); renderHud(); renderHotbar(true); } }, `${sel.name}${jo(sel.name, "으로/로").slice(sel.name.length)} 결정`)));
  return [h("div", { class: "jpwrap" }, grid, side)];
}

// ------------------------------------------------------------ 연결과 시작
function renderAll() { renderHud(); renderHotbar(true); renderSpeed(); renderMenubar(); renderMini(); renderHere(); renderTalk(); }
$$("[data-open]").forEach((b) => b.addEventListener("click", () => openWin(b.dataset.open)));
$("#minimap").addEventListener("click", () => openWin("map"));
$("#hereToggle").addEventListener("click", (e) => { hereOpen = !hereOpen; $("#hereBody").hidden = !hereOpen; e.target.textContent = hereOpen ? "접기" : "펼치기"; e.target.setAttribute("aria-expanded", String(hereOpen)); if (hereOpen) renderHere(); });
let left = false;   /* 떠나는 신호가 겹쳐 와도 한 번만 쓴다 */
const leave = () => { if (left || titleOpen) return; left = true; autosave(true); };   /* 메인 화면은 들어올 때 이미 저장했다 */
document.addEventListener("visibilitychange", () => { if (document.hidden) leave(); else left = false; });
window.addEventListener("pagehide", leave);   /* 사파리는 탭을 닫을 때 visibilitychange가 안 올 때가 있다 */
G.onLog = (text, tone, kind) => {   /* 엔진이 붙인 kind로 모양을 고른다 (game.js log) */
  if (tone === "quiet" || !text) return;
  if (!kind && sayNear(text)) return;   /* 가까이 있는 사람의 짧은 말은 머리 위 말풍선 */
  if (kind && kind.startsWith("remind")) { if (settings.remind === 0) return; G.ext(W).nav = +kind.split(":")[1]; sfx("bell"); tellLine(text); return; }   /* 약속 30분 전: 아래 한 줄 + 종소리, 길 안내를 약속으로 */
  if (kind === "life") lifeFromLog(text, tone); else if (kind && kind.startsWith("mail")) post({ t: text, seal: kind.split(":")[1] || "blue" }); else toast(text, tone);
};
G.onPlace = (name) => placeBand(name);
G.onGain = (id) => { Sound.play("pickup"); flyIcon(id); };
G.onRank = (r, stamp) => {   /* 소리와 몸짓만. 만든 물건이 있는 일(stamp)은 미니게임 창의 결과판이 도장을 찍는다 */
  if (stamp && !$("#craft").hidden) return; const c = r[0]; Sound.play(c === "S" ? "great" : c === "F" ? "dull" : "good"); if (!path.length && (c === "S" || c === "A" || c === "F")) { view.actMo = c === "F" ? "slump" : "yay"; view.actT = 0.9; }
};
G.onFaint = () => { if (Play.now) Play.stop(); Sound.play("fall"); if (session) { S.endTalk(W, session); session = null; } if (bmenu) closeMenu(); };
G.onFightEnd = () => renderAll();   /* 어떻게 끝났는지는 log가 이미 띄웠다 */
G.onCodex = (id) => { const m = mailbox().find((x) => x.codex && !x.read && x.d === W.day); if (m) { if (!m.codex.includes(id)) m.codex.push(id); renderMail(); } else post({ codex: [id], seal: "blue", go: ["codex", id] }); };   /* 하루치 도감은 봉투 하나에 모은다 */
G.onHurt = () => { if (settings.flash !== 0) view.hurt = 0.35; if (Play.now) Play.stop(); };   /* 맞으면 하던 일에서 손을 뗀다 (하다 만 것은 남는다) */
/* 소리는 sound.js가 낸다. 여기는 이름을 넘기고 휴대폰 떨림만 더한다 */
const BUZZ = { whoosh: 8, small: 18, medium: 18, large: 18, cast: 8, nib: 10, bite: [30, 25, 45], hook: 40, drag: 22, creak: 8, leap: 16, slap: 6, snap: [50, 30, 90], stick: (v) => 14 + v * 20, slam: [50, 20, 60], pluck: 10, bow: 18, lift: 26, got: 30, knock: (v) => 8 + v * 16 };
function sfx(kind, v = 0.5) {
  const z = BUZZ[kind]; if (z && touchMode && navigator.vibrate) try { navigator.vibrate(typeof z === "function" ? z(v) : z); } catch (e) {}
  Sound.play(kind, { v });
}
Play.onSound = sfx;
Play.onDone = () => { renderHotbar(true); renderHud(); };
G.onSwing = () => sfx("whoosh");
G.onFeel = (tier) => sfx(tier);
G.onTalk = (id) => openTalk(id);
G.onMapChange = (home) => { if (!home) post({ t: "지도에 새 나라가 추가됐다.", seal: "blue", go: ["map"] }); renderMini(); };
S.onOpenTalk = (id, opener) => { if (opener === "caught") softAsk.t = -1e9; openTalk(id, opener); };   /* 붙잡혔다 풀려나면 처음부터 다시 묻는다 */
S.onEpisode = () => {   /* 대기 중인 요청: 빨간 봉투. 가족의 부고만 화면을 어둡게 */
  const ep = W.episodes[W.episodes.length - 1]; if (!ep || ep.block) { renderTalk(); return; }
  if (ep.kind === "mourning" && S.familyList(W, W.player).some((f) => f.x.id === ep.who)) lifeCard({ who: ep.who, title: ep.text, sub: ep.title, ep: ep.id });
  else post({ seal: "red", ep: ep.id, who: ep.who, title: ep.title });
};
S.onMission = (m) => { renderQuests(); const q = m && (m.tell || m.ready || m.type === "arc" || m.type === "dream") && $("#questBody .q"); if (q) { q.classList.add("fresh"); Sound.play("good"); } };   /* 한 단계를 마치면 글로 알리지 않고 미션 줄이 반짝인다 */

window.asteriaWorld = () => W; // 디버그·모드용: 지금 세계
window.asteriaView = () => view; // 디버그: 화면 (peek = {x,y}로 카메라만 옮겨 보기)
window.asteriaIntent = (a) => { const it = intentNear(a); return it && it.label; }; // 디버그 · 점검(tasks/033): 그 곳을 누르면 무엇을 하나

// ------------------------------------------------------------ 터치 조작 (휴대폰·태블릿)
/* 왼쪽 아래 막대로 걷고, 오른쪽 아래 행동 버튼(글자가 지금 할 일)과 무기를 들었을 때의 공격 버튼. 화면을 누르면 그곳으로 걸어간다. */
/** 아래 오른쪽 수첩 하나: 누르면 메뉴(나·가방·소식·세계·지도·도감…)가 펼쳐진다. 고르거나 Esc·화면을 누르면 접힌다 */
function setupBook() {
  const set = (open) => { $("#game").classList.toggle("menuopen", open); $("#bookBtn").setAttribute("aria-expanded", String(open)); };
  $("#bookBtn").addEventListener("click", () => set(!$("#game").classList.contains("menuopen")));
  $("#menubar").addEventListener("click", (e) => { if (e.target.closest("button")) set(false); });   /* 빠르기 버튼은 눌러도 열어 둔다 */
  $("#world").addEventListener("pointerdown", () => set(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); }, true);
  $("#bookpop").prepend(h("button", { class: "popclose", type: "button", "aria-label": "닫기", onclick: () => set(false) }, "× 닫기"));   /* 휴대폰: 닫는 곳이 보이게 */
  $("#tell").addEventListener("pointerdown", hideTell);
  $("#stone").addEventListener("pointerdown", () => { $("#stone").hidden = true; });   /* 선배의 한 줄: 누르면 닫힌다 */
}
function setupTouch() {
  // 좁은 화면에서는 내 상태 판을 시계 아래에 붙인다
  setupBook(); setupClock();   // 내 상태 판은 늘 위 왼쪽(.tl) 맨 위에 있다 (U2)
  if (!touchMode) return;
  $("#game").classList.add("touch");
  /* U6 휴대폰 가로 (docs/UI_U6_LANDSCAPE.md): 왼쪽 35%는 엄지가 닿는 곳에 생기는 막대, 오른쪽은 엄지 호(큰 버튼 + 공격 + 도구). 도구를 길게 누르면 단축칸 부채꼴 */
  const knob = h("span", { class: "knob" });
  const stick = h("div", { class: "stick", "aria-hidden": "true" }, knob);
  const zone = h("div", { class: "stickzone", role: "group", "aria-label": "이동" }, stick);
  const actV = h("b", null, "말 걸기"), actT = h("small"), act = h("button", { class: "padbtn big", type: "button", "aria-label": "하기" }, actV, actT);   /* 큰 단추 하나 (docs/UI_HUD_V2.md 2·3): 할 일의 동사 + 든 도구 이름 */
  const sps = [0, 1, 2].map((i) => h("button", { class: `padbtn sp sp${i}`, type: "button", "aria-label": `마법 ${i + 1}`, hidden: true }));
  const atk = h("button", { class: "padbtn atk", type: "button" }, "공격"), run = h("button", { class: "padbtn run", type: "button", "aria-pressed": "false" }, "달리기");   /* 싸움 · 놀이가 아닐 때 큰 단추 곁의 둘 */
  const aimKnob = h("span", { class: "knob" }), aimPad = h("div", { class: "aimpad", hidden: true, "aria-hidden": "true" }, aimKnob);   /* 겨누는 동안 단추 위에 뜨는 손잡이와 끌 수 있는 테 */
  const aimShow = (b, dx, dy) => { const R = 52, L = Math.hypot(dx, dy) || 1, k = Math.min(1, R / L); aimPad.hidden = false; aimPad.style.left = `${b.offsetLeft + b.offsetWidth / 2}px`; aimPad.style.top = `${b.offsetTop + b.offsetHeight / 2}px`; aimKnob.style.transform = `translate(${dx * k}px, ${dy * k}px)`; };   /* 장착한 마법 3개: 싸움 중에만 큰 버튼 둘레에 (도구 자리를 쓴다) */
  $("#game").append(h("div", { class: "pad", id: "pad" }, zone, h("div", { class: "padacts" }, act, atk, run, ...sps, aimPad)));
  sps.forEach((b, i) => {   /* 마법 단추: 누르고 끌면 그쪽으로 겨누고, 떼면 나간다. 끌지 않고 떼면 가까운 적에게 */
    b.addEventListener("pointerdown", (ev) => { if (!playing() || !G.fight) return; ev.preventDefault(); try { b.setPointerCapture(ev.pointerId); } catch (er) {} if (!aimStart(i, "touch", ev)) aiming = { i, sh: null, src: "touch", ox: ev.clientX, oy: ev.clientY, t0: performance.now() }; else aimShow(b, 0, 0); });
    b.addEventListener("pointermove", (ev) => {
      const a = aiming; if (!a || a.src !== "touch" || a.i !== i || !a.sh) return;
      const dx = ev.clientX - a.ox, dy = ev.clientY - a.oy, L = Math.hypot(dx, dy); aimShow(b, dx, dy);
      if (L < 16) { a.moved = false; a.aim = null; return; }
      const R = a.sh.range, dist = a.sh.type === "line" ? R : Math.min(R, (L / 90) * R); a.moved = true; a.aim = { x: W.ppos.x + (dx / L) * dist, y: W.ppos.y + (dy / L) * dist };
    });
    b.addEventListener("pointerup", () => { aimPad.hidden = true; const a = aiming; if (!a || a.src !== "touch" || a.i !== i) return; if (!a.sh) { aiming = null; useSlot(i); } else aimCast(); });
    b.addEventListener("pointercancel", () => { aimPad.hidden = true; aiming = null; G.aim = null; });
  });
  let spSig = "";
  setInterval(() => { const on = !!(G.fight && !G.fight.done && playing()), sl = on && G.myMagic(W).length ? G.spellSlots(W) : [null, null, null], F = G.fight;
    const sig = on + sl.join();
    if (sig !== spSig) { spSig = sig; $("#pad").classList.toggle("fight", on);   /* 싸움 중: 공격이 큰 단추, 마법 셋이 그 둘레 */ sps.forEach((b, i) => { b.hidden = !sl[i]; b.replaceChildren(sl[i] ? spellIcon(sl[i], 40) : ""); }); }
    if (on) sps.forEach((b, i) => b.classList.toggle("cool", ((F.specs || [])[i] || 0) > 0)); }, 250);
  // 버튼 글자는 지금 누르면 일어날 일 (말 걸기·갈기·줍기·들어가기…)
  let shown = null;   /* 단추에 적힌 그 일: 누르는 사이에 짐승이나 사람이 움직여도 바뀌지 않는다 */
  setInterval(() => { $("#pad").classList.toggle("calm", playing() && !Play.now && !(G.fight && !G.fight.done)); if (!playing() || busy()) return; const a = shown = padAction(); if (actV.textContent !== a.label) { actV.textContent = a.label; if (W.day - tut().t0 < 3 && !tut().off) { act.classList.remove("ping"); void act.offsetWidth; act.classList.add("ping"); } } }, 200);
  let toolSig = "";
  setInterval(() => { if (!playing()) return; const e = G.ext(W), id = e.hot[e.sel] || "hand", t = G.fight && !G.fight.done ? "" : id === "skill" ? G.SKILL[W.player.job].name : (G.ITEMS[id] || {}).name || ""; if (toolSig === t) return; toolSig = t; actT.textContent = t; }, 250);   /* 큰 단추 아래 글: 지금 든 것 */
  // 막대: 왼쪽 35% 어디든 누르면 그 자리에 생기고, 떼면 사라진다
  let id = null, ox = 0, oy = 0;
  let runOn = false;   /* 달리기는 한 번 눌러 켜고 끈다: 엄지 둘로 막대와 공격을 함께 쓰게 */
  run.addEventListener("pointerdown", (ev) => { ev.preventDefault(); runOn = !runOn; run.classList.toggle("on", runOn); run.setAttribute("aria-pressed", String(runOn)); if (!runOn) keys.delete("run"); else if (dirs.some((k) => keys.has(k))) keys.add("run"); });
  const dirs = ["left", "right", "up", "down"], R = 52, flick = { t: 0, dx: 0, dy: 0, out: false };
  const set = (ev) => {
    let dx = (ev.clientX - ox) / R, dy = (ev.clientY - oy) / R; const d = Math.hypot(dx, dy);
    if (d > 1) { dx /= d; dy /= d; }
    knob.style.transform = `translate(${dx * R * 0.6}px, ${dy * R * 0.6}px)`;
    for (const k of dirs) keys.delete(k);
    if (runOn && !(G.fight && !G.fight.done)) keys.add("run"); else keys.delete("run");
    /* 막대를 빠르게 두 번 끝까지 밀면 그쪽으로 구른다 (싸움 중) */
    if (d >= 0.85 && !flick.out) { const now = performance.now(); if (G.fight && !G.fight.done && now - flick.t < 320 && dx * flick.dx + dy * flick.dy > 0.6) { if (G.fightRoll(W, dx, dy)) Sound.play("roll"); flick.t = 0; } else flick.t = now; flick.dx = dx; flick.dy = dy; flick.out = true; }
    else if (d < 0.5) flick.out = false;
    if (d < 0.25) return;
    if (dx < -0.38) keys.add("left"); if (dx > 0.38) keys.add("right"); if (dy < -0.38) keys.add("up"); if (dy > 0.38) keys.add("down");
  };
  zone.addEventListener("pointerdown", (ev) => {
    ev.preventDefault(); id = ev.pointerId; zone.setPointerCapture(id);
    if (session) endSession(); if (bmenu) closeMenu(); if (epView) { epView = null; renderTalk(); }
    const r = zone.getBoundingClientRect();
    if (settings.stickFixed) { ox = r.left + STICK_AT[0]; oy = r.bottom - STICK_AT[1]; } else { ox = ev.clientX; oy = ev.clientY; }   /* 고정: 늘 같은 자리에서 끈다 */
    stick.style.left = `${ox - r.left}px`; stick.style.top = `${oy - r.top}px`; zone.classList.add("on");
    path = []; set(ev);
  });
  zone.addEventListener("pointermove", (ev) => { if (ev.pointerId === id) set(ev); });
  const end = (ev) => { if (ev.pointerId !== id) return; id = null; flick.out = false; knob.style.transform = ""; zone.classList.remove("on"); for (const k of [...dirs, "run"]) keys.delete(k); placeStick(); };
  const placeStick = () => { zone.classList.toggle("fixed", !!settings.stickFixed); if (settings.stickFixed && !zone.classList.contains("on")) { stick.style.left = `${STICK_AT[0]}px`; stick.style.top = `calc(100% - ${STICK_AT[1]}px)`; } };
  placeStick(); window.addEventListener("resize", placeStick); G.placeStick = placeStick;
  zone.addEventListener("pointerup", end); zone.addEventListener("pointercancel", end);
  const tap = (el, fn) => el.addEventListener("pointerup", (ev) => { ev.preventDefault(); if (!playing() || busy() || win) return; fn(); });   /* click은 아이폰 사파리에서 늦거나 먹힌다 */
  tap(atk, () => attackFront());
  let heldRun = false;   /* 꾹 누르는 일(줍기 · 거두기)은 누를 때 시작하고, 뗄 때는 다시 하지 않는다 */
  act.addEventListener("pointerdown", (ev) => { padHeld = true; heldRun = false; if (!playing() || busy() || win) return; const a = padAction(); if (a.hold) { ev.preventDefault(); heldRun = true; didCard("act"); a.run(); } });
  act.addEventListener("pointercancel", () => { padHeld = false; }); act.addEventListener("pointerup", () => { padHeld = false; });   /* 놀이의 떼기는 문서 전체 pointerup이 받는다 */
  tap(act, () => { padHeld = false; if (heldRun) { heldRun = false; return; } didCard("act"); const now = padAction(); (shown && shown.label === actV.textContent && now.label !== shown.label && now.at && shown.at && !Play.now ? shown : now).run(); });
  // 휴대폰은 가로만: 세로로 들면 덮는 화면 (게임은 멈춘다)
  $("#game").append(h("div", { class: "rotate", id: "rotate", role: "alert" }, h("span", { class: "rotic", "aria-hidden": "true" }), h("b", null, "화면을 가로로 돌려 주세요")));
  $("#game").addEventListener("contextmenu", (ev) => ev.preventDefault());   /* 길게 누를 때 뜨는 메뉴를 막는다 */
}

// ------------------------------------------------------------ 테스트 단계
let testResults = null, testRunning = false;
let lastTest = null;   /* 마지막 싸움 시험 (재도전용) */
function testFight(kind) {
  if (sandbox || !W) return;
  autosave(true); lastTest = kind; sandbox = W.serialize();   /* 시험 중에 탭을 닫아도 들어오기 전 세계가 남게 */
  const spells = kind === "lord" ? G.testLordFight(W) : null;
  if (!spells) { W = A.World.deserialize(sandbox); G.setup(W); sandbox = null; toast("테스트 전투를 시작하지 못했다", "warn"); return; }
  closeWin(); view.cam = W.ppos ? { x: W.ppos.x, y: W.ppos.y } : view.cam; speed = settings.speed; renderAll();
  renderTestPanel("on");   /* 알림 말풍선은 띄우지 않는다: 보스 등장 연출이 시작을 알린다 */
}
/** 처음부터 다시: 싸움 중이면 싸움 전 세계로 되돌린 뒤 같은 시험을 다시 연다 */
function retryTest() {
  if (!lastTest) return;
  if (sandbox) { W = A.World.deserialize(sandbox); G.setup(W); sandbox = null; }
  testFight(lastTest);
}
/** 시험 판 (자동 인생 판과 같은 자리): 싸우는 동안은 '처음부터', 끝나면 '재도전' · '닫기' */
function renderTestPanel(state) {
  let el = $("#testPanel");
  if (!state) { if (el) el.remove(); return; }
  if (!el) { el = h("div", { class: "frame autopanel", id: "testPanel" }); $(".tl").append(el); }
  const name = lastTest === "lord" ? "마왕전" : "전투";
  el.replaceChildren(h("div", { class: "title" }, h("span", null, state === "on" ? `전투 테스트 · ${name}` : `테스트 종료 · ${name}`),
      h("button", { class: "toggle", type: "button", onclick: () => renderTestPanel(null) }, "닫기")),
    h("div", { class: "body" }, h("div", { class: "row" }, h("button", { class: "wbtn gold", type: "button", onclick: retryTest }, state === "on" ? "처음부터" : "재도전"))));
}
function sandboxCheck() {
  if (!sandbox || G.fight) return;
  W = A.World.deserialize(sandbox); G.setup(W); sandbox = null;
  view.cam = W.ppos ? { x: W.ppos.x, y: W.ppos.y } : view.cam; win = null; $("#win").hidden = true; $("#game").classList.remove("winopen");
  renderAll(); renderTestPanel("end");
}
function runTests() {
  testRunning = true; renderWin();
  setTimeout(() => {
    const snd = Play.onSound; Play.onSound = null; Play.stop();
    const hooks = [S.onEpisode, S.onMission, G.onLog, G.onMapChange, S.onOpenTalk, G.onTalk, G.onFaint, G.onCodex, G.onPlace, G.onGain, G.onSwing, G.onFeel];
    S.onEpisode = S.onMission = G.onCodex = G.onLog = G.onMapChange = S.onOpenTalk = G.onTalk = G.onFaint = G.onPlace = G.onGain = G.onSwing = G.onFeel = null; // 복사본에서 돌 때는 화면을 건드리지 않는다
    const base = W.serialize();
    try { testResults = window.AsteriaTest.runAll(base); } catch (e) { testResults = [{ name: "테스트 실행", ok: false, checks: [], notes: [], error: String(e && e.stack || e) }]; }
    [S.onEpisode, S.onMission, G.onLog, G.onMapChange, S.onOpenTalk, G.onTalk, G.onFaint, G.onCodex, G.onPlace, G.onGain, G.onSwing, G.onFeel] = hooks; Play.stop(); Play.onSound = snd;
    W = A.World.deserialize(base); G.setup(W); view.cam = W.ppos ? { x: W.ppos.x, y: W.ppos.y } : view.cam; // 실제 세계로 돌아온다
    testRunning = false; renderAll(); renderWin();
  }, 30);
}
function winTest() {
  const ok = testResults ? testResults.filter((r) => r.ok).length : 0;
  return [
    h("div", { class: "card" }, h("div", { class: "ttl" }, h("span", null, "자동 점검"), testResults ? h("span", { class: "chip " + (ok === testResults.length ? "good" : "bad") }, `${ok}/${testResults.length} 통과`) : null),
      h("p", { class: "small muted", style: "margin:4px 0" }, "지금 세계의 복사본에서 테스터가 기능을 하나씩 실행하고 결과를 확인한다. 실제 세계와 저장은 바뀌지 않는다."),
      h("button", { class: "wbtn gold", type: "button", disabled: testRunning, onclick: runTests }, testRunning ? "점검하는 중…" : testResults ? "다시 점검하기" : "자동 점검 시작"),
      testResults ? h("ul", { class: "list compact", style: "margin-top:8px" }, testResults.map((r) => h("li", null, h("span", { class: "d" }, h("span", { class: "chip " + (r.ok ? "good" : "bad") }, r.ok ? "통과" : "실패"), ` ${r.ms ?? ""}ms`), h("span", { class: "t" }, h("b", null, r.name),
        h("div", { class: "small" }, r.checks.map((c) => h("div", { style: c.ok ? "" : "color:var(--red)" }, `${c.ok ? "통과" : "실패"} · ${c.msg}`)), r.notes.map((n) => h("div", { class: "muted" }, "· " + n)), r.error ? h("pre", { class: "small", style: "color:var(--red);white-space:pre-wrap;margin:4px 0" }, r.error.split("\n").slice(0, 4).join("\n")) : null))))) : null),
    h("div", { class: "card" }, h("div", { class: "ttl" }, h("span", null, "전투 테스트"), sandbox ? h("span", { class: "chip good" }, "테스트 중") : null),
      h("p", { class: "small muted", style: "margin:4px 0" }, "마법 3개를 장착한 용사로 바로 전투를 시작한다. 끝나면 전투 전으로 돌아가며 저장에는 영향이 없다."),
      h("div", { class: "row" }, h("button", { class: "wbtn gold", type: "button", disabled: !!sandbox, onclick: () => testFight("lord") }, "마왕전"))),
    h("div", { class: "card" }, h("div", { class: "ttl" }, h("span", null, "자동 인생"), h("span", { class: "chip " + (auto.on ? "good" : "") }, auto.on ? "켜짐" : "꺼짐")),
      h("p", { class: "small muted", style: "margin:4px 0" }, "내 캐릭터가 NPC처럼 스스로 행동한다. 실제 세계에서 4배속으로 진행한다. 오류는 아래에 기록된다."),
      h("div", { class: "row" }, h("button", { class: "wbtn " + (auto.on ? "danger" : "gold"), type: "button", disabled: !playing(), onclick: () => { toggleAuto(); closeWin(); } }, auto.on ? "자동 인생 멈추기" : "자동 인생 시작"), !playing() ? h("span", { class: "small muted" }, "캐릭터를 먼저 만들어야 한다") : null),
      auto.errors.length ? h("div", { style: "margin-top:8px" }, h("div", { class: "small", style: "color:var(--red)" }, `오류 ${auto.errors.length}건`), auto.errors.slice(-5).map((e) => h("pre", { class: "small", style: "white-space:pre-wrap;color:var(--red)" }, e))) : null,
      auto.log.length ? h("ul", { class: "list compact", style: "margin-top:8px" }, auto.log.slice(-25).reverse().map((l) => h("li", null, h("span", { class: "d" }, l.t), h("span", { class: "t small" }, l.text)))) : null)];
}

// ---- 자동 인생: 내 캐릭터를 NPC처럼 움직인다
const auto = { on: false, wait: 0, log: [], errors: [], idle: 0 };
function toggleAuto() {
  auto.on = !auto.on; auto.wait = 0;
  if (auto.on) { speed = 4; renderSpeed(); autoSay("자동 인생 시작"); } else { autoSay("자동 인생 멈춤"); speed = settings.speed; renderSpeed(); }
  renderAutoPanel();
}
function autoSay(text) { auto.log.push({ t: `${W.date()} ${G.clockText(W)}`, text }); if (auto.log.length > 120) auto.log.shift(); renderAutoPanel(); }
function autoError(e) { auto.errors.push(`${W.date()} ${G.clockText(W)} · ${(e && e.stack || String(e)).split("\n").slice(0, 3).join(" | ")}`); autoSay("오류 발생 (테스트 창에 기록)"); }
function renderAutoPanel() {
  let el = $("#autoPanel");
  if (!auto.on) { if (el) el.remove(); return; }
  if (!el) { el = h("div", { class: "frame autopanel", id: "autoPanel" }); $(".tl").append(el); }
  el.replaceChildren(h("div", { class: "title" }, h("span", null, "자동 인생"), h("button", { class: "toggle", type: "button", onclick: toggleAuto }, "멈추기")),
    h("div", { class: "body" }, auto.log.slice(-5).reverse().map((l) => h("div", { class: "small" }, l.text)), auto.errors.length ? h("div", { class: "small", style: "color:var(--red)" }, `오류 ${auto.errors.length}건`) : null));
}
function goThen(x, y, fn, what) {
  if (Math.hypot(x + 0.5 - W.ppos.x, y + 0.5 - W.ppos.y) < 1.6) { fn(); return true; }
  if (walkTo(x, y, fn, true) === false) return false;
  if (what) autoSay(what);
  return true;
}
function autoTalk(n, labels) {
  const s = S.talk(W, n.id), said = [];
  for (const l of labels) { const o = S.findOpt(s, (x) => x.label.startsWith(l)); if (!o) break; o.go(); said.push(o.label); }
  S.endTalk(W, s);
  const last = [...s.lines].reverse().find((x) => x.who === "npc" || x.who === "sys");
  autoSay(`${n.name}: ${said.join(" → ") || "인사"}${last ? ` — “${last.text.slice(0, 50)}”` : ""}`);
}
function autoStep() {
  const p = W.player, e = G.ext(W), h = G.hour(W), I = G.ITEMS;
  if (session) endSession(); if (bmenu) closeMenu(); if (epView) epView = null;
  // 1) 대기 중인 요청
  const ep = W.episodes[0];
  if (ep) { const c = ep.choices[Math.floor(Math.random() * ep.choices.length)]; S.resolve(W, ep.id, c.id); autoSay(`${ep.title} → ${c.label}`); renderTalk(); return; }
  if (G.blockedReason(W)) return;
  const homePl = G.MAP.places.find((q) => q.town === p.home && q.kind === "inn");
  // 2) 밤엔 집에 가서 잔다
  if (h >= 22 || h < 6) { const [ex, ey] = G.entryOf(G.MAP.buildings[homePl.b]); goThen(ex, ey, () => { G.doBuilding(W, homePl, "sleep:home"); onNewDay(); autoSay("집에서 잤다"); }, "집으로 돌아간다"); return; }
  // 3) 배고프거나 지치면 먹는다
  if (p.energy < 30 || p.hunger >= 2) { const f = Object.keys(e.inv).find((id) => I[id] && I[id].food && e.inv[id] > 0); if (f) { autoSay("" + G.eat(W, f)); return; } }
  // 4) 미션
  for (const m of e.missions.filter((x) => !x.done)) {
    if (m.type === "visit" && h >= m.start && h < m.until) { const bd = G.MAP.buildings.find((b) => b.town === m.town && b.kind === "house" && b.hid === m.hid); const [ex, ey] = G.entryOf(bd);
      if (G.insideBuilding(W) === bd) { const pl = G.MAP.places.find((q) => q.b === bd.id); const r = G.doBuilding(W, pl, Math.random() < 0.5 ? "visit:tea" : "visit:look"); autoSay("" + (r.text || "")); return; }
      if (goThen(ex, ey - 1, () => {}, `${W.npcs[m.to].name}의 집에 놀러 간다`)) return; }
    if (m.type === "build" && (m.started || Object.entries(m.needs).every(([id, n]) => G.has(W, id, n)))) { const bd = G.MAP.buildings.find((b) => b.town === m.town && b.kind === "house" && b.hid === m.hid); const pl = G.MAP.places.find((q) => q.b === bd.id);
      if (goThen(pl.x, pl.y, () => { if (!m.started) G.startBuildWork(W, m); const key = `job:${m.town}:${m.id}`; for (let i = 0; i < 6; i++) if (G.siteOf(W, key)) { G.siteHaul(W, key, p, 1); G.siteBuild(W, key, p, 1); G.spend(W, 5, 1.9); } }, `${W.npcs[m.from].name}의 집 공사하러 간다`)) return; }
    const talkTo = (id, label) => { const x = W.npcs[id], k = x && G.walkers.get(id); if (!k || k.inside || !x.alive) return false; return goThen(Math.floor(k.x), Math.floor(k.y), () => autoTalk(x, [label]), `${jo(x.name, "을/를")} 찾아간다`); };
    if (m.ready) { if (m.from !== null && m.from !== undefined) { if (talkTo(m.from, "부탁하신 일 끝냈어요")) return; } else if (m.board === p.town) { const g = G.MAP.places.find((q) => q.town === p.town && q.kind === "guild"); if (g && goThen(g.x, g.y, () => autoSay(`의뢰 보고 ${S.deliverToBoard(W).n}건`), "길드에 보고하러 간다")) return; } continue; }
    if (m.type === "aid" && talkTo(m.from, { work: "일 도와주러", teach: "일 배우러", spar: "연습하러", intro: "이웃들을 소개" }[m.act])) return;
    if (m.type === "probe") { const q = S.probeNext(W, m), z = q ? null : S.suspects(W, m)[0]; if (q ? talkTo(q.id, "제 돈을 훔친") : z && talkTo(z.id, "당신이 훔쳤죠")) return; }
    if (m.type === "parcel" && talkTo(m.to, m.what || "꾸러미")) return;
    if (m.type === "message" && talkTo(m.to, `${W.npcs[m.from].name}의 안부`)) return;
    if (m.type === "fetch" && G.has(W, m.item, m.n)) { if (m.from !== null && m.from !== undefined) { if (talkTo(m.from, `${I[m.item].name} ${m.n}개를`)) return; } else { const g = G.MAP.places.find((q) => q.town === p.town && q.kind === "guild"); if (goThen(g.x, g.y, () => autoSay(`납품 ${S.deliverToBoard(W).n}건`), "길드에 납품하러 간다")) return; } }
  }
  // 5) 만들 수 있으면 만든다 (아직 없는 도구 먼저)
  const can = G.recipes(W).filter((c) => c.ok && (!c.r.out || !(I[c.r.out].tool && G.has(W, c.r.out))));
  if (can.length && Math.random() < 0.6) { autoSay("" + G.craft(W, can[0].r.id)); return; }
  // 6) 팔 것이 쌓이면 시장에 간다
  const keep = new Set(["stone", "branch", "fiber", "wood", "herb", "bread", "meat"]);
  const sell = Object.keys(e.inv).filter((id) => I[id] && I[id].sell && !I[id].tool && !keep.has(id) && e.inv[id] > 0);
  if (sell.reduce((s, id) => s + e.inv[id], 0) >= 6) { const mk = G.MAP.places.find((q) => q.town === p.town && q.kind === "market");
    if (mk && goThen(mk.x, mk.y, () => { for (const id of sell) { const r = G.doBuilding(W, mk, "sell:" + id); if (r.text) autoSay("" + r.text); } }, "시장에 팔러 간다")) return; }
  // 7) 낮에는 가끔 사람을 만난다
  if (Math.random() < 0.3 && h < 20) {
    const near = G.visibleNPCs(W).filter(({ n }) => A.isAdult(n) && n.alive).sort((a, b) => Math.hypot(a.k.x - W.ppos.x, a.k.y - W.ppos.y) - Math.hypot(b.k.x - W.ppos.x, b.k.y - W.ppos.y))[0];
    if (near) { const plans = [["요즘 어때요?", "도울 일 있어요?", "맡겨 주세요"], ["꿈이 뭐예요?", "응원할게요"], ["무슨 소식 없어요?"], ["집에 놀러 가도 돼요?"], ["부탁이 있어요", "일거리"], ["무언가 가르쳐", "‘"]];
      const plan = plans[Math.floor(Math.random() * plans.length)];
      if (goThen(Math.floor(near.k.x), Math.floor(near.k.y), () => autoTalk(near.n, plan), `${near.n.name}에게 말을 걸러 간다`)) return; }
  }
  // 8) 낮 동안 일터에서 일한다
  const wp = A.JOBS[p.job] && A.JOBS[p.job].workplace, wpl = wp && G.MAP.places.find((q) => q.town === p.town && q.kind === wp);
  if (wpl && h >= 9 && h < 16 && p.energy > 40 && Math.random() < 0.25) { if (goThen(wpl.x, wpl.y, () => { const a = G.buildingMenu(W, wpl).find((q) => q.work && q.work.steps && q.ok), r = a && G.doBuilding(W, wpl, "wk_auto:" + a.work.id); if (r && r.text) autoSay("" + r.text); }, `${wpl.name || "일터"}로 일하러 간다`)) return; }
  // 9) 채집: 가까운 열매·나무·바위·풀
  const px = Math.floor(W.ppos.x), py = Math.floor(W.ppos.y); let best = null, bd = 1e9;
  for (let y = py - 22; y <= py + 22; y++) for (let x = px - 22; x <= px + 22; x++) {
    if (!G.MAP.inb(x, y)) continue; const o = G.objAt(W, x, y);
    if (!o || !G.forageReady(W, x, y) || G.MAP.solid[G.MAP.I(x, y)] >= 0) continue;
    const d = Math.hypot(x - px, y - py) + Math.random() * 4; if (d < bd) { bd = d; best = [x, y]; }
  }
  if (best) { const [x, y] = best; e.sel = Math.max(0, e.hot.indexOf("hand")); if (goThen(x, y + 1, () => { G.face(W, x, y); const r = G.useAt(W, x, y); if (r) autoSay("" + r); }, "무언가 주우러 간다")) return; }
  // 10) 할 일이 없으면 마을을 거닌다
  const t = G.TOWN_POS[p.town]; if (t) goThen(t[0] + Math.floor(Math.random() * 20) - 10, t[1] + Math.floor(Math.random() * 16) - 8, () => {}, null);
}

// ------------------------------------------------------------ 메인 화면
let titlePanel = "main", brewing = null, barMode = null, selSlot = null, dupSlot = null, shareMsgT = "";
const randSeed = () => 1 + Math.floor(Math.random() * 999998);
async function newSeedWorld(seed) {   /* seed가 없으면 아무 세계나 */
  let save = spare && (!seed || seed === spare.seed) ? spare.save : null; spare = null; barMode = null;
  if (!save) {
    const me = brewing = { p: 0 }; titlePanel = "brew"; renderTitle();
    save = await freshWorld(seed || randSeed(), (p) => { me.p = p; const b = $("#title .brewbar > span"); if (b) b.style.width = `${Math.round(p * 100)}%`; return brewing === me; });
    if (!save || brewing !== me) return;   /* 그만두었다 */
  }
  brewing = null; startWorld(A.World.deserialize(save), true);
}
function openTitle(first) {
  if (!first) autosave(true);   /* 막 열었을 때는 저장하지 않는다: 하던 것이 없고, 다른 탭에서 하는 세계를 건드린다 */
  if (auto.on) toggleAuto();
  titleOpen = true; tipOn = null; $("#tip").hidden = true; titlePanel = "main"; barMode = null; selSlot = null; shareMsgT = ""; win = null; $("#win").hidden = true; renderTitle();
}
function closeTitle() { titleOpen = false; const t = $("#title"); if (t) t.remove(); $("#game").classList.remove("titling"); renderAll(); refocus(); }
function startWorld(w, newSlot) {
  if (newSlot) claim(slotId = newSlotId());
  setWorld(w); closeTitle(); speed = settings.speed; renderSpeed();
  if (!playing()) openWin("born");
}
function renderTitle() {
  let el = $("#title");
  if (!el) { el = h("div", { id: "title", class: "titlescreen" }); $("#game").append(el);
    if (W && view && !playing()) { const t = Object.values(W.towns).filter((x) => !x.fallen && G.TOWN_POS[x.id]).sort((a, b) => W.residents(b.id, true).length - W.residents(a.id, true).length)[0];   /* 첫 화면 뒤로는 가장 붐비는 마을이 흐른다 */
      if (t) { const [x, y] = G.TOWN_POS[t.id]; view.cam = { x: x - 6, y }; } } }
  const slots = slotsList(), when = (t) => new Date(t).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const back = h("button", { class: "mirback", type: "button", title: "처음으로", "aria-label": "처음으로", onclick: () => { titlePanel = "main"; brewing = null; renderTitle(); } }, "<");
  let body;
  const go = async (sl, steal) => {
    if (!(await claim(sl.id, steal))) { dupSlot = sl; titlePanel = "dup"; renderTitle(); return; }   /* 다른 탭에 열려 있다: 한 번 묻는다 */
    const w = await openSlot(sl.id); if (w) startWorld(w);
  }, last = slots[0], cur = slotOf(slotId);
  if (titlePanel === "main") body = h("div", { class: "tmenu" },
    last ? h("button", { class: "tbtn gold", type: "button", onclick: () => go(last) }, "이어하기", h("small", null, `${last.name} · ${last.date}${last.player ? " · " + last.player : ""}`)) : null,
    h("button", { class: "tbtn", type: "button", onclick: () => { if (slots.length >= MAX_SLOTS) { titlePanel = "new"; renderTitle(); } else newSeedWorld(); } }, "새 게임 시작하기"),   /* 이름·시드는 묻지 않는다. 시드는 설정에서 복사 */
    h("button", { class: "tbtn", type: "button", onclick: () => { titlePanel = "load"; renderTitle(); } }, "불러오기", h("small", null, `저장 칸 ${slots.length}/${MAX_SLOTS}`)),
    h("button", { class: "tbtn", type: "button", onclick: () => { titlePanel = "settings"; renderTitle(); } }, "설정"),
    W && playing() && !taken ? h("button", { class: "tbtn", type: "button", onclick: () => { if (cur && held !== slotId) go(cur); else closeTitle(); } }, "게임으로 돌아가기") : null,
    h("button", { class: "tbtn", type: "button", onclick: () => { titlePanel = "quit"; renderTitle(); } }, "저장하고 마치기"));
  else if (titlePanel === "brew") body = h("div", { class: "tpanel" }, h("h3", { class: "thead" }, back, "새 게임"), h("p", null, "세계를 생성하는 중…"), h("div", { class: "brewbar" }, h("span", { style: `width:${Math.round(brewing.p * 100)}%` })));
  else if (titlePanel === "dup") body = h("div", { class: "tpanel" }, h("h3", { class: "thead" }, back, "이어하기"),
    h("p", null, "이 세계는 다른 탭에 열려 있다."),
    h("div", { class: "tbar" }, h("span", { class: "tbarq" }, "여기서 이어할까요?"),
      h("button", { class: "wbtn gold", type: "button", onclick: () => go(dupSlot, true) }, "이어하기"),
      h("button", { class: "link small", type: "button", onclick: () => { titlePanel = "main"; renderTitle(); } }, "취소")));
  else if (titlePanel === "new") body = h("div", { class: "tpanel" }, h("h3", { class: "thead" }, back, "새 게임"),
    h("p", { class: "small", style: "color:var(--red)" }, `저장 칸이 가득 찼다 (${MAX_SLOTS}개). 불러오기에서 하나를 삭제해야 한다.`));
  else if (titlePanel === "load") {   /* 위는 세계 목록(눌러서 고르기), 아래는 붙박이 띠: 크게 불러오기 + 공유 · 지우기 · 시드로 받기 */
    if (!slots.some((x) => x.id === selSlot)) selSlot = slots.length ? (slots.find((x) => x.id === slotId) || slots[0]).id : null;
    const sel = slots.find((x) => x.id === selSlot), full = slots.length >= MAX_SLOTS;
    const ico = (name, label, go, off) => h("button", { class: "ticon", type: "button", title: label, "aria-label": label, disabled: !!off, onclick: go }, h("img", { src: `ui/ic_${name}.png`, alt: "" }), h("small", null, label.replace(/ .*/, "")));
    const share = async () => { const seed = sel.seed || ((await loadSlotLocal(sel.id)) || {}).seed; if (!seed) return; const done = () => { shareMsgT = `시드 ${seed} 복사 완료`; renderTitle(); }; if (navigator.clipboard) navigator.clipboard.writeText(String(seed)).then(done, done); else done(); };
    const bar = barMode === "seed" ? [h("input", { class: "field num", id: "seedIn", type: "number", min: 1, max: 999999, placeholder: "시드 입력", "aria-label": "시드 입력" }),
        h("button", { class: "wbtn gold", type: "button", disabled: full, onclick: () => { const v = parseInt($("#seedIn").value, 10); if (v >= 1 && v <= 999999) newSeedWorld(v); } }, "시작하기"),
        h("button", { class: "link small", type: "button", onclick: () => { barMode = null; renderTitle(); } }, "취소")]
      : barMode === "del" && sel ? [h("span", { class: "tbarq" }, "이 세계를 삭제할까요?"),
        h("button", { class: "wbtn danger", type: "button", onclick: () => { barMode = null; store.del(SLOT_PREFIX + sel.id); writeSlots(slotsList().filter((x) => x.id !== sel.id)); if (slotId === sel.id) slotId = null; selSlot = null; renderTitle(); } }, "삭제"),
        h("button", { class: "link small", type: "button", onclick: () => { barMode = null; renderTitle(); } }, "취소")]
      : [h("button", { class: "wbtn gold tbig", type: "button", disabled: !sel, onclick: () => go(sel) }, "불러오기"),
        ico("share", "공유 (시드 복사)", share, !sel), ico("del", "삭제", () => { barMode = "del"; shareMsgT = ""; renderTitle(); }, !sel),
        ico("get", "시드 입력", () => { barMode = "seed"; shareMsgT = ""; renderTitle(); setTimeout(() => { const i = $("#seedIn"); if (i) i.focus(); }, 30); })];
    body = h("div", { class: "tpanel tload" }, h("h3", { class: "thead" }, back, "불러오기"),
      slots.length ? h("ul", { class: "wlist" }, slots.map((sl) => h("li", null, h("button", { class: "wrow" + (sl.id === selSlot ? " on" : ""), type: "button", "aria-pressed": String(sl.id === selSlot),
        onclick: () => { selSlot = sl.id; barMode = null; shareMsgT = ""; renderTitle(); } },
        h("span", { class: "wname" }, `${sl.name} · ${sl.date} ${sl.clock || ""}`),
        h("span", { class: "small muted" }, `${sl.player ? sl.player + (sl.job ? " (" + sl.job + ")" : "") : "캐릭터 없음"} · ${when(sl.savedAt)}${sl.seed ? " · 시드 " + sl.seed : ""}`))))) : h("p", { class: "muted" }, "저장된 세계가 없다."),
      shareMsgT ? h("p", { class: "small muted tmsg" }, shareMsgT) : null,
      h("div", { class: "tbar" }, ...bar));
  }
  else if (titlePanel === "settings") {
    const row = (label, ctl) => h("label", { class: "srow" }, h("span", null, label), ctl);
    const sel = (key, opts) => h("select", { class: "field", onchange: (e) => { settings[key] = +e.target.value; saveSettings(); renderTitle(); } }, opts.map(([v, l]) => h("option", { value: v, selected: settings[key] === v }, l)));
    body = h("div", { class: "tpanel" }, h("h3", { class: "thead" }, back, "설정"),
      row("처음 게임 속도", sel("speed", [[1, "×1 (보통)"], [2, "×2"], [4, "×4"]])),
      row("자동 저장 간격", sel("autosave", [[30, "30초"], [90, "1분 30초"], [300, "5분"]])),
      row("글자·창 크기", sel("uiScale", [[0.85, "작게"], [1, "보통"], [1.15, "크게"], [1.3, "아주 크게"]])),
      row("화면 흔들림", sel("shake", [[1, "보통"], [0.5, "약하게"], [0, "끄기"]])),
      row("화면 번쩍임", sel("flash", [[1, "켜기"], [0, "끄기"]])),
      row("음악", sel("music", [[0, "끄기"], [0.25, "작게"], [0.5, "보통"], [0.8, "크게"]])),
      row("효과음", sel("sfx", [[0, "끄기"], [0.4, "작게"], [0.8, "보통"], [1, "크게"]])),
      row("약속 30분 전 알림", sel("remind", [[1, "켜기"], [0, "끄기"]])),
      row("조작", sel("keys", [[2, "마우스 우클릭 이동·상호작용 · Q W E 마법"], [0, "방향키 이동 · A S D 마법"], [1, "WASD 이동 · J K L 마법"]])),
      row("휴대폰 조이스틱", sel("stickFixed", [[0, "터치한 위치에 표시"], [1, "위치 고정"]])),
      h("p", { class: "small muted" }, "설정은 이 브라우저에만 저장된다."));
  } else body = h("div", { class: "tpanel" }, h("h3", { class: "thead" }, back, "저장하고 마치기"), h("p", null, W && W.player ? "저장을 마쳤다. 이 탭을 닫아도 된다. 다시 열면 ‘이어하기’로 계속할 수 있다." : "이 탭을 닫아도 된다."));
  el.replaceChildren(h("div", { class: "ttbox" + (titlePanel === "main" ? "" : " sub") }, h("div", { class: "tlogo" }, h("div", { class: "tl1" }, "TANDREL"), h("div", { class: "tl2" }, "각자의 이야기가 엮여 역사가 되는 곳")), body));
  $("#game").classList.add("titling");
}
function bootErr(e) {   /* 화면에 오류 한 줄: 어디서 멈췄는지 사용자가 보고 알려 줄 수 있게 */
  let el = $("#booterr"); if (!el) { el = h("div", { id: "booterr", onclick: () => el.remove() }); document.body.appendChild(el); }
  el.textContent = "오류: " + String(e && (e.message || e)).slice(0, 160) + " (" + String(e && e.stack || "").split(String.fromCharCode(10)).slice(1, 4).map((x) => x.trim().replace(/https?:[^ )]*\//, "")).join(" ← ").slice(0, 240) + ")";
}
const told = new Set();   /* 장면마다 나는 같은 오류는 한 번만 알린다 */
window.addEventListener("error", (ev) => { if (told.has(ev.message)) return; told.add(ev.message); bootErr(ev.error || ev.message); });
async function boot(data) {
  let w = null;
  if (data && data.save) try { w = A.World.deserialize(data.save); } catch (e) {}
  if (!w) w = loadAuto();
  if (!w) { const sl = slotsList()[0]; if (sl) w = await openSlot(sl.id); } // 배경으로 보여 줄 최근 세계
  let fresh = !w;
  if (!w) { const seed = randSeed(), bar = $("#boot .bootbar > span"), msg = $("#boot .bootmsg"); if (msg) msg.textContent = "세계를 생성하는 중";
    const save = await freshWorld(seed, (p) => { if (bar) bar.style.width = `${Math.round(p * 100)}%`; }); spare = { seed, save }; w = A.World.deserialize(save); }   /* 처음 온 사람: 이 세계를 새 게임이 이어받는다 */
  view = new WorldView($("#world"), { onClick: onWorldClick, hasPlayer: playing, fast: () => mouseMode() && playing() && !titleOpen });
  const show = (x) => { W = x; G.setup(W); if (W.ppos) view.cam = { x: W.ppos.x, y: W.ppos.y }; renderAll(); };
  try { show(w); } catch (e) {   /* 남은 저장을 지금 코드로 못 세우면 메인 화면까지 멈췄다(2026-12-08): 배경만 새 세계로 바꾸고 오류를 띄운다. 저장은 지우지 않는다 */
    if (fresh) throw e; bootErr(e); fresh = true; show(A.freshWorld(1, "탄드렐"));
  }
  speed = settings.speed;
  if (data && data.save) { if (!playing()) openWin("born"); } else openTitle(true); // 처음엔 메인 화면
  setupTouch();
  if (globalThis.__badName) bootErr(globalThis.__badName);
  requestAnimationFrame(frame);
  requestAnimationFrame(() => { const b = $("#boot"); if (b) b.remove(); });   /* 첫 그림이 그려진 뒤 불러오는 화면을 걷는다 */
  $("#world").focus();
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ save: W ? W.serialize() : null }));
const bootSafe = (d) => boot(d).catch(bootErr);   /* boot가 기다리는 동안(저장 풀기) 난 오류도 화면에 */
if (hot && hot.ready) hot.ready(bootSafe); else bootSafe(hot && hot.data ? hot.data : {});
})();
