// R11: assemble separate candidate from locally replayed R4/R6 witnesses.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {run} from './compile_agriculture_candidate_v120l.mjs';
import {validateIntegratedCandidate} from './lib/integrated_candidate_v120n.mjs';
const root='research/reconciliation/', read=p=>JSON.parse(p.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(p)):fs.readFileSync(p));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'), write=process.argv.includes('--write');
const plan=root+'v120s_constructive_plans.json',P=read(plan),basePath=root+'v120r_residual_candidate_ledger.json.gz',base=read(basePath), l=structuredClone(base);
const W=read(root+'v119w_mandatory_census.json'), canon=new Map(W.parts.filter(x=>x.pools).flatMap(x=>read(x.path).pools.map(p=>[p.id,p])));
const close=(a,b,label='')=>assert(Math.abs(a-b)<=1e-4+1e-8*Math.max(1,Math.abs(a),Math.abs(b)),label+': '+a+' != '+b);
const sum=a=>a.reduce((s,x)=>s+x,0),delta=[],results=[];
l.scenario_id='V120s:R11:conditional_constructive';l.exclusive_set='R11:separate_from_V120h_and_prior_candidates';
l.sources.push({id:'R11',ref:plan,evidence:'Approved conventions permit bounded candidate mechanisms, not adoption of rates, added heads or geography. R10 source review retained.'});
const prov=['R11'], resource=(id,unit,kind='physical')=>{const x=l.resources.find(r=>r.id===id);if(x)assert(x.unit===unit&&x.kind===kind);else l.resources.push({id,unit,kind,provenance:prov});};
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
for(const z of P.scopes){
 if(z.status!=='conditional_LP'){results.push({id:z.id,status:z.status});continue;}
 const scope='R11:'+z.id,hab=z.habitat,c=z.cohort,medium=z.kind==='limbo'?'planar':'land',targetIds=new Set(z.target.flat().map(d=>d.population_id)),cs=new Map(canon);
 const supportIds=[],parent={resources:base.resources,populations:base.populations.filter(p=>targetIds.has(p.id)),periods:base.periods.map((p,i)=>({demands:i<4?[]:z.synthetic[i-4].map(d=>({...d,id:scope+':synthetic:'+d.population_id+':'+d.resource_id,habitat_id:hab}))}))};
 const targetOwner=z.kind==='limbo'?z.pool:'SUPPORT:V120s:'+z.id+':adult';
 if(z.kind!=='limbo')for(const [stage,n] of [['adult',c.adults],['child',c.children]]){
  if(!n)continue;const id='SUPPORT:V120s:'+z.id+':'+stage;supportIds.push(id);cs.set(id,{id,n,taxon:'GROUP:HUMAN',stage:stage==='adult'?'adult':'juvenile'});
  parent.populations.push({id,quantity:n,habitat_id:hab,role:'conditional_additional_support',original_unit:'individual'});
  for(let q=0;q<4;q++)for(const [r,key] of [['RES:crop_dry','crop'],['RES:managed_animal_edible','meat'],['RES:potable_water','water']])parent.periods[q+4].demands.push({id:scope+':'+id+':'+q+':'+key,population_id:id,habitat_id:hab,resource_id:r,required:z.support_demand[q][stage+'_'+key]});
 }
 const providers=[{pool:targetOwner,start:0,workers:c.workers,role:'general',days:c.replay_days,habitat:hab}];
 const ext={supportIds,census:cs,adultId:targetOwner,cohort:c,planPath:plan,meatOnlyIds:z.kind==='city'?[]:[...targetIds],energyDietIds:z.kind==='limbo'?[z.pool]:[]};
 const child=run('R11_'+z.id,z,z.result,hab,providers,parent,false,ext);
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
  const oldRows=rows.map(r=>{
   const choices=o.demands.filter(d=>d.population_id===r.population_id&&d.resource_id===r.resource_id&&d.scope===r.scope&&d.satisfied===0);
   assert.equal(choices.length,1,scope+' original target '+r.id+' '+o.id);
   close(choices[0].required,r.required,'original periodic need');return choices[0];
  });
  // Each old row is retained identically in an explicit reversible delta.
  // Limbo changes the diet proxy, not the mandatory population; city retains
  // exact crop/energy demand IDs; remote mass-for-mass replacement.
  const remap=new Map(),used=new Set();
  for(const d of p.demands){
   let id=pfx(d.id),prior=null;
   if(targetIds.has(d.population_id)&&z.kind!=='limbo'&&d.resource_id!=='RES:ag_worker_day'){
    prior=oldRows.find(r=>r.population_id===d.population_id&&(z.kind==='remote'?r.resource_id==='RES:animal_edible'&&d.resource_id==='RES:managed_animal_edible':r.resource_id===d.resource_id));
    if(prior){close(d.required,prior.required,'exact replaced demand');id=prior.id;used.add(prior.id);}
   }
   remap.set(d.id,id);o.demands.push({...d,id,scope,provenance:prov,...(prior?{prior_resource_id:prior.resource_id,prior_scope:prior.scope}:{})});
  }
  if(z.kind!=='limbo')assert.equal(used.size,oldRows.length);
  for(const d of oldRows){
   // Remove by reference, not ID (new row deliberately keeps old stable ID).
   const k=o.demands.indexOf(d);assert(k>=0);o.demands.splice(k,1);
   delta.push({period:o.id,prior:d,replacement_ids:z.kind==='limbo'?p.demands.filter(x=>x.population_id===d.population_id&&['RES:managed_animal_edible','RES:V120l_crop:cereal','RES:V120l_crop:pulse','RES:V120l_crop:oilseed'].includes(x.resource_id)).map(x=>remap.get(x.id)):[d.id]});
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
 if(z.kind==='limbo')hold(scope+':native','Hypothetical native ground, light, soil fertility, water recharge, age/occupation eligibility, livestock adaptation and githzerai demographic renewal; 40% resident interval provisional, no infinite magic or imports.');
 else hold(scope+':support_demography','Conditional support humans with age-cohort replacement comparator; real family formation, compatible labour roles, infrastructure and physical housing require adjudication.');
 results.push({id:z.id,kind:z.kind,habitat:hab,status:'conditional_8_quarter_balance',medium,area_km2:sum(Object.values(parcels).filter(Boolean).map(id=>l.ownership.faces.find(x=>x.id===id).area_km2)),parcels,workers:c.workers,additional_humans:z.kind==='limbo'?0:c.residents,additional_cattle:z.result.herd,opening_wood_kg:c.opening_structure_kg,wood_kg_year:sum(c.wood_kg),standing_woody_kg:standingWood,conditional_disk_radius_km:Math.sqrt(sum(Object.values(parcels).filter(Boolean).map(id=>l.ownership.faces.find(x=>x.id===id).area_km2))/Math.PI),cart_direct_distance_comparator_km:9,cart_area_comparator_km2:Math.PI*81,opening_construction_days:c.opening_construction_days,quarters:child.quarters,shock_20pct:z.shock_20pct,shock_fixed_area_20pct:z.shock_fixed_area_20pct,shock_area:z.shock_area});
}
// Habitat correction and bounded independent littoral producer. The source
// permits fresh/deep water and aquatic vegetation, not an assumed fish diet.
// 50 t dry/km²/y gross, 35% structural renewal, 25% competition, 40% surplus;
// winter access is conditional on a nonfreezing illuminated littoral. No old
// fish production or reserve is used; the adjoining deep strip is independent.
const hip='ENCOUNTER/S0242:encounter',plant='RES:R11_hippocampus_vegetation',scope='R11:hippocampus',hab='uncredited:mountain';
resource(plant,'kg_dry');
const seasonShare=[.10,.35,.35,.20],accessFraction=[.30,.65,.80,.50],grossYield=50000,coreDensity=100000;
const annualNeed=35*500*.02*365,minimum=Math.max(...[91,91,91,92].map((days,q)=>35*500*.02*days/(grossYield*seasonShare[q]*.4*accessFraction[q])));
const littoral=minimum*1.15,deep=littoral/4;
const littoralParcel=parcel(scope,hab,'freshwater','littoral',littoral),deepParcel=parcel(scope,hab,'freshwater','deep_access',deep);
const veg=account(scope,hab,scope+':stock',plant,hip,[littoralParcel]),vegRoute=scope+':route';
boundedRoute(vegRoute,hab,plant,35*500*.02*92);
const plantReplay=[];
for(const o of l.periods){
 const q=o.ordinal%4,need=35*500*.02*o.days,gross=littoral*grossYield*seasonShare[q],core=littoral*coreDensity,renewal=gross*.35,competition=gross*.25,accessible=gross*.4*accessFraction[q];
 assert(need<=accessible);const dem=o.demands.filter(d=>d.population_id===hip&&d.resource_id==='RES:fish_edible'&&d.satisfied===0);assert.equal(dem.length,1);
 const d=dem[0];delta.push({period:o.id,prior:structuredClone(d),replacement_ids:[d.id],reason:'Source p189 aquatic vegetation, not fish; dry biomass analogue not equal wet fish proxy'});
 d.prior_resource_id=d.resource_id;d.resource_id=plant;d.required=need;d.unmet=0;d.satisfied=need;d.scope=scope;d.provenance=prov;
 o.stocks.push({id:veg.id,opening:core,production:gross,production_ref:o.id+'|'+veg.production_channel,closing:core,losses:[{amount:renewal,reason:'core mortality replaced'},{amount:competition,reason:'other consumers'},{amount:gross-renewal-competition-need,reason:'unaccessed or surplus turnover'}],provenance:prov});
 o.allocations.push({id:scope+'|'+o.id+':feeding',account_id:veg.id,demand_id:d.id,amount:need,access_id:vegRoute,provenance:prov});
 plantReplay.push({period:o.id,need,gross,core,renewal,competition,accessible,minimum_access:need/(gross*.4)});
}
const geometry={hippocampus:{source_pages:[189],conditional_littoral_km2:littoral,additional_deep_km2:deep,minimum_littoral_km2:minimum,conditional_rectangle_width_km:5,conditional_rectangle_length_km:(littoral+deep)/5,littoral_depth_m:5,deep_depth_m:30,productive_volume_m3:littoral*5e6,deep_volume_m3:deep*30e6,annual_need_kg:annualNeed,zero_winter_production_deficit_kg:35*500*.02*91,half_productivity_minimum_littoral_km2:minimum*2,quarters:plantReplay,actual_coordinates_verified:false},
 sahuagin:{source_pages:[306,307],prior_reservation:'R6:sahuagin:analytical_reserve',current_area_km2:109546.79829816105,conditional_band_offshore_km:[35.405568,64.37376],band_width_km:28.968192,conditional_band_length_km:109546.79829816105/28.968192,depth_source_m:[30.48,457.2],existing_productive_depth_m:50,existing_oxygenated_depth_m:80,capital_canyon_depth_unresolved:true,actual_placement:false,source_habitat:'warm temperate saltwater; no freshwater',historical_subtropical_anchor_superseded_as_candidate:true},
 city:{source_habitat:'mountain underground',producer_scope:'R11:city',captive_id:'OWNER/human/city_captives',captive_labour_credit:0,existing_spring_and_passive_air_preserved:true,conditional_cart_service_kg_per_worker_day:360,actual_cave_route_grade_and_length_verified:false},
 freshwater:{cold_source_pages:[118],cold_area_km2:1046.568996538564,temperate_area_km2:29583.221742009573,existing_R9_conditional_depths_m:[30,15,10],cold_disk_radius_km:Math.sqrt(1046.568996538564/Math.PI),temperate_disk_radius_km:Math.sqrt(29583.221742009573/Math.PI),actual_lake_river_partition_verified:false}};
hold('R11:hippocampus','Primary p189 herbivore. Conditional 500kg equine analogue, 2% live mass dry vegetation/day; separate littoral producer and deep access strip close numerical food balance only. Winter light/temperature, aquatic nutrients, plant recruitment, actual depth and herd placement unverified.');
hold('R11:S0392','Primary pp306–307 temperate saltwater table and warm coastal prose take precedence over incompatible historical subtropical anchor. R9 reserve is a conditional warm-temperate candidate with strip dimensions, not actual placement; capital canyon, nursery and oxygenated productive volume unverified. No additional area or resource credit.');
hold('R11:illithid_exception','Owner approved literal non-replacement exception; p251 R<=2s<1 remains impossible indefinitely. Exact opening adult, elder brain and unknown tadpole census retained; no renewable supply from mandatory identities.');
const validation=validateIntegratedCandidate(l,base);
const areaByMedium={};for(const f of l.ownership.faces)areaByMedium[f.medium]=(areaByMedium[f.medium]??0)+f.area_km2;
const surface=sum(Object.entries(areaByMedium).filter(([k])=>['land','marine','freshwater','marine_reserve'].includes(k)).map(([,v])=>v));
const output=root+'v120s_constructive_candidate_ledger.json.gz',deltaPath=root+'v120s_constructive_candidate_delta.json.gz';
function emit(p,x,gz=false){const raw=JSON.stringify(x,null,gz?0:2)+(gz?'':'\n');const b=gz?zlib.gzipSync(raw,{mtime:0,level:9}):Buffer.from(raw);if(write)fs.writeFileSync(p,b);else assert(b.equals(fs.readFileSync(p)),p+' reproduction');}
emit(output,l,true);emit(deltaPath,delta,true);
const residue={},popById=new Map(l.populations.map(p=>[p.id,p])),resById=new Map(l.resources.map(r=>[r.id,r]));
for(const p of l.periods.slice(4))for(const d of p.demands){
 const x=popById.get(d.population_id),klass=x.census_interval?'mandatory':x.reference_only?'historical_reference_support':'selected_support';
 const k=d.resource_id+'|'+klass;
 if(d.unmet===null||d.unmet>1e-8*Math.max(1,d.required)){
  const a=residue[k]??{resource_id:d.resource_id,unit:resById.get(d.resource_id).unit,identity_class:klass,finite_unmet:0,finite_rows:0,unknown_rows:0};
  if(d.unmet===null)a.unknown_rows++;else{a.finite_rows++;a.finite_unmet+=d.unmet;}residue[k]=a;
 }
}
const oldRemoteMass=sum(delta.filter(x=>x.period.startsWith('Y1')&&x.prior.scope==='R3'&&x.prior.resource_id==='RES:animal_edible').map(x=>x.prior.required));
const report={version:'V120s',parent:'V120r',active:'V120h',mandatory:'V119w',plan:{path:plan,sha256:sha(plan)},ledger:{path:output,sha256:sha(output)},delta:{path:deltaPath,sha256:sha(deltaPath)},results,geometry,validation,residual_by_resource_identity:residue,remote_mass_replaced_kg_year:oldRemoteMass,areaByMedium,planetary_surface_km2:surface,radius_km:Math.sqrt(surface/(4*Math.PI)),additional_humans:sum(results.map(r=>r.additional_humans??0)),additional_cattle:sum(results.map(r=>r.additional_cattle??0)),physical_accommodation:false,periodic_global_balance:false,minimum_proven:false,approved_nonreplacement_exception:true};
emit(root+'v120s_constructive_candidate.json',report);console.log('PASS integrated accounting',surface,report.radius_km,areaByMedium,report.additional_humans,report.additional_cattle);
