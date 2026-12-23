"""브라우저로 한 번 돌려 보는 시험: 새 게임 → 걷기 → 닫고 다시 열기 → 그리기 오류 → 파일로 주고받기 → 두 탭.
python tools/test_browser.py [game 폴더]   (pip install playwright · playwright install chromium, 사파리 엔진은 BROWSER=webkit)
하나라도 틀리면 실패로 끝난다. 배포 앞에서도 돈다(.github/workflows/pages.yml)."""
import sys, os, json, threading, functools, tempfile, time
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
    p.click('.tbtn:has-text("새 게임")'); p.wait_for_selector('#title', state='detached', timeout=40000)
    for _ in range(60):
        if p.evaluate('!!asteriaWorld().player'): break
        for sel in ('#bName', '#win .wbtn.gold', '#win .ntowns button', '#win .opt'):
            if p.locator(sel).count():
                if sel == '#bName': p.fill('#bName', '하늘'); p.click('#win button[type=submit]')
                else: p.locator(sel).first.click()
                break
        p.wait_for_timeout(250)
    for _ in range(20):
        if p.evaluate("document.querySelector('#talk').hidden"): break
        p.locator('#talk .tpanel').click(); p.wait_for_timeout(150)
with sync_playwright() as pw:
    b = getattr(pw, os.environ.get('BROWSER', 'chromium')).launch()
    try:
        cx = b.new_context(viewport={'width': 1280, 'height': 800}, accept_downloads=True); errs = []
        p = tab(cx, errs); born(p); check('새 게임으로 태어난다', p.evaluate('!!asteriaWorld().player'))
        a = p.evaluate('[asteriaWorld().ppos.x, asteriaWorld().ppos.y]')
        for x, y in ((760, 400), (520, 400), (640, 520), (640, 280)): p.mouse.click(x, y, button='right'); p.wait_for_timeout(500)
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
        # 파일로 받기 · 열기
        try:
            setgold(p, 2000); p.click('#bookBtn', timeout=5000); p.click('.mbtn:has-text("메뉴")', timeout=5000); p.click('.tbtn:has-text("불러오기")')
            with p.expect_download(timeout=8000) as dl: p.click('button:has-text("파일로 받기")', timeout=5000)
            f = os.path.join(tempfile.mkdtemp(), 'w.json'); dl.value.save_as(f); d = json.load(open(f, encoding='utf8'))
            check('세계를 파일로 받는다', d['format'] == 'asteria-world' and any(x.get('gold') == 2000 for x in d['npcs']))
            next(x for x in d['npcs'] if x['id'] == d['playerId'])['gold'] = 3000; json.dump(d, open(f, 'w', encoding='utf8'))
            g = f + '.txt'; open(g, 'w').write('{"a": 1}'); p.set_input_files('#importIn', g); p.wait_for_timeout(500)
            check('엉뚱한 파일은 알리고 그대로 둔다', p.locator('.tmsg').count() == 1 and list(stored(p).values()) == [2000], str(stored(p)))
            p.set_input_files('#importIn', f); p.wait_for_selector('#title', state='detached', timeout=15000)
            check('파일의 세계는 새 칸에 열린다', gold(p) == 3000 and until(lambda: sorted(stored(p).values()) == [2000, 3000]), str(stored(p)))
        except Exception as e: check('파일로 주고받기', False, str(e).split('\n')[0])
        # 두 탭: 나중에 연 탭이 이어받고, 먼저 탭은 저장하지 않는다
        try:
            q = tab(cx, errs); cont(q); check('먼저 탭이 물러난다', until(lambda: p.locator('.tnote').count() == 1))
            setgold(p, 1); setgold(q, 4000); q.evaluate("dispatchEvent(new Event('pagehide'))"); p.evaluate("dispatchEvent(new Event('pagehide'))"); p.wait_for_timeout(600)
            check('옛 탭이 새 놀이를 덮지 않는다', 4000 in stored(q).values() and 1 not in stored(q).values(), str(stored(q)))
            p.click('.tbtn.gold', timeout=5000); check('먼저 탭에서 다시 이어받는다', until(lambda: gold(p) == 4000) and until(lambda: q.locator('.tnote').count() == 1))
        except Exception as e: check('두 탭', False, str(e).split('\n')[0])
        check('페이지 오류가 없다', not errs, str(errs[:3]))
    finally: b.close()
print('실패 ' + ', '.join(bad) if bad else '모두 통과'); sys.exit(1 if bad else 0)
