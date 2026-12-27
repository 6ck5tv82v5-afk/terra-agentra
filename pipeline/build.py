"""把缓存的源数据编码成前端可直接读取的 gzip 二进制与元数据。值编码：0=无数据，v=lo+(b-1)*step。"""
import sys, gzip, json
from common import *; import pandas as pd
from rasterio.features import rasterize
from skimage.measure import find_contours, approximate_polygon
from scipy.ndimage import gaussian_filter, label
from shapely.geometry import shape, Polygon, MultiPolygon
from shapely.ops import transform as stf, unary_union

ENC = dict(slope=(0, .4), ls=(0, .1), soc=(0, .2), aws=(0, 1.5), nccpi=(0, .004), precip=(0, 20), tmean=(-10, .12), tmin=(-25, .12), gdd=(0, 12),
           phh2o=(3.5, .025), clay=(0, .4), sand=(0, .4), socp=(0, 2), cec=(0, .3), bdod=(.2, .008), nitrogen=(0, .1))
def q(a, k, nod): lo, s = ENC[k]; return np.where(nod | ~np.isfinite(a), 0, np.clip(np.round((a-lo)/s)+1, 1, 255)).astype(np.uint8)
def put(d, n, a):
    p = OUT/d; p.mkdir(parents=True, exist_ok=True); b = gzip.compress(a.tobytes(), 6); (p/f"{n}.bin.gz").write_bytes(b); print(f"{d}/{n} {a.dtype} {len(b)/1e6:.2f}MB", flush=True)
L = lambda n: np.load(CACHE/f"{n}.npy")

def topo(fn, obj):
    t = json.loads((CACHE/fn).read_text()); (sx, sy), (tx, ty) = t["transform"]["scale"], t["transform"]["translate"]
    arcs = [np.cumsum(np.array(a), 0)*[sx, sy]+[tx, ty] for a in t["arcs"]]
    ring = lambda r: np.concatenate([(arcs[i] if i >= 0 else arcs[~i][::-1])[k > 0:] for k, i in enumerate(r)])
    for g in t["objects"][obj]["geometries"]:
        ps = [g["arcs"]] if g["type"] == "Polygon" else g.get("arcs", [])
        yield g, unary_union([Polygon(ring(p[0]), [ring(h) for h in p[1:] if len(ring(h)) > 3]).buffer(0) for p in ps if len(ring(p[0])) > 3]) if ps else None

# CDL 编码归并为 18 类
CDLG = {1: [22, 23, 24, 30, 225, 230, 234, 236, 238, 26, 21, 27, 28, 25, 29, 39, 205, 226, 235, 237, 254, 240], 2: [1, 12, 13], 3: [43, 46], 4: [36, 37, 58, 224, 60],
        5: [42, 51, 52, 53, 5], 6: [68], 7: [69], 8: [66, 67, 77, 71, 74, 76, 218, 220, 223, 210, 211, 212, 75, 72, 217], 9: [56], 10: [61], 11: [63, 141, 142, 143], 12: [64, 152],
        13: [176, 62], 14: [190, 195, 87], 15: [82, 121, 122, 123, 124], 16: [65, 131, 88], 17: [112], 18: [83, 111, 92]}
LUTC = np.full(256, 19, np.uint8); LUTC[0] = 0; LUTC[81] = 0
for g, cs in CDLG.items(): LUTC[cs] = g
ORD = ["", "Mollisols", "Andisols", "Inceptisols", "Entisols", "Aridisols", "Spodosols", "Alfisols", "Ultisols", "Histosols", "Vertisols", "Gelisols"]
DRN = ["", "Excessively drained", "Somewhat excessively drained", "Well drained", "Moderately well drained", "Somewhat poorly drained", "Poorly drained", "Very poorly drained"]
HYD = ["", "A", "B", "C", "D", "A/D", "B/D", "C/D"]

def table(mks):
    c = pd.read_parquet(CACHE/"component.parquet"); m = pd.read_parquet(CACHE/"muaggatt.parquet")
    c["mukey"] = c.mukey.astype("int64"); m["mukey"] = m.mukey.astype("int64"); c = c[c.mukey.isin(mks)]; m = m.drop_duplicates("mukey").set_index("mukey")
    c = c.sort_values("comppct_r", ascending=False); out = [None]; idx = {0: 0}; g = {k: v for k, v in c.groupby("mukey")}
    s = lambda v: "" if pd.isna(v) else str(v); n = lambda v: None if pd.isna(v) else float(v)
    for k in mks:
        if k == 0 or k not in m.index: idx[k] = 0; continue
        r = m.loc[k]; cc = g.get(k); o = sg = ps = ""; comps = []
        if cc is not None:
            t = cc.dropna(subset=["taxorder"]); w = t.groupby("taxorder").comppct_r.sum()
            if len(w) and w.sum() >= 15:                      # 主导土纲：按组分占比加总最大者
                o = w.idxmax(); d = t[t.taxorder == o].iloc[0]; sg, ps = s(d.taxsubgrp), s(d.taxpartsize)
            comps = [[s(x.compname), 0 if pd.isna(x.comppct_r) else int(x.comppct_r)] for x in cc.head(4).itertuples()]
        lcc = s(r.niccdcd); f = s(r.drclassdcd); h = s(r.hydgrpdcd)
        idx[k] = len(out); out.append([s(r.muname), ORD.index(o) if o in ORD else 0, sg, DRN.index(f) if f in DRN else 0, HYD.index(h) if h in HYD else 0, int(lcc) if lcc.isdigit() else 0, comps, n(r.brockdepmin), n(r.wtdepannmin), s(r.flodfreqdcd), ps])
    return out, idx

