import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const paths={
  "g": "research/reconciliation/v119g_ecological_audit.json",
  "i": "research/reconciliation/v119i_predator_audit.json",
  "j": "research/reconciliation/v119j_forest_food_web.json",
  "k": "research/reconciliation/v119k_species_forest.json",
  "l": "research/reconciliation/v119l_marine_spatial.json",
  "n": "research/reconciliation/v119n_marine_animals.json",
  "o": "research/reconciliation/v119o_scope_integration.json",
  "p": "research/reconciliation/v119p_integrated_world.json",
  "f": "research/reconciliation/v119b_reference_food_detail.json",
  "e": "research/reconciliation/v119f_encounter_groups.json",
  "a": "research/reconciliation/v119f_encounter_world.json"
};
function compile({g,i,j,k,l,n,o,p,f,e,a}){
 const mi=2.589988110336,sum=x=>x.reduce((u,v)=>u+v,0),eq=(x,y)=>Math.abs(x-y)<1e-8*Math.max(1,Math.abs(y));let assertions=0;const ok=(x,m)=>{if(!x)throw Error(m);assertions++};
 const G=g.scenarios.find(x=>x.name==="reference"),O=o.area_bridge,J=j.world_scenarios.find(x=>x.name==="reference"),marine=l.marine.scenarios.find(x=>x.inputs.name==="reference"),sea=n.scenarios.find(x=>x.name==="habitat_correction_only");
 const sprite=f.find(x=>x.profile==="S0429"),spriteExtra=e.find(x=>x.profile==="S0429"),owl=f.find(x=>x.profile==="S0358"),wolf=e.find(x=>x.profile==="S0478"),thorn=e.find(x=>x.profile==="S0379"),seaLion=f.find(x=>x.profile==="S0395");
 ok(sprite.region==="cold_land"&&spriteExtra.supply_region==="cold_land"&&eq(sprite.area_sq_mi+spriteExtra.area_extra_sq_mi,i.sprite.prior_full_area_sq_mi),"sprite region and sum");
 ok(owl.region==="forest"&&wolf.supply_region==="wetland"&&thorn.supply_region==="warm_land"&&seaLion.region==="warm_land","resource regions");
 const regions={...G.regions};const moves=[];function add(id,region,delta,note){ok(region in regions||region==="marine_unassigned_reserve","region "+region);regions[region]=(regions[region]??0)+delta;moves.push({id,region,delta,note});}
 // V119h is an already agreed opaque inherited area adjustment, not recalculated here.
 add("V119h:fixed_region","temperate_land",p.bridge.find(x=>x.id==="V119h").delta,"Inherited fixed regional area adjustment only; no new demographic or location inference.");
 add("V119i:rat","temperate_land",p.bridge.find(x=>x.id==="V119i:rat").delta,"Replace prior giant-rat charge once, retain ordinary aggregate.");
 add("V119i:sprite:remove","cold_land",-i.sprite.prior_full_area_sq_mi,"Original cold-land base and encounter charge both verified in V119b/f ledger.");
 add("V119i:sprite:add","forest",i.sprite.new_area_sq_mi,"Inherited geometric woodland proxy.");
 add("V119j:forest","forest",J.forest_area_sq_mi-i.gibberling.areas_sq_mi["40"],"Seasonality replacement.");
 add("V119j:warm_forest","warm_land",J.warm_forest_area_sq_mi-i.mold_man.areas_at_40_sq_mi.prior,"Seasonality replacement.");
 add("V119k:forest","forest",k.forest.area_sq_mi-J.forest_area_sq_mi,"Species-level replacement.");
 add("V119o:sea_lion_land","warm_land",O.sea_lion_land_delta_sq_mi,"Move fantasy marine predator out of terrestrial food charge.");
 add("V119o:wolf","wetland",O.wolf_delta_sq_mi,"Inherited food proxy region; not verified wolf habitat.");
 add("V119l_o:replace_ocean","ocean",sea.warmKm2/mi-regions.ocean,"Warm marine production reservation.");
 add("V119l_o:replace_cold","cold_ocean",marine.cold_area_km2/mi-regions.cold_ocean,"Cold marine production reservation.");
 add("V119l_o:legacy","marine_unassigned_reserve",marine.retained_legacy_area_sq_mi,"Unassigned marine capacity reserve, retained without habitat label inference.");
 ok(Object.values(regions).every(v=>v>=0),"nonnegative base");
 ok(eq(sum(Object.values(regions)),O.corrected_conditional_area_sq_mi),"regional sum O");
 const rank=p.modelAxes.rank.find(x=>x.id==="explicit_elf_ranks").area_delta,balanced=p.modelAxes.rank.find(x=>x.id==="balanced_maximum_camps"),dwarf=G.details.filter(x=>["S0121","S0122"].includes(x.id));ok(dwarf.length===2,"dwarf detail");
 const scoped={...regions,forest:regions.forest+rank};const full={...regions};full.forest+=balanced.entries[0].increment_area_sq_mi+p.modelAxes.owlbear.find(x=>x.id==="seasonal_candidate").delta;full.warm_land+=p.modelAxes.thorny.find(x=>x.id==="whole_pack_candidate").delta;for(const d of dwarf)for(const cost of d.costs)full[cost.supply_region]+=cost.area_sq_mi/d.n*90;
 const medium=id=>id==="freshwater"?"freshwater":["ocean","cold_ocean","marine_unassigned_reserve"].includes(id)?"marine":"land";
 function scenario(name,r,target){const totals=Object.entries(r).reduce((v,[id,n])=>{v[medium(id)]+=n;return v},{land:0,marine:0,freshwater:0});const total=sum(Object.values(totals));ok(eq(total,target.area_sq_mi)&&eq(totals.land,target.land_sq_mi)&&eq(totals.marine,target.marine_sq_mi)&&eq(totals.freshwater,target.freshwater_sq_mi),"surface "+name);
 return{name,regions:r,totals,area_sq_mi:total,radius_mi:Math.sqrt(total/(4*Math.PI)),region_status:"Accounting parcels only; do not interpret as geographic sites, habitat feasibility or population placement."}}
 const scenarios=[scenario("V119o",regions,p.scenarios[0]),scenario("V119p_explicit_elf_ranks",scoped,p.scenarios[1]),scenario("V119p_balanced_camps",full,p.scenarios[2])];
 const oldSites=a.sites.map(x=>({id:x.id,region:x.region,layer:x.layer,prior_status:x.status,current_status:"historical anchor retained; new site coordinates unverified"}));
 const actual=scenarios[1];const componentNotes={forest:{gibberling_resource_sq_mi:k.forest.area_sq_mi,other_forest_sq_mi:actual.regions.forest-k.forest.area_sq_mi,status:"Independent reservations, no sharing credit; actual spatial food tests unsuccessful."},warm_land:{mold_resource_sq_mi:J.warm_forest_area_sq_mi,other_warm_land_sq_mi:actual.regions.warm_land-J.warm_forest_area_sq_mi,status:"Separate resource allocations; habitat labels insufficient for exact co-location."}};
 ok(componentNotes.forest.other_forest_sq_mi>=0&&componentNotes.warm_land.other_warm_land_sq_mi>=0,"residual region");
 return{version:"V119p.1",scope:"Regional accounting bridge from historical V119g budgets to V119p scenarios. No new human demographic refinement or site design, no actual atlas or physical placement. Inherited opaque V119h area adjustment assigned to its historical budget category only. No overlapping resource credits. Historic coordinates not reused as if they fit new geography.",moves,scenarios,componentNotes,historical_anchor_register:oldSites,anchor_count:oldSites.length,assertions_passed:assertions,validation:{connector_execution:true,standalone_node_execution:false,physical_placement_verified:0,global_census:null},holds:["Historical cold/warm and generic resource labels not habitat proof.","Wetland wolf allocation is inherited supply cost, not ecological habitat confirmation.","Marine unassigned capacity reserve must be allocated before any physical atlas.","Separate depth, ventilation, water, seasonal and resource access constraints remain." ]};
}
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const output=compile(Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,read(p)])));
assert.deepEqual(output,read('research/reconciliation/v119p_regional_bridge.json'));
console.log(JSON.stringify({assertions:output.assertions_passed,scenarios:output.scenarios},null,2));
