"""짐승 움직임 컷: python tools/dot/animals.py [종 …] → out_animals/tex/beast/*.png + beast.json (docs/PIXEL_RULES.md 움직임 표)"""
import sys,os,json
from animals_core import *
HERE=os.path.dirname(os.path.abspath(__file__)); OUTD=os.path.join(HERE,'out_animals','tex','beast')
# ---------------- 사슴 ----------------
DEER_HEAD='''
.o....o.oo....
oo....ooo.....
oo.oo.ono.....
oooo...oo.....
.ono...oooo...
..oooooonoo...
...oooo.oooo..
.ooKKKKOKKD...
..BBBKOBBB....
..ccBBBBBBB...
....DBBBBBB...
.....BBOOBB...
.....BBBOBBB..
.....BBBBBBBK.
.....BBBBBBDK.
....BBBBD.....
'''
DEER_NECK='''
..BBBD.
..BBBDc
.BBBBcc
BBBBBcc
BBBBBcc
BBBBBcc
BBBBBcc
'''
DEER_LOOK='''
....o.....o...
....oo...oo...
.o..oo.o.oo...
.oo..ooooo....
..ooooooo.....
...ooKKKBB..KK
.cc.KKBBBBBBKK
..cBBBBoBBBCC.
....DBBBBBBC..
....BBBBBB....
....BBBBB.....
....BBBDc.....
....BBBDc.....
....BBBcc.....
....BBBcc.....
....BBBcc.....
....BBBcc.....
...BBBBcc.....
..BBBBBcc.....
'''
DEER_BODY='''
.....LLLL............
...LBBBBBLLLLBBBBBBcc
...BBBBBBBBBBBBBBBBcc
...BBBBBBBBBBBBBBBBcc
...BBBBBBBBBBBBBBBBcc
...BBBBBBBBBBBBBBBccc
...BBBBBBBBBBBBBBBcc.
...BBBBBDDDDBBBBBccc.
....BBBDccccDBBBBcc..
'''
# 고개를 숙인 머리: 45도 · 땅에 닿은 것
DEER_HEAD45='''
...o....o...
.o.oo..oo...
.oo.o.oo..o.
..oooooo.oo.
ccBKKKoooo..
.cBBBBKKo...
..BBBBBBB...
..BBBooBB...
...BBBoBBB..
....BBBBBBB.
.....BBBBBBK
......DBBBKK
'''
DEER_HEADG='''
......o...o.
.....oo.ooo.
..o..o.oo...
..oooooo..oo
..oKKoooooo.
ccBKKKo.....
.cBBBBBB....
..BBBBBB....
..BBBoBBB...
..DBBooBB...
...BBBBBB...
...DBBBBB...
....BBBBK...
....DBBKK...
'''
DEER_LOWB='''
.....LLLL............
...LBBBBBLLLLBBBB....
...BBBBBBBBBBBBBBBB..
...BBBBBBBBBBBBBBBBB.
...BBBBBBBBBBBBBBBBB.
...BBBBBBBBBBBBBBBBB.
...BBBBBBBBBBBBBBBBc.
...BBBBBDDDDBBBBBcc..
....BBBDccccDBBBBc...
'''
def deer():
    s=Quad('f_deer',dict(K='140409',k='2b1817',D='7b4431',B='a4643c',L='bf8866',c='d3ac91',C='ddc0aa',n='a4643c'),45)
    s.ox,s.oy=30,21; s.gr=[38,38,37,37]; s.root=[(6,24),(14.5,25),(9,24),(18,25)]; s.foot=[4,15,9,19]; s.toe,s.past,s.at,s.nx=1,2,.52,17
    s.wide=dict(hN=(5,3,2,1,1),hF=(4,3,1.4,1,1),fN=(4,2,1.4,1,1),fF=(3,2,1,1,1)); s.legc='BD'
    s.torsos=dict(stand=(0,18,DEER_BODY),low=(0,18,DEER_LOWB)); s.heads=dict(up=(12,0,DEER_HEAD),h45=(20,16,DEER_HEAD45),g=(20,24,DEER_HEADG),gc=(20,24,DEER_HEADG.replace('...DBBBBB...','...DBBBBB...').replace('....BBBBK...\n....DBBKK...','....BBBKK...\n...DBB.K....')),look=(11,-1,DEER_LOOK))
    def nk(J,ven=0):
        """목: 앞(아래)쪽 두 칸은 흰 목털"""
        return lambda m,X,Y: limb(m,[(X+x,Y+y,w) for x,y,w in J],lambda i,w,u,v:'c' if (i<1 if ven and v else i>=w-(1 if ven else 2)) and u<.9 else 'B')
    s.necks=dict(up=(14,15,DEER_NECK),fwd=nk([(17,23,7),(19,19,6),(22,15,5)]),out=nk([(17,23,7),(20,20,6),(24,18,5)]),half=nk([(16,22,7),(20,21,6),(23,20,5)],1),low=nk([(16,22,7),(20,25,6),(23,30,5)],1))
    s.tails=dict(down=(0,17,'.B\n.BB\n.BBB\n..BB'),up=(0,14,'.C\nCB\nCBB\n.BB\n.BBB'),out=(-2,17,'CB\nCCBB\n.CBBB\n...BB'))
    S=[(4,0,1.5),(15,0,0),(9,0,1.5),(19,0,0)]
    s.cut(s.pose(S))
    # 숨: 가슴이 부풀 때 머리가 늦게 따라 오른다
    i1=s.cut(s.pose(S,hd=(0,1))); i2=s.cut(s.pose(S,pitch=[(9,0),(13,1)],hd=(0,0))); s.a['idle']=[0,0,i1,i2,i2,i1]
    T=[(6,0),(3,0),(0,0),(-3,0),(-6,0),(-6,3),(-1,4),(5,2)]; w=s.gait(T,[1,1.5,1.5,1.5,1,3,4,2.5],[0,0,0,0,0,2,3.5,1.5])
    s.a['walk']=[s.cut(s.pose(L,body=[1,0,0,1,1,0,0,1][i],hd=(0,[-1,0,0,0,-1,0,0,0][i]))) for i,L in enumerate(w)]
    # 달리기: 뒷발 모아 딛기 → 차고 나가기 → 몸을 뻗어 뜨기 → 앞발 딛기 → 앞발로 넘기 → 모아 뜨기
    R=[dict(L=[(9,0,1),(17,8,4),(13,0,1),(21,9,4)],pitch=[(2,1),(9,1),(16,-1)],body=0,neck='fwd',hd=(3,2)),
       dict(L=[(-3,0,0),(23,9,2),(1,0,0),(26,11,2)],pitch=[(2,1),(18,-3)],body=0,neck='fwd',hd=(3,2)),
       dict(L=[(-8,5,0),(27,7,0),(-5,7,0),(30,9,0)],pitch=[(2,0),(18,-1)],body=-4,neck='out',hd=(5,5)),
       dict(L=[(-5,8,3),(22,0,0),(-1,10,3),(25,3,0)],pitch=[(2,-2),(18,1)],body=-1,neck='out',hd=(5,4)),
       dict(L=[(3,7,4),(12,0,0),(7,8,4),(15,0,0)],pitch=[(2,-1),(9,-1),(18,1)],body=0,neck='fwd',hd=(3,2)),
       dict(L=[(11,4,2),(10,6,3),(15,5,2),(14,7,3)],pitch=[(2,1),(9,-1),(17,0)],body=-3,neck='fwd',hd=(3,2))]
    s.a['run']=[s.cut(s.pose(tail='up' if i not in(2,3) else 'out',**r)) for i,r in enumerate(R)]
    s.a['look']=[s.cut(s.pose(S,hd=(0,-1),nd=(0,0),tail='up')),*[s.cut(s.pose(S,head='look',tail=k)) for k in ('up','down','down','up','down')],s.cut(s.pose(S,hd=(0,-1),tail='up'))]
    G=[dict(torso='low',neck='half',head='h45',hd=(2,-5)),dict(torso='low',neck='low',head='h45',hd=(1,4)),dict(torso='low',neck='low',head='g',hd=(1,1))]
    s.a['graze']=[s.cut(s.pose(S,**q)) for q in G]
    s.a['chew']=[s.a['graze'][2],s.cut(s.pose(S,torso='low',neck='low',head='g',hd=(1,0))),s.cut(s.pose(S,torso='low',neck='low',head='gc',hd=(1,1))),s.cut(s.pose(S,torso='low',neck='low',head='g',hd=(1,0),tail='up'))]
    g,c=s.a['graze'],s.a['chew']; s.a['sniff']=[g[0],g[1],c[0],c[1],c[2],c[3],c[2],g[1],g[0]]
    up=s.cut(s.pose(S,tail='up')); s.a['swish']=[up,0,up,0,0,up,0]
    P=[(4,0,1.5),(16,3,3),(9,0,1.5),(19,0,0)]; p1=s.cut(s.pose(P,hd=(0,1))); p2=s.cut(s.pose([P[0],(17,1,1),P[2],P[3]],hd=(0,1))); s.a['shift']=[p2,p1,p1,p2,0]
    s.a['hurt']=[s.cut(s.pose([(7,0,2.5),(18,1,0),(12,0,2.5),(22,2,0)],pitch=[(3,2),(17,-1)],nd=(-1,0),hd=(-1,1),tail='up'))]
    return s
