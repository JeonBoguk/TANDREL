"""마왕군 · 마수 움직임 컷의 바탕: 그림을 조각(층)으로 떼고, 팔다리 · 옷자락 · 무기를 한 칸씩 찍어 겹친다.
좌표는 발자리가 기준이다. x = 0 이 몸 가운데 줄, y = -1 이 땅에 닿는 맨 아랫줄(위로 갈수록 작아진다)."""
import json, os, math
import numpy as np
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'..','..'); OUT=os.path.join(HERE,'out_monsters')
INK=(0x26,0x18,0x0f)      # 마왕군 그림의 테두리
INKB=(0x2a,0x22,0x26)     # 마수 그림의 테두리
def hx(c): c=c.lstrip('#'); return tuple(int(c[i:i+2],16) for i in (0,2,4))
def mix(a,b,t): return tuple(int(round(p+(q-p)*t)) for p,q in zip(a,b))
class L(dict):
    """층 하나: (x, y) → (r, g, b)"""
    def mv(s,dx,dy=0): return L({(x+dx,y+dy):c for (x,y),c in s.items()})
    def __add__(s,o): r=L(s); r.update(o); return r          # o가 앞(위)
    def under(s,o): r=L(o); r.update(s); return r            # o가 뒤(아래)
    def keep(s,f): return L({k:c for k,c in s.items() if f(*k)})
    def drop(s,f): return L({k:c for k,c in s.items() if not f(*k)})
    def tone(s,t,to=(0x26,0x18,0x0f)): return L({k:(c if c in(INK,INKB) else mix(c,to,t)) for k,c in s.items()})
    def swap(s,m): return L({k:m.get(c,c) for k,c in s.items()})
    def ol(s,c=INK,sides='udlr'):
        r=L(); D={'u':(0,-1),'d':(0,1),'l':(-1,0),'r':(1,0)}
        for (x,y) in s:
            for q in sides:
                k=(x+D[q][0],y+D[q][1])
                if k not in s: r[k]=c
        r.update(s); return r
    def flip(s,cx=0): return L({(2*cx-x,y):c for (x,y),c in s.items()})
    def put(s,pts,c):
        r=L(s)
        for p in pts: r[tuple(p)]=c
        return r
    def bb(s): X=[k[0] for k in s]; Y=[k[1] for k in s]; return min(X),min(Y),max(X),max(Y)
def art(rows,pal,x=0,y=0):
    """글자 그림 → 층. '.' · ' ' 빈칸, '#' 테두리. (x, y) = 왼쪽 위 칸"""
    if isinstance(rows,str): rows=[r for r in rows.split('\n') if r.strip()]
    r=L()
    for j,row in enumerate(rows):
        for i,ch in enumerate(row):
            if ch in '. ': continue
            r[(x+i,y+j)]=pal[ch]
    return r
def line(p,q):
    (x0,y0),(x1,y1)=p,q; n=max(abs(x1-x0),abs(y1-y0),1)
    return [(int(math.floor(x0+(x1-x0)*i/n+0.5)),int(math.floor(y0+(y1-y0)*i/n+0.5))) for i in range(int(math.ceil(n))+1)]
def path(pts):
    r=[]
    for a,b in zip(pts,pts[1:]):
        for k in line(a,b):
            if k not in r: r.append(k)
    return r
def limb(p,q,w,c,lit=None):
    """두 점 사이 굵기 w인 마디. 세로에 가까우면 가로로, 가로에 가까우면 세로로 두께를 준다. lit = 왼쪽(위) 한 줄 밝은 색"""
    r=L(); v=abs(q[1]-p[1])>=abs(q[0]-p[0])
    for (x,y) in line(p,q):
        for k in range(w):
            r[(x+k,y) if v else (x,y+k)]=(lit if (k==0 and lit) else c)
    return r
def comp(*ls):
    r=L()
    for l in ls:
        if l: r.update(l)
    return r
