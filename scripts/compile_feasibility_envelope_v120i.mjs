// M3-R1: read-only analytical overlay on V120h. Reuse historical component
// results and model kernels; no simulation, GE-RESOURCE-1 or census edits.
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {sum,div,maxBound,preyBreakEven,plantBreakEven,affine3,inequalityInterval,cropBounds,waterBounds,sealShareCeiling} from './lib/feasibility_envelope_v120i.mjs';
import {sealPlan} from './lib/seal_demography_v120c.mjs';
import {workerDays} from './lib/free_agriculture_v120f.mjs';
const root=new URL('../',import.meta.url),rec='research/reconciliation/',inputs=[];
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(new URL(p,root))).digest('hex');
const read=n=>{const path=rec+n+'.json';inputs.push({path,sha256:sha(path)});return JSON.parse(fs.readFileSync(new URL(path,root)));};
const W=read('v119w_mandatory_census'),C=read('v120c_marine_trophic'),D=read('v120d_forest_trophic'),E=read('v120e_owner_economy'),F=read('v120f_free_agriculture'),G=read('v120g_terrestrial_prey'),H=read('v120h_special_dependencies'),P=read('v120h_global_resource');
for(const a of [P.ledger,P.audit]){assert.equal(sha(a.path),a.sha256);inputs.push(a);}
const close=(a,b)=>assert(Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(b)),a+' != '+b);
assert.equal(W.owner.enslaved_human.exact_total,16400000);
assert.equal(W.owner.grimlock.total,59730);assert.equal(W.owner.illithid.adult,2000);
assert.equal(W.owner.illithid.elder_brain,1);assert.equal(W.owner.illithid.tadpoles,null);
assert.equal(W.reference.pool_count,1173);
const N=D.energyAudit.gibberling_count,A=D.reference_areas_km2.gibberling_forest;
assert.equal(N,79420);assert.equal(D.energyAudit.groups,361);
const dr=D.scenarios.map(s=>({config:s.config,face:D.analytical.find(x=>x.scenario===s.id&&x.habitat==='gibberling_forest'),id:s.id}));
const r=dr[0],t=r.config.trophic,base=r.face.quarters;
const coef=base.map((q,i)=>q.forage_lane_required_kg.map((_,j)=>affine3(dr.slice(0,3).map(s=>[s.config.ungScale,s.config.rodScale,s.face.quarters[i].forage_lane_required_kg[j]]))));
const forestRow=(id,u,v,focus,cap,energy,plantConfig,plantScale,access=.5,rodentDryScale=1)=>{
 const needs=coef.map(q=>q.map(([z,x,y])=>Math.max(0,z+x*u+y*v*rodentDryScale)));
 const seasons=[plantConfig.browseSeason,plantConfig.mastSeason],pa=[plantConfig.browseAccess,plantConfig.mastAccess],captureUnit=plantConfig.rodentCapEdibleKgPerCapture;
 const qs=base.map((q,i)=>{
  const d=q.food_required_kg*energy,L=q.large_ideal_kg*u/r.config.ungScale*focus,S=q.small_ideal_kg*v/r.config.rodScale*focus,capKg=N*91*cap*captureUnit;
  const f=preyBreakEven(d,L,S,capKg,access),p=preyBreakEven(d,L,S,capKg,1);
  return {q:i,demand_kg:d,large_renewable_kg:L,small_renewable_kg:S,capture_cap_kg:capKg,...f,
    perfect_access_deficit_kg:p.deficit_kg,minimum_captures_per_member_night_if_perfect:p.small_required_kg/(N*91*captureUnit),
    minimum_captures_at_assumed_access:f.small_required_kg/(N*91*captureUnit),minimum_ungulate_scale_at_assumed_access:div(Math.max(0,d-Math.min(access*S,capKg)),access*q.large_ideal_kg/r.config.ungScale*focus),plant_needs_kg:needs[i]};
 });
 const noCarry=plantBreakEven(needs,seasons,pa,plantConfig.mastProductionShare,A),carry=plantBreakEven(needs,seasons,pa,plantConfig.mastProductionShare,A,true);
 return {id,ungulate_scale:u,rodent_scale:v,focal_share_multiplier:focus,captures_per_night:cap,food_energy_scale:energy,assumed_common_access:access,rodent_dry_rate_scale:rodentDryScale,
  gross_plant_kg_km2:15000*plantScale,opening_ungulate_kg_km2:r.face.opening_density_large_kg_km2*u/r.config.ungScale,
  opening_rodent_kg_km2:r.face.opening_density_small_kg_km2*v/r.config.rodScale,
  required_common_access:maxBound(qs.map(q=>q.minimum_common_access)),perfect_access_seasonal_deficit_kg:sum(qs.map(q=>q.perfect_access_deficit_kg)),
  no_carry:noCarry,lossless_annual_carry:carry,quarters:qs,
  note:'364-day native quarters; separate unmet 365th-day appetite retained. Analytical target quota, same competitors, no carrion, homogeneous scaling not spatial allocation.'};
};
const forestBranches=dr.map(s=>{
 const a=forestRow(s.id,s.config.ungScale,s.config.rodScale,s.config.shareFactor,s.config.trophic.rodentCapturePerMemberNight,1,s.config.trophic,s.config.forageScale);
 a.quarters.forEach((q,i)=>{const h=s.face.quarters[i];close(q.large_renewable_kg,h.large_ideal_kg);close(q.small_renewable_kg,h.small_ideal_kg);close(q.perfect_access_deficit_kg,h.necessary_extra_kg);q.plant_needs_kg.forEach((v,j)=>close(v,h.forage_lane_required_kg[j]));});
 return a;
});
const forestSensitivity=[];
for(const energy of [.75,1,1.25])for(const access of [.25,.5,1])for(const cap of [15,30]){
 // Existing favourable mix, varying a single diet/access/capture envelope; not a search over physical locations.
 const s=dr[3];forestSensitivity.push(forestRow('favourable_mosaic_sensitivity',s.config.ungScale,s.config.rodScale,s.config.shareFactor,cap,energy,s.config.trophic,2,access));
}
for(const scale of [D.energyAudit.rodent_dry_per_live_kg_per_day.analytical_low/D.energyAudit.rodent_dry_per_live_kg_per_day.reference,D.energyAudit.rodent_dry_per_live_kg_per_day.analytical_high/D.energyAudit.rodent_dry_per_live_kg_per_day.reference]){
 const s=dr[3];forestSensitivity.push(forestRow('rodent_dry_intake_sensitivity',s.config.ungScale,s.config.rodScale,s.config.shareFactor,30,1,s.config.trophic,2,.6,scale));
}
const forest={area_km2:A,individuals:N,groups:361,native_days:364,annual_365kg:D.energyAudit.annual_365_required_kg,extra_day_kg:D.energyAudit.annual_365_required_kg-D.energyAudit.native_364_required_kg,
 daily_ration_kg:D.energyAudit.inherited_proxy_daily_kg,rodent_exclusive_captures:[D.energyAudit.small_prey_at_25g_80pct_edible_per_member_day,D.energyAudit.small_prey_at_20g_80pct_edible_per_member_day],
 other_faces:D.analytical.filter(a=>a.habitat!=='gibberling_forest'&&[D.selected_reference_id,'favourable_mosaic'].includes(a.scenario)).map(a=>{
 const c=D.scenarios.find(s=>s.id===a.scenario).config.trophic,needs=a.quarters.map(q=>q.forage_lane_required_kg);
 return {scenario:a.scenario,habitat:a.habitat,area_km2:a.area_km2,known_animal_food_kg:sum(a.quarters.map(q=>q.food_required_kg)),ideal_seasonal_shortfall_kg:sum(a.quarters.map(q=>q.necessary_extra_kg)),
  plant_no_carry:plantBreakEven(needs,[c.browseSeason,c.mastSeason],[c.browseAccess,c.mastAccess],c.mastProductionShare,a.area_km2),plant_lossless_carry:plantBreakEven(needs,[c.browseSeason,c.mastSeason],[c.browseAccess,c.mastAccess],c.mastProductionShare,a.area_km2,true),
  separate_crop_demand_kg:sum(a.quarters.map(q=>q.crop_demand_kg)),note:'Inherited conditional face only. Not a substitute for fungal host or unknown diets; no transfer to gibberling face.'};
 }),plant_affine_coefficients_kg:coef,branches:forestBranches,sensitivity:forestSensitivity.map(({quarters,...r})=>({...r,quarters:quarters.map(({q,deficit_kg,minimum_common_access,minimum_captures_at_assumed_access,minimum_ungulate_scale_at_assumed_access})=>({q,deficit_kg,minimum_common_access,minimum_captures_at_assumed_access,minimum_ungulate_scale_at_assumed_access}))})),range_notes:'V120d source p149, proxy 45 kg and 6 MJ/kg, analogues and uncertainty from V120d. Capture and access are uncalibrated ceilings; no new supply. Annual lossless carry may not bridge chronological seasons.'};
