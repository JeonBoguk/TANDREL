"""브라우저로 한 번 돌려 보는 시험: 새 게임 → 걷기 → 닫고 다시 열기 → 그리기 오류 → 두 탭.
python tools/test_browser.py [game 폴더]   (pip install playwright · playwright install chromium, 사파리 엔진은 BROWSER=webkit)
하나라도 틀리면 실패로 끝난다. 배포 앞에서도 돈다(.github/workflows/pages.yml)."""
import sys, os, threading, functools, time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf8')
GAME = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'game'))
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=GAME)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
bad = []
def check(name, ok, info=''):
    print('통과' if ok else '실패', name, '' if ok else info, flush=True)
    if not ok: bad.append(name)
# 저장 칸을 그대로 읽는다: [{id, gold}]
STORED = """async () => { const out = []; for (const x of JSON.parse(localStorage.getItem('asteria.slots.v1') || '[]')) {
  let t = localStorage.getItem('asteria.slot.v1.' + x.id); if (!t) continue;
  if (t.startsWith('gz:')) t = await new Response(new Blob([Uint8Array.from(atob(t.slice(3)), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const d = JSON.parse(t), p = d.npcs.find((n) => n.id === d.playerId); out.push({ id: x.id, gold: p ? p.gold : null }); } return out; }"""
gold = lambda p: p.evaluate('asteriaWorld().player.gold')
stored = lambda p: {x['id']: x['gold'] for x in p.evaluate(STORED)}
def setgold(p, n): p.evaluate(f'asteriaWorld().player.gold = {n}')
def until(f, sec=8):
    t = time.time()
    while time.time() - t < sec:
        if f(): return True
        time.sleep(0.1)
    return False
def tab(cx, errs):
    p = cx.new_page(); p.on('pageerror', lambda e: errs.append(str(e))); p.goto(URL, wait_until='domcontentloaded'); p.wait_for_selector('.tbtn', timeout=40000); return p
def cont(p): p.click('.tbtn.gold'); p.wait_for_selector('#title', state='detached', timeout=20000)
def born(p):
    p.evaluate("() => { window.__brew = 0; new MutationObserver(() => { if (document.querySelector('.brewbar')) window.__brew++; }).observe(document.querySelector('#title'), { childList: true, subtree: true }); }")
    p.click('.tbtn:has-text("새 게임")'); p.wait_for_selector('#title', state='detached', timeout=40000); p.brewed = p.evaluate('__brew')
    for _ in range(60):
        if p.evaluate('!!asteriaWorld().player'): break
        for sel in ('#bName', '#win .wbtn.gold', '#win .ntowns button', '#win .opt'):
            if p.locator(sel).count():
                if sel == '#bName': p.fill('#bName', '하늘'); p.click('#win button[type=submit]')
                else: p.locator(sel).first.click()
                break
        p.wait_for_timeout(250)
    try: p.wait_for_selector('#talk .tsay', timeout=8000); p.first = p.locator('#talk .tsay').inner_text()   # 촌장이 다가와 첫 일을 말한다
    except Exception: p.first = ''
    for _ in range(20):
        if p.evaluate("document.querySelector('#talk').hidden"): break
        o = p.locator('#talk .opt'); p.wait_for_timeout(550); (o.first if o.count() else p.locator('#talk .tpanel')).click()
