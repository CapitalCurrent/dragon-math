import sys
from PIL import Image
out,h,cols=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
ims=[Image.open(p).convert('RGB') for p in sys.argv[4:]]
ims=[i.resize((int(i.width*h/i.height),h)) for i in ims]
w=max(i.width for i in ims); rows=-(-len(ims)//cols)
s=Image.new('RGB',(cols*(w+6),rows*(h+6)),'white')
for k,i in enumerate(ims): s.paste(i,((k%cols)*(w+6),(k//cols)*(h+6)))
s.save(out)
