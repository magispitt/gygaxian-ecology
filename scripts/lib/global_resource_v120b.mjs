// Cross-ledger ownership extension of GE-RESOURCE-1, not a second stock solver.
import assert from 'node:assert/strict';
import {validateResourceLedger} from './resource_ledger.mjs';
export const mi2=2.589988110336;
const eps=1e-6;
const unique=(rows,field,label)=>{const m=new Map();for(const x of rows){assert(x[field]&&!m.has(x[field]),label+' duplicate '+x[field]);m.set(x[field],x);}return m;};
export function validateOwnership(g) {
 const faces=unique(g.faces,'id','face'),claims=unique(g.claims,'id','claim'),byFace=new Map(),byHab=new Map();
 for(const c of claims.values()){
  assert(c.owner&&c.habitat_id&&c.face_id&&c.purpose);
  const f=faces.get(c.face_id);assert(f,'unknown face '+c.face_id);
  assert(Number.isFinite(c.start)&&Number.isFinite(c.end)&&c.start>=0&&c.end>c.start&&c.end<=f.area_km2+eps,'invalid parcel '+c.id);
  const ar=byFace.get(f.id)||[];ar.push(c);byFace.set(f.id,ar);
  const h=byHab.get(c.habitat_id)||[];h.push(c);byHab.set(c.habitat_id,h);
 }
 for(const [f,ar] of byFace){ar.sort((a,b)=>a.start-b.start);for(let i=1;i<ar.length;i++)assert(ar[i].start>=ar[i-1].end-eps,'duplicate physical parcel credit '+f+' '+ar[i-1].id+' '+ar[i].id);}
 const workers=unique(g.workers,'id','worker claim'),byPool=new Map();
 for(const w of workers.values()){
  assert(w.owner&&w.pool_id&&Number.isInteger(w.start)&&Number.isInteger(w.end)&&w.end>w.start&&w.start>=0&&w.end<=w.pool_n,'invalid labour interval');
  const l=byPool.get(w.pool_id)||[];l.push(w);byPool.set(w.pool_id,l);
 }
 for(const [p,ar] of byPool){ar.sort((a,b)=>a.start-b.start);for(let i=1;i<ar.length;i++)assert(ar[i].start>=ar[i-1].end,'duplicate worker credit '+p);}
 return {byHab,claims,workers};
}
export function validateGlobalLedger(l){
 const {byHab,claims,workers}=validateOwnership(l.ownership);
 const accounts=unique(l.accounts,'id','account'),pop=unique(l.populations,'id','population'),resources=unique(l.resources,'id','resource'),habitats=unique(l.habitats,'id','habitat');
 const lots=new Set(),events=new Set(),producing=new Set(),ownedWorkerClaims=new Set();
 for(const a of accounts.values()){
  assert(a.physical_lot&&a.owner&&Array.isArray(a.parcel_ids),'account ownership metadata missing');
  assert(['main','seed'].includes(a.lot_lane),'unknown lot lane');
  assert(a.lot_lane!=='seed'||a.resource_id==='RES:crop_dry'&&!a.production_channel,'seed lot cannot independently produce');
  assert.equal(a.physical_lot,[a.habitat_id,a.resource_id,a.lot_lane].join('|'),'noncanonical global stock lot');
  assert.equal(a.stock_key,a.physical_lot);
  assert(!lots.has(a.physical_lot),'duplicate global stock lot '+a.physical_lot);lots.add(a.physical_lot);
  for(const id of a.parcel_ids){const c=claims.get(id);assert(c&&c.owner===a.owner&&c.habitat_id===a.habitat_id,'account not owned in claimed parcel');}
  if(a.worker_claim_ids){assert(resources.get(a.resource_id).unit==='worker_day');for(const id of a.worker_claim_ids){assert(workers.get(id)?.owner===a.owner&&!ownedWorkerClaims.has(id),'worker service double credit');ownedWorkerClaims.add(id);}}
  const expected=a.worker_claim_ids?.length?'worker-intervals:'+a.worker_claim_ids.join('+'):a.parcel_ids.length&&a.lot_lane!=='seed'?a.parcel_ids.slice().sort().join('+')+'|'+a.resource_id:null;
  assert.equal(a.production_channel,expected,'noncanonical or duplicate harvest channel');
 }
 for(const h of habitats.values()){
  const c=byHab.get(h.id)||[];if(h.area_km2!==null){assert(c.length,'finite habitat needs canonical physical parcel '+h.id);assert(Math.abs(c.reduce((n,x)=>n+x.end-x.start,0)-h.area_km2)<=eps,'habitat area mismatch '+h.id);}
 }
 for(const p of l.periods){
  for(const s of p.stocks){const a=accounts.get(s.id);assert(a,'unknown stock');
   if((p.ordinal===0&&s.opening>0)||s.production>0)assert(a.parcel_ids.length>0||a.worker_claim_ids?.length,'positive stock without owner footprint or worker claim '+a.id);
   if(s.production>0){
    assert(a.production_channel,'positive production has no physical channel '+a.id);
    assert(a.worker_claim_ids?.length||a.parcel_ids.every(id=>claims.get(id).purpose!=='reserved'),'reserve production prohibited');
    // Claims distinguish exclusive subparcels; channel is physical process, never local account ID.
    const key=p.id+'|'+a.production_channel;
    assert(!events.has(key),'duplicate physical production event '+key);events.add(key);producing.add(a.id);
    assert.equal(s.production_ref,key,'production event not canonical');
   }
  }
 }
 // Mandatory group partitions may divide a parent interval; no overlap even across ledgers.
 const intervals=new Map();
 for(const x of pop.values()){
  if(!x.census_interval)continue;
  const {pool_id,start,n,pool_n}=x.census_interval;assert(Number.isInteger(start)&&Number.isInteger(n)&&n>0&&start>=0&&start+n<=pool_n,'invalid census interval');
  assert.equal(x.quantity,n);const ar=intervals.get(pool_id)||[];ar.push({start,end:start+n,id:x.id,pool_n});intervals.set(pool_id,ar);
 }
 for(const [id,ar] of intervals){ar.sort((a,b)=>a.start-b.start);let end=0;for(const x of ar){assert.equal(x.start,end,'missing/duplicate population interval '+id);end=x.end;}assert.equal(end,ar[0].pool_n,'incomplete pool '+id);}
 const local=validateResourceLedger(l);
 return {...local,physical_claims:claims.size,physical_lots:lots.size,production_events:events.size,producing_accounts:producing.size,mandatory_pools:intervals.size,worker_claims:workers.size};
}
