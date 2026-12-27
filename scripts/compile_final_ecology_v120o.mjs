// R7 additive reconciliation only. V120n and V120h artifacts remain immutable.
// Correct omitted calendar obligations and reinstate only independently periodic,
// disjoint V120h local accounts, unchanged historical production/allocations.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {validateIntegratedCandidate} from './lib/integrated_candidate_v120n.mjs';
const root='research/reconciliation/',read=p=>JSON.parse(p.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(p)):fs.readFileSync(p)),
 sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),write=process.argv.includes('--write');
const Np=root+'v120n_integrated_candidate_ledger.json.gz',Xp=root+'v120n_integrated_candidate_crosswalk.json.gz',Hp=root+'v120h_global_ledger.json.gz',
 N=read(Np),X=read(Xp),H=read(Hp),R=structuredClone(N),manifest=read(root+'v120n_integrated_candidate.json');
const close=(a,b)=>Math.abs(a-b)<=1e-5+1e-8*Math.max(Math.abs(a),Math.abs(b));
R.scenario_id='V120o:R7:conditional_reconciliation';R.exclusive_set='R7:separate_from_V120h_and_V120n';
R.sources.push({id:'R7',ref:Hp+'; '+Np+'; '+Xp,evidence:'Historical assessment-year exact periodic local flows; corrected one-day obligations; no owner or placement approval.'});
const prov=x=>[...new Set([...(x.provenance??[]).map(k=>'H|'+k),'R7'])];
const restoredScope='R7:H-local',restored=['cold_marine','freshwater_tropical'],cal=[],rest=[],certs=[],crossDelta=[];
const baseRows=new Map(X.reconciliation.map(z=>[z.period+'|'+z.baseline_id,z]));
const candidateAccount=new Map(R.accounts.map(a=>[a.id,a]));
const pmap=new Map(R.populations.map(p=>[p.id,p]));
const toHid=(period,id)=>'H|'+period+'|'+id;
for(const p of R.periods){
 const base=H.periods[4+p.ordinal%4],old=new Map(base.demands.map(d=>[d.id,d])),now=new Map(p.demands.map(d=>[d.id,d]));
 for(const d of base.demands.filter(d=>d.calendar_extra)){
  const z=baseRows.get(p.id+'|'+d.id),prior=old.get(d.id.replace(/:calendar_extra$/,''));
  assert(prior&&z&&close(d.required,prior.required/91),'calendar row source mismatch');
  if(z.status!=='replaced')continue; // already explicitly held or superseded reference support
  const Z=baseRows.get(p.id+'|'+prior.id),targets=[...new Set([...z.candidate_ids,...Z.candidate_ids])].map(id=>now.get(id));
  assert(targets.every(Boolean));
  if(!targets.every(t=>t.resource_id===d.resource_id&&t.population_id===d.population_id&&t.required!==null))continue; // e.g. explicit alternate energy/production basis
  const target=targets.reduce((n,t)=>n+t.required,0),expected=prior.required+d.required;
  if(close(target,expected)||target>expected)continue;
  // Verified precisely one omitted additive calendar row, not a changed diet or population.
  assert(close(target,prior.required)&&targets.every(t=>t.satisfied===0),'unresolved non-calendar discrepancy '+d.id);
  const id=toHid(p.id,d.id);
  assert(!now.has(id));const row={...d,id,origin_id:d.id,scope:'H:held',provenance:prov(d),satisfied:0,unmet:d.required};
  p.demands.push(row);cal.push({period:p.id,baseline_id:d.id,candidate_id:id,resource_id:d.resource_id,required:d.required,prior_target_ids:z.candidate_ids});
  crossDelta.push({period:p.id,baseline_id:d.id,old_status:z.status,status:'held',candidate_ids:[id],reason:'Additive native 364th-to-365th day omitted by same-resource crosswalk; no supply.'});
 }
}
// Reinstating a local account requires the historical parcel to still be reserved,
// every stock to close the assessment year, no external flow/access, and every
// consumer to be the very same held candidate demand. No aggregate surplus transfer.
for(const habitat of restored){
 const scope=restoredScope,accountIds=new Set(H.accounts.filter(a=>a.habitat_id===habitat).map(a=>a.id));
 const oldClaims=H.ownership.claims.filter(c=>c.habitat_id===habitat),cmap=new Map(R.ownership.claims.map(c=>[c.id,c]));
 const start=new Map(H.periods[4].stocks.map(s=>[s.id,s.opening])),end=new Map(H.periods[7].stocks.map(s=>[s.id,s.closing]));
 assert(accountIds.size>0&&oldClaims.length>0);
 for(const a of accountIds)assert(close(start.get(a),end.get(a)),'nonperiodic historical stock '+a);
 const hab=R.habitats.find(h=>h.id===habitat),orig=H.habitats.find(h=>h.id===habitat);
 assert(hab.area_km2===null);hab.area_km2=orig.area_km2;hab.provenance.push('R7');
 for(const c of oldClaims){
  const n=cmap.get(c.id);assert(n&&n.owner==='H:reserved'&&n.purpose==='reserved'&&n.face_id===c.face_id&&n.start===c.start&&n.end===c.end);
  n.owner=scope;n.purpose=c.purpose;n.provenance.push('R7');
 }
 const access=new Map(H.access.map(a=>[a.id,a])),accessIds=new Set(),accountMap=new Map();
 for(const a of H.accounts.filter(a=>accountIds.has(a.id))){
  assert(a.parcel_ids.every(id=>oldClaims.some(c=>c.id===id))&&a.lot_lane==='main'&&!a.worker_claim_id);
  const id='R7|'+a.id,channel=a.parcel_ids.slice().sort().join('+')+'|'+a.resource_id,lot=channel+'|main';
  const v={...a,id,origin_id:a.id,origin_owner:a.owner,owner:scope,scope,provenance:prov(a),lane:'main',stock_key:lot,physical_lot:lot,production_channel:channel,worker_claim_id:null};
  assert(!candidateAccount.has(id));R.accounts.push(v);candidateAccount.set(id,v);accountMap.set(a.id,id);
  if(a.population_id){
   const p=pmap.get(a.population_id);assert(p?.reference_only&&!p.census_interval&&p.habitat_id===habitat&&p.unit==='kg_live_wet');
   // Quantity describes the repeated assessment opening, original initial
   // reference quantity kept as historical; plankton count remains unknown.
   p.quantity=p.reference_quantity===null?null:start.get(a.id);p.reference_only=false;p.candidate_support=true;p.source_scope=scope;p.provenance.push('R7');
  }
 }
 const quarters=[];
 for(const p of R.periods){
  const b=H.periods[4+p.ordinal%4],ds=new Map(p.demands.map(d=>[d.id,d])),fromBase=new Map(b.demands.map(d=>[d.id,d]));
  for(const k of ['transfers','conversions'])for(const x of b[k]){
   const f=accountIds.has(x.from),t=accountIds.has(x.to);
   assert(f===t,'cross-boundary historical flow '+x.id);if(!f)continue;
   const y={...x,id:'R7|'+p.id+'|'+x.id,from:accountMap.get(x.from),to:accountMap.get(x.to),provenance:prov(x)};
   if(x.access_id){accessIds.add(x.access_id);y.access_id='R7|'+x.access_id;}p[k].push(y);
  }
  for(const s of b.stocks.filter(x=>accountIds.has(x.id))){
   const id=accountMap.get(s.id),a=candidateAccount.get(id);
   p.stocks.push({...s,id,provenance:prov(s),production_ref:s.production>0?p.id+'|'+a.production_channel:null});
  }
  const totals={required_kg:0,satisfied_kg:0,unmet_kg:0,rows:0,unknown:0};
  for(const d of b.demands.filter(d=>d.habitat_id===habitat)){
   const row=ds.get(toHid(p.id,d.id)),z=baseRows.get(p.id+'|'+d.id);
   assert(row&&z.status==='held'&&row.scope==='H:held'&&row.required===d.required&&row.satisfied===0);
   assert(!d.calendar_extra,'unexpected extended-day aquatic row');
   row.satisfied=d.satisfied;row.unmet=d.unmet;row.scope=scope;row.provenance.push('R7');
   rest.push({period:p.id,baseline_id:d.id,candidate_id:row.id,habitat_id:habitat,resource_id:d.resource_id,required:d.required,credited:d.satisfied});
   crossDelta.push({period:p.id,baseline_id:d.id,old_status:'held',status:'restored_periodic_historical',candidate_ids:[row.id],reason:'Same reserved column, original periodic local stock/flow and identical demand.'});
   totals.rows++;if(d.required===null)totals.unknown++;else{assert(d.resource_id==='RES:fish_edible');totals.required_kg+=d.required;totals.satisfied_kg+=d.satisfied;totals.unmet_kg+=d.unmet;}
  }
  for(const x of b.allocations){
   const isLocal=accountIds.has(x.account_id),d=fromBase.get(x.demand_id);assert(d);
   assert(isLocal===(d.habitat_id===habitat),'cross-boundary or missing allocation '+x.id);
   if(!isLocal)continue;
   const route=access.get(x.access_id);assert(route&&route.from_habitat===habitat&&route.to_habitat===habitat);
   accessIds.add(x.access_id);p.allocations.push({...x,id:'R7|'+p.id+'|'+x.id,account_id:accountMap.get(x.account_id),demand_id:toHid(p.id,x.demand_id),access_id:'R7|'+x.access_id,provenance:prov(x)});
  }
  quarters.push({period:p.id,...totals});
 }
 for(const id of [...accessIds].sort()){const a=access.get(id);assert(a&&a.from_habitat===habitat&&a.to_habitat===habitat);R.access.push({...a,id:'R7|'+a.id,origin_id:a.id,provenance:prov(a)});}
 certs.push({habitat_id:habitat,area_km2:orig.area_km2,parcel_ids:oldClaims.map(c=>c.id),total_volume_m3:orig.total_volume_m3,conditional_usable_volume_m3:orig.usable_volume_m3,conditional_productive_volume_m3:orig.productive_volume_m3,accounts:[...accountIds].map(id=>({id,opening:start.get(id),closing:end.get(id)})),quarters,physical_accommodation_verified:false,source_approved:false});
}
R.holds.push({id:'R7|calendar',status:'unresolved',note:'Original extra-day demands reinstated without production; no historical artifacts overwritten.',provenance:['R7']},
 {id:'R7|historical_periodic',status:'unresolved',note:'Cold marine and tropical freshwater original local periodic conditional supply restored; geometry, physical access, biological analogues and incomplete cold food remain held. No actual production approval.',provenance:['R7']});
