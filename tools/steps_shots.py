# 여러 단계짜리 일의 마을 단계를 실제 화면에서 찍는다 (저장소 맨 위에서):
#   python tools/steps_shots.py <pc|ph> <일,...>     일: bless treat field_reap field_prep mage_lamp mage_ward patrol escort
# shots/steps/<pc|ph>_<장면>.png 와 가운데를 두 배로 늘린 _zoom.png 가 남는다. 한 번에 일 두세 개씩(1분 남짓), 브라우저는 둘까지만.
import sys,os
src=open('tools/test_browser.py',encoding='utf8').read().split('with sync_playwright() as pw:')[0].replace("os.path.join(os.path.dirname(__file__), '..', 'game')","'game'").replace("sys.argv[1] if len(sys.argv) > 1 else ","")
exec(src)
def new(pw,VW,VH,keys=None,**kw):
    b=pw.chromium.launch(); cx=b.new_context(viewport={'width':VW,'height':VH},**kw)
    if keys is not None: cx.add_init_script("localStorage.setItem('asteria.settings.v1',JSON.stringify({...JSON.parse(localStorage.getItem('asteria.settings.v1')||'{}'),keys:%d,ctlV:2}))"%keys)
    cx.add_init_script("window.STACK=[];addEventListener('error',e=>STACK.length<4&&STACK.push((e.error&&e.error.stack)||e.message));addEventListener('unhandledrejection',e=>STACK.push('R '+((e.reason&&e.reason.stack)||e.reason)))"); errs=[]; p=tab(cx,errs); global BOOTP; BOOTP=p
    p.click('.tbtn:has-text("새 게임")'); p.wait_for_selector('#title', state='detached', timeout=40000)
    for _ in range(120):
        if p.evaluate("!!document.querySelector('#booterr')"): print('시작 오류:',p.evaluate("document.querySelector('#booterr').textContent"),p.evaluate('STACK')); p.evaluate("document.querySelector('#booterr').remove()")
        if p.evaluate('!!asteriaWorld().player'): break
        for sel in ('#bName','#win .wbtn.gold','#win .ntowns button','#win .opt'):
            if p.locator(sel).count():
                if sel=='#bName': p.fill('#bName','하늘'); p.click('#win button[type=submit]')
                else: p.locator(sel).first.click()
                break
        p.wait_for_timeout(250)
    p.wait_for_timeout(700)
    for _ in range(20):
        if p.evaluate("document.querySelector('#talk').hidden"): break
        p.locator('#talk .tpanel').click(); p.wait_for_timeout(150)
    return p,errs
def zoom(f):   # 나를 가운데에 두고 두 배로: 틈 · 겹침 · 잘림을 눈으로 본다
    from PIL import Image
    im=Image.open(f); k=2 if im.width>1500 else 1; w,h,cx,cy=170*k,140*k,im.width//2,im.height//2; im.crop((cx-w,cy-h,cx+w,cy+h)).resize((1020,840),0).save(f[:-4]+'_zoom.png')
