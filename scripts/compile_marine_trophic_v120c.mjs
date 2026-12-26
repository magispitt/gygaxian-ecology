// Prompt 13A: analytical screens first, then bounded seasonal GE-RESOURCE-1 runs.
// Historical V119y inputs and artifacts are read-only; census identities unchanged.
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {runAquatic,days} from './lib/aquatic_ecology_v119y.mjs';
import {sealPlan,baselineVital} from './lib/seal_demography_v120c.mjs';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
const rec='research/reconciliation/', read=p=>JSON.parse(fs.readFileSync(p)), sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),sum=a=>a.reduce((s,x)=>s+x,0),write=process.argv.includes('--write');
const parent=rec+'v119y_aquatic_ecology.json', Y=read(parent), W=read(rec+'v119w_mandatory_census.json'), old=Y.scenario_results.find(s=>s.id==='reference'), global=rec+'v120b_global_resource.json';
assert.equal(sha(old.ledger),old.sha256);assert.equal(Y.source_sha256,W.source_sha256);
const history=JSON.parse(zlib.gunzipSync(fs.readFileSync(old.ledger)));
const sources=[...history.sources,
 {id:'MARINE13A',ref:'docs/MARINE_TROPHIC_V120C.md; scripts/lib/seal_demography_v120c.mjs',evidence:'Conditional age-stage and seasonal accounting; no measured local carrying capacity'},
 {id:'ORCA_SOURCE',ref:'TSR2140 Monstrous Manual (1994) p359, PDF p362, SHA256 '+Y.source_sha256,evidence:'Fresh extracted prose: both fish and warm-blooded prey; other whales possible, no seal taxon or numerical share prescribed'},
 {id:'ORCA_ANALOG',ref:'https://doi.org/10.1111/j.1748-7692.2010.00386.x; https://www.fisheries.noaa.gov/species/killer-whale',evidence:'Noren 2011 age/sex prey energy 41,376–269,458 kcal/day across studied animals; NOAA population diet variation; not a fantasy mandatory rate'},
 {id:'SEAL_VITAL',ref:'https://www.gov.scot/publications/developing-marine-mammal-dynamic-energy-budget-models-potential-integration-ipcod-framework/pages/7/; https://pmc.ncbi.nlm.nih.gov/articles/PMC12552807/; https://www.canada.ca/en/environment-climate-change/services/species-risk-public-registry/cosewic-assessments-status-reports/harbour-seal/chapter-6.html',evidence:'Illustrative juvenile/adult survival .79/.92 and .86/.96; fecundity prior .631 (.574–.685); maturity ~4; maturity and timing simplified, no common calibrated population'},
 {id:'SEAL_RATION',ref:'https://academic.oup.com/icesjms/article/79/5/1583/6594656; https://academic.oup.com/icesjms/article-pdf/59/1/29/7545628/59-1-29.pdf',evidence:'V119n inherited regional 3.6 kg/head/day all-age intake; scale stage rations by mass^.75, 3.6–5.4 adult kg/day as sensitivity (not an observed adult range); 2002 GIS/energetics model 3.4 juvenile female to 5.7 adult female kg/day, diet-specific; stage scaling not empirically calibrated'},
 {id:'FISH_ANALOG',ref:'https://www.waterboards.ca.gov/waterrights/water_issues/programs/bay_deltaflow/docs/exhibits/swrcb/swrcb_houde1993.pdf; https://oceanservice.noaa.gov/facts/light_travel.html',evidence:'Houde & Rutherford 1993 table 3 broad shelf fish production ~15.48 g wet/m2/yr (not harvest or local observation); V119y yield caps retained; 2x productive flux sensitivity, not calibrated'}];
