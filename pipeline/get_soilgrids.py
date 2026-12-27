import sys; from common import *; from rasterio.io import MemoryFile
R = {**region("state"), "res": 500, "w": 1248, "h": 832}
def one(a):
    p, d = a; n = f"sg_{p}_{d}"
    if (CACHE/f"{n}.npy").exists(): return
    u = f"https://maps.isric.org/mapserv?map=/map/{p}.map&SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID={p}_{d}_mean&FORMAT=GEOTIFF_INT16&SUBSET=long(-125.2,-116.4)&SUBSET=lat(45.3,49.4)&SUBSETTINGCRS=http://www.opengis.net/def/crs/EPSG/0/4326&OUTPUTCRS=http://www.opengis.net/def/crs/EPSG/0/4326"
    for i in range(8):
        try:
            with MemoryFile(fetch(u, 60)) as m, m.open() as s: x = s.read(1).astype(np.float32); x[x <= 0] = -1; o = warp(x, s.transform, s.crs, R, "average", -1, np.float32)
            return save(n, o)
        except Exception as e: err = e; time.sleep(2)
    print("FAIL", n, repr(err)[:200], flush=True)
with ThreadPoolExecutor(4) as ex: list(ex.map(one, [(p, d) for p in sys.argv[1].split(",") for d in ["0-5cm", "5-15cm", "15-30cm", "30-60cm", "60-100cm", "100-200cm"]]))
