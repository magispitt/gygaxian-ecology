import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../research/reconciliation/'+p,import.meta.url),'utf8'));
const a=["v103_optimization_policy.json","v103_subset_optimizer.json","v102_region_resource_scenarios.json","v104_stock_coverage.json"].map(read);
function solve(a,p){
 const [oldPolicy,old,oldGeo,stock]=a,t=oldPolicy.assumptions.temperate,rr=oldPolicy.assumptions.resource;
 function feasible(supply,demand,retention,cap){
 const run=x=>{let s=x,min=Infinity;for(let q=0;q<4;q++){let y=s+supply[q]-demand[q];min=Math.min(min,y);s=Math.min(cap,y*retention)}return {min,end:s}};
 if(run(cap).min < -1e-8)return false;let lo=0,hi=cap;for(let k=0;k<80;k++){let m=(lo+hi)/2;if(run(m).min>=-1e-9)hi=m;else lo=m;}return run(hi).end+1e-7>=hi;
 }
 const land=old.land.map(x=>{const prey=old.seasonal.find(z=>z.id===x.prey_id),A=Math.max(10000,6500+x.farm_area,800+x.farm_area+prey.witness_area),feed=A-800-x.farm_area;
 return {id:x.id,lower:x.abstract_lower,prior_upper:x.strip_witness_area,improved_upper:A,gap:A-x.abstract_lower,saved:x.strip_witness_area-A,feeding_area:feed,outer_box:[0,0,100,A/100],farm_box:[0,65,100,65+x.farm_area/100],excluded_rock_boxes:t.rock_rectangles.map(x=>x.box),prey_test:feasible(rr.quarter_fractions.map(f=>f*prey.yield*feed),Array(4).fill(prey.annual_demand/4),prey.retention,rr.reserve_cap_per_mi2*feed),note:"All remaining nonfarm, non-behir area counts as feeding land under new mosaic assumption. No whole-region ecology proof."}});
 const f=p.freshwater,pi=Math.PI,dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const freshwater=[true,false].map(nested=>({nested,merrow_water_half_disk_area:pi*f.merrow_radius**2/2,merrow_land_half_disk_area:pi*f.merrow_radius**2/2,nixie_disk_area:pi*f.nixie_radius**2,water_union_area:pi*f.merrow_radius**2/2+(nested?0:pi*f.nixie_radius**2),nixie_center:nested?f.nested_nixie_center:f.separate_nixie_center,merrow_center:f.shore_center,merrow_lair:f.merrow_lair,merrow_lair_depth_ft:f.merrow_lair_depth_ft,weed_eel:{point:f.weed_eel_point,depth_ft:f.weed_eel_depth_ft,central_cave_cu_ft:f.weed_central_cave_ft.reduce((a,b)=>a*b,1)},geometry_valid:nested?f.nested_nixie_center[0]>=f.nixie_radius&&dist(f.nested_nixie_center,f.shore_center)+f.nixie_radius<=f.merrow_radius:dist(f.separate_nixie_center,f.shore_center)>=f.merrow_radius+f.nixie_radius,compatibility_established:false}));
 const m=p.marine,r=m.resource,marine=[];
 const area=b=>(b[2]-b[0])*(b[3]-b[1]),inter=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
 const adj=(a,b)=>((a[2]===b[0]||b[2]===a[0])&&Math.min(a[3],b[3])>Math.max(a[1],b[1]))||((a[3]===b[1]||b[3]===a[1])&&Math.min(a[2],b[2])>Math.max(a[0],b[0]));
 for(const w of m.widths)for(const pop of r.sahuagin_populations)for(const whales of r.attendant_pools)for(const y of r.yields){
 const giant=whales.giant*r.assumed_giant_kg_per_year,plankton=whales.common*r.assumed_common_kg_per_year*r.assumed_plankton_fraction_common,otherPred=(whales.common*r.assumed_common_kg_per_year*(1-r.assumed_plankton_fraction_common)+whales.extra*r.assumed_extra_kg_per_year);
 const whalePred=giant+otherPred,sahuagin=pop*r.assumed_edible_kg_per_sahuagin_year;
 // Active half-year resource budget: one half-year's demand and one half-year's production cancel; normal whales split between two basins. Sahuagin continuous supply.
 const resources={warm1:{predator_kg_annual_equivalent:sahuagin+whalePred/2,plankton_kg_annual_equivalent:plankton/2},warm2:{predator_kg_annual_equivalent:whalePred/2,plankton_kg_annual_equivalent:plankton/2},arctic:{predator_kg_annual_equivalent:whalePred,plankton_kg_annual_equivalent:plankton}};
 const demands=Object.fromEntries(Object.entries(resources).map(([k,v])=>[k,{pred_area:v.predator_kg_annual_equivalent/y,plankton_area:v.plankton_kg_annual_equivalent/y}]));
 const aw1=Math.max(w*m.offshore_reference_mi,demands.warm1.pred_area+demands.warm1.plankton_area+m.dragon_turtle_area,m.minimum_basin_proxy),aw2=Math.max(m.minimum_basin_proxy,w*m.channel_length_mi,demands.warm2.pred_area+demands.warm2.plankton_area),aa=Math.max(m.minimum_arctic_proxy,demands.arctic.pred_area+demands.arctic.plankton_area);
 const regions=[{id:"warm1",box:[0,0,w,aw1/w]},{id:"warm2",box:[-w-m.channel_width_mi,0,-m.channel_width_mi,aw2/w]},{id:"channel",box:[-m.channel_width_mi,0,0,m.channel_length_mi]},{id:"arctic",box:[0,aw1/w,w,(aw1+aa)/w]}];
 const bands=[];for(const key of ["warm1","warm2","arctic"]){const box=regions.find(z=>z.id===key).box;let start=box[1];for(const [id,budget] of Object.entries(demands[key])){let end=start+budget/w;bands.push({region:key,resource:id,area:budget,box:[box[0],start,box[2],end]});start=end;}if(key==="warm1")bands.push({region:key,resource:"turtle_reserved",area:m.dragon_turtle_area,box:[box[0],start,box[2],start+m.dragon_turtle_area/w]});}
 const footprint=regions.reduce((s,z)=>s+area(z.box),0);
 // Slab volume proxy: chosen shelf depth plus local 1-square-mile deep canyon. Not occupied volume or bathymetry model.
 const vftmi2=aw1*m.depth_ft.warm_shelf+m.canyon_area_sq_mi*(m.depth_ft.capital_canyon-m.depth_ft.warm_shelf)+aw2*m.depth_ft.warm_shelf+aa*m.depth_ft.arctic+m.channel_width_mi*m.channel_length_mi*m.depth_ft.channel;
 const fits=bands.every(z=>{const reg=regions.find(v=>v.id===z.region);return Math.abs(inter(z.box,reg.box)-z.area)<1e-5})&&bands.every((z,j)=>bands.slice(j+1).every(v=>inter(z.box,v.box)<1e-7));
 marine.push({id:`W${w}-N${pop}-${whales.id}-Y${y}`,width:w,sahuagin:pop,whale_case:whales.id,assumed_yield:y,resources,demands,regions,bands,footprint,slab_proxy_volume_cu_mi:vftmi2/5280,capital_point:[w/2,30],capital_depth_ft:m.depth_ft.capital_canyon,geometry_valid:fits&&regions.every((z,j)=>regions.slice(j+1).every(v=>inter(z.box,v.box)<1e-7))&&adj(regions[0].box,regions[2].box)&&adj(regions[1].box,regions[2].box)&&adj(regions[0].box,regions[3].box),unmodeled:["leviathan consumption","shark food","other fish and predators","food chain conversion","migration travel requirements","marine ecology and site capacity"]});
 }
 const memberships=[
 {id:"whale_attendants",a:320,b:200,intersection_range:[0,200],union_range:[320,520],other_fixed_stock:42,conditional_total_range:[362,562],note:"40 giant and two leviathan fixed distinct; no allocation proof of exact overlap."},
 {id:"worg_guard_and_unmounted",a:40,b:30,intersection_range:[0,30],union_range:[40,70],note:"Overlap conditional on timing/location; mounted worg count separate unknown."},
 {id:"ordinary_trolls_and_guard",a:12,b:3,intersection_range:[0,3],union_range:[12,15],note:"Ordinary troll servants and gnoll guard slots, same population only if compatible travel/time; simultaneous disjoint sites require 15."},
 {id:"dolphin_school_and_elf_association",a:20,b:20,intersection_range:[0,20],union_range:[20,40],note:"A school may satisfy sea-elf association under compatible context; neighboring community count is not another 20 each."}
 ];
 const checks={land_count:land.length===144,land_improvement:land.every(x=>x.saved>=-1e-6&&x.gap>=-1e-6),land_resource:land.every(x=>x.prey_test),farm_inside:land.every(x=>x.farm_box[3]<=x.outer_box[3]+1e-8),freshwater_geometry:freshwater.every(x=>x.geometry_valid),freshwater_nonadditive:freshwater[0].water_union_area<freshwater[1].water_union_area,weed_central_cave:freshwater.every(x=>x.weed_eel.central_cave_cu_ft===12000),marine_count:marine.length===36,marine_geometry:marine.every(x=>x.geometry_valid),coast_distance:marine.every(x=>x.capital_point[1]<=x.regions[0].box[3]),separate_pools:marine.every(x=>x.bands.every(z=>z.area>=0)),volume_positive:marine.every(x=>x.slab_proxy_volume_cu_mi>0),membership_bounds:memberships.every(x=>x.union_range[0]===Math.max(x.a,x.b)&&x.union_range[1]===x.a+x.b),no_global:stock.global_census===null&&old.prime_area===null};
 if(Object.values(checks).some(x=>!x))throw Error(JSON.stringify(checks));
 return {version:"V104",scope:p.scope,land,freshwater,marine,memberships,checks,global_census:null,prime_area:null};
}
const d=solve(a,read('v104_multihabitat_policy.json'));if(JSON.stringify(d)!==JSON.stringify(read('v104_multihabitat_optimizer.json')))throw Error('V104 mismatch');console.log(JSON.stringify(d.checks,null,2));
