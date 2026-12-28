// R12: extend the conditional R11 candidate with bounded residual witnesses.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {verifyPhase} from './lib/marine_cycle_v120j.mjs';
import {run} from './compile_agriculture_candidate_v120l.mjs';
import {validateIntegratedCandidate} from './lib/integrated_candidate_v120n.mjs';
const root='research/reconciliation/', read=p=>JSON.parse(p.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(p)):fs.readFileSync(p));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'), write=process.argv.includes('--write');
const plan=root+'v120t_resource_closure_plan.json.gz',P=read(plan),basePath=root+'v120s_constructive_candidate_ledger.json.gz',base=read(basePath), l=structuredClone(base);
const W=read(root+'v119w_mandatory_census.json'), canon=new Map(W.parts.filter(x=>x.pools).flatMap(x=>read(x.path).pools.map(p=>[p.id,p])));
const close=(a,b,label='')=>assert(Math.abs(a-b)<=1e-4+1e-8*Math.max(1,Math.abs(a),Math.abs(b)),label+': '+a+' != '+b);
const sum=a=>a.reduce((s,x)=>s+x,0),delta=[],results=[];
l.scenario_id='V120t:R12:conditional_resource_closure';l.exclusive_set='R12:separate_from_V120h_and_prior_candidates';
l.sources.push({id:'R12',ref:plan,evidence:'Source-screened proxy alternatives, finite expiry reuse and conditional LP/seasonal replay. No physical or owner adoption.'});
const prov=['R12'], resource=(id,unit,kind='physical')=>{const x=l.resources.find(r=>r.id===id);if(x)assert(x.unit===unit&&x.kind===kind);else l.resources.push({id,unit,kind,provenance:prov});};
function hold(id,note){l.holds.push({id,status:'unresolved',note,provenance:prov});}
function parcel(scope,hab,medium,purpose,area){
 if(area<=1e-10)return null;
 const id=scope+':parcel:'+purpose;
 l.ownership.faces.push({id,area_km2:area,medium,conditional:true});
 l.ownership.claims.push({id,face_id:id,habitat_id:hab,start:0,end:area,owner:scope,purpose,provenance:prov});
 const h=l.habitats.find(x=>x.id===hab);
 if(h.area_km2===null)h.area_km2=sum(l.ownership.claims.filter(c=>c.habitat_id===hab&&c.owner!=='H:reserved').map(c=>c.end-c.start));
 else h.area_km2+=area;
 return id;
}
function account(scope,hab,id,r,p,parcels,lane='main',worker=null){
 const channel=worker?'worker|'+worker:parcels.slice().sort().join('+')+'|'+r;
 const lot=channel+'|'+lane;
 const a={id,resource_id:r,habitat_id:hab,population_id:p,scope,parcel_ids:parcels,worker_claim_id:worker,production_channel:channel,lane,physical_lot:lot,stock_key:lot,provenance:prov};
 l.accounts.push(a);return a;
}
function boundedRoute(id,hab,r,cap){l.access.push({id,from_habitat:hab,to_habitat:hab,resource_id:r,status:'provisional',capacity_per_period:cap,provenance:prov});}

