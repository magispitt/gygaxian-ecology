// M3 Prompt 10. No identity, placement, resource or area credit.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {runAquatic} from './lib/aquatic_ecology_v119y.mjs';
const root=new URL('../',import.meta.url), rec='research/reconciliation/', read=p=>JSON.parse(readFileSync(new URL(p,root))), sha=p=>createHash('sha256').update(readFileSync(new URL(p,root))).digest('hex'), sum=x=>x.reduce((a,b)=>a+b,0), MI=2.589988110336;
const write=process.argv.includes('--write');
function output(path,data){const u=new URL(path,root), buffer=Buffer.isBuffer(data)?data:Buffer.from(data);if(write){writeFileSync(u,buffer);}else{assert(existsSync(u),'Missing artifact; use --write: '+path);assert(readFileSync(u).equals(buffer),'Artifact discrepancy: '+path);}}
const w=read(rec+'v119w_mandatory_census.json'), n=read(rec+'v119n_marine_animals.json'), old=read(rec+'v119l_marine_spatial.json'), geo=read(rec+'v119s_aquatic_ledger.json'), coverage=read(rec+'v119s_habitat_coverage.json'), food=read(rec+'v119b_reference_food_detail.json'), x=read(rec+'v119x_gibberling_ecology.json');
const poolParts=w.parts.filter(p=>p.pools);for(const p of poolParts)assert.equal(sha(p.path),p.sha256);
const pools=poolParts.flatMap(p=>read(p.path).pools), byId=new Map(pools.map(p=>[p.id,p]));assert.equal(byId.size,pools.length);
const alternativeFile=rec+'v119w_alternative_whales_two_oceans_distinct_pools_1.json', altManifest=read(rec+'v119w_alternative_whales_two_oceans_distinct.json'), alternative=read(alternativeFile), alt=new Map(byId);
for(const p of altManifest.patches)assert.equal(sha(p.path),p.sha256);
const groupPart=w.parts.find(p=>p.path.endsWith('v119w_groups_8.json'));assert.equal(sha(groupPart.path),groupPart.sha256);
const whaleGroup=read(groupPart.path).scope_groups.find(g=>g.scope==='S0471:encounter');
const altGroupPath=altManifest.patches.find(p=>p.codec==='packed_group_upserts').path, altWhaleGroup=read(altGroupPath).scope_groups.find(g=>g.scope==='S0471:encounter');
assert(altWhaleGroup);
for(const p of alternative.operations)if(p.op==='remove')assert(alt.delete(p.id));else alt.set(p.id,p.value);
const sources=[
 {id:'CENSUS',ref:rec+'v119w_mandatory_census.json; '+alternativeFile,evidence:'V119w conditional disjoint pools and mutually exclusive patch; no new census'},
 {id:'HIST',ref:rec+'v119l_marine_spatial.json; '+rec+'v119n_marine_animals.json; '+rec+'v119b_reference_food_detail.json',evidence:'historical proxy and conditional analogue rates, not observed'},
 {id:'MODEL',ref:'scripts/lib/aquatic_ecology_v119y.mjs; docs/AQUATIC_ECOLOGY_V119Y.md',evidence:'provisional assumptions'},
 {id:'GEO',ref:rec+'v119s_aquatic_ledger.json; '+rec+'v119s_habitat_coverage.json',evidence:'provisional geography, unknown physical capacity'},
 {id:'MM2E',ref:'AD&D 2e Monstrous Manual TSR2140 (1994), pp117–118, 306–307, 310, 331, 358–359; PDF SHA256 '+w.source_sha256,evidence:'fresh extracted-text review; prior printed-image checks inherited; no fresh image verification'},
 ...old.sources.external.slice(0,5).map((r,i)=>({id:'V119l:analogue:'+i,ref:r.url,evidence:'inherited analogue: '+r.note})),
 {id:'ANALOG:NOAA_light',ref:'https://oceanservice.noaa.gov/facts/light_travel.html',evidence:'Fresh retrieved NOAA passage: light attenuates with depth, euphotic zone typically upper 200 m; no fantasy local depth inferred.'},
 {id:'ANALOG:USGS_lakes',ref:'https://www.usgs.gov/water-science-school/science/temperature-and-water',evidence:'Fresh retrieved USGS passage: seasonal lake temperature layering and oxygen relation; no quantitative local rates.'},
 {id:'ANALOG:FAO_freshwater',ref:'https://www.fao.org/4/AC388E/AC388E00.htm',evidence:'Fresh retrieved FAO passage: lake/reservoir fish yield depends on local morpho-edaphic conditions, not a uniform density.'},
 ...n.sources.external.map(([url,note],i)=>({id:'V119n:analogue:'+i,ref:url,evidence:'inherited analogue: '+note}))
];
const cold='cold_freshwater_unallocated', conflict='S0392_conflict', unknown='unassigned_aquatic', fresh='freshwater_temperate', freshT='freshwater_tropical', shelf='marine_shelf', deep='marine_deep', coldSea='cold_marine';
const area=Object.fromEntries(['ocean','cold_ocean','freshwater','marine_unassigned_reserve'].map(r=>[r,sum(geo.water_columns.filter(c=>c.region===r).map(c=>c.surface_area_sq_mi))*MI]));
const freshTArea=sum(geo.water_columns.filter(c=>c.region==='freshwater'&&c.climate==='tropical').map(c=>c.surface_area_sq_mi))*MI;
const habitats=(p)=>{
 const mk=(id,r,a,depth,oxy,photic,z,fish,access,discount,fs=.8)=>({id,region_id:r,area_km2:a,depth_m:depth,oxygenated_depth_m:oxy,productive_depth_m:photic,total_volume_m3:a*1e6*depth,usable_volume_m3:a*1e6*oxy,productive_volume_m3:a*1e6*photic,production_depth_factor:discount*Math.min(1,photic/(r==='freshwater'?10:50)),productive:true,plankton_kg_km2:z,fish_biomass_kg_km2:fish,squid_biomass_kg_km2:r==='freshwater'?0:500,fish_share:fs,fish_recruit_cap:r==='freshwater'?600:2460,squid_recruit_cap:r==='freshwater'?0:1000,access:access.map(a=>Math.min(1,a*p.access_factor)),conditional_geometry:true,column_refs:geo.water_columns.filter(c=>c.region===r).map(c=>c.id)});
 const v=[mk(shelf,'ocean',area.ocean*.7*p.area,100,Math.min(100,80*p.oxygen),Math.min(80,50*p.oxygen),40000,2800,[.6,.8,.85,.65],1),
 mk(deep,'ocean',area.ocean*.3*p.area,1000,Math.min(1000,200*p.oxygen),Math.min(200,50*p.oxygen),40000,2800,[.35,.55,.6,.4],p.deep_factor),
 mk(coldSea,'cold_ocean',area.cold_ocean*p.area,300,Math.min(300,100*p.oxygen),Math.min(100,50*p.oxygen),40000,2800,[.35,.7,.8,.45],1,1),
 mk(fresh,'freshwater',(area.freshwater-freshTArea)*p.area,30,Math.min(30,15*p.oxygen),Math.min(15,10*p.oxygen),10000,1000,[.3,.65,.8,.5],1,1),
 mk(freshT,'freshwater',freshTArea*p.area,30,Math.min(30,15*p.oxygen),Math.min(15,10*p.oxygen),10000,1000,[.6,.7,.8,.65],1,1)];
 // Both freshwater and warm ocean aggregate columns: optimistic pooling, no physical connection implied.
 for(const h of v){assert(h.productive_volume_m3<=h.usable_volume_m3&&h.usable_volume_m3<=h.total_volume_m3);if(h.region_id==='freshwater')h.column_refs=geo.water_columns.filter(c=>c.region==='freshwater'&&(c.climate==='tropical')===(h.id===freshT)).map(c=>c.id); if(h.region_id==='ocean')h.column_area_fraction=h.id===shelf?.7:.3;}
 return [...v,...[[cold,'freshwater',null],[conflict,'ocean',null],[unknown,'UNASSIGNED_REGION',null],['marine_reserve','marine_unassigned_reserve',area.marine_unassigned_reserve]].map(([id,region_id,area_km2])=>({id,region_id,area_km2,depth_m:null,oxygenated_depth_m:null,productive_depth_m:null,total_volume_m3:null,usable_volume_m3:null,productive_volume_m3:null,productive:false,conditional_geometry:false,column_refs:[]}))];
};
const gapProfiles=new Set(coverage.source_gap_routes.filter(r=>r.candidate_labels.some(c=>['freshwater','warm_freshwater','cold_freshwater','marine','warm_marine','water_unspecified','aquatic_cave','underwater_castle'].includes(c))).map(r=>r.profile_id));
const priProfiles=new Set(coverage.profile_route_index.filter(r=>r.primary_candidate?.startsWith('aquatic:')).map(r=>r.profile_id));
const isAquatic=p=>['ocean','cold_ocean','freshwater','UNASSIGNED_HABITAT_CONFLICT'].includes(p.region)||(p.profile?.startsWith('C')&&gapProfiles.has(p.profile))||priProfiles.has(p.profile)||p.taxon==='UNRESOLVED:CEN-0249';
const finite=(diet)=>Object.values(diet).filter(Number.isFinite).reduce((a,b)=>a+b,0);
function demand(p,c){
 let h=p.region==='ocean'?shelf:p.region==='cold_ocean'?coldSea:p.region==='freshwater'?(p.site?.includes('tropical')?freshT:fresh):p.region==='UNASSIGNED_HABITAT_CONFLICT'?conflict:unknown;
 let diet={},basis='',range=null,holds=[],diet_subgroups=null;
 const rows=food.filter(r=>r.profile===p.profile&&r.n>0), values=k=>rows.map(r=>r.annual[k]/r.n).filter(z=>z>0), rates=values('fish');
 const generic=()=>{if(rates.length){const rate=Math.max(...rates);diet.F=rate*p.n;range={fish_kg_per_individual_year:[Math.min(...rates),rate]};basis='V119b per-individual maximum positive fish proxy; no old profile counts';
 if(Math.min(...rates)!==rate||rows.some(r=>!r.annual.fish))holds.push('Multiple historical proxy diets/roles: provisional upper positive fish rate, other alternatives unresolved.');}
 if(rows.some(r=>['crop','forage','wild','managed','brain_victims'].some(k=>r.annual[k]>0))||!rates.length){diet.U=null;holds.push('Non-fish or unknown nutrition not converted to fish; separate diet and medium needed.');}
 };
 if(p.stock_class!=='living_individual'){basis='Non-individual or nonliving census category; no automatic living-maintenance ration';if(p.stock_class==='egg')holds.push('Egg oxygen/incubation requirements unresolved; not concurrent feeding adults.');}
 else if(!p.profile&&p.region=== 'UNASSIGNED_HABITAT_CONFLICT'){diet.F=p.n*1266.7;basis='V119b shark-associated proxy rounded per individual; not identified species';holds.push('Shark taxon, access and geographic compatibility unresolved.');}
 else if(p.profile==='S0474'){let kg=p.n*93.1*365*(p.stage==='juvenile'?.5:1);diet={F:kg*(1-c.mammal_share),M:kg*c.mammal_share*5/6};basis='V119l orca 93.1 kg/day, calf .5, fish/mammal energy split';}
 else if(p.profile==='S0471'){const g=c.alt?altWhaleGroup:whaleGroup, group=g.groups.find(a=>a.size===8);assert.equal(group.slots.length,1);const [idx,start,sperm]=group.slots[0];assert.equal(g.pool_dictionary[idx],p.id);assert.equal(sperm,8);assert(start+sperm<=p.n);diet_subgroups=[{type:'sperm_analogue',scope:'S0471:encounter:8',start,n:sperm},{type:'baleen_candidate',start:0,n:start},{type:'baleen_candidate',start:start+sperm,n:p.n-start-sperm}];diet={F:sperm*428.7*365*.2,S:sperm*428.7*365*.8,Z:(p.n-sperm)*720000};h=shelf;basis='V119l one size-8 sperm group; remainder provisional baleen, V119b plankton proxy; deep prey via explicit seasonal migration to shelf, not proof of whale movements';holds.push('Common-whale taxonomic and deep-foraging access unresolved.');}
 else if(p.profile==='S0472'){const kg=p.n*428.7*(c.giant_length/50)**2.202*365;diet={F:kg*.2,S:kg*.8};h=deep;basis='V119n giant length allometry, 80% squid/20% fish; conditional deep foraging';holds.push('Giant whale source table omnivore vs sperm-like prose; physiology and deep access unresolved.');}
 else if(p.profile==='S0473'){diet={F:p.n*600000,Z:p.n*1800000};basis='V119b CEN-0247 high inherited planning ration; not measured';holds.push('Leviathan activity/hibernation, century gathering, food and space unverified.');}
 else if(p.profile==='S0475'){h=coldSea;diet.F=p.n*37.3*365;basis='V119l cold narwhal analogue, conditional cold foraging not census relocation';holds.push('Warm census anchor vs cold source context; no verified route.');}
 else if(p.profile==='S0395'){diet.F=p.n*n.seaLion.annualFoodKg/n.seaLion.n;basis='V119n fantasy sea lion prior fish-only proxy, not support seal';}
 else if(p.profile==='S0436'){h=deep;generic();holds.push('Kraken lair/humanoid breeding dependencies and very deep cavern footprint unresolved.');}
 else if(p.profile==='C0036'){h=cold;generic();holds.push('Cold freshwater source p118; footprint unallocated.');}
 else if(p.profile==='S0435'){generic();holds.push('Any deep waters, oceanic prose; inherited freshwater candidate cannot provide marine squid credit.');h=unknown;}
 else if(p.profile==='C0103'){diet.U=null;basis='V119b fish proxy unsuitable for real-world beaver analogue; retain unresolved diet, do not substitute terrestrial food';holds.push('Beaver diet and shore forage access unresolved.');}
 else generic();
 if(h===unknown||h===conflict||h===cold)holds.push('No compatible physical aquatic route established; no harvest supplied.');
 return {id:p.id,n:p.n,profile:p.profile,taxon:p.taxon,role:p.role,unit:p.unit,h,diet,basis,range,region:p.region,site:p.site,stock_class:p.stock_class,source:p.source,holds,diet_subgroups};
}
const configs=[
 {id:'reference'}, {id:'whales_two_oceans_distinct',alt:true}, {id:'giant_100ft',giant_length:100},
 {id:'giant_400ft',giant_length:400}, {id:'higher_seal_survival',seal_index:1}, {id:'low_seal_survival',seal_index:2},
 {id:'recruitment_shock',shock:.5,competition:.5}, {id:'restricted_oxygen',oxygen:.25,deep_factor:.25},
 {id:'optimistic_double_area',area:2,productivity:2,competition:.15,oxygen:1,deep_factor:1},
 {id:'orca_fish_only',mammal_share:0}, {id:'double_area_only',area:2}, {id:'high_access',access_factor:2}
].map(c=>({area:1,productivity:1,competition:.35,oxygen:1,deep_factor:.5,shock:0,migration:.05,fish_density_kg_m3:.0001,squid_density_kg_m3:.00002,fish_edible:.65,squid_edible:.85,giant_length:150,mammal_share:.1,seal_index:0,access_factor:1,...c}));
const unresolvedParts=w.parts.filter(p=>p.obligations||p.path.endsWith('v119w_scoped_requirements.json')||p.routes);for(const p of unresolvedParts)assert.equal(sha(p.path),p.sha256);
const aquaticProfiles=new Set(pools.filter(isAquatic).map(p=>p.profile).filter(Boolean));
const inheritedUnresolved=unresolvedParts.filter(p=>p.obligations).flatMap(p=>read(p.path).obligations.filter(o=>(o.refs||[]).some(ref=>aquaticProfiles.has(ref)||[...aquaticProfiles].some(id=>String(ref).startsWith(id+':')||String(ref).startsWith(id+'/')))).map(o=>({...o,indexed_from:p.path})));
const scoped=read(rec+'v119w_scoped_requirements.json').requirements.filter(o=>aquaticProfiles.has(o.profile));
const dependencyRoutes=unresolvedParts.filter(p=>p.routes).flatMap(p=>read(p.path).routes.filter(r=>aquaticProfiles.has(r.profile)));
const deferredContexts=coverage.source_gap_routes.filter(r=>gapProfiles.has(r.profile_id)&&!aquaticProfiles.has(r.profile_id));
const scopeO=read('data/scoped_requirements_v119o.json').resource_mapping.filter(o=>aquaticProfiles.has(o.profile));
const result=[];
for(const c of configs){
 const consumers=[...(c.alt?alt:byId).values()].filter(isAquatic).map(p=>demand(p,c)).sort((a,b)=>a.id.localeCompare(b.id));
 const counts={};for(const p of consumers)counts[p.stock_class]=(counts[p.stock_class]||0)+p.n;
 const mammal=sum(consumers.map(p=>p.diet.M||0)), sr=n.seal.scenarios[c.seal_index];
 let seal=null;
 if(mammal&&sr.edibleKgPerAdultUnit>0){
  const adults=mammal/sr.edibleKgPerAdultUnit,m=sr.representativeMassKg, stock=sr.stocksPerAdult, pre=sr.prePredationPerAdult, mass=sum(stock.map((s,i)=>s*m[i]))*adults;
  const annualPre=sum(pre.map((s,i)=>s*m[i]))*adults;
  const nat=(stock[0]*(1-sr.juvenile)*m[0]+stock[1]*(1-sr.juvenile)*m[1]+stock[2]*(1-sr.juvenile)*m[2]+stock[3]*(1-sr.juvenile)*m[3]+stock[4]*(1-sr.adult)*m[4])*adults;
  seal={id:'SUPPORT:marine_shelf:harbour_seal_analogue',h:shelf,n:sum(stock)*adults,adults,mass,natural_loss:nat,gross_renewal:nat+annualPre-mass,harvest_live:mammal/.65,fish:sum(stock)*adults*3.6*365,age_stocks:stock.map((s,i)=>({stage:i<4?'age_'+i:'adult',n:s*adults,mass_kg:m[i]})),source_scenario:c.seal_index};
  assert(Math.abs((seal.gross_renewal-seal.natural_loss)-seal.harvest_live)<1e-5);
 }
 const holds=consumers.flatMap(p=>p.holds.map((note,i)=>({id:p.id+':hold:'+i,note,obligation_id:p.id})));
 holds.push({id:'cold-freshwater-footprint',note:'No cold freshwater area or usable volume assigned; V119s requirement.'},{id:'marine-reserve',note:'Unassigned marine reserve not productive or credited.'},{id:'geography',note:'Pooled candidate compartments optimistic; physical adjacency, salinity, migrations, bathymetry and settlement access unverified.'},{id:'whale-alternatives',note:'V119w alternative not summed; other whales unresolved in distinct-context case.'},{id:'prey-overlap',note:'No mandatory fish, squid, shark, whale or other identities credited as support; ordinary support stocks untyped, species-specific replacement unresolved.'},{id:'S0392',note:'Temperate saltwater table vs subtropical capital; all existing pools and eggs retained without access.'});
 for(const [i,o] of inheritedUnresolved.entries())holds.push({id:'V119w:'+o.id+':'+i,note:o.reason||o.status,obligation_id:o.id});
 if(mammal&&!seal)holds.push({id:'seal_no_stationary_population',note:'Inherited low-survival scenario cannot replace itself before predation; no finite seal capacity established.'});
 const hs=habitats(c), run=runAquatic({id:c.id,habitats:hs,consumers,seal,parameters:c,holds,sources,censusRef:c.alt?alternativeFile:rec+'v119w_mandatory_census.json'});
 const ledger=run.ledger;
 // Summary of finite required/fulfilled/unmet by compartment/resource and year, excluding unknown from arithmetic.
 const buckets={};
 for(const y of ledger.periods)for(const d of y.demands){const k=[Math.floor(y.ordinal/4)+1,d.habitat_id,d.resource_id].join('|'),b=buckets[k]??={required:0,satisfied:0,unmet:0,unknown_rows:0,worst_fraction:1};if(d.required===null)b.unknown_rows++;else{b.required+=d.required;b.satisfied+=d.satisfied;b.unmet+=d.unmet;if(d.required>0)b.worst_fraction=Math.min(b.worst_fraction,d.satisfied/d.required);}}
 const bounds=[];
 for(const h of hs.filter(h=>h.productive)){
  // Ideal continuous renewable supply before seasonal stocks/fragmentation; conditional on assumed food partition and capture.
  const local=consumers.filter(p=>p.h===h.id);
  const req={F:sum(local.map(p=>p.diet.F||0))+(seal?.h===h.id?seal.fish:0),S:sum(local.map(p=>p.diet.S||0)),Z:sum(local.map(p=>p.diet.Z||0))};
  const z=h.plankton_kg_km2*c.productivity*h.production_depth_factor, alloc=Math.max(0,1-c.competition-.25);
  const yields={F:Math.min(z*.8*h.fish_share*.06,h.fish_recruit_cap)*alloc*c.fish_edible,S:Math.min(z*.8*(1-h.fish_share)/15,h.squid_recruit_cap)*alloc*c.squid_edible,Z:z*.2};
  const areas=Object.fromEntries(Object.keys(req).map(k=>[k,yields[k]>0?req[k]/yields[k]:req[k]>0?null:0]));
  const minArea=Object.values(areas).some(v=>v===null)?null:Math.max(...Object.values(areas));
  bounds.push({habitat:h.id,required_kg:req,optimistic_yield_kg_km2:yields,necessary_area_km2_by_food:areas,necessary_area_km2_at_fixed_partition:minArea,conditional_usable_volume_m3_at_bound:minArea===null?null:minArea*1e6*h.oxygenated_depth_m,conditional_total_volume_m3_at_bound:minArea===null?null:minArea*1e6*h.depth_m,conditional_productive_volume_m3_at_bound:minArea===null?null:minArea*1e6*h.productive_depth_m,notes:'Annual ideal production bound with no migration credit/seasonal access loss; fixed separate local production assumption, not sufficient habitat or verified volume.'});
 }
 const held_bounds=[{habitat:cold,known_fish_demand_kg:sum(consumers.filter(p=>p.h===cold).map(p=>p.diet.F||0)),comparison_yield_kg_km2:bounds.find(b=>b.habitat===fresh).optimistic_yield_kg_km2.F,comparison_basis:'Temperate freshwater proxy only; cold yield uncalibrated, no area allocated'},{habitat:conflict,known_fish_demand_kg:sum(consumers.filter(p=>p.h===conflict).map(p=>p.diet.F||0)),comparison_yield_kg_km2:bounds.find(b=>b.habitat===shelf).optimistic_yield_kg_km2.F,comparison_basis:'Warm shelf proxy only; S0392 placement excluded by current conflict'}].map(b=>({...b,illustrative_area_km2:b.comparison_yield_kg_km2>0?b.known_fish_demand_kg/b.comparison_yield_kg_km2:null,allocated_area_km2:null,required_depth_m:null,required_volume_m3:null}));
 const out=rec+'v119y_ledger_'+c.id+'.json.gz';const gz=gzipSync(Buffer.from(JSON.stringify(ledger)));output(out,gz);
 result.push({id:c.id,parameters:c,ledger:out,sha256:sha(out),scope_counts:counts,pools:consumers.length,mandatory_diets:consumers.map(({id,n,profile,taxon,role,unit,h,diet,basis,range,region,site,stock_class,source,holds,diet_subgroups})=>({id,n,profile,taxon,role,unit,h,diet,basis,range,region,site,stock_class,source,holds,diet_subgroups})),habitats:hs,seal,seal_stationary_failed:!!mammal&&!seal,diagnostics:run.diagnostics,by_year_habitat_resource:buckets,production_bounds:bounds,held_bounds,validation:run.validation,conditional_pass:run.validation.all_finite_demands_met&&holds.length===0});
 console.log(c.id,counts.living_individual,'living scoped; year 1 finite kg',Math.round(sum(Object.entries(buckets).filter(([k])=>k.startsWith('1|')).map(([,v])=>v.required))), 'unmet',Math.round(sum(Object.entries(buckets).filter(([k])=>k.startsWith('1|')).map(([,v])=>v.unmet))), 'pass',result.at(-1).conditional_pass);
}
// Avoid repeating the unchanged diet register; full per-scenario populations/demands are in GE ledgers.
const baseline=result[0].mandatory_diets, altDiet=result[1].mandatory_diets;
for(const r of result)delete r.mandatory_diets;
const manifest={version:'V119y',scope:'Prompt 10 only; conditional marine/freshwater screens, not physical feasibility; all scenarios exclusive',policy:'Permanent Option A; V119w immutable; no overlap credits',source_sha256:w.source_sha256,sources,inputs:['data/scoped_requirements_v119o.json',...poolParts.map(p=>p.path),...unresolvedParts.map(p=>p.path),groupPart.path,altGroupPath,rec+'v119w_alternative_whales_two_oceans_distinct.json',alternativeFile,...['v119w_mandatory_census','v119l_marine_spatial','v119n_marine_animals','v119b_reference_food_detail','v119s_aquatic_ledger','v119s_habitat_coverage','v119x_gibberling_ecology'].map(f=>rec+f+'.json')].map(path=>({path,sha256:sha(path)})),inherited_area_km2:area,reference_diet_register:baseline,whale_alternative_diet_changes:{remove_ids:baseline.filter(p=>!altDiet.some(a=>a.id===p.id)).map(p=>p.id),upserts:altDiet.filter(p=>!baseline.some(a=>a.id===p.id))},other_census_alternatives:w.scenarios.map(s=>s.id),inherited_unresolved_index:inheritedUnresolved,inherited_scoped_requirements:scoped,active_v119o_resource_corrections:scopeO,inherited_support_routes:dependencyRoutes,deferred_non_aquatic_context_candidates:deferredContexts,scenario_results:result,physical_placement_verified:false,resource_credit_authorized:false,area_credit_authorized:false,global_census_changed:false,prior_forest_diagnosis_ref:rec+'v119x_gibberling_ecology.json',prior_forest_diagnosis_preserved:true};
output(rec+'v119y_aquatic_ecology.json',JSON.stringify(manifest,null,2)+'\n');
