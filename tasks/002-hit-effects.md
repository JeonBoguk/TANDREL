# 002 효과 더하기: 타격·마법·줍기·굴뚝 연기
상태: 끝

## 왜
싸우거나 사냥할 때 손맛이 없고, 물건을 주워도 반응이 없고, 마을 굴뚝도 조용하다. 게임 규칙·수치는 바꾸지 않고 **보이는 것만** 더한다.
이미 있는 것: 내가 맞으면 화면이 붉어진다(`view.hurt`), 짐승은 맞으면 흰색으로 번쩍인다(`a.hurt`). 이 둘은 그대로 둔다.

## 할 일
아래 고칠 곳을 **차례대로** 그대로 바꾼다. `찾기`의 글은 파일에 정확히 한 번 있다(편집기의 찾기로 찾는다). 그 글을 `바꾸기`의 글로 바꾼다. 다른 곳은 건드리지 않는다.

### 1) `game/game.js` — 내가 맞으면 화면 흔들림
찾기:
```js
    if (!fight || fight.inv > 0 || fight.done) return false;
```
바꾸기:
```js
    if (!fight || fight.inv > 0 || fight.done) return false;
    G.shake = 0.2; // 화면 흔들림 (render.js가 줄인다)
```

### 2) `game/game.js` — 적을 맞히면 번쩍 + 속성 모양으로 터짐
찾기:
```js
function fDamage(f, d, k) { const E = EL(), opp = k && E[k] && E[k].opp === f.kind; f.hp -= d * (opp ? 1.5 : 1);
```
바꾸기:
```js
function fDamage(f, d, k) { const E = EL(), opp = k && E[k] && E[k].opp === f.kind; f.hp -= d * (opp ? 1.5 : 1); f.flash = 0.15; fight.fx.push({ x: f.x, y: f.y - 0.8, t: 0.4, burst: k || "hit" });
```

### 3) `game/game.js` — 번쩍임 시간 줄이기
찾기:
```js
    if (Math.hypot(me.x - F.arena[0], me.y - F.arena[1]) > 18) { endFight(w, "fled"); return; }
```
바꾸기:
```js
    for (const f of F.foes) if (f.flash > 0) f.flash -= dt;
    if (Math.hypot(me.x - F.arena[0], me.y - F.arena[1]) > 18) { endFight(w, "fled"); return; }
```

### 4) `game/game.js` — 물건을 얻으면 떠오를 목록에 넣기
찾기:
```js
    e.inv[id] = (e.inv[id] || 0) + n;
```
바꾸기:
```js
    e.inv[id] = (e.inv[id] || 0) + n;
    if (n > 0 && w.player && !w.player.asleep) { const q = (G.gotFx = G.gotFx || []); q.push({ id, t: 0.9 }); if (q.length > 4) q.shift(); } // 머리 위로 떠오르는 물건 (render.js)
```

### 5) `game/game.js` — 시험에서 쓰도록 내보내기
찾기:
```js
fightAttack, fightSpecial,
```
바꾸기:
```js
fightAttack, fightSpecial, fDamage,
```

### 6) `game/render.js` — 화면 흔들기
찾기:
```js
      this.camQx = Math.round(this.cam.x * TS * RES); this.camQy = Math.round(this.cam.y * TS * RES);   // 이 프레임의 카메라 (실제 버퍼 픽셀 격자)
```
바꾸기:
```js
      this.camQx = Math.round(this.cam.x * TS * RES); this.camQy = Math.round(this.cam.y * TS * RES);   // 이 프레임의 카메라 (실제 버퍼 픽셀 격자)
      if (G.shake > 0) { G.shake -= state.dt; this.camQx += Math.round(Math.sin(this.t * 80) * 4); this.camQy += Math.round(Math.cos(this.t * 65) * 3); } // 맞았을 때 화면 흔들림
```

### 7) `game/render.js` — 맞은 적 깜박임
찾기:
```js
          this.person(b, f.n, sx, sy, foe ? "down" : "up", !f.frozen && !f.rooted, false);
```
바꾸기:
```js
          if (!(f.flash > 0 && Math.floor(this.t * 30) % 2)) this.person(b, f.n, sx, sy, foe ? "down" : "up", !f.frozen && !f.rooted, false); // 맞은 적은 깜박인다
```

### 8) `game/render.js` — 터짐 그리기 부르기
찾기:
```js
        else if (f.text) {
```
바꾸기:
```js
        else if (f.burst) this.burst(b, f, T(f.x, f.y), EL);
        else if (f.text) {
```

