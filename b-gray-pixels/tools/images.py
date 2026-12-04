import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from manifest import *
from PIL import Image
SRC='/tmp/claude-0/s/784199951887/scratchpad/dl/'
OUT='/home/user/Inventory-/b-gray-pixels/img/'
os.makedirs(OUT, exist_ok=True)
meta={}
for group in (PHOTO,HERO,WED,REELS,STUDIO,ABOUT):
    for src,slug,alt in group:
        im=Image.open(SRC+src+'.jpg').convert('RGB')
        w,h=im.size
        sizes={}
        for tw in (720,1440):
            r=im.copy(); r.thumbnail((min(tw,w),10000),Image.LANCZOS)
            sizes[tw]=r.size
            r.save(f'{OUT}{slug}-{tw}.jpg',quality=82,optimize=True,progressive=True)
            r.save(f'{OUT}{slug}-{tw}.avif',quality=58)
        meta[slug]={'alt':alt,'w':sizes[1440][0],'h':sizes[1440][1],'sizes':list(sizes)}
json.dump(meta,open(OUT+'../.imgmeta.json','w'),indent=1)
print(len(meta))
