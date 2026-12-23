"""작물: 다섯 가지 × 네 단계(싹 · 자람 · 여묾 · 다 자람) + 시든 포기. 한 칸(32) 안에 들어와야 사이로 흙과 사람이 보인다"""
from pix import *
S,T,I=STONE,TIMB,IRON
G=LEAF; W5=['#6a431a','#9a6b26','#c8952f','#e6bb4c','#f7e08c','#fff4c4']      # 익은 이삭
YG=['#33481f','#56702c','#7f963a','#a9b552','#ccd07c','#e8e6a6']                # 덜 익은 이삭
def XY(c): return np.meshgrid(np.arange(c.w),np.arange(c.h))
def rim(c,m,col=OUT):
    """m 둘레의 이미 칠한 칸만 짙게: 뒤 덩어리와 떼어 놓는다"""
    e=np.zeros_like(m); e[1:]|=m[:-1]; e[:-1]|=m[1:]; e[:,1:]|=m[:,:-1]; e[:,:-1]|=m[:,1:]; c.fill(e&~m&c.opaque(),col)
def mound(c,x0,x1,y,h=2):
    """밑동의 흙 북"""
    for x in range(x0,x1+1):
        k=1+int(round(h*math.sin(math.pi*(x-x0)/(x1-x0))))
        for j in range(k): c.px(x,y-j,SOIL[2] if j==k-1 else SOIL[1])
    for x in range(x0+3,x1-3,6): c.rect(x,y-1,3,1,SOIL[3])
def ball(c,x,y,w,h,R,seed=0):
    """둥근 열매 · 알뿌리: 왼위 밝고 오른아래 어둡다. R 네 단계"""
    m=c.ell(x,y,x+w-1,y+h-1); rim(c,m); X,Y=XY(c); c.fill(m,R[2]); d=(X-x)/w+(Y-y)/h
    c.fill(m&(d>1.36),R[1]); c.fill(m&(d<.72),R[3]); return m
def sprout(kind):
    """싹: 떡잎 둘(밀은 뾰족한 잎 셋), 씨앗마다 빛깔이 조금 다르다"""
    c=C(18,12); mound(c,4,13,11,1)
    if kind=='wheat':
        for p in ([(8,10),(6,6),(4,4)],[(9,10),(9,5),(9,1)],[(10,10),(12,6),(14,4)]): leaf(c,p,2,G,False)
    else:
        w={'potato':3.6,'pumpkin':4.6,'strawberry':3.4,'turnip':3.8}[kind]; c.rect(8,6,2,5,G[3] if kind!='turnip' else '#b8779e')
        leaf(c,[(8,7),(5,5),(2,5)],w); leaf(c,[(9,7),(12,5),(15,5)],w)
        if kind=='potato': leaf(c,[(9,7),(9,4),(9,1)],3.2)
    return c.outline()
def ear(c,x,y,lean,h,R):
    """이삭: 낟알이 양쪽으로 어긋나고, 끝에 까끄라기 둘"""
    off=lambda j:int(round(lean*(1-j/h)**1.6*3)); d=-1 if lean<0 else 1
    for j in range(h):
        for i in ((-3,3) if 1<j<h-1 else (-2,2)):
            X,Y=x+off(j)+i,y+j
            if 0<=X<c.w and c.a[Y,X,3]: c.px(X,Y,R[0])
    q=x+off(0); c.pts([(q,y-1),(q,y-2),(q+d,y-3)],R[4]); c.px(q+d,y-1,R[3])
    for j in range(h):
        q=x+off(j)
        if j==0: c.px(q,y,R[5]); continue
        if j==h-1: c.px(q,y+j,R[1]); continue
        c.px(q,y+j,R[2])
        if j%3==1: c.rect(q-2,y+j,2,1,R[5]); c.rect(q+1,y+j,2,1,R[3])
        if j%3==2: c.rect(q-2,y+j,2,1,R[4]); c.rect(q+1,y+j,2,1,R[2])
        if j%3==0: c.px(q-1,y+j,R[3]); c.px(q+1,y+j,R[1])
    c.rect(x,y+h,1,5,R[3])
