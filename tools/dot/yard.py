"""울타리와 집 곁 살림살이 (docs/PIXEL_RULES.md). 시점은 정면: 윗면은 밝은 띠, 그 아래 앞면. 빛은 왼쪽 위.
  python tools/dot/yard.py                 → tools/dot/out_yard/tex/{obj,decor}/*.png 과 json
  python tools/dot/yard.py --sheet <폴더>   → 확대한 모음 그림(obj.png · decor.png · pen.png)도 함께"""
import sys,os,json
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from pix import *
S,T,I,F,G=STONE,TIMB,IRON,FIRE,LEAF
CLAY=['#5e2e28','#844236','#a05444','#b86a56','#cc8470']                    # 질그릇 (kit.chimney의 벽돌색)
HAY=['#6a431a','#9a6b26','#c8952f','#e6bb4c','#f7e08c']                     # 짚 (crop.wheat)
SACK=['#5d4530','#8a6a48','#b08d62','#cfb083','#e6d0a6']                    # 자루 삼베
CLOTH=['#6b5a48','#9a8468','#c4ae88','#dccba6','#f0e4c6']                   # 천막 천
WATER=['#2f5a6b','#4b8194','#8fc0c4','#dcefe6']
PUMP=['#5e2412','#a1431a','#d66a1f','#f0922f','#ffbe5a','#ffe39a']          # crop.pumpkin
BUSH=['#22351f','#3a552c','#557434','#74903f','#9cb254']                    # 덤불 (LEAF4 여름과 나란히)
BRASS=['#8a5f26','#c79a3e','#ecc968']
RED,GOLD,WHITE,VIO=('#7e2a34','#c9404a','#ef7a78'),('#a8702a','#e2a93c','#ffdf8a'),('#b9ab9c','#e9e2d4','#fffaf0'),('#4f3f7e','#7c69b4','#b3a2dc')
XS=lambda c: np.mgrid[0:c.h,0:c.w][1]
YS=lambda c: np.mgrid[0:c.h,0:c.w][0]
def grid(c,x,y,rows,P):
    """글자 한 자 = 한 칸"""
    for j,r in enumerate(rows):
        for i,ch in enumerate(r):
            if ch in P: c.px(x+i,y+j,P[ch])
def cols(c,m,x0,ks,R):
    """마스크 안을 세로 줄 색으로 (왼쪽부터 ks)"""
    for i,k in enumerate(ks): c.fill(m&(XS(c)==x0+i),R[int(k)])
def ring(m):
    e=np.zeros_like(m); e[1:]|=m[:-1]; e[:-1]|=m[1:]; e[:,1:]|=m[:,:-1]; e[:,:-1]|=m[:,1:]; return e&~m
def over(c,m,col=OUT):
    """앞에 놓을 덩어리 m의 둘레를 이미 그린 그림 위에서만 짙게 가른다"""
    c.fill(ring(m)&c.opaque(),col)
# ------------------------------------------------------------------ 울타리
def post(c,x,y,h):
    """말뚝(안쪽 6칸): 윗면 두 줄, 앞면은 왼쪽이 밝고 오른쪽이 어둡다. 땅에 닿는 끝은 짙다"""
    cols(c,(XS(c)>=x)&(XS(c)<x+6)&(YS(c)>=y+2)&(YS(c)<y+h),x,'433321',T)
    c.rect(x+1,y,4,1,T[5]); c.rect(x,y+1,6,1,T[5]); c.px(x+5,y+1,T[4]); c.rect(x,y+2,6,1,T[2]); c.px(x+5,y+2,T[1])
    c.rect(x+2,y+5,1,5,T[2]); c.rect(x+3,y+13,1,6,T[2]); c.px(x+1,y+17,T[4])
    c.rect(x,y+h-3,6,1,T[2]); c.rect(x,y+h-2,6,2,T[1])
def fence_post():
    c=C(6,26); post(c,0,0,26); return c.outline()
RH=22                                                                       # 가로대 그림 높이: 윗선이 땅에서 22칸
def rails(side):
    """가로대 반 칸(16). 이웃 칸의 반과 이어지고 안쪽 끝은 말뚝 뒤로 들어간다(끝 두 칸은 비운다: 모서리 틈으로 비치지 않게)"""
    c=C(16,RH); l=side=='l'
    for k,y in enumerate((0,9)):
        c.rect(0,y,16,6,OUT)
        for j,t in enumerate((5,4,3,2)): c.rect(0,y+1+j,16,1,T[t])
        if l: c.rect(1+k*5,y+3,6,1,T[2])                                     # 결
        else: c.rect(9-k*2,y+3,5,1,T[2]); c.rect(4,y+1,2,4,T[2]); c.rect(4,y+1,2,1,T[3])     # 말뚝이 드리운 그늘
    c.a[:,(14 if l else 0):(16 if l else 2)]=0
    return c
FV=50
def fence_v():
    """남북으로 이어지는 칸: 넓은 말뚝 머리 + 앞(남쪽) 말뚝까지 뻗은 가로대 두 줄. 두 줄 사이로 땅이 보인다.
    가로대가 말뚝 앞으로 나오므로 머리만 보인다. 남쪽이 이어지면 fence_post 대신 이 그림 하나를 그린다"""
    c=C(10,FV); end=34                                                       # 앞 말뚝 머리 바로 밑에서 끝난다
    for x,a,b in ((0,5,4),(6,4,3)):
        c.rect(x,12,4,end-12,OUT); c.rect(x+1,12,1,end-12,T[a]); c.rect(x+2,12,1,end-12,T[b]); c.rect(x+1,16,2,2,T[2]); c.rect(x+1,16,2,1,T[1])
        c.rect(x+1,(22,26)[x>0],1,4,T[a-1])
    h=C(8,14)
    for i,k in enumerate((4,3,3,3,3,2,2,1)): h.rect(i,2,1,12,T[k])
    h.rect(1,0,6,1,T[5]); h.rect(0,1,8,1,T[5]); h.px(7,1,T[4]); h.rect(0,2,8,1,T[2]); h.px(7,2,T[1]); h.rect(3,5,1,5,T[2]); h.rect(5,8,1,4,T[1]); h.px(1,9,T[4]); h.outline(); c.paste(h,0,0)
    return c
def gate_posts(c):
    """문설주 둘 (안쪽 4칸). 옆 울타리 가로대가 바깥 테두리에 닿는다"""
    for x in (0,26):
        cols(c,(XS(c)>=x)&(XS(c)<x+4),x,'4321',T); c.rect(x,0,4,2,T[5]); c.rect(x,2,4,1,T[2]); c.rect(x+1,5,1,5,T[2]); c.rect(x+2,13,1,5,T[2]); c.rect(x,23,4,1,T[2]); c.rect(x,24,4,2,T[1])