// Marine: reconstruct exact V120c fish-only background, use the existing age-based sealPlan.
const fishOnly=C.scenario_results.find(s=>s.id==='fish_only_diagnostic'),mr=C.scenario_results.find(s=>s.id===C.selected_reference_id),mf=C.scenario_results.find(s=>s.id==='mixed_1pct_favourable');
const orcaEq=846,baseRation=93.1,baseOrca=orcaEq*baseRation*365;
const warm=fishOnly.habitats.filter(h=>['marine_shelf','marine_deep'].includes(h.id)),warmArea=mr.warm_area_km2;
const bg=fishOnly.production_bounds.filter(b=>warm.some(h=>h.id===b.habitat)).map(b=>({...b.required_kg}));
bg[0].F-=baseOrca;
const marineRow=(id,c,m,ration=c.ration,oxygen=c.oxygen)=>{
 const annual=orcaEq*ration*365, mammal=annual*5/6*m,seal=m>0?sealPlan(mammal,c.vitals,c.selectivity):null;
 const unit=sealPlan(1,c.vitals,c.selectivity);
 const habitats=warm.map((h,i)=>{
  const z=h.plankton_kg_km2*c.productivity*(i?c.deep_factor:1)*oxygen,frac=1-c.competition-.25;
  const y={F:Math.min(z*.8*h.fish_share*.06,h.fish_recruit_cap)*frac*.65,S:Math.min(z*.8*(1-h.fish_share)/15,h.squid_recruit_cap)*frac*.85,Z:z*.2};
  const req={...bg[i]};if(i===0)req.F+=annual*(1-m)+(seal?.fish??0);
  const by=Object.fromEntries(Object.keys(y).map(k=>[k,m>0&&!seal?null:div(req[k],y[k])]));
  const reqYield=Object.fromEntries(Object.keys(y).map(k=>[k,req[k]/h.area_km2]));
  const capYield={F:h.fish_recruit_cap*frac*.65,S:h.squid_recruit_cap*frac*.85};
  const requiredZ={F:reqYield.F>capYield.F?null:reqYield.F/(.8*h.fish_share*.06*frac*.65),S:reqYield.S>capYield.S?null:reqYield.S/(.8*(1-h.fish_share)/15*frac*.85),Z:reqYield.Z/.2};
  return {id:h.id,area_km2:h.area_km2,yield_kg_km2:y,demand_kg:m>0&&!seal?null:req,area_by_resource_km2:by,required_yield_at_reference_kg_km2:m>0&&!seal?null:reqYield,max_yield_under_recruitment_cap:capYield,
   required_effective_plankton_kg_km2:m>0&&!seal?null:requiredZ,minimum_uncapped_productivity_scale:m>0&&!seal?null:div(maxBound(Object.values(requiredZ))??0,h.plankton_kg_km2*(i?c.deep_factor:1)*oxygen),
   current_oxygenated_depth_m:h.oxygenated_depth_m*oxygen,current_productive_depth_m:h.productive_depth_m*oxygen,minimum_fish_target_depth_m:h.fish_biomass_kg_km2/100,minimum_squid_target_depth_m:h.squid_biomass_kg_km2/20,
   current_usable_volume_m3:h.area_km2*1e6*h.oxygenated_depth_m*oxygen,current_productive_volume_m3:h.area_km2*1e6*h.productive_depth_m*oxygen,
   local_seasonal_multiplier:m>0&&!seal?null:maxBound([0,1,2,3].map(q=>div([91,91,91,92][q]/365,[.15,.35,.30,.20][q]*Math.min(1,h.access[q]*c.access_factor))))};
 });
 // Null is infeasible absent a renewable seal chain, not zero demand.
 const ok=m===0||seal!==null,areas=habitats.map(h=>maxBound(Object.values(h.area_by_resource_km2)));
 const fixed=ok?Math.max(areas[0]/.7,areas[1]/.3):null,free=ok?sum(areas):null;
 const partition=ok?{shelf_fraction_min:areas[0]/warmArea,shelf_fraction_max:1-areas[1]/warmArea,feasible_ideal:areas[0]+areas[1]<=warmArea}:null;
 const seasonalAreas=ok?areas.map((a,i)=>a*habitats[i].local_seasonal_multiplier):null;
 if(ok)habitats.forEach((h,i)=>{h.ideal_local_area_km2=areas[i];h.ideal_local_usable_volume_m3=areas[i]*1e6*h.current_oxygenated_depth_m;h.ideal_local_productive_volume_m3=areas[i]*1e6*h.current_productive_depth_m;});
 const pooled=ok?maxBound(['F','S','Z'].map(k=>div(sum(habitats.map(h=>h.demand_kg[k])),.7*habitats[0].yield_kg_km2[k]+.3*habitats[1].yield_kg_km2[k]))):null;
 const slope=unit?annual*(5/6*unit.fish-1):null;
 const ceilings=slope&&slope>0?{
  shelf_fish:sealShareCeiling(habitats[0].yield_kg_km2.F*warm[0].area_km2,bg[0].F+annual,slope),
  pooled_fish:sealShareCeiling(sum(habitats.map(h=>h.yield_kg_km2.F*h.area_km2)),bg[0].F+bg[1].F+annual,slope)}:null;
 for(const h of habitats)if(h.required_effective_plankton_kg_km2&&Object.values(h.required_effective_plankton_kg_km2).includes(null))h.minimum_uncapped_productivity_scale=null;
 return {id,mammal_energy_share:m,adult_ration_kg_day:ration,oxygen_scale:oxygen,configuration:c,required_mammal_kg:mammal,support_seal_n:m>0?seal?.n??null:0,seal_fish_kg:m>0?seal?.fish??null:0,
  fish_kg_per_mammal_edible_kg:unit?.fish??null,seal_replacement_possible:unit!==null,habitats,ideal_fixed_partition_km2:fixed,ideal_free_partition_local_km2:free,ideal_pooled_fixed_partition_km2:pooled,ideal_local_partition_interval_at_reference:partition,ideal_local_no_carry_fixed_partition_km2:ok?Math.max(seasonalAreas[0]/.7,seasonalAreas[1]/.3):null,fish_only_share_ceiling_at_inherited_area:ceilings,
  note:'Fish-only is lower diagnostic, not satisfaction of MM p359. Area relaxations ignore seasonal stock depletion, access and bathymetry.'};
};
const marineBranches=C.scenario_results.map(s=>{const z=marineRow(s.id,s.config,s.config.share);close(z.ideal_fixed_partition_km2,s.annual_fixed_partition_km2);close(z.ideal_pooled_fixed_partition_km2,s.annual_pooled_lower_bound_km2);return z;});
const marineSensitivity=[];
for(const [id,c] of [['reference',mr.config],['favourable',mf.config],['low_seal_replacement',{...mr.config,vitals:{...mr.config.vitals,juvenile:.75,adult:.87}}]])for(const m of [0,.001,.01,.05,.1])marineSensitivity.push(marineRow(id,c,m));
for(const ration of [60,150])marineSensitivity.push(marineRow('metabolism',mr.config,.01,ration));
marineSensitivity.push(marineRow('quarter_oxygenated_depth',mr.config,.01,baseRation,.25));
const marine={warm_area_km2:warmArea,orca_adult_equivalents:orcaEq,orca_obligations:C.orca_mandatory,other_whale_alternative:C.whale_alternative,background_kg:bg,branches:marineBranches,sensitivity:marineSensitivity,
 inherited_distinct_whale_alternative:C.analytical_sensitivity.filter(s=>s.case==='distinct_whale_contexts').map(({bounds,...s})=>s),other_water_reference:mr.production_bounds.filter(b=>!warm.some(h=>h.id===b.habitat)),held_bounds:mr.held_bounds};