def wheat(st):
    if st==1:
        c=C(24,20); mound(c,5,18,19,1)
        for p in ([(9,18),(6,12),(2,9)],[(14,18),(17,12),(21,9)],[(10,18),(8,9),(6,3)],[(13,18),(15,9),(17,3)],[(11,18),(11,9),(12,1)]): leaf(c,p,2.6,G,True)
        return c.outline()
    R=W5 if st==3 else YG; H=31 if st==3 else 27; c=C(28,H+1); b=H; top=2 if st==3 else 0
    c.poly([(5,b),(22,b),(23,b-13),(4,b-13)],R[0])
    for x,k in zip(range(5,23),[1,3,0,2,3,1,0,3,2,0,1,3,0,2,3,0,1,2]):
        if k: c.rect(x,b-14+(x*5)%4,1,15-(x*5)%4,R[k])
    LR=['#6a431a','#8a7a2c','#b5a03c','#d2c05c','#ecdf8e','#fff4c4'] if st==3 else G
    for p in ([(8,b),(3,b-5),(1,b-3)],[(20,b),(24,b-6),(27,b-4)]): leaf(c,p,2.6,LR,False)
    L=((9,4,-.35),(18,5,.35),(13,3,.1),(5,8,-.6),(23,9,.6),(11,12,-.2),(17,13,.25)) if st==3 else ((9,5,-.3),(18,6,.3),(13,4,.1),(5,9,-.5),(23,10,.5))
    for x,y,l in L: ear(c,x,y,l,11 if st==3 else 9,R)
    return c.outline()
def turnip(st):
    V=['#4a1f45','#7b3570','#a9568f','#cf8fb4','#ecc4d6']; ST='#b8779e'
    def lf(p,w,t=2):
        q=[(p[0][0]+(p[1][0]-p[0][0])*.35,p[0][1]+(p[1][1]-p[0][1])*.35)]+p[1:]; leaf(c,q,w,G,True,t); c.line(p[0][0],p[0][1],int(q[0][0]),int(q[0][1]),ST)
    if st==1:
        c=C(22,17); mound(c,5,16,16,1)
        for p,w in (([(10,15),(5,10),(2,8)],4.2),([(12,15),(16,10),(20,8)],4.2),([(11,15),(8,7),(6,3)],4.2),([(11,15),(13,7),(15,2)],4.4)): lf(p,w)
        return c.outline()
    big=st==3; c=C(30,28 if big else 23); b=c.h-1; cx=15; y=b-11 if big else b-6
    lf([(14,y+2),(9,y-6),(6,y-11 if big else y-9)],5,1); lf([(16,y+2),(21,y-6),(24,y-11 if big else y-9)],5,1); lf([(15,y+2),(15,y-8),(16,max(2,y-14))],5.4,2)
    r=9 if big else 5; X,Y=XY(c); m=c.ell(cx-r,y,cx+r-1,y+int(r*1.7)); m[b-1:]=False; rim(c,m)
    c.fill(m,V[1]); c.fill(m&(X<cx+4),V[2]); c.fill(m&(X>cx-r+1)&(X<cx-1)&(Y>y+1)&(Y<y+5),V[3]); c.rect(cx-r+4,y+2,3,1,V[4]); c.fill(m&(X>cx+r-3),V[0])
    if big:
        e=y+7+np.array([0,1,1,0,1,1,0,0])[X%8]; w=m&(Y>=e); c.fill(w,'#e6dcc6'); c.fill(w&(X<cx-2),'#fbf5e4'); c.fill(w&(X>cx+4),'#b9a893')
    lf([(13,y+1),(7,y-2),(3,y+1),(2,y+4)],4.6,2); lf([(16,y+1),(22,y-2),(26,y+1),(27,y+4)],4.6,2); lf([(15,y+2),(11,y-3),(10,y-8)],4.4,2); lf([(16,y+2),(19,y-3),(20,y-7)],4.4,2)
    c.rect(13,y,4,2,ST); mound(c,4,25,b,2); return c.outline()
