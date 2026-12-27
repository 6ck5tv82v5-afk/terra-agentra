from common import *
R = region("state"); B = "https://os.zhdk.cloud.switch.ch/chelsav2/GLOBAL/climatologies/1981-2010/bio/CHELSA_{}_1981-2010_V.2.1.tif"
def one(v):
    if (CACHE/f"clim_{v}.npy").exists(): return
    for i in range(12):
        try:
            with rasterio.open(B.format(v)) as s:
                w = from_bounds(-125.4, 45.2, -116.2, 49.5, s.transform).round_offsets().round_lengths(); a = s.read(1, window=w).astype(np.float32)
                a = np.where(a == s.nodata, -9999, a*s.scales[0]+s.offsets[0]).astype(np.float32); t = s.window_transform(w)
            return save("clim_"+v, warp(a, t, "EPSG:4326", R, "bilinear", -9999, np.float32))
        except Exception as e: err = e; time.sleep(2)
    print("FAIL", v, err)
with ThreadPoolExecutor(4) as ex: list(ex.map(one, ["bio1", "bio12", "bio6", "gdd10"]))
