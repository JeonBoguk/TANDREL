"""마계 짐승 다섯. 몸통과 머리는 원래 그림에서 떼고, 다리 · 꼬리 · 날개는 컷마다 관절 자리를 정해 찍는다"""
from monsters_rig import *
P=lambda s:{k:hx(v) for k,v in (q.split('=') for q in s.split())}|{'#':INKB}
def over(body,leg,soft,ink=INKB):
    """다리를 몸 위에 얹는다. 몸과 겹치는 자리의 테두리는 짙은 살빛(soft)으로 눌러 한 덩어리로 보이게"""
    r=L(body)
    for (x,y) in leg:
        for k in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
            if k in leg: continue
            if k not in body: r[k]=ink
            elif body[k]!=ink and k[1]>=y and k[0]!=x-1: r[k]=soft
    r.update(leg); return r
def warp(l,f):
    """세로줄마다 dy = f(x)만큼 (등이 휘는 정도)"""
    return L({(x,y+f(x)):c for (x,y),c in l.items()})
# ── 마랑 ───────────────────────────────────────
WF=P('a=080413 b=100c1c c=1d1a29 d=242430 e=2c2a37 f=34333e g=3c3c45 h=453a46 i=49474f j=565461 k=605e65 l=6c6567 r=8e2f3a t=c9c0c4')
NEAR=dict(lit=WF['k'],mid=WF['j'],dk=WF['g']); NLOW=dict(lit=WF['j'],mid=WF['i'],dk=WF['f'])
FAR=dict(lit=WF['e'],mid=WF['c'],dk=WF['b']); FLOW=dict(lit=WF['e'],mid=WF['d'],dk=WF['c'])
def paw(p,near,up=0,dirx=1):
    """발: 발목 아래 세 칸, 발가락이 앞으로"""
    x,y=R(p[0]),R(p[1]); a,b=(WF['j'],WF['i']) if near else (WF['e'],WF['d'])
    r=L({(x,y):a,(x+dirx,y):b,(x+2*dirx,y):a})
    if up: r=L({(x,y):a,(x+dirx,y):b,(x+dirx,y+1):b})
    return r
def hind(k,p,near,up=0,w=(4,2)):
    """뒷다리: 무릎 k → 비절(뒤로 꺾임) → 발 p(발목, 땅에 닿으면 y = -2)"""
    U,D=(NEAR,NLOW) if near else (FAR,FLOW); h=ik3(k,(p[0],p[1]-1),6.2,7.2,1); r=L()
    taper(k,h,w[0],w[1],r=r,**U); taper(h,(p[0],p[1]-1),2,1,r=r,**D); r.update(paw(p,near,up)); return r
def fore(e,p,near,up=0,w=(3,2),bend=-1):
    """앞다리: 팔꿈치 e → 손목(앞으로 접힘) → 발 p"""
    U,D=(NEAR,NLOW) if near else (FAR,FLOW); m=ik3(e,(p[0],p[1]-1),5.6,6.0,bend); r=L()
    taper(e,m,w[0],w[1],r=r,**U); taper(m,(p[0],p[1]-1),2,1,r=r,**D); r.update(paw(p,near,up)); return r
def free(pts,ws,pw,near):
    """공중에 뜬 다리: 관절 자리를 그대로 준다. pw = 발끝이 가리키는 쪽"""
    U,D=(NEAR,NLOW) if near else (FAR,FLOW); r=L()
    for i,(a,b) in enumerate(zip(pts,pts[1:])): taper(a,b,ws[i],ws[i+1],r=r,**(U if i==0 else D))
    x,y=R(pts[-1][0]),R(pts[-1][1]); a,b=(WF['j'],WF['i']) if near else (WF['e'],WF['d']); r[(x,y)]=a; r[(x+pw[0],y+pw[1])]=b; r[(x+pw[0]*2,y+pw[1])]=a; r[(x+pw[0],y+pw[1]+1)]=b
    return r
def thigh(hip,k,near,w=(8,5)):
    r=L(); taper(hip,k,w[0],w[1],r=r,**(NEAR if near else FAR)); return r
def tail(pts,w=(3,3,2,1)):
    r=L()
    for i,(a,b) in enumerate(zip(pts,pts[1:])): taper(a,b,w[i],w[i+1],WF['j'],WF['i'],WF['e'],r=r)
    return r
