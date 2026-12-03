export function compile(raw,sources){
 const C=JSON.parse(raw[0]),B=JSON.parse(raw[1]);let checks=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};ok(C.version==="V119c"&&B.version==="V119b","baselines");
 const MI=2.589988110336,ids=["CEN-0016","CEN-0168"];const config=[{name:"productive",densities:[12,15,18,21],biomassCap:4500,otherConsumerShare:.5,selectDensity:18},{name:"reference",densities:[6,9,12,15,18],biomassCap:3000,otherConsumerShare:.5,selectDensity:12},{name:"conservative",densities:[3,4.5,6],biomassCap:1000,otherConsumerShare:.25,selectDensity:3}];
 function evaluate(c,b,p,density,allowShare){
  const factor=density/c.prey_density_per_km2,stage=c.stage_balance_per_km2,policy=c.policy;
  const biomass=c.standing_biomass_kg_km2*factor,forage=c.annual_forage_demand_dry_kg_km2*factor;
  const totalEdible=c.annual_live_surplus_kg_km2*factor*policy.edibleFraction;
  const wemicYield=totalEdible*policy.wemicShare,otherYield=totalEdible*(1-policy.wemicShare);
  const wAreaKm=c.wemic_food_kg_year/wemicYield,area=wAreaKm/MI,otherCapacity=wAreaKm*otherYield;
  const reservedOthers=otherCapacity*(1-p.otherConsumerShare),eligibleCapacity=allowShare?otherCapacity*p.otherConsumerShare:0;
  // Equal per-kg land saving for both consumers (same old region/yield). Stable priority orc then gnome.
  let available=eligibleCapacity,credit=0;const consumers=[];
  for(const id of ids){const row=b.top_drivers.find(x=>x.id===id);ok(row&&row.region==="temperate_land"&&row.annual.wild>=0,"consumer "+id);const oldKg=row.annual.wild,oldYield=B.yields_kg_km2_year.temperate_land.wild[config.indexOf(p)],take=Math.min(oldKg,available);available-=take;const saved=take/oldYield/MI;credit+=saved;consumers.push({id,name:row.name,wild_demand_kg:oldKg,shared_kg:take,unshared_kg:oldKg-take,prior_wild_area_sq_mi:oldKg/oldYield/MI,area_saved_sq_mi:saved,managed_demand_unchanged_kg:row.annual.managed,site_verified:false});}
  const shared=consumers.reduce((s,x)=>s+x.shared_kg,0);ok(shared<=eligibleCapacity+1e-6,"capacity");ok(shared+reservedOthers<=otherCapacity+1e-6,"no double allocation");ok(Math.abs((c.wemic_food_kg_year+otherCapacity)-wAreaKm*totalEdible)<1e-5,"mass");ok(consumers.every(x=>x.unshared_kg>=-1e-8),"nonnegative residual");
  const land=c.land_sq_mi-c.wemic_area_sq_mi+area-credit,total=land+c.marine_sq_mi+c.freshwater_sq_mi;ok(Math.abs(total-(c.total_sq_mi-c.wemic_area_sq_mi+area-credit))<1e-5,"area reconciliation");
  const pass=biomass<=p.biomassCap+1e-8&&forage<=c.assumed_forage_yield_dry_kg_km2+1e-8;
  // Annual fixed-density stress: one half-recruitment year, curtail all juvenile harvest.
  const young=stage.young*factor,recruits=stage.recruits*factor,youngNoHarvest=recruits*.5,shortfall=Math.max(0,young-youngNoHarvest);
  const lostEdible=stage.surplusY*factor*wAreaKm*(C.prey_assumptions.reduce((s,x)=>s+x.share*x.youngKg,0))*policy.edibleFraction;
  const wemicLost=lostEdible*policy.wemicShare,sharedLost=otherCapacity>0?lostEdible*(1-policy.wemicShare)*shared/otherCapacity:0;
  ok(wemicLost<=c.wemic_food_kg_year+1e-6,"stress demand cap");
  return {name:p.name,density,allowShare,pass_biomass_forage_screen:pass,biomass_kg_km2:biomass,assumed_biomass_cap_kg_km2:p.biomassCap,forage_kg_km2:forage,assumed_forage_cap_kg_km2:c.assumed_forage_yield_dry_kg_km2,wemic_yield_edible_kg_km2:wemicYield,total_edible_yield_kg_km2:totalEdible,all_consumers_lion_equiv_per_100km2:totalEdible*100/(5.8*365),lion_study_warning:totalEdible*100/(5.8*365)>6.7,wemic_area_sq_mi:area,standing_prey_count:density*wAreaKm,other_capacity_kg:otherCapacity,protected_other_capacity_kg:reservedOthers,shared_kg:shared,unassigned_other_capacity_kg:otherCapacity-shared-reservedOthers,consumers,credit_sq_mi:credit,stress:{half_recruitment_young_shortfall_per_km2_even_without_juvenile_harvest:shortfall,young_shortfall_total:shortfall*wAreaKm,lost_juvenile_edible_kg:lostEdible,wemic_lost_kg:wemicLost,shared_lost_kg:sharedLost,minimum_wemic_food_reserve_days:wemicLost/c.wemic_food_kg_year*365,adult_target_still_maintained_this_year:true,next_year_recovery_verified:false},land_sq_mi:land,marine_sq_mi:c.marine_sq_mi,freshwater_sq_mi:c.freshwater_sq_mi,total_sq_mi:total,radius_mi:Math.sqrt(total/(4*Math.PI)),change_vs_v119c_pct:100*(total/c.total_sq_mi-1)};
 }
 let scenarios=[],sensitivity=[];for(let i=0;i<3;i++){let c=C.scenarios[i],b=B.scenarios[i],p=config[i];ok(c.name===p.name&&b.name===p.name,"matching scenarios");let cases=p.densities.flatMap(d=>[false,true].map(a=>evaluate(c,b,p,d,a)));sensitivity.push(...cases);let selected=cases.find(x=>x.density===p.selectDensity&&x.allowShare);ok(selected&&selected.pass_biomass_forage_screen,"selected screen");let baseline=cases.find(x=>x.density===c.prey_density_per_km2&&!x.allowShare);ok(Math.abs(baseline.total_sq_mi-c.total_sq_mi)<1e-5,"reproduce V119c");scenarios.push(selected);}
 ok(scenarios[0].total_sq_mi<scenarios[1].total_sq_mi&&scenarios[1].total_sq_mi<scenarios[2].total_sq_mi,"order");
 return {version:"V119d",scope:"Conditional higher-density grassland and explicit shared allocation of previously reserved competing removals, only two named food consumers. Selected densities are design scenarios, not fitted or mathematically minimal. Biomass caps are conservative fractions of observed whole savanna herbivore biomass, transferred provisionally to temperate buffalo-antelope; not measured local K. Keep V119c demographic rates unchanged; increased density does not establish unchanged recruitment. Shared supply assumes safe hunting/trade/import logistics and edible mass equivalence, not verified cohabitation. Protect unallocated competing predator share. No credit against other consumers or V109 geographical overlap. Previous forage budget only annual, no seasonal water or vegetation competition. Stress stops all juvenile harvest; even then recruitment may fall below target; reserve days only covers immediate lost wemic juvenile harvest and no next-year recovery. Productive and reference scenario total lion-equivalent prey flows may exceed specific savanna benchmark, flagged. No proven global feasibility, no independent prey census.",sources,config,scenarios,sensitivity,summary:{profiles:693,claims:271,tests:checks,physical_placement_verified:0,global_census:null,prime_area:null}};
}
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const sources=[
  {
    "id": "kruger",
    "url": "https://onlinelibrary.wiley.com/doi/full/10.1002/ece3.5270",
    "note": "Kruger mean total herbivore biomass circa 6080 kg/km², whole assemblage, not temperate buffalo-antelope or renewable yield. Supports screening a 3000 kg/km² preferred-prey target as plausible in unusually productive habitat, not verified."
  },
  {
    "id": "serengeti",
    "url": "https://www.cambridge.org/core/books/hunting-wildlife-in-the-tropics-and-subtropics/backdrop/29C0F2BDE4047697F04DA4F5758C1F51",
    "note": "Serengeti unit historical ungulate biomass 4222 kg/km²; biome analogue only."
  },
  {
    "id": "grazing",
    "url": "https://esajournals.onlinelibrary.wiley.com/doi/10.1002/ecs2.4025",
    "note": "Bison and elk grazed 44–53% ANPP growing season and 25–38% in winter in sampled productive riparian grassland; not landscape-wide target."
  },
  {
    "id": "primary",
    "url": "https://esajournals.onlinelibrary.wiley.com/doi/10.2307/1942578",
    "note": "Serengeti mean annual primary production 357 g/m²; spatial and seasonal variation. Cannot transfer directly to temperate plains."
  },
  {
    "id": "lion",
    "url": "https://journals.co.za/doi/10.10520/EJC117162",
    "note": "Specific savanna MSY estimate 6.7 lion feeding units/100 km² with no other carnivores. Use as external warning benchmark, not universal cap."
  },
  {
    "id": "orc",
    "source": "MM 1994 p281 (PDF p284), fresh extracted prose",
    "note": "Mammalian carnivores; hunting and raiding; any land. Trade/import of carcasses is a scenario, not a stated orc food system."
  },
  {
    "id": "gnome",
    "source": "MM 1994 pp159–161 (PDF pp162–164), fresh extracted prose/table",
    "note": "Tinker gnomes omnivore, mountains; diet fraction unspecified. Imported meat from adjacent grassland conditional."
  },
  {
    "id": "herd",
    "source": "MM 1994 p243 (PDF p246), fresh extracted prose",
    "note": "Herd animals consume vegetation, are prey to carnivores and can be domesticated by humans. No proof wemic husbandry."
  },
  {
    "id": "worm",
    "source": "MM 1994 p364 (PDF p367), fresh extracted prose",
    "note": "Thunderherders are desert purple-worm variety, feed on small creatures in sand. Existing 100-count herd refers to worms, not herbivorous prey. Keep separate desert demand."
  }
];
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const p=["research/reconciliation/v119c_wemic_prey.json","research/reconciliation/v119b_world_food_summary.json"];console.log(JSON.stringify(compile(p.map(f=>fs.readFileSync(f,'utf8')),sources),null,2));}
