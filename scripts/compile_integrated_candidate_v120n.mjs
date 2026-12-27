// R6: replay R4's exact local solver for independently fed conditional support crews.
// Then assemble non-overlapping selected scopes, retaining all other V120h obligations.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {run} from './compile_agriculture_candidate_v120l.mjs';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
import {validateOwnership} from './lib/global_resource_v120b.mjs';
const root='research/reconciliation/',read=p=>JSON.parse(p.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(p)):fs.readFileSync(p)),
 sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),write=process.argv.includes('--write');
const W=read(root+'v119w_mandatory_census.json'),H=read(root+'v120h_global_ledger.json.gz'),M=read(root+'v120m_special_dependency_candidates.json'),
 A=read(root+'v120n_candidate_agriculture.json'),L=read(root+'v120l_agriculture_candidate.json'),F=read(root+'v120f_free_agriculture.json'),
 K=read(root+'v120k_terrestrial_candidate_ledger.json.gz'),J=read(root+'v120j_marine_candidate_ledger.json.gz');
const canon=new Map(W.parts.filter(x=>x.pools).flatMap(x=>read(x.path).pools.map(p=>[p.id,p])));
const baseline=read(F.scenarios[3].ledger),local=[];
const close=(a,b,label='')=>assert(Math.abs(a-b)<=1e-6+1e-8*Math.max(Math.abs(a),Math.abs(b)),label+': '+a+' vs '+b);
for(const z of A.local.filter(x=>x.status==='conditional_LP')){
 const hab=z.id,c=z.cohort,p=structuredClone(baseline),id=hab.replace('conditional:',''),cs=new Map(canon),supportIds=[];
 const providers=L.free_worker_intervals.filter(x=>x.habitat===hab&&x.role==='general').map(x=>({...x}));
 for(const [stage,n] of [['adult',c.adults],['child',c.children]]){
  if(!n)continue;
  const pid='SUPPORT:V120n:'+id+':'+stage;
  supportIds.push(pid);cs.set(pid,{id:pid,n,stage:stage==='child'?'juvenile':'adult',taxon:'GROUP:HUMAN'});
  p.populations.push({id:pid,quantity:n,habitat_id:hab,role:'conditional_additional_support',original_unit:'individual'});
  for(let q=0;q<4;q++)for(const [resource,key] of [['RES:crop_dry','crop'],['RES:managed_animal_edible','meat'],['RES:potable_water','water']])
   p.periods[4+q].demands.push({id:'R6:'+pid+':'+q+':'+key,population_id:pid,habitat_id:hab,resource_id:resource,required:z.support_demand[q][stage+'_'+key]});
  if(stage==='adult')providers.push({pool:pid,start:0,workers:c.workers,role:'general',days:c.replay_days,habitat:hab});
 }
 assert(providers.length);
 const replay=run('R6_'+id,z,z.result,hab,providers,p,false,{supportIds,census:cs,adultId:'SUPPORT:V120n:'+id+':adult',cohort:c,planPath:root+'v120n_candidate_agriculture.json'});
 local.push({id:'R6:'+id,ledger:replay.ledger,providers,quarters:replay.quarters,validation:replay.validation,cohort:c});
 console.log('PASS R6 local replay',hab,supportIds.length, '8 quarters');
}

const oldOwner=read(root+'v120l_ledger_owner_surface.json.gz'),oldFarm=read(root+'v120l_ledger_free_farm.json.gz');
const scopes=[{id:'R2',ledger:J},{id:'R3',ledger:K},
 {id:'R4:owner',ledger:oldOwner,providers:L.owner_worker_intervals},
 {id:'R4:farm',ledger:oldFarm,providers:L.free_worker_intervals.filter(x=>x.habitat==='conditional:free_farm')},...local];