# ── 원래 그림 읽기 ──────────────────────────────
_c={}
SRC=os.path.join(os.path.dirname(os.path.abspath(__file__)),'monsters_src')   # 옛 그림(재료). game/tex는 새 그림으로 덮이므로 거기서 읽지 않는다
def sheet(kind,name):
    k=(kind,name)
    if k not in _c:
        d=os.path.join(SRC,'realm','anim') if kind=='r' else os.path.join(SRC,'beast')
        a=np.array(Image.open(os.path.join(d,name+'.png')).convert('RGBA'))
        m=json.load(open(os.path.join(d,(name if kind=='r' else 'beast')+'.json'),encoding='utf8'))
        _c[k]=(a,{f['name']:f for f in m['frames']} if kind=='r' else dict(enumerate(m[name]['f'])))
    return _c[k]
def pic(kind,name,cut,cx):
    """원래 컷 하나 → 층. cx = 그 그림에서 몸 가운데 줄로 삼을 칸 번호. 마왕군은 2×2 묶음을 한 칸으로 읽는다"""
    a,F=sheet(kind,name); f=F[cut]; p=a[f['y']:f['y']+f['h'],f['x']:f['x']+f['w']]
    if kind=='r': p=p[::2,::2]
    h=p.shape[0]; r=L()
    for y,x in zip(*np.where(p[...,3]>0)): r[(int(x)-cx,int(y)-h)]=tuple(int(v) for v in p[y,x,:3])
    return r
def box(l,cx,h,x0,y0,x1,y1):
    """그림 칸 번호(격자 보기의 번호)로 네모를 잘라 온다"""
    return l.keep(lambda x,y:x0<=x+cx<=x1 and y0<=y+h<=y1)
# ── 다듬기 ─────────────────────────────────────
def islands(l):
    left=set(l); out=[]
    while left:
        st=[left.pop()]; g=[st[0]]
        while st:
            x,y=st.pop()
            for a in (-1,0,1):
                for b in (-1,0,1):
                    k=(x+a,y+b)
                    if k in left: left.remove(k); st.append(k); g.append(k)
        out.append(g)
    return sorted(out,key=len,reverse=True)
def holes(l):
    """둘레가 막힌 빈칸 묶음"""
    x0,y0,x1,y1=l.bb(); x0-=1;y0-=1;x1+=1;y1+=1; seen={(x0,y0)}; st=[(x0,y0)]
    while st:
        x,y=st.pop()
        for k in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
            if x0<=k[0]<=x1 and y0<=k[1]<=y1 and k not in seen and k not in l: seen.add(k); st.append(k)
    E={(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)}-seen-set(l); out=[]
    while E:
        st=[E.pop()]; g=[st[0]]
        while st:
            x,y=st.pop()
            for k in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
                if k in E: E.remove(k); st.append(k); g.append(k)
        out.append(g)
    return out
def tidy(l,ink=INK,small=3,hole=2,keep=()):
    """떨어진 부스러기(small칸 이하)를 지우고, 한두 칸짜리 빈틈은 테두리 색으로 메운다"""
    r=L(l)
    for g in islands(r)[1:]:
        if len(g)<=small and not any(k in keep for k in g):
            for k in g: del r[k]
    for g in holes(r):
        if len(g)<=hole:
            for k in g: r[k]=ink
    return r
def closed(l,ink=INK,free=()):
    """바깥에 닿은 색칸을 테두리로 감싼다. free에 든 색(빛나는 날 · 불꽃)은 그대로 둔다"""
    r=L(l)
    for (x,y),c in l.items():
        if c==ink or c in free: continue
        for k in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
            if k not in l and k[1]<0: r[k]=ink
    return r
# ── 저장 ──────────────────────────────────────
def raster(l,S=1):
    x0,y0,x1,y1=l.bb(); a=np.zeros((-y0,x1-x0+1,4),np.uint8)
    for (x,y),c in l.items():
        if y<0: a[y-y0,x-x0]=(*c,255)
    return a if S==1 else a.repeat(S,0).repeat(S,1)
def seal(l):
    """색 있는 칸이 바깥과 바로 닿는 자리만 윤곽선으로 막는다(이미 있는 선은 두껍게 하지 않는다)"""
    r=L(l)
    for (x,y),c in l.items():
        if c!=INK:
            for q in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)): r.setdefault(q,INK)
    return r
