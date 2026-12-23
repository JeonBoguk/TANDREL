"""건물 짓는 조각: 기와 비탈, 앞박공, 회벽, 널벽, 통나무벽, 창, 문, 굴뚝. 모든 건물이 이 조각을 함께 쓴다.
시점은 정면(지붕 윗면과 앞벽만 보인다, 옆면 없음). 빛은 왼쪽 위."""
from pix import *
S,T,I=STONE,TIMB,IRON
def shingles(c,m,R,y0,ch=6,sw=8,shade=0,slope=0.0,x0=0,seed=7):
    """기와 비탈(색 번호). m 안에서 줄 높이 ch, 기와 너비 sw(24를 나누는 수: 4 · 6 · 8 · 12). shade=1이면 그늘진 면.
    slope: 줄이 기우는 정도(앞박공 옆 비탈). 기와마다 아래 모서리가 둥글고 밑에 짙은 틈"""
    Y,X=np.where(m); rng=np.random.RandomState(seed); n3=max(1,24//sw); tint=rng.choice([0,1,-1],p=[.84,.07,.09],size=(400,n3))
    for y,x in zip(Y,X):
        v=y-y0-int(round(slope*(x-x0))); r=v//ch; j=v%ch; u=(x-x0)+(sw//2 if r%2 else 0); k=u//sw; i=u%sw
        q=tint[(r*37)%400,k%n3]                      # 색이 다른 기와도 24칸마다 되풀이
        t=5 if q>0 else 2 if q<0 else 3
        if j==ch-1: t=0 if i in(0,) else 1
        elif i==0: t=1
        elif j==ch-2 and i in (1,sw-1): t=1          # 둥근 모서리
        elif j==0: t=5 if q<=0 else 6
        elif i==1 and j<ch-2 and q>=0: t=5
        elif j==ch-2 or i==sw-1: t=max(1,t-1)
        c.tpx(x,y,max(0,t-shade) if t>1 else t,R)
def lime(c,x,y,w,h,R=LIME,seed=3,shade=0):
    """회벽: 넓은 바탕 + 흙손 자국 몇 줄 + 처마 밑 그늘"""
    rng=np.random.RandomState(seed); b=3-shade
    c.rect(x,y,w,h,R[b])
    for _ in range(max(1,w*h//260)):
        a,l=rng.randint(x+1,max(x+2,x+w-7)),rng.randint(4,8); z=rng.randint(y+4,max(y+5,y+h-2)); l=min(l,x+w-1-a)
        c.rect(a,z,l,1,R[b-1]); c.rect(a+1,z+1,max(1,l-3),1,R[b-1]) if z+1<y+h else None
    c.rect(x,y,w,2,R[b-1]); c.rect(x,y,w,1,R[max(0,b-2)])
def planks(c,x,y,w,h,ph=6,R=TIMB,shade=0,vert=False):
    """널벽: 가로(또는 세로) 널. 널마다 위 밝은 모 · 아래 틈"""
    n=(w if vert else h)
    for k in range(n):
        j=k%ph; t=(1 if j==ph-1 else 4 if j==0 else 3)-(shade if j!=ph-1 else 0)
        c.rect(x+k,y,1,h,R[t]) if vert else c.rect(x,y+k,w,1,R[t])
    for r in range(n//ph):
        for q in range(5+(r*11)%13,(h if vert else w)-6,24):
            if vert: c.rect(x+r*ph+2,y+q,1,5,R[2-min(1,shade)])
            else: c.rect(x+q,y+r*ph+3,7,1,R[2-min(1,shade)])
def logs(c,x,y,w,h,lh=7,shade=0,ends=()):
    """통나무벽: 둥근 통나무 줄. ends: 통나무 끝(나이테)이 보일 x 자리들"""
    R=['#3a2016','#5b3420','#7d4c2c','#99633a','#b57f4e','#cf9c66']
    for k in range(h):
        j=k%lh; t=[4,5,4,3,2,1,0][min(6,j*7//lh)]-(shade if j<lh-1 else 0); c.rect(x,y+k,w,1,R[max(0,t)])
    for r in range(h//lh):
        for q in range(4+(r*13)%17,w-8,24): c.rect(x+q,y+r*lh+3,6,1,R[1]); c.rect(x+q+9,y+r*lh+2,3,1,R[5-shade])
        for ex in ends:
            e=c.ell(ex,y+r*lh,ex+lh,y+r*lh+lh-1); c.fill(e,R[4]); c.fill(e&~c.ell(ex,y+r*lh,ex+lh-1,y+r*lh+lh-2),R[1]); c.rect(ex+2,y+r*lh+2,3,2,R[2]); c.px(ex+3,y+r*lh+3,R[0]); c.rect(ex+2,y+r*lh,3,1,R[5])
def base(c,x,y,w,h,seed=5,shade=0,widths=(12,8,12,16)):
    """돌단. 윗줄은 밝은 갓돌"""
    courses(c,x,y,x+w,y+h,[6],list(widths),seed=seed,tones=(3,4,4,3,4,2) if not shade else (2,3,3,2,3)); c.rect(x,y,w,1,S[5-shade])
def window(c,x,y,w=13,h=15,lit=False,box=False,shut=None):
    """창: 나무 틀 + 살 + 유리 + 창턱. lit이면 불 켠 창. 두 칸 유리마다 빗금 반짝임"""
    G=GLOW if lit else PANE; c.rect(x-1,y-1,w+2,h+2,T[0]); c.rect(x,y,w,h,T[3]); c.rect(x,y,w,1,T[5]); c.rect(x,y,1,h,T[4]); c.rect(x+w-1,y+1,1,h-1,T[1])
    gx,gy,gw,gh=x+2,y+2,w-4,h-4; c.rect(gx,gy,gw,gh,G[2]); c.rect(gx,gy,gw,1,G[1]); c.rect(gx,gy,1,gh,G[1])
    mx,my=x+w//2,y+h//2
    for px0,py0,pw,ph in ((gx,gy,mx-gx,my-gy),(mx+1,gy,gx+gw-mx-1,my-gy),(gx,my+1,mx-gx,gy+gh-my-1),(mx+1,my+1,gx+gw-mx-1,gy+gh-my-1)):
        for k in range(min(pw,ph)-1): c.px(px0+pw-1-k,py0+1+k,G[3])
        c.px(px0+1,py0+1,G[4])
    c.rect(mx,gy,1,gh,T[2]); c.rect(gx,my,gw,1,T[2])
    c.rect(x-2,y+h,w+4,3,T[3]); c.rect(x-2,y+h,w+4,1,T[5]); c.rect(x-2,y+h+2,w+4,1,T[1])
    if shut:                                             # 덧창 (어두움, 바탕, 밝음)
        for sx in (x-7,x+w+1): c.rect(sx,y-1,6,h+2,T[0]); c.rect(sx+(1 if sx<x else 0),y,5,h,shut[1]); c.rect(sx+(1 if sx<x else 0),y,1,h,shut[2]); [c.rect(sx+2,q,3,1,shut[0]) for q in range(y+2,y+h-1,3)]
    if box: flowerbox(c,x-3,y+h,w+6)
def flowerbox(c,x,y,w,F=(('#c9404a','#ef7a78'),('#e2a93c','#ffdf8a'),('#e9e2d4','#ffffff'))):
    c.rect(x-1,y,w+2,7,T[0]); c.rect(x,y+2,w,4,T[3]); c.rect(x,y+2,w,1,T[4]); c.rect(x,y+5,w,1,T[1])
    for i in range(w): c.rect(x+i,y-1+(i*5)%3,1,3-(i*5)%3,LEAF[1+(i*7)%3])
    for k,i in enumerate(range(1,w-1,3)): a,b=F[k%len(F)]; z=y-2+(k%2); c.rect(x+i,z,2,2,a); c.px(x+i,z,b)
def door(c,x,y,w=20,h=34,arch=False,R=TIMB):
    """널문: 문틀, 세로 널, 쇠띠 둘, 고리. 아래에 문지방 돌"""
    c.rect(x-1,y-1,w+2,h+1,T[0]); c.rect(x,y,w,h,T[3]); c.rect(x,y,w,1,T[5]); c.rect(x,y,1,h,T[4]); c.rect(x+w-1,y,1,h,T[1])
    dx,dy,dw=x+3,y+3,w-6; c.rect(dx,dy,dw,h-3,T[0])
    for k in range(dw-2): j=k%4; c.rect(dx+1+k,dy+1,1,h-4,R[1 if j==3 else 4 if j==0 else 3])
    c.rect(dx+1,dy+1,dw-2,1,R[2])
    for q in (dy+6,y+h-9): c.rect(dx+1,q,dw-2,2,I[2]); c.rect(dx+1,q,dw-2,1,I[4]); c.px(dx+3,q,I[6]); c.px(dx+dw-4,q,I[6])
    c.rect(dx+dw-5,y+h//2,2,3,'#d9a441'); c.px(dx+dw-5,y+h//2,'#ffe39a')
    c.rect(x-3,y+h-3,w+6,3,S[4]); c.rect(x-3,y+h-3,w+6,1,S[5]); c.rect(x-3,y+h-1,w+6,1,S[1])
def rose(c,cx,cy,r=8,lit=True):
    """박공의 둥근 창"""
    G=GLOW if lit else PANE; c.fill(c.ell(cx-r-1,cy-r-1,cx+r+1,cy+r+1),T[0]); c.fill(c.ell(cx-r,cy-r,cx+r,cy+r),T[3]); 
    Y,X=np.mgrid[0:c.h,0:c.w]; rim=c.ell(cx-r,cy-r,cx+r,cy+r)&~c.ell(cx-r+1,cy-r+1,cx+r,cy+r); c.fill(rim,T[5])
    g=c.ell(cx-r+3,cy-r+3,cx+r-3,cy+r-3); c.fill(g,G[2]); c.fill(g&(Y<cy-r+5),G[1]); c.fill(g&((X+Y)==(cx+cy-3))|(g&((X+Y)==(cx+cy+4))),G[3]); c.rect(cx,cy-r+3,1,2*r-5,T[2]); c.rect(cx-r+3,cy,2*r-5,1,T[2]); c.px(cx-2,cy-2,G[4])
def slab(c,p,R,w=4):
    """비스듬한 박공널: p=[(x0,y0),(x1,y1)] 를 따라 두께 w(세로). 위 모서리 밝고 아래 짙다"""
    (x0,y0),(x1,y1)=p; n=abs(x1-x0); s=1 if x1>x0 else -1
    for i in range(n+1):
        x=x0+s*i; y=int(round(y0+(y1-y0)*i/n)); left=s<0
        for k in range(w): c.px(x,y+k,R[(5 if left else 4) if k==0 else 1 if k==w-1 else (3 if left else 2)])
def gable(c,cx,top,half,eave,strip,Rf,seed=9,ch=6,sw=8):
    """앞으로 나온 박공지붕: 꼭대기 (cx,top), 처마 (cx±half,eave), 띠 너비 strip. 안쪽 벽은 비워 두고 벽 마스크를 돌려준다"""
    k=(eave-top)/half; Y,X=np.mgrid[0:c.h,0:c.w]; d=np.abs(X-cx); line=top+d*k
    out=(Y>=line)&(d<=half)&(Y<=line+strip)&(Y<=eave+strip); L=out&(X<=cx); Rr=out&(X>cx)
    for m,sh,sg in ((L,0,-1),(Rr,1,1)):
        ys,xs=np.where(m)
        for y,x in zip(ys,xs):                       # 비탈을 따라 세로로 이어지는 기와 골
            v=int(y-math.floor(top+abs(x-cx)*k)); u=abs(x-cx); j=u%sw; t=1 if j==0 else 5 if (j==1 and not sh) else 3
            if v==0: t=6 if not sh else 5
            elif v==strip//2 : t=1 if (u//sw)%2 else t
            c.tpx(x,y,max(0,t-sh) if t>1 else t,Rf)
    for m,sg in ((L,-1),(Rr,1)):                      # 본채 지붕과 떼어 놓는 짙은 선
        for x in np.unique(np.where(m)[1]): c.tpx(x,int(math.ceil(top+abs(x-cx)*k))-1,0,Rf)
    slab(c,[(cx,int(top+strip)),(cx-half,int(eave+strip))],T,4); slab(c,[(cx,int(top+strip)),(cx+half,int(eave+strip))],T,4)
    c.rect(cx-2,top-2,5,strip+5,T[3]); c.rect(cx-2,top-2,1,strip+5,T[5]); c.rect(cx+2,top-2,1,strip+5,T[1]); c.rect(cx-2,top-2,5,1,T[5])
    return (Y>line+strip+3)&(d<half-4)
def chimney(c,x,y,w,h,brick=False):
    R=['#3a1e1c','#5e2e28','#844236','#a05444','#b86a56','#cc8470'] if brick else S
    courses(c,x,y+4,x+w,y+h,[5],[7,6,9],R,seed=x,tones=(3,3,2,4)); c.rect(x-2,y,w+4,5,R[1]); c.rect(x-1,y+1,w+2,3,R[4]); c.rect(x-1,y+1,w+2,1,R[5]); c.rect(x+2,y,w-4,2,'#1d1418'); c.rect(x-1,y+h,w+2,2,I[2]); c.rect(x-1,y+h,w+2,1,I[4])      # 지붕과 만나는 자리의 함석
def sign(c,x,y,w,h):
    """벽에서 늘어뜨린 간판 판: 쇠 걸이 + 나무판. 안에 그림은 부르는 쪽이 그린다"""
    c.rect(x-3,y,w+6,2,I[1]); c.rect(x-3,y,w+6,1,I[4]); c.rect(x+2,y+2,1,3,I[3]); c.rect(x+w-3,y+2,1,3,I[3])
    c.rect(x-1,y+4,w+2,h+2,T[0]); c.rect(x,y+5,w,h,T[3]); c.rect(x,y+5,w,1,T[5]); c.rect(x,y+5,1,h,T[4]); c.rect(x+w-1,y+5,1,h,T[1]); c.rect(x,y+4+h,w,1,T[1]); c.rect(x+2,y+7,w-4,h-4,'#efe0bc')
def eave_shadow(c,x,y,w,n=2,k=.72):
    """처마 그늘: 이미 칠한 벽을 두 줄 어둡게"""
    q=np.s_[y:y+n,max(0,x):x+w]; c.a[q][...,:3]=(c.a[q][...,:3]*k).astype(np.uint8)