const ag=scopes.slice(2),baselinePop=new Map(H.populations.map(p=>[p.id,p]));
const candidate={schema:'GE-RESOURCE-1',scenario_id:'V120n:R6:conditional_partial',exclusive_set:'R6:separate_from_V120h',census_ref:root+'v119w_mandatory_census.json',sources:[],regions:[],habitats:[],populations:[],resources:[],accounts:[],access:[],parameters:[],dependencies:[],holds:[],periods:H.periods.map((p,i)=>({id:'Y'+Math.floor(i/4)+'Q'+(i%4+1),ordinal:i,season:p.season,days:p.days,stocks:[],demands:[],allocations:[],conversions:[],transfers:[]}))};
const maps=Object.fromEntries(['sources','regions','habitats','populations','resources','accounts','access','parameters','dependencies','holds'].map(k=>[k,new Map()]));
const provenance=(x,scope)=>({...x,provenance:[...new Set((x.provenance??[]).map(p=>scope+'|'+p))]});
function put(k,x){const prev=maps[k].get(x.id);if(prev){
 if(k==='resources')assert(prev.unit===x.unit&&prev.kind===x.kind,'incompatible resource '+x.id);
 else if(k==='populations')assert(prev.quantity===x.quantity&&prev.habitat_id===x.habitat_id,'shared identity incompatible '+x.id);
 else assert(['regions','habitats'].includes(k),'duplicate '+k+' '+x.id);
 prev.provenance=[...new Set([...prev.provenance,...x.provenance])];return prev;
}maps[k].set(x.id,x);candidate[k].push(x);return x;}
function source(s){for(const x of s.ledger.sources)put('sources',{...x,id:s.id+'|'+x.id});}
source({id:'H',ledger:H});candidate.sources.push({id:'R6',ref:root+'v120n_candidate_agriculture.json; '+root+'v120m_special_dependency_candidates.json',evidence:'Conditional selected witnesses, explicit exclusive parcels; all unverified physical placement held.'});
const selectedSupports=new Map();
for(const s of scopes){source(s);for(const p of s.ledger.populations){
 if(baselinePop.get(p.id)?.census_interval){
  const q=baselinePop.get(p.id);assert(p.quantity===q.quantity&&p.habitat_id===q.habitat_id,'mandatory identity mismatch '+p.id);
 }else{
  assert(!selectedSupports.has(p.id),'duplicate ecological support '+p.id);selectedSupports.set(p.id,{p,scope:s.id});
 }
}}
for(const s of [{id:'H',ledger:H},...scopes]){
 for(const k of ['regions','resources'])for(const x of s.ledger[k])put(k,provenance(x,s.id));
 for(const x of s.ledger.habitats){const h=put('habitats',provenance({...x,area_km2:null,candidate_verified:false},s.id));if(s.id!=='H'&&x.area_km2!==null)h.area_km2=(h.area_km2??0)+x.area_km2;}
 for(const k of ['parameters','dependencies','holds'])for(const x of s.ledger[k])put(k,provenance({...x,id:s.id+'|'+x.id,origin_id:x.id},s.id));
}
// The active baseline is the identity registry, not an extra food supplier.
// Retain reference-only unselected support quantities separately, never total them.
for(const p of H.populations){if(selectedSupports.has(p.id))continue;
 put('populations',provenance(p.census_interval?p:{...p,quantity:null,reference_quantity:p.quantity,reference_only:true},'H'));}
for(const [id,{p,scope}] of selectedSupports)put('populations',provenance({...p,candidate_support:true,source_scope:scope},scope));
for(const s of scopes)for(const p of s.ledger.populations)if(baselinePop.get(p.id)?.census_interval){
 const x=maps.populations.get(p.id);x.provenance=[...new Set([...x.provenance,...provenance(p,s.id).provenance])];}
for(const item of M.integration_register)put('holds',{id:'R6|'+item.id,status:'unresolved',note:item.status+'; '+item.required.join('; '),provenance:['R6']});
// R5's source-adjudication views are nonadditive obligations. Keep their
// exact IDs and source/parent links visible even when no quantifiable flow exists.
function specialViews(x){
 if(!x||typeof x!=='object')return;
 if(typeof x.id==='string'&&x.id.startsWith('V120M:')&&x.nonadditive_reference_view){
  const id='R6|'+x.id;
  if(!maps.holds.has(id))put('holds',{id,status:'unresolved',note:'R5 nonadditive specialized dependency; see source-linked view. No compatible additional supplier certified.',origin_id:x.id,source_ids:x.source_ids,parent_dependency_ids:x.parent_dependency_ids,assessment_demand_ids:x.assessment_demand_ids,provenance:['R6']});
 }
 for(const v of Object.values(x))specialViews(v);
}
for(const field of ['aquatic','planar','underground','demography','fungi','magic','lifecycle','carried_unusual_dependencies'])specialViews(M[field]);

