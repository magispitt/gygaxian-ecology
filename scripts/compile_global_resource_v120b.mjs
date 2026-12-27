import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
import {validateGlobalLedger,mi2} from './lib/global_resource_v120b.mjs';
const rec='research/reconciliation/', read=p=>JSON.parse(fs.readFileSync(p)), sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),write=process.argv.includes('--write');
const paths=['v119w_mandatory_census','v119w_support_ledger','v119r_geographic_constraints','v119q_regional_atlas','v119s_capacity_ledgers','v119x_gibberling_ecology','v119y_aquatic_ecology','v119z_forest_ecology','v120a_agriculture','v119b_nutrition_assignments','v119b_reference_food_detail','v119v_production','v119m_spatial_forest'].map(x=>rec+x+'.json');
const [W,WS,G,Q,S,X,Y,Z,A,oldA,oldF,construct,M]=paths.map(read),inputs=new Set(paths);
const terrestrialRevised=process.argv.includes('--prey-v120g'), terrestrialPath=rec+'v120g_terrestrial_prey.json', Terrestrial=terrestrialRevised?read(terrestrialPath):null;
const freeRevised=terrestrialRevised||process.argv.includes('--free-v120f'), freePath=rec+'v120f_free_agriculture.json', Free=freeRevised?read(freePath):null;
const ownerRevised=freeRevised||process.argv.includes('--owner-v120e'), forestRevised=ownerRevised||process.argv.includes('--forest-v120d'), revised=forestRevised||process.argv.includes('--marine-v120c'), version=terrestrialRevised?'V120g':freeRevised?'V120f':ownerRevised?'V120e':forestRevised?'V120d':revised?'V120c':'V120b', stem=version.toLowerCase(), marinePath=rec+'v120c_marine_trophic.json', C=revised?read(marinePath):null,forestPath=rec+'v120d_forest_trophic.json',D=forestRevised?read(forestPath):null,ownerPath=rec+'v120e_owner_economy.json',E=ownerRevised?read(ownerPath):null;
if(terrestrialRevised){inputs.add(terrestrialPath);inputs.add(rec+'v120f_global_resource.json');}
if(freeRevised){inputs.add(freePath);inputs.add(rec+'v120e_global_resource.json');}
if(revised){inputs.add(marinePath);inputs.add(rec+'v120b_global_resource.json');}
if(forestRevised){inputs.add(forestPath);inputs.add(rec+'v120c_global_resource.json');}
if(ownerRevised){inputs.add(ownerPath);inputs.add(rec+'v120d_global_resource.json');}
const part=(field)=>W.parts.filter(p=>p[field]).flatMap(p=>{assert.equal(sha(p.path),p.sha256);inputs.add(p.path);return read(p.path)[field]});
const pools=part('pools'),base=new Map(pools.map(p=>[p.id,p])),profiles=part('profiles').filter(p=>p.id),obligations=part('obligations'),supportRoutes=part('routes');
assert.equal(base.size,W.reference.pool_count);assert.equal(profiles.length,693);
const src=(id,ref,evidence)=>({id,ref,evidence}),pv=['W','MODEL'];
const l={schema:'GE-RESOURCE-1',scenario_id:version+'_reference',exclusive_set:version+'_global',census_ref:paths[0],sources:[src('W',paths[0],'immutable V119w reference membership and typed pools; alternatives separately indexed'),src('GEO',paths[2]+'; '+paths[3]+'; '+paths[4],'conditional accounting atlas and layer holds, not physical placement'),src('MODEL','docs/GLOBAL_RESOURCE_V120B.md','conditional merge; no new production or area; audit rates expressly provisional'),src('HIST',paths[9]+'; '+paths[10],'V119b rate-only proxies; never reuse old slot totals'),src('MM','MM2e TSR2140 1994 pp29,99,102,104,131,155,179,206,207,251,255,293,305,341,367; SHA256 '+W.source_sha256,'fresh extracted relevant prose; table statistical values retained; no fresh page-image review'),src('TABLE',paths[9],'inherited catalogue diet labels, not fresh page inspection; rate and quantities unknown'),src('PRODUCTION',paths[11],'conditional historic construction, no new maintenance rates')],regions:[],habitats:[],populations:[],resources:[],accounts:[],access:[],parameters:[],dependencies:[],holds:[],periods:Array.from({length:8},(_,i)=>({id:'Y'+Math.floor(i/4)+'Q'+(i%4+1),ordinal:i,season:['winter','spring','summer','autumn'][i%4],days:i%4===3?92:91,stocks:[],demands:[],allocations:[],conversions:[],transfers:[],native_periods:[]})),ownership:{faces:[...G.faces.map(f=>({id:f.id,area_km2:f.area_sq_mi*mi2,medium:f.medium})),{id:G.unlocated_reserve.id,area_km2:G.unlocated_reserve.area_sq_mi*mi2,medium:'marine_reserve'}],claims:[],workers:[]}};
const faces=new Map(l.ownership.faces.map(f=>[f.id,f.area_km2]));
const add=(kind,x)=>{const old=l[kind].find(v=>v.id===x.id);if(old){if(kind==='resources'){assert.equal(old.unit,x.unit);assert.equal(old.kind,x.kind);old.provenance=[...new Set([...old.provenance,...x.provenance])];return old;}if(kind==='regions'){old.provenance=[...new Set([...old.provenance,...x.provenance])];return old;}throw Error('duplicate '+kind+' '+x.id);}l[kind].push(x);return x;};
const region=id=>add('regions',{id,provenance:['GEO','MODEL']});
const h=(id,r)=>{region(r);return add('habitats',{id,region_id:r,area_km2:null,provenance:['GEO','MODEL'],note:'No measured habitat or supply capacity; demand only'});};
const claim=(owner,habitat,face,start,end,purpose)=>{if(end-start<=1e-8)return;const id=face+':'+purpose+':'+start.toFixed(6)+'-'+end.toFixed(6);l.ownership.claims.push({id,owner,habitat_id:habitat,face_id:face,start,end,purpose,provenance:['GEO','MODEL']});};
const all=(o,h,f,p)=>claim(o,h,f,0,faces.get(f),p);
const refY=revised?C.scenario_results.find(x=>x.id===C.selected_reference_id):Y.scenario_results.find(x=>x.id==='reference'),refZ=forestRevised?D.scenarios.find(x=>x.id===D.selected_reference_id):Z.scenarios.find(x=>x.id==='reference'),refA=terrestrialRevised?Terrestrial.scenarios.find(x=>x.id===Terrestrial.selected_reference_id):freeRevised?Free.scenarios.find(x=>x.id===Free.selected_reference_id):A.scenarios.find(x=>x.id==='reference');
const freeWaterIds=new Set(freeRevised?refA.water_population_ids:[]);
const refE=ownerRevised?E.scenarios.find(x=>x.id===E.selected_reference_id):null;
const selection=[['V119y',refY],['V119z',refZ],['V120a',refA],...(ownerRevised?[['V120e',refE]]:[])];
for(const x of refY.habitats){const id=x.id;if(id==='marine_reserve'){all('V119y',id,G.unlocated_reserve.id,'reserved');continue;}for(const column of x.column_refs||[]){const f=column.replace('aquatic:face:',''),area=faces.get(f);let start=0,end=area;if(id==='marine_shelf')end=area*.7;if(id==='marine_deep')start=area*.7;claim('V119y',id,f,start,end,id==='marine_deep'?'deep-water-column':id==='marine_shelf'?'shelf-water-column':'water-column');}}
for(const c of refZ.compartments){const f=c.id,id='surface:face:'+f,area=faces.get(f);claim('V119z',id,f,0,c.wild_area_km2,'wild');claim('V119z',id,f,c.wild_area_km2,area,'crop');}
const land=refA.land;
if(ownerRevised){
 const habitat='surface:face:temperate_mixed:ringfenced_human',oldClaim='temperate_mixed:reserved:'+Number(0).toFixed(6)+'-'+land.human_ringfence.toFixed(6);
 let start=0;
 for(const purpose of ['crop','pasture','water','reserved']){
   const end=purpose==='reserved'?land.human_ringfence:start+refE.bounds.land[purpose];
   const before=l.ownership.claims.length;claim('V120e',habitat,'temperate_mixed',start,end,purpose);
   if(l.ownership.claims.length>before)l.ownership.claims.at(-1).parent_claim_id=oldClaim;
   start=end;
 }
 assert(Math.abs(refE.bounds.land.total-land.human_ringfence)<1e-6);
}else claim('V120a','surface:face:temperate_mixed:ringfenced_human','temperate_mixed',0,land.human_ringfence,'reserved');claim('V120a','conditional:free_farm','temperate_mixed',land.human_ringfence,land.human_ringfence+land.crop,'crop');claim('V120a','conditional:free_farm','temperate_mixed',land.human_ringfence+land.crop,land.human_ringfence+land.crop+land.pasture,'pasture');if(freeRevised)claim('V120a','conditional:free_farm','temperate_mixed',land.human_ringfence+land.crop+land.pasture,land.human_ringfence+land.crop+land.pasture+land.water,'water');claim('V120a','conditional:free_wild','temperate_mixed',land.human_ringfence+land.crop+land.pasture+(land.water||0),land.face,'wild');
for(let i=0;i<8;i++)claim('V120a','surface:face:wemic_range:tribe'+i,'wemic_range',land.wemic*i/8,land.wemic*(i+1)/8,'wild');
for(const w of refA.labourProviders){const p=base.get(w.pool);l.ownership.workers.push({id:'LABOUR:'+w.pool,owner:'V120a',pool_id:w.pool,start:w.start,end:w.start+w.workers,pool_n:p.n,eligible:w.eligible,provenance:freeRevised?['W','MODEL','V120a:V120F_MM','V120a:V120F_ANALOGUE']:['W','MODEL']});}
if(ownerRevised)for(const w of refE.bounds.workers){const p=base.get(w.pool);assert(p.id.startsWith('OWNER/human/adult_'));assert(!p.id.endsWith('captives'));l.ownership.workers.push({id:'LABOUR:'+w.pool,owner:'V120e',pool_id:w.pool,start:w.start,end:w.start+w.workers,pool_n:p.n,eligible:w.eligible,provenance:['W','MODEL']});}
const scopeMap=new Map(),modelSources={};
const lateDays=[];
for(const [owner,r] of selection){
 assert.equal(sha(r.ledger),r.sha256);inputs.add(r.ledger);
 const d=JSON.parse(zlib.gunzipSync(fs.readFileSync(r.ledger)));validateResourceLedger(d);
 assert.equal(d.census_ref,paths[0]);modelSources[owner]={ledger:r.ledger,sha256:r.sha256,scenario_id:d.scenario_id,conditional_pass:r.conditional_pass,native_calendar:d.periods.map(p=>({id:p.id,days:p.days}))};
 const pre=id=>owner+':'+id,prov=x=>({...x,provenance:x.provenance.map(pre)});
 for(const s of d.sources)add('sources',{...s,id:pre(s.id),local_id:s.id});
 for(const k of ['regions','habitats','resources','populations','accounts','access','parameters','dependencies','holds']){
  for(const local of d[k]){
   const x=prov(local);
   if(['parameters','dependencies','holds','access'].includes(k)){x.local_id=x.id;x.id=pre(x.id);}
   if(k==='populations'){
    x.model_owner=owner;
    if(!x.id.startsWith('SUPPORT:')){
     const i=x.census_interval||{pool_id:x.id,start:0,n:x.quantity},bp=base.get(i.pool_id);assert(bp,'missing V119w pool '+i.pool_id);
     x.census_interval={...i,pool_n:bp.n};let entry=scopeMap.get(bp.id);if(!entry){entry={owner,population_ids:[]};scopeMap.set(bp.id,entry);}assert.equal(entry.owner,owner);entry.population_ids.push(x.id);
    }
   }
   if(owner==='V120e'&&k==='habitats'){
    const old=l.habitats.find(h=>h.id===x.id);
    if(old){assert.equal(old.region_id,x.region_id);assert.equal(old.area_km2,x.area_km2);continue;}
   }
   if(k==='accounts'){
    const parcels=l.ownership.claims.filter(c=>c.owner===owner&&c.habitat_id===x.habitat_id);
    let relevant=parcels;
    if(x.habitat_id==='conditional:free_farm'||x.habitat_id==='surface:face:other_forest'){
     const purpose=x.resource_id==='RES:crop_dry'?'crop':x.resource_id==='RES:ag_worker_day'?null:freeRevised&&x.habitat_id==='conditional:free_farm'&&['RES:potable_water','RES:free_raw_water'].includes(x.resource_id)?'water':x.habitat_id==='conditional:free_farm'?'pasture':'wild';
     if(purpose)relevant=parcels.filter(c=>c.purpose===purpose);
    }
    if(owner==='V120e'){
     const purpose=x.resource_id==='RES:crop_dry'?'crop':x.resource_id==='RES:ag_worker_day'?null:['RES:potable_water','RES:owner_raw_water'].includes(x.resource_id)?'water':'pasture';
     relevant=purpose?parcels.filter(c=>c.purpose===purpose):[];
    }
    x.owner=owner;x.local_stock_key=x.stock_key;x.parcel_ids=relevant.map(c=>c.id);
    // Explicit separate seed lot is a transfer destination, not a second harvest.
    const lane=['STOCK:free:seed','STOCK:owner:seed'].includes(x.id)?'seed':'main';
    x.lot_lane=lane;x.physical_lot=[x.habitat_id,x.resource_id,lane].join('|');x.stock_key=x.physical_lot;
    x.production_channel=relevant.length?relevant.map(c=>c.id).sort().join('+')+'|'+x.resource_id:null;
    if(x.resource_id==='RES:ag_worker_day'){x.worker_claim_ids=l.ownership.workers.filter(w=>w.owner===owner).map(w=>w.id);x.production_channel='worker-intervals:'+x.worker_claim_ids.join('+');}
    if(lane==='seed')x.production_channel=null;
   }
   add(k,x);
  }
 }
 const localAccounts=new Map(l.accounts.filter(a=>a.owner===owner).map(a=>[a.id,a]));
 for(const [i,p] of d.periods.entries()){
  const g=l.periods[i];assert.equal(p.season,g.season);assert(p.days<=g.days);
  g.native_periods.push({owner,id:p.id,days:p.days});
  for(const s of p.stocks){const a=localAccounts.get(s.id);g.stocks.push({...prov(s),local_production_ref:s.production_ref,production_ref:s.production>0?g.id+'|'+a.production_channel:null});}
  for(const k of ['demands','allocations','conversions','transfers'])for(const row of p[k]){
   const x=prov(row);x.local_id=x.id;x.id=pre(x.id);if(x.access_id)x.access_id=pre(x.access_id);if(x.demand_id)x.demand_id=pre(x.demand_id);g[k].push(x);
  }
  if(g.days>p.days){
   // Preserve historical flows exactly; conservatively add the unmodelled recurring physical food day, no new harvest.
   const rmap=new Map(d.resources.map(x=>[x.id,x]));
   for(const dem of p.demands){const r=rmap.get(dem.resource_id);if(dem.required>0&&dem.calendar_days!==g.days&&['kg_edible_wet','kg_dry'].includes(r.unit)){
    const extra=dem.required*(g.days-p.days)/p.days;g.demands.push({...prov(dem),id:pre(dem.id)+':calendar_extra',local_id:null,required:extra,satisfied:0,unmet:extra,calendar_extra:true});lateDays.push({owner,period:g.id,resource_id:dem.resource_id,required:extra});
   }}
  }
 }
}
// Unscoped pools retain exactly one census interval and original typed identity.
const units=p=>['living_individual','swarm_insect'].includes(p.stock_class)?'individual':'unit';
for(const p of pools)if(!scopeMap.has(p.id)){
 const hab=p.region==='stipulated_human_region'?'surface:face:temperate_mixed:ringfenced_human':'uncredited:'+p.region;
 if(!l.habitats.some(x=>x.id===hab))h(hab,p.region);
 add('populations',{id:p.id,role:p.role,quantity:p.n,unit:units(p),habitat_id:hab,census_interval:{pool_id:p.id,start:0,n:p.n,pool_n:p.n},original_site:p.site,original_region:p.region,model_owner:'V120b-audit',provenance:pv});
 scopeMap.set(p.id,{owner:'V120b-audit',population_ids:[p.id]});
}
const res=(id,unit)=>add('resources',{id,unit,kind:'physical',provenance:['MODEL','HIST']});
for(const [id,unit] of [['RES:potable_water','litre'],['RES:brain_victim_equivalent','individual'],['RES:humanoid_flesh','kg_edible_wet'],['RES:psionic_point','unit'],['RES:mineral_food','kg_dry'],['RES:enchanted_metal','unit'],['RES:corpse_food','kg_edible_wet'],['RES:blood_food','kg_edible_wet'],['RES:magical_dependency','unit'],['RES:substrate_dry','kg_dry'],['RES:unknown_food','unit'],['RES:maintenance','unit'],['RES:habitat_water','m3'],['RES:subterranean_primary_input','kg_dry'],['RES:construction_service','creator_day']])res(id,unit);
const popMap=new Map(l.populations.map(x=>[x.id,x])),profileRates=new Map(),F=new Map(oldF.map(x=>[x.id,x]));
for(const a of oldA){const f=F.get(a.id);if(a.n>0&&f?.n>0&&a.kind!=='associated_individuals'&&(!profileRates.has(a.profile)||a.id===a.profile))profileRates.set(a.profile,{a,f});}
const special={
 V5004:['RES:magical_dependency',21,'Consumes magic; rate and generator unknown'],S0038:['RES:psionic_point',29,'Psionic energy and nearby eligible donor; rate unknown'],S0126:['RES:mineral_food',99,'Earth/metal/gems; composition and intake unresolved'],S0132:['RES:mineral_food',102,'Mineral diet; quantity and access unresolved'],S0133:['RES:habitat_water',104,'Clean water, not edible biomass; quality/renewal unknown'],S0169:['RES:corpse_food',131,'Corpse feeding; avoid double credit from current living pools'],S0170:['RES:corpse_food',131,'Corpse feeding; aquatic access and decay'],S0171:['RES:corpse_food',131,'Corpse feeding; source and turnover'],S0223:['RES:blood_food',174,'Blood source/host compatibility and rate unquantified'],S0269:['RES:psionic_point',207,'Mental energy/host and fungal origin, no biological food proxy'],S0301:['RES:blood_food',233,'Blood diet/alternate phase; identity already conditional'],S0320:['RES:brain_victim_equivalent',251,'Brains preferred from thinking creatures; no published ration; tadpoles also fed brains'],S0323:['RES:blood_food',254,'Blood; donor recovery unknown'],V6A007:['RES:psionic_point',255,'Mental energy, patch rather than individual'],S0366:['RES:substrate_dry',291,'Sun and soil, not prey'],S0374:['RES:magical_dependency',293,'Soil, water and memories; no calorie equivalent'],S0375:['RES:substrate_dry',293,'Soil and water; no calorie equivalent'],S0391:['RES:mineral_food',305,'Metal and ore; stock depletion and trade'],V10A001:['RES:blood_food',332,'Blood; host recovery and rate'],S0449:['RES:psionic_point',341,'3 PSP/hour source rate; access to psionic donor/spell power unknown'],S0484:['RES:mineral_food',367,'Stone/minerals, native Earth-plane supply; Prime visit separate'],S0485:['RES:enchanted_metal',367,'Enchanted metal maintenance even after growth; amount/frequency unknown'],V49A006:['RES:blood_food',364,'Blood; rate and host unquantified'],S0228:['RES:humanoid_flesh',179,'Only raw humanoid flesh, humans preferred; bodies from illithids source-supported, no supply credit']};
