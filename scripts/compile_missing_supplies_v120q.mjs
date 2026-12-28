// R9: separate conditional supply overlay. No changes to V120o or V120h.
// GE-RESOURCE-1 plus original integrated ownership validator. New flows only
// after finite unit-specific analytical bounds; hold unsupported alternatives.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {validateIntegratedCandidate} from './lib/integrated_candidate_v120n.mjs';
import {verifyPhase} from './lib/marine_cycle_v120j.mjs';
const root='research/reconciliation/', read=p=>JSON.parse(p.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(p)):fs.readFileSync(p));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const get=n=>root+n+'.json', op=get('v120o_ecological_assessment'), cp=get('v120p_demographic_conventions'), kp=get('v120k_terrestrial_candidate'), mp=get('v120m_special_dependency_candidates'), np=get('v120n_integrated_candidate'), hp=get('v120h_global_resource');
const O=read(op), C=read(cp), K=read(kp), M=read(mp), N=read(np), H=read(hp);
const base=read(O.ledger.path), l=structuredClone(base), pv=['R9'], sum=a=>a.reduce((s,x)=>s+x,0), near=(a,b)=>assert.ok(Math.abs(a-b)<=1e-5+1e-9*Math.max(Math.abs(a),Math.abs(b)),a+' != '+b);
assert.equal(C.version,'V120p');assert.equal(C.illithid.closed_literal_indefinite_persistence,false);
l.scenario_id='V120q:R9:conditional_supply';l.exclusive_set='R9:separate_from_V120h_V120n_V120o';
l.sources.push({id:'R9',ref:'docs/MISSING_SUPPLIES_V120Q.md; V120m primary-source audit; V119y and V120j trophic parameters; V120k finite regional prey comparator; V120l/V120n farm rates',evidence:'Conditional analogue, exclusive physical/planar producer only. Source geometry, rates, actual access and maintenance not verified. No mandatory stock or demographic resource credit.'});
const hmap=new Map(l.habitats.map(x=>[x.id,x])), amap=new Map(l.accounts.map(x=>[x.id,x]));
const pm=new Map(l.populations.map(x=>[x.id,x])), rmap=new Map(l.resources.map(x=>[x.id,x]));
const duplicateRows=[], newFlows=[], fish=[], geo=[], support=[], holds=[];
const annualPeriods=l.periods.slice(4), qDem=(hab,r,p)=>p.demands.filter(d=>d.habitat_id===hab&&d.resource_id===r&&d.required!==null&&d.unmet>1e-8),
 total=(hab,r)=>annualPeriods.map(p=>sum(qDem(hab,r,p).map(d=>d.unmet)));
