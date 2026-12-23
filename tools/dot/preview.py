"""새 그림을 실제 게임 화면에 얹어 전(왼쪽) · 후(오른쪽)를 나란히 찍는다. 게임 파일은 건드리지 않는다. 서버도 필요 없다.
  python tools/dot/preview.py --over <그림 폴더> --out <저장 폴더> 장면 [장면 ...]
  <그림 폴더>/tex/... 가 game/tex/... 를 덮는다 (json은 열쇠끼리 합친다).
장면: animal:l_cow(그 짐승 곁) · home · plaza · bld:tailor(건물 앞) · in:forge(건물 안) · obj:OAK(그 물건 곁) · tile:WATER(그 땅 곁) · field(마을 밭)
옵션: --season 여름  --crops(밭에 모든 작물 · 단계를 줄줄이)  --only-after(후만)  --size 720x520(가운데에서 자를 크기)  --clock 240"""
import sys,os,re,json,mimetypes,argparse,io
sys.stdout.reconfigure(encoding='utf8')
from PIL import Image
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); GAME=os.path.join(HERE,'..','..','game')
A=argparse.ArgumentParser(); A.add_argument('scenes',nargs='+'); A.add_argument('--over',default=os.path.join(HERE,'out')); A.add_argument('--out',required=True)
A.add_argument('--season'); A.add_argument('--crops',action='store_true'); A.add_argument('--only-after',action='store_true'); A.add_argument('--size',default='720x520'); A.add_argument('--strip',type=int,default=0,help='0.1초 사이로 N장을 이어 찍는다(위 = 전, 아래 = 후)'); A.add_argument('--clock',type=int,default=240); A.add_argument('--js',default='',help='찍기 전에 돌릴 코드. 예: "window.FXDEBUG={wagons:1}"')
a=A.parse_args(); os.makedirs(a.out,exist_ok=True); CW,CH=map(int,a.size.split('x'))
SEED="(()=>{let s=20261222;Math.random=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})()"
def body(path,over):
    g=os.path.join(GAME,path); o=os.path.join(a.over,path) if over else None
    if o and os.path.isfile(o):
        if path.endswith('.json') and os.path.isfile(g): return json.dumps({**json.load(open(g,encoding='utf8')),**json.load(open(o,encoding='utf8'))}).encode()
        return open(o,'rb').read()
    d=open(g,'rb').read()
    if path=='render.js' and a.crops:
        t=d.decode('utf8'); q='const ck = st < 0 ? "dead" : `${f.crop.type}_${st}`;'; assert q in t
        t=t.replace(q,'const ck = ["wheat","turnip","pumpkin","potato","strawberry"][((y % 5) + 5) % 5] + "_" + (((x % 4) + 4) % 4);').replace('if (i < Math.floor(fd.harvested))','if (false)').replace('else if (i < Math.floor(fd.planted))','else if (true)'); d=t.encode('utf8')
    return d
def router(over):
    def h(r):
        p=r.request.url.split('tandrel.local/',1)[1].split('?')[0] or 'index.html'
        try: r.fulfill(body=body(p,over),content_type=(mimetypes.guess_type(p)[0] or 'application/octet-stream')+('; charset=utf-8' if p.endswith(('.js','.html','.css','.json')) else ''))
        except FileNotFoundError: r.fulfill(status=404,body='')
    return h
FIND="""([s,season,clock])=>{const W=asteriaWorld(),G=Game,M=G.MAP;const t=W.player.home,_v=M.buildings.find(b=>b.town===t&&b.kind==='tailor')||M.buildings.find(b=>b.town===t),hx=_v.x-3,hy=_v.y+_v.h+2;
 const [k,v]=s.split(':');let P=[hx,hy];const all=M.buildings,own=all.filter(b=>b.town===t);const bd=(v)=>own.find(b=>b.kind===v)||all.find(b=>b.kind===v);
 if(k==='bld'){const b=bd(v);P=[b.x+b.w/2+1.2,b.y+b.h+0.9]} if(k==='in'){const b=bd(v);P=[b.x+b.w/2+0.05,b.y+b.h-0.55]}
 if(k==='plaza'){const b=bd('tavern');P=[b.x-3,b.y+b.h+4]} if(k==='field')P=[hx+6.5,hy+4.9];
 if(k==='animal'){const L=(G.animals||[]).filter(z=>(z.sheet||'f_'+z.type)===v);if(!L.length)return null;let d=1e9;const K=window.__an;if(K&&K[0]===v&&L.includes(K[1]))P=[K[1].x+1.4,K[1].y+1.1];else for(const z of L){const q=Math.hypot(z.x-hx,z.y-hy);if(q<d){d=q;P=[z.x+1.4,z.y+1.1];window.__an=[v,z]}}}
 if(k==='obj'||k==='tile'){const w=M.W||Math.round(Math.sqrt(M.obj.length)),want=k==='obj'?G.O[v]:G.T[v];let best=1e9;for(let y=2;y<M.obj.length/w-2;y++)for(let x=2;x<w-2;x++){const q=k==='obj'?M.obj[M.I(x,y)]:M.getT(x,y);if(q!==want)continue;const d=Math.hypot(x-hx,y-hy);if(d<best){best=d;P=[x+1.6,y+1.4]}}if(best>1e8)return null}
 if(season){try{Object.defineProperty(W,'season',{get:()=>season,configurable:true})}catch(e){}} W.weather={kind:'맑음',day:W.day};W.ppos={x:P[0],y:P[1]};W.clock=clock;return P}"""
