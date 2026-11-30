import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../research/reconciliation/'+p,import.meta.url),'utf8'));
const a=["v104_multihabitat_optimizer.json","v104_multihabitat_policy.json","v105_population_certificates.json","v105_context_assignment.json"].map(read);
function build(a,p){
const [m,mp,c,h]=a;
const land=m.land.filter(x=>p.geometry_policy.land_prey_yields.some(y=>x.id===`Y${y}-C0-R0.95-N59400-F10000`));
const marine=m.marine.filter(x=>x.width===25&&x.sahuagin===10320&&p.geometry_policy.marine_yields.includes(x.assumed_yield));
const area=b=>(b[2]-b[0])*(b[3]-b[1]),overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
const scenarios=[];
for(const l of land)for(const w of marine)for(const f of m.freshwater)for(const canyon of p.geometry_policy.kraken_canyon_area_mi2)for(const depth of p.geometry_policy.assumed_depth_ft){
 const H=l.outer_box[3],shift=b=>[b[0],b[1]+H,b[2],b[3]+H];
 const rects=[{id:"land",box:l.outer_box},...w.regions.map(x=>({id:x.id,box:shift(x.box)}))];
 const warm=rects.find(x=>x.id==="warm1").box;
 const canyonBox=[warm[2],warm[1],warm[2]+canyon,warm[1]+1];rects.push({id:"kraken_depth_reservation",box:canyonBox});
 const lake={center:[100,15],radius:15,half:"east",bounds:[100,0,115,30]},nixie={center:[100+f.nixie_center[0],15+f.nixie_center[1]],radius:5};
 const lakeDisjoint=rects.every(x=>overlap(x.box,lake.bounds)<1e-8);
 const nixieBounds=[nixie.center[0]-5,nixie.center[1]-5,nixie.center[0]+5,nixie.center[1]+5];
 const freshwaterValid=lakeDisjoint&&rects.every(x=>overlap(x.box,nixieBounds)<1e-8)&&f.geometry_valid;
 const landHalfContained=H>=30&&l.outer_box[2]===100;
 const areaSum=rects.reduce((s,x)=>s+area(x.box),0)+f.water_union_area;
 scenarios.push({id:`${l.id}-${w.id}-${f.nested?"nested":"separate"}-K${canyon}-D${depth}`,land:l.improved_upper,marine:w.footprint,freshwater:f.water_union_area,extra_depth_reservation:canyon,combined_reservation_area:areaSum,rects,lake,nixie,depth_ft:depth,depth_water_column_proxy_cu_mi:canyon*depth/5280,base_marine_slab_proxy_cu_mi:w.slab_proxy_volume_cu_mi,geometry_pass:freshwaterValid&&landHalfContained&&rects.every((x,i)=>rects.slice(i+1).every(y=>overlap(x.box,y.box)<1e-8)),capacity_complete:false});
}
const captive=[];
for(const n of [100,1000,4000,5090])for(const recruit of [.01,.03,.05])for(const loss of [.01,.02,.04])for(const harvest of [0,10,50,100]){
 const recruits=Math.floor(n*recruit+1e-9),naturalLoss=Math.ceil(n*loss-1e-9),maxHarvest=Math.max(0,recruits-naturalLoss);
 captive.push({starting_stock:n,assumed_annual_recruit_fraction:recruit,assumed_annual_loss_fraction:loss,assumed_annual_removal:harvest,integer_recruits:recruits,integer_natural_losses:naturalLoss,maximum_nonnegative_balance_removals:recruits>=naturalLoss?maxHarvest:null,next_stock:n+recruits-naturalLoss-harvest,nondeclining:n+recruits-naturalLoss-harvest>=n,scope:"one hypothetical isolated captive stock; 5090 combined slots across sites is an arithmetic sensitivity only, not a connected pool"});
}
const thresholds=[10,50,100].flatMap(removal=>[.01,.03,.05].map(net=>({assumed_annual_removal:removal,assumed_net_recruit_fraction:net,continuous_minimum_stock:Math.ceil(removal/net),qualification:"continuous net recruitment; separate integer rounding can require more, no source removal rate"})));
const neogi=[];
for(const early of [3,6])for(const reclaim of [0,1])for(const spare of [0,3,6]){
 const available=reclaim+spare,missing=Math.max(0,early-available);
 neogi.push({initial_adults:8,terminal_master:1,early_survivors:early,assumed_reclaimed_hulk:reclaim,assumed_unassigned_hulks:spare,available_for_new_neogi:available,additional_hulk_slots_needed:missing,full_personal_assignment_possible:missing===0,qualification:"Survivors do not receive personal umber hulks immediately by source; this models later maturation/ownership only. Prior master's hulk existence/reusability unspecified."});
}
const checks={land_count:land.length===4,marine_count:marine.length===6,combined_count:scenarios.length===192,geometry:scenarios.every(x=>x.geometry_pass),area_sum:scenarios.every(x=>Math.abs(x.combined_reservation_area-x.land-x.marine-x.freshwater-x.extra_depth_reservation)<1e-6),depth_proxy:scenarios.every(x=>x.depth_ft>=3000&&x.depth_water_column_proxy_cu_mi>0),capacity_unresolved:scenarios.every(x=>!x.capacity_complete),captive_count:captive.length===144,captive_balance:captive.every(x=>x.next_stock===x.starting_stock+x.integer_recruits-x.integer_natural_losses-x.assumed_annual_removal),thresholds:thresholds.every(x=>x.continuous_minimum_stock*x.assumed_net_recruit_fraction+1e-8>=x.assumed_annual_removal),neogi_count:neogi.length===12,neogi_balance:neogi.every(x=>x.additional_hulk_slots_needed===Math.max(0,x.early_survivors-x.available_for_new_neogi)),no_global:c.global_census===null&&h.prime_area===null};
if(Object.values(checks).some(x=>!x))throw Error(JSON.stringify(checks));
return {version:"V105",scope:p.geometry_policy.notes,combined_scenarios:scenarios,captive_sensitivity:captive,removal_thresholds:thresholds,neogi_host_sensitivity:neogi,checks,global_census:null,prime_area:null};
}
const d=build(a,read('v105_integrated_policy.json'));if(JSON.stringify(d)!==JSON.stringify(read('v105_integrated_subsets.json')))throw Error('V105 integrated mismatch');console.log(JSON.stringify(d.checks,null,2));