# ---------------- 소 ----------------
COW_BODY='''
....cCCCCC................
..cCCCCCCCCBBB............
.cCCCCCCCBBBBBBB..........
.CCCCCCCBBBBBBBBBBB.......
BBCCCCCBBBBBBBBBBBCCCCC...
BBBCCCBBBBBBBBBBBCCCCCCC..
BBBBCCBBBBBBBBBBCCCCCCCC..
BBBBBCBBBBBBBBBBCCCCCCCC..
BBBBBCBBBBBBBBBBCCCCCCCC..
BBBBCCBBBBBBBBBBCCCCCCCC..
BBBBCCBBBBBBBBBCCCCCCCCCc.
BBBCCCBBBBBBBCCCCCCCCCCcc.
BBCCCCCBBBBBCCCCBBBBCCCcc.
BBCCCCCCBBBBCCCBBBBBBCCccc
.CCCCCCCCBBCCCCBBBBBBCCccc
.CCCCCCCCCCCCCCBBBBBBCCccc
.CCCCCCCCCCCCCCCBBBBCCCcccc
.CCCCCCCCCCCCCCCCBBCCCCcccc
.cCCCCCcCCCCCCCCCCCCCCCcccc
.ccCCCccccccccCCCCCCCCccccc
..ccccKKKKKccccccCCCCcccc..
.....KpPPpK...............
......pPp.................
'''
COW_LOW='''
....cCCCCC................
..cCCCCCCCCBBBB...........
.cCCCCCCCBBBBBBBBCC.......
.CCCCCCCBBBBBBBBBBBCCC....
BBCCCCCBBBBBBBBBBBCCCCCC..
BBBCCCBBBBBBBBBBBCCCCCCCC.
BBBBCCBBBBBBBBBBCCCCCCCCCC
BBBBBCBBBBBBBBBBCCCCCCCCCCC
BBBBBCBBBBBBBBBBCCCCCCCCCCC
BBBBCCBBBBBBBBBBCCCCCCCCCCCC
BBBBCCBBBBBBBBBCCCCCCCCCCCCC
BBBCCCBBBBBBBCCCCCCCCCCCCCCC
BBCCCCCBBBBBCCCCBBBBCCCCCCCC
BBCCCCCCBBBBCCCBBBBBBCCCCCCC
.CCCCCCCCBBCCCCBBBBBBCCCCCCC
.CCCCCCCCCCCCCCBBBBBBCCCCCC.
.CCCCCCCCCCCCCCCBBBBCCCcccc.
.CCCCCCCCCCCCCCCCBBCCCcccc..
.cCCCCCcCCCCCCCCCCCCCCcccc..
.ccCCCccccccccCCCCCCCcccc...
..ccccKKKKKccccccCCCCccc....
.....KpPPpK...............
......pPp.................
'''
COW_HEAD='''
.............H.....
..............c....
...H..........c....
..H......CC..cc....
..Hc...CCCCCCKK....
..cccKKCCCCCCCKB...
..KbBBKBBCCCCCCK...
.KbBBKBBBBCCCCC....
.bBBKBBBBBBCCCC....
bBBKKBBBKKBBCCC....
bbKKBBBBKKBBCCC....
.KK.BBBBKKBBCCCC...
...cBBBBBBBBCCCCC..
....CBBBBBBCCCPPPP.
....KCBBBBCCPPPPPP.
.....KCCCCCPPPPKPP.
......KCccCPPPPPPP.
........KKKPPPPp...
'''
COW_HEAD45='''
............H....
...H........cc...
..Hc....CCC.cK...
..HccKCCCCCCKKB..
...KBKBCCCCCCKB..
.bBBKBBBCCCCC....
bBBKKBBBBCCCC....
bbKKBBBKKBCCCC...
.KKBBBBKKBCCCCC..
....BBBBBBCCCCC..
....cBBBBBCCCCPP.
.....CBBBCCCPPPPP
......KCCCCPPPPKP
.......KKcCPPPPPP
.........KKPPPPp.
'''
COW_HEADG='''
...H...........
...H.........H.
...HK.CCCCCC.H.
...HHHKCCCCCKH.
....BBKCCCCCKK.
.BBBKKBBCCCCCKb
BbbbKBBBCCCCC..
bbbKBBBBBCCCC..
.KKBBBBBBCCCC..
...bBBKKBCCC...
...bBBKKBCCC...
....bBBBBCCCC..
.....BBBCCCCC..
......cCCPPPPP.
.......PPPPKPP.
........PPPPP..
'''
COW_HEADE=COW_HEAD.replace("""..KbBBKBBCCCCCCK...
.KbBBKBBBBCCCCC....
.bBBKBBBBBBCCCC....
bBBKKBBBKKBBCCC....
bbKKBBBBKKBBCCC....
.KK.BBBBKKBBCCCC...""","""bbBBBKBBCCCCCCK...
bBBBKKBBBBCCCCC....
.KKKKBBBBBBCCCC....
....BBBBKKBBCCC....
....BBBBKKBBCCC....
....BBBBKKBBCCCC...""")
COW_HEADC=COW_HEADG.replace("""......cCCPPPPP.
.......PPPPKPP.
........PPPPP..""",""".......CCPPPPP.
.......cPPPPKPP
........cPPPPP.""")
def farm(s,S,walk,run,G,tw=None,tr=None,sw=None,hurt=None,shift=None,bob=(1,0,0,1,1,0,0,1),nod=(0,0,1,0,0,0,1,0),air=(0,1,-1),runhd=1,breath=1,ear='ear',bend=(1,1),lead=(0,2,4,6)):
    '''가축 공통 차례. walk = 딛는 폭 · 드는 높이, run = 잰걸음 폭 · 높이, G = 숙이는 세 자세, tw · tr · sw = 걸을 때 · 달릴 때 · 휘두를 때 꼬리'''
    s.cut(s.pose(S)); dn=sorted(s.tails)[0] if 'down' not in s.tails else 'down'
    i1=s.cut(s.pose(S,hd=(0,1))); i2=s.cut(s.pose(S,body=breath)); s.a['idle']=[0,0,i1,i2,i2,i1]
    d,h=walk; bh,bf=bend; w=s.gait([(2*d,0),(d,0),(0,0),(-d,0),(-2*d,0),(-2*d,h-1),(-.5*d,h),(1.5*d,h-1)],[.5*bh,bh,bh,bh,.5*bh,1.5*bh,2*bh,1.5*bh],[0,0,0,0,0,bf,2*bf,bf],lead)
    s.a['walk']=[s.cut(s.pose(L,body=bob[i],hd=(0,nod[i]),tail=(tw or [dn])[i%len(tw or [dn])])) for i,L in enumerate(w)]
    d,h=run; r=s.gait([(d,0),(0,0),(-d,0),(-d-2,h-1),(-1,h),(d-1,h-2)],[.5*bh,bh,.5*bh,2*bh,3*bh,bh],[0,0,0,bf,3*bf,bf],(0,3,3,0))
    s.a['run']=[s.cut(s.pose(L,body=air[i%3],hd=(runhd,[1,2,1,1,2,1][i]*(1 if runhd else 0)),tail=(tr or [dn])[i%len(tr or [dn])])) for i,L in enumerate(r)]
    g=[s.cut(s.pose(S,**{'hfront':True,'torso':'low',**q})) for q in G]; s.a['graze']=g; q={'hfront':True,'torso':'low',**G[2]}; x,y=q.get('hd',(0,0)); t2=(sw or [dn])[0]
    s.a['chew']=[g[2],s.cut(s.pose(S,**{**q,'head':'gc'})),s.cut(s.pose(S,**{**q,'hd':(x,y-1),'tail':t2})),s.cut(s.pose(S,**{**q,'head':'gc','hd':(x,y-1),'tail':t2}))]
    q=dict(G[1]); x,y=q.get('hd',(0,0)); n=s.cut(s.pose(S,**{'hfront':True,'torso':'low',**q,'hd':(x,y+1)})); s.a['sniff']=[g[0],g[1],n,g[1],n,g[1],g[0]]
    u=s.cut(s.pose(S,hd=(0,-1))); e=s.cut(s.pose(S,hd=(0,-1),head=ear)); s.a['look']=[u,u,e,u,e,u,0]
    if sw: s.a['swish']=[s.cut(s.pose(S,tail=k,head=ear if k=='up' else 'up')) for k in sw]
    k=shift or (-1,3); P=[(S[0][0]+k[0],1,S[0][2]+.5),*S[1:]]; Q=[(S[0][0]+k[0]*2,k[1],S[0][2]+1.5),*S[1:]]; p1,p2=s.cut(s.pose(P)),s.cut(s.pose(Q,hd=(0,1),tail=t2)); s.a['shift']=[p1,p2,p2,p1,0]
    s.a['hurt']=[s.cut(s.pose(**hurt))]; return s
def tilt(m,k):
    '''머리 지도를 앞으로 갈수록 k칸까지 내린다(고개 숙이는 사이 자세)'''
    m=rows(m); n=m.shape[1]; return shear(m,lambda i:rnd(k*i/(n-1)))[0]
COWT=dict(C=('f4e4bc','f4e4bc','e0b66c','f4e4bc'),c=('c4a484','c4a484','9b6b31','c4a484'),d=('a68870','a68870','7e5426','a68870'))
def cowtail(*J):
    '''가는 꼬리 끝에 짙은 술'''
    return lambda g,X,Y:(limb(g,[(X+x,Y+y,1) for x,y in J[:-1]],'c'),limb(g,[(X+J[-2][0],Y+J[-2][1],1),(X+(J[-2][0]+J[-1][0])/2,Y+(J[-2][1]+J[-1][1])/2,2),(X+J[-1][0],Y+J[-1][1],1)],'b'))
def shade(a,b): return lambda i,w,u,v:b if i==w-1 and w>1 and u>.2 else a
def cow():
    s=Quad('l_cow',dict(K='15040d',**COWT,B=('8c5c3c','4a4650','84522b','663828'),b=('6f4632','24222a','6e4222','40241c'),P='eaa495',p='c48e80',H='a49682',h='402b29'),49,4)
    s.ox,s.oy=30,27; s.gr=[31,32,29,30]; s.root=[(6.5,19),(21.5,20),(11.5,20),(26,20)]; s.toe,s.past,s.at,s.nx=.5,2,.5,23; s.tsep=s.plumb=True
    s.wide=dict(hN=(6,5,3,2,2),hF=(5,4,3,2,2),fN=(6,4,3,2,2),fF=(5,4,3,2,2)); s.legc=(shade('C','c'),shade('c','d')); S=[(5,0,1),(21,0,0),(11,0,1),(26,0,0)]; s.foot=[q[0] for q in S]
    s.hoof=lambda g,x,y,far,lift,hind: put(g,'.hh\nhhh' if not lift else 'hh.\nhhh' if lift<2 else 'hhh\n.hh',x-1,y-1)
    s.torsos=dict(stand=(3,2,COW_BODY),low=(3,2,COW_LOW)); s.necks={}; s.heads=dict(up=(22,1,COW_HEAD),h45=(24,8,COW_HEAD45),g=(24,16,COW_HEADG),gc=(24,16,COW_HEADC),ear=(22,1,COW_HEADE))
    T=cowtail; s.tails=dict(down=T((3,5),(1,8),(1,14),(1,19)),b1=T((3,5),(0,8),(-1,13),(-2,18)),b2=T((3,5),(0,7),(-3,11),(-6,14)),up=T((3,5),(0,4),(-3,6),(-6,4)),f1=T((3,5),(1,8),(2,13),(3,18)))
    return farm(s,S,(2,3),(6,5),[dict(head='up',hd=(2,4)),dict(head='h45',hd=(1,4)),dict(head='g')],['down','down','b1','b1'],['b2','b2','up'],['b1','b2','up','b2','b1','f1','b1','b2','up','b2','b1'],
        dict(L=[(8,0,1.5),(24,1,0),(14,0,1.5),(29,2,0)],pitch=[(3,2),(22,0)],hd=(-1,-1),head='ear',tail='up'))
