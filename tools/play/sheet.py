import sys
from PIL import Image
o=sys.argv[1]; x1,y1,x2,y2=map(int,sys.argv[2:6]); ns=sys.argv[6:]
ims=[Image.open(f"shots/{n}.png").crop((x1,y1,x2,y2)) for n in ns]
w,h=ims[0].size; r=(len(ims)+1)//2
s=Image.new("RGB",(w*2,h*r))
for i,m in enumerate(ims): s.paste(m,((i%2)*w,(i//2)*h))
s.save(f"shots/{o}.png"); print(f"shots/{o}.png")
