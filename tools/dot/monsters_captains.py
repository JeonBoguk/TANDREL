"""마왕군 간부 다섯. 얼굴과 몸통은 원래 그림에서 떼거나 그 색으로 다시 찍고, 날개 · 망토 · 무기 · 팔다리는 컷마다 찍는다"""
from monsters_rig import *
from monsters_soldiers import P,shear,SINK,far
BOB=[1,1,0,0]*2; NOD=[0,1,0,0]*2; SWG=[1,1,0,-1,-1,-1,0,1]
def legs(k,pal,b,hn=-2,hf=2,hy=-10,fd=.35,on=0,of=0,**kw):
    """걷는 두 다리 (먼 다리, 가까운 다리)"""
    r=[]
    for o,h,p,ox in ((4,hf,far(pal,fd),of),(0,hn,pal,on)):
        x,u,kd=CGAIT[(k+o)%8]; r.append(cleg((h,hy+b),(h+x-1+ox,-2-u),kd,p,**kw))
    return r
def chin(l,c=INK):
    """턱 아래 한 줄: 얼굴 밑이 목과 떨어져 보이지 않게"""
    m={}
    for x,y in l: m[x]=max(m.get(x,-99),y)
    lo=max(m.values()); r=L(l)
    xs=[x for x,y in m.items() if y>=lo-2]; mid=(min(xs)+max(xs))//2
    for x,y in m.items():
        if y>=lo-2 and l[(x,y)]!=c:
            r[(x,y+1)]=c
            if abs(x-mid)<=2: r[(x,y+2)]=c
    return r
def seal(l):
    """색 있는 칸이 바깥과 바로 닿는 자리만 윤곽선으로 막는다(이미 있는 선은 두껍게 하지 않는다)"""
    r=L(l)
    for (x,y),c in l.items():
        if c!=INK:
            for q in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)): r.setdefault(q,INK)
    return r
# ── 불 ────────────────────────────────────────
FI=P('a=32191f b=43252d c=551e23 d=762124 e=613737 f=922525 g=904436 h=b33326 i=d63a2b j=be5d3a k=f36831 l=d87f50 n=f99438 p=e79b6a q=fcc252 r=f8b478 s=fde782 t=fcf2b5')
FIL={'T':FI['e'],'t':FI['b'],'K':FI['g'],'S':FI['e'],'s':FI['b'],'B':FI['b'],'b':FI['g']}
def flame(g,ang,fl=0,n=18,back=2):
    """불꽃 칼: 손 g에서 ang 쪽 n칸. 길이는 늘 같고 가장자리만 fl(0…2)에 따라 일렁인다"""
    c,s=math.cos(math.radians(ang)),-math.sin(math.radians(ang)); q=(-s,c) if c>=0 else (s,-c); r=L()
    for p in line((g[0]-c*back,g[1]-s*back),(g[0]+c*2,g[1]+s*2)): r[p]=FI['g']
    for i in range(4,(n+1)*2):
        u=i/2; x,y=g[0]+c*u,g[1]+s*u; w=1.4 if u<5 else 2.2 if u<n*.62 else 1.5 if u<n*.85 else 0.6
        w+=[0,.7,-.2,.5,-.3,.8,0,.4][(int(u/1.6)+fl*3)%8]*(u<n-3); lo=-0.9 if w>1 else 0
        for t in np.arange(lo,w,0.5):
            k=(R(x+q[0]*t),R(y+q[1]*t)); e=(t-lo)/max(.5,w-lo); col=FI['s'] if e<.35 and 3<u<n*.7 else FI['q'] if e<.6 and u<n*.8 else FI['n'] if e<.85 else FI['k']
            if k not in r or e<.6: r[k]=col
    # 떨어질 듯한 불혀 하나
    u=n*[.45,.6,.75][fl%3]; k=(R(g[0]+c*u+q[0]*3),R(g[1]+s*u+q[1]*3)); r[k]=FI['k']; r[(R(k[0]-c),R(k[1]-s))]=FI['n']
    return r.ol()
