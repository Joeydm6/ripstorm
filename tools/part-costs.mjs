import * as S from '../public/sim.js';import fs from 'fs';import {Worker,isMainThread,workerData,parentPort} from 'worker_threads';
const T=Object.keys(S.TYPES);
function run(cost,seed,n){Object.assign(S.COST,cost);const R=S.mulberry(seed),rb=()=>R()<.08?S.fullSet(T[R()*4|0]):Object.fromEntries(S.SLOTS.map(s=>[s,T[R()*4|0]])),out=[];for(let i=0;i<n;i++){const a=rb(),b=rb(),F=S.runFight([{type:a,launch:S.cpuLaunch(R)},{type:b,launch:S.cpuLaunch(R)}],seed+i*13);out.push([a,b,F.winner===0?1:0])}return out}
if(!isMainThread){parentPort.postMessage(run(...workerData))}else{
const cost=Object.fromEntries(S.SLOTS.map(s=>[s,Object.fromEntries(T.map(t=>[t,0]))]));
for(let it=0;it<9;it++){const D=(await Promise.all([1,2].map(w=>new Promise(r=>new Worker(new URL(import.meta.url),{workerData:[cost,it*1e6+w*5e5,5200]}).on('message',r))))).flat();
 // logistische regressie op verschil in onderdelen
 const w=Object.fromEntries(S.SLOTS.map(s=>[s,Object.fromEntries(T.map(t=>[t,0]))]));for(let e=0;e<260;e++){const g=Object.fromEntries(S.SLOTS.map(s=>[s,Object.fromEntries(T.map(t=>[t,0]))]));for(const[a,b,y]of D){let z=0;for(const s of S.SLOTS)z+=w[s][a[s]]-w[s][b[s]];const d=y-1/(1+Math.exp(-z));for(const s of S.SLOTS){g[s][a[s]]+=d;g[s][b[s]]-=d}}for(const s of S.SLOTS)for(const t of T)w[s][t]+=g[s][t]/D.length*2.2}
 let mx=0;for(const s of S.SLOTS){const m=T.reduce((q,t)=>q+w[s][t],0)/4;for(const t of T){mx=Math.max(mx,Math.abs(w[s][t]-m));cost[s][t]+=(w[s][t]-m)*.075}}console.log(it,'grootste onderdeel-effect',mx.toFixed(2))}
const r=JSON.stringify(cost,(k,v)=>typeof v==='number'?+v.toFixed(3):v);let s=fs.readFileSync('public/sim.js','utf8');fs.writeFileSync('public/sim.js',s.replace(/export const COST = \{.*?\};/,'export const COST = '+r+';'));console.log(r)}
