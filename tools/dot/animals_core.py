"""짐승 도트 바탕: 글자 지도(한 글자 = 한 칸)를 겹치고, 관절을 따라 다리를 한 칸씩 찍고, 바깥 둘레를 두른다.
글자 '.' 빈칸 · 'O' 테두리색(칸으로 친다) · 'o' 테두리색 맨 선(뿔처럼 둘레를 두르지 않는 것) · 나머지는 종마다의 색표"""
import numpy as np, math, os, json
from PIL import Image
W,H,GY=96,72,60            # 도화지 크기, 가까운 발이 닿는 줄(테두리 포함)
E=ord('.')
def grid(): return np.full((H,W),E,np.uint8)
def rows(s):
    """글자 지도 → 배열. 줄마다 길이가 달라도 된다"""
    L=[l for l in s.strip('\n').split('\n')]; w=max(map(len,L)); return np.array([[ord(c) for c in l.replace(' ','.').ljust(w,'.')] for l in L],np.uint8)
def put(g,m,x,y,over=True):
    if isinstance(m,str): m=rows(m)
    for j in range(m.shape[0]):
        for i in range(m.shape[1]):
            Y,X=y+j,x+i
            if m[j,i]!=E and 0<=Y<H and 0<=X<W and (over or g[Y,X]==E): g[Y,X]=m[j,i]
def dots(g,L,c):
    for x,y in L: g[y,x]=ord(c)
def swap(m,a,b):
    m=(rows(m) if isinstance(m,str) else m).copy(); q=m.copy()
    for s,t in zip(a,b): m[q==ord(s)]=ord(t)
    return m
def rnd(v): return int(math.floor(v+0.5))
def limb(g,J,paint,over=True):
    """관절 J=[(x,y,굵기)…]을 잇는 살. 선 방향에 따라 가로(세로) 줄로 찍어 굵기가 고르다. paint: 글자 하나 또는 f(줄 안 자리, 굵기, 길이 자리 0~1, 세로선인가)"""
    f=paint if callable(paint) else (lambda i,w,u,v:paint); n=len(J)-1
    for k in range(n):
        (x0,y0,w0),(x1,y1,w1)=J[k],J[k+1]; dx,dy=x1-x0,y1-y0; ver=abs(dy)>=abs(dx); m=max(1,rnd(max(abs(dx),abs(dy))))
        for s in range(m+1):
            t=s/m; x,y,w=x0+dx*t,y0+dy*t,max(1,rnd(w0+(w1-w0)*t)); u=(k+t)/n
            for i in range(w):
                X,Y=(rnd(x-(w-1)/2)+i,rnd(y)) if ver else (rnd(x),rnd(y-(w-1)/2)+i)
                c=f(i,w,u,ver)
                if c and 0<=X<W and 0<=Y<H and (over or g[Y,X]==E): g[Y,X]=ord(c)
def ik(a,b,l1,l2,bend):
    """두 마디 관절: a에서 b까지. bend>0이면 무릎이 앞(오른쪽)으로 접힌다. 닿지 않으면 마디를 조금 늘린다"""
    dx,dy=b[0]-a[0],b[1]-a[1]; d=math.hypot(dx,dy) or 1e-6
    if d>=l1+l2: t=l1/(l1+l2); return (a[0]+dx*t,a[1]+dy*t)
    d=max(d,abs(l1-l2)+0.01); q=(l1*l1-l2*l2+d*d)/(2*d); h=math.sqrt(max(0,l1*l1-q*q)); ux,uy=dx/math.hypot(dx,dy),dy/math.hypot(dx,dy)
    s=1 if bend>0 else -1; return (a[0]+ux*q+uy*h*s,a[1]+uy*q-ux*h*s)
def knee(a,x,y,b,at=.52):
    """a와 (x,y)를 잇는 선 가운데쯤에서 b칸 앞(오른쪽)으로 나온 관절"""
    dx,dy=x-a[0],y-a[1]; d=math.hypot(dx,dy) or 1; return (rnd(a[0]+dx*at+dy/d*b),rnd(a[1]+dy*at-dx/d*b))
def edge(g):
    m=(g!=E)&(g!=ord('o')); o=np.zeros_like(m)
    o[1:]|=m[:-1]; o[:-1]|=m[1:]; o[:,1:]|=m[:,:-1]; o[:,:-1]|=m[:,1:]
    return o&(g==E)
def stack(g,top,crease=None,flesh=None):
    """top 무리를 제 테두리와 함께 g 위에 얹는다. crease = 제 몸(flesh) 위를 지나는 테두리를 검은 줄 대신 이 글자로 긋는다(살 주름)"""
    o=edge(top); g[o]=ord('O')
    if crease: g[o&flesh]=ord(crease)
    m=top!=E; g[m]=top[m]
