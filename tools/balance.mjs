import * as S from '../public/sim.js';
const T=Object.keys(S.TYPES),N=+process.argv[2]||600;const W={},c={},pt={};let dur=[],hits=0,crit=0,tot=0,surge=0;
for(const a of T)for(const b of T){let w=0,m=0;for(let i=0;i<N;i++){const R=S.mulberry(i*7919+T.indexOf(a)*31+T.indexOf(b));const sw=i&1;const e=[{type:sw?b:a,launch:S.cpuLaunch(R)},{type:sw?a:b,launch:S.cpuLaunch(R)}];const F=S.runFight(e,i*104729+3);if(!F.over)console.log('stuck');const aw=(F.winner===0)!==!!sw;w+=aw;tot++;dur.push(F.t);c[F.cause]=(c[F.cause]||0)+1;hits+=F.events.filter(e=>e.k==='hit').length;}
 (W[a]??={})[b]=(w/N*100).toFixed(0)}
console.table(W);dur.sort((x,y)=>x-y);console.log('duur p10/50/90',dur[tot*.1|0].toFixed(1),dur[tot*.5|0].toFixed(1),dur[tot*.9|0].toFixed(1),'klappen',(hits/tot).toFixed(1),Object.fromEntries(Object.entries(c).map(([k,v])=>[k,(v/tot*100).toFixed(0)+'%'])));
for(const a of T){let s=0;for(const b of T)if(a!==b)s+=+W[a][b];console.log(a,(s/3).toFixed(0)+'% gem.')}
let w=0;for(let i=0;i<2000;i++){const R=S.mulberry(i+5),t=T[i%4];const g={power:.95,straight:.95,tilt:R(),pos:R()*2-1},b={power:.55,straight:.6,tilt:R(),pos:R()*2-1};const sw=i&8;const F=S.runFight(sw?[{type:t,launch:b},{type:t,launch:g}]:[{type:t,launch:g},{type:t,launch:b}],i*31);w+=(F.winner===0)!==!!sw}console.log('goede launch wint',(w/20).toFixed(0)+'%');