def lobed(c,x,y,r,R=G,flip=1):
    """둥근 갈래잎(호박 · 딸기): 세 갈래 + 잎맥"""
    m=np.zeros((c.h,c.w),bool)
    for i,(a,b) in enumerate([(-r*.75*flip,0),(0,-r*.55),(r*.75*flip,.12*r),(0,r*.35)]): q=r*(.62 if i<3 else .7); m|=c.ell(x+a-q,y+b-q*.82,x+a+q,y+b+q*.82)
    rim(c,m); X,Y=XY(c); c.fill(m,R[2]); c.fill(m&((X-x)*.6+(Y-y)<-r*.28),R[3]); c.fill(m&((X-x)*.6+(Y-y)>r*.62),R[1])
    for a,b in ((-r*.95*flip,-r*.1),(0,-r*.8),(r*.95*flip,r*.05)): c.line(x,int(y+r*.3),int(round(x+a)),int(round(y+b)),R[4])
def gourd(c,x,y,w,h,O):
    """골 진 호박: 뒤 골 둘, 옆 골 둘, 가운데 골"""
    X,Y=XY(c)
    for f0,f1,k in ((0,.42,0),(.58,1,0),(.12,.55,1),(.45,.88,1),(.29,.71,2)):
        x0,x1=x+int(round(w*f0)),x+int(round(w*f1)); m=c.ell(x0,y+(1 if k==0 else 0),x1,y+h-(1 if k==0 else 0)); rim(c,m,O[0] if k else OUT); q=x1-x0
        c.fill(m,O[2]); c.fill(m&(X<x0+q*.42)&(Y<y+h*.72),O[3]); c.fill(m&(X>x1-q*.24),O[1]); c.fill(m&(Y>y+h*.84),O[1])
        if f0<.4: c.fill(m&(X>x0+q*.16)&(X<x0+q*.36)&(Y>y+h*.16)&(Y<y+h*.45),O[4])
def pumpkin(st):
    O=['#5e2412','#a1431a','#d66a1f','#f0922f','#ffbe5a','#ffe39a']; g=['#24401f','#3f6a2c','#5f8f3a','#86b04c','#b0cc6c','#d8e49a']
    if st==1:
        c=C(26,17); mound(c,6,19,16,1); lobed(c,8,10,5); lobed(c,18,10,5,flip=-1); lobed(c,13,6,5); return c.outline()
    c=C(32,26); b=25; mound(c,3,28,b,1)
    if st==2:
        c=C(32,22); b=21; mound(c,4,27,b,1); lobed(c,7,9,5.2); lobed(c,24,9,5.2,flip=-1); gourd(c,10,10,12,9,g); c.rect(15,7,2,4,'#7f9a42')
        for x,y in ((23,14),):                                    # 노란 꽃
            m=c.ell(x-3,y-3,x+3,y+3); rim(c,m); c.fill(m,O[3]); c.fill(m&(XY(c)[1]<y),O[4]); c.rect(x-1,y-1,2,2,O[1])
        lobed(c,7,17,4,flip=1); return c.outline()
    lobed(c,6,11,4.6); gourd(c,4,8,23,16,O); X,Y=XY(c); c.fill(c.ell(11,7,20,10),O[1])
    c.rect(14,3,4,7,'#5f7a35'); c.rect(14,3,1,7,'#a3b85a'); c.rect(17,4,1,6,'#3a4f28'); c.rect(15,1,4,3,'#7f9a42'); c.rect(15,1,4,1,'#b9c86c')
    lobed(c,24,8,4.8,flip=-1); lobed(c,6,20,3.8); return c.outline()
def bush(c,L,w,l=3.2,back=None):
    if back is not None: c.fill(back,G[0])
    for x,y,ang,t in L: a=math.radians(ang); dx,dy=math.cos(a),math.sin(a); leaf(c,[(x-dx*l,y-dy*l),(x,y),(x+dx*l,y+dy*l)],w,G,True,t)