def gate_shut():
    c=C(30,26); gate_posts(c); c.rect(4,4,1,19,OUT); c.rect(25,4,1,19,OUT)
    for k in range(5): x=5+k*4; cols(c,(XS(c)>=x)&(XS(c)<x+4)&(YS(c)>=3)&(YS(c)<23),x,'4331' if k<4 else '4332',T); c.rect(x,3,3,1,T[5]); c.px(x+3,3,OUT) if k<4 else None
    for y in (6,15):                                                        # 띠장: 옆 가로대와 같은 높이
        for j,t in enumerate((5,4,3,1)): c.rect(5,y+j,20,1,T[t])
    for y in (7,16): c.rect(3,y,7,2,I[2]); c.rect(3,y,7,1,I[4]); c.px(8,y,I[6])        # 돌쩌귀
    c.rect(21,11,7,2,I[2]); c.rect(21,11,7,1,I[5]); c.rect(21,13,7,1,T[1])  # 빗장
    return c.outline()
def gate_open():
    """문짝을 왼쪽 문설주에 붙여 젖혔다. 널 폭이 줄어 보인다"""
    c=C(30,26); gate_posts(c); c.rect(4,4,1,19,OUT)
    for k in range(4): x=5+k*2; c.rect(x,3,1,20,T[3]); c.rect(x+1,3,1,20,T[1]); c.rect(x,3,2,1,T[4])
    for y in (6,15):
        for j,t in enumerate((4,3,2,1)): c.rect(5,y+j,8,1,T[t])
    c.rect(12,3,1,20,T[5]); c.rect(12,22,1,1,T[3])
    for y in (7,16): c.rect(3,y,4,2,I[2]); c.rect(3,y,4,1,I[4])
    c.rect(26,11,2,2,I[2]); c.rect(26,11,2,1,I[5])
    return c.outline()
# ------------------------------------------------------------------ 들판의 물건
def sign():
    """밭 푯말: 말뚝 하나에 널판 두 장, 가운데 밀 이삭을 새겼다"""
    c=C(28,33); post(c,11,0,33); c.rect(10,3,8,18,OUT)
    c.rect(1,3,26,17,T[3])
    for y,h in ((3,8),(11,9)): c.rect(1,y,26,1,T[5]); c.rect(1,y+1,1,h-2,T[4]); c.rect(1,y+h-1,26,1,T[1]); c.rect(26,y+1,1,h-1,T[1])
    for x,y,l in ((4,7,4),(20,8,4),(3,15,4),(21,14,3),(20,17,5)): c.rect(x,y,l,1,T[2])
    for x,y in ((3,5),(24,5),(3,17),(24,17)): c.px(x,y,I[5]); c.px(x,y+1,T[0])
    c.rect(10,20,8,1,OUT); c.fill(c.ell(8,4,19,18),T[1])                     # 파낸 바탕
    E=['....w....','...wyg...','.w..y..g.','.yw.y.wg.','..yy.gg..','.w..y..g.','.yw.y.wg.','..yy.gg..','....y....','....y....','....g....','....g....']; grid(c,9,5,E,{'w':'#fbe9b8','y':HAY[3],'g':HAY[2]})
    return c.outline()
