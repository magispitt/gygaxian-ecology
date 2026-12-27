// R5: analytical, read-only overlay. All supply/placement remains held.
// Reuse V120h's native-unit mechanisms and GE-RESOURCE-1, not a new ledger.
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {DAYS,ventilation,substrate,transferable,validateEventClaims} from './lib/special_dependencies_v120h.mjs';
import {validateResourceLedger,SCHEMA} from './lib/resource_ledger.mjs';
const R='research/reconciliation/', inputs=[];
function load(path,ref=null){const bytes=fs.readFileSync(path),sha256=crypto.createHash('sha256').update(bytes).digest('hex');if(ref)assert.equal(sha256,ref);inputs.push({path,sha256});return JSON.parse(path.endsWith('.gz')?zlib.gunzipSync(bytes):bytes);}
const read=n=>load(R+n+'.json');
const W=read('v119w_mandatory_census'),H=read('v120h_global_resource'),B=read('v120h_special_dependencies').bounds,I=read('v120i_feasibility_envelope'),Y=read('v119y_aquatic_ecology'),E=read('v120e_owner_economy'),J=read('v120j_marine_candidate'),JR=read('v120j_marine_candidate_replay'),K=read('v120k_terrestrial_candidate'),KR=read('v120k_terrestrial_candidate_replay'),L=read('v120l_agriculture_candidate'),LR=read('v120l_agriculture_candidate_replay');
const review=load('data/special_dependencies_v120m.json');
assert.equal(review.sha256,W.source_sha256);
const ledger=load(H.ledger.path,H.ledger.sha256),audit=load(H.audit.path,H.audit.sha256);
const pools=W.parts.filter(x=>x.pools).flatMap(x=>load(x.path,x.sha256).pools),P=new Map(pools.map(p=>[p.id,p]));
const cov=new Map(audit.census_pools.map(p=>[p.pool_id,p])),res=new Map(ledger.resources.map(r=>[r.id,r]));
assert.equal(P.size,1173);assert.equal(H.owner.enslaved_human.exact_total,16400000);assert.equal(H.owner.grimlock.total,59730);
const sum=(a)=>a.reduce((s,x)=>s+x,0),count=(ids)=>sum(ids.map(id=>{assert(P.has(id),id);return P.get(id).n;}));
const ids=(fn)=>pools.filter(fn).map(p=>p.id);
const allProfiles=(profiles)=>ids(p=>profiles.includes(p.profile));
const close=(a,b)=>assert(Math.abs(a-b)<1e-7*Math.max(1,Math.abs(b)),[a,b]);
const yr=ledger.periods.filter(q=>q.ordinal>=4), popMap=new Map(ledger.populations.map(p=>[p.id,p]));
function register(id,poolIds,resources,sourceIds,other={}){
 const unique=[...new Set(poolIds)];assert(unique.every(x=>P.has(x)));assert(resources.every(x=>res.has(x)));
 const populations=[...new Set(unique.flatMap(x=>cov.get(x).population_ids))],set=new Set(populations);
 const deps=[...new Set(unique.flatMap(x=>cov.get(x).dependencies))];
 const demands=yr.flatMap(q=>q.demands.filter(d=>set.has(d.population_id)&&resources.includes(d.resource_id)));
 const totals=Object.fromEntries(resources.map(r=>{const rows=demands.filter(d=>d.resource_id===r),unknown=rows.filter(d=>d.required===null).length;return [r,{known_required:sum(rows.map(d=>d.required??0)),known_satisfied:sum(rows.map(d=>d.satisfied)),known_unmet:sum(rows.map(d=>d.unmet??0)),unknown_rows:unknown,total_required:unknown||!rows.length?null:sum(rows.map(d=>d.required))}]}));
 return {id,pool_ids:unique,population_ids:populations,locations:unique.map(id=>({pool_id:id,region:P.get(id).region,plane:P.get(id).plane,site:P.get(id).site,habitat_ids:[...new Set(cov.get(id).population_ids.map(x=>popMap.get(x).habitat_id))]})),resource_units:resources.map(x=>({resource_id:x,unit:res.get(x).unit})),parent_dependency_ids:deps,assessment_demand_ids:demands.map(d=>d.id),assessment_demand_subtotals:totals,source_ids:sourceIds,nonadditive_reference_view:true,credit_authorized:false,actual_new_certified_supply:0,unknown_supply:null,...other};
}
const ref=Y.scenario_results.find(x=>x.id==='reference');assert(ref);
const cold=ref.held_bounds.find(x=>x.habitat==='cold_freshwater_unallocated'),sah=ref.held_bounds.find(x=>x.habitat==='S0392_conflict');
const held=(h)=>Y.reference_diet_register.filter(x=>x.h===h);
function aqBound(b){
 // Illustrative seasonal comparison (not calibrated): one lean quarter
 // produces 10% of annual edible yield, other quarters 20/40/30%.
 const ds=[91,91,91,92],production=[.1,.2,.4,.3];
 return [.5,1,2].map(mult=>{
  const y=b.comparison_yield_kg_km2*mult;
  const area=b.known_fish_demand_kg/y;
  return {yield_kg_km2_year:y,annual_ideal_km2:area,annual_at_half_access_km2:area/.5,
    no_carry_full_access_km2:Math.max(...ds.map((d,i)=>b.known_fish_demand_kg*d/DAYS/(y*production[i]))),
    no_carry_half_access_km2:Math.max(...ds.map((d,i)=>b.known_fish_demand_kg*d/DAYS/(.5*y*production[i]))),
    illustrative_oxygenated_volume_m3:area*1e6*(b.habitat===cold.habitat?15:80),
    illustrative_productive_volume_m3:area*1e6*(b.habitat===cold.habitat?10:50)};
 });
}
const coldIds=held(cold.habitat).map(x=>x.id),sahIds=held(sah.habitat).map(x=>x.id);
const sahLiving=sahIds.filter(id=>P.get(id).profile==='S0392'&&P.get(id).stock_class==='living_individual');
const sahEgg=sahIds.filter(id=>P.get(id).stock_class==='egg'),sahSharks=sahIds.filter(id=>P.get(id).profile===null);
const sahArea=sah.illustrative_area_km2;
const aquatic={
 cold:register('V120M:cold_freshwater',coldIds,['RES:fish_edible','RES:aquatic_diet_unresolved'],['V120M:MM:quipper'],{n:count(coldIds),known_annual_fish_kg:cold.known_fish_demand_kg,allocated_km2:null,verified_oxygenated_depth_m:null,seasonal_comparators:aqBound(cold),status:'held_no_compatible_allocated_producer'}),
 sahuagin:register('V120M:sahuagin',sahIds,['RES:fish_edible','RES:aquatic_diet_unresolved'],['V120M:MM:sahuagin'],{living:count(sahLiving),associated_sharks:count(sahSharks),eggs:count(sahEgg),known_annual_fish_kg:sah.known_fish_demand_kg,allocated_km2:null,source_depth_m:[100*.3048,1500*.3048],source_typical_lair_offshore_km:[22*1.609344,40*1.609344],source_max_lair_range_km:50*1.609344,illustrative_straight_coast_length_km_if_all_annual_producer_in_lair_band:sahArea/(18*1.609344),seasonal_comparators:aqBound(sah),alternative:'sahuagin_offices_distinct',status:'source_conflict_narrowed_not_placed',note:'Warm temperate saltwater shelf/slope candidate; no move from subtropical HAB-0216 until adjudicated; capital canyon, oxygen, shark nursery and competing squid/kraken access required. Lair band is not exclusive hunting area; illustrative coastline not a requirement.'})
};
assert.equal(aquatic.cold.n,1265);assert.equal(aquatic.sahuagin.living,13629);assert.equal(aquatic.sahuagin.associated_sharks,224);assert.equal(aquatic.sahuagin.eggs,1520);
const githAlt=read('v119w_alternative_githzerai_city_distinct_pools_1').operations.filter(x=>x.op==='upsert'),mycoAlt=read('v119w_alternative_guard_and_denominator_alternatives_pools_1').operations.filter(x=>x.op==='upsert'&&x.id.includes('myconid_distinct'));
const limbo=B.limbo,prime=allProfiles(['S0192']).filter(id=>P.get(id).plane!=='Limbo');
const limboCrop=limbo.demand['RES:crop_dry'].required,limboWet=limbo.demand['RES:animal_edible'].required;
const transport=(dry,wet,water)=>({dry_kg_day:dry/DAYS,wet_kg_day:wet/DAYS,water_litre_day:water/DAYS,food_payload_crossings_per_day:[25,100,1000].map(kg=>({hypothetical_kg_per_crossing:kg,minimum:Math.ceil((dry+wet)/DAYS/kg)}))});
const planar={
 limbo:register('V120M:limbo',limbo.pool_ids,['RES:crop_dry','RES:animal_edible','RES:planar_access'],['V120M:MM:githzerai'],{n:limbo.n,annual_dry_kg:limboCrop,annual_wet_kg:limboWet,payload_capacity:null,alternative:'githzerai_city_distinct',alternative_pool_ids:githAlt.map(x=>x.id),conditional_additional_city_n:githAlt.find(x=>x.id.endsWith('/city')).value.n,conditional_additional_city_same_proxy_dry_kg:limboCrop*100000/limbo.n,conditional_additional_city_same_proxy_wet_kg:limboWet*100000/limbo.n,water_litre_year:limbo.water_comparator_litre_per_year,all_import_ideal:limbo.water_comparator_litre_per_year.map(x=>transport(limboCrop,limboWet,x.litre)),native_production: [25000,50000,100000].map(y=>({hypothetical_net_dry_kg_per_planar_km2:y,planar_crop_only_km2:limboCrop/y})),status:'innate_shift_source_supported_cargo_and_native_output_held'}),
 prime:register('V120M:gith_prime',prime,['RES:crop_dry','RES:animal_edible','RES:planar_access'],['V120M:MM:githzerai'],{n:count(prime),exclude_production_radius_miles:null,illustrative_exclusion_km2:[2,5,10].map(r=>({radius_miles:r,area_km2:Math.PI*(r*1.609344)**2})),status:'prime_fortress_exclusion_and_supply_held'}),
 other_planes: Object.entries(B.planes).filter(([plane])=>plane!=='Prime Material (candidate)'&&plane!=='Limbo').map(([plane,x])=>({plane,pools:x.pools,stock_by_class:x.stock_by_class,known_and_unknown_demands:x.demand,prime_area_credit:0,verified_supply:null})),
 limbo_other_pools:ids(p=>p.plane==='Limbo'&&p.profile!=='S0192')
};
const human=B.underground.air_human_subset;
const humanIds=human.pool_ids??I.special.air.pool_ids; assert.equal(count(humanIds),9005);
const grimIds=ids(p=>p.id.startsWith('OWNER/grimlock/'));assert.equal(count(grimIds),59730);
const underIds=B.underground.pool_ids;
const caveWater=I.special.air.water_existing.required;
const flow=I.special.air.sensitivity.map(x=>({delta_ppm:x.delta_ppm,...ventilation(9005,.005,x.delta_ppm),passage_m2_at_illustrative_speed_m_s:[.25,.5,1].map(v=>({speed:v,net_cross_section_m2:x.flow_m3_s/v}))}));
const under={
 existing:register('V120M:subsurface',underIds,['RES:subterranean_primary_input','RES:ventilation_air','RES:potable_water','RES:crop_dry','RES:animal_edible','RES:managed_animal_edible'],['V120M:MM:illithid','V120M:MM:myconid','V120M:MM:grimlock'],{explicit_candidate_pools:underIds.length,additional_option_pool_ids:B.underground.additional_source_option_pool_ids,verified_capacity:null,typed_counts:B.underground.stock_by_class,annual_known_resource_subtotals:B.underground.existing_and_revised_demands,status:'source_environments_not_measured_chambers'}),
 human_air_water:register('V120M:human_air_water',humanIds,['RES:ventilation_air','RES:potable_water'],['V120M:MM:illithid'],{n:9005,air_comparators:flow,annual_water_litre:caveWater,continuous_water_l_s:caveWater/DAYS/86400,water_if_only_half_year_recharge_l_s:2*caveWater/DAYS/86400,water_catchment_km2:[.05,.15,.3].map(m=>({net_recoverable_m_year:m,area_km2:caveWater/1000/(1e6*m)})),note:'Compared quantities are not additive. Net recharge not measured. No cave passage area or water safety certification.'}),
 grimlock_sites:register('V120M:grimlock_cavern',grimIds,['RES:humanoid_flesh','RES:subterranean_primary_input','RES:ventilation_air'],['V120M:MM:grimlock'],{n:59730,reference_site_labels:grimIds.map(id=>P.get(id).site),conditional_adult_like_air_if_all_full_time:ventilation(59730,.005,1000),not_additive_to_verified_demand:true,status:'surface_label_conflicts_with_lairs; no move or universal respiration assumption'})
};
const illIds=ids(p=>p.id.startsWith('OWNER/illithid/')),cityIds=ids(p=>p.id==='OWNER/human/city_captives');
const age=115,n=H.owner.illithid.adult;
const demography={
 illithid:register('V120M:illithid',illIds,['RES:brain_victim_equivalent','RES:maintenance','RES:habitat_water','RES:host_event'],['V120M:MM:illithid'],{adults:n,elder_brain:1,tadpoles:null,lifetime_birth_cap:2,survival_to_adult_strictly_below:.5,adult_duration_years_comparator:age,required_adult_entries_year:n/age,maximum_tadpoles_year_comparator:n*2/age,sensitivity:[.1,.25,.49,.5].map(s=>({s,lifetime_replacement:2*s,adult_entrant_equiv:n*2/age*s,annual_adult_gap:Math.max(0,n/age-n*2/age*s),literal_most_die_compatible:s<.5})),unresolved:['life stage rates/age distribution','elder brain fluid volume and salinity','tadpole food and mortality','opening versus stationary or externally renewed population'],additional_host_requirement_not_stated:true,status:'closed_literal_stationary_replacement_impossible'}),
 owner_city:register('V120M:city_captives',cityIds,['RES:crop_dry','RES:managed_animal_edible','RES:potable_water'],['V120M:MM:illithid'],{n:count(cityIds),alternative:'illithid_captives_distinct_untyped',owner_exact:H.owner,adult_fraction:2000000/16400000,historical_adult_fraction:.1,status:'city_route_and_stationary_demography_held'}),
 grimlock:register('V120M:grimlock_food',grimIds,['RES:humanoid_flesh'],['V120M:MM:grimlock','V120M:MM:illithid'],{n:59730,paired_proxy:E.paired,eligible_renewable_events:0,demographic_supply_credit:0,status:'eligible_supply_unresolved; all finite demand unmet'}),
};
const my=B.underground.myconid,moldIds=allProfiles(['S0324']);
const fungi={
 myconid:register('V120M:myconid',my.pool_ids,['RES:forage_dry','RES:substrate_dry','RES:subterranean_primary_input','RES:potable_water'],['V120M:MM:myconid'],{n:my.n,ordinary_circle_members:200,unresolved_outside_king_claim:'CLAIM/CEN-0013',conditional_distinct_king_delta:1,alternative:'guard_and_denominator_alternatives',alternative_myconid_pool_ids:mycoAlt.map(x=>x.id),source_typical_stage_counts:[40,40,40,40,40],stage_years:4,life_years:24,lossless_stationary_stage_entries_year:40/4,conditional_pre4_year_inventory_if_uniform_no_losses:40,pre4_inventory_not_allocated:true,source_circle_farming_hours_per_day:8,nominal_circle_farming_hours_year:my.n*8*DAYS,food_mass_target:null,proxy_dry_kg:my.inherited_forage_proxy_kg_dry,conditional_substrate:[.1,.35,.74].map(y=>({fresh_per_dry:y,dry_fraction:.1,proxy_input_kg:substrate(my.inherited_forage_proxy_kg_dry,y,.1)})),status:'king_conflict_and_fungal_net_energy_held'}),
 mold:register('V120M:mold_man',moldIds,['RES:animal_edible','RES:forest_diet_unresolved','RES:fungal_substrate_dry'],['V120M:MM:mold'],{n:count(moldIds),diet:'carnivore; keep meat proxy, no compulsory fungal food',alternative:'mold_duergar_large_encounters',budding_condition:'abundant food',budding_rate:null,other_stage_routes_held:true,status:'food_access_and_replacement_held'})
};
const thought=B.psionic,magic={
 thought:register('V120M:thought_eater',allProfiles(['S0449']),['RES:psionic_point'],['V120M:MM:thought'],{n:thought.thought_eater_n,demand_PSP_year:thought.thought_year_PSP,capacity_hours_without_renewal:[101/3,200/3],exclusive_spell_only_ideal_level_equiv_year:thought.thought_year_PSP/5,renewable_donor_scenarios:thought.donor_sensitivity,status:'no_compatible_renewable_PSP_or_spell_supplier'}),
 gauth:register('V120M:gauth',allProfiles(['V5004']),['RES:magical_dependency','RES:unknown_food','RES:animal_edible'],['V120M:MM:gauth_spectator'],{exclusive_meat_or_magic:true,rate:null,status:'diet_alternative_only'}),
 spectator:register('V120M:spectator',allProfiles(['V5005']),['RES:maintenance','RES:magical_dependency'],['V120M:MM:gauth_spectator'],{meal_equivalents_per_activity:6,activity_per_day:null,verified_export:null,status:'bounded_per_use_not_verified_capacity'}),
 mudman:register('V120M:mudman',allProfiles(['S0327']),['RES:fish_edible','RES:magical_dependency','RES:habitat_water'],['V120M:MM:mudman'],{source_pool_diameter_m:[20*.3048,200*.3048],pool_surface_range_m2:[20,200].map(d=>Math.PI*(d*.3048/2)**2),annual_dweomer_input:null,fish_proxy_not_released:true,status:'finite_dweomer_and_pool_balance_unknown'}),
 mineral:register('V120M:mineral',B.minerals.pool_ids,['RES:mineral_food','RES:enchanted_metal'],['V120M:MM:xorn'],{...B.minerals,actual_accessible_ore_reserves:null,status:'finite_deposits_and_enchantment_held'}),
 dragons:register('V120M:dragons',B.dragons.pool_ids,['RES:unknown_food','RES:mineral_food','RES:habitat_water','RES:aquatic_diet_unresolved','RES:forest_diet_unresolved'],['V120M:MM:dragon'],{typed_counts:B.dragons.typed_counts,annual_ration:null,conditional_kg_per_head_day:[1,10,100].map(r=>({r,annual_kg_if_all_286_equal:286*365*r})),status:'dimensional_sensitivity_only; age_species_diet_unknown'}),
};
const types=audit.construction.types;
const material=[{profile:'S0207',lb:1000,material:'clay single block'},{profile:'S0204',lb:3000,material:'hard stone single block'},{profile:'S0205',lb:5000,material:'iron'}].map(x=>({...x,n:types.find(t=>t.profile===x.profile).n,kg:x.lb*.45359237*types.find(t=>t.profile===x.profile).n}));
const moth=allProfiles(['S0193']),worm=allProfiles(['S0194']),red=allProfiles(['S0404']);
const lifecycle={
 construct:register('V120M:constructs',allProfiles(types.map(t=>t.profile)),['RES:construct_material','RES:construction_service','RES:bound_spirit','RES:maintenance'],['V120M:MM:construct'],{slots:H.construction.construct_slots,one_time_gp:H.construction.standard_cost_gp,one_time_creator_days:H.construction.serial_creator_days,material_source_minima:material,distinct_bound_spirit_dependencies:H.construction.construct_slots,verified_spirit_supply:null,clay_reusable_vestments_gp:30000,bone_fraction_per_distinct_prior_skeleton_max:.1,flesh_prior_certificate_required:true,maintenance_rate:null,replacement_sensitivity:[.01,.05,.1].map(f=>({f,expected_items:99*f,gp_standard_schedule:f*H.construction.standard_cost_gp,creator_days:f*H.construction.serial_creator_days,distinct_material_kg_for_three_types_expectation:sum(material.map(x=>x.kg))*f})),status:'one_time_not_annual; no automatic new spirits or bodies'}),
 hosts:register('V120M:hosts',[...moth,...worm,...red],['RES:host_event','RES:maintenance','RES:planar_access'],['V120M:MM:host'],{moth_n:count(moth),worm_n:count(worm),red_n:count(red),moth_stationary_recruit_equiv_year:[9,4].map(weeks=>count(moth)*365/(7*weeks)),ideal_incubation_equiv_at_max_clutch_and_survival:count(moth)*365/(7*9*10),actual_new_eligible_events:0,historical_events:B.historical_events,red_renewal_rate:null,status:'past_events_not_present_host_inventory; no mortality or current stage transition assumed'}),
};
const carried={
 review_profile_ids:audit.special_dependency_review.map(x=>x.profile),
 support_route_profiles:audit.special_dependency_routes.map(x=>x.profile),
 unresolved_undead_routes:audit.special_dependency_routes.filter(x=>x.mechanism==='postmortem_or_undead_state').map(x=>({profile:x.profile,pool_ids:x.current_pools,resource_id:x.resource_id,eligible_current_host_certificates:x.eligible_current_host_certificates,renewable_event_capacity:x.renewable_event_capacity})),
 note:'All 88 V120h specialized profiles, 112 dependent routes and 87 phases retained. Undead, mephit/elemental medium, blood, emotion, memory and other untimed mechanisms remain individually indexed by the V120h audit; nil feeding not nil renewal. No new finite recurrence or donor output is inferred.'
};
const roleDays=sum(L.free_worker_intervals.map(x=>x.workers*sum(x.days))),reap=sum(L.free_worker_intervals.filter(x=>x.role==='general').map(x=>x.workers*sum(x.days.map(d=>Math.min(25,d)))));
const f=L.free_ideal_nonhuman_meat_only_floor;close(roleDays+reap,f.available_all_days);
const free={role_days:roleDays,reap_window_subset_days:reap,historical_display_total_including_subset:f.available_all_days,ideal_care_water_days:f.total_days,minimum_gap_days:f.total_days-roleDays,minimum_ratio:f.total_days/roleDays,minimum_full_work_factor:L.free.at(-1).unrestricted_land_minimum_work.work_factor,minimum_area_km2:L.free.at(-1).unrestricted_area_minimum.land.total,note:'R4 displayed JSON available_all_days includes reap subset; do not use as independent capacity. Recomputed unique role-day total; LP separate reap inequality remains unchanged.'};