# ---------------- 송아지 ----------------
CALF_BODY='''
.CCCCBBBBBB........
cCCCBBBBBBBBCC.....
BCCBBBBBBBBCCCCC...
BBCBBBBBBBCCCCCCC..
BBBCBBBBBBCCCCCCCC.
BBBCBBBBBCCBBCCCCc.
BBCCCBBBCCBBBCCCcc.
BCCCCCCCCCBBBBCCcc.
CCCCcCCCCCBBBBCCcc.
CCCccCCCCcCBBCCCcc.
.ccKKccccccCCCCcc..
'''
CALF_LOW='''
.CCCCBBBBBBB.......
cCCCBBBBBBBBCCC....
BCCBBBBBBBBCCCCCC..
BBCBBBBBBBCCCCCCCC.
BBBCBBBBBBCCCCCCCCC
BBBCBBBBBCCBBCCCCCCC
BBCCCBBBCCBBBCCCCCCC
BCCCCCCCCCBBBBCCCCCC
CCCCcCCCCCBBBBCCCCc.
CCCccCCCCcCBBCCCcc..
.ccKKccccccCCCCcc...
'''
CALF_HEAD='''
.......CCCC.....
.bBB..BBCCCCCKbb
bBBBKBBBBCCCCK..
bBKKBBBBBBCCC...
.KK.BBBBBBBCC...
...cBBBKKBBCC...
...cBBBKKBBCCC..
....CBBBBCPPPP..
.....CBBCCPPPPP.
......cCCCPPPKP.
........KKPPPP..
'''
CALF_HEADE=CALF_HEAD.replace('.bBB..BBCCCCCKbb\nbBBBKBBBBCCCCK..\nbBKKBBBBBBCCC...\n.KK.BBB','bb....BBCCCCCKbb\nbBBBKBBBBCCCCK..\n.bBBKBBBBBCCC...\n..KKBBB')
CALF_HEADG='''
.....BBCCCC....
bBB.BBBCCCCCKb.
bBBKBBBBCCCCK..
.KKBBBBBBCCC...
...BBBBBBCCC...
...BBBKKBCC....
...BBBKKBCC....
....BBBBBCC....
.....BBCCCCC...
......CPPPPP...
.......PPKPP...
'''
def calf():
    s=Quad('l_calf',dict(K='2b1522',**COWT,B=('945c3c','3d3943','7c4c28','593023'),b=('794837','24222a','6e4222','40241c'),P='e29a86',h='603a31'),45,4)
    s.ox,s.oy=30,39; s.gr=[19,20,18,19]; s.root=[(6,13),(16,13),(9.5,13),(19.5,13)]; s.toe,s.past,s.at,s.nx=.4,1,.5,17; s.tsep=s.plumb=True
    s.wide=dict(hN=(4,3,2,2,2),hF=(3,2,2,2,2),fN=(4,3,2,2,2),fF=(3,2,2,2,2)); s.legc=(shade('C','c'),shade('c','d')); S=[(5,0,1),(16,0,0),(9,0,0),(20,0,0)]; s.foot=[q[0] for q in S]
    def hoof(g,x,y,far,lift,hind): put(g,'hh',x,y)
    s.hoof=hoof; s.torsos=dict(stand=(4,4,CALF_BODY),low=(4,4,CALF_LOW)); s.necks={}
    s.heads=dict(up=(14,1,CALF_HEAD),h45=(14,1,tilt(CALF_HEAD,4)),g=(16,10,CALF_HEADG),gc=(16,10,CALF_HEADG.replace('......CPPPPP...\n.......PPKPP...','.......CPPPP...\n.......PPPKPP..')),ear=(14,1,CALF_HEADE))
    T=cowtail; s.tails=dict(down=T((4,6),(2,8),(2,11),(0,14)),b1=T((4,6),(1,8),(0,11),(-2,13)),b2=T((4,6),(1,7),(-1,9),(-4,10)),up=T((4,6),(1,5),(0,3),(2,0)),f1=T((4,6),(2,8),(3,11),(2,14)))
    return farm(s,S,(1.5,3),(5,4),[dict(head='up',hd=(1,3)),dict(head='h45',hd=(2,5)),dict(head='g')],['down','down','b1','b1'],['up','b2','up'],['b1','b2','up','b2','b1','f1','b1','b2','up','b2','b1'],
        dict(L=[(8,0,1.5),(19,1,0),(12,0,1.5),(23,2,0)],pitch=[(3,1),(16,-1)],hd=(-1,0),head='ear',tail='up'))
# ---------------- 양 ----------------
SHEEP_BODY='''
...........WW.WWW.........
.......WWWWWWWWWWWW.......
....WWWWWWWWWWWWWWWWW.....
...WWWWWWWWWWWWWWWWWWWW...
...WWWWWWWWWWWWWWWWWWWWW..
..WWWWWWWWWWWWWWWWWWWWWW..
.wwWWWWWWWWWWWWWWWWWWWWWw.
.wwWWWWWWWWWWWWWWWWWWWWWww
wwwWWWWWWWWWWWWWWWWWWWWwww
wwwWWWWWWWWWWWWWWWWWWWWwww
.wwWWWWWWWWWWWWWWWWWWWWWww
..wwWWWWWWWWWWWWWWWWWWWWww
..wwWWwwWWWWWWWWWWWWWWWww.
...wwWWwwwWWWWwWWWWWWWWww.
...wwWWwwwwwwwWWWWWwwwwww.
...wwwwwwvvwwwvwWWWWwwww..
....wwwwvvvvvvvwwWWwwwww..
....wwwwvvvvvvvwwwwwwwwv..
'''
SHEEP_LOW='''
.......WWWWWWWWWW.............
.....WWWWWWWWWWWWWWW..........
....WWWWWWWWWWWWWWWWW.........
...WWWWWWWWWWWWWWWWWWWW.......
..wWWWWWWWWWWWWWWWWWWWWW......
.wWWWWWWWWWWWWWWWWWWWWWWW.....
.wwWWWWWWWWWWWWWWWWWWWWWW.....
wwwWWWWWWWWWWWWWWWWWWWWWW.....
wwwWWWWWWWWWWWWWWWWWWWWWWW....
.wwWWWWWWWWWWWWWWWWWWWWWWWW...
.wwWWWWWWWWWWWWWWWWWWWWWWWWW..
.wwwWWWWWWWWWWWWWWWWWWWWWWWWW.
..wwWWwwWWWWWWWWWWWWWWWWWWWWW.
..wwWWWwwwWWWWWWWWWWWWWWWWWWWW
..wwwwwwwwwwwwWWWWWWWWWWWWWWWW
...wwwwwwwwwwwWWWWWWWWWWWWWWW.
...wwwwwvvvvvvwWWWWWWWWW......
....wwwvvvvvvvwwwwwwwwww......
'''
SHEEP_HEAD='''
.....WWWWWW...
...WWWWWWWWW..
..wWWWWWWWWW..
.wwwwWWwwwwk..
..kkKwkkkkkkk.
.kggkwkgggggk.
kkkkKkgeKggggk
.KKK.KgKKggggk
.....KkgggggKk
.....wkkggggkk
.......kkkgkk.
........kkk...
'''
SHEEP_HEADE=SHEEP_HEAD.replace('..kkKwkkkkkkk.\n.kggkwkgggggk.\nkkkkKkgeKggggk\n.KKK.KgKKggggk','kkkkKwkkkkkkk.\nkggkkwkgggggk.\n.KKKwkgeKggggk\n....wKgKKggggk')
SHEEP_HEADG='''
..kkggk.......
.kkkkkkkK.....
..kkKKkkkkkkkk
.....KkggkkkkK
.....KkgeKgggk
......kgKKgggk
......kkgggggk
.......kgggggk
........kgggk.
'''
WOOL=dict(W=('fcf4d4','c7c3c9','b7875d'),w=('e4c49c','837f89','7e5538'),v=('cca985','5a5660','5a3a26'),K='04040d',k='1c1a22',g='37353c',e='e4c49c')
def sheep():
    s=Quad('l_sheep',WOOL,46,3)
    s.ox,s.oy=30,33; s.gr=[26,26,25,25]; s.root=[(8,20),(19,20),(11.5,20),(22.5,20)]; s.toe,s.past,s.at,s.nx=.4,1,.5,20; s.plumb=s.under=True
    s.wide=dict(hN=(4,3,2,1,1),hF=(3,2,1,1,1),fN=(3,3,2,1,1),fF=(3,2,1,1,1)); s.legc=(shade('g','k'),'k'); S=[(7,0,.5),(19,0,0),(11,0,.5),(23,0,0)]; s.foot=[q[0] for q in S]
    def hoof(g,x,y,far,lift,hind): dots(g,[(x,y)]+([] if lift else [(x+1,y)]),'K')
    s.hoof=hoof; s.torsos=dict(stand=(1,4,SHEEP_BODY),low=(1,4,SHEEP_LOW)); s.necks={}
    s.heads=dict(up=(17,1,SHEEP_HEAD),ear=(17,1,SHEEP_HEADE),h45=(17,1,tilt(SHEEP_HEAD,4)),g=(17,18,SHEEP_HEADG),gc=(17,18,SHEEP_HEADG.replace('.......kgggggk\n........kgggk.','.......kggggk.\n........kKgggk')))
    s.tails=dict(down=(0,11,'.w\nww\nww\nw.'),b1=(-1,11,'.ww\nwww\nww.'),up=(-1,9,'.ww\nwww\n.ww'))
    return farm(s,S,(2,2),(5,3),[dict(torso='stand',head='up',hd=(1,3),hfront=False),dict(head='h45',hd=(3,8)),dict(head='g')],['down','down','b1','b1'],['b1','down','up'],['b1','down','up','down','b1','up','down'],
        dict(L=[(9,0,1),(22,1,0),(13,0,1),(26,1,0)],pitch=[(4,1),(18,-1)],hd=(-1,0),head='ear',tail='up'),shift=(-1,2),bend=(.8,.8))
# ---------------- 털 깎은 양 ----------------
SHORN_BODY='''
..WWWW........
.WWWWWWWWWWWWw
wWWWWWWWWWWWWw
WWWWWWWWWWWWWw
WWWWWWWWWWWWww
.WWWWWWWWWWWww
.WWWwWWWWWWWww
.WWwwwwWWWWWwv
.wWwvvwwwWWWvv
.www.....wwvv.
'''
SHORN_LOWB='''
..WWWW........
.WWWWWWWWW....
wWWWWWWWWWWW..
WWWWWWWWWWWWW.
WWWWWWWWWWWWWw
.WWWWWWWWWWWWw
.WWWwWWWWWWWww
.WWwwwwWWWWWwv
.wWwvvwwwWWWvv
.www.....wwvv.
'''
SHORN_HEAD='''
.....WW....
....WWWg...
...WWkggk..
.kkkKKggkk.
.kkWkgeggg.
...WkgKggKk
...Wwkkggk.
..WWWwkk...
..WWWw.....
..WWWw.....
'''
SHORN_HEADG='''
...WWWW...
.kkWWWWW..
kkkkWWWWg.
..KkgWWgg.
...kgeKgg.
...kgKKgk.
...kggggk.
....kgggk.
.....kKkk.
'''
def shorn():
    s=Quad('l_sheep_shorn',dict(W=('f4e4c4','bfbbc2','b08058'),w=('e4c49c','9d99a2','926543'),v=('b48f76','5a5660','5a3a26'),K='040404',k='242425',g='3e3e45',e='e4c49c'),41,3)
    s.ox,s.oy=30,35; s.gr=[24,24,23,23]; s.root=[(3,14),(11,14),(6,14),(14.4,14)]; s.toe,s.past,s.at,s.nx=.6,1,.5,11; s.plumb=True
    s.wide=dict(hN=(3,2,1,1,1),hF=(2,1,1,1,1),fN=(3,2,1,1,1),fF=(2,1,1,1,1)); S=[(2,0,1),(11,0,0),(6,0,1),(15,0,0)]; s.foot=[q[0] for q in S]
    s.legc=(lambda i,w,u,v:'W' if u<.2 else 'g',lambda i,w,u,v:'v' if u<.1 else 'k')
    def hoof(g,x,y,far,lift,hind): dots(g,[(x,y)],'K')
    s.hoof=hoof; s.torsos=dict(stand=(1,7,SHORN_BODY),low=(1,7,SHORN_LOWB))
    nk=lambda *J: line(J,lambda i,w,u,v:'w' if u>.6 and (i<1 if v else i>=w-1) else 'W')
    s.necks=dict(low=nk((12,11,7),(15,14,6),(18,17,5)),far=nk((12,11,7),(15,14,6),(18,16,6),(20,17,5)),half=nk((12,11,7),(15,10,6),(17,8,5)))
    s.heads=dict(up=(10,0,SHORN_HEAD),ear=(10,0,SHORN_HEAD.replace('.kkkKKggkk.\n.kkWkgeggg.','..kkKKggkk.\nkkkWkgeggg.')),h45=(12,0,tilt(SHORN_HEAD[:SHORN_HEAD.index('..WWWwkk')],3)),g=(14,16,SHORN_HEADG),gc=(14,16,SHORN_HEADG.replace('....kgggk.\n.....kKkk.','....kgggk.\n......kKkk')))
    s.tails=dict(down=(0,9,'w\nw\nw'),b1=(-1,9,'ww\nww'),up=(-1,8,'ww\n.w'))
    return farm(s,S,(2,3),(6,5),[dict(neck='half',head='h45',hd=(2,4),hfront=False),dict(neck='low',head='h45',hd=(3,12)),dict(neck='far',head='g',hd=(2,0))],['down','down','b1','b1'],['b1','down','up'],['b1','down','up','down','b1','up','down'],
        dict(L=[(5,0,1.5),(14,1,0),(9,0,1.5),(17,2,0)],pitch=[(2,2),(12,-1)],hd=(-1,1),head='ear',tail='up'),bend=(1.2,1.2))