def blossom(c,x,y,col='#fbf6ea',sh='#cfc4d8',eye='#f0b83c'):
    m=c.ell(x-2,y-2,x+3,y+3); c.fill(m&c.opaque(),G[0]); c.rect(x-1,y,4,2,col); c.rect(x,y-1,2,4,col); c.px(x+2,y+1,sh); c.px(x+1,y+2,sh); c.rect(x,y,2,2,eye)
def potato(st):
    """감자: 갸름한 겹잎이 층층이. 다 자라면 밑동에 알이 드러난다"""
    B=['#5b3a1c','#94652f','#c1914b','#dfb873']
    if st==1:
        c=C(22,17); mound(c,5,16,16,1)
        for p,w in (([(10,14),(6,10),(2,10)],5),([(12,14),(16,10),(20,10)],5),([(11,14),(11,8),(11,2)],5.4)): leaf(c,p,w,G,True,2)
        return c.outline()
    c=C(28,26 if st==3 else 22); b=c.h-1; y=b-3 if st==2 else b-7
    c.fill(c.ell(7,y-11,20,y+1),G[0])
    back=[([(13,y-6),(8,y-11),(5,y-15)],5),([(15,y-6),(20,y-11),(23,y-15)],5)]; mid=[([(12,y-3),(7,y-6),(1,y-7)],5.4),([(16,y-3),(21,y-6),(27,y-7)],5.4),([(14,y-7),(14,y-12),(14,y-17)],5.8)]
    front=[([(12,y),(7,y-1),(2,y+2)],5.2),([(16,y),(21,y-1),(26,y+2)],5.2),([(14,y+1),(11,y-4),(9,y-8)],5),([(14,y+1),(17,y-4),(19,y-8)],5)]
    for L,t in ((back,1),(mid,2),(front,2)):
        for p,w in L: leaf(c,[(min(26,max(1,q[0])),max(1,q[1])) for q in p],w,G,True,t)
    if st==2:
        for x,q in ((8,5),(19,5),(14,11)): blossom(c,x,q)
        mound(c,4,23,b,1); return c.outline()
    mound(c,2,25,b,1)
    for x,q,w,h in ((3,19,8,6),(17,19,8,6),(9,19,10,6)): ball(c,x,q,w,h,B); c.px(x+w-3,q+3,B[0]); c.px(x+3,q+4,B[1])
    return c.outline()
def strawberry(st):
    R=['#5a121e','#a3202f','#d83a42','#f27068']
    if st==1:
        c=C(24,15); mound(c,6,17,14,1); lobed(c,6,8,4.2); lobed(c,18,8,4.2,flip=-1); lobed(c,12,6,4.6); return c.outline()
    c=C(30,21); b=20; mound(c,4,25,b,1)
    for x,y,r in ((6,9,4.4),(24,9,4.4),(11,5,4.4),(19,5,4.4),(5,14,4),(25,14,4),(15,9,5)): lobed(c,x,y,r,flip=1 if x<15 else -1)
    if st==2:
        for x,y in ((9,12),(18,12),(14,3),(22,8)): blossom(c,x,y,'#fffaf0','#d9d2c4','#f0b83c')
        return c.outline()
    def berry(x,y):
        m=c.mask([(x,y),(x+5,y),(x+6,y+2),(x+4,y+6),(x+2,y+6),(x,y+3)]); rim(c,m); X,Y=XY(c); c.fill(m,R[2]); c.fill(m&(X-x+Y-y>6),R[1]); c.rect(x+1,y+1,2,2,R[3])
        c.pts([(x+3,y+3),(x+4,y+1),(x+2,y+5)],'#ffd98a'); c.rect(x,y-1,6,1,G[3]); c.px(x+2,y-2,G[2]); c.px(x+1,y,G[2]); c.px(x+4,y,G[2])
    for x,y in ((3,13),(12,13),(21,13),(8,7),(18,7)): berry(x,y)
    return c.outline()
def dead():
    D=['#3a281c','#5a402c','#7d5d3e','#9c7a52','#b8986c','#cdb48c']; c=C(24,16); mound(c,5,18,15,1)
    for p,w in (([(11,14),(7,7),(3,9),(2,12)],3.6),([(12,14),(16,7),(20,9),(21,12)],3.6),([(11,14),(10,6),(6,3)],3.2),([(12,14),(13,6),(17,3)],3.2)): leaf(c,p,w,D,True)
    return c.outline()