def line(J,c):
    """관절을 이은 줄(꼬리 · 목)을 그리는 함수"""
    return lambda g,X,Y: limb(g,[(X+x,Y+y,w) for x,y,w in J],c)
def shear(m,f):
    """세로줄마다 f(x)칸 내린다: 등이 굽고 몸이 기운다. 살만 옮기고 테두리는 나중에 다시 두르므로 이가 빠지지 않는다"""
    if isinstance(m,str): m=rows(m)
    D=[int(f(i)) for i in range(m.shape[1])]; lo,hi=min(D),max(D); r=np.full((m.shape[0]+hi-lo,m.shape[1]),E,np.uint8)
    for i,d in enumerate(D): r[d-lo:d-lo+m.shape[0],i]=m[:,i]
    return r,lo
class Sp:
    """한 종: 색표 pal={글자:(기본색, 변종1, …)}, 컷과 움직임 표를 모은다"""
    def __init__(s,name,pal,cx,v=1): s.name,s.cx,s.v=name,cx,v; s.pal={'O':'2a2226','o':'2a2226',**pal}; s.cuts=[]; s.names={}; s.a={}
    def cut(s,g,name=None):
        """같은 그림이면 있던 번호를 돌려준다"""
        for i,q in enumerate(s.cuts):
            if (q==g).all(): break
        else: i=len(s.cuts); s.cuts.append(g.copy())
        if name: s.names[name]=i
        return i
    def color(s,g,v=0):
        a=np.zeros((*g.shape,4),np.uint8)
        for c in np.unique(g):
            if c==E: continue
            p=s.pal[chr(c)]; h=p if isinstance(p,str) else p[min(v,len(p)-1)]
            a[g==c]=[int(h[i:i+2],16) for i in (0,2,4)]+[255]
        return a
    def box(s,g): ys,xs=np.where(g!=E); return xs.min(),ys.min(),xs.max()+1,ys.max()+1
    def save(s,out,row=520):
        F=[];x=y=0;rh=0;pos=[]
        for g in s.cuts:
            x0,y0,x1,y1=s.box(g); w,h=x1-x0,y1-y0
            if x+w>row: x=0;y+=rh+2;rh=0
            pos.append((x,y,x0,y0,x1,y1)); F.append(dict(x=int(x),y=int(y),w=int(w),h=int(h),ax=int(s.cx-x0),ay=int(GY+1-y0))); x+=w+2; rh=max(rh,h)
        TW,TH=max(f['x']+f['w'] for f in F),max(f['y']+f['h'] for f in F); os.makedirs(out,exist_ok=True)
        for v in range(s.v):
            T=np.zeros((TH,TW,4),np.uint8)
            for g,(X,Y,x0,y0,x1,y1) in zip(s.cuts,pos): T[Y:Y+y1-y0,X:X+x1-x0]=s.color(g,v)[y0:y1,x0:x1]
            Image.fromarray(T).save(os.path.join(out,s.name+(f'_{v}' if v else '')+'.png'))
        return {"f":F,"v":s.v,"a":s.a}
# ---- 눈으로 볼 것 ----
BG=(155,149,64,255)
def strip(s,seq,S=6,v=0,pad=2,onion=False,f=None):
    """차례 그림: 땅줄과 함께 한 줄로. onion이면 앞 컷을 옅게 겹친다"""
    B=[s.box(s.cuts[i]) for i in seq]; x0,y0,x1=min(b[0] for b in B)-pad,min(b[1] for b in B)-pad,max(b[2] for b in B)+pad; y1=GY+4
    out=Image.new('RGBA',((x1-x0)*len(seq)*S,(y1-y0)*S),BG)
    for k,i in enumerate(seq):
        c=Image.new('RGBA',(W,H),BG); 
        for x in range(W): c.putpixel((x,GY+1),(122,126,56,255))
        for x in range(s.cx%4,W,4): c.putpixel((x,GY+2),(90,102,48,255) if x!=s.cx else (200,60,40,255))
        if onion: p=s.color(s.cuts[seq[k-1]],v); p[...,3]=p[...,3]//255*90; c.alpha_composite(Image.fromarray(p))
        t=s.color(s.cuts[i],v)
        if onion: t[...,3]=t[...,3]//255*170
        c.alpha_composite(Image.fromarray(t)); out.paste(c.crop((x0,y0,x1,y1)).resize(((x1-x0)*S,(y1-y0)*S),0),(k*(x1-x0)*S,0))
        for y in range(out.height): out.putpixel((min(out.width-1,k*(x1-x0)*S),y),(110,106,46,255))
    if f: out.convert('RGB').save(f)
    return out
