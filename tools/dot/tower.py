"""마탑 여섯(땅 · 불 · 서리 · 빛 · 풀 · 바람) · 짐수레와 손님 마차 · 마을 시설.
  python tools/dot/tower.py tools/dot/out_tower [눈으로 볼 시트 폴더]
탑은 모두 같은 식구다: 정면에서 살짝 내려다본 둥근 돌탑. 돌 줄이 앞으로 휘고(가운데가 낮다), 가장자리로 갈수록 돌이 좁아지고,
왼쪽 위가 밝다. 꼭대기와 발치, 돌 색은 속성마다 다르다. 색은 모두 실제 색(색 번호 칸 없음)."""
from kit import *
ROCK=['#2c2420','#4b3d33','#6a5745','#89735a','#a89072','#c9b18c','#e2cfa8']        # 땅: 누런 사암
CLIFF=['#2a2628','#453e3c','#625850','#7f7263','#9c8d77','#bcac8f','#d6c8a6']       # 땅: 솟은 바위
BASALT=['#1e1519','#34262a','#4c393b','#665050','#816a63','#9e877a','#b9a391']      # 불: 검붉은 현무암
RIME=['#2a3242','#45556b','#647890','#879db0','#aec2cc','#d2e0e2','#f0f6f2']        # 서리: 푸른 돌
ICE=['#28466a','#3f709a','#66a2c4','#9acfe0','#c9ecf0','#ffffff']
SNOW=['#8fa9bf','#c3d5de','#e6eef0','#ffffff']
CREAM=['#4f4138','#83715f','#ae9c82','#d0bf9e','#e6d9b8','#f5ecd2','#fffaea']       # 빛: 크림색 돌
GOLD=['#573612','#8d5c1c','#c48829','#e8b548','#ffdc7e','#fff5c8']
MOSSY=['#272a24','#414638','#5b614c','#777d62','#949a78','#b3b893','#cdd1ae']       # 풀: 이끼 낀 돌
CHALK=['#38302f','#605449','#877a68','#ab9c84','#ccbea2','#e4dabf','#f6f0dc']       # 바람: 흰 돌
TEAL=['#17353a','#245056','#36747a','#54989a','#82bdb8','#b7dfd4']
BLOOM=['#6b2c4a','#a94873','#dc7f9f','#f8bdc8','#fff0ee']

# ───────────────────────────── 둥근 몸
def lit(th):
    """각도(-90 왼쪽 끝 … 90 오른쪽 끝) → 돌 밝기. 빛은 왼쪽 위라 가장 밝은 곳은 -40도 언저리"""
    return 4 if -64<th<-16 else 3 if th<12 else 2 if th<43 else 1
def sagf(cx,h,k=.16):
    """앞으로 휘는 깊이: 가운데가 낮고 양 끝이 높다"""
    def f(x): u=min(1,abs(x-cx)/(h+.5)); return int(round(k*h*math.sqrt(1-u*u)))
    return f
def drum(c,cx,y0,y1,hw,R,ch=(8,7,8),sw=(12,9,14,10),k=.16,seed=1,var=(0,0,0,0,1,0,-1),hs=None,lev=lit,chip=.3,mort=0,flat=False):
    """둥근 돌벽. (cx, y0…y1)은 양 끝에서 잰 높이, hw(y)는 반너비. 돌려주는 것: 줄눈 마스크"""
    H=hw if callable(hw) else (lambda y:hw)
    rng=np.random.RandomState(seed); S=sagf(cx,hs or H((y0+y1)/2),k); M=np.zeros((c.h,c.w),bool); b=y1; r=0; last=[]
    while b>y0:
        a=max(y0,b-ch[r%len(ch)]); hm=H((a+b)/2); best=None
        for _ in range(12):                                   # 위아래 줄의 이음매가 겹치지 않는 나눔을 고른다
            th=[-90-rng.randint(0,int(40*12/hm)+1)]
            while th[-1]<90: th.append(th[-1]+math.degrees(sw[rng.randint(len(sw))]/hm))
            d=min([abs(p-q) for p in th[1:-1] for q in last] or [99]); best=max(best or (-1,),(d,th),key=lambda z:z[0])
        th=best[1]; last=th[1:-1]
        for i in range(len(th)-1):
            t0,t1=max(-90,th[i]),min(90,th[i+1]); tm=(t0+t1)/2; t=lev(tm)+var[rng.randint(len(var))]; t=max(1,min(5,t)); cp=rng.rand()<chip; cu,cv=rng.randint(2,5),rng.randint(2,4)
            for v in range(a,b):
                h=H(v); x0=int(round(cx+h*math.sin(math.radians(t0)))); x1=int(round(cx+h*math.sin(math.radians(t1)))); x1+=(i==len(th)-2); w=x1-x0
                for x in range(x0,x1):
                    q=x-x0; j=v-a; n=b-a; y=v+S(x); jl=(q==w-1 and i<len(th)-2 and w>2)
                    if j==n-1 or jl or (w>5 and n>4 and (q in(0,w-2)) and j in(0,n-2)): kk=mort; M[min(c.h-1,y),x]=True
                    elif j==0: kk=t+1
                    elif q==0 and j<n-3: kk=t+1 if tm<30 else t
                    elif j==n-2 or q==w-2: kk=t-1
                    elif cp and w>8 and n>6 and j==cv and cu<=q<cu+3: kk=t-1
                    else: kk=t
                    c.px(x,y,R[max(0,min(len(R)-1,kk))])
        b=a; r+=1
    return M
def body_mask(c,cx,y0,y1,hw,k=.16,hs=None):
    H=hw if callable(hw) else (lambda y:hw); S=sagf(cx,hs or H((y0+y1)/2),k); m=np.zeros((c.h,c.w),bool)
    for v in range(y0,y1):
        for x in range(cx-int(round(H(v))),cx+int(round(H(v)))+1):
            y=v+S(x)
            if 0<=y<c.h and 0<=x<c.w: m[y,x]=True
    return m
def dim(c,m,R,n=1):
    """이미 찍은 칸을 같은 색표 안에서 n단 어둡게"""
    mp={rgb(R[i])[:3]:rgb(R[max(0,i-n)]) for i in range(len(R))}
    for y,x in zip(*np.where(m)):
        q=tuple(int(v) for v in c.a[y,x,:3])
        if c.a[y,x,3] and q in mp: c.a[y,x]=mp[q]