def barrow():
    """손수레: 옆에서 본 모습. 앞바퀴 하나, 널 짐칸, 손잡이, 받침다리"""
    c=C(52,32)
    for x,y,k in ((14,5,0),(21,3,1),(28,4,0),(35,6,1),(18,8,1),(26,8,0),(32,9,0)):                  # 실린 순무와 감자
        R=(['#7b3570','#a9568f','#cf8fb4'] if k else ['#94652f','#c1914b','#dfb873'])
        c.fill(c.ell(x-1,y-1,x+8,y+7),OUT); c.fill(c.ell(x,y,x+7,y+6),R[1]); c.rect(x+2,y+1,3,2,R[2]); c.rect(x+2,y+6,4,1,R[0]); c.rect(x+7,y+2,1,3,R[0])
        if k: c.rect(x+3,y-3,1,3,G[3]); c.rect(x+1,y-4,2,2,G[2]); c.rect(x+4,y-4,2,2,G[4])
    # 짐칸
    tray=[(8,11),(42,11),(38,22),(14,22)]; m=c.mask(tray); c.fill(m,T[3])
    for y,k in ((11,5),(12,4),(14,2),(15,1),(16,4),(18,2),(19,1),(20,4),(22,1)): c.fill(m&(np.arange(c.h)[:,None]==y),T[k])
    for x in (15,34): c.rect(x,11,3,11,T[2]); c.rect(x,11,1,11,T[4]); c.rect(x+2,11,1,11,T[1]); c.px(x+1,13,I[5]); c.px(x+1,19,I[5])
    # 끌채와 다리
    for x in range(12,51):
        y=int(round(24-(x-12)*0.18)); c.px(x,y-1,T[4]); c.px(x,y,T[3]); c.px(x,y+1,T[1])
    c.rect(46,15,5,3,'#4a4243'); c.rect(46,15,5,1,'#7c6f60')
    c.rect(35,21,3,9,T[2]); c.rect(35,21,1,9,T[4]); c.rect(37,21,1,9,T[1]); c.rect(34,29,5,1,T[1])
    # 바퀴
    e=c.ell(3,17,17,31); c.fill(c.ell(2,16,18,32),OUT); c.fill(e,T[2]); c.fill(e&~c.ell(4,18,17,31),T[4]); c.fill(e&~c.ell(3,17,16,30),T[1]); 
    h=c.ell(6,20,14,28); c.fill(h,OUT)
    c.rect(9,19,2,11,T[3]); c.rect(9,19,1,11,T[4]); c.rect(5,23,11,2,T[3]); c.rect(5,23,11,1,T[4]); c.fill(c.ell(8,22,12,26),I[2]); c.rect(9,23,2,1,I[5]); c.px(9,24,I[4])
    return c.outline()
KINDS={'wheat':wheat,'turnip':turnip,'pumpkin':pumpkin,'potato':potato,'strawberry':strawberry}
if __name__=='__main__':
    import sys,json
    out=sys.argv[1]; L={'dead':dead()}
    for n,f in KINDS.items():
        L[n+'_0']=sprout(n)
        for s in (1,2,3): L[f'{n}_{s}']=f(s)
    for n,c in L.items(): c.save_tex(f'{out}/tex/crop/{n}.png')
    json.dump({n:{'w':c.w,'h':c.h} for n,c in L.items()},open(f'{out}/tex/crop/crop.json','w'),indent=1)
    if len(sys.argv)>2:
        Z=C(4*34+4,5*38); Z.a[:]=rgb('#6f4a33')
        for r,n in enumerate(KINDS):
            for s in range(4): o=L[f'{n}_{s}']; Z.paste(o,2+s*34+(32-o.w)//2,(r+1)*38-2-o.h)
        o=L['dead']; Z.save(sys.argv[2],6)
    print({n:(c.w,c.h) for n,c in L.items()})