GAIT=[(6,0),(3,0),(0,0),(-3,0),(-6,0),(-5,2),(0,4),(5,2)]
WHEAD=["..#.....#..",".#i#...#i#.",".#fi###if#.","#ggjkjkjgg#","#gjjjkjjjg#","#jaajkjaaj#",".#jtijitj#.","..#jjkjj#..","..#gikig#..","...#aba#...","...#iai#...","....###...."]   # 고개를 돌려 이쪽을 보는 얼굴
def b_wolf():
    B0=pic('b','b_wolf',0,24); B1=pic('b','b_wolf',1,24); B2=pic('b','b_wolf',2,24); B3=pic('b','b_wolf',3,24)
    g=lambda l,h,f:l.keep(lambda x,y:f(x+24,y+h))
    hd=lambda x,y:x>=34 and y<=11
    head0=g(B0,32,hd)
    body0=g(B0,32,lambda x,y:not hd(x,y) and x<=35 and (x>=9 and y<=16 or 19<x<34 and y<=19) and not (x<=9 and y>12))
    head3=g(B3,31,lambda x,y:x>=33 and y<=14 and not(x<35 and y>10)); body3=g(B3,31,lambda x,y:(x<33 or y<=10) and x>=10 and y<=17 and not hd(x,y) and not(x<11 and y>12))
    cuts=[]
    def add(l,up=0): cuts.append((tidy(l,INKB),up)); return len(cuts)-1
    def W(ry=0,fy=0,hy=0,nh=(0,0),nf=(0,0),fh=(0,0),ff=(0,0),T=None,head=head0,hx_=0,body=body0,k=0):
        """몸(엉덩이 ry · 어깨 fy) + 머리 + 네 발(선 자리에서 민 칸, 뜬 칸)"""
        bd=warp(body,lambda x:ry if x<-6 else fy if x>3 else R(ry+(fy-ry)*(x+6)/9)); low=lambda q:-2-q[1]
        def H(q,near):
            o=0 if near else 4; s=max(-3,min(3,q[0]*0.45)); kn=(-11+s+o*.75,-12+ry-(1 if q[1]>2 else 0)); return thigh((-13+o*.75,-18+ry),kn,near)+hind(kn,(-15+q[0]+o,low(q)),near,q[1]>0)
        def F(q,near):
            o=0 if near else 4; s=max(-2,min(2,q[0]*0.3)); return fore((2+s+o,-14+fy),(2+q[0]+o,low(q)),near,q[1]>0)
        T=T or [(-15,-20),(-18,-16),(-20,-12),(-22,-9)]
        l=comp(H(fh,False).ol(INKB),F(ff,False).ol(INKB),tail([(x,y+ry) for x,y in T]).ol(INKB))+closed(bd,INKB)
        l=over(l,H(nh,True),WF['e']); l=over(l,F(nf,True),WF['e'])
        return l+head.mv(hx_,hy)
    add(B0)
    # 숨: 가슴이 내려앉고 머리가 한 박자 늦게 따라간다
    sink=lambda l,cut,d:L({(x,y+(d if y<cut else 0)):c for (x,y),c in l.items() if not(y>=cut and y<cut+d)})
    legs0=lambda d:sink(B0.drop(lambda x,y:hd(x+24,y+32)),-14,d)
    i1=add(legs0(0)+head0.mv(0,1)); i2=add(legs0(1)+head0.mv(0,1)); i3=add(legs0(1)+head0.mv(0,2) if False else legs0(1)+head0)
    walk=[]
    for k in range(8):
        nh,nf,fh,ff=[GAIT[(k-o)%8] for o in (0,2,4,6)]; s=[0,1,2,1,0,-1,-1,0][k]
        walk.append(add(W([1,1,0,0]*2 and [1,1,0,0,1,1,0,0][k],[0,0,1,1,0,0,1,1][k],[1,0,0,1,1,0,0,1][k],nh,nf,fh,ff,[(-15,-20),(-18,-16),(-20-(s>0),-12),(-22-(s>1)+(s<0),-9-max(0,s))])))
    # 두리번: 고개를 들고, 이쪽을 돌아본다
    look=art(WHEAD,WF,8,-32); nb=B0.drop(lambda x,y:hd(x+24,y+32))
    neck=art(["###","gj#","jg#","ge#","gd#","d#."],WF,10,-26)
    l1=add(nb+head0.mv(0,-1)+L({(k[0],-21):c for k,c in head0.items() if k[1]==-21})); l2=add(nb+neck+look); l3=add(nb+neck+look.mv(0,1))
    # 으르렁 · 예고: 앞가슴을 낮추고 등털을 세운다
    low1=add(W(1,3,4,(-1,0),(1,0),(0,0),(4,0),[(-15,-20),(-19,-17),(-22,-14),(-24,-14)]))
    c0=B2; jaw=g(B2,32,lambda x,y:x>=31 and y>=9)
    snarl=add(c0); snarl2=add(L({(x-(1 if y<-9 else 0),y+(0)):c for (x,y),c in c0.items()}))
    back=add(L({(x-(2 if y<-12 else 1 if y<-7 else 0),y+(1 if y<-8 else 0)):c for (x,y),c in sorted(c0.items(),key=lambda q:q[0][1])}))
    # 덮치기: 박차고 → 뻗어 날고 → 앞발로 내려찍고 → 주저앉아 버틴다
    trunk3=g(B3,31,lambda x,y:x>=11 and y<=16 and not(x>=34 and y>14)).drop(lambda x,y:x+24>=25 and y+31>=17)
    body3=g(B3,31,lambda x,y:(x>=11 and y<=15) or (12<=x<=34 and y<=17))
    body3=body3.drop(lambda x,y:x+24>=34 and y+31>=16)
    s0=add(B3)
    def air(dy,nh,fh,nf,ff,T,body=body3,extra=None):
        l=comp(free(*fh,False).ol(INKB),free(*ff,False).ol(INKB),tail(T,(2,4,3,1)).ol(INKB))+closed(body,INKB); l=over(l,free(*nh,True),WF['e']); l=over(l,free(*nf,True),WF['e'])
        return l
    s1=add(air(0,([(-9,-17),(-15,-13),(-21,-13),(-26,-10)],(6,4,2,1),(-1,1)),([(-7,-15),(-13,-11),(-18,-10),(-22,-7)],(5,3,2,1),(-1,1)),
        ([(4,-14),(10,-12),(17,-12),(21,-11)],(5,3,2,2),(1,1)),([(9,-15),(15,-15),(21,-15),(24,-14)],(4,3,2,2),(1,1)),[(-12,-19),(-19,-19),(-25,-22),(-29,-23)]).mv(0,1),6)
    s2=add(air(0,([(-9,-17),(-12,-10),(-18,-9),(-20,-5)],(6,4,2,1),(1,1)),([(-6,-15),(-8,-9),(-14,-7),(-16,-4)],(5,3,2,1),(1,1)),
        ([(4,-14),(9,-10),(15,-7),(18,-4)],(5,3,2,2),(1,1)),([(9,-15),(15,-12),(20,-9),(23,-6)],(4,3,2,2),(1,1)),[(-12,-19),(-19,-21),(-24,-25),(-26,-28)]),3)
    s3=add(W(-1,4,5,(4,3),(6,0),(6,2),(6,0),[(-15,-20),(-20,-23),(-23,-27),(-24,-30)],hx_=1))
    s4=add(W(2,4,5,(3,0),(5,0),(2,0),(5,0),[(-15,-20),(-20,-19),(-23,-16),(-26,-16)],hx_=1))
    up1=add(W(1,2,2,(1,0),(3,0),(1,0),(3,0),[(-15,-20),(-19,-17),(-21,-13),(-23,-11)]))
    # 달리기
    B=W; run=[add(l,u) for l,u in (
        (W(0,0,0,(-9,2),(9,2),(-7,3),(8,4),[(-15,-20),(-20,-20),(-24,-19),(-28,-20)],hx_=1),3),
        (W(-1,2,2,(-6,5),(5,0),(-3,6),(9,1),[(-15,-20),(-20,-21),(-24,-21),(-27,-23)],hx_=1),0),
        (W(-1,1,1,(2,5),(-3,0),(4,4),(1,0),[(-15,-20),(-19,-22),(-23,-23),(-26,-25)]),0),
        (W(0,-1,-1,(9,3),(-7,3),(11,2),(-5,2),[(-15,-20),(-19,-20),(-23,-19),(-26,-19)]),2),
        (W(2,-1,-2,(6,0),(-2,5),(10,0),(1,5),[(-15,-20),(-19,-17),(-22,-15),(-25,-15)]),0),
        (W(1,-1,-2,(-3,0),(6,5),(1,0),(8,5),[(-15,-20),(-19,-17),(-23,-17),(-27,-17)]),0))]
    # 맞음: 고개가 젖혀지고 앞발이 들린다
    hurt=add(W(3,0,-2,(2,0),(5,5),(3,0),(3,3),[(-15,-20),(-17,-15),(-18,-10),(-17,-6)],hx_=-2))
    return cuts,{'idle':[0,i1,i2,i3],'walk':walk,'run':run,'look':[l1,l2,l2,l3,l2,l1],'threat':[low1,snarl,snarl2,snarl,snarl2,low1],'wind':[low1,snarl,back,snarl2],'strike':[s0,s1,s2,s3,s4],'settle':[up1,i2],'hurt':[hurt]}