# ---------------- 어린 양 ----------------
LAMB_BODY='''
...WWWWWW.....
.WWWWWWWWWWW..
.WWWWWWWWWWWW.
.WWWWWWWWWWWww
.wWWWWWWWWWWWw
.wWWwWWWWWWWWw
..wwwwwwWWWww.
'''
LAMB_LOW='''
...WWWWW........
.WWWWWWWWWWW....
.WWWWWWWWWWWWW..
.WWWWWWWWWWWWWWW
.wWWWWWWWWWWWWWW
.wWWwWWWWWWWWWW.
..wwwwwwWWWwww..
'''
LAMB_HEAD='''
....WWWW...
...WWWWWW..
..kkwkkwwk.
.kkkKkgggk.
kkKWwkgeKgk
...Wwkggggk
....wkggggk
....Wwkkgk.
....WWw....
'''
LAMB_HEADG='''
..WWWW...
kkWWWWWk.
kkkkWwwkk
..kkgggk.
..kgeKgk.
..kggggk.
...kkkk..
'''
LAMB_HEAD45='''
....WWWW...
...WWWWWW..
...WWWWWWk.
.kkkkWwkkk.
..kkkwkgggk
....WwkgeKg
.....wkgggg
......kkggg
.......kkk.
'''
def lamb():
    s=Quad('l_lamb',dict(W=('fcf4dc','c8c4ca','b8885e'),w=('e4ccac','827e87','7d5438'),K='0c0c14',k='211d28',g='36343b',e='e4ccac'),40,3)
    s.ox,s.oy=30,43; s.gr=[16,16,15,15]; s.root=[(3.5,11),(10.5,11),(7,11),(13.5,11)]; s.toe,s.past,s.at,s.nx=.4,1,.5,10; s.plumb=s.under=True; s.crease='w'
    s.wide=dict(hN=(2,1,1,1,1),hF=(1,1,1,1,1),fN=(2,1,1,1,1),fF=(1,1,1,1,1)); s.legc=('g','k'); S=[(3,0,.5),(10,0,0),(7,0,.5),(14,0,0)]; s.foot=[q[0] for q in S]
    def hoof(g,x,y,far,lift,hind): dots(g,[(x,y)],'K')
    s.hoof=hoof; s.torsos=dict(stand=(1,6,LAMB_BODY),low=(1,6,LAMB_LOW)); s.necks={}
    s.heads=dict(up=(8,1,LAMB_HEAD),ear=(8,1,LAMB_HEAD.replace('..kkwkkwwk.\n.kkkKkgggk.\nkkKWwk','k.kkwkkwwk.\nkkkkKkgggk.\n.KKWwk')),h45=(8,1,LAMB_HEAD45),g=(12,10,LAMB_HEADG),gc=(12,10,LAMB_HEADG.replace('..kggggk.\n...kkkk..','..kggggk.\n....kkkk.')))
    s.tails=dict(down=(0,6,'W.\nWW\n.W'),b1=(-1,7,'WW.\n.WW'),up=(0,4,'W\nW\nWW\n.W'))
    return farm(s,S,(1.5,2),(4,3),[dict(torso='stand',head='up',hd=(1,2),hfront=False),dict(head='h45',hd=(3,4)),dict(head='g')],['down','down','up','up'],['up','b1','up'],['b1','up','b1','up','b1','up','b1','up','down'],
        dict(L=[(5,0,1),(13,1,0),(8,0,1),(16,1,0)],pitch=[(2,1),(10,-1)],hd=(-1,1),head='ear',tail='up'),bob=(0,0,-1,-1,0,0,-1,-1),nod=(0,0,0,1,0,0,0,1),air=(0,0,-2),shift=(-1,2),bend=(.6,.6))
# ---------------- 돼지 ----------------
PIG_BODY='''
.....PPPPPPP...........
...PPPPPPPPPPPP........
..PPPPPPPPPPPPPP.......
.PPPPPPPPPPPPPPPP......
.PPPPPPPPPPPPPPPPP.....
PPPPPPPPPPPPPPPPPP.....
PPPPPPPPPPPPPPPPPP.....
PPPPPPPPPPPPPPPPPP.....
PPPPPPPPPPPPPPPPPP.....
PPPPPPPPPPPPPPPPPP.....
.PPPPPPPPPPPPPPPPP.....
.PPPPPPPPPPPPPPPPP.....
.PPPPrPPPPPPPPPPPP.....
..PPrrrPPPPPrrrrrr.....
..rrrrrrrPPPPrrrr......
..rrrrrrrrPPPPrrr......
'''
PIG_LOW='''
.....PPPPPPP...........
...PPPPPPPPPPPP........
..PPPPPPPPPPPPPPPP.....
.PPPPPPPPPPPPPPPPPPP...
.PPPPPPPPPPPPPPPPPPPP..
PPPPPPPPPPPPPPPPPPPPP..
PPPPPPPPPPPPPPPPPPPPP..
PPPPPPPPPPPPPPPPPPPPP..
PPPPPPPPPPPPPPPPPPPP...
PPPPPPPPPPPPPPPPPPPP...
.PPPPPPPPPPPPPPPPPP....
.PPPPPPPPPPPPPPPPP.....
.PPPPrPPPPPPPPPPPP.....
..PPrrrPPPPPrrrrrr.....
..rrrrrrrPPPPrrrr......
..rrrrrrrrPPPPrrr......
'''
PIG_HEAD='''
...........PP..
...KK..PPPPrPP.
..KPPPPPPPPPrP.
KKPPPPPPPPPPPK.
KPPPPrPPPPPPP..
KPPPRPPPPPPPP..
KPPrrPPPPPPPP..
.rrrPPPPKPPPPr.
..rPPPPPKPPPrrr
...PPPPPPPPrrrR
...PPPPPPPPrRrr
....PPPPPPPrRrr
....PPPPPPrrrr.
....rrrrrrPr...
.....rrrrr.....
'''
PIG_HEADE=PIG_HEAD.replace('...KK..PPPPrPP.\n..KPPPPPPPPPrP.\nKKPPPPPPPPPPPK.\nKPPPPrPPPPPPP..\nKPPPRPPPPPPPP..\nKPPrrPPPPPPPP..\n.rrr','.KKKK..PPPPrPP.\nKPPPPKPPPPPPrP.\nKPPPrPPPPPPPPK.\nKPPrRPPPPPPPP..\n.rrrPPPPPPPPP..\n..PPPPPPPPPPP..\n..PP')
PIG_HEADG='''
..........PP.
...PPPPPPPPrP
..PPPPPPPPPPP
..PPPPPPPPPP.
..PPPRPPPPPP.
...PrRPPPPPP.
...rrPPPPPPP.
....PPPPKPPP.
....PPPPKPPP.
.....PPPPPPP.
.....rPPPPPr.
......rPrrrr.
.......rrRrR.
........rrrr.
'''
PIG_HEAD45=PIG_HEAD.replace('...KK..','.......').replace('..KPPP','...PPP').replace('KKPPP','..PPP').replace('KP','.P').replace('PPPPPPPPPPP..PP','PPPPPPPPPPPPKPP')
PINK=dict(P=('f4a4a4','615b68','bb7e52'),r=('db7478','49444d','9a5e3a'),R=('94444e','2e2a30','6a3a24'),K=('2a2226','2a2226','2a2226'),h=('94444e','2e2a30','6a3a24'))
def pig():
    s=Quad('l_pig',PINK,44,3)
    s.ox,s.oy=30,37; s.gr=[21,22,20,21]; s.root=[(7,14),(15,14),(10,14),(20,14)]; s.toe,s.past,s.at,s.nx=.3,1,.5,16; s.tsep=s.plumb=True
    s.wide=dict(hN=(5,4,3,2,2),hF=(4,3,2,2,2),fN=(5,4,3,2,2),fF=(4,3,2,2,2)); s.legc=(shade('P','r'),'r'); S=[(6,0,.5),(15,0,0),(10,0,.5),(20,0,0)]; s.foot=[q[0] for q in S]
    def hoof(g,x,y,far,lift,hind): put(g,'hh',x,y)
    s.hoof=hoof; s.torsos=dict(stand=(3,1,PIG_BODY),low=(3,1,PIG_LOW)); s.necks={}
    s.heads=dict(up=(12,1,PIG_HEAD),ear=(12,1,PIG_HEADE),h45=(12,1,tilt(PIG_HEAD45,4)),g=(15,9,PIG_HEADG),gc=(15,9,PIG_HEADG.replace('......rPrrrr.\n.......rrRrR.\n........rrrr.','......rPPrrrr\n.......rrrRrR\n.........rrrr')))
    s.tails=dict(down=(0,1,'rr.\nr.r\n.rr\n..r'),b1=(-1,2,'.rr.\nr..r\n.rrr'),up=(0,-1,'.r.\nr.r\n.rr\n..r\n..r'))
    return farm(s,S,(2,2),(5,3),[dict(torso='stand',head='up',hd=(1,2),hfront=False),dict(head='h45',hd=(1,4)),dict(head='g')],['down','down','b1','b1'],['up','down','up'],['b1','up','b1','down','up','b1','down'],
        dict(L=[(9,0,1),(18,1,0),(13,0,1),(23,1,0)],pitch=[(4,1),(16,-1)],hd=(-1,0),head='ear',tail='up'),shift=(-1,2),bend=(.8,.8))
