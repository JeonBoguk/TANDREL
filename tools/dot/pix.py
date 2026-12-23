"""탄드렐 도트 도구: 도트를 한 칸씩 놓는 바탕 함수들 (docs/PIXEL_RULES.md). 한 칸 = 게임 버퍼 1픽셀 = 세계 1/32칸"""
import numpy as np, math, os
from PIL import Image, ImageDraw
OUT='#26180f'
def rgb(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16) for i in (0,2,4))+(255,)
# 건물 바깥 그림에서 뽑아 정리한 색 (어두움 → 밝음)
STONE=['#2e272b','#4a4243','#62574f','#7c6f60','#938673','#aea189']
TIMB=['#33191a','#55302a','#744434','#94603f','#b57f4e','#d3a068']
IRON=['#1b1b25','#2f313f','#474c5b','#666d7b','#8f98a3','#c3ccd0','#eef2ee']
FIRE=['#4a1712','#8e2f16','#cf5a1c','#f0902c','#ffc452','#ffe99a','#fffbe2']
PLAS=['#5d4f46','#766556','#8d7a66','#a08c75']
FLOOR=['#3f3a3f','#4d474a','#5a5355','#676061','#746c6a']
LEAF=['#1d3326','#2c5231','#437538','#6a9c45','#9cc25a','#cfe08a']
SOIL=['#3d261b','#553726','#6f4a33','#8a6044']
LIME=['#8f7f6c','#b8a68c','#d9c9a8','#ece0c2','#f8f0da']      # 회벽
GLOW=['#7a4a22','#c8842c','#f0b444','#ffd978','#fff3c0']      # 불 켠 창
PANE=['#2f4152','#4f6d80','#7fa3b1','#b6d0d0','#e6efe0']      # 낮 창
# 게임이 바꿔 칠하는 색 (art/house16.js MAT, game/render.js LEAF4 · PINE4 · GRASS32). 번호 3과 4는 같은 색이다
ROOF={'red':['#3c2024','#62302e','#874236','#a4553f','#a4553f','#bc6e50','#cf8a66'],'slate':['#262c38','#36404e','#4a5666','#5e6c7c','#5e6c7c','#76869a','#90a0b0'],'blue':['#232a44','#323e64','#465886','#5c72a4','#5c72a4','#7a90bc','#98acd0'],'green':['#22362a','#30503a','#42684a','#58845c','#58845c','#72a074','#90ba8e'],'gold':['#4a3a1a','#705828','#987a36','#b89648','#b89648','#ceb060','#e2c87e'],'purple':['#30223e','#46325a','#5e4678','#785e96','#785e96','#9278ae','#ac96c6'],'teal':['#22383a','#30504e','#426a64','#58847a','#58847a','#72a092','#90b8a8'],'thatch':['#4a3a20','#6e5630','#8e7240','#a88c52','#a88c52','#c0a666','#d4be80']}
LEAF4={'봄':['#34482a','#4e6630','#6a8238','#8a9e4a'],'여름':['#2c4228','#425a2e','#5a7434','#768c42'],'가을':['#5a3424','#86502e','#b0743a','#cc9a52'],'겨울':['#4a5458','#7a8a90','#c8d2d6','#eef2f4']}
PINE4=['#1e3428','#2a4a34','#3a6040','#4e7a4c']
GRASS4=['#5a6630','#7a7e38','#9b9540','#aea654']
class C:
    def __init__(s,w,h): s.w,s.h=w,h; s.a=np.zeros((h,w,4),np.uint8); s.t=np.full((h,w),-1,np.int8)
    def tone(s,m,n,R):
        """색 번호 칸: 게임이 재질 · 계절 색(R)으로 바꿔 칠한다. 화면 미리보기에는 R[n]"""
        s.a[m]=rgb(R[n]); s.t[m]=n
    def tpx(s,x,y,n,R):
        if 0<=x<s.w and 0<=y<s.h: s.a[y,x]=rgb(R[n]); s.t[y,x]=n
    def px(s,x,y,c):
        if 0<=x<s.w and 0<=y<s.h: s.a[y,x]=rgb(c); s.t[y,x]=-1
    def pts(s,L,c):
        for x,y in L: s.px(x,y,c)
    def rect(s,x,y,w,h,c):
        q=np.s_[max(0,y):max(0,y+h),max(0,x):max(0,x+w)]; s.a[q]=rgb(c); s.t[q]=-1
    def mask(s,poly):
        m=Image.new('1',(s.w,s.h)); ImageDraw.Draw(m).polygon([tuple(p) for p in poly],fill=1); return np.array(m)
    def ell(s,x0,y0,x1,y1):
        m=np.zeros((s.h,s.w),bool); cx,cy=(x0+x1)/2,(y0+y1)/2; rx,ry=(x1-x0+1)/2,(y1-y0+1)/2
        Y,X=np.mgrid[0:s.h,0:s.w]; return ((X-cx)/rx)**2+((Y-cy)/ry)**2<=1.0
    def fill(s,m,c): s.a[m]=rgb(c); s.t[m]=-1
    def poly(s,p,c): s.fill(s.mask(p),c)
    def line(s,x0,y0,x1,y1,c):
        n=max(abs(x1-x0),abs(y1-y0),1)
        for i in range(n+1): s.px(round(x0+(x1-x0)*i/n),round(y0+(y1-y0)*i/n),c)
    def paste(s,o,x,y):
        for j in range(o.h):
            for i in range(o.w):
                if o.a[j,i,3] and 0<=x+i<s.w and 0<=y+j<s.h: s.a[y+j,x+i]=o.a[j,i]; s.t[y+j,x+i]=o.t[j,i]
    def opaque(s): return s.a[...,3]>0
    def outline(s,c=OUT,pad=1):
        """바깥 둘레 한 줄. 캔버스 끝에 닿은 그림이 잘리지 않게 한 칸 넓힌 뒤 두른다"""
        if pad: s.a=np.pad(s.a,((pad,pad),(pad,pad),(0,0))); s.t=np.pad(s.t,pad,constant_values=-1); s.w+=2*pad; s.h+=2*pad
        m=s.opaque(); o=np.zeros_like(m)
        o[1:]|=m[:-1]; o[:-1]|=m[1:]; o[:,1:]|=m[:,:-1]; o[:,:-1]|=m[:,1:]
        s.a[o&~m]=rgb(c)
        if not pad: return s
        ys,xs=np.where(s.opaque()); q=np.s_[ys.min():ys.max()+1,xs.min():xs.max()+1]; s.a=s.a[q].copy(); s.t=s.t[q].copy(); s.h,s.w=s.a.shape[:2]
        return s
    def save(s,f,S=1,bg=None):
        """눈으로 볼 그림 (S배, 바탕색)"""
        im=Image.fromarray(s.a)
        if bg: b=Image.new('RGBA',im.size,rgb(bg)); b.alpha_composite(im); im=b
        im.resize((s.w*S,s.h*S),0).save(f)
    def save_tex(s,f):
        """게임에 넣을 그림. 색 번호 칸이 있으면 번호 = R(알파 255), 나머지 색은 알파 254"""
        a=s.a.copy()
        if (s.t>=0).any():
            a[(a[...,3]>0)&(s.t<0),3]=254; m=s.t>=0; a[m]=np.stack([s.t[m]]*3+[np.full(m.sum(),255)],1)
        os.makedirs(os.path.dirname(f),exist_ok=True); Image.fromarray(a).save(f)