// Common resource-envelope agriculture, with separate eligibility and prior
// storage conventions. All lower bounds count full target support, not the
// work-limited shortfall herd. No child/mandatory herd credit.
const os=E.scenarios.find(s=>s.id===E.selected_reference_id),oa=E.analytic.find(s=>s.id===E.selected_reference_id),oi=E.analytic[1];
const fs0=F.scenarios.find(s=>s.id===F.selected_reference_id),fi=F.scenarios.find(s=>s.id==='improved_window'),fp=F.scenarios.find(s=>s.id==='plant_forward');
const eHuman=16.4e6,Aad=2e6,J=14.4e6;const edible=oa.ediblePerHead;
close(edible,fs0.bounds.edible_per_head);
const refHumanWater=oa.water+oa.domestic;
const freeWaterQuarters=new Map();
const freeWater=s=>{
 if(!freeWaterQuarters.has(s.id)){
  assert.equal(sha(s.ledger),s.sha256);inputs.push({path:s.ledger,sha256:s.sha256});
  const l=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(s.ledger,root))));
  const qs=l.periods.slice(4).map(p=>{
   const d=p.demands.filter(d=>d.resource_id==='RES:potable_water'&&!d.population_id.startsWith('SUPPORT:'));
   assert(d.every(x=>Number.isFinite(x.required)));return sum(d.map(x=>x.required));
  });
  freeWaterQuarters.set(s.id,qs);
 }
 return sum(freeWaterQuarters.get(s.id));
};
close(freeWater(fs0),freeWater(fi));close(freeWater(fs0),freeWater(fp));
const wt=(s,q)=>workerDays(s.labourProviders,q).general;
const useOwner=(s,a,juvenile=s.config.juvenile,energy=3650,cropShare=s.config.cropShare,gross=s.config.yield,harvestRate=s.config.harvestDays,window=s.config.workDays[2],dedication=1)=>({
 id:s.id,domain:'owner',energy:(Aad+J*juvenile)*energy,baseCropShare:cropShare,gross,seed:s.config.seedRate,retention:(1-s.config.storeLoss)**3*(1-s.config.haulLoss),seedBeforeLoss:true,
 cropLand:a.land.crop,pastureLand:a.land.pasture,region:a.land.total,waterArea:a.land.water,captureMm:s.config.catchmentMm,waterRate:s.config.waterPerDay,
 waterBase:(Aad+J*juvenile)*3*365+eHuman*s.config.domesticLitreHeadDay*365,
 annualWork:a.nWorkers*sum(s.config.workDays),generalQuarterWork:s.config.workDays.map(d=>a.nWorkers*d),sowBudget:a.nWorkers*s.config.workDays[1]*dedication,harvestBudget:a.nWorkers*window*dedication,
 sowRate:s.config.sowDays,harvestRate,workerCount:a.nWorkers,window,dedication,careRate:s.config.careHeadDaysPerWorker,
 freightRate:s.config.haulRate,freightLoss:s.config.haulLoss,forageGross:s.config.forageYield,density:s.config.cattleDensity,
 cropShareMin:.8,cropShareMax:.95,rawHerdWaterPerDay:s.config.waterHeadDay,juvenile,energyPerAdult:energy});
