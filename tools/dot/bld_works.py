"""대장간 · 시장 · 신전 · 길드 (바깥). python tools/dot/bld_works.py <저장 폴더> [확대 그림 폴더]
넓힐 때 되풀이되는 띠(band)에는 24칸마다 되풀이되는 무늬만 두고, 창 · 방패 · 상자는 띠 모서리에 걸치지 않게 띠 안이나 밖에 통째로 둔다."""
from kit import *
import json
F=FIRE
# ------------------------------------------------------------------ 함께 쓰는 조각
def bands(W): return (int(W*.22+.5)-24,int(W*.78+.5)-24)
def pic(c,x,y,rows,pal):
    """글자 그림: 글자 하나가 한 칸, '.'은 빈칸"""
    for j,r in enumerate(rows):
        for i,ch in enumerate(r):
            if ch!='.': c.px(x+i,y+j,pal[ch])
JO=[(0,14),(7,17),(3,12),(9,21),(5,15)]
def masonry(c,x0,y0,x1,y1,ch,bs,R=S,seed=1,tones=(3,3,3,4,2,3),mortar=0,clip=None,cap=None):
    """돌벽: 띠 안은 24칸마다 되풀이, 띠 밖은 제멋대로. 이음매가 위아래 줄에서 이어지지 않게 고른다"""
    rng=np.random.RandomState(seed)
    if clip is None: c.rect(x0,y0,x1-x0,y1-y0,R[mortar])
    else: c.fill(clip,R[mortar])
    y=y0;r=0;prev=[]
    while y<y1:
        h=min(ch[r%len(ch)],y1-y); o=JO[(r+seed)%len(JO)]; tn={k:tones[rng.randint(len(tones))] for k in o}; seg=[];cur=x0;row=[]
        for b in sorted(bs):
            J=[b+24*n+k for n in (-1,0,1,2) for k in o]; lo=max(j for j in J if j<=b); hi=min(j for j in J if j>=b+24)
            if hi<=x0 or lo>=x1: continue
            seg.append((lo,hi,[j for j in J if lo<=j<=hi],b))
        def free(a,z):
            x=a
            while z-x>17:
                ws=[w for w in range(8,16) if z-x-w>=7]; ws=[w for w in ws if all(abs(x+w-p)>2 for p in prev)] or ws; w=int(rng.choice(ws)); row.append((x,x+w,tones[rng.randint(len(tones))])); x+=w
            if z>x: row.append((x,z,tones[rng.randint(len(tones))]))
        for lo,hi,J,b in seg:
            if lo>cur: free(cur,lo)
            for a,z in zip(J,J[1:]): row.append((a,z,tn[(a-b)%24]))
            cur=hi
        if x1>cur: free(cur,x1)
        for a,z,t in row:
            a,z=max(a,x0),min(z,x1)
            if z-a>=3: stone(c,a,y,z-a-1,h-1,t,R,clip=clip)
        prev=[z for a,z,t in row]; y+=h; r+=1
    if cap is not None: c.rect(x0,y0,x1-x0,1,R[cap])
