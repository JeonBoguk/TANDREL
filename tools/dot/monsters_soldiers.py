"""마왕군 병사 넷. 머리와 몸통은 원래 그림에서 떼고, 다리 · 팔 · 무기 · 옷자락은 컷마다 찍는다"""
from monsters_rig import *
# ── 다리 ── 걸음 한 바퀴 여덟 칸. 디딘 발뒤꿈치는 +4 +2 0 -2 -4 로 고르게 밀려난다. 줄은 y = -7 … -2, (0, 1)이 골반 줄
# T 허벅지 K 무릎 S 정강이 B 신 b 신코
WALK=[(0,["TT.....","TTT....","..TK...","...SS..","....SS.","....BBb"]),
      (0,["TT...","TTT..",".TTK.","..SK.","..SS.","..BBb"]),
      (0,["TT.","TT.","TTK","SS.","SS.","BBb"]),
      (-2,["..TT","..TT",".TTK",".SS.","SS..","BBb."]),
      (-5,[".....TT",".....TT","....TTK","..SSS..","BSS....",".BBb..."]),
      (-3,["...TT.","...TTT",".SSSTK","BSS...","Bb....","......"]),
      (-1,[".TTT.",".TTTK","..SSK",".SS..",".BBb.","....."]),
      (0,["TT.....","TTTK...",".TTKS..","....SS.","....BBb","......."])]
def leg(k,pal,hx_,up=0,tall=6):
    ox,rows=WALK[k%8]; return art(rows,pal,hx_+ox,-7-up).ol()
def far(pal,t=0.4): return {k:mix(c,INK,t) for k,c in pal.items()}
def ik(h,f,a,b,bend=1):
    """골반 h, 발목 f, 마디 길이 a · b → 무릎 (bend 1이면 오른쪽으로 굽는다)"""
    dx,dy=f[0]-h[0],f[1]-h[1]; d=max(0.01,min(a+b-0.01,math.hypot(dx,dy))); u=(a*a-b*b+d*d)/(2*d); v=math.sqrt(max(0,a*a-u*u)); L_=math.hypot(dx,dy) or 1
    return (h[0]+dx/L_*u+bend*dy/L_*v, h[1]+dy/L_*u-bend*dx/L_*v)
def stand(h,f,pal,a=3.2,b=3.2,bend=1,toe=1,w=2,heel=0):
    """버티고 선 다리: 골반 h → 발목 f. 신은 toe 쪽으로"""
    k=ik(h,f,a,b,bend); r=limb(h,k,w,pal['T'])+limb(k,f,w,pal['S'])
    kx,ky=int(round(k[0])),int(round(k[1])); r[(kx+(w-1 if bend>0 else 0),ky)]=pal['K']
    fx,fy=int(round(f[0])),int(round(f[1]))+1
    pts=[(fx+i,fy) for i in range(w)]
    for p in pts: r[p]=pal['B']
    t=(fx+w,fy) if toe>0 else (fx-1,fy); r[t]=pal['b']
    if heel: 
        for p in pts[:1]: r.pop(p,None); r[(fx-1 if toe>0 else fx+w,fy-1)]=pal['B']
    return r.ol()
def arm(s,e,h,up,lo,hand,w=1,wh=1):
    """어깨 s → 팔꿈치 e → 손 h"""
    r=L()
    for p in line(s,e): r[p]=up
    for p in line(e,h)[1:]: r[p]=lo
    r[h]=hand
    if wh>1: r[(h[0]+1,h[1])]=mix(hand,INK,0.25)
    return r.ol()
P=lambda s:{k:hx(v) for k,v in (q.split('=') for q in s.split())}|{'#':INK}
# ── 창병 ───────────────────────────────────────
SP=P('a=2f252d b=4d3232 c=3e3941 d=6d2733 e=594c4c f=90373a g=bd3b41 h=6d666b i=877b88 j=c56c7b k=a18aa5 l=b7b0af m=c8b4cb n=d0bed2 w=7a5140')
SPL={'T':SP['c'],'K':SP['i'],'S':SP['e'],'B':SP['b'],'b':SP['h']}
SPEAR=27
def spear(g,ang,front,sway=0,drop=1,ln_=SPEAR):
    """창: 손 g에서 앞(날)으로 front칸, 뒤로 나머지. 길이는 늘 같다. ang 도(0 = 오른쪽, 90 = 위). sway = 술이 흩날리는 쪽"""
    c,s=math.cos(math.radians(ang)),-math.sin(math.radians(ang)); m=max(abs(c),abs(s)); c0,s0=c,s
    tip=(g[0]+c*front,g[1]+s*front); but=(g[0]-c*(ln_-front),g[1]-s*(ln_-front)); pts=line(but,tip); n=len(pts); T=5 if m>0.86 else 4
    r=L()
    for i,p in enumerate(pts[:n-T]): r[p]=SP['w'] if i>1 else SP['e']
    r=r.ol()
    # 술: 날 바로 뒤에서 늘어진다
    b=pts[n-T-2]; t=L()
    fl=[(0,1),(0,2),(sway,2),(sway,3)] if drop else [(-1,1),(-2,1),(-3,1+(sway>0)),(-4,1)]
    if abs(s)>0.86: fl=[(1,0),(1,1),(1+sway,2),(1+sway,3)] if drop else [(1,1),(1,2),(1,3),(1,4)]
    for i,(x,y) in enumerate(fl): t[(b[0]+x,b[1]+y)]=SP['dfgf'[i]]
    # 날: 밑동에서 두 칸 두껍고 끝은 한 칸
    h=L(); hp=pts[n-T:]; side=(0,1) if abs(c)>=abs(s) else (1,0)
    for i,p in enumerate(hp):
        h[p]=[SP['h'],SP['i'],SP['l'],SP['n'],SP['n']][i if T==5 else i+1]
        if 0<i<T-1 and i<3: h[(p[0]+side[0],p[1]+side[1])]=SP['h'] if i==1 else SP['i']
    return r+t.ol()+h.ol()