def o_fire():
    I=pic('r','o_fire','idle0',17); A1=pic('r','o_fire','atk1',24)
    H=box(A1,24,40,15,0,31,17).drop(lambda x,y:(x>=5 and y>=-26) or (x<=-7 and y>=-27) or (x>=3 and y>=-24))
    H=H+art(['##'],FI,3,-24)+art(['#'],FI,-7,-25); H=chin(H)
    HF=box(I,17,38,10,0,26,17).drop(lambda x,y:(x<-7 and y<-24) and False)
    BD=box(I,17,38,11,16,24,37)
    T=art(["...#ccaac#...","..#dbaacabd#.",".#hbegeebebh#",".#dbaeggeebd#","..#beggeeeb#.","..#beeggeab#.","..#abeeebba#.","..#abeegbba#.","..#gggjgggg#.","..#abdhhdba#.",".#aabdiidbaa#",".#abbdhidbab#",".#ab#dhhd#ba#"],FI,-6,-21)
    W=(FI['d'],FI['f'],FI['h'],FI['b'])
    def wingB(o,b=0,bx=0):   # 왼쪽(가까운) 날개. o 0 접음 … 3 활짝
        r=(-4+bx,-19+b); K=[((-9,-23),[(-14,-18),(-13,-12),(-9,-9)]),((-10,-25),[(-17,-22),(-17,-15),(-12,-10)]),((-10,-27),[(-19,-27),(-20,-18),(-14,-12)]),((-9,-29),[(-18,-34),(-22,-25),(-17,-15)])][o]
        m=lambda p:(p[0]+bx,p[1]+b); return batwing(r,m(K[0]),[m(q) for q in K[1]],(-5+bx,-12+b),*W)
    def wingF(o,b=0,bx=0):   # 오른쪽(먼) 날개
        r=(4+bx,-19+b); K=[((8,-22),[(12,-18),(12,-12),(8,-10)]),((9,-24),[(15,-21),(15,-15),(11,-10)]),((9,-26),[(17,-26),(18,-18),(12,-12)]),((8,-28),[(16,-33),(19,-24),(15,-15)])][o]
        m=lambda p:(p[0]+bx,p[1]+b); return batwing(r,m(K[0]),[m(q) for q in K[1]],(5+bx,-12+b),FI['c'],FI['d'],FI['f'],FI['b'])
    def armN(s,e,h): return sleeve(s,e,h,(FI['g'],FI['e']),(FI['e'],FI['b']),(FI['p'],FI['l']))
    def armF(s,e,h): return sleeve(s,e,h,(FI['e'],FI['b']),(FI['b'],FI['a']),(FI['l'],FI['j']))
    def tab(sw,b=0,bx=0,ln=0): return cloth(-9+b,-5+b+ln,-2+bx,1+bx,-2+sw+bx,1+sw+bx,(FI['d'],FI['h'],FI['i']),[(0.4,2)],(1,0,0,1),1.2)
    cuts=[]; C=lambda n,*ls:cuts.append((n,tidy(comp(*ls))))
    for n,(b,h,w,f) in {'idle0':(0,0,1,0),'idle1':(0,1,1,1),'idle2':(1,1,0,2),'idle3':(1,0,1,1)}.items():
        g=(-10,-17+b); bd=BD.drop(lambda x,y:x<-6 and y<-9)
        C(n,wingB(w,b),wingF(w,b),SINK(bd,-9,b) if b else bd,art(['abba','abba'],FI,-2,-21),HF.mv(0,h),flame(g,102,f),armN((-6,-18+b),(-8,-13+b),g))
    for k in range(8):
        b=BOB[k]; s=SWG[k]; g=(-9-(s<0),-14+b); w=[1,2,2,1,1,2,2,1][k]
        C('walk%d'%k,wingF(w,b),wingB(w,b),armF((4,-18+b),(6,-14+b),(6+2*s,-11+b-(s!=0))),*legs(k,FIL,b),T.mv(0,b),tab([0,-1,-1,0,1,0,-1,0][k],b),H.mv(0,b+NOD[k]),flame(g,112+[0,-3,-3,0,3,3,0,0][k],k%3),armN((-5,-18+b),(-8,-15+b),g))
    def pose(n,bx,b,nf,ff,g,ang,wn,wf,hd=(0,0),lean=0,ne=None,fh=None,fe=None,fl=0,behind=False,arc=None,sw=0,kn=('f','f'),bend=(1,1),hy=-10,two=False):
        S1,S2=(-5+bx+lean,-18+b),(4+bx+lean,-18+b); ne=ne or ((S1[0]+g[0])/2-2,(S1[1]+g[1])/2+1); fh=fh or (7+bx,-12+b); fe=fe or ((S2[0]+fh[0])/2+1,(S2[1]+fh[1])/2+1)
        sd=flame(g,ang,fl); ar=armN(S1,ne,g)
        C(n,wingF(wf,b,bx+lean),wingB(wn,b,bx+lean),None if two else armF(S2,fe,fh),cleg((2+bx,hy+b),(ff[0],-2+ff[1]),kn[1],far(FIL,.35),bend=bend[1]),cleg((-2+bx,hy+b),(nf[0],-2+nf[1]),kn[0],FIL,bend=bend[0]),
          comp(sd,ar) if behind else None,shear(T,lean,-21,-9).mv(bx,b),tab(sw,b,bx),H.mv(bx+lean+hd[0],b+hd[1]),arc,None if behind else sd,armF(S2,fe,fh) if two else None,None if behind else ar)
    pose('atk0a',-1,0,(-6,0),(3,0),(-10,-17),112,1,1,fl=0,ne=(-9,-14))
    pose('atk0b',-2,1,(-8,0),(3,0),(-12,-23),118,2,2,fl=1,ne=(-12,-18),hd=(0,1),sw=1)
    A=dict(ne=(-11,-23),hd=(1,1),lean=-1,fh=(5,-20),fe=(5,-15),sw=1)
    pose('atk0',-4,3,(-10,0),(3,0),(-9,-28),68,3,3,fl=2,**A); pose('atk0c',-4,3,(-10,0),(3,0),(-9,-28),68,3,2,fl=0,**A)
    AR=lambda *z:smear(*z)
    hot=(FI['k'],FI['n'],FI['q'],FI['s'],FI['t'])
    pose('atk1a',0,1,(-9,0),(7,-1),(1,-27),35,2,2,hd=(1,1),lean=1,fl=1,ne=(-4,-24),arc=smear(-1,-20,17,24,150,40,hot),sw=-1)
    pose('atk1',4,2,(-8,0),(11,0),(11,-13),-22,3,1,hd=(1,1),lean=2,fl=2,ne=(4,-15),arc=smear(4,-15,17,27,100,-22,hot),sw=-2,fh=(-2,-13),fe=(6,-13),kn=('t','f'))
    pose('atk1b',5,3,(-8,0),(11,0),(10,-11),-36,2,1,hd=(1,1),lean=2,fl=0,ne=(4,-14),sw=-1,fh=(-1,-12),fe=(7,-12),kn=('t','f'))
    pose('atk2',3,3,(-7,0),(9,0),(6,-10),-30,1,1,hd=(1,1),lean=1,fl=1,ne=(0,-13),sw=1)
    pose('atk2b',0,1,(-6,0),(5,0),(-9,-13),150,1,1,fl=2,ne=(-8,-15),sw=0)
    ey={k:FI['c'] for k in H if k[1] in(-26,) and H[k] in ()}
    C('hurt',wingF(2,-1,-3),wingB(3,-1,-3),armF((0,-18),(4,-17),(7,-20)),cleg((-1,-10),(6,-3),'h',far(FIL,.35)),cleg((-4,-10),(-6,-2),'f',FIL),shear(T,-2,-21,-9).mv(-2,0),tab(2,0,-2),H.mv(-6,1),flame((-14,-14),140,1),armN((-9,-18),(-12,-17),(-14,-14)))
    save_realm('o_fire',cuts,{'idle':[('idle0',.4),('idle1',.2),('idle2',.4),('idle3',.2)],'walk':[('walk%d'%k,.135) for k in range(8)],
        'wind':[('atk0a',.12),('atk0b',.14),('atk0',.12),('atk0c',.12),('atk0',.12),('atk0c',.12),('atk0',.3)],'swing':[('atk1a',.05),('atk1',.12),('atk1b',.1)],'rec':[('atk2',.28),('atk2b',.3)],'hurt':[('hurt',.25)]})
    return cuts