const freeBase=fs0.bounds,freePlant=fp.bounds;
const useFree=(s,gross=s.config.yield,harvestRate=s.config.reap,window=s.config.days[2],dedication=1)=>({
 id:s.id,domain:'free',energy:freeBase.energy_MJ,baseCropShare:s.bounds.crop_kg*14/freeBase.energy_MJ,gross,seed:s.config.seed,retention:(1-s.config.storage)**3*(1-s.config.loss),seedBeforeLoss:false,
 cropLand:s.land.crop,pastureLand:s.land.pasture,region:s.land.free,waterArea:s.land.water,captureMm:s.config.catchMm,waterRate:s.config.waterRate,waterBase:freeWater(s),
 annualWork:s.labour.available,generalQuarterWork:[0,1,2,3].map(q=>wt(s,q)),sowBudget:wt(s,1)*dedication,harvestBudget:Math.min(wt(s,2),s.workers*window)*dedication,
 sowRate:s.config.sow,harvestRate,workerCount:s.workers,window,dedication,careRate:50,freightRate:s.config.haul,freightLoss:s.config.loss,forageGross:60000,density:10,
 cropShareMin:freeBase.crop_kg*14/freeBase.energy_MJ,cropShareMax:freePlant.crop_kg*14/freeBase.energy_MJ,rawHerdWaterPerDay:40});
