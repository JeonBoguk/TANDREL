# 화면을 띄워 두고 명령을 받는다: python driver.py <포트> <너비> <높이> [touch]
import sys,os,json,threading,http.server,functools,queue
from playwright.sync_api import sync_playwright
port,W,H=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]); touch='touch' in sys.argv
here=os.path.dirname(os.path.abspath(__file__)); shots=os.path.join(here,'shots'); os.makedirs(shots,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1',port+100),functools.partial(Q,directory=os.path.join(here,'site'))).serve_forever,daemon=True).start()
jobs=queue.Queue()
class C(http.server.BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_POST(self):
        d=json.loads(self.rfile.read(int(self.headers['content-length'])).decode('utf8')); out=queue.Queue(); jobs.put((d,out)); r=json.dumps(out.get(),ensure_ascii=False).encode('utf8')
        self.send_response(200); self.end_headers(); self.wfile.write(r)
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1',port),C).serve_forever,daemon=True).start()
HOLD="(()=>{const r=window.requestAnimationFrame.bind(window);window.__hold=false;window.requestAnimationFrame=f=>r(function g(t){window.__hold?r(g):f(t)})})()"
with sync_playwright() as pw:
    b=pw.chromium.launch(); cx=b.new_context(viewport={'width':W,'height':H},**({'has_touch':True,'is_mobile':True} if touch else {})); cx.add_init_script(HOLD); p=cx.new_page(); errs=[]
    p.on('pageerror',lambda e:errs.append(str(e)[:300])); p.goto(f'http://127.0.0.1:{port+100}/index.html'); p.wait_for_timeout(2500); n=0; print('ready',flush=True)
    while True:
        try: d,out=jobs.get(timeout=0.2)
        except queue.Empty: p.wait_for_timeout(10); continue
        try:
            p.evaluate('window.__hold=false')
            for c in d['cmds']:
                a=c[0]
                if a=='click': p.mouse.click(c[1],c[2])
                elif a=='rclick': p.mouse.click(c[1],c[2],button='right')
                elif a=='tap': p.touchscreen.tap(c[1],c[2])
                elif a=='move': p.mouse.move(c[1],c[2])
                elif a in('hold','rhold'): p.mouse.move(c[1],c[2]); k='left' if a=='hold' else 'right'; p.mouse.down(button=k); p.wait_for_timeout(c[3]); p.mouse.up(button=k)
                elif a=='drag': p.mouse.move(c[1],c[2]); p.mouse.down(); p.mouse.move(c[3],c[4],steps=8); p.wait_for_timeout(c[5] if len(c)>5 else 0); p.mouse.up()
                elif a=='wheel': p.mouse.move(c[1],c[2]); p.mouse.wheel(0,c[3])
                elif a=='key': p.keyboard.press(c[1])
                elif a=='keyhold': p.keyboard.down(c[1]); p.wait_for_timeout(c[2]); p.keyboard.up(c[1])
                elif a=='type': p.keyboard.type(c[1])
                elif a=='wait': p.wait_for_timeout(min(20000,c[1]))
                p.wait_for_timeout(120)
            p.wait_for_timeout(350); n+=1; f=os.path.join(shots,f'{port}_{n:03d}.png'); p.evaluate('window.__hold=true'); p.screenshot(path=f); out.put({'shot':f.replace('\\','/'),'errors':errs[-3:]})
        except Exception as e: out.put({'error':str(e)[:400]})