def poser(C,T,ty,LG,H,back,arms,S=((-5,-18),(4,-18)),hip=((-2,-10),(2,-10)),front=None,sweep=.35,locks=None):
    """간부 자세 하나를 겹쳐 만드는 함수를 돌려준다. 순서: 뒤(날개 · 망토) → 먼 팔 → 먼 다리 → 가까운 다리 → (뒤로 든 무기) → 몸통 → 앞자락 → 머리 → 자국 → 무기 → 팔
    weapon = 층, g = 가까운 손, q = 먼 손(무기를 두 손으로 쥐면 two)"""
    armN,armF=arms
    def pose(n,bx,b,nf,ff,g,wp,q=None,two=False,hd=(0,0),lean=0,ne=None,fe=None,kn=('f','f'),bend=(1,1),behind=False,arc=None,st=0,head=None,fw=None,face=1,fback=False):
        S1=(S[0][0]+bx+lean,S[0][1]+b); S2=(S[1][0]+bx+lean,S[1][1]+b); q=q or (7+bx,-12+b)
        ne=ne or ((S1[0]+g[0])/2-2,(S1[1]+g[1])/2+1); fe=fe or ((S2[0]+q[0])/2+1,(S2[1]+q[1])/2+1); a1=armN(S1,ne,g); a2=armF(S2,fe,q)
        C(n,*back(bx+lean,b,st),fw if fback else None,None if two else a2,cleg((hip[1][0]+bx,hip[1][1]+b),(ff[0],-2+ff[1]),kn[1],far(LG,sweep),bend=bend[1]),cleg((hip[0][0]+bx,hip[0][1]+b),(nf[0],-2+nf[1]),kn[0],LG,bend=bend[0]),
          comp(wp,a2 if two else None,a1) if behind else None,shear(T,lean,ty[0],ty[1]).mv(bx,b),front(bx,b,st) if front else None,(head or H).mv(bx+lean+hd[0],b+hd[1]),locks(bx+lean+hd[0],b+hd[1],st) if locks else None,arc,None if behind else wp,None if fback else fw,a2 if two and not behind else None,None if behind else a1)
    return pose
def along(g,ang,k): a=math.radians(ang); return (R(g[0]+math.cos(a)*k),R(g[1]-math.sin(a)*k))
def loc(g,ang,side=1):
    """무기 좌표(u = 날 쪽, v = 옆) → 그림 자리"""
    a=math.radians(ang); c,s=math.cos(a),-math.sin(a); return lambda u,v:(g[0]+c*u+(-s)*v*side,g[1]+s*u+c*v*side)
# ── 서리 ───────────────────────────────────────
FR=P('a=252f45 b=2f3f5a c=464351 d=395477 e=476485 f=567391 g=557e9f h=5d8caf i=7581a6 j=669cbe k=899cb8 l=73aeca m=9baec7 n=80bcd9 o=91cce1 p=a6c0ef q=b7c8d9 r=b2deed s=d2e3ec t=e5eff2')
FRL={'T':FR['g'],'t':FR['b'],'K':FR['q'],'S':FR['h'],'s':FR['d'],'B':FR['g'],'b':FR['m']}
def halberd(g,ang,front,side=1,n=30):
    """도끼창: 손 g에서 날 쪽 front칸. 자루 n칸 + 창끝. 도끼날은 각진 판을 그 각도로 놓고 평평한 색으로 채운다"""
    f=loc(g,ang,side); r=L()
    for p in line(f(front-n,0),f(front,0)): r[p]=FR['j']
    for p in line(f(front-n,0),f(front-n+2,0)): r[p]=FR['r']
    bl=[(-2,1),(-1.5,4),(1.5,7),(-2,6.6),(-5.5,7.6),(-9,7),(-12,7.6),(-9.5,4),(-8.5,1)]
    for p in polyfill([f(front+u,v) for u,v in bl]):
        dx,dy=p[0]-g[0],p[1]-g[1]; a=math.radians(ang); v=(dx*math.sin(a)+dy*math.cos(a))*side; r[p]=FR['t'] if v>6.4 else FR['s'] if v>5 else FR['o'] if v>3.4 else FR['l'] if v>2 else FR['j']
    for p in polyfill([f(front-3,-1),f(front-6,-4),f(front-7,-1)]): r[p]=FR['o']
    for p in line(f(front-1,0),f(front+5,0)): r[p]=FR['t']
    for u in (0,1,2): x=f(front+u,-1); r[(R(x[0]),R(x[1]))]=FR['n']
    for x,y in list(r):                                # 날 속에 한 칸 빈 자리는 메운다
        q=(x+1,y)
        if q not in r and all(k in r for k in ((q[0]+1,y),(q[0],y-1),(q[0],y+1))): r[q]=r[(x,y)]
    return r.ol()
def hairs(strands,sw,b=0,bx=0,c=None):
    """긴 머리: 가닥마다 (뿌리, 가운데, 끝, 굵기). 끝으로 갈수록 sw만큼 뒤로 날린다"""
    c=c or (FR['t'],FR['q'],FR['m']); r=L(); at=lambda p,k:(p[0]+bx-sw*k,p[1]+b-abs(sw)*.35*k)
    for a,m,e,w in strands: taper(at(a,0),at(m,.4),w,w-1,*c,r=r); taper(at(m,.4),at(e,1),w-1,1,*c,r=r)
    return r.ol()
def trim(l,c):
    m={}
    for (x,y),k in l.items():
        if k!=INK: m[x]=max(m.get(x,-99),y)
    r=L(l)
    for i,(x,y) in enumerate(sorted(m.items())): r[(x,y)]=c[i%len(c)]
    return r