# ---------------- 새끼 돼지 ----------------
PIGLET_BODY='''
..PPPPPPPP..
.PPPPPPPPPPP
PPPPPPPPPPPP
PPPPPPPPPPPP
PPPPPPPPPPPP
PPPPPPPPPPPP
PPPPPPPPPPPP
PPPPPPPPPPPP
PPPrrrPPPrrr
..rrrrPPPrr.
'''
PIGLET_HEAD='''
....PP..Pr
rrPPPPPPPr
PrrPPPPPP.
.RPPPPPPP.
.PPPPKPPP.
.PPPPKPPr.
.PPPPPPrrr
.PPPPPPrRr
.PPPPPPrr.
..rrrrrr..
'''
PIGLET_HEADG='''
rr....PP.
rPrPPPPrP
.rrPPPPPP
.RPPPPPP.
..PPPPPP.
..PPKPPP.
..PPKPPP.
...PPPPr.
...PPrrr.
....rrRr.
'''
def piglet():
    s=Quad('l_piglet',dict(P=('fcbcb4','686270','c4885a'),r=('e68488','4f4953','a4663f'),R=('944251','2f2b31','6c3b25'),K='2f2328',h=('944251','2f2b31','6c3b25')),40,3)
    s.ox,s.oy=30,45; s.gr=[14,14,13,13]; s.root=[(5,10),(11,10),(7.5,10),(14,10)]; s.toe,s.past,s.at,s.nx=.3,1,.5,11; s.tsep=s.plumb=True; s.crease='r'
    s.wide=dict(hN=(3,2,2,1,1),hF=(2,2,1,1,1),fN=(3,2,2,1,1),fF=(2,2,1,1,1)); s.legc=('P','r'); S=[(4,0,.5),(11,0,0),(7,0,.5),(14,0,0)]; s.foot=[q[0] for q in S]
    def hoof(g,x,y,far,lift,hind): dots(g,[(x,y)],'h')
    s.hoof=hoof; s.torsos=dict(stand=(3,3,PIGLET_BODY),low=(3,3,PIGLET_BODY)); s.necks={}
    s.heads=dict(up=(9,1,PIGLET_HEAD),ear=(9,1,PIGLET_HEAD.replace('....PP..Pr\nrrPPPPPPPr\nPrr.PPPPP.\n.R','rr..PP..Pr\nPrrPPPPPPr\n.R.PPPPPP.\n.P')),h45=(9,1,tilt(PIGLET_HEAD.replace('.PPPPPPrrr\n.PPPPPPrRr\n.PPPPPPrr.\n..rrrrrr..','..PPPPPrrr\n..PPPPPrRr\n...PPPPrr.\n....rrrr..'),3)),g=(11,5,PIGLET_HEADG),gc=(11,5,PIGLET_HEADG.replace('...PPrrr.\n....rrRr.','...PPrrrr\n.....rrRr')))
    s.tails=dict(down=(1,3,'R.\n.R'),b1=(0,4,'RR'),up=(1,1,'R\n.R\n.R'))
    return farm(s,S,(1.5,2),(4,2),[dict(torso='stand',head='up',hd=(1,1),hfront=False),dict(torso='stand',head='h45',hd=(1,1)),dict(head='g')],['down','down','up','up'],['up','b1','up'],['b1','up','b1','up','b1','down','b1','up','down'],
        dict(L=[(6,0,1),(13,1,0),(9,0,1),(16,1,0)],pitch=[(4,1),(11,-1)],hd=(-1,0),head='ear',tail='up'),bob=(0,0,-1,-1,0,0,-1,-1),nod=(0,0,0,1,0,0,0,1),air=(0,0,-1),shift=(-1,2),bend=(.6,.6))
# ---------------- 멧돼지 ----------------
BOAR_BODY='''
...............LLBLBLL........
.............LLBBBLBBBB.......
...........LBBBLBBBBBBBB......
.........LLBBBLBBBBBBBBBB.....
.....LBBBBBBBBBLBBBBBBBBBB....
...LLBLBBBBBBBLBBBBBBBBBBB....
..BBBBBBBBBBBLBBBBBBBBBBBBB...
.BBBBBBBBBBBBBBBBBBBBBBBBBB...
.BBBBBBBBBBBBBBBBBBBBBBBBB....
.BBBBBBBBBBBBBBBBBBBBBBBBB....
.BBBBBBBBBBBBBBBBBBBBBBBBB....
.BBBBBBBBBBBBBBBBBBBBBBBB.....
.BBBBBBBBBBBBBBBBBBBBBBBB.....
.BBBBBBBBBBBBBBBBBBBBBBB......
.BBBBBBBddBBddBBBBBBBddd......
..BBBBBddddddBBBBBBBddd.......
..BBBBddddddddBBBBBddd........
'''
BOAR_LOW='''
.............LLBLBLL..........
...........LLBBBLBBBBL........
.........LLBBBLBBBBBBBBB......
.......LLBBBLBBBBBBBBBBBB.....
.....LBBBBBBBBBLBBBBBBBBBB....
...LLBLBBBBBBBLBBBBBBBBBBB....
..BBBBBBBBBBBLBBBBBBBBBBBBB...
.BBBBBBBBBBBBBBBBBBBBBBBBBB...
.BBBBBBBBBBBBBBBBBBBBBBBBBB...
.BBBBBBBBBBBBBBBBBBBBBBBBBB...
.BBBBBBBBBBBBBBBBBBBBBBBBB....
.BBBBBBBBBBBBBBBBBBBBBBBBB....
.BBBBBBBBBBBBBBBBBBBBBBBB.....
.BBBBBBBBBBBBBBBBBBBBBBB......
.BBBBBBBddBBddBBBBBBBddd......
..BBBBBddddddBBBBBBBddd.......
..BBBBddddddddBBBBBddd........
'''
BOAR_HEAD='''
..KLL.....d......
..KLKKBBL.Kd.....
.KBkLKBBLKKd.....
..KdBBBBBBK......
...ddBBBBBB......
..KBBBBBBBB......
...BBBBKKBBB.....
...BBBBKKBBB.....
...BBBBBBBBBLL...
..LLBBBBBBBBBLB..
..LLLBBBBBBTBBBd.
..KBLLBBBBKTTBLdK
...BBLLBBBdKKBddK
...KBBBBddddKKK..
...dKdddd........
..ddd............
'''
BOAR_HEADG='''
....KLL...d....
...KBkLKB.dd...
...KBdKBBBKd...
....KdBBBBK....
....BBBBBBBB...
...BBBBBBBBB...
..LBBBKKBBBB...
..LLBBKKBBBB...
..dLBBBBBBBL...
..ddLLBBBBBL...
...ddLBTBBBB...
....dddTTBBB...
.....KKdBBBB...
.......dLLBd...
........KddK...
'''
def swish(s,S,ks,**k): return [s.cut(s.pose(S,**({} if q is None else dict(tail=q)),**k)) for q in ks]
def boar():
    s=Quad('f_boar',dict(K='0c0414',k='3a2323',d='6b3d2e',e='502e26',B='945434',L='bc7d55',T='e8d8b4'),48)
    s.ox,s.oy=30,35; s.gr=[24,24,23,23]; s.root=[(7.5,15),(19.5,15),(12,15),(23.5,15)]; s.toe,s.past,s.at,s.nx=.6,2,.5,20; s.tsep=s.plumb=True
    s.wide=dict(hN=(6,5,2,1.4,1.4),hF=(4,3,2,1,1),fN=(6,4,2,1.4,1.4),fF=(4,3,2,1,1))
    s.legc=(lambda i,w,u,v:'d' if u>=.6 or (i==w-1 and u>.02) or (u>.36 and i) else 'B',lambda i,w,u,v:'e'); S=[(6,0,1),(19,0,0),(11,0,1),(24,0,0)]; s.foot=[q[0] for q in S]
    def hoof(g,x,y,far,lift,hind): put(g,'kk',x,y)
    s.hoof=hoof; s.torsos=dict(stand=(3,1,BOAR_BODY),low=(3,1,BOAR_LOW)); s.necks={}
    s.heads=dict(up=(20,1,BOAR_HEAD),ear=(20,1,BOAR_HEAD.replace('..KLL.....d......\n..KLKKBBL.Kd.....\n.KBkLKBBLKKd.....','.................\n.KLL..BBL.dd.....\nKLBkKKBBLKKd.....')),h45=(20,1,tilt(BOAR_HEAD,3)),g=(21,8,BOAR_HEADG),gc=(21,8,BOAR_HEADG.replace('.......dLLBd...\n........KddK...','........dLLBd..\n.........KddK..')))
    T=lambda *J:line([(x,y,1 if i<len(J)-1 else 1) for i,(x,y) in enumerate(J)],lambda i,w,u,v:'d' if u<.7 else 'k')
    s.tails=dict(down=T((3,9),(2,11),(2,14),(1,17)),b1=T((3,9),(1,11),(0,14),(-1,16)),out=T((3,8),(0,8),(-3,9),(-4,11)),up=T((3,7),(1,5),(0,2)))
    s.cut(s.pose(S)); i1=s.cut(s.pose(S,hd=(0,1))); i2=s.cut(s.pose(S,body=1)); s.a['idle']=[0,0,i1,i2,i2,i1]
    w=s.gait([(5,0),(2.5,0),(0,0),(-2.5,0),(-5,0),(-5,2),(-1,3),(4,2)],[.5,1,1,1,.5,2,3,1.5],[0,0,0,0,0,1,2,1])
    s.a['walk']=[s.cut(s.pose(L,body=[1,0,0,1,1,0,0,1][i],hd=(0,[0,0,1,0,0,0,1,0][i]),tail=['down','down','b1','b1'][i%4])) for i,L in enumerate(w)]
    R=[dict(L=[(12,0,1),(20,5,3),(16,0,1),(25,6,3)],pitch=[(3,1),(12,0),(22,-1)],hd=(1,1)),
       dict(L=[(0,0,0),(27,5,1),(5,0,0),(31,6,1)],pitch=[(3,1),(22,-2)],hd=(1,1)),
       dict(L=[(-4,4,0),(30,3,0),(-1,5,0),(33,4,0)],pitch=[(3,0),(22,0)],body=-2,hd=(2,2)),
       dict(L=[(-1,6,2),(25,0,0),(3,7,2),(30,1,0)],pitch=[(3,-2),(22,1)],hd=(2,2)),
       dict(L=[(7,5,3),(15,0,0),(11,6,3),(20,0,0)],pitch=[(3,-1),(12,-1),(22,1)],body=0,hd=(1,2)),
       dict(L=[(16,3,1),(11,4,2),(20,4,1),(16,5,2)],pitch=[(3,1),(12,-1),(22,0)],body=-1,hd=(1,1))]
    s.a['run']=[s.cut(s.pose(tail=['up','out','out','out','up','up'][i],**r)) for i,r in enumerate(R)]
    # 코로 땅을 파헤친다
    lo=dict(torso='low',hfront=True); G=[dict(torso='stand',head='up',hd=(1,3)),dict(torso='low',head='h45',hd=(1,5)),dict(head='g',hd=(0,1),**lo)]
    g=[s.cut(s.pose(S,**q)) for q in G]; s.a['graze']=g; c=[g[2],s.cut(s.pose(S,head='gc',hd=(1,1),**lo)),s.cut(s.pose(S,head='g',hd=(1,0),tail='b1',**lo)),s.cut(s.pose(S,head='gc',hd=(0,1),tail='b1',**lo))]; s.a['chew']=c
    s.a['sniff']=[g[0],g[1],c[0],c[1],c[2],c[1],c[0],g[1],g[0]]
    u=s.cut(s.pose(S,hd=(0,-1))); e=s.cut(s.pose(S,hd=(0,-1),head='ear')); s.a['look']=[u,u,e,u,e,u,0]
    s.a['swish']=swish(s,S,['b1','out','up','out','b1','down','b1','out','b1'])
    p=[s.cut(s.pose([S[0],(20,1,1),*S[2:]],hd=(0,1))),s.cut(s.pose([S[0],(21,3,2.5),*S[2:]],hd=(0,1)))]; s.a['shift']=[p[0],p[1],p[1],p[0],0]
    # 덤비기: 머리를 낮추고 앞발로 땅을 긁는다 → 들이받는다 → 멈춰 선다
    s.a['wind']=[s.cut(s.pose(S,torso='low',head='up',hd=(0,3),pitch=[(3,0),(20,1)],tail='b1')),s.cut(s.pose([S[0],(22,2,2),*S[2:]],torso='low',head='h45',hd=(1,3),pitch=[(3,0),(20,2)],tail='up')),s.cut(s.pose([S[0],(15,1,1),*S[2:]],torso='low',head='h45',hd=(1,3),pitch=[(3,0),(20,2)],tail='up'))]
    s.a['strike']=[s.cut(s.pose([(3,0,0),(24,3,1),(7,0,0),(28,4,1)],torso='low',head='h45',hd=(3,2),pitch=[(3,1),(20,0)],tail='out')),
                   s.cut(s.pose([(-2,0,0),(29,3,0),(2,1,0),(32,4,0)],head='up',hd=(5,2),pitch=[(3,1),(20,-1)],body=0,tail='out')),
                   s.cut(s.pose([(-1,2,1),(27,0,0),(3,3,1),(31,1,0)],head='up',hd=(5,-1),pitch=[(3,0),(20,0)],tail='up')),
                   s.cut(s.pose([(4,1,1),(23,0,0),(8,1,1),(28,0,0)],head='up',hd=(3,-2),pitch=[(3,-1),(20,1)],tail='up'))]
    s.a['settle']=[s.cut(s.pose([(6,0,1.5),(21,0,0),(11,0,1.5),(26,0,0)],head='up',hd=(1,1),pitch=[(3,0),(20,1)],tail='b1'))]
    s.a['hurt']=[s.cut(s.pose([(10,0,1.5),(23,1,0),(15,0,1.5),(28,2,0)],pitch=[(4,2),(20,-1)],hd=(-1,0),head='ear',tail='up'))]
    return s