def save_realm(name,cuts,anims):
    """cuts: [(이름, 층)…]. 칸 바닥 = 땅. 2×2 묶음으로 저장"""
    R=[(n,raster(l,2),-l.bb()[0]) for n,l in cuts]; W=sum(a.shape[1]+2 for _,a,_ in R); H=max(a.shape[0] for _,a,_ in R)
    sh=np.zeros((H,W,4),np.uint8); F=[]; x=0
    for n,a,cx in R:
        h,w=a.shape[:2]; sh[H-h:,x:x+w]=a; F.append({'name':n,'w':w,'h':h,'ax':cx*2+1,'ay':h,'x':x,'y':H-h}); x+=w+2
    d=os.path.join(OUT,'tex','realm','anim'); os.makedirs(d,exist_ok=True); Image.fromarray(sh).save(os.path.join(d,name+'.png'))
    json.dump({'frames':F,'anims':{k:[[n,t] for n,t in v] for k,v in anims.items()}},open(os.path.join(d,name+'.json'),'w',encoding='utf8'),ensure_ascii=False,indent=1)   # game/tex와 같은 꼴(한 칸 들여쓰기, 줄 끝은 그 컴퓨터 방식)
def save_beast(name,cuts,a,meta,maxw=2000):
    """cuts: [(층, 뜬 높이)…]. 뜬 만큼 ay를 h보다 크게"""
    F=[]; R=[]
    for l,up in cuts:
        x0,y0,x1,y1=l.bb(); r=np.zeros((y1-y0+1,x1-x0+1,4),np.uint8)
        for (x,y),c in l.items(): r[y-y0,x-x0]=(*c,255)
        R.append((r,-x0,-y0+up))
    rows=[[]]; x=0
    for r in R:
        if x+r[0].shape[1]>maxw: rows.append([]); x=0
        rows[-1].append(r); x+=r[0].shape[1]+2
    W=max(sum(r[0].shape[1]+2 for r in q) for q in rows); hs=[max(r[0].shape[0] for r in q) for q in rows]
    sh=np.zeros((sum(hs)+2*(len(hs)-1),W,4),np.uint8); y=0
    for q,H in zip(rows,hs):
        x=0
        for r,ax,ay in q: h,w=r.shape[:2]; sh[y+H-h:y+H,x:x+w]=r; F.append({'x':x,'y':y+H-h,'w':w,'h':h,'ax':ax,'ay':ay}); x+=w+2
        y+=H+2
    d=os.path.join(OUT,'tex','beast'); os.makedirs(d,exist_ok=True); Image.fromarray(sh).save(os.path.join(d,name+'.png')); meta[name]={'f':F,'v':1,'a':a}
# ── 옷자락 · 칼 ────────────────────────────────
def cloth(y0,y1,a0,b0,a1,b1,tones,folds=(),hem=(),p=1.6,ink=INK,side='udlr',bow=0):
    """드리운 천: 위 줄 a0…b0 에서 아래 줄 a1…b1 까지. p가 크면 아래로 갈수록 벌어진다. bow = 가운데가 부푸는 칸수.
    tones = (그늘, 바탕, 밝음). folds = [(자리 0…1, 톤 번호)…] 주름, hem = 왼쪽부터 한 칸씩 아랫단이 짧아지는 칸수"""
    r=L(); n=max(1,y1-y0)
    for y in range(y0,y1+1):
        t=(y-y0)/n; e=t**p; s=math.sin(math.pi*t)*bow; a=int(math.floor(a0+(a1-a0)*e+s+0.5)); b=int(math.floor(b0+(b1-b0)*e+s+0.5))
        for x in range(a,b+1):
            u=(x-a)/max(1,b-a); k=1
            for f,c in folds:
                if abs(x-(a+f*(b-a)))<=0.5: k=c
            if x==b: k=min(k,0)
            i=int(u*(len(hem)-1)+0.5) if hem else 0
            if hem and y>y1-hem[i]: continue
            r[(x,y)]=tones[k]
    return r.ol(ink,side) if ink else r