// Physical interval allocation: preserve every nonselected face/reservation and
// partition selected faces only inside their actual inherited numerical intervals.
const own={faces:structuredClone(H.ownership.faces),claims:[],workers:[]},faceMap=new Map(own.faces.map(f=>[f.id,f]));
const reserved=(c)=>({...c,owner:'H:reserved',purpose:'reserved',historical_claim:c.id,provenance:['R6']});
const warm=new Set(H.ownership.claims.filter(c=>['marine_shelf','marine_deep'].includes(c.habitat_id)).map(c=>c.face_id));
const ring='surface:face:temperate_mixed:ringfenced_human',farm='conditional:free_farm',wild='conditional:free_wild',forest='surface:face:gibberling_forest';
let serial=0;
function claim(face,hab,start,end,owner,purpose){if(end-start<=1e-8)return;own.claims.push({id:'R6:parcel:'+String(serial++).padStart(3,'0'),face_id:face,habitat_id:hab,start,end,owner,purpose,provenance:['R6']});}
function newFace(id,medium,area){assert(!faceMap.has(id)&&area>0);let f={id,medium,area_km2:area,conditional:true};own.faces.push(f);faceMap.set(id,f);return id;}
const ringClaims=H.ownership.claims.filter(c=>c.habitat_id===ring),farmClaims=H.ownership.claims.filter(c=>c.habitat_id===farm);
for(const c of H.ownership.claims){
 if(warm.has(c.face_id)||[ring,farm].includes(c.habitat_id))continue;
 if(c.habitat_id===forest||c.habitat_id.startsWith('surface:face:wemic_range:')||c.habitat_id===wild)claim(c.face_id,c.habitat_id,c.start,c.end,'R3','productive');
 else own.claims.push(reserved(c));
}
const warmBase=[...warm].reduce((n,id)=>n+faceMap.get(id).area_km2,0),warmTotal=J.habitats.reduce((n,x)=>n+x.area_km2,0),shelfShare=J.habitats.find(x=>x.id==='marine_shelf').area_km2/warmTotal;
newFace('R6:warm_marine_extension','marine',warmTotal-warmBase);
for(const id of [...warm,'R6:warm_marine_extension']){const n=faceMap.get(id).area_km2;claim(id,'marine_shelf',0,n*shelfShare,'R2','productive');claim(id,'marine_deep',n*shelfShare,n,'R2','productive');}
function subdivide(claims,hab,ledger,scope,solution){
 const start=Math.min(...claims.map(c=>c.start)),end=Math.max(...claims.map(c=>c.end));close(end-start,claims.reduce((n,c)=>n+c.end-c.start,0),'contiguous reservation');
 const f=claims[0].face_id,sub=ledger.habitats.find(x=>x.id===hab).subparcels;
 let at=start;for(const [key,n] of Object.entries(solution.crop_ha)){claim(f,hab,at,at+n*.015,scope,'crop:'+key);at+=n*.015;}close(at-start,sub.crop);for(const key of ['pasture','water']){claim(f,hab,at,at+sub[key],scope,key);at+=sub[key];}assert(at<=end+1e-6);
 // Reserve the rest, explicitly not released or credited to other ecosystems.
 claim(f,hab+':uncredited_reservation',at,end,'H:reserved','reserved');
}
subdivide(ringClaims,ring,oldOwner,'R4:owner',L.owner.find(x=>x.id==='plant_forward_scythe_flail').repartition_or_larger);subdivide(farmClaims,farm,oldFarm,'R4:farm',L.free_local.find(x=>x.id===farm).fixed);
const wildNeed=K.habitats.find(x=>x.id===wild).area_km2,oldWild=own.claims.filter(c=>c.habitat_id===wild).reduce((n,c)=>n+c.end-c.start,0);
claim(newFace('R6:free_wild_extension','land',wildNeed-oldWild),wild,0,wildNeed-oldWild,'R3','productive');
for(const s of local){
 const h=s.ledger.habitats[0],sub=h.subparcels,f=newFace('R6:ag_land:'+s.id,'land',sub.total);let a=0;
 for(const [key,n] of Object.entries(A.local.find(z=>z.id===h.id).result.crop_ha)){claim(f,h.id,a,a+n*.015,s.id,'crop:'+key);a+=n*.015;}close(a,sub.crop);for(const key of ['pasture','water']){claim(f,h.id,a,a+sub[key],s.id,key);a+=sub[key];}
 if(s.cohort.housing_km2>0){const n=s.cohort.housing_km2,hh=h.id+':support_housing';claim(newFace('R6:housing:'+s.id,'land',n),hh,0,n,s.id,'reserved');}
}
for(const [id,medium] of [['cold','freshwater'],['sahuagin','marine']]){
 const n=M.aquatic[id].seasonal_comparators[1].no_carry_full_access_km2,hab='R6:'+id+':analytical_reserve';
 claim(newFace(hab,medium,n),hab,0,n,'R6:held','reserved');
 put('holds',{id:'R6|aquatic:'+id,status:'unresolved',note:'Numerical no-carry full-access reserve only; stage replacement, oxygenated volume, source-compatible geography and producer identity not demonstrated; no stock credited.',provenance:['R6']});
}
for(const c of own.claims)if(!maps.habitats.has(c.habitat_id))put('habitats',{id:c.habitat_id,region_id:'R6:unallocated',area_km2:null,provenance:['R6'],verified:false});
put('regions',{id:'R6:unallocated',provenance:['R6']});
// Geometry: shared *locality* may have disjoint wild and farm producer parcels.
for(const h of candidate.habitats){const claims=own.claims.filter(c=>c.habitat_id===h.id&&c.owner!=='H:reserved');
 if(claims.length){const n=claims.reduce((a,c)=>a+c.end-c.start,0);if(h.area_km2!==null)close(h.area_km2,n,'habitat area '+h.id);h.area_km2=n;}}