def o_frost():
    I=pic('r','o_frost','idle0',18); A1=pic('r','o_frost','atk1',20); A0=pic('r','o_frost','atk0',19)
    H=chin(box(A1,20,40,12,0,28,18).drop(lambda x,y:x<=-7 and y>=-29 or (x>=6 and y>=-22)))
    H=L({k:c for k,c in H.items() if not(k[1]<=-36 and k[0]<0)})+art(['.o.','.o.','jo.'],FR,-6,-39); H=H.ol()
    H=L({k:FR['a'] if c==INK and k[1]>=-21 and abs(k[0])<=4 else c for k,c in H.items()})                 # 턱 밑은 검은 띠 대신 옷깃 그늘
    HF=box(I,18,38,11,0,30,20).drop(lambda x,y:(x<=-6 and y>=-19))
    BD=box(I,18,38,11,18,25,37)
    T=art(["..#mlfjfqm#..",".#lakrhjeal#.",".#sbgrjfhfb#.",".#kbaedfebd#.","..#bcnlcca#..","..#deeeegd#..","..#maafeqh#..","..#baafkke#..",".#dbahjlaad#.",".#dbbjrabdd#.",".#aabgogbaa#.",".#bb#gqg#bb#.","..##.#k#.##.."],FR,-6,-20)
    CP=(FR['b'],FR['d'],FR['h']); FL=[(0.15,2),(0.38,0),(0.6,2),(0.82,0)]
    cape=lambda sw,b=0,bx=0,wd=0,up=0:trim(cloth(-18+b,-5+b-up,-5+bx,5+bx,-10-sw-wd+bx,7-sw//2+wd+bx,CP,FL,(1,0,2,1,0,1,0,2,0),1.5),(FR['r'],FR['s'],FR['t'],FR['r']))
    # 뒷머리는 등 뒤로, 옆머리 두 가닥은 가슴 앞으로 흘러내린다
    hair=lambda sw,b=0,bx=0:hairs([((4,-27),(7,-21),(8,-15),4),((-3,-28),(-6,-19),(-7,-11),5),((-4,-28),(-8,-21),(-10,-14),5)],sw,b,bx)
    LK=[((-5,-24),(-6,-19),(-5,-15),3),((5,-24),(6,-19),(6,-15),3)]                       # 볼에서는 윤곽 없이 잇는다
    lock=lambda sw,b=0,bx=0:L({k:c for k,c in hairs(LK,sw*.3,b,bx,(FR['t'],FR['q'],FR['i'])).items() if c!=INK or k[1]>-21+b})
    armN=lambda s,e,h:sleeve(s,e,h,(FR['h'],FR['d']),(FR['m'],FR['g']),(FR['t'],FR['m']))
    armF=lambda s,e,h:sleeve(s,e,h,(FR['d'],FR['b']),(FR['g'],FR['d']),(FR['q'],FR['k']))
    cuts=[]; C=lambda n,*ls:cuts.append((n,tidy(comp(*ls))))
    for n,(b,h,s) in {'idle0':(0,0,0),'idle1':(0,1,1),'idle2':(1,1,2),'idle3':(1,0,1)}.items():
        g=(-10,-15); bd=BD.drop(lambda x,y:x<-7 or x>=7 and y>-14)
        rc=trim(cloth(-17+b,-6,0,6,2,11+s,CP,FL,[(1,0,2,0,1),(0,1,0,2,0),(1,0,1,0,2)][s],1.3),(FR['r'],FR['s'],FR['t']))
        C(n,rc,art(['abba','abba'],FR,-2,-21),SINK(bd,-6,b) if b else bd,HF.mv(0,h),halberd(g,96,18,-1),armN((-5,-17+b),(-8,-13+b),g))
    for k in range(8):
        b=BOB[k]; s=SWG[k]; g=(-9-(s<0),-15+b); sw=[1,2,3,2,1,2,3,2][k]
        C('walk%d'%k,cape(sw,b,0,0,k%4==2),hair(sw,b+NOD[k]),armF((4,-18+b),(6,-14+b),(6+2*s,-11+b-(s!=0))),*legs(k,FRL,b),T.mv(0,b),H.mv(0,b+NOD[k]),lock(sw,b+NOD[k]),halberd(g,102+[0,-3,-3,0,3,3,0,0][k],19,-1),armN((-5,-18+b),(-8,-15+b),g))
    pose=poser(C,T,(-20,-8),FRL,H,lambda bx,b,st:(cape(st,b,bx,max(0,st)//2,st//3),hair(st,b,bx)),(armN,armF),locks=lambda bx,b,st:lock(st,b,bx))
    def P2(n,bx,b,nf,ff,g,ang,fr,k,side=-1,**kw): pose(n,bx,b,nf,ff,g,halberd(g,ang,fr,side),along(g,ang,k),two=True,**kw)
    P2('atk0a',-1,0,(-6,0),(3,0),(-9,-15),84,18,7,st=1)
    P2('atk0b',-2,1,(-8,0),(3,0),(-10,-20),112,17,6,st=2,hd=(0,1),ne=(-11,-16))
    A=dict(hd=(1,1),lean=-1,ne=(-13,-22),behind=True)
    P2('atk0',-4,3,(-10,0),(3,0),(-11,-27),138,14,-7,st=0,**A); P2('atk0c',-4,3,(-10,0),(3,0),(-11,-27),138,14,-7,st=1,**A)
    ice=(FR['l'],FR['o'],FR['r'],FR['t'])
    P2('atk1a',0,1,(-9,0),(7,-1),(-1,-28),70,16,-6,side=1,hd=(1,1),lean=1,st=4,ne=(-5,-24),arc=smear(-1,-22,17,24,150,82,ice))
    P2('atk1',4,2,(-8,0),(11,0),(10,-15),-14,17,-7,side=1,hd=(1,1),lean=2,st=6,ne=(6,-13),fe=(4,-18),arc=smear(7,-15,17,25,100,-12,ice),kn=('t','f'))
    P2('atk1b',4,3,(-8,0),(11,0),(8,-11),-14,18,-7,side=1,hd=(1,1),lean=2,st=3,ne=(4,-9),fe=(3,-15),kn=('t','f'))
    P2('atk2',2,3,(-7,0),(9,0),(5,-11),4,17,-7,side=1,hd=(1,1),lean=1,st=1,ne=(1,-10))
    P2('atk2b',0,1,(-6,0),(5,0),(-7,-14),76,17,7,st=0,behind=True)
    C('hurt',cape(-3,0,-3,1),hair(-3,1,-6),armF((0,-18),(4,-17),(7,-20)),cleg((-1,-10),(6,-3),'h',far(FRL,.35)),cleg((-4,-10),(-6,-2),'f',FRL),shear(T,-2,-20,-8).mv(-2,0),H.mv(-6,1),lock(-3,1,-6),halberd((-13,-15),122,17,-1),armN((-9,-18),(-12,-17),(-13,-15)))
    save_realm('o_frost',cuts,{'idle':[('idle0',.5),('idle1',.25),('idle2',.5),('idle3',.25)],'walk':[('walk%d'%k,.135) for k in range(8)],
        'wind':[('atk0a',.12),('atk0b',.14),('atk0',.16),('atk0c',.16),('atk0',.16),('atk0c',.16),('atk0',.3)],'swing':[('atk1a',.05),('atk1',.12),('atk1b',.1)],'rec':[('atk2',.28),('atk2b',.3)],'hurt':[('hurt',.25)]})
    return cuts
STD=lambda w,s,r:{'idle':[('idle0',.45),('idle1',.25),('idle2',.45),('idle3',.25)],'walk':[('walk%d'%k,.135) for k in range(8)],'wind':w,'swing':s,'rec':r,'hurt':[('hurt',.25)]}
HOLD=[('atk0a',.12),('atk0b',.14),('atk0',.14),('atk0c',.14),('atk0',.14),('atk0c',.14),('atk0',.3)]
# ── 번개 ───────────────────────────────────────
ST=P('a=2d2329 b=312e3b c=4c3935 d=604536 e=454158 f=73533d g=935a36 h=84634a i=a0733d j=b56e54 k=c18b3a l=c18756 m=dcaa4c n=d4956c o=9f90ab p=efbb7c q=f3d269 r=fdbda3 s=fce59d t=fdf3c5')
STL={'T':ST['h'],'t':ST['c'],'K':ST['i'],'S':ST['f'],'s':ST['c'],'B':ST['c'],'b':ST['h']}
def bolt(g,ang,front,side=1,fl=0,n=25,hot=0):
    """번개창: 자루 n칸 + 갈라진 번개 날 12칸. fl = 튀는 불꽃 자리, hot = 날이 하얗게 달아오름"""
    f=loc(g,ang,side); r=L()
    for p in line(f(front-n,0),f(front,0)): r[p]=ST['f']
    for u in (front-n,front-n+1): x=f(u,0); r[(R(x[0]),R(x[1]))]=ST['k']
    a=math.radians(ang)
    for p in polyfill([f(front+u,v) for u,v in [(-1,-1),(-2,-3.4),(1.5,-2),(4,-2),(5.5,-0.6),(12,-0.8),(7,1.6),(5.5,1),(3,2.6),(-1,4.6),(0.5,1.6)]]):
        dx,dy=p[0]-g[0],p[1]-g[1]; u=dx*math.cos(a)-dy*math.sin(a)-front; v=(dx*math.sin(a)+dy*math.cos(a))*side
        r[p]=ST['t'] if hot and abs(v)<1.2 else ST['s'] if abs(v)<.8 and u>1 else ST['q'] if abs(v)<1.6 else ST['m'] if v<0 else ST['k']
    r=r.ol()
    if fl is None: return r
    # 튀는 불꽃: 날에서 뻗은 꺾인 줄 하나 (떨어진 점으로 두면 찌꺼기로 보인다)
    Z=[f(front+u,v) for u,v in [[(3,1),(4,5),(3,5.5),(5,9)],[(8,1),(9,4),(8,5),(11,8)],[(1,3),(0,6),(2,7),(0,10)]][fl%3]][:4 if hot else 3]
    for p,q in zip(Z,Z[1:]):
        for k in line(p,q): r[k]=ST['s']
    x=Z[-1]; r[(R(x[0]),R(x[1]))]=ST['q']
    return r
def o_storm():
    I=pic('r','o_storm','idle0',16); A1=pic('r','o_storm','atk1',19)
    H=box(A1,19,40,12,0,27,17).drop(lambda x,y:x<=-6 and y>=-24 or x<=-5 and y>=-23)
    H=chin(seal(H)).mv(0,2)
    HF=box(I,16,38,10,0,26,16).drop(lambda x,y:x>=9 and y>=-24 or x>=7 and y>=-23)
    BD=box(I,16,38,11,17,25,37).drop(lambda x,y:x>=8 and y<=-16 or x<=-4 and y>=-17 and y<=-14)
    T=art(["...#dbeebd#..",".#ihdbeebdhi#",".#hhcbebbchd#",".#dhcceebchd#","..#chhffhhc#.","..#ahhfhhca#.","..#abhffhba#.","..#cckqmkcc#.",".#abbeeebbaa#",".#bbeeoeebba#",".#ba#eee#bab#","..##.#m#.##.."],ST,-6,-20)
    W=(ST['a'],ST['b'],ST['e'],ST['c'])
    def wing(o,b=0,bx=0,far_=0):
        s=1 if far_ else -1; K=[((8,-22),[(12,-19),(12,-14)]),((9,-25),[(15,-22),(15,-16)]),((9,-27),[(16,-28),(18,-20)]),((8,-29),[(15,-34),(19,-26)])][o]
        m=lambda p:(p[0]*s+bx+(0 if far_ else -1),p[1]+b); return batwing(m((4,-19)),m(K[0]),[m(q) for q in K[1]],m((5,-14)),*W)
    armN=lambda s,e,h:sleeve(s,e,h,(ST['i'],ST['f']),(ST['h'],ST['c']),(ST['p'],ST['n']))
    armF=lambda s,e,h:sleeve(s,e,h,(ST['f'],ST['c']),(ST['d'],ST['c']),(ST['l'],ST['j']))
    tab=lambda sw,b=0,bx=0:cloth(-10+b,-7+b,-3+bx,2+bx,-4+sw+bx,3+sw+bx,(ST['b'],ST['e'],ST['e']),[(0.2,0),(0.55,2),(0.85,0)],(1,0,1,0,1,0,1),1.2)
    cuts=[]; C=lambda n,*ls:cuts.append((n,tidy(comp(*ls))))
    for n,(b,h,w,f) in {'idle0':(0,0,1,0),'idle1':(0,1,1,1),'idle2':(1,1,0,2),'idle3':(1,0,1,1)}.items():
        g=(-9,-15); C(n,wing(w,b,0,1),art(['abba','abba'],ST,-2,-22),SINK(BD,-9,b) if b else BD,HF.mv(0,h),bolt(g,98,10,-1,f),armN((-5,-18+b),(-8,-14+b),g))
    for k in range(8):
        b=BOB[k]; s=SWG[k]; g=(-9-(s<0),-14+b); w=[1,2,2,1,1,2,2,1][k]
        C('walk%d'%k,wing(w,b,0,1),wing(w,b),armF((4,-18+b),(6,-14+b),(6+2*s,-11+b-(s!=0))),*legs(k,STL,b),T.mv(0,b),tab([0,-1,-1,0,1,0,-1,0][k],b),H.mv(0,b+NOD[k]),bolt(g,106+[0,-3,-3,0,3,3,0,0][k],10,-1,[None,None,0,0,None,None,1,1][k]),armN((-5,-18+b),(-8,-15+b),g))
    pose=poser(C,T,(-20,-8),STL,H,lambda bx,b,st:(wing(st%10,b,bx,1),wing(st//10,b,bx)),(armN,armF),front=lambda bx,b,st:tab(0,b,bx))
    def P2(n,bx,b,nf,ff,g,ang,fr,k,fl=0,hot=0,side=-1,**kw): pose(n,bx,b,nf,ff,g,bolt(g,ang,fr,side,fl,hot=hot),along(g,ang,k),two=True,**kw)
    P2('atk0a',-1,0,(-6,0),(3,0),(-9,-15),88,11,7,0,st=11,behind=True)
    P2('atk0b',-2,1,(-8,0),(3,0),(-11,-12),16,15,8,1,st=22,hd=(0,1),side=1)
    A=dict(hd=(1,1),lean=-1,st=33,ne=(-12,-18),fe=(1,-13))
    P2('atk0',-4,3,(-11,0),(3,0),(-14,-12),3,14,9,1,1,side=1,**A); P2('atk0c',-4,3,(-11,0),(3,0),(-14,-12),3,14,9,2,1,side=1,**A)
    P2('atk1a',1,2,(-9,0),(8,-1),(-3,-15),2,14,8,0,1,side=1,hd=(1,1),lean=1,st=22)
    def spark(x,y,pts,c=(ST['q'],ST['t'])):
        r=L()
        for p,q in zip(pts,pts[1:]):
            for u in line(p,q): r[(u[0]+x,u[1]+y)]=c[1]; r.setdefault((u[0]+x,u[1]+y+1),c[0])
        return r
    burst=comp(spark(33,-14,[(0,-2),(3,-5),(2,-7),(6,-10)]),spark(33,-14,[(0,2),(4,4),(3,6),(7,8)]),spark(35,-14,[(0,0),(4,-1),(5,1),(10,0)]))
    P2('atk1',5,3,(-9,0),(12,0),(9,-15),1,12,-6,1,1,side=1,hd=(1,1),lean=2,st=32,ne=(6,-13),fe=(4,-18),kn=('t','f'),arc=burst)
    P2('atk1b',5,3,(-8,0),(12,0),(8,-14),-2,12,-6,2,0,side=1,hd=(1,1),lean=2,st=21,ne=(5,-12),fe=(4,-17),kn=('t','f'))
    P2('atk2',3,2,(-7,0),(9,0),(3,-13),14,12,-6,0,0,side=1,hd=(1,1),lean=1,st=11,ne=(0,-11))
    P2('atk2b',0,1,(-6,0),(5,0),(-10,-14),92,11,7,None,0,st=11,behind=True)
    C('hurt',wing(2,-1,-3,1),wing(3,-1,-3),armF((0,-18),(4,-17),(7,-20)),cleg((-1,-10),(6,-3),'h',far(STL,.35)),cleg((-4,-10),(-6,-2),'f',STL),shear(T,-2,-20,-8).mv(-2,0),tab(2,0,-2),H.mv(-6,1),bolt((-13,-15),128,10,-1,2),armN((-9,-18),(-12,-17),(-13,-15)))
    save_realm('o_storm',cuts,STD(HOLD,[('atk1a',.05),('atk1',.13),('atk1b',.1)],[('atk2',.28),('atk2b',.3)])); return cuts
# ── 그림자 ─────────────────────────────────────
SD=P('a=201b29 b=2b2539 c=392e45 d=453658 e=55416b f=61437d g=6b587e h=7b3eb4 i=7b7291 j=c17553 k=8d3fd3 l=a38aa5 m=a053e9 n=a19cb0 o=b7aec2 p=d379f6 q=cac8cf r=e9a2f5 s=f7cbfb t=fbe8fc')
SDL={'T':SD['d'],'t':SD['b'],'K':SD['g'],'S':SD['d'],'s':SD['b'],'B':SD['b'],'b':SD['g']}
def dagger(g,ang,glow=0,n=9):
    """단검: 날 n칸. 길이는 늘 같고 glow면 보랏빛으로 달아오른다"""
    a=math.radians(ang); c,s=math.cos(a),-math.sin(a); r=L(); q=(-s,c)
    for p in line((g[0]-c*2,g[1]-s*2),g): r[p]=SD['g']
    for t in (-1,0,1): r[(R(g[0]+c*1.5+q[0]*t),R(g[1]+s*1.5+q[1]*t))]=SD['l']
    pts=line((g[0]+c*2.5,g[1]+s*2.5),(g[0]+c*n,g[1]+s*n)); sd=q if q[1]>0 or (q[1]==0 and q[0]>0) else (-q[0],-q[1])
    for i,p in enumerate(pts):
        if i<len(pts)-3: r[(R(p[0]+sd[0]),R(p[1]+sd[1]))]=SD['m'] if glow else SD['i']
        r[p]=(SD['s'] if i%3 else SD['t']) if glow else (SD['q'] if i>len(pts)-4 else SD['o'])
    return r.ol()
def o_shadow():
    I=pic('r','o_shadow','idle0',17); A1=pic('r','o_shadow','atk1',16)
    H=box(A1,16,36,6,0,23,16).drop(lambda x,y:x<=-8 and y>=-22 or x<=-6 and y>=-20 or y>=-21 and x<=-7); H=chin(seal(H))
    HF=box(I,17,36,8,0,25,15)
    CP=(SD['a'],SD['b'],SD['d']); FL=[(0.1,2),(0.28,0),(0.46,2),(0.62,0),(0.82,2)]
    HEM=[(0,2,1,0,2,0,1,3,0,1),(1,0,2,1,0,2,0,1,2,0),(2,1,0,2,1,0,3,0,1,1),(1,2,0,1,3,0,1,2,0,2)]
    cloak=lambda l,r,sw=0,b=0,bx=0,hm=0,up=0:cloth(-20+b,-5+b-up,-5+bx,5+bx,-7-l+sw+bx,8+r+sw+bx,CP,FL,HEM[hm%4],1.4)
    clasp=lambda b,bx:art(['.kk.','kmmk','.kk.'],SD,-2+bx,-18+b)
    armN=lambda s,e,h:sleeve(s,e,h,(SD['f'],SD['d']),(SD['e'],SD['c']),(SD['l'],SD['g']))
    armF=lambda s,e,h:sleeve(s,e,h,(SD['d'],SD['b']),(SD['c'],SD['b']),(SD['g'],SD['e']))
    cuts=[]; C=lambda n,*ls:cuts.append((n,tidy(comp(*ls))))
    stand_=(cleg((3,-9),(3,-2),'f',far(SDL,.25)),cleg((-3,-9),(-5,-2),'f',SDL))
    for n,(b,h,w,k) in {'idle0':(0,0,0,0),'idle1':(0,1,1,1),'idle2':(1,1,2,2),'idle3':(1,0,1,3)}.items():
        g=(-9,-10+b); q=(10,-10+b)
        C(n,*stand_,dagger(q,-38),armF((4,-17+b),(8,-14+b),q),cloak(w-1,w,0,b,0,k),clasp(b,0),HF.mv(0,h),dagger(g,218),armN((-5,-17+b),(-8,-14+b),g))
    for k in range(8):
        b=BOB[k]+1; s=SWG[k]; g=(-10-s,-10+b); q=(9+s,-11+b)
        C('walk%d'%k,dagger(q,-30+4*s),armF((5,-17+b),(8,-15+b),q),*legs(k,SDL,b),cloak([1,2,3,2,1,2,3,2][k],-1,-[0,1,2,1,0,1,2,1][k],b,1,k,k%4==2),clasp(b,1),H.mv(2,b+NOD[k]),dagger(g,206+4*s),armN((-4,-17+b),(-8,-15+b),g))
    def pose(n,bx,b,nf,ff,g,a1,q,a2,l,r,sw,hm,glow=0,hd=(0,0),lean=0,ne=None,fe=None,kn=('f','f'),arc=None,cross=False,up=0):
        S1=(-5+bx+lean,-17+b); S2=(4+bx+lean,-17+b); ne=ne or ((S1[0]+g[0])/2-2,(S1[1]+g[1])/2+1); fe=fe or ((S2[0]+q[0])/2+1,(S2[1]+q[1])/2+1)
        F_=(dagger(q,a2,glow),armF(S2,fe,q)); N_=(dagger(g,a1,glow),armN(S1,ne,g))
        C(n,*(() if cross else F_),cleg((2+bx,-10+b),(ff[0],-2+ff[1]),kn[1],far(SDL,.25)),cleg((-2+bx,-10+b),(nf[0],-2+nf[1]),kn[0],SDL),shear(cloak(l,r,sw,0,0,hm,up),lean,-20,-6).mv(bx,b),clasp(b,bx+lean),H.mv(bx+lean+hd[0],b+hd[1]),arc,*(F_ if cross else ()),*N_)
    pose('atk0a',-1,1,(-6,0),(4,0),(-11,-14),150,(9,-14),40,1,1,0,1)
    pose('atk0b',-2,2,(-9,0),(4,0),(-13,-19),140,(8,-19),52,2,2,0,2,hd=(1,0))
    A=dict(hd=(1,1),lean=-1,ne=(-13,-19),fe=(6,-20),up=1)
    pose('atk0',-4,4,(-12,0),(4,0),(-14,-25),126,(7,-25),66,3,3,1,3,1,**A); pose('atk0c',-4,4,(-12,0),(4,0),(-14,-25),126,(7,-25),66,4,2,1,0,1,**A)
    vio=(SD['h'],SD['m'],SD['r'],SD['t'])
    pose('atk1a',1,1,(-9,0),(7,-1),(5,-25),60,(12,-22),24,4,-1,-2,1,1,hd=(1,1),lean=1,ne=(-3,-23),fe=(8,-20),cross=True,arc=smear(-1,-20,15,19,150,62,vio))
    pose('atk1',5,3,(-9,0),(12,0),(16,-11),-34,(16,-17),28,6,-1,-4,2,1,hd=(1,1),lean=2,ne=(8,-10),fe=(11,-18),cross=True,kn=('t','f'),up=1,arc=comp(smear(7,-14,17,23,96,-32,vio),smear(7,-16,14,19,-88,24,vio)))
    pose('atk1b',5,3,(-9,0),(12,0),(13,-8),-52,(16,-14),-8,5,-1,-3,3,0,hd=(1,1),lean=2,ne=(6,-9),fe=(11,-15),cross=True,kn=('t','f'))
    pose('atk2',2,3,(-7,0),(9,0),(4,-9),-60,(12,-12),-24,2,0,1,0,0,hd=(1,1),lean=1,ne=(-3,-11),cross=True)
    pose('atk2b',0,1,(-6,0),(5,0),(-9,-10),214,(10,-11),-34,1,1,1,1,0)
    C('hurt',dagger((9,-18),30),armF((0,-17),(5,-16),(9,-18)),cleg((-1,-10),(6,-3),'h',far(SDL,.25)),cleg((-4,-10),(-6,-2),'f',SDL),shear(cloak(0,4,2,0,0,2),-2,-20,-6).mv(-2,0),clasp(0,-4),H.mv(-6,1),dagger((-15,-14),160),armN((-9,-17),(-12,-16),(-15,-14)))
    save_realm('o_shadow',cuts,STD(HOLD,[('atk1a',.05),('atk1',.13),('atk1b',.1)],[('atk2',.28),('atk2b',.3)])); return cuts
# ── 바람 ───────────────────────────────────────
WI=P('a=23292d b=25373e c=483d38 d=2f4a4b e=375758 f=6f5244 g=456e5d h=5f8d5a i=9c7459 j=73858a k=c88965 l=bb9f78 m=90a0a3 n=e0a77b o=a1a3c3 p=94bdc0 q=afcdce r=f5c894 s=c1e3d8 t=e2f1e8')
WIL={'T':WI['e'],'t':WI['b'],'K':WI['j'],'S':WI['d'],'s':WI['a'],'B':WI['d'],'b':WI['j']}
def featherwing(root,wrist,tips,far_=0):
    """깃 날개: 어깨에서 손목까지 짧은 덮깃, 그 아래로 겹친 긴 깃. 끝만 갈라지고 사이는 메워진다"""
    c=(WI['j'],WI['e'],WI['d'],WI['b']) if not far_ else (WI['e'],WI['d'],WI['b'],WI['a']); n=len(tips); piv=[]
    for i in range(n): t=i/(n-1); piv.append((wrist[0]+(root[0]-wrist[0])*t,wrist[1]+(root[1]-wrist[1])*t))
    poly=[root,wrist]
    for i,p in enumerate(tips):
        poly.append(p)
        if i<n-1:
            q=tips[i+1]; m=((p[0]+q[0])/2,(p[1]+q[1])/2); o=((piv[i][0]+piv[i+1][0])/2,(piv[i][1]+piv[i+1][1])/2); poly.append((m[0]+(o[0]-m[0])*.22,m[1]+(o[1]-m[1])*.22))
    def dist(p,a,b):
        dx,dy=b[0]-a[0],b[1]-a[1]; u=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/((dx*dx+dy*dy) or 1))); return math.hypot(p[0]-a[0]-dx*u,p[1]-a[1]-dy*u),(dx*(p[1]-a[1])-dy*(p[0]-a[0]))
    r=L(); s=1 if root[0]>wrist[0] else -1
    for p in polyfill(poly):
        d=[dist(p,piv[i],tips[i]) for i in range(n)]; k=min(range(n),key=lambda i:d[i][0]); e,sd=d[k]; w=dist(p,root,wrist)[0]
        r[p]=c[3] if (sd*s<0 and e>1.1) else c[1] if e<.8 else c[2]      # 깃마다 아래 가장자리가 그늘
        if w<3.2: r[p]=c[1] if (p[0]+p[1]*2)%4 else c[2]                    # 덮깃
        if w<1.1: r[p]=c[0]
    return r.ol()
def sabre(g,ang,side=1,n=19):
    """휘어진 바람 칼: 날 n칸, 끝으로 갈수록 side 쪽으로 휜다"""
    f=loc(g,ang,side); r=L()
    for p in line(f(-3,0),f(1,0)): r[p]=WI['f']
    for p in line(f(1,-2),f(1,2)): r[p]=WI['l']
    for i in range(4,n*2+1):
        u=i/2; b=-(u/n)**2*4.2; w=2.3 if u<n*.75 else 2.3*(n-u)/(n*.25)+.3
        for v in np.arange(0,w,.5):
            x=f(u,b+v); r[(R(x[0]),R(x[1]))]=WI['t'] if v>=w-1 else WI['p'] if v<.6 and w>1.4 else WI['s']
    return r.ol()
def swirl(cx,cy,ph,k=1):
    """발치를 도는 바람 한 줄(윤곽선 없는 빛)"""
    r=L(); c=[WI['o'],WI['p'],WI['q'],WI['s'],WI['t']]
    for a0,s in ((-40,1),):   # 칼 없는 쪽에 한 줄, 몸을 지나지 않는다
        for i in range(26):
            a=math.radians(a0+s*(ph+i*2.6)); r[(R(cx+math.cos(a)*17*k),R(cy+math.sin(a)*7*k))]=c[min(4,i//5)]
    return r
def o_wind():
    I=pic('r','o_wind','idle0',20); A1=pic('r','o_wind','atk1',24)
    H=box(A1,24,40,16,3,32,20).drop(lambda x,y:x<=-7 and y<=-35 or x<=-6 and y>=-23 or x>=6 and y>=-21 or x<=-8 or x<=-7 and y>=-26); H=chin(seal(H)).mv(-1,0)
    HF=box(I,20,38,13,0,29,15).drop(lambda x,y:x>=8 and y>=-24 or x<=-6 and y>=-24 or abs(x)>7 and y>=-26)
    BD=box(I,20,38,12,16,29,37).drop(lambda x,y:y<=-19 and (x>=7 or x<=-5) or x<=-6 and y>=-15 or x<=-7 or x>=9 and y>=-12)
    T=art(["..#hgdhhgh#..",".#jhhhhhhgj#.",".#jghhghhgj#.","..#dgchdgcd#.","..#dcadgcab#.","..#cfgeghda#.","..#aehchcca#.","..#flklklfc#.",".#adegggeda#.",".#bbdhghdbb#.",".#ba#hhh#ab#.","..##.#h#.##.."],WI,-6,-20)
    UPS=[[(-14,-20),(-14,-15),(-12,-11),(-9,-9),(-6,-10)],[(-18,-27),(-18,-21),(-15,-16),(-11,-12),(-7,-11)],[(-19,-33),(-20,-27),(-17,-21),(-13,-16),(-8,-13)],[(-17,-38),(-21,-33),(-20,-26),(-16,-20),(-9,-15)]]; WR=[(-9,-23),(-11,-25),(-12,-27),(-12,-30)]
    def wing(o,b=0,bx=0,far_=0):
        s=-1 if far_ else 1; m=lambda p:(p[0]*s+bx+(1 if far_ else 0),p[1]+b); return featherwing(m((-4,-18)),m(WR[o]),[m(q) for q in UPS[o]],far_)
    armN=lambda s,e,h:sleeve(s,e,h,(WI['j'],WI['e']),(WI['f'],WI['c']),(WI['r'],WI['k']))
    armF=lambda s,e,h:sleeve(s,e,h,(WI['e'],WI['b']),(WI['c'],WI['a']),(WI['n'],WI['i']))
    tab=lambda sw,b=0,bx=0:cloth(-9+b,-4+b,-2+bx,2+bx,-3+sw+bx,2+sw+bx,(WI['d'],WI['g'],WI['h']),[(0.5,2)],(1,0,0,1,1),1.2)
    cuts=[]; C=lambda n,*ls:cuts.append((n,tidy(comp(*ls))))
    for n,(b,h,w,f) in {'idle0':(0,0,2,0),'idle1':(0,1,2,1),'idle2':(1,1,1,2),'idle3':(1,0,1,3)}.items():
        g=(-9,-12+b); C(n,swirl(0,-9,[0,14,28,14][f]),wing(w,b),wing(w,b,0,1),art(['dggd','dggd'],WI,-2,-22),SINK(BD,-9,b) if b else BD,HF.mv(0,h),sabre(g,208,1),armN((-5,-18+b),(-8,-15+b),g))
    for k in range(8):
        b=BOB[k]; s=SWG[k]; g=(-9-(s<0),-12+b); w=[1,2,2,1,1,2,2,1][k]
        C('walk%d'%k,wing(w,b,0,1),wing(w,b),armF((4,-18+b),(6,-14+b),(6+2*s,-11+b-(s!=0))),*legs(k,WIL,b),T.mv(0,b),tab([0,-1,-1,0,1,0,-1,0][k],b),H.mv(0,b+NOD[k]),sabre(g,198+[0,3,3,0,-3,-3,0,0][k],1),armN((-5,-18+b),(-8,-15+b),g))
    pose=poser(C,T,(-20,-8),WIL,H,lambda bx,b,st:(wing(st%10,b,bx,1),wing(st//10,b,bx)),(armN,armF),front=lambda bx,b,st:tab(0,b,bx))
    air=(WI['o'],WI['p'],WI['s'],WI['t'])
    def P1(n,bx,b,nf,ff,g,ang,side=1,**kw): pose(n,bx,b,nf,ff,g,sabre(g,ang,side),**kw)
    P1('atk0a',-1,0,(-6,0),(3,0),(-10,-14),182,1,st=11)
    P1('atk0b',-2,1,(-8,0),(3,0),(-13,-19),150,1,st=22,hd=(0,1),ne=(-12,-15))
    A=dict(hd=(1,1),lean=-1,ne=(-13,-21),q=(8,-19),fe=(5,-15))
    P1('atk0',-4,3,(-11,0),(3,0),(-12,-27),122,1,st=33,**A); P1('atk0c',-4,3,(-11,0),(3,0),(-12,-27),122,1,st=23,**A)
    P1('atk1a',1,1,(-9,0),(7,-1),(0,-28),60,1,st=22,hd=(1,1),lean=1,ne=(-4,-24),arc=smear(-1,-21,18,24,150,66,air))
    P1('atk1',5,3,(-9,0),(12,0),(14,-12),-24,1,st=32,hd=(1,1),lean=2,ne=(7,-13),kn=('t','f'),q=(-1,-12),fe=(7,-12),arc=smear(6,-15,20,29,104,-22,air).keep(lambda x,y:y<-1))
    P1('atk1b',5,3,(-8,0),(12,0),(12,-10),-44,1,st=21,hd=(1,1),lean=2,ne=(5,-12),kn=('t','f'),q=(-1,-12),fe=(7,-12))
    P1('atk2',3,3,(-7,0),(9,0),(7,-9),-32,1,st=11,hd=(1,1),lean=1,ne=(1,-12))
    P1('atk2b',0,1,(-6,0),(5,0),(-9,-12),196,1,st=11)
    C('hurt',wing(2,-1,-3,1),wing(3,-1,-3),armF((0,-18),(4,-17),(7,-20)),cleg((-1,-10),(6,-3),'h',far(WIL,.35)),cleg((-4,-10),(-6,-2),'f',WIL),shear(T,-2,-20,-8).mv(-2,0),tab(2,0,-2),H.mv(-6,1),sabre((-14,-14),172,1),armN((-9,-18),(-12,-17),(-14,-14)))
    save_realm('o_wind',cuts,STD(HOLD,[('atk1a',.05),('atk1',.13),('atk1b',.1)],[('atk2',.28),('atk2b',.3)])); return cuts