def blade(g,ang,n,lit,mid,dk,hilt,w=2,back=2,guard=None,tip=2,ink=INK):
    """칼: 손 g에서 ang 도 쪽으로 n칸. 길이는 늘 같다. 밝은 날과 어두운 등 두 줄, 끝 tip칸은 한 줄"""
    c,s=math.cos(math.radians(ang)),-math.sin(math.radians(ang)); r=L(); v=abs(s)>abs(c)
    pts=line((g[0]+c*1.0,g[1]+s*1.0),(g[0]+c*n,g[1]+s*n)); m=len(pts)
    for i,p_ in enumerate(pts):
        r[p_]=lit if i>m*0.45 else mid
        if i<m-tip:
            for k in range(1,w): r[(p_[0]+k,p_[1]) if v else (p_[0],p_[1]+k)]=dk if k==w-1 else mid
    for p_ in line(g,(g[0]-c*back,g[1]-s*back)): r[p_]=hilt
    if guard:
        a=pts[0]; q=(-s,c) 
        for k in (-1,0,1,2 if w>2 else 1): r[(int(round(a[0]+q[0]*k)),int(round(a[1]+q[1]*k)))]=guard
    return r.ol(ink)
def smear(cx,cy,r0,r1,a0,a1,cols,sy=1.0,taper_=True):
    """휘두른 자국: 가운데 (cx, cy)에서 a0 → a1 도까지의 초승달. 끝(a1)이 두껍고 시작이 가늘다"""
    r=L(); X=int(r1)+2
    for y in range(int(cy-X),int(cy+X)+1):
        for x in range(int(cx-X),int(cx+X)+1):
            dx,dy=x-cx,(y-cy)/sy; d=math.hypot(dx,dy); a=math.degrees(math.atan2(-dy,dx)); lo,hi=min(a0,a1),max(a0,a1)
            while a<lo-180: a+=360
            while a>lo+180+0.01: a-=360
            if a<lo and a+360<=hi: a+=360
            if not(lo<=a<=hi): continue
            t=(a-a0)/(a1-a0); th=(r1-r0)*(t if taper_ else 1); 
            if r1-th-.4<=d<=r1-.4: r[(x,y)]=cols[min(len(cols)-1,int((r1-d)/max(0.6,(r1-r0))*len(cols)))]
    return r
R=lambda v:int(math.floor(v+0.5))
def taper(p,q,w0,w1,lit,mid,dk,r=None):
    """p에서 q로 가늘어지는 마디 하나. 왼쪽 · 위가 밝고 오른쪽 · 아래가 어둡다"""
    r=L() if r is None else r; v=abs(q[1]-p[1])>=abs(q[0]-p[0]); n=int(max(abs(q[0]-p[0]),abs(q[1]-p[1]),1)+0.5)
    for i in range(n+1):
        t=i/n; x=p[0]+(q[0]-p[0])*t; y=p[1]+(q[1]-p[1])*t; w=max(1,R(w0+(w1-w0)*t)); a=R((x if v else y)-(w-1)/2)
        for k in range(w):
            c=mid if w==1 else lit if k==0 else dk if (k==w-1 and w>2) else mid
            r[(a+k,R(y)) if v else (R(x),a+k)]=c
    return r
def ik3(h,f,a,b,bend):
    dx,dy=f[0]-h[0],f[1]-h[1]; D=math.hypot(dx,dy) or 1; d=max(abs(a-b)+0.01,min(a+b-0.01,D)); u=(a*a-b*b+d*d)/(2*d); v=math.sqrt(max(0,a*a-u*u))
    return (h[0]+dx/D*u+bend*dy/D*v, h[1]+dy/D*u-bend*dx/D*v)
def polyfill(pts):
    """꼭짓점(칸 가운데) 다각형 안의 칸들"""
    xs=[p[0] for p in pts]; ys=[p[1] for p in pts]; out=set()
    for y in range(int(math.floor(min(ys))),int(math.ceil(max(ys)))+1):
        X=[]
        for (x0,y0),(x1,y1) in zip(pts,pts[1:]+pts[:1]):
            if (y0<=y<y1) or (y1<=y<y0): X.append(x0+(y-y0)*(x1-x0)/(y1-y0))
        X.sort()
        for a,b in zip(X[::2],X[1::2]):
            for x in range(R(a),R(b)+1): out.add((x,y))
    for a,b in zip(pts,pts[1:]+pts[:1]): out.update(line(a,b))
    return out