const annualBy=(periods)=>{const out={};for(const p of periods)for(const d of p.demands){const k=d.resource_id,a=out[k]??={unit:rmap.get(k).unit,known:0,unknown:0,required:0,satisfied:0,unmet:0,closed:0,held:0};if(d.required===null){a.unknown++;continue;}a.known++;a.required+=d.required;a.satisfied+=d.satisfied;a.unmet+=d.unmet;if(d.unmet<=1e-6*Math.max(1,d.required))a.closed++;else a.held++;}return out;};
const original=annualBy(base.periods.slice(4));
// Exact, origin-linked duplicate: the 92-day R3 row already represents the
// full demand. In R4/R6 only Y1Q4 held 91-day copy was retained because
// quantity-equality dedup compared different calendar lengths. Preserve entire
// original row in delta; do not remove any satisfied, unknown, or unmatched row.
for(const p of l.periods){
 const r3=new Map(p.demands.filter(x=>x.scope==='R3').map(x=>[x.origin_id,x]));
 const remove=new Set();
 for(const d of p.demands){
  if(!['R4:farm'].includes(d.scope)&&!d.scope.startsWith('R6:'))continue;
  if(!d.origin_id?.includes(':held:'))continue;
  const t=r3.get(d.origin_id.split(':held:')[1]);
  if(!t||d.required===null||t.required===null||t.population_id!==d.population_id||t.resource_id!==d.resource_id||t.habitat_id!==d.habitat_id)continue;
  assert.equal(p.id,'Y1Q4');assert.equal(d.satisfied,0);near(d.required,t.required*91/92);
  assert(!p.allocations.some(a=>a.demand_id===d.id));
  duplicateRows.push({period:p.id,superseded:d,retained_id:t.id,reason:'exact R3 origin, population, habitat and resource; duplicated 91-day held copy of already represented 92-day requirement'});
  remove.add(d.id);
 }
 p.demands=p.demands.filter(d=>!remove.has(d.id));
}
assert.equal(duplicateRows.length,260);
const corrected=annualBy(annualPeriods);
const counts=(x)=>Object.values(x).reduce((a,b)=>({closed:a.closed+b.closed,held:a.held+b.held,unknown:a.unknown+b.unknown}),{closed:0,held:0,unknown:0});
function hold(id,note){const h={id:'R9:'+id,status:'unresolved',note,provenance:pv};l.holds.push(h);holds.push(h);}
function habitat(id,region,area,meta={}){assert(!hmap.has(id));const h={id,region_id:region,area_km2:area,provenance:pv,verified:false,...meta};l.habitats.push(h);hmap.set(id,h);return h;}
function face(id,h,area,medium,scope,purpose){assert(area>0);assert(!l.ownership.faces.some(f=>f.id===id));l.ownership.faces.push({id,area_km2:area,medium,conditional:true});const c={id:id+':parcel',face_id:id,habitat_id:h,start:0,end:area,owner:scope,purpose,provenance:pv};l.ownership.claims.push(c);geo.push({face_id:id,habitat_id:h,area_km2:area,medium,purpose});return c.id;}
function producerAccount(id,h,res,parcels,scope,pop=null){assert(!amap.has(id));assert(rmap.has(res));const channel=parcels.slice().sort().join('+')+'|'+res,lot=channel+'|main';const a={id,resource_id:res,habitat_id:h,population_id:pop,stock_key:lot,physical_lot:lot,lane:'main',production_channel:channel,worker_claim_id:null,parcel_ids:parcels,scope,provenance:pv};l.accounts.push(a);amap.set(id,a);return id;}
function stock(p,id,opening,production,closing,losses=[]){assert(!p.stocks.some(s=>s.id===id));p.stocks.push({id,opening,production,closing,production_ref:production>0?p.id+'|'+amap.get(id).production_channel:null,losses:losses.filter(x=>x.amount>0),provenance:pv});}
function convert(p,a,b,amount,y){const ar=rmap.get(amap.get(a).resource_id),br=rmap.get(amap.get(b).resource_id);p.conversions.push({id:'R9:'+p.id+':convert:'+a+':'+b,from:a,to:b,input:amount,output:amount*y,yield:y,basis:br.unit+'/'+ar.unit,provenance:pv});}
function route(id,from,to,res,cap){assert(Number.isFinite(cap)&&cap>0);l.access.push({id,from_habitat:from,to_habitat:to,resource_id:res,status:'provisional',capacity_per_period:cap,provenance:pv});return id;}
function feed(p,acc,hab,res,routeId,amount,scope){
 const ds=qDem(hab,res,p);near(sum(ds.map(d=>d.unmet)),amount);
 for(const d of ds){const a=d.unmet;assert(d.required!==null&&a>0);const old=d.scope;
  // Explicit conditional replacement of a previously unserved residual, not
  // reassignment of previous allocations. Preserve origin and previous scope.
  d.prior_scope=old;d.scope=scope;d.provenance=[...d.provenance,'R9'];d.satisfied+=a;d.unmet=0;
  const id='R9:'+p.id+':alloc:'+d.id;p.allocations.push({id,account_id:acc,demand_id:d.id,amount:a,access_id:routeId,provenance:pv});newFlows.push({period:p.id,demand_id:d.id,amount:a,resource_id:res,prior_scope:old,account_id:acc});
 }
}
function biomass(id,h,quantity){assert(!pm.has(id));const p={id,role:'conditional_additional_support_biomass_not_individuals',quantity,unit:'kg_live_wet',habitat_id:h,provenance:pv,candidate_support:true,source_scope:'R9'};l.populations.push(p);pm.set(id,p);support.push(p);return id;}
// Aquatic no-carry R2 phase proof using V119y productive-water parameters,
// protected competition and explicit core replacement. Plankton input is
// debited with a mass conversion; no assumed food from background mortality.
// Source conflict remains held: conditional warm-temperate marine producer
// is not a verified assignment to subtropical S0392.
const season=[.15,.35,.30,.20], competition=.35, turnover=.25, edible=.65, eff=.06;
function fishModel({id,target,prodHab,oldFaceIds,zRate,rateFactor,core,capRecruit,access,depth,oxy,productive,medium}){
 const scope='R9:fish:'+id, need=total(target,'RES:fish_edible'), allNeeds=l.periods.map(p=>sum(qDem(target,'RES:fish_edible',p).map(d=>d.unmet)));
 // Maximum of both cycles to prevent any uneven calendar charge.
 const maxNeed=need.map((v,q)=>Math.max(v,allNeeds[q]));
 const gross=Math.min(zRate*rateFactor*.8*eff,capRecruit*rateFactor), per=season.map((s,q)=>gross*s*(1-competition-turnover)*access[q]*edible);
 const minArea=Math.max(...per.map((y,q)=>maxNeed[q]/y));
 assert(minArea>0&&Number.isFinite(minArea));
 const old=l.ownership.claims.filter(c=>oldFaceIds.includes(c.face_id));
 assert.equal(new Set(old.map(c=>c.face_id)).size,oldFaceIds.length);
 const oldArea=sum(old.map(c=>c.end-c.start)), useArea=Math.max(oldArea,minArea), add=useArea-oldArea;
 // The 0.0001 kg/m3 live fish density screen from V119y is conservative
 // for the within-quarter peak; input uses productive depth as conditional
 // rate basis, oxygenated cap separate. Net yield is not standing biomass.
 const maxCore=core*useArea,maxPeak=maxCore+gross*useArea*Math.max(...season)/13, oxygenCap=oxy*1e6*useArea*.0001;
 assert(maxPeak<=oxygenCap,'oxygenated density/peak bound');
 const h=hmap.get(prodHab);assert(h);h.area_km2=useArea;h.provenance.push('R9');Object.assign(h,{depth_m:depth,oxygenated_depth_m:oxy,productive_depth_m:productive,total_volume_m3:useArea*1e6*depth,usable_volume_m3:useArea*1e6*oxy,productive_volume_m3:useArea*1e6*productive,conditional_geometry:true,candidate_verified:false});
 for(const c of old){assert(['H:reserved','R6:held'].includes(c.owner)&&c.purpose==='reserved'&&c.habitat_id===prodHab);c.owner=scope;c.purpose='conditional_water_column';c.provenance.push('R9');}
 const parcels=old.map(c=>c.id);
 if(add>1e-7)parcels.push(face(scope+':extension',prodHab,add,medium,scope,'conditional_water_column'));
 const plank=biomass('SUPPORT:R9:'+id+':plankton',prodHab,null), fishpop=biomass('SUPPORT:R9:'+id+':fish_core',prodHab,maxCore);
 const z=producerAccount(scope+':z',prodHab,'RES:zooplankton_live',parcels,scope,plank),f=producerAccount(scope+':f',prodHab,'RES:fish_live',parcels,scope,fishpop),F=producerAccount(scope+':edible',prodHab,'RES:fish_edible',parcels,scope);
 const routeId=route(scope+':local_access',prodHab,target,'RES:fish_edible',Math.max(...allNeeds));
 let phases=[];
 for(const p of l.periods){
  const q=p.ordinal%4,n=allNeeds[p.ordinal],G=gross*useArea*season[q],Z=zRate*rateFactor*useArea*season[q],C=G*competition,M=G*turnover,W=n/edible,net=G-C-M,E=Math.max(0,net-W);
  assert(W<=net*access[q]+1e-5);assert(G/eff<=Z*.8+1e-5);
  const phase={core_kg:maxCore,bank_open_kg:0,bank_close_kg:0,bank_cap_kg:0,gross_kg:G,competition_kg:C,background_loss_kg:M,core_replacement_kg:M,migration_net_kg:0,harvest_live_kg:W,expiry_kg:E,opening_kg:maxCore,closing_kg:maxCore,carry_loss_kg:0,available_live_kg:net,accessible_live_kg:net*access[q],prior_bank_expiry_kg:0,carry_consumed_kg:0,peak_bound_kg:maxCore+G/13,capacity_kg:oxygenCap};
  // R2 verifier checks pulses, old bank expiry and exact core replacement.
  const witness=verifyPhase(phase,access[q],0);
  stock(p,z,0,Z,0,[{amount:Z-G/eff,reason:'unconverted plankton flux / protected food-web remainder'}]);
  stock(p,f,maxCore,0,maxCore,[{amount:C,reason:'competing predators (protected)'},{amount:M,reason:'protected core turnover, replaced from recruitment'},{amount:E,reason:'unharvested new surplus density turnover; not food'}]);
  stock(p,F,0,0,0);
  convert(p,z,f,G/eff,eff);convert(p,f,F,W,edible);feed(p,F,target,'RES:fish_edible',routeId,n,scope);
  phases.push({period:p.id,required_kg:n,plankton_kg:Z,per_km2_quota_kg:per[q],phase,witness});
 }
 hold('fish_geometry:'+id,'Conditional producer needs actual site, productive and oxygenated depth, water quality, local movement/access and species-stage recruitment; no proof from core biomass. Predators assumed direct local foragers; no export, fishery worker or mandatory prey credited.');
 fish.push({id,target,producer:prodHab,scope,need_kg:need,selected_area_km2:useArea,prior_reservation_km2:oldArea,additional_area_km2:add,necessary_no_carry_area_km2:minArea,prior_quarter_supply_cap_kg:per.map(x=>x*oldArea),annual_at_half_productivity_area_km2:2*minArea,annual_at_half_access_area_km2:2*minArea,plankton_kg_km2_year:zRate*rateFactor,gross_fish_kg_km2_year:gross,competition,turnover,access,edible,eff,protected_core_kg:maxCore,oxygenated_cap_kg:oxygenCap,depth_m:depth,oxygenated_depth_m:oxy,productive_depth_m:productive,phases});
}
fishModel({id:'warm_temperate_sahuagin',target:'S0392_conflict',prodHab:'R6:sahuagin:analytical_reserve',oldFaceIds:['R6:sahuagin:analytical_reserve'],zRate:40000,rateFactor:1,core:2800,capRecruit:2460,access:[.60,.80,.85,.65],depth:100,oxy:80,productive:50,medium:'marine'});
fishModel({id:'cold_freshwater',target:'cold_freshwater_unallocated',prodHab:'R6:cold:analytical_reserve',oldFaceIds:['R6:cold:analytical_reserve'],zRate:10000,rateFactor:.5,core:1000,capRecruit:600,access:[.30,.65,.80,.50],depth:30,oxy:15,productive:10,medium:'freshwater'});
fishModel({id:'temperate_freshwater',target:'freshwater_temperate',prodHab:'freshwater_temperate',oldFaceIds:['mountain_lake_water','temperate_wetland_lake','temperate_wetland_river'],zRate:10000,rateFactor:1,core:1000,capRecruit:600,access:[.30,.65,.80,.50],depth:30,oxy:15,productive:10,medium:'freshwater'});
hold('sahuagin_placement','Source p306–307 warm coastal/temperate saltwater, usual 30.48–457.2 m and stated offshore distances; candidate prey shelf only, no verified S0392 warm-temperate location, canyon/capital, nursery, routes or relocation. Keep original subtropical conflict and alternative identities.');
hold('temperate_restoration','Previous V120h freshwater stock not periodic. This is a NEW bounded core-replacement model using reserved surface plus derived extension, not restoration of its 90,780 kg historic supply; no overlapping historical producer.');
// Passive local water proxy. R5 recharge comparator and R4 recovery factor.
// Natural spring of potable quality and gravity head are conditional physical
// prerequisites. Maintenance, catchment quality, seasonal low flow unverified.
const city='uncredited:mountain', waterRes='RES:potable_water', rawRes='RES:V120l_raw_water';
const waterNeed=total(city,waterRes), wAll=l.periods.map(p=>sum(qDem(city,waterRes,p).map(d=>d.unmet))), shares=[.15,.35,.30,.20], recharge=150e6,recover=.9;
const wa=Math.max(...waterNeed.map((d,q)=>Math.max(d,wAll[q])/(recharge*shares[q]*recover)));
assert(wa>0);const wh='R9:city_gravity_spring',ws='R9:water';habitat(wh,'mountain',wa,{conditional:true,source_quality_verified:false});
const wp=[face('R9:city_spring_catchment',wh,wa,'land',ws,'natural_recharge_catchment')];
const raw=producerAccount(ws+':raw',wh,rawRes,wp,ws),out=producerAccount(ws+':potable',wh,waterRes,wp,ws),wr=route(ws+':delivery',wh,city,waterRes,Math.max(...wAll));
const waterPhases=[];
for(const p of l.periods){const q=p.ordinal%4,gross=recharge*shares[q]*wa,n=wAll[p.ordinal],input=n/recover;assert(input<=gross+1e-8);
 stock(p,raw,0,gross,0,[{amount:Math.max(0,gross-input),reason:'uncaptured seasonal spring runoff'}]);stock(p,out,0,0,0);convert(p,raw,out,input,recover);feed(p,out,city,waterRes,wr,n,ws);waterPhases.push({period:p.id,raw_l:gross,credited_l:n,raw_input_l:input});}
