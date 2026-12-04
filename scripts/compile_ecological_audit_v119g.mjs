export function compile(raw,evidence){
 const [A,R,F,B]=raw.map(JSON.parse);let checks=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};ok(A.version==="V119f"&&R.length===693&&A.summary.claims===271,"baseline");
 const MI=2.589988110336;const mammal=m=>4.82*(m*1000)**.734/1000;const reptile=m=>.196*(m*1000)**.889/1000;
 const f=new Map(F.map(x=>[x.id,x])),r=new Map(R.map(x=>[x.profile,x]));const ids=["V6A001","S0324","S0122","S0278","V7A011","S0228","S0457","S0121"];const bases=ids.map(id=>{let row=r.get(id),prev=f.get(id);ok(row&&prev&&row.encounter_sum===prev.n+row.additional_slots,id+" population");return {id,name:row.name,n:row.encounter_sum,oldRegion:prev.region,oldArea:prev.area_sq_mi+row.area_extra_sq_mi,oldAnnual:Object.fromEntries(Object.entries(prev.annual).map(([k,v])=>[k,v+(row.annual_extra?.[k]??0)]))};});
 const policies=[
 {name:"productive",gibMass:35,gibActivity:1.1,gibYield:100,moldMass:10,moldActivity:.5,moldYield:100,dwarfE:10,dwarfPlant:.85,dwarfManaged:.95,urdMass:8,urdActivity:1.2,urdPlant:.85,ratMass:2,ratPlant:.9,ratManaged:.5,grimE:8,humanoidYieldKg:45,humanoidSurplus:.01,preyE:7,preyPlant:.95,trogMass:55,trogReptileFraction:1,trogManaged:.75},
 {name:"reference",gibMass:45,gibActivity:1.25,gibYield:40,moldMass:20,moldActivity:1,moldYield:40,dwarfE:11.5,dwarfPlant:.8,dwarfManaged:.9,urdMass:12,urdActivity:1.5,urdPlant:.75,ratMass:5,ratPlant:.75,ratManaged:.5,grimE:10,humanoidYieldKg:35,humanoidSurplus:.005,preyE:8,preyPlant:.9,trogMass:65,trogReptileFraction:.75,trogManaged:.5},
 {name:"constrained",gibMass:60,gibActivity:1.5,gibYield:20,moldMass:35,moldActivity:1.25,moldYield:22,dwarfE:13,dwarfPlant:.7,dwarfManaged:.5,urdMass:20,urdActivity:2,urdPlant:.5,ratMass:10,ratPlant:.5,ratManaged:0,grimE:12,humanoidYieldKg:25,humanoidSurplus:.001,preyE:10,preyPlant:.85,trogMass:80,trogReptileFraction:0,trogManaged:.1}];
 // Preserve all unaudited budgets and reference yield rates; targeted sensitivity only. All costs kg dry crop/forage or wet edible animal mass.
 const cropYield=20000,managedYield=800,mountainWild=80,mountainForage=20000,temperateWild=200,temperateForage=40000;
 function screen(p){
 let regions={...A.area_budgets};let details=[];let demog=null;
 for(const b of bases){
  regions[b.oldRegion]-=b.oldArea;let costs=[],annual={},note="",E=0;const n=b.n;
  function add(k,kg,yieldRate,reg){ok(Number.isFinite(kg)&&kg>=0&&yieldRate>0,b.id+" cost");let area=kg/yieldRate/MI;annual[k]=(annual[k]??0)+kg;costs.push({resource:k,kg_year:kg,yield_kg_km2_year:yieldRate,supply_region:reg,area_sq_mi:area});regions[reg]+=area;}
  const energyToMass=(day,f,density)=>n*365*day*f/density;
  if(b.id==="V6A001"){E=mammal(p.gibMass)*p.gibActivity;add("wild",energyToMass(E,1,6),p.gibYield,"forest");note="Dense temperate forest supply and explicit high activity; 100/40/20 are assumed allocated edible prey yields, not measured capacity. Cannibalism not credited as renewable; reproduction unresolved.";}
  else if(b.id==="S0324"){E=mammal(p.moldMass)*p.moldActivity;add("wild_or_carrion",energyToMass(E,1,6),p.moldYield,"warm_land");note="Fungal creature: mass-equivalent mammal rate only a sensitivity proxy, not biological fungal metabolism. Carrion not free; moist forest rate separate from generic warm plains. Retain both printed ranges conditionally.";}
  else if(["S0121","S0122"].includes(b.id)){E=p.dwarfE;add("crop",energyToMass(E,p.dwarfPlant,14),cropYield,"temperate_land");add("managed",energyToMass(E,(1-p.dwarfPlant)*p.dwarfManaged,6),managedYield,"temperate_land");add("wild",energyToMass(E,(1-p.dwarfPlant)*(1-p.dwarfManaged),6),mountainWild,"mountain");note="Source 59–77 kg adult mass; historical human diet analogue. Temperate agricultural imports conditional on trade, not site placement. Animal products treated as meat-equivalent; no dairy-specific efficiency credit.";}
  else if(b.id==="S0278"){E=mammal(p.urdMass)*p.urdActivity;add("forage",energyToMass(E,p.urdPlant,7),mountainForage,"mountain");add("wild",energyToMass(E,1-p.urdPlant,6),mountainWild,"mountain");note="Assumed light body and flight activity; unknown reptile/endotherm physiology, conservative mammal-like scaling retained.";}
  else if(b.id==="V7A011"){E=mammal(p.ratMass);add("crop_or_refuse_equivalent",energyToMass(E,p.ratPlant,14),cropYield,"temperate_land");add("managed_or_carrion_equivalent",energyToMass(E,(1-p.ratPlant)*p.ratManaged,6),managedYield,"temperate_land");add("wild",energyToMass(E,(1-p.ratPlant)*(1-p.ratManaged),6),temperateWild,"temperate_land");note="No free waste credit; fresh-production equivalent. Size and omnivory corrected; exact giant-specific group range held until italic typography verified.";}
  else if(b.id==="S0457"){E=p.trogReptileFraction*reptile(p.trogMass)*2+(1-p.trogReptileFraction)*mammal(p.trogMass);add("managed",energyToMass(E,p.trogManaged,6),managedYield,"temperate_land");add("wild",energyToMass(E,1-p.trogManaged,6),mountainWild,"mountain");note="Explicit reptilian anatomy, unknown thermophysiology; weighted metabolic sensitivity not a fitted physiological model. Livestock/animal predation conditional; source also includes humanoids, no additional human flesh requirement asserted.";}
  else if(b.id==="S0228"){E=p.grimE;let flesh=energyToMass(E,1,6);let annualCarcasses=flesh/p.humanoidYieldKg,stock=annualCarcasses/p.humanoidSurplus;let crop=stock*365*p.preyE*p.preyPlant/14,meat=stock*365*p.preyE*(1-p.preyPlant)/6;annual.humanoid_flesh=flesh;
   // Standalone conditional supporting cohort, no credit for existing stock or illithids; not a demographic solution. Do not count flesh itself as generic wild meat.
   add("support_cohort_crop",crop,cropYield,"temperate_land");add("support_cohort_managed",meat,managedYield,"temperate_land");
   demog={required_humanoid_flesh_kg_year:flesh,usable_kg_per_eligible_carcass:p.humanoidYieldKg,annual_eligible_carcasses:annualCarcasses,net_eligible_carcasses_per_person_year:p.humanoidSurplus,conditional_supporting_population:stock,illithid_credit:0,unverified_illithid_annual_brain_events:104285.71428571429,upper_illustrative_fraction_if_all_illithid_events_eligible:Math.min(1,104285.71428571429/annualCarcasses),cohort_daily_MJ_per_person:p.preyE,cohort_plant_energy_share:p.preyPlant,not_census:true,demography_verified:false};ok(Math.abs(stock*p.humanoidSurplus*p.humanoidYieldKg-flesh)<1e-6,"grimlock mass balance");note="Humanoid flesh only. Conditional annual eligible carcass availability, from natural deaths and/or extra mortality only where renewal permits. Rates and usable mass speculative; no age structure, eligibility, access or stock proven. No credit to illithid bodies because earlier brain-victim proxy does not establish humanoid supply.";}
  let area=costs.reduce((s,x)=>s+x.area_sq_mi,0);details.push({...b,energy_MJ_day:E,annual,costs,newArea:area,delta:area-b.oldArea,note});
 }
 ok(Object.values(regions).every(v=>v>=0),"nonnegative regions");let marine=regions.ocean+regions.cold_ocean,fresh=regions.freshwater,land=Object.entries(regions).filter(([k])=>!["ocean","cold_ocean","freshwater"].includes(k)).reduce((s,[k,v])=>s+v,0),total=land+marine+fresh;ok(Math.abs(total-A.area_sq_mi-details.reduce((a,x)=>a+x.delta,0))<1e-5,"area balance");
 let grim=details.find(x=>x.id==="S0228");return {name:p.name,policy:p,details,demog,area_without_new_grimlock_cohort_sq_mi:total-grim.newArea,grimlock_cohort_area_sq_mi:grim.newArea,area_sq_mi:total,land_sq_mi:land,marine_sq_mi:marine,freshwater_sq_mi:fresh,radius_mi:Math.sqrt(total/(4*Math.PI)),change_pct:(total/A.area_sq_mi-1)*100,regions};}
 let scenarios=policies.map(screen);ok(scenarios[0].area_sq_mi<scenarios[1].area_sq_mi&&scenarios[1].area_sq_mi<scenarios[2].area_sq_mi,"scenario order");return {version:"V119g",scope:"Eight highest V119f area drivers audited against fresh extracted MM prose/table and scientific/historical analogues. Replace full existing profile plus new encounter area, preserve all other reservations and Option A counts; no canonical edits. Each scenario changes only these eight, all other world budgets reference V119f. No new prey dynamics, actual trade logistics, lair demography or physical geography/capacity proof. Grimlock supporting cohort is hypothetical and added independently, no identity or feasibility credit; area without cohort leaves explicit unresolved requirement, not feasible bound. Illustrative rates not observed fantasy physiology or confidence limits. No actual world census. Source review text-only, rat typography not verified. Historical atlas not spatially repacked in this audit.",evidence,scenarios,summary:{profiles:693,claims:271,groups:A.summary.groups,additional_prime_slots:A.summary.additional_prime_slots,additional_nonplanetary_slots:A.summary.additional_nonplanetary_slots,held_profiles:A.summary.held_profiles,audited_profiles:ids.length,checks,physical_placement_verified:0,global_census:null,prime_area:null},demographic_holds:["Dwarf p95 max lair includes females = 50% adult males and children = 25%, plus leaders; 400 adult male example implies 300 dependents plus roles, not yet allocated, not automatically multiplied across all encounter groups. Need verify whether claims missing and reserve explicit max lair.","Grimlock lair females nearly equal males; young at least as many, finite maximum unresolved. Retain 19,910 encounter slots; no automatic per-group lair families.","Gibberling breeding unknown; long-run existence not demonstrated.","Mold man larger printed range may be tribe/lair; maintain previous provisional support until clarified.","Rat typography unresolved; retain 5050 as conservative support pending image check."]};
}
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const evidence=[
  [
    "MM-gib",
    "MM 1994 p149 (PDF 152)",
    "Fresh extracted text: 4–5 ft hunchbacked humanoids, dense forests and subterranean passages, nocturnal manic activity, prodigious food requirement, indiscriminate predation and cannibalism, reproduction unknown. No source mass or intake."
  ],
  [
    "MM-mold",
    "MM 1994 p256 (PDF 259)",
    "Fresh extracted text: fungal bipeds, height 1.5 ft plus 0.5 ft/HD; hunt and scavenge animal flesh, budding/spore conversion, warm moist forest/caverns. Both table ranges retained as provisional, no independent image review."
  ],
  [
    "MM-dwarf",
    "MM 1994 pp94–95 (PDF 97–98)",
    "Fresh extracted text: 130–170 lb, omnivores, hill and mountain habitats spanning subarctic to subtropical, extensive human trade, additional lair females/young and leaders. Trade food import conditional, not explicit diet."
  ],
  [
    "MM-urd",
    "MM 1994 p214 (PDF 217)",
    "Fresh extracted text: 3-ft frail winged scaled omnivores, night hunters, temperate to tropical hills/mountains."
  ],
  [
    "MM-rat",
    "MM 1994 p300 (PDF 303)",
    "Fresh extracted text: common/giant stats distinguished by italic type, giant rats are roughly 2 ft, scavenging/omnivorous, food stores and corpses. Page image not returned; parenthetical 5–50 may be giant-specific, retain V119f 5050 until visual verification."
  ],
  [
    "MM-grim",
    "MM 1994 p179 (PDF 182)",
    "Fresh extracted text: strictly raw humanoid flesh, prefer humans; raid settlements, explicitly associate with illithids for discarded bodies. Lair females nearly as many as males and young at least as many; no exact finite maximum. No reliable yearly carcass supply proven."
  ],
  [
    "MM-trog",
    "MM 1994 p348 (PDF 351)",
    "Fresh extracted text: 6-ft reptilian carnivore, natural caverns/mountains, prey on settlers and livestock; thermal physiology unknown."
  ],
  [
    "FMR",
    "https://pubmed.ncbi.nlm.nih.gov/15855393/",
    "Field metabolic rates vary strongly with body mass and physiology; equivalent ectotherms ~12-fold lower than mammals; extrapolations to fantasy speculative."
  ],
  [
    "FMR-equations",
    "https://pmc.ncbi.nlm.nih.gov/articles/PMC7597118/",
    "Reports Nagy 2005 equations: mammal 4.82*M_g^0.734, reptile 0.196*M_g^0.889 kJ/day."
  ],
  [
    "FMR-dataset",
    "https://pmc.ncbi.nlm.nih.gov/articles/PMC12480154/",
    "2025 FmrBT data across taxa; field energy expenditure depends on mass, temperature and physiology; supports future analogue fitting, no direct fantasy estimates."
  ],
  [
    "forest",
    "https://pubmed.ncbi.nlm.nih.gov/19765039/",
    "Amazon primary/secondary sustainable human wild-meat harvest 39/22 kg/km²/year; not directly predator-available edible yield or temperate forest analogue. Use ranges, not transfer as measured capacity."
  ],
  [
    "rodent",
    "https://zenodo.org/records/6600275",
    "Mammal handbook Cricetomys 0.5–1.5 kg, head-body 28.4–38.6 cm. D&D rat 2-ft dimension uncertain; 2–10 kg scenarios conservative relative to analogy."
  ],
  [
    "dwarf-diet",
    "https://academic.oup.com/book/47620/chapter-abstract/422427248",
    "Medieval grain share up to 80% worker energy, 78% soldiers, 65–70% nobles; historical analogue, not published dwarf diet."
  ],
  [
    "adult-energy",
    "https://www.fao.org/4/y5686e/y5686e08.htm",
    "FAO adult energy estimates depend on activity, sex and size; 11.7 MJ/day example, 65–70 kg moderately active men ~12.5 MJ/day."
  ],
  [
    "human-renewal",
    "https://www.ncbi.nlm.nih.gov/books/NBK233803/",
    "Large preindustrial populations typically natural increase below 1%/year; realized net growth is not proof of sustainable removal; use conditional net surplus rates."
  ],
  [
    "human-demography",
    "https://pmc.ncbi.nlm.nih.gov/articles/PMC2781829/",
    "Pretransition high fertility and mortality nearly offset; very low growth historically; additional demographic loss cannot be assumed renewable."
  ]
];
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const p=["research/reconciliation/v119f_encounter_world.json","research/reconciliation/v119f_encounter_groups.json","research/reconciliation/v119b_reference_food_detail.json","research/reconciliation/v119b_world_food_summary.json"];console.log(JSON.stringify(compile(p.map(f=>fs.readFileSync(f,'utf8')),evidence),null,2));}