def tent():
    """야영 천막 정면: 앞자락이 갈라져 안이 보이고, 지붕 두 비탈이 뒤로 물러난다"""
    c=C(54,46); X,Y=XS(c),YS(c); cx=27; D=9; base=44; ap=12; hw=22
    d=np.abs(X-cx+.5); line=ap+d*(base-ap)/hw
    slope=(Y>=line-D)&(Y<line)&(d<=hw); front=(Y>=line)&(Y<=base)&(d<=hw)
    c.fill(slope&(X<cx),CLOTH[3]); c.fill(slope&(X>=cx),CLOTH[1]); c.fill(front&(X<cx),CLOTH[4]); c.fill(front&(X>=cx),CLOTH[2])
    for k in (7,14,20):                                                     # 천을 이은 솔기
        c.fill(slope&(d>=k)&(d<k+1)&(X<cx),CLOTH[2]); c.fill(slope&(d>=k)&(d<k+1)&(X>=cx),CLOTH[0])
    c.fill((Y>=line-1)&(Y<line)&(d<=hw),CLOTH[0]); c.fill((Y>=line-D)&(Y<line-D+1)&(X<cx)&(d<=hw),CLOTH[4]); c.fill((Y>=line)&(Y<line+1)&(d<=hw)&(X<cx),'#fff8e4'); c.fill((Y>=line)&(Y<line+1)&(d<=hw)&(X>=cx),CLOTH[3])
    for x0,k in ((13,3),(18,3),(41,1),(36,1)): s=-1 if x0<cx else 1; q=x0+s*((Y-30)//5); c.fill(front&(X==q)&(Y>29),CLOTH[k])       # 주름
    w=(Y-19)*10/25; hole=(Y>=19)&(Y<=base)&(d<=w); c.fill(hole,'#2b1a1b')    # 갈라진 앞자락
    flap=(Y>=19)&(Y<=base)&(d>w)&(d<=w+3); c.fill(flap&(X<cx),CLOTH[2]); c.fill(flap&(X>=cx),CLOTH[3]); lip=(Y>=19)&(Y<=base)&(d>w)&(d<=w+1); c.fill(lip&(X<cx),CLOTH[0]); c.fill(lip&(X>=cx),CLOTH[4])
    c.rect(19,41,7,4,CLAY[1]); c.rect(19,41,7,1,CLAY[3]); c.rect(22,41,1,4,CLAY[0]); c.rect(29,42,5,3,HAY[1]); c.rect(29,42,5,1,HAY[2])     # 담요와 짚
    c.rect(26,2,2,43,T[3]); c.rect(26,2,1,43,T[4]); c.rect(27,19,1,26,T[1]); c.rect(26,0,2,2,T[5])
    c.fill(front&(Y==base)&~hole&(X<cx),CLOTH[1]); c.fill(front&(Y==base)&~hole&(X>=cx),CLOTH[0])
    c.rect(40,37,4,4,CLOTH[3]); c.pts([(39,37),(44,38),(40,41),(43,36)],CLOTH[0])                    # 기운 자리
    for x in (0,52): c.rect(x,41,2,5,T[4]); c.rect(x+1,42,1,4,T[2])           # 말뚝
    c.outline()
    for s,a in ((1,2),(-1,53)):                                              # 당김줄
        for i in range(6): c.px(a+s*i,41-i,T[1] if i%2 else SACK[0]) if not c.a[41-i,a+s*i,3] else None
    return c
def moss(c,L):
    """이끼 덩이: 윗줄 밝고 아래로 늘어진 끝은 짙다"""
    for x,y,w,hs in L:
        for i in range(w):
            h=hs[i%len(hs)]
            for j in range(h): c.px(x+i,y+j,G[4 if j==0 and i<w*.6 else 3 if j<h-1 or h==1 else 2])
def pillar(c,x,y,h,ks,cut):
    """골이 팬 돌기둥. cut: 부러진 윗선(칸마다 깎인 깊이)"""
    for i,k in enumerate(ks): t=cut[i]; c.rect(x+i,y+t,1,h-t,S[int(k)]); c.rect(x+i,y+t,1,2,S[min(5,int(k)+1)])
def plinth(c,x,y,w):
    c.rect(x+1,y,w-2,3,S[4]); c.rect(x+1,y,w-2,1,S[5]); c.rect(x+1,y+2,w-2,1,S[2]); c.rect(x,y+3,w,4,S[3]); c.rect(x,y+3,w,1,S[5]); c.rect(x,y+6,w,1,S[1]); c.rect(x+w-1,y+4,1,3,S[1])
def ruin():
    c=C(42,38)
    pillar(c,4,0,31,'453145313321',[5,4,4,2,1,0,0,2,3,3,6,7]); plinth(c,1,31,18)
    for y in (13,23): c.rect(4,y,12,1,S[1]); c.rect(4,y+1,11,1,S[5])        # 돌 마디
    pillar(c,26,17,14,'45314531321',[4,3,1,0,0,2,3,3,5,6,6]); plinth(c,23,31,17); c.rect(31,34,1,3,S[1]); c.rect(8,34,1,3,S[1])
    for x,y,w,h,t in ((18,28,8,9,3),(15,34,5,4,4)):                          # 떨어진 돌
        m=np.zeros((c.h,c.w),bool); m[y:y+h,x:x+w]=True; over(c,m); stone(c,x,y,w,h,t); c.fill(m&~c.opaque(),OUT)
    c.rect(20,30,4,1,S[4]); c.rect(21,33,3,1,S[2])
    moss(c,[(4,5,4,[2,4,3,2]),(9,0,3,[3,2,2]),(1,31,7,[2,3,5,3,2,2,1]),(13,14,3,[2,4,2]),(26,20,3,[3,5,2]),(33,31,7,[2,2,3,4,3,2,2]),(18,28,5,[2,3,2,1,1]),(4,24,3,[4,3,1])])
    return c.outline()
def mound():
    """파헤쳐 쌓은 흙더미: 둥근 흙덩이가 겹치고 앞에 몇 덩이가 굴러 나왔다"""
    c=C(28,13); X,Y=XS(c),YS(c); Q=['#3d261b','#553726','#6f4a33','#8a6044','#a87c58']
    c.fill(c.ell(3,1,24,20),Q[1]); c.fill(c.ell(9,0,19,9),Q[1])
    for x,y,w,h in ((10,0,8,6),(5,3,7,6),(15,2,7,6),(11,5,8,6),(4,7,8,6),(18,6,7,6),(12,9,8,5)):
        m=c.ell(x,y,x+w-1,y+h-1); c.fill(m,Q[2]); c.fill(m&c.ell(x,y,x+w-3,y+h-3),Q[3]); c.rect(x+2,y+1,w//2-1,1,Q[4]); c.fill(ring(m)&(Y>=y+h-1)&(Y<12)&c.opaque(),Q[0])
    c.fill(c.opaque()&(Y==12),Q[1])
    for x,y,w,t in ((0,10,4,2),(24,10,4,2)): m=(X>=x)&(X<x+w)&(Y>=y)&(Y<y+3)&~((Y==y)&((X==x)|(X==x+w-1))); over(c,m,Q[0]); c.fill(m,Q[2]); c.rect(x+1,y,w-2,1,Q[4]); c.rect(x,y+2,w,1,Q[1])
    c.rect(20,10,3,2,S[3]); c.rect(20,10,2,1,S[5])
    return c.outline()
def monument():
    """기념비: 두 단 받침 위 둥근머리 선돌, 놋쇠 방패와 새긴 글줄, 앞에 놓인 꽃"""
    c=C(32,60); X,Y=XS(c),YS(c)
    slab=(X>=6)&(X<26)&(Y>=9)&(Y<49)|(c.ell(6,0,25,19)&(Y<10)); c.fill(slab,S[4]); c.fill(slab&(X<8),S[5]); c.fill(slab&(X>=24),S[2]); c.fill(slab&(X==25),S[1]); c.fill(c.ell(6,0,25,19)&~c.ell(6,2,25,21)&(Y<9)&(X<22),S[5]); c.fill(c.ell(6,0,25,19)&~c.ell(5,1,23,20)&(Y<10)&(X>17),S[2])
    fr=((X>=9)&(X<23)&(Y>=10)&(Y<46))|(c.ell(9,4,22,17)&(Y<11)); inn=((X>=10)&(X<22)&(Y>=10)&(Y<45))|(c.ell(10,5,21,16)&(Y<11)); c.fill(fr,S[2]); c.fill(inn,S[3]); c.fill(fr&~inn&((X==22)|(Y==45)),S[5])
    grid(c,11,9,['3333332222','3222552211','3225335211','3253223511','3223223211','3223223211','.32253211.','.32222211.','..322211..','...3211...','....21....'],{'1':BRASS[0],'2':BRASS[1],'3':BRASS[2],'5':'#fff0b8'})
    for y,a,b in ((24,11,21),(28,12,20),(32,11,21),(36,12,19),(40,13,20)):   # 새긴 글줄
        c.rect(a,y,b-a,1,S[1]); c.rect(a,y+1,b-a,1,S[4]); c.rect(a+3+y%3,y,1,2,S[3])
    for x,y,w,t in ((3,48,26,4),(0,54,32,3)):
        c.rect(x,y,w,6,S[t]); c.rect(x,y,w,2,S[5]); c.rect(x,y+5,w,1,S[1]); c.rect(x+w-1,y+2,1,4,S[1]); c.rect(x,y+2,w,1,S[2] if t==3 else S[3])
        for q in ((x+9,x+19) if t==4 else (x+6,x+15,x+25)): c.rect(q,y+2,1,3,S[1])
    c.rect(6,49,20,1,S[2])
    moss(c,[(0,54,5,[2,3,4,2,1]),(24,48,5,[1,2,4,3,2]),(6,40,3,[5,3,1])])
    for x,y,P in ((9,51,RED),(17,51,VIO),(13,50,WHITE)): bloom(c,x,y,P)      # 바친 꽃
    return c.outline()
# ------------------------------------------------------------------ 꽃
def bloom(c,x,y,P,k=0):
    """꽃 한 송이(5×5, 왼위 (x,y)): 다섯 잎과 노란 심. k=1이면 튤립"""
    R=['.c.b.','ccbbb','.cyb.','cbbba','.b.a.'] if not k else ['c.b.a','cbbba','cbbba','.bba.','..g..']
    D={'a':P[0],'b':P[1],'c':P[2],'y':GOLD[1],'g':G[3]}; m=np.zeros((c.h,c.w),bool)
    for j,r in enumerate(R):
        for i,ch in enumerate(r):
            if ch!='.' and 0<=y+j<c.h and 0<=x+i<c.w: m[y+j,x+i]=True
    over(c,m,G[0]); grid(c,x,y,R,D)
def tuft(c,m,seed=2):
    """잎 무더기: 바탕 위에 두 칸짜리 잎"""
    rng=np.random.RandomState(seed); c.fill(m,G[1]); ys,xs=np.where(m)
    for q in rng.permutation(len(ys))[:len(ys)//5]:
        x,y=xs[q],ys[q]
        if m[y,min(c.w-1,x+1)]: c.px(x,y,G[3]); c.px(x+1,y,G[2])
def planter():
    c=C(30,18); X,Y=XS(c),YS(c)
    top=np.array([6,5,4,4,5,6,5,4,3,3,4,5,5,4,3,3,4,5,5,4,3,4,4,5,6,5,4,4,5,6]); tuft(c,(Y>=top[None,:])&(Y<12),4)
    bloom(c,1,2,WHITE); bloom(c,7,0,RED,1); bloom(c,13,3,VIO); bloom(c,18,0,GOLD,1); bloom(c,24,2,WHITE)
    c.rect(0,10,30,8,T[3]); c.rect(0,9,30,1,OUT)
    for y in (10,14): c.rect(0,y,30,1,T[5] if y==10 else T[4]); c.rect(0,y+1,30,1,T[4] if y==10 else T[3]); c.rect(0,y+3,30,1,T[1])
    for x,y,l in ((6,12,6),(17,12,5),(9,16,5),(19,16,6)): c.rect(x,y,l,1,T[2])
    for x in (0,27): c.rect(x,10,3,8,T[3]); c.rect(x,10,1,8,T[4]); c.rect(x+2,10,1,8,T[1]); c.rect(x,10,3,1,T[5]); c.px(x+1,12,I[5]); c.px(x+1,15,I[5])
    return c.outline()
def pot():
    c=C(14,19); X,Y=XS(c),YS(c)
    tuft(c,c.ell(0,3,13,13),3); bloom(c,0,4,RED,1); bloom(c,9,4,VIO); bloom(c,4,0,WHITE)
    body=c.mask([(2,12),(11,12),(10,18),(3,18)]); rim=(X>=1)&(X<13)&(Y>=10)&(Y<13); over(c,rim|body)
    cols(c,body,2,'3443322110',CLAY); cols(c,rim,1,'344443333221',CLAY); c.rect(1,10,12,1,CLAY[4]); c.rect(9,10,4,1,CLAY[3]); c.fill(body&(Y==13),CLAY[0]); c.fill(body&(Y==18),CLAY[0]); c.rect(4,15,1,2,CLAY[4])
    return c.outline()
def shrub():
    """둥근 덤불: 겹친 잎 덩이마다 왼위가 밝고 밑이 어둡다. 톤이 바뀌는 자리는 잎 모양으로 패인다"""
    c=C(24,21); X,Y=XS(c),YS(c); c.fill(c.ell(1,4,22,20),BUSH[0])
    for x,y,w,h in ((6,0,12,10),(0,5,11,10),(13,4,11,10),(0,12,10,9),(14,12,10,9),(6,8,12,12)):
        m=c.ell(x,y,x+w-1,y+h-1); mid=m&c.ell(x-1,y-1,x+w-3,y+h-4); lit=m&c.ell(x,y,x+int(w*.6),y+int(h*.45))
        c.fill(ring(m)&c.opaque()&(Y>=y+h*.3),BUSH[0]); c.fill(m,BUSH[1]); c.fill(mid,BUSH[2]); c.fill(lit,BUSH[3])
        for a,tone in ((-5,2),(30,2),(62,2),(95,2),(125,2)):                 # 그늘로 뻗은 잎 끝
            q=x+w/2-1+math.cos(math.radians(a))*(w*.42); z=y+h/2-1+math.sin(math.radians(a))*(h*.36); q,z=int(round(q)),int(round(z)); 
            if m[min(c.h-1,z+1),min(c.w-1,q+1)]: c.pts([(q,z),(q+1,z),(q+1,z+1)],BUSH[tone])
        q,z=x+int(w*.6),y+int(h*.32); c.pts([(q,z),(q+1,z-1),(q-1,z+2)],BUSH[3])
        c.pts([(x+3,y+2),(x+4,y+1),(x+5,y+1),(x+2,y+4)],BUSH[4])
    return c.outline()
# ------------------------------------------------------------------ 통 · 상자 · 자루
def barrel_at(c,w,h,lid=5):
    """배부른 통 정면: 뚜껑 윗면, 통널, 쇠테 둘"""
    X,Y=XS(c),YS(c); a=lid//2+1; body=c.mask([(1,a),(w-2,a),(w-1,h*.42),(w-1,h*.68),(w-2,h-3),(w-4,h-1),(3,h-1),(1,h-3),(0,h*.68),(0,h*.42)])
    cols(c,body,0,'3441344133132211'[:w],T)
    for q in (int(h*.36),int(h*.74)):
        for i in range(w):
            if body[q,i]:
                d=1 if 2<i<w-3 else 0; k=6 if i==4 else 5 if i in (3,5) else 4 if i<w*.6 else 3 if i<w*.85 else 2
                c.px(i,q+d,I[k]); c.px(i,q+d+1,I[max(1,min(3,k-1))]); c.px(i,q+d+2,T[1])
    c.fill(c.ell(1,1,w-2,lid+1),T[1]); c.fill(c.ell(1,0,w-2,lid),T[5]); q=c.ell(2,1,w-3,lid-1); c.fill(q,T[3])
    for i in range(4,w-2,4): c.fill(q&(X==i),T[2])
    c.fill(q&(Y==1),T[2])
def barrel():
    c=C(16,25); barrel_at(c,16,25); return c.outline()
def barrels():
    """세운 통 하나와 눕힌 통 하나(마구리가 앞을 본다)"""
    c=C(29,27); b=C(16,25); barrel_at(b,16,25); c.paste(b,0,1); a=C(29,27); X=XS(a)
    r=a.ell(16,13,28,25); a.fill(r,I[3]); a.fill(r&~a.ell(17,14,29,26),I[5]); a.fill(r&~a.ell(15,12,27,24),I[1]); f=a.ell(17,14,27,24)
    cols(a,f,17,'44314441332',T); a.fill(f&~a.ell(17,15,27,25),T[1])
    a.rect(21,17,3,2,T[1]); a.rect(21,17,2,1,T[5])                           # 마개
    a.rect(20,20,5,4,OUT); a.rect(21,20,3,1,BRASS[2]); a.rect(21,21,3,1,BRASS[1]); a.rect(22,22,1,2,BRASS[2])      # 꼭지
    a.rect(15,24,3,3,T[3]); a.rect(15,24,3,1,T[5]); a.rect(26,24,3,3,T[2]); a.rect(26,24,3,1,T[4])
    over(c,a.opaque()); c.paste(a,0,0)
    return c.outline()
def crate_at(w,h,top=4,lean=1):
    """나무 상자: 윗면 띠(널 셋) + 앞면(안쪽 널, 테두리 널, 대각 버팀널)"""
    c=C(w,h); n=h-top; c.rect(0,0,w,top,T[4]); c.rect(0,0,w,1,T[5]); c.rect(w//3,0,1,top,T[2]); c.rect(w-1-w//3,0,1,top,T[2]); c.rect(w-1,0,1,top,T[3])
    c.rect(0,top,w,n,T[2]); y0,y1=top+3,h-4; c.rect(3,y0,w-6,1,T[1])
    for i in range(w-6):                                                    # 버팀널
        x=3+i if lean>0 else w-4-i; z=y1-int(round(i*(y1-y0)/(w-7)))
        for d,t in ((-2,1),(2,1),(-1,4),(0,4),(1,3)):
            if y0<=z+d<=y1: c.px(x,z+d,T[t])
    for y in (top,h-3): c.rect(0,y,w,3,T[3]); c.rect(0,y,w,1,T[5]); c.rect(0,y+2,w,1,T[1])
    for x in (0,w-3): c.rect(x,top,3,n,T[3]); c.rect(x,top,1,n,T[4]); c.rect(x+2,top+1,1,n-1,T[1]); c.rect(x,top,3,1,T[5]); c.px(x+1,top+2,I[5]); c.px(x+1,h-3,I[5])
    c.rect(0,h-1,w,1,T[1])
    return c.outline()
def crate(): return crate_at(18,19)
def crates():
    c=C(37,34); c.paste(crate_at(17,17,4,1),0,15); c.paste(crate_at(17,17,4,-1),18,15); c.paste(crate_at(17,17,4,1),9,0); return c
def chest():
    """궤짝 정면: 둥근 뚜껑, 쇠띠, 놋쇠 자물쇠"""
    c=C(16,15); X,Y=XS(c),YS(c); lid=(Y<7)&((Y>1)|(X>0)&(X<15)&(Y>0)|(X>1)&(X<14)); c.fill(lid,T[3])
    for y,k in enumerate((5,5,4,4,3,3,2)): c.fill(lid&(Y==y),T[k])
    c.rect(4,2,4,1,T[3]); c.rect(8,4,4,1,T[2]); c.rect(0,7,16,1,OUT)
    c.rect(0,8,16,7,T[2]); c.rect(0,8,16,1,T[3]); c.rect(0,8,1,7,T[3]); c.rect(0,11,16,1,T[1]); c.rect(0,14,16,1,T[1]); c.rect(4,10,3,1,T[1])
    for x in (2,12): c.fill(lid&(X>=x)&(X<x+2),I[3]); c.rect(x,0,2,2,I[5]); c.rect(x,2,1,5,I[4]); c.rect(x,8,2,7,I[2]); c.rect(x,8,1,7,I[4]); c.px(x,9,I[6]); c.px(x,13,I[6])
    c.rect(5,5,6,7,OUT); c.rect(6,6,4,5,BRASS[1]); c.rect(6,6,4,1,BRASS[2]); c.rect(6,6,1,4,BRASS[2]); c.rect(9,7,1,4,BRASS[0]); c.rect(7,8,1,2,T[0]); c.rect(6,5,4,1,BRASS[1])
    return c.outline()
def sack_at(c,x0,y0,x1,y1):
    m=c.mask([(x0+3,y0),(x1-3,y0),(x1-1,y0+4),(x1,y1-5),(x1-1,y1-1),(x1-3,y1),(x0+3,y1),(x0+1,y1-1),(x0,y1-5),(x0+1,y0+4)]); over(c,m)
    X,Y=XS(c),YS(c); w=x1-x0; c.fill(m,SACK[2]); c.fill(m&(X<x0+w*.55)&(Y<y1-3),SACK[3]); c.fill(m&(X>x1-w*.2),SACK[1]); c.fill(m&(Y>y1-2),SACK[1]); return m
def sacks():
    """삼베 자루 둘: 묶은 것과 주둥이를 말아 낟알이 보이는 것"""
    c=C(21,20); sack_at(c,0,6,12,19)
    c.rect(3,0,7,3,SACK[2]); c.pts([(3,0),(5,0),(8,0),(9,0)],SACK[4]); c.rect(3,1,3,2,SACK[3]); c.px(4,0,SACK[1]); c.px(7,0,SACK[1]); c.px(6,1,SACK[1]); c.rect(9,1,1,2,SACK[1]); c.rect(4,3,5,2,CLAY[1]); c.rect(4,3,3,1,CLAY[3]); c.rect(4,5,5,1,SACK[1])
    c.pts([(3,7),(3,8),(6,7),(6,8),(9,7)],SACK[1]); c.rect(2,9,2,4,SACK[4]); c.rect(6,12,3,1,SACK[2]); c.rect(4,15,4,1,SACK[2])
    m=sack_at(c,11,11,20,19); h=c.ell(12,6,19,12); over(c,h); c.fill(h,HAY[2]); c.rect(13,7,4,1,HAY[4]); c.pts([(13,8),(15,8),(17,8),(14,9),(16,9),(18,9)],HAY[3]); c.pts([(14,8),(18,8),(17,9),(13,9)],HAY[1])
    c.rect(11,10,10,2,SACK[4]); c.rect(18,10,3,2,SACK[2]); c.rect(11,12,10,1,SACK[1]); c.rect(12,14,2,3,SACK[4])
    return c.outline()
# ------------------------------------------------------------------ 그 밖의 살림
def bench():
    """등받이 걸상 정면: 등널, 앉는 널 윗면, 앞 모서리, 다리"""
    c=C(26,22)
    for x in (3,20): c.rect(x,0,3,22,T[2]); c.rect(x,0,1,22,T[4]); c.rect(x+2,0,1,22,T[1])
    c.rect(1,1,24,4,T[3]); c.rect(1,1,24,1,T[5]); c.rect(1,2,24,1,T[4]); c.rect(1,4,24,1,T[1]); c.rect(9,3,7,1,T[2])          # 등널
    for x in (4,21): c.px(x,2,I[5])
    c.rect(0,9,26,5,T[4]); c.rect(0,9,26,1,T[5]); c.rect(0,11,26,1,T[3]); c.rect(0,13,26,1,T[5]); c.rect(4,10,6,1,T[3]); c.rect(15,12,7,1,T[3])     # 앉는 널 두 장
    c.rect(0,14,26,2,T[2]); c.rect(0,15,26,1,T[1])
    for x in (3,20): c.rect(x,16,3,1,T[1])
    return c.outline()
def woodpile():
    """장작더미: 둥근 마구리가 앞을 보고, 위로 껍질이 보인다"""
    c=C(29,26); m0=np.zeros((c.h,c.w),bool); L=[(x,y) for y,xs in ((18,(1,8,15,22)),(12,(4,11,18)),(6,(8,15))) for x in xs]; X,Y=XS(c),YS(c)
    disc=lambda x,y:(X>=x)&(X<x+6)&(Y>=y)&(Y<y+6)&~(((X==x)|(X==x+5))&((Y==y)|(Y==y+5)))
    for x,y in reversed(L):                                                  # 껍질
        m=np.zeros_like(m0)
        for d in range(1,5): m|=disc(x,y-d)
        over(c,m); c.fill(m,T[2]); c.fill(m&(X<x+2),T[3]); c.fill(m&(X>x+3),T[1]); c.fill(m&(Y==y-4),T[3])
    F6=['.5554.','554443','543343','543243','444433','.4333.']
    for x,y in L: o=C(6,6); grid(o,0,0,F6,{str(i):T[i] for i in range(6)}); over(c,disc(x,y)); c.paste(o,x,y)
    return c.outline()
def basket():
    """버들 바구니에 담긴 사과"""
    c=C(15,16); X,Y=XS(c),YS(c); h=c.ell(1,0,13,16)&~c.ell(2,1,12,17)&(Y<9); c.fill(h,T[4]); c.fill(h&(X>9),T[2])
    for x,y in ((1,5),(9,5),(5,4)):
        m=c.ell(x,y,x+4,y+4); over(c,m); c.fill(m,RED[1]); c.fill(m&(X>x+3),RED[0]); c.rect(x+1,y+1,2,1,RED[2]); c.px(x+2,y,G[3])
    b=c.mask([(0,8),(14,8),(12,15),(2,15)]); over(c,b); c.fill(b,T[3])
    for j,y in enumerate((10,12,14)):                                       # 엮은 결
        for i in range(-1,5): x=i*4+(j%2)*2; c.fill(b&(Y>=y)&(Y<y+2)&(X>=x)&(X<x+2),T[4] if x<8 else T[3]); c.fill(b&(Y>=y)&(Y<y+2)&(X>=x+2)&(X<x+4),T[2])
    c.rect(0,8,15,2,T[4]); c.rect(0,8,11,1,T[5]); c.rect(12,9,3,1,T[2])
    return c.outline()
def bucket():
    """물 든 나무 양동이"""
    c=C(11,16); X,Y=XS(c),YS(c)
    c.rect(3,0,5,1,I[4]); c.pts([(2,1),(1,2),(1,3),(0,4),(0,5),(0,6)],I[4]); c.pts([(8,1),(9,2),(9,3),(10,4),(10,5),(10,6)],I[2])
    b=c.mask([(0,8),(10,8),(9,15),(1,15)]); cols(c,b,0,'34413313221',T)
    for y in (11,14): c.fill(b&(Y==y),I[3]); c.rect(1,y,4,1,I[5]); c.px(3,y,I[6])
    c.fill(b&(Y==12),T[1])
    c.fill(c.ell(0,6,10,10),T[1]); c.fill(c.ell(0,5,10,9),T[5]); c.fill(c.ell(1,6,9,9),WATER[0]); c.rect(2,7,7,1,WATER[1]); c.rect(3,7,3,1,WATER[2]); c.px(3,7,WATER[3])
    return c.outline()
def anvil():
    """그루터기 위 모루: 왼쪽으로 뿔"""
    c=C(18,20); X,Y=XS(c),YS(c)
    b=(X>=3)&(X<16)&(Y>=12); cols(c,b,3,'4331332123121',T); c.fill(c.ell(3,10,15,14),T[4]); c.fill(c.ell(5,11,13,13),T[3]); c.rect(3,16,13,1,I[4]); c.rect(3,17,13,1,I[2]); c.rect(5,16,2,1,I[6])
    m=c.mask([(5,2),(17,2),(17,5),(13,7),(12,9),(14,11),(14,12),(5,12),(5,11),(7,9),(7,7),(5,5)]); over(c,m); c.fill(m,I[3]); c.fill(m&(X>=12),I[2]); c.fill(m&(Y==12),I[1]); c.rect(7,7,1,3,I[4]); c.rect(5,11,5,1,I[4]); c.fill(m&(Y==5),I[1])
    c.pts([(0,2),(1,2),(1,3),(2,2),(2,3),(3,2),(3,3),(3,4),(4,2),(4,3),(4,4),(5,4)],I[3]); c.pts([(2,3),(3,4),(4,4),(5,5)],I[1])
    c.rect(0,1,5,1,I[4]); c.rect(4,0,14,2,I[5]); c.rect(4,0,13,1,I[6]); c.rect(15,0,1,2,I[1])
    return c.outline()
def grindstone():
    """숫돌: 둥근 돌바퀴가 나무 틀에 걸리고, 굴대에 손잡이가 달렸다"""
    c=C(19,21); X,Y=XS(c),YS(c); w=c.ell(1,0,15,14)
    for x in (0,14): c.rect(x,10,3,11,T[2]); c.rect(x,10,1,11,T[4]); c.rect(x+2,10,1,11,T[1])
    c.rect(3,17,11,2,T[3]); c.rect(3,17,11,1,T[4]); c.rect(3,18,11,1,T[1])
    over(c,w); c.fill(w,S[4]); c.fill(w&~c.ell(2,1,16,15),S[5]); c.fill(w&~c.ell(0,-1,14,13),S[2]); q=c.ell(3,2,13,12); c.fill(q&~c.ell(4,3,14,13),S[2]); c.fill(q&~c.ell(2,1,12,11),S[5]); c.pts([(4,1),(5,1),(2,3),(2,4)],'#d8d0b8')
    c.rect(0,11,17,3,T[3]); c.rect(0,11,17,1,T[5]); c.rect(0,13,17,1,T[1]); c.rect(0,10,17,1,OUT); c.rect(3,14,11,1,OUT)
    c.fill(c.ell(6,4,10,8),S[1]); c.rect(7,5,3,3,I[3]); c.rect(7,5,3,1,I[5]); c.rect(9,6,1,2,I[2])       # 굴대
    c.rect(10,8,6,1,S[1]); c.rect(9,6,8,1,I[5]); c.rect(9,7,8,1,I[2])                                     # 손잡이 쇠
    c.rect(15,2,4,6,OUT); c.rect(16,2,3,5,T[4]); c.rect(18,2,1,5,T[2]); c.rect(16,2,3,1,T[5]); c.rect(16,7,2,1,I[3])
    return c.outline()
def haybale():
    """묶은 짚단: 노끈이 파고든 자리가 옴폭하다"""
    c=C(18,14); X,Y=XS(c),YS(c); m=((X>0)&(X<17)|(Y>1)&(Y<12))&~((Y==0)&((X==5)|(X==12)|(X<2)|(X>15))); c.fill(m,HAY[2]); c.fill(m&(Y<4),HAY[3]); c.fill(m&(Y<1),HAY[4]); c.fill(m&(Y>11),HAY[1]); c.fill(m&(X>15)&(Y>3),HAY[1])
    for y in range(1,13):                                                   # 짚 결
        for q in range(-1,4):
            x=q*6+(y*5)%7; l=3+(y+q)%2; k=(4 if (y+q)%3==0 else 2) if y<4 else ((3,1,4)[(y+q)%3]); c.fill(m&(Y==y)&(X>=x)&(X<x+l),HAY[k])
    c.fill(m&(Y==4),HAY[1])
    for x in (5,12): c.rect(x,1,1,13,T[1]); c.rect(x+1,1,1,3,HAY[1]); c.rect(x-1,1,1,3,HAY[4]); c.rect(x-1,5,1,7,HAY[3])
    return c.outline()
def wheelbarrow():
    """외바퀴 손수레 옆모습: 왼쪽 바퀴, 널 짐칸에 담긴 짚, 오른쪽 손잡이, 받침다리"""
    c=C(32,22); X,Y=XS(c),YS(c)
    h=c.mask([(7,7),(9,4),(13,1),(17,0),(21,2),(24,5),(25,7)]); c.fill(h,HAY[2])
    for x,y,l,k in ((12,2,4,4),(17,1,3,4),(10,4,3,3),(15,3,4,3),(20,4,3,3),(13,5,3,4),(9,6,3,3),(18,6,4,1),(14,6,2,1),(21,3,2,1)): c.rect(x,y,l,1,HAY[k])
    for i in range(7,32):                                                   # 끌채: 오른쪽 끝이 손잡이
        y=int(round(16-(i-7)*.3)); c.rect(i,y,1,3,T[3]); c.px(i,y,T[5]); c.px(i,y+2,T[1])
    for i in range(28,32): y=int(round(16-(i-7)*.3)); c.rect(i,y,1,3,T[1]); c.px(i,y,T[2])
    c.rect(21,14,3,8,T[2]); c.rect(21,14,1,8,T[4]); c.rect(23,14,1,8,T[1])
    t=c.mask([(5,7),(26,7),(23,15),(9,15)]); over(c,t); c.fill(t,T[3])
    for y,k in ((7,5),(8,4),(10,1),(11,4),(14,2),(15,1)): c.fill(t&(Y==y),T[k])
    for x in (10,20): c.rect(x,8,2,7,T[2]); c.rect(x,8,1,7,T[4]); c.px(x,9,I[5]); c.px(x,13,I[5])
    w=c.ell(0,11,10,21); over(c,w); c.fill(w,T[3]); c.fill(w&~c.ell(1,12,11,22),T[5]); c.fill(w&~c.ell(-1,10,9,20),T[1]); q=c.ell(2,13,8,19); c.fill(q,'#3a2420'); c.rect(5,13,1,7,T[4]); c.rect(2,16,7,1,T[4]); c.rect(4,15,3,3,I[3]); c.rect(4,15,2,1,I[5])
    return c.outline()
def table():
    """네모 탁자 정면: 널 윗면 + 앞 모서리 + 다리, 위에 잔과 접시"""
    c=C(21,19)
    for x in (1,17): c.rect(x,12,3,7,T[2]); c.rect(x,12,1,7,T[4]); c.rect(x+2,12,1,7,T[1])
    c.rect(4,12,13,1,T[0]); c.rect(4,15,13,2,T[2]); c.rect(4,15,13,1,T[3])
    c.rect(0,3,21,6,T[4]); c.rect(0,3,21,1,T[5]); c.rect(0,5,21,1,T[3]); c.rect(0,8,21,1,T[3]); c.rect(12,4,4,1,T[3]); c.rect(3,7,5,1,T[3])
    c.rect(0,9,21,3,T[2]); c.rect(0,9,21,1,T[5]); c.rect(0,11,21,1,T[1]); c.px(2,10,I[5]); c.px(18,10,I[5])
    c.rect(2,0,6,7,OUT); c.rect(3,0,4,6,T[3]); c.rect(3,0,4,2,WHITE[2]); c.rect(3,2,1,4,T[4]); c.rect(3,3,4,1,I[4]); c.rect(6,2,1,4,T[1]); c.rect(8,2,1,3,I[4])     # 나무잔
    c.fill(c.ell(10,3,18,7),OUT); c.fill(c.ell(11,4,17,6),WHITE[1]); c.rect(12,3,5,2,HAY[2]); c.rect(12,3,3,1,HAY[4]); c.rect(12,5,5,1,HAY[1]); c.rect(12,2,5,1,OUT)      # 접시의 빵
    return c.outline()
def lamppost():
    """길가 등: 나무 기둥, 가로대에 매단 등불"""
    c=C(14,35)
    c.rect(4,3,10,2,T[4]); c.rect(4,3,10,1,T[5]); c.rect(4,5,10,1,T[1])
    for k in range(5): c.rect(4+k,10-k,1,2,T[3]); c.px(4+k,12-k,T[1])
    c.rect(0,0,4,35,T[2]); c.rect(0,0,1,35,T[4]); c.rect(1,0,1,35,T[3]); c.rect(3,0,1,35,T[1]); c.rect(0,0,4,2,T[5]); c.rect(0,2,4,1,T[2]); c.rect(0,33,4,2,T[1])
    for y in (8,18,27): c.rect(2,y,1,4,T[1])
    grid(c,7,6,['...e...','..cec..','.ccdcc.','bdeedcb','bHGGHcb','bGWWGcb','bGWWGcb','bHGGHcb','bcddccb','.bbbbb.'],{'b':I[1],'c':I[2],'d':I[3],'e':I[5],'G':GLOW[3],'W':GLOW[4],'H':GLOW[2]})
    return c.outline()
def noticeboard():
    """알림판: 처마 달린 널판에 쪽지 넷"""
    c=C(29,33)
    for x in (4,21): c.rect(x,4,4,29,T[2]); c.rect(x,4,1,29,T[4]); c.rect(x+1,4,1,29,T[3]); c.rect(x+3,4,1,29,T[1]); c.rect(x,25,4,1,T[1]); c.rect(x,31,4,2,T[1])
    c.rect(1,6,27,19,T[3]); c.rect(1,6,1,18,T[4]); c.rect(27,6,1,18,T[1]); c.rect(1,24,27,1,T[1]); c.rect(1,22,27,1,T[4]); c.rect(4,8,21,14,T[1])
    for y in (12,17): c.rect(4,y,21,1,T[0])
    for x,y,w,h,L in ((5,9,7,9,(2,4,6)),(14,9,6,6,(2,4)),(14,16,9,5,(2,)),(21,9,3,5,(2,))):
        c.rect(x,y,w,h,LIME[3]); c.rect(x,y,w,1,LIME[4]); c.rect(x,y+h-1,w,1,LIME[1]); c.rect(x+w-1,y+1,1,h-1,LIME[2]); c.px(x+w//2,y,CLAY[2])
        for q in L: c.rect(x+1,y+q,w-2-(q%4==0),1,LIME[0])
    for y,k in ((0,5),(1,4),(2,1),(3,4),(4,3),(5,1)): c.rect(0,y,29,1,T[k])   # 처마
    for x in range(3,29,8): c.rect(x,0,1,2,T[1]); c.rect(x+4,3,1,2,T[1]) if x+4<29 else None
    c.rect(1,6,27,1,T[0])
    return c.outline()
def dummy():
    """훈련 허수아비: 짚단 몸통에 과녁, 가로 막대 팔 끝에 짚 묶음, 삼베 머리"""
    c=C(18,32); X,Y=XS(c),YS(c)
    c.rect(7,22,4,10,T[3]); c.rect(7,22,1,10,T[4]); c.rect(10,22,1,10,T[1]); c.rect(3,29,12,3,T[3]); c.rect(3,29,12,1,T[5]); c.rect(3,31,12,1,T[1])
    c.rect(2,11,14,2,T[4]); c.rect(2,12,14,1,T[2])
    for x in (0,16): c.rect(x,10,2,5,HAY[2]); c.rect(x,10,1,5,HAY[3]); c.rect(x,10,2,1,HAY[4]); c.px(x,14,HAY[1])       # 팔 끝 짚
    m=(X>=5)&(X<13)&(Y>=9)&(Y<21); k=(X>=4)&(X<14)&(Y>=21)&(Y<24+((X+1)%3>0)); over(c,m|k); cols(c,m,5,'43323221',HAY); cols(c,k,4,'3423132312',HAY); c.fill(k&(Y==21),HAY[1])
    c.rect(5,20,8,1,T[1]); c.rect(5,19,8,1,CLAY[2]); c.rect(5,19,3,1,CLAY[4])                                      # 허리끈
    t=c.ell(5,10,12,17); c.fill(t,WHITE[1]); c.fill(c.ell(6,11,11,16),RED[1]); c.fill(c.ell(7,12,10,15),WHITE[2]); c.rect(8,13,2,2,RED[1])
    h=c.ell(5,1,12,8); over(c,h); c.fill(h,SACK[2]); c.fill(h&c.ell(5,1,10,6),SACK[3]); c.rect(6,2,2,1,SACK[4]); c.fill(h&(X>11),SACK[1]); c.fill(h&(Y>7),SACK[1])
    c.pts([(7,4),(8,5),(8,4),(7,5)],SACK[0]); c.pts([(10,4),(10,5)],SACK[0]); c.pts([(7,0),(8,0),(10,0),(9,0)],HAY[3]); c.pts([(8,0),(10,0)],HAY[2])
    c.rect(6,8,6,1,CLAY[1])
    return c.outline()
def pumpkin_at(c,x0,y0,x1,y1):
    """골이 진 호박: 골은 위아래에서 모이는 굽은 선"""
    X,Y=XS(c),YS(c); o=PUMP; m=c.ell(x0,y0,x1,y1); over(c,m); cx,cy=(x0+x1)/2,(y0+y1)/2; rx,ry=(x1-x0+1)/2,(y1-y0+1)/2
    c.fill(m,o[2]); hw=rx*np.sqrt(np.clip(1-((Y-cy)/ry)**2,0,1))+.01; u=(X-cx)/hw
    c.fill(m&(u<.35)&(Y<y0+(y1-y0)*.7),o[3]); c.fill(m&(u>.72),o[1]); c.fill(m&(Y>=y1-1),o[1])
    for b in (-.45,.42): e=np.abs((X-cx)-b*hw)<=.5; c.fill(m&e,o[1])
    c.fill(m&(np.abs((X-cx)+.12*hw)<.8)&(Y>y0+1)&(Y<cy),o[4]); c.fill(m&(np.abs((X-cx)+.7*hw)<.6)&(Y>y0+2)&(Y<cy),o[4])
    q=int(cx); c.rect(q-1,y0-2,4,4,OUT); c.rect(q,y0-3,2,4,G[2]); c.rect(q,y0-3,1,4,G[4]); c.px(q-1,y0+1,G[2]); c.px(q+2,y0+1,G[1]); c.px(q+2,y0-3,G[2])
def pumpkins():
    c=C(19,15); pumpkin_at(c,0,3,11,14); pumpkin_at(c,10,6,18,14); return c.outline()
def candles():
    """굵기 다른 초 세 자루를 쇠 접시에"""
    c=C(11,18); W=['#b8a68c','#ded0b4','#f5ecd6']
    c.rect(0,14,11,2,I[3]); c.rect(0,14,11,1,I[5]); c.rect(3,16,5,1,I[2]); c.rect(2,17,7,1,I[3])
    for x,y in ((0,8),(8,7),(4,4)):
        if x==4: c.rect(x-1,y,5,14-y,OUT)
        c.rect(x,y,3,14-y,W[1]); c.rect(x,y,1,14-y,W[2]); c.rect(x+2,y,1,14-y,W[0]); c.rect(x,y,3,1,W[2]); c.px(x,y+4,W[0])
        c.px(x+1,y-2,F[5]); c.px(x,y-2,F[4]); c.px(x+2,y-2,F[3]); c.px(x+1,y-3,F[4]); c.px(x+1,y-1,F[6]); c.px(x+1,y-4,F[3])
    return c.outline()
OBJ=dict(fence_post=fence_post,fence_l=lambda:rails('l'),fence_r=lambda:rails('r'),fence_v=fence_v,gate_shut=gate_shut,gate_open=gate_open,sign=sign,tent=tent,ruin=ruin,mound=mound,monument=monument)
DEC={f.__name__:f for f in (barrel,barrels,crate,crates,planter,pot,bench,woodpile,sacks,shrub,basket,bucket,anvil,grindstone,haybale,wheelbarrow,table,lamppost,noticeboard,dummy,chest,pumpkins,candles)}
BG='#9b9540'
def sheet(L,f,k=6,W=1500):
    """이름을 붙인 확대 모음"""
    x=y=10; row=0; im=Image.new('RGB',(W,2400),BG); d=ImageDraw.Draw(im)
    for n,o in L:
        w,h=o.w*k,o.h*k
        if x+w>W-10: x=10; y+=row+26; row=0
        b=Image.fromarray(o.a).resize((w,h),0); im.paste(b,(x,y),b); d.text((x,y+h+4),f'{n} {o.w}x{o.h}',fill='#ffffff'); x+=max(w,84)+16; row=max(row,h)
    im.crop((0,0,W,y+row+26)).save(f)
def pen(O,f,k=4,front=True):
    """게임과 같은 순서 · 자리로 조립한 우리. front: 남쪽으로 이어지면 말뚝 대신 fence_v만 그린다"""
    M=['+++++..','+...+..','+...+..','++G++..','.......','+.+o+..','+.+.+..','++++..+']; TS=32; c=C(TS*7+16,TS*8+30); c.a[:]=rgb(BG); at=lambda x,y: 0<=y<len(M) and 0<=x<7 and M[y][x] in '+Go'
    for y,r in enumerate(M):
        for x,ch in enumerate(r):
            cx,by=x*TS+24,y*TS+52; put=lambda n,X,Y: c.paste(O[n],X-O[n].w//2,Y-O[n].h)
            if ch in 'Go': put('gate_shut' if ch=='G' else 'gate_open',cx,by)
            if ch!='+': continue
            up,dn,lf,rt=at(x,y-1),at(x,y+1),at(x-1,y),at(x+1,y); lone=not(up or dn or lf or rt)
            if lf or lone: put('fence_l',cx-8,by)
            if rt or lone: put('fence_r',cx+8,by)
            if dn: put('fence_v',cx,by+22)
            if not (dn and front): put('fence_post',cx,by)
    c.save(f,k)
if __name__=='__main__':
    D=os.path.join(HERE,'out_yard','tex'); R={}
    for g,L in (('obj',OBJ),('decor',DEC)):
        R[g]={n:f() for n,f in L.items()}
        for n,o in R[g].items(): o.save_tex(os.path.join(D,g,n+'.png'))
        json.dump({n:{'w':o.w,'h':o.h} for n,o in R[g].items()},open(os.path.join(D,g,g+'.json'),'w'))
    print({n:(o.w,o.h) for g in R.values() for n,o in g.items()})
    if '--sheet' in sys.argv:
        q=sys.argv[sys.argv.index('--sheet')+1]; os.makedirs(q,exist_ok=True)
        for g in R: sheet(list(R[g].items()),os.path.join(q,g+'.png'))
        pen(R['obj'],os.path.join(q,'pen.png')); pen(R['obj'],os.path.join(q,'pen_now.png'),front=False)
