"""나무 · 덤불 · 바위 · 그루터기 · 들풀. 잎은 색 번호 칸(0 틈, 1 그늘, 2 바탕, 3 밝음)이라 게임이 계절마다 칠한다
  python tools/dot/nature.py            → tools/dot/out_nature/tex/{props,obj}
  python tools/dot/nature.py <폴더>     → 확대한 모음 그림도 그 폴더에"""
from pix import *
import sys,json
from scipy import ndimage as ndi
S,T=STONE,TIMB
BARK=['#33191a','#55302a','#744434','#94603f','#b57f4e']
def dil(m,n=1):
    for _ in range(n):
        o=m.copy(); o[1:]|=m[:-1]; o[:-1]|=m[1:]; o[:,1:]|=m[:,:-1]; o[:,:-1]|=m[:,1:]; m=o
    return m
def sh(m,dx,dy):
    o=np.zeros_like(m); H,W=m.shape
    o[max(0,dy):H+min(0,dy),max(0,dx):W+min(0,dx)]=m[max(0,-dy):H+min(0,-dy),max(0,-dx):W+min(0,-dx)]; return o
def disc(c,x,y,rx,ry):
    Y,X=np.mgrid[0:c.h,0:c.w]; return ((X-x)/rx)**2+((Y-y)/ry)**2<=1.0
# ───────────── 잎 덩이 ─────────────
# 손으로 찍은 잎 도장: # 잎, o 잎 밑 그늘. 왼쪽으로 기운 것 · 아래로 처진 것 · 오른쪽으로 기운 것 · 두 장
LEAFY={'L':["..##.",".####","####o","##oo.","oo..."],'D':[".##..","####.","####o",".##oo","..oo."],'E':[".###.","#####","o###o",".ooo."],
       'R':["##...","####.","o####",".o###","..ooo"],'l':[".##...","####.#","###o##",".oo###","...oo."],'r':["#.##..","######","o#o###",".o.ooo"]}
def comb(x,y,rx,ry,sx,sy,j,rng):
    """흐트러진 벌집 자리"""
    P=[]; k=0; yy=y-ry
    while yy<=y+ry:
        xx=x-rx+(sx/2 if k%2 else 0)
        while xx<=x+rx: P.append((xx+(rng.rand()-.5)*j,yy+(rng.rand()-.5)*j*.8)); xx+=sx
        yy+=sy; k+=1
    return P
def stamp(c,g,X,Y,hi,lo,R):
    for j,row in enumerate(g):
        for i,ch in enumerate(row):
            if ch!='.': c.tpx(X+i,Y+j,hi if ch=='#' else lo,R)
def clean(c,M,R):
    """홀로 떨어진 한 칸을 이웃 색으로 메운다 (점을 흩뿌린 질감을 없앤다)"""
    for _ in range(2):
        T=c.t.copy()
        for y,x in zip(*np.where(M)):
            if 0<y<c.h-1 and 0<x<c.w-1:
                n=[int(T[y-1,x]),int(T[y+1,x]),int(T[y,x-1]),int(T[y,x+1])]
                if T[y,x] not in n:
                    n=[q for q in n if q>=0]
                    if n: c.tpx(x,y,max(set(n),key=n.count),R)
def clump(c,x,y,rx,ry,rng,bias=0.0,R=LEAF4['봄'],r=3.3,flat=False,gap=2,dens=.86,thr=(.36,-.30)):
    """잎 덩이 하나: 가장자리는 둥근 잎이 물결치고 왼위가 밝다. 톤 경계도 잎뭉치 모양이고, 그 위에 잎 도장을 찍는다.
    뒤의 덩이와는 짙은 틈(0)으로 갈린다"""
    M=np.zeros((c.h,c.w),bool); B=[(x,y,rx,ry)]
    for sgn in (-1,1):                                       # 반듯한 공이 되지 않게 좌우로 볼록한 혹
        a=(.12+.5*rng.rand())*math.pi*(1 if rng.rand()<.5 else -1); q=.60+.16*rng.rand(); B.append((x+sgn*math.cos(a)*rx*.52,y+math.sin(a)*ry*.46,rx*q,ry*q))
    for k,(bx,by,qx,qy) in enumerate(B):
        M|=disc(c,bx,by,max(2,qx-r*1.15),max(2,qy-r*1.15)); n=max(5,int(round(math.pi*(3*(qx+qy)-math.sqrt((3*qx+qy)*(qx+3*qy)))/(r*2.15)))); o=rng.rand()
        for i in range(n):
            a=2*math.pi*(i+o+(rng.rand()-.5)*.4)/n; q=r*(.8+.45*rng.rand()); M|=disc(c,bx+math.cos(a)*(qx-q*.85),by+math.sin(a)*(qy-q*.85),q*1.04,q*.96)
            if k==0 and rng.rand()<.3:                       # 삐죽 나온 잎
                M|=disc(c,bx+math.cos(a)*(qx+.6),by+math.sin(a)*(qy+.4),2.2,1.9)
    old=c.opaque()&(c.t>=0)&~M; near=np.zeros_like(M)        # 앞 덩이가 뒤 덩이에 드리운 그늘: 가까운 자리는 한 톤 낮추고 맞닿은 줄은 짙게
    for px,py in comb(x,y,rx+4,ry+4,4.6,3.8,1.6,rng):
        if ((px-x)/(rx+1.5))**2+((py-y)/(ry+1.5))**2<1.25: near|=disc(c,px,py,2.9,2.4)
    near&=old; T=c.t.copy(); c.tone(near&(T==3),2,R); c.tone(near&(T==2),1,R)
    h=dil(M)|sh(M,1,1)
    c.tone(h&old&(T>=2),1,R); c.tone(h&old&(T<=1),0,R); h=sh(M,1,1)
    for k in range(1,gap+1): h|=sh(M,0,k)|sh(M,1,k)
    c.tone(h&old,0,R); c.tone(M,1,R)
    if flat: return M
    b=np.zeros_like(M); l=b.copy()
    for px,py in comb(x,y,rx*1.1,ry*1.1,4.4,3.4,1.8,rng):
        q=-.58*(px-x)/rx-.85*(py-y)/ry+(rng.rand()-.5)*.2+bias
        if q>thr[1]: b|=disc(c,px,py,3.2,2.7)
        if q>thr[0]: l|=disc(c,px,py,3.2,2.7)
    c.tone(b&M,2,R); c.tone(l&M,3,R); T=c.t.copy()
    for px,py in sorted(comb(x,y,rx,ry,6.6,4.5,3,rng),key=lambda q:q[1]):
        if rng.rand()>dens: continue
        X,Y=int(round(px))-2,int(round(py))-2; s=(px-x)/rx; z=rng.rand()
        g=LEAFY['l' if s<0 else 'r'] if z<.25 else LEAFY['L' if s<-.25 else 'R' if s>.3 else 'D' if s<.05 else 'E']; H,W=len(g),max(map(len,g))
        if X<1 or Y<1 or X+W>=c.w or Y+H>=c.h or not M[Y:Y+H,X:X+W].all(): continue
        t=int(np.median(T[Y:Y+H,X:X+W])); up=int(T[max(0,Y-3):Y+1,X:X+W].max())
        stamp(c,g,X,Y,*((3,2) if t==3 else ((3,1) if up==3 else (2,1)) if t==2 else ((2,0) if up==2 else (1,0))),R)
    clean(c,M,R); return M