def prof(P):
    """[(x,내림)…]을 이은 꺾은선. 등의 기울기와 휨"""
    def f(i):
        if i<=P[0][0]: return rnd(P[0][1])
        for (a,p),(b,q) in zip(P,P[1:]):
            if i<=b: return rnd(p+(q-p)*(i-a)/(b-a))
        return rnd(P[-1][1])
    return f
class Quad(Sp):
    """네발짐승 한 종. 좌표는 서 있는 그림(왼쪽 위 0,0) 기준, ox · oy만큼 도화지로 옮긴다.
    root = 다리 뿌리(가까운 뒤 · 가까운 앞 · 먼 뒤 · 먼 앞), foot = 서 있을 때 발끝 x, gr = 다리마다 발끝 줄(가까운 다리가 조금 아래), wide = 굵기(뿌리 · 허벅지 · 관절 · 발목 · 발)"""
    tsep=False; plumb=False; under=False; crease=None; toe,past,at=1,2,.52
    def leg(s,g,k,x,lift,b,rx=0,ry=0,toe=None):
        far=k>1; hind=k in(0,2); r=(s.root[k][0]+rx,s.root[k][1]+ry); hy=s.gr[k]-lift; w=s.wide[('h' if hind else 'f')+('F' if far else 'N')]; X,Y=s.ox,s.oy
        t=toe if toe is not None else (1 if not lift else (-.6 if hind else .6) if b>0 else 0); fx,fy=x-t*s.toe,hy-s.past; j=knee(r,fx,fy,-b if hind else b,s.at)
        c=s.legc[1 if far else 0]
        limb(g,[(X+r[0],Y+r[1],w[0]),(X+(r[0]+j[0])/2,Y+(r[1]+j[1])/2,w[1]),(X+j[0],Y+j[1],w[2]),(X+fx,Y+fy,w[3]),(X+(fx if s.plumb else x),Y+hy,w[4])],c); s.hoof(g,X+rnd(x),Y+rnd(hy),far,lift,hind)
    def hoof(s,g,x,y,far,lift,hind): dots(g,[(x,y)],'k')
    def pose(s,L,body=0,pitch=None,torso='stand',neck='up',head='up',hd=(0,0),nd=(0,0),tail='down',td=(0,0),hfront=False,over=None):
        """L = 다리 넷 (발끝 x, 들린 칸, 관절 휨[, 발목 기울기])"""
        g=grid(); P=prof(pitch or [(0,0)]); X,Y=s.ox,s.oy
        def lg(m,k): x,l,b=L[k][:3]; s.leg(m,k,x,l,b,0,body+P(rnd(s.root[k][0])),L[k][3] if len(L[k])>3 else None)
        for k in (2,3): a=grid(); lg(a,k); stack(g,a)
        m=grid()
        if tail:   # tsep: 꼬리와 엉덩이 사이에 테두리가 있는 짐승
            q=grid() if s.tsep else m; t=s.tails[tail]; x,y=X+td[0],Y+body+P(0)+td[1]
            if callable(t): t(q,x,y)
            else: put(q,t[2],x+t[0],y+t[1])
            if s.tsep: stack(g,q)
        if s.under:   # 다리가 털 밑에서 나오는 짐승
            for k in (0,1): a=grid(); lg(a,k); stack(g,a)
        bx,by,t=s.torsos[torso]; t,lo=shear(t,lambda i:P(i+bx)); put(m,t,X+bx,Y+by+body+lo)
        nk=s.necks.get(neck); q=m
        if nk:
            if callable(nk): nk(m,X+nd[0],Y+body+P(s.nx)+nd[1])
            else: nx,ny,t=nk; put(m,t,X+nx+nd[0],Y+ny+body+P(s.nx)+nd[1])
        def hdr(m): hx,hy,t=s.heads[head]; put(m,t,X+hx+hd[0]+nd[0],Y+hy+hd[1]+body+P(s.nx)+nd[1])
        if not hfront: hdr(m)
        if not s.under: lg(m,0); lg(m,1)
        if over: over(m,X,Y+body)
        stack(g,m)
        if hfront: h=grid(); hdr(h); stack(g,h,s.crease,m!=E)
        return g
    def gait(s,T,BH,BF,order=(0,2,4,6)):
        """걸음표: 발 하나의 한 바퀴 (앞뒤 자리, 들림)과 휨. order = 뒤 · 앞 · 먼 뒤 · 먼 앞이 늦는 칸 수"""
        n=len(T); return [[(s.foot[k]+T[(i-o)%n][0]*(1 if len(T[0])<3 else 1),T[(i-o)%n][1],(BH if k in(0,2) else BF)[(i-o)%n]) for k,o in enumerate((order[0],order[1],order[2],order[3]))] for i in range(n)]
