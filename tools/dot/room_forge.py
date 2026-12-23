from pix import *
S,T,I,F,P,FL=STONE,TIMB,IRON,FIRE,PLAS,FLOOR
def hearth():
    c=C(62,86)
    # 굴뚝
    courses(c,20,0,44,22,[6,5],[8,6,10],seed=4)
    # 벌어지는 갓 (위 좁고 아래 넓다)
    hood=c.mask([(19,20),(44,20),(55,40),(8,40)]); courses(c,6,20,58,41,[7,6,7],[10,8,12],seed=9,clip=hood)
    # 갓 아래 두툼한 돌 턱
    c.rect(4,40,55,5,S[0]); 
    x=4
    for w in (12,15,13,15): stone(c,x,40,w,5,4,S); x+=w
    # 몸통 기둥
    courses(c,7,45,56,70,[6,7,6],[9,7,11],seed=12)
    # 불구멍 아치
    cx,cy,ro,ri=31.5,59,19,14
    Y,X=np.mgrid[0:c.h,0:c.w]; d=np.hypot(X-cx,(Y-cy)*1.12); up=Y<=cy
    ring=((d<=ro)&up)|((abs(X-cx)<=ro)&(Y>cy)&(Y<70)&(abs(X-cx)>ri)); ring&=(d>ri)|(~up)
    ang=np.degrees(np.arctan2(cy-Y,X-cx)); 
    for k in range(7):   # 쐐기돌 일곱
        a0,a1=180*k/7,180*(k+1)/7; m=ring&up&(ang>=a0)&(ang<a1); c.fill(m,S[4 if k in(3,4,5) else 3])
        edge=m&((ang<a0+4)|(d>ro-1)); c.fill(m&(ang<a0+4.5),S[1]); c.fill(m&(d>ro-1.2)&(ang>=a0+4.5),S[5 if k>=3 else 4]); c.fill(m&(d<ri+1.2)&(ang>=a0+4.5),S[2])
    c.fill(up&(d>ro)&(d<=ro+1),S[1])
    for sx in (int(cx-ro+.5),int(cx+ri+.5)):
        stone(c,sx,60,5,5,3,S); stone(c,sx,65,5,5,2 if sx>31 else 3,S)
    # 안쪽 어둠과 불
    hole=((d<=ri)&up)|((abs(X-cx)<=ri-0.4)&(Y>cy)&(Y<70)); c.fill(hole,'#1d1013')
    back=hole&(d<=ri-2); c.fill(back&(Y>52),'#3a1712'); c.fill(back&(Y>57)&(abs(X-cx)<10),F[0])
    fl=lambda p,col: c.fill(c.mask(p)&hole,col)
    fl([(20,69),(19,62),(22,57),(23,61),(26,53),(28,57),(31,47),(35,55),(37,52),(39,59),(42,57),(43,63),(42,69)],F[2])
    fl([(22,69),(22,63),(24,61),(26,58),(29,60),(31,52),(34,58),(36,57),(38,62),(41,62),(40,69)],F[3])
    fl([(25,69),(25,65),(28,61),(30,63),(32,56),(34,62),(36,61),(38,66),(38,69)],F[4])
    fl([(28,69),(28,66),(31,61),(33,65),(35,65),(35,69)],F[5]); c.rect(30,66,3,2,F[6])
    c.pts([(27,50),(36,48),(39,54)],F[3]); c.pts([(24,54)],F[2])
    # 숯
    for x,y,w in ((18,66,5),(23,67,4),(27,68,5),(33,67,5),(38,66,5),(42,67,3)):
        c.rect(x,y,w,70-y,'#2b1a1c'); c.rect(x+1,y,w-2,1,F[2]); c.px(x+1,y+1,F[1])
    # 앞 턱 (윗면은 밝고, 불빛이 묻는다)
    c.rect(1,70,60,4,S[4]); c.rect(1,70,60,1,S[5]); c.rect(1,73,60,1,S[1])
    for x in (13,28,44): c.rect(x,71,1,2,S[2])
    c.rect(18,70,27,1,F[4]); c.rect(20,71,23,1,F[3]); c.rect(24,72,15,1,'#b0743f')
    # 앞면 돌
    courses(c,2,74,60,85,[6,5],[11,9,13],seed=3,tones=(2,3,2,3))
    # 아치 밑 불빛이 닿은 기둥 모서리
    c.rect(18,64,1,5,'#a8622e'); c.rect(45,64,1,5,'#a8622e')
    c.outline()
    return c