CSS='body>*:not(#world):not(:has(#world)){visibility:hidden!important} .tl,.tr,.bl,.hotbar,.book,.mail,.handname,#toast{visibility:hidden!important}'
import time,atexit,tempfile
def slot(n=2):
    """여럿이 함께 쓸 때 브라우저는 한 번에 n개까지만 띄운다"""
    t0=time.time()
    while True:
        for i in range(n):
            f=os.path.join(tempfile.gettempdir(),f'tandrel_preview_{i}.lock')
            try:
                if os.path.exists(f) and time.time()-os.path.getmtime(f)>180: os.remove(f)
                os.close(os.open(f,os.O_CREAT|os.O_EXCL)); atexit.register(lambda:os.path.exists(f) and os.remove(f)); return
            except OSError: pass
        if time.time()-t0>400: sys.exit('다른 미리보기가 끝나지 않는다')
        time.sleep(1.5)
slot()
with sync_playwright() as pw:
    b=pw.chromium.launch(); PG=[]
    for over in ([True] if a.only_after else [False,True]):
        p=b.new_page(viewport={'width':1280,'height':800}); e=[]; p.on('pageerror',lambda x,l=e:l.append(str(x))); p.add_init_script(SEED); p.route(re.compile('tandrel.local/'),router(over))
        p.goto('http://tandrel.local/index.html',wait_until='domcontentloaded'); PG.append((p,e))
    for p,e in PG: p.wait_for_selector('.tbtn',timeout=20000)
    PG[0][0].wait_for_timeout(500)
    for p,e in PG: p.click('.tbtn:has-text("새 게임")')
    for i in range(12):
        left=[p for p,e in PG if not p.evaluate("!!(asteriaWorld()&&asteriaWorld().player)")]
        if not left: break
        for p in left:
            for sel in ['#bName','#win .wbtn.gold','#win .ntowns button','#win .opt']:
                if p.locator(sel).count():
                    if sel=='#bName': p.fill('#bName','하늘'); p.click('#win button[type=submit]')
                    else: p.locator(sel).first.click()
                    break
        PG[0][0].wait_for_timeout(400)
    for p,e in PG:
        for k in range(8):
            if p.evaluate("document.querySelector('#talk').hidden"): break
            p.click('#talk .tpanel',timeout=1500); p.wait_for_timeout(100)
        p.add_style_tag(content=CSS)
    if a.js: [p.evaluate(a.js) for p,_ in PG]
    for s in a.scenes:
        pos=[p.evaluate(FIND,[s,a.season,a.clock]) for p,e in PG]
        if pos[0] is None: print(s,'이 세계에 없음'); continue
        PG[0][0].wait_for_timeout(800); ims=[]
        if a.strip:
            Z=Image.new('RGB',(CW*a.strip,CH*len(PG)),(240,230,205))
            for r,(p,e) in enumerate(PG):
                for i in range(a.strip):
                    if s.startswith('animal:'): p.evaluate(FIND,[s,a.season,a.clock]); p.wait_for_timeout(40)      # 그 짐승을 따라간다
                    Z.paste(Image.open(io.BytesIO(p.screenshot(clip={'x':640-CW//2,'y':400-CH//2,'width':CW,'height':CH}))).convert('RGB'),(i*CW,r*CH)); p.wait_for_timeout(60)
            f=os.path.join(a.out,s.replace(':','_')+'_strip.png'); Z.save(f); print(s,'→',f); continue
        for p,e in PG:
            im=Image.open(io.BytesIO(p.screenshot())).convert('RGB'); ims.append(im.crop((640-CW//2,400-CH//2,640+CW//2,400+CH//2)))
        W=Image.new('RGB',(CW*len(ims)+10*(len(ims)-1),CH),(240,230,205))
        for i,im in enumerate(ims): W.paste(im,(i*(CW+10),0))
        f=os.path.join(a.out,s.replace(':','_')+(('_'+a.season) if a.season else '')+'.png'); W.save(f); print(s,'→',f)
    for p,e in PG:
        if e: print('페이지 오류:',e[:3])
    b.close()
