import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {run} from './compile_agriculture_candidate_v120l.mjs';
import {R} from './lib/agriculture_v120a.mjs';
const f='research/reconciliation/',read=n=>JSON.parse(n.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(f+n)):fs.readFileSync(f+n));
const d=read('v121n_geographic_detail.json.gz'),p=read('v121l_geographic_detail.json.gz');
const near=(a,b)=>assert(Math.abs(a-b)<Math.max(1e-5,Math.abs(a)*1e-9));
const seen=new Set(),days=[91,91,91,92];
function replay(x){
 const out=[];
 for(let t=0;t<8;t++){
  const q=t%4,r=x.quarters[q];
  near(r.gross_kg-r.loss_kg,r.delivered_kg);near(r.delivered_kg,x.delivered_kg_q[q]);
  assert(r.voyages*10000+1e-6>=r.gross_kg);
  assert.equal(r.ship_days,r.voyages*r.round_trip_days);
  assert.equal(r.time_pass,r.voyages===0||r.round_trip_days<=Math.floor(days[q]*.8));
  out.push({period:'Y'+Math.floor(t/4)+'Q'+(q+1),gross_kg:r.gross_kg,loss_kg:r.loss_kg,delivered_bound_kg:r.delivered_kg,ship_days:r.ship_days,crew_days:r.crew_days,seasonal_round_trip_pass:r.time_pass,certified:false});
 }
 return out;
}
for(const row of d.access_checks){assert(!seen.has(row.id));seen.add(row.id);near(row.required,row.base_satisfied_kg+row.base_unmet_kg);assert(!row.physical_access_pass)}
assert.equal(seen.size,2318);
assert.deepEqual(d.habitat_checks.map(x=>x.id).sort(),p.relocated_gateway_pools.map(x=>x.id).sort());
assert.equal(d.specialized_alternative_adopted,false);
const routes=d.routes.filter(x=>x.legs).map(x=>({id:x.id,periods:replay(x)}));
const bad=structuredClone(d.routes[0]);bad.quarters[0].gross_kg+=100;
assert.throws(()=>replay(bad)); // extra resource credit rejected
assert.throws(()=>{const x=d.access_checks[0];assert(!seen.has(x.id))});
const T=read('v120t_resource_closure_ledger.json.gz'),path=f+'v121n_geographic_detail.json.gz',localResults=[];
function farm(id,z){
 assert(z.result.success);
 const c=z.cohort,hab='R32:local:'+id,parent={resources:T.resources,populations:[],periods:Array.from({length:8},()=>({demands:[]}))},cs=new Map(),ids=[];
 for(const [stage,n] of [['adult',c.adults],['child',c.children],['external',1]]){
  const i='SUPPORT:'+id+':'+stage;ids.push(i);cs.set(i,{id:i,n,taxon:stage==='external'?'R32:service_sink':'GROUP:HUMAN',stage:stage==='child'?'juvenile':'adult'});
  parent.populations.push({id:i,quantity:n,habitat_id:hab,role:stage==='external'?'abstract_external_service_sink_not_stock':'conditional_additional_support',original_unit:'individual'});
  for(let q=0;q<4;q++){
   const entries=stage==='external'?[[R.crop,z.demand[q].other_crop??0],[R.managed,z.demand[q].other_meat??0],[R.forage,z.demand[q].other_forage??0],['RES:potable_water',z.demand[q].other_water??0]]:[[R.crop,z.support_demand[q][stage+'_crop']+(stage==='adult'?(z.demand[q].human_crop-z.support_demand[q].adult_crop-z.support_demand[q].child_crop):0)],[R.managed,z.support_demand[q][stage+'_meat']],['RES:potable_water',z.support_demand[q][stage+'_water']]];
   for(const [resource_id,required] of entries)if(required>0)parent.periods[4+q].demands.push({id:i+':'+q+':'+resource_id,population_id:i,habitat_id:hab,resource_id,required});
  }
 }
 const providers=[{pool:ids[0],start:0,workers:c.workers,role:'general',days:c.replay_days,habitat:hab}];
 const ext={supportIds:ids,census:cs,adultId:ids[0],cohort:c,planPath:path,externalForage:true,massDietIds:[ids[2]],extraServiceDays:z.service_days.map(n=>n+z.own_conditional_days_q)};
 const a=run('R32_'+id,z,z.result,hab,providers,parent,false,ext);
 assert(a.quarters.every(q=>q.scope_unmet===0));assert.equal(a.quarters.length,8);
 localResults.push({id,quarters:8,scope_unmet:0,stage_and_resource_replay:true,physical_access:false});console.log('PASS eight quarters',id);
}

for(const a of d.local_replacement_alternatives){assert(a.placement&&a.model.result.success&&!a.adopted);farm(a.route_id,a.model)}
const result={local_replacement_replays:localResults,version:'V121n',route_replays:routes,accounting_pass:true,physical_pass:false,negative_fixtures:2,scope:'two annual freight capacity screens; not actual renewable delivery; failed seasonal and capital constraints retained'};
fs.writeFileSync(f+'v121n_geographic_replay.json',JSON.stringify(result,null,2)+'\n');
console.log('R32 independent Node replay PASS (accounting only): eight seasonal screens, two negative fixtures, physical accommodation remains held');
