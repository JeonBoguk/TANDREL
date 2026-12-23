"""집 두 채 · 여관 · 주점. 넷이 저마다 다른 몸집이다 (kit.py 조각 + 여기 도움 함수).
  python tools/dot/bld_homes.py <그림 폴더> [확대 그림 저장 폴더]
넓히기: 144칸 그림은 8~31, 88~111 / 240칸 그림은 29~52, 163~186 띠가 되풀이된다. 그 띠에는 8칸 · 24칸마다 되풀이되는 것만 둔다.
집은 한 번에 두 칸씩 넓어져 띠가 8칸 또는 16칸에서 끊기므로 창은 8칸짜리 여닫이 한 짝이 단위다."""
from kit import *
import json,sys
HONEY=['#3a2118','#69412a','#965f38','#b9804a','#d2a067','#e6c28c']      # 꿀빛 널 (붉은 지붕과 갈라지게 TIMB보다 노랗다)
WHITE=['#3a2118','#9a8a74','#b8a68c','#d9c9a8','#ece0c2','#f8f0da']      # 흰 칠을 한 창틀
BRICK=['#3a1e1c','#5e2e28','#844236','#a05444','#b86a56','#cc8470']
NIGHT=['#1c2440','#2c3a63','#44568a']
def plaster(c,x,y,w,h,marks=((3,9,6),(14,17,5),(7,26,7)),R=LIME):
    """회벽: 흙손 자국이 24칸마다 되풀이된다"""
    c.rect(x,y,w,h,R[3])
    for X in range(x,x+w):
        for a,b,l in marks:
            i=(X-a)%24
            if i<l and b<h-1: c.px(X,y+b,R[2]); (c.px(X,y+b+1,R[2]) if 1<=i<l-2 else None)
def pbase(c,x0,x1,y,rows=2,rh=6,R=S,tones=(3,4,3,2,4,3)):
    """돌단: 24칸마다 되풀이되는 돌 줄. 윗줄은 밝은 갓돌"""
    pat=((10,14),(14,10),(9,15)); off=(0,5,13); c.rect(x0,y,x1-x0,rows*rh,R[0])
    for r in range(rows):
        x=-48+off[r%3]; k=0
        while x<x1:
            w=pat[r%3][k%2]; a,b=max(x,x0),min(x+w-1,x1)
            if b-a>=2: stone(c,a,y+r*rh,b-a,rh-1,tones[(k%2+r*2)%len(tones)],R)
            x+=w;k+=1
    c.rect(x0,y,x1-x0,1,R[5])
