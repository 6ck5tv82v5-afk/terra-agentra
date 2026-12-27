import sys; from common import *
from scipy.ndimage import gaussian_filter
R = region(sys.argv[1]); z, k = (11, 4) if R["name"] == "state" else (13, 2)
m, t = tiles("https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", z, R, 3)
e = m[0].astype(np.float32)*256 + m[1] + m[2]/256 - 32768; del m
hi = warp(e, t, "EPSG:3857", R, "bilinear", -9999, np.float32, k); del e
g = R["res"]/k; gy, gx = np.gradient(gaussian_filter(hi, .7), g); tan = np.hypot(gx, gy); sin = tan/np.sqrt(1+tan**2)
S = np.where(tan < .09, 10.8*sin+.03, 16.8*sin-.5)            # McCool 1987
bt = (sin/.0896)/(3*np.maximum(sin, 1e-6)**.8+.56); LS = S*(60/22.13)**(bt/(1+bt))   # 坡长统一取 60 m
bl = lambda a: a.reshape(R["h"], k, R["w"], k).mean((1, 3))
save(R["name"]+"_elev", bl(hi)); save(R["name"]+"_slope", bl(tan*100)); save(R["name"]+"_ls", bl(LS))