const original=base.periods.map(p=>new Map(p.demands.map(d=>[d.id,d]))), changed=new Map();
const pd=(i,id)=>l.periods[i].demands.find(d=>d.id===id);
const amap=new Map(base.accounts.map(a=>[a.id,a]));
function findPrior(i,prior){
 const a=[...original[i].values()].filter(d=>d.population_id===prior.population_id&&d.resource_id===prior.resource_id&&d.scope===prior.scope&&d.required===prior.required);
 assert.equal(a.length,1,prior.id+' ambiguous original '+l.periods[i].id);
 const d=pd(i,a[0].id);assert(d,a[0].id+' missing');return d;
}
function link(p,id,ids,reason){const key=p.id+'|'+id,v=changed.get(key)??{period:p.id,prior:original[p.ordinal].get(id),replacement_ids:[],reasons:[]};assert(v.prior);v.replacement_ids=[...new Set([...v.replacement_ids.filter(x=>x!==id||ids.includes(id)),...ids])];v.reasons.push(reason);changed.set(key,v);}
function credit(d,n,scope){
 assert(n<=d.unmet+1e-4+1e-8*d.required,d.id+' excess');
 d.satisfied+=n;d.unmet=Math.max(0,d.required-d.satisfied);d.scope=scope;d.provenance=prov;
}
function debitExpiry(p,accountId,reason,n){
 const s=p.stocks.find(x=>x.id===accountId),loss=s.losses.find(x=>x.reason===reason);assert(loss&&n<=loss.amount+1e-4,accountId+' excess expiry');
 loss.amount=Math.max(0,loss.amount-n);
}
function route(id,from,to,r,cap){l.access.push({id,from_habitat:from,to_habitat:to,resource_id:r,status:'provisional',capacity_per_period:cap,provenance:prov});return id;}
function allocation(p,id,a,d,n){const r=route(id+':route',a.habitat_id,d.habitat_id,d.resource_id,n);p.allocations.push({id,account_id:a.id,demand_id:d.id,amount:n,access_id:r,provenance:prov});}
function conversion(p,id,from,to,input,eff,basis){p.conversions.push({id,from,to,input,output:input*eff,yield:eff,basis,provenance:prov});}
function stock(p,a,opening,production,closing,losses=[]){p.stocks.push({id:a.id,opening,production,closing,production_ref:production>0?p.id+'|'+a.production_channel:null,losses,provenance:prov});}
for(const t of P.transfers){
 const p=l.periods.find(x=>x.id===t.period),d=pd(p.ordinal,t.demand_id),a=amap.get(t.forage_account),w=amap.get(t.work_account),id='R12:surplus|'+p.id+'|'+d.id;
 debitExpiry(p,a.id,'unused forage expires',t.raw_kg);p.stocks.find(x=>x.id===a.id).losses.push({amount:t.raw_kg-t.delivered_kg,reason:'R12 cut and transport loss'});
 debitExpiry(p,w.id,'unused seasonal worker-days',t.work_days);
 credit(d,t.delivered_kg,'R12:surplus');allocation(p,id,a,d,t.delivered_kg);link(p,d.id,[d.id],'existing accessible forage expiry, labour and handling debited');
 const wd={id:id+':work',population_id:w.population_id,habitat_id:w.habitat_id,resource_id:w.resource_id,required:t.work_days,satisfied:t.work_days,unmet:0,scope:'R12:surplus',provenance:prov};
 p.demands.push(wd);allocation(p,id+':work:allocation',w,wd,t.work_days);
}
const priorFish=read(root+'v120q_missing_supplies.json').fish.find(x=>x.id==='temperate_freshwater'),fishReuse=[];
for(const p of l.periods){
 const entries=P.fish_surplus.filter(x=>x.period===p.id),old='R9:fish:temperate_freshwater:',a=amap.get(old+'edible');
 const kg=sum(entries.map(x=>x.kg)),live=kg/priorFish.edible,phase=structuredClone(priorFish.phases[p.ordinal].phase);
 phase.harvest_live_kg+=live;phase.expiry_kg=Math.max(0,phase.expiry_kg-live);
 const witness=verifyPhase(phase,priorFish.access[p.ordinal%4],0);
 if(kg){debitExpiry(p,old+'f','unharvested new surplus density turnover; not food',live);conversion(p,'R12:fishreuse|'+p.id,old+'f',old+'edible',live,priorFish.edible,'kg_edible_wet/kg_live_wet');}
 for(const e of entries){
  const d=pd(p.ordinal,e.prior.id),id='R12:fishreuse|'+p.id+'|'+d.id;
  if(e.kind==='bullywug_fish_surplus_only'){
   assert.equal(d.satisfied,0);d.required-=e.kg;d.unmet=d.required;
   const n={...d,id:id+':fish',resource_id:'RES:fish_edible',required:e.kg,satisfied:e.kg,unmet:0,scope:'R12:fishreuse',provenance:prov};
   p.demands.push(n);allocation(p,id,a,n,e.kg);link(p,d.id,[d.id,n.id],'partial fish substitution, same wet edible mass');
  }else{credit(d,e.kg,'R12:fishreuse');allocation(p,id,a,d,e.kg);link(p,d.id,[d.id],'existing accessible fish expiry converted once');}
 }
 fishReuse.push({period:p.id,kg,phase,witness});
}
for(const z of P.scopes){
 if(z.status!=='conditional_LP'){results.push({id:z.id,status:z.status});continue;}
 const scope='R12:'+z.id,hab=z.habitat,c=z.cohort,medium='land',targetIds=new Set(z.target.flat().map(d=>d.prior.population_id)),cs=new Map(canon);
 for(const p of base.populations.filter(p=>targetIds.has(p.id))){const orig=canon.get(p.census_interval.pool_id);assert(orig);cs.set(p.id,{...orig,n:p.quantity});}
 const supportIds=[],parent={resources:base.resources,populations:base.populations.filter(p=>targetIds.has(p.id)),periods:base.periods.map((p,i)=>({demands:i<4?[]:z.synthetic[i-4].map(d=>({...d,id:scope+':synthetic:'+d.population_id+':'+d.resource_id,habitat_id:hab}))}))};
 const targetOwner='SUPPORT:V120t:'+z.id+':adult';
 for(const [stage,n] of [['adult',c.adults],['child',c.children]]){
  if(!n)continue;const id='SUPPORT:V120t:'+z.id+':'+stage;supportIds.push(id);cs.set(id,{id,n,taxon:'GROUP:HUMAN',stage:stage==='adult'?'adult':'juvenile'});
  parent.populations.push({id,quantity:n,habitat_id:hab,role:'conditional_additional_support',original_unit:'individual'});
  for(let q=0;q<4;q++)for(const [r,key] of [['RES:crop_dry','crop'],['RES:managed_animal_edible','meat'],['RES:potable_water','water']])parent.periods[q+4].demands.push({id:scope+':'+id+':'+q+':'+key,population_id:id,habitat_id:hab,resource_id:r,required:z.support_demand[q][stage+'_'+key]});
 }
 const providers=[{pool:targetOwner,start:0,workers:c.workers,role:'general',days:c.replay_days,habitat:hab}];
 const ext={supportIds,census:cs,adultId:targetOwner,cohort:c,planPath:plan,externalForage:true,massDietIds:[...targetIds]};
 const child=run('R12_'+z.id,z,z.result,hab,providers,parent,false,ext);
 console.log('PASS 8 quarters',scope,child.quarters.length);
 const cl=child.ledger;
 for(const p of cl.populations){
  if(targetIds.has(p.id)){assert(p.quantity===base.populations.find(x=>x.id===p.id).quantity);continue;}
  assert(!l.populations.some(x=>x.id===p.id));l.populations.push({...p,provenance:prov,candidate_support:true,source_scope:scope});
 }
 for(const r of cl.resources)resource(r.id,r.unit,r.kind);
 const parcels={};
 for(const [crop,ha] of Object.entries(z.result.crop_ha))parcels['crop:'+crop]=parcel(scope,hab,medium,'crop:'+crop,ha*.015);
 for(const [key,area] of Object.entries({pasture:z.result.land.pasture,water:z.result.land.water,housing:c.housing_km2,timber:c.wood_km2}))parcels[key]=parcel(scope,hab,medium,key,area);
 const workerId=scope+':worker:'+targetOwner,workerN=l.populations.find(p=>p.id===targetOwner).quantity;
 l.ownership.workers.push({id:workerId,pool_id:targetOwner,start:0,end:c.workers,pool_n:workerN,owner:scope,days:c.replay_days,quarter_max:c.replay_days.map((d,q)=>d*c.workers+c.housing_days[q]),provenance:prov});
 const ac=new Map(),pfx=x=>scope+'|'+x;
 for(const a of cl.accounts){
  const r=a.resource_id,worker=r==='RES:ag_worker_day'?workerId:null;
  const purpose=r.startsWith('RES:V120l_crop:')?'crop:'+r.split(':').at(-1):r.includes('water')?'water':'pasture';
  const lane=worker?'worker':r.startsWith('RES:V120l_crop:')?a.id.split(':').at(-1):r==='RES:forage_dry'?(a.id.endsWith(':hay')?'hay':'fresh'):'main';
  ac.set(a.id,account(scope,hab,pfx(a.id),r,a.population_id,worker?[]:[parcels[purpose]],lane,worker));
 }
 // Explicit timber fuel and capital renewal. No second labour budget:
 // the same replay has reserved all housing and wood worker-days.
 const timber='RES:R11_timber_dry',structure='RES:R11_structure_dry',woody='RES:R11_managed_woody_biomass';
 resource(timber,'kg_dry');resource(structure,'kg_dry');resource(woody,'kg_dry');
 const woodA=account(scope,hab,scope+':wood',timber,targetOwner,[parcels.timber]);
 const houseA=account(scope,hab,scope+':structure',structure,targetOwner,[parcels.housing]);
 const woodyA=account(scope,hab,scope+':woodland',woody,targetOwner,[parcels.timber]);
 const standingWood=sum(c.wood_kg)*24.875; // finite 200 quarter-aged equal rotation cells, linear net dry growth
 const woodRoute=scope+':route:wood';boundedRoute(woodRoute,hab,timber,Math.max(...c.fuel_kg));
 const routeCaps=new Map(cl.access.map(a=>[a.id,0]));
 for(let i=0;i<8;i++){
  const p=cl.periods[i],o=l.periods[i],q=i%4;
  const rows=z.target[q];
  const oldRows=rows.map(x=>({x,d:findPrior(i,x.prior)}));
  const remap=new Map(),links=new Map();
  for(const d of p.demands){
   let id=pfx(d.id);
   const matches=oldRows.filter(({x})=>x.prior.population_id===d.population_id&&Object.keys(x.parts).some(r=>r===d.resource_id||(r==='RES:crop_dry'&&d.resource_id==='RES:V120l_crop:cereal')));
   const direct=matches.length===1&&matches[0].d.resource_id===d.resource_id&&d.resource_id!=='RES:potable_water'&&Math.abs(matches[0].d.unmet-d.required)<=1e-4+1e-8*d.required;
   if(direct){
    const prior=matches[0].d;id=prior.id;credit(prior,d.satisfied,scope);
   }else o.demands.push({...d,id,scope,provenance:prov});
   remap.set(d.id,id);
   for(const {d:prior} of matches){const a=links.get(prior.id)??[];a.push(id);links.set(prior.id,a);}
  }
  for(const {x,d} of oldRows){
   const ids=links.get(d.id)??[];assert(ids.length,scope+' missing replacement '+d.id);
   if(!ids.includes(d.id)){
    // Source-screened mass proxy, not original source quantities. No previously credited stock removed.
    assert.equal(d.satisfied,0,scope+' allocated prior');o.demands.splice(o.demands.indexOf(d),1);
   }
   link(o,d.id,ids,x.kind);
  }
  for(const s of p.stocks){const a=ac.get(s.id);o.stocks.push({...s,id:a.id,production_ref:s.production>0?o.id+'|'+a.production_channel:null,provenance:prov});}
  const usage=new Map();
  const use=(id,n)=>usage.set(id,(usage.get(id)??0)+n);
  for(const f of p.allocations){use(f.access_id,f.amount);o.allocations.push({...f,id:pfx(f.id),account_id:pfx(f.account_id),demand_id:remap.get(f.demand_id),access_id:pfx(f.access_id),provenance:prov});}
  for(const f of p.transfers){use(f.access_id,f.amount);o.transfers.push({...f,id:pfx(f.id),from:pfx(f.from),to:pfx(f.to),access_id:pfx(f.access_id),provenance:prov});}
  for(const f of p.conversions)o.conversions.push({...f,id:pfx(f.id),from:pfx(f.from),to:pfx(f.to),provenance:prov});
  for(const [id,n] of usage)routeCaps.set(id,Math.max(routeCaps.get(id),n));
  const fuel=c.fuel_kg[q],repair=c.repair_kg[q],total=c.wood_kg[q];close(total,fuel+repair);
  o.stocks.push({id:woodyA.id,opening:standingWood,production:total,production_ref:o.id+'|'+woodyA.production_channel,closing:standingWood,losses:[],provenance:prov},
   {id:woodA.id,opening:0,production:0,production_ref:null,closing:0,losses:[],provenance:prov},
   {id:houseA.id,opening:c.opening_structure_kg,production:0,closing:c.opening_structure_kg,losses:[{amount:repair,reason:'annualized structural renewal'}],provenance:prov});
  const did=scope+'|'+o.id+':fuel';o.demands.push({id:did,population_id:targetOwner,habitat_id:hab,resource_id:timber,required:fuel,satisfied:fuel,unmet:0,scope,provenance:prov});
  o.allocations.push({id:did+':allocation',account_id:woodA.id,demand_id:did,amount:fuel,access_id:woodRoute,provenance:prov});
  o.conversions.push({id:did+':harvest',from:woodyA.id,to:woodA.id,input:total,output:total,yield:1,basis:'kg_dry/kg_dry',provenance:prov});
  o.conversions.push({id:did+':repair',from:woodA.id,to:houseA.id,input:repair,output:repair,yield:1,basis:'kg_dry/kg_dry',provenance:prov});
 }
 for(const a of cl.access)boundedRoute(pfx(a.id),hab,a.resource_id,routeCaps.get(a.id));
 for(const h of cl.holds)hold(pfx(h.id),h.note);
 hold(scope+':capital_geometry','Separate conditional producer parcels and local delivery throughput only; all coordinates, soils, actual travel, buildings, tool/roof/mineral materials, opening construction, fuel combustion/air, and nutritional compatibility remain unverified.');
 hold(scope+':support_demography','Conditional support humans with age-cohort replacement comparator; real family formation, compatible labour roles, infrastructure and physical housing require adjudication.');
 results.push({id:z.id,kind:z.kind,habitat:hab,status:'conditional_8_quarter_balance',medium,area_km2:sum(Object.values(parcels).filter(Boolean).map(id=>l.ownership.faces.find(x=>x.id===id).area_km2)),parcels,workers:c.workers,additional_humans:c.residents,additional_cattle:z.result.herd,opening_wood_kg:c.opening_structure_kg,wood_kg_year:sum(c.wood_kg),standing_woody_kg:standingWood,conditional_disk_radius_km:Math.sqrt(sum(Object.values(parcels).filter(Boolean).map(id=>l.ownership.faces.find(x=>x.id===id).area_km2))/Math.PI),cart_direct_distance_comparator_km:9,cart_area_comparator_km2:Math.PI*81,opening_construction_days:c.opening_construction_days,quarters:child.quarters,minimum_birth_cohort:z.births,conditional:true});
}
// Independent additional water columns. Each phase uses the existing R2
// verifier and R9 no-bank recruitment account; no old parcel or production.
const fishResults=[];
for(const x of P.fish_plans){
 const scope='R12:fish:'+x.id,hab=scope+':habitat',area=x.area_km2;
 l.habitats.push({id:hab,region_id:x.medium==='marine'?'cold_ocean':'freshwater',area_km2:null,conditional_geometry:true,candidate_verified:false,depth_m:x.depth_m,oxygenated_depth_m:x.oxygenated_m,productive_depth_m:x.productive_m,total_volume_m3:area*1e6*x.depth_m,usable_volume_m3:area*1e6*x.oxygenated_m,productive_volume_m3:area*1e6*x.productive_m,provenance:prov});
 const face=parcel(scope,hab,x.medium,'water_column',area),core=x.core_per_km2*area;
 const plank='SUPPORT:'+scope+':plankton',fish='SUPPORT:'+scope+':fish_core';
 for(const [id,quantity] of [[plank,null],[fish,core]])l.populations.push({id,quantity,unit:'kg_live_wet',habitat_id:hab,role:'conditional_additional_support',nonmandatory:true,candidate_support:true,provenance:prov});
 const z=account(scope,hab,scope+':z','RES:zooplankton_live',plank,[face]),f=account(scope,hab,scope+':f','RES:fish_live',fish,[face]),e=account(scope,hab,scope+':edible','RES:fish_edible',null,[face]);
 const phases=[];
 for(const p of l.periods){
  const q=p.ordinal%4,rr=x.rows.filter(r=>r.period===p.id),n=sum(rr.map(r=>r.kg)),G=Math.min(x.z_rate*.8*.06,x.cap_recruit)*area*x.season[q],Z=x.z_rate*area*x.season[q],C=G*.35,M=G*.25,W=n/.65,net=G-C-M,E=Math.max(0,net-W);
  const phase={core_kg:core,bank_open_kg:0,bank_close_kg:0,bank_cap_kg:0,gross_kg:G,competition_kg:C,background_loss_kg:M,core_replacement_kg:M,migration_net_kg:0,harvest_live_kg:W,expiry_kg:E,opening_kg:core,closing_kg:core,carry_loss_kg:0,available_live_kg:net,accessible_live_kg:net*x.access[q],prior_bank_expiry_kg:0,carry_consumed_kg:0,peak_bound_kg:core+G/13,capacity_kg:area*x.oxygenated_m*1e6*.0001};
  const witness=verifyPhase(phase,x.access[q],0);
  stock(p,z,0,Z,0,[{amount:Z-G/.06,reason:'unconverted plankton flux / protected food-web remainder'}]);
  stock(p,f,core,0,core,[{amount:C,reason:'competing predators (protected)'},{amount:M,reason:'protected core turnover, replaced from recruitment'},{amount:E,reason:'unharvested surplus density turnover; not food'}]);
  stock(p,e,0,0,0);
  conversion(p,scope+'|'+p.id+':recruit',z.id,f.id,G/.06,.06,'kg_live_wet/kg_live_wet');
  conversion(p,scope+'|'+p.id+':harvest',f.id,e.id,W,.65,'kg_edible_wet/kg_live_wet');
  for(const r of rr){
   const d=pd(p.ordinal,r.prior.id);assert(d);credit(d,r.kg,scope);allocation(p,scope+'|'+p.id+'|'+d.id,e,d,r.kg);link(p,d.id,[d.id],'additional exclusive water column, conditional local direct predation');
  }
  phases.push({period:p.id,need:n,phase,witness});
 }
 fishResults.push({id:x.id,area_km2:area,annual_kg:x.annual_kg,core_kg:core,depth_m:x.depth_m,oxygenated_m:x.oxygenated_m,productive_m:x.productive_m,volume_m3:area*1e6*x.depth_m,productive_volume_m3:area*1e6*x.productive_m,phases});
 hold(scope+':access','Standalone conditional producer column, stage-specific recruitment, water quality, real cold/temperate placement and access routes unresolved. Direct predation only; no fishery or fish exports credited.');
}
hold('R12:source_and_rates','All R12 diets are conditional alternatives. Rat sizes and omnivory, insect grain preference, primary grazing requirements and nonexclusive flesh evidence do not establish modeled rates, prey preference behaviour or physical sites. Protected mandatory grazers receive food/water proxy only; age/sex renewal and unquantified mineral/other needs remain held.');
hold('R12:geometry','New field, water-column and woodland parcels are exclusive numerical accounting faces in provisional bookkeeping localities. No claim of actual routes, soils, crop climate, suitable larval/juvenile niches or substrate. Insect warm lush fields require placement correction, not desert validation.');
hold('R12:special','Finite wind-event cadence, galeb-duhr meal events and thought-eater PSP bounds assessed; actual wind mechanism, rock mass/renewal, safe compatible psionic donors, mineral recharge, enchanted manufacture and hosts not certified. No body stock, unsupported magic or demographic attrition credited.');
const validation=validateIntegratedCandidate(l,base);
const deltaStocks=[];
for(let i=0;i<8;i++){
 const p=l.periods[i],stocks=new Map(p.stocks.map(x=>[x.id,x])),ds=new Map(p.demands.map(x=>[x.id,x]));
 for(const s of base.periods[i].stocks){const n=stocks.get(s.id);assert(n);if(JSON.stringify(n)!==JSON.stringify(s))deltaStocks.push({period:p.id,prior:s,after:n});}
 for(const old of base.periods[i].demands){const n=ds.get(old.id),k=p.id+'|'+old.id;if(!n||JSON.stringify(n)!==JSON.stringify(old))assert(changed.has(k),k+' unrecorded change');}
 for(const d of changed.values())if(d.period===p.id){assert(d.replacement_ids.every(id=>ds.has(id)),d.prior.id+' missing link');d.after=d.replacement_ids.map(id=>ds.get(id));}
}
const areaByMedium={};for(const f of l.ownership.faces)areaByMedium[f.medium]=(areaByMedium[f.medium]??0)+f.area_km2;
const surface=sum(Object.entries(areaByMedium).filter(([k])=>['land','marine','freshwater','marine_reserve'].includes(k)).map(([,v])=>v));
const output=root+'v120t_resource_closure_ledger.json.gz',deltaPath=root+'v120t_resource_closure_delta.json.gz';
function emit(p,x,gz=false){const raw=JSON.stringify(x,null,gz?0:2)+(gz?'':'\n');const b=gz?zlib.gzipSync(raw,{mtime:0,level:9}):Buffer.from(raw);if(write)fs.writeFileSync(p,b);else assert(b.equals(fs.readFileSync(p)),p+' reproduction');}
emit(output,l,true);emit(deltaPath,{demands:[...changed.values()],stocks:deltaStocks},true);
const residue={},residualRows=[],popById=new Map(l.populations.map(p=>[p.id,p])),resById=new Map(l.resources.map(r=>[r.id,r]));
for(const p of l.periods.slice(4))for(const d of p.demands){
 const x=popById.get(d.population_id),klass=x.census_interval?'mandatory':x.reference_only?'historical_reference_support':'selected_support',k=d.resource_id+'|'+klass;
 if(d.unmet===null||d.unmet>1e-8*Math.max(1,d.required)){
  const a=residue[k]??{resource_id:d.resource_id,unit:resById.get(d.resource_id).unit,identity_class:klass,finite_unmet:0,finite_rows:0,unknown_rows:0};
  if(d.unmet===null)a.unknown_rows++;else{a.finite_rows++;a.finite_unmet+=d.unmet;}
  residue[k]=a;residualRows.push({period:p.id,id:d.id,population:d.population_id,resource:d.resource_id,klass,scope:d.scope,unmet:d.unmet});
 }
}
const indexPath=root+'v120t_resource_closure_residual.json.gz';emit(indexPath,residualRows,true);
const report={version:'V120t',parent:'V120s',active:'V120h',mandatory:'V119w',plan:{path:plan,sha256:sha(plan)},ledger:{path:output,sha256:sha(output)},delta:{path:deltaPath,sha256:sha(deltaPath)},residual_index:{path:indexPath,sha256:sha(indexPath)},results,fishResults,fishReuse,validation,residual_by_resource_identity:residue,areaByMedium,planetary_surface_km2:surface,radius_km:Math.sqrt(surface/(4*Math.PI)),additional_humans:sum(results.map(r=>r.additional_humans??0)),additional_cattle:sum(results.map(r=>r.additional_cattle??0)),reused_forage_kg_year:sum(P.transfers.filter(x=>x.period.startsWith('Y1')).map(x=>x.delivered_kg)),reused_forage_work_days_year:sum(P.transfers.filter(x=>x.period.startsWith('Y1')).map(x=>x.work_days)),reused_fish_kg_year:sum(fishReuse.slice(4).map(x=>x.kg)),physical_accommodation:false,periodic_global_balance:false,minimum_proven:false,approved_nonreplacement_exception:true};
emit(root+'v120t_resource_closure.json',report);console.log('PASS integrated accounting',surface,report.radius_km,areaByMedium,report.additional_humans,report.additional_cattle);