def strand(c,p,w,t,R=BARK,groove=True,rng=None,sep=1,ph=0):
    """나무 가닥: 뿌리 끝에서 줄기를 지나 가지 끝까지 한 줄기로 이어진다. 왼쪽 모서리가 밝고 오른쪽이 어둡다"""
    n=140; m=np.zeros((c.h,c.w),bool); Q=[]; K=len(p)-1; g=lambda i: p[max(0,min(K,i))]
    for i in range(n+1):
        f=i/n*K; k=min(int(f),K-1); f-=k; v=[]
        for d in (0,1):
            a0,a1,a2,a3=g(k-1)[d],g(k)[d],g(k+1)[d],g(k+2)[d]; v.append(.5*(2*a1+(a2-a0)*f+(2*a0-5*a1+4*a2-a3)*f*f+(3*a1-a0-3*a2+a3)*f**3))
        r=max(.8,(w[k]*(1-f)+w[k+1]*f)/2); m|=disc(c,v[0],v[1],r,r); Q.append((v[0],v[1],r))
    m[int(c.foot[1])+1:]=False
    bark=c.opaque()&(c.t<0); Y=np.arange(c.h)[:,None]-c.foot[1]; seam=~((Y>-30)&(Y<-9)&((Y+ph*5)%13<5))   # 줄기 가운데서는 골이 끊겨 한 몸으로 보인다
    c.fill(sh(m,1,0)&~m&bark&seam,R[max(0,sep-1)]); c.fill(sh(m,-1,0)&~m&bark&~sh(m,1,0)&seam,R[sep]); body=bark&(Y>-30)&(Y<-9)
    c.fill(m,R[t]); 
    if t<3: c.fill(m&~sh(m,1,0)&~body,R[t+1])
    c.fill(m&~sh(m,-1,0)&(seam|~body),R[max(0,t-1)])
    if t>=3: c.fill(m&~sh(m,2,0),R[4])
    if groove and rng is not None:                           # 껍질 골: 가닥을 따라 흐르는 긴 줄
        i=rng.randint(8,16)
        while i<n-16:
            L=rng.randint(12,22); q=rng.choice([-.22,.14,.34])
            for x,y,r in Q[i:i+L]:
                X,Y=int(round(x+r*q)),int(round(y))
                if r>1.7 and m[Y,X-1] and m[Y,min(c.w-1,X+1)]: c.px(X,Y,R[max(0,t-1)])
            i+=L+rng.randint(6,14)
    return m
def shade(c,m,R=BARK,n=1):
    """m 자리의 나무껍질을 n톤 어둡게 (잎 그늘)"""
    hx=[rgb(h)[:3] for h in R]
    for y,x in zip(*np.where(m&(c.t<0)&c.opaque())):
        v=tuple(int(q) for q in c.a[y,x,:3])
        if v in hx: c.px(x,y,R[max(0,hx.index(v)-n)])
# ───────────── 참나무 ─────────────
# 원점은 (발치 x, 꼭대기 y). bk = 뒤쪽 어둠, st = 가닥(점들, 굵기들, 톤), cl = 덩이(x, y, 가로 반지름, 세로 반지름, 밝기) 뒤에서 앞 순서
RL,RR,RM=[(-11,113),(-7,108)],[(11,112),(7,107)],[(1,114),(0,107)]           # 뿌리 끝
OAKS=[
 dict(w=89,bk=[(0,42,33,30)],                                                                              # 둥근 나무
      st=[(RR+[(4,96),(6,82),(17,68),(25,50)],(4,7,9,7,5,3),2),(RL+[(-4,96),(-5,82),(-14,70),(-24,52)],(4,7,9,7,5,3),3),(RM+[(0,94),(1,78),(2,60),(6,40)],(6,7,7,6,4,3),2)],
      cl=[(-22,24,15,13,0.15),(24,25,15,13,-0.05),(0,15,20,14,0.18),(-32,43,12,12,0.08),(33,43,11,12,-0.19),(-9,39,16,13,0.01),(16,42,15,13,-0.12),(-20,61,16,12,-0.08),(23,61,15,12,-0.26),(1,63,11,8,-0.18)]),
 dict(w=66,bk=[(0,46,24,38)],                                                                              # 키 큰 나무
      st=[([(10,112),(7,107)]+[(4,99),(5,86),(13,74),(16,52)],(4,6,8,6,4,3),2),([(-11,113),(-7,107)]+[(-3,99),(-4,86),(-13,72),(-16,50)],(4,6,8,6,4,3),3),(RM+[(0,96),(1,80),(2,54),(4,28)],(5,6,6,5,4,3),2)],
      cl=[(11,20,13,12,0.04),(-4,14,17,13,0.20),(19,40,12,13,-0.12),(-18,37,13,13,0.06),(1,37,13,11,-0.02),(17,64,14,13,-0.26),(-16,62,14,13,-0.11),(2,56,12,10,-0.14),(0,78,13,9,-0.27)]),
 dict(w=118,bk=[(0,36,42,22)],                                                                             # 넓은 나무
      st=[([(12,112),(8,107)]+[(5,96),(8,82),(24,66),(42,50)],(4,7,9,7,5,3),2),([(-12,113),(-8,108)]+[(-5,96),(-7,82),(-22,68),(-40,50)],(4,7,9,7,5,3),3),([(5,114),(3,107)]+[(2,94),(4,76),(12,58),(16,34)],(5,6,7,6,4,3),2),([(-2,114),(-2,107)]+[(-2,94),(-3,78),(-9,60),(-12,34)],(5,6,6,5,4,3),3)],
      cl=[(-24,20,19,13,0.19),(24,20,19,13,-0.01),(0,14,19,12,0.18),(-43,39,15,13,0.15),(43,41,15,13,-0.22),(-19,39,18,12,0.05),(17,41,19,12,-0.11),(-36,56,16,10,0.01),(35,57,17,10,-0.29),(0,50,10,8,-0.10)]),
 dict(w=87,bk=[(-14,36,24,28),(27,56,14,14)],                                                              # 머리 둘
      st=[([(12,112),(8,107)]+[(5,96),(8,84),(21,72),(28,52)],(4,7,9,7,5,3),2),(RL+[(-4,96),(-5,80),(-12,62),(-20,40)],(4,7,9,7,5,3),3),(RM+[(0,95),(0,82),(-4,62),(-6,40)],(6,7,7,6,4,3),2)],
      cl=[(2,29,15,14,0.02),(-15,15,18,13,0.24),(-30,35,12,13,0.12),(-10,40,14,11,0.00),(-25,57,15,11,-0.04),(-3,57,11,9,-0.13),(31,46,11,11,-0.20),(18,52,11,10,-0.19),(28,63,14,10,-0.30)]),
 dict(w=106,bk=[(0,44,38,28)],                                                                             # 층진 나무
      st=[([(12,112),(8,107)]+[(5,96),(7,84),(22,74),(34,56)],(4,7,9,7,5,3),2),([(-12,113),(-8,108)]+[(-5,96),(-6,84),(-20,74),(-32,56)],(4,7,9,7,5,3),3),(RM+[(0,94),(1,76),(3,52),(0,30)],(6,7,7,6,4,3),2)],
      cl=[(24,29,14,12,-0.07),(-20,26,15,12,0.13),(3,14,19,13,0.17),(-39,47,13,12,0.08),(40,48,12,12,-0.25),(-16,45,15,12,-0.00),(15,44,16,12,-0.12),(-30,66,17,11,-0.07),(29,66,16,11,-0.32),(0,65,12,9,-0.19)]),
 dict(w=116,bk=[(8,36,38,22)],                                                                             # 바람에 쏠린 나무
      st=[([(15,112),(11,107)]+[(9,96),(14,84),(30,70),(44,50)],(4,7,9,7,5,3),2),(RL+[(-2,97),(4,84),(-8,72),(-28,54)],(4,7,9,7,5,3),3),(RM+[(3,95),(9,82),(12,60),(18,36)],(6,7,7,6,4,3),2)],
      cl=[(-14,31,16,12,0.08),(30,20,17,12,-0.04),(6,14,19,12,0.16),(45,37,13,11,-0.21),(8,37,16,12,-0.05),(28,42,14,11,-0.17),(-35,48,14,10,0.06),(-14,55,17,11,-0.07),(36,57,16,10,-0.29),(12,56,10,7,-0.19),(-32,61,10,7,-0.03)]),
]
def canopy(o,seed,R=LEAF4['봄'],kx=1.0,H=116):
    w=int(o['w']*kx); c=C(w+24,H+12); ox=(w+24)//2; oy=5; rng=np.random.RandomState(seed); fy=oy+H-3; c.foot=(ox,fy)
    kr=1+(kx-1)*.9
    for x,y,rx,ry in o['bk']: clump(c,ox+x*kx,oy+y,rx*kr,ry,rng,-9,R=R,flat=True)
    bk=c.opaque(); c.tone(bk&(c.t==1)|bk,0,R)
    for k,(p,ww,t) in enumerate(o['st']): strand(c,[(ox+x*(kx if y<80 else 1),oy+y-1) for x,y in p],ww,t,rng=rng,ph=k+1)
    M=np.zeros_like(bk)
    for x,y,rx,ry,b in o['cl']: M|=clump(c,ox+x*kx,oy+y,rx*kr,ry,rng,b,R=R)
    back=bk&~M&(c.t==0)                                      # 덩이 밖으로 삐져나온 뒤쪽 어둠은 깎는다 (밑에서 보이는 것은 남긴다)
    for _ in range(5):
        air=~c.opaque(); q=back&(sh(air,1,0)|sh(air,-1,0)|sh(air,0,1)); c.a[q]=0; c.t[q]=-1; back&=~q
    cr=c.t>=0; q=sh(cr,0,2)|sh(cr,1,4)
    shade(c,(q|sh(cr,0,6))&~cr); shade(c,q&~cr)
    c.crown=cr; return c