# ── 멧돼지 ─────────────────────────────────────
BO=P('a=090412 b=110d1a c=1f1320 d=1c1c23 e=241c24 f=2c1f26 l=342424 n=342434 o=40242e p=343033 q=432f31 r=533c3b s=5c4440 t=7b5e52 w=c9b49a')
BN=(BO['s'],BO['r'],BO['q']); BL=(BO['r'],BO['q'],BO['f']); BF=(BO['p'],BO['e'],BO['c']); BFL=(BO['e'],BO['c'],BO['b'])
def hoof(p,near,up=0,f=1):
    x,y=R(p[0]),R(p[1]); a,b=(BO['p'],BO['b']) if near else (BO['d'],BO['a'])
    return L({(x,y):b,(x+f,y):a,(x+2*f,y):b}) if not up else L({(x,y):b,(x+f,y):a,(x+f,y+1):b})
def bleg(j,m,p,near,up=0,w=(5,3)):
    """멧돼지 다리: 위 마디 j → m, 아래 마디 m → 발목 p"""
    r=L(); taper(j,m,w[0],w[1],*(BN if near else BF),r=r); taper(m,(p[0]+.5,p[1]-1),2 if near else 2,2,*(BL if near else BFL),r=r); r.update(hoof(p,near,up)); return r
