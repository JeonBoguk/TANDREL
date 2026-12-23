"""건물 안: 이어 붙이는 벽 · 바닥 · 테두리 조각, 벽걸이, 가구. 본보기 방(room_forge.py)과 같은 손으로 찍는다.
  python tools/dot/room.py            → out_room/tex/room, out_room/tex/furn 에 그림과 json
  python tools/dot/room.py <폴더>     → 거기에 확대한 표와 방 모형도 찍는다 (눈으로 볼 것)
시점은 정면: 가구는 밝은 윗면 띠 + 앞면. 빛은 왼쪽 위."""
import os,sys,json
from pix import *
import room_forge as RF
S,T,I,F,P,FL,L=STONE,TIMB,IRON,FIRE,PLAS,FLOOR,LIME
HERE=os.path.dirname(os.path.abspath(__file__)); DST=os.path.join(HERE,'out_room','tex')
# 공통 색 사이에 놓이게 고른 색 (어두움 → 밝음)
WF=['#36292a','#46342f','#574237','#634c3f','#715747']            # 널바닥: 가구(TIMB)보다 어둡고 탁하다
TF=['#5f5a55','#77706a','#8b847a','#968f84','#a39c90']            # 신전 바닥: 밝은 돌판
RED=['#4e1c22','#8a3032','#b8483e','#d8745a']; BLUE=['#22304c','#35507a','#4f77a2','#86abc6']; PURP=['#3a294a','#5a4270','#7e619a','#a88cc0']
GOLD=['#6e4a20','#ae7c30','#dcae48','#f8dc8c']; CREAM=['#a08c75','#cdbb9a','#e8dcbe','#f8f0da']; CLAY=['#5a2a22','#8e4a34','#b86a48','#d8946a']
CS=['#25252e','#3a3b47','#4f515f','#656978','#7d8290','#9aa0aa','#bcc2c6']      # 마탑 돌: 푸른 잿빛
CF=['#292934','#32323e','#3c3d49','#474854','#535561']              # 마탑 바닥
EL={'fire':'#e07040','frost':'#8fd0f0','earth':'#c89a54','wind':'#b8e0c0','verdant':'#6cbf5a','light':'#fff0b0'}   # 속성 빛깔 (game/pack-magic.js, 대지는 유리에서 흐려 보여 밝혔다)
BRK=['#3a2426','#54322e','#6e4038','#824c40','#965e4e','#a87060']; GRN=[LEAF[1],LEAF[2],LEAF[3],LEAF[4]]
col=lambda c,x0,x1: (np.arange(c.w)[None,:]>=x0)&(np.arange(c.w)[None,:]<=x1)
row=lambda c,y0,y1: (np.arange(c.h)[:,None]>=y0)&(np.arange(c.h)[:,None]<=y1)
# ------------------------------------------------------------------ 이어 붙이는 조각
def wpx(c,x,y,k): c.px(x%c.w,y%c.h,k)
def wrect(c,x,y,w,h,k):
    for j in range(h):
        for i in range(w): wpx(c,x+i,y+j,k)
def slabs(c,rows,R,joint,crack=(),chip=True):
    """돌판 바닥: rows=[(높이, 시작 x, [(너비, 톤)...])...]. 폭의 합 = 그림 폭, 높이의 합 = 그림 높이라 사방으로 이어진다"""
    c.rect(0,0,c.w,c.h,joint); y=0
    for h,x,ws in rows:
        assert sum(w for w,_ in ws)==c.w
        for w,t in ws:
            wrect(c,x,y,w-1,h-1,R[t]); wrect(c,x,y,w-1,1,R[t+1]); wrect(c,x,y+1,1,h-3,R[t+1]); wrect(c,x,y+h-2,w-1,1,R[t-1])
            if chip: wpx(c,x,y,joint); wpx(c,x+w-2,y,joint); wpx(c,x+w-2,y+h-2,joint)
            x+=w
        y+=h
    assert y==c.h
    for x,y,t in crack:
        for a,b in ((0,0),(1,0),(2,1),(3,2),(4,2)): wpx(c,x+a,y+b,R[t])
    return c
def floor_flag():
    return slabs(C(128,96),[(15,0,[(27,3),(31,2),(23,3),(19,3),(28,2)]),(17,13,[(31,3),(19,2),(27,3),(28,3),(23,2)]),(16,-8,[(28,2),(27,3),(31,3),(23,2),(19,3)]),
        (15,10,[(23,3),(31,3),(19,2),(28,3),(27,3)]),(17,-4,[(31,2),(28,3),(23,3),(27,2),(19,3)]),(16,7,[(19,3),(27,2),(31,3),(28,3),(23,2)])],FL,FL[1],crack=((70,21,2),(20,52,2),(84,71,1)))
def floor_wood():
    """널마루: 여덟 칸 널 열두 줄. 줄무늬가 튀지 않게 널 사이 틈은 한 톤만 낮춘다"""
    c=C(128,96); tone=[3,2,3,3,2,3,2,3,3,2,3,3]; cut=[(18,82),(50,116),(4,70),(36,98),(60,122),(12,88),(44,106),(26,76),(58,124),(8,66),(40,110),(30,92)]
    grain=[(30,11),(92,9),(62,13),(10,9),(76,11),(48,9),(118,11),(86,13),(20,9),(100,9),(70,13),(6,11)]
    for r in range(12):
        y=r*8; t=tone[r]; a,b=cut[r]
        for x0,x1,q in ((a,b,t),(b,a+128,5-t if r%3==1 else t)):
            wrect(c,x0,y,x1-x0,8,WF[q]); wrect(c,x0,y,x1-x0,1,WF[q+1]); wrect(c,x0,y+7,x1-x0,1,WF[1]); wrect(c,x0,y,1,7,WF[1]); wpx(c,x0+2,y+3,WF[1]); wpx(c,x1-2,y+3,WF[1])
        g,l=grain[r]
        while any((q-z)%128<l+3 for q in (a,b) for z in (g-1,g+60)): g=(g+3)%128      # 결이 널 이음매를 넘지 않게
        wrect(c,g,y+3,l,1,WF[t-1]); wrect(c,g+3,y+4,l-5,1,WF[t-1]); g=(g+61)%128; wrect(c,g,y+5,l-3,1,WF[t-1])
    return c
def floor_temple():
    """윤을 낸 큰 돌판: 두 톤 바둑, 네 귀가 만나는 자리에 작은 마름모"""
    c=C(128,96); c.rect(0,0,128,96,TF[1])
    for j in range(4):
        for i in range(4):
            x,y,t=i*32,j*24,3 if (i+j)%2 else 2; c.rect(x,y,31,23,TF[t]); c.rect(x,y,31,1,TF[t+1]); c.rect(x,y,1,22,TF[t+1]); c.rect(x,y+22,31,1,TF[t-1])
            if (i*3+j)%5==1:
                for k in range(7): c.px(x+20-k,y+5+k,TF[t+1]); c.px(x+21-k,y+5+k,TF[t+1])
                for k in range(4): c.px(x+23-k,y+7+k,TF[t+1])
    for j in range(4):
        for i in range(4):
            for dy in range(-3,4):
                for dx in range(-3,4):
                    d=abs(dx)+abs(dy)
                    if d<=3: wpx(c,i*32-1+dx,j*24-1+dy,TF[0] if d==3 else TF[1] if dx+dy>0 else TF[2])
    return c
def floor_tower():
    """마탑 바닥: 푸른 돌판에 옅은 쇠줄로 새긴 고리. 마탑 바닥(4×3칸)이 이 그림 한 장과 꼭 맞아 고리가 방 가운데 온다"""
    c=slabs(C(128,96),[(16,0,[(32,2),(24,3),(40,2),(32,3)]),(16,16,[(28,3),(36,2),(32,3),(32,2)]),(16,-6,[(30,2),(34,3),(26,2),(38,3)]),(16,10,[(36,3),(28,2),(36,3),(28,2)]),(16,-2,[(26,3),(38,2),(30,3),(34,2)]),(16,18,[(32,2),(30,3),(36,2),(30,3)])],CF,CF[1])
    Y,X=np.mgrid[0:96,0:128]; X=X-63.5; Y=(Y-47.5)/.75; d=np.hypot(X,Y); A,B,D='#575a72','#63667f','#30313e'
    ring=lambda r,w=1.0: abs(d-r)<w
    c.fill(abs(d-43.4)<.6,D); c.fill(ring(45.5,1.3),A); c.fill(ring(45.5,1.3)&(Y+X*.4<-6),B); c.fill(ring(35,.8),A)
    a=np.degrees(np.arctan2(Y,X))%360
    for k in range(24):                                                            # 두 고리 사이 눈금, 여덟 자리는 마름모
        t=math.radians(k*15); q=(X*math.cos(t)+Y*math.sin(t)); p=(-X*math.sin(t)+Y*math.cos(t)); c.fill((abs(q-39.4)+abs(p)<3.3) if k%3==0 else (abs(p)<.8)&(abs(q-39.4)<1.6),B if k%3==0 else A)
    for L0,off in ((21,45),(33,0)):                                                # 가운데 여덟 갈래 별: 갈래마다 반은 밝고 반은 어둡다
        for k in range(4):
            t=math.radians(k*90+off); q=X*math.cos(t)+Y*math.sin(t); p=-X*math.sin(t)+Y*math.cos(t); m=(q>0)&(abs(p)<=(L0-q)*(7.5/L0))&(abs(p)<=q*1.0+.6); c.fill(m,A if off else B); c.fill(m&(p>0),D if off else A)
    c.fill(d<4.6,D); c.fill(d<3.2,B); return c
# 벽: 너비 64, 높이 52. 0~6 위 보, 7~31 벽, 32~34 띠, 35~51 돌단
def topbeam(c,under,under2):
    c.rect(0,0,64,7,T[2]); c.rect(0,0,64,1,T[4]); c.rect(0,1,64,1,T[3]); c.rect(0,6,64,1,T[1]); c.rect(5,3,8,1,T[1]); c.rect(24,4,6,1,T[1]); c.rect(43,2,9,1,T[1]); c.rect(47,3,4,1,T[1])
    c.rect(0,7,64,1,under); c.rect(0,8,64,1,under2)
def rail(c,y,h=3):
    c.rect(0,y,64,h,T[2]); c.rect(0,y,64,1,T[4]); c.rect(0,y+1,64,1,T[3]); c.rect(0,y+h-1,64,1,T[1]); c.rect(18,y+1,7,1,T[2]); c.rect(49,y+1,5,1,T[2])
def wstone(c,x,y,w,h,t,R):
    """이어지는 벽의 돌 하나"""
    for j in range(h):
        for i in range(w):
            if i in(0,w-1) and j in(0,h-1) and w>4 and h>3: continue
            k=t-1 if (j==h-1 or i==w-1) else t+1 if (j==0 or (i==0 and j<h-2)) else t
            c.px((x+i)%c.w,y+j,R[max(0,min(len(R)-1,k))])
def wcourse(c,y,h,x,ws,R=S,mortar=None):
    c.rect(0,y,64,h,mortar or R[0]); assert sum(abs(w) for w,_ in ws)==64
    for w,t in ws: wstone(c,x,y,w-1,h-1,t,R); x+=w
def foot(c,y=35):
    """돌단 세 줄: 맨 아랫줄은 바닥에 닿아 어둡다"""
    c.rect(0,y,64,17,S[0])
    wcourse(c,y+1,6,3,[(14,3),(18,2),(11,3),(21,4)]); wcourse(c,y+7,6,-5,[(17,3),(12,4),(20,3),(15,2)]); wcourse(c,y+13,4,6,[(13,2),(19,3),(16,2),(16,3)])
def wall_plaster():
    c=C(64,52); c.rect(0,0,64,52,L[1])
    B,D='#b8a68c','#a6947b'; U='#c6b599'
    for x,y,l in ((4,14,9),(15,25,8),(40,12,8),(47,21,11),(8,20,5)): c.rect(x,y,l,1,D); c.rect(x+2,y+1,l-4,1,D); c.rect(x+1,y-1,l-4,1,U)
    c.rect(36,28,6,1,U); c.rect(20,16,5,1,U); c.rect(56,27,5,1,U)
    c.rect(29,7,6,25,T[2]); beam(c,29,7,6,25,True); c.rect(35,8,1,24,D)            # 기둥은 칸 경계에: 두 칸짜리 물건이 기둥 사이에 든다
    topbeam(c,L[0],D); beam(c,29,7,6,25,True); c.rect(29,7,6,1,T[1]); rail(c,32); foot(c); return c
def wall_stone():
    c=C(64,52); Q=['#453d3b','#4f4641','#5a5049','#655a50','#716558','#7d7061']                    # 화덕보다 잔잔한 돌
    c.rect(0,0,64,52,Q[0])
    for y,h,x,ws in ((7,8,0,[(19,3),(15,2),(17,3),(13,3)]),(15,9,-6,[(16,3),(20,3),(12,2),(16,4)]),(24,9,4,[(18,2),(13,3),(19,3),(14,3)])): wcourse(c,y,h,x,ws,Q)
    topbeam(c,S[0],Q[0])
    c.rect(0,33,64,4,S[1]); x=0                                                     # 허리 돌띠
    for w in (22,20,22): c.rect(x,33,w-1,3,S[4]); c.rect(x,33,w-1,1,S[5]); c.rect(x,35,w-1,1,S[2]); x+=w
    c.rect(0,36,64,16,S[0]); wcourse(c,37,8,-4,[(18,3),(14,2),(17,3),(15,4)]); wcourse(c,45,7,5,[(15,2),(19,3),(14,2),(16,3)]); return c