def finish(c):
    """테두리를 두르고 발치 자리를 옮겨 적는다"""
    fx,fy=c.foot; ys,xs=np.where(dil(np.pad(c.opaque(),1))); x0,y0=xs.min(),ys.min(); c.outline(); c.foot=(int(fx+1-x0),int(fy+1-y0)); return c
def oak(i,R=LEAF4['봄']): return finish(canopy(OAKS[i],11+i*7,R))
# ───────────── 사과나무 ─────────────
APPLE=['#5c1518','#a3272a','#cf4037','#f29a78']
AP=["..s...",".rsRr.","rhRRRd","rRRRrd","rRRrrd",".rrdd."]
def apple(i,R=LEAF4['봄']):
    """참나무와 같은 모양에 빨간 사과. 폭만 과수원 크기로 맞춘다"""
    o=OAKS[i]; kx={0:.95,1:1.22,2:.77,3:.98,4:.84,5:.81}[i]; c=canopy(o,11+i*7,R,kx); rng=np.random.RandomState(70+i); cr=c.crown; P=[]
    inn=cr.copy()
    for _ in range(4): inn&=sh(inn,1,0)&sh(inn,-1,0)&sh(inn,0,1)&sh(inn,0,-1)
    ys,xs=np.where(inn); k=0
    while len(P)<13 and k<4000:
        j=rng.randint(len(xs)); x,y=int(xs[j]),int(ys[j]); k+=1
        if c.t[y,x] in (1,2) and y>c.foot[1]-104 and all(math.hypot(x-a,(y-b)*1.1)>(15 if k<2500 else 12) for a,b in P): P.append((x,y))
    g=np.array([list(r) for r in AP]); ink=np.pad(g!='.',1)
    for x,y in P:
        x-=3; y-=3
        for q,p in zip(*np.where(dil(ink)|sh(ink,1,1))): c.tpx(x+p-1,y+q-1,0,R) if c.t[y+q-1,x+p-1]>=0 and not ink[q,p] else None
        for q,row in enumerate(AP):
            for p,ch in enumerate(row):
                if ch!='.': c.px(x+p,y+q,BARK[1] if ch=='s' else APPLE[{'r':1,'R':2,'h':3,'d':0}[ch]])
    return finish(c)
# ───────────── 소나무 ─────────────
def bough(c,x0,y0,x1,y1,w,t,rng,R,lift=.1,lit=True):
    """처진 가지 하나: 줄기에서 바깥으로 나가고 아래로 바늘잎 술이 두 겹 늘어진다. 등은 밝고 술 끝은 어둡다"""
    n=30; L=max(1,math.hypot(x1-x0,y1-y0)); mx,my=(x0+x1)/2,(y0+y1)/2-L*lift*.5; Q=[]; sx=(x1-x0)/L
    for i in range(n+1):
        u=i/n; Q.append(((1-u)**2*x0+2*u*(1-u)*mx+u*u*x1,(1-u)**2*y0+2*u*(1-u)*my+u*u*y1,w*(.5+.5*math.sin(math.pi*min(1,u*.85+.12)))*(1-max(0,u-.72)*2.7)/2))
    def lay(k,kl,seed):                                      # 등뼈(굵기 k배) + 술(길이 kl배)
        g=np.random.RandomState(seed); m=np.zeros((c.h,c.w),bool); u=.10
        for x,y,r in Q: m|=disc(c,x,y,max(.9,r*k),max(.8,r*k))
        while u<1.0:
            x,y,r=Q[min(n,int(u*n))]; ln=w*(.86+.40*g.rand())*(1-.42*u)*kl; ex=sx*ln*.62
            m|=c.mask([(round(x-2.3),round(y)),(round(x+2.3),round(y)),(round(x+ex+.6),round(y+r*.4*k+ln)),(round(x+ex-.6),round(y+r*.4*k+ln))]); u+=4.4/L*(.9+.3*g.rand())
        return m
    sd=rng.randint(1<<30); m=lay(1.0,1.0,sd); old=c.opaque()&~m&(c.t>=0); c.tone((dil(m)|sh(m,0,2)|sh(m,1,2))&old,0,R)
    c.tone(m,max(1,t-1),R); c.tone(sh(lay(.80,.50,sd),0,-1)&m,t,R)
    if lit and t<3: c.tone(sh(lay(.42,.22,sd),0,-max(1,int(round(w*.16))))&m,t+1,R)
    return m
