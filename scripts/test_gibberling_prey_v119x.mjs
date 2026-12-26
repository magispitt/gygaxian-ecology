import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {simulate} from './v119m_spatial_forest.mjs';
import {makePreyEngine} from './lib/gibberling_prey_v119x.mjs';
const k=JSON.parse(readFileSync(new URL('../research/reconciliation/v119k_species_forest.json',import.meta.url)));
const m=JSON.parse(readFileSync(new URL('../research/reconciliation/v119m_spatial_forest.json',import.meta.url)));
const daily=m.input.demand/(79420*364);
function go(sizes,shockYears=[]){const cfg={name:'fixture',areaFactor:1,steps:2,breadth:1,window:30,blocked:0,seed:119,years:1,shock:false,shockYears};return simulate(cfg,{...m.input,areaKm2:400,demand:daily*364*sizes.reduce((a,b)=>a+b,0)},{sizes,exactArea:true,finiteGrid:true,seasonModel:makePreyEngine(k,cfg)});}
const low=go([1,2]),high=go([40,400]),stress=go([1,2],[1]);
assert.deepEqual(go([1,2]),low);
assert.equal(low.grid.areaKm2,400);
assert.ok(low.years[1].fedFraction>.99);
assert.ok(high.years[1].fedFraction<.1);
assert.ok(stress.years[1].quarters[0].biology.recruitmentFactor===.75);
assert.ok(stress.years[1].quarters[0].biology.prey[0].recruits<low.years[1].quarters[0].biology.prey[0].recruits);
assert.ok(stress.years[1].quarters[0].supplyKg<low.years[1].quarters[0].supplyKg);
for(const x of [low,high,stress])for (const y of x.years)for(const q of y.quarters){
 assert.ok(Math.abs(q.supplyKg-q.harvestKg-q.expiredOpportunityKg)<1e-6);
 assert.ok(q.biology.maximumLocalBalanceResidualKg<1e-5);
 assert.ok(Math.abs(q.biology.prey.reduce((v,p)=>v+p.actualEdibleKg,0)-q.harvestKg)<1e-6);
}
assert.ok(high.years[1].quarters[0].biology.prey.some(p=>p.closingKg<low.years[1].quarters[0].biology.prey.find(a=>a.id===p.id).closingKg));
console.log(JSON.stringify({fixture:'four finite 100 km² patches',lowFed:low.years[1].fedFraction,overloadFed:high.years[1].fedFraction,shockFed:stress.years[1].fedFraction,deterministic:true},null,2));