const cfg=(id,over={})=>({id,share:.01,ration:93.1,calf_factor:.5,vitals:baselineVital,selectivity:'uniform',productivity:1,competition:.35,deep_factor:.5,access_factor:1,oxygen:1,...over});
const configs=[cfg('mixed_1pct_reference'),cfg('mixed_10pct_historical_share',{share:.1}),cfg('fish_only_diagnostic',{share:0}),cfg('mixed_1pct_favourable',{vitals:{...baselineVital,juvenile:.86,adult:.96,fec:.685,adult_ration:3.6},selectivity:'adult_only',productivity:2,competition:.15,deep_factor:1,access_factor:2})];
const alts=Y.whale_alternative_diet_changes;
const base=Y.reference_diet_register, alternate=[...base.filter(p=>!alts.remove_ids.includes(p.id)),...alts.upserts];
function model(c,alt=false){
 const consumers=structuredClone(alt?alternate:base);
 for(const p of consumers.filter(p=>p.profile==='S0474')){
  const energy=p.n*c.ration*365*(p.id.endsWith('/calves')?c.calf_factor:1)*5;
  p.diet={F:energy*(1-c.share)/5,M:energy*c.share/6};
  p.basis='V120c energy split; same V119w pool; provisional kg/day and mammal energy fraction';
 }
 const mammal=sum(consumers.map(p=>p.diet.M||0)),seal=sealPlan(mammal,c.vitals,c.selectivity);
 const habitats=structuredClone(old.habitats);
 for(const h of habitats.filter(h=>h.id==='marine_shelf'||h.id==='marine_deep')){
  h.oxygenated_depth_m*=c.oxygen;h.productive_depth_m*=c.oxygen;h.usable_volume_m3*=c.oxygen;h.productive_volume_m3*=c.oxygen;
  h.production_depth_factor=(h.id==='marine_shelf'?1:c.deep_factor)*c.oxygen;if(c.competition!==.35)h.competition=c.competition;h.access=h.access.map(a=>Math.min(1,a*c.access_factor));
  // Keep recruitment cap and standing stock constraints; no guessed new stock.
 }
 const params={...old.parameters,id:c.id,mammal_share:c.share,warm_competition:c.competition,deep_factor:c.deep_factor,oxygen:c.oxygen,access_factor:c.access_factor,
 // Sensitivity improves only warm water; scale habitat plankton rather than global rate.
 productivity:1,orca_adult_kg_day:c.ration,orca_calf_factor:c.calf_factor,seal_fecundity:c.vitals.fec,seal_juvenile_survival:c.vitals.juvenile,seal_adult_survival:c.vitals.adult,seal_adult_fish_kg_day:c.vitals.adult_ration,warm_productivity_multiplier:c.productivity};
 for(const h of habitats.filter(h=>h.id==='marine_shelf'||h.id==='marine_deep'))h.plankton_kg_km2*=c.productivity;
 const bounds=habitats.filter(h=>h.productive).map(h=>{
  const cs=consumers.filter(p=>p.h===h.id), req={F:sum(cs.map(p=>p.diet.F||0))+(h.id===seal?.h?seal.fish:0),S:sum(cs.map(p=>p.diet.S||0)),Z:sum(cs.map(p=>p.diet.Z||0))};
  // Keep cold/freshwater reference exactly, including competition.
  const comp=h.id==='marine_shelf'||h.id==='marine_deep'?c.competition:.35;
  const z=h.plankton_kg_km2*h.production_depth_factor, frac=1-comp-.25;
  const yields={F:Math.min(z*.8*h.fish_share*.06,h.fish_recruit_cap)*frac*params.fish_edible,S:Math.min(z*.8*(1-h.fish_share)/15,h.squid_recruit_cap)*frac*params.squid_edible,Z:z*.2};
  const areas=Object.fromEntries(Object.keys(req).map(k=>[k,yields[k]?req[k]/yields[k]:req[k]?null:0]));
  const minArea=Object.values(areas).includes(null)?null:Math.max(...Object.values(areas));
  const seasonal=Object.fromEntries(Object.keys(req).map(k=>[k,yields[k]?Math.max(...days.map((d,i)=>req[k]*d/365/(yields[k]*[.15,.35,.30,.20][i]*h.access[i]))):req[k]?null:0]));
  return {habitat:h.id,required_kg:req,optimistic_yield_kg_km2:yields,necessary_area_km2_by_food:areas,necessary_area_km2_at_fixed_partition:minArea,local_no_transfer_seasonal_area_km2:seasonal,conditional_usable_volume_m3_at_bound:minArea===null?null:minArea*1e6*h.oxygenated_depth_m,conditional_total_volume_m3_at_bound:minArea===null?null:minArea*1e6*h.depth_m,conditional_productive_volume_m3_at_bound:minArea===null?null:minArea*1e6*h.productive_depth_m,opening_biomass_capacity:{fish_live_kg:Math.min(h.fish_biomass_kg_km2*h.area_km2,h.usable_volume_m3*params.fish_density_kg_m3),squid_live_kg:Math.min(h.squid_biomass_kg_km2*h.area_km2,h.usable_volume_m3*params.squid_density_kg_m3),oxygenated_depth_for_fish_target_m:h.fish_biomass_kg_km2/1e6/params.fish_density_kg_m3,oxygenated_depth_for_squid_target_m:h.squid_biomass_kg_km2/1e6/params.squid_density_kg_m3},gross_recruitment_kg_km2:{fish:Math.min(z*.8*h.fish_share*.06,h.fish_recruit_cap),squid:Math.min(z*.8*(1-h.fish_share)/15,h.squid_recruit_cap)},required_yield_at_inherited_area:Object.fromEntries(Object.keys(req).map(k=>[k,req[k]/h.area_km2])),notes:'Annual ideal local renewable bound at fixed compartment partition; seasonal no-transfer bound excludes density depletion; migration may redistribute but not increase shared production.'};
 });
 const shelf=bounds.find(b=>b.habitat==='marine_shelf'),deep=bounds.find(b=>b.habitat==='marine_deep'),warm=habitats.filter(h=>['marine_shelf','marine_deep'].includes(h.id));
 const fixed=Math.max(shelf.necessary_area_km2_at_fixed_partition/.7,deep.necessary_area_km2_at_fixed_partition/.3);
 const pooled=Math.max(...['F','S','Z'].map(k=>(shelf.required_kg[k]+deep.required_kg[k])/(.7*shelf.optimistic_yield_kg_km2[k]+.3*deep.optimistic_yield_kg_km2[k])));
 return {consumers,seal,mammal,habitats,params,bounds,fixed,pooled,warm_area:sum(warm.map(h=>h.area_km2)),seal_no_surplus:mammal>0&&!seal};
}
// Analytical grid only; not used as concurrent ledgers.
const sensitivity=[];
for(const share of [0,.01,.05,.1])for(const [label,over] of [
 ['reference',{}],['high_survival',{vitals:{...baselineVital,juvenile:.86,adult:.96}}],
 ['low_survival',{vitals:{...baselineVital,juvenile:.75,adult:.87}}],
 ['adult_selective',{selectivity:'adult_only'}],['low_metabolism',{ration:60}],['high_metabolism',{ration:150}],
 ['low_seal_ration',{vitals:{...baselineVital,adult_ration:3.6}}],['high_seal_ration',{vitals:{...baselineVital,adult_ration:5.4}}],
 ['productive_shelf_deep',{productivity:2,deep_factor:1,competition:.15,access_factor:2}],['restricted_oxygen',{oxygen:.25}],
 ['distinct_whale_contexts',{}]]){
 const m=model(cfg('sensitivity',{share,...over}),label==='distinct_whale_contexts');
 sensitivity.push({share,case:label,seal_n:m.seal?.n??(m.seal_no_surplus?null:0),seal_annual_fish_kg:m.seal?.fish??(m.seal_no_surplus?null:0),seal_edible_kg_per_adult:m.seal?.edible_per_adult??null,seal_no_renewable_surplus:m.seal_no_surplus,annual_fixed_partition_km2:m.seal_no_surplus?null:m.fixed,annual_pooled_lower_bound_km2:m.seal_no_surplus?null:m.pooled,required_mammal_kg:m.mammal,bounds:m.bounds.filter(b=>['marine_shelf','marine_deep'].includes(b.habitat))});
}
const emit=(path,value,gz=false)=>{const bytes=Buffer.from(JSON.stringify(value)+'\n'),out=gz?zlib.gzipSync(bytes,{level:9,mtime:0}):bytes;if(write)fs.writeFileSync(path,out);else assert(out.equals(fs.readFileSync(path)),path+' replay mismatch');return {path,sha256:sha(path)};};
const scenarios=[];
for(const c of configs){
 const m=model(c);assert(!m.seal_no_surplus);
 const holds=history.holds.map(({provenance,status,...h})=>h);
 holds.push({id:'V120c:orca-diet',note:'Mixed diet species-level source; quantitative mammalian percentage, actual prey taxon and selectivity unresolved. Fish-only diagnostic not full source satisfaction.'},{id:'V120c:seal-timing',note:'Fractional asynchronous cohort renewal assumes staggered pupping and full local haul-out access; exact season and warm-water suitability unverified.'},{id:'V120c:renewal',note:'Local productivity, prey size/species and recruitment, migratory connectivity and competing off-take uncalibrated; no new capacity/area authorized.'});
 const run=runAquatic({id:c.id,habitats:m.habitats,consumers:m.consumers,seal:m.seal,parameters:m.params,holds,sources,censusRef:history.census_ref});
 for(const p of run.ledger.populations)if(p.id===m.seal?.id||p.id.startsWith('V119u/killer_whale_pods/'))p.provenance.push('MARINE13A');
 for(const x of run.ledger.parameters)if(x.id.startsWith('orca_')||x.id.startsWith('seal_')||x.id==='mammal_share'||x.id==='warm_productivity_multiplier')x.provenance=[...x.provenance,'MARINE13A'];
 for(const d of run.ledger.dependencies)if(d.population_id===m.seal?.id||d.population_id.startsWith('V119u/killer_whale_pods/'))d.provenance=[...d.provenance,'MARINE13A'];
 for(const per of run.ledger.periods)for(const d of per.demands)if(d.population_id===m.seal?.id||d.population_id.startsWith('V119u/killer_whale_pods/'))d.provenance=[...d.provenance,'MARINE13A'];
 const validation=validateResourceLedger(run.ledger), totals={};
 for(const p of run.ledger.periods.filter(p=>p.ordinal>=4))for(const d of p.demands){
  const k=[d.habitat_id,d.resource_id,d.population_id.startsWith('SUPPORT:')?'support':'mandatory'].join('|'), b=totals[k]??={required:0,satisfied:0,unmet:0,unknown:0,worst_fraction:1};if(d.required===null)b.unknown++;else{b.required+=d.required;b.satisfied+=d.satisfied;b.unmet+=d.unmet;if(d.required)b.worst_fraction=Math.min(b.worst_fraction,d.satisfied/d.required);}
 }
 const file=emit(rec+'v120c_marine_'+c.id+'.json.gz',run.ledger,true);
 scenarios.push({id:c.id,config:c,parameters:m.params,ledger:file.path,sha256:file.sha256,habitats:m.habitats,seal:m.seal,annual_fixed_partition_km2:m.fixed,annual_pooled_lower_bound_km2:m.pooled,warm_area_km2:m.warm_area,production_bounds:m.bounds,held_bounds:old.held_bounds,assessment_year:totals,diagnostics:run.diagnostics,validation,conditional_pass:validation.all_finite_demands_met&&holds.length===0});
 console.log(c.id,Math.round(m.fixed),'km² ideal local partition; pooled',Math.round(m.pooled),'seal',Math.round(m.seal?.n||0),'finite gate',validation.all_finite_demands_met);
}
const manifest={version:'V120c',scope:'M3 Prompt 13A only',policy:'Permanent Option A; V119w unchanged; no new physical area or credit; mutually exclusive branches',inputs:[parent,old.ledger,global,history.census_ref].map(path=>({path,sha256:sha(path)})),sources,primary_source_sha256:Y.source_sha256,orca_mandatory:base.filter(p=>p.profile==='S0474').map(p=>({id:p.id,n:p.n,source:p.source})),historical_reference:old.production_bounds,whale_alternative:alts,other_census_alternatives:Y.other_census_alternatives,selected_reference_id:configs[0].id,selection_note:'Fish-dominant mixed 1% is a provisional diagnostic branch, not source minimum or owner decision. Historic 10%, fish-only and favourable alternatives excluded from global sum.',historical_failures:Y.scenario_results.filter(x=>!x.conditional_pass).map(x=>x.id),analytical_sensitivity:sensitivity,scenario_results:scenarios,feasible:false,resource_credit_authorized:false,area_credit_authorized:false,global_census_changed:false};
emit(rec+'v120c_marine_trophic.json',manifest);