const agRow=(p,x=p.baseCropShare)=>{
 const crop=p.energy*x/14,meat=p.energy*(1-x)/6,N=meat/edible,pasture=N/p.density,feed=N*260*.022*365,cattleWater=N*p.rawHerdWaterPerDay*365;
 const c=cropBounds({demand:crop,gross:p.gross,seed:p.seed,retention:p.retention,landKm2:p.cropLand,sowRate:p.sowRate,harvestRate:p.harvestRate,sowDays:p.sowBudget,harvestDays:p.harvestBudget,seedBeforeLoss:p.seedBeforeLoss});
 const noLoss=cropBounds({demand:crop,gross:p.gross,seed:p.seed,retention:1,landKm2:p.cropLand,sowRate:p.sowRate,harvestRate:p.harvestRate,sowDays:p.sowBudget,harvestDays:p.harvestBudget,seedBeforeLoss:p.seedBeforeLoss});
 const w=waterBounds(p.waterBase+cattleWater,p.waterArea,p.captureMm,.9,p.waterRate,p.annualWork);
 const cropDays=c.sow_days_required+c.harvest_days_required,care=N*365/p.careRate;
 const seasons=[91,91,91,92].map((days,q)=>{
  const wneed=(p.waterBase+cattleWater)*days/365,raw=wneed/.9;
  const waterWork=raw/p.waterRate,careWork=N*days/p.careRate,cropWork=q===1?c.sow_days_required:q===2?c.harvest_days_required:0;
  return {q,days,water_required_l:wneed,water_worker_days:waterWork,care_worker_days:careWork,crop_worker_days:cropWork,
   combined_minimum_worker_days:waterWork+careWork+cropWork,general_worker_days:p.generalQuarterWork[q],
   gap_worker_days:Math.max(0,waterWork+careWork+cropWork-p.generalQuarterWork[q]),
   minimum_capture_mm_without_carry:raw/(p.waterArea*1e6*[.15,.35,.30,.20][q])};
 });
 const work= cropDays+care+w.minimum_worker_days,freight=(crop+meat)/((1-p.freightLoss)*p.freightRate);
 return {crop_energy_share:x,crop_kg:crop,managed_wet_kg:meat,crop:c,lossless_crop:noLoss,ideal_cattle:N,ideal_pasture_km2:pasture,ideal_forage_kg:feed,
  gross_forage_kg_km2_on_reserved_pasture:feed/p.pastureLand,ideal_cattle_water_l:cattleWater,water:w,crop_worker_days:cropDays,minimum_harvest_days_per_total_candidate:c.harvest_days_required/p.workerCount,harvest_work_multiplier:c.harvest_days_required/p.harvestBudget,care_worker_days:care,minimum_joint_worker_days_no_freight:work,all_food_freight_proxy_days:freight,
  minimum_joint_worker_days_all_food_freight_proxy:work+freight,seasonal_no_carry:seasons,minimum_joint_area_km2_relaxed:c.ideal_rotational_km2+pasture+w.minimum_catchment_km2,
  unverified_independent_deficits:{crop_kg:Math.max(0,crop-c.maximum_delivered_kg),pasture_km2:Math.max(0,pasture-p.pastureLand),water_l:Math.max(0,p.waterBase+cattleWater-w.max_delivered_l),worker_days:Math.max(0,work-p.annualWork)},
  note:'Separate crop, pasture and catchment footprint assumption. Lower bound no freight means all food at point of use and no actual route proof; all-food proxy is a separate sensitivity, not compulsory. No winter hay, processing, storage labour, other jobs, or magic.'
 };
};
const agCase=p=>{
 const a=agRow(p,0),b=agRow(p,1);
 const rows=[
  ['crop_land',a.crop.required_ha,b.crop.required_ha,a.crop.land_ha],
  ['crop_sowing',a.crop.sow_days_required,b.crop.sow_days_required,p.sowBudget],
  ['crop_harvest',a.crop.harvest_days_required,b.crop.harvest_days_required,p.harvestBudget],
  ['pasture_land',a.ideal_pasture_km2,b.ideal_pasture_km2,p.pastureLand],
  ['pasture_gross_forage',a.ideal_forage_kg,b.ideal_forage_kg,p.pastureLand*p.forageGross],
  ['water_catchment',a.water.raw_l,b.water.raw_l,p.waterArea*p.captureMm*1e6],
  ['shared_annual_labour_no_freight',a.minimum_joint_worker_days_no_freight,b.minimum_joint_worker_days_no_freight,p.annualWork],
 ].map(([id,a,z,capacity])=>({id,a,b:z-a,capacity}));
 const landRelax={id:'complete_region_area_relaxation',a:a.minimum_joint_area_km2_relaxed,b:b.minimum_joint_area_km2_relaxed-a.minimum_joint_area_km2_relaxed,capacity:p.region};
 return {parameters:p,reference:agRow(p),diet_endpoints:[agRow(p,p.cropShareMin),agRow(p,p.cropShareMax)],
  diet_interval_crop_harvest_and_pasture:inequalityInterval(rows.filter(r=>['crop_harvest','pasture_land'].includes(r.id)),p.cropShareMin,p.cropShareMax),
  diet_interval_all:inequalityInterval(rows,p.cropShareMin,p.cropShareMax),
  diet_interval_entire_region_ideal_area_only:inequalityInterval([landRelax],p.cropShareMin,p.cropShareMax),
  relaxed_full_diet_interval:inequalityInterval(rows,0,1),note:'Full 0–1 interval strictly algebraic; only source-compatible diet endpoints can become candidates.'};
};
const ownerRef=useOwner(os,oa),ownerBetter=useOwner(E.scenarios[1],oi),ownerPlant=useOwner(E.scenarios[2],E.analytic[2]);
const ownerCases=[ownerRef,ownerBetter,ownerPlant].map(agCase);
close(ownerCases[0].reference.crop_kg,oa.crop);close(ownerCases[0].reference.managed_wet_kg,oa.meat);
close(ownerCases[0].reference.crop.required_ha,oa.lossAdjustedHa);close(ownerCases[0].reference.ideal_cattle,oa.idealCattle);
const agSensitivity=[];
for(const p of [ownerRef,ownerBetter])for(const j of [.35,.5,.75])for(const cropShare of [.8,.95]){
 const s=p===ownerRef?os:E.scenarios[1],a=p===ownerRef?oa:oi;
 agSensitivity.push(agCase(useOwner(s,a,j,3650,cropShare)));
}
for(const [s,a] of [[os,oa],[E.scenarios[1],oi]]){agSensitivity.push(agCase(useOwner(s,a,.5,3650*1.25,.8)));agSensitivity.push(agCase(useOwner(s,a,.5,3650,.8,s.config.yield,s.config.harvestDays,s.config.workDays[2],.6)));}
for(const p of [ownerRef,ownerBetter])for(const gross of [500,750,1100])agSensitivity.push(agCase({...p,gross}));
const freeCases=[useFree(fs0),useFree(fi),useFree(fp)].map(agCase);
close(freeCases[0].reference.crop_kg,freeBase.crop_kg);close(freeCases[0].reference.managed_wet_kg,freeBase.meat_kg);
close(freeCases[0].reference.crop.required_ha,freeBase.loss_ha);close(freeCases[0].reference.ideal_cattle,freeBase.ideal_cattle);
for(const p of [useFree(fs0),useFree(fi)])for(const gross of [500,750,1100])agSensitivity.push(agCase({...p,gross}));
const freeFreight=freeBase.freight_lower_bounds,knownWild=G.regional_bounds.filter(r=>r.freight_days_if_imported!==null);
const wildHaul=sum(knownWild.map(r=>r.freight_days_if_imported)),agHaul=sum(freeFreight.map(r=>r.worker_days));
const fullKnownHaul=agHaul+wildHaul,freeAvailable=fs0.labour.available;
const agriculture={owner_all_adults_ideal_lossless_crop_threshold:cropBounds({demand:oa.crop,gross:750,seed:120,landKm2:oa.land.total,sowRate:18,harvestRate:24,sowDays:2e6*55,harvestDays:2e6*25,retention:1,seedBeforeLoss:true}),owner_counts:W.owner,owner:ownerCases,free:freeCases,sensitivity:agSensitivity.map(({parameters,reference,diet_interval_all})=>({parameters,reference,diet_interval_all})),edible_kg_head_year:edible,
 owner_demography:E.demography,technology_magic_alternatives:{no_new_magic_credit:true,actual_magical_throughput:null,conditional_bounded_service:'Finite producer capacity and time required; independent shortfalls above are lower thresholds under chosen constraints, not additive magic purchases. Test specific technology changes first; no assumption of universal replacement or infinite supply.',owner_worker_ceiling:'2M adults mathematical ceiling only; 4,000 city captives excluded from actual workforce, children never counted as labour.',free_worker_ceiling:'Conditional occupational subsets and separate drover-only time; no owner-region borrowing.'},
 owner_demographic_interpretations:['exact headcounts authoritative, 10% older approximation pending owner clarification','exact headcounts opening snapshot; nonstationary and/or age distribution unknown','ongoing 10% simultaneously with exact counts arithmetically incompatible; no changed counts'],
 source_host_dependency:{historical_bounds:E.paired,certified_eligible_events:E.certified_eligible_events,tadpoles:E.tadpoles,note:'Existing abstract co-product accounting only, no host sourcing or allocation; no demographic exits treated as food.'},
 freight:{agriculture_days:agHaul,wild_days: G.regional_bounds.reduce((a,r)=>a+(r.freight_days_if_imported??0),0),known_combined_days:fullKnownHaul,available_all_tasks_days:freeAvailable,all_tasks_freight_rate_multiplier:fullKnownHaul/freeAvailable,
  by_ag_route:freeFreight,by_wild_route:G.regional_bounds,owner_all_food_proxy_days:oa.fullDietFreightWorkerDays,unknown_routes_retained:true},
 free_storage:{required_kg:freeBase.grain_store_lower_bound_kg,capacity_kg:freeBase.grain_store_conditional_cap_kg},qualification:'Different internal parcels and labour identities, all branches exclusive; no shared owner/free workforce. Full ideal cattle target not selected opening support herd.'};
