// M3 Prompt 13F: append-only dependency refinement of the exact V120g global ledger.
// Existing accounting engine, census, physical owners, flows and alternatives retained.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {validateGlobalLedger} from './lib/global_resource_v120b.mjs';
import {DAYS,cadence,ventilation,substrate,transferable,validateEventClaims} from './lib/special_dependencies_v120h.mjs';
const rec='research/reconciliation/',write=process.argv.includes('--write'),read=p=>JSON.parse(p.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(p)):fs.readFileSync(p)),sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const paths=['v120g_global_resource','v119w_mandatory_census','v119s_capacity_ledgers','v120c_marine_trophic','v120d_forest_trophic','v120e_owner_economy','v120f_free_agriculture','v120g_terrestrial_prey'].map(x=>rec+x+'.json');
const [P,W,S,C,D,E,F,G]=paths.map(read),input=new Set(paths);
for(const x of [P.ledger,P.audit]){assert.equal(sha(x.path),x.sha256);input.add(x.path);}
const l=read(P.ledger.path),a=read(P.audit.path),oldCounts=l.periods.map(p=>p.demands.length),reviewPath='data/special_dependencies_v120h.json',R=read(reviewPath);input.add(reviewPath);
assert.equal(R.source_sha256,W.source_sha256);
const parts=k=>W.parts.filter(t=>t[k]).flatMap(t=>{input.add(t.path);assert.equal(sha(t.path),t.sha256);return read(t.path)[k];});
const habitatSource=read(S.source_coverage_file.path);input.add(S.source_coverage_file.path);assert.equal(sha(S.source_coverage_file.path),S.source_coverage_file.sha256);
const undergroundTerms=new Set(habitatSource.habitat_term_index.filter(x=>x.axis==='terrain'&&['underground','cave'].includes(x.value)).flatMap(x=>x.clause_refs.filter(c=>!c.negative).map(c=>c.habitat_id)));
const undergroundProfiles=new Set(habitatSource.profile_route_index.filter(x=>undergroundTerms.has(x.habitat_id)).map(x=>x.profile_id));
const pools=parts('pools'),byPool=new Map(pools.map(p=>[p.id,p])),reg=new Map(a.census_pools.map(p=>[p.pool_id,p])),pop=new Map(l.populations.map(p=>[p.id,p])),deps=new Map(l.dependencies.map(d=>[d.id,d])),reviews=new Map(R.review.map(r=>[r.profile,r]));
for(const id of Object.keys(a.special))assert(reviews.has(id),'missing specialized profile '+id);
assert.equal(reg.size,1173);
l.scenario_id='V120h_reference';l.exclusive_set='V120h_global';
const source=(id,ref,evidence)=>l.sources.push({id,ref,evidence});
source('V120H_MODEL','docs/SPECIAL_DEPENDENCIES_V120H.md','Conditional bounds, unknowns and non-additive alternatives; no source or owner decision inferred');
source('V120H_ROUTES',rec+'v119w_mandatory_census.json; '+rec+'v119v_production.json','Inherited identity/phase and production routes, no current additional stock; source evidence retained');
source('V120H_CAVE','https://www.usgs.gov/geology-and-ecology-of-national-parks/ecology-mammoth-cave-national-park; https://www.usgs.gov/publications/biogeochemistry-anchialine-caves-progress-and-possibilities','Cave external detritus and some conditional chemosynthesis; no local measured productivity');
source('V120H_FUNGAL','https://pmc.ncbi.nlm.nih.gov/articles/PMC5050175/','Oyster mushroom fresh biological efficiency relative to dry substrate varies by feedstock; not myconid physiology');
source('V120H_AIR','https://www.nist.gov/publications/carbon-dioxide-generation-rates-building-occupants','Human CO2-generation analogue; simplified steady mixing and conditional concentration increments, not cave safety specification');
source('V120H_WATER','https://www.ncbi.nlm.nih.gov/books/NBK579449/table/ch5.tab1/','WHO human domestic service levels as comparative proxies, not source requirements');
for(const r of R.review)source('V120H_MM:'+r.profile,'MM2e TSR2140 1994 pp'+r.printed_pages.join(',')+'; SHA256 '+R.source_sha256,r.evidence+'; '+reviewPath);
source('V120H_FLESH','MM2e TSR2140 1994 p164; SHA256 '+W.source_sha256,'Fresh extracted prose; six distinct human bodies minimum standard flesh golem, not contemporary prey or recurring consumption');
const resource=(id,unit,kind)=>{assert(!l.resources.some(r=>r.id===id));l.resources.push({id,unit,kind,provenance:['V120H_MODEL']});};
for(const [id,unit,kind] of [['RES:psionic_feed_event','unit','service'],['RES:homewind_feed_event','unit','service'],['RES:mineral_meal_event','unit','service'],['RES:blood_game_point','unit','service'],['RES:ventilation_air','m3','service'],['RES:host_event','unit','service'],['RES:planar_access','unit','service'],['RES:heat_input','MJ','physical'],['RES:light_access','unit','service'],['RES:emotion_source','unit','service'],['RES:memory_source','unit','service'],['RES:construct_material','unit','physical'],['RES:bound_spirit','unit','service']])resource(id,unit,kind);
const prov=r=>['V120H_MODEL',...(r?['V120H_MM:'+r.profile]:['V120H_ROUTES'])];
const categories=new Map(pools.map(p=>[p.id,new Set()])),coverage=new Map(pools.map(p=>[p.id,[]]));
function refine(p,kind,resource_id,note,provenance,rate=null,demand=false,extra={}){
 categories.get(p.id).add(kind);
 for(const id of reg.get(p.id).population_ids){
  const q=pop.get(id),did='V120H:'+kind+':'+id+':'+resource_id;
  assert(!deps.has(did),'duplicate refinement '+did);
  const d={id:did,population_id:id,resource_id,status:'unresolved',note,provenance,...extra};deps.set(did,d);l.dependencies.push(d);reg.get(p.id).dependencies.push(did);coverage.get(p.id).push(did);
  if(demand)for(const period of l.periods){const required=rate===null?null:rate*q.quantity*period.days/DAYS;period.demands.push({id:period.id+':'+did,population_id:id,resource_id,habitat_id:q.habitat_id,required,satisfied:0,unmet:required,provenance,audit:true,refinement:'V120h',annual_per_unit:rate,...extra});}
 }
}
const extraByMechanism={magic_or_meat:'RES:magical_dependency',psionic:'RES:psionic_point',manifestation:'RES:planar_access',planar_wind:'RES:homewind_feed_event',mineral:'RES:mineral_food',heat:'RES:heat_input',medium:'RES:habitat_water',emotional:'RES:emotion_source',corpse:'RES:corpse_food',blood:'RES:blood_food',psionic_host:'RES:host_event',brain:'RES:brain_victim_equivalent',meat:'RES:animal_edible',assimilation:'RES:host_event',magical_pool:'RES:magical_dependency',plasma:'RES:blood_food',plant:'RES:light_access',memory:'RES:memory_source',undead:'RES:maintenance',mineral_and_enchanted:'RES:mineral_food',substrate:'RES:substrate_dry',brain_coproduct:'RES:humanoid_flesh',insect:'RES:unknown_food',fungal_garden:'RES:subterranean_primary_input',trade:'RES:unknown_food',planar_ordinary:'RES:planar_access',host:'RES:host_event',manufacture_biological:'RES:maintenance',nonfeeding:'RES:maintenance',flexible_food:'RES:unknown_food',dragon_food:'RES:unknown_food',dragon_mixed:'RES:mineral_food',dragon_mineral:'RES:mineral_food',dragon_medium:'RES:habitat_water',rock_cadence:'RES:mineral_food',mephit:'RES:maintenance'};
const specialRegister=R.review.map(r=>{
 const profile=a.profiles.find(p=>p.profile===r.profile);assert(profile);
 const direct=pools.filter(p=>p.profile===r.profile),route=a.support_routes.find(t=>t.profile===r.profile),ids=[...new Set([...direct.map(p=>p.id),...(route?.current_pools||[])])];
 return {...r,source_id:'V120H_MM:'+r.profile,pool_ids:ids,scope_ids:profile.scope_ids,source_status:profile.status,source:profile.source,allocated_supply:null,status:ids.length?'mechanism_indexed_supply_unresolved':'profile_scope_held_no_numeric_population'};
});
for(const r of specialRegister)for(const pid of r.pool_ids){
 const p=byPool.get(pid);assert(p);
 refine(p,'profile_'+r.profile,extraByMechanism[r.mechanism],r.interpretation,prov(r),null,false,{temporal_basis:'source mechanism; rate/eligibility unknown; not additive replacement of prior proxy'});
}
for(const p of pools){
 const living=p.stock_class==='living_individual'||p.stock_class==='swarm_insect',s=p.site||'';
 const direct=/^subsurface:|subterranean|fungal community|cave lair/i.test(s)&&!s.includes('kraken_trench');
 // Site labels are inherited candidate placement; not a surveyed subsurface population.
 if(direct){
  refine(p,'subsurface_input','RES:subterranean_primary_input','Explicit candidate underground site; food proxies remain existing demands. Detrital import, fungal substrate, verified chemosynthetic energy or trade needed; no solar yield assigned inside cavern.',['V120H_CAVE','V120H_MODEL']);
  if(living)refine(p,'subsurface_medium','RES:ventilation_air','Air-breathing physiology, occupancy, oxygen/CO2 or aquatic medium conditional; no universal airflow or cave capacity certified. For submerged sites use water oxygen instead.',['V120H_AIR','V120H_MODEL']);
 }
 if(!direct&&undergroundProfiles.has(p.profile))refine(p,'source_subsurface_option','RES:subterranean_primary_input','V119s positive underground/cave context, not actual underground occupancy. Preserve alternative surface or aquatic habitat; no independent input stock or numerical airflow debit.',['V120H_ROUTES','V120H_MODEL']);
 if(p.plane!=='Prime Material (candidate)'||p.origin_planes?.some(x=>x!=='Prime Material'&&x!=='Prime Material (candidate)')){
  refine(p,'plane_connection','RES:planar_access','Retain native/visit/unknown plane distinction, route_ref and conditional environment. Local production or bounded conserved portal transport, not Prime acreage or unlimited summoning.',['V120H_ROUTES','V120H_MODEL'],null,false,{plane:p.plane,origin_planes:p.origin_planes,route_ref:p.route_ref});
 }
 if(!living){
  refine(p,'typed_phase','RES:maintenance','Typed '+p.stock_class+'; ongoing maintenance/recurrence, egg incubation or creator dependency separately held. Nil diet where explicitly stated is not proof of no maintenance. Historical input and alternate life stage not added.',['V120H_ROUTES','V120H_MODEL'],null,false,{stock_class:p.stock_class});
 }
 if(p.id==='OWNER/illithid/elderbrain')refine(p,'elder_pool','RES:habitat_water','Elder brain pool and tadpole medium, quality, renewal, mature replacement and unknown tadpole count retained; no owner-region population or food revision.',['V120H_ROUTES','V120H_MODEL']);
}
const routeRegister=a.support_routes.map(r=>{
 const resource_id=/host|conversion|postmortem/.test(r.mechanism)?'RES:host_event':/planar|transferred/.test(r.mechanism)?'RES:planar_access':/production|manufactured/.test(r.mechanism)?'RES:construction_service':'RES:maintenance';
 for(const id of r.current_pools){const p=byPool.get(id);assert(p);refine(p,'route_'+r.profile,resource_id,r.note+'; distinguish prior production/conversion, current compatible identity and renewable future event. No new supply or double-use.',['V120H_ROUTES','V120H_MODEL'],null,false,{temporal_basis:r.mechanism});}
 return {...r,resource_id,eligible_current_host_certificates:[],renewable_event_capacity:null,conditional_supply:null};
});
for(const p of pools){
 if(p.profile==='S0038')refine(p,'weekly_feed','RES:psionic_feed_event','One successful feed per seven days at minimum; annualized event equivalent, not donor count or PSP dose. Rolling deadline and nearby donor still required.',prov(reviews.get(p.profile)),DAYS/7,true,{basis:'published_cadence'});
 if(p.profile==='S0130')refine(p,'monthly_wind','RES:homewind_feed_event','Home-plane wind feeding at least every month, 30-day comparison; annualized event equivalents, route and wind availability unknown.',prov(reviews.get(p.profile)),DAYS/30,true,{basis:'published_cadence'});
 if(p.profile==='S0157')refine(p,'rock_meal','RES:mineral_meal_event','Rock meal every two or three months sufficient; four annual events as low cadence under 12-month calendar. Mass, rock compatibility and access unresolved.',prov(reviews.get(p.profile)),4,true,{basis:'published_cadence_range_lower'});
 if(p.profile==='S0323')refine(p,'blood_game_maintenance','RES:blood_game_point','1 lost HP per 12h without feeding, 2 blood HP per restored HP. Conditional steady fed maintenance with no battle loss; game points not kg or donor count.',prov(reviews.get(p.profile)),4*DAYS,true,{basis:'published_game_rate'});
 // Only known human populations explicitly assigned below ground. Owner
 // captives nested within adults, not a second population; water already booked.
 if(['OWNER/human/city_captives','ENCOUNTER/V6A008:encounter'].includes(p.id)){
  const v=ventilation(1,.005,1000);
  refine(p,'human_air_proxy','RES:ventilation_air','Conditional full-time underground occupancy; adult-like CO2 .005 L/s, concentration rise .001; fresh air volume is throughput, not cavern size or oxygen production. No supply credited.',['V120H_AIR','V120H_MODEL'],v.annual_m3,true,{basis:'conditional_analogue'});
 }
}
for(const x of a.construction.types){
 const ps=pools.filter(p=>p.profile===x.profile);assert(ps.length);
 for(const p of ps)refine(p,'standard_manufacture','RES:construct_material','Standard conditional one-time manufacture: inherited cost, time and eligible creator class; no gp-to-kg conversion or annual duty. Nil nutritional diet does not establish repairs/life span.',['V120H_ROUTES','V120H_FLESH','V120H_MODEL'],null,false,{production_profile:x.profile});
}
const constructSpiritPools=pools.filter(p=>['S0204','S0205','S0206','S0207'].includes(p.profile));
for(const p of constructSpiritPools)refine(p,'bound_earth_spirit','RES:bound_spirit','General golem prose p164 describes bound elemental spirit; no separate additive native body, verified capture or renewal.',['V120H_FLESH','V120H_MODEL']);
const globalHolds={
 specific:'Specialized diets cannot be met merely by ordinary food proxy. Keep inherited scoped flows exact pending compatible source/diet decisions (notably mudman fish). Gauth magic versus flesh are exclusive.',
 host:'No new compatible renewable host, blood/plasma, corpse, psionic donor or death-event identity certificate. No mandatory body or historical death reused. Keep distinct stages and cases.',
 geology:'Mineral extraction requires compatible grade, accessible reserves, depletion, labour and freight. Enchanted metal is a separate unknown material/service; no kilogram or GP equivalence.',
 under:'Subsurface chamber envelopes are not productive volumes; no measured detrital/chemosynthetic energy, usable layers, water, cooling, airflow or import capacity.',
 plane:'Limbo/Astral/elemental/other contexts require independent producers or bounded portals; no inferred Prime acreage. All unassigned plane and placement holds persist.',
 renewal:'Construct opening schedule is not annual demand. Spell eligibility, bound spirits, material provenance, repair, destruction, lifetime replacement and parallel work remain unknown.',
 transfers:'No certified cross-ecosystem surplus or access; existing allocations, competing demands, reserve and seed retention, ring-fence, stock and worker claims untouched. No new transfer or harvesting credit.',
 scope:'All 44 inherited special profiles and supplemental cases indexed; profile-only/no finite stock and host/phase source adjudications remain open. No unknown numeric value set to zero.'
};
for(const [k,note] of Object.entries(globalHolds))l.holds.push({id:'V120H:GLOBAL:'+k,status:'unresolved',note,provenance:['V120H_MODEL','V120H_ROUTES']});
const sum=xs=>xs.reduce((v,x)=>v+x,0);
const assessment=l.periods.slice(4),allDemands=assessment.flatMap(q=>q.demands);
const pidSet=ids=>new Set(ids.flatMap(id=>reg.get(id).population_ids));
function demandSummary(ids){
 const set=pidSet(ids),result={};
 for(const d of allDemands)if(set.has(d.population_id)){
  const v=result[d.resource_id]??={required:0,satisfied:0,unmet:0,unknown_rows:0};
  if(d.required===null)v.unknown_rows++;else{v.required+=d.required;v.satisfied+=d.satisfied;v.unmet+=d.unmet;}
 }for(const v of Object.values(result)){v.total_required=v.unknown_rows?null:v.required;}return result;
}
const ofProfile=id=>pools.filter(p=>p.profile===id),ids=ps=>ps.map(p=>p.id),n=ps=>sum(ps.map(p=>p.n)),withCat=k=>pools.filter(p=>categories.get(p.id).has(k));
const cave=withCat('subsurface_input'),air=pools.filter(p=>['OWNER/human/city_captives','ENCOUNTER/V6A008:encounter'].includes(p.id)),myco=ofProfile('S0330'),mole=ofProfile('S0038'),wind=ofProfile('S0130'),mist=ofProfile('S0323'),thought=ofProfile('S0449'),limbo=ofProfile('S0192').filter(p=>p.plane==='Limbo');
const fungusProxy=demandSummary(ids(myco))['RES:forage_dry'].required;
const mineral= ['S0132','S0391','S0484','S0485'].flatMap(ofProfile);
const dragonReviews=R.review.filter(r=>r.printed_pages.includes(63)||r.profile==='S0093');const dragonPools=pools.filter(p=>dragonReviews.some(r=>r.profile===p.profile));const galeb=ofProfile('S0157'),steel=ofProfile('S0113');
const planeGroups=Object.fromEntries([...new Set(pools.map(p=>p.plane))].map(plane=>{const ps=pools.filter(p=>p.plane===plane);return [plane,{pools:ps.length,stock_by_class:Object.fromEntries([...new Set(ps.map(p=>p.stock_class))].map(cl=>[cl,n(ps.filter(p=>p.stock_class===cl))])),demand:demandSummary(ids(ps))}];}));
const candidates=l.accounts.filter(x=>['RES:crop_dry','RES:forage_dry','RES:animal_edible','RES:managed_animal_edible','RES:fish_edible','RES:potable_water'].includes(x.resource_id)).map(x=>{
 const closing=assessment.map(p=>p.stocks.find(s=>s.id===x.id).closing);
 return {account_id:x.id,owner:x.owner,habitat_id:x.habitat_id,resource_id:x.resource_id,closing_by_quarter:closing,existing_route_ids:l.access.filter(z=>z.from_habitat===x.habitat_id&&z.resource_id===x.resource_id).map(z=>z.id),certified_renewable_surplus:null,verified_new_route_capacity:null,reserved: null,credited_transfer:transferable({closing:Math.max(...closing),reserved:Math.max(...closing),renewableSurplus:null,routeCapacity:null,compatible:false,certified:false}),reason:'Closing stock is not renewable free surplus; future obligations, seed/fodder/ring-fence, route/eligibility unresolved.'};
}).filter(x=>x.closing_by_quarter.some(v=>v>1e-7));
const eventClaims=[];assert.equal(validateEventClaims([],eventClaims),0);
const construction={...P.construction,standard_types:a.construction.types.map(t=>({profile:t.profile,n:t.n,cost_gp:t.standard_batch_cost_gp,creator_days:t.serial_creator_days,creator_options:t.creator_options})),flesh_minimum_distinct_bodies_per_standard_item:6,body_input_phase:'pre-opening only, no overlap or supply certificates',body_input_requirement:6*n(ofProfile('S0206')),replacement_sensitivity:[.01,.05,.1].map(f=>({annual_fraction:f,expected_items:f*sum(a.construction.types.map(x=>x.n)),cost_gp:f*sum(a.construction.types.map(x=>x.standard_batch_cost_gp)),creator_days:f*sum(a.construction.types.map(x=>x.serial_creator_days))})),note:'Stress tests, not source attrition or a new debit; actual repair/replacement/creator time unknown'};
const bounds={
 limbo:{pool_ids:ids(limbo),n:n(limbo),demand:demandSummary(ids(limbo)),water_comparator_litre_per_year:[5.3,20,50].map(rate=>({rate,n:n(limbo),litre:n(limbo)*rate*DAYS})),note:'Human water service analogy only, not gith physiology or additive existing demands; producer/portal segregated from Prime.'},
 planes:planeGroups,
 underground:{site_basis:'explicit subsurface, subterranean, fungal community or cave lair label; excludes aquatic trench; no measured occupancy',pool_ids:ids(cave),pools:cave.length,additional_source_option_pool_ids:ids(withCat('source_subsurface_option')),stock_by_class:Object.fromEntries([...new Set(cave.map(p=>p.stock_class))].map(cl=>[cl,n(cave.filter(p=>p.stock_class===cl))])),existing_and_revised_demands:demandSummary(ids(cave)),geographic_candidates:S.summary,air_human_subset:{pool_ids:ids(air),n:n(air),sensitivity:[500,1000,1500].map(delta=>({delta_ppm:delta,...ventilation(n(air),.005,delta)})),water_existing:demandSummary(ids(air))['RES:potable_water'],water_comparator_litre_per_year:[5.3,20,50].map(rate=>({rate,litre:n(air)*rate*DAYS})),note:'Full-time human-like flow through cave, not safety guarantee; no other species or owners assumed. Water alternatives compare, do not add to existing demand. CO2 source .005 L/s; delta concentration is hypothetical.'},myconid:{pool_ids:ids(myco),n:n(myco),inherited_forage_proxy_kg_dry:fungusProxy,conditional_same_dry_edible_substrate_kg:[.10,.35,.74].map(freshYield=>({fresh_kg_per_dry_kg:freshYield,dry_fraction:.1,per_1000_kg_dry_fungal_food:substrate(1000,freshYield,.1),if_equal_to_inherited_forage_proxy:substrate(fungusProxy,freshYield,.1)})),note:'Same dry mass is a dimensional sensitivity, not equivalent nutrition or proven requirement. Need feedstock provenance, nutrients, water, oxygen, labour and waste; no import or production credit.'}},
 psionic:{thought_eater_n:n(thought),thought_year_PSP:n(thought)*3*24*DAYS,thought_daily_PSP:n(thought)*3*24,donor_sensitivity:[1,5,10,20].map(rate=>({renewable_surplus_PSP_per_donor_day:rate,minimum_donors:Math.ceil(n(thought)*3*24/rate)})),brain_mole_n:n(mole),brain_mole_annualized_feed_events:cadence(n(mole),7),aerial_servant_n:n(wind),homewind_annualized_events:cadence(n(wind),30),note:'Frequency bounds are not integer donor or harvest counts. Need actual renewable surplus, recovery and temporal range; no shared PSP credit.'},
 blood:{vampiric_mist_n:n(mist),game_blood_points_per_year:n(mist)*4*DAYS,other_blood_mass_rate:null,compatible_event_capacity:null,note:'Rule-point comparison at steady HP without combat, not kilograms or number of victims; no donor allocated.'},
 minerals:{pool_ids:ids(mineral),n:n(mineral),mass_rate_kg_per_head_day:null,sensitivity:[.01,.1,1].map(rate=>({rate_kg_per_day:rate,annual_kg:n(mineral)*rate*DAYS,example_ore_kg_10pct_grade_75pct_recovery:n(mineral)*rate*DAYS/.1/.75})),enchanted_metal_annual_unit:null,note:'Dimensional stress tests only, not inferred biological rates/minima. Grade/recovery conditional; native and Prime purchases distinct.'},
 dragons:{pool_ids:ids(dragonPools),typed_counts:Object.fromEntries([...new Set(dragonPools.map(p=>p.stock_class))].map(cl=>[cl,n(dragonPools.filter(p=>p.stock_class===cl))])),prior_demand_proxies:demandSummary(ids(dragonPools)),steel_hunt_excursion_range_per_year:[12*n(steel),24*n(steel)],note:'MM p63 describes very efficient food utilization and inorganic metabolism; not kg conversion yield, measured intake, or free rock-to-calorie output. Species preferences not mandatory or simultaneous diets. Steel excursion cadence not guaranteed feeding. No mandatory prey debit.'},
 galeb_duhr:{n:n(galeb),annual_meal_event_range:[4*n(galeb),6*n(galeb)],mass_rate:null},
 manifestations:{water_shell_m3:1000*.028316846592,fire_shell_minimum_diameter_ft:6,fire_shell_minimum_height_ft:4,water_shell_is_capacity_not_draw:true,notes:'Source prose pp99–100; transferred native identities; no added physical geography or annual material flux.'},
 historical_events:{rows:a.historical_phases.length,current_additive:false,actual_new_eligible_events:0,body_uses:eventClaims,notes:'Preserve all historical phase rows with original overlap intervals. No historical corpse or victim is current stock; no summing body input rows across incompatible cases.'},
 construction,transfer_candidates:candidates,new_transfer_count:0
};
const coverageRows=pools.map(p=>({pool_id:p.id,profile:p.profile,stock_class:p.stock_class,plane:p.plane,site:p.site,categories:[...categories.get(p.id)],dependency_ids:reg.get(p.id).dependencies,new_dependency_ids:coverage.get(p.id),state:coverage.get(p.id).length?'focused_dependency_indexed_unresolved':'inherited_mechanism_or_hold_preserved'}));
assert(coverageRows.every(x=>x.dependency_ids.length||reg.get(x.pool_id).mechanism==='existing_conditional_ledger'));
const counts={special_profiles:R.review.length,inherited_special_profiles:Object.keys(a.special).length,profile_only:specialRegister.filter(r=>!r.pool_ids.length).length,route_profiles:routeRegister.length,historical_phase_rows:a.historical_phases.length,focused_pools:coverageRows.filter(x=>x.new_dependency_ids.length).length,all_mandatory_pools:coverageRows.length,new_dependencies:sum(coverageRows.map(x=>x.new_dependency_ids.length)),new_demand_rows:sum(l.periods.map((p,i)=>p.demands.length-oldCounts[i])),new_certified_producers:0,new_eligible_host_events:0,new_allocations:0,new_transfers:0,actual_physical_capacities:0};
const byCategory={};for(const x of coverageRows)for(const k of x.categories)byCategory[k]=(byCategory[k]||0)+1;
const validation=validateGlobalLedger(l);assert(!validation.all_finite_demands_met);
a.special_dependency_review=specialRegister;a.special_dependency_routes=routeRegister;a.special_dependency_coverage=coverageRows;a.special_dependency_bounds=bounds;
const result=structuredClone(P);result.version='V120h';result.scope='M3 Prompt 13F: remaining specialized dependency refinement and M3 re-gate; no M4';result.parent_resource=paths[0];result.excluded.prior_failures.V120g=G.scenarios.filter(s=>!s.conditional_pass).length;
result.inputs=[...input].sort().map(path=>({path,sha256:sha(path)}));
result.validation=validation;result.coverage.special_dependency_profiles=R.review.length;result.coverage.special_dependency_focused_pools=counts.focused_pools;
result.special_dependency_counts=counts;result.special_dependency_ref=rec+'v120h_special_dependencies.json';
for(const p of assessment)for(const d of p.demands.filter(d=>d.refinement==='V120h')){
 const x=pop.get(d.population_id),b=byPool.get(x.census_interval.pool_id),k=[x.model_owner,'mandatory',d.resource_id].join('|'),z=[b.plane,b.region,d.resource_id,'mandatory'].join('|');
 const t=result.totals_assessment_year[k]??={required:0,satisfied:0,unmet:0,unknown:0,rows:0};t.rows++;
 const u=result.by_original_region_plane_resource[z]??={required:0,satisfied:0,unmet:0,unknown:0};
 for(const v of [t,u])if(d.required===null)v.unknown++;else{v.required+=d.required;v.satisfied+=d.satisfied;v.unmet+=d.unmet;}
}
result.ranked_followups[5].diagnosis='V120h indexes specific resource mechanisms, historical phases, no certified hosts/producer links; quantitative cadence/air/game-point comparisons, but unknown supply and prior food deficits persist.';
result.ranking_qualifier='Historical sequence retained; owner-decision register separately ranks critical dependencies, not additive area. All earlier ecological failures preserved. Physical accommodation not verified.';
const m={version:'V120h',source_review:reviewPath,source_sha256:R.source_sha256,inputs:result.inputs,coverage:counts,categories:byCategory,bounds,regression:{command:'python scripts/verify_baseline_v119p.py --m3 --source-pdf /authorized/MM.pdf',accounting:'separate gate; no physical feasibility assertion'},status:{ecological_feasibility:false,physical_accommodation:false,global_census_changed:false,resource_credit_authorized:false,area_credit_authorized:false,stop_before_M4:true}};
const emit=(path,v,gz=false)=>{const bytes=Buffer.from(JSON.stringify(v)+'\n'),out=gz?zlib.gzipSync(bytes,{level:9,mtime:0}):bytes;if(write)fs.writeFileSync(path,out);else assert(out.equals(fs.readFileSync(path)),path+' byte-exact replay mismatch');return {path,sha256:sha(path)};};
result.ledger=emit(rec+'v120h_global_ledger.json.gz',l,true);
result.audit=emit(rec+'v120h_global_audit.json.gz',a,true);
result.special_dependencies=emit(rec+'v120h_special_dependencies.json',m);
emit(rec+'v120h_global_resource.json',result);
console.log('V120h special coverage:',JSON.stringify(counts),'validation',JSON.stringify(validation),'ecological and physical feasibility FALSE');
