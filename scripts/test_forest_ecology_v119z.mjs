import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runForest,allocateShared,sum} from './lib/forest_ecology_v119z.mjs';
const k=JSON.parse(readFileSync(new URL('../research/reconciliation/v119k_species_forest.json',import.meta.url)));
assert.deepEqual(allocateShared([4,6],5),[2,3]);assert.deepEqual(allocateShared([4,6],12),[4,6]);
const c={seed:19,steps:2,breadth:1,blocked:0,window:30,shareFactor:1,retentionCap:1.1,shockYears:[],carrionFraction:.35,carrionRadius:1};
const g=(id,n,animal,mold=false)=>({id,n,mold,homeKey:mold?'lair':null,diet:{animal,forage:0,crop:0}});
const run=(groups,cfg=c,forageYield=15000)=>runForest({id:'fixture',area:400,groups,k,cfg,forageYield});
const low=run([g('first',1,100),g('second',1,100)]),high=run([g('first',1,1000000,true),g('second',1,1000000)]);
for(const q of high.result.years.flatMap(y=>y.quarters)){
 assert(q.harvestKg<=q.supplyKg+1e-6);
 assert(sum(q.biology.carrionFedKg)>0||sum(q.biology.naturalCarrionRawKg)===0);
 assert.equal(q.biology.carrionFedKg[1],0);
 assert(sum(q.biology.naturalCarrionRawKg)<=sum(q.biology.prey.map(p=>p.naturalMortalityKg)));
 assert(q.groupFedKg.every(x=>x<250000));
}
const starved=run([g('first',1,100)],c,0);
assert(starved.result.years.every(y=>y.quarters.every(q=>q.biology.plants.feedFactor===0&&q.biology.recruitmentFactor===0)));
const nocarrion=run([g('first',1,1000000,true),g('second',1,1000000)],{...c,carrionFraction:0});
assert(nocarrion.result.years.every(y=>y.quarters.every(q=>sum(q.biology.carrionFedKg)===0)));
assert(low.result.years[1].fedFraction>.9);
assert.deepEqual(low,run([g('first',1,100),g('second',1,100)]));
console.log('PASS forest fixture: shared demand, one quota, mold-only natural carrion, no double mortality, forage feedback, no-carrion case, deterministic replay');