def anvil():
    c=C(38,36)
    # 그루터기: 윗면 나이테, 옆면 껍질 결, 쇠테
    top=c.ell(7,17,30,24); body=c.mask([(7,21),(30,21),(31,33),(29,34),(8,34),(6,33)])
    c.fill(body,T[2])
    for x,k in ((7,4),(8,3),(9,3),(12,1),(15,3),(16,3),(19,1),(23,1),(24,3),(27,1),(29,1),(30,1)): c.fill(body&(np.arange(c.w)[None,:]==x),T[k])
    c.rect(6,27,26,3,I[2]); c.rect(6,27,26,1,I[4]); c.rect(6,29,26,1,I[1]); c.px(10,28,I[5]); c.px(26,28,I[4])
    c.fill(top,T[4]); c.fill(c.ell(10,18,27,23),T[3]); c.fill(c.ell(12,19,25,22),T[4])
    # 모루: 발, 허리, 몸통, 뿔
    foot=[(11,20),(27,20),(27,18),(24,16),(23,13),(29,10),(30,8),(12,8),(13,11),(16,13),(15,16),(11,18)]
    c.poly(foot,I[2]); c.rect(11,20,17,1,I[1]); c.rect(12,18,4,1,I[3]); c.rect(16,12,2,5,I[3]); c.rect(22,13,2,5,I[1]); c.rect(11,21,17,1,T[1])
    c.poly([(12,4),(31,4),(31,9),(13,9)],I[3])          # 앞면
    c.rect(13,8,18,1,I[1]); c.rect(30,5,1,4,I[2])
    c.poly([(12,3),(12,9),(8,8),(4,6),(1,4),(1,3)],I[3]); c.poly([(5,7),(9,8),(12,9),(12,7),(8,6)],I[1])   # 뿔
    c.rect(1,2,11,1,I[5]); c.rect(2,3,10,1,I[4])
    c.rect(12,1,20,3,I[5]); c.rect(12,1,20,1,I[6]); c.rect(12,3,20,1,I[4]); c.rect(27,2,2,1,I[1])     # 윗면과 구멍
    # 달군 쇠
    c.rect(14,0,11,2,F[4]); c.rect(14,0,11,1,F[5]); c.rect(24,0,4,2,F[2]); c.rect(14,2,13,1,F[2])
    b=C(38,38); b.paste(c,0,1); return b.outline()
def barrel():
    c=C(26,32); W=['#2f5a6b','#4b8194','#8fc0c4','#dcefe6']
    body=c.mask([(2,7),(23,7),(24,17),(23,28),(20,30),(5,30),(2,28),(1,17)]); c.fill(body,T[2])
    for x0,x1,k in ((1,3,3),(4,7,4),(8,8,1),(9,12,3),(13,13,1),(14,17,2),(18,18,1),(19,21,2),(22,24,1)):
        c.fill(body&(np.arange(c.w)[None,:]>=x0)&(np.arange(c.w)[None,:]<=x1),T[k])
    for y in (12,24):
        for x in range(1,25):
            if body[y,x] or body[y+1,x]:
                dy=1 if 4<x<21 else 0
                for j,k in ((0,4),(1,2),(2,1)): c.px(x,y+dy+j,I[k if x<17 else max(1,k-1)])
        c.pts([(6,y+1),(7,y+1)],I[6])
    c.fill(c.ell(1,2,24,11),T[1]); c.fill(c.ell(1,1,24,10),T[4]); c.fill(c.ell(3,2,22,9),T[1]); c.fill(c.ell(4,3,21,9),W[0]); c.fill(c.ell(5,4,20,8),W[1])
    c.rect(8,5,6,1,W[2]); c.rect(9,6,3,1,W[3]); c.rect(15,7,3,1,W[2])
    return c.outline()