// Terrestrial prey results are ideal stage/cap screen, not new hunting models.
const wg=G.analytics.find(s=>s.id===G.selected_reference_id), wp=G.analytics.find(s=>s.id==='productive_cap_safe');
const wemic={territory:G.territory,reference:wg,productive:wp,reference_cap:G.original_reference_cap_failure,ration_sensitivity:G.lower_ration_sensitivity,other_regional_bounds:G.regional_bounds,
  minimum_reference_winter_yield_multiplier:Math.max(...G.original_reference_cap_failure.map(q=>q.need/q.capacity_at_cap_with_access_kg)),
  minimum_perfect_access_winter_yield_multiplier:Math.max(...G.original_reference_cap_failure.map(q=>q.need/q.perfect_access_capacity_at_cap_kg)),
  productive_cycle:G.scenarios.find(s=>s.id==='productive_cap_safe').terrestrial.target_cycle_closure,
  note:'V120g stage replacement is necessary but not stationary regulation; all prey identity protection unchanged.'};
const special={psionic:H.bounds.psionic,air:H.bounds.underground.air_human_subset,myconid:H.bounds.underground.myconid,limbo:H.bounds.limbo,minerals:H.bounds.minerals,
 construction:{slots:H.bounds.construction.construct_slots,cost_gp:H.bounds.construction.standard_cost_gp,creator_days:H.bounds.construction.serial_creator_days},
 unknowns:{host_eligibility:null,magic_renewable_supply:null,enchanted_metal:null,planar_routes:null,actual_cave_productivity:null},
 note:'Native units, no conversion of game points into food/physical resource or historical creation into annual charge. No new transfer, no external supply.'};