def pine_at(c,ox,oy,tiers,rng,R,dark=0,fill=True):
    """tiers = (꼭대기 y, 반폭, 처짐, 가지 수). 아래층부터 그려 위층이 아래층을 덮는다. 맨 위는 뾰족한 순"""
    K=len(tiers); y0,yn=tiers[0][0],tiers[-1][0]+tiers[-1][2]*.62
    if fill:                                                 # 가지 뒤의 짙은 속: 층 사이로 땅이 비치지 않게
        c.tone(c.mask([(ox-1,oy+y0+4),(ox+1,oy+y0+4),(ox+tiers[-1][1]*.62,oy+yn),(ox-tiers[-1][1]*.62,oy+yn)]),0,R)
    for k,(y,hw,dr,n) in reversed(list(enumerate(tiers))):
        P=[min(1,max(-1,((i+(.0 if n%2 else 0))/(n-1))*2-1+(rng.rand()-.5)*.34*(0<i<n-1))) for i in range(n)]
        for v in sorted(P,key=lambda q:-abs(q-.08)):
            e=1-abs(v)**2.0*.36+(rng.rand()-.5)*.12; x1=ox+v*hw; y1=oy+y+dr*e; r=v+(rng.rand()-.5)*.35
            bough(c,ox+v*hw*.12,oy+y+abs(v)*2,x1,y1,5.4+hw*.08,max(1,(2 if r<.50 else 1)-dark),rng,R,-.12+.30*k/K,lit=r<.22 or r>=.50)
    m=c.mask([(ox-.5,oy-1),(ox+.5,oy-1),(ox+3,oy+9),(ox+1,oy+12),(ox-2,oy+11),(ox-3,oy+8)]); c.tone(m,max(1,2-dark),R); c.tone(m&(np.arange(c.w)[None,:]<ox),3-dark,R)
PINES=[
 dict(w=70,H=120,t=[(4,8,13,3),(13,14,16,4),(26,20,18,5),(41,26,19,6),(57,30,20,7),(74,33,21,8)]),                      # 반듯한 나무
 dict(w=66,H=120,t=[(4,6,12,3),(12,11,14,4),(23,16,15,5),(35,20,16,4),(48,24,17,5),(62,27,18,6),(77,30,19,7)]),        # 홀쭉한 나무
 dict(w=76,H=120,t=[(4,9,16,3),(17,18,20,4),(35,26,22,5),(54,32,23,6),(74,36,23,7)]),                                  # 층이 뚜렷한 나무
 dict(w=83,H=120,t=[(4,10,16,3),(17,20,20,4),(34,29,21,7),(53,36,22,8),(73,40,23,9)]),                                 # 넓게 퍼진 나무
 dict(w=68,H=120,t=[(4,7,14,3),(17,14,14,4),(33,21,14,5),(49,24,15,4),(64,31,14,7),(81,26,17,6)]),                     # 층이 들쭉날쭉한 늙은 나무
 dict(w=78,H=120,twin=1,t=[(4,7,13,3),(14,13,15,4),(28,18,17,5),(43,23,18,6),(59,26,19,5),(76,28,20,8)]),              # 큰 나무와 작은 나무
]
def pine(i,R=PINE4):
    o=PINES[i]; c=C(o['w']+30,o['H']+14); rng=np.random.RandomState(31+i*5); ox=c.w//2; oy=6; fy=oy+o['H']-4; c.foot=(ox,fy)
    def foot(x,y,k=1.0):
        q=c.foot; c.foot=(x,y)
        for p,w,t,ph in (([(8*k,-1),(5*k,-5),(3*k,-14),(2,-60)],(3,5,6*k,3),2,1),([(-8*k,-1),(-5*k,-5),(-3*k,-14),(-1,-60)],(3,5,6*k,3),3,2),([(0,0),(0,-7),(0,-18),(0,-80)],(5,5*k,5*k,1.5),2,3)): strand(c,[(x+a,y+b) for a,b in p],w,t,rng=rng,ph=ph)
        c.foot=q
    if o.get('twin'):
        sx=ox+21; foot(sx,fy-5,.75); pine_at(c,sx,oy+12,[(4,5,11,3),(12,10,13,4),(24,14,14,5),(37,18,15,5),(51,20,16,6),(65,21,16,6)],rng,R,dark=1); ox-=7; c.foot=(ox,fy)
    foot(ox,fy); pine_at(c,ox,oy,o['t'],rng,R,fill=i!=4)
    cr=c.t>=0; shade(c,(sh(cr,0,2)|sh(cr,0,5)|sh(cr,1,4))&~cr); shade(c,sh(cr,0,2)&~cr)
    if o.get('twin'): c.foot=(ox+7,fy)                       # 두 나무 사이 (그림자가 둘을 받친다)
    return finish(c)
# ───────────── 덤불 ─────────────
BERRY=['#2a2350','#4a4390','#736cc0','#c3c0ee']                   # 줍는 열매 아이콘(남보라)과 같은 색
BUSHES=[
 dict(bk=[(0,20,14,12)],cl=[(8,13,8,8,-.22),(-8,13,8,8,.06),(0,8,9,7,.2),(12,23,6,8,-.5),(-11,23,7,8,-.02),(1,23,10,8,-.12)]),           # 둥근 덤불
 dict(bk=[(-2,20,12,11),(8,24,8,8)],cl=[(3,14,8,8,-.2),(-6,10,9,9,.18),(11,20,7,7,-.24),(-11,24,7,7,.0),(9,27,8,5,-.5),(-2,25,9,7,-.14)]),    # 한쪽이 높은 덤불
 dict(bk=[(0,23,13,9)],cl=[(6,13,7,7,-.14),(-4,9,8,7,.18),(12,24,6,7,-.42),(-11,20,7,7,.06),(2,19,8,7,.0),(8,27,8,5,-.46),(-6,27,10,6,-.16)]),   # 뭉게뭉게 덤불
]
def bush(i,R=LEAF4['봄']):
    o=BUSHES[i%3]; c=C(56,48); ox,oy=28,5; fy=oy+33; c.foot=(ox,fy); rng=np.random.RandomState((5,21,11)[i%3])
    for x,y,a,b in o['bk']: clump(c,ox+x,oy+y,a,b,rng,-9,R=R,r=2.6,flat=True)
    c.tone(c.t==1,0,R); bk=c.opaque(); M=np.zeros_like(bk)
    for x,y,a,b,k in o['cl']: M|=clump(c,ox+x,oy+y,a-.4,b,rng,k,R=R,r=2.6,gap=1,dens=.5)
    air=bk&~M; c.a[air]=0; c.t[air]=-1; Y,X=np.mgrid[0:c.h,0:c.w]
    low=c.opaque()&(Y>fy-1-((X-ox)/12.5)**4); c.a[low]=0; c.t[low]=-1                            # 땅에 앉은 자리: 양 끝이 둥글게 들린다
    q=c.opaque()&(c.t>=1)&~sh(c.opaque(),0,-3); c.tone(q&(c.t>1),1,R); q=c.opaque()&(c.t>=0)&~sh(c.opaque(),0,-2)&(abs(X-ox)<11); c.tone(q,0,R)
    if i>=3:                                                 # 열매: 두세 알씩 송이로
        P=[]; k=0; ys,xs=np.where((c.t>=1)&(np.arange(c.h)[:,None]<fy-5)&(np.arange(c.h)[:,None]>oy+3)); g=np.random.RandomState(40+i)
        while len(P)<6 and k<3000:
            j=g.randint(len(xs)); x,y=int(xs[j]),int(ys[j]); k+=1
            if c.t[y-2:y+4,x-3:x+5].min()>=0 and all(math.hypot(x-a,(y-b)*1.15)>9.4 for a,b in P): P.append((x,y))
        for n,(x,y) in enumerate(P):
            B=[(0,0),(3,1),(1,3)] if n%3==0 else [(0,0),(2,2)] if n%3==1 else [(0,1),(3,0)]
            ink=np.zeros((c.h,c.w),bool)
            for a,b in B: ink[y+b-1:y+b+2,x+a-1:x+a+2]=True
            c.tone(dil(ink)&~ink&(c.t>=0),0,R)
            for a,b in B:
                X,Y=x+a,y+b; c.rect(X-1,Y-1,3,3,BERRY[1]); c.px(X+1,Y+1,BERRY[0]); c.px(X,Y+1,BERRY[0]); c.px(X+1,Y,BERRY[0]); c.px(X,Y,BERRY[2]); c.px(X-1,Y,BERRY[2]); c.px(X,Y-1,BERRY[2]); c.px(X-1,Y-1,BERRY[3])
    m=c.opaque(); y=int(np.where(m)[0].max())
    while m[y].sum()<8: c.a[y]=0; c.t[y]=-1; y-=1                    # 밑으로 삐져나온 한두 칸은 깎는다
    c.foot=(ox,y)
    return finish(c)