def stone(c,x,y,w,h,t=3,R=STONE,seed=0,clip=None):
    """돌 하나: 바탕 t, 위·왼쪽 한 줄 밝게, 아래·오른쪽 한 줄 어둡게, 모서리 한 칸 깎음"""
    for j in range(h):
        for i in range(w):
            if (i in(0,w-1)) and (j in(0,h-1)) and w>3 and h>3: continue
            k=t
            if j==h-1 or i==w-1: k=t-1
            elif j==0 or (i==0 and j<h-2): k=t+1
            X,Y=x+i,y+j
            if clip is None or (0<=Y<c.h and 0<=X<c.w and clip[Y,X]): c.px(X,Y,R[max(0,min(len(R)-1,k))])
def courses(c,x0,y0,x1,y1,ch,widths,R=STONE,seed=1,clip=None,mortar=0,tones=(3,3,3,4,2,3)):
    """돌 줄 쌓기. 이음매는 줄마다 엇갈린다"""
    rng=np.random.RandomState(seed)
    if clip is None: c.rect(x0,y0,x1-x0,y1-y0,R[mortar])
    else: c.fill(clip,R[mortar])
    y=y0;r=0
    while y<y1:
        h=min(ch[r%len(ch)],y1-y); x=x0-(widths[0]//2 if r%2 else 0)-rng.randint(0,3)
        while x<x1:
            w=widths[rng.randint(len(widths))]; a,b=max(x,x0),min(x+w-1,x1)
            if b-a>=2: stone(c,a,y,b-a,h-1,tones[rng.randint(len(tones))],R,clip=clip)
            x+=w
        y+=h;r+=1
def beam(c,x,y,w,h,vert=False,R=TIMB):
    """나무 보: 위(왼쪽) 밝은 모, 아래(오른쪽) 어두운 모, 결 몇 줄"""
    c.rect(x,y,w,h,R[2])
    if vert:
        c.rect(x,y,1,h,R[4]); c.rect(x+1,y,1,h,R[3]); c.rect(x+w-1,y,1,h,R[1])
        for k in range(3,h-3,11): c.rect(x+2+(k//11)%max(1,w-4),y+k,1,5,R[1])
    else:
        c.rect(x,y,w,1,R[4]); c.rect(x,y+1,w,1,R[3]); c.rect(x,y+h-1,w,1,R[1])
        for k in range(5,w-6,17): c.rect(x+k,y+2+(k//17)%max(1,h-3),7,1,R[1])
def leaf(c,pts,w,R=LEAF,mid=True,t=2):
    """잎 하나: 뼈대 선을 따라 폭이 부풀었다 줄어든다. 왼위 반은 밝고 오른아래 반은 어둡다. 둘레에 짙은 선"""
    n=40; P=[]
    for i in range(n+1):
        u=i/n; k=min(int(u*(len(pts)-1)),len(pts)-2); f=u*(len(pts)-1)-k
        P.append((pts[k][0]*(1-f)+pts[k+1][0]*f,pts[k][1]*(1-f)+pts[k+1][1]*f,u))
    lay={}
    for i,(x,y,u) in enumerate(P):
        a=P[max(0,i-1)];b=P[min(n,i+1)]; dx,dy=b[0]-a[0],b[1]-a[1]; L=math.hypot(dx,dy) or 1; nx,ny=-dy/L,dx/L
        r=w*math.sin(math.pi*min(1,u*0.86+0.12))**0.8/2
        for q in np.linspace(-r,r,int(r*4)+2):
            X,Y=int(round(x+nx*q)),int(round(y+ny*q)); lit=(nx*q*-0.6+ny*q*-0.8)
            lay[(X,Y)]=max(lay.get((X,Y),-9),lit)
    ed={(X+a,Y+b) for X,Y in lay for a,b in ((1,0),(-1,0),(0,1),(0,-1))}-set(lay)
    for X,Y in ed: 
        if 0<=X<c.w and 0<=Y<c.h and c.a[Y,X,3]: c.px(X,Y,R[0])
    for (X,Y),l in lay.items(): c.px(X,Y,R[t+1] if l>0.35 else R[t] if l>-0.9 else R[t-1])
    if mid:
        for x,y,u in P[4:int(n*.8)]: c.px(int(round(x)),int(round(y)),R[min(5,t+2)])