### 9) `game/render.js` — 터짐 모양 함수 (새로)
찾기:
```js
    /** 싸움의 탄·경고·효과 (단색, 그라데이션 없이) */
```
바꾸기:
```js
    /** 맞힌 자리에 터지는 것: 속성마다 모양이 다르다 (테두리 있는 단색 점, 0.4초) */
    burst(b, f, [x, y], EL) {
      const k = f.burst, p = 1 - Math.max(0, f.t) / 0.4, col = (EL[k] && EL[k].color) || "#f4f0e0", O = "#1a1410", r = 3 + p * 10;
      const dot = (dx, dy, s = 2) => { b.fillStyle = O; b.fillRect(Math.round(x + dx) - 1, Math.round(y + dy) - 1, s + 2, s + 2); b.fillStyle = col; b.fillRect(Math.round(x + dx), Math.round(y + dy), s, s); };
      if (k === "fire") for (let i = 0; i < 6; i++) dot(Math.cos(i) * r * 0.6, -p * 14 - (i % 3) * 3);   // 위로 튀는 불티
      else if (k === "frost") for (let i = 0; i < 8; i++) dot(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r * 0.6);   // 사방으로 조각
      else if (k === "storm") { b.strokeStyle = col; b.lineWidth = 2; b.beginPath(); b.moveTo(x - 4, y - 14); b.lineTo(x + 3, y - 7); b.lineTo(x - 2, y - 4); b.lineTo(x + 4, y + 3); b.stroke(); }   // 지그재그
      else if (k === "earth") for (let i = 0; i < 6; i++) dot((i - 2.5) * 3, -6 + p * 12 + (i % 2) * 2);   // 떨어지는 돌가루
      else if (k === "wind") { b.strokeStyle = col; b.lineWidth = 2; b.beginPath(); b.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI * 2); b.stroke(); }   // 둥근 고리
      else if (k === "verdant") for (let i = 0; i < 5; i++) dot((i - 2) * 4, 6 - p * 14 - (i % 2) * 3);   // 아래에서 올라오는 잎
      else if (k === "light") for (let i = -2; i <= 2; i++) { dot(i * (2 + p * 3), 0); dot(0, i * (2 + p * 3)); }   // 십자 반짝임
      else if (k === "shadow") for (let i = 0; i < 6; i++) dot(Math.cos(i) * (12 - p * 11), Math.sin(i) * (12 - p * 11) * 0.6);   // 안으로 빨려듦
      else for (let i = 0; i < 5; i++) dot(Math.cos(i * 1.3) * r, Math.sin(i * 1.3) * r * 0.6, 1);   // 맨손·무기: 작은 파편
    }
    /** 싸움의 탄·경고·효과 (단색, 그라데이션 없이) */
```

### 10) `game/render.js` — 떠오르는 물건 그리기
찾기:
```js
      if (FG) this.fightLayer(b, FG, ELc);
```
바꾸기:
```js
      if (FG) this.fightLayer(b, FG, ELc);
      if (G.gotFx && G.gotFx.length && this.playerBuf) { // 얻은 물건이 머리 위로 떠올라 사라진다
        const [px, py] = this.playerBuf, q = G.gotFx;
        q.forEach((g, i) => { g.t -= state.dt; const p = 1 - Math.max(0, g.t) / 0.9; if (p < 0.75 || Math.floor(this.t * 20) % 2) b.drawImage(itemIconCanvas(g.id), Math.round(px - 6 + (i - (q.length - 1) / 2) * 13), Math.round(py - 42 - p * 10), 12, 12); });
        G.gotFx = q.filter((g) => g.t > 0);
      }
```

### 11) `game/render.js` — 굴뚝 연기
찾기:
```js
      else if (hc) b.drawImage(hc, sx - s.ax, sy + H - s.ay, s.c.width, s.c.height); else b.drawImage(s.c, sx - s.ax, sy + H - s.ay);
```
바꾸기:
```js
      else if (hc) b.drawImage(hc, sx - s.ax, sy + H - s.ay, s.c.width, s.c.height); else b.drawImage(s.c, sx - s.ax, sy + H - s.ay);
      if (["house", "inn", "tavern", "forge"].includes(bd.kind) && G.insideBuilding(w) !== bd) { // 굴뚝 연기: 지붕 오른쪽 위에서 덩어리가 오르며 옅어진다 (밤·비는 진하게, 겨울엔 하나 더)
        const top = sy + H - s.ay, cx = sx - s.ax + (s.full ? s.full.width / RES : s.c.width) * 0.7, thick = G.isNight(w) || ["비", "폭풍"].includes((w.weather || {}).kind), n = w.season === "겨울" ? 4 : 3;
        b.fillStyle = "#cfcac0";
        for (let i = 0; i < n; i++) { const p = (this.t * 0.35 + i / n + bd.id * 0.37) % 1, r = 1.5 + p * 2.5; b.globalAlpha = (1 - p) * (thick ? 0.8 : 0.6); b.fillRect(Math.round(cx + Math.sin(p * 4 + i) * 3 - r), Math.round(top - 4 - p * 22 - r), Math.round(r * 2), Math.round(r * 2)); }
        b.globalAlpha = 1;
      }
```

