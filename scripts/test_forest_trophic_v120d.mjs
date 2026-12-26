import assert from 'node:assert/strict';
import fs from 'node:fs';
import {forest13B,dryRations,allocateForestPlants,mixPrey,idealPrey} from './lib/forest_trophic_v120d.mjs';
import {runForest,sum} from './lib/forest_ecology_v119z.mjs';
const k=JSON.parse(fs.readFileSync(new URL('../research/reconciliation/v119k_species_forest.json',import.meta.url)));
const close=(a,b)=>assert(Math.abs(a-b)<1e-6*Math.max(1,a,b),[a,b]);
const req=dryRations([100,100,100,100,100,1,1],0);
close(req[0],154.7);close(req[5],.75*4.184/10*91);
const p=allocateForestPlants(req,[100],1000,0);
assert(p.delivered.every((v,i)=>v<=p.capacity[i]+1e-8));
close(sum(p.fed),sum(p.delivered));assert(p.feedFactors.every(v=>v>=0&&v<=1));
const cfg={seed:119,steps:1,breadth:0,blocked:0,window:30,shareFactor:1,retentionCap:1.1,shockYears:[],carrionFraction:.35,carrionRadius:1,separatePreyClasses:true,strictReplacement:true,trophic:{...forest13B,rodentCapturePerMemberNight:1}};
const groups=[{id:'hunt',n:2,diet:{animal:5000,forage:0,crop:0}},{id:'mold',n:1,mold:true,homeKey:'lair',diet:{animal:100000,forage:0,crop:0}}];
const run=forageYield=>runForest({id:'fixture',area:400,groups,k:mixPrey(k,1,.65),cfg,forageYield});
const a=run(300000),b=run(0);
for(const r of [a,b])for(const q of r.result.years.flatMap(y=>y.quarters)){
 const classes=q.classFedKg;
 close(sum(classes.flat()),q.harvestKg);assert(classes[1].every((v,i)=>v<=groups[i].n*.016*91+1e-6));
 for(let i=0;i<2;i++)assert(sum(classes[i])<=q.classQuotaKg[i]+1e-6);
 close(sum(q.biology.prey.map(x=>x.actualEdibleKg)),q.harvestKg);
 close(sum(q.biology.plants.lanes.delivered),sum(q.biology.plants.supportFed)+sum(q.biology.plants.forageFed));
}
assert(b.result.years.every(y=>y.quarters.every(q=>q.biology.plants.feedFactor===0&&sum(q.classFedKg[0])===0)));
assert.deepEqual(a,run(300000));assert(idealPrey(k).length===7);
console.log('PASS V120d fixture: class-specific renewable quotas, per-member nightly small-prey cap, mutually exclusive mast/browse, conservation, starvation and repeatability');
// Single shared natural-death pot: optional no-credit-until-local carcass
// hypothesis for gibberlings. No rodent carcass bypass of the capture cap.
const scavengers=[{id:'gib',profile:'V6A001',n:40,diet:{animal:1e7,forage:0,crop:0}}];
const scav=runForest({id:'gibberling_forest',area:400,groups:scavengers,k,cfg:{...cfg,gibCarrionFraction:.1},forageYield:300000});
assert(scav.result.years.some(y=>y.quarters.some(q=>sum(q.biology.carrionFedKg)>0)));
for(const q of scav.result.years.flatMap(y=>y.quarters)){
 const b=q.biology;assert(b.naturalCarrionRawKg[5]===0&&b.naturalCarrionRawKg[6]===0);
 assert(sum(b.naturalCarrionRawKg)<=.1*sum(b.prey.slice(0,5).map(v=>v.naturalMortalityKg))+1e-7);
 close(sum(b.carrionFedKg),.65*sum(b.naturalCarrionRawKg));
}
console.log('PASS V120d optional gibberling local natural ungulate carrion, protected mortality and no rodent bypass');
