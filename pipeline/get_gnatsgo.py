import sys; from common import *
R = region(sys.argv[1]); f = 8 if R["name"] == "state" else 1
its = stac("gnatsgo-rasters", list(transform_bounds(CRS, "EPSG:4326", *R["b"], densify_pts=41))); print(len(its), "tiles", flush=True)
for k in sys.argv[2].split(',') if len(sys.argv) > 2 else ["mukey", "soc0_100", "aws0_100", "nccpi3sg", "soc0_30"]:
    if (CACHE/f"{R['name']}_{k}.npy").exists(): continue
    mu = k == "mukey"; dt, fill = (np.int32, 0) if mu else (np.float32, -1)
    m, t, c = mosaic([i["assets"][k]["href"] for i in its if k in i["assets"]], R, f, fill, dt, 5, lambda u: signed("gnatsgo-rasters", u))
    if not mu: m[~np.isfinite(m) | (m < 0) | (m > 1e7)] = -1
    save(f"{R['name']}_{k}", warp(m, t, c, R, "mode" if mu and f > 1 else "nearest" if mu else "average", fill, dt))