# ---------------- 늑대 ----------------
WOLF_BODY='''
..........LLBBBBBB.....
..BBBBBBLLBBBBBBBBB....
.BBBBBBBBBBBBBBBBBB....
BBBBBBBBBBBBBBBBBBBB...
BBBBBBBBBBBBBBBBBBBBB..
BBBBBBBBBBBBBBBBBBBBB..
BBBBBBBBBBBBBBBBBBLBB..
BBBBBBBBBBBBBBBBBLLLB..
BBBBBBBBBBBBBBBBBLLLd..
BBBBBBBBBddBBBBBBLBBd..
dBBBBBddddddBBBBBBdd...
.ddBddddddddBBBBddd....
'''
WOLF_LOW='''
......LBBLLL...........
...LLBBBBBBLLBB........
..BBBBBBBBBBBBBBBB.....
.BBBBBBBBBBBBBBBBBB....
BBBBBBBBBBBBBBBBBBBB...
BBBBBBBBBBBBBBBBBBBBB..
BBBBBBBBBBBBBBBBBBBBB..
BBBBBBBBBBBBBBBBBBBBB..
BBBBBBBBBBBBBBBBBBBBB..
BBBBBBBBBddBBBBBBBBBd..
dBBBBBddddddBBBBBBdd...
.ddBddddddddBBBBddd....
'''
WOLF_HEAD='''
.....K.....d......
.....dB...Kd......
....KddB.KKd......
....BddBBBBB......
...LBBBBBBBBB.....
..dBBBBBBBBBB.....
..BBBBBKKKLdB.....
.BBBBBBBKKKKB.....
BBBBBBLLLLLBBB....
BBKKBLLLLLLLLBKK..
BBBKKLLLLLLLLLKK..
BBBKKLLLLLKKKK....
BBBBdKKBBBB.......
BBBBBBBBBB........
'''
WOLF_BITE='''
.....K.....d......
.....dB...Kd......
....KddB.KKd......
....BddBBBBB......
...LBBBBBBBBB.....
..dBBBBBBBBBB.....
..BBBBBBKKLdBB....
.BBBBBBBBKKKBBBKK.
BBBBBBLLLLLLLLLKK.
BBKKBLLLLLKTKTK...
BBBKKLLLLKRRR.....
BBBKKLLLLLTKTK....
BBBBdKKLLLLLL.....
BBBBBBKBBBB.......
'''
WOLF_HEADG='''
...KK...........
..KddK..dK......
..KdBBKKdd......
..BBBBBBBB......
.BBBBBBBBBB.....
BBBBBBBBBBBB....
BBBBBKKLBBBBB...
.KBBBBKKKBBBBB..
..KKLLLLLLBBBBKK
...KLLLLLLLLLBKK
....KKLLLLLKKK..
......KKKKK.....
'''
def wolf():
    s=Quad('f_wolf',dict(K='0c0414',D='4f4f57',d='595c63',B='7c8484',L='a5a9a9',T='e8e4d8',R='8e3f44'),49)
    s.ox,s.oy=30,31; s.gr=[28,28,27,27]; s.root=[(8.5,18),(20.5,18),(12.5,19),(24.5,19)]; s.toe,s.past,s.at,s.nx=.7,2,.5,20; s.tsep=s.plumb=True
    s.wide=dict(hN=(6,4,2,1.4,1.4),hF=(4,3,2,1,1),fN=(5,4,2,1.4,1.4),fF=(4,3,2,1,1))
    s.legc=(lambda i,w,u,v:'d' if w>2 and i==w-1 and u>.15 else 'B',lambda i,w,u,v:'D'); S=[(6,0,2),(20,0,0),(11,0,2),(25,0,0)]; s.foot=[q[0] for q in S]
    def paw(g,x,y,far,lift,hind): put(g,'DD' if far else 'BL',x,y)
    s.hoof=paw; s.torsos=dict(stand=(6,9,WOLF_BODY),low=(6,9,WOLF_LOW))
    def nk(*J): return lambda m,X,Y: limb(m,[(X+x,Y+y,w) for x,y,w in J],lambda i,w,u,v:'L' if i>=w-1 and u>.3 else 'B')
    s.necks=dict(up=None,out=nk((21,14,9),(27,12,7)))
    s.heads=dict(up=(18,1,WOLF_HEAD),bite=(18,1,WOLF_BITE),ear=(18,1,WOLF_HEAD.replace('.....K.....d......\n.....dB...Kd......\n....KddB.KKd......\n....BddBBBBB......','..................\n...K......d.......\n...KddB..Kd.......\n....KddBBBBB......')),h45=(18,1,tilt(WOLF_HEAD,4)),g=(21,14,WOLF_HEADG))
    def T(*J): return line(J,lambda i,w,u,v:'K' if u>.93 else 'B' if i==0 and w>1 else 'd')
    s.tails=dict(down=T((7,11,2),(4,14,3),(3,18,3),(1,22,2)),b1=T((7,11,2),(3,14,3),(1,18,3),(-2,21,2)),out=T((7,11,2),(2,12,3),(-3,13,3),(-7,12,1)),up=T((7,11,2),(2,10,3),(-2,8,3),(-5,5,1)),tuck=T((7,11,2),(5,15,3),(5,19,3),(7,22,2)))
    s.cut(s.pose(S)); i1=s.cut(s.pose(S,hd=(0,1))); i2=s.cut(s.pose(S,body=1)); s.a['idle']=[0,0,i1,i2,i2,i1]
    # 걸을 때는 머리를 등 높이로 낮추고 살핀다
    w=s.gait([(6,0),(3,0),(0,0),(-3,0),(-6,0),(-6,3),(-1,4),(5,2)],[1,2,2,2,1,3,4,2.5],[0,0,0,0,0,1.5,3,1.5])
    s.a['walk']=[s.cut(s.pose(L,body=[1,0,0,1,1,0,0,1][i],neck='out',hd=(1,2+[0,0,1,0,0,0,1,0][i]),tail=['down','down','b1','b1'][i%4])) for i,L in enumerate(w)]
    R=[dict(L=[(14,0,1),(21,7,4),(18,0,1),(26,8,4)],pitch=[(7,2),(13,1),(22,-1)],hd=(3,5)),
       dict(L=[(-1,0,0),(28,7,1),(3,0,0),(32,8,1)],pitch=[(7,1),(22,-2)],hd=(3,5)),
       dict(L=[(-7,5,0),(32,5,0),(-4,6,0),(35,7,0)],pitch=[(7,0),(22,0)],body=-2,hd=(4,5)),
       dict(L=[(-3,8,3),(27,0,0),(1,9,3),(32,2,0)],pitch=[(7,-1),(22,1)],hd=(4,5)),
       dict(L=[(6,7,4),(15,0,0),(10,8,4),(20,0,0)],pitch=[(7,0),(13,-1),(22,2)],hd=(3,4)),
       dict(L=[(18,4,1),(11,6,2),(21,5,1),(15,7,2)],pitch=[(7,1),(14,-1),(22,1)],body=-2,hd=(3,4))]
    s.a['run']=[s.cut(s.pose(neck='out',tail=['b1','out','out','up','up','out'][i],**r)) for i,r in enumerate(R)]
    u=s.cut(s.pose(S,hd=(0,-1))); e=s.cut(s.pose(S,hd=(0,-1),head='ear')); s.a['look']=[u,u,e,u,u,e,u,0]
    g=[s.cut(s.pose(S,neck='out',hd=(1,5))),s.cut(s.pose(S,torso='low',neck='out',head='h45',hd=(2,7),pitch=[(12,0),(22,1)])),s.cut(s.pose(S,torso='low',head='g',hd=(1,1),pitch=[(12,0),(22,1)],hfront=True))]
    g2=s.cut(s.pose(S,torso='low',head='g',hd=(2,0),pitch=[(12,0),(22,1)],hfront=True,tail='b1')); s.a['graze']=g; s.a['chew']=[g[2],g2]; s.a['sniff']=[g[0],g[1],g[2],g2,g[2],g2,g[2],g[1],g[0]]
    s.a['swish']=swish(s,S,['b1','out','b1','down','b1','out','b1'])
    p=[s.cut(s.pose([S[0],(21,1,1),*S[2:]],hd=(0,1))),s.cut(s.pose([S[0],(22,3,2.5),*S[2:]],hd=(0,1)))]; s.a['shift']=[p[0],p[1],p[1],p[0],0]
    C=[(7,0,3),(21,0,1),(12,0,3),(26,0,1)]
    s.a['wind']=[s.cut(s.pose(C,body=2,neck='out',hd=(1,4),tail='b1')),s.cut(s.pose(C,body=3,pitch=[(7,-1),(22,2)],torso='low',neck='out',head='ear',hd=(0,5),tail='out')),s.cut(s.pose(C,body=3,pitch=[(7,-1),(22,2)],torso='low',neck='out',head='bite',hd=(0,5),tail='out'))]
    s.a['strike']=[s.cut(s.pose([(-1,0,0),(28,8,2),(3,0,0),(32,9,2)],pitch=[(7,2),(22,-3)],neck='out',head='bite',hd=(3,3),tail='out')),
                   s.cut(s.pose([(-7,5,0),(33,8,0),(-4,6,0),(36,9,0)],pitch=[(7,1),(22,-2)],body=-3,neck='out',head='bite',hd=(5,4),tail='out')),
                   s.cut(s.pose([(-4,7,2),(30,2,0),(0,8,2),(34,4,0)],pitch=[(7,-1),(22,1)],body=-1,neck='out',head='up',hd=(5,5),tail='up')),
                   s.cut(s.pose([(2,3,2),(26,0,0),(6,4,2),(30,0,0)],pitch=[(7,-1),(22,2)],neck='out',head='up',hd=(4,5),tail='up'))]
    s.a['settle']=[s.cut(s.pose([(8,0,3),(23,0,0),(13,0,3),(28,0,0)],pitch=[(7,1),(22,2)],neck='out',hd=(2,4),tail='b1'))]
    s.a['hurt']=[s.cut(s.pose([(11,0,3),(24,1,0),(15,0,3),(29,2,0)],pitch=[(7,3),(20,0)],hd=(-1,0),head='ear',tail='tuck'))]
    return s
