import sys; from common import *
R = region(sys.argv[1]); f = 4 if R["name"] == "state" else 1; ys = [int(y) for y in sys.argv[2].split(",")]
bb = list(transform_bounds(CRS, "EPSG:4326", *R["b"], densify_pts=41))
its = [i for i in stac("usda-cdl", bb, datetime="2021-01-01/2021-12-31") if i["id"].startswith("cropland_")]; print(len(its), "tiles", flush=True)
def one(y):
    if (CACHE/f"{R['name']}_cdl{y}.npy").exists(): return
    m, t, c = mosaic([i["assets"]["cropland"]["href"].replace("2021", str(y)) for i in its], R, f, 0, np.uint8, 10, lambda u: signed("usda-cdl", u))
    save(f"{R['name']}_cdl{y}", warp(m, t, c, R, "mode" if f > 1 else "nearest", 0, np.uint8))
print(its[0]["assets"]["cropland"]["href"], flush=True)
for y in ys: one(y)
