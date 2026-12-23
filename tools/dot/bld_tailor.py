"""재봉 가게 (4칸, 144칸 너비): 회벽 + 보라 기와 + 앞박공 + 큰 진열창(마네킹 · 옷감) + 실패 간판 + 줄무늬 차양"""
from kit import *
def tailor(roof='purple'):
    W,H=144,116; R=ROOF[roof]; c=C(W,H); cx=72; gy=H-1
    # 뒤 본채: 지붕, 벽, 돌단
    lime(c,6,58,132,42); base(c,5,gy-19,134,12,seed=8)
    for x in (6,134): beam(c,x,58,4,gy-19-58,True)
    Y,X=np.mgrid[0:H,0:W]; m=(Y>=16)&(Y<58)&(X>=1)&(X<W-1); shingles(c,m,R,16,6,8)
    c.tone((Y==16)&m,6,R); beam(c,1,12,W-2,4); eave_shadow(c,4,58,136); beam(c,1,57,W-2,3)
    for x in (13,119): window(c,x,68,12,14,lit=False)
    chimney(c,24,2,13,20)
    # 앞채: 벽, 박공, 뼈대
    fx0,fx1=33,111; lime(c,fx0,44,fx1-fx0+1,56,seed=5)
    wall=None
    wm=gable(c,cx,10,50,52,8,R)
    front=(Y>=20)&(Y<gy-13)&(X>=fx0)&(X<=fx1)&wm&(Y<62); 
    c.fill(front,LIME[3]); c.fill(front&(np.abs(X-cx)>0)&(Y<np.abs(X-cx)*0.84+24),LIME[2])
    for y0,x0,l in ((44,56,6),(48,86,7)): c.rect(x0,y0,l,1,LIME[2])
    base(c,fx0-1,gy-12,fx1-fx0+3,13,seed=4)
    beam(c,fx0,60,fx1-fx0+1,5)
    for x in (fx0,fx1-4): beam(c,x,65,5,gy-12-65,True)
    beam(c,cx-15,44,3,16,True); beam(c,cx+13,44,3,16,True)
    rose(c,cx,37,8,lit=False)
    # 진열창 둘
    def show(x,y,w,h):
        c.rect(x-1,y-1,w+2,h+2,T[0]); c.rect(x,y,w,h,T[3]); c.rect(x,y,w,1,T[5]); c.rect(x,y,1,h,T[4]); c.rect(x+w-1,y,1,h,T[1]); c.rect(x+2,y+2,w-4,h-4,'#4a3340'); c.rect(x+2,y+2,w-4,1,'#2e1f2b')
        c.rect(x-1,y+h,w+2,3,T[3]); c.rect(x-1,y+h,w+2,1,T[5]); c.rect(x-1,y+h+2,w+2,1,T[1])
    show(39,72,19,21); show(87,72,19,21)
    # 왼쪽: 드레스 입은 마네킹
    c.rect(48,75,2,2,'#e9d9bb'); c.poly([(45,77),(52,77),(51,82),(54,90),(43,90),(46,82)],'#a9568f'); c.poly([(45,77),(48,77),(48,82),(46,90),(43,90),(46,82)],'#cf8fb4'); c.rect(46,82,6,1,'#f0b444'); c.rect(52,84,1,6,'#7b3570')
    # 오른쪽: 옷감 두루마리
    for k,(a,b,d) in enumerate((('#3f6fa0','#6f9fc8','#2c4d74'),('#c9404a','#ef7a78','#8e2c36'),('#d9a441','#ffd978','#9a6b26'))):
        x=90+k*5; c.rect(x,79-k%2*2,4,11+k%2*2,a); c.rect(x,79-k%2*2,1,11+k%2*2,b); c.rect(x+3,79-k%2*2,1,11+k%2*2,d); c.rect(x+1,78-k%2*2,2,1,'#e9d9bb')
    for x,l in ((41,4),(89,5)): [c.px(x+l-k,75+k,'#d8e6e2') for k in range(l)]
    # 문과 차양
    door(c,62,80,20,gy-80+1)
    for x0,w in ((37,25),(82,25)):
        for i in range(w):
            q=(i//5)%2; a=('#8f6fae','#b79ad0','#5e4678') if q else ('#efe6d2','#fffaf0','#bfae96')
            c.rect(x0+i,66,1,1,a[1]); c.rect(x0+i,67,1,5,a[0]); h=2 if i%5 in(1,2,3) else 1; c.rect(x0+i,72,1,h,a[2])
        c.rect(x0,65,w,1,T[1]); c.rect(x0,65,w,1,T[2])
    # 간판: 실패와 바늘
    sign(c,cx-9,60,18,15); 
    c.rect(cx-5,68,8,2,T[4]); c.rect(cx-5,75,8,2,T[4]); c.rect(cx-5,68,8,1,T[5]); c.rect(cx-5,76,8,1,T[2]); c.rect(cx-4,70,6,5,'#a9568f'); c.rect(cx-4,70,1,5,'#cf8fb4'); c.rect(cx-4,72,6,1,'#7b3570'); c.line(cx+5,68,cx+5,76,I[4]); c.px(cx+5,68,I[6]); c.pts([(cx+2,74),(cx+3,75),(cx+4,74)],'#7b3570')
    c.outline(pad=0); return c
if __name__=='__main__':
    import sys
    t=tailor(); t.save_tex(sys.argv[1]+'/tex/bld/kind/tailor.png'); t.save(sys.argv[2],5,'#9b9540') if len(sys.argv)>2 else None