def hoop(c,cx,y,hw,h,R,sw=11,k=.16,hs=None,joints=True,under=None,lev=lit,seed=2):
    """몸을 두르는 띠(갓돌 · 쇠테 · 금테). 위 모서리 밝고 아래 짙다. under: 밑에 지는 그늘의 색표"""
    S=sagf(cx,hs or hw,k); n=int(round(hw))
    if under: dim(c,np.array([[abs(X-cx)<=n and y+h+S(X)<=Y<y+h+2+S(X) for X in range(c.w)] for Y in range(c.h)]),under,1)
    off=np.random.RandomState(seed).randint(0,max(1,sw))
    for x in range(cx-n,cx+n+1):
        th=math.degrees(math.asin(max(-1,min(1,(x-cx)/(hw+.5))))); t=lev(th); a=int((math.radians(th)*hw+100*sw+off)//sw); b=int((math.radians(math.degrees(math.asin(max(-1,min(1,(x+1-cx)/(hw+.5))))))*hw+100*sw+off)//sw)
        for j in range(h):
            kk=t+1 if j==0 else t-1 if j==h-1 else t
            if joints and a!=b and 0<j: kk=max(0,t-2)
            c.px(x,y+j+S(x),R[max(0,min(len(R)-1,kk))])
        c.px(x,y+h+S(x),R[0])
def corbels(c,cx,y,hw0,hw1,h,R,n=9,wd=6,k=.16):
    """밖으로 내민 층을 받치는 까치발 돌. 사이는 짙은 그늘"""
    S=sagf(cx,hw1,k)
    for j in range(h):
        w=hw0+(hw1-hw0)*(1-j/h)**1.4
        for x in range(cx-int(round(w)),cx+int(round(w))+1): c.px(x,y+j+S(x),R[0])
    for i in range(n):
        th=-78+156*i/(n-1); t=lit(th)
        for j in range(h):
            w=hw0+(hw1-hw0)*(1-j/h)**1.4; xc=cx+w*math.sin(math.radians(th)); ww=max(2,wd*math.cos(math.radians(th))+ .6)
            if j>=h-2: ww=max(1,ww-2)
            a,b=int(round(xc-ww/2)),int(round(xc+ww/2))
            for x in range(a,b): c.px(x,y+j+S(int(round(xc))),R[t+1 if j==0 or (x==a and th<30) else t-1 if x==b-1 or j==h-1 else t])
def merlons(c,cx,y,hw,h,R,ths,wd=11,k=.16,back=False):
    """성가퀴. y는 아래 끝(난간 윗면) 높이. back이면 뒤쪽 난간 안쪽 면(작고 어둡게)"""
    for th in ths:
        s=math.sin(math.radians(th)); xc=cx+hw*s; ww=max(3,wd*math.cos(math.radians(th))+1); a,b=int(round(xc-ww/2)),int(round(xc+ww/2)); a=max(a,int(cx-hw)); b=min(b,int(cx+hw)+1)
        q=int(round(k*hw*math.sqrt(max(0,1-s*s)))); yy=y-q if back else y+q; t=lit(th)-(1 if back else 0)
        if back: t=2
        c.rect(a-1,yy-h-1,b-a+2,h+1,R[0])
        for j in range(h):
            for x in range(a,b): c.px(x,yy-h+j,R[max(0,t+1 if j<2 else t-1 if x==b-1 else t+1 if x==a and th<30 else t)])
        if not back: c.rect(a,yy-h+2,b-a,1,R[max(0,t-1)])
def floor_ell(c,cx,y,hw,col,k=.16):
    m=c.ell(cx-hw,y-int(k*hw),cx+hw,y+int(k*hw)); c.fill(m,col); return m

# ───────────────────────────── 문 · 창
def arch(c,cx,fy,w,h,point=0):
    """아치 모양 칸: 너비 w(홀수), 발 fy(포함), 높이 h. point>0이면 뾰족 아치"""
    r=w//2; cy=fy-h+1+r+point; Y,X=np.mgrid[0:c.h,0:c.w]; d=np.abs(X-cx)
    if point: top=(Y<=cy)&(np.hypot(d+point,(Y-cy)*(r+point)/(r+point))<=r+point+.35)
    else: top=(Y<=cy)&(np.hypot(X-cx,Y-cy)<=r+.35)
    return top|((d<=r)&(Y>cy)&(Y<=fy)),cy
def archring(c,cx,fy,w,h,rw,R,n=7,point=0,jamb=6,t=4):
    """아치 둘레 돌: 위는 쐐기돌 n개, 옆은 문설주 돌. 왼쪽이 밝다"""
    o,cy=arch(c,cx,fy,w+2*rw,h+rw,point); i,_=arch(c,cx,fy,w,h,point); ring=o&~i; Y,X=np.mgrid[0:c.h,0:c.w]; r=w//2+rw
    od,_=arch(c,cx,fy,w+2*rw+2,h+rw+1,point); c.fill(od&~o,R[0])
    ang=np.degrees(np.arctan2(cy-Y+.01,X-cx)); up=Y<=cy
    for q in range(n):
        a0,a1=180*q/n,180*(q+1)/n; m=ring&up&(ang>=a0)&(ang<=a1+.01); tt=t if q>n/2-1 else t-1; c.fill(m,R[tt])
    inn,_=arch(c,cx,fy,w+2,h+1,point); out2,_=arch(c,cx,fy,w+2*rw-2,h+rw-1,point)
    for y,x in zip(*np.where(ring&up)):
        q=min(n-1,int(ang[y,x]*n/180)); tt=t if q>n/2-1 else t-1; e=(ang[y,x]*n/180)%1; w1=n/180*57.3/max(4,math.hypot(x-cx,y-cy))
        if e<w1*1.05 and q>0: c.px(x,y,R[1])
        elif not out2[y,x]: c.px(x,y,R[min(6,tt+1)])
        elif inn[y,x]: c.px(x,y,R[max(0,tt-1)])
    for sx,tt in ((cx-w//2-rw,t),(cx+w//2+1,t-2)):
        y=cy+1; z=0
        while y<=fy:
            hh=min(jamb,fy+1-y)
            for j in range(hh):
                for x in range(rw): c.px(sx+x,y+j,R[max(0,1 if j==hh-1 else tt+1 if j==0 or x==0 and tt>2 else tt-1 if x==rw-1 else tt)])
            y+=jamb; z+=1
    c.fill(i,R[0]); return i,cy
def tdoor(c,cx,fy,R,w=21,h=35,rw=5,n=9,W=TIMB,M=IRON,knob='#e0b04a',t=4):
    """탑 문: 돌 아치 + 세로 널문 + 쇠띠 + 고리. fy는 문지방 윗줄"""
    m,cy=archring(c,cx,fy,w,h,rw,R,n,t=t); r=w//2; Y,X=np.mgrid[0:c.h,0:c.w]
    d,_=arch(c,cx,fy,w-2,h-1); c.fill(d,W[2])
    for x in range(cx-r+1,cx+r):
        j=(x-cx+r-1)%4; col=d&(X==x); c.fill(col,W[1 if j==3 else 4 if j==0 and x<cx+4 else 3 if x<cx+5 else 2])
    s1,_=arch(c,cx,fy+2,w-2,h-1); c.fill(d&~s1,W[1])                    # 아치 밑 그늘
    for y in (fy-h+13,fy-6):
        x0,x1=cx-r+1,cx+r-1; c.rect(x0,y,x1-x0+1,3,M[1]); c.rect(x0,y,x1-x0+1,2,M[3]); c.rect(x0,y,x1-x0-5,1,M[5]);
        for x in (cx-r+3,cx,cx+r-3): c.px(x,y,M[6])
    c.rect(cx+r-6,fy-15,3,5,GOLD[0]); c.rect(cx+r-6,fy-15,3,4,GOLD[2]); c.px(cx+r-6,fy-15,GOLD[4]); c.px(cx+r-5,fy-13,GOLD[0])
def glowwin(c,cx,fy,w,h,R,G,rw=2,point=0,n=5,sill=True,t=4,bars=True):
    """빛나는 좁은 창. G: 어두움 → 밝음 다섯 색"""
    m,cy=archring(c,cx,fy,w,h,rw,R,n,point,jamb=5,t=t); Y,X=np.mgrid[0:c.h,0:c.w]; r=w//2
    g,_=arch(c,cx,fy,w,h,point); c.fill(g,G[2]); inn,_=arch(c,cx+1,fy+1,w,h,point); c.fill(g&~inn,G[0])
    top=g&(Y<fy-h*.62)&inn; c.fill(top,G[1]); low=g&inn&(Y>fy-h*.36); c.fill(low,G[3]);
    core=g&inn&(np.abs(X-cx)<=max(0,r-2))&(Y>fy-h*.3)&(Y<fy); c.fill(core,G[4])
    if bars: c.fill(g&(X==cx),R[0]); c.fill(g&(Y==fy-int(h*.42)),R[0])
    if sill:
        a,b=cx-r-rw-1,w+2*rw+2; c.rect(a,fy+1,b,3,R[min(6,t)]); c.rect(a,fy+1,b,1,R[min(6,t+2)]); c.rect(a,fy+3,b,1,R[1]); c.rect(a,fy+4,b,1,R[0])
def steps(c,cx,y,ws,R,h=4,k=.12):
    """문 앞 둥근 디딤돌. ws: 위부터 반너비"""
    for i,w in list(enumerate(ws))[::-1]:
        S=sagf(cx,w,k)
        for x in range(cx-w,cx+w+1):
            th=math.degrees(math.asin(max(-1,min(1,(x-cx)/(w+.5))))); t=lit(th); yy=y+i*h+S(x)
            c.rect(x,yy-2,1,2,R[min(6,t+1)]); c.px(x,yy,R[t]); c.rect(x,yy+1,1,h-2,R[max(1,t-1)]); c.px(x,yy+h-1,R[0])

# ───────────────────────────── 덩어리 얹기
def over(c,fn,dark=OUT):
    """따로 그린 덩어리를 얹는다. 뒤 그림과 만나는 둘레에만 짙은 선 한 줄 (바깥 둘레는 마지막에 두른다)"""
    L=C(c.w,c.h); fn(L); m=L.opaque(); o=np.zeros_like(m); o[1:]|=m[:-1]; o[:-1]|=m[1:]; o[:,1:]|=m[:,:-1]; o[:,:-1]|=m[:,1:]
    c.fill(o&~m&c.opaque(),dark); c.a[m]=L.a[m]; return m
def prism(c,bx,by,tx,ty,w,R,sf=.72,flip=False,cut=None):
    """얼음 기둥 하나: 밑 (bx,by) → 끝 (tx,ty), 반너비 w. 세 면과 뾰족한 끝"""
    ax,ay=tx-bx,ty-by; L=math.hypot(ax,ay); ux,uy=ax/L,ay/L; nx,ny=-uy,ux      # n: 오른쪽
    P=lambda t,s:(bx+ax*t+nx*s,by+ay*t+ny*s)
    if nx<0: P=lambda t,s:(bx+ax*t-nx*s,by+ay*t-ny*s)
    a,b=-w*.35,w*.4; sl,sm,sr=sf-.05,sf+.03,sf-.02
    q=[([P(0,-w*.8),P(0,a),P(sm,a),P(sl,-w)],4),([P(0,a),P(0,b),P(sf,b),P(sm,a)],3),([P(0,b),P(0,w*.8),P(sr,w),P(sf,b)],2),
       ([P(sl,-w),P(sm,a),P(1,0)],5),([P(sm,a),P(sf,b),P(1,0)],4),([P(sf,b),P(sr,w),P(1,0)],2)]
    def f(l):
        for p,t in q: l.poly(p,R[t])
        l.line(*map(lambda z:int(round(z)),P(0,a)+P(sm,a)),R[5]); l.line(*map(lambda z:int(round(z)),P(sm,a)+P(.98,0)),R[5])
        l.line(*map(lambda z:int(round(z)),P(0,b)+P(sf,b)),R[1]); l.line(*map(lambda z:int(round(z)),P(sf,b)+P(.98,0)),R[1])
        l.line(*map(lambda z:int(round(z)),P(0,w*.8)+P(sr,w)),R[1])
        if w>4:                                                           # 안쪽에 비치는 금
            for t,s in ((.2,.0),(.45,.12)): x,y=map(lambda z:int(round(z)),P(t,w*s)); l.line(x,y,x+max(1,int(w*.25)),y-max(2,int(w*.5)),R[4])
        if cut is not None: l.a[~cut]=0
    return over(c,f,R[0])
def spire(c,b0,b1,by,tx,ty,R,seed=1,n=None,foot=None,pw=.6,clip=None):
    """솟은 바위: 양쪽 어깨가 서로 다른 높이에서 어긋나게 튀어나온다. 왼쪽 면 밝고 오른쪽 면 어둡다"""
    rng=np.random.RandomState(seed); H=by-ty; n=n or max(2,H//24); I_=lambda *z:tuple(int(round(v)) for v in z)
    def side(b,sg,ph):
        g=max(2,abs(b1-b0)*.11); P=[(tx-g*.4,ty)] if sg<0 else [(tx+g*.4,ty+1),(tx+g*1.5,ty+g*1.1)]; sh=[]
        for i in range(n):
            t=(i+ph+rng.uniform(-.10,.10))/n; w=(b-tx)*t**pw; e=(abs(b-tx)*.12+1.2)*min(1,.35+t); y=ty+H*t; P+= [(tx+w-sg*e,y),(tx+w+sg*e*.75,y+2+e*.35)]; sh.append((tx+w-sg*e,tx+w+sg*e*.75,y))
        return P+[(b,by)],sh
    LP,ls=side(b0,-1,.5); RP,rs=side(b1,1,.8); mid=lambda t:tx+((b0+(b1-b0)*.46)-tx)*t**pw
    MP=[(tx,ty)]+[(mid((i+.5)/n)+(1 if i%2 else -1)*(b1-b0)*.05,ty+H*(i+.5)/n) for i in range(n)]+[(mid(1),by+2)]
    QP=[(tx,ty)]+[(x+(RX-x)*.52,y) for (x,y),RX in ((m,tx+(b1-tx)*((m[1]-ty)/H)**pw) for m in MP[1:])]
    def f(l):
        l.poly(LP+MP[::-1],R[4]); l.poly(RP+MP[::-1],R[2]); l.poly(MP+QP[::-1],R[3]); whole=l.opaque()
        for i,(a,o,y) in enumerate(ls):                                   # 왼쪽 어깨: 밝은 턱과 그 밑 그늘 면
            mx=mid((y-ty)/H); l.poly([(a,y-1),(o,y+2),(o+(mx-o)*.55,y+5),(a+(mx-a)*.7,y+1)],R[5]); l.poly([(o+1,y+4),(o+(mx-o)*.5,y+6),(o+(mx-o)*.35,y+H*.14),(o+1,y+H*.10)],R[3])
        for i,(a,o,y) in enumerate(rs):
            mx=mid((y-ty)/H); l.poly([(a,y-1),(o,y+2),(o+(mx-o)*.35,y+4),(a+(mx-a)*.3,y+1)],R[3]); l.poly([(o,y+3),(o+(mx-o)*.4,y+5),(o+(mx-o)*.25,y+H*.2),(o,y+H*.16)],R[1])
        for i in range(len(MP)-1):                                        # 앞 모서리와 갈라진 금
            l.line(*I_(*MP[i],*MP[i+1]),R[5])
            if i and i<len(MP)-1:
                x,y=MP[i]; k=(b1-b0)*.09+2; l.line(*I_(x-1,y+1,x-k,y+k*1.3),R[2]); l.line(*I_(x-k,y+k*1.3,x-k,y+k*2.2),R[2]); l.line(*I_(x+2,y+k,x+k*1.2,y+k*2.1),R[1])
        l.a[~whole]=0
        if clip is not None: l.a[~clip]=0
    return over(c,f,R[0])
def moss(c,x,y,w,R=LEAF,seed=1,t=3):
    """바위 턱에 앉은 이끼 한 줌: 위는 밝고 아래는 들쭉날쭉 늘어진다. 이미 찍은 칸 위에만"""
    rng=np.random.RandomState(seed); d=[max(1,min(5,int(round(2+2.0*math.sin(math.pi*(i+.5)/w)+rng.choice([-1,0,0,1]))))) for i in range(w)]; m=c.opaque()
    for i in range(w):
        yy=y-int(round(1.6*math.sin(math.pi*(i+.5)/w)))
        for j in range(d[i]+1):
            if 0<=yy+j<c.h and 0<=x+i<c.w and m[yy+j,x+i]: c.px(x+i,yy+j,R[t+1 if j==0 and i<w*.7 else t if j<d[i]-1 else t-1 if j<d[i] else 0])
def flame(c,cx,by,w,h,shape=0,base=True):
    """불꽃: 붉은 바깥부터 흰 속까지 다섯 겹"""
    A=[[(-.5,0),(-.5,-.2),(-.42,-.4),(-.36,-.28),(-.27,-.62),(-.2,-.46),(-.08,-.78),(.0,-1),(.1,-.76),(.16,-.56),(.26,-.7),(.32,-.42),(.42,-.5),(.5,-.2),(.48,0)],
       [(-.38,0),(-.38,-.18),(-.29,-.36),(-.2,-.28),(-.08,-.56),(.0,-.78),(.09,-.54),(.17,-.38),(.27,-.44),(.36,-.18),(.36,0)],
       [(-.26,0),(-.26,-.14),(-.16,-.26),(-.06,-.36),(.0,-.56),(.08,-.34),(.18,-.24),(.25,-.12),(.25,0)],
       [(-.15,0),(-.15,-.1),(-.05,-.22),(.0,-.34),(.07,-.2),(.14,-.09),(.14,0)]]
    if shape: A=[[(-x,y) for x,y in p] for p in A]
    def f(l):
        for p,k in zip(A,(2,3,4,5)): l.poly([(round(cx+x*w),round(by+y*h)) for x,y in p],FIRE[k])
        if w>16: l.rect(cx-1,by-2,3,2,FIRE[6])
    return over(c,f,FIRE[0])
def seam(c,M,path,rad=3.0,R=BASALT):
    """줄눈을 따라 흐르는 녹은 금: 길에서 가까운 줄눈만 달아오르고, 옆 돌 모서리에 붉은 빛이 묻는다"""
    Y,X=np.mgrid[0:c.h,0:c.w]; D=np.full((c.h,c.w),99.)
    for (x0,y0),(x1,y1) in zip(path,path[1:]):
        n=max(abs(x1-x0),abs(y1-y0),1)
        for i in range(n+1): D=np.minimum(D,np.hypot(X-(x0+(x1-x0)*i/n),Y-(y0+(y1-y0)*i/n)))
    hot=M&(D<=rad); near=np.zeros_like(hot); near[1:]|=hot[:-1]; near[:-1]|=hot[1:]; near[:,1:]|=hot[:,:-1]; near[:,:-1]|=hot[:,1:]
    c.fill(near&~hot&c.opaque()&~M,FIRE[1]); c.fill(hot,FIRE[2]); c.fill(hot&(D<=rad*.62),FIRE[3]); c.fill(hot&(D<=rad*.3),FIRE[4])
def icicles(c,L,R=ICE):
    """고드름: (x, y, 길이)"""
    for x,y,l in L:
        def f(q):
            w=3 if l>7 else 2
            for j in range(l):
                ww=w if j<l*.45 else 2 if j<l*.75 and w>2 else 1
                q.rect(x,y+j,ww,1,R[3]); q.px(x,y+j,R[5] if j<l*.6 else R[4]);
                if ww>1: q.px(x+ww-1,y+j,R[2])
        over(c,f,R[0])

# ───────────────────────────── 탑
def rim(c):
    """바깥 둘레 한 줄. 먼저 둘레에 닿은 짙은 선을 걷어 내서 테두리가 두 줄이 되지 않게 한다"""
    m=c.opaque(); p=np.pad(m,1); e=~(p[:-2,1:-1]&p[2:,1:-1]&p[1:-1,:-2]&p[1:-1,2:]); k=(c.a[...,:3]==rgb(OUT)[:3]).all(-1); c.a[m&e&k]=0; c.outline(pad=0); d=c.h-1-np.where(c.opaque().any(1))[0].max(); c.a=np.roll(c.a,d,0); return c      # 발은 맨 아랫줄에
def fin(c,w,h=228):
    """바깥 둘레를 두르고 크기를 맞춘다"""
    rim(c); assert (c.w,c.h)==(w,h),(c.w,c.h); return c
def tuft(c,x,y,n=5,R=LEAF,seed=1):
    """발치 풀 한 포기"""
    rng=np.random.RandomState(seed)
    def f(l):
        for i in range(n):
            h=rng.randint(4,8); dx=(i-(n-1)/2); X=x+i*2; tip=X+int(round(dx*.6)); l.line(X,y,tip,y-h,R[2+(i%2)]); l.px(tip,y-h,R[4]); l.px(X+1,y,R[1]); l.px(X,y,R[1])
    over(c,f,R[0])
def earth():
    W=125; c=C(W,228); cx=62; hw=lambda y:26+5*max(0,(y-70)/150)**1.6; R=ROCK
    spire(c,9,41,212,22,112,CLIFF,3); spire(c,86,117,210,104,130,CLIFF,8)                                   # 뒤에 솟은 바위
    floor_ell(c,cx,64,33,R[0]); merlons(c,cx,64,33,9,R,(-60,-20,20,60),10,back=True)
    spire(c,33,55,70,38,30,CLIFF,5); spire(c,71,92,70,85,39,CLIFF,6); spire(c,43,83,74,60,1,CLIFF,12)        # 난간 안에서 솟은 봉우리
    moss(c,45,46,10,seed=2); moss(c,35,52,7,seed=4); moss(c,79,58,8,seed=5); moss(c,64,33,7,seed=6,t=2)
    drum(c,cx,84,221,hw,R,(10,9,11),(16,12,18,14),seed=4,hs=30)
    corbels(c,cx,79,27,34,9,R,9,7); drum(c,cx,66,79,34,R,(7,6),(15,12,17),seed=9)
    under(c,cx,88,30,5,R); hoop(c,cx,77,35,3,R,14); merlons(c,cx,66,34,10,R,(-74,-39,0,39,74),13)
    AM=['#4a2a14','#8a4c1c','#d08a2c','#f2c050','#fff0a8']
    glowwin(c,49,126,7,17,R,AM); glowwin(c,74,157,7,17,R,AM)
    tdoor(c,cx,217,R); steps(c,cx,216,(20,25),R,4)
    spire(c,4,28,221,10,152,CLIFF,14); spire(c,16,38,223,30,184,CLIFF,21); spire(c,96,121,221,113,162,CLIFF,17); spire(c,86,106,223,93,190,CLIFF,24)
    for x,y,w,k in ((5,176,8,1),(8,198,11,2),(24,196,8,3),(19,133,7,4),(99,150,9,5),(103,184,10,6),(110,205,9,7),(90,205,8,8),(20,212,9,9)): moss(c,x,y,w,seed=k)
    for x,y,k in ((4,224,1),(34,225,2),(84,225,3),(113,224,4)): tuft(c,x,y,4,seed=k)
    return fin(c,W)
def fire():
    W=111; c=C(W,228); cx=55; hw=lambda y:23+6*max(0,(y-90)/131)**2; R=BASALT
    def horn(x,y,s,h,w):
        """밖으로 휘었다 위로 솟는 쇠뿔"""
        P=[];Q=[]
        for i in range(13):
            u=i/12; X=x+s*(9*math.sin(u*math.pi*.62)); Y=y-h*u; r=w*(1-u)**.8/2; P.append((X-r,Y)); Q.append((X+r,Y))
        def f(l):
            l.poly(P+Q[::-1],IRON[2]); l.poly(P+[(p[0]+(q[0]-p[0])*.4,p[1]) for p,q in zip(P,Q)][::-1],IRON[4 if s<0 else 3])
        over(c,f,IRON[0])
    floor_ell(c,cx,66,31,FIRE[0]); 
    for x,k in ((cx-20,1),(cx+20,-1)): horn(x,64,-k,26,6)
    c.fill(c.ell(cx-28,63,cx+28,71),FIRE[1]); c.fill(c.ell(cx-24,64,cx+24,71),FIRE[2])
    flame(c,cx-17,70,22,32); flame(c,cx+18,70,22,36,1); flame(c,cx,72,46,71)
    M=drum(c,cx,88,221,hw,R,(8,9,8),(14,11,16,12),seed=6,hs=28)
    corbels(c,cx,80,24,32,11,R,9,6); M|=drum(c,cx,68,80,33,R,(6,6),(13,10,15),seed=9); hoop(c,cx,66,34,3,IRON,17,joints=False); hoop(c,cx,79,34,3,IRON,17,joints=False)
    under(c,cx,91,26,4,R)
    for th in (-52,-18,18,52): x=int(round(cx+34*math.sin(math.radians(th)))); y=79+sagf(cx,34)(x); c.px(x,y+1,IRON[6])
    seam(c,M,[(44,96),(38,112),(46,124),(41,140),(50,152),(47,168),(37,178),(34,196),(38,214)]); seam(c,M,[(72,100),(66,116),(72,130),(64,146),(70,160),(74,180),(80,200),(76,216)]); seam(c,M,[(46,124),(56,130),(66,116)],2.4); seam(c,M,[(36,70),(44,76)],2)
    for x,s in ((-34,-1),(34,1)): horn(cx+x,72,s,34,7)
    glowwin(c,cx,125,9,20,R,FIRE[1:6],n=5); 
    # 양옆 낮은 담과 화로 기둥
    for sx in (-1,1):
        px=cx+sx*45; a,b=(px,cx-24) if sx<0 else (cx+24,px); m=np.zeros((228,W),bool); m[200:223,a:b+1]=True
        courses(c,a,200,b+1,222,[7],[11,9,13],R,seed=8+sx,tones=(3,3,2,4) if sx<0 else (2,2,1,3)); c.rect(a,197,b-a+1,4,R[3 if sx<0 else 2]); c.rect(a,197,b-a+1,1,R[5 if sx<0 else 4]); c.rect(a,200,b-a+1,1,R[0])
        drum(c,px,190,223,8,R,(8,7),(9,7,11),seed=12+sx); hoop(c,px,187,9,4,R,20,joints=False)
        flame(c,px,186,15,27,shape=int(sx>0)); 
        def bowl(l,px=px):
            l.poly([(px-9,181),(px+9,181),(px+6,187),(px-6,187)],IRON[2]); l.rect(px-9,180,19,2,IRON[4]); l.rect(px-9,180,12,1,IRON[5]); l.rect(px+4,182,4,3,IRON[1]); l.rect(px-6,183,3,2,IRON[3])
        over(c,bowl)
    tdoor(c,cx,217,R); steps(c,cx,216,(19,24),R,4)
    return fin(c,W)
def frost():
    W=79; c=C(W,228); cx=39; hw=lambda y:22+4*max(0,(y-90)/131)**2; R=RIME; BL=['#28466a','#3f8ab8','#7cc8e4','#bdeef4','#ffffff']
    prism(c,26,92,12,38,8,ICE); prism(c,53,92,67,46,8,ICE); prism(c,39,94,39,1,13,ICE,.66); prism(c,30,94,23,58,6,ICE); prism(c,49,94,55,64,6,ICE)
    drum(c,cx,100,221,hw,R,(8,7,8),(13,10,15,11),seed=5,hs=26); corbels(c,cx,97,23,29,9,R,9,6); drum(c,cx,86,97,30,R,(6,5),(13,10,15),seed=3)
    under(c,cx,106,25,5,R); snowcap(c,cx,84,31,5); icicles(c,[(12,98,9),(19,103,13),(27,105,8),(36,107,14),(46,106,9),(56,103,15),(64,99,8)])
    glowwin(c,cx,138,9,21,R,BL,point=3); glowwin(c,26,170,7,15,R,BL,point=2,bars=False); 
    tdoor(c,cx,217,R,W=['#2a2632','#443a48','#5f4e56','#7d6866','#9c8579','#bba890']); steps(c,cx,216,(19,24),R,4)
    prism(c,9,220,5,184,5,ICE); prism(c,17,222,13,196,5,ICE); prism(c,70,220,73,176,5,ICE); prism(c,64,222,68,198,5,ICE); prism(c,60,223,58,208,3,ICE)
    return fin(c,W)
def snowcap(c,cx,y,hw,h,seed=3,k=.16,lo=-90,hi=90):
    """둥근 턱 위에 쌓인 눈: 아래가 들쭉날쭉"""
    S=sagf(cx,hw,k); rng=np.random.RandomState(seed)
    def f(l):
        for x in range(cx-hw,cx+hw+1):
            th=math.degrees(math.asin(max(-1,min(1,(x-cx)/(hw+.5)))))
            if not lo<=th<=hi: continue
            d=h+int(round(1.6*math.sin(x*.55)+1.2*math.sin(x*1.3+1))); y0=y+S(x)
            l.rect(x,y0,1,d,SNOW[2]); l.rect(x,y0,1,max(2,d-3),SNOW[3 if th<15 else 2]); l.px(x,y0+d-1,SNOW[0]); l.px(x,y0+d-2,SNOW[1])
            if th>45: l.rect(x,y0,1,d-1,SNOW[1])
    over(c,f,RIME[0])
def light():
    W=75; c=C(W,228); cx=37; hw=lambda y:21+11*max(0,(y-92)/129)**1.4; R=CREAM; YL=['#a8601c','#e09a30','#ffd05a','#ffeaa0','#ffffff']
    # 등실: 뒤 기둥, 렌즈, 앞 기둥, 돔
    floor_ell(c,cx,84,31,GOLD[0]); c.rect(cx-19,40,39,46,'#6b4a2a'); c.rect(cx-19,40,39,4,'#4a2f1c')
    ce=60; disc=lambda r:c.ell(cx-r,ce-r,cx+r,ce+r); Y,X=np.mgrid[0:228,0:W]
    for r,k in ((19,'#26180f'),(18,GOLD[2]),(16,GOLD[0]),(15,'#e8b548'),(13,'#ffd978'),(12,'#e8b548'),(10,'#ffe9a0'),(8,'#ffd978'),(6,'#fffbe2')): c.fill(disc(r),k)
    d=disc(18)&~disc(16); c.fill(d&(X+Y<cx+ce-6),GOLD[4]); c.fill(d&(X+Y>cx+ce+10),GOLD[1])
    for r in (14,11): c.fill(disc(r)&~disc(r-1)&(X+Y<cx+ce-4),'#fff5c8')
    c.fill(((abs(X-cx)==0)&(abs(Y-ce)<=11))|((abs(Y-ce)==0)&(abs(X-cx)<=11)),'#ffffff')
    for x in (cx-22,cx+20): c.rect(x,42,3,42,GOLD[2]); c.rect(x,42,1,42,GOLD[4]); c.rect(x+2,42,1,42,GOLD[1]); c.rect(x-1,42,1,42,GOLD[0]); c.rect(x+3,42,1,42,GOLD[0])
    dome(c,cx,38,25,20,GOLD); hoop(c,cx,36,26,4,GOLD,99,joints=False)
    sun(c,cx,8,4)
    # 몸통과 난간
    drum(c,cx,96,221,hw,R,(9,8,9),(14,11,16,12),seed=7,hs=29,chip=.12); corbels(c,cx,90,22,32,9,R,9,6); hoop(c,cx,87,33,4,GOLD,99,joints=False)
    under(c,cx,99,25,4,R); S=sagf(cx,32)
    for th in range(-84,85,12): x=int(round(cx+32*math.sin(math.radians(th)))); c.rect(x-1,77+S(x),3,10,GOLD[0]); c.rect(x,77+S(x),1,10,GOLD[4 if th<10 else 3])
    hoop(c,cx,75,33,2,GOLD,99,joints=False)
    for y in (120,176): hoop(c,cx,y,hw(y)+1,4,GOLD,99,joints=False,hs=29,under=R)
    glowwin(c,cx,152,9,21,R,YL)
    tdoor(c,cx,217,R); steps(c,cx,215,(23,31),R,4)
    return fin(c,W)
def dome(c,cx,by,hw,h,R,ribs=(-62,-32,0,32,62)):
    """반구 지붕: 골이 세로로 흐른다"""
    def f(l):
        for y in range(by-h,by+1):
            u=(by-y)/h; w=hw*math.sqrt(max(0,1-u*u)); n=int(round(w))
            for x in range(cx-n,cx+n+1):
                th=math.degrees(math.asin(max(-1,min(1,(x-cx)/(w+.5))))); t=4 if -58<th<-22 else 3 if th<16 else 2 if th<50 else 1
                l.px(x,y,R[t])
            for r in ribs: x=int(round(cx+w*math.sin(math.radians(r)))); l.px(x,y,R[1]); (l.px(x+1,y,R[5 if r<0 else 4]) if r<50 else 0)
        for y in range(by-h+4,by-h+10): l.px(cx-int(hw*.42*math.sqrt(1-((by-y)/h)**2)),y,R[5])
    over(c,f,R[0])
def sun(c,cx,cy,r):
    def f(l):
        l.rect(cx-1,cy+r,3,12,GOLD[2]); l.rect(cx-1,cy+r,1,12,GOLD[4]); l.rect(cx+1,cy+r,1,12,GOLD[1])
        for k in range(8):
            a=k*math.pi/4; q=r+3; x,y=cx+q*math.cos(a),cy+q*math.sin(a); l.line(cx,cy,int(round(x)),int(round(y)),GOLD[3])
        l.fill(l.ell(cx-r,cy-r,cx+r,cy+r),GOLD[3]); l.fill(l.ell(cx-r+1,cy-r+1,cx+r-1,cy+r-1),GOLD[4]); l.rect(cx-2,cy-2,2,2,GOLD[5])
    over(c,f,GOLD[0])
def vine(c,P,w0,w1,R=TIMB,seed=1,leaves=0,LR=LEAF,lw=5):
    """기어오르는 덩굴 줄기: 굵기 w0 → w1. 왼쪽이 밝다"""
    n=0; Q=[]
    for (x0,y0),(x1,y1) in zip(P,P[1:]):
        m=max(2,int(math.hypot(x1-x0,y1-y0)))
        Q+=[(x0+(x1-x0)*i/m,y0+(y1-y0)*i/m) for i in range(m)]
    # 모서리를 둥글게
    q=np.array(Q); k=9; q=np.stack([np.convolve(np.pad(q[:,i],k//2,mode='edge'),np.ones(k)/k,'valid') for i in (0,1)],1)
    def f(l):
        for z in (1,2,3):
            for i,(x,y) in enumerate(q):
                w=w0+(w1-w0)*i/len(q); r=w/2
                if z==1: l.fill(l.ell(int(round(x-r)),int(round(y-r)),int(round(x+r)),int(round(y+r))),R[2])
                elif z==2: l.px(int(round(x-r*.5)),int(round(y-r*.5)),R[4]); l.px(int(round(x-r*.5))+1,int(round(y-r*.5)),R[3]) if w>3 else None
                elif w>3 : l.px(int(round(x+r*.8)),int(round(y+r*.6)),R[1])
    over(c,f,R[0]); rng=np.random.RandomState(seed)
    for j in range(leaves):
        i=int((j+.7)/leaves*(len(q)-1)); x,y=q[i]; s=1 if j%2 else -1; L=rng.randint(6,10); over(c,lambda l:leaf(l,[(x,y),(x+s*L*.6,y-2),(x+s*L,y+3)],lw,LR,t=3 if j%3 else 2),LR[0])
def bigleaf(c,a,m,b,w,tl=4,tr=3,R=LEAF,veins=3,base=.5):
    """큰 잎 한 장: a 줄기 쪽 → b 끝. 가운데 잎맥 왼쪽은 밝고(tl) 오른쪽은 어둡다(tr)"""
    n=28; B=[((1-u)**2*a[0]+2*u*(1-u)*m[0]+u*u*b[0],(1-u)**2*a[1]+2*u*(1-u)*m[1]+u*u*b[1]) for u in [i/n for i in range(n+1)]]; L_=[];R_=[]
    for i,(x,y) in enumerate(B):
        p,q=B[max(0,i-1)],B[min(n,i+1)]; dx,dy=q[0]-p[0],q[1]-p[1]; D=math.hypot(dx,dy) or 1; u=i/n; r=w/2*((base+(1-base)*math.sin(math.pi/2*min(1,u/.45))) if u<.45 else math.cos(math.pi/2*((u-.45)/.55))**.75); nx,ny=dy/D,-dx/D
        L_.append((x+nx*r,y+ny*r)); R_.append((x-nx*r,y-ny*r))
    if L_[n//2][0]>R_[n//2][0]: L_,R_=R_,L_
    I_=lambda p,q:(int(round(p[0])),int(round(p[1])),int(round(q[0])),int(round(q[1])))
    def f(l):
        l.poly(L_+B[::-1],R[tl]); l.poly(R_+B[::-1],R[tr])
        for i in range(2,int(n*.62)): l.line(*I_(L_[i],L_[i+1]),R[min(5,tl+1)])
        for i in range(int(n*.3),n): l.line(*I_(R_[i],R_[i+1]),R[max(1,tr-1)])
        for k in range(veins):
            i=int(n*(.16+.2*k)); j=min(n,i+5); e=lambda S:(B[j][0]+(S[j][0]-B[j][0])*.72,B[j][1]+(S[j][1]-B[j][1])*.72); l.line(*I_(B[i],e(L_)),R[tl-1]); l.line(*I_(B[i],e(R_)),R[max(1,tr-1)])
        for i in range(n-1): l.line(*I_(B[i],B[i+1]),R[min(5,tl+1)])
    return over(c,f,R[0])
def flower(c,x,y,F=BLOOM):
    """덩굴에 핀 작은 꽃"""
    def f(l): l.rect(x-1,y-2,3,5,F[2]); l.rect(x-2,y-1,5,3,F[2]); l.rect(x-1,y-2,2,1,F[3]); l.rect(x-2,y-1,1,2,F[3]); l.px(x+2,y+1,F[1]); l.px(x+1,y+2,F[1]); l.px(x,y,GOLD[4])
    over(c,f,F[0])
def verdant():
    W=85; c=C(W,228); cx=42; hw=lambda y:22+5*max(0,(y-90)/131)**2; R=MOSSY; GR=['#24482a','#3f8a3c','#86cc56','#cdf08a','#fbffd8']
    drum(c,cx,88,221,hw,R,(8,9,7),(13,10,15,11),seed=8,hs=27,chip=.25)
    glowwin(c,cx,142,9,20,R,GR)
    tdoor(c,cx,217,R); steps(c,cx,216,(19,24),R,4)
    under(c,cx,88,24,24,R)
    vine(c,[(6,222),(13,217),(17,207),(15,194),(22,184),(36,177),(50,171),(62,161),(66,148),(60,134),(64,120),(61,104),(63,90)],8,3,leaves=9,seed=3)
    vine(c,[(78,221),(72,216),(68,208),(71,196),(65,184),(68,172),(65,163)],7,2,leaves=4,seed=5); vine(c,[(18,192),(20,180),(16,168),(22,154),(17,140),(23,124),(20,106),(23,90)],4,2,leaves=7,seed=8)
    for x,y in ((31,180),(64,140),(19,147),(68,190)): flower(c,x,y)
    # 잎 지붕: 봉오리처럼 겹친 큰 잎 세 층
    for a,m,b,tl,tr in (((28,52),(14,64),(6,97),4,3),((56,52),(70,64),(78,97),2,1),((34,54),(23,74),(18,108),4,3),((50,54),(61,74),(66,108),3,2),((42,56),(42,80),(42,113),4,3)): bigleaf(c,a,m,b,23,tl,tr)
    for a,m,b,tl,tr in (((32,34),(17,42),(11,72),4,3),((52,34),(67,42),(73,72),2,1),((37,34),(28,52),(28,84),4,3),((47,34),(56,52),(56,84),3,2)): bigleaf(c,a,m,b,22,tl,tr)
    for a,m,b,tl,tr in (((37,20),(24,26),(19,52),4,3),((47,20),(60,26),(65,52),3,2),((42,20),(42,36),(42,64),4,3)): bigleaf(c,a,m,b,20,tl,tr)
    # 꼭대기 꽃: 겹꽃잎과 빛나는 속
    def p(P,k): over(c,lambda l:(l.poly(P,BLOOM[k])),BLOOM[0])
    p([(33,4),(36,2),(40,8),(40,20),(36,18),(32,12)],2); p([(51,4),(48,2),(44,8),(44,20),(48,18),(52,12)],1); p([(38,5),(42,1),(46,5),(47,14),(42,22),(37,14)],2); p([(29,12),(33,11),(39,17),(42,24),(35,22),(30,17)],3); p([(55,12),(51,11),(45,17),(42,24),(49,22),(54,17)],2)
    c.line(39,6,38,13,BLOOM[3]); c.line(34,5,34,10,BLOOM[3]); c.fill(c.ell(39,12,45,18),GOLD[3]); c.fill(c.ell(40,12,44,16),GOLD[5])
    return fin(c,W)
def cone(c,cx,ty,by,hw,R,ch=7,ns=(9,9,7,7,5,5,3,3,3),k=.16,lev=lit):
    """고깔 지붕: 기와 줄이 앞으로 휘고 가장자리로 갈수록 좁다. ns: 아래 줄부터 앞쪽 기와 수"""
    H=by-ty; A_=lambda x,w:math.degrees(math.asin(max(-1,min(1,(x-cx)/(w+.5)))))
    def f(l):
        for r in range(H//ch+1):
            n=ns[min(r,len(ns)-1)]; W_=180/n
            for j in range(ch):
                v=by-r*ch-(ch-1-j)
                if v<ty: continue
                w=max(1,hw*(v-ty+1)/H); S=sagf(cx,w,k)
                for x in range(cx-int(round(w)),cx+int(round(w))+1):
                    c0=int((A_(x,w)+90+(r%2)*W_/2)/W_); c1=int((A_(x+1,w)+90+(r%2)*W_/2)/W_); t=lev(((c0+.5)-(r%2)/2)*W_-90)
                    q=t+1 if j==0 else 0 if j==ch-1 else t-1 if j==ch-2 else t
                    if c0!=c1 and j<ch-1: q=max(0,t-2)
                    l.px(x,v+S(x),R[max(0,min(len(R)-1,q))])
        for x in range(l.w):                                              # 줄이 휘며 생긴 빈칸은 바로 위 색으로 잇는다
            ys=np.where(l.a[:,x,3])[0]
            for y in range(ys.min()+1,ys.max()) if len(ys) else ():
                if not l.a[y,x,3]: l.a[y,x]=l.a[y-1,x]
    return over(c,f,R[0])
def under(c,cx,y,hw,h,R,k=.16):
    """내민 층 밑 몸통에 지는 그늘"""
    S=sagf(cx,hw,k); Y,X=np.mgrid[0:c.h,0:c.w]; s_=np.array([S(x) for x in range(c.w)]); dim(c,(np.abs(X-cx)<=hw)&(Y>=y+s_[None,:])&(Y<y+h+s_[None,:]),R,1)
def blade(c,hx,hy,dx,dy,r0,r1,wd,cloth):
    """풍차 날개 하나(45도). (dx,dy)=살대 방향, 천은 시계 방향 쪽. cloth: 밝음 · 바탕 · 그늘 · 띠"""
    px,py=-dy,dx; a=math.sqrt(.5); P=lambda r,s:(hx+(dx*r+px*s)*a,hy+(dy*r+py*s)*a)
    def f(l):
        l.poly([P(r0,1),P(r1,1),P(r1,wd),P(r0+3,wd)],cloth[1]); Y,X=np.mgrid[0:l.h,0:l.w]; u=((X-hx)*dx+(Y-hy)*dy)*a; v=((X-hx)*px+(Y-hy)*py)*a; m=l.opaque(); q=(u-r0)/(r1-r0)
        l.fill(m&(v<3.2),cloth[2]); l.fill(m&(v>wd-2.6),cloth[0]); l.fill(m&(q>.30)&(q<.46),cloth[3]); l.fill(m&(q>.30)&(q<.46)&(v<3.2),cloth[4]); l.fill(m&(q>.76)&(q<.92),cloth[3]); l.fill(m&(q>.76)&(q<.92)&(v<3.2),cloth[4])
    over(c,f,OUT)
    def g(l):
        l.poly([P(0,-1.6),P(r1+1.5,-1.6),P(r1+1.5,1.2),P(0,1.2)],TIMB[3]); Y,X=np.mgrid[0:l.h,0:l.w]; m=l.opaque(); v=((X-hx)*1+(Y-hy)*1); l.fill(m&(((X-hx)*px+(Y-hy)*py)*a*(1 if (px+py*2)>0 else -1)<-.5),TIMB[5]); l.fill(m&(((X-hx)*px+(Y-hy)*py)*a*(1 if (px+py*2)>0 else -1)>.9),TIMB[2])
    over(c,g,OUT)
def pennant(c,x,y,L,h,F,sg=1,ph=0.,amp=2.2):
    """바람에 날리는 제비꼬리 깃발: 물결마다 밝고 어둡다. F: 그늘 · 바탕 · 밝음"""
    def f(l):
        for i in range(L):
            u=i/L; yy=y+amp*u*1.4*math.sin(ph+i*.42)+u*2; hh=h*(1-u*.45); s=math.cos(ph+i*.42); k=2 if s>.35 else 0 if s<-.45 else 1; notch=max(0,(i-(L-6))/6)*hh*.55
            for j in range(int(round(hh))):
                if notch and abs(j-hh/2+.5)<notch: continue
                l.px(x+sg*i,int(round(yy))+j,F[2 if j==0 and k else k])
    return over(c,f,OUT)
def bunting(c,cx,y,hw,ths,F,k=.16,h=6):
    """난간에 매단 세모 깃발 줄"""
    S=sagf(cx,hw,k)
    for i,th in enumerate(ths):
        x=int(round(cx+hw*math.sin(math.radians(th)))); w=max(1,int(round(3*math.cos(math.radians(th))+.3))); q=F[i%len(F)]
        def f(l):
            for j in range(h): r=int(round(w*(1-j/h))); l.rect(x-r,y+S(x)+j,2*r+1,1,q[1] if j else q[2]); l.px(x+r,y+S(x)+j,q[0]) if r else None
        over(c,f)
def wind():
    W=69; c=C(W,228); cx=34; hw=lambda y:14+8*max(0,(y-72)/149)**1.5; R=CHALK; WG=['#24565c','#3f9a9a','#86d6c8','#cdf4e2','#ffffff']
    TF=('#36747a','#54989a','#9ad4c8'); CF=('#b04a38','#d9694a','#f2a27a'); YF=('#c08a2c','#e8b548','#ffe08a'); 
    c.rect(cx-1,1,3,30,TIMB[3]); c.rect(cx-1,1,1,30,TIMB[5]); c.rect(cx+1,1,1,30,TIMB[1])
    pennant(c,cx+2,3,31,9,CF,ph=.6); pennant(c,cx+2,16,24,8,YF,ph=2.2)
    drum(c,cx,76,221,hw,R,(8,7,8),(12,9,14,10),seed=9,hs=20,chip=.2)
    corbels(c,cx,71,15,20,7,R,7,5); under(c,cx,78,16,4,R); cone(c,cx,24,69,22,TEAL,7)
    glowwin(c,cx,140,7,15,R,WG)
    # 중간 난간: 나무 발판 · 난간 · 깃발 줄
    corbels(c,cx,157,17,25,7,TIMB,9,3); under(c,cx,164,19,5,R); hoop(c,cx,153,27,4,TIMB,9); S=sagf(cx,26)
    for th in range(-84,85,24): x=int(round(cx+26*math.sin(math.radians(th)))); c.rect(x-1,143+S(x),3,10,OUT); c.rect(x,143+S(x),1,10,TIMB[5 if th<10 else 3])
    hoop(c,cx,142,27,2,TIMB,99,joints=False); bunting(c,cx,146,26,range(-72,73,24),(CF,YF,TF))
    hx,hy=cx,98; CL=('#fffaea','#ece0c2','#bfae92','#54989a','#36747a')
    for dx,dy in ((-1,-1),(1,-1),(1,1),(-1,1)): blade(c,hx,hy,dx,dy,8,36,10,CL)
    over(c,lambda l:(l.fill(l.ell(hx-5,hy-5,hx+5,hy+5),IRON[3]),l.fill(l.ell(hx-5,hy-5,hx+3,hy+3),IRON[4]),l.fill(l.ell(hx-2,hy-2,hx+2,hy+2),GOLD[3]),l.px(hx-1,hy-1,GOLD[5])))
    tdoor(c,cx,217,R); steps(c,cx,216,(18,23),R,4)
    return fin(c,W)

# ───────────────────────────── 마을 시설
WATER=['#244a70','#3a749f','#66a9ca','#a9dbe8','#ffffff']
RED=ROOF['red']; TILE=[RED[0],RED[1],RED[2],RED[3],RED[5],RED[6]]
def ball(c,x,y,w,h,K):
    """둥근 것 하나(열매 · 양배추 · 치즈): K = 그늘 · 바탕 · 밝음 · 반짝임"""
    def f(l):
        m=l.ell(x,y,x+w-1,y+h-1); l.fill(m,K[1]); hi=l.ell(x,y,x+w-2,y+h-2); l.fill(m&~hi,K[0]); l.rect(x+1,y+1,max(1,w//2),max(1,h//3),K[2]); l.px(x+1,y+1,K[3])
    return over(c,f)
def crate(c,x,y,w,h,items=None,R=TIMB,slats=2):
    """앞이 널 두 장인 나무 상자. items(c)는 상자 위로 쌓인 물건 (앞판보다 먼저 그린다)"""
    c.rect(x-1,y-1,w+2,h+1,OUT); c.rect(x,y,w,3,R[1]); 
    if items: items(c)
    c.rect(x-1,y+2,w+2,h-1,OUT); sh=(h-3)//slats
    for k in range(slats):
        yy=y+3+k*sh; q=sh if k<slats-1 else h-3-k*sh; c.rect(x,yy,w,q-(k<slats-1),R[3]); c.rect(x,yy,w,1,R[5 if k==0 else 4]); c.rect(x,yy+q-1-(k<slats-1),w,1,R[2]); c.rect(x+4+k*5,yy+1,5,1,R[2]) if q>3 else None
    for xx in (x,x+w-2): c.rect(xx,y+3,2,h-3,R[4 if xx==x else 2]); c.px(xx,y+4,IRON[4]); c.px(xx,y+h-2,IRON[4])
def awning(c,x,y,w,h,A,B,n,inset=4,val=6):
    """줄무늬 차양: 위가 좁은 비탈 + 물결 끝단. A · B = (그늘, 바탕, 밝음)"""
    def f(l):
        for j in range(h):
            q=inset*(1-j/h); a,b=x+q,x+w-q
            for i in range(int(round(a)),int(round(b))):
                k=int((i-a)/(b-a)*n); K=A if k%2==0 else B; u=((i-a)/(b-a)*n)%1; l.px(i,y+j,K[2] if j<2 or (u<.16 and k<n-2) else K[0] if u>.9 or j>=h-1 else K[1])
        for i in range(x,x+w):
            k=int((i-x)/w*n); K=A if k%2==0 else B; u=((i-x)/w*n)%1; d=val-(3 if u<.12 or u>.88 else 1 if u<.28 or u>.72 else 0)
            for j in range(d): l.px(i,y+h+j,K[1] if j<d-2 else K[0]); 
            l.px(i,y+h,K[0])
    over(c,f)
def tiles(c,x,y,w,h,R=TILE,ch=6,sw=8,inset=3):
    """앞으로 기운 기와 비탈 (실제 색). 위가 inset만큼 좁다"""
    rng=np.random.RandomState(4); tint=rng.choice([0,0,0,0,1,-1],size=(20,20))
    def f(l):
        for j in range(h):
            q=inset*(1-(j+1)/h); r=j//ch; k=j%ch
            for i in range(int(round(x+q)),int(round(x+w-q))):
                u=i-x+(sw//2 if r%2 else 0); m=u%sw; t=3+tint[r,u//sw]; t=0 if k==ch-1 else 1 if m==0 or (k==ch-2 and m in(1,sw-1)) else min(5,t+1) if k==0 or m==1 and k<ch-2 else t-1 if k==ch-2 or m==sw-1 else t
                l.px(i,y+j,R[t])
    over(c,f)
def post(c,x,y,w,h):
    c.rect(x-1,y-1,w+2,h+2,OUT); beam(c,x,y,w,h,True)
def well():
    c=C(60,79); cx=27; k=.24; hw=24; S=sagf(cx,hw,k)
    m=c.ell(cx-hw,46-6,cx+hw,46+6); c.fill(m,STONE[4]); 
    drum(c,cx,46,71,hw,STONE,(7,6,6,6),(13,10,15,11),k,seed=6)
    top=c.ell(cx-hw,41,cx+hw,53); c.fill(c.ell(cx-hw,42,cx+hw,54),STONE[0]); c.fill(top,STONE[4])          # 우물 턱 윗면
    Y,X=np.mgrid[0:79,0:60]; c.fill(top&(X<cx-3),STONE[5]); c.fill(top&(X>cx+12),STONE[3])
    for th in (200,232,262,290,318,345,20,48,75,105,135,162): x,y=cx+hw*math.cos(math.radians(th)),47+6*math.sin(math.radians(th)); x2,y2=cx+17*math.cos(math.radians(th)),47+4*math.sin(math.radians(th)); c.line(int(round(x)),int(round(y)),int(round(x2)),int(round(y2)),STONE[1])
    c.fill(c.ell(cx-hw,41,cx+hw,53)&~c.ell(cx-hw,41,cx+hw,52),STONE[1]); hole=c.ell(cx-17,43,cx+17,51); c.fill(hole,'#1b1a22'); c.fill(c.ell(cx-14,47,cx+14,51)&hole,WATER[0]); c.rect(cx-6,49,8,1,WATER[2]); c.rect(cx+4,48,4,1,WATER[1])
    for x in (cx-20,cx+16): post(c,x,20,4,28)
    # 물레와 줄, 두레박, 손잡이
    c.rect(cx-17,27,34,6,OUT); beam(c,cx-16,28,32,4); 
    for i in range(cx-5,cx+6,2): c.rect(i,27,1,6,'#e0cfa0'); c.rect(i+1,27,1,6,'#a8905c')
    c.rect(cx,33,1,6,'#e0cfa0'); c.rect(cx+1,33,1,6,'#8c7448'); c.rect(cx-1,33,1,6,OUT); c.rect(cx+2,33,1,6,OUT)
    def bucket(l):
        l.poly([(cx-5,39),(cx+6,39),(cx+5,49),(cx-4,49)],TIMB[3]); l.rect(cx-5,39,12,2,TIMB[1]); l.rect(cx-4,41,2,8,TIMB[4]); l.rect(cx+4,41,1,8,TIMB[2]); l.rect(cx,41,1,8,TIMB[2]); l.rect(cx-4,43,10,1,IRON[4]); l.rect(cx-4,47,9,1,IRON[3]); l.rect(cx-5,38,12,1,IRON[4])
    over(c,bucket)
    c.rect(cx+20,28,8,3,OUT); c.rect(cx+20,29,7,1,IRON[4]); c.rect(cx+26,28,3,11,OUT); c.rect(cx+27,29,1,9,IRON[4]); c.rect(cx+26,37,7,4,OUT); c.rect(cx+27,38,5,2,TIMB[4]); c.rect(cx+27,39,5,1,TIMB[2])
    tiles(c,1,5,53,19,ch=6,sw=8,inset=4); c.rect(1,24,53,3,OUT); beam(c,2,24,51,2); c.rect(4,1,47,6,OUT); beam(c,5,2,45,4); 
    return rim(c)
def fountain():
    c=C(74,69); cx=36; hw=35; k=.2; W_=WATER; Y,X=np.mgrid[0:69,0:74]
    drum(c,cx,44,60,hw,STONE,(8,7),(14,11,16,12),k,seed=5)
    top=c.ell(1,36,71,50); c.fill(c.ell(1,37,71,51),STONE[0]); c.fill(top,STONE[4]); c.fill(top&(X<cx-6),STONE[5]); c.fill(top&(X>cx+20),STONE[3])
    for th in range(8,360,24): x,y=cx+hw*math.cos(math.radians(th)),43+7*math.sin(math.radians(th)); x2,y2=cx+29*math.cos(math.radians(th)),43+5*math.sin(math.radians(th)); c.line(int(round(x)),int(round(y)),int(round(x2)),int(round(y2)),STONE[2])
    c.fill(top&~c.ell(1,36,71,49),STONE[1]); w=c.ell(cx-29,38,cx+29,48); c.fill(w,W_[0]); c.fill(c.ell(cx-29,39,cx+29,49)&w,W_[1]); 
    for x,y,l in ((13,44,7),(24,46,9),(48,45,8),(54,42,5),(16,41,4),(39,47,6)): c.rect(x,y,l,1,W_[2]); c.rect(x+1,y,max(1,l//3),1,W_[3])
    def col(x0,x1,y0,y1,flare=3):
        def f(l):
            for y in range(y0,y1):
                u=(y-y0)/(y1-y0-1); e=int(round(flare*abs(2*u-1)**2)); a,b=x0-e,x1+e
                for x in range(a,b+1): t=(x-a)/(b-a); l.px(x,y,STONE[5 if t<.25 else 4 if t<.5 else 3 if t<.78 else 2])
            l.rect(x0-flare,y1-1,x1-x0+1+2*flare,1,STONE[2])
        over(c,f)
    def bowl(y,hw,d,wy=2):
        ry=max(2,int(hw*.2))
        def f(l):
            for j in range(d):
                r=int(round(hw*math.sqrt(max(0,1-(j/d)**2)))); S=sagf(cx,max(1,r),.2)
                for x in range(cx-r,cx+r+1): t=(x-cx+r)/(2*r+1); l.px(x,y+j+S(x),STONE[4 if t<.3 else 3 if t<.6 else 2 if t<.85 else 1])
            m=l.ell(cx-hw,y-ry,cx+hw,y+ry); l.fill(m,STONE[5]); l.fill(m&(X>cx+hw*.4),STONE[4]); q=l.ell(cx-hw+2,y-ry+1,cx+hw-2,y+ry-1); l.fill(q,W_[1]); l.fill(q&(Y<y),W_[0]); l.rect(cx-hw+4,y,hw//2+1,1,W_[3]); l.rect(cx+2,y+(ry>2),hw//2,1,W_[2])
        over(c,f)
    def fall(x,y0,y1,w=2):
        def f(l): l.rect(x,y0,w,y1-y0,W_[2]); l.rect(x,y0,1,y1-y0,W_[3]); [l.px(x+(q//3)%w,q,W_[4]) for q in range(y0+1,y1-1,5)]
        over(c,f,W_[0])
        c.fill(c.ell(x-3,y1-1,x+w+2,y1+1)&(Y>=y1-1),W_[3]); c.rect(x-1,y1-1,w+2,1,W_[4])
    col(cx-3,cx+3,28,43,4); bowl(26,17,8); 
    col(cx-2,cx+2,12,25,2); bowl(12,8,5)
    def fin_(l): l.fill(l.ell(cx-2,3,cx+2,8),STONE[4]); l.px(cx-1,4,STONE[5]); l.px(cx-1,5,STONE[5]); l.rect(cx-1,8,3,3,STONE[3]); l.rect(cx-1,1,2,3,W_[3]); l.px(cx-1,1,W_[4])
    over(c,fin_)
    for x in (cx-9,cx+8): fall(x,12,25)
    fall(cx-1,15,28,3)
    for x in (cx-18,cx+17): fall(x,26,44)
    fall(cx-10,30,46); fall(cx+9,30,46); fall(cx-1,30,47,3)
    return rim(c)
APPLE=('#8e2c30','#c9404a','#ef7a78','#ffe0d8'); CABB=('#4a7a34','#74a94a','#a9d06a','#e4f2b0'); CARR=('#b4561e','#e07f2c','#f7ab54','#ffe0a4'); PEAR=('#a87c24','#dcb23c','#f5da78','#fff6c8'); PLUM=('#4a2e5e','#75498c','#a478b8','#e0c4ea'); LOAF=('#8a4e22','#c07c3a','#e0a860','#f8dca0'); CHEE=('#b0801e','#e6b83c','#f8dc78','#fff6c0')
def heap(x,y,cols,K,w=5,h=5,rows=2,dx=5):
    """상자 안에 쌓은 둥근 것들. 뒷줄부터 앞줄로"""
    def f(c):
        for r in range(rows):
            for i in range(cols-(rows-1-r)): ball(c,x+i*dx+(rows-1-r)*dx//2,y+r*3,w,h,K[(i+r*2)%len(K)] if isinstance(K[0],tuple) else K)
    return f
def stall():
    c=C(73,71); T=TIMB
    c.rect(6,22,61,24,'#3a2422'); c.rect(6,30,61,2,T[1]); planks(c,7,31,59,15,8,shade=2)                   # 안쪽 그늘과 뒷벽
    for x,k in ((17,CARR),(33,APPLE),(49,PEAR)):                                                          # 매달린 묶음
        c.rect(x+2,24,1,4,'#cdb98a')
        for a,b in ((0,28),(3,29),(1,32)): ball(c,x+a,b,4,4,k)
    # 진열대 윗면과 앞판
    c.rect(3,43,67,26,OUT); c.rect(4,44,65,4,T[4]); c.rect(4,44,65,1,T[5]); planks(c,4,48,65,20,7,vert=True); c.rect(4,48,65,1,T[1]); c.rect(4,49,65,2,T[2])
    beam(c,4,65,65,3)
    crate(c,7,36,18,11,heap(7,31,4,[APPLE,APPLE,PEAR]),slats=2); crate(c,28,36,18,11,heap(27,30,3,CABB,7,6,2,6)); crate(c,49,36,17,11,heap(48,31,4,[PLUM,PLUM]))
    # 앞에 드리운 천
    def cloth(l):
        for i in range(24,49):
            u=(i-24)%6; h=11+(2 if u in(2,3) else 1 if u in(1,4) else 0); l.rect(i,49,1,h,'#e9dcc0' if u<4 else '#c8b694'); l.rect(i,49+h-3,1,2,'#c9404a'); l.px(i,49,'#a8967a')
    over(c,cloth); c.poly([(36,52),(40,56),(36,60),(33,56)],'#c9404a'); c.rect(35,53,1,4,'#ef7a78')
    crate(c,8,57,14,12,heap(7,52,3,CARR,5,5,2,5)); 
    def sack(l): l.fill(l.ell(51,55,66,69)&(np.mgrid[0:71,0:73][0]<70),'#c4a878'); l.fill(l.ell(51,55,60,68),'#dcc596'); l.rect(62,60,3,7,'#9a7e54'); l.rect(53,53,11,4,'#a98d60'); l.fill(l.ell(53,51,63,56),PEAR[1]); l.rect(55,52,4,1,PEAR[2]); l.rect(60,54,2,1,PEAR[0])
    over(c,sack)
    for x in (2,67): post(c,x,20,4,48)
    awning(c,1,1,71,20,('#8e2c30','#c0424a','#e06a66'),('#c9b8a0','#f1e6d0','#fffaf0'),9,4,6)
    return rim(c)
def stall2():
    c=C(80,73); T=TIMB; S_=STONE
    c.rect(7,22,66,26,'#33242a'); 
    for y in (35,): c.rect(8,y,64,3,T[2]); c.rect(8,y,64,1,T[4]); c.rect(8,y+2,64,1,T[0])
    for i,(x,k) in enumerate(((11,PLUM),(18,CABB),(25,APPLE),(32,('#2c5a78','#4b8ab0','#8cc4dc','#ffffff')),(41,PEAR),(48,CARR),(55,PLUM),(62,CABB))):     # 유리병 줄
        def jar(l): l.rect(x,29,5,6,k[1]); l.rect(x,29,1,6,k[2]); l.rect(x+4,29,1,6,k[0]); l.px(x+1,30,k[3]); l.rect(x+1,27,3,2,T[4]); l.rect(x+1,28,3,1,T[2])
        over(c,jar)
    # 돌 진열대: 윗면 돌판과 앞면 돌 줄
    c.rect(1,46,78,26,OUT); c.rect(2,47,76,5,S_[4]); c.rect(2,47,76,1,S_[5]); c.rect(2,51,76,1,S_[2]); [c.rect(x,48,1,3,S_[2]) for x in (20,41,60)]; c.rect(2,52,76,1,S_[0]); courses(c,2,53,78,71,[6],[12,9,14,10],seed=9)
    crate(c,7,38,18,12,heap(7,33,4,[LOAF]),slats=2); crate(c,54,38,18,12,heap(54,33,4,[APPLE,CARR]),slats=2)
    def scale(l): G=GOLD; l.rect(39,37,2,11,G[2]); l.rect(39,37,1,11,G[4]); l.rect(32,38,16,2,G[3]); l.rect(32,38,16,1,G[4]); l.rect(36,47,8,2,G[2]); l.rect(33,40,1,4,G[1]); l.rect(46,40,1,3,G[1]); l.rect(30,44,7,2,G[3]); l.rect(30,44,7,1,G[4]); l.rect(43,43,7,2,G[3]); l.rect(43,43,7,1,G[4])
    over(c,scale)
    def basket(x,K,n=3):
        heap(x+1,54,n,K,6,5,2,5)(c)
        def f(l):
            for j in range(10):
                e=j//4; 
                for i in range(x+e,x+17-e): l.px(i,61+j,T[5 if j==0 else 2 if (i+j//2*2)%4==0 else 4 if (i//2+j//2)%2 else 3])
            l.rect(x+13,62,3,8,T[2]); l.rect(x+2,70,13,1,T[1])
        over(c,f)
    basket(8,[CARR]); basket(54,[PLUM,CABB])
    for x in (3,73): post(c,x,20,4,27)
    awning(c,1,1,78,20,('#b07c24','#e0ac3c','#f7d070'),('#cdbb94','#f4e9c6','#fffcec'),9,4,6)
    return rim(c)
def trough(full=True):
    c=C(46,22); T=TIMB
    for x in (4,38): c.rect(x,14,4,7,T[2]); c.rect(x,14,1,7,T[4]); c.rect(x+3,14,1,7,T[1])
    c.rect(1,3,44,13,T[2]); c.rect(1,3,44,2,T[4]); c.rect(1,3,44,1,T[5]); c.rect(4,5,38,5,T[0]); c.rect(4,8,38,2,T[1])       # 뒤 턱과 안쪽
    if full:
        H=['#8a5f1c','#c08c2c','#e6b848','#f8dc80','#fff4bc']; hs=[3,4,5,5,6,7,6,6,7,7,6,7,8,7,7,6,7,8,8,7,6,7,7,6,7,8,7,6,6,7,6,5,6,5,5,4,4,3]
        for i,h in enumerate(hs): y=10-h; c.rect(4+i,y,1,h,H[2]); c.rect(4+i,y,1,2,H[3]); c.px(4+i,y,H[4] if i%5<2 and i<26 else H[3]); c.rect(4+i,8,1,2,H[1])
        for x,y in ((8,6),(14,5),(20,6),(27,5),(33,6),(17,8),(24,7),(37,7),(11,8),(30,8)): c.rect(x,y,3,1,H[1]); c.px(x+1,y+1,H[0])
    else: c.rect(4,5,38,1,T[0]); c.rect(9,8,3,1,'#c08c2c'); c.rect(27,7,2,1,'#c08c2c'); c.px(33,8,'#e6b848')
    planks(c,1,10,44,7,4); c.rect(1,10,44,1,T[5]); c.rect(1,16,44,1,T[1])
    for x in (1,42): c.rect(x,3,3,14,T[3]); c.rect(x,3,1,14,T[5]); c.rect(x+2,3,1,14,T[1]); c.rect(x,3,3,1,T[5])
    for x in (12,32): c.rect(x,10,3,7,IRON[2]); c.rect(x,10,1,7,IRON[4]); c.rect(x,10,3,1,IRON[5]); c.px(x+1,13,IRON[6])
    return rim(c)
def coop():
    c=C(49,50); T=TIMB; TH=['#4a3318','#7a5a28','#a88440','#cfae5e','#ecd488','#fbeeb4']
    for x in (7,37): c.rect(x-1,36,6,13,OUT); beam(c,x,36,4,12,True)
    c.rect(4,20,41,20,OUT); planks(c,5,21,39,18,6,vert=True); c.rect(5,21,39,3,T[1]); beam(c,5,37,39,3)
    for x in (5,41): beam(c,x,21,3,16,True)
    # 둥근 드나드는 구멍과 짚
    c.fill(c.ell(10,22,25,38)&(np.mgrid[0:50,0:49][0]<37),T[0]); c.fill(c.ell(11,23,24,38)&(np.mgrid[0:50,0:49][0]<37),T[4]); c.fill(c.ell(13,25,22,38)&(np.mgrid[0:50,0:49][0]<37),'#22130f')
    for i,x in enumerate(range(13,23)): c.rect(x,35-(i%3),1,2+(i%3),TH[3 if i%2 else 4])
    # 알 낳는 칸
    c.rect(28,26,12,10,OUT); c.rect(29,27,10,8,'#2a1814'); c.rect(29,32,10,3,TH[2]); c.rect(29,32,10,1,TH[4]); 
    for x in (31,35): c.rect(x,29,3,4,'#f2e4cc'); c.px(x,29,'#2a1814'); c.px(x+2,29,'#2a1814'); c.rect(x+2,31,1,2,'#cdb596'); c.px(x+1,29,'#ffffff')
    c.rect(28,35,12,2,T[4]); c.rect(28,35,12,1,T[5])
    # 디딤판
    def ramp(l): l.poly([(13,38),(22,38),(25,48),(10,48)],T[3]); l.rect(13,38,10,1,T[5]); [l.rect(12-(y-40)//4,y,12+(y-40)//2,1,T[1]) or l.rect(12-(y-40)//4,y-1,12+(y-40)//2,1,T[5]) for y in (41,44,47)]
    over(c,ramp)
    # 짚 지붕: 층층이 늘어진 짚단
    def roof(l):
        for r,(y0,y1,a,b) in enumerate(((14,24,1,47),(8,17,3,45),(2,11,5,43))):
            for x in range(a,b):
                e=y1-[0,1,0,2,1,0,1,2][(x*3+r*5)%8]
                for y in range(y0,e): j=e-y; l.px(x,y,TH[1 if j==1 else 2 if j==2 else (4 if (x+r*3)%5==0 else 2 if (x+r*3)%5==3 else 3) if x<34 else (3 if (x+r*3)%5==0 else 1 if (x+r*3)%5==3 else 2)])
        l.rect(5,1,38,4,TH[3]); l.rect(5,1,38,1,TH[5]); l.rect(5,4,38,1,TH[1]); [l.rect(x,1,2,4,T[2]) for x in (11,23,35)]
    over(c,roof)
    return rim(c)
def site():
    c=C(103,58); T=TIMB; S_=STONE; Y,X=np.mgrid[0:58,0:103]
    # 쌓다 만 돌벽: 왼쪽이 높고 오른쪽으로 층층이 낮다. 문 자리가 비어 있다
    wall=np.zeros((58,103),bool)
    for x0,x1,y in ((22,32,14),(32,47,20),(47,63,20),(63,72,26),(72,81,38)): wall[y:52,x0:x1]=True
    wall&=~((X>=47)&(X<63)&(Y>=25)); courses(c,22,14,81,52,[6],[11,8,13],seed=6,clip=wall)
    for x0,x1,y in ((22,32,14),(32,47,20),(63,72,26),(72,81,38)): c.rect(x0,y,x1-x0,1,S_[5])
    c.rect(22,51,59,1,S_[0]); c.rect(48,50,14,2,S_[3]); c.rect(48,50,14,1,S_[4])
    c.fill((X>=47)&(X<63)&(Y>=25)&(Y<50),'#2a1c1a'); post(c,47,27,3,23); post(c,60,27,3,23); c.rect(44,22,22,5,OUT); beam(c,45,23,20,3)
    # 비계: 굵은 장대 셋, 널 깐 발판 두 층
    for x in (19,42,67): post(c,x,2,3,52)
    for y,x0,x1 in ((12,14,74),(33,14,46)):
        c.rect(x0-1,y-1,x1-x0+2,5,OUT); c.rect(x0,y,x1-x0,3,T[3]); c.rect(x0,y,x1-x0,1,T[5]); c.rect(x0,y+2,x1-x0,1,T[1]); [c.rect(q,y+1,1,2,T[1]) for q in range(x0+13,x1-3,15)]
    for x in (19,42,67):
        for y in (12,33):
            if y==33 and x>50: continue
            c.rect(x-1,y-1,5,5,OUT); c.rect(x,y,3,3,'#d9c48e'); c.rect(x,y+1,3,1,'#9c8450')                                    # 묶은 밧줄
    # 발판 위: 돌과 석회 통
    for x,y,w in ((26,5,9),(47,5,8),(56,5,8),(51,1,9)): over(c,lambda l:stone(l,x,y,w,6 if y>1 else 5,4))
    # 도르래와 두레박
    c.rect(66,3,18,5,OUT); beam(c,67,4,16,3); over(c,lambda l:(l.fill(l.ell(78,6,82,10),IRON[3]),l.px(79,7,IRON[5]))); c.rect(79,11,3,9,OUT); c.rect(80,11,1,9,'#d9c48e')
    def bk(l): l.poly([(76,22),(85,22),(84,30),(77,30)],T[3]); l.rect(77,23,2,7,T[4]); l.rect(76,22,10,1,IRON[4]); l.rect(77,27,8,1,IRON[3]); l.rect(77,20,8,2,S_[4]); l.rect(78,20,3,1,S_[5])
    over(c,bk)
    # 사다리
    def lad(l):
        for y in range(20,54,5): l.rect(7,y,9,2,T[4]); l.rect(7,y+1,9,1,T[2])
        for x in (5,15): l.rect(x,15,2,40,T[3]); l.rect(x,15,1,40,T[5])
    over(c,lad)
    # 땅에 쌓은 돌과 널
    for x,y,w in ((76,49,12),(89,49,12),(80,43,11),(92,43,8),(85,37,11)): over(c,lambda l:stone(l,x,y,w,7,4 if x<90 else 3))
    for k,(x,y) in enumerate(((22,53),(26,50))): over(c,lambda l:(l.rect(x,y,34,3,T[3]),l.rect(x,y,34,1,T[5]),l.rect(x,y+2,34,1,T[1]),l.rect(x+33,y,1,3,T[4])))
    return rim(c)
def devsign():
    c=C(54,61); T=TIMB; PA=['#b39c74','#dcc9a0','#f0e2bf','#fbf4dc']; IN='#4a5f86'
    for x in (8,42): post(c,x,8,4,51)
    c.rect(3,11,48,32,OUT); planks(c,4,12,46,30,6); beam(c,4,12,46,3); beam(c,4,39,46,3); beam(c,4,15,3,24,True); beam(c,47,15,3,24,True)
    # 집 설계도: 푸른 잉크
    def plan(l): l.rect(9,16,24,22,PA[2]); l.rect(9,16,24,1,PA[3]); l.rect(9,37,24,1,PA[0]); l.rect(32,17,1,21,PA[1]); l.px(9,37,PA[0])
    over(c,plan); I_=lambda *z:c.line(*z,IN)
    I_(12,25,20,18); I_(20,18,29,25); I_(12,25,29,25); I_(13,25,13,34); I_(28,25,28,34); I_(13,34,28,34); c.rect(19,29,4,6,IN); c.rect(20,30,2,4,PA[2]); c.rect(15,28,3,3,IN); c.px(16,29,PA[2]); c.rect(24,28,3,3,IN); c.px(25,29,PA[2]); c.rect(12,36,17,1,'#8a9ab4')
    c.rect(20,15,2,2,'#c9404a'); c.px(20,15,'#ef7a78')
    def n1(l): l.rect(36,17,9,10,PA[3]); l.rect(36,26,9,1,PA[1]); l.rect(38,20,5,1,'#8f7657'); l.rect(38,22,4,1,'#8f7657'); l.rect(38,24,5,1,'#8f7657'); l.rect(40,16,2,2,GOLD[3])
    def n2(l): l.rect(36,29,9,9,PA[2]); l.rect(36,37,9,1,PA[0]); l.rect(38,32,5,4,'#c9404a'); l.rect(39,33,3,2,PA[2]); l.rect(40,28,2,2,IRON[4])
    over(c,n1); over(c,n2)
    tiles(c,1,2,52,9,ch=5,sw=8,inset=3); c.rect(3,1,48,3,OUT); beam(c,4,1,46,2); 
    for x,k,n in ((4,1,4),(40,3,3)): tuft(c,x,59,n,seed=k)
    return rim(c)
def bar(c,P,w,R=TIMB):
    """굽은 나무 막대: 위 모서리 밝고 아래 짙다"""
    def f(l):
        q=[(x0+(x1-x0)*i/12,y0+(y1-y0)*i/12) for (x0,y0),(x1,y1) in zip(P,P[1:]) for i in range(13)]; q=np.array(q); k=9; q=np.stack([np.convolve(np.pad(q[:,i],k//2,mode='edge'),np.ones(k)/k,'valid') for i in (0,1)],1)
        for x,y in q: x,y=int(round(x)),int(round(y)); l.rect(x-w//2,y-w//2,w,w,R[3])
        m=l.opaque(); u=np.zeros_like(m); u[1:]=m[:-1]; d=np.zeros_like(m); d[:-1]=m[1:]; v=np.zeros_like(m); v[:,1:]=m[:,:-1]; l.fill(m&~d,R[1]); l.fill(m&~v&d,R[4]); l.fill(m&~u,R[5])
    over(c,f)
def plow():
    """쟁기: 왼쪽 위로 뻗은 손잡이 둘, 오른쪽으로 뻗은 긴 성에, 그 아래 흙을 가르는 쇠 보습"""
    c=C(44,34)
    for x,y,w in ((3,29,8),(33,29,8)): over(c,lambda l:(l.fill(l.ell(x,y-1,x+w-1,y+2),SOIL[1]),l.rect(x+1,y-1,w-3,1,SOIL[3])))        # 갈린 흙
    bar(c,[(8,2),(12,3),(15,10),(18,17),(20,21)],2)                          # 뒤쪽 손잡이
    bar(c,[(15,19),(22,17),(29,13),(35,12),(41,14)],3)                       # 성에(긴 나무)
    over(c,lambda l:(l.rect(39,14,3,6,IRON[3]),l.rect(39,14,1,6,IRON[5]),l.rect(40,16,1,2,IRON[0])))                            # 봇줄 거는 쇠
    over(c,lambda l:(l.rect(30,11,3,12,IRON[3]),l.rect(30,11,1,14,IRON[5]),l.rect(31,23,1,2,IRON[3])))                          # 앞 칼
    bar(c,[(2,7),(6,8),(9,14),(12,21),(15,26)],2); bar(c,[(8,12),(14,9)],2)  # 앞쪽 손잡이와 가로대
    def share(l):
        l.poly([(12,22),(20,19),(24,22),(36,31),(15,31)],IRON[3]); l.poly([(12,22),(20,19),(24,22),(27,25),(14,28)],IRON[4]); l.line(12,22,20,19,IRON[6]); l.line(13,23,21,20,IRON[5]); l.poly([(18,28),(28,26),(36,31),(24,31)],IRON[5]); l.line(28,27,35,31,IRON[6]); l.line(15,30,23,31,IRON[2]); l.px(16,23,IRON[1]); l.px(20,22,IRON[1])
    over(c,share)
    return rim(c)
def compost():
    """거름 상자: 널 틈이 보이는 낮은 상자 위로 거름 더미가 봉긋하고, 푸성귀와 짚이 섞였다"""
    c=C(44,43); T=TIMB; D=['#2a1a14','#4a3220','#6b4c2e','#94703f','#b89352']
    for x in (4,36): post(c,x,14,4,12)
    def h(l):
        Y,X=np.mgrid[0:43,0:44]; m=((X-21.5)/16.5)**2+((Y-27)/22.)**2<=1; l.fill(m,D[1])
        for x,y,w in ((17,6,9),(12,9,8),(21,10,8),(9,13,8),(18,14,9),(28,13,6),(7,18,8),(16,19,9),(26,18,8),(6,23,8),(15,24,10),(26,23,9)):      # 덩어리: 왼쪽 위가 밝다
            e=l.ell(x,y,x+w-1,y+5)&m; t=3 if x+y<30 else 2; l.fill(e,D[t]); l.fill(e&l.ell(x,y+1,x+w-1,y+6)&~l.ell(x,y-1,x+w-1,y+4),D[1]); l.rect(x+2,y,w-5,1,D[t+1])
        l.a[~m]=0
    over(c,h)
    for P,w,t in (([(8,22),(11,18),(16,17)],5,3),([(25,12),(29,11),(32,15)],5,2),([(16,10),(19,7),(23,8)],4,3)): over(c,lambda l:leaf(l,P,w,LEAF,t=t),LEAF[0])
    over(c,lambda l:(l.rect(18,20,5,2,CARR[1]),l.rect(18,20,4,1,CARR[2]),l.px(23,21,CARR[1]),l.px(17,19,LEAF[4]),l.px(17,20,LEAF[3])),D[0])
    for q in ((11,14,16,13),(20,15,25,16),(24,23,29,21),(12,24,16,22)): c.line(*q,'#ecd488')
    for k,y in enumerate((26,32,38)): c.rect(3,y-1,38,6,OUT); c.rect(4,y,36,4,T[3]); c.rect(4,y,36,1,T[5]); c.rect(4,y+3,36,1,T[1]); c.rect(10+k*7,y+2,7,1,T[2])      # 앞판
    for x in (3,37): post(c,x,23,4,19); [c.px(x+1,q,IRON[5]) for q in (28,34,40)]
    def fork(l):                                                             # 기대 세운 쇠스랑
        l.rect(30,4,1,24,T[5]); l.rect(31,4,1,24,T[2]); l.rect(28,3,6,2,T[4]); l.rect(28,3,6,1,T[5]); l.rect(26,28,10,2,IRON[4]); l.rect(26,28,10,1,IRON[6])
        for x in (26,29,32,35): l.rect(x,29,1,9,IRON[5]); l.px(x,38,IRON[6])
    over(c,fork)
    return rim(c)
DEV=dict(well=well,fountain=fountain,stall=stall,stall2=stall2,trough=trough,trough_empty=lambda:trough(False),coop=coop,site=site,devsign=devsign,plow=plow,compost=compost)
ALL=dict(earth=earth,fire=fire,frost=frost,light=light,verdant=verdant,wind=wind)
def sheet(L,f,S=3,cols=99,pad=8,bg='#9b9540'):
    rows=[L[i:i+cols] for i in range(0,len(L),cols)]; W=max(sum(o.w+pad for o in r) for r in rows)+pad; H=sum(max(o.h for o in r)+pad for r in rows)+pad; b=C(W,H); b.rect(0,0,W,H,bg); y=pad
    for r in rows:
        x=pad; h=max(o.h for o in r)
        for o in r: b.paste(o,x,y+h-o.h); x+=o.w+pad
        y+=h+pad
    b.save(f,S)

# ───────────────────────────── 말과 마차
BAY=['#2e1713','#552b1e','#7c4329','#a05f38','#bf8250','#dba872']; CHEST=['#33130f','#61241a','#8f3a22','#b45630','#d17a45','#eaa56c']; MANE=['#1c1214','#34211f','#54382e']
LEA=['#2a1710','#573018','#865026','#b57a3c']; CLOTH=['#9c8767','#c4ae88','#e2d2ab','#f3e8c8','#fdf8e4']; LACQ=['#3a1118','#621a24','#8e2831','#b43d40','#d36358']
def form(l,m,R,base=3,side=True):
    """덩어리 명암. side: 위가 밝고 배가 어둡다(옆모습). 아니면 왼쪽이 밝고 오른쪽이 어둡다(앞 · 뒷모습)"""
    M=m if side else m.T
    for k in np.where(M.any(0))[0]:
        q=np.where(M[:,k])[0]; a,b=q[0],q[-1]
        for v in q: u=(v-a)/max(1,b-a); d=1 if u<.2 else 0 if u<.62 else -1 if u<.86 else -2; x,y=(k,v) if side else (v,k); l.px(x,y,R[max(0,min(len(R)-1,base+d))])
def horse_side(c,ox,oy,R,left=True,blaze=True):
    """옆모습 말 (너비 45, 높이 37). (ox,oy)는 그림 왼쪽 위. 왼쪽을 보고 걷는다"""
    W=46; l=C(W,38); Y,X=np.mgrid[0:38,0:W]
    def leg(P,k,hoof):
        """다리 하나: 뼈대 점 (x, y, 너비)"""
        def f(q):
            for (x0,y0,w0),(x1,y1,w1) in zip(P,P[1:]):
                for y in range(y0,y1+1): u=(y-y0)/max(1,y1-y0); x=x0+(x1-x0)*u; w=int(round(w0+(w1-w0)*u)); a=int(round(x)); q.rect(a,y,w,1,R[k]); q.px(a,y,R[min(5,k+1)] if k>1 else R[k]); q.px(a+w-1,y,R[k-1]) if w>2 or k<2 else None
            x,y,w=P[-1]; q.rect(x-1,y+1,w+1,2,MANE[0]); q.px(x-1,y+1,MANE[2] if k>1 else MANE[1])
            if blaze and k>1: q.rect(x,y-2,w,3,'#e8d6bc')
        over(l,f,R[0])
    # 먼 쪽 다리 (어둡게): 앞다리는 들어 올렸고 뒷다리는 뒤로 민다
    leg([(13,17,5),(11,22,3),(9,26,3),(11,31,2)],1,0); leg([(32,17,6),(31,23,3),(32,27,3),(29,33,2)],1,0)
    # 꼬리
    over(l,lambda q:(q.poly([(39,12),(42,13),(44,17),(44,26),(43,30),(41,31),(41,22),(39,16)],MANE[1]),q.line(41,14,43,18,MANE[2]),q.line(43,18,43,26,MANE[2])),MANE[0])
    leg([(34,15,7),(36,20,5),(38,25,3),(39,28,3),(39,33,2)],3,0); leg([(16,16,6),(16,21,4),(17,26,3),(17,33,2)],3,0)
    # 몸 · 목 · 머리
    def body(q):
        n=C(W,38)
        n.poly([(15,12),(20,11),(27,12),(33,11),(37,11),(40,13),(41,16),(40,20),(35,20),(28,20),(21,22),(16,21),(13,16)],R[3])       # 몸통
        n.poly([(11,3),(14,4),(18,8),(22,12),(20,18),(15,20),(13,15),(11,9)],R[3])                                                   # 목
        m=n.opaque()
        for x in range(W):
            ys=np.where(m[:,x])[0]
            for y in ys: d=y-ys[0]; e=ys[-1]-y; q.px(x,y,R[5 if d==0 and x>22 else 4 if d<3 else 1 if e==0 and x>20 and x<36 else 2 if e<3 and x>17 else 3])
        q.fill(m&(((X-37)/4.)**2+((Y-15.5)/4.)**2<1)&(X+Y<53),R[4]); q.fill(m&(X>=33)&(X<=34)&(Y>=16),R[2]); q.fill(m&(((X-17)/2.4)**2+((Y-16)/3.4)**2<1),R[4]); q.fill(m&(X-Y>=4)&(X<20)&(Y>6)&(Y<18)&(X>16),R[2])
        n=C(W,38); n.poly([(9,3),(12,4),(12,8),(10,10),(7,12),(5,14),(3,14),(1,12),(2,10),(6,5)],R[3]); m=n.opaque(); q.fill(m,R[3])   # 머리
        q.fill(m&(X+Y<13),R[4]); q.fill(m&(X+Y>=18),R[2]); q.fill(m&(X<5)&(Y>10),R[2]); q.fill(m&(X<4)&(Y>12),R[1]); q.px(2,12,MANE[0]); q.rect(7,7,2,2,MANE[0]); q.px(7,6,R[5]); q.px(10,8,R[4])
        if blaze: q.line(7,4,3,9,'#f0dfc6')
    over(l,body,R[0])
    for x in range(35,41): l.px(x,20,R[3]); l.px(x,19,R[3])                                                                          # 넓적다리와 몸이 이어지는 자리
    for x in range(17,21): l.px(x,21,R[3]); l.px(x,20,R[3])
    # 귀와 갈기
    over(l,lambda q:(q.poly([(10,4),(10,1),(11,0),(12,3)],R[3]),q.line(10,1,10,3,R[5])),R[0])
    over(l,lambda q:(q.poly([(12,2),(15,4),(19,7),(23,11),(22,13),(19,12),(17,10),(15,8),(13,6)],MANE[1]),[q.line(x,y,x-1,y+2,MANE[2]) for x,y in ((14,4),(17,7),(20,10))]),MANE[0])
    # 마구: 굴레 · 목 고리 · 배띠
    l.line(9,4,7,11,LEA[1]); l.line(4,9,6,12,LEA[1]); l.px(6,11,GOLD[4]); l.line(7,12,16,14,LEA[0])
    over(l,lambda q:(q.poly([(21,11),(23,12),(19,21),(16,20)],LEA[2]),q.line(21,11,16,20,LEA[3]),q.line(23,12,19,21,LEA[1]),q.px(20,15,GOLD[4]),q.px(18,18,GOLD[4])),LEA[0])
    for y in range(11,23):
        for x,k in ((28,1),(29,2)):
            if l.a[y,x,3]: l.px(x,y,LEA[k])
    l.px(28,17,GOLD[4])
    if not left: l.a=l.a[:,::-1].copy()
    over(c,lambda q:q.paste(l,ox,oy),R[0])
def wheel(c,cx,cy,r,R=TIMB,hub=IRON,n=8,ph=.0):
    """옆에서 본 바퀴: 테 두 줄, 살, 굴대통"""
    def f(l):
        Y,X=np.mgrid[0:l.h,0:l.w]; d=np.hypot(X-cx,Y-cy); l.fill(d<=r+.3,'#2a1a18')
        for k in range(n): a=ph+k*2*math.pi/n; l.line(cx,cy,int(round(cx+(r-1)*math.cos(a))),int(round(cy+(r-1)*math.sin(a))),R[4 if math.cos(a)+math.sin(a)<.3 else 3])
        g=(d<=r+.3)&(d>r-1.35); l.fill(g,R[3]); l.fill(g&(X+Y<cx+cy-r*.5),R[5]); l.fill(g&(X+Y>cx+cy+r*.6),R[2]); l.fill(d<=1.5,hub[2]); l.px(cx,cy,hub[4]); l.px(cx-1,cy-1,hub[5] if len(hub)>5 else hub[4])
    over(c,f)
def edgewheel(c,x,y,h,w=4,R=TIMB):
    """앞에서 본 바퀴: 얇고 긴 테. 가운데 굴대"""
    def f(l):
        l.rect(x,y+2,w,h-4,R[3]); l.rect(x+1,y,w-2,h,R[3]); l.rect(x,y+2,1,h-4,R[5]); l.rect(x+w-1,y+2,1,h-4,R[1]); l.rect(x+1,y,w-2,1,R[5]); l.rect(x+1,y+h-1,w-2,1,R[1])
        for q in range(y+5,y+h-4,6): l.rect(x+1,q,w-2,1,R[1])
        l.rect(x,y+h//2-1,w,3,IRON[3]); l.rect(x,y+h//2-1,w,1,IRON[5])
    over(c,f)
def box(c,x,y,w,h,R=TIMB):
    def f(l): l.rect(x,y,w,h,R[3]); l.rect(x,y,w,1,R[5]); l.rect(x,y+h-1,w,1,R[1]); l.rect(x,y,1,h,R[4]); l.rect(x+w-1,y,1,h,R[2]); l.rect(x+1,y+h//2,w-2,1,R[1])
    over(c,f)
def sack(c,x,y,w,h):
    def f(l):
        m=l.ell(x,y+2,x+w-1,y+h+1); m[y+h:]=False; l.fill(m,'#c4a878'); l.fill(m&l.ell(x,y+2,x+w-3,y+h-1),'#dcc596'); l.rect(x+w//2-1,y,3,3,'#a98d60'); l.px(x+w//2-1,y,'#dcc596'); l.rect(x+w//2-1,y+2,3,1,LEA[1])
    over(c,f)
def cart_side(right=True):   # 게임(drawWagon)은 옆모습이 오른쪽을 본다고 친다
    """짐수레 옆모습. 지금 그림처럼 왼쪽을 본다. right=True면 같은 수레가 오른쪽을 본다(빛은 그대로 왼쪽 위)"""
    c=C(94,50); T=TIMB; m_=lambda x,w=1:94-x-w if right else x; Q=lambda P:[(m_(x),y) for x,y in P]
    sack(c,m_(83,9),13,9,10); box(c,m_(80,7),20,7,9); sack(c,m_(86,7),19,7,10)                                    # 뒤에 실은 짐
    def cover(l):
        l.poly(Q([(49,28),(48,9),(51,4),(56,2),(71,2),(76,4),(79,9),(78,28)]),CLOTH[3]); m=l.opaque(); Y,X=np.mgrid[0:50,0:94]; seg=sorted((m_(a,b-a),m_(a,b-a)+b-a) for a,b in ((48,58),(58,69),(69,80)))
        for n,(x0,x1) in enumerate(seg):                                   # 테와 테 사이가 살짝 꺼진 천
            for x in range(x0,x1): u=(x-x0)/(x1-x0); k=4 if u<.22 else 3 if u<.6 else 2 if u<.86 else 1; l.fill(m&(X==x),CLOTH[max(0,k-(n==2))])
            l.fill(m&(X>=x0+3)&(X<x1-1)&(Y<4),CLOTH[4]); w=(x1-x0)//2; [l.rect(x0+3+n,y+n,w-1,1,CLOTH[[3,2,1][n]]) for y in (9,15,20)]
        l.fill(m&(Y>=25),CLOTH[1]); l.fill(m&(Y==24)&(X%6<4),CLOTH[2])
        for x0,x1 in seg[1:]: l.rect(x0,3,1,25,CLOTH[0])
    over(c,cover)
    # 짐칸
    c.rect(m_(47,46),28,46,12,OUT); planks(c,m_(48,44),29,44,10,5); c.rect(m_(48,44),29,44,1,T[5]); [(c.rect(m_(x,2),29,2,10,T[2]),c.rect(m_(x,2),29,1,10,T[4]),c.px(m_(x,2),31,IRON[5]),c.px(m_(x,2),36,IRON[5])) for x in (48,59,71,90)]
    for x in (53,64,75,86): c.rect(m_(x,2),27,2,3,LEA[1]); c.px(m_(x,2),27,LEA[3])
    c.rect(m_(43,5),22,5,10,OUT); c.rect(m_(44,3),23,3,9,T[3]); c.rect(m_(44,3),23,3,1,T[5]); c.rect(m_(44,3),31,3,1,T[1])     # 마부 자리 앞판
    c.rect(m_(50,40),39,40,3,OUT); c.rect(m_(51,38),40,38,1,T[1])
    horse_side(c,m_(1,46),12,BAY,not right)
    over(c,lambda l:[l.line(m_(20),31+d,m_(56),38+d,k) for d,k in ((0,T[4]),(1,T[2]))])                          # 끌채
    wheel(c,m_(60),40,8,ph=.2); wheel(c,m_(82),39,9,ph=.4)
    return rim(c)
def coach_side():
    c=C(94,49); L=LACQ; G=GOLD; T=TIMB
    # 지붕 위 짐
    box(c,8,3,13,6,['#2a1814','#46281c','#6b4028','#8a5836','#a8744a','#c89a68']); c.rect(12,3,1,6,G[2]); c.rect(17,3,1,6,G[2]); 
    def roll(l): l.rect(23,4,12,5,'#4b7a8a'); l.rect(23,4,12,1,'#86b4bc'); l.rect(23,8,12,1,'#2c4d5c'); l.rect(26,4,1,5,LEA[3]); l.rect(31,4,1,5,LEA[3]); l.rect(34,5,1,3,'#2c4d5c')
    over(c,roll)
    # 몸체: 아래가 둥글게 모인 옻칠 상자
    def hull(l):
        l.poly([(4,12),(43,12),(43,29),(40,36),(7,36),(4,29)],L[2]); m=l.opaque(); Y,X=np.mgrid[0:49,0:94]; l.fill(m&(X<6),L[3]); l.fill(m&(X>39),L[1]); l.fill(m&(Y>33),L[1]); l.fill(m&(Y==25),G[2]); l.fill(m&(Y==26),L[0]); l.fill(m&(Y==27)&(X<36),L[3])
        l.fill(m&(X>=17)&(X<=29)&((X==17)|(X==29)),L[0]); l.fill(m&(X==18),L[3])
    over(c,hull)
    for x,w in ((7,8),(19,9),(32,8)):                                       # 창: 금테, 유리, 양쪽으로 묶은 커튼
        c.rect(x-1,14,w+2,11,L[0]); c.rect(x,15,w,9,G[2]); c.rect(x,15,w,1,G[4]); c.rect(x+1,16,w-2,7,'#2b2a38'); c.rect(x+1,16,w-2,1,'#e8d09a'); c.rect(x+1,17,1,4,'#d9b878'); c.rect(x+w-2,17,1,4,'#b8935a'); c.line(x+w-3,18,x+w-6,21,'#5d7488'); c.px(x+2,17,'#d9b878'); c.px(x+w-3,17,'#b8935a')
    c.rect(18,28,11,1,L[3]); c.rect(18,33,11,1,L[0]); c.rect(20,30,7,3,L[1]); c.rect(20,30,7,1,L[0]); c.rect(26,27,2,3,G[4]); c.px(27,29,G[1])        # 문짝 널과 손잡이
    # 지붕: 앞뒤로 내민 둥근 널 지붕
    def roof(l):
        l.poly([(3,9),(44,9),(47,13),(1,13)],T[3]); l.rect(3,9,42,1,T[5]); l.rect(1,13,47,1,G[2]); l.rect(1,13,30,1,G[4]); [l.line(x,10,x-1 if x<24 else x+1,12,T[1]) for x in range(8,43,6)]
    over(c,roof)
    # 마부 자리: 등받이 · 방석 · 발판
    over(c,lambda l:(l.poly([(44,20),(47,20),(48,28),(54,28),(54,31),(44,31)],T[3]),l.rect(44,20,3,1,T[5]),l.rect(48,28,6,1,L[4]),l.rect(48,29,6,1,L[2]),l.rect(44,31,11,1,T[1])))
    over(c,lambda l:(l.poly([(44,31),(56,31),(61,26),(62,27),(58,34),(44,35)],T[2]),l.line(56,31,61,26,T[5]),l.line(45,32,55,32,T[4])))
    over(c,lambda l:(l.rect(48,15,4,5,G[3]),l.rect(49,16,2,3,'#fff3c0'),l.rect(48,14,4,1,G[1]),l.rect(49,20,2,1,G[1]),l.px(48,15,G[5])))      # 등불
    c.rect(6,36,44,3,OUT); c.rect(7,37,42,1,IRON[3])
    horse_side(c,48,11,CHEST,False,blaze=False)
    over(c,lambda l:[l.line(52,36+d,74,30+d,k) for d,k in ((0,T[4]),(1,T[2]))])
    GW=GOLD[:4]+['#f3cb66','#f8dc88']; wheel(c,11,38,9,GW,ph=.4); wheel(c,41,39,8,GW,ph=.2)
    return rim(c)
def horse_front(c,cx,y0,R,blaze=True):
    """앞에서 본 말: 귀 꼭대기 y0, 발굽 끝 y0+43. 한쪽 앞다리를 들었다"""
    Y,X=np.mgrid[0:c.h,0:c.w]
    for x in (cx-5,cx+3): over(c,lambda l:(l.rect(x,y0+24,3,14,R[1]),l.rect(x-(x<cx),y0+37,4,2,MANE[0])),R[0])                  # 뒷다리 (어둡게)
    def leg(x,h,s_):
        def f(l):
            q=y0+22; l.rect(x,q,5,h-13,R[3]); l.rect(x,q,2,h-13,R[4]); l.rect(x+4,q,1,h-13,R[2]); k=q+h-13; l.rect(x+1,k,3,8,R[3]); l.rect(x+1,k,1,8,R[4]); l.rect(x,k-2,5,2,R[2]); l.px(x+1,k-2,R[4])
            l.rect(x+1,k+5,3,3,'#e8d6bc' if blaze else R[1]); l.rect(x,k+8,5,3,MANE[0]); l.rect(x,k+8,3,1,MANE[2])
        over(c,f,R[0])
    leg(cx-7,23,0); leg(cx+3,20,1)
    def chest(l):
        m=l.mask([(cx-5,y0+10),(cx+5,y0+10),(cx+8,y0+15),(cx+8,y0+22),(cx+6,y0+27),(cx+2,y0+26),(cx,y0+28),(cx-2,y0+26),(cx-6,y0+27),(cx-8,y0+22),(cx-8,y0+15)]); form(l,m,R,3,False); l.fill(m&(X==cx)&(Y>y0+20),R[1]); l.fill(m&(Y>=y0+26),R[2])
    over(c,chest,R[0])
    def col(l):                                                             # 목 고리 (가죽 테)
        o=l.ell(cx-7,y0+8,cx+7,y0+25); i=l.ell(cx-5,y0+7,cx+5,y0+22); l.fill(o&~i,LEA[2]); l.fill(o&~i&(X<cx-2),LEA[3]); l.fill(o&~i&(X>cx+4),LEA[1]); l.rect(cx-1,y0+23,3,3,GOLD[3]); l.px(cx-1,y0+23,GOLD[5])
    over(c,col,LEA[0])
    def head(l):
        m=l.mask([(cx-3,y0+3),(cx+3,y0+3),(cx+4,y0+7),(cx+3,y0+12),(cx+2,y0+16),(cx+2,y0+19),(cx+1,y0+21),(cx-1,y0+21),(cx-2,y0+19),(cx-2,y0+16),(cx-3,y0+12),(cx-4,y0+7)]); form(l,m,R,3,False); l.fill(m&(Y>y0+17),R[1]); l.px(cx-1,y0+19,MANE[0]); l.px(cx+1,y0+19,MANE[0]); l.px(cx,y0+18,R[2])
        if blaze: l.rect(cx-1,y0+8,2,8,'#f0dfc6'); l.px(cx,y0+16,'#f0dfc6')
        for sx in (-4,3): l.rect(cx+sx,y0+8,2,2,MANE[0]); l.px(cx+sx,y0+7,R[5 if sx<0 else 3])
        l.rect(cx-3,y0+6,7,1,LEA[1]); l.rect(cx-3,y0+14,7,1,LEA[1]); l.px(cx-3,y0+14,GOLD[4]); l.px(cx+3,y0+14,GOLD[4])
    over(c,head,R[0])
    for sx in (-1,1): over(c,lambda l:(l.poly([(cx+sx*2,y0+4),(cx+sx*4,y0+4),(cx+sx*4,y0+1),(cx+sx*3,y0)],R[4 if sx<0 else 2]),l.px(cx+sx*3,y0+3,R[1])),R[0])
    over(c,lambda l:(l.poly([(cx-1,y0+2),(cx+1,y0+2),(cx+1,y0+6),(cx,y0+8),(cx-1,y0+6)],MANE[1]),l.line(cx-1,y0+2,cx-1,y0+5,MANE[2])),MANE[0])
def horse_back(c,cx,y0,R,h=36):
    """뒤에서 본 말의 윗몸(엉덩이 아래는 마차에 가린다). 귀 꼭대기 y0"""
    Y,X=np.mgrid[0:c.h,0:c.w]
    def body(l):
        m=l.mask([(cx-3,y0+3),(cx+3,y0+3),(cx+4,y0+7),(cx+4,y0+13),(cx+5,y0+17),(cx+8,y0+21),(cx+9,y0+26),(cx+9,y0+h),(cx-9,y0+h),(cx-9,y0+26),(cx-8,y0+21),(cx-5,y0+17),(cx-4,y0+13),(cx-4,y0+7)]); form(l,m,R,3,False)
        l.fill(m&(((X-cx+4)/3.)**2+((Y-y0-28)/4.)**2<1),R[5]); l.fill(m&(((X-cx-4)/3.)**2+((Y-y0-28)/4.)**2<1),R[3]); l.fill(m&(X==cx)&(Y>y0+22),R[1]); l.rect(cx-4,y0+7,9,1,LEA[1])
    over(c,body,R[0])
    for sx in (-1,1): over(c,lambda l:(l.poly([(cx+sx*2,y0+4),(cx+sx*4,y0+4),(cx+sx*4,y0+1),(cx+sx*3,y0)],R[4 if sx<0 else 2])),R[0])
    over(c,lambda l:(l.poly([(cx-1,y0+2),(cx+1,y0+2),(cx+2,y0+9),(cx+2,y0+16),(cx+1,y0+21),(cx-1,y0+17),(cx-1,y0+9)],MANE[1]),[l.line(cx,y0+q,cx+1,y0+q+2,MANE[2]) for q in (4,9,14)]),MANE[0])
    def har(l):
        for y,e in ((y0+20,7),(y0+27,9)):
            for x in range(cx-e,cx+e+1): z=y+int(round(2*(1-abs(x-cx)/e))); l.rect(x,z,1,2,LEA[2 if x<cx+3 else 1]); l.px(x,z,LEA[3 if x<cx+3 else 2])
        l.rect(cx-1,y0+22,3,2,GOLD[3]); l.px(cx-1,y0+22,GOLD[5])
    over(c,har,LEA[0])
def bonnet(c,cx,y0,hw,h,y1,oy,ow,oh):
    """앞 · 뒤에서 본 천 덮개: 둥근 윗등(위에서 살짝 내려다본다)과 아치 입구. (oy: 입구 꼭대기, ow 반너비)"""
    Y,X=np.mgrid[0:c.h,0:c.w]
    def f(l):
        top=l.ell(cx-hw,y0,cx+hw,y0+2*h)&(Y<=y0+h); m=top|((abs(X-cx)<=hw)&(Y>y0+h)&(Y<=y1)); form(l,m,CLOTH,3,False)
        for q in (6,13): r=l.ell(cx-hw,y0+q,cx+hw,y0+q+2*h)&~l.ell(cx-hw,y0+q+1,cx+hw,y0+q+1+2*h)&(Y<=y0+q+h); l.fill(r&m&(X<=cx+hw*.5),CLOTH[2]); l.fill(r&m&(X>cx+hw*.5),CLOTH[0])
        # 입구 테: 두툼한 천 말이
        o=l.ell(cx-hw,oy-4,cx+hw,oy-4+2*oh)&(Y<=oy+oh-4)|((abs(X-cx)<=hw)&(Y>oy+oh-4)&(Y<=y1)); i=l.ell(cx-ow,oy,cx+ow,oy+2*oh)&(Y<=oy+oh)|((abs(X-cx)<=ow)&(Y>oy+oh)&(Y<=y1)); rim_=o&~i
        l.fill(rim_,CLOTH[3]); l.fill(rim_&(X<cx-hw*.35),CLOTH[4]); l.fill(rim_&(X>cx+hw*.45),CLOTH[1]); e=o&~(l.ell(cx-hw,oy-3,cx+hw,oy-3+2*oh)&(Y<=oy+oh-3)|((abs(X-cx)<=hw)&(Y>oy+oh-3))); l.fill(e,CLOTH[0])
        l.fill(i,'#2a1a18')
    over(c,f)
def cart_front():
    c=C(40,89); cx=19; T=TIMB
    for x in (1,35): edgewheel(c,x,36,28); 
    c.rect(5,46,29,3,OUT)
    bonnet(c,cx,1,15,13,48,23,11,10)
    box(c,cx-9,35,8,7); box(c,cx+1,33,9,9); sack(c,cx-9,39,10,9); sack(c,cx+2,40,8,8)
    c.rect(4,46,31,13,OUT); planks(c,5,47,29,11,5); c.rect(5,47,29,1,T[5]); [ (c.rect(x,47,2,11,T[4 if x<9 else 2]),c.px(x,49,IRON[5]),c.px(x,55,IRON[5])) for x in (5,32)]
    for x in (cx-11,cx+10): c.rect(x-1,57,4,24,OUT); c.rect(x,57,2,23,T[4]); c.rect(x+1,57,1,23,T[2])       # 끌채
    horse_front(c,cx,45,BAY)
    return rim(c)
def cart_back():
    c=C(38,95); cx=18; T=TIMB
    horse_back(c,cx,1,BAY,38)
    for x in (1,33): edgewheel(c,x,63,31)
    bonnet(c,cx,33,15,11,76,54,11,9)
    box(c,cx-9,63,8,8); box(c,cx+1,60,9,11); sack(c,cx-3,65,9,11); box(c,cx-10,69,7,7); sack(c,cx+4,68,7,8)
    c.rect(2,74,33,13,OUT); planks(c,3,75,31,11,5); c.rect(3,75,31,1,T[5]); [ (c.rect(x,75,2,11,T[4 if x<9 else 2]),c.px(x,77,IRON[5]),c.px(x,83,IRON[5])) for x in (3,32)]
    over(c,lambda l:(l.rect(cx-2,78,5,4,IRON[3]),l.rect(cx-2,78,5,1,IRON[5]),l.px(cx,80,IRON[0])))
    c.rect(4,86,29,3,OUT); c.rect(5,87,27,1,IRON[3])
    return rim(c)
def vault(c,cx,y0,hw,h,y1,R=TIMB):
    """마차 지붕: 널을 이은 둥근 등을 위에서 내려다본 모양. 앞 끝에 금테"""
    Y,X=np.mgrid[0:c.h,0:c.w]
    def f(l):
        S=lambda x:int(round(3*(1-((x-cx)/(hw+.5))**2)))
        for x in range(cx-hw,cx+hw+1):
            u=(x-cx+hw)/(2*hw); t=4 if u<.28 else 3 if u<.66 else 2; e=S(x)
            for y in range(y0+3-e,y1+3-e+1): l.px(x,y,R[t+1 if y==y0+3-e else t])
            for r,y in enumerate(range(y0+8,y1,6)): l.px(x,y-e+3,R[t-2 if t>2 else 1]); l.px(x,y-e+4,R[min(5,t+1)])
            l.px(x,y1+3-e,GOLD[1]); l.px(x,y1+2-e,GOLD[4 if u<.5 else 3])
        for r,y in enumerate(range(y0+3,y1,6)):
            for x in range(cx-hw+4+(r%2)*4,cx+hw-1,8): e=S(x); [l.px(x,q-e,R[1]) for q in range(y+(0 if r else 1),min(y+5,y1+1))]
    over(c,f)
def coach_front():
    c=C(39,103); cx=19; L=LACQ; G=GOLD; T=TIMB
    for x in (1,34): edgewheel(c,x,27,24,4,G); edgewheel(c,x,50,22,4,G)
    def hull(l):
        l.rect(6,20,27,40,L[2]); l.rect(6,20,3,40,L[3]); l.rect(29,20,4,40,L[1])
    over(c,hull); 
    c.rect(9,23,21,15,L[0]); c.rect(10,24,19,13,G[2]); c.rect(10,24,19,1,G[4]); c.rect(11,25,17,11,'#2b2a38'); c.rect(11,25,17,2,'#e8d09a'); c.rect(11,30,2,4,'#d9b878'); c.rect(26,30,2,4,'#b8935a'); c.line(22,28,17,33,'#5d7488'); c.line(23,28,18,33,'#5d7488')
    for x in (6,30): over(c,lambda l:(l.rect(x,28,3,5,G[3]),l.rect(x+1,29,1,3,'#fff3c0'),l.rect(x,27,3,1,G[1]),l.rect(x,33,3,1,G[1])))
    vault(c,cx,1,17,3,17)
    # 마부 자리: 등받이 · 방석 · 발판
    box(c,8,40,23,5); over(c,lambda l:(l.rect(7,45,25,5,L[3]),l.rect(7,45,25,2,L[4]),l.rect(7,49,25,1,L[1]),[l.px(x,47,L[1]) for x in range(11,30,5)])); 
    c.rect(6,51,27,6,'#2a1a18'); box(c,6,55,27,6)
    for x in (cx-11,cx+10): c.rect(x-1,61,4,24,OUT); c.rect(x,61,2,23,T[4]); c.rect(x+1,61,1,23,T[2])
    horse_front(c,cx,59,CHEST,blaze=False)
    return rim(c)
def coach_back():
    c=C(38,94); cx=18; L=LACQ; G=GOLD; T=TIMB
    horse_back(c,cx,1,CHEST,38)
    for x in (1,33): edgewheel(c,x,48,20,4,G); edgewheel(c,x,69,24,4,G)
    def hull(l): l.poly([(5,56),(31,56),(31,80),(28,85),(8,85),(5,80)],L[2]); l.rect(5,56,3,24,L[3]); l.rect(28,56,4,24,L[1]); l.rect(7,83,23,2,L[1])
    over(c,hull)
    c.rect(10,59,17,12,L[0]); c.rect(11,60,15,10,G[2]); c.rect(11,60,15,1,G[4]); c.rect(12,61,13,8,'#2b2a38'); c.rect(12,61,13,1,'#e8d09a'); c.rect(12,62,2,5,'#d9b878'); c.rect(23,62,2,5,'#b8935a'); c.line(20,63,16,67,'#5d7488'); c.line(21,63,17,67,'#5d7488')
    c.rect(5,72,27,1,G[3]); c.rect(5,73,27,1,L[0])
    box(c,8,74,21,9,['#2a1814','#46281c','#6b4028','#8a5836','#a8744a','#c89a68']); [(c.rect(x,74,2,9,G[2]),c.rect(x,74,1,9,G[4])) for x in (12,23)]; c.rect(17,77,3,3,G[3]); c.px(18,78,G[0])      # 뒤에 실은 궤짝
    for x in (6,29): over(c,lambda l:(l.rect(x,75,3,3,'#e2574a'),l.px(x,75,'#ffb09a')))
    vault(c,cx,34,16,3,53)
    c.rect(4,85,29,3,OUT); c.rect(5,86,27,1,IRON[3])
    return rim(c)
CARTS=dict(cart_side=cart_side,coach_side=coach_side,cart_front=cart_front,cart_back=cart_back,coach_front=coach_front,coach_back=coach_back)
OUTS={'bld/tower':('tower.json',{**CARTS,**{'tower_'+k:f for k,f in ALL.items()}}),'dev':('dev.json',DEV)}
if __name__=='__main__':
    import sys,json
    A_={**ALL,**DEV,**CARTS}; want=sys.argv[3:]
    if want:                                                             # 몇 개만 크게 보기
        want=list(DEV) if want==['dev'] else list(ALL) if want==['tower'] else list(CARTS) if want==['cart'] else want; b=want[0] in ALL; sheet([A_[k]() for k in want],sys.argv[2]+'/t.png',3 if b and len(want)>3 else 4 if b else 5 if want[0] in DEV else 6,99 if b else 4 if want[0] in DEV else 6); sys.exit()
    for d,(j,F) in OUTS.items():
        D=f'{sys.argv[1]}/tex/{d}'; M={}
        for k,f in F.items(): c=f(); c.save_tex(f'{D}/{k}.png'); M[k]={'w':c.w,'h':c.h}
        json.dump(M,open(f'{D}/{j}','w')); print(d,M)
