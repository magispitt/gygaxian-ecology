export function compile(input,sources){
 const B=JSON.parse(input[0]),C=JSON.parse(input[1]),R=JSON.parse(input[2]),csv=input[3];let checks=0;const ok=(b,m)=>{if(!b)throw Error(m);checks++};
 ok(B.version==="V119b","baseline");ok(R.length===693&&C.length===271,"coverage");
 const claim=id=>C.find(c=>c.id===id);ok(claim("CEN-0025").n===52&&claim("CEN-0026").n===1560&&claim("CEN-0027").n===12480,"source scope");
 const prides=8*30,adultM=prides*16,adultF=prides*24,cubs=prides*12,n=adultM+adultF+cubs;ok(n===12480,"demography");ok(["C0100","C0101"].every(id=>csv.split("\n").some(l=>l.startsWith(id+",")&&l.includes("Tropical and temperate plains"))),"prey source habitat");
 const prey=[{profile:"C0100",name:"buffalo",share:.5,adultKg:400,youngKg:140},{profile:"C0101",name:"antelope",share:.5,adultKg:80,youngKg:30}];ok(prey.reduce((a,b)=>a+b.share,0)===1,"prey mix");
 const policies=[
 {name:"productive",density:12,youngFraction:.18,adultSurvival:.95,youngMaturationSurvival:.85,femaleFraction:.5,recruitsPerFemale:.60,wemicShare:.75,edibleFraction:.75,cubRation:.4,forageFractionBodyMassPerDay:.02},
 {name:"reference",density:6,youngFraction:.16,adultSurvival:.92,youngMaturationSurvival:.80,femaleFraction:.5,recruitsPerFemale:.45,wemicShare:.60,edibleFraction:.65,cubRation:.5,forageFractionBodyMassPerDay:.02},
 {name:"conservative",density:3,youngFraction:.16,adultSurvival:.92,youngMaturationSurvival:.75,femaleFraction:.5,recruitsPerFemale:.43,wemicShare:.40,edibleFraction:.55,cubRation:.7,forageFractionBodyMassPerDay:.025}];
 const mi2km=2.589988110336;
 function evaluate(p,b,i){
  const adult=p.density*(1-p.youngFraction),young=p.density*p.youngFraction;
  // Pre-offtake census to next pre-offtake census, excluding focal/competing kills from baseline survival.
  const mature=p.adultSurvival*adult+p.youngMaturationSurvival*young,recruits=p.recruitsPerFemale*p.femaleFraction*adult;
  const surplusA=mature-adult,surplusY=recruits-young;ok(surplusA>=0&&surplusY>=0,p.name+" nonnegative surplus");
  const adultMass=prey.reduce((a,v)=>a+v.share*v.adultKg,0),youngMass=prey.reduce((a,v)=>a+v.share*v.youngKg,0);
  const biomass=adult*adultMass+young*youngMass,liveSurplus=surplusA*adultMass+surplusY*youngMass,available=liveSurplus*p.wemicShare*p.edibleFraction;
  ok(available>0,"positive yield");const wemicDemand=(adultM+adultF+cubs*p.cubRation)*b.policy.wemic*365;
  const areaKm=wemicDemand/available,areaMi=areaKm/mi2km;
  const pools=prey.map(s=>({profile:s.profile,name:s.name,adult_stock:adult*areaKm*s.share,young_stock:young*areaKm*s.share,annual_adult_offtake:surplusA*areaKm*s.share*p.wemicShare,annual_young_offtake:surplusY*areaKm*s.share*p.wemicShare,other_adult_removals:surplusA*areaKm*s.share*(1-p.wemicShare),other_young_removals:surplusY*areaKm*s.share*(1-p.wemicShare),edible_kg:areaKm*s.share*p.wemicShare*p.edibleFraction*(surplusA*s.adultKg+surplusY*s.youngKg),biomass_kg:areaKm*s.share*(adult*s.adultKg+young*s.youngKg)}));
  ok(Math.abs(pools.reduce((a,v)=>a+v.edible_kg,0)-wemicDemand)<1e-5,"mass balance");ok(Math.abs(mature-surplusA-adult)<1e-10&&Math.abs(recruits-surplusY-young)<1e-10,"stage equilibrium");
  const feed=biomass*p.forageFractionBodyMassPerDay*365,forageYield=B.yields_kg_km2_year.temperate_land.forage[i];ok(feed<=forageYield,"forage proxy fit");
  // Stress test fixed removals and one year half recruitment; no compensatory or food-bank credit.
  const droughtNextYoung=recruits*.5-surplusY, droughtShortfall=young-droughtNextYoung;
  ok(droughtShortfall>0,"stress identifies deficit");
  let oldW=b.top_drivers.find(x=>x.id==="CEN-0027");ok(oldW&&oldW.n===n,"old term");
  const land=b.land_sq_mi-oldW.area_sq_mi+areaMi,total=land+b.marine_sq_mi+b.freshwater_sq_mi;
  ok(Math.abs(total-(b.total_sq_mi-oldW.area_sq_mi+areaMi))<1e-6,"world balance");
  return {name:p.name,policy:p,adult_equivalents:adultM+adultF+cubs*p.cubRation,wemic_food_kg_year:wemicDemand,prey_density_per_km2:p.density,standing_biomass_kg_km2:biomass,annual_net_surplus_fraction_of_count:(surplusA+surplusY)/p.density,annual_live_surplus_kg_km2:liveSurplus,allocated_edible_yield_kg_km2:available,annual_forage_demand_dry_kg_km2:feed,assumed_forage_yield_dry_kg_km2:forageYield,stage_balance_per_km2:{adult,young,mature,recruits,surplusA,surplusY,closingAdult:mature-surplusA,closingYoung:recruits-surplusY},stress:{half_recruitment_closing_young_per_km2:droughtNextYoung,young_shortfall_per_km2:droughtShortfall,young_shortfall_total:droughtShortfall*areaKm,recovery_verified:false},prey_pools:pools,standing_prey_count:p.density*areaKm,standing_biomass_kg:biomass*areaKm,annual_wemic_kills:pools.reduce((a,v)=>a+v.annual_adult_offtake+v.annual_young_offtake,0),annual_other_removals:pools.reduce((a,v)=>a+v.other_adult_removals+v.other_young_removals,0),equivalent_lion_density_per_100km2:available*100/(5.8*365),prior_wemic_area_sq_mi:oldW.area_sq_mi,wemic_area_sq_mi:areaMi,prior_world_area_sq_mi:b.total_sq_mi,land_sq_mi:land,marine_sq_mi:b.marine_sq_mi,freshwater_sq_mi:b.freshwater_sq_mi,total_sq_mi:total,radius_mi:Math.sqrt(total/(4*Math.PI)),change_vs_v119b_pct:100*(total/b.total_sq_mi-1),wemic_share_world:areaMi/total};
 }
 const scenarios=policies.map((p,i)=>evaluate(p,B.scenarios[i],i));ok(scenarios[0].total_sq_mi<scenarios[1].total_sq_mi&&scenarios[1].total_sq_mi<scenarios[2].total_sq_mi,"scenario order");
 // Sensitivity around reference: varying density and harvest share only, all other parameters fixed.
 const ref=policies[1],base=B.scenarios[1];const sensitivity=[];for(const density of [3,6,9,12])for(const wemicShare of [.4,.6,.8]){const q=evaluate({...ref,name:"sensitivity",density,wemicShare},base,1);sensitivity.push({density,wemicShare,allocated_yield:q.allocated_edible_yield_kg_km2,wemic_area:q.wemic_area_sq_mi,total:q.total_sq_mi});}
 return {version:"V119c",scope:"Conditional two-stage prey balance for wemic food only. Fixed proportions and annual vital rates are illustrative assumptions, not fitted demography; prey maturation lumped into one year (not literal buffalo age of sexual maturity), density is target standing density not carrying-capacity measurement. Recruitment counted before focal and competing removals, non-harvest survival excludes these removals; no evidence that observed vital rates jointly hold, no density feedback, sex-specific mortality, seasonality or stochastic persistence. Other removals consume remaining stage surplus, without crediting other catalogue predator food budgets. Edible proportion includes all assumed losses. Source prey profiles are feasible habitat candidates, not source-confirmed wemic diets or exact prey identities. Prey stocks are additional conditional regional planning quantities, not deduplicated world census; fractional expected quantities, not literal headcounts. Forage budget tests annual mass only, excludes other grazers and winter access. V109 base and other V119b food budgets unchanged, overlap not deducted. Stress case fails to preserve target young stock. No proven world feasibility or lower/upper bound.",sources,wemic:{profile:"S0470",prides,adultM,adultF,cubs,total:n,source:"MM printed p357; joint maxima; leadership overlap held"},prey_assumptions:prey,scenarios,sensitivity,summary:{profiles:693,claims:271,checks,physical_placement_verified:0,global_census:null,prime_area:null}};
}
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const sources=[
  {
    "id": "MM_wemic",
    "source": "AD&D 2e Monstrous Manual 1994 p357 (PDF page 360)",
    "evidence": "Fresh extracted page: temperate plains carnivore; 4d4 males, 2d12 females, 1d12 cubs/pride; 3d10 prides/tribe; 2d4 tribes/nation; maturity age 3. Hunting, fire and stone-age manufacture; no quantified intake or husbandry. No fresh image verification claimed."
  },
  {
    "id": "MM_prey",
    "source": "AD&D 2e Monstrous Manual 1994 p243 (PDF p246); inherited canonical compact profiles C0100/C0101",
    "evidence": "Buffalo and antelope, tropical/temperate plains, herbivorous, 4–24 encounter sizes. Encounter maxima are not limits on resident stock; no independent fresh image check."
  },
  {
    "id": "lion_food",
    "url": "https://doi.org/10.1111/j.1365-2656.2007.01314.x",
    "evidence": "African carnivore food-web study uses 5.8 kg/day per adult female-equivalent lion; accounts for carcass mass and edible fraction."
  },
  {
    "id": "lion_capacity",
    "url": "https://journals.co.za/doi/10.10520/EJC117162",
    "evidence": "A small-reserve study estimated 6.7 lion feeding units/100 km² from prey maximum sustained yield in 500–700 mm rainfall savanna without other carnivores; biomass-only prediction substantially overestimated sustainability. Analogue check only."
  },
  {
    "id": "preferred_prey",
    "url": "https://www.sciencedirect.com/science/article/pii/S0006320707002595",
    "evidence": "Predator carrying-capacity analysis uses preferred prey biomass rather than all biomass; lion preferred weight range 190–550 kg reported in associated study."
  },
  {
    "id": "density",
    "url": "https://wildlife.onlinelibrary.wiley.com/doi/full/10.1002/jwmg.70015",
    "evidence": "Elk Island northern section mean 3 bison and 3 elk per km² during 2020–21; nominal bison predation and periodic managed removals. Reference total density analogy, not a measurement of a wild buffalo-antelope mixture."
  },
  {
    "id": "bison_growth",
    "url": "https://www.nps.gov/yell/learn/management/bison.htm",
    "evidence": "Yellowstone annual bison increase reported at 10–17%; this is context-specific realized increase, not a transferable birth or predation rate."
  },
  {
    "id": "elk_recruitment",
    "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC6927647/",
    "evidence": "Western Montana elk population model estimates mean per capita calf recruitment 0.25, district variation 0.09–0.43 and annual growth 0.83–1.20. Vital rates highly variable; exact chosen stage rates below are assumptions."
  },
  {
    "id": "elk_survival",
    "url": "https://www.usgs.gov/publications/survival-adult-female-elk-yellowstone-following-wolf-restoration",
    "evidence": "Elk stability strongly depends on adult female survival; carnivore recovery and harvest can affect persistence. Do not use all survival as an independent focal-predation rate."
  },
  {
    "id": "carcass",
    "url": "https://doi.org/10.1111/j.1469-7998.2010.00780.x",
    "evidence": "Wild lion feeding requirements and prey size/carcase utilization; consumption and total killed body mass differ."
  }
];
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const p=["research/reconciliation/v119b_world_food_summary.json","research/reconciliation/v119a_claim_dispositions.json","research/reconciliation/v119a_world_roster.json","data/compact_profiles.csv"];console.log(JSON.stringify(compile(p.map(f=>fs.readFileSync(f,'utf8')),sources),null,2));}