for(const s of ag)for(const p of s.providers){
 const r=maps.populations.get(p.pool);assert(r&&p.workers>0&&p.start+p.workers<=r.quantity);
 own.workers.push({id:'R6:worker:'+p.pool,pool_id:p.pool,start:p.start,end:p.start+p.workers,pool_n:r.quantity,owner:s.id,days:p.days,provenance:['R6']});
}
candidate.ownership=own;validateOwnership(own);

// Allow multi-stage raw/seed/processed lots from R4, but only one renewable
// harvest channel per owner, disjoint physical parcel set and resource (or worker).
// ID prefixes only disambiguate local account/period IDs, never biological IDs.
const agResource=new Set(['RES:crop_dry','RES:managed_animal_edible','RES:potable_water']);
const key=d=>d.population_id+'|'+d.resource_id;
const agPops=new Set(ag.flatMap(s=>s.ledger.populations.filter(p=>baselinePop.get(p.id)?.census_interval).map(p=>p.id)));
function mappedNeed(d,rows){
 const r=d.resource_id;let a=rows.filter(x=>x.population_id===d.population_id&&x.resource_id===r);
 if(r==='RES:crop_dry'&&agPops.has(d.population_id))a=rows.filter(x=>x.population_id===d.population_id&&x.resource_id.startsWith('RES:V120l_crop:'));
 if(r==='RES:managed_animal_edible'&&agPops.has(d.population_id)&&!a.length)a=rows.filter(x=>x.population_id===d.population_id&&x.resource_id==='RES:V120l_human_animal_energy');
 return a.filter(x=>(x.required===null)===(d.required===null));
}
const reconciliation=[],dropped=[];
for(const s of scopes){
 const pfx=id=>s.id+'|'+id,ledger=s.ledger;
 for(const a0 of ledger.accounts){
  const a=provenance({...a0,id:pfx(a0.id),origin_id:a0.id,stock_key:pfx(a0.stock_key),scope:s.id},s.id);
  const wc=own.workers.find(w=>w.owner===s.id&&w.pool_id===a.population_id&&a.resource_id==='RES:ag_worker_day');
  let parcels=own.claims.filter(c=>c.owner===s.id&&c.habitat_id===a.habitat_id&&c.purpose!=='reserved');
  // Limit direct agriculture production to its actual productive subparcel.
  if(s.providers&&!wc){
   const purpose=a.resource_id.startsWith('RES:V120l_crop:')?'crop:'+a.resource_id.split(':').at(-1):a.resource_id.includes('water')?'water':'pasture';
   parcels=parcels.filter(c=>c.purpose===purpose);
  }
  a.parcel_ids=wc?[]:parcels.map(c=>c.id).sort();a.worker_claim_id=wc?.id??null;
  a.production_channel=wc?'worker|'+wc.id:a.parcel_ids.length?a.parcel_ids.join('+')+'|'+a.resource_id:null;
  put('accounts',a);
 }
 for(const x of ledger.access)put('access',provenance({...x,id:pfx(x.id),origin_id:x.id},s.id));
 for(let i=0;i<8;i++){
  const p=ledger.periods[i],out=candidate.periods[i];assert.equal(p.days,out.days);assert.equal(p.season,out.season);
  const omitted=new Set();
  for(const d of p.demands){
   if(s.id==='R3'&&d.satisfied===0&&agResource.has(d.resource_id)&&agPops.has(d.population_id)){
    const alternatives=ag.flatMap(a=>mappedNeed(d,a.ledger.periods[i].demands).map(x=>a.id+'|'+x.id));if(alternatives.length){omitted.add(d.id);dropped.push({scope:s.id,period:out.id,id:d.id,replaced_by:alternatives});continue;}
   }
   if(s.providers&&d.satisfied===0){
    const prior=out.demands.find(x=>x.scope==='R3'&&x.population_id===d.population_id&&x.resource_id===d.resource_id&&((x.required===null&&d.required===null)||(x.required!==null&&d.required!==null&&Math.abs(x.required-d.required)<=1e-8*Math.max(1,d.required))));
    if(prior){omitted.add(d.id);dropped.push({scope:s.id,period:out.id,id:d.id,replaced_by:[prior.id]});continue;}
   }
   out.demands.push(provenance({...d,id:pfx(d.id),origin_id:d.id,scope:s.id},s.id));
  }
  for(const x of p.stocks)out.stocks.push(provenance({...x,id:pfx(x.id),production_ref:x.production>0?out.id+'|'+maps.accounts.get(pfx(x.id)).production_channel:null},s.id));
  for(const x of p.transfers)out.transfers.push(provenance({...x,id:pfx(x.id),from:pfx(x.from),to:pfx(x.to),access_id:pfx(x.access_id)},s.id));
  for(const x of p.conversions)out.conversions.push(provenance({...x,id:pfx(x.id),from:pfx(x.from),to:pfx(x.to)},s.id));
  for(const x of p.allocations){assert(!omitted.has(x.demand_id),'cannot drop supplied demand');out.allocations.push(provenance({...x,id:pfx(x.id),account_id:pfx(x.account_id),demand_id:pfx(x.demand_id),access_id:pfx(x.access_id)},s.id));}
 }
}
// Carry every assessment-year baseline demand exactly once per candidate year:
// selected alternatives get a crosswalk, not a second food charge. Other
// obligations have zero *credited supply*, not zero requirement.
for(let i=0;i<8;i++){
 const out=candidate.periods[i],base=H.periods[4+i%4];
 for(const d of base.demands){
  let target=mappedNeed(d,out.demands);
  const p=baselinePop.get(d.population_id),histSupport=!p.census_interval;
  let reason=null;
  if(target.length)reason='selected scoped analogue or same obligation';
  // Prior long-haul agro and manual production labour are alternate
  // service mechanisms; the local branch has distinct per-operation charges.
  if(d.resource_id==='RES:ag_worker_day'&&agPops.has(d.population_id)&&/^(V120a|V120e):/.test(d.id)){
   reason='superseded farm service plan; local work and freight debited';
   target=out.demands.filter(x=>x.resource_id==='RES:ag_worker_day'&&(d.id.startsWith('V120e')?x.scope==='R4:owner':x.scope==='R4:farm'||x.scope?.startsWith('R6:')));
  }
  if(histSupport){
   const replaced=selectedSupports.has(p.id)||p.habitat_id===ring||p.habitat_id===farm||p.habitat_id===forest||p.habitat_id.startsWith('surface:face:wemic_range:')||p.habitat_id===wild;
   reason=replaced?'historical provisional support demand; selected support stocks have own explicit requirements':null;
  }
  if(reason){reconciliation.push({period:out.id,baseline_id:d.id,population_id:d.population_id,resource_id:d.resource_id,required:d.required,baseline_satisfied:d.satisfied,status:histSupport?'historical_support_not_additive':'replaced',reason,candidate_ids:target.map(x=>x.id)});continue;}
  const row=provenance({...d,id:'H|'+out.id+'|'+d.id,origin_id:d.id,scope:histSupport?'H:reference_support_held':'H:held',satisfied:0,unmet:d.required},'H');
  out.demands.push(row);reconciliation.push({period:out.id,baseline_id:d.id,population_id:d.population_id,resource_id:d.resource_id,required:d.required,baseline_satisfied:d.satisfied,status:histSupport?'contingent_support_held':'held',candidate_ids:[row.id]});
 }
}
for(const a of candidate.accounts){
 const wc=own.workers.find(w=>w.id===a.worker_claim_id);
 const lane=wc?'worker':a.resource_id.startsWith('RES:V120l_crop:')?a.origin_id.split(':').at(-1):a.resource_id==='RES:forage_dry'&&a.scope.startsWith('R4')||a.resource_id==='RES:forage_dry'&&a.scope.startsWith('R6:')?(a.origin_id.endsWith(':hay')?'hay':'fresh'):'main';
 a.lane=lane;a.physical_lot=(wc?'worker|'+wc.id:a.parcel_ids.join('+')+'|'+a.resource_id)+'|'+lane;
 a.stock_key=a.physical_lot;
 if(wc){const localScope=local.find(s=>s.id===wc.owner);wc.quarter_max=wc.days.map((d,q)=>d*(wc.end-wc.start)+(localScope&&wc.pool_id.startsWith('SUPPORT:V120n:')?localScope.cohort.housing_days[q]:0));}
}
// Fill all unassigned numerical intervals; no release/production on residual land.
for(const f of own.faces){
 const cs=own.claims.filter(c=>c.face_id===f.id).sort((a,b)=>a.start-b.start);let a=0;
 for(const c of cs){if(c.start-a>1e-7)claim(f.id,'R6:residual:'+f.id,a,c.start,'H:reserved','reserved');a=c.end;}
 if(f.area_km2-a>1e-7)claim(f.id,'R6:residual:'+f.id,a,f.area_km2,'H:reserved','reserved');
}
for(const c of own.claims)if(!maps.habitats.has(c.habitat_id))put('habitats',{id:c.habitat_id,region_id:'R6:unallocated',area_km2:null,provenance:['R6'],verified:false});
const reportPath=root+'v120n_integrated_candidate.json',ledgerPath=root+'v120n_integrated_candidate_ledger.json.gz',crossPath=root+'v120n_integrated_candidate_crosswalk.json.gz';
import {validateIntegratedCandidate} from './lib/integrated_candidate_v120n.mjs';
const validation=validateIntegratedCandidate(candidate,H);
const outputs=(path,data,binary=false)=>{if(write)fs.writeFileSync(path,data);else if(binary)assert(data.equals(fs.readFileSync(path)),'reproduction '+path);else assert.equal(data,fs.readFileSync(path,'utf8'),'reproduction '+path);};
const jsonGz=x=>zlib.gzipSync(JSON.stringify(x),{mtime:0,level:9});
outputs(ledgerPath,jsonGz(candidate),true);
outputs(crossPath,jsonGz({version:'V120n',assessment_reference:H.scenario_id,reconciliation,duplicate_held_rows_reconciled:dropped,retained_R5_register:M.integration_register,unresolved_legacy_hold_ids:M.all_inherited_hold_ids,focused_R5_dependencies:M.focused_inherited_obligations}),true);
const sum=(x)=>x.reduce((a,b)=>a+b,0),byMedium={};
for(const f of own.faces)byMedium[f.medium]=(byMedium[f.medium]??0)+f.area_km2;
const total=sum(own.faces.map(f=>f.area_km2)),baselineArea=sum(H.ownership.faces.map(f=>f.area_km2));
const totals={},groups={};
for(const p of candidate.periods.slice(4))for(const d of p.demands){
 const status=d.required===null?'unknown':d.unmet<=1e-6*Math.max(1,d.required)?'closed':'held';
 const group=d.scope;groups[group]??={closed:0,held:0,unknown:0};groups[group][status]++;
 const o=totals[d.resource_id]??={known_required:0,known_satisfied:0,known_unmet:0,unknown_rows:0};
 if(d.required===null)o.unknown_rows++;else{o.known_required+=d.required;o.known_satisfied+=d.satisfied;o.known_unmet+=d.unmet;}
}
const support=candidate.populations.filter(p=>p.candidate_support).map(p=>({id:p.id,quantity:p.quantity,unit:p.unit,habitat_id:p.habitat_id,scope:p.source_scope,conditional:true}));
const aquaticVolumes=J.habitats.map(h=>({id:h.id,area_km2:h.area_km2,total_volume_m3:h.total_volume_m3,usable_volume_m3:h.usable_volume_m3,productive_volume_m3:h.productive_volume_m3,verified:false}));
const report={version:'V120n',scope:'R6 integrated conditional partial numerical witness, separate from V120h',active:'V120h',mandatory:'V119w',policy:'permanent Option A; no identity/area/resource credit adopted',inputs:Object.fromEntries(['v120h_global_ledger.json.gz','v120j_marine_candidate_ledger.json.gz','v120k_terrestrial_candidate_ledger.json.gz','v120l_ledger_owner_surface.json.gz','v120l_ledger_free_farm.json.gz','v120m_special_dependency_candidates.json','v120n_candidate_agriculture.json'].map(x=>[root+x,sha(root+x)])),ledger:{path:ledgerPath,sha256:sha(ledgerPath)},crosswalk:{path:crossPath,sha256:sha(crossPath)},validation,
 owner:W.owner,retained_alternatives:M.retained_alternatives,prior_failures:M.prior_failures,
 area:{baseline_km2:baselineArea,conditional_total_km2:total,additional_km2:total-baselineArea,equivalent_sphere_radius_km:Math.sqrt(total/(4*Math.PI)),by_medium:byMedium,parcels:own.claims.map(c=>({...c,area_km2:c.end-c.start})),extensions:own.faces.filter(f=>f.conditional),optimistic_reallocation_only_km2:total-(sum(farmClaims.map(c=>c.end-c.start))-oldFarm.habitats[0].area_km2),physical_certificates:false,interpretation:'Constructive numerical footprint for replayed scopes plus analytical reserves and unchanged historical reservations. Neither a proven global lower bound nor a feasible upper bound.'},
 aquatic_volumes:aquaticVolumes,additional_aquatic_reserve_volumes:['cold','sahuagin'].map(id=>{const area=M.aquatic[id].seasonal_comparators[1].no_carry_full_access_km2,depth=id==='cold'?[15,10]:[80,50];return {id,area_km2:area,conditional_oxygenated_depth_m:depth[0],conditional_productive_depth_m:depth[1],oxygenated_m3:area*depth[0]*1e6,productive_m3:area*depth[1]*1e6,credit_authorized:false,actual_total_volume_m3:null};}),cold_sahuagin_bounds:M.aquatic,planar:M.planar,subsurface:M.underground,
 specialised:{demography:M.demography,fungi:M.fungi,magic:M.magic,lifecycle:M.lifecycle,carried:M.carried_unusual_dependencies},
 local_agriculture:local.map(s=>({id:s.id,cohort:s.cohort,quarters:s.quarters,validation:s.validation})),
 additional_support:support,reference_only_support_count:candidate.populations.filter(p=>p.reference_only).length,known_requirements_assessment_year:totals,counts_by_scope:groups,
 historical_assessment_crosswalk_count:reconciliation.length,removed_duplicate_holds:dropped.length,
 global_ecological_feasibility:false,physical_accommodation_verified:false,active_ledger_changed:false,resource_credit_authorized:false,area_credit_authorized:false};
outputs(reportPath,JSON.stringify(report,null,2)+'\n');
console.log('PASS integrated conditional partial ledger',JSON.stringify({validation,area_km2:total,additional_km2:total-baselineArea,radius_km:report.area.equivalent_sphere_radius_km,counts:groups,support:support.length},null,2));
