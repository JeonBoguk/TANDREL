import sys
from PIL import Image
a,x1,y1,x2,y2,k=sys.argv[1],*map(int,sys.argv[2:7])
im=Image.open(f"shots/{a}.png").crop((x1,y1,x2,y2)); im=im.resize((im.width*k,im.height*k),Image.NEAREST)
o=f"shots/crop_{a}_{x1}_{y1}.png"; im.save(o); print(o)
