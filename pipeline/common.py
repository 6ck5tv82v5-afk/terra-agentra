"""公共工具：网格定义、带重试的下载、拼接与重投影。"""
import os, json, time, threading, urllib.request, urllib.error
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY="8", GDAL_HTTP_RETRY_DELAY="1",
                  GDAL_HTTP_TIMEOUT="90", GDAL_HTTP_CONNECTTIMEOUT="10", VSI_CACHE="TRUE", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif")
import numpy as np, rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, transform_bounds, transform as tf, Resampling
from rasterio.windows import from_bounds, Window

HERE = Path(__file__).parent; CACHE = HERE / "cache"; CACHE.mkdir(exist_ok=True)
OUT = HERE.parent / "public" / "data"
CRS = "+proj=laea +lat_0=47.3 +lon_0=-120.8 +datum=WGS84 +units=m +no_defs"
PC = "https://planetarycomputer.microsoft.com/api/"

def region(name):
    if name == "state": x0, y1, res, w, h = -312000, 213000, 250, 2496, 1664
    else:
        lon, lat = {"palouse": (-117.25, 46.88), "yakima": (-120.15, 46.42)}[name]
        (cx,), (cy,) = tf("EPSG:4326", CRS, [lon], [lat]); res, w, h = 30, 1536, 1536
        x0, y1 = round(cx/30)*30 - w*res/2, round(cy/30)*30 + h*res/2
    return dict(name=name, x0=x0, y1=y1, res=res, w=w, h=h, tf=from_origin(x0, y1, res, res), b=(x0, y1-h*res, x0+w*res, y1))

def fetch(url, timeout=30, tries=10, data=None):
    err = None
    for i in range(tries):
        try:
            r = urllib.request.Request(url, data=data, headers={"User-Agent": "Mozilla/5.0 soil-pipeline", **({"Content-Type": "application/json"} if data else {})})
            with urllib.request.urlopen(r, timeout=timeout) as f: return f.read()
        except urllib.error.HTTPError as e:
            if e.code in (400, 404): raise
            err = e
        except Exception as e: err = e
        time.sleep(min(0.5*(i+1), 4))
    raise RuntimeError(f"fetch failed {url[:90]} {err!r}")

_tok = {}; _l = threading.Lock()
def signed(coll, href):
    with _l:
        t = _tok.get(coll)
        if not t or time.time()-t[1] > 1500:
            t = _tok[coll] = (json.loads(fetch(PC+f"sas/v1/token/{coll}"))["token"], time.time())
    return href + "?" + t[0]

def stac(coll, bbox, **kw):
    q = {"collections": [coll], "bbox": bbox, "limit": 250, **kw}; out = []; url, body = PC+"stac/v1/search", q
    while url:
        r = json.loads(fetch(url, data=json.dumps(body).encode())); out += r["features"]
        n = [l for l in r.get("links", []) if l["rel"] == "next"]
        url, body = (n[0]["href"], n[0].get("body")) if n and r["features"] else (None, None)
        if url and body is None: break
    return out

