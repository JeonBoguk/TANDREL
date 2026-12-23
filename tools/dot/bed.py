"""발전한 마을의 화단에 심는 것 (docs/PIXEL_RULES.md, docs/TOWN_GROWTH.md 14). 한 칸(32칸)에 한 무더기, 옆 칸과 이어져 보인다.
  python tools/dot/bed.py                → tools/dot/out_bed/tex/obj/bed_*.png 과 obj.json(기존 것에 더한다)
  python tools/dot/bed.py --sheet <파일>  → 확대한 모음 그림도
이름: bed_h(둥근 나무) · bed_h_w(눈 쌓인 것) · bed_{a,b,c}_{0 봄,1 여름,2 가을} · bed_w(겨울 꽃자리)"""
import sys,os,json
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from yard import *
PINK=('#a8506a','#df8aa0','#ffd0d8'); ORNG=('#9a4a1c','#d9822f','#ffc060'); WINE=('#5e2440','#8f3f5e','#c87890'); SNOW=['#aab6bc','#d2dade','#f2f6f8']
def leaves(c,seed,y0,L=G):
    """잎 무더기: 위 끝이 들쭉날쭉한 덩이. 위쪽이 밝고 밑은 그늘"""
    rng=np.random.RandomState(seed); X,Y=XS(c),YS(c); top=np.zeros(c.w)+99
    for q in range(6): cx=2+q*5.4+rng.randint(-1,2); h=rng.randint(0,4); top=np.minimum(top,y0+h+((np.arange(c.w)-cx)/3.6)**2*2.2)
    bot=np.zeros(c.w)-9
    for q in range(4): cx=3.5+q*7.4+rng.randint(-1,2); bot=np.maximum(bot,c.h-1-rng.randint(0,2)-((np.arange(c.w)-cx)/4.2)**2*2.4)   # 밑변도 덩이마다 둥글게
    m=(Y>=top[None,:])&(Y<np.maximum(bot,c.h-6)[None,:])&(X>0)&(X<c.w-1); low=m&~np.vstack([m[3:],np.zeros((3,c.w),bool)]); c.fill(m,L[1]); c.fill(low,L[0])
    ys,xs=np.where(m&~low)
    for q in rng.permutation(len(ys))[:len(ys)//5]:
        x,y=xs[q],ys[q]; t=3 if y<y0+7 else 2
        c.px(x,y,L[t]);
        if y+1<c.h and m[y+1,min(c.w-1,x+1)]: c.px(min(c.w-1,x+1),y+1,L[2])
    return m
SETS={'a':[[RED,GOLD],[RED,GOLD],[ORNG,GOLD]],'b':[[VIO,WHITE],[VIO,WHITE],[WINE,WHITE]],'c':[[PINK,WHITE],[PINK,WHITE],[GOLD,ORNG]]}
def flowers(k,s):
    c=C(30,24); seed='abc'.index(k)*3+s; leaves(c,seed+5,6); P=SETS[k][s]; tul=1 if s==0 and k!='b' else 0
    for j,(x,y) in enumerate([(3,3),(12,1),(21,3),(7,9),(17,8),(25,10),(1,13),(12,14),(21,15)]):
        if (j*7+seed)%9==8: continue
        x=min(24,x+(seed*3+j*5)%3-1); bloom(c,x,max(0,y+(seed+j)%2),P[(j*2+j//3+seed)%3%2],tul)
    return c.outline()
def ball(snow=False):
    """둥글게 다듬은 나무: 짧은 줄기 위의 공 하나"""
    c=C(26,40); X,Y=XS(c),YS(c)
    cols(c,(X>=11)&(X<15)&(Y>=26)&(Y<38),11,'4321',T)
    m=c.ell(1,1,24,27); c.fill(m,BUSH[1]); c.fill(m&c.ell(0,0,21,22),BUSH[2]); c.fill(m&c.ell(3,2,15,13),BUSH[3])
    rng=np.random.RandomState(4); ys,xs=np.where(m)
    for q in rng.permutation(len(ys))[:62]:
        x,y=int(xs[q]),int(ys[q]); d=(x-1)/24+(y-1)/27; t=4 if d<.62 else 3 if d<.95 else 2 if d<1.35 else 0
        if m[y,min(25,x+1)]: c.px(x,y,BUSH[t]); c.px(x+1,y,BUSH[t])
        if t>2 and m[min(39,y+1),min(25,x+2)]: c.px(x+2,y+1,BUSH[max(1,t-2)])
    c.fill(m&(Y>=24),BUSH[0]); c.fill((X>=11)&(X<15)&(Y>=28)&(Y<30),T[1])
    if snow:
        c.fill(m&c.ell(2,-3,23,11),SNOW[1]); c.fill(m&c.ell(3,-4,18,8),SNOW[2])
        for x,y in ((4,11),(9,12),(15,11),(20,10),(7,16),(17,15)): c.rect(x,y,3,1,SNOW[1])
    return c.outline()
def winter():
    c=C(30,14); leaves(c,9,5,[G[0],G[1],G[1],G[2]])
    for x,y,w in ((3,5,5),(12,4,6),(21,5,5),(8,9,4),(18,9,5)): c.rect(x,y,w,2,SNOW[2]); c.rect(x+1,y+2,w-1,1,SNOW[0])
    return c.outline()
BEDS={'bed_h':ball(),'bed_h_w':ball(True),'bed_w':winter(),**{f'bed_{k}_{s}':flowers(k,s) for k in 'abc' for s in range(3)}}
if __name__=='__main__':
    D=os.path.join(HERE,'out_bed','tex','obj'); os.makedirs(D,exist_ok=True)
    for n,o in BEDS.items(): o.save_tex(os.path.join(D,n+'.png'))
    json.dump({n:{'w':o.w,'h':o.h} for n,o in BEDS.items()},open(os.path.join(D,'obj.json'),'w'))
    print({n:(o.w,o.h) for n,o in BEDS.items()})
    if '--sheet' in sys.argv: sheet(list(BEDS.items()),sys.argv[sys.argv.index('--sheet')+1],6,1300)