# ---------------- 토끼 ----------------
RAB_SIT='''
..LLLB...
.LLLLBBB.
LBBBBBBBB
BBBBdBBBB
BBBBBdBBC
BBBBBdBCC
BBBBBdBC.
.BBBBdB..
'''
RAB_LOW='''
...LLLLB...
.LLLLLBBBB.
LLBBBBBBBBB
BBBBdBBBBBB
BBBBBdBBBBC
BBBBBdBBCC.
.BBBBdBBC..
'''
RAB_LONG='''
...LLLLLBB...
.LLLLLBBBBBB.
BBBBBBBBBBBBB
BBBBBBBBBBBBB
BBBBBBBBBBBCC
.BBBBBBBCCCC.
'''
RAB_ARCH='''
...LLLLB...
..LLLLLBBB.
.LBBBBBBBBB
BBBBBBBBBBB
BBBBdBBBBBC
BBBBBdBBCC.
.BBBBdBCC..
'''
RAB_UPB='''
....BBB.
...LBBC.
..LLBBCC
.LLBBBCC
.LBBBBCC
BBBBBBCC
BBBdBBCC
BBBBdBBC
BBBBdBB.
.BBBdBB.
'''
RAB_EARS=dict(up=(0,-4,'.....\nC.d..\nCKd..\nCKd..\nBKk..'),flick=(-1,-4,'.....\n...d.\nCC.d.\n.CKd.\n.BKk.'),half=(-3,-2,'CC...\n.CCdd\n..CKd'),back=(-5,0,'.CCCC.\ndddddC\n..dddd'))
RAB_HEAD='''
.BBBB..
BBBBBB.
BBKKBB.
BBKKBBk
BBBBBC.
.BBBC..
'''
RAB_DOWN='''
.BBB...
BBBBBB.
BBBKKBB
.BBKKBB
..BBBBk
...BBC.
'''
def rabbit():
    s=Sp('f_rabbit',dict(K='040414',k='392328',d=('5f3f35','4a4650','8a7e70','2e2624','8a6232'),B=('946c4c','85818a','cdc2b0','5a4d46','c09655'),L=('b98862','aeaab1','eae2d4','796b60','dab775'),C=('c2906f','bab6bc','f1eade','827468','e1c080'),w=('ecdcc4','eceaee','fbf6ec','a89c90','f8ecd0')),37,5)
    X,Y=30,45; G=14
    def pose(body,bx,by,hx,hy,ears='up',head=RAB_HEAD,hind=None,hindF=None,fore=None,foreF=None,tail=(0,3),pitch=None,foot=None):
        '''hind · fore = 발까지의 관절. foot = 앉은 뒷발(길게 붙인 발) 자리'''
        g=grid(); P=prof(pitch or [(0,0)])
        J=lambda q,w:[(X+x,Y+y,k) for (x,y),k in zip(q,w)]
        for q in (hindF,foreF):
            if q: a=grid(); limb(a,J(q,(2,1,1,1)),'d'); stack(g,a)
        m=grid(); t,lo=shear(body,P); 
        put(m,t,X+bx,Y+by+lo)
        if tail: put(m,'ww\nww',X+bx-1+tail[0],Y+by+tail[1]+P(0))
        if hind: limb(m,J(hind,(4,2,1,1)),'B')
        if fore: limb(m,J(fore,(2,1,1,1)),'B')
        put(m,head,X+hx,Y+hy); ex,ey,e=RAB_EARS[ears]; put(m,e,X+hx+ex,Y+hy+ey)
        if foot: put(m,'BBBC' if foot[2:] else 'dBBB',X+foot[0],Y+foot[1])
        stack(g,m); return g
    sit=lambda dy=0,h=(0,0),ears='up',**k: pose(RAB_SIT,2,6+dy,7+h[0],5+h[1]+dy,ears,foot=(2,G),fore=[(9,11),(9,13),(10,G)],foreF=[(10,11),(10,13),(11,G-1)],**k)
    st=s.cut(sit()); br=s.cut(sit(h=(0,1))); s.a['idle']=[st,st,st,br,br,st,st,s.cut(sit(ears='flick'))]
    crouch=pose(RAB_LOW,1,7,8,6,'half',foot=(2,G),fore=[(10,12),(11,13),(12,G)],foreF=[(11,12),(12,13),(13,G-1)])
    c=s.cut(crouch)
    def hop(lift,run=0):
        e='back' if run else 'half'; y=7-lift
        if not run: s.top=s.cut(pose(RAB_LONG,-1,y-1,11,y-2,e,hind=[(2,y+2),(-1,y+5),(-3,y+4),(-4,y+5)],hindF=[(4,y+3),(1,y+5),(0,y+6)],fore=[(10,y+2),(13,y+4),(15,y+6)],foreF=[(11,y+2),(15,y+4),(17,y+5)]))
        return [s.cut(pose(RAB_LONG,-1,y+1,10,y-2,e,hind=[(2,y+5),(-1,y+5+min(lift,1)),(-3,G),(-2,G)],hindF=[(4,y+5),(1,G-2),(-1,G-1),(0,G-1)],fore=[(9,y+4),(12,y+5),(13,y+7)],foreF=[(10,y+4),(13,y+4),(15,y+5)],pitch=[(0,2),(11,-1)])),
                s.cut(pose(RAB_LONG,-1,y-1,11,y-3,e,hind=[(2,y+2),(-2,y+4),(-5,y+5),(-6,y+6)],hindF=[(3,y+3),(-1,y+3),(-4,y+3),(-5,y+3)],fore=[(10,y+2),(13,y+4),(15,y+5)],foreF=[(11,y+2),(14,y+3),(17,y+3)])),
                s.cut(pose(RAB_LONG,-1,y+0,11,y+0,e,hind=[(2,y+3),(-1,y+5),(-2,y+3),(-3,y+4)] if run else [(3,y+4),(0,y+6),(2,y+7),(3,y+7)],hindF=[(4,y+4),(1,y+5),(1,y+6)],fore=[(10,y+4),(12,y+7),(13,G)],foreF=[(11,y+4),(14,y+6),(15,y+8)],pitch=[(0,-1),(11,1)]))]
    land=s.cut(pose(RAB_ARCH,0,6,9,8,'half',hind=[(4,11),(3,13),(7,13),(9,13)],hindF=[(6,11),(6,12),(10,12)],fore=[(9,11),(9,13),(9,G)],foreF=[(10,11),(11,13),(11,G-1)],pitch=[(0,-1),(10,1)]))
    gath=s.cut(pose(RAB_LOW,1,6,8,5,'up',foot=(3,G),fore=[(10,11),(10,13),(11,G)],foreF=[(11,11),(11,13),(12,G-1)]))
    p,a,d=hop(3); s.a['walk']=[c,p,a,s.top,d,land,gath,st]
    p,a,d=hop(4,1); g2=s.cut(pose(RAB_ARCH,1,3,10,4,'back',hind=[(5,8),(5,11),(10,12),(12,12)],hindF=[(7,8),(8,11),(13,11)],fore=[(10,8),(8,11),(6,12)],foreF=[(11,8),(10,11),(8,12)],pitch=[(0,1),(10,0)]))
    l2=s.cut(pose(RAB_ARCH,0,5,10,7,'back',hind=[(4,10),(2,12),(5,12),(7,11)],hindF=[(6,10),(5,11),(8,10)],fore=[(9,11),(9,13),(8,G)],foreF=[(10,11),(11,13),(10,G-1)],pitch=[(0,-2),(10,1)]))
    c2=s.cut(pose(RAB_LOW,1,6,9,4,'back',hind=[(5,11),(4,13),(7,G),(9,G)],hindF=[(7,11),(7,12),(11,G-1)],fore=[(10,10),(13,11),(14,12)],foreF=[(11,10),(14,10),(16,11)],pitch=[(0,1),(10,-1)]))
    s.a['run']=[c2,p,a,d,l2,g2]
    up=lambda dy=0,e='up',h=0:pose(RAB_UPB,2,4+dy,6+h,-1+dy,e,foot=(2,G),fore=[(8,7+dy),(10,9+dy),(9,10+dy)],tail=(0,7))
    u0,u1,u2=s.cut(pose(RAB_SIT,2,5,7,3,'up',foot=(2,G),fore=[(9,9),(10,11),(10,13)])),s.cut(up()),s.cut(up(e='flick')); u3=s.cut(up(h=1)); s.a['look']=[u0,u1,u1,u2,u1,u3,u3,u1,u0]
    n=lambda y,x=0,e='half':pose(RAB_LOW,1,7,9+x,7+y,e,RAB_DOWN,foot=(2,G),fore=[(9,11),(9,13),(10,G)],pitch=[(4,0),(10,1)])
    g0,g1,g3,g4=s.cut(crouch),s.cut(n(1)),s.cut(n(1,1)),s.cut(n(0)); s.a['graze']=[g0,g1]; s.a['chew']=[g1,g3,g1,g4]; s.a['sniff']=[g0,g1,g3,g1,g3,g4,g3,g1,g0]
    f=s.cut(sit(ears='flick')); h=s.cut(sit(ears='half')); s.a['swish']=[f,st,f,h,h,f,st]
    w1=s.cut(pose(RAB_SIT,2,6,7,6,'half',RAB_DOWN,foot=(2,G),fore=[(9,11),(11,12),(12,11)])); w2=s.cut(pose(RAB_SIT,2,6,7,6,'flick',RAB_DOWN,foot=(2,G),fore=[(9,11),(11,12),(13,12)])); s.a['shift']=[w1,w2,w1,w2,w1]   # 얼굴 씻기
    s.a['hurt']=[s.cut(pose(RAB_ARCH,0,3,8,1,'back',hind=[(4,8),(3,11),(6,12),(8,12)],hindF=[(6,8),(6,10),(10,11)],fore=[(9,7),(12,7),(13,5)],foreF=[(10,7),(13,8),(15,7)],pitch=[(0,2),(10,-1)]))]
    return s
