from PIL import Image, ImageDraw
INK=(0x2a,0x22,0x26,255)
def hx(h): h=h.lstrip('#'); return (int(h[0:2],16),int(h[2:4],16),int(h[4:6],16),255)
W=[hx(c) for c in ["#b0b4b8","#dcdcd6","#f0eee6"]]   # white ramp: shadow, base, light
PL=[hx(c) for c in ["#b7a088","#cbb69a","#e8dcc6"]]
WD=[hx(c) for c in ["#4d362b","#7f5c45","#ad8a68"]]
RD=[hx(c) for c in ["#6a2a2c","#94403a","#cc7a66"]]
SK=[hx(c) for c in ["#b07a5a","#d8a07a","#ecc29c"]]
HR=[hx(c) for c in ["#3a2a22","#5a3e2c","#7a5a40"]]
def canvas(w,h): return Image.new("RGBA",(w,h),(0,0,0,0))
def fill_shape(im, inside, ramp, ink=True):
    w,h=im.size; px=im.load()
    on=[[inside(x,y) for y in range(h)] for x in range(w)]
    for x in range(w):
        for y in range(h):
            if not on[x][y]: continue
            edge=any(not(0<=x+dx<w and 0<=y+dy<h and on[x+dx][y+dy]) for dx,dy in((1,0),(-1,0),(0,1),(0,-1)))
            if edge and ink: px[x,y]=INK; continue
            # light from top-left: shade by neighbours
            sh = not(0<=x+2<w and 0<=y+2<h and on[x+2][y+2])
            li = not(0<=x-2<w and 0<=y-2<h and on[x-2][y-2])
            px[x,y]= ramp[0] if sh else ramp[2] if li else ramp[1]
def face(im, ox, oy):   # 10x10 작은 얼굴 (실제로는 인물 그림을 줄여 넣는다)
    d=ImageDraw.Draw(im)
    sub=canvas(10,10); fill_shape(sub, lambda x,y:(x-4.5)**2+(y-5)**2<=20, SK)
    p=sub.load()
    for x in range(1,9):
        for y in range(0,4):
            if (x-4.5)**2+(y-5)**2<=20 and y<=3-(1 if x in(1,8) else 0): p[x,y]=HR[1] if y>0 else INK
    p[3,6]=INK; p[6,6]=INK; p[4,8]=RD[1]; p[5,8]=RD[1]
    im.alpha_composite(sub,(ox,oy))
def tail_dots(im, pts, ramp):
    for (x,y,r) in pts:
        sub=canvas(2*r+1,2*r+1); fill_shape(sub, lambda a,b:(a-r)**2+(b-r)**2<=r*r+0.5, ramp); im.alpha_composite(sub,(x-r,y-r))
# 거품 A: 둥근 흰 거품 + 생각 점 둘
def bubbleA():
    im=canvas(24,24); b=canvas(20,16); fill_shape(b, lambda x,y:((x-9.5)/9.5)**2+((y-7.5)/7.5)**2<=1, W); im.alpha_composite(b,(2,0)); face(im,7,3); tail_dots(im,[(6,18,2),(3,21,1)],W); return im
# 거품 B: 종이 판(모서리 깎은 네모) + 꼬리 점
def bubbleB():
    im=canvas(24,24); b=canvas(18,15); fill_shape(b, lambda x,y: not((x<2 or x>15) and (y<2 or y>12)) , PL); im.alpha_composite(b,(3,0)); face(im,7,3); tail_dots(im,[(7,17,2),(4,20,1)],PL); return im
# 거품 C: 구름(혹 셋)
def bubbleC():
    im=canvas(26,24); b=canvas(22,17)
    ins=lambda x,y: ((x-6)**2+(y-9)**2<=30) or ((x-11)**2+(y-6.5)**2<=40) or ((x-16)**2+(y-9)**2<=30) or (4<=x<=18 and 8<=y<=14)
    fill_shape(b, ins, W); im.alpha_composite(b,(2,0)); face(im,8,4); tail_dots(im,[(7,19,2),(4,22,1)],W); return im
# 편지 A: 봉투 + 붉은 봉랍
def letterA():
    im=canvas(16,16); e=canvas(16,12); fill_shape(e, lambda x,y: True, W); im.alpha_composite(e,(0,2)); d=im.load()
    for i in range(8): d[1+i,3+i//2+ (0)]=INK; d[14-i,3+i//2]=INK
    s=canvas(5,5); fill_shape(s, lambda x,y:(x-2)**2+(y-2)**2<=4.5, RD); im.alpha_composite(s,(6,6)); return im
# 편지 B: 봉랍 없이 접힌 편지 + 끈
def letterB():
    im=canvas(16,16); e=canvas(14,12); fill_shape(e, lambda x,y: True, PL); im.alpha_composite(e,(1,2)); d=im.load()
    for y in range(3,13): d[8,y]=WD[0]
    for x in range(2,14): d[x,8]=WD[0]
    for y in range(3,13): d[4,y]=PL[0] if 3<y<12 else d[4,y]
    return im
# 편지 C: 말아 묶은 두루마리
def letterC():
    im=canvas(16,16); e=canvas(14,8); fill_shape(e, lambda x,y: True, PL); im.alpha_composite(e,(1,4)); d=im.load()
    for y in range(5,11): d[3,y]=PL[0]; d[12,y]=PL[0]
    for y in range(4,12): d[7,y]=RD[1]; d[8,y]=RD[0]
    d[6,12]=RD[1]; d[9,12]=RD[1]; d[5,13]=RD[0]; d[10,13]=RD[0]
    return im
S=4
items=[("거품 A",bubbleA()),("거품 B",bubbleB()),("거품 C",bubbleC()),("편지 A",letterA()),("편지 B",letterB()),("편지 C",letterC())]
sheet=Image.new("RGBA",(len(items)*30*S, 30*S),hx("#3e3a36"))
for i,(n,im) in enumerate(items): sheet.alpha_composite(im.resize((im.width*S,im.height*S),Image.NEAREST),(i*30*S+2*S,2*S))
sheet.save("/home/user/tandrel/docs/romance/sheet.png")
# 게임 화면 위 미리보기: desk_play의 주민 머리 위에 (화면 배율 2배 렌더 기준 x2)
bg=Image.open("/home/user/tandrel/shots/desk_play.png").convert("RGBA")
k=bg.width//1280*2 if bg.width>=2560 else 2
for i,(n,im) in enumerate(items[:3]):
    bg.alpha_composite(im.resize((im.width*k,im.height*k),Image.NEAREST),(int(bg.width*0.30)+i*70*k//2, int(bg.height*0.30)))
for i,(n,im) in enumerate(items[3:]):
    bg.alpha_composite(im.resize((im.width*k,im.height*k),Image.NEAREST),(int(bg.width*0.30)+i*50*k//2, int(bg.height*0.55)))
bg.save("/home/user/tandrel/docs/romance/preview.png"); print(bg.size,k)