const integration=[
 {id:'R6:marine',candidate:'V120j',scope:J.selected_id,status:'conditional_larger_warm_known_food_only',conditional_km2:J.selected.total_km2,reference_km2:J.reference_area_km2,exclusive:['V120c reference','fish-only','whales_two_oceans_distinct'],shared:['warm shelf/deep production','sahuagin shark/squid competition','oxygenated volume'],required:['owner diet and core survival parameters','bathymetry and local accessibility','13 unknown warm pools','cold freshwater and S0392'],may_credit:false},
 {id:'R6:forest',candidate:'V120k',scope:'mixed forest 361 herds',status:'conditional improved mast/access only',conditional_km2:K.forest.area_km2,reference_km2:K.forest.area_km2,exclusive:['V120d reference','alternative prey mixes'],shared:['forest substrate, crop land, catchment, wild prey, mold'],required:['calibrated mast production and storage','refuge and movement routes','competing predators','no unverified detritus export'],may_credit:false},
 {id:'R6:wemic_wild',candidate:'V120k',scope:'240 prides and local free wild',status:'conditional local, remote held',conditional_km2:K.wemic.area_km2,free_wild_conditional_km2:K.regional.free_wild.conditional_area_km2,remote_deficit_kg:KR.remote_wild_food_deficit_kg,exclusive:['V120g reference','alternative wemic rations'],shared:['V120l pasture, forage, freight, animals'],required:['density regulation','local forage and producer lots','remote route and labour'],may_credit:false},
 {id:'R6:owner',candidate:'V120l',scope:'plant_forward_scythe_flail surface only',status:'conditional local; city and stationary demographic hold',conditional_km2:L.owner.at(-1).repartition_or_larger.land.total,reference_km2:L.owner.at(-1).cap.total,exclusive:['mixed diets','old harvesting technology','illithid_captives_distinct_untyped'],shared:['ring land/water, livestock, seed/fodder, labour','subsurface/city demand'],required:['no surplus inferred','specialized dependencies','demographic interpretation','technology and actual access'],may_credit:false},
 {id:'R6:free',candidate:'V120l',scope:'free-farm local only',status:'whole economy fails even relaxed land',local_km2:L.free_local.find(x=>x.id==='conditional:free_farm').fixed.land.total,free_bound:free,exclusive:['old workforce','expanded adult-suitable conditional workforce'],shared:['regional wild and farm land, transport, occupational labour, animal products'],required:['3.487x labour factor under full conditional model or new proven mechanisms','owner authorization before new support workers or alternative technology','no ring borrowing'],may_credit:false},
 {id:'R6:special',candidate:'V120m',scope:'special dependency analytical overlay',status:'no ecological replay justified; no new supplier',exclusive:['native planar production vs import accounting for same demand','gauth flesh vs magic','source literal vs held nonstationary cohort','myconid nested vs distinct king'],shared:['protected stock, producer lots, finite stock, labour, routes, planar and Prime segregation'],required:['all source/identity conflicts and unknowns','material renewable and depletion budgets','compatible sites and source capacity'],may_credit:false}
];
// A synthetic finite water transfer (native GE accounting). No active supply.
// Two seasons with independent producer ownership, renewable stock and no carry.
const prov=['synthetic'];const pr={provenance:prov};
function fixture(){
 const mk=(id,habitat)=>({id,resource_id:'RES:potable_water',habitat_id:habitat,population_id:null,stock_key:id,...pr});
 const period=i=>({id:'Q'+i,ordinal:i,season:['winter','spring'][i],days:91,stocks:[{id:'source',opening:0,production:10,closing:0,production_ref:'rain'+i,losses:[],...pr},{id:'receiver',opening:0,production:0,closing:0,losses:[],...pr}],transfers:[{id:'transfer'+i,from:'source',to:'receiver',amount:10,access_id:'portal',...pr}],conversions:[],demands:[{id:'d'+i,population_id:'synthetic_recipient',habitat_id:'limbo',resource_id:'RES:potable_water',required:10,satisfied:10,unmet:0,...pr}],allocations:[{id:'consume'+i,account_id:'receiver',demand_id:'d'+i,amount:10,access_id:'local',...pr}]});
 return {schema:SCHEMA,scenario_id:'V120M:synthetic',exclusive_set:'synthetic_only',census_ref:'synthetic',sources:[{id:'synthetic',ref:'demonstration only',evidence:'assumption'}],regions:[{id:'Prime',...pr},{id:'Limbo',...pr}],habitats:[{id:'prime',region_id:'Prime',area_km2:null,...pr},{id:'limbo',region_id:'Limbo',area_km2:null,...pr}],populations:[{id:'synthetic_recipient',role:'mandatory_catalogue',quantity:1,unit:'individual',habitat_id:'limbo',...pr}],resources:[{id:'RES:potable_water',unit:'litre',kind:'physical',...pr}],accounts:[mk('source','prime'),mk('receiver','limbo')],access:[{id:'portal',from_habitat:'prime',to_habitat:'limbo',resource_id:'RES:potable_water',status:'provisional',capacity_per_period:10,...pr},{id:'local',from_habitat:'limbo',to_habitat:'limbo',resource_id:'RES:potable_water',status:'provisional',capacity_per_period:10,...pr}],parameters:[],dependencies:[],holds:[],periods:[period(0),period(1)]};
}
const fx=fixture();assert(validateResourceLedger(fx).all_finite_demands_met);
const negatives=[x=>x.access[0].capacity_per_period=9,x=>x.access[0].status='unresolved',x=>x.accounts[1].stock_key=x.accounts[0].stock_key,x=>x.periods[1].stocks[0].opening=1,x=>x.periods[0].allocations.push({...x.periods[0].allocations[0],id:'duplicate'})];
for(const bad of negatives){const x=fixture();bad(x);assert.throws(()=>validateResourceLedger(x));}
const cert={id:'synthetic-event',phase:'assessment',eligible:true,mandatory:false,resource:'host-event',compatible:['synthetic_recipient'],capacity:1},use={event_id:cert.id,recipient:'synthetic_recipient',resource:'host-event',amount:1};
assert.equal(validateEventClaims([cert],[use]),1);for(const bad of [{mandatory:true},{phase:'preinitial'},{eligible:false}])assert.throws(()=>validateEventClaims([{...cert,...bad}],[use]));assert.throws(()=>validateEventClaims([cert],[use,use]));
assert.equal(transferable({closing:10,reserved:5,renewableSurplus:null,routeCapacity:10,compatible:true,certified:true}),0);
const out={version:'V120m',scope:'M3-R5 analytical specialized dependencies only; stop before R6/M4',active_ecology:'V120h',mandatory_census:'V119w',inputs,source_sha256:review.sha256,source_review:'data/special_dependencies_v120m.json',owner:H.owner,area_reference:H.area_reference,retained_alternatives:W.scenarios,prior_failures:H.excluded.prior_failures,all_inherited_unresolved_count:audit.inherited_obligations.length,focused_inherited_obligations:audit.inherited_obligations.filter(x=>x.refs?.some(y=>review.evidence.some(e=>e.profiles.includes(y)))),all_inherited_hold_ids:ledger.holds.map(x=>x.id),coverage:{mandatory_pools:P.size,profile_count:693,reviewed_image_pages:[...new Set(review.evidence.flatMap(x=>x.printed_pages))].sort((a,b)=>a-b),historical_phases:audit.historical_phases.length},aquatic,planar,underground:under,demography,fungi,magic,lifecycle,carried_unusual_dependencies:carried,free_work_reconciliation:free,integration_register:integration,fixture:{ledger:fx,synthetic:true,negative_count:negatives.length+4,passes:true},candidate_replays:{V120j:{known_finite_food_closed:JR.known_finite_food_closed,unknown_warm_pools:JR.unknown_warm_pools},V120k:{unknown_requirements_not_zero:KR.unknown_requirements_not_zero},V120l:{replays:LR.replays.map(x=>({scope:x.scope??x.id??null,validation:x.validation??null}))}},actual_special_ecological_replay:false,reason:'Necessary compatible supplier, renewal, placement or identity conditions fail or are unknown; synthetic fixture is accounting only.',global_ecological_feasibility:false,physical_accommodation_verified:false,global_census_changed:false,resource_credit_authorized:false,area_credit_authorized:false,active_ledger_changed:false};
const path=R+'v120m_special_dependency_candidates.json',raw=JSON.stringify(out,null,2)+'\n';
if(process.argv.includes('--write'))fs.writeFileSync(path,raw);else assert.equal(fs.readFileSync(path,'utf8'),raw,'R5 exact replay differs');
console.log('PASS V120m analytical overlay; 2 synthetic GE periods, 9 rejected invalid claims, 1173 protected census pools; no real producer or area credit.');