def region_build(name):
    R = region(name); d = name; A = R["w"]*R["h"]; proj = lambda x, y, z=None: tf("EPSG:4326", CRS, list(np.atleast_1d(x)), list(np.atleast_1d(y)))
    P = lambda g: stf(lambda x, y, z=None: tuple(np.array(v) for v in proj(x, y)), g)
    cs = [(g["properties"]["name"], P(s)) for g, s in topo("counties-10m.json", "counties") if str(g["id"]).startswith("53")]; cs.sort(key=lambda c: c[0])
    cty = rasterize([(s, i+1) for i, (_, s) in enumerate(cs)], (R["h"], R["w"]), transform=R["tf"], fill=0, dtype=np.uint8)
    mask = cty > 0
    if name != "state": mask[:] = True
    put(d, "county", cty)
    e = L(name+"_elev"); put(d, "elev", np.clip(np.round((e+100)*10), 0, 65535).astype(np.uint16))
    no = ~mask; no0 = np.zeros_like(no)
    put(d, "slope", q(L(name+"_slope"), "slope", no0)); put(d, "ls", q(L(name+"_ls"), "ls", no0))
    s = L(name+"_soc0_100")/1000; put(d, "soc", q(s, "soc", no | (s < 0)))
    s = L(name+"_aws0_100"); put(d, "aws", q(s, "aws", no | (s < 0)))
    s = L(name+"_nccpi3sg"); put(d, "nccpi", q(s, "nccpi", no | (s < 0)))
    mu = L(name+"_mukey"); mu = np.where(no, 0, mu); mks, inv = np.unique(mu, return_inverse=True)
    t, idx = table([int(k) for k in mks]); put(d, "mu", np.array([idx[int(k)] for k in mks], np.uint16)[inv].reshape(mu.shape))
    (OUT/d/"mu.json").write_text(json.dumps(t, ensure_ascii=False, separators=(",", ":")), "utf8")
    years = sorted(int(p.stem[-4:]) for p in CACHE.glob(name+"_cdl*.npy")); raw = {y: L(f"{name}_cdl{y}") for y in years}
    for y in years: put(d, f"lc{y}", np.where(no, 0, LUTC[raw[y]]))
    if name == "state":
        for v, k in [("bio12", "precip"), ("bio1", "tmean"), ("bio6", "tmin"), ("gdd10", "gdd")]:
            if not (CACHE/f"clim_{v}.npy").exists(): print("缺少", v); continue
            c = L("clim_"+v); put(d, k, q(c, k, c < -999))
        paths = []
        m = gaussian_filter(np.pad(mask, 1).astype(float), .8); lb, _ = label(mask); keep = np.bincount(lb.ravel()); 
        for c in find_contours(m, .5):
            if len(c) > 60: paths.append(np.round(approximate_polygon(c-1, .35)[:, ::-1]+.5, 1).tolist())
        big = keep[lb] >= 60; put(d, "mask", (mask & big).astype(np.uint8)*255)
        pol = [{"name": n, "id": i+1, "lines": [np.round((np.array(p.exterior.coords)-[R["x0"], R["y1"]])*[1/R["res"], -1/R["res"]], 1).tolist() for p in (s.geoms if hasattr(s, "geoms") else [s]) if p.area > 4e6],
                "c": [round((s.representative_point().x-R["x0"])/R["res"], 1), round((R["y1"]-s.representative_point().y)/R["res"], 1)], "km2": round(s.area/1e6)} for i, (n, s) in enumerate(cs)]
        (OUT/d/"counties.json").write_text(json.dumps(pol, separators=(",", ":")))
    else: paths = [[[0, 0], [R["w"], 0], [R["w"], R["h"]], [0, R["h"]], [0, 0]]]; put(d, "mask", np.full(mask.shape, 255, np.uint8))
    meta = {k: R[k] for k in ("name", "x0", "y1", "res", "w", "h")} | {"years": years, "elev": [float(e[mask].min()), float(e[mask].max())], "paths": paths, "units": len(t)-1}
    (OUT/d/"meta.json").write_text(json.dumps(meta, separators=(",", ":"))); print(name, "OK", len(paths), "paths", len(t), "units", years)

def profile():
    SC = dict(phh2o=(10, "phh2o"), clay=(10, "clay"), sand=(10, "sand"), soc=(10, "socp"), cec=(10, "cec"), bdod=(100, "bdod"), nitrogen=(100, "nitrogen"))
    for p, (div, k) in SC.items():
        a = np.stack([L(f"sg_{p}_{x}") for x in ["0-5cm", "5-15cm", "15-30cm", "30-60cm", "60-100cm", "100-200cm"]]); put("profile", p, q(a/div, k, a < 0))
def misc():
    (OUT/"enc.json").write_text(json.dumps(ENC))
    land = [np.round(np.array(p.exterior.coords), 1).tolist() for g, s in topo("land-110m.json", "land") for p in (s.geoms if hasattr(s, 'geoms') else [s])]; (OUT/"land.json").write_text(json.dumps(land, separators=(",", ":")))
for a in sys.argv[1:]: {"profile": profile, "misc": misc}.get(a, lambda: region_build(a))()