# ───────────── 바위 ─────────────
K=['#2e272b','#4a4346','#645b58','#807670','#9b9284','#b7ae9b','#d2cab4']      # STONE을 조금 밝고 덜 누렇게: 풀밭 위에서 또렷하게
def rk(c,pts,top,side,ridge=(),crack=(),chip=()):
    """바위 하나: 앞면 바탕, 밝은 윗면, 어두운 오른쪽 면. ridge = 윗면과 앞면이 만나는 밝은 모, crack = 금, chip = (점들, 톤) 깨진 면"""
    m=c.mask(pts); old=c.opaque()&~m; c.fill((dil(m)|sh(m,1,1))&old,K[0])
    c.fill(m,K[3]); c.fill(c.mask(side)&m,K[2]); c.fill(c.mask(top)&m,K[4])
    c.fill(m&~sh(m,0,-1)&~sh(m,0,1),K[1]); lo=m&~sh(m,0,-2); c.fill(lo&~c.mask(side),K[2]); c.fill(lo&c.mask(side),K[1]); c.fill(m&~sh(m,-1,0)&c.mask(side),K[1])
    for p,t in chip: c.fill(c.mask(p)&m,K[t])
    up=m&~sh(m,0,1)&c.mask(top); c.fill(up,K[5])
    for L,t in ((ridge,5),(crack,1)):
        for l in L:
            for (x0,y0),(x1,y1) in zip(l,l[1:]):
                n=max(abs(x1-x0),abs(y1-y0),1)
                for i in range(n+1):
                    x,y=round(x0+(x1-x0)*i/n),round(y0+(y1-y0)*i/n)
                    if 0<=x<c.w and 0<=y<c.h and m[y,x]: c.px(x,y,K[t])
    return m
def moss(c,pts,rng,R,drip=()):
    """이끼(겨울엔 눈): 위에 얹힌 도톰한 덩이, 아랫자락이 둥글게 늘어진다"""
    m=c.mask(pts)
    for x,y,r in drip: m|=disc(c,x,y,r,r)
    m&=c.opaque(); c.fill(sh(m,0,1)&~m&c.opaque(),K[1]); c.tone(m,2,R); c.tone(m&~sh(m,0,-1),1,R); c.tone(m&~sh(m,-1,0),1,R); c.tone(m&~sh(m,0,2)&sh(m,-2,0),3,R)
