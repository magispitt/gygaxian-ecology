export function compile(raw,sources){
const [B,R,C,F,K]=[JSON.parse(raw[0]),JSON.parse(raw[1]),JSON.parse(raw[2]),raw[3],raw[4]];let tests=0;const ok=(v,m)=>{if(!v)throw Error(m);tests++};ok(R.length===693&&C.length===271,"coverage");
function csv(s){let a=[],r=[],v="",q=false;for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(q&&s[i+1]==='"'){v+='"';i++}else q=!q;}else if(!q&&c===","){r.push(v);v=""}else if(!q&&c==="\n"){r.push(v.replace(/\r$/,""));a.push(r);r=[];v=""}else v+=c;}if(r.length||v){r.push(v);a.push(r)}let h=a.shift();return a.filter(r=>r.length===h.length).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])))}
const D=new Map([...csv(F).map(x=>[x.stat_id,x]),...csv(K).map(x=>[x.compact_id,x])]);ok(D.size===693,"canonical coverage");
const rows=[...R.filter(r=>r.included&&r.stock_status!=="provisionally_reused_claim_slot").map(r=>({id:r.profile,profile:r.profile,name:r.name,n:r.stock,region:r.region,food:r.food,unit:r.stock_unit,kind:r.stock_unit})),...C.filter(r=>r.disposition==="separate_reservation").map(r=>({id:r.id,profile:r.profile,name:r.name,n:r.n,region:r.region,food:r.food,unit:r.unit,kind:r.semantic}))];ok(rows.reduce((a,r)=>a+r.n,0)===B.summary.prime_reservation_slots+B.summary.extraplanar_reservation_slots+B.summary.wildspace_slots,"unchanged stock reservation");
const Y={temperate_land:{crop:[40000,20000,10000],forage:[100000,40000,15000],wild:[400,200,75],managed:[1800,800,300]},mountain:{crop:[15000,7000,3000],forage:[50000,20000,7000],wild:[200,80,25],managed:[800,350,100]},forest:{crop:[20000,10000,4000],forage:[40000,15000,5000],wild:[100,40,20],managed:[800,300,100]},wetland:{crop:[40000,15000,5000],forage:[120000,50000,15000],wild:[400,150,50],managed:[1200,500,150]},warm_land:{crop:[50000,25000,10000],forage:[150000,60000,20000],wild:[500,200,50],managed:[2000,800,250]},cold_land:{crop:[10000,4000,1000],forage:[30000,10000,3000],wild:[100,40,10],managed:[500,200,50]},desert:{crop:[3000,1000,300],forage:[12000,4000,1000],wild:[60,20,5],managed:[200,80,20]},freshwater:{fish:[10000,3000,1000]},ocean:{fish:[4000,1000,300],plankton:[12000,5000,1000]},cold_ocean:{fish:[2000,700,200],plankton:[12000,5000,1000]}};
const policies=[{name:"productive",mass:.7,energy:.8,wemic:5.8,locustDays:120,brainDays:28,brainBody:20,managed:.9,common:[1000,120],giant:[3000,120],leviathan:[6000,120],killer:60,narwhal:20,kraken:150,elephant:75,patch:1},{name:"reference",mass:1,energy:1,wemic:7.5,locustDays:180,brainDays:7,brainBody:40,managed:.5,common:[6000,120],giant:[10000,120],leviathan:[20000,120],killer:93.1,narwhal:37.3,kraken:500,elephant:110,patch:10},{name:"conservative",mass:1.5,energy:1.25,wemic:10,locustDays:365,brainDays:2,brainBody:60,managed:.1,common:[12000,150],giant:[20000,150],leviathan:[40000,150],killer:183,narwhal:60,kraken:1000,elephant:150,patch:100}];
const overrides={S0199:"temperate_land",S0320:"temperate_land",S0198:"temperate_land",S0436:"ocean",S0354:"temperate_land",S0195:"temperate_land",S0470:"temperate_land",V49A005:"desert",S0295:"ocean",S0279:"temperate_land"};
const masses={S0076:5000,S0077:80,S0078:12000,S0079:2000,S0080:4000,S0081:25,S0082:3000,S0083:6000,S0084:6000,V49A005:3000};
const aquatic=r=>["ocean","cold_ocean","freshwater"].includes(r);
function assign(r){
const d=D.get(r.profile);ok(!!d,"source "+r.id);let diet=(d.diet_value??d.diet??"").toLowerCase(),name=r.name.toLowerCase(),unit=r.unit.toLowerCase();
let region=["planar","wildspace"].includes(r.region)?r.region:overrides[r.profile]??(r.region==="underground"?"temperate_land":r.region);
let group="allometric",mass=50,phys="mammal",mode="mixed",managed=false,basis="default assumed 50 kg mammal proxy",refs=["metabolism","equations","ectotherm"];
const associated=r.kind==="associated_individuals"||/associated|captives|enslaved/.test(unit);
if(/captives|enslaved humanoid|all residents/.test(unit)){group="humanoid";mass=65;managed=true;basis="human-sized captive or mixed resident proxy; imported food";refs=["humans"];if(aquatic(region))region="temperate_land";}
else if(r.id==="CEN-0246"||r.id==="CEN-0249"||r.profile==="S0471"){group="common";mode="plankton";region="ocean";basis="unspecified/common whale baleen analogue; annual feeding season";refs=["baleen","MM_whale","krill"];}
else if(r.id==="CEN-0248"||r.profile==="S0472"){group="giant";mode="whale_mixed";region="ocean";basis="fantasy whale; 75% plankton, 25% fish by wet mass assumed";refs=["baleen","MM_whale"];}
else if(r.profile==="S0473"){group="leviathan";mode="whale_mixed";region="ocean";basis="speculative giant whale extrapolation";refs=["baleen","MM_whale"];}
else if(["S0474","S0475"].includes(r.profile)){group=r.profile==="S0474"?"killer":"narwhal";mode="fish";region="ocean";basis="published modelled intake range";refs=["odontocete"];}
else if(r.profile==="S0436"){group="kraken";mode="fish";region="ocean";basis="speculative fantasy giant prey intake";refs=["marine"];}
else if(r.kind==="composite_entity"||(r.food==="nonfood_or_special"&&!associated)){group="special";mode="none";mass=null;basis="unpriced special or nonfeeding; zero budget not proof of no need";refs=[];}
else if(r.profile==="S0320"&&!associated){group="illithid";mode="brain";basis="animal body supply proxy, not verified intelligent prey; frequency unknown";refs=["MM_illithid"];}
else if(r.profile==="S0470"&&!associated){group="wemic";mode="wild";mass=220;basis="lion analogy, all 12480 adult-equivalent; no managed meat credit";refs=["lion","MM_wemic"];}
else if(r.profile==="S0268"){group="locust";mode="forage";basis="locust fresh intake with assumed 20% dry matter and feeding days";refs=["locust","locust_dry"];}
else if(r.profile==="S0267"){group="velvet_ant";mode="wild";basis="speculative 0.05 g animal food/day; no locust equivalence";refs=[];}
else if(["S0137","S0138","S0139"].includes(r.profile)&&!associated){group="elephant";mode="forage";basis="elephant fresh intake and assumed 25% dry fraction; extinct analogues";refs=["elephant"];}
else if(associated){group="associated";mass=/ordinary bats|common bats/.test(unit)?.02:/ravens/.test(unit)?1:/bees|insects/.test(unit)?.001:/giant|large|ogres|trolls|roc/.test(unit)?200:/boar|bear|wolf|shark|ape|worg/.test(unit)?70:15;mode=/boar|badger/.test(unit)?"mixed":/bees/.test(unit)?"forage":"wild";basis="associated stock mass inferred from unit label";}
else if(/human npc|gnome|dwarf|halfling|elf|gith|orc|goblin|gnoll|sahuagin|merman|kuo.toa|locathah|kobold|lizard man|grimlock|derro|troglodyte|tabaxi|hobgoblin|bugbear|manscorpion|mongrelman|ogre|giant,|centaur|minotaur/.test(name)){
group="humanoid";mass=/gnome|halfling|kobold/.test(name)?30:/goblin|dwarf/.test(name)&&!/hobgoblin/.test(name)?45:/giant,|ogre/.test(name)?350:/centaur|manscorpion|minotaur/.test(name)?200:65;mode=/carnivore|meat|blood/.test(diet)?"wild":/herbivore|vegetarian/.test(diet)?"crop":"mixed";managed=/orc|goblin|gnoll|human npc|gnome|dwarf|halfling|elf|kobold|hobgoblin|derro/.test(name);basis="human energy scaled to assumed body mass; managed meat conditional";refs=["humans","equations"];}
else{if(masses[r.profile]){mass=masses[r.profile];phys="reptile";basis="assigned dinosaur/worm mass and ectotherm proxy";}else if(/^bird,/.test(name)){phys="bird";mass=/giant|huge|boobrie|eblis/.test(name)?25:/eagle|vulture|condor|swan/.test(name)?5:.5;basis="name-based bird mass";}else if(/mammal small|mouse|rat, common|bat, common|mole|squirrel|rabbit/.test(name)){mass=/pig|boar/.test(name)?60:/monkey/.test(name)?5:.5;basis="name-based small mammal mass";}else if(/mammal herd|cattle|horse|bison|camel|deer|elk|sheep|goat|antelope/.test(name)){mass=/cattle|horse|bison|camel/.test(name)?400:/elk|deer/.test(name)?100:60;basis="name-based herd mass";}else if(/dragon|dinosaur|purple worm|gargantua/.test(name)){mass=/great|ancient|gargantua/.test(name)?5000:1000;phys="reptile";basis="fantasy reptile analogue, unknown thermophysiology";}else if(/snake|crocodile|lizard|turtle|frog|toad|hatori/.test(name)){phys="reptile";mass=/giant|greater|huge/.test(name)?200:10;basis="ectotherm proxy";}else if(/fish,|shark|eel|ray,/.test(name)){phys="ectotherm";mass=/giant|huge|shark/.test(name)?150:2;basis="fish ectotherm proxy";}else if(/insect,|spider|centipede|beetle|scorpion|tick|leech/.test(name)){phys="ectotherm";mass=/giant|huge|megalo/.test(name)?15:.05;basis="speculative invertebrate proxy";}else if(/giant|huge/.test(name)){mass=300;basis="large animal analogue";}else if(/lion|tiger|bear|leopard|wolf|dog,/.test(name)){mass=/lion|tiger|bear/.test(name)?150:/leopard/.test(name)?55:30;basis="named mammal analogue";}
mode=/carnivore|meat|blood|fish|predator/.test(diet)||["prey","large_prey"].includes(r.food)?"wild":/herbivore|vegetarian|plant|fruit/.test(diet)||["plant","large_plant"].includes(r.food)?"forage":"mixed";}
if(aquatic(region)&&!["fish","plankton","whale_mixed","none"].includes(mode)){mode="fish";basis+="; aquatic fish-equivalent energy proxy";}
return {...r,supply_region:region,group,mass_kg:mass,physiology:phys,mode,managed_eligible:managed,source_diet:diet,basis,refs};}
const assigned=rows.map(assign);const sourceIds=new Set(sources.map(s=>s[0]));ok(assigned.every(r=>r.refs.every(x=>sourceIds.has(x))),"provenance");
const density={crop:14,forage:7,meat:6,fish:5}; // approximate MJ/kg dry crops/forage, wet meat/fish.
function demand(r,p){const a={crop:0,forage:0,wild:0,managed:0,fish:0,plankton:0,brain_victims:0},n=r.n;function meat(x){const f=r.managed_eligible?p.managed:0;a.managed+=x*f;a.wild+=x*(1-f);}
if(r.mode==="none")return a;
switch(r.group){
case "wemic":a.wild=n*p.wemic*365;break;
case "locust":a.forage=n*.002*.2*p.locustDays;break;
case "velvet_ant":a.wild=n*.00005*365;break;
case "elephant":a.forage=n*p.elephant*.25*365;break;
case "common":a.plankton=n*p.common[0]*p.common[1];break;
case "giant":case "leviathan":{let w=p[r.group],q=n*w[0]*w[1];a.plankton=q*.75;a.fish=q*.25;break;}
case "killer":case "narwhal":case "kraken":a.fish=n*p[r.group]*365;break;
case "illithid":a.brain_victims=n*365/p.brainDays;a.managed=a.brain_victims*p.brainBody;break;
default:{let m=r.mass_kg*p.mass;let E=(r.group==="humanoid"?10*(m/65)**.734:r.physiology==="bird"?10.5*(m*1000)**.681/1000:4.82*(m*1000)**.734/1000*(["reptile","ectotherm"].includes(r.physiology)?.1:1))*p.energy*n*365;if(r.mode==="fish")a.fish=E/density.fish;else if(r.mode==="wild")meat(E/density.meat);else if(r.mode==="crop")a.crop=E/density.crop;else if(r.mode==="forage")a.forage=E/density.forage;else{let k=r.group==="humanoid"?"crop":"forage";a[k]=E*.75/density[k];meat(E*.25/density.meat);}}
}return a;}
function scenario(p,i){const total={land:B.base_geometry.land_sq_mi,marine:B.base_geometry.marine_sq_mi,freshwater:B.base_geometry.freshwater_sq_mi},regions={},resourceArea={},details=[];let brain=0,outside=0;
for(const r of assigned){let a=demand(r,p),reg=r.supply_region;ok(Object.values(a).every(x=>Number.isFinite(x)&&x>=0),"demand "+r.id);if(["planar","wildspace"].includes(reg)){outside++;continue;}ok(!!Y[reg],"region "+r.id);let cost={};for(const [k,n] of Object.entries(a)){if(k==="brain_victims"){brain+=n;continue;}if(!n)continue;ok(Y[reg][k]?.[i]>0,"resource "+r.id+" "+reg+"/"+k);cost[k]=n/Y[reg][k][i]/2.589988110336;}
let area=Object.values(cost).reduce((a,b)=>a+b,0);let rr=regions[reg]??(regions[reg]={area:0,demand:{},resource_area:{}});rr.area+=area;for(const [k,v] of Object.entries(a))rr.demand[k]=(rr.demand[k]??0)+v;for(const [k,v] of Object.entries(cost)){rr.resource_area[k]=(rr.resource_area[k]??0)+v;resourceArea[k]=(resourceArea[k]??0)+v;}
details.push({id:r.id,profile:r.profile,name:r.name,n:r.n,region:reg,group:r.group,annual:a,area_sq_mi:area,cost});}
for(const reg of Object.keys(Y)){const rr=regions[reg]??(regions[reg]={area:0,demand:{},resource_area:{}});rr.patch=p.patch;total[reg==="freshwater"?"freshwater":aquatic(reg)?"marine":"land"]+=rr.area+p.patch;}
const A=total.land+total.marine+total.freshwater;ok(Math.abs(A-(B.base_geometry.total_sq_mi+Object.values(resourceArea).reduce((a,b)=>a+b,0)+Object.keys(Y).length*p.patch))<1e-5,"area balance");
return {name:p.name,policy:p,land_sq_mi:total.land,marine_sq_mi:total.marine,freshwater_sq_mi:total.freshwater,total_sq_mi:A,radius_mi:Math.sqrt(A/(4*Math.PI)),change_vs_v119a_reference_pct:100*(A/B.scenarios[1].total_sq_mi-1),area_by_resource:resourceArea,regions,top_drivers:details.slice().sort((a,b)=>b.area_sq_mi-a.area_sq_mi).slice(0,20),brain_victim_events_per_year:brain,unpriced_extraplanar_rows:outside,detail:p.name==="reference"?details:[]};}
const scenarios=policies.map(scenario);ok(scenarios[0].total_sq_mi<scenarios[1].total_sq_mi&&scenarios[1].total_sq_mi<scenarios[2].total_sq_mi,"order");const ref=scenarios[1],w=ref.detail.find(x=>x.id==="CEN-0027");ok(w.annual.wild===12480*7.5*365,"wemic");ok(Math.abs(ref.brain_victim_events_per_year-2000*365/7)<1e-6,"brain");
let groups={};for(const r of assigned)groups[r.group]=(groups[r.group]??0)+1;
return {version:"V119b",scope:"Evidence-anchored annual resource reservation screen; not validated ecological carrying capacity or a feasible minimum. V119a stock and prior geometry unchanged; no credit for overlap, including earlier food areas. Body masses, fantasy metabolism, allocatable yields, livestock share, energy densities and animal brain victim rates are explicit modelling assumptions, not direct observations. Human harvest used as a proxy for allocated wild prey; no proof of prey standing stock/turnover, intelligent prey, seasonal supply, climate, exact sites or persistence. Crop and forage dry mass, meat/fish/plankton wet mass. Managed yield includes assumed feed/pasture land; no credit for overlap with catalogue animal stock. Allometric extrapolation of reptiles to fantastical creatures especially uncertain. Aquatic captive food sourced on land; food supply region not habitat assignment. Special resources unpriced.",summary:{profiles:693,claims:271,budget_rows:assigned.length,group_counts:groups,prior_base:B.base_geometry,prime_planning_slots:B.summary.prime_reservation_slots,extraplanar_planning_slots:B.summary.extraplanar_reservation_slots,physically_verified:0,assertions:tests},sources,energy_density_MJ_kg:density,yields_kg_km2_year:Y,scenarios,assigned,global_census:null,prime_area:null};}
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const sources=[
  [
    "metabolism",
    "https://pubmed.ncbi.nlm.nih.gov/10448524/",
    "Nagy et al. field metabolic rates of wild vertebrates; scaling and uncertainty."
  ],
  [
    "equations",
    "https://pubs.acs.org/doi/10.1021/acs.est.2c09115",
    "Mammal 4.82 mass_g^0.734 and bird 10.5 mass_g^0.681 kJ/day."
  ],
  [
    "ectotherm",
    "https://pubmed.ncbi.nlm.nih.gov/15855393/",
    "Same-sized reptiles much lower field metabolic rate than mammals; 0.1 multiplier is approximate."
  ],
  [
    "humans",
    "https://www.fao.org/4/y5686e/y5686e08.htm",
    "Adult energy requirements depend on weight/activity; example 9.4–11.7 MJ/day."
  ],
  [
    "lion",
    "https://doi.org/10.1111/j.1365-2656.2007.01314.x",
    "Lion adult female equivalent ~5.8 kg/day; wemic extrapolated."
  ],
  [
    "elephant",
    "https://nationalzoo.si.edu/animals/asian-elephant",
    "74–150 kg fresh vegetation daily; assumed dry fraction 25%."
  ],
  [
    "locust",
    "https://www.fao.org/locusts/faqs/en/",
    "Adult locust ~2 g fresh vegetation/day."
  ],
  [
    "locust_dry",
    "https://doi.org/10.1016/j.animal.2025.101558",
    "Fresh/dry diet distinction; model uses assumed 20% dry fraction."
  ],
  [
    "crops",
    "https://www.tandfonline.com/doi/full/10.1080/03044181.2023.2250952",
    "Medieval net grain yields highly variable; discount cultivated yields for rotation and loss."
  ],
  [
    "fallow",
    "https://doi.org/10.1093/9780191988905.003.0004",
    "Three-field rotation included one-third fallow; not universal."
  ],
  [
    "wild",
    "https://pubmed.ncbi.nlm.nih.gov/19765039/",
    "Amazon sustainable human harvest 22–39 kg/km²/year, not total available predator prey production."
  ],
  [
    "wild_recent",
    "https://doi.org/10.1038/s41586-025-09743-z",
    "2025 wild meat study; forest condition affects available harvest; modern cattle not historical."
  ],
  [
    "managed",
    "https://www.fao.org/4/x6101e/x6101e16.htm",
    "FAO regional livestock survey ruminant meat per agricultural ha examples 6.47–36.03 kg; preindustrial discounted scenario values assumed."
  ],
  [
    "forage",
    "https://doi.org/10.1029/2021JG006472",
    "Grassland aboveground net primary productivity varies by biome; edible fraction assumed."
  ],
  [
    "biomes",
    "https://www.nature.com/scitable/knowledge/library/terrestrial-primary-production-fuel-for-life-17567411/",
    "Desert/tundra low productivity."
  ],
  [
    "marine",
    "https://www.fao.org/4/t0019e/t0019e03.htm",
    "Shelf fishery harvest 0.4–0.5 t/km²/year for Caribbean examples, much higher for particular Indo-Pacific areas; exploitation and mapping biases."
  ],
  [
    "marine_prod",
    "https://pmc.ncbi.nlm.nih.gov/articles/PMC2602712/",
    "Modelled marine fish production ~2460 kg/km²/year; not all available to focal predators."
  ],
  [
    "fresh",
    "https://www.fao.org/4/y2785e/y2785e02.htm",
    "Deep reservoir yields 10–50 kg/ha/year, shallow managed 30–150; not gross natural production."
  ],
  [
    "baleen",
    "https://doi.org/10.1038/s41586-021-03991-5",
    "Tag and prey density estimates; seasonal feeding, annual consumption."
  ],
  [
    "krill",
    "https://academic.oup.com/icesjms/article/80/5/1472/7161638",
    "South Orkney standing krill biomass 23–130 t/km² across years; annual available yield not equal to standing biomass."
  ],
  [
    "odontocete",
    "https://academic.oup.com/icesjms/article/79/5/1583/6594656",
    "Killer whale 93.1 kg/day, narwhal 37.3 kg/day estimates, wide variation."
  ],
  [
    "MM_wemic",
    "MM 1994 pp.357–358",
    "Fresh extracted prose: carnivore, temperate plains, lion body with human torso; cubs part of tribe. No quantified intake."
  ],
  [
    "MM_whale",
    "MM 1994 p.358",
    "Fresh extracted prose/table: common includes plankton and carnivorous species; giant/leviathan omnivore, killer carnivore, narwhal fish. No fresh image transcription."
  ],
  [
    "MM_illithid",
    "MM 1994 p.251",
    "Fresh extracted prose: eats brains, prefers thinking beings; no frequency stated; slaves separate from food."
  ]
];
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const p=["research/reconciliation/v119a_world_screen_summary.json","research/reconciliation/v119a_world_roster.json","research/reconciliation/v119a_claim_dispositions.json","data/full_profiles.csv","data/compact_profiles.csv"];console.log(JSON.stringify(compile(p.map(f=>fs.readFileSync(f,'utf8')),sources),null,2));}