# ---------------- 닭 ----------------
HEN_BODY='''
.W..............
WWW.............
WWWWW...........
WWWWWWWWWWWWWWW.
wwWWWWWWWWWWWWW.
.wwWWWWWWWWWWWWW
.wWWWWWWWWWWWWWW
.wWWWWWWWWWWWWWW
..wWWWWWWWWWWWWW
..wwwwWWwWWWWWW.
...wwwwwwwwwwww.
....wwwwwwwww...
'''
HEN_WING='''
.vvvvvv..
vWWWWWWv.
.vWWWWWWv
..vvWWWv.
....vvv..
'''
HEN_WUP='''
.WW........
WWWW.......
vWWWW......
.vWWWW.....
.vWWWWWW...
..vWWWWWW..
..vWWWWWWW.
...vvWWWWW.
.....vvWWv.
'''
HEN_WMID='''
WWWWW......
vWWWWWWW...
.vWWWWWWWW.
..vvWWWWWW.
....vvWWWv.
......vvv..
'''
HEN_WDN='''
..WWWWWWW.
.WWWWWWWW.
.vWWWWWWv.
vWWWWWWv..
vWWWWvv...
.vvvv.....
'''
HEN_HEAD='''
...RR.R..
..RRRRR..
..RRWWR..
...WWWW..
..WWKWW..
..WWKWYY.
..WWWWRYY
..WWWWRR.
.WWWWWR..
.WWWWW...
'''
HEN_DOWN='''
.WWWW.R..
WWWWWRRR.
WWWWWWRRR
.WWWKWWRR
..WWKWWR.
...WWWWR.
...RWWYY.
...RR.YY.
....R..Y.
'''
HEN_MID='''
..WW.RR..
.WWWRRRR.
WWWWWWRR.
WWWKWWWR.
WWWKWWW..
.WWWWWYY.
..WWWRYYY
...WWRR..
....RR...
'''
class Bird(Sp):
    '''두발짐승: 몸 · 날개 · 목 · 머리 · 다리. root = 가까운 · 먼 다리 뿌리, gr = 발 줄'''
    def leg(s,g,k,x,lift,far):
        r,hy=s.root[k],s.gr[k]-lift; X,Y=s.ox,s.oy; c=s.legc[1 if far else 0]
        j=knee(r,x,hy,-s.back if not lift else -s.back-.8,.5); limb(g,[(X+r[0],Y+r[1],1),(X+j[0],Y+j[1],1),(X+x,Y+hy,1)],c)
        put(g,(s.toes if not lift else s.curl).replace('Y',c),X+rnd(x)+(-s.heel if not lift else 0),Y+rnd(hy))
    def pose(s,N,F,body=0,pitch=None,head='up',hd=(0,0),wing='rest',wd=(0,0)):
        '''N · F = 가까운 · 먼 발 (x, 들린 칸), hd = 머리 자리'''
        g=grid(); P=prof(pitch or [(0,0)]); X,Y=s.ox,s.oy
        for k,q,far in ((1,F,1),(0,N,0)): a=grid(); s.leg(a,k,q[0],q[1],far); stack(g,a)
        m=grid(); bx,by,t=s.body; t,lo=shear(t,lambda i:P(i+bx)); put(m,t,X+bx,Y+by+body+lo)
        hx,hy,hm,*nk=s.heads[head]; hx,hy=hx+hd[0],hy+hd[1]+body+P(s.nx); bx,by,bw=nk[0]; ax,ay,aw=nk[1] if len(nk)>1 else s.neck
        limb(m,[(X+ax,Y+ay+body+P(s.nx),aw),(X+hx+bx,Y+hy+by,bw)],s.nc); put(m,hm,X+hx,Y+hy)
        if wing=='rest' and 'rest' in s.wings: x,y,w=s.wings['rest']; put(m,w,X+x+wd[0],Y+y+wd[1]+body+P(8))
        stack(g,m)
        if wing!='rest': x,y,w=s.wings[wing]; a=grid(); put(a,w,X+x+wd[0],Y+y+wd[1]+body+P(8)); stack(g,a)
        return g
def chicken():
    s=Bird('f_chicken',dict(W=('fcf4d4','c88452','706a76','ecc66a'),w='e4c49c',v=('e4c49c','9e5a34','4d4753','cc993f'),K='0c0414',R='bc443c',Y='efa155',y='bf5f4c'),40,4)
    s.ox,s.oy=30,36; s.gr=[23,22]; s.root=[(8,17),(11,17)]; s.back=.8; s.toes,s.curl,s.heel='YYY','YY',1; s.legc='Yy'; s.nx=12
    s.body=(1,7,HEN_BODY); s.neck=(12.5,11,8); s.nc='W'; s.heads=dict(up=(8,0,HEN_HEAD,(3.5,8,5)),mid=(11,6,HEN_MID,(2,3,5)),dn=(12,15,HEN_DOWN,(2,3,5),(11,13,5)))
    s.wings=dict(rest=(4,11,HEN_WING),up=(1,2,HEN_WUP),mid=(0,7,HEN_WMID),dn=(2,12,HEN_WDN))
    S=((8,0),(12,0)); s.cut(s.pose(*S)); b1=s.cut(s.pose(*S,hd=(0,1))); b2=s.cut(s.pose(*S,body=1)); hl=s.cut(s.pose(*S,hd=(1,0))); s.a['idle']=[0,0,b1,b2,b2,hl,hl,0]
    # 걸음: 몸이 나아가는 동안 머리는 제자리에 남았다가(뒤로 밀림) 발을 디딜 때 앞으로 쑥 내민다
    T=[(4,0),(2,0),(0,0),(-2,0),(-4,0),(-4,2),(0,4),(4,2)]
    s.a['walk']=[s.cut(s.pose((8+T[i][0],T[i][1]),(11+T[(i-4)%8][0],T[(i-4)%8][1]),body=[1,0,0,1][i%4],hd=([2,1,0,-1][i%4],[0,0,0,0][i%4]))) for i in range(8)]
    T=[(6,0),(1,0),(-4,0),(-7,3),(-1,5),(5,4)]; W=['up','mid','dn','dn','mid','up']
    s.a['run']=[s.cut(s.pose((8+T[i][0],T[i][1]),(12+T[(i-3)%6][0],T[(i-3)%6][1]),body=[0,1,-1,0,1,-1][i],pitch=[(2,-1),(13,1)],hd=([3,2,3][i%3],1),wing=W[i])) for i in range(6)]
    p1=[(2,-1),(13,2)]; p2=[(2,-2),(13,4)]
    g=[s.cut(s.pose(*S,head='mid',hd=(0,-1),pitch=p1)),s.cut(s.pose(*S,head='dn',hd=(0,-5),pitch=p2)),s.cut(s.pose(*S,head='dn',hd=(0,-3),pitch=p2))]; s.a['graze']=g[:2]
    k=s.cut(s.pose(*S,head='dn',hd=(1,-7),pitch=p2)); s.a['chew']=[g[2],g[1],g[2],k,k,g[1]]; s.a['sniff']=[g[0],g[1],g[2],g[1],g[2],k,g[0]]
    u=s.cut(s.pose(*S,hd=(0,-1))); u2=s.cut(s.pose(*S,hd=(2,-1))); u3=s.cut(s.pose(*S,hd=(-1,0))); s.a['look']=[u,u2,u2,u,u3,u3,u]
    f1=s.cut(s.pose(*S,hd=(0,-1),wing='mid')); f2=s.cut(s.pose(*S,hd=(1,-1),wing='up',body=-0)); s.a['swish']=[f1,f2,f1,f2,f1,0]
    # 발로 땅을 긁고 들여다본다
    c1=s.cut(s.pose((11,2),S[1],hd=(1,1))); c2=s.cut(s.pose((6,0),S[1],hd=(2,1),pitch=[(2,-1),(13,1)])); c3=s.cut(s.pose((3,1),S[1],hd=(2,1),pitch=[(2,-1),(13,1)])); s.a['shift']=[c1,c2,c3,c1,c2,c3,g[0],0]
    s.a['hurt']=[s.cut(s.pose((6,3),(13,2),body=-2,pitch=[(2,1),(13,-1)],hd=(-1,0),wing='up'))]
    return s
# ---------------- 병아리 ----------------
CHICK_BODY='''
Y........
YY..YYYY.
YYYYYYYYY
YYYYYYYYY
yyYYYYYYY
yyyyyYYy.
.yyyyyyy.
'''
CHICK_HEAD='''
..YYY..
.YYYYY.
.YYKYY.
.YYYYAA
.YYYYy.
'''
CHICK_DOWN='''
..YYY..
.YYYYY.
YYYYKY.
.YYYYYA
..YYyAA
'''
def chick():
    s=Bird('l_chick',dict(Y='fcd46c',y='ecac5c',K='2a2226',A='fc9f44',R='d76437',v='ecac5c'),36,1)
    s.ox,s.oy=30,46; s.gr=[13,13]; s.root=[(4,9),(7,9)]; s.back=.3; s.toes,s.curl,s.heel='YY','Y',0; s.legc='AR'; s.nx=6
    s.body=(1,4,CHICK_BODY); s.neck=(6.5,6,4); s.nc='Y'; s.heads=dict(up=(4,1,CHICK_HEAD,(3,3,4)),mid=(6,3,CHICK_HEAD,(2,3,4)),dn=(6,10,CHICK_DOWN,(2,2,3),(5,8,3)))
    s.wings=dict(rest=(2,7,'vv..\n.vvv'),up=(0,2,'YY..\nYYY.\nyYYY\n.yYY'),mid=(-1,6,'YYYY.\nyYYYY\n.yyy.'),dn=(1,8,'.YYY\nYYYy\nyyy.'))
    S=((4,0),(7,0)); s.cut(s.pose(*S)); b1=s.cut(s.pose(*S,hd=(0,1))); b2=s.cut(s.pose(*S,wing='mid')); s.a['idle']=[0,0,b1,b1,0,0]
    T=[(2,0),(1,0),(0,0),(-1,0),(-2,0),(-2,1),(0,2),(2,1)]
    s.a['walk']=[s.cut(s.pose((4+T[i][0],T[i][1]),(7+T[(i-4)%8][0],T[(i-4)%8][1]),body=[0,0,-1,-1][i%4],hd=([1,1,0,0][i%4],0))) for i in range(8)]
    T=[(3,0),(0,0),(-3,0),(-4,2),(-1,3),(3,2)]; W=['up','mid','dn','up','mid','dn']
    s.a['run']=[s.cut(s.pose((4+T[i][0],T[i][1]),(7+T[(i-3)%6][0],T[(i-3)%6][1]),body=[0,-1,-2][i%3],hd=(1,0),wing=W[i])) for i in range(6)]
    p=[(2,-1),(8,1)]; g=[s.cut(s.pose(*S,head='mid',pitch=p,hd=(0,-1))),s.cut(s.pose(*S,head='dn',hd=(0,-2),pitch=p)),s.cut(s.pose(*S,head='dn',hd=(0,-1),pitch=p))]; s.a['graze']=g[:2]; s.a['chew']=[g[2],g[1],g[2],g[1]]; s.a['sniff']=[g[0],g[1],g[2],g[1],g[2],g[0]]
    u=s.cut(s.pose(*S,hd=(0,-1))); u2=s.cut(s.pose(*S,hd=(1,-1))); s.a['look']=[u,u2,u2,u,s.cut(s.pose(*S,hd=(-1,0))),u]
    f=s.cut(s.pose(*S,wing='up',hd=(0,-1),body=-1)); s.a['swish']=[b2,f,b2,f,b2,f,0]
    c=s.cut(s.pose((5,1),S[1],hd=(0,1))); s.a['shift']=[c,0,c,0]
    s.a['hurt']=[s.cut(s.pose((2,2),(8,1),body=-2,pitch=[(2,1),(8,0)],hd=(-1,0),wing='up'))]
    return s
ALL={'f_deer':deer,'l_cow':cow,'l_calf':calf,'l_sheep':sheep,'l_sheep_shorn':shorn,'l_lamb':lamb,'l_pig':pig,'l_piglet':piglet,'f_boar':boar,'f_wolf':wolf,'f_rabbit':rabbit,'f_chicken':chicken,'l_chick':chick}
if __name__=='__main__':
    want=sys.argv[1:] or list(ALL); J={}
    f=os.path.join(OUTD,'beast.json')
    if os.path.exists(f): J=json.load(open(f))
    for n in want: s=ALL[n](); J[n]=s.save(OUTD); print(n,len(s.cuts),{k:len(v) for k,v in s.a.items()})
    json.dump({k:J[k] for k in ALL if k in J},open(f,'w'),separators=(',',':'))