### 시험 더하기: `game/test.js`
`    { id: "fieldfight",` 줄 **바로 위**에 아래를 넣는다:
```js
    { id: "fxstate", name: "효과: 맞으면 화면 흔들림, 맞힌 적은 깜박이고 속성 모양으로 터지며, 물건을 얻으면 머리 위로 떠오른다", run(t) {
      const W = t.w, p = t.p();
      W.war.active = true; p.at_war = true; p.health = 10; W.war.front = 50; G.startFight(W, "frontline"); const F = G.fight;
      G.shake = 0; F.inv = 0; F.shots.push({ x: W.ppos.x, y: W.ppos.y, vx: 0, vy: 0, kind: "arrow", from: "foe", life: 5, t: 0 }); G.updateFight(W, 0.02);
      t.check(G.shake > 0, `맞으면 화면 흔들림 값 ${G.shake}`);
      const f = F.foes[0]; G.fDamage(f, 1, "fire");
      t.check(f.flash > 0 && F.fx.some((x) => x.burst === "fire"), "맞힌 적: 깜박임 + 불꽃 모양 터짐");
      G.updateFight(W, 0.5);
      t.check(!(f.flash > 0) && !F.fx.some((x) => x.burst), "잠깐 뒤 사라진다");
      G.endFight(W, "fled"); G.updateFight(W, 3); p.at_war = false; W.war.active = false;
      G.gotFx = []; G.give(W, "wood", 1);
      t.check(G.gotFx.length === 1 && G.gotFx[0].id === "wood", "물건을 얻으면 떠오를 목록에 하나");
    } },
```

## 하지 말 것
- 위에 적은 곳 말고 고치지 않는다. 피해량·시간·확률 같은 수치를 바꾸지 않는다.
- 그라데이션·빛 번짐을 쓰지 않는다. 연기만 반투명(globalAlpha)이고 나머지는 테두리 있는 단색 점이다(`docs/DESIGN.md`).
- `찾기` 글이 파일에 없거나 두 번 이상 나오면 고치지 말고 `## 결과
- 제미나이가 이 지시서를 고쳐 쓰기 전 판(찾기→바꾸기가 없던 판)으로 작업했다. 효과의 종류는 같고 만든 방식이 다르다(`G.shake`·`G.meFlash`·`f.hurt`, `drawHitFx` 8속성, `G.popups` 떠오르는 아이템·회복 점, `chimneySmoke`).
- `game/game.js`: 맞으면 화면 흔들림·흰 번쩍임, 맞힌 적 번쩍임과 속성별 파편, 짐승을 맞혀도 파편, 물건을 얻으면 아이콘이 떠오름, 먹기·빛 마법으로 회복하면 초록 점(효과 목록은 60개까지).
- `game/render.js`: 카메라 흔들림, 흰 번쩍임(`whiteFlash`), 8속성 파편(`drawHitFx`), `worldFxLayer`, 굴뚝 연기.
- `game/test.js`: `fxstate` 시나리오.
- 검토하며 고친 것 (Claude):
  - 회복 점이 두 겹으로 뜨던 것: 그리기 코드에서도 '체력이 올랐으면' 또 띄웠다(그리기에서 게임 상태를 바꾸는 것이기도 해서 뺐다).
  - 굴뚝 연기가 지붕 폭 70% 자리에서 나와 굴뚝과 어긋나던 것: 건물 그림마다 굴뚝 꼭대기를 재 두고(`CHIMNEY`), 늘린 벽만큼 옮겨 그 자리에서 나오게 했다. 연기 점은 버퍼 1칸(캐릭터와 같은 도트)으로.
- 검증: `node tools/runtests.js` 전체 통과, 브라우저에서 굴뚝 연기·떠오르는 빵·피격 흔들림을 확인.