def rock(i,R=LEAF4['봄']):
    c=C(50,40); rng=np.random.RandomState(i); ox=5; oy=5
    P=lambda *a:[(x+ox,y+oy) for x,y in a]
    if i==0:                                                 # 세 덩이가 기댄 바위
        rk(c,P((8,4),(12,1),(18,0),(22,3),(24,9),(24,22),(6,22),(6,9)),P((8,4),(12,1),(18,0),(22,3),(20,7),(14,8),(7,8)),P((20,7),(22,2),(26,9),(26,24),(19,24)),[P((7,8),(13,8),(20,7))],[P((13,9),(14,13),(12,16))],[(P((8,10),(11,10),(10,14),(8,13)),4)])
        rk(c,P((1,14),(4,11),(10,11),(13,14),(14,19),(13,25),(2,25),(0,20)),P((1,14),(4,11),(10,11),(13,14),(9,16),(2,16)),P((10,16),(13,13),(15,19),(14,26),(10,26)),[P((2,16),(9,16))],(),[(P((3,18),(6,18),(5,21),(3,20)),4)])
        rk(c,P((16,15),(20,12),(25,13),(28,17),(28,25),(15,25),(14,20)),P((16,15),(20,12),(25,13),(27,16),(23,18),(15,18)),P((23,18),(27,15),(30,18),(30,26),(23,26)),[P((15,18),(23,18))],[P((19,19),(18,22))])
        moss(c,P((8,4),(12,1),(17,0),(18,3),(13,5),(8,6)),rng,R,[(ox+10,oy+6,2)])
    if i==1:                                                 # 이끼 얹은 둥근 바위
        rk(c,P((1,14),(4,7),(9,2),(16,0),(22,2),(26,7),(28,14),(28,21),(25,25),(4,25),(0,21)),P((1,14),(4,7),(9,2),(16,0),(22,2),(24,6),(18,10),(9,11)),P((20,9),(24,4),(30,12),(30,26),(19,26),(22,18)),[P((2,13),(9,11),(18,10),(23,6))],[P((13,12),(12,16),(14,19))],[(P((4,15),(9,14),(8,19),(4,19)),4),(P((15,20),(19,19),(18,23),(15,23)),2)])
        moss(c,P((5,6),(9,2),(16,0),(22,2),(24,5),(20,6),(12,7),(6,8)),rng,R,[(ox+8,oy+8,2.4),(ox+14,oy+7,2.6),(ox+20,oy+6,2.4)])
    if i==2:                                                 # 큰 바위와 작은 바위
        rk(c,P((11,9),(15,3),(20,0),(26,1),(31,6),(34,14),(34,25),(10,25),(9,16)),P((11,9),(15,3),(20,0),(26,1),(29,5),(23,9),(12,12)),P((23,9),(29,4),(36,14),(36,26),(25,26),(26,17)),[P((11,12),(23,9),(29,5))],[P((19,11),(20,15),(18,19)),P((29,12),(30,16))],[(P((12,13),(16,13),(16,18),(12,18)),4)])
        rk(c,P((0,18),(4,13),(10,12),(14,15),(16,20),(15,25),(1,25)),P((0,18),(4,13),(10,12),(14,15),(10,17),(1,19)),P((11,17),(14,14),(18,20),(17,26),(11,26)),[P((1,19),(10,17),(14,15))],(),[(P((3,20),(6,20),(5,23),(2,23)),4)])
        moss(c,P((20,0),(26,1),(31,6),(32,9),(27,7),(22,4)),rng,R,[(ox+25,oy+6,2.2),(ox+30,oy+9,2)])
    if i==3:                                                 # 선돌
        rk(c,P((3,6),(6,1),(11,0),(15,3),(16,10),(18,18),(18,26),(1,26),(0,18),(2,12)),P((3,6),(6,1),(11,0),(15,3),(12,6),(4,8)),P((11,7),(15,2),(17,10),(20,18),(20,27),(12,27),(12,16)),[P((3,8),(11,6),(14,4))],[P((8,8),(7,13),(9,17),(8,21))],[(P((3,10),(5,10),(5,17),(2,18)),4),(P((13,14),(16,16),(15,21),(13,20)),3)])
        moss(c,P((8,0),(12,0),(15,3),(16,9),(13,8),(11,4)),rng,R,[(ox+14,oy+9,1.8)]); moss(c,P((0,21),(4,22),(6,26),(0,27)),rng,R)
    if i==4:                                                 # 금 가서 갈라진 바위
        rk(c,P((14,9),(17,3),(21,0),(25,3),(28,9),(29,18),(28,25),(12,25)),P((14,9),(17,3),(21,0),(25,3),(24,7),(18,10)),P((21,9),(25,2),(30,8),(31,26),(21,26)),[P((14,11),(18,10),(24,6))],(),[(P((15,13),(18,12),(18,18),(15,18)),4)])
        rk(c,P((1,13),(5,8),(10,7),(14,10),(14,17),(16,25),(2,25),(0,19)),P((1,13),(5,8),(11,7),(14,10),(10,13),(2,15)),P((10,13),(14,9),(16,14),(17,26),(11,26)),[P((2,15),(10,13),(14,11))],[P((6,15),(7,19),(5,22))],[(P((2,17),(5,16),(4,20),(2,20)),4)])
    if i==5:                                                 # 넓적한 바위
        rk(c,P((1,13),(3,7),(8,2),(14,0),(20,1),(24,6),(26,12),(26,25),(4,25),(0,20)),P((1,13),(3,7),(8,2),(14,0),(20,1),(23,5),(18,8),(9,10),(2,14)),P((18,9),(23,5),(28,12),(28,26),(20,26),(20,16)),[P((2,14),(9,10),(18,8),(23,5))],[P((10,11),(12,15),(10,19),(11,22))],[(P((3,16),(8,13),(8,18),(3,20)),4),(P((13,14),(17,12),(18,18),(14,19)),4)])
        rk(c,P((20,14),(26,10),(32,11),(36,16),(36,22),(34,25),(17,25),(16,20)),P((20,14),(26,10),(32,11),(35,15),(28,17),(18,18)),P((28,17),(35,14),(38,18),(38,26),(28,26)),[P((18,18),(28,17),(35,15))],[P((24,18),(23,22))],[(P((19,20),(22,19),(21,23),(18,23)),4)])
        moss(c,P((3,7),(8,2),(14,0),(16,2),(12,5),(6,8),(3,11)),rng,R,[(ox+7,oy+8,2.2)]); moss(c,P((26,10),(32,11),(35,15),(31,15),(26,13)),rng,R,[(ox+29,oy+15,1.8)])
    m=c.opaque(); ys,xs=np.where(m); y0,y1=ys.min(),ys.max()
    for y in range(y0,y0+3):                                 # 꼭대기의 한두 칸짜리 뿔은 깎는다
        if c.opaque()[y].sum()<4: c.a[y]=0; c.t[y]=-1
        else: break
    for x in np.where(m.any(0))[0]:                          # 어깨에 솟은 외톨이 칸도 깎는다
        y=int(np.where(c.opaque()[:,x])[0].min())
        if not c.opaque()[y,x-1] and not c.opaque()[y,x+1] and c.opaque()[y+1,x]: c.a[y,x]=0; c.t[y,x]=-1
    for y,n in ((y1,3),(y1-1,1)):                            # 밑모서리를 둥글린다
        r=np.where(c.opaque()[y])[0]; c.a[y,r[:n]]=0; c.a[y,r[-n:]]=0; c.t[y,r[:n]]=-1; c.t[y,r[-n:]]=-1
    c.foot=((int(xs.min())+int(xs.max())+1)//2,int(y1)); return finish(c)
# ───────────── 그루터기 ─────────────
CUT=['#8a5a34','#b98450','#d9ad74','#efcf9a','#fae6bd']
def stump(i):
    c=C(44,38); ox,fy=22,31; c.foot=(ox,fy); rng=np.random.RandomState(90+i)
    w,h=[(10,18),(9,16),(10,19),(10,18),(10,17),(9,19)][i]; ty=fy-h; f=1 if i%2 else -1
    roots=[[(11*f,-1,4),(8*f,-5,6),(6*f,-11,8)],[(-12*f,0,4),(-8*f,-4,7),(-6*f,-11,8)],[(6*f,1,4),(4*f,-5,7),(3*f,-11,8)],[(-5*f,1,3),(-3*f,-4,7),(-2*f,-11,8)]]
    if f<0: roots=[roots[0],roots[2],roots[1],roots[3]]
    for k,q in enumerate(roots): 
        p=[(ox+x,fy+y) for x,y,_ in q]+[(ox+(w-4)*(1 if q[-1][0]>0 else -1)*(1 if abs(q[-1][0])>4 else .3),ty+2)]; strand(c,p,[z for *_,z in q]+[7],3 if q[0][0]<-3 else 2,rng=rng,ph=k,sep=1)
    top=disc(c,ox-.5,ty,w+.6,4.4); body=disc(c,ox-.5,ty+1.6,w+.6,4.4); c.fill(body,BARK[1]); c.fill(top,CUT[1]); c.fill(disc(c,ox-.5,ty,w-.6,3.5),CUT[3])
    c.fill(top&~sh(top,0,-1)&~disc(c,ox-.5,ty,w-.6,3.5),CUT[0])
    e=disc(c,ox-.5,ty,w-2.6,2.5)&~disc(c,ox-.5,ty,w-3.8,1.6); c.fill(e,CUT[2]); c.fill(disc(c,ox-1,ty-.2,w-6.0,.9),CUT[2]); c.px(ox-1,ty,CUT[1]); c.px(ox,ty,CUT[1]); c.rect(ox-w+3,ty-2,4,1,CUT[4])
    if i==0: c.pts([(ox+2,ty+1),(ox+3,ty+1),(ox+4,ty+2),(ox+5,ty+2),(ox+6,ty+3)],CUT[0])                          # 마른 금
    if i==1:                                                 # 베다 남은 결 (뒤쪽 가시)
        c.poly([(ox+3,ty-3),(ox+4,ty-7),(ox+6,ty-5),(ox+7,ty-8),(ox+8,ty-2),(ox+6,ty-1)],BARK[2]); c.pts([(ox+4,ty-5),(ox+4,ty-4),(ox+7,ty-6),(ox+7,ty-5),(ox+7,ty-4)],CUT[2])
    if i==2:                                                 # 옆구리에 붙은 버섯
        for x,y,q in ((5,-9,3),(7,-6,3)): c.fill(disc(c,ox+x,fy+y,q+.9,2.2),BARK[0]); c.fill(disc(c,ox+x,fy+y-.4,q,1.6),'#d9ad74'); c.rect(ox+x-2,fy+y-2,4,1,'#f3dcae'); c.rect(ox+x-2,fy+y+1,5,1,'#a8794c')
    if i==3: c.fill(disc(c,ox+1,ty+.4,3.6,1.7),BARK[1]); c.fill(disc(c,ox+1.4,ty+.8,2.6,1.1),BARK[0])             # 속이 빈 그루터기
    if i==4:                                                 # 도끼 자국
        c.poly([(ox-6,ty+2),(ox-1,ty+3),(ox-2,ty+6),(ox-6,ty+4)],CUT[2]); c.line(ox-6,ty+4,ox-2,ty+6,BARK[0]); c.line(ox-5,ty+3,ox-2,ty+4,CUT[3])
    if i==5: c.pts([(ox-6,ty+1),(ox-5,ty+1),(ox-4,ty)],CUT[0]); c.pts([(ox+4,ty-1),(ox+5,ty-1),(ox+6,ty-2)],CUT[0]); c.fill(disc(c,ox-5,fy-8,1.6,2.2),BARK[0]); c.px(ox-6,fy-9,BARK[3])   # 옹이
    return finish(c)
# ───────────── 들풀 ─────────────
G=['#26351f','#3d592c','#587a38','#7d9d49','#a6bd66']             # 풀잎: 나무보다 살짝 맑고 풀밭보다 짙다
def lf(c,p,w,t=2,R=G,mid=True): leaf(c,p,w,R+[R[-1]],mid,t)
def stem(c,p,R=G):
    for (x0,y0),(x1,y1) in zip(p,p[1:]): c.line(x0,y0,x1,y1,R[1])
def head(c,x,y,g,pal,edge=G[0]):
    """꽃송이 하나를 글자 그림으로 찍는다. 잎과 겹치는 둘레는 짙게"""
    ink=np.zeros((c.h,c.w),bool)
    for j,r in enumerate(g):
        for i,ch in enumerate(r):
            if ch!='.': ink[y+j,x+i]=True
    c.fill(dil(ink)&~ink&c.opaque(),edge)
    for j,r in enumerate(g):
        for i,ch in enumerate(r):
            if ch!='.': c.px(x+i,y+j,pal[ch])
def fan(c,L,w,t=1,R=G,mid=False,x0=13,B=21):
    """밑동 (x0, B)에서 퍼지는 잎들. L = (끝 x, 끝 y, 휨)을 뒤에서 앞 순서로"""
    for x,y,k in L: lf(c,[(x0+(x-x0)*.12,B),((x0+x)/2,(B+y)/2-k),(x,y)],w,t,R,mid)
def flower(k):
    c=C(27,26); B=21; X=13                                   # 발치 가운데 (13, 21). 잎은 낮고 어둡게, 꽃만 또렷하게
    def up(x,y,g,p): stem(c,[(X+(x+2-X)//3,B-2),(x+2,y+3)]); head(c,x,y,g,p)
    c.rect(X-3,B-1,7,2,G[1])
    if k==0:                                                 # 들국화: 주걱잎
        p=dict(w='#ebe3cd',s='#b9ae98',y='#d3a03a',o='#a0702c')
        fan(c,[(8,14,1),(19,15,1),(4,18,1),(22,18,1),(13,15,0)],3.4,2); fan(c,[(8,21,1),(18,21,1)],3.2,1)
        g=[".ww.w.","wwwwww","wwyyws",".woyws",".s.ss."]; h=[".w.w.","wwyww","wyows",".sws."]
        up(3,9,h,p); up(17,7,h,p); up(9,4,g,p); up(11,12,h,p)
    if k==1:                                                 # 개양귀비: 가는 잎
        p=dict(r='#9c3a30',R='#bd5443',h='#d8836a',d='#6b2524',k='#2f1a1c')
        fan(c,[(7,13,0),(19,13,0),(4,17,1),(22,17,1),(10,15,0),(17,16,0)],2.6,2)
        g=[".rRRr..","rRkkRr.","RhRRRrd","rhRRrrd",".rRrrd.","..ddd.."]
        stem(c,[(13,19),(13,6)]); c.rect(12,4,3,4,G[2]); c.rect(12,4,1,3,G[3]); c.px(14,7,G[1])           # 꽃봉오리
        up(2,8,g,p); up(17,7,g,p); up(9,12,g,p)
    if k==2:                                                 # 방울꽃: 활처럼 휜 꽃대
        p=dict(b='#565f98',B='#7a85bc',H='#aab2d8',d='#3b3f70')
        fan(c,[(5,13,0),(22,14,0),(3,18,1),(23,18,1)],3.0,2)
        g=[".B.","HBb","HBb","b.d"]
        for L,Q in (([(12,20),(12,12),(10,6),(6,5)],((3,7),(7,7),(9,12))),([(14,20),(15,12),(18,8),(21,8)],((20,10),(16,10),(14,15)))):
            stem(c,L)
            for x,y in Q: head(c,x,y,g,p)
    if k==3:                                                 # 미나리아재비: 작고 노란 다섯 잎 꽃
        p=dict(y='#c79a34',Y='#dfbd52',h='#f2e096',o='#946a24')
        fan(c,[(7,15,1),(19,15,1),(4,19,1),(22,19,1),(13,16,0)],3.6,2)
        g=[".Yy.","hYYy","YoYy",".yy."]
        for x,y in ((3,10),(8,5),(14,8),(19,11),(10,13)): up(x,y,g,p)
    if k==4:                                                 # 제비꽃: 낮은 심장꼴 잎
        p=dict(v='#66498a',V='#8767ab',h='#ae90c8',y='#dcb450',d='#453060')
        fan(c,[(7,16,1),(20,16,1),(13,14,0),(4,20,1),(22,20,1),(9,20,0),(17,20,0)],4.2,2)
        g=["hV.Vv","VVVVv",".VyVd",".vVd."]
        for x,y in ((4,10),(11,7),(18,11),(11,14)): up(x,y,g,p)
    if k==5:                                                 # 토끼풀: 세 갈래 잎
        p=dict(p='#b98299',P='#d1a5b4',h='#ead2d2',q='#8c5c76')
        T=[".aa.aa.","abbabba","aabbbaa",".aabaa.","..aca..","...c..."]; c.fill(c.mask([(8,B),(18,B),(18,17),(8,17)]),G[1])
        for x,y,t in ((5,12,1),(15,12,1),(2,15,2),(18,15,2),(6,16,2),(14,16,2),(10,14,2)): head(c,x,y,T,{'a':G[t],'b':G[t+1],'c':G[1]})
        g=[".PhP.","PhPPp","hPpPq","pPpqq",".qqq."]
        for x,y in ((3,6),(11,3),(18,7)): up(x,y,g,p)
    if k==6:                                                 # 수레국화: 곧은 줄기에 가는 잎
        p=dict(b='#465d94',B='#6881b6',h='#9db3d6',k='#33305e')
        fan(c,[(7,12,0),(19,12,0),(4,16,0),(22,16,0),(11,14,0),(16,15,0),(6,20,1),(20,20,1)],2.3,2)
        g=[".hB.Bb.","hBBhBBb",".BkkBb.","bBbkbbb",".b.bb.."]
        for x,y in ((2,8),(16,7),(9,3)): up(x,y,g,p)
    if k==7:                                                 # 민들레: 땅에 붙은 톱니잎, 하나는 홀씨
        p=dict(y='#c79530',Y='#dcb548',h='#eed683',o='#8f6220',w='#e6dfcf',g='#b7ae9c',k='#857658')
        fan(c,[(6,15,0),(20,15,0),(3,19,1),(23,19,1),(9,16,0),(17,16,0),(8,21,1),(18,21,1)],2.8,2)
        for x,y in ((5,20),(8,18),(20,19),(17,18),(22,21),(3,21)):
            if c.a[y,x,3]: c.px(x,y,G[1])
        g=[".YhY.","YhYhy","hYyYo","yYoyo",".yoy."]; u=[".www.","wwgww","wgkgg","wwggw",".wgg."]
        up(3,9,g,p); up(17,8,g,p); up(10,3,u,p)
    return c.outline()
MINT=['#1f3a34','#34614f','#4f8a6a','#7ab58c','#b9dcae']          # 약초: 줍는 아이콘과 같은 푸른 풀빛
def herb(small=False):
    c=C(27,28); B=23; X=13; p=dict(w='#f0ecf4',v='#b8a4d4',d='#7a66a0')
    if small:                                                # 막 돋은 싹
        c.rect(X,17,1,B-16,MINT[1])
        for a,t in (([(X,22),(9,20),(6,18)],2),([(X,22),(17,20),(20,18)],1),([(X,20),(X,17),(X,14)],2)): lf(c,a,3.6,t,MINT)
        return c.outline()
    for x,y in ((X-6,11),(X+6,12),(X,9)): c.line(X,B-3,x,y,MINT[1])                             # 꽃대 셋
    for y,r,u,w in ((15,6,4,3.6),(22,7,0,4.0),(19,10,4,4.6)):                                # 마주난 뾰족한 잎
        for q in (1,-1): lf(c,[(X+q,y),(X+q*r*.5,y-u*.35),(X+q*r,y-u)],w,2 if q<0 else 1,MINT)
    lf(c,[(X,B),(X,19),(X,13)],4.6,2,MINT)
    I=["..w.",".wvw","wvvd",".vd.","..d."]
    for x,y in ((X-8,7),(X+4,8),(X-2,5)): head(c,x,y,I,p,MINT[0])
    return c.outline()
def shroom():
    c=C(30,28); B=23; K2=['#5c1a1a','#94302a','#bd4a3c','#da7c60']; W=['#a08a72','#cdbd9d','#e9ddc6']
    for x,y in ((4,18),(24,17)): lf(c,[(x+(2 if x<9 else -2),B),(x+(1 if x<9 else -1),B-3),(x,y)],2.4,2,G,False)
    def cap(x,y,rx,ry,sw,sy,dots):
        m=np.zeros((c.h,c.w),bool); a=x-sw//2; m[y:sy+1,a:a+sw]=True; c.fill(dil(m)&~m&c.opaque(),G[0]); c.fill(m,W[1]); c.rect(a,y,1,sy-y+1,W[2]); c.rect(a+sw-1,y,1,sy-y+1,W[0]); c.rect(a,y+1,sw,2,W[0])
        h=disc(c,x,y,rx,ry)&(np.arange(c.h)[:,None]<=y+1); c.fill(dil(h)&~h&c.opaque(),'#3a1a18'); c.fill(h,K2[2]); c.fill(h&~sh(h,-2,-1),K2[1]); c.fill(h&~sh(h,0,-1),K2[1]); c.fill(h&~sh(h,1,2)&(np.arange(c.w)[None,:]<x),K2[3])
        for q,r,w,z in dots: c.rect(x+q,y+r,w,z,'#efe3cf')
    cap(18,15,4.9,4.6,3,B,((-2,-3,2,1),(1,-1,2,1)))
    cap(10,12,6.0,5.8,4,B,((-3,-2,2,1),(0,-4,2,2),(3,-1,1,1),(-1,0,2,1)))
    cap(21,20,3.0,2.8,2,B,((-1,-1,1,1),))
    return c.outline()
def sheet(L,f,Z=4,cols=3,bg='#9b9540',pad=4):
    W=max(o.w for o in L)+2*pad; H=max(o.h for o in L)+2*pad; r=-(-len(L)//cols); b=C(W*cols,H*r); b.a[:]=rgb(bg)
    for k,o in enumerate(L): b.paste(o,k%cols*W+(W-o.w)//2,k//cols*H+H-pad-o.h)
    b.save(f,Z)
# ───────────── 저장 ─────────────
OBJ={**{f'flower{k}':(lambda k=k: flower(k)) for k in range(8)},'herb':herb,'herb_small':lambda: herb(True),'shroom':shroom}
PROP=(('oak',oak),('apple',apple),('pine',pine),('bush',bush),('rock',rock),('stump',stump))
def loose(c):
    """잎 사이로 드러난 가지 가운데 줄기와 이어지지 않은 조각은 짙은 잎으로 메운다 (붉은 점처럼 보인다). 사과(2 · 5칸 조각)는 그대로"""
    L=c.a[...,:3].astype(int); w=(c.a[...,3]>0)&(c.t<0)&(L[...,0]*4>L[...,1]*5)&(L[...,0]<215)&(L[...,1]<130)&~((L[...,0]>150)&(L[...,1]<70)); lab,n=ndi.label(w,np.ones((3,3))); base=set(np.unique(lab[-4:]))
    for k in range(1,n+1):
        m=lab==k
        if k not in base and m.sum() not in (2,5): c.t[m]=0
def save_prop(c,f):
    """잎 칸은 번호(알파 255), 나머지 색은 언제나 알파 254. 잎이 하나도 없는 그림(그루터기)도 254라야 게임이 색으로 읽는다"""
    if os.path.basename(f)[:3] in('oak','app'): loose(c)
    a=c.a.copy(); m=c.t>=0; a[(a[...,3]>0)&~m,3]=254; a[m]=np.stack([c.t[m]]*3+[np.full(m.sum(),255)],1); os.makedirs(os.path.dirname(f),exist_ok=True); Image.fromarray(a).save(f)
if __name__=='__main__':
    here=os.path.join(os.path.dirname(os.path.abspath(__file__)),'out_nature','tex'); out=sys.argv[1] if len(sys.argv)>1 else None; J={}; L={}
    for n,g in PROP:
        for i in range(6):
            o=L[n,i]=g(i); save_prop(o,os.path.join(here,'props',f'{n}{i}.png')); J[f'{n}{i}']=dict(w=o.w,h=o.h,ax=o.foot[0],ay=o.foot[1],leaf=n!='stump')
    json.dump(J,open(os.path.join(here,'props','props.json'),'w',encoding='utf8'),indent=0)
    Q={k:g() for k,g in OBJ.items()}
    for k,o in Q.items(): o.save_tex(os.path.join(here,'obj',k+'.png'))
    json.dump({k:dict(w=o.w,h=o.h) for k,o in Q.items()},open(os.path.join(here,'obj','obj.json'),'w',encoding='utf8'),indent=0)
    if out:
        for n in ('oak','apple','pine'): sheet([L[n,i] for i in range(6)],os.path.join(out,n+'.png'),4,3)
        sheet([L[n,i] for n in ('bush','rock','stump') for i in range(6)],os.path.join(out,'small.png'),6,6); sheet(list(Q.values()),os.path.join(out,'obj.png'),6,6)
        W=['봄','여름','가을','겨울']; P={'봄':PINE4,'여름':PINE4,'가을':['#22362a','#2e4c36','#3e6242','#527a4c'],'겨울':['#1e3428','#3a5a48','#c8d4d8','#f2f6f8']}   # game/render.js PINE4
        for q in W: sheet([oak(1,LEAF4[q]),oak(5,LEAF4[q]),apple(3,LEAF4[q]),pine(3,P[q]),pine(5,P[q]),bush(1,LEAF4[q]),bush(5,LEAF4[q]),rock(1,LEAF4[q])],os.path.join(out,f'season_{W.index(q)}.png'),3,8,{'겨울':'#dfe6e8'}.get(q,'#9b9540'))
        S4=[Image.open(os.path.join(out,f'season_{k}.png')) for k in range(4)]; b=Image.new('RGB',(S4[0].width,sum(i.height for i in S4))); y=0
        for i in S4: b.paste(i,(0,y)); y+=i.height
        b.save(os.path.join(out,'seasons.png')); [os.remove(os.path.join(out,f'season_{k}.png')) for k in range(4)]