hold('city_water_quality_and_maintenance','Natural potable-quality source and gravity head, local delivery at demand site, no pumping assumed; actual treatment, infrastructure/maintenance labour, seasonal recharge, groundwater quality and cave connectivity remain unknown. No workers borrowed from captive or free farms.');
// Air service is a conditional cross-section, not surface km². Two equal
// openings (one inlet, one outlet per network) and a finite natural pressure
// gradient must sustain the assumed speed. No safe-building design/energy
// certificate; only fresh flow accounting, no mechanical equipment promised.
const airRes='RES:ventilation_air', air=[];
for(const [id,target] of [['city',city],['cavemen','conditional:mountain_settlements']]){
 const need=total(target,airRes),vols=l.periods.map(p=>sum(qDem(target,airRes,p).map(d=>d.unmet))),speed=.5,flow=Math.max(...vols.map((v,i)=>v/(l.periods[i].days*86400))),cross=flow/speed;
 assert(flow>0);const ah='R9:passive_air:'+id,scope='R9:air:'+id,area=2*cross/1e6;habitat(ah,'mountain',area,{capacity_basis:'cross section only; not Prime surface',conditional:true});
 const claims=[face(scope+':inlet',ah,cross/1e6,'subsurface_cross_section',scope,'air_inlet'),face(scope+':outlet',ah,cross/1e6,'subsurface_cross_section',scope,'air_outlet')];
 const acc=producerAccount(scope+':flow',ah,airRes,claims,scope),ar=route(scope+':airflow',ah,target,airRes,Math.max(...vols));
 for(const p of l.periods){const v=vols[p.ordinal],capacity=flow*p.days*86400;assert(v<=capacity+1e-6);stock(p,acc,0,v,0);feed(p,acc,target,airRes,ar,v,scope);}
 hold('air_geometry:'+id,'Numerical fresh-throughflow conditional on independent openings, sustained natural pressure/temperature gradient, actual cave network and no short-circuit. Unknown heat, contaminants, oxygen, excavation and maintenance. Not physical safety or actual placement verification.');
 air.push({id,target,annual_m3:sum(need),flow_m3_s:flow,velocity_m_s:speed,inlet_m2:cross,outlet_m2:cross,half_velocity_cross_m2:cross*2,actual_pressure_gradient:null});
}
// Unserved scoped mechanisms: native Limbo farm and import alternatives use
// existing traditional agriculture rates as ANALYTICAL bounds, no new
// gross/delivered credits or eligible worker assignments.
const L='uncredited:plane:Limbo',limDry=sum(total(L,'RES:crop_dry')),limWet=sum(total(L,'RES:animal_edible'));
const limN=2003000, cattle=limWet/26.76, cattleWater=cattle*40*365, popWater=limN*20*365;
const dryGrossNetHa=750-120, arable=limDry/(dryGrossNetHa*.95)*1.5/100;
const forageKg=cattle*260*.022*365, pastureFeed=forageKg/60000, pastureDensity=cattle/10;
const workCare=cattle*365/80, workHarvest=limDry/(dryGrossNetHa*.95)*16,workWater=(popWater+cattleWater)/8000,workHaul=(limWet+limDry)/(.95*360);
const limSeason=annualPeriods.map((p,q)=>{
 const days=p.days, dry=total(L,'RES:crop_dry')[q], wet=total(L,'RES:animal_edible')[q];
 const feed=cattle*(q===1?304.6:260)*.022*days, fresh=pastureDensity*60000*[.10,.35,.35,.20][q];
 return {period:p.id,days,dry_kg:dry,wet_kg:wet,forage_kg:feed,fresh_forage_at_density_area_kg:fresh,no_carry_feed_area_km2:feed/(60000*[.10,.35,.35,.20][q]),hay_shortfall_at_density_area_kg:Math.max(0,feed-fresh),livestock_water_l:cattle*40*days,food_freight_worker_days:(dry+wet)/(.95*360),care_days:cattle*days/80};
});
const limbo={seasonal_analytical:limSeason,one_harvest_crop_storage_peak_kg_upper_comparator:limDry/.95,harvest_peak_workers_at_25_days:workHarvest/25,livestock_export_loss_sensitivity_head:cattle/.95,known_food_kg:{crop_dry:limDry,animal_edible:limWet},reference_people:limN,native_analytical:{arable_planar_km2_before_storage:arable,cattle_opening_head:cattle,renewable_wet_kg_per_head:26.76,forage_dry_kg_lower_bound:forageKg,pasture_km2_feed_bound:pastureFeed,pasture_km2_density_bound:pastureDensity,cattle_water_l:cattleWater,human_water_sensitivity_l:popWater,care_worker_days:workCare,harvest_worker_days:workHarvest,water_service_days:workWater,food_haul_days:workHaul,combined_service_days_lower_bound:workCare+workHarvest+workWater+workHaul,eligible_actual_workers:null,stable_planar_productive_area:null,water_source:null,storage_and_care_peak_unresolved:true},import_best_case_kg_per_day:(limDry+limWet)/365,trade_shipments_per_day:[25,100,1000].map(kg=>({kg_per_successful_trip:kg,minimum_trips_per_day:(limDry+limWet)/(365*kg)})),magic:{known:'Innate planar travel (MM pp155–156), not established trade throughput or food creation',verified_daily_cargo:null,credit:0},decision:'No native producer terrain/light/water and eligible work certificate; no trade surplus or cargo capability. Necessary input bounds only, no seasonal model or physical credit.'};
hold('limbo_mechanism','Native independent planar agriculture and finite trade are mutually exclusive for same supplied mass; source innate planar travel not production. No stable planar productivity, water/light/substrate, finite pipeline, eligible work, pastoral replacement or cargo certificate. No surface area assigned.');
// Remote R3: use exact retained per-km² local prey witness as an optimistic
// transferable ANALYTICAL comparator only, not proof buffalo/antelope in
// cold/mountain/urban areas. Preserve regional identity and existing farm
// labour allocations. Capacity and work lower bounds; no branch replay if
// source/climate, local route or eligible labour is missing.
const wild=K.regional.free_wild,quota=wild.food.map(x=>x.capacity[0]/wild.conditional_area_km2),remote=[];
for(const r of K.regional.bounds.filter(x=>x.habitat!=='conditional:free_wild')){
 const target=r.habitat, needs=annualPeriods.map(p=>sum(p.demands.filter(d=>d.habitat_id===target&&d.resource_id==='RES:animal_edible'&&d.scope==='R3'&&d.unmet!==null).map(d=>d.unmet)));
 if(!sum(needs))continue;
 const area=Math.max(...needs.map((x,q)=>x/quota[q])), qWork=needs.map(x=>x/(.95*360)); // favourable local cart service only, not hunt or cold travel
 remote.push({habitat:target,remaining_r3_wild_kg:sum(needs),quarter_kg:needs,optimistic_local_producer_km2:area,comparator_support_prey:area*wild.density,gross_forage_dry_kg_year:area*wild.forage,quarter_freight_worker_days_lower_bound:qWork,reason:'R3 prey affinity, actual local hunting/access + distinct adult work/route not established; no local wildlife/harvest or transport credit'});
}
hold('remote_wild','R3 per-km² seasonal prey/forage/stock witness is local temperate analogue only; remote climate, accessible route, local hunter and disjoint service-day budgets not established. No use of unverified existing surplus or duplicated R6 work. Retain all residual rows.');
// Ordinary underground food remains associated with these same targets:
// the abstract living categories exclude specialized diet resource types.
const ordinaryUnderground={};
for(const target of ['uncredited:mountain','conditional:mountain_settlements']){
 const res={};for(const id of ['RES:crop_dry','RES:animal_edible','RES:managed_animal_edible','RES:fish_edible','RES:potable_water','RES:ventilation_air','RES:V120l_crop:cereal','RES:V120l_crop:pulse','RES:V120l_crop:oilseed','RES:V120l_human_animal_energy']){const v=sum(total(target,id));if(v>1e-6)res[id]=v;}
 ordinaryUnderground[target]=res;
}
// Separate exact nested-city crop/energy requirements from the broad mountain
// habitat residuals. A traditional surface rotation is a comparator only,
// not an independent available farm, nutrition decision or worker certificate.
const cityCropIds=['RES:V120l_crop:cereal','RES:V120l_crop:pulse','RES:V120l_crop:oilseed'];
const cityCrop=cityCropIds.map((id,i)=>{
 const qs=annualPeriods.map(p=>sum(qDem(city,id,p).filter(d=>d.population_id==='OWNER/human/city_captives').map(d=>d.unmet)));
 const gross=[750,500,350][i],seed=[120,150,65][i],delivered=(gross-seed)*.95*.95,plantHa=sum(qs)/delivered;
 return {resource_id:id,quarter_kg:qs,net_delivered_kg_ha:delivered,planted_ha:plantHa,rotation_km2:plantHa*1.5/100,harvest_worker_days_at_16_per_ha:plantHa*16,harvest_workers_at_25_days:plantHa*16/25,one_harvest_storage_kg:sum(qs)/.95,freight_worker_days:sum(qs)/(.95*360)};
});
const cityFood={population_id:'OWNER/human/city_captives',crop_comparator:cityCrop,crop_rotation_km2:sum(cityCrop.map(x=>x.rotation_km2)),peak_harvest_workers_if_concurrent:sum(cityCrop.map(x=>x.harvest_workers_at_25_days)),food_freight_worker_days:sum(cityCrop.map(x=>x.freight_worker_days)),animal_energy_MJ:sum(total(city,'RES:V120l_human_animal_energy')),fungal_input_per_edible_kg:null,native_subterranean_input_rate:null,credit:0};
hold('underground_food','Independent surface or subterranean renewable organic input, net food conversion, transport/worker and cave capacity not proved; no unverified detrital crop credit. Existing R4/R6 surface farms cannot export while held local requirements and unidentified routes remain.');
// Mother ledger validity: the existing integrated validator checks all
// identity, parcel and worker claims; original H:held rows still zero
// except explicitly reclassified finite residuals above. The additional
// service faces are cross sections, and reported separately from surface.
const validation=validateIntegratedCandidate(l,base);
const after=annualBy(annualPeriods),stats=counts(after);
const adds=geo.filter(x=>['land','marine','freshwater'].includes(x.medium)),added=sum(adds.map(x=>x.area_km2)),surface=O.area.conditional_total_km2+added;
const restoredHistorical=Object.entries(O.remaining_historical_unincorporated).map(([key,v])=>({key,...v,r9_credit_from_historical_stock:0,reason:key.startsWith('freshwater_temperate')?'New conditional replacement model, not previous nonperiodic stock.':(O.unincorporated_reasons[key.split('|')[0]]??'No independent periodic, eligible producer recovered.')}));
const ledgerPath=root+'v120q_missing_supply_ledger.json.gz',deltaPath=root+'v120q_missing_supply_delta.json.gz',manifestPath=get('v120q_missing_supplies');
const delta={superseded_calendar_duplicates:duplicateRows,conditional_allocations:newFlows,new_holds:holds};
const inp=[op,cp,kp,mp,np,hp,get("v119y_aquatic_ecology"),get("v120j_marine_candidate"),get("v120l_agriculture_candidate"),O.ledger.path,O.crosswalk_delta.path,N.crosswalk.path,N.ledger.path,H.ledger.path];
const packed=x=>zlib.gzipSync(Buffer.from(JSON.stringify(x)),{level:9,mtime:0}), Lbuf=packed(l),Dbuf=packed(delta),digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest={version:'V120q',scope:'M3-R9 separate conditional missing supply model; no R10/M4',parent:'8ec44c6e66f352f32e7298ed299bb10217a89ac9',inputs:Object.fromEntries(inp.map(p=>[p,sha(p)])),ledger:{path:ledgerPath,sha256:digest(Lbuf)},delta:{path:deltaPath,sha256:digest(Dbuf)},active:'V120h',mandatory:'V119w',conventions:'V120p',historical_candidate:'V120o',validation,
 duplicate_rows_superseded:duplicateRows.length,duplicate_quantities:Object.fromEntries([...new Set(duplicateRows.map(x=>x.superseded.resource_id))].map(r=>[r,sum(duplicateRows.filter(x=>x.superseded.resource_id===r).map(x=>x.superseded.required))])),
 original_assessment:counts(original),corrected_assessment:counts(corrected),new_assessment:stats,original_by_resource:original,corrected_by_resource:corrected,assessment_by_resource:after,fish,water:{target:city,prior_demand_l:waterNeed,area_km2:wa,recharge_mm:150,recovery:recover,seasonal_shares:shares,halved_recharge_area_km2:wa*2,phases:waterPhases},air,limbo,remote_wild:remote,ordinary_underground_remaining:ordinaryUnderground,city_food_analytical:cityFood,restored_historical_audit:restoredHistorical,conditional_support:support,
 area:{prior_km2:O.area.conditional_total_km2,added_surface_km2:added,total_surface_km2:surface,radius_km:Math.sqrt(surface/(4*Math.PI)),additions:geo,by_medium:Object.fromEntries([...new Set(adds.map(x=>x.medium))].map(x=>[x,sum(adds.filter(a=>a.medium===x).map(a=>a.area_km2))])),planar_area_credited_km2:0,physical_verified:false},specialized_remaining:{original_holds_preserved:O.original_holds_retained,original_unresolved_preserved:O.original_unresolved_retained,original_unknown_rows_annual:O.known_unknown_assessment_counts.unknown,source_illithid_closed_persistence:false,eligible_new_host_events:0,all_unquantified_dependencies_held:true},historical_failed_screens_preserved:72,global_ecological_feasibility:false,physical_accommodation_verified:false,active_ledger_changed:false,global_census_changed:false,area_credit_authorized:false,resource_credit_authorized:false};
const mb=Buffer.from(JSON.stringify(manifest,null,2)+'\n');
for(const [path,b] of [[ledgerPath,Lbuf],[deltaPath,Dbuf],[manifestPath,mb]]){if(process.argv.includes('--write'))fs.writeFileSync(path,b);else assert(fs.readFileSync(path).equals(b),'nonreproducible '+path);}
console.log('PASS R9 conditional supply accounting',JSON.stringify({duplicateRows:duplicateRows.length,stats,added,area:surface,fish:fish.map(x=>({id:x.id,kg:sum(x.need_kg),area:x.selected_area_km2})),water:sum(waterNeed),air:sum(air.map(x=>x.annual_m3)),global_ecology:false}));
