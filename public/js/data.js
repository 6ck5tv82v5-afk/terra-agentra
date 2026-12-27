// 数据层：加载、解码、派生图层、投影、点查询
import { LAYERS, ORDERS, LC, TEX, DRAIN, HYD, LCC, CN, lutRamp, lutCat } from './defs.js';
export const DEPTH = [[0, 5], [5, 15], [15, 30], [30, 60], [60, 100], [100, 200]];
let ENC, base = 'data/', getter = async u => { const r = await fetch(u); if (!r.ok) throw Error('数据加载失败：' + u); return r; };
export const setLoader = (b, g) => { base = b; getter = g; };
const json = async p => (await getter(base + p)).json();
async function bin(p, T = Uint8Array) { const r = await getter(base + p + '.bin.gz'); return new T(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
// LAEA 正反算（球面近似不够，采用椭球 authalic）
const A = 6378137, E2 = .00669437999014, E1 = Math.sqrt(E2), D = Math.PI / 180, LON0 = -120.8 * D, LAT0 = 47.3 * D;
const qf = s => (1 - E2) * (s / (1 - E2 * s * s) - Math.log((1 - E1 * s) / (1 + E1 * s)) / (2 * E1)), QP = qf(1), RQ = A * Math.sqrt(QP / 2), B1 = Math.asin(qf(Math.sin(LAT0)) / QP), M1 = Math.cos(LAT0) / Math.sqrt(1 - E2 * Math.sin(LAT0) ** 2), DD = A * M1 / (RQ * Math.cos(B1));
export function fwd(lon, lat) { const b = Math.asin(qf(Math.sin(lat * D)) / QP), l = lon * D - LON0, k = RQ * Math.sqrt(2 / (1 + Math.sin(B1) * Math.sin(b) + Math.cos(B1) * Math.cos(b) * Math.cos(l))); return [k * DD * Math.cos(b) * Math.sin(l), k / DD * (Math.cos(B1) * Math.sin(b) - Math.sin(B1) * Math.cos(b) * Math.cos(l))]; }
export function inv(x, y) { const X = x / DD, Y = y * DD, r = Math.hypot(X, Y); if (r < 1e-6) return [-120.8, 47.3]; const c = 2 * Math.asin(r / 2 / RQ), q = QP * (Math.cos(c) * Math.sin(B1) + Y * Math.sin(c) * Math.cos(B1) / r); let p = Math.asin(q / 2); for (let i = 0; i < 6; i++) { const s = Math.sin(p), e = 1 - E2 * s * s; p += e * e / (2 * Math.cos(p)) * (q / (1 - E2) - s / e + Math.log((1 - E1 * s) / (1 + E1 * s)) / (2 * E1)); } return [(LON0 + Math.atan2(X * Math.sin(c), r * Math.cos(B1) * Math.cos(c) - Y * Math.sin(B1) * Math.sin(c))) / D, p / D]; }
export function texClass(sa, cl) { const si = 100 - sa - cl; if (si + 1.5 * cl < 15) return 1; if (si + 2 * cl < 30) return 2; if (cl >= 40) return sa > 45 ? 10 : si >= 40 ? 11 : 12; if (cl >= 35 && sa > 45) return 10; if (cl >= 27) return sa <= 20 ? 9 : sa <= 45 ? 8 : 7; if (cl >= 20 && si < 28 && sa > 45) return 7; if ((cl >= 7 && cl < 20 && sa > 52) || (cl < 7 && si < 50)) return 3; if (si >= 80 && cl < 12) return 6; if (si >= 50) return 5; return 4; }

export class DS { // 一个研究区
  constructor(meta, parent) { Object.assign(this, meta); this.n = this.w * this.h; this.parent = parent; this.c = {}; this.p = {}; this.km2 = this.res * this.res / 1e6; }
  static async open(name, parent) { ENC ||= await json('enc.json'); const d = new DS(await json(name + '/meta.json'), parent); const L = k => bin(`${name}/${k}`);
    const [elev, mask, county, mu, tab] = await Promise.all([bin(name + '/elev', Uint16Array), L('mask'), L('county'), bin(name + '/mu', Uint16Array), json(name + '/mu.json')]);
    Object.assign(d, { mask, county, mu, tab }); d.elevRaw = elev; d.elevM = new Float32Array(d.n); for (let i = 0; i < d.n; i++) d.elevM[i] = elev[i] / 10 - 100;
    if (name === 'state') { d.counties = await json('state/counties.json'); d.prof = {}; } else { d.counties = parent.counties; d.prof = parent.prof; } d.root = parent || d; return d; }
  dec(k) { const m = { ph: 'phh2o', texture: 0 }[k] ?? k, e = ENC[m]; if (e) return b => e[0] + (b - 1) * e[1]; if (k === 'elev') return b => (b - 1) * 20; if (k === 'erosion') return b => ((b - 1) / 254) ** 2 * 120; return b => (b - 1) / 2.5; }
  enc(k) { return ENC[{ ph: 'phh2o' }[k] ?? k]; }
  async profile(p) { return (this.prof[p] ||= bin('profile/' + p)); }
  px(lon, lat) { const [x, y] = fwd(lon, lat); return [(x - this.x0) / this.res, (this.y1 - y) / this.res]; }
  ll(px, py) { return inv(this.x0 + px * this.res, this.y1 - py * this.res); }
  has(px, py) { return px >= 0 && py >= 0 && px < this.w && py < this.h; }
  resample(src, sw, sh, sx0, sy1, sr) { const o = new Uint8Array(this.n), { w, h, res } = this; // 双线性，忽略无数据
    for (let y = 0; y < h; y++) { const v = (sy1 - (this.y1 - (y + .5) * res)) / sr - .5, y0 = Math.max(0, Math.min(sh - 2, Math.floor(v))), fy = Math.max(0, Math.min(1, v - y0));
      for (let x = 0; x < w; x++) { const u = (this.x0 + (x + .5) * res - sx0) / sr - .5, x0 = Math.max(0, Math.min(sw - 2, Math.floor(u))), fx = Math.max(0, Math.min(1, u - x0)), j = y0 * sw + x0, a = src[j], b = src[j + 1], c = src[j + sw], d = src[j + sw + 1];
        const wa = a ? (1 - fx) * (1 - fy) : 0, wb = b ? fx * (1 - fy) : 0, wc = c ? (1 - fx) * fy : 0, wd = d ? fx * fy : 0, s = wa + wb + wc + wd; o[y * w + x] = s > .01 ? (a * wa + b * wb + c * wc + d * wd) / s + .5 : 0; } } return o; }
  get(k) { return (this.p[k] ||= this.#make(k)); } // Promise<Uint8Array>
  async #make(k) {
    const own = ['slope', 'ls', 'soc', 'aws', 'nccpi'], M = { order: 1, drain: 3, hyd: 4, lcc: 5 }, cl = ['precip', 'tmean', 'tmin', 'gdd'], S = this.root;
    if (own.includes(k) || /^lc\d/.test(k)) return bin(`${this.name}/${k}`);
    if (M[k]) { const l = Uint8Array.from(this.tab, t => t ? t[M[k]] : 0), o = new Uint8Array(this.n); for (let i = 0; i < this.n; i++) o[i] = l[this.mu[i]]; return o; }
    if (cl.includes(k)) { /* 样板区可能越过州界，用未裁剪的原始气候栅格 */ const a = await bin('state/' + k); if (this !== S) return this.resample(a, S.w, S.h, S.x0, S.y1, S.res); return this.clip(a); }
    if (k === 'elev') { const o = new Uint8Array(this.n); for (let i = 0; i < this.n; i++) o[i] = this.mask[i] ? Math.max(1, Math.min(255, this.elevM[i] / 20 + 1)) : 0; return o; }
    const pf = async (p, d = 0) => { const a = await this.profile(p), m = 1248 * 832; return this.clip(this.resample(a.subarray(d * m, d * m + m), 1248, 832, -312000, 213000, 500)); };
    if (k === 'ph') return pf('phh2o'); if (['clay', 'sand', 'cec', 'bdod'].includes(k)) return pf(k); if (k === 'socp') return pf('soc');
    if (k === 'texture') { const [s, c] = await Promise.all([this.get('sand'), this.get('clay')]), o = new Uint8Array(this.n); for (let i = 0; i < this.n; i++) if (s[i] && c[i]) o[i] = texClass((s[i] - 1) * .4, (c[i] - 1) * .4); return o; }
    throw Error('未知图层 ' + k); }
  clip(a) { for (let i = 0; i < this.n; i++) if (!this.mask[i]) a[i] = 0; return a; }
  lut(k, only) { const L = LAYERS[k]; if (L.cat) return lutCat(L.cat, only); if (k === 'erosion') return lutRamp('fire', 0, this.name === 'state' ? 40 : 100, this.dec(k), .6); let { lo, hi } = L; if (this.name !== 'state' && k === 'elev') { lo = this.elev[0]; hi = this.elev[1]; } return lutRamp(L.ramp, lo, hi, this.dec(k)); }
  async point(lon, lat, year) { const [px, py] = this.px(lon, lat), x = px | 0, y = py | 0; if (!this.has(px, py) || !this.mask[y * this.w + x]) return null; const i = y * this.w + x, t = this.tab[this.mu[i]], v = {};
    for (const k of ['ph', 'soc', 'aws', 'cec', 'clay', 'slope', 'precip', 'tmean', 'gdd', 'nccpi']) { const b = (await this.get(k))[i]; v[k] = b ? +this.dec(k)(b).toFixed(2) : null; }
    const sx = Math.max(0, Math.min(1247, Math.floor((this.x0 + px * this.res + 312000) / 500))), sy = Math.max(0, Math.min(831, Math.floor((213000 - (this.y1 - py * this.res)) / 500))), prof = [];
    const P = {}; for (const p of ['phh2o', 'clay', 'sand', 'soc', 'cec', 'bdod', 'nitrogen']) P[p] = await this.profile(p);
    for (let d = 0; d < 6; d++) { const o = { top: DEPTH[d][0], bot: DEPTH[d][1] }; for (const p in P) { const b = P[p][d * 1248 * 832 + sy * 1248 + sx], e = ENC[p === 'soc' ? 'socp' : p]; o[p] = b ? +(e[0] + (b - 1) * e[1]).toFixed(2) : null; } if (o.sand != null && o.clay != null) o.tex = texClass(o.sand, o.clay); prof.push(o); }
    const lc = (await this.get('lc' + year))[i], cid = this.county[i], c = this.counties[cid - 1];
    return { lon, lat, px, py, i, elev: Math.round(this.elevM[i]), county: c ? CN[c.name] + '县' : '州外', cid, unit: t?.[0] || '无制图单元', order: t?.[1] || 0, sub: t?.[2] || '', drain: t?.[3] || 0, hyd: t?.[4] || 0, lcc: t?.[5] || 0, comps: t?.[6] || [], rock: t?.[7], wt: t?.[8], flood: t?.[9], lc, prof, ...v }; }
}
export function colorize(a, lut, out) { const o = out || new Uint8Array(a.length * 4), L = new Uint32Array(lut.buffer), O = new Uint32Array(o.buffer); for (let i = 0; i < a.length; i++) O[i] = L[a[i]]; return o; }