def twin(c,x,y,h=15,lit=False,n=2,box=False,sill=True,F=T):
    """여닫이 창: 한 짝이 8칸이라 띠가 8칸에서 끊겨도 창 하나가 온전하다"""
    G=GLOW if lit else PANE; w=8*n; c.rect(x,y,w,h,T[0]); c.rect(x+1,y+1,w-2,h-2,F[3]); c.rect(x+1,y+1,w-2,1,F[5])
    for k in range(n):
        gx=x+8*k+(2 if k==0 else 1); gw=5 if n>1 else 4
        c.rect(gx-1,y+2,1,h-3,F[4]); c.rect(gx,y+3,gw,h-5,G[2]); c.rect(gx,y+3,gw,1,G[1]); c.rect(gx,y+3,1,h-5,G[1]); c.rect(gx+gw,y+2,1,h-3,F[1])
        for q in (y+5,y+h//2+3):
            for i in range(3): c.px(gx+gw-1-i,q+i-1,G[3])
        c.px(gx+1,y+4,G[4]); c.rect(gx,y+h//2,gw,1,F[2])
    if sill: c.rect(x,y+h-1,w,3,F[3]); c.rect(x,y+h-1,w,1,F[5]); c.rect(x,y+h+1,w,1,F[1])
    if box: blooms(c,x,y+h-1,w)
FL=(('#c9404a','#ef7a78'),('#e2a93c','#ffdf8a'),('#e9e2d4','#ffffff'),('#d0688c','#f2a6bc'))
def blooms(c,x,y,w):
    """꽃상자: 8칸마다 되풀이"""
    c.rect(x,y+1,w,6,T[0]); c.rect(x+1,y+3,w-2,3,T[3]); c.rect(x+1,y+3,w-2,1,T[4]); c.rect(x+1,y+5,w-2,1,T[1])
    top=(1,0,-1,0,1,0,-1,0)
    for i in range(w):
        q=i%8; c.rect(x+i,y+top[q]-1,1,4-top[q],LEAF[2]); c.px(x+i,y+top[q]-1,LEAF[3]); c.px(x+i,y+2,LEAF[1])
    for k in range(w//8):
        for j,(a,b) in enumerate(((1,-2),(5,-3))):
            f=FL[(k+j*2)%4]; c.rect(x+8*k+a,y+b,2,2,f[0]); c.px(x+8*k+a,y+b,f[1])
        c.rect(x+8*k+3,y+1,2,1,FL[1][0])
def ridge(c,x0,x1,y,R,sw=8,h=5):
    """용마루 기와: 둥근 기와가 줄지어 앉는다"""
    for x in range(x0,x1):
        i=x%sw
        for j in range(h):
            t=(6,5,3,3,1,1)[j if j<h-1 else 4]
            if i==0: t=1 if j<h-1 else 0
            elif i==1 and 0<j<h-1: t=5
            elif i==sw-1 and j<h-1: t=max(2,t-1)
            c.tpx(x,y+j,t,R)
def roof(c,p,R,y0,ch=6,sw=8,x0=0,seed=7):
    m=c.mask(p); shingles(c,m,R,y0,ch,sw,x0=x0,seed=seed); return m
def foliage(c,B,flowers=None,R=LEAF,clip=None):
    """잎 덩어리 뭉치 B=[(x,y,r)]: 뭉치 전체에 짙은 둘레, 덩어리마다 왼위가 밝고 오른아래가 어둡다"""
    Y,X=np.mgrid[0:c.h,0:c.w]; u=np.zeros((c.h,c.w),bool); D=lambda x,y,r:(X-x)**2+(Y-y)**2<=r*r+.6
    for x,y,r in B: u|=D(x,y,r)
    e=u.copy(); e[1:]|=u[:-1]; e[:-1]|=u[1:]; e[:,1:]|=u[:,:-1]; e[:,:-1]|=u[:,1:]
    if clip is not None: e&=clip; u&=clip
    c.fill(e,R[0]); c.fill(u,R[1])
    for x,y,r in B:
        m=D(x,y,r)&u; c.fill(m,R[1]); c.fill(m&((X-x)+(Y-y)<=r*.55),R[2]); c.fill(m&((X-x)*.7+(Y-y)<=-r*.55),R[3])
    for k,(x,y,q) in enumerate(flowers or ()):
        f=FL[q]; c.rect(x,y,3,2,f[0]); c.rect(x,y,2,1,f[1]); c.px(x+1,y+2,R[0])
def peak(c,cx,top,half,k,Rf,sw=6,bw=4,tail=3,p=6,fin=True,wall=None,shade=LIME[2]):
    """앞으로 나온 박공. 꼭대기 (cx,top), 반너비 half, 기울기 k. 기와 띠 sw와 박공널 bw는 비탈에 직각으로 잰 두께.
    안쪽 벽(wall)을 칠하고 벽 마스크를 돌려준다. 바깥에 짙은 선을 둘러 본채 지붕과 갈라놓는다"""
    Y,X=np.mgrid[0:c.h,0:c.w]; q=math.sqrt(1+k*k); dx=np.abs(X-cx); d=((Y-top)-k*dx)/q; eave=int(top+k*half+tail); t=(dx+(Y-top)*k)/q; L=X<=cx
    box=(dx<=half)&(Y<=eave); inn=(d>=sw+bw)&(dx<=half-1)
    if wall: c.fill(inn&(Y<=eave),wall); c.fill(inn&(Y<=eave)&(d<sw+bw+2.4),shade)
    ed=(d>=-1.15)&(d<0)&(dx<=half+1)&(Y<=eave); ed|=(dx==half+1)&(d>=-1.15)&(Y<=eave)&(d<sw+bw); ed|=(Y==eave+1)&(dx<=half+1)&(d>=0)&(d<sw+bw+.6); c.tone(ed,0,Rf)
    st=box&(d>=0)&(d<sw); j=np.floor(t).astype(int)%p
    for m,sh in ((st&L,0),(st&~L,1)):
        for y,x in zip(*np.where(m)):
            i=j[y,x]; n=1 if i==0 else (5 if i==1 else 3) if not sh else (3 if i==1 else 2)
            if d[y,x]<1: n=(6 if i else 3) if not sh else (4 if i else 1)
            elif d[y,x]>=sw-1: n=1
            c.tpx(x,y,n,Rf)
    bd=box&(d>=sw)&(d<sw+bw); z=np.floor(d-sw).astype(int)
    for i in range(int(math.ceil(bw))):
        c.fill(bd&L&(z==i),T[(5,4,3,1)[min(3,i if i<bw-1 else 3)]]); c.fill(bd&~L&(z==i),T[(4,3,2,1)[min(3,i if i<bw-1 else 3)]])
    if fin:
        h=int(sw*q)+2; c.rect(cx-2,top-3,5,3,OUT); c.rect(cx-1,top-2,3,h+1,T[3]); c.rect(cx-1,top-2,1,h+1,T[5]); c.rect(cx+1,top-2,1,h+1,T[1]); c.rect(cx-1,top-2,3,1,T[5])
    return inn
def stack(c,rows,cap=None,R=S,mortar=1):
    """돌 굴뚝: rows=[(y,h,x0,x1,(너비 …),(톤 …))] 줄마다 돌을 손으로 놓는다"""
    for y,h,x0,x1,ws,ts in rows:
        c.rect(x0-1,y,x1-x0+2,h,OUT); c.rect(x0,y,x1-x0,h,R[mortar]); x=x0
        for w,t in zip(ws,ts): stone(c,x,y,min(w,x1-x)-(1 if x+w<x1 else 0),h-1,t,R); x+=w
def barrel(c,x,y,w=13,h=16):
    """세운 통: 배가 부르고 쇠테 둘, 위에 뚜껑이 한 줄 보인다"""
    for j in range(h):
        k=1 if j in (0,1,h-2,h-1) else 0; a,b=x+k,x+w-k
        for X in range(a,b):
            u=(X-a)/(b-a-1); t=4 if u<.3 else 3 if u<.62 else 2 if u<.85 else 1
            if (X-x)%4==3 and 2<j<h-1: t=max(1,t-1)
            c.px(X,y+j,T[t])
        if j in (4,h-5): [c.px(X,y+j,I[4 if (X-a)<4 else 3 if (X-a)<8 else 2]) for X in range(a,b)]
        if j in (5,h-4): [c.px(X,y+j,I[1]) for X in range(a,b)]
        c.px(a-1,y+j,OUT); c.px(b,y+j,OUT)
    c.rect(x+1,y-1,w-2,1,OUT); c.rect(x+2,y,w-4,2,T[5]); c.rect(x+2,y+1,w-4,1,T[4]); c.rect(x+1,y+2,w-2,1,T[1]); c.rect(x+1,y+h,w-2,1,OUT)
def lamp(c,x,y):
    """걸린 등: 쇠 갓, 노란 유리"""
    c.rect(x+2,y,1,2,I[2]); c.rect(x+1,y+2,3,1,I[3]); c.rect(x,y+3,5,1,I[1]); c.rect(x,y+4,5,4,GLOW[2]); c.rect(x+1,y+4,2,3,GLOW[4]); c.rect(x+4,y+4,1,4,GLOW[1]); c.rect(x,y+8,5,1,I[1]); c.rect(x+1,y+9,3,1,I[2])
    for q in range(4,8): c.px(x-1,y+q,I[1]); c.px(x+5,y+q,I[1])
def hood(c,x,y,w,R,h=9,sw=6):
    """문 위 작은 지붕: 기와 한두 줄 + 받침 까치발"""
    m=c.mask([(x+3,y),(x+w-4,y),(x+w-1,y+h-1),(x,y+h-1)]); shingles(c,m,R,y,5,sw,x0=x); c.tone(m&(np.mgrid[0:c.h,0:c.w][0]==y),6,R)
    c.rect(x,y+h,w,2,T[3]); c.rect(x,y+h,w,1,T[4]); c.rect(x,y+h+1,w,1,T[1])
def bricks(c,x,y,w,rows,sh=4,Rf=None):
    """벽돌 굴뚝: 벽돌 6×3이 줄마다 반 장씩 엇갈린다. 갓 · 함석까지. 굴뚝 꼭대기는 (x+w/2, y)"""
    h=rows*4; y0=y+6
    if Rf: [c.tpx(X,Y,1,Rf) for X in range(x+w+1,x+w+1+sh) for Y in range(y0+8,y0+h+1)]
    c.rect(x-1,y0,w+2,h,OUT); c.rect(x,y0,w,h,BRICK[1])
    for r in range(rows):
        for a in range(x-(3 if r%2 else 0),x+w,6):
            p,q=max(a,x),min(a+5,x+w)
            if q-p<1: continue
            t=4 if (r*5+(a-x)//3)%7==0 else 3; t-=1 if a>x+w*.55 else 0
            c.rect(p,y0+r*4,q-p,3,BRICK[t]); c.rect(p,y0+r*4,q-p,1,BRICK[t+1])
    c.rect(x-3,y,w+6,7,OUT); c.rect(x-2,y+1,w+4,5,BRICK[3]); c.rect(x-2,y+1,w+4,1,BRICK[5]); c.rect(x-2,y+2,w+3,1,BRICK[4]); c.rect(x-2,y+5,w+4,1,BRICK[1]); c.rect(x+1,y+1,w-2,1,'#1d1418')
    c.rect(x-1,y0+h,w+2,2,I[2]); c.rect(x-1,y0+h,w+2,1,I[4])
def bench(c,x,y,w):
    """긴 걸상: 앉는 널(밝은 윗면 + 앞면)과 다리"""
    c.rect(x-1,y-1,w+2,6,T[0]); c.rect(x,y,w,2,HONEY[5]); c.rect(x,y+1,w,1,HONEY[4]); c.rect(x,y+2,w,2,HONEY[2])
    for a in (x+1,x+w-5): c.rect(a-1,y+5,5,6,T[0]); c.rect(a,y+4,3,7,HONEY[3]); c.rect(a+2,y+4,1,7,HONEY[2])
def door2(c,x,y,w,h):
    """두 짝 문: 불빛 새는 작은 창, 쇠띠, 고리"""
    c.rect(x-1,y-1,w+2,h+1,T[0]); c.rect(x,y,w,h,T[3]); c.rect(x,y,w,1,T[5]); c.rect(x,y,1,h,T[4]); c.rect(x+w-1,y,1,h,T[1]); c.rect(x+3,y+3,w-6,h-3,T[0]); lw=(w-7)//2-1
    for s0 in (x+4,x+w-4-lw):
        for k in range(lw): c.rect(s0+k,y+4,1,h-4,HONEY[1 if k%4==3 else 4 if k%4==0 else 3])
        c.rect(s0,y+4,lw,1,HONEY[5]); m=lw//2; c.rect(s0+m-3,y+8,7,8,T[0]); c.rect(s0+m-2,y+9,5,6,GLOW[2]); c.rect(s0+m-2,y+9,5,1,GLOW[1]); c.rect(s0+m,y+9,1,6,T[2]); c.rect(s0+m-2,y+10,1,2,GLOW[4]); c.rect(s0+m+1,y+10,1,2,GLOW[4])
        c.rect(s0,y+h-9,lw,2,I[2]); c.rect(s0,y+h-9,lw,1,I[4])
    for a in (x+w//2-3,x+w//2+2): c.rect(a,y+h//2+3,1,3,'#ffe39a'); c.px(a,y+h//2+5,'#d9a441')
    c.rect(x-3,y+h-3,w+6,3,S[4]); c.rect(x-3,y+h-3,w+6,1,S[5]); c.rect(x-3,y+h-1,w+6,1,S[1])
# ───────────────────────────────────────── 집 하나: 회벽 오두막
def house_a(rk='red'):
    """가파른 박공이 왼쪽으로 비켜 앉고, 오른쪽에 땅에서 솟은 돌 굴뚝. 창마다 꽃상자"""
    W,H=144,116; R=ROOF[rk]; c=C(W,H); gy=H-2; wy=gy-7                      # wy: 양 날개 밑
    plaster(c,4,56,136,40); pbase(c,3,141,wy-11,2)
    for x in (4,136): beam(c,x,58,4,wy-11-58,True)
    roof(c,[(6,16),(137,16),(142,57),(1,57)],R,18); ridge(c,6,138,14,R); eave_shadow(c,4,60,136,3); beam(c,1,57,W-2,3)
    twin(c,8,69,15,box=True); twin(c,96,69,15,box=True)
    # 돌 굴뚝: 땅에서 지붕 위까지
    for y in range(18,57): [c.tpx(x,y,1,R) for x in range(136,139)]                      # 지붕에 진 그늘
    W1=[((8,7),(4,3)),((5,10),(3,3)),((9,6),(3,2)),((6,9),(4,3)),((15,),(3,)),((7,8),(3,2)),((10,5),(4,2))]
    rows=[(5+7*k,7,120,135,*W1[k%7]) for k in range(9)]+[(68,5,119,136,(9,8),(4,3)),(73,5,117,138,(8,13),(4,3)),(78,7,115,140,(9,8,8),(4,3,3)),(85,7,115,140,(6,11,8),(3,4,2)),(92,7,115,140,(10,7,8),(4,2,3)),(99,8,115,140,(7,10,8),(3,3,2)),(107,3,113,142,(29,),(3,))]
    stack(c,rows); c.rect(117,0,21,6,OUT); c.rect(118,1,19,4,S[3]); c.rect(118,1,19,1,S[5]); c.rect(118,2,18,1,S[4]); c.rect(118,4,19,1,S[1]); c.rect(122,1,11,1,'#1d1418')
    # 앞채
    fx0,fx1=36,85; plaster(c,fx0,50,fx1-fx0+1,55); 
    peak(c,60,6,26,1.75,R,6,4,wall=LIME[3])
    base(c,fx0-1,gy-10,fx1-fx0+3,11,seed=4,widths=(9,7,11,8)); beam(c,fx0,56,fx1-fx0+1,6)
    for x in (fx0,fx1-3): beam(c,x,62,4,gy-10-62,True)
    rose(c,60,43,7,lit=True)
    window(c,43,74,13,15,box=True)
    door(c,63,81,18,gy-81+1)
    foliage(c,[(83,102,3),(85,98,2),(83,94,2.6),(85,90,2.6),(83,86,2.6),(85,82,3),(84,77,3.4),(80,75,3),(76,74,2.6),(72,75,3),(68,74,2.6),(64,76,2.6),(61,79,2)],flowers=((83,83,3),(80,74,0),(84,92,3),(71,73,3),(63,75,0),(82,100,0)))
    c.outline(pad=0); return c
# ───────────────────────────────────────── 집 둘: 널집과 장작 헛간
LOG=('..bbbb..','.bLLLLb.','bLLMMLLb','bLMLLMLb','bLMLDMMb','bLLMMLMb','.bMLMMb.','..bbbb..')
def logpile(c,x0,y0,x1,y1):
    """장작더미: 나이테가 보이는 통나무 끝(8×8)이 엇갈려 쌓인다"""
    c.rect(x0,y0,x1-x0,y1-y0,T[0]); r=0; y=y1-8
    while y>=y0-2:
        for k,x in enumerate(range(x0-(4 if r%2 else 0),x1,8)):
            K=((HONEY[5],HONEY[3]),(HONEY[4],HONEY[2]),(HONEY[5],HONEY[3]))[(r*2+k)%3]
            for j,row in enumerate(LOG):
                for i,q in enumerate(row):
                    if q!='.' and x0<=x+i<x1 and y+j>=y0: c.px(x+i,y+j,{'b':T[2] if i+j<7 else T[1],'L':K[0],'M':K[1],'D':T[1]}[q])
        y-=7;r+=1
def house_b(rk='red'):
    """꿀빛 널집: 문 위 지붕창, 왼쪽 벽돌 굴뚝, 오른쪽에 장작 쌓은 헛간 처마"""
    W,H=144,112; R=ROOF[rk]; c=C(W,H); gy=H-2; by=gy-9; Y,X=np.mgrid[0:H,0:W]
    # 헛간: 뒤에 앉는다
    c.rect(114,60,26,gy-60,T[0]); planks(c,116,62,22,18,4,R=TIMB,shade=2,vert=True); logpile(c,116,79,138,gy-3)
    c.rect(114,gy-3,28,4,S[2]); c.rect(114,gy-3,28,1,S[4]); beam(c,138,66,4,gy-3-66,True)
    ln=lambda x:int(math.ceil(45+(x-110)*.38)); m=np.zeros((H,W),bool)
    for x in range(112,143): m[ln(x):ln(x)+13,x]=True
    shingles(c,m,R,45,6,8,slope=.38,x0=110)
    for x in range(112,143):
        y=ln(x); c.tpx(x,y,6,R); [c.px(x,y+13+i,T[(5,3,1)[i]]) for i in range(3)]; c.px(x,y+16,T[0])
    # 본채 벽
    planks(c,3,56,112,by-56,6,R=HONEY); pbase(c,2,117,by,2,5)
    for x in (3,112): beam(c,x,58,4,by-58,True)
    roof(c,[(4,14),(114,14),(117,55),(1,55)],R,16,5); ridge(c,3,116,12,R); beam(c,1,55,117,3); eave_shadow(c,3,58,113,3)
    bricks(c,37,0,12,6,Rf=R)
    # 지붕창
    c.rect(59,29,27,20,OUT); planks(c,60,29,25,19,6,R=HONEY); peak(c,72,9,15,1.1,R,5,3,tail=2,wall=HONEY[4],shade=HONEY[2],fin=False); beam(c,59,46,27,3); c.rect(58,49,29,1,OUT)
    window(c,66,28,13,15,lit=True)
    # 창과 문
    twin(c,8,70,15,F=WHITE); twin(c,88,70,15,F=WHITE)
    for x in (33,55):
        c.rect(x,69,6,18,T[0]); c.rect(x+(1 if x<40 else 0),70,5,16,LEAF[2]); c.rect(x+(1 if x<40 else 0),70,1,16,LEAF[3]); [c.rect(x+(2 if x<40 else 1),q,3,1,LEAF[1]) for q in range(72,85,3)]
    twin(c,39,70,15,F=WHITE); flowerbox(c,38,85,18)
    door(c,62,76,20,gy-76+1); hood(c,60,65,24,R,8,8); c.rect(60,75,24,1,T[0])
    c.outline(pad=0); return c
# ───────────────────────────────────────── 여관
def moonsign(c,x,y):
    """여관 간판: 쇠 걸이에 매단 남색 판, 초승달과 침대"""
    c.rect(x-2,y,22,2,I[1]); c.rect(x-2,y,22,1,I[4]); c.rect(x+2,y+2,1,3,I[4]); c.rect(x+15,y+2,1,3,I[4])
    c.rect(x-1,y+4,20,20,T[0]); c.rect(x,y+5,18,18,T[3]); c.rect(x,y+5,18,1,T[5]); c.rect(x,y+5,1,18,T[4]); c.rect(x+17,y+5,1,18,T[1]); c.rect(x,y+22,18,1,T[1]); c.rect(x+2,y+7,14,14,NIGHT[1]); c.rect(x+2,y+7,14,1,NIGHT[0])
    m=c.ell(x+8,y+8,x+14,y+14)&~c.ell(x+6,y+7,x+11,y+12); c.fill(m,GLOW[3]); c.px(x+4,y+9,GLOW[4]); c.px(x+6,y+12,GLOW[3])
    c.rect(x+3,y+14,1,6,HONEY[4]); c.rect(x+14,y+16,1,4,HONEY[4]); c.rect(x+4,y+18,10,1,HONEY[3]); c.rect(x+4,y+16,3,2,'#f8f0da'); c.rect(x+7,y+16,7,2,'#c9404a'); c.rect(x+7,y+16,7,1,'#ef7a78')
def inn(rk='red'):
    """이층 여관: 튀어나온 위층, 가운데 뾰족한 현관채, 줄지은 불 켠 창, 달과 침대 간판"""
    W,H=144,122; R=ROOF[rk]; c=C(W,H); gy=H-2; by=gy-14; Y,X=np.mgrid[0:H,0:W]
    # 아래층
    plaster(c,4,78,136,by-78); pbase(c,3,141,by,2)
    for x in (4,136): beam(c,x,80,4,by-80,True)
    for x in (26,114): beam(c,x,80,4,by-80,True)
    # 위층
    plaster(c,2,44,140,30,marks=((3,3,4),))
    for x in (2,138): beam(c,x,44,4,30,True)
    for x in (26,114): beam(c,x,44,4,30,True)
    for x0 in (8,96,120): twin(c,x0,48,14,lit=True,sill=False)
    beam(c,2,62,140,3)
    for x0 in (8,16,96,104,120,128):
        for i in range(8): c.rect(x0+i,65+i,1,2,T[3]); c.rect(x0+7-i,65+i,1,2,T[2]); 
    beam(c,1,74,142,5)
    for x in range(4,140,8): c.rect(x,79,4,3,T[2]); c.rect(x,79,1,3,T[4]); c.rect(x+3,79,1,3,T[1])
    eave_shadow(c,4,79,136,2)
    roof(c,[(7,12),(136,12),(142,41),(1,41)],R,14); ridge(c,7,137,10,R); beam(c,1,41,W-2,3); eave_shadow(c,3,44,138,3)
    bricks(c,118,0,13,6,Rf=R)
    for x0 in (8,32,96,120): twin(c,x0,86,17,lit=True)
    # 현관채
    c.rect(59,26,27,gy-26,OUT); plaster(c,60,26,25,gy-34); peak(c,72,3,14,1.5,R,5,3,wall=LIME[3])
    for x in (60,82): beam(c,x,30,3,gy-9-30,True)
    beam(c,60,46,25,3); beam(c,60,74,25,5); window(c,66,52,13,16,lit=True)
    c.rect(59,gy-9,27,10,OUT); base(c,60,gy-9,25,10,seed=4,widths=(7,6,8)); rose(c,72,35,7,lit=True); door(c,64,85,17,gy-85+1)
    moonsign(c,35,44); lamp(c,82,83)
    c.outline(pad=0); return c
# ───────────────────────────────────────── 주점
def mug(c,x,y):
    """맥주잔 (14×15)"""
    c.rect(x-1,y+2,12,13,OUT); c.rect(x,y+3,10,11,'#e2a93c'); c.rect(x,y+3,2,11,'#ffdf8a'); c.rect(x+8,y+3,2,11,'#b0722a'); [c.rect(x+q,y+7,1,6,'#c8842c') for q in (4,6)]
    c.rect(x,y+13,10,1,'#9a5c24'); c.rect(x-1,y,12,1,OUT); c.rect(x-2,y+1,1,4,OUT); c.rect(x+11,y+1,1,4,OUT); c.rect(x-1,y+1,12,4,'#f8f0da'); c.rect(x,y+1,9,1,'#ffffff'); c.rect(x+1,y+5,3,2,'#f8f0da'); c.rect(x+8,y+5,2,1,'#d9c9a8'); c.rect(x-1,y+4,12,1,'#d9c9a8'); c.rect(x+1,y+4,3,1,'#f8f0da')
    c.rect(x+11,y+5,5,8,OUT); c.px(x+15,y+5,NIGHT[1]); c.px(x+15,y+12,NIGHT[1]); c.rect(x+10,y+6,4,1,'#ffdf8a'); c.rect(x+10,y+7,1,5,OUT); c.rect(x+13,y+7,2,4,'#e2a93c'); c.rect(x+14,y+7,1,4,'#b0722a'); c.rect(x+10,y+11,4,1,'#b0722a'); c.rect(x+11,y+7,2,4,NIGHT[0])
def tavern(rk='teal'):
    """주점: 넓은 본채, 큰 잔 간판을 단 현관 포치, 오른쪽에 돌로 지은 부엌채와 큰 굴뚝, 앞에 술통"""
    W,H=240,142; R=ROOF[rk]; c=C(W,H); gy=H-2; by=gy-18; Y,X=np.mgrid[0:H,0:W]
    # 부엌채
    courses(c,188,76,236,gy-5,[8,7],[12,9,14,10],seed=21,tones=(3,4,3,3,2,3),mortar=1); m=c.mask([(186,46),(233,46),(238,75),(186,75)]); shingles(c,m,R,46,8,12,x0=1); c.tone(m&(Y==46),6,R); beam(c,186,75,53,3); eave_shadow(c,188,78,48,3)
    # 본채
    planks(c,4,64,183,by-64,8,R=TIMB); pbase(c,3,189,by,2,7)
    for x in (3,27,51,75,161,185): beam(c,x,66,4,by-66,True)
    roof(c,[(8,17),(183,17),(190,65),(1,65)],R,17,8,12,x0=5); ridge(c,8,184,13,R,12,6); beam(c,1,65,190,4); eave_shadow(c,4,69,183,3)
    for x in (9,33,57,167): twin(c,x-1,82,19,lit=True)
    # 굴뚝
    rows=[(6+7*i,7,203,221,((10,8),(6,12),(9,9),(11,7),(18,),(7,11))[i%6],((4,3),(3,3),(3,2),(4,3),(3,),(3,2))[i%6]) for i in range(7)]
    stack(c,rows); c.rect(200,0,24,7,OUT); c.rect(201,1,22,5,S[3]); c.rect(201,1,22,1,S[5]); c.rect(201,2,21,1,S[4]); c.rect(201,5,22,1,S[1]); c.rect(205,1,14,1,'#1d1418'); c.rect(202,55,20,2,I[2]); c.rect(202,55,20,1,I[4])
    # 포치
    c.rect(82,60,77,gy-60,T[0]); planks(c,84,62,73,gy-66,8,R=TIMB,shade=1); 
    c.a[63:63+8,87:154][...,:3]=(c.a[63:71,87:154][...,:3]*.75).astype(np.uint8)
    peak(c,120,4,41,1.28,R,8,5,wall=LIME[3])
    for a in (99,138): beam(c,a,47,4,15,True)
    c.rect(82,60,77,1,OUT); beam(c,80,61,81,6)
    for x in (82,154): beam(c,x,67,5,gy-4-67,True)
    twin(c,88,82,19,lit=True); twin(c,137,82,19,lit=True); door2(c,106,84,29,gy-84-3); bench(c,88,gy-15,17); bench(c,136,gy-15,17)
    c.rect(80,gy-4,81,5,S[3]); c.rect(80,gy-4,81,1,S[5]); c.rect(80,gy-1,81,2,S[1])
    m=c.ell(106,30,134,58); c.fill(c.ell(105,29,135,59),OUT); c.fill(m,T[3]); c.fill(m&~c.ell(108,32,135,59),T[5]); c.fill(m&~c.ell(105,29,132,56),T[1]); c.fill(c.ell(109,33,131,55),T[0]); c.fill(c.ell(110,34,130,54),NIGHT[1]); mug(c,114,37)
    lamp(c,90,67); lamp(c,146,67)
    for k in range(6):                                   # 등 사이에 늘어뜨린 삼각 깃발
        a=100+k*7; y=69+(0,1,2,2,1,0)[k]; f,g=(('#c9404a','#ef7a78'),('#e2a93c','#ffdf8a'),('#e9e2d4','#ffffff'))[k%3]
        for j in range(5): c.rect(a-1+j//2+(j%2),y+j,8-2*(j//2)-2*(j%2),1,OUT) if j<4 else c.rect(a+2,y+j,1,1,OUT)
        for j,w in enumerate((5,5,3,1)): c.rect(a+(5-w)//2,y+j,w,1,f); c.px(a+(5-w)//2,y+j,g)
        c.rect(a-1,y-1,7,1,HONEY[5])
    # 부엌 창과 술통
    a=c.ell(202,84,222,104); a[95:106,202:223]=True; a[106:]=False; c.fill(a,S[5]); b=c.ell(203,85,221,103); b[94:105,203:222]=True; b[105:]=False; c.fill(b,S[3]); g=c.ell(205,87,219,101); g[94:104,205:220]=True; g[104:]=False; c.fill(g,T[0]); g=c.ell(206,88,218,100); g[94:103,206:219]=True; g[103:]=False; c.fill(g,GLOW[2]); c.fill(g&(Y<91),GLOW[1])
    for q in ((208,93),(214,93),(208,99),(214,99)): c.rect(q[0],q[1],2,2,GLOW[4]); c.px(q[0]+2,q[1]-1,GLOW[3]); c.px(q[0]-1,q[1]+2,GLOW[3])
    c.rect(212,88,1,15,T[2]); c.rect(206,96,13,1,T[2]); c.rect(200,103,25,3,S[4]); c.rect(200,103,25,1,S[5]); c.rect(200,105,25,1,S[1])
    for x,y in ((206,gy-32),(199,gy-17),(213,gy-17),(6,gy-17)): barrel(c,x,y,13,17)
    c.outline(pad=0); return c
def check(n,c):
    """테두리가 끊긴 자리, 반투명, 띠의 규칙을 센다"""
    a=c.a; m=np.pad(a[...,3]>0,1); q=(m[:-2,1:-1]&m[2:,1:-1]&m[1:-1,:-2]&m[1:-1,2:]); e=(a[...,3]>0)&~q; bad=e&~(a[...,:3]==np.array(rgb(OUT)[:3])).all(-1)
    ys,xs=np.where(bad); print(n,(c.w,c.h),'테두리 빠진 칸',len(ys),sorted(set(zip(xs.tolist(),ys.tolist())))[:6],'색',len(np.unique(a[a[...,3]>0],axis=0)))
def widen(c,tiles,w):
    """게임이 건물을 넓히는 방식 그대로 (눈으로 볼 때만)"""
    ex=(w-tiles)*32; h=ex//2; L,Q=round(c.w*.22),round(c.w*.78); o=C(c.w+ex,c.h)
    for X in range(o.w):
        s=X if X<L else L-24+(X-L)%24 if X<L+h else X-h if X<Q+h else Q-24+(X-Q-h)%24 if X<Q+ex else X-ex
        o.a[:,X]=c.a[:,s]; o.t[:,X]=c.t[:,s]
    return o
ALL={'house_a':(house_a,4),'house_b':(house_b,4),'inn':(inn,4),'tavern':(tavern,7)}
if __name__=='__main__':
    out=sys.argv[1]; meta={}
    for n,(f,t) in ALL.items():
        c=f(); check(n,c); assert c.w==t*32+16,(n,c.w); c.save_tex(f'{out}/tex/bld/kind/{n}.png'); meta[n]={'w':c.w,'h':c.h,'tiles':t,'tones':7,'crisp':True}
        if len(sys.argv)>2:
            c.save(f'{sys.argv[2]}/{n}.png',5,'#9b9540')
            if t==4: a,b=widen(c,t,6),widen(c,t,8); o=C(b.w,a.h*2+6); o.paste(a,0,0); o.paste(b,0,a.h+6); o.save(f'{sys.argv[2]}/{n}_wide.png',3,'#9b9540')
    json.dump(meta,open(f'{out}/tex/bld/kind/kinds.json','w'),indent=1)