// Other nonstandard diet classes explicitly carried from inherited V119b table labels.
const inheritedSpecial={S0125:['RES:habitat_water',99,'Air medium; not potable water or food'],S0127:['RES:substrate_dry',100,'Combustible material; fuel renewal unknown'],S0128:['RES:habitat_water',100,'Liquid medium/quantity unknown'],S0130:['RES:magical_dependency',101,'Wind; circulation and planar connection'],V6A035:['RES:magical_dependency',101,'Fire/heat supply'],S0147:['RES:magical_dependency',null,'Emotional energy, eligible sources unknown'],S0148:['RES:magical_dependency',null,'Emotional energy'],S0270:['RES:magical_dependency',207,'Larval emotional energy and host'],V7A002:['RES:maintenance',null,'Assimilation, host and production'],V6A005:['RES:magical_dependency',255,'Heat and growth, no unpriced energy generation credit'],V6A006:['RES:habitat_water',255,'Moisture and substrate, host production unknown'],S0327:['RES:magical_dependency',null,'Dweomer; magical source not established'],S0353:['RES:blood_food',null,'Living plasma; no edible-meat equivalence'],S0396:['RES:magical_dependency',null,'Living beings; transformative/energy requirements'],S0455:['RES:substrate_dry',null,'Photosynthesis and soil/water/light, not free food output'],S0494:['RES:corpse_food',null,'Carrion source/decay'],V49A007:['RES:substrate_dry',null,'Books; paper resource/production rate'],S0321:['RES:humanoid_flesh',null,'Man-eater label, exclusive diet or rate not established'],S0035:['RES:unknown_food',null,'Insectivore; prey type and insect recruitment'],S0151:['RES:unknown_food',null,'Insectivore; prey type and insect recruitment']};
Object.assign(special,inheritedSpecial);
const freshPages=new Set([29,99,102,104,131,155,179,206,207,251,255,293,305,341,367]);
const specialEvidence=s=>[freshPages.has(s[1])&&!Object.values(inheritedSpecial).includes(s)?'MM':'TABLE','MODEL'];
const reg=[];
const demand=(population,resource,annual,reason,evidence=['MODEL','HIST'],opts={})=>{
 const x=popMap.get(population);assert(x);const id='AUDIT:'+population+':'+resource;
 add('dependencies',{id,population_id:population,resource_id:resource,status:annual===null?'unresolved':'provisional',note:reason,provenance:evidence});
 for(const p of l.periods){const required=annual===null?null:annual*p.days/365;p.demands.push({id:p.id+':'+id,population_id:population,resource_id:resource,habitat_id:x.habitat_id,required,satisfied:0,unmet:required,provenance:evidence,audit:true,...opts});}
 return id;
};
const note=(population,resource,reason,evidence=['MODEL','W'])=>{const id='HOLD:'+population+':'+resource;const prior=l.dependencies.find(x=>x.id===id);if(prior){prior.note+='; '+reason;prior.provenance=[...new Set([...prior.provenance,...evidence])];}else add('dependencies',{id,population_id:population,resource_id:resource,status:'unresolved',note:reason,provenance:evidence});return id;};
const foodResource={crop:'RES:crop_dry',forage:'RES:forage_dry',wild:'RES:animal_edible',managed:'RES:managed_animal_edible',fish:'RES:fish_edible',plankton:'RES:plankton_edible'};
const adultEnergy=3650;
const ownerHuman=p=>p.id.startsWith('OWNER/human/');
const ownerGrim=p=>p.id.startsWith('OWNER/grimlock/');
const stageFactor=p=>p.stage==='juvenile'?.5:1;
const historicalBrain=oldF.find(x=>x.id==='CEN-0020').annual.brain_victims;
for(const p of pools){
 const m=scopeMap.get(p.id),ids=m.population_ids,s=special[p.profile],a=profileRates.get(p.profile),row={pool_id:p.id,n:p.n,stock_class:p.stock_class,profile:p.profile,region:p.region,plane:p.plane,mechanism:m.owner==='V120b-audit'?'unresolved':'existing_conditional_ledger',model_owner:m.owner,population_ids:ids,dependencies:[],source:p.source};
 // Special needs on an already-accounted pool are refinement holds, not additive duplicate dietary mass.
 if(s){for(const id of ids){
   if(m.owner==='V120b-audit'&&!ownerGrim(p)&&p.id!=='OWNER/illithid/adult'){
    const exact=p.profile==='S0449'&&p.stock_class==='living_individual'?p.n*3*24*365:null;
    row.dependencies.push(demand(id,s[0],exact,s[2],specialEvidence(s)));
   }else if(!ownerGrim(p)&&p.id!=='OWNER/illithid/adult')row.dependencies.push(note(id,s[0],s[2]+'; existing mass proxy is not proof of this specialized diet',specialEvidence(s)));
  }
  row.special={resource_id:s[0],page:s[1],requirement:s[2],evidence:specialEvidence(s)[0]};if(m.owner==='V120b-audit')row.mechanism='specialized_dependency';
 }
 if(ownerRevised&&m.owner==='V120e'){
  const resources=[...new Set(l.periods.flatMap(q=>q.demands.filter(d=>d.population_id===p.id&&d.id.startsWith('V120e:')).map(d=>d.resource_id)))];
  for(const resource of resources){const id='AUDIT:'+p.id+':'+resource;add('dependencies',{id,population_id:p.id,resource_id:resource,status:'provisional',note:'V120e conditional owner ledger; exact mandatory pool preserved; unverified and unknown inputs held',provenance:['V120e:MODEL','W']});row.dependencies.push(id);}
  row.mechanism='owner_conditional_ledger';
 }else if(ownerHuman(p)){
  const eq=p.n*stageFactor(p);
  row.dependencies.push(demand(p.id,'RES:crop_dry',eq*adultEnergy*.8/14,'Conditional grain-forward 80% of V119b human energy; juvenile .5 adult equivalent, no farm output credited'));
  row.dependencies.push(demand(p.id,'RES:managed_animal_edible',eq*adultEnergy*.2/6,'Illustrative remaining energy in wet animal-food equivalent, not proof of diet or exclusive requirement'));
  row.mechanism='owner_food_uncredited';
 }else if(ownerGrim(p)){
  row.dependencies.push(demand(p.id,'RES:humanoid_flesh',p.n*stageFactor(p)*adultEnergy/6,'Historical humanoid energy proxy reallocated to source-required raw humanoid flesh, no generic livestock substitute',['MM','HIST','MODEL']));row.mechanism='owner_flesh_uncredited';
 }else if(p.id==='OWNER/illithid/adult'){
  row.dependencies.push(demand(p.id,'RES:brain_victim_equivalent',historicalBrain,'V119b conditional adult victim-equivalent frequency, not source rate; current living mandatory identities cannot be consumed',['MM','HIST','MODEL']));row.mechanism='owner_brains_uncredited';
 }else if(m.owner==='V120b-audit'&&!s){
  if(['living_individual','swarm_insect'].includes(p.stock_class)&&a){
   const diet=a.a.source_diet||'',rate=a.f.annual,ordinary=/(omnivor|herbivor|carnivor|scaveng|vegetar)/i.test(diet)&&!/(blood|brain|corpse|human flesh|special|energy|magic|or mineral)/i.test(diet);
   const positive=Object.keys(foodResource).some(k=>rate[k]>0);
   if(ordinary&&positive){
    // Scale only independently typed V119w individuals, never historical slots. Some rates
    // are extremely speculative (e.g. small animals); all are unmet proxy screens.
    const k=p.n/a.f.n*stageFactor(p);
    for(const [key,r] of Object.entries(foodResource))if(rate[key]>0)row.dependencies.push(demand(p.id,r,rate[key]*k,'Uncredited V119b same-profile '+a.a.basis+'; stage factor conditional; site/production/access unknown'));
    row.mechanism='uncredited_diet_proxy';
   }
  }
  if(row.mechanism==='unresolved')row.dependencies.push(demand(p.id,p.stock_class==='living_individual'||p.stock_class==='swarm_insect'?'RES:unknown_food':'RES:maintenance',null,'No independent credible resource rate for this typed pool/phase, no zero-demand assertion'));
 }
 // Every pool's dependencies include water/medium or appropriate phase maintenance.
 for(const id of ids){
  const local=popMap.get(id);
  if(freeRevised&&freeWaterIds.has(id)){row.dependencies.push(note(id,'RES:habitat_water','V120f local conditional drinking/domestic water screen; actual access and physiology not verified'));}
  else if(ownerRevised&&m.owner==='V120e'&&ownerHuman(p)){/* local proprietor demand includes potable and domestic water; no duplicate audit */}
  else if(ownerHuman(p)||p.taxon==='GROUP:HUMAN'&&p.stock_class==='living_individual'){
   row.dependencies.push(demand(id,'RES:potable_water',local.quantity*stageFactor(p)*3*365,'Illustrative drinking-water service: 3 L/adult-equivalent/day, not a physiological or world capacity measurement'));
  }else if(p.stock_class==='living_individual'||p.stock_class==='swarm_insect'){
   row.dependencies.push(note(id,'RES:habitat_water','Species-specific drinking, moisture, aquatic oxygen or medium requirements unknown; no potable water credit'));
  }else row.dependencies.push(note(id,'RES:maintenance','Nonliving/temporary/egg/collective/object phase: upkeep, incubation, recurrence or creator dependency not automatically zero; historical phase is not living stock'));
 }
 if(p.site?.startsWith('subsurface:')||p.region==='mountain'&&p.site?.includes('cave')){
  for(const id of ids)row.dependencies.push(note(id,'RES:subterranean_primary_input','No verified underground primary production, ventilation, darkness adaptation, organic import or access link; no free fungal output'));
 }
 row.dependencies=[...new Set(row.dependencies)];reg.push(row);
}
for(const x of l.populations.filter(p=>p.id.startsWith('SUPPORT:'))){note(x.id,'RES:habitat_water','Conditional support water/oxygen/medium and actual identity/renewal unverified');
 if(!freeRevised&&x.id==='SUPPORT:conditional:free_farm:cattle_analogue')demand(x.id,'RES:potable_water',x.quantity*40*365,'Illustrative 40 L/opening head/day, 20–60 sensitivity; actual stage/temperature/access unresolved; no water production credited');
}
add('dependencies',{id:'GLOBAL:forest_crop_labour',population_id:null,resource_id:'RES:ag_worker_day',status:'unresolved',note:'Forest crop workforce, seed and haulage require separate verified support; no V120a worker overlap or creator-day equivalence',provenance:pv});
// No fictitious zero stock account for an unknown physical supply. Unsatisfied demand stands without allocation.
for(const [id,noteText] of Object.entries({source_overlap:'V119x prey accounts superseded by V119z; not added. Historic V119x and V119m failure outcomes remain.',calendar:'365-day global periods; land native 364-day years retained; extra autumn food demand held unmet, no extra wild harvest nor labour service assumed.',subsurface:'V119s geometric examples not production. No underground sunlight/chemosynthesis/fungal yield or ventilation credited; import routes unknown.',forest_crop:'V119z conditional 1% other forest crop parcel has no verified staffing/seed/haulage. Preserve conditional production with separate unresolved labour obligation; V120a workers cannot also be used.',water:'Water draw, aquifer/runoff, quality, seasonal availability, crop irrigation, livestock watering, aquatic oxygen and subterranean air are not established. Drinking proxies only for humans, no supply credit.',owner_conversion:'Illithid brain demand and grimlock flesh demand may use the same eligible future victim body through one anatomically distinct conversion; no actual bodies, eligible deaths, sustainable recruits or transport allocated. Do not consume opening mandatory stock.',construct:'Historical 99 constructs / 8,663,100 gp / 10,501 creator-days are alternative pre-opening requirements, not annual cost or worker-days. Actual maintenance/creators/materials/energy unresolved.',cross_ledger:'No new trade, shared routes, resource substitution, or producer credit across domains. Prior local transfers/conversions conserved; cross-domain eligibility and stocks held. Cannot reuse protected mortality/carrion/unused quota.',wildlife:'All additional support rows are expected functional analogue stocks or live biomass; actual species identity, water, competition, forage and sustainable renewal unresolved. No mandatory overlap credit.',unassigned:'No physical route to cold freshwater, S0392 or extraplanar supplies; preserve reserve, no new area.'}))add('holds',{id:'GLOBAL:'+id,status:'unresolved',note:noteText,provenance:pv});
const profileAudit=profiles.map(p=>({profile:p.id,name:p.name,source:p.source,scope_ids:p.scopes,claim_ids:p.claim_ids,mandatory_pool_ids:reg.filter(x=>x.profile===p.id).map(x=>x.pool_id),status:reg.some(x=>x.profile===p.id)?'allocated_pool_resource_audit':'unallocated_or_identity_linked_requirement_held',special:special[p.id]||null}));
assert.equal(profileAudit.length,693);
const validation=validateGlobalLedger(l);assert.equal(validation.mandatory_pools,W.reference.pool_count);assert(!validation.all_finite_demands_met);
const sum=(xs)=>xs.reduce((a,b)=>a+b,0);
const totals={},byRegionPlane={},production={},firstPeriod=l.periods[4],lastPeriod=l.periods[7],accountMap=new Map(l.accounts.map(x=>[x.id,x]));
for(const p of l.periods.slice(4)){for(const d of p.demands){const x=popMap.get(d.population_id),k=[x.model_owner,x.id.startsWith('SUPPORT:')?'support':'mandatory',d.resource_id].join('|'),b=totals[k]??={required:0,satisfied:0,unmet:0,unknown:0,rows:0};b.rows++;if(d.required===null)b.unknown++;else{b.required+=d.required;b.satisfied+=d.satisfied;b.unmet+=d.unmet;}
 const original=x.census_interval?base.get(x.census_interval.pool_id):null,zone=[original?.plane||'Prime Material (conditional support)',original?.region||l.habitats.find(h=>h.id===x.habitat_id).region_id,d.resource_id,x.id.startsWith('SUPPORT:')?'support':'mandatory'].join('|'),t=byRegionPlane[zone]??={required:0,satisfied:0,unmet:0,unknown:0};
 if(d.required===null)t.unknown++;else{t.required+=d.required;t.satisfied+=d.satisfied;t.unmet+=d.unmet;}}
 for(const s of p.stocks){const a=accountMap.get(s.id),k=a.owner+'|'+a.resource_id,b=production[k]??={opening:0,production:0,closing:0,losses:0,conversion_inputs:0,conversion_outputs:0,allocated:0};if(p===firstPeriod)b.opening+=s.opening;if(p===lastPeriod)b.closing+=s.closing;b.production+=s.production;b.losses+=sum(s.losses.map(x=>x.amount));}
 for(const c of p.conversions){const a=accountMap.get(c.from),b=accountMap.get(c.to);production[a.owner+'|'+a.resource_id].conversion_inputs+=c.input;production[b.owner+'|'+b.resource_id].conversion_outputs+=c.output;}
 for(const a of p.allocations){const x=accountMap.get(a.account_id);production[x.owner+'|'+x.resource_id].allocated+=a.amount;}
}
const support=l.populations.filter(p=>p.id.startsWith('SUPPORT:')).map(p=>({id:p.id,owner:p.model_owner,habitat_id:p.habitat_id,role:p.role,opening_quantity:p.quantity,unit:p.unit,source:p.provenance,opening_live_accounts:l.accounts.filter(a=>a.population_id===p.id).map(a=>({id:a.id,initial_live_kg:l.periods[0].stocks.find(s=>s.id===a.id).opening,assessment_opening_live_kg:l.periods[4].stocks.find(s=>s.id===a.id).opening,assessment_closing_live_kg:l.periods[7].stocks.find(s=>s.id===a.id).closing})),status:'conditional additional functional analogue or biomass; no mandatory overlap credit, not demonstrated sustainable'}));
const ownerEq=sum(pools.filter(ownerHuman).map(p=>p.n*stageFactor(p))),grimEq=sum(pools.filter(ownerGrim).map(p=>p.n*stageFactor(p))),flesh=grimEq*adultEnergy/6,brain=historicalBrain;
const ownerSensitivity=[.35,.5,.75].map(juvenile=>{const eq=2e6+14.4e6*juvenile;return {juvenile_factor:juvenile,adult_equivalent:eq,crop_kg:eq*adultEnergy*.8/14,other_wet_equivalent_kg:eq*adultEnergy*.2/6,water_litre:eq*3*365,ideal_rotational_arable_km2:eq*adultEnergy*.8/14/630*1.5/100,ideal_dedicated_harvest_workers:eq*adultEnergy*.8/14/630*24/25};});
const conversionSensitivity=[.5,1,2].map(multiplier=>({brain_rate_multiplier:multiplier,annual_victim_equivalent:brain*multiplier,conditional_discarded_flesh_kg:brain*multiplier*40,grimlock_flesh_kg:flesh,remaining_flesh_kg:Math.max(0,flesh-brain*multiplier*40),note:'40 kg edible flesh per discharged body reuses historical V119b proxy only; no actual eligible victims or conversion credited'}));
const areaByFace=l.ownership.faces.map(f=>({...f,claimed_km2:sum(l.ownership.claims.filter(c=>c.face_id===f.id).map(c=>c.end-c.start)),productive_screen_km2:sum(l.ownership.claims.filter(c=>c.face_id===f.id&&c.purpose!=='reserved').map(c=>c.end-c.start))}));
const result={version,scope:terrestrialRevised?'M3 Prompt 13E: replace wemic and terrestrial wild-food flows only; no physical/ecological accommodation; no 13F/M4':freeRevised?'M3 Prompt 13D: replace free agricultural flows only; no physical/ecological accommodation; no 13E/M4':ownerRevised?'M3 Prompt 13C: replace owner audit flows and ring-fence internal accounting only; no physical/ecological accommodation; no 13D/M4':forestRevised?'M3 Prompt 13B: replace forest reference only, preserve V120c marine; no physical or ecological accommodation; no 13C/M4':revised?'M3 Prompt 13A: replace aquatic reference only; no physical or ecological accommodation; no 13B/M4':'M3 Prompt 13, integrated conditional reference, not physical or ecological accommodation; M4 not started',policy:'Permanent Option A; unchanged V119w and V119p.1 geometry; no additive alternatives or new area/resource credit',inputs:[...inputs].sort().map(path=>({path,sha256:sha(path)})),selected:modelSources,excluded:{V119x:'superseded in reference by V119z, historical outputs reproduced and retained',alternatives:W.scenarios.map(x=>x.id),prior_failures:{V119m:M.world_scenarios.filter(s=>!s.passes_all_group_quarters).length,V119x:X.result.scenarios-X.result.conditional_passes,V119y:Y.scenario_results.filter(s=>!s.conditional_pass).length,V119z:Z.scenarios.filter(s=>!s.conditional_pass).length,V120a:A.scenarios.filter(s=>!s.conditional_pass).length}},census:W.reference,owner:W.owner,coverage:{mandatory_pools:reg.length,by_scope:Object.fromEntries([...new Set(reg.map(x=>x.model_owner))].map(k=>[k,reg.filter(x=>x.model_owner===k).length])),by_mechanism:Object.fromEntries([...new Set(reg.map(x=>x.mechanism))].map(k=>[k,reg.filter(x=>x.mechanism===k).length])),profiles:profileAudit.length,inherited_unresolved_records:obligations.length,additional_support_rows:support.length,special_profile_obligations:Object.keys(special).length},area_reference:Q.reference,area_by_face:areaByFace,totals_assessment_year:totals,by_original_region_plane_resource:byRegionPlane,production_assessment_year:production,extra_day:lateDays.reduce((r,x)=>{const k=x.owner+'|'+x.resource_id;r[k]=(r[k]||0)+x.required;return r},{}),owner_screen:{adult_equivalent:ownerEq,grimlock_adult_equivalent:grimEq,owner_sensitivity:ownerSensitivity,brain_body_link:conversionSensitivity,qualified_note:'Sensitivity only; no actual food production or supply, no consumption of fixed mandatory stocks; no revised demographic assumptions.'},historical_conditional_bounds:{aquatic:refY.production_bounds,forest:refZ.bounds,agriculture:refA.bounds},water_sensitivity:{owner_drinking_litre:ownerEq*3*365,cattle_opening_head:refA.cattleN,cattle_annual_litre:[20,40,60].map(rate=>({rate_litre_head_day:rate,litre:refA.cattleN*rate*365})),irrigation_conditional:[100,300,500].map(mm=>({net_water_deficit_mm:mm,minimum_free_cropped_area_km2:refA.bounds.grain_net_ideal_ha/100,m3:refA.bounds.grain_net_ideal_ha/100*mm*1000})),note:'Illustrative uncalibrated water requirement only; irrigation deficit not a claimed precipitation measurement or added stock debit.'},construction:WS.construction,construction_schedule_ref:paths[11],validation,feasible:false,physical_placement_verified:false,resource_credit_authorized:false,area_credit_authorized:false,global_census_changed:false,stop_before_M4:true};
const shelf=refY.production_bounds.find(x=>x.habitat==='marine_shelf'), deep=refY.production_bounds.find(x=>x.habitat==='marine_deep'),gib=refZ.bounds.find(x=>x.habitat==='gibberling_forest');
result.ranked_followups=[
 {priority:1,system:'warm marine trophic chain',required_km2_fixed_partition:Math.max(shelf.necessary_area_km2_at_fixed_partition/.7,deep.necessary_area_km2_at_fixed_partition/.3),inherited_km2:refY.habitats.find(x=>x.id==='marine_shelf').area_km2+refY.habitats.find(x=>x.id==='marine_deep').area_km2,diagnosis:'Seal analogue fish demand dominates; retest eligible alternative whale diet, seal vital rates, fish/squid recruitment, seasonal oxygen/productive depth and real access before increasing area.'},
 {priority:2,system:'gibberling forest forage and access',required_km2_ideal_seasonal_direct:gib.seasonal_direct_area_km2,inherited_km2:faces.get('gibberling_forest'),diagnosis:'Large rodent cohorts and forage deficits; reduce unsupported support biomass assumptions only through calibrated prey demography; solve movement/fragmentation and local seasonal access. Ideal area is not sustainable placement.'},
 {priority:3,system:'stipulated human region and linked subterranean economy',inherited_reserved_km2:land.human_ringfence,ideal_crop_rotational_km2:ownerSensitivity[1].ideal_rotational_arable_km2,ideal_harvest_workers:ownerSensitivity[1].ideal_dedicated_harvest_workers,stipulated_adults:2e6,diagnosis:'Ring-fenced yet no crop/labour/water supply certificate; audit juvenile diet, productive adult availability, harvest technology, other food, allowable renewal, and brain/body transfer without counting existing mandatory stock.'},
 {priority:4,system:'free settlement labour / pastoralism',ideal_harvest_workers:refA.bounds.worker_harvest_needed,model_workers:refA.workers,ideal_pasture_km2:refA.bounds.ideal_managed_pasture_km2,model_pasture_km2:land.pasture,diagnosis:'Reconcile legitimate producer time, seed and crop harvest, sustainable livestock replacement and hay, storage and measured trade; no acreage-only fix.'},
 {priority:5,system:'wemic and other forest / terrestrial production',wemic_ideal_seasonal_km2:refA.bounds.wemic_ideal_seasonal_area_km2,wemic_reserved_km2:land.wemic,diagnosis:'Test local hunting access, forage, replacement, competitor off-take and actual settlement connectivity (including mold wood, tropical forest and held cold/mountain/wetland).'},
 {priority:6,system:'extraplanar and special dependencies',diagnosis:'Limbo githzerai food, host and corpses, inorganic/geochemical and magical/psionic inputs, water geometry, construct creators and upkeep. Plane-specific requirements cannot be charged to Prime land without source-backed links. Quantities unknown may change priorities.'}
];
result.ranking_qualifier='Priority by conditional area and critical prerequisites, not summed incompatible mass/volume or a minimum world solution; all screens fail and unknowns may dominate.';
if(revised){
 result.parent_resource=rec+'v120b_global_resource.json';result.marine_revision=marinePath;
 result.marine_selection=C.selection_note;result.excluded.marine_alternatives=C.scenario_results.filter(x=>x.id!==C.selected_reference_id).map(x=>x.id);
 result.ranked_followups[0].diagnosis='V120c mixed 1% diagnostic: seal fish and especially deep squid seasonal recruitment/access bind; no source minimum or owner diet decision; inherited V119y history retained.';
 result.ranked_followups[0].pooled_lower_bound_km2=refY.annual_pooled_lower_bound_km2;
 result.ranking_qualifier='Historical focused-work sequence retained (not a new rank by revised area); V120c marine bounds now lower than the inherited forest ideal bound. No additive area or feasible accommodation.';
 result.marine_reference_bounds={historical_v119y:read(result.parent_resource).historical_conditional_bounds.aquatic,revised_v120c:refY.production_bounds};
}
if(forestRevised){
 result.parent_resource=rec+'v120c_global_resource.json';result.forest_revision=forestPath;
 result.forest_selection=D.selection_note;result.excluded.forest_alternatives=D.scenarios.filter(x=>x.id!==D.selected_reference_id).map(x=>x.id);
 result.excluded.prior_failures.V120c=C.scenario_results.filter(s=>!s.conditional_pass).length;
 result.forest_reference_bounds={historical_v119z:Z.scenarios.find(s=>s.id==='reference').bounds,revised_v120d:refZ.bounds};
 result.ranked_followups[1].diagnosis='V120d diagnostic: diet-limited renewal and nocturnal prey class access fail; fixed target annual ideal cannot guarantee each herd or season; no productive area increase.';
 result.ranking_qualifier='Historical focused-work sequence retained, not a new rank by revised area. Forest failed seasonal quota has no finite scaling bound; retain all marine holds, no additive area or feasible accommodation.';
}
if(ownerRevised){
 result.parent_resource=rec+'v120d_global_resource.json';
 result.owner_revision=ownerPath;result.owner_selection=E.selection_note;
 result.excluded.owner_alternatives=E.scenarios.filter(x=>x.id!==E.selected_reference_id).map(x=>x.id);
 result.excluded.prior_failures.V120d=D.scenarios.filter(s=>!s.conditional_pass).length;
 result.owner_reference_bounds=refE.bounds;result.owner_reference_totals=refE.totals;
 result.ranked_followups[2].diagnosis='V120e selected owner-economy budget fails seasonal work, food, water, cattle replacement, demographic and eligible co-product gates; no area increase, mandatory bodies or actual eligible renewal credit.';
 result.ranking_qualifier='Historical follow-up order retained, not a new area rank; V120c marine, V120d forest and V120e owner systems all fail; no additive area or verified placement.';
}
if(freeRevised){
 result.parent_resource=rec+'v120e_global_resource.json';result.free_agriculture_revision=freePath;result.free_agriculture_selection=Free.selection_note;result.excluded.free_agriculture_alternatives=Free.scenarios.filter(x=>x.id!==Free.selected_reference_id).map(x=>x.id);result.excluded.prior_failures.V120e=E.scenarios.filter(x=>!x.conditional_pass).length;result.historical_conditional_bounds.agriculture=A.scenarios.find(x=>x.id==='reference').bounds;result.free_agriculture_reference_bounds=refA.bounds;result.free_agriculture_reference_totals=refA.aggregate;result.ranked_followups[3].diagnosis='V120f conditional eligible labour, local food/water, freight and renewable supply fail; preserved V120a wild and wemic flows and fixed land; no new resource credit.';result.ranking_qualifier='Historical follow-up order retained; V120c–f all fail, no additive area or verified placement.';
}
if(terrestrialRevised){
 result.parent_resource=rec+'v120f_global_resource.json';result.terrestrial_prey_revision=terrestrialPath;result.terrestrial_prey_selection=Terrestrial.selection_note;result.terrestrial_prey_reference=refA.terrestrial;result.terrestrial_prey_analytics=Terrestrial.analytics.find(x=>x.id===Terrestrial.selected_reference_id);result.excluded.terrestrial_prey_alternatives=Terrestrial.scenarios.filter(x=>x.id!==Terrestrial.selected_reference_id).map(x=>x.id);result.excluded.prior_failures.V120f=Free.scenarios.filter(x=>!x.conditional_pass).length;
 result.ranked_followups[3].diagnosis='V120f agricultural food, water, worker and route deficits retained exactly; V120g uses only already-booked wild haul and no new labour.';
 result.ranked_followups[4].diagnosis='V120g conditional grass and strict stage renewal still fail at original ration and seasonal pride access; productive-rate conditional test retains the original ration and meets one year of pride food but lacks verified stock-cycle closure. Regional wild production and settlement freight fail; no new area.';
 result.ranked_followups[4].wemic_weakest_pride_quarter=refA.terrestrial.weakest_pride_quarter;
 result.ranked_followups[4].wemic_annual_food_deficit_kg=refA.terrestrial.wemic_required_kg-refA.terrestrial.wemic_delivered_kg;
 result.ranking_qualifier='Historical follow-up order retained; V120c–g combined screens fail, no additive area or verified placement.';
}
const linked={census_pools:reg,profiles:profileAudit,additional_support:support,mandatory_dependents:WS.mandatory_dependent_pools,owner_support:WS.owner_stipulated_support_pools,historical_phases:WS.historical_phase_requirements,support_routes:supportRoutes,inherited_obligations:obligations,special,construction:construct,conditional_conversion_rules:[{id:'DEPENDENCY:illithid_brain_grimlock_body',input:'future eligible deceased humanoid event, one identity',outputs:['brain victim equivalent for illithids','remaining edible humanoid flesh for grimlocks'],yield:'40 kg/body solely V119b screening assumption',allocated:0,status:'unresolved',provenance:['MM','HIST','MODEL']},{id:'DEPENDENCY:forest_crop_labour',input:'worker-day and seed',output:'crop dry mass',yield:null,allocated:0,status:'unresolved; V119z conditional harvest has no staff certificate',provenance:['MODEL']}]};
const emit=(path,value,gz=false)=>{const bytes=Buffer.from(JSON.stringify(value)+'\n'),out=gz?zlib.gzipSync(bytes,{level:9,mtime:0}):bytes;if(write)fs.writeFileSync(path,out);else assert(out.equals(fs.readFileSync(path)),path+' byte-exact replay mismatch');return {path,sha256:crypto.createHash('sha256').update(out).digest('hex')};};
result.ledger=emit(rec+stem+'_global_ledger.json.gz',l,true);result.audit=emit(rec+stem+'_global_audit.json.gz',linked,true);emit(rec+stem+'_global_resource.json',result);
console.log(version+' global:',JSON.stringify({coverage:result.coverage,validation:{...validation,periods:validation.periods.map(p=>({id:p.period,demands:p.demands,unmet:p.unmet_demands,unknown:p.unknown_demands}))},feasible:result.feasible}));
