// Multi-lane candidate extension of GE-RESOURCE-1. The historical one-lane
// global checker remains unchanged (R4 has raw, seed, processed food and hay).
import assert from 'node:assert/strict';
import {validateResourceLedger} from './resource_ledger.mjs';
import {validateOwnership} from './global_resource_v120b.mjs';
const close=(a,b)=>assert(Math.abs(a-b)<=1e-5+1e-8*Math.max(Math.abs(a),Math.abs(b)),a+' != '+b);
export function validateIntegratedCandidate(l,baseline){
 const {claims,workers,byHab}=validateOwnership(l.ownership);
 const ac=new Map(l.accounts.map(a=>[a.id,a])),lots=new Set(),parcelLots=new Set(),workAccounts=new Set(),base=new Map(baseline.populations.filter(p=>p.census_interval).map(p=>[p.id,p])),pop=new Map(l.populations.map(p=>[p.id,p]));
 for(const [id,p] of base){const x=pop.get(id);assert(x&&x.quantity===p.quantity&&x.habitat_id===p.habitat_id,'mandatory allocation changed '+id);assert.deepEqual(x.census_interval,p.census_interval);}
 for(const p of pop.values())if(p.census_interval)assert(base.has(p.id),'new mandatory identity '+p.id);
 for(const f of l.ownership.faces){const c=l.ownership.claims.filter(c=>c.face_id===f.id);close(c.reduce((n,x)=>n+x.end-x.start,0),f.area_km2);}
 for(const h of l.habitats)if(h.area_km2!==null)close((byHab.get(h.id)??[]).filter(c=>c.owner!=='H:reserved').reduce((n,c)=>n+c.end-c.start,0),h.area_km2);
 for(const a of ac.values()){
  assert(Array.isArray(a.parcel_ids));const allowed=a.parcel_ids.map(id=>claims.get(id));assert(allowed.every(c=>c&&c.owner===a.scope&&c.habitat_id===a.habitat_id&&c.purpose!=='reserved'),'invalid producer parcel '+a.id);
  const w=a.worker_claim_id&&workers.get(a.worker_claim_id);
  if(w){assert(w.owner===a.scope&&w.pool_id===a.population_id&&a.resource_id==='RES:ag_worker_day'&&!workAccounts.has(w.id),'duplicate worker credit');workAccounts.add(w.id);}
  assert(['main','raw','seed','food','fresh','hay','worker'].includes(a.lane));
  if(['raw','seed','food'].includes(a.lane))assert(a.resource_id.startsWith('RES:V120l_crop:'));
  if(['fresh','hay'].includes(a.lane))assert(a.resource_id==='RES:forage_dry');
  if(a.lane==='worker')assert(w);
  const channel=w?'worker|'+w.id:a.parcel_ids.length?a.parcel_ids.slice().sort().join('+')+'|'+a.resource_id:null;
  assert.equal(a.production_channel,channel);
  assert.equal(a.physical_lot,(channel??'|'+a.resource_id)+'|'+a.lane);assert.equal(a.stock_key,a.physical_lot);
  assert(!lots.has(a.physical_lot),'duplicate physical lot');lots.add(a.physical_lot);for(const id of a.parcel_ids){const key=id+'|'+a.resource_id+'|'+a.lane;assert(!parcelLots.has(key),'overlapping physical lot');parcelLots.add(key);}
 }
 const events=new Set(),opening=new Map(l.periods[0].stocks.map(s=>[s.id,s.opening]));
 for(const p of l.periods){
  const production=new Set(),parcelProduction=new Set();
  for(const s of p.stocks){
   const a=ac.get(s.id);assert(a);if(p.ordinal%4===3)close(opening.get(s.id),s.closing);if(s.opening>0||s.production>0)assert(a.production_channel,'unowned stock');
   if(s.production>0){assert(!['seed','food','hay'].includes(a.lane),'storage lane cannot independently produce');
    assert(!production.has(a.production_channel),'duplicate harvest event');production.add(a.production_channel);for(const id of a.parcel_ids){const key=id+'|'+a.resource_id;assert(!parcelProduction.has(key),'duplicate parcel harvest');parcelProduction.add(key);}
    const e=p.id+'|'+a.production_channel;assert.equal(s.production_ref,e);assert(!events.has(e));events.add(e);
    if(a.worker_claim_id)assert(s.production<=workers.get(a.worker_claim_id).quarter_max[p.ordinal%4]+1e-6,'labour budget exceeded');
   }
  }
  for(const d of p.demands)if(d.scope==='H:held'||d.scope==='H:reference_support_held')assert.equal(d.satisfied,0,'unverified baseline credit');
 }
 // Conservation is the shared implementation, not a new arithmetic model.
 const stats=validateResourceLedger(l);
 return {mandatory_identity_rows:base.size,mandatory_pools:new Set([...base.values()].map(p=>p.census_interval.pool_id)).size,physical_lots:lots.size,worker_claims:workers.size,production_events:events.size,area_claims:claims.size,resource_validation:stats};
}