def coal():
    c=C(26,22); rng=np.random.RandomState(5)
    for x,y,w,h in ((4,3,6,5),(9,1,7,6),(15,2,6,6),(19,5,4,4),(2,6,6,4),(7,5,6,5),(13,5,7,5)):
        c.fill(c.ell(x,y,x+w-1,y+h-1),'#2a2830'); c.rect(x+1,y+1,w-3,1,'#565a68'); c.px(x+1,y+2,'#7d8492'); c.rect(x+1,y+h-1,w-2,1,'#17151b')
    for k in range(3):
        y=9+k*4; c.rect(1,y,24,4,T[3]); c.rect(1,y,24,1,T[4]); c.rect(1,y+3,24,1,T[1]); c.rect(8+k*4,y+1,5,1,T[2]); c.rect(3+k*5,y+2,4,1,T[2])
    for x in (1,22):
        c.rect(x,8,3,13,T[2]); c.rect(x,8,1,13,T[4]); c.rect(x+2,8,1,13,T[1]); c.px(x+1,10,I[4]); c.px(x+1,18,I[4])
    return c.outline()
def bench():
    c=C(56,38)
    c.rect(4,18,48,14,'#2b1a1b')                        # 안쪽 그늘
    c.rect(5,29,46,2,T[3]); c.rect(5,29,46,1,T[4]); c.rect(5,31,46,2,T[1])     # 아래 선반
    for x in (9,15,12): pass
    for x,y in ((10,26),(17,26),(13,23)):                # 쇳덩이
        c.rect(x,y,6,3,I[3]); c.rect(x,y,6,1,I[5]); c.rect(x+5,y+1,1,2,I[2])
    c.poly([(33,28),(45,28),(44,23),(34,23)],T[4]); c.rect(33,28,13,1,T[2]); c.rect(34,23,11,1,T[5]); c.rect(36,25,7,1,T[2])   # 나무통
    for x in (3,48):
        c.rect(x,16,5,20,T[2]); c.rect(x,16,1,20,T[4]); c.rect(x+1,16,1,20,T[3]); c.rect(x+4,16,1,20,T[1]); c.rect(x,35,5,1,T[1])
    # 윗면 널 세 장, 앞 모서리
    for k,y in enumerate((6,9,12)):
        c.rect(1,y,54,3,T[4]); c.rect(1,y,54,1,T[5] if k==0 else T[4]); c.rect(1,y+2,54,1,T[3])
        for x in (9+k*13,30+k*7): c.rect(x,y+1,6,1,T[3])
    c.rect(1,15,54,4,T[2]); c.rect(1,15,54,1,T[5]); c.rect(1,18,54,1,T[1]); 
    for x in (5,50): c.px(x,17,I[4])
    # 만들던 칼
    c.rect(9,9,24,2,I[5]); c.rect(9,9,24,1,I[6]); c.rect(9,11,24,1,T[2]); c.px(8,10,I[5]); c.px(8,11,T[2])
    c.rect(33,7,2,6,'#c79a3e'); c.rect(33,7,1,6,'#ecc968'); c.rect(35,9,6,2,T[1]); c.rect(35,9,6,1,T[2]); c.rect(41,8,2,4,'#c79a3e'); c.px(41,8,'#ecc968')
    # 집게로 물린 바이스
    c.rect(46,2,7,5,I[3]); c.rect(46,2,7,1,I[5]); c.rect(46,6,7,1,I[1]); c.rect(49,2,1,4,I[1]); c.rect(47,7,5,4,I[2]); c.rect(47,7,1,4,I[3]); c.rect(44,4,2,1,I[4])
    return c.outline()
