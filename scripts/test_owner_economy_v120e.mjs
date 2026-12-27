import assert from 'node:assert/strict';
import {pairedBound,pairedCertificates,runOwner,analytical,scenarios} from './lib/owner_economy_v120e.mjs';
const p=[
 ['OWNER/human/juveniles',144,'juvenile','stipulated_human_region'],
 ['OWNER/human/adult_females',10,'adult_female','stipulated_human_region'],
 ['OWNER/human/adult_males_other',9,'adult_male','stipulated_human_region'],
 ['OWNER/human/city_captives',1,'adult_male','mountain'],
 ['OWNER/illithid/adult',2,'adult','mountain'],
 ['OWNER/illithid/elderbrain',1,'composite_deceased_brains','mountain'],
 ['OWNER/grimlock/adult_male',3,'adult_male','cold_land'],
 ['OWNER/grimlock/adult_female',3,'adult_female','cold_land'],
 ['OWNER/grimlock/juvenile',3,'juvenile','cold_land'],
].map(([id,n,stage,region])=>({id,n,stage,region,site:null,role:'synthetic',stock_class:id.endsWith('elderbrain')?'composite_entity':'living_individual'}));
const config={...scenarios[0],waterCatchmentKm2:.1},sources=[{id:'MODEL',ref:'synthetic fixture',evidence:'fixture'},{id:'CENSUS',ref:'synthetic fixture',evidence:'fixture'}];
const b=analytical(p,config,20,10);assert(b.workers.every(x=>!x.pool.includes('juvenile')&&!x.pool.includes('captives')));assert(b.nWorkers<=19);
const x=runOwner(p,config,20,10,'fixture',sources),y=runOwner(p,config,20,10,'fixture',sources);assert.deepEqual(x,y);
for(const d of x.ledger.diagnostics){assert(d.workConsumed<=d.workerDays+1e-6);assert(d.rawTreated<=d.rawWater);assert(d.forageProduced<=d.forageAccessible+1e-6);if(d.harvestRaw>0){assert(d.minFeed>=1-1e-9);assert(d.adult>=d.targetAdult-1e-6&&d.young>=d.targetYoung-1e-6);}}
for(const q of x.ledger.periods)for(const d of q.demands.filter(x=>x.population_id.includes('illithid')||x.population_id.includes('grimlock')||x.population_id.includes('captives')))assert.equal(d.satisfied,0);
assert.deepEqual(pairedBound(0,10,500),{events:0,usable:0,paired:0,brain:0,flesh:0,brainUnmet:10,fleshUnmet:500,unusedEvents:0});
const paired=pairedBound(10,4,500,40,.5);assert.equal(paired.brain,4);assert.equal(paired.flesh,160);assert.equal(paired.fleshUnmet,340);assert.equal(paired.unusedEvents,1);
assert.throws(()=>pairedBound(10,4,500,40,2));assert.throws(()=>pairedBound(-1,4,500));
const e={id:'fixture:event:1',eligible:true,mandatory:false,identityRef:'fixture:anonymous',provenance:'synthetic only',residualKg:40};
assert.deepEqual(pairedCertificates([e],2,60),{event_ids:[e.id],brain:1,flesh:40,brainUnmet:1,fleshUnmet:20,residualUnallocated:0});
assert.throws(()=>pairedCertificates([e,e],2,60),/duplicate/);
assert.throws(()=>pairedCertificates([e,{...e,id:'fixture:event:2'}],2,60),/duplicate eligible identity/);
assert.throws(()=>pairedCertificates([{...e,mandatory:true}],2,60),/mandatory/);
assert.throws(()=>pairedCertificates([{...e,eligible:false}],2,60),/unverified/);
assert.throws(()=>pairedCertificates([e],0,60),/unassigned/);
console.log('PASS V120e deterministic fixture: adult-only labour, finite water and freight, conditional renewal, no city/mandatory food credit, one paired event and bounded co-product');