assert(cal.length===1810,'calendar correction count '+cal.length);
const validation=validateIntegratedCandidate(R,H);
const outPath=root+'v120o_ecological_assessment_ledger.json.gz';
const gz=zlib.gzipSync(JSON.stringify(R),{mtime:0,level:9});
if(write)fs.writeFileSync(outPath,gz);else assert(gz.equals(fs.readFileSync(outPath)),'assessment ledger reproduction');
const resources=new Map(R.resources.map(r=>[r.id,r])),annual={},byHab={},byScope={},categories={},quarterly={},classCounts={};
function add(table,key,d){
 const v=table[key]??={rows:0,known:0,unknown:0,closed:0,held:0,required:0,satisfied:0,unmet:0};
 v.rows++;if(d.required===null){v.unknown++;return;}v.known++;v.required+=d.required;v.satisfied+=d.satisfied;v.unmet+=d.unmet;
 if(d.unmet<=1e-6*Math.max(1,d.required))v.closed++;else v.held++;
}
for(const p of R.periods.slice(4)){
 for(const d of p.demands){
  const res=d.resource_id;assert(resources.has(res));
  add(annual,res,d);add(byHab,d.habitat_id+'|'+res,d);add(byScope,d.scope+'|'+res,d);add(quarterly,p.id+'|'+res,d);
  let type;
  if(d.required===null)type='unknown_biological_or_service_quantity';
  else if(d.unmet<=1e-6*Math.max(1,d.required))type='conditional_numerical_closure';
  else if(d.scope==='H:reference_support_held')type='contingent_unselected_support';
  else if(d.scope==='H:held'){
   const z=baseRows.get(p.id+'|'+d.origin_id);assert(z);
   type=z.baseline_satisfied>1e-6?'unincorporated_historical_modeled_flow':'reference_shortfall_or_unmodeled_mechanism';
  }else type='selected_branch_numerical_shortfall';
  add(categories,type+'|'+res,d);classCounts[type]=(classCounts[type]??0)+1;
 }
}
for(const [id,v] of Object.entries(annual))v.unit=resources.get(id).unit;
const previouslyHeld={};
for(const z of X.reconciliation.filter(z=>z.period.startsWith('Y1')&&['held','contingent_support_held'].includes(z.status)&&z.baseline_satisfied>1e-8)){
 const p=R.periods.find(p=>p.id===z.period),d=p.demands.find(d=>z.candidate_ids.includes(d.id));
 assert(d);const key=d.habitat_id+'|'+z.resource_id,rec=previouslyHeld[key]??={historical_satisfied:0,restored:0,still_unincorporated:0,unit:resources.get(z.resource_id).unit};
 rec.historical_satisfied+=z.baseline_satisfied;rec.restored+=d.scope===restoredScope?d.satisfied:0;rec.still_unincorporated+=d.scope===restoredScope?0:z.baseline_satisfied;
}
const total=Object.values(annual).reduce((s,v)=>({closed:s.closed+v.closed,held:s.held+v.held,unknown:s.unknown+v.unknown,known:s.known+v.known,rows:s.rows+v.rows}),{closed:0,held:0,unknown:0,known:0,rows:0});
const area=R.ownership.faces.reduce((n,f)=>n+f.area_km2,0);assert(close(area,manifest.area.conditional_total_km2));
const world=read(root+'v119w_mandatory_census.json'),support=R.populations.filter(p=>p.candidate_support).map(p=>({id:p.id,quantity:p.quantity,unit:p.unit,habitat_id:p.habitat_id,scope:p.source_scope,conditional:true}));
const deltaPath=root+'v120o_ecological_assessment_crosswalk_delta.json.gz',deltaGz=zlib.gzipSync(JSON.stringify({version:'V120o',parent_crosswalk:{path:Xp,sha256:sha(Xp)},calendar_restored:cal,periodic_historical_restored:rest,assessment_crosswalk_delta:crossDelta}),{mtime:0,level:9});
if(write)fs.writeFileSync(deltaPath,deltaGz);else assert(deltaGz.equals(fs.readFileSync(deltaPath)),'crosswalk delta reproduction');
const report={version:'V120o',scope:'R7 final ecological assessment; no M4 or active change',parent:'fc0ce25ad760c0180e41eef3d9856d51eae182e1',inputs:Object.fromEntries([Np,Xp,Hp,root+'v120n_integrated_candidate.json',root+'v119w_mandatory_census.json',root+'v120m_special_dependency_candidates.json',root+'v120i_feasibility_envelope.json'].map(p=>[p,sha(p)])),ledger:{path:outPath,sha256:sha(outPath)},active_ecology:'V120h',historical_candidate:'V120n',mandatory_census:'V119w',validation,owner:world.owner,mandatory_reference:world.reference,conditional_support:support,reference_only_support_count:R.populations.filter(p=>p.reference_only).length,
 calendar_restored_rows:cal.length,periodic_historical_restored_rows:rest.length,crosswalk_delta:{path:deltaPath,sha256:sha(deltaPath)},unmodified_crosswalk_ref:{path:Xp,sha256:sha(Xp)},periodic_certificates:certs,
 remaining_historical_unincorporated:previouslyHeld,unincorporated_reasons:{freshwater_temperate:'Fish opening 1312392.5024924264 kg, closing 1343663.20992337 kg, not periodic; no unsupported removal or rerun of producer model.',other_forest:'Original wild cohorts not periodic; separately charged crop harvest is a gross provisional producer proxy without independently certified seed/labour/renewal; no arbitrary credit.',mold_wood:'Live prey opening/closing differ; no new diet/feed/replacement assumption.',tropical_island:'Wild replacement not periodic.',subtropical_volcanic:'Wild replacement not periodic.',other:'No independent periodic, disjoint, eligible production demonstrated.'},
 area:{...manifest.area,parcels:R.ownership.claims.map(c=>({...c,area_km2:c.end-c.start})),restored_historical_productive_km2:certs.reduce((n,c)=>n+c.area_km2,0),restored_historical_area_added_km2:0},known_unknown_assessment_counts:total,counts_by_class:classCounts,annual_by_resource:annual,by_habitat_resource:byHab,by_scope_resource:byScope,by_quarter_resource:quarterly,by_deficit_class_resource:categories,
 historical_failed_screens_preserved:72,original_holds_retained:515,original_unresolved_retained:1268,global_ecological_feasibility:false,physical_accommodation_verified:false,active_ledger_changed:false,global_census_changed:false,area_credit_authorized:false,resource_credit_authorized:false};
const path=root+'v120o_ecological_assessment.json',data=JSON.stringify(report,null,2)+'\n';if(write)fs.writeFileSync(path,data);else assert.equal(fs.readFileSync(path,'utf8'),data,'assessment report reproduction');
console.log('PASS R7 accounting overlay: '+JSON.stringify({calendar_rows:cal.length,restored_rows:rest.length,validation:{mandatory_identity_rows:validation.mandatory_identity_rows,mandatory_pools:validation.mandatory_pools,physical_lots:validation.physical_lots,production_events:validation.production_events},assessment:total,classCounts,area_km2:area}));