def wall_plank():
    c=C(64,52)
    for k in range(8):
        x=k*8; t=[2,2,3,2,2,3,2,2][k]; c.rect(x,7,8,25,T[t]); c.rect(x,7,1,25,T[t+1]); c.rect(x+7,7,1,25,T[1]); g=[11,18,13,21,10,16,23,14][k]; c.rect(x+3,g,1,6,T[t-1]); c.rect(x+4,g+3,1,5,T[t-1])
        c.px(x+3,29,I[1])
    topbeam(c,T[0],T[1]); rail(c,32); foot(c); return c
def wall_log():
    c=C(64,52); R=['#3a2016','#55311f','#6e4229','#86552f','#9d6a3e','#b58352']
    for r in range(4):
        y=7+r*7;
        for j,t in enumerate((4,5,4,3,3,2,0)): c.rect(0,y+j,64,1,R[t])
        for q,l in (((r*23+6)%64,9),((r*23+38)%64,7)): wrect(c,q,y+3,l,1,R[2]); wrect(c,q+l+2,y+2,4,1,R[3])
        q=(r*29+20)%64; wrect(c,q,y+2,3,2,R[2]); wpx(c,q+1,y+2,R[0])
    topbeam(c,R[0],R[2]); c.rect(0,35,64,1,R[0]); foot(c); return c
def wall_brick():
    c=C(64,52); c.rect(0,7,64,25,BRK[1]); tn=[3,2,3,3,4,3,2,3]
    for r in range(6):
        y=7+r*4+1;
        for k in range(8):
            x=k*8-(4 if r%2 else 0); t=tn[(k*3+r*5)%8]; wrect(c,x,y,7,3,BRK[t]); wrect(c,x,y,7,1,BRK[min(5,t+1)]); wrect(c,x+6,y+1,1,2,BRK[t-1]); wrect(c,x,y+2,7,1,BRK[t-1])
    topbeam(c,BRK[0],BRK[1]); rail(c,32); foot(c); return c
def wall_tower():
    """마탑 벽: 이빨 처마, 잔잔한 푸른 돌, 금별 박은 남색 띠, 돌단"""
    c=C(64,52); Q=['#3d3f4b','#494b58','#555866','#606473','#6b7080','#787d8c']; c.rect(0,0,64,52,Q[0])
    for y,h,x,ws in ((8,7,0,[(18,3),(15,2),(17,3),(14,4)]),(15,9,-7,[(16,3),(19,2),(13,3),(16,4)]),(24,9,5,[(17,2),(14,3),(18,3),(15,2)])): wcourse(c,y,h,x,ws,Q)
    c.rect(0,0,64,4,CS[4]); c.rect(0,0,64,1,CS[6]); c.rect(0,3,64,1,CS[2]); c.rect(0,4,64,4,CS[0]); c.rect(0,8,64,1,Q[1])
    for x in range(0,64,8): c.rect(x+1,4,5,3,CS[3]); c.rect(x+1,4,1,3,CS[5]); c.rect(x+5,4,1,3,CS[2]); c.rect(x+1,6,5,1,CS[1])
    for x in (21,53): c.rect(x,0,1,3,CS[2])
    c.rect(0,32,64,6,CS[0]); c.rect(0,32,64,1,CS[5]); c.rect(0,33,64,4,'#2b2c50'); c.rect(0,33,64,1,'#222242'); c.rect(0,37,64,1,CS[2])
    for x in range(8,64,16): c.rect(x-1,34,3,1,GOLD[2]); c.rect(x-1,35,3,1,GOLD[1]); c.px(x-2,35,GOLD[1]); c.px(x+2,34,GOLD[1]); c.px(x,33,GOLD[2]); c.px(x,36,GOLD[1]); c.px(x,34,GOLD[3])
    for x in range(0,64,16): c.rect(x,34,1,2,BLUE[3])
    c.rect(0,38,64,14,CS[0]); wcourse(c,38,7,-4,[(18,3),(14,2),(17,3),(15,4)],CS); wcourse(c,45,7,5,[(15,2),(19,3),(14,2),(16,3)],CS); return c
def side(right=False):
    """옆벽 윗면: 바깥 둘레 선, 돌 두 개가 세로로 되풀이"""
    c=C(7,26); c.rect(0,0,7,26,S[0]); c.rect(0,0,1,26,OUT)
    for y,h,t in ((0,12,3),(13,12,2)): c.rect(1,y,5,h,S[t]); c.rect(1,y,1,h,S[t+1]); c.rect(1,y,5,1,S[t+1]); c.rect(5,y+1,1,h-1,S[t-1]); c.rect(1,y+h-1,5,1,S[t-1])
    if right:
        c.a=c.a[:,::-1].copy();
        for y,h,t in ((0,12,3),(13,12,2)): c.rect(1,y,1,h,S[t+1]); c.rect(5,y+1,1,h-1,S[t-1]); c.px(5,y,S[t])
    return c
def cap():
    """위 테두리: 0번과 13번 칸이 돌 이음매라, 왼쪽 끝과 오른쪽 끝(너비 = 32의 배수 + 14)이 저절로 닫힌다"""
    c=C(32,5); c.rect(0,0,32,5,S[0]); c.rect(0,0,32,1,OUT)
    for x,w,t in ((1,12,3),(14,18,2)): c.rect(x,1,w,3,S[t]); c.rect(x,1,w,1,S[t+1]); c.rect(x+w-1,2,1,2,S[t-1])
    c.rect(0,0,1,5,OUT); c.rect(13,0,1,5,OUT); return c
def front():
    c=C(32,9); c.rect(0,0,32,9,S[0]); c.rect(0,0,32,1,OUT); c.rect(0,8,32,1,OUT)
    for x,w,t in ((1,12,4),(14,18,3)): c.rect(x,1,w,4,S[t]); c.rect(x,1,w,1,S[5]); c.rect(x+w-1,2,1,3,S[t-1]); c.rect(x,5,w,3,S[t-2]); c.rect(x,5,w,1,S[t-1]); c.rect(x+w-1,5,1,3,S[t-3])
    c.rect(0,0,1,9,OUT); c.rect(13,0,1,9,OUT); return c
def sill():
    c=C(32,9); c.rect(0,0,32,9,OUT)
    c.rect(1,0,30,8,T[2]); c.rect(1,0,30,1,T[4]); c.rect(1,1,30,3,T[3]); c.rect(1,4,30,1,T[1]); c.rect(1,5,30,3,T[2]); c.rect(1,5,30,1,T[3]); c.rect(1,7,30,1,T[1])
    c.rect(7,2,9,1,T[2]); c.rect(20,3,6,1,T[2]); c.rect(12,6,7,1,T[1]);
    for x in (3,28): c.px(x,2,I[4])
    return c
# ------------------------------------------------------------------ 벽걸이
def shelfboard(c,x,y,w,br=True):
    """벽 선반 널: 밝은 윗면 두 줄, 앞면, 받침 둘"""
    c.rect(x,y,w,1,T[5]); c.rect(x,y+1,w,2,T[3]); c.rect(x,y+3,w,1,T[1])
    if br:
        for q in (x+4,x+w-7): c.rect(q,y+4,3,2,T[2]); c.rect(q,y+4,1,2,T[4]); c.rect(q,y+6,2,1,T[1])
def bottle(c,x,y,R,w=5,h=11,neck=3,label=True):
    """병 하나 (바닥이 y). R=[어두움, 바탕, 밝음, 반짝임]"""
    t=y-h; m=w//2; c.rect(x+m-1,t,3,2,T[4]); c.rect(x+m-1,t+2,3,neck,R[1]); c.rect(x+m-1,t+2,1,neck,R[2]); c.rect(x,t+2+neck,w,h-2-neck,R[1]); c.px(x,t+2+neck,R[0]); c.px(x+w-1,t+2+neck,R[0])
    c.rect(x,t+3+neck,1,h-3-neck,R[2]); c.rect(x+w-1,t+3+neck,1,h-3-neck,R[0]); c.px(x+1,t+3+neck,R[3])
    if label: c.rect(x+1,y-4,w-2,2,CREAM[2])
def shelf_bottles():
    c=C(56,30); shelfboard(c,1,13,54,False); shelfboard(c,1,26,54,False)
    c.rect(2,1,52,12,T[1]); c.rect(2,17,52,9,T[1]);
    for x in (1,53): c.rect(x,0,2,29,T[3]); c.rect(x,0,1,29,T[4])
    c.rect(1,0,54,1,T[4]); c.rect(3,1,50,1,T[0]); c.rect(3,17,50,1,T[0])
    G=['#22402e','#3c6a44','#5f9560','#b4d49a']; B=['#3d2216','#6e4022','#a0642e','#e0b070']; Rr=['#4a1a20','#86303a','#b85050','#f0b0a0']; Bl=['#22324e','#3c5c86','#6488b0','#cfe4ec']; Y=['#7a4f1e','#c08a34','#e4b850','#fbeeb0']
    x=5
    for R,w,h,n in ((G,5,11,3),(Rr,6,9,2),(B,5,11,4),(Bl,5,10,3),(Y,6,9,2),(G,5,11,3),(B,5,10,3)): bottle(c,x,13,R,w,h,n); x+=w+(2 if w==5 else 1)
    # 아래 칸: 작은 통, 잔, 단지
    for x in (5,16): c.rect(x,18,10,8,T[3]); c.rect(x,18,1,8,T[4]); c.rect(x+9,18,1,8,T[1]); c.rect(x,20,10,1,I[3]); c.rect(x,24,10,1,I[2]); c.fill(c.ell(x+3,20,x+6,23),T[4]); c.px(x+4,22,T[0]); c.px(x+5,22,T[0])
    for x in (28,34): c.rect(x,21,4,5,I[4]); c.rect(x,21,1,5,I[6]); c.rect(x+3,22,1,4,I[3]); c.rect(x,20,4,1,I[5])
    for x,R in ((40,CLAY),(46,CLAY)): c.rect(x,20,5,6,R[2]); c.rect(x,20,1,6,R[3]); c.rect(x+4,20,1,6,R[1]); c.rect(x+1,18,3,2,R[1]); c.rect(x+1,18,3,1,R[3])
    return c.outline()
def mug_rack():
    c=C(40,22); c.rect(1,1,38,5,T[3]); c.rect(1,1,38,1,T[5]); c.rect(1,5,38,1,T[1]); c.rect(9,3,7,1,T[2]); c.rect(26,2,6,1,T[2])
    for i,x in enumerate((3,15,27)):
        c.rect(x+4,5,2,4,I[3]); c.px(x+4,5,I[5])
        c.rect(x,9,8,11,T[4]); c.rect(x,9,1,11,T[5]); c.rect(x+3,10,1,10,T[3]); c.rect(x+6,9,2,11,T[2]); c.rect(x,8,8,1,T[1]); c.rect(x,11,8,1,I[4]); c.rect(x,17,8,1,I[3]); c.px(x+1,11,I[6])
        c.rect(x+8,11,2,1,T[4]); c.rect(x+9,12,1,4,T[2]); c.rect(x+8,16,2,1,T[2])
    return c.outline()
SUN=['...x...','.x.x.x.','..xxx..','xxx.xxx','..xxx..','.x.x.x.','...x...']
def tapestry():
    """신전 걸개: 남색 천에 금빛 해"""
    c=C(26,40); c.rect(0,1,26,2,T[4]); c.rect(0,2,26,1,T[2]); c.rect(0,0,2,4,GOLD[2]); c.rect(24,0,2,4,GOLD[1]); c.px(0,0,GOLD[3]); c.px(24,0,GOLD[3])
    c.rect(3,3,20,29,BLUE[1]); c.rect(3,3,2,29,BLUE[2]); c.rect(21,3,2,29,BLUE[0]); c.rect(3,3,20,1,BLUE[0])
    for x in (9,16): c.rect(x,5,1,5,BLUE[0]); c.rect(x,25,1,6,BLUE[0])
    c.rect(5,5,1,24,GOLD[2]); c.rect(20,5,1,24,GOLD[1]); c.rect(5,28,16,1,GOLD[2])
    Y,X=np.mgrid[0:c.h,0:c.w]; cx,cy=12.5,15.5; d=np.hypot(X-cx,Y-cy); c.fill(d<=3.2,GOLD[2]); c.fill((d<=3.2)&(X+Y<cx+cy-1),GOLD[3]);
    for dx,dy,l in ((0,1,3),(0,-1,3),(1,0,3),(-1,0,3)):
        for k in range(l):
            q=5+k; c.px(int(cx+dx*q+(0 if dx>=0 else 1)),int(cy+dy*q+(0 if dy>=0 else 1)),GOLD[2]); c.px(int(cx+dx*q+(1 if dx<=0 else 0)),int(cy+dy*q+(1 if dy<=0 else 0)),GOLD[2])
    for a,b in ((1,1),(1,-1),(-1,1),(-1,-1)): c.px(int(cx+a*4+.5),int(cy+b*4+.5),GOLD[2]); c.px(int(cx+a*5+.5),int(cy+b*5+.5),GOLD[1])
    for x in range(3,23): c.rect(x,32,1,3 if x%4 in(0,1) else 2,GOLD[2] if x%2 else GOLD[1])
    return c.outline()