def shear(l,n,y0,y1):
    """윗줄일수록 n칸까지 옆으로 민다 (몸을 기울인다)"""
    return L({(x+int(round(n*(y1-y)/max(1,y1-y0))),y):c for (x,y),c in l.items()})
def s_spear():
    I=pic('r','s_spear','idle0',10); A0=pic('r','s_spear','atk0',12); A1=pic('r','s_spear','atk1',15)
    HF=box(I,10,25,5,0,15,10); HF[(5,-20)]=INK; HF[(5,-19)]=INK; HF[(5,-18)]=INK
    TF=box(I,10,25,6,11,15,19)
    H=box(A0,12,25,6,0,16,10); HL=box(A1,15,25,8,0,19,10).drop(lambda x,y:x<-3 and y>=-16).ol(sides='l').drop(lambda x,y:x<-3 and y>=-15)
    T=art(["#hbacaahi#","#eaddhech#","#cbedhiha#",".#cehdbe#.",".#bebbba#.",".#bbeeba#.",".#ceaabb#.","#eeacaahe#","#ca#aa#ac#"],SP,-5,-14)
    NP,FP=SPL,far(SPL)
    def arm_(s,e,h): return arm(s,e,h,SP['e'],SP['b'],SP['m'])
    cuts=[]; C=lambda n,*ls:cuts.append((n,tidy(comp(*ls))))
    # 서기: 가슴이 먼저 내려가고 머리가 따라간다. 창끝은 땅을 짚은 채
    legs=box(I,10,25,7,19,13,24); NK=art(['#kik#'],SP,-2,-14)
    for n,(b,h,sw) in {'idle0':(0,0,0),'idle1':(0,1,0),'idle2':(1,1,1),'idle3':(1,0,1)}.items():
        C(n,legs,NK,TF.mv(0,b),arm_((-4,-12+b),(-5,-10+b),(-7,-10)),HF.mv(0,h),spear((-7,-10),100,15,sw),L({(-7,-10):SP['m'],(-6,-10):SP['k']}))
    # 걷기
    bob=[1,1,0,0]*2; hd=[0,1,0,0]*2
    for k in range(8):
        b=bob[k]; s=[1,1,0,-1,-1,-1,0,1][k]
        gx=-7+(0 if s>0 else -1 if s<0 else 0); gy=-12+b
        C('walk%d'%k, leg(k+4,FP,1), leg(k,NP,-2),
          T.mv(0,b), arm_((3,-12+b),(4,-10+b),(4+2*s,-8+b)), arm_((-4,-12+b),(-5,-10+b),(gx,gy)), H.mv(0,b+hd[k]-0), spear((gx,gy),106+[0,-3,-3,0,3,3,0,0][k],20,[0,1,1,0,0,-1,-1,0][k]), L({(gx,gy):SP['m'],(gx+1,gy):SP['k']}))
    # 공격: 끌어당겨 웅크리기 → 내지르기 → 거두기
    def pose(n,bx,b,nf,ff,g,ang,front,far_,head=H,hd=(0,0),lean=0,ne=None,fe=None,sw=0,drop=1,bend=(-1,1),toe=(1,1),nk=None,mid=None):
        c,s=math.cos(math.radians(ang)),-math.sin(math.radians(ang)); q=(int(round(g[0]+c*far_)),int(round(g[1]+s*far_))) if far_ else (5+bx,-8+b)
        S1,S2=(-4+bx+lean,-12+b),(3+bx+lean,-12+b)
        ne=ne or ((S1[0]+g[0])//2-1,max(S1[1],g[1])+1); fe=fe or ((S2[0]+q[0]+1)//2,max(S2[1],q[1])+1)
        C(n, stand((1+bx,-7+b),(ff[0],-3+ff[1]),FP,bend=bend[1],toe=toe[1]), stand((-2+bx,-7+b),(nf[0],-3+nf[1]),NP,bend=bend[0],toe=toe[0]),
          shear(T,lean,-14,-6).mv(bx,b), spear(g,ang,front,sw,drop), head.mv(bx+lean+hd[0],b+hd[1]), arm_(S2,fe,q), arm_(S1,ne,g), L({g:SP['m'],(g[0]+1,g[1]):SP['k'],q:SP['m'],(q[0]+1,q[1]):SP['k']}))
    G=H.swap({A0[(-1,-18)]:SP['g'],A0[(2,-18)]:SP['g'],A0[(3,-18)]:SP['g']})
    pose('atk0a',-1,0,(-4,0),(3,0),(-5,-10),48,17,6)
    pose('atk0b',-2,1,(-6,0),(3,0),(-8,-10),14,17,8,hd=(0,1),sw=-1)
    pose('atk0',-4,2,(-8,0),(4,0),(-11,-9),5,17,9,G,hd=(1,1),lean=-1,sw=1,bend=(-1,1))
    pose('atk1a',1,1,(-6,0),(6,-1),(-5,-10),3,20,9,G,hd=(1,1),lean=1,drop=0)
    pose('atk1',4,1,(-4,0),(10,0),(3,-10),0,21,7,HL,hd=(1,0),lean=2,drop=0,bend=(-1,1))
    pose('atk1b',4,0,(-5,-2),(9,-2),(3,-11),0,21,7,HL,hd=(1,0),lean=2,drop=0,bend=(-1,1))
    pose('atk2',3,2,(-4,0),(9,0),(0,-9),-12,20,8,H,hd=(1,1),lean=2,sw=1)
    pose('atk2b',1,1,(-5,0),(6,0),(-4,-10),22,18,7,H,hd=(0,1),lean=0,sw=-1)
    pose('atk2c',0,0,(-4,0),(3,0),(-7,-11),82,18,0,H,sw=0)
    # 맞음
    SH=H.swap({A0[(-1,-18)]:SP['a'],A0[(2,-18)]:SP['a'],A0[(3,-18)]:SP['a']})
    C('hurt',spear((-10,-11),128,15,1),stand((0,-7),(5,-4),FP,bend=1),stand((-3,-7),(-4,-3),NP,bend=1),shear(T,-2,-14,-6).mv(-2,0),SH.mv(-5,0),arm_((-8,-12),(-10,-9),(-10,-11)),arm_((0,-12),(3,-12),(5,-15)),L({(-10,-11):SP['m'],(-9,-11):SP['k']}))
    save_realm('s_spear',cuts,{'idle':[('idle0',.5),('idle1',.12),('idle2',.5),('idle3',.12)],'walk':[('walk%d'%k,.078) for k in range(8)],
        'wind':[('atk0a',.1),('atk0b',.12),('atk0',.5)],'swing':[('atk1a',.05),('atk1',.09),('atk1b',.2)],'rec':[('atk2',.2),('atk2b',.18),('atk2c',.2)],'hurt':[('hurt',.25)]})
    return cuts

def raster_pts(pts,c):
    r=L()
    for p in path(pts): r[p]=c
    return r
def rot(p,ang): a=math.radians(ang); return (p[0]*math.cos(a)+p[1]*math.sin(a), -p[0]*math.sin(a)+p[1]*math.cos(a))
SINK=lambda l,cut,d:L({(x,y+(d if y<cut else 0)):c for (x,y),c in l.items() if not(y>=cut and y<cut+d)})
# ── 궁수 ───────────────────────────────────────
AR=P('a=2e232a b=45342f c=403240 d=703335 e=564444 f=704e43 g=bd353e h=795a61 i=806c83 j=a08673 k=9a829e l=cf7e84 m=bca8b3 n=d0c0d3 o=d2d5d4 w=8a6048')
ARL={'T':AR['b'],'K':AR['h'],'S':AR['e'],'B':AR['f'],'b':AR['j']}
def bow(g,ang=0,pull=0,nock=None):
    """활: 손잡이 g, ang만큼 기운다(+ = 위쪽이 뒤로). pull = 시위를 당긴 만큼 활끝이 휜다. nock = 시위를 쥔 손 자리"""
    b=pull*0.35; K=[(-2-b,-8+b*.6),(0.6-b*.2,-5),(2,-1.5),(2,1.5),(0.6-b*.2,5),(-2-b,8-b*.6)]; K=[(R_(g[0]-2+q[0]),R_(g[1]+q[1])) for q in (rot(k,ang) for k in K)]
    wd=raster_pts(K,AR['w']); wd[K[0]]=AR['j']; wd[K[-1]]=AR['j']
    st=L(); n=nock
    for a,c in ((K[0],n),(n,K[-1])) if n else ((K[0],K[-1]),):
        for p in line(a,c)[1:-1]: st[p]=AR['m']
    return st,wd.ol()
R_=lambda v:int(math.floor(v+0.5))
def arrow(p,ang,n=12):
    c,s=math.cos(math.radians(ang)),-math.sin(math.radians(ang)); q=line(p,(p[0]+c*(n-1),p[1]+s*(n-1))); r=L()
    for i,k in enumerate(q): r[k]=AR['l'] if i==0 else AR['j'] if i<len(q)-3 else AR['i'] if i==len(q)-3 else AR['o']
    o=r.ol(); return L({k:c for k,c in o.items() if k in r or k[0]>=4 or k[1]>p[1]})
def s_archer():
    I=pic('r','s_archer','idle0',9); A0=pic('r','s_archer','atk0',13); A1=pic('r','s_archer','atk1',14)
    BD=I.drop(lambda x,y:(x>=6 and y>=-13) or (x>=5 and y>=-9)); HF=box(I,9,25,3,0,14,9); LG=box(I,9,25,5,19,13,24)
    H=box(A0,13,25,6,0,16,9).drop(lambda x,y:y==-16 and (x<-4 or x>2) or y==-17 and x<-4 or y==-18 and x<-6)
    H1=box(A1,14,25,6,0,17,9).drop(lambda x,y:y>=-17 and x<-4 or y==-16 and x>1)
    T=art(["..#aaaa#..",".#ebbbae#.","#eebaeeab#","#ebbabbba#",".#bbbhbe#.",".#abeabb#.",".#ffhhfa#.",".#bbabbb#.","#bbbaabeb#","#badaaaba#","#aab##bac#"],AR,-5,-16)
    NP,FP=ARL,far(ARL); cuts=[]; C=lambda n,*ls:cuts.append((n,tidy(comp(*ls)))); CP=(AR['c'],AR['e'],AR['h'])
    def arm_(s,e,h): return arm(s,e,h,AR['e'],AR['b'],AR['n'])
    def bw(g,ang=0,pull=0,nock=None): s,w=bow(g,ang,pull,nock); return s+w
    def capelet(sw,b=0,bx=0): return cloth(-15+b,-9+b,-4+bx,-2+bx,-8-sw+bx,-4-sw+bx,CP,[(0.3,2),(0.7,0)],(1,0,1,0),1.3)
    # 서기
    for n,(b,h,tl) in {'idle0':(0,0,0),'idle1':(0,1,0),'idle2':(1,1,3),'idle3':(1,0,3)}.items():
        g=(8,-10+b); bd=SINK(BD.drop(lambda x,y:y<=-17),-6,b) if b else BD.drop(lambda x,y:y<=-17); hd=HF.keep(lambda x,y:y<=-16)
        C(n,art(['aaaa','aaaa'],AR,-2,-16),bd,bw(g,4+tl),hd.mv(0,h),arm_((4,-14+b),(6,-12+b),g))
    bob=[1,1,0,0]*2; hdy=[0,1,0,0]*2
    for k in range(8):
        b=bob[k]; s=[1,1,0,-1,-1,-1,0,1][k]; g=(8+(k in(3,4,5)),-10+b)
        C('walk%d'%k,capelet([0,1,2,1,0,1,2,1][k],b),leg(k+4,FP,1),leg(k,NP,-2),bw(g,[16,13,10,10,13,16,19,19][k]),T.mv(0,b),arm_((3,-13+b),(5,-11+b),g),
          H.mv(0,b+hdy[k]),arm_((-4,-13+b),(-5-(s>0),-10+b),(-4-2*s,-8+b-(s!=0))))
    def pose(n,bx,b,nf,ff,g,ba,hand,ar=None,head=H,hd=(0,0),lean=0,pull=0,sw=0,string=True,el=None,bend=(-1,1),fe=None):
        S1,S2=(-4+bx+lean,-13+b),(3+bx+lean,-13+b); st,wd=bow(g,ba,pull,hand if string else None)
        el=el or ((S1[0]+hand[0])//2-3,(S1[1]+hand[1])//2+1)
        C(n,capelet(sw,b,bx),stand((1+bx,-7+b),(ff[0],-3+ff[1]),FP,bend=bend[1]),stand((-2+bx,-7+b),(nf[0],-3+nf[1]),NP,bend=bend[0]),shear(T,lean,-16,-6).mv(bx,b),head.mv(bx+lean+hd[0],b+hd[1]),
          st,wd,arrow(*ar) if ar else None,arm_(S2,fe or ((S2[0]+g[0])//2,(S2[1]+g[1])//2),g),arm_(S1,el,hand))
    pose('atk0a',0,0,(-4,0),(3,0),(8,-10),-20,(3,-11),((3,-11),-22,14),sw=1)
    pose('atk0b',0,0,(-4,0),(4,0),(9,-14),-4,(3,-15),((3,-15),0,15),pull=1,sw=1,el=(-3,-13))
    pose('atk0',-1,1,(-5,0),(4,0),(9,-12),2,(-4,-13),((-4,-13),2,17),H1,pull=3,lean=-1,sw=0,el=(-9,-14),hd=(1,-1))
    pose('atk1',0,0,(-5,0),(5,0),(10,-13),-2,(-8,-15),((7,-13),0,17),H1,pull=0,string=False,lean=0,sw=2,el=(-8,-13),hd=(1,0))
    pose('atk1b',1,1,(-5,0),(5,0),(10,-13),-14,(-8,-13),None,H1,pull=0,string=False,lean=1,sw=3,el=(-8,-12))
    pose('atk2',0,1,(-5,0),(4,0),(9,-11),-24,(-6,-9),None,H,string=False,sw=1,el=(-7,-11),hd=(0,1))
    pose('atk2b',0,0,(-4,0),(3,0),(8,-11),6,(-6,-9),None,H,string=False,sw=0,el=(-6,-11))
    SH=H.swap({A0[k]:AR['a'] for k in ((-2,-19),(-1,-19),(0,-19),(1,-19)) if k in A0 and False}|{AR['g']:AR['a']})
    ey={k:AR['a'] for k in H if k[1]==-18 and H[k][0]>110 and H[k][1]<75}
    C('hurt',capelet(-3,0,-2),stand((0,-7),(5,-4),FP),stand((-3,-7),(-4,-3),NP),shear(T,-2,-16,-6).mv(-2,0),(H+L(ey)).mv(-5,0),bw((7,-16),-30),arm_((0,-13),(3,-13),(7,-16)),arm_((-8,-13),(-10,-11),(-12,-13)))
    save_realm('s_archer',cuts,{'idle':[('idle0',.55),('idle1',.12),('idle2',.5),('idle3',.12)],'walk':[('walk%d'%k,.09) for k in range(8)],
        'wind':[('atk0a',.12),('atk0b',.12),('atk0',.4)],'swing':[('atk1',.09),('atk1b',.15)],'rec':[('atk2',.25),('atk2b',.25)],'hurt':[('hurt',.25)]})
    return cuts

# ── 방패병 ─────────────────────────────────────
SH_=P('a=2b2429 b=51232a c=3f373c d=68373a e=4d4c50 f=8f3533 g=874d49 h=616263 i=757473 j=aa6779 k=8c8787 l=a3a1a3 m=ccbdce n=dbd3dc o=f1ebf0')
SHL={'T':SH_['e'],'K':SH_['k'],'S':SH_['h'],'B':SH_['c'],'b':SH_['i']}
def s_shield():
    # 원래 서 있는 그림을 좌우로 뒤집는다: 방패가 늘 앞(오른쪽)에 와서 걷기 · 공격과 손이 바뀌지 않는다
    I=pic('r','s_shield','idle0',11).flip(); A0=pic('r','s_shield','atk0',14); A1=pic('r','s_shield','atk1',18)
    q=lambda x:11-x        # 뒤집은 그림에서 칸 번호 → x
    HF=I.keep(lambda x,y:-6<=x<=6 and y<=-16); 
    H=box(A0,14,27,8,0,18,9)+box(A0,14,27,10,10,16,12)+art(['#'],SH_,3,-17); H1=box(A1,18,27,12,0,22,9)+box(A1,18,27,16,10,20,12)+art(['#'],SH_,-3,-17)+art(['#'],SH_,-3,-16)
    shield=box(A0,14,27,16,10,23,24).drop(lambda x,y:(x+14,y+27) in((16,10),(16,22),(16,23),(17,24),(16,24),(18,24),(17,23))); shield=L({k:c for k,c in shield.items() if c!=INK}).ol()
    T=art(["..#bbddba#..",".#ckhffbhh#.","#aieccikhie#","#ehcaeheeha#",".#ceheeheh#.",".#aeeceece#.","..#bbffbb#..",".#cebffbec#.",".#hehfgheh#.",".#eccffccie#","..#c#fg#ic#."],SH_,-6,-15)
    NP,FP=SHL,far(SHL,.35); cuts=[]; C=lambda n,*ls:cuts.append((n,tidy(comp(*ls)))); CP=(SH_['b'],SH_['d'],SH_['f'])
    def arm_(s,e,h): return arm(s,e,h,SH_['h'],SH_['e'],SH_['k'])
    def sword(g,ang): return blade(g,ang,11,SH_['n'],SH_['l'],SH_['i'],SH_['d'],guard=SH_['g'])
    def cape(sw,b=0,bx=0,ln=0): return cloth(-13+b,-3+b-ln,-5+bx,1+bx,-8-sw+bx,-1+bx,CP,[(0.2,2),(0.45,0),(0.7,2)],(1,0,2,0,1,0),1.4)
    legs=I.keep(lambda x,y:y>=-3)
    for n,(b,h) in {'idle0':(0,0),'idle1':(0,1),'idle2':(1,1),'idle3':(1,0)}.items():
        up=I.keep(lambda x,y:-15<=y<-3); hd=HF
        C(n,legs,art(['#bab#','#bab#'],SH_,-2,-16),SINK(up,-5,b) if b else up,hd.mv(0,h))
    bob=[1,1,0,0]*2; hdy=[0,1,0,0]*2
    for k in range(8):
        b=bob[k]; s=[1,1,0,-1,-1,-1,0,1][k]; g=(-7-(s>0),-8+b)
        C('walk%d'%k,cape([0,1,2,1,0,1,2,1][k],b),leg(k+4,FP,1),leg(k,NP,-3),T.mv(0,b),H.mv(0,b+hdy[k]),sword(g,[216,214,208,202,198,202,208,214][k]),arm_((-5,-13+b),(-7,-10+b),g),shield.mv(2,-2+b-(k in(2,6))+(k in(1,5))))
    def pose(n,bx,b,nf,ff,g,ang,shd,head=H,hd=(0,0),lean=0,sw=0,ln=0,el=None,arc=None,front=False,bend=(-1,1)):
        S1=(-5+bx+lean,-13+b); el=el or ((S1[0]+g[0])//2-1,(S1[1]+g[1])//2)
        w=sword(g,ang); body=[shear(T,lean,-15,-5).mv(bx,b)]
        C(n,cape(sw,b,bx,ln),stand((2+bx,-7+b),(ff[0],-3+ff[1]),FP,bend=bend[1]),stand((-3+bx,-7+b),(nf[0],-3+nf[1]),NP,bend=bend[0]),
          None if front else w,*body,shield.mv(*shd) if front else None,head.mv(bx+lean+hd[0],b+hd[1]),arc,w if front else None,arm_(S1,el,g),None if front else shield.mv(*shd))
    slash=(SH_['o'],SH_['n'],SH_['l'],SH_['k'])
    pose('atk0a',-1,0,(-5,0),(4,0),(-9,-13),118,(1,0),sw=0)
    pose('atk0b',-1,1,(-6,0),(4,0),(-10,-18),108,(2,0),hd=(1,0),sw=1,el=(-10,-15))
    pose('atk0',-3,2,(-8,0),(3,0),(-11,-19),142,(2,1),H1,hd=(1,0),lean=-1,sw=2,el=(-12,-15))
    pose('atk1a',1,1,(-6,0),(6,-1),(-2,-23),52,(1,0),H1,hd=(1,1),lean=1,sw=3,ln=1,el=(-6,-20),front=True)
    pose('atk1',4,2,(-5,0),(10,0),(10,-10),-10,(-3,2),H1,hd=(1,0),lean=2,sw=4,ln=2,el=(3,-10),arc=smear(3,-11,14,19,100,-6,slash),front=True)
    pose('atk1b',4,3,(-5,0),(10,0),(9,-7),-42,(-1,3),H1,hd=(1,1),lean=2,sw=2,ln=1,el=(4,-10),front=True)
    pose('atk2',2,2,(-5,0),(8,0),(2,-7),-60,(1,2),H,hd=(1,1),lean=1,sw=1,front=True)
    pose('atk2b',0,1,(-5,0),(5,0),(-7,-8),236,(2,1),H,hd=(0,0),sw=0)
    ey={k:SH_['a'] for k,c in H.items() if k[1]==-18 and c[0]>c[1]*1.6}
    C('hurt',cape(-2,0,-2),stand((1,-7),(5,-4),FP),stand((-4,-7),(-5,-3),NP),sword((-13,-10),160),shear(T,-2,-15,-5).mv(-2,0),(H+L(ey)).mv(-5,0),arm_((-9,-13),(-11,-11),(-13,-10)),shield.mv(2,-2))
    save_realm('s_shield',cuts,{'idle':[('idle0',.6),('idle1',.12),('idle2',.6),('idle3',.12)],'walk':[('walk%d'%k,.112) for k in range(8)],
        'wind':[('atk0a',.1),('atk0b',.12),('atk0',.4)],'swing':[('atk1a',.05),('atk1',.09),('atk1b',.1)],'rec':[('atk2',.25),('atk2b',.3)],'hurt':[('hurt',.25)]})
    return cuts

# ── 주술사 ─────────────────────────────────────
SM=P('a=2e2231 b=3c2e43 c=543336 d=503b55 e=59435f f=775160 g=885c78 h=bf626c i=9b789d j=c9898c k=be9abd l=d0bed2 m=e791f6 n=f5bafc o=fbe9fa s=4a2e2c t=6e4640')
# 지팡이 머리(뿔 고리와 보석): 위 · 비스듬 · 오른쪽. o = 자루가 이어지는 자리
STAFF={90:((2,5),[".#..#.","#f##f#","#g..g#","#fxxf#",".#ff#.","..tt.."]),45:((0,5),["..##..",".#gg#.","#fxxg#",".#xx#.",".tf##.","t##..."]),0:((0,2),[".###..",".#fg#.","tfx.##","tfx.##",".#fg#.",".###.."])}
STAFF={90:((2,5),["f..f","g..g","fxxf",".ff.",".t.."]),45:((0,4),[".gg..","f..g.","fxx.g","tfxf.","t.f.."]),0:((0,1),[".fg.","tx..","tx..",".fg."])}
FAM=[["#....#","de..ed","dee#ee",".dhbh.","..bb..","..b..."],["......","......","eedbee","ddhbhd","d.bb.d","..b..."],["......",".dbbd.","edhbhe","eebbee","d....d","......"]]   # 어깨 위를 나는 검은 날짐승: 날개 위 · 가운데 · 아래
def s_shaman():
    I=pic('r','s_shaman','idle0',10); A0=pic('r','s_shaman','atk0',13); A1=pic('r','s_shaman','atk1',11)
    HF=box(I,10,26,5,0,15,11); H=box(A1,11,28,5,1,15,12).drop(lambda x,y:x<-5 or y>=-16 and x<-4)
    BD=box(I,10,26,5,11,16,25)
    cuts=[]; C=lambda n,*ls:cuts.append((n,tidy(comp(*ls)))); RB=(SM['b'],SM['d'],SM['e']); IN=(SM['a'],SM['b'],SM['d'])
    BT={'T':SM['a'],'K':SM['b'],'S':SM['a'],'B':SM['c'],'b':SM['f']}
    def arm_(s,e,h): return arm(s,e,h,SM['e'],SM['d'],SM['l'],2)
    def staff(g,ang,front,gem=0):
        """지팡이: 손 g에서 머리 쪽으로 front칸. 길이는 늘 같다(자루 19칸 + 머리). gem 0 꺼짐 · 1 켜짐 · 2 눈부심"""
        c,s=math.cos(math.radians(ang)),-math.sin(math.radians(ang)); m=max(abs(c),abs(s)); L_=19
        tp=(g[0]+c*front,g[1]+s*front); bt=(g[0]-c*(L_-front),g[1]-s*(L_-front)); r=L()
        for p in line(bt,tp): r[p]=SM['t']
        k=min(STAFF,key=lambda q:abs(q-ang)); (ox,oy),rows=STAFF[k]; pal=dict(SM); pal['x']=[SM['g'],SM['m'],SM['o']][gem]
        if gem: pal['g']=SM['m'] if gem==2 else SM['i']
        e=line(bt,tp)[-1]; hd=art(rows,pal,e[0]-ox,e[1]-oy+(0 if k else 0)-(0 if k==0 else 1)+(1 if k==45 else 0))
        return (r+hd).ol()
    def fam(x,y,k): return art(FAM[k%3],SM,x,y).ol()
    def robe(b=0,bx=0,l=(0,0),sw=0,hem=(0,1,0,1,0,1,0),bow=0): # 로브 자락: l = 왼 · 오른 아랫단이 벌어진 칸, sw = 쏠림
        return cloth(-12+b,-3,-4+bx,3+bx,-6-l[0]+sw+bx,5+l[1]+sw+bx,RB,[(0.18,2),(0.4,0),(0.62,2),(0.82,0)],hem,1.3,bow=bow)
    top=art(["..#bbbb#...",".#deaaed#..","#eedbbdee#.","#ebddddbe#.",".#bfaafb#..",".#ccffcc#.."],SM,-5,-16)
    for n,(b,h,f,gm,hs) in {'idle0':(0,0,0,0,0),'idle1':(0,1,1,0,1),'idle2':(1,1,2,1,2),'idle3':(1,0,1,0,1)}.items():
        g=(-6,-11); C(n,fam(7,-15-[0,1,1,0][hs],f),art(['aaaa','aaaa'],SM,-2,-15),SINK(BD.drop(lambda x,y:x<-4 and y>-10),-5,b) if b else BD.drop(lambda x,y:x<-4 and y>-10),HF.drop(lambda x,y:x<-4 and y>=-19).mv(0,h),staff(g,92,8,gm),arm_((-4,-13+b),(-5,-11+b),g))
    bob=[1,1,0,0]*2; hdy=[0,1,0,0]*2
    for k in range(8):
        b=bob[k]; s=[1,1,0,-1,-1,-1,0,1][k]; g=(-6-(s<0),-11+b)
        lf=[(1,1),(0,2),(0,1),(1,0),(2,1),(2,0),(1,0),(0,1)][k]; sw=[0,-1,-1,0,0,-1,-1,0][k]
        C('walk%d'%k,fam(7,-16+[0,1,1,0,-1,-1,0,0][k],[0,1,2,1,0,1,2,1][k]),leg(k+4,far(BT,.2),1),leg(k,BT,-2),robe(b,0,lf,sw,[(0,1,0,1,0,1,0),(1,0,1,0,1,0,1),(0,1,1,0,0,1,0),(1,0,0,1,1,0,1)][k%4]),top.mv(0,b),
          arm_((3,-13+b),(4,-11+b),(4+s,-9+b)),H.mv(0,b+hdy[k]),staff(g,98+[0,-3,-3,0,3,3,0,0][k],10,0),arm_((-4,-13+b),(-6,-11+b),g))
    def pose(n,bx,b,g,ang,front,gm,fm,head=H,hd=(0,0),lean=0,l=(1,1),sw=0,far_=None,el=None,two=None,feet=((-4,0),(3,0)),behind=False,hem=(0,1,0,1,0,1,0),fx=None):
        S1,S2=(-4+bx+lean,-13+b),(3+bx+lean,-13+b); st=staff(g,ang,front,gm); q=far_ or (5+bx,-9+b)
        C(n,fam(*fm),stand((1+bx,-7+b),(feet[1][0],-3),far(BT,.2)),stand((-2+bx,-7+b),(feet[0][0],-3),BT),robe(b,bx,l,sw,hem),shear(top,lean,-16,-8).mv(bx,b),
          st if behind else None,head.mv(bx+lean+hd[0],b+hd[1]),None if behind else st,arm_(S2,((S2[0]+q[0]+1)//2,max(S2[1],q[1])),q),arm_(S1,el or ((S1[0]+g[0])//2-1,(S1[1]+g[1])//2+1),g),fx)
    glow=lambda x,y,k:art([[".m.","mnm",".m."],["..m..",".n.n.","m.o.m",".n.n.","..m.."]][k],SM,x,y)
    pose('atk0a',0,0,(-7,-13),100,9,1,(8,-17,0),sw=0,el=(-7,-11))
    pose('atk0b',-1,0,(-8,-16),96,9,1,(8,-20,1),hd=(0,0),l=(2,2),el=(-8,-13),far_=(6,-13))
    pose('atk0',-2,1,(-8,-19),84,9,2,(8,-22,0),hd=(-1,-1),lean=-1,l=(3,3),sw=0,far_=(5,-16),el=(-10,-15),feet=((-6,0),(3,0)),hem=(1,0,1,0,0,1,0),behind=True)
    pose('atk1a',1,1,(0,-18),48,10,2,(12,-22,1),hd=(1,1),lean=1,l=(3,0),sw=-1,far_=(4,-14),el=(-3,-15),feet=((-5,0),(5,0)),behind=True)
    pose('atk1',3,1,(8,-13),0,8,2,(13,-26,0),hd=(1,1),lean=2,l=(4,0),sw=-2,far_=(12,-13),el=(3,-11),feet=((-5,0),(9,0)),hem=(1,0,1,0,1,0,0),fx=L())
    pose('atk1b',3,2,(8,-11),-4,8,1,(13,-27,1),hd=(1,1),lean=2,l=(3,1),sw=-1,far_=(12,-11),el=(3,-9),feet=((-5,0),(9,0)))
    pose('atk2',1,1,(3,-11),62,8,0,(11,-23,2),hd=(0,1),lean=0,l=(1,2),sw=1,far_=(6,-13),el=(-2,-10),feet=((-4,0),(6,0)))
    pose('atk2b',0,0,(-6,-11),98,9,0,(7,-17,1),l=(1,1))
    ey={k:SM['a'] for k,c in H.items() if k[1]==-19 and c[0]>c[1]*1.5 and c[0]>90}
    C('hurt',fam(8,-21,0),stand((0,-7),(4,-4),far(BT,.2)),stand((-3,-7),(-4,-3),BT),robe(0,-1,(1,3),1,(0,1,0,1,0,1,1)),shear(top,-2,-16,-8).mv(-2,0),(H+L(ey)).mv(-5,0),staff((-9,-12),118,9,0),arm_((0,-13),(3,-13),(6,-15)),arm_((-8,-13),(-10,-11),(-9,-12)))
    save_realm('s_shaman',cuts,{'idle':[('idle0',.45),('idle1',.3),('idle2',.45),('idle3',.3)],'walk':[('walk%d'%k,.09) for k in range(8)],
        'wind':[('atk0a',.1),('atk0b',.12),('atk0',.4)],'swing':[('atk1a',.05),('atk1',.09),('atk1b',.1)],'rec':[('atk2',.25),('atk2b',.3)],'hurt':[('hurt',.25)]})
    return cuts