def batwing(root,wrist,tips,base,dk,mid,lit,bone,cut=0.3,ink=INK):
    """막 날개: 뿌리 → 손목 → 손가락 끝들. 끝과 끝 사이의 막은 안으로 파인다. base = 막이 몸에 붙는 자리"""
    ends=tips+[base]; poly=[root,wrist]; 
    for i,t in enumerate(ends):
        poly.append(t)
        if i<len(ends)-1:
            n=ends[i+1]; m=((t[0]+n[0])/2,(t[1]+n[1])/2); poly.append((m[0]+(wrist[0]-m[0])*cut,m[1]+(wrist[1]-m[1])*cut))
    r=L(); S=polyfill(poly); an=[math.atan2(t[1]-wrist[1],t[0]-wrist[0]) for t in ends]
    for p in S:
        d=math.hypot(p[0]-wrist[0],p[1]-wrist[1]); r[p]=mid
        # 손가락 뼈 바로 아래는 그늘, 막 가운데는 밝게
        q=min(range(len(ends)),key=lambda i:abs(math.sin(math.atan2(p[1]-wrist[1],p[0]-wrist[0])-an[i]))*d if math.cos(math.atan2(p[1]-wrist[1],p[0]-wrist[0])-an[i])>0 else 99)
        e=abs(math.sin(math.atan2(p[1]-wrist[1],p[0]-wrist[0])-an[q]))*d
        r[p]=lit if 1.6<e<3.4 and d>2 else dk if e<=1.6 else mid
    for t in tips:
        for p in line(wrist,t): r[p]=bone
    for p in line(root,wrist): r[p]=bone
    return r.ol(ink)
# ── 간부의 다리: 허벅지 → 무릎 → 정강이 → 장화 ──
CGAIT=[(4,0,'h'),(2,0,'f'),(0,0,'f'),(-2,0,'f'),(-4,0,'t'),(-4,2,'t'),(0,3,'s'),(4,1,'h')]   # 디딘 발은 두 칸씩 고르게 밀린다. h 뒤꿈치 · f 온발 · t 발끝 · s 들린 발
def cleg(hip,foot,kind,pal,a=4.6,b=4.6,w=(3,2),bend=1,face=1):
    """foot = 뒤꿈치가 닿는 칸(y = -2가 땅). pal: T t(그늘) K S s B b"""
    ank=(foot[0]+0.5,foot[1]-(1 if kind!='t' else 2)); k=ik3(hip,ank,a,b,bend*face); r=L()
    taper(hip,k,w[0],w[1],pal['T'],pal['T'],pal['t'],r); taper(k,ank,w[1],2,pal['S'],pal['s'],pal['s'],r)
    r[(R(k[0])+(0 if w[1]<2 else (face>0)),R(k[1]))]=pal['K']
    x,y=foot; f=face
    if kind=='h': q=[((0,0),'B'),((1*f,0),'B'),((2*f,-1),'b'),((1*f,-1),'B'),((0,-1),'B')]
    elif kind=='t': q=[((2*f,0),'b'),((1*f,0),'B'),((0,-1),'B'),((1*f,-1),'B'),((-1*f,-2),'B'),((0,-2),'B')]
    elif kind=='s': q=[((0,-1),'B'),((1*f,0),'B'),((0,0),'B'),((2*f,0),'b')]
    else: q=[((0,0),'B'),((1*f,0),'B'),((2*f,0),'b'),((0,-1),'B'),((1*f,-1),'B')]
    for (i,j),c in q: r[(x+i,y+j)]=pal[c]
    return r.ol()
def sleeve(s,e,h,up,lo,hand,w=(2,2,2)):
    """팔: 어깨 → 팔꿈치 → 손. up · lo = (밝음, 그늘), hand = (밝음, 그늘)"""
    r=L(); taper(s,e,w[0],w[1],up[0],up[1],up[1],r); taper(e,h,w[1],w[2],lo[0],lo[1],lo[1],r)
    x,y=R(h[0]),R(h[1]); r[(x,y)]=hand[0]; r[(x+1,y)]=hand[1]; r[(x,y+1)]=hand[1]; r[(x+1,y+1)]=hand[1]
    return r.ol()