def toolboard():
    c=C(46,30)
    c.rect(1,1,44,5,T[3]); c.rect(1,1,44,1,T[4]); c.rect(1,5,44,1,T[1]); c.rect(9,3,7,1,T[2]); c.rect(27,2,8,1,T[2])
    # 망치
    c.rect(6,4,2,18,T[4]); c.rect(7,4,1,18,T[2]); c.rect(2,20,10,6,I[3]); c.rect(2,20,10,1,I[5]); c.rect(2,25,10,1,I[1]); c.rect(2,21,1,4,I[4]); c.rect(6,21,2,4,I[2])
    # 집게: 긴 손잡이 둘이 아래로 갈수록 모여 못에서 엇갈리고, 짧은 입이 벌어진다
    for y,(l,r) in enumerate([(16,22),(16,22),(16,22),(17,21),(17,21),(17,21),(18,20),(18,20),(18,20)],5):
        c.px(l,y+1,I[4]); c.px(r,y+1,I[3])
    c.rect(18,14,3,3,I[3]); c.px(19,15,I[6])
    c.pts([(17,17),(16,18),(16,19),(16,20),(17,21),(17,22),(18,23)],I[4]); c.pts([(21,17),(22,18),(22,19),(22,20),(21,21),(21,22),(20,23)],I[3])
    # 말편자: 아래가 트인 굽 모양
    U=['..xxxx..','.xxxxxx.','xxx..xxx','xx....xx','xx....xx','xx....xx','xx....xx','.xx..xx.','.xx..xx.']
    for j,row in enumerate(U):
        for i,ch in enumerate(row):
            if ch=='x': c.px(26+i,8+j,I[4] if (j<2 or (i<1) or (i==1 and j>6)) else I[3] if i<4 else I[2])
    c.px(29,8,I[5]); c.px(30,8,I[5]); c.pts([(27,12),(32,12)],I[1]); c.rect(29,5,2,3,I[1])
    # 줄칼
    c.rect(38,4,4,7,T[4]); c.rect(41,4,1,7,T[2]); c.rect(38,10,4,1,I[2]); c.rect(38,11,4,13,I[3]); c.rect(38,11,1,13,I[5]); c.rect(41,11,1,13,I[2]); c.rect(39,24,2,1,I[3])
    for y in range(12,24,2): c.rect(39,y,2,1,I[2])
    return c.outline()
def window():
    c=C(30,30); G=['#4f6d80','#7fa3b1','#b6d0d0','#e6efe0']
    c.rect(2,2,26,22,T[2]); c.rect(2,2,26,1,T[4]); c.rect(2,2,1,22,T[4]); c.rect(27,3,1,21,T[1]); c.rect(3,23,24,1,T[1])
    for x in (5,16):
        for y in (5,14):
            c.rect(x,y,9,7,G[1]); c.rect(x,y,9,1,G[0]); c.rect(x,y,1,7,G[0])
            for k in range(5): c.px(x+6-k,y+1+k,G[2]); c.px(x+7-k,y+1+k,G[2])
            c.pts([(x+3,y+3),(x+2,y+4)],G[3])
    c.rect(0,24,30,4,T[3]); c.rect(0,24,30,1,T[5]); c.rect(0,27,30,1,T[1])
    return c.outline()
def room(w=5,h=4,TS=32,top=24):
    """방 하나: 벽(위 top + 한 칸), 바닥 돌판, 옆 기둥, 앞 문턱"""
    W,H=w*TS,h*TS; m=8; c=C(W+m*2,H+top+m+10); ox,oy=m,top+4; rng=np.random.RandomState(11)
    # 바닥: 넓적한 돌판, 대비 낮게
    y=oy+TS-2; r=0
    c.rect(ox,y,W,H-TS+2,FL[1])
    while y<oy+H:
        hh=min([15,17,16][r%3],oy+H-y); x=ox-rng.randint(4,20)
        while x<ox+W:
            ww=rng.choice([19,23,27,31]); a,b=max(x,ox),min(x+ww-1,ox+W); t=int(rng.choice([2,2,3,3,3]))
            if b-a>=1:
                c.rect(a,y,b-a,hh-1,FL[t]); c.rect(a,y,b-a,1,FL[t+1]); c.rect(a,y+hh-2,b-a,1,FL[t-1] if b-a>4 else FL[t])
                if a==x: c.rect(a,y+1,1,hh-3,FL[t+1]); c.px(a,y,FL[1])
                if b==x+ww-1: c.px(b-1,y,FL[1]); c.px(b-1,y+hh-2,FL[1])
                if b-a>14 and y+14<oy+H and rng.rand()<.22:                        # 금
                    q=a+rng.randint(4,b-a-7); z=y+rng.randint(4,8)
                    c.pts([(q,z),(q+1,z),(q+2,z+1),(q+3,z+2),(q+4,z+2)],FL[t-1])
            x+=ww
        y+=hh; r+=1
    # 벽: 회반죽 + 아래 돌단 + 나무 기둥 · 보
    wy=oy-top; wh=top+TS-2
    c.rect(ox,wy,W,wh,P[2])
    for x,y0,l in ((20,14,9),(52,20,7),(90,9,8),(131,18,10),(70,28,6),(112,25,8)): c.rect(ox+x,wy+y0,l,1,P[1]); c.rect(ox+x+2,wy+y0+1,l-4,1,P[1]); c.rect(ox+x+1,wy+y0-1,l-5,1,P[3])
    courses(c,ox,wy+wh-17,ox+W,wy+wh,[6,6,5],[13,10,16,11],seed=21,tones=(2,3,3,2,3))
    beam(c,ox,wy+wh-20,W,3)
    c.rect(ox,wy+wh-17,W,1,S[0])
    beam(c,ox,wy,W,7); c.rect(ox,wy+7,W,1,P[0]); c.rect(ox,wy+8,W,1,P[1])
    for x in (0,66,W-6): beam(c,ox+x,wy+7,6,wh-27,True); c.rect(ox+x+6,wy+8,1,wh-28,P[1]) if x<W-6 else None
    c.rect(ox,wy+wh,W,2,FL[0]); c.rect(ox,wy+wh+2,W,1,FL[1])              # 벽 밑 그늘
    # 옆벽 · 위 끝 · 앞 벽 윗면(문 자리 비움)
    for x in (ox-6,ox+W):
        c.rect(x,wy-2,6,H+top+6,S[1]); c.rect(x+1,wy-1,4,H+top+4,S[2]); c.rect(x+1,wy-1,1,H+top+4,S[3])
        for y in range(wy+6,oy+H,13): c.rect(x+1,y,4,1,S[1])
    c.rect(ox-6,wy-4,W+12,4,S[1]); c.rect(ox-5,wy-3,W+10,2,S[3]); 
    d0=ox+(W-TS)//2
    for a,b in ((ox-6,d0),(d0+TS,ox+W+6)):
        c.rect(a,oy+H-2,b-a,7,S[1]); x=a+1; k=0
        while x<b-1:
            ww=min([14,11,16][k%3],b-1-x); 
            if ww>2: stone(c,x,oy+H-1,ww-1,5,3 if k%2 else 4,S)
            x+=ww;k+=1
    c.rect(d0,oy+H-1,TS,5,T[2]); c.rect(d0,oy+H-1,TS,1,T[4]); c.rect(d0,oy+H+3,TS,1,T[1]); c.rect(d0+9,oy+H+1,8,1,T[1])
    c.outline(pad=0); c.a[oy+H+6:]=0; return c,ox,oy