def plaster(c,x,y,w,h,bs,R=LIME,b=3,seed=3,n=420):
    """회벽: 흙손 자국은 띠 밖에만"""
    rng=np.random.RandomState(seed); c.rect(x,y,w,h,R[b])
    for _ in range(w*h//n):
        l=rng.randint(4,8); a=rng.randint(x+1,max(x+2,x+w-l)); z=rng.randint(y+5,max(y+6,y+h-2))
        if any(a<q+25 and a+l>q-1 for q in bs): continue
        c.rect(a,z,l,1,R[b-1]); c.rect(a+1,z+1,max(1,l-3),1,R[b-1])
def dim(c,m,R,n=1):
    """지붕 칸을 n톤 낮춘다 (굴뚝 · 박공이 드리운 그늘)"""
    D=[0,1,1,2,2,3,5]
    for y,x in zip(*np.where(m)):
        t=c.t[y,x]
        if t>1:
            for _ in range(n): t=D[t]
            c.tpx(x,y,int(t),R)
def tiles(c,m,R,y0,ch,sw,bs,seed=7):
    """기와 비탈: 색이 다른 기와는 띠 밖에만 드문드문 (늘려도 같은 기와가 줄지어 서지 않게)"""
    Y,X=np.where(m); tint=np.random.RandomState(seed).choice([0,1,-1],p=[.80,.08,.12],size=(80,80))
    for y,x in zip(Y,X):
        r,j=divmod(y-y0,ch); k,i=divmod(x+(sw//2 if r%2 else 0),sw); q=tint[r%80,k%80]
        if any(b-sw<x-i+sw and x-i<b+24+sw for b in bs): q=0
        t=5 if q>0 else 2 if q<0 else 3
        if j==ch-1: t=0 if i==0 else 1
        elif i==0 or (j==ch-2 and i in (1,sw-1)): t=1
        elif j==0: t=6 if q>0 else 3 if q<0 else 5
        elif i==1 and q>=0: t=5
        elif j==ch-2 or i==sw-1: t=max(1,t-1)
        c.tpx(x,y,t,R)
def roof(c,W,y0,n,R,bs,ch=6,sw=8,seed=7,x0=1):
    """본채 지붕: 기와 n줄 + 용마루 보 + 처마 보. 처마 보는 y0+n*ch-1 부터 석 줄"""
    Y,X=np.mgrid[0:c.h,0:c.w]; y1=y0+n*ch; m=(Y>=y0)&(Y<y1)&(X>=x0)&(X<W-x0); tiles(c,m,R,y0,ch,sw,bs,seed); c.tone((Y==y0)&m,6,R)
    beam24(c,x0,y0-4,W-2*x0,4); beam24(c,x0,y1-1,W-2*x0,3); return m
def layer(c,fn,edge=True):
    """따로 그려 짙은 테두리를 두른 뒤 얹는다 (벽 앞에 나온 물건)"""
    o=C(c.w,c.h); fn(o); o.outline(pad=0) if edge else None; m=o.opaque(); c.a[m]=o.a[m]; c.t[m]=o.t[m]
def face(c,f,fn):
    """fn이 그린 그림을 f 안에만 남긴다 (박공 벽)"""
    o=C(c.w,c.h); fn(o); m=f&o.opaque(); c.a[m]=o.a[m]; c.t[m]=-1
def beam24(c,x,y,w,h,R=T):
    """가로 보: 결이 24칸마다 되풀이"""
    c.rect(x,y,w,h,R[2]); c.rect(x,y,w,1,R[4]); c.rect(x,y+h-1,w,1,R[1]);
    if h>2: c.rect(x,y+1,w,1,R[3])
    if h>3: [c.rect(k,y+2,7,1,R[1]) for k in range(x+(9-x)%24,x+w-7,24)]
def cast(c,cx,top,half,eave,strip,R,m,w=5):
    """박공 오른쪽 비탈이 본채 지붕에 드리운 그늘"""
    Y,X=np.mgrid[0:c.h,0:c.w]; k=(eave-top)/half; d=X-cx; line=top+d*k; dim(c,m&(d>0)&(d<=half+2)&(Y<line)&(Y>=line-w*k),R)
def lantern(c,x,y):
    """벽등: 쇠 갓 + 불빛 (5 x 9)"""
    pic(c,x,y,['..k..','.kik.','kkkkk','kyhyk','kyhyk','koyok','kkkkk','.kkk.'],{'k':I[1],'i':I[4],'y':GLOW[3],'h':GLOW[4],'o':GLOW[1]})
def bigdoor(c,x,gy,w=24,h=42,R=T,two=False):
    """두꺼운 널문: 문틀, 널 다섯 장, 쇠띠, 고리, 돌 문지방"""
    y=gy-h+1; c.rect(x-1,y-1,w+2,h+1,T[0]); c.rect(x,y,w,h,T[3]); c.rect(x,y,w,1,T[5]); c.rect(x,y+1,1,h,T[4]); c.rect(x+w-1,y+1,1,h,T[1]); c.rect(x+3,y+3,w-6,1,T[1])
    dx,dy,dw,dh=x+3,y+4,w-6,h-7; c.rect(dx,dy,dw,dh,T[0]); n=dw//4
    for k in range(dw):
        j=k%4; c.rect(dx+k,dy+1,1,dh-1,R[1 if j==3 else 4 if j==0 else 3])
    c.rect(dx,dy,dw,1,R[1])
    for q in (dy+5,dy+dh-8):
        c.rect(dx,q,dw,3,I[2]); c.rect(dx,q,dw,1,I[4]); c.rect(dx,q+2,dw,1,I[1])
        for k in (2,7,12,dw-3): c.px(dx+k,q+1,I[6])
    z=dy+dh//2
    if two:                                                  # 두 짝: 가운데 틈, 고리 둘
        m=x+w//2; c.rect(m-1,dy,2,dh,T[0]); [pic(c,a,z-1,['.y.','y.o','y.o','.o.'],{'y':'#ffd978','o':'#b87a2a'}) for a in (m-5,m+2)]
    else: c.rect(dx+dw-5,z,3,4,'#d9a441'); c.px(dx+dw-5,z,'#ffe39a'); c.rect(dx+dw-4,z+1,1,2,T[1]); c.rect(dx+dw-5,z+4,3,1,'#8a5a22')
    c.rect(x-3,gy-2,w+6,3,S[4]); c.rect(x-3,gy-2,w+6,1,S[5]); c.rect(x-3,gy,w+6,1,S[1])
def lancet(c,x,y,w,h,G=GLOW,R=T,sill=True):
    """위가 둥근 긴 창: 틀 2칸, 불 켠 유리, 살"""
    def arch(a,b,ww,hh): r=ww/2; Y,X=np.mgrid[0:c.h,0:c.w]; return ((X>=a)&(X<a+ww)&(Y>=b+r)&(Y<b+hh))|((np.hypot(X-(a+r-.5),(Y-(b+r-.5)))<=r)&(Y<b+r+1))
    o=arch(x-1,y-1,w+2,h+1); f=arch(x,y,w,h); g=arch(x+2,y+2,w-4,h-3); c.fill(o,T[0]); c.fill(f,R[3]);
    Y,X=np.mgrid[0:c.h,0:c.w]; up=np.zeros_like(f); up[1:]=f[:-1]; c.fill(f&~up,R[5]); lf=np.zeros_like(f); lf[:,1:]=f[:,:-1]; c.fill(f&~lf,R[4]); rt=np.zeros_like(f); rt[:,:-1]=f[:,1:]; c.fill(f&~rt&(Y>y+2),R[1])
    c.fill(g,G[2]); gu=np.zeros_like(g); gu[1:]=g[:-1]; c.fill(g&~gu,G[1]); gl=np.zeros_like(g); gl[:,1:]=g[:,:-1]; c.fill(g&~gl,G[1])
    mx=x+w//2; c.fill(g&(X==mx),R[2])
    for q in range(y+w//2+2,y+h-3,7): c.fill(g&(Y==q),R[2])
    for q in range(y+w//2+3,y+h-3,7):
        for a in (x+3,mx+1):
            if g[min(q+1,c.h-1),a]: c.px(a+1,q+1,G[3]); c.px(a,q+2,G[3]); c.px(a+1,q,G[4])
    if sill: c.rect(x-1,y+h,w+2,3,R[3]); c.rect(x-1,y+h,w+2,1,R[5]); c.rect(x-1,y+h+2,w+2,1,R[1])
# ------------------------------------------------------------------ 대장간
ANVIL=['......6666666666666','.555555555555555555','4444444333333333332','.44433333333333322.','...2223333333321...','......13333321.....','.......233321......','.......233321......','......23333321.....','.....2333333321....','....444444444442...','....222222222221...']
SHOE=['..5554..','.554433.','55....33','54....32','54....32','54....32','.54..32.','.44..32.']      # 말편자
def woodpile(c,x,y,rows,cols=3):
    """장작 더미: 통나무 끝이 8칸마다 (늘려도 이어진다)"""
    for r in range(rows):
        for k in range(cols): pic(c,x+8*k,y+7*r,['.hhhhhkk','haaaaadk','habbbadk','habdbadk','habbbadk','kaaaaddk','kkdddkkk'],{'h':T[5],'a':T[4],'b':T[3],'d':T[2],'k':T[0]})
def forge():
    W,H=176,138; R=ROOF['slate']; c=C(W,H); gy=H-1; bs=bands(W); Y,X=np.mgrid[0:H,0:W]
    # 본채: 그을린 회벽 + 돌단 + 기둥
    plaster(c,6,76,164,34,bs,P2,2,seed=6); masonry(c,5,108,171,gy-6,[8,8,7],bs,seed=11,tones=(3,2,3,3,4)); beam24(c,5,105,166,4); beam(c,6,76,4,29,True)
    m=roof(c,W,26,7,R,bs,ch=7); eave_shadow(c,6,77,164,3)
    g=(76,24,36,70,8); cast(c,*g,R,m); dim(c,m&(X>=170)&(X<174),R)
    window(c,18,84,11,15,lit=True); woodpile(c,113,110,3)
    # 앞채: 돌벽 위에 뼈대 박공
    fx0,fx1=44,108; wm=gable(c,*g,R); f=wm&(Y<82)&(X>=fx0)&(X<=fx1); c.rect(fx0,78,65,4,P2[2]); c.fill(f,P2[3]); line=24+np.abs(X-76)*46/36+8; c.fill(f&(Y<line+7),P2[1])
    masonry(c,fx0,84,fx1+1,gy-12,[7,6,7],(),seed=5,tones=(3,3,4,3,2,4)); masonry(c,fx0-1,gy-12,fx1+2,gy+1,[7,6],(),seed=9,tones=(4,4,3,4,3),cap=5)
    beam(c,fx0,80,65,5); eave_shadow(c,fx0,85,65,2)
    for x in (fx0,fx1-4): beam(c,x,85,5,gy-12-85,True)
    for x in (56,93): beam(c,x,66,3,14,True)
    window(c,53,94,14,17,lit=True); bigdoor(c,76,gy); pic(c,84,86,SHOE,{str(k):I[k] for k in range(7)})
    # 간판: 모루
    c.rect(66,48,21,2,I[1]); c.rect(66,48,21,1,I[4])
    for x in (68,84): c.rect(x,50,1,3,I[4])
    c.rect(62,52,29,21,T[0]); c.rect(63,53,27,19,T[3]); c.rect(63,53,27,1,T[5]); c.rect(63,53,1,19,T[4]); c.rect(89,53,1,19,T[1]); c.rect(63,71,27,1,T[1]); c.rect(65,55,23,15,'#efe0bc'); c.rect(65,55,23,1,'#cbb68c'); pic(c,67,56,ANVIL,{str(k):I[k] for k in range(7)})
    layer(c,lambda o:stack(o,gy)); c.outline(pad=0); return c
P2=['#54483f','#75665a','#958472','#ab9a84']      # 대장간 회벽: 그을린 빛
def stack(c,gy):
    """벽 밖으로 나온 큰 굴뚝과 불구멍 (x 138~174)"""
    Y,X=np.mgrid[0:c.h,0:c.w]; tn=(3,3,4,2,3)
    courses(c,145,6,169,66,[6],[8,6,10],S,seed=4,tones=tn); hood=c.mask([(145,66),(168,66),(173,84),(139,84)]); courses(c,138,66,175,85,[6,6,7],[9,8,11],S,seed=8,clip=hood,tones=tn)
    c.rect(142,1,30,7,S[0]); x=142
    for w in (10,9,11): stone(c,x,2,w,6,4,S); x+=w
    c.rect(146,1,22,2,'#1d1418')
    c.rect(138,84,37,5,S[1]); x=138
    for w in (12,13,12): stone(c,x,84,w,5,4,S); x+=w
    c.rect(138,89,37,1,S[0]); courses(c,140,90,174,120,[6,7,6],[8,6,9],S,seed=13,tones=tn)
    cx,cy,ro,ri=156,107,15.5,11.5; d=np.hypot(X-cx,(Y-cy)*1.05); up=Y<=cy; ang=np.degrees(np.arctan2(cy-Y,X-cx)); ring=(d<=ro)&up&(d>ri); c.fill(up&(d>ro)&(d<=ro+1.2),S[0])
    for k in range(7):
        a0=180*k/7; q=ring&(ang>=a0)&(ang<a0+180/7); c.fill(q,S[4 if k in(3,4,5) else 3]); c.fill(q&(d>ro-1.2),S[5 if k>=3 else 4]); c.fill(q&(d<ri+1.1),S[2]); c.fill(q&(ang<a0+5),S[0])
    for sx in (140,168): stone(c,sx,108,5,6,3,S); stone(c,sx,114,5,6,3,S)
    hole=((d<=ri)&up)|((np.abs(X-cx)<=ri-.4)&(Y>cy)&(Y<120)); c.fill(hole,'#1d1013'); c.fill(hole&(Y>102)&(d<=ri+3),'#3a1712')
    fl=lambda p,col: c.fill(c.mask(p)&hole,col)
    fl([(146,120),(146,111),(149,106),(150,109),(153,101),(155,105),(157,97),(160,104),(162,101),(164,108),(167,106),(167,120)],F[2])
    fl([(148,120),(148,113),(151,109),(153,111),(156,102),(159,108),(161,106),(163,112),(165,111),(165,120)],F[3])
    fl([(150,120),(151,114),(154,110),(156,112),(157,106),(160,112),(162,111),(163,115),(163,120)],F[4]); fl([(153,120),(154,115),(157,111),(159,115),(160,120)],F[5]); c.rect(155,117,4,3,F[6])
    for x,y,w in ((146,117,5),(151,118,3),(160,118,4),(164,117,4)): c.rect(x,y,w,120-y,'#2b1a1c'); c.rect(x+1,y,w-2,1,F[2])
    c.pts([(152,99),(161,98)],F[3]); c.rect(144,108,1,11,'#a8622e'); c.rect(168,108,1,11,'#a8622e')
    c.rect(138,120,37,4,S[4]); c.rect(138,120,37,1,S[5]); c.rect(138,123,37,1,S[1]); c.rect(146,120,22,1,F[4]); c.rect(148,121,18,1,F[3]); c.rect(151,122,12,1,'#b0743f'); courses(c,139,124,174,gy+1,[7,7],[10,8,12],S,seed=3,tones=(3,4,3,3))
# ------------------------------------------------------------------ 신전
GOLD=['#7a4a22','#b87a2a','#e0a83c','#ffd978','#fff3c0']
def sun(c,cx,cy):
    """해 원반 (15 x 15): 둥근 판 + 뾰족한 빛살 여덟"""
    Y,X=np.mgrid[0:c.h,0:c.w]; d=np.hypot(X-cx,Y-cy); a=np.degrees(np.arctan2(cy-Y,X-cx))%45; e=np.minimum(a,45-a); q=(X-cx)*.6+(Y-cy)*.8
    ray=d<=5+2.5*np.clip(1-e/15,0,1); c.fill(ray,GOLD[2]); c.fill(ray&(q>2),GOLD[1]); c.fill(d<=4.5,GOLD[1]); c.fill(d<=3.7,GOLD[3]); c.fill((d<=3.7)&(q>2),GOLD[2]); c.rect(cx-2,cy-2,2,2,GOLD[4])
WS=['#564c52','#7a7070','#a0968f','#c0b7aa','#d9d1c1','#eee8d8']      # 신전 돌: 흰 돌
def quoin(c,x,y0,y1,w=7,left=True):
    """모서리 돌: 긴 돌과 짧은 돌이 번갈아"""
    y=y0;k=0
    while y<y1:
        h=min(6,y1-y); ww=w if k%2==0 else w-3; a=x if left else x+w-ww; c.rect(a-(0 if left else 1),y,ww+1,h,WS[1]); stone(c,a,y,ww,h-1 if h>2 else h,4,WS); y+=h;k+=1
def sunrose(c,cx,cy,r=11):
    """해 모양 둥근 창: 흰 돌 테 + 불 켠 유리 여덟 조각 + 가운데 금빛 판"""
    Y,X=np.mgrid[0:c.h,0:c.w]; d=np.hypot(X-cx,Y-cy); a=np.degrees(np.arctan2(cy-Y,X-cx))%360; q=(X-cx)*.6+(Y-cy)*.8
    c.fill(d<=r+1.4,WS[0]); c.fill(d<=r+.4,WS[4]); c.fill((d<=r+.4)&(d>r-.7)&(q<0),WS[5]); c.fill((d<=r+.4)&(d>r-.7)&(q>r*.5),WS[2])
    for k in range(8): c.fill((d<=r+.4)&(d>r-3)&(np.abs((a-k*45-22.5+180)%360-180)<3.2),WS[2])
    g=d<=r-2.6; c.fill(d<=r-2.1,T[1]); c.fill(g,GLOW[2]); c.fill(g&(q<-3),GLOW[3]); c.fill(g&(q>4),GLOW[1])
    for k in range(-r,r+1):
        for x,y in ((cx+k,cy),(cx,cy+k),(cx+k,cy+k),(cx+k,cy-k)):
            if np.hypot(x-cx,y-cy)<=r-2.6: c.px(x,y,T[2])
    c.fill(d<=3.3,T[1]); c.fill(d<=2.5,GOLD[3]); c.px(cx-1,cy-1,GOLD[4]); c.px(cx+1,cy+1,GOLD[2])
def turret(c,cx,R,y=13):
    """종탑: 파란 고깔 지붕, 흰 벽, 아치 속의 종, 아래 치마 지붕. y = 고깔 꼭대기"""
    Y,X=np.mgrid[0:c.h,0:c.w]; b=y+17; x0=cx-11
    c.rect(x0,b,23,28,LIME[3]); c.rect(x0,b,23,3,LIME[1])
    for x in (x0,x0+19): beam(c,x,b,4,28,True)
    ay=b+11; A=lambda r:((np.hypot(X-cx,Y-ay)<=r+.3)&(Y<=ay))|((np.abs(X-cx)<=r)&(Y>ay)&(Y<b+24)); c.fill(A(7),T[1]); c.fill(A(6),'#232a44'); c.rect(cx-6,ay-3,13,2,T[2]); c.rect(cx-6,ay-3,13,1,T[4])
    pic(c,cx-4,ay-1,['...yyy...','..yhyyo..','..yhyyo..','..yhyyo..','..yhyyo..','.yyhyyoo.','yyhyyyooo','kkkkkkkkk','....yo...'],{'k':GOLD[0],'y':GOLD[2],'h':GOLD[4],'o':GOLD[1]})
    beam(c,x0-1,b+23,25,3)
    sk=c.mask([(cx-12,b+26),(cx+12,b+26),(cx+18,b+36),(cx-18,b+36)])          # 치마 지붕
    for q,p in zip(*np.where(sk)):
        j=(q-b-26)%5; i=(p-cx+(4 if (q-b-26)//5%2 else 0))%8; c.tpx(p,q,1 if j==4 or i==0 else 5 if j==0 else 3 if p<cx+6 else 2,R)
    for k in range(15):                                                       # 고깔: 녹슨 구리(색 번호가 아니다. 겨울 눈은 색 번호 맨 윗줄부터 재므로 여기 두면 본채에 눈이 안 쌓인다)
        hw=[0,1,2,3,4,5,6,7,8,9,10,11,13,14,16][k]
        for p in range(cx-hw,cx+hw+1):
            i=(p-cx+(4 if k//5%2 else 0))%8; e=p-(cx-hw); t=1 if k%5==4 or (i==0 and k>4) else 5 if p<cx-hw//3 else 3 if p<cx+hw//2 else 2; c.px(p,y+k,ROOF['teal'][6 if e<1 else t])
    beam(c,cx-17,y+15,35,3)
def temple():
    W,H=208,174; R=ROOF['blue']; c=C(W,H); gy=H-1; bs=bands(W); cx=104; Y,X=np.mgrid[0:H,0:W]
    plaster(c,6,104,196,gy-19-104,bs,seed=4,n=700); m=roof(c,W,68,6,R,bs,seed=31); eave_shadow(c,6,106,196,3)
    masonry(c,5,gy-19,203,gy-6,[7,6],bs,R=WS,seed=3,tones=(2,3,3,2,3),cap=5)
    quoin(c,6,108,gy-19); quoin(c,195,108,gy-19,left=False)
    for x in (31,60,147,176): lancet(c,x-5,116,11,27,R=WS)
    dim(c,m&(X>=cx+13)&(X<cx+20)&(Y<72),R); layer(c,lambda o:(turret(o,cx,R,15),sun(o,cx,8)))
    # 앞채
    g=(cx,56,33,102,9); cast(c,*g,R,m); fx0,fx1=cx-28,cx+27; c.rect(fx1+1,106,5,gy-19-106,LIME[2]); c.rect(fx1+1,106,2,gy-19-106,LIME[1]); c.rect(fx0-1,106,1,gy-12-106,WS[0]); c.rect(fx1+1,106,1,gy-12-106,WS[0])
    plaster(c,fx0,102,56,gy-12-102,(),seed=8,n=900); wm=gable(c,*g,R); f=wm&(Y<112)&(X>=fx0)&(X<=fx1); c.fill(f,LIME[3]); line=56+np.abs(X-cx)*46/33+9; c.fill(f&(Y<line+7),LIME[2])
    masonry(c,fx0-1,gy-12,fx1+2,gy+1,[7,6],(),R=WS,seed=6,tones=(3,2,3,3),cap=5); quoin(c,fx0,113,gy-12); quoin(c,fx1-6,113,gy-12,left=False)
    sunrose(c,cx,94); archdoor(c,cx,gy)
    c.outline(pad=0); return c
def archdoor(c,cx,gy,ri=12,h=44):
    """둥근 문: 흰 돌 아치 + 두 짝 널문"""
    Y,X=np.mgrid[0:c.h,0:c.w]; cy=gy-h+ri+4; x0=cx-.5; ro=ri+4; d=np.hypot(X-x0,Y-cy); up=Y<=cy; ang=np.degrees(np.arctan2(cy-Y,X-x0)); c.fill((up&(d<=ro+1.2))|((np.abs(X-x0)<=ro+1)&(Y>cy)),WS[0])
    ring=(d<=ro)&up&(d>ri)
    for k in range(9):
        q=ring&(ang>=k*20)&(ang<k*20+20); c.fill(q,WS[4 if k%2 else 3]); c.fill(q&(d>ro-1.2),WS[5]); c.fill(q&(d<ri+1.1),WS[2]); c.fill(q&(ang<k*20+5),WS[1])
    y=cy+1;k=0
    while y<gy-1:
        hh=min(6,gy-1-y); stone(c,int(x0-ro+.5),y,4,hh-1,4 if k%2 else 3,WS); stone(c,int(x0+ri+.5),y,4,hh-1,3 if k%2 else 4,WS); y+=hh;k+=1
    hole=((d<=ri)&up)|((np.abs(X-x0)<=ri-.4)&(Y>cy)&(Y<=gy)); c.fill(hole,T[0]); inn=((d<=ri-1)&up)|((np.abs(X-x0)<=ri-1.4)&(Y>cy)&(Y<=gy))
    for x in range(int(x0-ri),int(x0+ri)+2):
        j=(x-int(x0-ri+1.5))%5; c.fill(inn&(X==x),T[1 if j==4 else 4 if j==0 else 3])
    c.fill(inn&((X==cx-1)|(X==cx)),T[0]); c.fill(inn&(d>ri-2.2)&up,T[1])
    for q in (cy+2,gy-9):
        for a,b in ((cx-11,8),(cx+3,8)): c.rect(a,q,b,2,I[2]); c.rect(a,q,b,1,I[4])
    for x in (cx-4,cx+2): c.rect(x,cy+12,2,4,GOLD[2]); c.px(x,cy+12,GOLD[4]); c.px(x+1,cy+15,GOLD[1])
    c.rect(cx-19,gy-2,38,3,WS[4]); c.rect(cx-19,gy-2,38,1,WS[5]); c.rect(cx-19,gy,38,1,WS[1])
# ------------------------------------------------------------------ 길드
def shield(c,cx,cy,A=('#8e2f34','#b83a44','#e2686a')):
    """둥근 방패 (지름 15): 쇠테, 붉은 바탕, 크림빛 세로 줄, 가운데 쇠 꼭지"""
    X=np.arange(c.w)[None,:]; Y=np.arange(c.h)[:,None]; d=np.hypot(X-cx,Y-cy); q=(X-cx)*.6+(Y-cy)*.8
    c.fill(d<=8.3,T[0]); c.fill(d<=7.3,I[3]); c.fill((d<=7.3)&(q<-1),I[5]); c.fill((d<=7.3)&(q>4),I[2]); c.fill(d<=5.5,A[1]); c.fill((d<=5.5)&(q<-3),A[2]); c.fill((d<=5.5)&(q>3.4),A[0])
    b=(d<=5.5)&(np.abs(X-cx)<=1); c.fill(b,'#efe0bc'); c.fill(b&(Y>cy+3),'#cbb68c'); c.fill(d<=2.3,I[1]); c.fill(d<=1.5,I[4]); c.px(cx-1,cy-1,I[6])
def horn(c,x,y,flip=False):
    """용마루 끝의 뿔 장식 (12 x 14)"""
    rows=['.a..........','.ab.........','aab.........','aabb........','abbb........','abbbc.......','abbbc.......','abbbbc......','aabbbbc.....','.abbbbbcc...','.aabbbbbbccc','..abbbbbbbbb','..aabbbbbbbb','...ccccccccc']
    pic(c,x,y,[r[::-1] for r in rows] if flip else rows,{'a':T[4] if flip else T[5],'b':T[3],'c':T[1]})
LOG=['#3a2016','#5b3420','#7d4c2c','#99633a','#b57f4e','#cf9c66']
def logwall(c,x,y,w,n,bs,seed=3,shade=0):
    """통나무벽 n줄 (한 줄 8칸): 위 밝고 아래 짙다. 결은 띠 밖에만 짧게"""
    rng=np.random.RandomState(seed)
    for r in range(n):
        z=y+8*r
        for j,t in enumerate((4,5,4,3,3,2,1,0)): c.rect(x,z+j,w,1,LOG[max(0,t-(shade if j<7 else 0))])
        for _ in range(max(1,w//34)):
            l=rng.randint(6,14); a=x+rng.randint(2,max(3,w-l-2)); q=int(rng.choice([2,3,4]))
            if any(a<b+25 and a+l>b-1 for b in bs): continue
            c.rect(a,z+q,l,1,LOG[2]); c.rect(a+2,z+q+1,l//2,1,LOG[2])
def logends(c,x,y,n):
    """통나무 끝 n개: 둥근 나이테"""
    for r in range(n): pic(c,x,y+8*r,['.kkkkkk.','khhhhhdk','khabbadk','khbaabdk','khbaabdk','khabbadk','kdddddkk','.kkkkkk.'],{'k':T[0],'h':T[5],'a':T[4],'b':T[2],'d':T[3]})
def smallwin(c,x,y):
    """위층 쪽창 (10 x 13)"""
    c.rect(x-1,y-1,12,15,T[0]); c.rect(x,y,10,13,T[3]); c.rect(x,y,10,1,T[5]); c.rect(x,y,1,13,T[4]); c.rect(x+9,y+1,1,12,T[1]); c.rect(x+2,y+2,6,9,GLOW[2]); c.rect(x+2,y+2,6,1,GLOW[1]); c.rect(x+2,y+2,1,9,GLOW[1]); c.rect(x+4,y+4,1,2,GLOW[4]); c.rect(x+5,y+3,2,2,GLOW[3]); c.rect(x+2,y+6,6,1,T[2]); c.rect(x+4,y+8,3,1,GLOW[3]); c.rect(x-1,y+12,12,2,T[4]); c.rect(x-1,y+13,12,1,T[1])
def guild():
    W,H=208,156; R=ROOF['green']; c=C(W,H); gy=H-1; bs=bands(W); cx=104; Y,X=np.mgrid[0:H,0:W]
    # 본채: 통나무 여섯 줄, 깊은 지붕
    logwall(c,6,88,196,6,bs,seed=5); masonry(c,5,gy-19,203,gy-6,[7,6],bs,seed=7,tones=(3,4,3,4,3),cap=5); m=roof(c,W,40,7,R,bs,ch=7,seed=18); eave_shadow(c,6,90,196,3)
    logends(c,3,88,6); logends(c,197,88,6); layer(c,lambda o:(horn(o,1,25),horn(o,W-13,25,True)))
    for x in (31,176): window(c,x-6,100,12,16,lit=True)
    for x in (60,147): shield(c,x,109)
    # 가운데 채: 지붕 위로 솟은 두 층
    g=(cx,14,33,54,9); fx0,fx1=cx-28,cx+27; dim(c,m&(X>fx1+3)&(X<fx1+10)&(Y>62),R); cast(c,*g,R,m)
    def body(o):
        logwall(o,fx0,64,56,10,(),seed=9); o.rect(fx0-3,58,62,8,T[0]); masonry(o,fx0-1,gy-12,fx1+2,gy+1,[7,6],(),seed=12,tones=(4,3,4,3),cap=5)
        logends(o,fx0-3,72,9); logends(o,fx1-4,72,9); o.rect(fx0-3,64,62,8,LOG[1])
    layer(c,body); wm=gable(c,*g,R); f=wm&(Y<66)&(X>=fx0)&(X<=fx1); face(c,f,lambda o:planks(o,fx0,14,56,56,6,shade=1,vert=True))
    beam(c,fx0-3,64,62,6); eave_shadow(c,fx0-3,70,62,2)
    def finial(o):
        for s in (1,-1):
            for k in range(20): z=22-k; a=cx+s*(k-8); o.rect(a-1,z,3,1,T[3] if s<0 else T[4]); o.px(a-1,z,T[5]); o.px(a+1,z,T[1])
    layer(c,finial)
    rose(c,cx,50,9,lit=True); smallwin(c,83,78); smallwin(c,115,78); bigdoor(c,cx-14,gy,28,42,two=True); layer(c,lambda o:banner(o,cx-9,69)); lantern(c,83,116); lantern(c,120,116)
    c.outline(pad=0); return c
def banner(c,x,y):
    """늘어뜨린 깃발: 붉은 천, 금빛 엇건 칼"""
    A=('#6e222c','#a8323e','#c9404a','#ef7a78'); w,h=18,34
    c.rect(x-3,y,w+6,3,T[3]); c.rect(x-3,y,w+6,1,T[5]); c.rect(x-3,y+2,w+6,1,T[1]); c.rect(x-4,y,2,3,GOLD[2]); c.rect(x+w+2,y,2,3,GOLD[2])
    for j in range(h):
        for i in range(w):
            if j>h-8 and abs(i-8.5)<(j-(h-8))*1.1: continue
            t=0 if i==w-1 or j<2 else 3 if i==0 else 1 if i in(5,6,12,13,16) else 2; c.px(x+i,y+3+j,A[t])
    c.rect(x,y+6,w,1,GOLD[2]); c.rect(x,y+8,w,1,GOLD[1])
    pic(c,x+2,y+12,['w............w','ww..........ww','.ww........ww.','..ww......ww..','...ww....ww...','....ww..ww....','.....wwww.....','......ww......','..g..wwww..g..','..gggw..wggg..','...gg....gg...','..ggg....ggg..','.gg.......ggg.'[:14],'gg..........gg'],{'w':'#f8f0da','g':GOLD[3]})
# ------------------------------------------------------------------ 시장
def flag(c,x,y,left=False):
    """용마루 끝 깃대와 붉은 세모 깃발"""
    c.rect(x,y,2,18,T[4]); c.rect(x+1,y,1,18,T[2]); c.px(x,y,GOLD[3]); c.px(x+1,y,GOLD[2])
    for j in range(9):
        l=13-abs(j-4)*3
        for i in range(l): c.px(x+2+i,y+2+j,'#e2686a' if j<3 else '#c9404a' if j<7 else '#8e2c36')
def market():
    W,H=240,140; R=ROOF['gold']; c=C(W,H); gy=H-1; bs=bands(W); cx=120; Y,X=np.mgrid[0:H,0:W]
    planks(c,6,58,228,gy-6-58,7,shade=1); masonry(c,5,gy-12,235,gy+1,[7,6],bs,seed=4,cap=5); layer(c,lambda o:(flag(o,10,2),flag(o,222,2))); m=roof(c,W,22,6,R,bs,seed=12)
    g=(cx,11,41,51,7); cast(c,*g,R,m); wm=gable(c,*g,R); f=wm&(Y<58)&(X>=cx-37)&(X<=cx+37); face(c,f,lambda o:planks(o,cx-40,11,80,48,6))
    beam(c,cx-38,56,77,4)
    for x in (5,230): beam(c,x,59,5,gy-59,True)
    # 간판: 저울
    layer(c,scale); bigdoor(c,cx-12,gy); stand(c,gy); awning(c,59)
    c.outline(pad=0); return c
def scale(c,cx=120,y=37):
    c.rect(cx-16,y,32,20,T[4]); c.rect(cx-16,y,32,1,T[5]); c.rect(cx-16,y,1,20,T[5]); c.rect(cx+15,y,1,20,T[1]); c.rect(cx-16,y+19,32,1,T[1]); c.rect(cx-14,y+2,28,16,'#efe0bc')
    pic(c,cx-12,y+3,['...........yo...........','..........yhyo..........','.yyyyyyyyyyyyyyyyyyyyyo.','.oooooooooohyooooooooooo'[:24],'...o.......yo.......o...','..o.o......yo......o.o..','.o...o.....yo.....o...o.','.o...o.....yo.....o...o.','yyyyyyy....yo....yyyyyyy','oyyyyyo....yo....oyyyyyo','.ooooo.....yo.....ooooo.','...........yo...........','..........yyyo..........','.......yyyyyyyyyo.......','.......oooooooooo.......'],{'o':'#8a5a22','y':'#d9a441','h':'#ffe39a'})
CLOTH=[('#8e2c36','#c9404a','#e2686a'),('#bfae96','#e9dcc0','#f8f0da'),('#3f6e3c','#5d9450','#8abb6c')]
def awning(c,y,x0=5,n=29,h=18):
    """줄무늬 차양: 줄 너비 8, 세 색(24칸마다 되풀이). 천마다 왼쪽이 밝고 오른쪽이 짙다. 아래는 둥근 자락"""
    c.rect(x0,y+h+4,8*n,3,T[0])
    for x in range(x0,x0+8*n):
        k,j=divmod(x-x0,8); a=CLOTH[k%3]; L=6 if 2<=j<=5 else 5 if j in(1,6) else 3
        for q in range(h+L): c.px(x,y+q,a[0] if j==7 or q in(h-1,h+L-1) or (q==0) else a[2] if j==0 or q==1 else a[1])
FRUIT={
 'apple':(['...gg..','.rrgrr.','rhhrrrr','rhrrrrd','rrrrrrd','.rrrrd.','..ddd..'],{'g':'#437538','r':'#c9404a','h':'#f3a08f','d':'#8e2c36'},8),
 'green':(['..llll..','.lhllgl.','lhlgllgd','llgllggd','lglggggd','.gggggd.','..dddd..'],{'l':LEAF[4],'h':LEAF[5],'g':LEAF[3],'d':LEAF[2]},8),
 'turnip':(['..g.g..','.gglgg.','..ppp..','.phppp.','whwwwwd','.wwwwd.','..wdd..'],{'g':LEAF[2],'l':LEAF[4],'p':'#a9568f','h':'#fffaf0','w':'#efe6d2','d':'#bfa99a'},8),
 'potato':(['..ooo..','.ohhoo.','ohooood','ooooood','ooooodd','.ooodd.','..ddd..'],{'o':'#c08a50','h':'#e2b478','d':'#8a5a34'},8),
 'bread':(['...hhhhh...','.hhhohhhoo.','hhcchhccooo','hcchhccoood','hoooooooood','.ooooooodd.','..ddddddd..'],{'o':'#bd7a3a','h':'#dfa45c','c':'#f8e3b0','d':'#7e4722'},12),
 'long':(['.hho.','hhood','hccod','hhood','hccod','hhood','hccod','hhood','hccod','hhood','hccod','hhood','hhood'],{'o':'#c4823e','h':'#e2aa62','c':'#f8e3b0','d':'#7e4722'},6),
 'pumpkin':(['....gg.....','..ooggoooo.','.ohodoodood','ohhodoodood','ohoodoodood','ohoodoodood','ooooodoodod','.oododoodd.','..ddddddd..'],{'g':'#437538','o':'#e08a2e','h':'#ffc068','d':'#b0601f'},12),
 'cheese':(['..yyyyyyy..','.yhhhhhhhy.','yhhhhhhhhhy','oyyyyyyyyyo','oyyoyyyyoyo','oyyyyoyyyyo','.ooooooooo.'],{'y':'#e2a93c','h':'#ffdf8a','o':'#a8751f'},12),
}
def crate(c,x,y,kind,h=10):
    """상자 하나 (너비 23 + 틈 1): 물건 앞줄은 온전히, 뒷줄은 반 칸 엇갈려 고개만. y = 상자 앞널의 윗변"""
    rows,pal,p=FRUIT[kind]; hh=len(rows); c.rect(x,y-min(7,hh)+1,23,min(7,hh),'#2b1a1c')
    if kind=='long':                                         # 세워 꽂은 긴 빵
        for k,z in enumerate((2,0,3,1)): layer(c,lambda o:pic(o,x+k*p,y-hh+z,rows,pal))
    for k in range(24//p-1 if p>6 else 0): pic(c,x+p//2+k*p,y-hh-3,rows,pal)
    for k in range(24//p if p>6 else 0):                                   # 앞줄은 둘레를 짙게 둘러 뒷줄과 가른다
        for j,r in enumerate(rows):
            for i,ch in enumerate(r):
                if ch!='.': [c.px(x+k*p+i+a,y-hh+1+j+b,'#4a2a1c') for a,b in ((-1,0),(1,0),(0,-1)) if x-1<x+k*p+i+a<x+23]
    for k in range(24//p if p>6 else 0): pic(c,x+k*p,y-hh+1,rows,pal)
    c.rect(x-1,y,25,h+1,T[0]); c.rect(x,y+1,23,h-1,T[3])
    for q in range(y+1,y+h,5): c.rect(x,q,23,1,T[5]); c.rect(x,min(q+4,y+h-1),23,1,T[1])
    for a in (x,x+20): c.rect(a,y+1,3,h-1,T[3]); c.rect(a,y+1,1,h-1,T[4]); c.rect(a+2,y+1,1,h-1,T[1]); c.px(a+1,y+3,I[4])
def stand(c,gy):
    """문 양쪽 좌판: 윗단은 받침 위 상자, 아랫단은 땅에 놓은 상자"""
    U=('long','apple','cheese','turnip','potato','green','bread','apple'); D=('pumpkin','green','potato','apple','pumpkin','turnip','cheese','pumpkin')
    for k in range(8):
        x=(5 if k<4 else 43)+24*k; crate(c,x,103,U[k],9); crate(c,x,126,D[k],gy-126)
# ------------------------------------------------------------------ 저장
ALL={'forge':(forge,5),'market':(market,7),'temple':(temple,6),'guild':(guild,6)}
def widen(c,dw):
    """게임이 건물을 dw칸 넓혔을 때 모습 (render.js kindSprite와 같은 식). 이음매를 눈으로 보는 용도"""
    W=c.w; ex=dw*32; h=ex//2; bL,bR=int(W*.22+.5),int(W*.78+.5); o=C(W+ex,c.h)
    for x in range(W+ex):
        s=x if x<bL else bL-24+(x-bL)%24 if x<bL+h else x-h if x<bR+h else bR-24+(x-bR-h)%24 if x<bR+ex else x-ex
        o.a[:,x]=c.a[:,s]; o.t[:,x]=c.t[:,s]
    return o
if __name__=='__main__':
    import sys
    D=sys.argv[1]+'/tex/bld/kind/'; meta={}; only=sys.argv[3:] or list(ALL)
    for n,(f,t) in ALL.items():
        c=f(); assert c.w==t*32+16,(n,c.w); c.save_tex(D+n+'.png'); meta[n]={'w':c.w,'h':c.h,'tiles':t,'tones':7,'crisp':True}
        if len(sys.argv)>2 and n in only: c.save(f'{sys.argv[2]}/{n}.png',5,'#9b9540'); widen(c,1).save(f'{sys.argv[2]}/{n}_w1.png',3,'#9b9540')
    json.dump(meta,open(D+'kinds.json','w'),indent=1)