def banner():
    """길드 깃발: 붉은 천에 갈매기 줄 방패, 아래는 제비 꼬리"""
    c=C(26,30); c.rect(0,1,26,2,T[4]); c.rect(0,2,26,1,T[2]); c.rect(0,0,2,4,I[4]); c.rect(24,0,2,4,I[3])
    m=c.mask([(3,3),(22,3),(22,28),(13,23),(12,23),(3,28)]); c.fill(m,RED[1]); c.fill(m&col(c,3,4),RED[2]); c.fill(m&col(c,21,22),RED[0]); c.rect(3,3,20,1,RED[0])
    c.rect(5,4,1,21,GOLD[1]); c.rect(20,4,1,21,GOLD[1])
    s=c.mask([(8,6),(17,6),(17,13),(13,18),(12,18),(8,13)]); c.fill(s,CREAM[2]); c.fill(s&col(c,15,17),CREAM[1]); c.rect(8,6,10,1,CREAM[3])
    for k in range(5): c.rect(8+k,13-k,1,3,BLUE[1]); c.rect(17-k,13-k,1,3,BLUE[1])
    return c.outline()
def stained_window():
    """신전 색유리: 납선으로 가른 아치 창. 가운데 해, 아래 언덕"""
    c=C(46,38); Y,X=np.mgrid[0:c.h,0:c.w]; cx=22.5
    def arch(r,top,bot,rx=1.0): return ((np.hypot((X-cx)/rx,Y-(top+r))<=r+.3)&(Y<=top+r))|((abs(X-cx)<=r*rx)&(Y>top+r)&(Y<=bot))
    o=arch(20.5,1,33); g=arch(16.5,5,31); c.fill(o,S[3]); c.fill(o&~arch(19.5,2,33),S[4]); c.fill(o&(X>cx+14)&~arch(19.5,2,33),S[1])
    a=np.degrees(np.arctan2(21.5-Y,X-cx))
    for k in range(1,8): c.fill(o&~g&(Y<=21)&(abs(a-180*k/8)<1.6),S[1])
    for y in (26,): c.fill(o&~g&(Y==y),S[1])
    c.fill(arch(17.5,4,32),OUT)
    d=np.hypot(X-cx,Y-17); K=((a2:=np.degrees(np.arctan2(17-Y,X-cx)))%45)
    sect=((a2+360)%360//45).astype(int); pal=[BLUE[2],'#5f8fb8',BLUE[2],'#5f8fb8',PURP[2],BLUE[2],PURP[2],BLUE[2]]
    for k in range(8): c.fill(g&(sect==k),pal[k])
    c.fill(g&(X+Y<cx+2)&(sect<4),'#8fbad0')
    c.fill(g&(d>6.5)&((K<360/(2*3.1416*np.maximum(d,1))*.55)|(K>45-360/(2*3.1416*np.maximum(d,1))*.55)),OUT)     # 납선 살
    c.fill(g&(d<=7.4),OUT); c.fill(d<=6.4,GOLD[2]); c.fill((d<=6.4)&(X+Y<cx+16),GOLD[3]); c.fill((d<=6.4)&(X+Y>cx+22),GOLD[1]); c.fill(d<=2.6,'#fffbe2')
    h=g&(Y>=25+np.abs(X-cx)*-.12+2); c.fill(g&(Y>=26-np.abs(X-cx)*.12)&(Y<27-np.abs(X-cx)*.12),OUT); h=g&(Y>=27-np.abs(X-cx)*.12); c.fill(h,LEAF[2]); c.fill(h&(X<cx-6),LEAF[3]); c.fill(h&(X>cx+7),LEAF[1]); c.fill(h&((X==16)|(X==29)),OUT)
    c.rect(0,33,46,4,S[3]); c.rect(0,33,46,1,S[5]); c.rect(0,36,46,1,S[1]); c.rect(14,34,1,2,S[2]); c.rect(31,34,1,2,S[2])
    return c.outline()
def map_board():
    """지도판: 나무 틀에 양피지 지도. 강, 숲, 산, 붉은 표시"""
    c=C(52,31); c.rect(1,1,50,29,T[2]); c.rect(1,1,50,1,T[4]); c.rect(1,1,1,29,T[4]); c.rect(50,2,1,28,T[1]); c.rect(1,29,50,1,T[1]); c.rect(4,4,44,23,T[0]); c.rect(5,5,42,21,CREAM[1]); c.rect(5,5,42,1,CREAM[2]); c.rect(5,5,1,21,CREAM[2]); c.rect(46,6,1,20,CREAM[0]); c.rect(6,25,41,1,CREAM[0])
    for x,y in ((31,5),(31,6),(30,7),(29,8),(28,9),(28,10),(29,11),(30,12),(30,13),(29,14),(27,15),(25,16),(24,17),(24,18),(25,19),(26,20),(26,21),(25,22),(24,23),(24,24)): c.rect(x,y,2,1,BLUE[2])
    for x,y in ((36,9),(41,8),(38,13)): c.pts([(x,y),(x-1,y+1),(x-2,y+2),(x-3,y+3)],T[3]); c.pts([(x+1,y+1),(x+2,y+2),(x+3,y+3)],T[1]); c.rect(x-1,y+2,2,2,CREAM[0]); c.px(x,y+1,CREAM[3])
    for x,y in ((9,9),(13,8),(11,12),(16,11)): c.rect(x,y,3,2,LEAF[3]); c.px(x+1,y-1,LEAF[3]); c.rect(x+2,y,1,2,LEAF[2]); c.px(x+1,y+2,T[1])
    for x,y in ((12,21),(15,20),(18,19),(21,18),(30,18),(33,18),(36,19),(39,20)): c.rect(x,y,2,1,T[2])
    c.pts([(41,19),(43,19),(42,20),(41,21),(43,21)],RED[2]); c.rect(8,20,3,3,T[2]); c.rect(8,19,3,1,RED[2]); c.px(9,18,RED[2])
    for x,y in ((5,5),(46,5),(5,25),(46,25)): c.px(x,y,GOLD[2])
    return c.outline()
def notice():
    """의뢰판: 종이 여러 장을 못으로 꽂았다"""
    c=C(38,28); c.rect(1,1,36,26,T[2]); c.rect(1,1,36,1,T[4]); c.rect(1,1,1,26,T[4]); c.rect(36,2,1,25,T[1]); c.rect(1,26,36,1,T[1]); c.rect(3,3,32,22,T[1])
    for y in (9,16): c.rect(3,y,32,1,T[0])
    for x,y,w,h,R in ((5,5,9,10,CREAM),(16,4,8,8,CREAM),(26,6,8,11,CREAM),(6,17,11,7,CREAM),(19,14,6,9,CREAM)):
        c.rect(x,y,w,h,R[2]); c.rect(x,y,w,1,R[3]); c.rect(x+w-1,y+1,1,h-1,R[1]); c.rect(x,y+h-1,w,1,R[0]); c.px(x+w//2,y,RED[2])
        for q in range(y+3,y+h-1,2): c.rect(x+1,q,w-3-(q%3),1,R[0])
    c.rect(28,12,3,3,RED[2]); c.px(28,12,RED[3])
    return c.outline()
def glyph(c,x,y,rows,R):
    """글자 그림: 1~3 색 단계, w 흰 천, g 금빛, l 줄기. 둘레에 테두리"""
    q=[(x+i,y+j,ch) for j,r in enumerate(rows) for i,ch in enumerate(r) if ch!='.']; P={(a,b) for a,b,_ in q}
    for a,b,_ in q:
        for d,e in ((1,0),(-1,0),(0,1),(0,-1)): (a+d,b+e) in P or c.px(a+d,b+e,OUT)
    for a,b,ch in q: c.px(a,b,CREAM[3] if ch=='w' else GOLD[2] if ch=='g' else LEAF[3] if ch=='l' else R[int(ch)])
HERB=['....w....','...www...','...ggg...','...323...','..33221..','..32321..','.3322211.','.3132121.','333232211','323132121','332232211','322132121','.32.32.21','.32.21.21','.2...1..1']
LAVENDER=['....w....','...www...','...ggg...','...lll...','..l.l.l..','.l..l..l.','.l.332.l.','33.221.32','21.332.21','33.221.32','21.332.21','33.221.32','21.332.21','32.221.31','.1..2..1.']
def herb_rack():
    """말리는 약초: 잎 다발, 라벤더, 마늘 타래"""
    c=C(42,27); c.rect(0,1,42,3,T[3]); c.rect(0,1,42,1,T[5]); c.rect(0,3,42,1,T[1])
    for x in (1,39): c.rect(x,0,2,5,I[3]); c.rect(x,0,1,5,I[5])
    glyph(c,3,4,HERB,GRN); glyph(c,30,4,HERB[:3]+HERB[5:],[LEAF[0],LEAF[1],LEAF[2],LEAF[3]]); glyph(c,12,4,LAVENDER,PURP)
    x=25; c.rect(x,4,1,4,GOLD[1])                                              # 마늘 타래
    for k in range(4): 
        for dx in ((-3,1) if k<3 else (-1,)): y=7+k*4; c.fill(c.ell(x+dx,y,x+dx+3,y+3),CREAM[2]); c.px(x+dx+1,y,CREAM[3]); c.px(x+dx,y+1,CREAM[3]); c.rect(x+dx+1,y+3,2,1,CREAM[0]); c.px(x+dx+3,y+2,CREAM[0])
    return c.outline()
def spool(c,x,y,R):
    """실패: 위아래 나무 테, 감긴 실"""
    c.rect(x,y,7,2,T[4]); c.rect(x,y,7,1,T[5]); c.rect(x,y+8,7,2,T[3]); c.rect(x,y+9,7,1,T[1]); c.rect(x+1,y+2,5,6,R[2]); c.rect(x+1,y+2,1,6,R[3]); c.rect(x+5,y+2,1,6,R[1])
    for q in (3,5,7): c.rect(x+2,y+q,3,1,R[1])
def thread_shelf():
    c=C(58,27); c.rect(2,1,54,24,T[1]); 
    for x in (1,55): c.rect(x,0,2,26,T[3]); c.rect(x,0,1,26,T[4])
    c.rect(1,0,56,1,T[4]); c.rect(3,1,52,1,T[0]); shelfboard(c,1,12,56,False); c.rect(3,16,52,1,T[0]); shelfboard(c,1,23,56,False)
    for i,R in enumerate((RED,GOLD,GRN,BLUE,PURP,CREAM)): spool(c,5+i*8+(1 if i>2 else 0),2,R)
    for i,(R,w) in enumerate(((PURP,11),(CREAM,10),(RED,12),(BLUE,11))):                        # 접어 둔 천
        x=5+[0,12,23,36][i]
        for k,q in enumerate((17,20)): c.rect(x,q,w,3,R[2 if k==0 else 1]); c.rect(x,q,w,1,R[3] if k==0 else R[2]); c.rect(x+w-1,q+1,1,2,R[0]); c.px(x,q+2,R[0])
    return c.outline()
def shelf_goods():
    """시장 선반: 단지, 자루, 상자, 빵"""
    c=C(56,30); c.rect(2,1,52,27,T[1])
    for x in (1,53): c.rect(x,0,2,29,T[3]); c.rect(x,0,1,29,T[4])
    c.rect(1,0,54,1,T[4]); c.rect(3,1,50,1,T[0]); shelfboard(c,1,12,54,False); c.rect(3,16,50,1,T[0]); shelfboard(c,1,26,54,False)
    for x,R in ((5,CLAY),(13,BLUE),(21,CLAY)): c.rect(x,5,6,7,R[2]); c.rect(x,5,1,7,R[3]); c.rect(x+5,5,1,7,R[1]); c.rect(x+1,3,4,2,CREAM[2]); c.rect(x+1,3,4,1,CREAM[3]); c.rect(x+1,11,4,1,R[1])
    c.fill(c.ell(30,5,39,11),'#c08a4a'); c.fill(c.ell(30,5,37,9),'#d8a864'); c.pts([(33,6),(35,7),(37,8)],T[2]); c.rect(30,11,10,1,T[1])       # 빵
    c.fill(c.ell(42,6,51,11),'#e0b850'); c.rect(43,6,5,1,'#f8dc8c'); c.rect(42,11,10,1,GOLD[0]); c.pts([(45,8),(48,9),(46,10)],GOLD[1])       # 치즈
    for x in (5,15): c.rect(x,18,8,8,CREAM[1]); c.rect(x,18,1,8,CREAM[2]); c.rect(x+7,18,1,8,CREAM[0]); c.rect(x+2,17,4,1,CREAM[2]); c.rect(x+1,19,6,1,T[2]); c.rect(x+3,22,2,2,CREAM[0])      # 자루
    c.rect(26,19,12,7,T[3]); c.rect(26,19,12,1,T[5]); c.rect(26,22,12,1,T[2]); c.rect(37,20,1,6,T[1])
    for x,k in ((27,RED),(30,RED),(33,RED)): c.rect(x,17,3,3,k[2]); c.px(x,17,k[3])
    for x in (41,46): c.rect(x,20,4,6,I[4]); c.rect(x,20,1,6,I[5]); c.rect(x+3,20,1,6,I[2]); c.rect(x+1,18,2,2,I[3])
    return c.outline()
def picture():
    """액자: 들판과 해"""
    c=C(26,20); c.rect(0,0,26,20,GOLD[1]); c.rect(0,0,26,1,GOLD[3]); c.rect(0,0,1,20,GOLD[2]); c.rect(25,1,1,19,GOLD[0]); c.rect(1,19,25,1,GOLD[0]); c.rect(3,3,20,14,T[0]); c.rect(4,4,18,12,PANE[2]); c.rect(4,4,18,3,PANE[3])
    c.rect(16,5,3,3,GOLD[3]); m=c.mask([(4,12),(9,8),(14,12),(21,10),(21,15),(4,15)]); c.fill(m,LEAF[2]); c.rect(4,13,18,3,LEAF[3]); c.rect(4,15,18,1,LEAF[2]); c.rect(7,11,4,3,CREAM[2]); c.rect(6,10,6,1,RED[2]); c.rect(7,9,4,1,RED[2]); c.px(9,13,T[1])
    return c.outline()
def clock():
    c=C(16,30); c.poly([(7,0),(8,0),(14,5),(14,6),(1,6),(1,5)],T[3]); c.pts([(7,0),(6,1),(5,2),(4,2),(3,3),(2,4),(1,5)],T[5]); c.rect(1,6,14,13,T[3]); c.rect(1,6,1,13,T[4]); c.rect(14,6,1,13,T[1]); c.rect(1,18,14,1,T[1])
    c.fill(c.ell(3,7,12,16),GOLD[1]); c.fill(c.ell(4,8,11,15),CREAM[3]); c.pts([(7,9),(7,10),(7,11),(8,11),(9,12)],OUT); c.pts([(7,8),(4,11),(11,11),(7,15)],T[2])
    c.rect(3,19,10,9,T[2]); c.rect(3,19,1,9,T[4]); c.rect(12,19,1,9,T[1]); c.rect(5,19,6,8,T[0]); c.rect(7,19,1,5,GOLD[2]); c.rect(6,23,3,3,GOLD[2]); c.px(6,23,GOLD[3]); c.rect(3,28,10,1,T[1])
    return c.outline()
def lantern():
    """벽등: 쇠 걸이와 불 켠 유리"""
    c=C(12,22); c.rect(5,0,3,3,I[3]); c.px(5,0,I[5]); c.rect(6,3,1,3,I[2]); c.rect(3,6,7,2,I[2]); c.rect(3,6,7,1,I[4]); c.rect(4,5,5,1,I[3]); c.rect(2,8,9,9,I[1]); c.rect(3,8,7,9,GLOW[2]); c.rect(3,8,7,2,GLOW[1]); c.rect(5,10,3,6,GLOW[3]); c.rect(6,11,1,4,GLOW[4]); c.rect(6,8,1,2,I[2]); c.rect(2,17,9,2,I[2]); c.rect(2,17,9,1,I[4]); c.rect(4,19,5,1,I[1])
    return c.outline()
def arch_window():
    """신전 벽의 좁은 아치 창"""
    c=C(18,30); Y,X=np.mgrid[0:c.h,0:c.w]; cx=8.5
    a=lambda r,t,b: ((np.hypot(X-cx,Y-(t+r))<=r+.3)&(Y<=t+r))|((abs(X-cx)<=r)&(Y>t+r)&(Y<=b))
    o=a(7.5,1,26); c.fill(o,S[3]); c.fill(o&~a(6.5,2,26),S[4]); c.fill(o&~a(6.5,2,26)&(X>12),S[1])
    for y in (13,20): c.fill(o&~a(5.5,3,26)&(Y==y),S[1])
    g=a(4.5,4,25); c.fill(a(5.5,3,25),OUT); c.fill(g,PANE[2]); c.fill(g&(Y<7),PANE[1]); c.fill(g&((X+Y==17)|(X+Y==18)|(X+Y==27)|(X+Y==28)),PANE[3]); c.pts([(6,11),(6,21)],PANE[4])
    c.fill(g&((abs(X-cx)<1)|(Y==11)|(Y==18)),T[1]); c.rect(0,26,18,3,S[3]); c.rect(0,26,18,1,S[5]); c.rect(0,28,18,1,S[1]); c.px(9,27,S[2])
    return c.outline()
def window_c():
    """커튼 단 창: 여관, 집, 재봉 가게"""
    w=RF.window(); c=C(w.w+4,w.h+2); c.paste(w,2,2); c.rect(1,1,w.w+2,2,T[4]); c.rect(1,2,w.w+2,1,T[2]); c.rect(1,0,w.w+2,1,OUT); c.rect(0,1,1,2,OUT); c.rect(w.w+3,1,1,2,OUT); c.rect(1,3,w.w+2,1,OUT)
    for sx,d in ((3,1),(w.w,-1)):
        for j in range(20):
            q=8 if j<4 else 7 if j<8 else 6 if j<11 else 5 if j<13 else 6
            for i in range(q): k=[2,3,1,2,1,2,3,1][i] if d>0 else [1,2,1,3,2,1,2,1][i]; c.px(sx+d*i,4+j,RED[k])
            c.px(sx+d*q,4+j,OUT); c.px(sx-d,4+j,OUT)
        for i in range(6): c.px(sx+d*i,24,OUT); c.px(sx+d*i,16,GOLD[2])
    return c
def mix(a,b,k): a,b=rgb(a),rgb(b); return '#%02x%02x%02x'%tuple(round(a[i]*(1-k)+b[i]*k) for i in range(3))
def ramp(h): return [mix(h,'#1c1626',.62),mix(h,'#2a2238',.32),h,mix(h,'#ffffff',.42),mix(h,'#ffffff',.8)]
def window_tall(R=None):
    """마탑의 좁고 긴 아치 창: 마름모 납살. R을 주면 속성 빛깔 유리"""
    R=R or [BLUE[0],PANE[1],PANE[2],PANE[3],PANE[4]]; c=C(20,31); Y,X=np.mgrid[0:c.h,0:c.w]; cx=9.5
    a=lambda r,t,b: ((np.hypot(X-cx,Y-(t+r))<=r+.3)&(Y<=t+r))|((abs(X-cx)<=r)&(Y>t+r)&(Y<=b))
    o=a(7.5,1,27); c.fill(o,CS[4]); c.fill(o&~a(6.5,2,27),CS[5]); c.fill(o&~a(6.5,2,27)&(X>13),CS[2])
    for y in (10,16,22): c.fill(o&~a(4.5,4,27)&(Y==y),CS[1])
    c.rect(9,1,2,3,CS[6]); c.rect(8,1,1,3,CS[1]); c.rect(11,1,1,3,CS[1])
    g=a(4.5,4,26); c.fill(a(5.5,3,27),OUT); c.fill(g,R[2]); c.fill(g&(Y<9),R[3]); c.fill(g&(Y>20),R[1]); c.fill(g&(X<7)&(Y<19),R[3]); c.fill(g&(((X+Y)%8==0)|((X-Y)%8==3)),R[0]); c.pts([(8,7),(9,14),(7,12)],R[4])
    c.rect(1,27,18,3,CS[4]); c.rect(1,27,18,1,CS[6]); c.rect(1,29,18,1,CS[1]); c.px(9,28,CS[2])
    return c.outline()
def star_chart():
    """별자리 그림: 남색 천에 금줄 궤도, 흰 별과 별자리, 나무 봉"""
    c=C(40,24); c.rect(0,1,40,2,T[4]); c.rect(0,2,40,1,T[2]); c.rect(0,20,40,2,T[4]); c.rect(0,21,40,1,T[2])
    for x in (0,38): 
        for y in (0,19): c.rect(x,y,2,4,GOLD[2]); c.rect(x+1,y,1,4,GOLD[1]); c.px(x,y,GOLD[3])
    N=['#1c2340','#262f55','#34406e']; c.rect(3,3,34,17,N[1]); c.rect(3,3,34,1,N[0]); c.rect(3,3,1,17,N[2]); c.rect(36,3,1,17,N[0])
    Y,X=np.mgrid[0:c.h,0:c.w]; d=np.hypot(X-28,Y-11.5)
    for r in (7,4.3): c.fill(abs(d-r)<.5,GOLD[1])
    c.fill(d<2,GOLD[2]); c.px(27,11,GOLD[3]); c.rect(34,9,2,2,RED[2]); c.px(34,9,RED[3]); c.rect(24,14,2,2,BLUE[3]); c.px(29,4,CREAM[3])
    P=[(6,15),(9,10),(13,12),(16,7),(19,9)]
    for p,q in zip(P,P[1:]): c.line(*p,*q,BLUE[2])
    c.line(13,12,14,17,BLUE[2])
    for x,y in P+[(14,17)]: c.px(x,y,'#ffffff'); c.pts([(x-1,y),(x+1,y),(x,y-1),(x,y+1)],BLUE[3])
    for x,y in ((6,6),(11,5),(19,16),(9,17),(21,5)): c.px(x,y,CREAM[1])
    return c.outline()
def flask(c,x,y,R,kind):
    """유리 그릇 (바닥이 y): 0 둥근 병, 1 세모 병, 2 뚜껑 단지"""
    G,H='#7f9aa6','#dcebea'
    if kind==0:
        c.rect(x+2,y-10,3,1,H); c.rect(x+3,y-9,1,4,G); c.rect(x+2,y-9,1,4,H); c.rect(x+4,y-9,1,4,G); m=c.ell(x,y-7,x+6,y-1); c.fill(m,G); c.fill(m&row(c,y-5,y),R[2]); c.fill(m&row(c,y-5,y)&col(c,x+5,x+7),R[1]); c.rect(x+1,y-5,5,1,R[3]); c.px(x+1,y-4,H); c.px(x+1,y-3,R[3])
    elif kind==1:
        c.rect(x+2,y-10,3,1,H); c.rect(x+2,y-9,1,3,H); c.rect(x+3,y-9,2,3,G); m=c.mask([(x+2,y-6),(x+4,y-6),(x+6,y-2),(x+6,y-1),(x,y-1),(x,y-2)]); c.fill(m,R[2]); c.fill(m&col(c,x+5,x+7),R[1]); c.rect(x+2,y-5,3,1,R[3]); c.px(x+1,y-3,H); c.px(x+3,y-3,R[3])
    else:
        c.rect(x+1,y-9,5,2,T[3]); c.rect(x+1,y-9,5,1,T[5]); c.rect(x,y-7,7,7,G); c.rect(x,y-7,1,7,H); c.rect(x+1,y-5,5,5,R[2]); c.rect(x+1,y-5,5,1,R[3]); c.rect(x+5,y-4,1,4,R[1]); c.px(x+3,y-3,R[1]); c.px(x+2,y-2,R[3])
def flask_shelf():
    """연구실 선반: 색색의 물약과 표본 단지"""
    c=C(44,31); c.rect(2,1,40,28,T[1])
    for x in (1,41): c.rect(x,0,2,30,T[3]); c.rect(x,0,1,30,T[4])
    c.rect(1,0,42,1,T[4]); c.rect(3,1,38,1,T[0]); shelfboard(c,1,13,42,False); c.rect(3,17,38,1,T[0]); shelfboard(c,1,27,42,False)
    for i,(R,k) in enumerate(((RED,0),(GRN,1),(BLUE,0),(PURP,1))): flask(c,4+i*9,13,R,k)
    flask(c,4,27,GOLD,2); flask(c,13,27,GRN,2)
    c.rect(22,21,5,6,CREAM[2]); c.rect(22,20,5,1,CREAM[3]); c.rect(26,21,1,6,CREAM[1]); c.rect(23,22,1,2,OUT); c.rect(25,22,1,2,OUT); c.rect(23,25,3,1,CREAM[0]); c.rect(22,25,1,2,T[1]); c.rect(26,25,1,2,T[1])     # 해골
    c.poly([(33,17),(36,21),(35,26),(31,26),(30,21)],PURP[2]); c.poly([(33,17),(33,26),(31,26),(30,21)],PURP[3]); c.rect(35,21,1,5,PURP[1]); c.px(32,20,'#ffffff'); c.poly([(37,21),(39,23),(39,26),(36,26)],PURP[2]); c.rect(38,23,1,4,PURP[1])     # 수정
    return c.outline()
def wall_books():
    """벽에 건 책 선반: 기댄 책, 모래시계, 두루마리"""
    c=C(60,24); shelfboard(c,0,15,60); books(c,2,23,15,12,2); 
    for j in range(11): c.rect(24+(10-j)//4,4+j,3,1,GRN[2]); c.px(24+(10-j)//4,4+j,GRN[3])                                   # 기댄 책
    c.rect(30,5,9,2,T[4]); c.rect(30,5,9,1,T[5]); c.rect(30,13,9,2,T[3]); c.rect(30,14,9,1,T[1]); c.rect(31,7,1,6,T[3]); c.rect(37,7,1,6,T[2])
    for j,(a,b) in enumerate(((32,36),(32,36),(33,35),(33,35),(32,36),(32,36))): c.rect(a,7+j,b-a+1,1,PANE[3] if j<1 else GOLD[2] if j in(1,2,5) else PANE[2])
    c.px(34,10,GOLD[2]); c.px(34,11,GOLD[3])
    for x,y,w,k in ((41,12,11,RED),(42,9,9,BLUE),(41,6,10,RED)):                                                             # 두루마리 셋
        c.rect(x,y,w,3,CREAM[2]); c.rect(x,y,w,1,CREAM[3]); c.rect(x,y+2,w,1,CREAM[0]); c.rect(x+w//2,y,2,3,k[2]); c.rect(x+w//2,y+2,2,1,k[1]); c.px(x,y+1,T[2]); c.px(x+w-1,y+1,T[2])
    books(c,54,59,15,11,4)
    return c.outline()
def sconce():
    """벽 촛대"""
    c=C(13,27); c.rect(4,12,5,11,GOLD[1]); c.rect(4,12,5,1,GOLD[3]); c.rect(4,12,1,11,GOLD[2]); c.rect(8,13,1,10,GOLD[0]); c.rect(5,23,3,2,GOLD[1]); c.px(6,25,GOLD[0]); c.rect(5,20,3,1,GOLD[0])
    c.rect(2,16,9,2,GOLD[2]); c.rect(2,16,9,1,GOLD[3]); c.rect(3,18,7,1,GOLD[0])
    c.rect(3,7,7,10,OUT); c.rect(4,8,5,8,CREAM[2]); c.rect(4,8,1,8,CREAM[3]); c.rect(8,8,1,8,CREAM[0]); c.rect(4,8,5,1,CREAM[3]); c.px(5,9,CREAM[3]); c.px(7,9,CREAM[1]); c.px(7,10,CREAM[1])
    for j,(a,b,k) in enumerate(((6,6,3),(6,7,3),(5,7,4),(5,8,4),(5,8,4),(5,7,5),(6,7,6))): c.rect(a-1,1+j,b-a+3,1,OUT)
    for j,(a,b,k) in enumerate(((6,6,3),(6,7,3),(5,7,4),(5,8,4),(5,8,4),(5,7,5),(6,7,6))): c.rect(a,1+j,b-a+1,1,F[k])
    c.rect(6,4,2,2,F[5]); return c.outline()
def moon_window():
    """꼭대기 방의 둥근 창: 밤하늘에 초승달과 별. 별자리를 따라 납선"""
    c=C(48,46); Y,X=np.mgrid[0:c.h,0:c.w]; cx,cy=23.5,22.5; d=np.hypot(X-cx,Y-cy); a=np.degrees(np.arctan2(cy-Y,X-cx))%360
    c.fill(d<=21.6,CS[3]); c.fill((d<=21.6)&(d>20.4)&(X+Y<cx+cy+6),CS[5]); c.fill((d<=21.6)&(d>20.4)&(X+Y>=cx+cy+6),CS[1]); c.fill((d<=20.4)&(X+Y<cx+cy-12),CS[4]); c.fill((d<=20.4)&(X+Y>cx+cy+14),CS[2])
    for k in range(12): c.fill((d<=21.6)&(d>17)&(abs((a-15-k*30+180)%360-180)<1.7),CS[0])
    for q in (0,90,180,270): t=math.radians(q); x,y=int(round(cx+19*math.cos(t)-.5)),int(round(cy-19*math.sin(t)-.5)); c.rect(x,y,2,2,GOLD[2]); c.px(x,y,GOLD[3])
    c.fill(d<=17.4,OUT); g=d<=16.2; N=['#1f2850','#2c3a6c','#3d5288','#5574a6']
    c.fill(g,N[1]); c.fill(g&(Y>cy+2+np.sin(X*.5)*1.5),N[2]); c.fill(g&(Y>cy+9+np.sin(X*.45+2)*1.5),N[3]); c.fill(g&(Y<cy-8+np.sin(X*.5+1)*1.2),N[0])
    m=np.hypot(X-20.5,Y-21.5); n=np.hypot(X-25,Y-19.5); mo=(m<=9.6)&(n>8.2); c.fill(((m<=10.6)&(n>7.2))&g,OUT); c.fill(mo,GOLD[3]); c.fill(mo&(m<8.6)&(X<18),'#fffbe2'); c.fill(mo&(Y>27),GOLD[2]); c.fill(mo&(Y>29.4),GOLD[1])
    for x,y,b in ((32,14,1),(27,20,1),(34,25,1),(29,31,0),(24,9,0),(15,34,0),(37,19,0),(12,13,0),(29,26,0)):
        c.px(x,y,'#ffffff')
        if b: c.pts([(x-1,y),(x+1,y),(x,y-1),(x,y+1)],GOLD[3]); c.pts([(x-2,y),(x+2,y),(x,y-2),(x,y+2)],GOLD[1])
    return c.outline()
def astrolabe():
    """천체 관측 고리: 금테 원반, 안쪽 고리, 비스듬한 바늘"""
    c=C(24,26); Y,X=np.mgrid[0:c.h,0:c.w]; cx,cy=11.5,14.5; d=np.hypot(X-cx,Y-cy)
    c.fill(abs(np.hypot(X-11.5,Y-2)-1.6)<.8,GOLD[2]); c.fill(d<=10.3,GOLD[1]); c.fill((d<=10.3)&(X+Y<cx+cy),GOLD[2]); c.fill((d<=10.3)&(d>9.3)&(X+Y<cx+cy-4),GOLD[3]); c.fill((d<=10.3)&(d>9.3)&(X+Y>cx+cy+4),GOLD[0])
    c.fill(d<=7.6,GOLD[0]); c.fill(d<=6.8,'#262f55'); 
    for k in range(12): t=math.radians(k*30); c.px(int(round(cx+8.6*math.cos(t))),int(round(cy+8.6*math.sin(t))),GOLD[0])
    e=np.hypot(X-10,Y-16); c.fill((abs(e-4)<.6)&(d<=6.8),GOLD[2]); c.px(14,11,'#ffffff'); c.px(8,11,BLUE[3]); c.px(15,17,BLUE[3])
    for k in range(-8,9): x,y=int(round(cx+k*.78)),int(round(cy-k*.62)); c.px(x,y,CREAM[3] if k<0 else CREAM[2]); c.px(x,y+1,GOLD[0])
    c.rect(11,14,2,2,RED[2]); c.px(11,14,RED[3]); return c.outline()
def crystal(R=None):
    """매단 수정: 쇠줄과 금 집게. R을 주면 속성 빛깔"""
    R=R or ramp('#8f86d8'); c=C(16,27); c.rect(7,0,2,1,I[4])
    for y in range(1,7,2): c.rect(7,y,2,1,I[3]); c.px(7,y,I[5]); c.px(7 if y%4==1 else 8,y+1,I[2])
    c.poly([(5,9),(10,9),(13,14),(10,22),(8,25),(7,25),(5,22),(2,14)],R[2]); c.poly([(5,9),(6,9),(6,24),(5,22),(2,14)],R[3]); c.poly([(10,9),(13,14),(10,22),(9,24),(9,13)],R[1]); c.line(2,14,13,14,R[3]); c.line(9,14,12,14,R[2]); c.line(6,15,7,24,R[4]); c.rect(4,12,1,4,R[4]); c.px(5,10,R[4]); c.line(12,15,9,24,R[0])
    c.rect(5,6,6,3,GOLD[2]); c.rect(5,6,6,1,GOLD[3]); c.rect(5,8,6,1,GOLD[0]); c.px(4,9,GOLD[2]); c.px(11,9,GOLD[1])
    return c.outline()
# ------------------------------------------------------------------ 가구
def post(c,x,y,w,h):
    """세운 다리 · 기둥"""
    c.rect(x,y,w,h,T[2]); c.rect(x,y,1,h,T[4]); c.rect(x+1,y,1,h,T[3]) if w>3 else None; c.rect(x+w-1,y,1,h,T[1])
def bar(c,x,y,w,h,k=3):
    """누운 널: 위 밝고 아래 어둡다"""
    c.rect(x,y,w,h,T[k]); c.rect(x,y,w,1,T[min(5,k+1)]); c.rect(x,y+h-1,w,1,T[max(0,k-2)])
def top(c,x,y,w,h,edge=4,seed=0):
    """탁자 윗면(밝은 널 띠)과 앞 모서리"""
    c.rect(x,y,w,h,T[4]); c.rect(x,y,w,1,T[5])
    for k in range(3,h-1,3): c.rect(x,y+k-1,w,1,T[3])
    for k in range(0,h-1,3):
        for q in range((seed*7+k*5)%11+3,w-7,14): c.rect(x+q,y+k+1,5,1,T[3])
    c.rect(x,y+h,w,edge,T[2]); c.rect(x,y+h,w,1,T[5]); c.rect(x,y+h+edge-1,w,1,T[1])
def counter():
    """33칸: 오른쪽 끝 한 줄만 테두리다. 이웃이 오른쪽에 서면 그 줄을 덮어 둘이 한 덩어리가 된다 (책상 · 제단도 같다)"""
    c=C(33,30); c.rect(0,0,33,30,OUT); top(c,0,1,32,8,4,1)
    c.rect(0,13,32,15,T[2]); c.rect(0,13,32,1,T[0]); c.rect(0,14,32,1,T[1])
    for x in (2,17): c.rect(x,16,13,9,T[1]); c.rect(x+1,17,11,7,T[3]); c.rect(x+1,17,11,1,T[2]); c.rect(x+1,17,1,7,T[2]); c.rect(x+2,23,10,1,T[4]); c.rect(x+4,20,5,1,T[2])
    c.rect(0,26,32,3,T[1]); c.rect(0,26,32,1,T[3]); c.rect(0,1,1,8,T[2]); c.rect(0,9,1,20,T[0]); return c
def desk():
    c=C(33,37); y=7; c.rect(0,y,33,30,OUT); top(c,0,y+1,32,8,3,2)
    c.rect(0,y+12,32,17,T[2]); c.rect(0,y+12,32,1,T[0]); c.rect(11,y+13,10,16,T[0]); c.rect(12,y+13,8,1,OUT)      # 무릎 자리
    for x in (1,22):
        for q in (y+14,y+19,y+24): c.rect(x+1,q,8,4,T[3]); c.rect(x+1,q,8,1,T[4]); c.rect(x+1,q+3,8,1,T[1]); c.rect(x+4,q+1,2,1,GOLD[2])
    c.rect(0,y+1,1,8,T[2]); c.rect(0,y+9,1,20,T[0])
    # 종이, 잉크병과 깃펜, 책
    c.rect(4,y+2,12,6,CREAM[2]); c.rect(4,y+2,12,1,CREAM[3]); c.rect(4,y+7,12,1,CREAM[0]); c.rect(15,y+3,1,5,CREAM[1]); c.rect(6,y+4,8,1,CREAM[0]); c.rect(6,y+6,6,1,CREAM[0])
    c.rect(20,y+2,4,4,BLUE[0]); c.rect(20,y+2,4,1,BLUE[2]); c.rect(20,y+6,4,1,T[2])
    for k in range(7): c.rect(23+k//2,y+1-k,2,1,CREAM[3] if k>1 else CREAM[1]); c.px(25+k//2,y+1-k,OUT) if k>1 else None; c.px(22+k//2,y+1-k,OUT)
    c.rect(26,0,2,1,OUT)
    c.rect(26,y+4,6,4,RED[1]); c.rect(26,y+4,6,1,RED[2]); c.rect(27,y+7,5,1,CREAM[2])
    return c
def altar():
    """제단: 흰 천을 덮은 돌상. 둘을 붙이면 금줄이 이어진다"""
    c=C(33,48); y=19; c.rect(0,y,33,29,OUT); c.rect(0,y+1,32,7,CREAM[3]); c.rect(0,y+7,32,1,CREAM[1])                       # 윗면
    c.rect(0,y+8,32,13,CREAM[2]); c.rect(0,y+8,32,1,CREAM[3])
    for x in (4,11,20,27): c.rect(x,y+10,1,8,CREAM[1]); c.rect(x+1,y+10,1,8,CREAM[3])
    c.rect(0,y+17,32,1,GOLD[2]); c.rect(0,y+19,32,1,GOLD[1]); c.rect(0,y+20,32,1,GOLD[0])
    for x in range(0,32,4): c.rect(x,y+18,2,1,GOLD[2])
    c.rect(0,y+21,32,7,S[4]); c.rect(0,y+21,32,1,S[1]); c.rect(0,y+25,32,1,S[5]); c.rect(0,y+27,32,1,S[2])                   # 돌 받침
    for x in (10,21): c.rect(x,y+22,1,3,S[2])
    Y,X=np.mgrid[0:c.h,0:c.w]; m=abs(X-15.5)+abs(Y-(y+12.5))<=4; c.fill(m,GOLD[2]); c.fill(abs(X-15.5)+abs(Y-(y+12.5))<=2,RED[2]); c.px(14,y+12,RED[3]); c.fill(m&(X+Y<15.5+y+9.5),GOLD[3])
    c.rect(0,y+1,1,7,CREAM[1]); c.rect(0,y+8,1,9,CREAM[0]); c.rect(0,y+17,1,4,GOLD[0]); c.rect(0,y+21,1,7,S[0])
    # 촛대와 초
    c.rect(11,y+2,10,3,GOLD[1]); c.rect(11,y+2,10,1,GOLD[3]); c.rect(11,y+5,10,1,CREAM[1]); c.rect(14,y-4,4,7,OUT); c.rect(15,y-4,2,7,GOLD[2]); c.px(15,y-3,GOLD[3]); c.rect(12,y-6,8,3,OUT); c.rect(13,y-5,6,1,GOLD[2]); c.rect(13,y-5,2,1,GOLD[3])
    c.rect(13,y-13,6,8,OUT); c.rect(14,y-12,4,7,CREAM[2]); c.rect(14,y-12,1,7,CREAM[3]); c.rect(17,y-12,1,7,CREAM[1])
    for j,(a,b) in enumerate(((15,16),(15,16),(14,17),(14,17),(14,17),(15,16))): c.rect(a-1,y-18+j,b-a+3,1,OUT)
    for j,(a,b,k) in enumerate(((16,16,3),(15,16,3),(14,17,4),(14,17,4),(15,16,5))): c.rect(a,y-18+j,b-a+1,1,F[k])
    c.rect(15,y-19,2,1,OUT); c.rect(15,y-15,2,2,F[6])
    return c
def furnace():
    """본보기 화덕. 굴뚝만 벽 높이에 맞춰 짧다"""
    h=RF.hearth(); k=21; c=C(h.w,h.h-8); c.a[k-8:]=h.a[k:]; c.rect(19,0,26,13,OUT); c.rect(20,1,24,12,S[0])
    for y,ws in ((1,(8,7,9)),(7,(5,10,9))):
        x=20
        for i,w in enumerate(ws): stone(c,x,y,w-(1 if i<2 else 0),5,(3,4,2)[(i+y)%3],S); x+=w
    return c
def anvil():
    a=RF.anvil(); keep=[x for x in range(a.w) if x not in (19,22)]; c=C(len(keep),a.h); c.a=a.a[:,keep].copy(); return c
def quench(): return RF.barrel()
def workbench(): return RF.bench()
def barrel():
    """뚜껑 덮은 통"""
    c=C(28,33); body=c.mask([(3,7),(24,7),(26,17),(24,28),(21,31),(6,31),(3,28),(1,17)]); c.fill(body,T[2])
    for x0,x1,k in ((1,3,3),(4,7,4),(8,8,1),(9,12,3),(13,13,1),(14,18,3),(19,19,1),(20,22,2),(23,26,1)): c.fill(body&col(c,x0,x1),T[k])
    for y in (12,24):
        for x in range(1,27):
            if body[y,x] or body[y+1,x]:
                dy=1 if 5<x<22 else 0
                for j,k in ((0,4),(1,3),(2,1)): c.px(x,y+dy+j,I[k if x<18 else max(1,k-1)])
        c.pts([(6,y+1),(7,y+1)],I[6])
    c.fill(c.ell(2,2,25,10),T[1]); c.fill(c.ell(2,1,25,9),T[5]); c.fill(c.ell(3,2,25,9),T[2]); lid=c.ell(4,2,23,8); c.fill(lid,T[4])
    for x in (9,14,19): c.fill(lid&col(c,x,x),T[2])
    c.fill(lid&row(c,2,2),T[2]); c.rect(11,4,2,2,T[1]); return c.outline()
def table():
    c=C(31,30);
    c.rect(4,18,21,6,'#2b1a1b');
    for x in (2,23): post(c,x,17,4,11)
    c.rect(6,23,17,2,T[2]); c.rect(6,23,17,1,T[3]); top(c,0,6,29,9,3,3)
    # 잔, 빵 접시
    c.rect(4,3,6,8,OUT); c.rect(5,4,4,6,T[3]); c.rect(5,4,1,6,T[4]); c.rect(5,6,4,1,I[4]); c.rect(5,3,4,1,CREAM[3]); c.rect(5,4,4,1,CREAM[2]); c.rect(10,5,2,1,T[2]); c.rect(11,6,1,3,T[2]); c.rect(10,8,2,1,T[2]); c.rect(4,11,6,1,T[2])
    c.fill(c.ell(14,8,25,13),T[2]); c.fill(c.ell(14,7,25,12),CREAM[1]); c.fill(c.ell(15,7,24,11),CREAM[2]); c.fill(c.ell(16,5,23,10),'#a86c38'); c.fill(c.ell(16,5,22,8),'#d29a56'); c.pts([(18,6),(20,6),(19,7),(21,7)],'#f0cc8a')
    return c.outline()
def chest():
    c=C(28,25); lid=c.mask([(3,1),(24,1),(26,4),(26,10),(1,10),(1,4)]); c.fill(lid,T[3]); c.fill(lid&row(c,1,2),T[5]); c.fill(lid&row(c,3,4),T[4]); c.fill(lid&row(c,7,7),T[2]); c.rect(1,10,26,1,T[0])
    c.rect(1,11,26,12,T[2]); c.rect(1,11,26,1,T[4]); c.rect(1,16,26,1,T[1]); c.rect(1,17,26,1,T[3]); c.rect(1,22,26,1,T[1]); c.rect(9,13,5,1,T[1]); c.rect(16,20,4,1,T[1])
    for x in (4,21): c.rect(x,1,3,22,I[2]); c.rect(x,1,1,22,I[4]); c.rect(x,1,3,2,I[4]); c.rect(x,10,3,1,I[0]); [c.px(x+1,y,I[6]) for y in (6,13,20)]
    c.rect(1,20,2,3,I[2]); c.rect(25,20,2,3,I[1]); c.rect(1,20,2,1,I[4])
    c.rect(11,8,6,7,OUT); c.rect(12,8,4,6,GOLD[2]); c.rect(12,8,4,1,GOLD[3]); c.rect(15,9,1,5,GOLD[1]); c.rect(13,10,2,3,T[0])
    return c.outline()
def crate():
    c=C(29,29); top(c,1,1,27,7,2,1); c.rect(1,8,27,19,T[3]); c.rect(1,8,27,1,T[5])
    for y in (13,18,23): c.rect(1,y,27,1,T[1]); c.rect(1,y+1,27,1,T[4])
    c.rect(8,11,6,1,T[2]); c.rect(15,16,5,1,T[2]); c.rect(9,21,6,1,T[2])
    for k in range(17):                                                       # 빗장 널
        x=5+k; y=25-k; c.rect(x-1,y,5,1,T[4]); c.px(x-1,y,T[5]); c.px(x+3,y,T[1])
    for x in (1,24): post(c,x,9,4,18); c.px(x+2,11,I[5]); c.px(x+2,24,I[5])
    c.rect(1,9,27,1,T[4]); c.rect(1,26,27,1,T[1]); return c.outline()
def crate_veg():
    """채소 상자: 시장 진열"""
    c=C(29,28)
    for x,y in ((3,4),(9,2),(15,3),(20,4),(6,7),(12,6),(17,7),(22,8)): c.fill(c.ell(x-1,y-1,x+5,y+6),OUT); c.fill(c.ell(x,y,x+5,y+5),RED[2]); c.rect(x+1,y+1,2,1,RED[3]); c.rect(x+2,y+5,3,1,RED[1]); c.px(x+3,y-1,LEAF[2]); c.px(x+4,y-1,LEAF[3])
    for k in range(3): y=12+k*5; c.rect(1,y,27,5,T[3]); c.rect(1,y,27,1,T[5] if k==0 else T[4]); c.rect(1,y+4,27,1,T[1]); c.rect(8+k*3,y+2,6,1,T[2])
    for x in (1,24): post(c,x,11,4,16); [c.px(x+2,y,I[5]) for y in (14,19,24)]
    return c.outline()
def bench():
    c=C(29,27)
    for x in (1,24): post(c,x,1,4,24)
    c.rect(5,4,19,9,'#2b1a1b'); bar(c,1,2,27,4,3); bar(c,3,8,23,3,3); c.rect(8,4,6,1,T[2]); c.rect(17,9,5,1,T[2])
    top(c,0,13,29,4,3,1); c.rect(5,20,19,2,'#2b1a1b')
    return c.outline()
def chair():
    c=C(20,33)
    for x in (2,14): post(c,x,1,4,18)
    bar(c,2,2,16,4,3); c.rect(6,6,8,10,T[2]); c.rect(6,6,8,1,T[1])
    for x in (8,11): c.rect(x,7,1,9,T[1]); c.rect(x-2,7,1,9,T[3])
    c.rect(9,8,2,4,T[0])
    for x in (2,14): post(c,x,21,4,10)
    top(c,1,15,18,5,4,0); c.rect(6,24,8,1,T[0]); c.rect(6,27,8,2,T[2]); c.rect(6,27,8,1,T[3])
    return c.outline()
def bed():
    c=C(31,48)
    m=c.mask([(3,2),(9,0),(20,0),(26,2),(26,16),(3,16)]); c.fill(m,T[3]); c.fill(m&~np.roll(m,1,0),T[5])                         # 머리판
    for x in (9,14,19): c.rect(x,3,1,8,T[1]); c.rect(x+1,3,1,8,T[4])
    for x in (0,25): post(c,x,1,4,18); c.rect(x,0,4,1,T[5])
    c.rect(3,12,23,26,CREAM[1]); c.rect(2,18,25,22,CREAM[1])
    c.rect(4,9,21,8,OUT); c.rect(4,10,21,7,CREAM[2]); c.rect(5,9,19,1,CREAM[2]); c.rect(5,9,19,1,CREAM[3]); c.rect(4,10,2,5,CREAM[3]); c.rect(5,8,19,1,OUT); c.rect(24,11,1,5,CREAM[1]); c.rect(4,16,21,1,CREAM[0]); c.rect(9,12,4,1,CREAM[1]); c.rect(16,13,5,1,CREAM[1])   # 베개
    c.rect(2,18,25,20,RED[2]); c.rect(2,18,25,3,CREAM[3]); c.rect(2,21,25,1,CREAM[1]); c.rect(2,22,1,16,RED[3]); c.rect(25,22,2,16,RED[1])           # 이불과 접은 깃
    for y in (26,33): c.rect(3,y,22,2,GOLD[2]); c.rect(3,y+1,22,1,GOLD[1])
    for x in (8,15,21): c.rect(x,23,1,3,RED[1]); c.rect(x-1,29,1,3,RED[1])
    for x in (0,25): post(c,x,34,4,12); c.rect(x,34,4,1,T[5])
    bar(c,3,37,23,7,3); c.rect(3,38,23,1,T[3]); c.rect(4,40,21,1,T[2]); c.rect(8,42,7,1,T[2]); c.rect(4,44,21,1,'#2b1a1b')                           # 발판
    return c.outline()
def pot():
    c=C(28,36); cx=13
    for pts,w,t in (([(13,21),(8,14),(2,12)],5,2),([(14,21),(20,13),(25,12)],5,1),([(13,20),(6,9),(4,3)],5,2),([(14,20),(20,8),(22,3)],5,2),([(13,21),(13,10),(13,0)],6,3)): leaf(c,pts,w,t=t)
    c.rect(6,20,16,4,CLAY[2]); c.rect(6,20,16,1,CLAY[3]); c.rect(6,23,16,1,CLAY[0]); c.rect(20,21,2,2,CLAY[1]); m=c.mask([(7,24),(20,24),(18,34),(9,34)]); c.fill(m,CLAY[2]); c.fill(m&col(c,7,9),CLAY[3]); c.fill(m&col(c,17,20),CLAY[1]); c.fill(m&row(c,33,34),CLAY[1])
    c.rect(10,28,8,1,CREAM[1]); c.pts([(11,27),(14,27),(17,27)],CREAM[1])
    return c.outline()
def basket():
    c=C(26,24); Y,X=np.mgrid[0:c.h,0:c.w]; d=np.hypot((X-12.5)/11,(Y-10)/9.5); W=['#6a4a24','#96703a','#bf9650','#e2c27c']
    c.fill((d<=1)&(d>.76)&(Y<11),W[2]); c.fill((d<=1)&(d>.9)&(Y<11)&(X<14),W[3]); c.fill((d<=.84)&(d>.76)&(Y<11),W[1])
    m=c.mask([(1,10),(24,10),(22,22),(3,22)]); c.fill(m,W[1])
    for r in range(4):
        for k in range(8): x=k*4-(2 if r%2 else 0); q=m&row(c,12+r*3-1,12+r*3)&col(c,x,x+2); c.fill(q,W[2]); c.fill(q&row(c,12+r*3-1,12+r*3-1)&col(c,x,x+1),W[3])
    c.fill(m&col(c,20,24)&row(c,11,22),W[1]); c.rect(1,9,24,2,W[2]); c.rect(1,9,24,1,W[3]); c.rect(1,11,24,1,W[0]); c.rect(3,22,20,1,W[0])
    return c.outline()
def rug():
    """풀 깔개: 풀빛 바탕, 짚빛 테와 마름모, 양 끝 술"""
    c=C(31,25); G1,G2,G3=LEAF[1],'#4f7c42',LEAF[3]; c.rect(2,0,27,25,G1); c.rect(3,1,25,23,G2); c.rect(3,1,25,1,G3)
    for y in range(1,24,2): c.rect(0,y,2,1,'#d8bc78'); c.rect(29,y,2,1,'#a8884a')
    c.rect(5,3,21,19,'#c8a55c'); c.rect(5,3,21,1,'#e2c480'); c.rect(6,4,19,17,G2); c.rect(6,4,19,1,G1)
    Y,X=np.mgrid[0:25,0:31]; d=abs(X-15)/9+abs(Y-12)/7
    c.fill(d<=1,'#c8a55c'); c.fill(d<=.82,G1); c.fill(d<=.5,G3); c.fill(d<=.25,'#e2c480')
    for x,y in ((8,6),(22,6),(8,18),(22,18)): c.rect(x,y,2,1,'#c8a55c')
    c.rect(2,0,27,1,OUT); c.rect(2,24,27,1,OUT); c.rect(2,0,1,25,OUT); c.rect(28,0,1,25,OUT); return c
BOOK=[(RED,3),(BLUE,2),(GOLD,2),(GRN,3),(PURP,2),(CREAM,2),(RED,2),(BLUE,3),(GRN,2)]
def books(c,x0,x1,y,h,k0):
    """책 한 줄 (바닥이 y)"""
    x=x0;k=k0
    while x<x1:
        R,w=BOOK[k%len(BOOK)]; w=min(w,x1-x); hh=h-[0,1,0,2,1,0,1,0,3][(k*2)%9]; c.rect(x,y-hh,w,hh,R[2]); c.rect(x,y-hh,1,hh,R[3]) if w>1 else None; c.rect(x+w-1,y-hh,1,hh,R[1]) if w>2 else None; c.rect(x,y-hh+2,w,1,R[0]) if k%2 else c.rect(x,y-3,w,1,R[0]); x+=w; k+=1
        if k%5==0: c.rect(x,y-hh,1,hh,T[0]); x+=1
def shelf():
    """책장: 책 세 줄"""
    c=C(31,50); c.rect(1,4,27,42,T[2]); c.rect(3,6,23,38,T[0])
    for i,(y,h) in enumerate(((17,9),(29,9),(41,9))): books(c,3,26,y,h,i*4+1); c.rect(3,y,23,3,T[3]); c.rect(3,y,23,1,T[5]); c.rect(3,y+2,23,1,T[1])
    c.rect(18,20,8,9,T[0]); c.rect(19,26,7,3,PURP[2]); c.rect(19,26,7,1,PURP[3]); c.rect(20,23,6,3,GOLD[2]); c.rect(20,23,6,1,GOLD[3])   # 눕힌 책
    for x in (0,25): post(c,x,4,4,42)
    c.rect(0,1,29,4,T[3]); c.rect(0,1,29,1,T[5]); c.rect(0,2,29,1,T[4]); c.rect(0,4,29,1,T[1]); c.rect(0,44,29,3,T[2]); c.rect(0,44,29,1,T[4]); c.rect(0,46,29,1,T[1])
    return c.outline()
def rack():
    """무기 걸이: 창, 검, 도끼"""
    c=C(31,40)
    c.rect(3,12,23,21,'#2b1a1b')
    for x in (0,25): post(c,x,7,4,30)
    bar(c,0,10,29,4,3); bar(c,3,23,23,3,2)
    c.rect(6,3,2,29,T[4]); c.rect(7,3,1,29,T[2]); c.poly([(6,0),(7,0),(9,4),(9,6),(7,9),(6,9),(4,6),(4,4)],I[4]); c.rect(6,0,1,9,I[6]); c.rect(8,4,1,3,I[2])       # 창
    c.rect(12,4,4,2,GOLD[1]); c.rect(13,3,2,4,T[1]); c.rect(13,1,2,2,GOLD[2]); c.rect(10,7,8,2,GOLD[2]); c.rect(10,7,8,1,GOLD[3]); c.rect(12,9,4,20,I[4]); c.rect(12,9,1,20,I[6]); c.rect(14,9,1,20,I[3]); c.rect(15,9,1,20,I[2]); c.rect(13,29,2,2,I[4])   # 검
    c.rect(20,3,2,29,T[4]); c.rect(21,3,1,29,T[2]); c.poly([(22,6),(25,4),(27,3),(28,9),(27,15),(25,14),(22,12)],OUT); c.poly([(22,7),(25,5),(26,4),(27,9),(26,14),(25,13),(22,11)],I[3]); c.rect(26,5,1,9,I[6]); c.rect(25,5,1,8,I[4]); c.rect(19,7,1,4,I[2])      # 도끼
    top(c,0,31,29,3,4,2); return c.outline()
def staffrack():
    """지팡이 걸이: 옹이 진 나무, 푸른 구슬, 수정 지팡이. 뒤가 트여 벽이 보인다"""
    c=C(31,42)
    for x in (0,25): post(c,x,13,4,26)
    bar(c,2,25,25,3,2)
    for x,y in ((5,9),(14,9),(23,9)): c.rect(x-1,y,4,25,OUT); c.rect(x,y,2,25,T[4]); c.rect(x+1,y,1,25,T[2])
    bar(c,0,16,29,4,3)
    for x in (5,14,23): c.rect(x-1,16,4,4,OUT); c.rect(x,15,2,6,T[4]); c.rect(x+1,15,1,6,T[2]); c.rect(x-1,17,4,2,GOLD[2]); c.rect(x-1,18,4,1,GOLD[0])
    glyph(c,2,2,['.33322.','33...22','32...12','3....12','....122','.3.122.','..3221.','...32..'],[T[1],T[2],T[4],T[5]]); c.rect(4,5,3,3,OUT); c.rect(4,5,2,2,GRN[3]); c.px(5,6,GRN[2]); c.px(4,5,'#ffffff')
    m=c.ell(11,0,17,6); c.fill(c.ell(10,-1,18,7),OUT); c.fill(m,BLUE[2]); c.fill(c.ell(11,0,15,4),BLUE[3]); c.fill(m&row(c,6,6),BLUE[1]); c.rect(12,1,2,2,'#ffffff')
    c.rect(11,7,7,3,OUT); c.rect(12,7,5,2,GOLD[2]); c.rect(12,7,5,1,GOLD[3]); c.px(11,6,GOLD[2]); c.px(17,6,GOLD[1])
    k=c.mask([(23,1),(24,1),(26,5),(25,9),(22,9),(21,5)]); o=k.copy(); o[1:]|=k[:-1]; o[:-1]|=k[1:]; o[:,1:]|=k[:,:-1]; o[:,:-1]|=k[:,1:]; c.fill(o,OUT); c.fill(k,PURP[2]); c.fill(k&col(c,21,22),PURP[3]); c.fill(k&col(c,25,26),PURP[1]); c.rect(22,3,1,3,'#ffffff'); c.rect(21,9,6,3,OUT); c.rect(22,9,4,2,GOLD[2]); c.rect(22,9,4,1,GOLD[3])
    top(c,0,34,29,3,4,2); return c.outline()
def loom():
    """베틀: 위 굴대에 감긴 날실이 드문드문 내려와 보랏빛 무늬 천이 된다"""
    c=C(31,50); x0,x1=6,22
    c.rect(x0,8,17,20,'#2b1f1f')
    for x in range(x0+1,x1+1,3): c.rect(x,8,1,20,CREAM[2])
    for y in (13,18): c.rect(x0,y,17,2,T[4]); c.rect(x0,y,17,1,T[5]); c.rect(x0,y+2,17,1,T[0])            # 잉아대 둘
    c.rect(x0,26,17,11,PURP[2]); c.rect(x0,26,17,1,PURP[3])
    for x in range(17): z=abs((x+4)%8-4); c.px(x0+x,28+z,GOLD[2]); c.px(x0+x,29+z,PURP[1]); c.px(x0+x,33-z//2 if z<3 else 32,CREAM[2]) if x%2==0 else None
    c.rect(x0,35,17,1,GOLD[1]); c.rect(9,24,10,3,OUT); c.rect(10,24,8,2,T[4]); c.rect(10,24,8,1,T[5]); c.rect(12,25,4,1,RED[2])      # 북
    for x in (2,23): post(c,x,1,4,46)
    c.rect(0,3,29,6,OUT); c.rect(0,4,2,4,T[3]); c.rect(0,4,2,1,T[5]); c.rect(27,4,2,4,T[2]); c.rect(27,4,2,1,T[4])                          # 실 감긴 굴대
    for j,k in enumerate((3,3,2,1)): c.rect(6,4+j,17,1,CREAM[k])
    for x in range(8,22,3): c.rect(x,4,1,4,CREAM[0])
    for x in (2,23): post(c,x,1,4,9); c.rect(x,1,4,1,T[5])
    bar(c,0,36,29,5,4); c.rect(0,37,29,2,T[4]); c.rect(x0,41,17,4,PURP[1]); c.rect(x0,41,17,1,PURP[0]); c.rect(x0,42,17,1,PURP[2]); c.rect(8,42,1,3,GOLD[1]); c.rect(20,42,1,3,GOLD[1])
    for x in (0,21): c.rect(x,45,8,3,T[2]); c.rect(x,45,8,1,T[4]); c.rect(x,47,8,1,T[1])
    return c.outline()
def dress():
    """마네킹: 천을 씌운 몸통에 짓는 중인 옷"""
    c=C(25,46); c.rect(11,0,3,3,T[4]); c.px(11,0,T[5]); c.rect(13,1,1,2,T[2]); c.rect(10,3,5,4,CREAM[2]); c.rect(10,3,1,4,CREAM[3]); c.rect(14,3,1,4,CREAM[0])
    m=c.mask([(6,7),(18,7),(20,10),(18,14),(16,18),(8,18),(6,14),(4,10)]); c.fill(m,CREAM[2]); c.fill(m&col(c,4,6),CREAM[3]); c.fill(m&col(c,17,20),CREAM[1])
    b=c.mask([(7,9),(17,9),(17,14),(16,19),(8,19),(7,14)]); c.fill(b,BLUE[2]); c.fill(b&col(c,7,8),BLUE[3]); c.fill(b&col(c,15,17),BLUE[1]); c.rect(9,8,7,1,CREAM[3]); c.rect(10,9,5,1,CREAM[3]); c.rect(11,10,3,1,CREAM[2]); c.rect(12,12,1,6,BLUE[1])
    k=c.mask([(8,20),(16,20),(22,36),(2,36)]); c.fill(k,BLUE[2]); c.fill(k&c.mask([(8,20),(9,20),(5,36),(2,36)]),BLUE[3]); c.fill(k&c.mask([(15,20),(16,20),(22,36),(18,36)]),BLUE[1])
    for x0,x1 in ((11,9),(13,15)): c.line(x0,22,x1,35,BLUE[1])
    c.rect(8,19,9,2,GOLD[2]); c.rect(8,19,4,1,GOLD[3]); c.rect(2,35,21,2,CREAM[2]); c.rect(2,36,21,1,CREAM[1])
    c.rect(11,37,3,3,T[3]); c.rect(11,37,1,3,T[4]); c.rect(13,37,1,3,T[1]); c.rect(5,40,15,3,T[3]); c.rect(5,40,15,1,T[5]); c.rect(5,42,15,1,T[1])
    return c.outline()
def mirror():
    c=C(27,50); Y,X=np.mgrid[0:c.h,0:c.w]
    def arch(x0,x1,t,b): r=(x1-x0)/2; cx=(x0+x1)/2; return ((np.hypot(X-cx,(Y-(t+r))*1.0)<=r+.3)&(Y<=t+r))|((X>=x0)&(X<=x1)&(Y>t+r)&(Y<=b))
    for x in (0,22): post(c,x,14,3,32); c.rect(x,13,3,1,T[5])
    c.rect(1,44,23,3,T[2]); c.rect(1,44,23,1,T[4]); c.rect(1,46,23,1,T[1])
    o=arch(4,20,1,42); c.fill(o,T[3]); c.fill(o&~arch(5,20,2,42),T[5]); c.fill(o&~arch(4,19,1,41)&(X>12),T[1]); g=arch(7,17,4,39); c.fill(arch(6,18,3,40),T[0]); c.fill(g,PANE[2]); c.fill(g&(Y>27),'#6a8f9f'); c.fill(g&~arch(7,17,5,39),PANE[1])
    for k in range(13): c.fill(g&((X+Y)==22+0)|(g&((X+Y)==23)|(g&((X+Y)==24))),PANE[3]); break
    c.fill(g&(((X+Y)==27)|((X+Y)==40)|((X+Y)==41)),PANE[3]); c.fill(g&((X+Y)==23),PANE[4])
    c.rect(3,22,2,3,GOLD[2]); c.rect(20,22,2,3,GOLD[1]); c.rect(11,0,3,3,GOLD[2]); c.px(11,0,GOLD[3])
    for x in (0,21): c.rect(x,46,4,2,T[2]); c.rect(x,46,4,1,T[4])
    return c.outline()
def sewtable():
    c=C(31,32); c.rect(4,19,21,7,'#2b1a1b')
    for x in (2,23): post(c,x,18,4,12)
    c.rect(6,25,17,2,T[2]); c.rect(6,25,17,1,T[3]); top(c,0,7,29,9,3,2)
    m=c.mask([(3,8),(15,8),(15,16),(16,23),(4,23),(3,16)]); c.fill(m,RED[2]); c.rect(3,8,13,1,RED[3]); c.fill(m&row(c,16,23),RED[1]); c.rect(3,16,13,1,RED[3]); c.rect(3,8,1,8,RED[3])          # 흘러내린 천
    for x in (6,11): c.rect(x,18,1,5,RED[0]); c.rect(x+2,17,1,6,RED[2])
    c.rect(4,22,12,1,GOLD[2]); c.rect(6,12,7,1,CREAM[2]); c.rect(5,10,1,1,CREAM[2]); c.rect(14,13,1,2,CREAM[2])
    for x,R in ((18,BLUE),(24,GOLD)): c.rect(x-1,0,6,10,OUT); c.rect(x,1,4,1,T[5]); c.rect(x,8,4,1,T[3]); c.rect(x,2,4,6,R[2]); c.rect(x,2,1,6,R[3]); c.rect(x+3,2,1,6,R[1]); c.rect(x+1,4,2,1,R[1]); c.rect(x+1,6,2,1,R[1])
    c.pts([(18,12),(19,12),(20,13),(21,13)],I[6]); c.pts([(18,14),(19,14),(20,13)],I[5]); c.rect(22,12,3,1,I[2]); c.rect(22,14,3,1,I[2]); c.px(25,11,I[2]); c.px(25,15,I[2]); c.px(26,12,I[2]); c.px(26,14,I[2])     # 가위
    return c.outline()
TUNIC=['..3ww2..','.32ww21.','33222211','32122121','32122121','31322111','..3222..','..gggg..','..3221..','..3221..','.332211.','.322221.','.322221.','.311111.']
GOWN=['..w..w..','..3221..','.332211.','..3221..','..3221..','..wwww..','..3221..','.332211.','.322121.','33212211','32212121','32212121','32212121','wwwwwwww']
COAT=['..3112..','.332121.','33321211','32321121','32321g21','32321121','31321111','..321g..','..3211..','..3211..','..321g..','..3211..','.332111.','.322111.','.322111.','.111111.']
def clothrack():
    """옷걸이: 붉은 윗옷, 푸른 치마옷, 초록 겉옷"""
    c=C(31,33); c.rect(3,4,23,22,'#2b1f1f')
    for x in (0,25): post(c,x,2,4,27)
    for x,G,R in ((3,TUNIC,RED),(18,COAT,GRN),(10,GOWN,BLUE)): c.rect(x+3,4,2,2,I[4]); c.px(x+3,4,I[5]); glyph(c,x,6,G,R)
    bar(c,0,1,29,3,4); c.rect(1,25,27,2,T[2]); c.rect(1,25,27,1,T[4]); c.rect(4,27,21,1,OUT)
    for x in (0,24): c.rect(x,27,5,3,T[2]); c.rect(x,27,5,1,T[4]); c.rect(x,29,5,1,T[1])
    return c.outline()
def stairs_up():
    """벽 쪽으로 올라가는 계단: 디딤널은 밝고 앞널은 어둡다. 위로 갈수록 그늘, 꼭대기는 위층으로 트인 어둠"""
    c=C(31,49); c.rect(3,1,23,46,'#1d1013')
    H=[(6,'#4a2c24','#2a1719','#5e3a2c'),(13,'#6a4030','#382020','#7e5038'),(20,'#85553a','#47271f','#a06a44'),(27,'#9c6842','#55302a','#bc8652'),(34,'#a87246',T[1],'#c8965e'),(40,T[4],T[2],T[5])]
    for y,tr,ri,hi in H: c.rect(4,y,21,3,tr); c.rect(4,y,21,1,hi); c.rect(4,y+3,21,4,ri); c.rect(4,y+3,21,1,OUT)
    for y,x in ((20,9),(27,14),(34,7),(40,13)): c.rect(x,y+1,6,1,T[2] if y<40 else T[3])
    for x in (0,25): post(c,x,3,4,44); c.rect(x,1,4,3,T[4]); c.rect(x,1,4,1,T[5]); c.rect(x,46,4,1,T[1]); c.rect(x+(4 if x==0 else -1),2,1,45,OUT)
    return c.outline()
def stairs_down():
    """바닥에 뚫린 계단 구멍: 돌 테, 안으로 갈수록 어둡다"""
    c=C(31,31); c.rect(0,0,31,31,OUT); c.rect(1,1,29,29,S[1])
    for x,w in ((1,9),(11,10),(22,8)):
        c.rect(x,1,w-1,3,S[3]); c.rect(x,1,w-1,1,S[5]); c.rect(x,3,w-1,1,S[2]); c.rect(x,27,w-1,3,S[4]); c.rect(x,27,w-1,1,S[5]); c.rect(x,29,w-1,1,S[2])
    for y,h in ((5,8),(14,6),(21,5)):
        c.rect(1,y,3,h,S[3]); c.rect(1,y,1,h,S[4]); c.rect(1,y+h-1,3,1,S[1]); c.rect(27,y,3,h,S[2]); c.rect(27,y,1,h,S[1]); c.rect(27,y+h-1,3,1,S[1])
    c.rect(4,4,23,23,'#150c10')
    for y,h,tr,ri in ((9,3,'#3a2420','#24161a'),(13,3,'#5a3a2c','#33191a'),(17,4,'#85553a','#47271f'),(22,5,T[4],T[1])): c.rect(5,y,21,h,tr); c.rect(5,y,21,1,T[5] if y>20 else tr); c.rect(5,y+h-1,21,1,ri)
    c.rect(4,4,1,23,OUT); c.rect(26,4,1,23,OUT); c.rect(4,4,23,1,OUT); return c
# ------------------------------------------------------------------ 저장
ROOM={**{k:globals()[k] for k in ('wall_plaster','wall_stone','wall_plank','wall_log','wall_brick','floor_flag','floor_wood','floor_temple','floor_tower','wall_tower','cap','front','sill')},'side_l':side,'side_r':lambda: side(True),
    'window':RF.window,'toolboard':RF.toolboard,**{k:globals()[k] for k in ('window_c','arch_window','shelf_bottles','mug_rack','tapestry','banner','stained_window','map_board','notice','herb_rack','thread_shelf','shelf_goods','picture','clock','lantern','star_chart','flask_shelf','window_tall','wall_books','sconce','moon_window','astrolabe','crystal')},
    **{f'window_tall_{e}':(lambda h=h: window_tall(ramp(h))) for e,h in EL.items()},**{f'crystal_{e}':(lambda h=h: crystal(ramp(h))) for e,h in EL.items()}}
KINDS={'inn':{'wall':'plaster','floor':'wood','deco':[['picture',0.5,-11],['window_c',2,-13],['clock',3.5,-13]]},
    'house':{'wall':'plaster','floor':'wood','deco':[['lantern',0.45,-12],['window_c',2,-13],['herb_rack',3.3,-12]]},
    'tavern':{'wall':'plank','floor':'wood','deco':[['lantern',0.5,-12],['shelf_bottles',2,-12],['window',4,-12],['mug_rack',5.4,-8],['lantern',6.6,-12]]},
    'forge':{'wall':'stone','floor':'flag','deco':[['window',2.6,-12],['toolboard',4.1,-12]]},
    'temple':{'wall':'plaster','floor':'temple','deco':[['tapestry',1,-13],['arch_window',1.85,-13],['stained_window',3,-17],['arch_window',4.15,-13],['tapestry',5,-13]]},
    'guild':{'wall':'log','floor':'wood','deco':[['banner',0.5,-13],['map_board',2,-12],['notice',4,-12],['banner',5.5,-13]]},
    'market':{'wall':'plank','floor':'wood','deco':[['lantern',0.5,-12],['shelf_goods',2,-12],['window',4,-12],['herb_rack',6,-12]]},
    'tailor':{'wall':'plaster','floor':'wood','deco':[['thread_shelf',2,-13]]},
    'tower':{'wall':'tower','floor':'tower','deco':[['window_tall',0.5,-14],['flask_shelf',1.53,-13],['star_chart',2.92,-14]],
        'deco_up':[[['wall_books',1,-13],['sconce',2.25,-12],['window_tall',2.95,-14],['sconce',3.65,-12]],[['astrolabe',0.5,-14],['moon_window',2,-17],['crystal',3.5,-19]]]}}
FURN={k:globals()[k] for k in ('altar','bed','chair','clothrack','counter','desk','dress','furnace','loom','mirror','rack','staffrack','rug','sewtable','shelf','stairs_down','stairs_up','barrel','table','chest','crate','crate_veg','bench','pot','anvil','basket','quench','workbench')}
DX={'furnace':16,'workbench':16}
# 게임의 가구 자리 (game.js FURN과 같다. 모형을 찍을 때만 쓴다)
PLACE={'inn':(4,4,[(0,1,'bed'),(3,1,'chest'),(0,3,'chair'),(3,3,'pot')]),'tavern':(7,5,[(0,1,'barrel'),(1,1,'counter'),(2,1,'counter'),(6,1,'barrel'),(1,3,'table'),(5,3,'table')]),
    'forge':(5,4,[(0,1,'furnace'),(3,2,'anvil'),(4,1,'rack')]),'forge+':(5,4,[(0,1,'furnace'),(2,1,'quench'),(3,1,'workbench'),(3,2,'anvil'),(0,3,'crate')]),'temple':(6,6,[(2,1,'altar'),(3,1,'altar'),(1,3,'bench'),(4,3,'bench'),(1,4,'bench'),(4,4,'bench')]),
    'guild':(6,5,[(1,2,'desk'),(2,2,'desk'),(5,1,'rack')]),'market':(7,4,[(1,1,'counter'),(2,1,'counter'),(4,1,'crate'),(5,1,'crate_veg'),(0,2,'barrel')]),'house':(4,4,[(0,1,'bed'),(3,1,'chest'),(3,2,'table'),(1,2,'rug'),(0,3,'basket')]),
    'tailor':(4,4,[(0,1,'loom'),(1,1,'dress'),(2,1,'dress'),(3,1,'mirror'),(0,2,'sewtable'),(3,2,'clothrack')]),'tower':(4,4,[(0,1,'staffrack'),(1,1,'desk'),(3,1,'stairs_up')]),'tower+':(4,4,[(0,1,'shelf'),(1,1,'shelf'),(3,1,'stairs_down'),(0,3,'stairs_up'),(3,3,'desk')]),'tower++':(4,4,[(0,1,'bed'),(3,1,'altar'),(0,3,'stairs_down'),(3,3,'chest')])}
def mock(k,A,person=None,wall=None):
    """게임(render.js)과 같은 셈으로 방 하나를 짠다"""
    w,h,fur=PLACE[k]; K=KINDS[k.rstrip('+')]; m=16; W,H=w*32,h*32; c=C(W+m*2,H+m*2+26); ox,oy=m,m+25
    def tile(im,x,y,W2,H2):
        for j in range(H2):
            for i in range(W2):
                q=im.a[j%im.h,i%im.w]
                if q[3] and 0<=y+j<c.h and 0<=x+i<c.w: c.a[y+j,x+i]=q
    tile(A['floor_'+K['floor']],ox,oy+32,W,H-32)
    for y,k2 in ((0,.55),(1,.55),(2,.8),(3,.8),(4,.8)): q=np.s_[oy+32+y,ox:ox+W,:3]; c.a[q]=(c.a[q]*k2).astype(np.uint8)
    tile(A['wall_'+(wall or K.get('wall','stone'))],ox,oy-20,W,52)
    up=k.count('+') if K is KINDS['tower'] else 0
    for n,tx,dy in (K['deco_up'][up-1] if up else K['deco']): im=A[n]; c.paste(im,ox+int(math.floor(tx*32-im.w/2+.5)),oy+dy)
    tile(A['side_l'],ox-7,oy-20,7,H+22); tile(A['side_r'],ox+W,oy-20,7,H+22); tile(A['cap'],ox-7,oy-25,W+14,5)
    ps=[(ry+.8,rx,ry,t) for rx,ry,t in fur]+([(h-.6,w/2-.5,h-.6,None)] if person is not None else [])
    for d,rx,ry,t in sorted(ps,key=lambda q:q[0]):
        if t is None: c.paste(person,ox+int(rx*32),oy+int(ry*32)-person.h+6); continue
        im=A[t]; x=int(math.floor(ox+rx*32+16+DX.get(t,0)-im.w/2+.5)); y=oy+ry*32+(16-im.h//2 if t in('rug','stairs_down') else 28-im.h)
        if t not in('rug','stairs_down'):
            e=c.ell(x+2,oy+ry*32+24,x+im.w+1,oy+ry*32+32); c.a[e,:3]=(c.a[e][:,:3]*.72).astype(np.uint8)
        c.paste(im,x,y)
    tile(A['front'],ox-7,oy+H-2,W+14,9); c.paste(A['sill'],ox+(W-32)//2,oy+H-2); return c
if __name__=='__main__':
    A={}; J={'room':{},'furn':{}}
    for d,T0 in (('room',ROOM),('furn',FURN)):
        os.makedirs(os.path.join(DST,d),exist_ok=True)
        for f in os.listdir(os.path.join(DST,d)): os.remove(os.path.join(DST,d,f))
        for k,f in T0.items():
            c=f(); A[k]=c; c.save_tex(os.path.join(DST,d,k+'.png')); J[d][k]={'w':c.w,'h':c.h}
            if d=='furn': J[d][k]['x1']=1
            if k in DX: J[d][k]['dx']=DX[k]
            al=c.a[...,3]; assert set(np.unique(al))<={0,255},k
            if d=='furn': print(f'{k} {c.w}x{c.h}',end='  ')
    J['room']['_kinds']=KINDS
    for d in J: json.dump(J[d],open(os.path.join(DST,d,d+'.json'),'w',encoding='utf8'),ensure_ascii=False,indent=1)
    print()
    if len(sys.argv)>1:
        D=sys.argv[1];
        def sheet(keys,f,S,W0=300,bg='#5a5355'):
            x=y=6; hh=0; pos=[]
            for k in keys:
                a=A[k]
                if x+a.w>W0-6: x=6; y+=hh+6; hh=0
                pos.append((k,x,y)); x+=a.w+6; hh=max(hh,a.h)
            c=C(W0,y+hh+6); c.rect(0,0,c.w,c.h,bg)
            for k,x,y in pos: c.paste(A[k],x,y)
            c.save(os.path.join(D,f),S)
        fk=list(FURN); sheet(fk[:9],'furn1.png',6,250,WF[3]); sheet(fk[9:18],'furn2.png',6,250,WF[3]); sheet(fk[18:],'furn3.png',6,250,WF[3])
        dk=[k for k in ROOM if k in('window','toolboard') or list(ROOM).index(k)>list(ROOM).index('toolboard')]; sheet(dk,'deco.png',6,240,L[1])
        person=None; pf=os.path.join(D,'person.png')
        if os.path.exists(pf): im=np.array(Image.open(pf).convert('RGBA')); person=C(im.shape[1],im.shape[0]); person.a=im
        for k in PLACE: mock(k,A,person).save(os.path.join(D,'mock_'+k.replace('++','3').replace('+','2')+'.png'),4,'#8e9248')
        for wl in ('plaster','stone','plank','log','brick'): mock('house',A,person,wl).save(os.path.join(D,'wall_'+wl+'.png'),4,'#8e9248')