with sync_playwright() as pw:
    b = getattr(pw, os.environ.get('BROWSER', 'chromium')).launch()
    try:
        cx = b.new_context(viewport={'width': 1280, 'height': 800}); errs = []
        p = tab(cx, errs)
        born(p); check('새 게임으로 태어난다', p.evaluate('!!asteriaWorld().player'))
        check('첫 일은 글 상자가 아니라 대화로 듣는다', '첫 일부터' in p.first and p.evaluate("document.querySelector('#tell').hidden && document.querySelector('#talk').hidden"), p.first)
        check('처음 온 사람의 새 게임은 첫 화면의 세계를 이어받아 기다리지 않는다', p.brewed == 0, p.brewed)
        a = p.evaluate('[asteriaWorld().ppos.x, asteriaWorld().ppos.y]')
        for x, y in ((520, 400), (640, 520), (640, 280), (760, 400)): p.mouse.click(x, y, button='right'); p.wait_for_timeout(500)
        check('오른쪽 클릭으로 걷는다', p.evaluate(f'Math.hypot(asteriaWorld().ppos.x - {a[0]}, asteriaWorld().ppos.y - {a[1]}) > 0.3'))
        # 떠나는 길마다: 방금 번 돈이 남아 있나
        for i, (way, go) in enumerate((('탭 닫기', lambda q: q.close()), ('새로 고침', lambda q: q.reload()), ('다른 주소로 가기', lambda q: q.goto('about:blank')))):
            setgold(p, 1001 + i); go(p)
            if not p.is_closed(): p.close()
            p = tab(cx, errs); cont(p); check(f'{way} 뒤에도 놀이가 남는다', gold(p) == 1001 + i, f'{gold(p)}닢')
        check('다시 열어도 저장 칸은 하나다', len(stored(p)) == 1, str(stored(p)))
        n = len(errs)
        p.evaluate("() => { const v = asteriaView(), d = v.draw; window.__n = 0; v.draw = function (...a) { if (++window.__n <= 3) throw new Error('일부러 낸 오류'); return d.apply(this, a); }; }")
        check('그리기 오류가 나도 계속 돈다', until(lambda: p.evaluate('window.__n') > 10, 3), f"{p.evaluate('window.__n')}장"); del errs[n:]
        # 두 탭: 같은 세계를 또 열 때만 한 번 묻는다. 이어하면 먼저 탭은 물러나고 저장하지 않는다
        try:
            setgold(p, 2000); q = tab(cx, errs); ask = '.tpanel:has-text("다른 탭에 열려 있다")'
            q.click('.tbtn.gold'); q.wait_for_selector(ask, timeout=5000); q.click('.tpanel .link'); p.wait_for_timeout(300)
            check('같은 세계를 또 열면 묻고, 취소하면 먼저 탭이 계속한다', q.locator('.tmenu').count() == 1 and p.locator('#title').count() == 0)
            q.click('.tbtn.gold'); q.click('.tpanel .wbtn.gold'); q.wait_for_selector('#title', state='detached', timeout=15000)
            check('이어하면 먼저 탭이 물러난다', until(lambda: p.locator('#title').count() == 1))
            setgold(p, 1); setgold(q, 4000); q.evaluate("dispatchEvent(new Event('pagehide'))"); p.evaluate("dispatchEvent(new Event('pagehide'))"); p.wait_for_timeout(600)
            check('옛 탭이 새 놀이를 덮지 않는다', list(stored(q).values()) == [4000], str(stored(q)))
            p.click('.tbtn:has-text("새 게임")'); p.wait_for_selector('#title', state='detached', timeout=40000); check('다른 세계는 묻지 않고 함께 한다', until(lambda: len(stored(p)) == 2) and q.locator('#title').count() == 0)
            q.close(); p.close(); p = tab(cx, errs); p.click('.tbtn:has-text("불러오기")'); p.locator('.wrow', has_text='하늘').click(); p.click('.tbig'); p.wait_for_selector('#title', state='detached', timeout=15000)
            check('먼저 탭을 닫았으면 묻지 않는다', gold(p) == 4000, f'{gold(p)}닢')
        except Exception as e: check('두 탭', False, str(e).split('\n')[0])
        # 옷에 보이는 삶: 형편 · 해진 정도 · 나라에 따라 주민 옷이 달라지고, 내 옷은 그대로다 (docs/DIVERSITY.md 8장)
        r = p.evaluate("""() => { const W = asteriaWorld(), A = Asteria, pic = (n, o, me) => drawPerson({ ...n, dz: null, ...o }, 'down', 1, me).toDataURL(), n = W.alive().find((x) => x !== W.player && A.isAdult(x) && x.job === 'farmer' && !x.at_war && !x.gear), nat = Object.keys(W.nations);
          return [new Set([{ dress: 0, wear: 0 }, { dress: 1, wear: 0 }, { dress: 2, wear: 0 }, { dress: 1, wear: 3.5 }].map((o) => pic(n, o, false))).size, new Set(Object.values(W.towns).map((t) => t.nation)).size > 1 ? new Set(Object.values(W.towns).map((t) => pic(n, { job: 'guard', town: t.id, dress: 1, wear: 0 }, false))).size : 2, new Set([{ dress: 1, wear: 0 }, { dress: 0, wear: 0 }, { dress: 1, wear: 3.5 }].map((o) => pic(W.player, o, true))).size === 3]; }""")
        check('옷에 형편과 나라가 보인다', r[0] == 4 and r[1] >= 2 and r[2], str(r))
        # 휴대폰 크기에서 칸보다 큰 그림도 한가운데에 있다 (단축바 · 얼굴)
        p.set_viewport_size({'width': 812, 'height': 375}); r = p.evaluate("""() => { const g = document.querySelector('.game'), had = g.classList.contains('touch'); g.classList.add('touch');
          const m = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, L = [...document.querySelectorAll('#hotbar .slot canvas, .tl .portrait canvas')].map((c) => { const a = m(c), b = m(c.parentElement); return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); });
          if (!had) g.classList.remove('touch'); return [L.length, Math.max(...L)]; }"""); p.set_viewport_size({'width': 1280, 'height': 800})
        check('휴대폰 단축바와 얼굴 그림이 칸 한가운데에 있다', r[0] > 3 and r[1] < 1, str(r))
        # 삶이 끝나면: 그 화면이 저절로 뜨고, 한 일이 적힌다. 잠든 사람의 묘비도 보인다
        p.evaluate("""() => { const W = asteriaWorld(), A = Asteria, q = W.player, x = W.residents(q.town, true).find((n) => n.id !== q.id && n.race === 'human') || W.alive().find((n) => n.race === 'human' && n.id !== q.id); window.__x = x.name;
          const y = W.alive().find((n) => n !== q && n !== x && A.isAdult(n) && !n.at_war && !n.role); q.children = [y.id]; y.parents = [q.id]; window.__y = y.id; q.gold = 33; W.debts = []; Game.give(W, 'cheese', 2);
          W.record('help', '도움', { actor: q.id, target: x.id, wr: 0 }); W.die(x, '천수를 누리고', { why: 'age' }); W.die(q, '굶주림 끝에', { why: 'starve' }); }""")
        check('삶이 끝나면 그 화면이 뜬다', until(lambda: '삶이 끝났다' in (p.locator('#win').inner_text() if p.locator('#win').is_visible() else '')) and '도왔다' in p.locator('#win').inner_text())
        p.keyboard.press('Escape'); p.wait_for_timeout(400); check('닫으면 세계를 지켜본다', not p.locator('#win').is_visible())
        p.keyboard.press('p'); p.wait_for_timeout(300); p.click('#win button:has-text("고인")'); p.fill('#win input[type=search]', p.evaluate('window.__x')); p.press('#win input[type=search]', 'Enter'); p.wait_for_timeout(300); p.locator('#win .plist > *').first.click(); p.wait_for_timeout(300)
        check('잠든 사람의 묘비가 보인다', p.locator('#win .restcard').is_visible())
        p.keyboard.press('Escape'); p.wait_for_timeout(300); p.evaluate("document.querySelector('#menubar .mbtn.primary').click()"); p.wait_for_timeout(300); txt = p.locator('#win').inner_text()
        check('가족과 남긴 것이 보인다', '유산: 금화 33닢' in txt and '자녀' in txt, txt[:160].replace('\n', ' '))
        p.click('#win .wbtn.gold'); p.wait_for_timeout(800); r = p.evaluate("() => { const W = asteriaWorld(), n = W.player; return [n.id === __y, n.alive, n.gold >= 33, Game.ext(W).inv.cheese >= 2, document.querySelector('#win').hidden]; }")
        check('가족으로 이어 살면 유산이 따라온다', all(r), str(r))
        # 새 세계 만들기: 화면이 멈추지 않고(막대가 자란다), 그만둘 수 있고, 워커를 못 쓰면 여기서 만든다
        def brew(q): q.wait_for_timeout(500); q.click('.tbtn:has-text("새 게임")')
        bar = "document.querySelector('.brewbar > span') ? document.querySelector('.brewbar > span').style.width : null"
        p.close(); q = tab(cx, errs); brew(q); q.wait_for_selector('.brewbar'); q.click('.mirback'); q.wait_for_timeout(600)
        check('세계 만들기를 그만두면 메인 화면이다', q.locator('.tbtn.gold').is_visible() and not q.locator('.brewbar').count())
        brew(q); seen = set()
        until(lambda: seen.add(q.evaluate(bar)) or not q.locator('#title').count(), 60)
        check('세계를 만드는 동안 화면이 멈추지 않는다', len(seen) >= 4 and q.evaluate('!asteriaWorld().player && asteriaWorld().day > 100'), str(seen)); q.close()
        q = cx.new_page(); q.on('pageerror', lambda e: errs.append(str(e))); q.add_init_script('delete window.Worker'); q.goto(URL, wait_until='domcontentloaded'); q.wait_for_selector('.tbtn', timeout=40000)
        brew(q); q.wait_for_selector('#title', state='detached', timeout=60000); check('워커를 쓸 수 없어도 새 세계가 열린다', q.evaluate('asteriaWorld().day > 100')); q.close()
        check('페이지 오류가 없다', not errs, str(errs[:3]))
    finally: b.close()
print('실패 ' + ', '.join(bad) if bad else '모두 통과'); sys.exit(1 if bad else 0)
