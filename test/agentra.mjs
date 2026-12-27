import assert from 'node:assert/strict';
import { solve, solveGreedy, PRICE0 } from '../public/js/plan.js';
const U=[{ha:1,base:100,l:{red:60,no:20,grass:0}},{ha:2,base:100,l:{red:10,no:5,grass:1}}];
const brute=(u,p,b)=>{let best=0;function rec(i,c,g){if(c>b+1e-8)return;if(i===u.length){best=Math.max(best,g);return}rec(i+1,c,g);for(const o of Object.keys(u[i].l))rec(i+1,c+u[i].ha*p[o],g+u[i].base-u[i].l[o])}rec(0,0,0);return best};
let state=3; const R=()=>((state=state*16807%2147483647)/2147483647);
let trials=0, oldMin=1, newMin=1; 
const baseline={solve:solveGreedy};
for(let t=0;t<300;t++){const u=Array.from({length:7},()=>{const ha=1+R()*8,base=R()*400,n=base*R()*.3;return{ha,base,l:{red:base*(.3+R()*.6),no:n,grass:n*R()}}}),b=R()*1500;const expected=brute(u,PRICE0,b), result=solve(u,PRICE0,b); if(expected>0){newMin=Math.min(newMin,result.gain/expected);if(baseline)oldMin=Math.min(oldMin,baseline.solve(u,PRICE0,b).gain/expected)}assert.ok(Math.abs(result.gain-expected)<1e-6,`seed case ${t}: ${result.gain} != ${expected}`);assert.ok(result.cost<=b+1e-6);trials++}
assert.equal(solve(U,PRICE0,0).gain,0);
assert.throws(()=>solve(U,PRICE0,-1), /预算/);
assert.equal(solve(U,PRICE0,58).gain,90);
console.log(`Exact: ${trials}/300, worst ${(newMin*100).toFixed(1)}%, prior ${baseline?(oldMin*100).toFixed(1):'n/a'}%`);