def shadow(c,x,y,w,h,drop=1):
    """바닥에 붙은 짙은 그늘: 색을 한 톤만 낮춘다"""
    m={rgb(FL[i])[:3]:rgb(FL[max(0,i-drop)]) for i in range(5)}
    e=c.ell(x,y,x+w-1,y+h-1)
    for j,i in zip(*np.where(e)):
        k=tuple(int(v) for v in c.a[j,i,:3])
        if k in m: c.a[j,i]=m[k]
def warm(c,cx,cy,rx,ry):
    """화덕 불빛이 바닥에 닿은 자리: 두 단계"""
    W1=['#48383a','#594643','#69524b','#785f53','#866c5c']; m={rgb(FL[i])[:3]:rgb(W1[i]) for i in range(5)}
    for j,i in zip(*np.where(c.ell(cx-rx,cy-ry,cx+rx,cy+ry))):
        k=tuple(int(v) for v in c.a[j,i,:3])
        if k in m: c.a[j,i]=m[k]
ITEMS=[('hearth',33,64),('barrel',78,63),('bench',131,63),('anvil',112,97),('coal',17,125)]
def scene(items=True):
    c,ox,oy=room(); at=lambda o,x,y: c.paste(o,ox+x-o.w//2,oy+y-o.h)
    c.paste(window(),ox+75,oy-14); c.paste(toolboard(),ox+110,oy-14)
    warm(c,ox+33,oy+64,24,10)
    shadow(c,ox+66,oy+59,25,7); shadow(c,ox+103,oy+58,58,8); shadow(c,ox+96,oy+91,36,9); shadow(c,ox+4,oy+119,28,7)
    if items:
        for n,x,y in ITEMS: at(globals()[n](),x,y)
    return c
if __name__=='__main__':
    import sys
    D=sys.argv[1]+'/'
    for n,f in (('hearth',hearth),('anvil',anvil),('barrel',barrel),('coal',coal),('bench',bench),('toolboard',toolboard),('window',window)): f().save(D+n+'.png')
    scene(False).save(D+'room_bg.png'); s=scene(); s.save(D+'room.png'); s.save(D+'room_x5.png',5,'#8e9248'); print(s.w,s.h)