O='shots/steps'; os.makedirs(O,exist_ok=True); nm=sys.argv[1]; want=sys.argv[2].split(','); W,H,kw={'pc':(1280,800,{}),'ph':(812,375,{'has_touch':True,'is_mobile':True,'device_scale_factor':2})}[nm]
JOB={'bless':'priest','treat':'doctor','field_reap':'farmer','field_prep':'farmer','mage_lamp':'mage','mage_ward':'mage','patrol':'guard','escort':'mercenary'}
with sync_playwright() as pw:
    p,errs=new(pw,W,H,None if nm=='ph' else 2,**kw); ev=p.evaluate; p.set_default_timeout(6000)
    shot=lambda n:(p.screenshot(path=f'{O}/{nm}_{n}.png'),zoom(f'{O}/{nm}_{n}.png'),print('   ',n))
    ev("()=>{const w=asteriaWorld();w.weather={kind:'맑음',until:w.day+900};for(const n of w.alive())if(n!==w.player)n.gold=Math.max(n.gold||0,40);w.player.outside=true;}")
    def start(wid,clock=240,season=None):
        return ev("""([wid,j,clock,sn])=>{const w=asteriaWorld(),G=Game,A=Asteria,p=w.player,e=G.ext(w);Play.stop();e.ws=null;e.handDay=null;if(sn)w.day=Math.floor(w.day/A.DPY)*A.DPY+A.SEASONS.indexOf(sn)*A.DPS+6;w.clock=clock;p.energy=100;p.health=10;p.hunger=0;A.setJob(p,j);G.give(w,'potion',2);
          for(const id of [p.town,...Object.keys(w.towns)]){if(w.towns[id].fallen)continue;p.town=id;const pl=G.placeOf(id,A.JOBS[j].workplace)||G.placeOf(id,'fields');if(!pl)continue;w.ppos={x:pl.x+.5,y:pl.y+1.5};G.updateWalkers(w,.05);G.updateWalkers(w,.05);const wk=A.worksOf(j).find(x=>x.id===wid),no=G.workNone(w,pl,wk);if(no)continue;const r=G.startWs(w,pl,wk);if(e.ws)return [id,r.text,e.ws.steps.map(s=>s.name+':'+(s.play||s.do)+(s.skip?'(건너뜀)':''))];}return '시작 못 함';}""",[wid,JOB[wid],clock,season])
    # 앞 단계를 넘기고 지금 단계의 자리로 간다
    skipto=lambda play: ev("""(play)=>{const w=asteriaWorld(),G=Game;for(let i=0;i<9;i++){const s=G.wsNow(w);if(!s)return '끝';if(s.play===play)return s.name;if(s.play){G.stepDone(w,1);continue;}if(s.do==='talk')G.wsDo(w,s,s.who);else if(s.tiles)for(const t of s.tiles.slice()){if(G.wsNow(w)===s)G.wsDo(w,s,t);}else if(s.spots&&s.do==='visit')for(const q of s.spots.slice()){w.ppos.x=q.x;w.ppos.y=q.y;G.stepWs(w);}else return '모름 '+s.do;}}""",play)
    bring=lambda: ev("""()=>{const w=asteriaWorld(),G=Game,h=G.ext(w).ws.h,k=G.walkers.get(h.who);if(!k)return 'x';const g=G.placeOf(w.player.town,'square'),ok=(x,y)=>G.walkable(w,x,y)&&G.MAP.solid[G.MAP.I(x,y)]<0&&!G.objAt(w,x,y);let at=null;for(let r=2;r<12&&!at;r++)for(let j=-r;j<=r&&!at;j++)for(let i=-r;i<=r;i++){const x=Math.floor(g.x)+i,y=Math.floor(g.y)+j;let good=true;for(let q=-2;q<=3&&good;q++)for(let u=-1;u<=2;u++)if(!ok(x+q,y+u)){good=false;break;}if(good){at=[x,y];break;}}if(!at)return '빈 터 없음';w.ppos.x=at[0]+.5;w.ppos.y=at[1]+.5;Object.assign(k,{x:at[0]+1.6,y:at[1]+.5,inside:false,bd:undefined,path:[],goal:null});G.beckon(w,h.who,at[0]+1,at[1],'left');return at}""")
    begin=lambda: ev("""()=>{const w=asteriaWorld();for(let i=0;i<3;i++){const q=Game.handSpots(w).find(z=>!z.any);if(!q)return '자리 없음';const [x,y]=q.stand||[q.x-1,q.y];w.ppos.x=x;w.ppos.y=y;q.run(false);if(Play.now)return Play.now.X.word;}return '안 됨';}""")
    press=lambda d: ev(f"Play.press(asteriaWorld(),{'true' if d else 'false'})")
    wait=lambda c,ms=9000: p.wait_for_function(c,timeout=ms)
    close=lambda: ev("()=>{const t=document.querySelector('#talk .tx,#talk .tclose');if(t&&!document.querySelector('#talk').hidden)t.click();}")
    if os.environ.get('TRACE'): ev("()=>{window.TR=[];const o=Play.stop;let was=null;setInterval(()=>{const P=Play.now;if(was&&!P){const w=asteriaWorld(),h=(Game.ext(w).ws||{}).h||{},k=Game.walkers.get(h.who);TR.push([was.X&&was.X.word,was.t,k&&[k.x,k.y,k.inside,k.come&&k.come.x],w.ppos.x,w.ppos.y,w.player.energy,Game.blockedReason(w)])}was=P},16)}")
    for wid in want:
        try:
            base,_,opt=wid.partition(':')
            sn={'field_reap':'가을','field_prep':'겨울'}.get(base); print(nm,wid,start(base,16*60 if opt=='night' else 240,sn)); p.wait_for_timeout(400); close()
            if base=='bless':
                print(skipto('step:pray')); bring(); p.wait_for_timeout(700); shot('bless_0'); print(begin()); p.wait_for_timeout(600)
                ev("()=>{Play.now.wind={t:.7,T:1.5,d:1};Game.ext(asteriaWorld()).ws.h.p=.4}"); p.wait_for_timeout(200); shot('bless_wind'); press(True); p.wait_for_timeout(250); shot('bless_hold'); press(False)
                ev("Play.now.wind={t:.6,T:1.6,d:-1}"); wait("Play.now&&Play.now.out>0.5"); p.wait_for_timeout(250); shot('bless_out')
            elif base=='treat':
                print(skipto('step:exam')); bring(); p.wait_for_timeout(700); print(begin()); wait("Play.now.wince>0.1"); shot('treat_wince'); ev("()=>{const P=Play.now;const h=Game.ext(asteriaWorld()).ws.h;P.y=h.at[h.i];Play.press(asteriaWorld(),true);Play.press(asteriaWorld(),false)}"); p.wait_for_timeout(200); shot('treat_got')
            elif base in('field_reap','field_prep'):
                print(skipto('step:make')); print(begin()); wait("Play.now&&Play.now.ph!=='walk'"); p.wait_for_timeout(300)
                if base=='field_reap': ev("()=>{const P=Play.now;P.h.i=5;P.z.rows=[0,0,0,0,0]}"); p.wait_for_timeout(300); shot('reap_ready'); press(True); p.wait_for_timeout(650)
                else: press(True); p.wait_for_timeout(700)
                shot(base); press(False)
            elif base=='mage_lamp':
                print(skipto('step:make'),begin()); wait("Play.now&&Play.now.ph!=='walk'"); p.wait_for_timeout(200); press(True); p.wait_for_timeout(500); shot('lamp_flow'); press(False); ev("()=>{Play.stop();Game.stepDone(asteriaWorld(),1)}"); p.wait_for_timeout(300); print(ev("Game.wsHud(asteriaWorld())"),begin()); wait("Play.now&&Play.now.ph!=='walk'"); p.wait_for_timeout(200); press(True); p.wait_for_timeout(500); shot('lamp_rune'); press(False)
                ev("()=>{const w=asteriaWorld(),h=Game.ext(w).ws.h;Play.stop();Game.ext(w).placed=[{k:'lamp',x:h.at[0],y:h.at[1]}];Game.stepDone(w,.9);w.clock=16*60;w.ppos.y+=1.4;}"); p.wait_for_timeout(900); close(); shot('lamp_done')
            elif base=='mage_ward':
                print(skipto('step:ward')); print(begin()); p.wait_for_timeout(300); press(True); p.wait_for_timeout(450); shot('ward_raise'); press(False); p.wait_for_timeout(400)
                ev("()=>{const w=asteriaWorld(),h=Game.ext(w).ws.h;Play.stop();h.done=[0,1,2,3].slice(0,h.pts.length);h.q=h.pts.length*.9;h.st='shine';h.t=0;for(const [x,y] of h.pts)(Game.ext(w).placed=Game.ext(w).placed||[]).push({k:'ward',x:x+.5,y:y+.7});}"); p.wait_for_timeout(1100); shot('ward_shine'); p.wait_for_timeout(2500); close(); shot('ward_done')
            elif base=='patrol':
                print(ev("""()=>{const w=asteriaWorld(),G=Game,e=G.ext(w),t=w.player.town;const th=w.residents(t,true).find(n=>n!==w.player&&Asteria.isAdult(n)&&!n.trip&&!n.at_war&&G.walkers.get(n.id));w.record('theft_unknown','x',{town:t,secret:th.id,imp:2});return th.name}""")); print(start('patrol',300)); print(skipto('step:chase')); p.wait_for_timeout(500)
                print(ev("()=>{const w=asteriaWorld(),h=Game.ext(w).ws.h;const q=h.pts[6];w.ppos.x=q[0];w.ppos.y=q[1]+.6;return [h.pts.length,h.den]}")); p.wait_for_timeout(700); shot('chase_trail')
                ev("()=>{const w=asteriaWorld(),h=Game.ext(w).ws.h;const q=h.pts[h.pts.length-4];w.ppos.x=q[0];w.ppos.y=q[1];const k=Game.walkers.get(h.who);k.x=h.den[0]+.5;k.y=h.den[1]+.5}"); wait("Game.ext(asteriaWorld()).ws.h.st==='run'"); p.wait_for_timeout(500); shot('chase_run'); p.wait_for_timeout(700)
                ev("()=>{const w=asteriaWorld(),h=Game.ext(w).ws.h,k=Game.walkers.get(h.who);w.ppos.x=k.x-1;w.ppos.y=k.y;Game.handSpots(w)[0].run();}"); p.wait_for_timeout(350); shot('chase_got')
            elif base=='escort':
                bring(); p.wait_for_timeout(500); shot('escort_meet'); print(ev("()=>{const w=asteriaWorld();Game.handSpots(w)[0].run();return JSON.stringify(Game.ext(w).ws.h)}"))
                ev("""()=>{const w=asteriaWorld(),h=Game.ext(w).ws.h;h.amb=.45;window.WP=Game.findPath(w,w.ppos.x,w.ppos.y,h.x,h.y,24000);window.WI=setInterval(()=>{const P=window.WP;{const t=document.querySelector('#talk .tx,#talk .tclose');if(!document.querySelector('#talk').hidden){window.TALKS=(window.TALKS||0)+1;t&&t.click();return;}}if(!P||!P.length||Game.fight)return;const q=P[0],dx=q[0]+.5-w.ppos.x,dy=q[1]+.5-w.ppos.y,L=Math.hypot(dx,dy)||1,s=Math.min(L,.13);w.ppos.x+=dx/L*s;w.ppos.y+=dy/L*s;if(L<.3)P.shift();},30)}"""); p.wait_for_timeout(2600); shot('escort_walk'); wait("!!Game.fight",25000); p.wait_for_timeout(700); shot('escort_bandit')
                ev("()=>{for(const f of Game.fight.foes)f.hp=0;Game.endFight(asteriaWorld(),'won')}"); wait("!Game.fight"); p.wait_for_timeout(500); shot('escort_after'); wait("!Game.ext(asteriaWorld()).ws",25000); p.wait_for_timeout(500); shot('escort_bye'); p.wait_for_timeout(1500); shot('escort_bye2'); print('  대화 끼어듦',ev('window.TALKS||0')); ev("clearInterval(window.WI)"); close()
        except Exception as x: print('TRACE',ev('window.TR&&JSON.stringify(TR)')); print('  !!',wid,str(x)[:300],ev("JSON.stringify([Play.now&&Play.now.ph,Game.wsHud(asteriaWorld()),STACK])")[:600]); p.screenshot(path=f'{O}/{nm}_{wid.replace(":","_")}_err.png')
    print(errs[:3],ev('STACK')); p.context.browser.close()
