from pathlib import Path
import gzip,json
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]/"public"/"data"
for name in ("state","yakima","palouse"):
 d=ROOT/name; m=json.loads((d/"meta.json").read_text());h,w=m["h"],m["w"]
 dem=np.frombuffer(gzip.decompress((d/"elev.bin.gz").read_bytes()),dtype="<u2").reshape(h,w).astype(np.float32)/10-100
 mask=np.frombuffer(gzip.decompress((d/"mask.bin.gz").read_bytes()),dtype=np.uint8).reshape(h,w)>0
 a,b=np.percentile(dem[mask],[2,98]); t=np.clip((dem-a)/(b-a),0,1)
 colors=np.array([[47,78,70],[93,117,89],[156,142,110],[217,207,174]],np.float32)
 rgb=np.stack([np.interp(t,[0,.35,.7,1],colors[:,i]) for i in range(3)],axis=-1)
 gy,gx=np.gradient(dem,m["res"]); z=1/np.sqrt(gx*gx+gy*gy+1)
 light=np.clip((-.6*gx+.45*gy+.66)*z,0,1)
 rgb=np.clip(rgb*(.68+.38*light[...,None]),0,255).astype(np.uint8)
 rgb[~mask]=[22,44,47]
 Image.fromarray(rgb).save(d/"terrain.jpg",quality=90,optimize=True)
 print(name,w,h)
