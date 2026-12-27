// 治理优化（纯计算，可单独测试）：多选一背包，沿各单元的成本—效益凸包按边际效益从高到低投入
export const OPT = ['red', 'no', 'grass'], PRICE0 = { red: 29, no: 52, grass: 196 }; // 美元/公顷·年
// 将网格聚成 k×k 管理单元；loss[o] 为各做法下逐格流失（吨）
export function units(crop, loss, n, k, cellHa, minHa = 1) { const m = Math.ceil(n / k), U = []; for (let v = 0; v < m; v++) for (let u = 0; u < m; u++) { const q = { u, v, id: v * m + u, ha: 0, base: 0, l: {} }, os = Object.keys(loss).filter(o => o !== 'conv'); os.forEach(o => (q.l[o] = 0)); for (let y = v * k; y < Math.min(n, (v + 1) * k); y++) for (let x = u * k; x < Math.min(n, (u + 1) * k); x++) { const i = y * n + x; if (!crop[i]) continue; q.ha += cellHa; q.base += loss.conv[i]; for (const o of os) q.l[o] += loss[o][i]; } if (q.ha >= minHa) U.push(q); } return U; }
export function steps(U, price) { const S = []; U.forEach((q, i) => { let p = Object.keys(q.l).map(o => ({ o, c: q.ha * price[o], b: q.base - q.l[o] })).filter(x => x.b > 1e-9).sort((a, b) => a.c - b.c || b.b - a.b); const h = [{ o: null, c: 0, b: 0 }]; for (const x of p) { if (x.b <= h.at(-1).b) continue; while (h.length > 1) { const a = h.at(-2), b = h.at(-1); if ((b.b - a.b) * (x.c - b.c) <= (x.b - b.b) * (b.c - a.c)) h.pop(); else break; } h.push(x); } for (let j = 1; j < h.length; j++) { const dc = h[j].c - h[j - 1].c, db = h[j].b - h[j - 1].b; S.push({ i, j, o: h[j].o, dc, db, r: dc > 0 ? db / dc : Infinity }); } }); return S.sort((a, b) => b.r - a.r || a.i - b.i || a.j - b.j); }
export function solveGreedy(U, price, budget, S = steps(U, price)) { const pick = new Array(U.length).fill(null), at = new Uint8Array(U.length), order = [], seen = new Set(); let cost = 0, gain = 0, bound = null, open = true; for (const s of S) { if (at[s.i] !== s.j - 1) continue; if (cost + s.dc <= budget + 1e-6) { cost += s.dc; gain += s.db; pick[s.i] = s.o; at[s.i] = s.j; if (!seen.has(s.i)) { seen.add(s.i); order.push(s.i); } } else if (open) { bound = gain + s.db * (budget - cost) / s.dc; open = false; } } return { pick, order, cost, gain, bound: bound ?? gain }; }
// AGENTRA: discrete multiple-choice knapsack with auditable bounds and a feasible incumbent.
export function solve(U, price, budget, S) {
  if (!Number.isFinite(budget) || budget < 0) throw Error('预算必须为非负有限数');
  const options = U.map(u => {
    if (!Number.isFinite(u.ha) || u.ha <= 0 || !Number.isFinite(u.base) || u.base < 0) throw Error('管理单元数据无效');
    return [{o:null,c:0,g:0}, ...Object.keys(u.l).map(o => {
      const c=u.ha*price[o], g=u.base-u.l[o];
      if (!Number.isFinite(c)||c<=0||!Number.isFinite(g)||u.l[o]<0) throw Error('管理单元成本或泥沙数据无效');
      return {o,c,g};
    }).filter(x=>x.g>0)];
  });
  const raw=solveGreedy(U,price,budget,S||steps(U,price));
  const calc=(pick)=>{let cost=0,gain=0;const order=[];
    pick.forEach((o,i)=>{const x=options[i].find(x=>x.o===o);if(!x)throw Error('非法治理措施');cost+=x.c;gain+=x.g;if(o)order.push(i);});
    order.sort((i,j)=> (U[j].base-U[j].l[pick[j]])-(U[i].base-U[i].l[pick[i]])||i-j);
    return {pick,order,cost,gain};};
  let best=calc(raw.pick);
  if(best.cost>budget)best=calc(new Array(U.length).fill(null));
  const baselineGain=best.gain;
  let method='bounded-hybrid';
  if(U.length<=9){
    method='exact-enumeration';const current=new Array(U.length).fill(null);
    function visit(i,c,g){
      if(c>budget)return;
      if(i===U.length){if(g>best.gain||(g===best.gain&&c<best.cost))best=calc([...current]);return;}
      for(const x of options[i]){current[i]=x.o;visit(i+1,c+x.c,g+x.g);}
    }
    visit(0,0,0);
  }else{
    // Keep legacy incumbent; also test every single affordable action, including points
    // beneath the concave envelope (the envelope is only a relaxation).
    let single=null;
    options.forEach((opts,i)=>opts.forEach(x=>{if(x.c<=budget&&x.g>best.gain&&(!single||x.g>single.x.g))single={i,x};}));
    if(single){const p=new Array(U.length).fill(null);p[single.i]=single.x.o;best=calc(p);}
    // Locally upgrade/replace an action using remaining budget, without reducing gain.
    options.forEach((opts,i)=>{const old=opts.find(x=>x.o===best.pick[i]);let choice=old;
      for(const x of opts)if(x.g>choice.g && best.cost-old.c+x.c<=budget)choice=x;
      if(choice!==old){best.cost+=choice.c-old.c;best.gain+=choice.g-old.g;best.pick[i]=choice.o;}
    });
    const recomputed=calc(best.pick);
    best=recomputed.cost<=budget&&recomputed.gain>=baselineGain?recomputed:calc(raw.pick);
    if(best.cost>budget)best=calc(new Array(U.length).fill(null));
  }
  const bound=method==='exact-enumeration'?best.gain:Math.max(best.gain,raw.bound);
  return {...best,bound,method,baselineGain,gap:bound>0?Math.max(0,1-best.gain/bound):0};
}
// Reserve protects from a uniform cost multiplier up to the chosen percentage,
// not from uncertainty in sediment predictions or site-specific price spikes.
export function budgetAudit(U,price,budget,reservePercent=15){
  if(!Number.isFinite(reservePercent)||reservePercent<0||reservePercent>50)throw Error('成本风险比例必须在 0–50%');
  const worst=Object.fromEntries(Object.entries(price).map(([o,c])=>[o,c*(1+reservePercent/100)]));
  const nominal=solve(U,price,budget), robust=solve(U,worst,budget);
  const nominalCost=robust.pick.reduce((s,o,i)=>s+(o?U[i].ha*price[o]:0),0);
  return {budget,reservePercent,nominal,robust,nominalCost,remaining:budget-robust.cost,
    valid:robust.cost<=budget,limitations:'Uniform cost stress only; additive simulated benefit, not field validation.'};
}
export function curve(S, pts = 60) { const c = [[0, 0]]; let x = 0, y = 0; for (const s of S) { x += s.dc; y += s.db; c.push([x, y]); } const st = Math.max(1, Math.floor(c.length / pts)); return c.filter((_, i) => i % st === 0 || i === c.length - 1); }
// 对照：同样预算，随机挑地做免耕
export function random(U, price, budget, seed = 7, o = 'no') { let s = seed; const R = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, ix = U.map((_, i) => i); for (let i = ix.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [ix[i], ix[j]] = [ix[j], ix[i]]; } const pick = new Array(U.length).fill(null); let cost = 0, gain = 0; for (const i of ix) { const c = U[i].ha * price[o]; if (cost + c > budget) continue; cost += c; gain += U[i].base - U[i].l[o]; pick[i] = o; } return { pick, cost, gain }; }