GB=[(5,0),(3,0),(0,0),(-3,0),(-5,0),(-5,2),(0,3),(4,2)]
def b_boar():
    B0=pic('b','b_boar',0,22); g=lambda l,f:l.keep(lambda x,y:f(x+22,y+34))
    hd=lambda x,y:x>=30 and 5<=y<=22 and not(x<33 and y<9) and not(x<32 and y>20)
    head=g(B0,hd); body=g(B0,lambda x,y:not hd(x,y) and y<=23 and x>=5 and not(x<=5 and y>=18) and x<=33)
    tl=lambda p:path(p,[BO['f']]*len(p)).ol(INKB) if False else comp(*[L({q:BO['l'] for q in line(a,b)}) for a,b in zip(p,p[1:])]).ol(INKB)
    cuts=[]
    def add(l,up=0): cuts.append((tidy(l,INKB),up)); return len(cuts)-1
    T0=[(-18,-16),(-20,-13),(-21,-11)]
    def W(ry=0,fy=0,h=(0,0),nh=(0,0),nf=(0,0),fh=(0,0),ff=(0,0),T=T0,bx=0,hp=None):
        """엉덩이 ry · 어깨 fy, 머리 h, 네 발(민 칸, 뜬 칸)"""
        bd=warp(body,lambda x:ry if x<-9 else fy if x>1 else R(ry+(fy-ry)*(x+9)/10)); low=lambda q:-2-q[1]
        def H(q,n):
            o=0 if n else 6; j=(-14+o,-14+ry); p=(-16+q[0]+o,low(q)); return bleg(j,ik3(j,(p[0]+.5,p[1]-1),6,6.4,1),p,n,q[1]>0,(6,3) if n else (4,2))
        def F(q,n):
            o=0 if n else 6; j=(0+o,-13+fy); p=(0+q[0]+o,low(q)); return bleg(j,ik3(j,(p[0]+.5,p[1]-1),6,6,-1),p,n,q[1]>0,(5,3) if n else (4,2))
        l=comp(H(fh,False).ol(INKB),F(ff,False).ol(INKB),tl([(x,y+ry) for x,y in T]))+closed(bd,INKB)
        l=over(l,H(nh,True),BO['q']); l=over(l,F(nf,True),BO['q']); hh=(hp or head).mv(*h)
        if h[1]>2: l=l+closed(nape.mv(h[0]//2,h[1]//2+fy//2),INKB)      # 숙인 목덜미가 끊기지 않게
        return l+closed(hh,INKB) if h[1]>2 or h[0]>0 else l+hh
    nape=g(B0,lambda x,y:27<=x<=34 and 3<=y<=14)
    add(B0)
    sink=lambda l,cut,d:L({(x,y+(d if y<cut else 0)):c for (x,y),c in l.items() if not(y>=cut and y<cut+d)})
    bl=B0.drop(lambda x,y:hd(x+22,y+34)); fill=g(B0,lambda x,y:26<=x<=30 and 9<=y<=20).mv(2,0)
    ear=lambda l,d:l if not d else l.drop(lambda x,y:x>=14 and y<=-28)+art(['##','r#','q#'],BO,13,-29)
    i1=add(fill+bl+head.mv(0,1)); i2=add(sink(bl,-12,1)+head.mv(0,1)); i3=add(sink(bl,-12,1)+head)
    walk=[]
    for k in range(8):
        nh,nf,fh,ff=[GB[(k-o)%8] for o in (0,2,4,6)]; s=[0,1,1,0,0,-1,-1,0][k]
        walk.append(add(W([1,1,0,0,1,1,0,0][k],[0,0,1,1,0,0,1,1][k],(0,[1,0,0,1,1,0,0,1][k]),nh,nf,fh,ff,[(-18,-16),(-20,-13),(-21-s,-11)])))
    # 땅을 훑어 냄새 맡기
    l1=add(W(0,1,(0,3),(0,0),(0,0),(0,0),(1,0))); l2=add(W(0,2,(1,6),(0,0),(1,0),(0,0),(2,0))); l3=add(W(0,2,(2,5),(0,0),(1,0),(0,0),(2,0))); 
    # 위협: 엄니를 낮췄다 쳐든다
    t1=add(W(0,2,(0,4),(-1,0),(1,0),(0,0),(3,0),[(-18,-17),(-21,-17),(-23,-19)])); t2=add(W(1,0,(1,-2),(-1,0),(1,0),(0,0),(3,0),[(-18,-17),(-21,-18),(-22,-21)])); t3=add(W(0,1,(1,1),(-1,0),(1,0),(0,0),(3,0),[(-18,-17),(-21,-17),(-23,-19)]))
    # 예고: 고개를 박고 앞발로 땅을 긁는다
    TW=[(-18,-17),(-21,-19),(-22,-22)]
    w1=add(W(-1,2,(0,4),(-1,0),(1,0),(1,0),(3,0),TW)); w2=add(W(-1,2,(0,5),(-1,0),(5,3),(1,0),(3,0),TW)); w3=add(W(-1,3,(0,5),(-1,0),(4,0),(1,0),(3,0),TW)); w4=add(W(-1,2,(0,5),(-1,0),(-4,1),(1,0),(3,0),TW))
    # 달리기: 모았다가 뻗는 네 발 뜀
    TR=[(-18,-16),(-22,-17),(-24,-19)]; run=[add(l,u) for l,u in (
        (W(-1,1,(1,2),(-6,2),(7,3),(-5,3),(6,4),TR),3),(W(-2,2,(1,3),(-4,5),(5,0),(-2,5),(7,1),TR),0),(W(-2,2,(1,3),(3,4),(-1,0),(2,5),(2,0),TR),0),
        (W(0,0,(0,2),(7,2),(-6,3),(6,3),(-4,4),TR),2),(W(1,-1,(0,1),(5,0),(-2,5),(6,1),(-3,4),TR),0),(W(1,-1,(1,1),(-2,0),(5,5),(0,0),(4,5),TR),0))]
    # 돌진: 뒷발로 박차고 → 달리는 네 발 → 버티며 선다
    s0=add(W(1,1,(1,3),(-6,0),(5,3),(-4,0),(7,2),TW)); skid=add(W(3,0,(1,3),(4,0),(6,0),(3,0),(7,0),[(-18,-14),(-21,-17),(-23,-20)])); toss=add(W(2,-1,(1,-1),(3,0),(5,0),(2,0),(6,0),[(-18,-14),(-21,-16),(-23,-17)]))
    st=add(W(1,1,(0,1),(1,0),(2,0),(1,0),(2,0)))
    hurt=add(W(2,-1,(-1,-3),(2,0),(4,4),(2,0),(3,2),[(-18,-14),(-20,-10),(-19,-7)]))
    return cuts,{'idle':[0,i1,i2,i3],'walk':walk,'run':run,'look':[l1,l2,l3,l2,l3,l1],'threat':[t1,t2,t3,t1,t2,t3],'wind':[w1,w2,w3,w4],'strike':[s0,run[4],run[5],run[0],run[1],run[2],run[3],run[4],run[5],skid],'settle':[toss,st],'hurt':[hurt]}
# ── 박쥐 ───────────────────────────────────────
BA=P('a=0c041b b=1d1025 c=2c1c32 d=341c2c e=341c34 g=34243c m=3c243c n=3c2444 o=422c44 p=4c2c44 q=542c44 r=573954 E=c04a54 w=c9bfc4')
BBODY=[".......#..#.....","......#r##r#....","......#qb#bq#...",".....#rrqqrrq#..","....#oqrEqrErq#.","...#ooqqrqqrqq#.","..#mopqqqaaqq#..","..#mooppqwawq#..",".#gmoopoo####...",".#gmmoopoo#.....",".#egmmooo#......",".#cegmmmo#......","..#cegmm#.......","...#ceg#........","....###........."]
BDIVE=[".........#...#...","........#r#.#r#..","..####..#qr##rq#.",".#ommo###rrqqrrq#","#cgmooppqqqrEqrE#","#ccegmoopppqqraa#",".#ccegmmoopqaaww#","..##ccegmmo#aaaa#","....########wqw#.","............###.."]
def b_bat():
    NW=(BA['e'],BA['p'],BA['r'],BA['n']); FW=(BA['b'],BA['e'],BA['m'],BA['c']); cuts=[]
    def add(l,up=0): cuts.append((tidy(l,INKB),up)); return len(cuts)-1
    Y=-3       # 몸 그림의 아랫줄이 늘 같은 높이라 ax · ay가 흔들리지 않는다
    def feet(d,b=0,x=0,l=4): return comp(*[L({q:BA['g'] for q in line((u+x,Y-6+b),(u+x+d*.6,Y-6+l-2+b))}|{(R(u+x+d),Y-6+l-1+b):BA['r']}).ol(INKB) for u in (0,-4)])
    # 날개 여덟 박자: 0…4 내려치기(활짝 뻗음), 5…7 올리기(접음). 자리는 어깨 (-3, -14) 기준
    WG=[((-5,-9),[(-11,-19),(-16,-12),(-13,-3)]),((-7,-7),[(-17,-13),(-18,-4),(-11,3)]),((-8,-3),[(-19,-2),(-16,5),(-9,8)]),((-7,1),[(-16,8),(-11,11),(-5,10)]),((-5,3),[(-9,12),(-5,13),(-2,11)]),
        ((-6,-1),[(-9,8),(-6,9),(-3,8)]),((-7,-6),[(-11,2),(-8,5),(-4,6)]),((-6,-10),[(-13,-9),(-13,-2),(-8,4)])]
    def wings(q,b=0,x=0,bs=(0,7)):
        w,tp=q; n=(-3+x,-14+Y+b); f=(4+x,-14+Y+b); m=lambda o,p,s:(o[0]+p[0]*s,o[1]+p[1])
        return batwing(n,m(n,w,1),[m(n,p,1) for p in tp],m(n,bs,1),*NW,ink=INKB),batwing(f,m(f,w,-.8),[m(f,p,-.8) for p in tp],m(f,(-1,7),-1),*FW,ink=INKB)
    body=lambda b=0,x=0,rows=BBODY:art(rows,BA,-7+x,Y-19+b)
    def F(q,b=0,d=0,x=0,rows=BBODY,l=4):
        n,f=wings(q,b,x); return comp(f,feet(d,b,x,l),n,body(b,x,rows))
    fly=[]
    neutral=add(F(((-8,-5),[(-19,-8),(-18,1),(-11,6)]),0,0))
    for k in range(8): fly.append(add(F(WG[k],[1,1,0,-1,-2,-1,0,1][k],[1,0,-1,-1,0,1,2,2][k])))
    hover=[neutral,fly[2],fly[4],fly[6]]
    up=[BBODY[0],BBODY[1],BBODY[2],BBODY[3],"....#orqErqEr#..",*BBODY[5:]]          # 이쪽저쪽 살피는 눈
    lk=[add(F(WG[k],[1,0,-2,0][i],0,0,up)) for i,k in enumerate((1,2,4,6))]
    # 위협: 날개를 활짝 세우고 입을 벌린다
    op=BBODY[:6]+["..#mopqqaaaaq#..","..#mooppawaaw#..",".#gmooppaaaa#...",".#gmmoopwaw#....",".#egmmoo####....",*BBODY[11:]]
    big=((-7,-11),[(-14,-20),(-20,-11),(-16,-1)]); bg2=((-8,-10),[(-16,-18),(-21,-8),(-15,1)])
    th=[add(F(big,0,0,0,op)),add(F(bg2,0,1,0,op)),add(F(WG[1],1,0))]
    # 예고: 날개로 몸을 감싸며 떠오른다 → 웅크린 채 떤다
    def wrap(b,x,s):
        n=(-3+x,-14+Y+b); w=batwing(n,(n[0]-4+s,n[1]-3),[(n[0]+4+s,n[1]+11),(n[0]+1,n[1]+14),(n[0]-3,n[1]+11)],(n[0]-3,n[1]+5),*NW,cut=.15,ink=INKB); f=(4+x,-14+Y+b); v=batwing(f,(f[0]+4-s,f[1]-3),[(f[0]+1,f[1]+12),(f[0]-2,f[1]+13)],(f[0],f[1]+4),*FW,cut=.15,ink=INKB)
        return comp(v,feet(0,b,x,3),body(b,x),v.keep(lambda X,Y_:Y_>f[1]+6),w)
    w0=add(F(WG[7],0,1)); w1=add(F(((-6,-6),[(-9,3),(-5,7),(-2,8)]),-2,0,-1)); w2=add(wrap(-4,-2,0)); w3=add(wrap(-4,-3,1))
    # 내리꽂기: 펼치며 튀어 나가고 → 날개를 뒤로 젖힌 채 물어뜯는다
    def dive(b,x,wn,tn,wf,tf):
        n=(-2+x,-14+Y+b); f=(3+x,-14+Y+b); m=lambda o,p:(o[0]+p[0],o[1]+p[1])
        N=batwing(n,m(n,wn),[m(n,p) for p in tn],m(n,(-5,4)),*NW,ink=INKB); V=batwing(f,m(f,wf),[m(f,p) for p in tf],m(f,(-6,2)),*FW,ink=INKB)
        cl=comp(*[L({q:BA['r'] for q in line((u+x,Y-9+b),(u+3+x,Y-6+b))}).ol(INKB) for u in (-3,1)])
        return comp(V,cl,art(BDIVE,BA,-8+x,Y-17+b),N)
    s0=add(F(WG[0],-3,-2,1,op)); s1=add(dive(0,1,(-5,-8),[(-13,-14),(-18,-7),(-13,1)],(-3,-9),[(-9,-17),(-13,-11)])); s2=add(dive(2,2,(-7,-5),[(-17,-9),(-20,-2),(-14,4)],(-4,-8),[(-12,-14),(-15,-8)])); s3=add(dive(2,2,(-7,-4),[(-18,-6),(-19,0),(-12,5)],(-5,-7),[(-14,-11),(-15,-5)]))
    b0=add(F(bg2,-1,2,1)); b1=add(F(WG[2],0,1))
    hurt=add(comp(*reversed(wings(((-7,-6),[(-12,-15),(-18,-10),(-15,0)]),1,-3)),feet(3,1,-3),body(1,-3,BBODY[:4]+["....#oqaaqaaq#..",*BBODY[5:]])))
    return cuts,{'idle':hover,'walk':fly,'run':fly,'fly':fly,'look':lk,'threat':th,'wind':[w0,w1,w2,w3],'strike':[s0,s1,s2,s3],'settle':[b0,b1],'hurt':[hurt]}
# ── 거미 ───────────────────────────────────────
SI=P('a=040415 b=0f0415 c=130f21 d=1c1c28 e=241c2c g=242431 h=2c2434 i=2d2c36 j=34343c q=3c3444 r=a49983 w=e2dcc0 k=c9c2a2 1=1f1a2b 2=322d3e 3=453f52 4=5a5369 5=726a80 6=8b839a z=544c62 R=a63a3c o=6e2a33 E=e0604a F=cfc6b0')
# 마왕령의 어두운 땅(#3d3640)에서 몸 · 배 · 다리가 갈라져 보이게, 윤곽 칸은 그대로 두고 속만 형태를 따라 다시 칠했다: 위에서 빛, 배와 가슴 사이는 짙은 골, 배에 붉은 모래시계, 붉은 눈
SBODY=['..........#.............','.....#####6#............','...##4566654#...........','...#456563544##.........','.##34536544343#.........','.#3453454344321###......','#3444RRRR443321565###...',
'.#3434RR4343214553543#..','.#3234oR32332145435543#.','.#233RRRR3322134444E4E2#','.#2233oo322211333444E32#','..#2323323221133243432#.','...#22322221112333332#..','...#2#222211112233322#..','....#.#12111112223F21#..','.......#2##1111222F1##..','........#..#########....']
SUP=['..............##...','..........####56#..','........##455565#..','.......#344555554#.','.......#3444E44E43#','......#13344E33E32#','.....#1322211F1F2#.','....#.#233211F1F1#.','...#2#1123444432#..','..#344321344432#...','..#4554321344321#..','..#455432123321#...','.#354434211221#....','.#44543RRRRR32#....','.#43343oRRR332#....','#3424333RR3232#....','#334333RR3332#.....',
'.#2333RRRR32#......','.#233RRRRR32#......','..#23333322#.......','..#223322##........','.#2#2222#..........','..#.#2##...........','.....#.............']
SROW={0:(13,13),1:(8,14),2:(6,15),3:(6,17),4:(4,17),5:(4,20),6:(4,21),7:(4,23),8:(4,24),9:(4,25),10:(4,25),11:(6,25),12:(6,24),13:(6,24),14:(9,24),15:(10,24)}
SREAR={10:(12,18),11:(10,18),12:(9,18),13:(9,19),14:(8,20),15:(7,19),16:(7,18),17:(6,18),18:(5,17),19:(4,18),20:(4,17),21:(3,16),22:(3,16),23:(4,16),24:(2,15),25:(2,15),26:(3,14),27:(3,14),28:(4,13),29:(4,12),30:(4,11),31:(4,8)}
def sleg(h,f,near,k=None,ht=3):
    """거미 다리: 몸에서 솟아 무릎에서 꺾여 내려온다. 두 칸 굵기의 검은 다리에 안쪽 한 칸만 빛을 받고, 정강이에 옅은 마디 띠"""
    if not k: k=(h[0]+(f[0]-h[0])*(.35 if f[1]<h[1]-3 else .6),(h[1]*.6+f[1]*.4)+1 if f[1]<h[1]-3 else min(h[1],f[1])-ht)
    r=L(); up=line(h,k); low=line(k,f); s=1 if f[0]<k[0] else -1; n=len(low)
    flat=abs(k[0]-h[0])>abs(k[1]-h[1])
    for p in up:
        r[p]=(SI['5'] if near else SI['z'])
        for q in ([(p[0],p[1]+1),(p[0],p[1]-1)] if flat else [(p[0]+1,p[1]),(p[0]-1,p[1])]): r.setdefault(q,INKB)
    for i,p in enumerate(low):
        if i<n*.8: r[(p[0]+s,p[1])]=INKB
        r[p]=(SI['r'] if near else SI['4']) if R(n*.55)<=i<=R(n*.55)+1 else INKB if i==n-1 else SI['4'] if near else SI['z']
    for p in up: r[p]=(SI['5'] if near else SI['z'])
    return r.keep(lambda X,Y:Y<0)
def b_spider():
    B0=pic('b','b_spider',0,15); B2=pic('b','b_spider',2,11); cuts=[]
    def add(l,up=0): cuts.append((tidy(l,INKB),up)); return len(cuts)-1
    body=B0.keep(lambda x,y:y+24 in SROW and SROW[y+24][0]<=x+15<=SROW[y+24][1]); body=closed(body,INKB)
    nb=art(SBODY,SI,-12,-24); assert set(nb)==set(body),sorted(set(nb)^set(body)); body=nb
    rear=closed(B2.keep(lambda x,y:y+37 in SREAR and SREAR[y+37][0]<=x+11<=SREAR[y+37][1]),INKB)
    nr=art(SUP,SI,-9,-28); assert set(nr)==set(rear),sorted(set(nr)^set(rear)); rear=nr
    HN=[(-9,-11),(-1,-9),(5,-9),(9,-11)]; HF=[(-7,-10),(1,-10),(4,-10),(8,-13)]; FN=[-15,-4,7,17]; FF=[-10,1,11,14]
    KH=[3,1,1,4]
    def W(b=(0,0),nf=((0,0),)*4,ff=((0,0),)*4,bd=None,tilt=0,extra=None,kn=None):
        """b = 몸 (dx, dy), nf · ff = 가까운 · 먼 네 발(민 칸, 뜬 칸), tilt = 앞이 들린 칸"""
        T=lambda x:-R(tilt*max(0,(x+6))/16); hp=lambda q:(q[0]+b[0],q[1]+b[1]+T(q[0])); l=L()
        for i in (0,1,2,3): l=l+sleg(hp(HF[i]),(FF[i]+ff[i][0],-1-ff[i][1]),False,ht=KH[i]+(ff[i][1]>0))
        l=l+sleg(hp(HN[0]),(FN[0]+nf[0][0],-1-nf[0][1]),True,ht=KH[0]+(nf[0][1]>0))+closed(warp(bd or body,T),INKB).mv(*b)
        for i in (1,2,3): l=l+sleg(hp(HN[i]),(FN[i]+nf[i][0],-1-nf[i][1]),True,ht=KH[i]+(nf[i][1]>0))
        return l+extra if extra else l
    add(W())
    i1=add(W()); i2=add(W((0,1))); i3=add(W((0,1),((0,0),(0,0),(0,0),(1,1))))
    i0=add(W((0,0)))
    SG=[(3,0),(1,0),(-1,0),(-3,0),(-3,2),(-1,4),(1,4),(3,2)]; walk=[]      # 네 발씩 번갈아: 가까운 1 · 3과 먼 2 · 4 / 나머지
    for k in range(8):
        a,c=SG[k],SG[(k+4)%8]; walk.append(add(W((0,[1,0,0,1,1,0,0,1][k]),(a,c,a,c),(c,a,c,a))))
    # 두리번: 앞다리로 더듬는다
    l1=add(W((0,0),((0,0),(0,0),(0,0),(1,5)),((0,0),)*4,tilt=1)); l2=add(W((0,0),((0,0),(0,0),(0,0),(3,2)),((0,0),(0,0),(0,0),(2,6)),tilt=1)); l3=add(W((0,0),((0,0),(0,0),(0,0),(2,0)),((0,0),(0,0),(0,0),(4,3)),tilt=1))
    # 위협: 앞다리 넷을 치켜들고 흔든다
    t1=add(W((-1,1),((0,0),(0,0),(0,0),(3,19)),((0,0),(0,0),(0,0),(4,22)),tilt=3)); t2=add(W((-1,1),((0,0),(0,0),(0,0),(3,21)),((0,0),(0,0),(0,0),(0,24)),tilt=4)); t3=add(W((-1,1),((0,0),(0,0),(0,0),(0,23)),((0,0),(0,0),(0,0),(4,21)),tilt=4))
    # 예고: 일어선다
    def stand(dx,up,tips):
        l=L(); o=lambda p:(p[0]+dx,p[1]+up)
        for h,k,f in ((( 2,-13),(9,-15),(12,-1)),((-2,-14),(-10,-15),(-13,-1))): l=l+sleg(o(h),f,False,o(k))
        for h,k,f in tips[:2]: l=l+sleg(o(h),o(f),False,o(k))
        l=l+rear.mv(dx,up)
        for h,k,f in ((( 2,-11),(6,-13),(6,-1)),((-5,-11),(-9,-12),(-8,-1))): l=l+sleg(o(h),f,True,o(k))
        for h,k,f in tips[2:]: l=l+sleg(o(h),o(f),True,o(k))
        return l
    UP1=[((1,-24),(-3,-32),(3,-38)),((6,-24),(9,-33),(16,-36)),((-1,-21),(-7,-27),(-5,-36)),((7,-20),(12,-25),(20,-26))]
    UP2=[((1,-24),(-4,-31),(0,-38)),((6,-24),(9,-32),(14,-38)),((-1,-21),(-8,-26),(-8,-35)),((7,-20),(13,-24),(19,-30))]
    w1=add(W((-2,2),((0,0),(0,0),(0,0),(0,3)),((0,0),)*4)); w2=add(W((-2,0),((0,0),(0,0),(0,0),(1,22)),((0,0),(0,0),(0,0),(-1,26)),tilt=6)); w3=add(stand(0,0,UP1)); w4=add(stand(-1,0,UP2))
    # 치기: 앞으로 떨어지며 앞다리로 찍고 거미줄을 뿜는다
    def web(x,y,n,s):
        """입에서 부챗살로 퍼지는 거미줄: 가닥 넷에 가로줄 하나"""
        r=L(); E_=[(x+n-abs(v)*.3,y+v*s) for v in (-8,-3,2,7)]
        for e in E_:
            for i,p in enumerate(line((x,y),e)): r[p]=SI['w'] if i%4 else SI['k']
        m=[(x+(e[0]-x)*.7,y+(e[1]-y)*.7) for e in E_]
        for a,b in zip(m,m[1:]):
            for p in line(a,b): r.setdefault(p,SI['k'])
        return r
    s0=add(W((4,-2),((-2,0),(-2,0),(1,0),(8,22)),((-2,0),(-1,0),(2,3),(6,26)),tilt=4)); s1=add(W((6,2),((-1,0),(0,0),(3,0),(9,0)),((0,0),(1,0),(4,0),(11,0)),tilt=-1,extra=web(16,-8,8,.7)))
    s2=add(W((5,2),((-1,0),(0,0),(3,0),(9,0)),((0,0),(1,0),(4,0),(11,0)),tilt=0,extra=web(15,-9,17,1))); s3=add(W((3,1),((-1,0),(0,0),(2,0),(6,0)),((0,0),(1,0),(3,0),(8,0)),tilt=0))
    st=add(W((1,1),((0,0),(0,0),(0,0),(2,0)),((0,0),(0,0),(1,0),(3,0))))
    hurt=add(W((-4,-1),((-2,0),(-1,0),(0,3),(-2,17)),((-1,0),(0,0),(0,5),(-3,20)),tilt=3))
    return cuts,{'idle':[i0,i1,i2,i3],'walk':walk,'look':[l1,l2,l3,l2],'threat':[t1,t2,t3,t2,t3,t1],'wind':[w1,w2,w3,w4],'strike':[s0,s1,s2,s2,s3],'settle':[st,i0],'hurt':[hurt]}
# ── 골렘 ───────────────────────────────────────
GO=P('a=040413 b=0c040c c=0c0717 d=0c0c14 e=150917 f=2c0b0f g=291c24 h=451315 i=2c212c j=34242b k=3b2c2e l=3c3434 m=453434 n=682a29 o=4c3c38 p=5b3b39 q=54443b r=aa5536 s=e3682d')
def rock(p,q,w0,w1,seed=0,hot=0):
    """돌덩이 마디: 왼쪽 위가 밝고, 일곱 칸마다 이음매, 가운데로 용암 금이 지난다"""
    v=abs(q[1]-p[1])>=abs(q[0]-p[0]); n=int(max(abs(q[0]-p[0]),abs(q[1]-p[1]),1)+.5); r=L()
    for i in range(n+1):
        t=i/n; x=p[0]+(q[0]-p[0])*t; y=p[1]+(q[1]-p[1])*t; w=max(2,R(w0+(w1-w0)*t)); a=R((x if v else y)-(w-1)/2)
        cap=max(0,3-min(i,n-i))                       # 마디 끝은 둥글게
        for k in range(cap,w-cap):
            X,Y=(a+k,R(y)) if v else (R(x),a+k); u=k/w; z=(X*5+Y*3+X*Y+seed)%7
            c=('q' if z<3 else 'p') if u<.3 else ('l' if z<4 else 'o' if z<6 else 'j') if u<.62 else ('j' if z<4 else 'i') if u<.84 else ('c' if z<4 else 'g')
            if (i+seed)%7==6 and u>.25: c='d' if z%2 else 'c'
            r[(X,Y)]=GO[c]
        k=int(w*.5)+[0,0,1,1,0,-1,-1][(i+seed)%7]
        if (i+seed)%9<6: r[(a+k,R(y)) if v else (R(x),a+k)]=GO['s' if hot and i%3 else 'r' if i%3 else 'h']
    return r.ol(INKB)
def b_golem():
    B0=pic('b','b_golem',0,24); B2=pic('b','b_golem',2,25); B3=pic('b','b_golem',3,25); g=lambda f:B0.keep(lambda x,y:f(x+24,y+68)); cuts=[]
    def add(l,up=0): cuts.append((tidy(l,INKB,12,8),up)); return len(cuts)-1
    isL=lambda x,y:22<=y<=53 and x<=13 and not(y>=53 and x>=12) and not(y<28 and x>12 and y<24); isR=lambda x,y:y>=28 and x>=36+(y-28)*.25
    aL=closed(g(isL),INKB); aR=closed(g(isR),INKB); tors=closed(g(lambda x,y:y<=45 and not isL(x,y) and not isR(x,y) and not(y>=43 and (x<=14 or 24<=x<=30 or x>=40))),INKB)
    seg=lambda f:closed(g(lambda x,y:f(x,y) and not isL(x,y) and not isR(x,y)),INKB)
    LT,LS,LF=seg(lambda x,y:40<=y<=53 and 13<=x<=24),seg(lambda x,y:51<=y<=62 and 12<=x<=23),seg(lambda x,y:y>=60 and x<=22)
    RT,RS,RF=seg(lambda x,y:42<=y<=53 and 29<=x<=41),seg(lambda x,y:51<=y<=61 and 29<=x<=41),seg(lambda x,y:59<=y and x>=29).mv(0,1)
    fist=closed(L({(x+16,y+21):c for (x,y),c in aL.items() if y>=-27}),INKB)      # 주먹만: 가운데가 (0, 0)
    # 치켜든 주먹: 손목이 아래, 네 모서리를 깎는다
    fx=[k[0] for k in fist]; fy=[k[1] for k in fist]; mid=(min(fy)+max(fy)); x0,x1,y0=min(fx),max(fx),min(fy)
    fistU=L({(x,mid-y):c for (x,y),c in fist.items()}); fistU=closed(fistU.keep(lambda x,y:min(x-x0,x1-x)+(y-y0)>=4),INKB)
    def leg(T,S,F,dx,lift,b,bx):
        k=2 if lift>1 else 0
        return comp(F.mv(dx,-lift),S.mv(R(dx*.65+bx*.3)+k//2,R(b*.35-lift*.8)),T.mv(R(dx*.3+bx*.7)+k,R(b*.8-lift*.45)))
    def swing(a,s,dy,py=-44): return closed(L({(x+R(s*max(0,y-py)/28),y+dy):c for (x,y),c in a.items()}),INKB)
    def W(b=0,bx=0,n=(0,0),f=(0,0),sl=0,sr=0,ad=None,lean=0,AL=None,AR=None,front=False):
        """b = 몸이 내려앉은 칸, n · f = 가까운 · 먼 발(민 칸, 뜬 칸), sl · sr = 팔 흔들기, AL · AR = 따로 그린 팔"""
        ad=b if ad is None else ad; t=closed(L({(x+R(lean*(-24-y)/40 if y<-24 else 0),y):c for (x,y),c in tors.items()}),INKB).mv(bx,b); ln=R(lean*.6)
        ar=(AR if AR else swing(aR,sr,ad).mv(bx+ln,0)); al=(AL if AL else swing(aL,sl,ad).mv(bx+ln,0))
        l=comp(None if front else ar,leg(RT,RS,RF,*f,b,bx),leg(LT,LS,LF,*n,b,bx),t,ar if front else None,al); return l.keep(lambda x,y:y<0)
    def arm_(sh,el,hd,seed=0,hot=0,w=(12,10,9)): return comp(rock(sh,el,w[0],w[1],seed,hot),rock(el,hd,w[1],w[2],seed+3,hot),(fistU if hd[1]<el[1] else fist).mv(R(hd[0]),R(hd[1])))
    add(B0)
    sk=lambda l,d,cut=-28:L({(x,y+(d if y<cut else 0)):c for (x,y),c in l.items() if not(cut<=y<cut+d)})
    legs0=comp(leg(RT,RS,RF.mv(0,-1),0,0,0,0),leg(LT,LS,LF,0,0,0,0))
    ID=lambda d,a:comp(aR.mv(0,a),legs0,sk(tors,d) if d else tors,aL.mv(0,a))
    i1=add(ID(1,0)); i2=add(ID(1,1)); i3=add(ID(0,1))
    GG=[(5,0),(3,0),(0,0),(-3,0),(-5,0),(-4,3),(0,5),(4,4)]; walk=[]
    for k in range(8):
        s=[-4,-3,0,3,4,3,0,-3][k]; walk.append(add(W([2,3,1,0]*2 and [2,3,1,0,2,3,1,0][k],[1,0,-1,-1,-1,0,1,1][k],GG[k],GG[(k+4)%8],s,-s,[1,3,2,0,1,3,2,0][k])))
    l1=add(W(0,0,lean=-2)); l2=add(W(1,0,lean=3)); 
    # 위협: 두 팔을 벌려 울부짖는다
    S1,S2=(-13,-48),(17,-48)
    t1=add(W(1,0,(-2,0),(2,0),AL=arm_(S1,(-24,-44),(-27,-30),1),AR=arm_(S2,(26,-44),(29,-31),2))); t2=add(W(0,0,(-2,0),(2,0),lean=-1,AL=arm_(S1,(-25,-50),(-29,-62),1,1),AR=arm_(S2,(27,-50),(30,-62),2,1))); t3=add(W(1,0,(-2,0),(2,0),lean=-1,AL=arm_(S1,(-25,-49),(-30,-59),1,1),AR=arm_(S2,(27,-49),(31,-59),2,1)))
    # 예고: 주저앉아 힘을 모으고 → 두 팔을 머리 위로
    w1=add(W(4,-1,(-3,0),(3,0),AL=arm_((-14,-42),(-22,-32),(-20,-14),1),AR=arm_((16,-42),(25,-33),(26,-16),2))); w2=add(W(3,-1,(-3,0),(3,0),lean=-2,AL=arm_((-15,-47),(-24,-36),(-28,-54),1),AR=arm_((16,-47),(25,-36),(28,-54),2)))
    w3=add(B2); w4=add(L({(x-(1 if y<-58 else 0),y+(1 if y<-40 else 0)):c for (x,y),c in sorted(B2.items(),key=lambda q:q[0][1])}))
    # 내려찍기: 쏟아지는 두 주먹 → 바닥을 친다 → 눌러 버틴다
    s0=add(closed(L({(x+R(max(0,-y-28)**1.3/11),y+(6 if y<-46 else 3 if y<-30 else 0)):c for (x,y),c in sorted(B2.items(),key=lambda q:q[0][1])}),INKB))
    C3=tidy(B3.drop(lambda x,y:y+62>=58 or y+62>=56 and 31<=x+25<=34 or y+62>=52 and x+25>=45 or y+62>=56 and x+25>=40),INKB,8)
    big=max(islands(C3),key=len); C3=L({k:C3[k] for k in big}); C3=C3.mv(0,-1-max(y for x,y in C3))
    for h in holes(C3):
        for k in h: C3[k]=GO['c']
    C3=closed(C3,INKB); s1=add(sk(C3,3,-34)); s2=add(sk(C3,1,-34)); s3=add(C3)
    r1=add(W(5,2,(-3,0),(3,0),lean=3,AL=arm_((-10,-42),(-14,-28),(-8,-12),1),AR=arm_((20,-40),(27,-28),(27,-13),2),front=True)); r2=add(W(2,0,(-1,0),(1,0),lean=1))
    hurt=add(W(1,-2,(-3,0),(4,4),lean=-6,AL=arm_((-19,-46),(-28,-40),(-31,-27),1),AR=arm_((11,-46),(22,-46),(28,-34),2)))
    return cuts,{'idle':[0,i1,i2,i3],'walk':walk,'look':[l1,l1,0,l2,l2],'threat':[t1,t2,t3,t2,t3,t1],'wind':[w1,w2,w3,w4],'strike':[s0,s1,s2,s3],'settle':[r1,r2],'hurt':[hurt]}