def mosaic(urls, reg, factor, fill, dtype, workers=8, open_url=None):
    """按抽稀倍数读取多景影像（同一 CRS），拼成一张覆盖研究区的源网格。"""
    def one(u):                                              # 单景缓存，断网可续
        import hashlib, pickle; pk = CACHE/"tiles"/f"{hashlib.md5((u+str(factor)+reg['name']).encode()).hexdigest()}.pkl"; pk.parent.mkdir(exist_ok=True)
        if pk.exists(): return pickle.loads(pk.read_bytes())
        o = load(u); pk.write_bytes(pickle.dumps(o)); return o
    def load(u):
        for i in range(20):
            try:
                with rasterio.open(open_url(u) if open_url else u) as s:
                    b = transform_bounds(CRS, s.crs, *reg["b"], densify_pts=41)
                    r = s.res[0]*factor; b = (b[0]-4*r, b[1]-4*r, b[2]+4*r, b[3]+4*r); sb = s.bounds
                    i0 = max(b[0], sb.left), max(b[1], sb.bottom), min(b[2], sb.right), min(b[3], sb.top)
                    if i0[0] >= i0[2] or i0[1] >= i0[3]: return None
                    w = from_bounds(*i0, s.transform)
                    c0, r0 = int(w.col_off)//factor*factor, int(w.row_off)//factor*factor
                    c1 = min(s.width, -(-int(np.ceil(w.col_off+w.width))//factor)*factor); r1 = min(s.height, -(-int(np.ceil(w.row_off+w.height))//factor)*factor)
                    W = Window(c0, r0, c1-c0, r1-r0); os_ = ((r1-r0)//factor, (c1-c0)//factor)
                    if min(os_) < 1: return None
                    a = s.read(1, window=W, out_shape=os_)
                    return a, s.transform.c+c0*s.res[0], s.transform.f-r0*s.res[1], r, s.crs, s.nodata
            except Exception as e: err = e; time.sleep(1+i%4)
        raise RuntimeError(f"read failed {u[:120]} {err!r}")
    with ThreadPoolExecutor(workers) as ex: ps = [p for p in ex.map(one, urls) if p]
    r, crs, nod = ps[0][3], ps[0][4], ps[0][5]
    X0 = min(p[1] for p in ps); Y1 = max(p[2] for p in ps)
    W = max(round((p[1]-X0)/r)+p[0].shape[1] for p in ps); H = max(round((Y1-p[2])/r)+p[0].shape[0] for p in ps)
    m = np.full((H, W), fill, dtype)
    for a, x, y, *_ in ps:
        c, q = round((x-X0)/r), round((Y1-y)/r)
        a = a.astype(dtype) if nod is None else np.where(a == nod, fill, a).astype(dtype)
        t = m[q:q+a.shape[0], c:c+a.shape[1]]; t[...] = np.where(a != fill, a, t)
    return m, from_origin(X0, Y1, r, r), crs

def warp(src, stf, scrs, reg, how, fill, dtype, scale=1):
    d = np.full((reg["h"]*scale, reg["w"]*scale), fill, dtype)
    reproject(src, d, src_transform=stf, src_crs=scrs, src_nodata=fill, dst_transform=from_origin(reg["x0"], reg["y1"], reg["res"]/scale, reg["res"]/scale),
              dst_crs=CRS, dst_nodata=fill, resampling=getattr(Resampling, how), num_threads=4)
    return d

def tiles(url, z, reg, bands, workers=16, margin=1500):
    """拼接 Web Mercator 瓦片。"""
    import io; from PIL import Image
    b = reg["b"]; w, s, e, n = transform_bounds(CRS, "EPSG:3857", b[0]-margin, b[1]-margin, b[2]+margin, b[3]+margin, densify_pts=41)
    R = 20037508.342789244; T = 2*R/2**z
    xs = range(int((w+R)//T), int((e+R)//T)+1); ys = range(int((R-n)//T), int((R-s)//T)+1)
    m = np.zeros((bands, len(ys)*256, len(xs)*256), np.uint8)
    def one(p):
        x, y = p; f = CACHE/"tiles"/f"{url.split('/')[2]}_{z}_{x}_{y}"; f.parent.mkdir(exist_ok=True)
        if not f.exists(): d = fetch(url.format(z=z, x=x, y=y)); f.write_bytes(d)
        a = np.asarray(Image.open(io.BytesIO(f.read_bytes())).convert("RGB"))
        i, j = y-ys[0], x-xs[0]; m[:, i*256:i*256+256, j*256:j*256+256] = a.transpose(2, 0, 1)
    with ThreadPoolExecutor(workers) as ex: list(ex.map(one, [(x, y) for x in xs for y in ys]))
    print("tiles", len(xs)*len(ys), flush=True)
    return m, from_origin(xs[0]*T-R, R-ys[0]*T, T/256, T/256)

def save(name, a): np.save(CACHE/f"{name}.npy", a); print("saved", name, a.shape, a.dtype, flush=True)