const manifest={version:'V120i',milestone:'M3-R1 analytical feasibility envelope',parent:'b03d951f4c38e1e9619137eb1ef5394389e37c54',active_ecology:'V120h',inputs,
 source_sha256:W.source_sha256,world_area_sq_mi:W.owner.area_reference_sq_mi,census_pools:W.reference.pool_count,
 accounting_credit:false,global_census_changed:false,world_area_changed:false,physical_accommodation_verified:false,global_ecological_feasibility:false,
 forest,marine,agriculture,wemic,special,source_evidence:{forest:D.sources,marine:C.sources,owner:E.sources,free:F.sources,wemic:G.sources,special:H.source_review},
 no_area_sum:'Areas are per conditional branch and footprint; no addition of mutually exclusive areas or automatic overlap credit. Unknown demands remain in V120h.',
 candidates:[
 {priority:1,id:'forest',search:'conditional analytical calibration only; no spatial search until ideal prey AND mast/browse AND capture pass, then fixed-area local accessible renewal'},
 {priority:2,id:'marine',search:'conditional joint shelf/deep diet, seal replacement, fish/squid caps, oxygen and seasonal flux; stop before simulation if ideal bounds fail'},
 {priority:3,id:'agriculture',search:'owner and free same analytical questions but separate identities; resolve labour/diet/technology/local supply, seasonal water and freight jointly before spatial search'},
 {priority:4,id:'demography',search:'source adjudication and owner clarification; area cannot fix inconsistent stationary interpretations'},
 {priority:5,id:'wemic',search:'conditional focused regulatory and local access fixture on productive branch; combine regional wild with free freight/food, not wemic surplus'},
 {priority:6,id:'special',search:'native units source/eligibility and bounded producer proof; defer low-impact placement until supply mechanisms exist'}]};
const path=rec+'v120i_feasibility_envelope.json',bytes=JSON.stringify(manifest,null,2)+'\n';
if(process.argv.includes('--write'))fs.writeFileSync(new URL(path,root),bytes);
else assert.equal(fs.readFileSync(new URL(path,root),'utf8'),bytes,'R1 replay mismatch');
console.log('PASS R1 analytical replay',forestBranches.length,'forest branches,',marineBranches.length,'marine branches,',ownerCases.length+freeCases.length,'agriculture branches; no simulation, census or credit changes');
