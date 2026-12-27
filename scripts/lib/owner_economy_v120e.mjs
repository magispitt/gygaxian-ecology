// Prompt 13C: conditional, anonymous resource accounting, not demographic or source approval.
import assert from 'node:assert/strict';
import {Ledger,R,makeHerd,renew,harvest,quota,mass,cropPlan,accessibleTransport,sum} from './agriculture_v120a.mjs';
export const H='surface:face:temperate_mixed:ringfenced_human', CITY='uncredited:mountain', GRIM='uncredited:cold_land';
export const RR={...R,water:'RES:potable_water',raw:'RES:owner_raw_water',brain:'RES:brain_victim_equivalent',flesh:'RES:humanoid_flesh',maintenance:'RES:maintenance'};
export const cp={ma:300,my:100,youngFraction:.2,adultSurvival:.94,youngMaturationSurvival:.85,femaleFraction:.5,recruitsPerFemale:.7,edibleFraction:.6};
export const days=[91,91,91,92], farmer='OWNER/human/adult_males_other', cattle='SUPPORT:owner_human_region:cattle_analogue';
export const scenarios=[
 {id:'historical_mixed_reference'},
 {id:'larger_window_draft_conditional',yield:1100,sowDays:12,harvestDays:16,workDays:[55,65,40,55],maleWorker:.8,femaleWorker:.6,waterPerDay:4000,haulRate:240,forageYield:90000,catchmentMm:35},
 {id:'plant_forward_conditional',cropShare:.95,herdCap:2000000,openingHay:true,hayRate:700,yield:1100,sowDays:12,harvestDays:16,workDays:[55,65,40,55],maleWorker:.8,femaleWorker:.6,waterPerDay:4000,haulRate:240,forageYield:90000,catchmentMm:35},
 {id:'adverse_juvenile_and_harvest',juvenile:.75,yield:500,workDays:[45,45,20,40],maleWorker:.55,femaleWorker:.4,storeLoss:.05,forageYield:35000,catchmentMm:10},
].map(c=>({juvenile:.5,cropShare:.8,yield:750,seedRate:120,sowDays:18,harvestDays:24,workDays:[50,55,25,45],maleWorker:.65,femaleWorker:.45,storeLoss:.025,meatLoss:.25,hayLoss:.06,haulRate:120,haulLoss:.05,waterPerDay:2000,catchmentMm:20,waterCatchmentKm2:10000,forageYield:60000,cattleDensity:10,feedRate:.022,hayRate:250,careHeadDaysPerWorker:60,waterHeadDay:40,domesticLitreHeadDay:10,...c}));
const human=p=>p.id.startsWith('OWNER/human/'), grim=p=>p.id.startsWith('OWNER/grimlock/'), stage=(p,c)=>p.stage==='juvenile'?c.juvenile:1;
export const loc=p=>human(p)?p.id.endsWith('city_captives')?CITY:H:grim(p)?GRIM:CITY;
export function analytical(pools,c,reserve,brain){
 const eq=sum(pools.filter(human).map(p=>p.n*stage(p,c))),geq=sum(pools.filter(grim).map(p=>p.n*(p.stage==='juvenile'?.5:1)));
 const crop=eq*3650*c.cropShare/14,meat=eq*3650*(1-c.cropShare)/6;
 const u=makeHerd(1,cp);renew(u);const ediblePerHead=quota(u)*cp.edibleFraction;
 const netYield=c.yield-c.seedRate,netHa=crop/netYield;
 // Conservative simple annual bound on gross capacity (storage/freight loss proxy); actual seasonal model accounts each loss separately.
 const lossAdjustedHa=crop/((netYield)*(1-c.storeLoss)**3*(1-c.haulLoss));
 const workers=pools.filter(p=>[farmer,'OWNER/human/adult_females'].includes(p.id)).map(p=>({pool:p.id,start:0,workers:Math.floor(p.n*(p.id===farmer?c.maleWorker:c.femaleWorker)),eligible:p.n}));
 const nWorkers=sum(workers.map(x=>x.workers)),idealCattle=meat/ediblePerHead,idealPasture=idealCattle/c.cattleDensity;
 const cropArea=Math.min(reserve*.8,1.5*lossAdjustedHa/100),waterArea=c.waterCatchmentKm2;
 const pastureCeiling=Math.min(idealPasture,Math.max(0,reserve*.8-cropArea-waterArea));
 // Bounded stock: land AND husbandry time (one worker-day services N head-days).
 const herdN=Math.min(idealCattle,c.herdCap??Infinity,pastureCeiling*c.cattleDensity,Math.min(...days.map((d,q)=>nWorkers*c.workDays[q]*.2*c.careHeadDaysPerWorker/d)));
 const pastureArea=herdN/c.cattleDensity;
 const water=eq*3*365,sumHuman=sum(pools.filter(human).map(p=>p.n)),domestic=sumHuman*c.domesticLitreHeadDay*365;
 const arableHa=cropArea*100/1.5;
 return {eq,geq,crop,meat,brain,flesh:geq*3650/6,water,domestic,ediblePerHead,idealCattle,idealPasture,idealCattleWaterL:idealCattle*c.waterHeadDay*365,idealCattleForageKg:idealCattle*((1-cp.youngFraction)*cp.ma+cp.youngFraction*cp.my)*c.feedRate*365,netHa,lossAdjustedHa,idealRotationalKm2:1.5*netHa/100,idealHarvestWorkers:netHa*c.harvestDays/c.workDays[2],lossAdjustedHarvestWorkers:lossAdjustedHa*c.harvestDays/c.workDays[2],lossAdjustedSowingWorkers:lossAdjustedHa*c.sowDays/c.workDays[1],workers,nWorkers,land:{crop:cropArea,pasture:pastureArea,water:waterArea,reserved:reserve-cropArea-pastureArea-waterArea,total:reserve},herdN,arableHa,irrigationSensitivityL:[100,300,500].map(mm=>({mm,litre:netHa*mm*10000})),fullDietFreightWorkerDays:(crop+meat)/(1-c.haulLoss)/c.haulRate,fullWaterWorkerDays:(water+domestic+idealCattle*c.waterHeadDay*365)/(.9*c.waterPerDay)};
}
export function demographicBounds(){
 // Stationary cohort sensitivity, not a proposal to increase fertility or consume persons.
 const human=[.95,.977,.99,1].map(s=>{const survivalSum=sum(Array.from({length:18},(_,a)=>s**a)),births=14400000/survivalSum,entrants=births*s**18;return {juvenileAnnualSurvival:s,birthsForStationaryJuvenileStock:births,entrantsAt18:entrants,annualBirthsPerStipulatedAdultFemale:births/1e6,adultExitRequiredForStationaryAdultStock:entrants,adultExitFraction:entrants/2e6,impliedAdultResidenceYears:2e6/entrants,ordinaryAdultLossAt2to5Pct:[40000,100000],gapAtOrdinaryAdultLoss:[entrants-100000,entrants-40000]};});
 const grimlock=[8,12,18].map(juvenileYears=>({juvenileYears,juvenileTransitionsNoLoss:19910/juvenileYears,ordinaryAdultLossAt2to5Pct:[39820*.02,39820*.05],note:'Illustrative age interval only; actual age distribution, mortality, maturation, reproduction unknown'}));
 const illithid=[.1,.25,.49,.5].map(s=>({tadpoleSurvival:s,lifetimeAdultReplacementMaximum:2*s,steadyAdultEntrantsAt115AdultYears:2000/115,steadyTadpoleProductionAtTwoPerAdultLife:4000/115,steadyAdultRecruits:(4000/115)*s,recruitmentGap:2000/115-(4000/115)*s}));
 return {human,grimlock,illithid,adultFraction:2e6/16.4e6,recordedHistoricalFraction:.1,unknownTadpoles:null,creditEligibleEvents:0,note:'No demographic events certified compatible food resources; no population or life-cycle change. Stationary annual balances are not forecasts.'};
}
// Abstract co-product sensitivity only. One compatible event can yield at most one brain
// equivalent and one nonoverlapping residual-flesh amount. No operational sourcing.
export function pairedBound(events,brainDemand,fleshDemand,residual=40,access=1){
 assert(events>=0&&brainDemand>=0&&fleshDemand>=0&&residual>=0&&access>=0&&access<=1);
 const usable=events*access,paired=Math.min(usable,brainDemand);
 return {events,usable,paired,brain:paired,flesh:Math.min(fleshDemand,paired*residual),brainUnmet:brainDemand-paired,fleshUnmet:Math.max(0,fleshDemand-paired*residual),unusedEvents:usable-paired};
}
// One anonymous eligible event certificate can be assigned once in this exclusive
// scenario. No catalogue identity, mandatory cohort or unspecified eligibility can
// be an input. This is an accounting contract, not a method of procuring supply.
export function pairedCertificates(events,brainDemand,fleshDemand){
 const ids=new Set(),identities=new Set();let residual=0;
 for(const e of events){
  assert(e.id&&typeof e.id==='string'&&!ids.has(e.id),'duplicate event certificate');
  assert(e.eligible===true&&e.mandatory===false&&e.identityRef&&e.provenance,'unverified or mandatory event');
  assert(!identities.has(e.identityRef),'duplicate eligible identity');identities.add(e.identityRef);
  assert(Number.isFinite(e.residualKg)&&e.residualKg>=0);
  ids.add(e.id);residual+=e.residualKg;
 }
 assert(events.length<=brainDemand,'unassigned event cannot claim both outputs');
 return {event_ids:[...ids],brain:events.length,flesh:Math.min(fleshDemand,residual),brainUnmet:brainDemand-events.length,fleshUnmet:Math.max(0,fleshDemand-residual),residualUnallocated:Math.max(0,residual-fleshDemand)};
}
export function runOwner(pools,c,reserve,brain,census,sources){
 const b=analytical(pools,c,reserve,brain),L=new Ledger('V120e:'+c.id,'V120e_owner_economy',census,sources);
 L.habitat(H,'temperate_land',reserve,{note:'Existing ring-fence only; internal parcels conditional, not verified physical sites'});
 L.habitat(CITY,'mountain',null);L.habitat(GRIM,'cold_land',null);
 for(const p of pools)L.pop(p.id,loc(p),p.n,p.role,{unit:p.stock_class==='living_individual'?'individual':'unit',census_interval:{pool_id:p.id,start:0,n:p.n},original_site:p.site,original_region:p.region,provenance:['CENSUS','MODEL']});
 L.pop(cattle,H,b.herdN,'additional_expected_support',{provenance:['MODEL']});
 // Same resources/units as GE-RESOURCE-1. No stock accounts for uncertified humanoid inputs.
 for(const [id,unit] of [[RR.water,'litre'],[RR.raw,'litre'],[RR.brain,'individual'],[RR.flesh,'kg_edible_wet'],[RR.maintenance,'unit']])L.l.resources.push({id,unit,kind:'physical',provenance:['MODEL']});
 const a={grain:'STOCK:owner:grain',seed:'STOCK:owner:seed',labor:'STOCK:owner:labour',forage:'STOCK:owner:forage',live:'STOCK:owner:cattle_live',meat:'STOCK:owner:meat',raw:'STOCK:owner:raw_water',water:'STOCK:owner:potable_water'};
 const herd=makeHerd(b.herdN,cp),seedPlanHa=Math.min(b.arableHa,b.nWorkers*c.workDays[1]*.60/c.sowDays,b.nWorkers*c.workDays[2]*.60/c.harvestDays),seedTarget=seedPlanHa*c.seedRate/(1-c.storeLoss)**2;
 for(const [key,r,opening,owner] of [['grain',RR.crop,0,null],['seed',RR.crop,seedTarget,null],['labor',RR.labor,0,null],['forage',RR.forage,c.openingHay?mass(herd)*c.feedRate*91/(1-c.hayLoss):0,null],['live',RR.liveCattle,mass(herd),cattle],['meat',RR.managed,0,null],['raw',RR.raw,0,null],['water',RR.water,0,null]])L.addAccount(a[key],H,r,opening,owner);
 const addHold=(id,note)=>L.l.holds.push({id,status:'unresolved',note,provenance:['MODEL','CENSUS']});
 for(const [id,note] of Object.entries({demographic:'Exact human cohorts fixed; adult fraction conflict and age structure replacement unresolved; no eligible future events credited',city:'City captives reference nested male pool; alternative distinct untyped captives retained, no remote imports without route; subterranean water/ventilation/access unknown',special:'Illithid/elder brain/tadpole and grimlock life-cycle and compatibility held; no certified future eligible independent stock or co-products',land:'Usable soil, water renewal/quality, actual roads, rainfall, draft technology, feed quality, pasture, settlements, tools and storage capacity unverified; conditional internal accounting only',work:'Adult intervals only; nonfarm care, household and other services reserved in assumed participation/workdays; no children or free-settlement workers; no claim of real availability',seed:'Opening seed/livestock and plant-forward conditional winter hay are hypothetical pre-opening capital; no opening edible human food; seed, hay and live stocks must replace',diet:'Energy proxies, food composition, health, micronutrients, age-specific demands and gestation unknown; plant-forward exclusive not owner decision'}))addHold(id,note);
 const prov=(...ids)=>['MODEL',...ids.filter(id=>sources.some(s=>s.id===id))];
 for(const [k,v] of Object.entries(c))if(typeof v==='number')L.l.parameters.push({id:'PARAM:'+k,unit:'basis in V120e report',status:'provisional',value:v,lower:null,upper:null,provenance:prov(...(['yield','seedRate'].includes(k)?['GRAIN','HIST']:['sowDays','harvestDays','maleWorker','femaleWorker','haulRate'].includes(k)?['LABOUR','HIST']:['waterHeadDay','waterPerDay','domesticLitreHeadDay'].includes(k)?['WATER','DOMESTIC']:['forageYield','feedRate','cattleDensity'].includes(k)?['FORAGE','HIST']:['HIST']))});
 const diagnostics=[];let planted=0,minFeed=1;
 for(let t=0;t<8;t++){
  const q=t%4,d=days[q];L.begin(t);L.p.days=d;if(q===0)minFeed=1;
  const humans=pools.filter(human),grain=[],meat=[],water=[],domestic=[];
  for(const p of humans){const eq=p.n*stage(p,c),h=loc(p);grain.push(L.demand('crop',p.id,h,RR.crop,eq*3650*c.cropShare/14*d/365));meat.push(L.demand('managed',p.id,h,RR.managed,eq*3650*(1-c.cropShare)/6*d/365));water.push(L.demand('drinking',p.id,h,RR.water,eq*3*d));domestic.push(L.demand('domestic',p.id,h,RR.water,p.n*c.domesticLitreHeadDay*d));}
  for(const p of pools.filter(grim))L.demand('flesh',p.id,GRIM,RR.flesh,p.n*(p.stage==='juvenile'?.5:1)*3650/6*d/365).provenance=prov('MM','HIST');
  L.demand('brain','OWNER/illithid/adult',CITY,RR.brain,brain*d/365).provenance=prov('MM','HIST');
  L.demand('elder_maintenance','OWNER/illithid/elderbrain',CITY,RR.maintenance,null).provenance=prov('MM');
  L.demand('tadpole_food_unknown','OWNER/illithid/adult',CITY,RR.brain,null).provenance=prov('MM');
  const available=b.nWorkers*c.workDays[q];L.produce(a.labor,available);
  const work=(label,req,cap=Infinity)=>{const dm=L.demand(label,farmer,H,RR.labor,req),v=Math.min(req,cap,L.stock(a.labor));L.allocate(a.labor,dm,v,L.route(H,H,RR.labor));return v;};
  const feedNeed=mass(herd)*c.feedRate*d,waterNeed=(herd.a+herd.y)*c.waterHeadDay*d;
  const stockBefore=mass(herd);
  // A single accessible raw-water production event, bounded by conditional catchment yield.
  // Separate potable conversion, labour and handling loss, no irrigation credit.
  const raw=b.land.water*c.catchmentMm*1e6*[.15,.35,.30,.20][q];L.produce(a.raw,raw);
  const localWater=water.filter(x=>x.habitat_id===H),localDomestic=domestic.filter(x=>x.habitat_id===H),animalWater=L.demand('cattle_water',cattle,H,RR.water,waterNeed);
  const waterReq=sum([...localWater,...localDomestic,animalWater].map(x=>x.required));
  const purify=work('water_collection_treatment',waterReq/(.9*c.waterPerDay),Math.min(available*.30,raw/c.waterPerDay));
  const rawTreated=Math.min(L.stock(a.raw),purify*c.waterPerDay,waterReq/.9);
  L.convert(a.raw,a.water,rawTreated,.9);
  L.shared(a.water,localWater);L.shared(a.water,localDomestic);L.shared(a.water,[animalWater]);
  L.loss(a.raw,L.stock(a.raw),'uncollected seasonal runoff; no groundwater or irrigation credit');
  L.loss(a.water,L.stock(a.water),'unused treated service expires');
  const careReq=(herd.a+herd.y)*d/c.careHeadDaysPerWorker,careDone=work('husbandry',careReq,available*.2);
  for(const key of ['seed','grain'])L.loss(a[key],L.stock(a[key])*c.storeLoss,'seasonal dry storage loss');
  L.loss(a.meat,L.stock(a.meat)*c.meatLoss,'conditional preserved wet-equivalent loss');
  L.loss(a.forage,L.stock(a.forage)*c.hayLoss,'seasonal hay storage loss');
  let seedSown=0,harvested=0,gross=0,seedRetained=0;
  if(q===1){const w=work('sow',b.arableHa*c.sowDays,Math.min(available*.60,L.stock(a.seed)/c.seedRate*c.sowDays));planted=cropPlan({areaHa:b.arableHa,seedKg:L.stock(a.seed),labourDays:w,seedRate:c.seedRate,daysPerHa:c.sowDays});seedSown=planted*c.seedRate;L.loss(a.seed,seedSown,'seed sown on actual planted hectares');}
  if(q===2){const w=work('harvest',planted*c.harvestDays,available*.60);harvested=Math.min(planted,w/c.harvestDays);gross=harvested*c.yield;L.produce(a.grain,gross);seedRetained=Math.min(L.stock(a.grain),Math.max(0,seedTarget-L.stock(a.seed)));L.transfer(a.grain,a.seed,seedRetained,L.route(H,H,RR.crop));}
  // One pooled local freight budget before optional hay collection. Route to city not certified.
  const localGrain=grain.filter(x=>x.habitat_id===H),localMeat=meat.filter(x=>x.habitat_id===H),foodReq=sum([...localGrain,...localMeat].map(x=>x.required));
  const possibleDispatch=sum([[a.grain,localGrain],[a.meat,localMeat]].map(([acct,ds])=>Math.min(L.stock(acct),sum(ds.map(x=>x.required))/(1-c.haulLoss))));
  const haul=work('food_freight',foodReq/(1-c.haulLoss)/c.haulRate,possibleDispatch/c.haulRate);
  let remaining=haul;const shipped={};
  for(const [key,ds] of [['grain',localGrain],['meat',localMeat]]){
   const req=sum(ds.map(x=>x.required)),kg=accessibleTransport({stock:L.stock(a[key]),required:req,workerDays:remaining,kgPerDay:c.haulRate,cap:Infinity,loss:c.haulLoss});remaining=Math.max(0,remaining-kg/c.haulRate);
   L.loss(a[key],kg*c.haulLoss,'conditional local freight loss');L.shared(a[key],ds,kg*(1-c.haulLoss));shipped[key]=kg;
  }
  // Pasture direct grazing and bounded conserved hay. Only collect toward winter
  // maintenance, not every theoretical surplus hectare; no crop-residue credit.
  const grossForage=b.land.pasture*c.forageYield*[0,.35,.45,.2][q],availableForage=grossForage*[0,.75,.85,.65][q];
  const currentGrass=Math.min(availableForage,feedNeed),hayPotential=Math.max(0,availableForage-currentGrass);
  L.produce(a.forage,currentGrass);
  const fd=L.demand('cattle_feed',cattle,H,RR.forage,feedNeed);L.shared(a.forage,[fd]);
  const winterHayTarget=mass(herd)*c.feedRate*91/(1-c.hayLoss)**(4-q),hayRequired=q===0?0:Math.max(0,winterHayTarget-L.stock(a.forage));
  const hayWork=work('hay_collect',hayRequired/c.hayRate,Math.min(available*.05,hayPotential/c.hayRate)),newHay=Math.min(hayRequired,hayPotential,hayWork*c.hayRate);
  L.produce(a.forage,newHay);
  minFeed=Math.min(minFeed,feedNeed?fd.satisfied/feedNeed:1,waterNeed?animalWater.satisfied/waterNeed:1,careReq?careDone/careReq:1);
  let renewal=null,harvestRaw=0;
  if(q===3){renewal=renew(herd,Math.min(1,minFeed));L.produce(a.live,renewal.production);L.loss(a.live,renewal.natural,'annual natural loss; never food');
   // Full annual nutrition and service AND all stage replacement are mandatory for harvest.
   // Autumn cohort surplus is available to following quarters, not pre-harvest freight.
   if(minFeed>=1-1e-9){harvestRaw=harvest(herd,quota(herd));L.convert(a.live,a.meat,harvestRaw,cp.edibleFraction);}
  }
  // Remaining labour expires; food freight is capped by actual available stock.
  L.loss(a.labor,L.stock(a.labor),'unused seasonal worker-day service');
  const result={period:L.p.id,days:d,workerDays:available,workConsumed:sum(L.p.allocations.filter(x=>x.account_id===a.labor).map(x=>x.amount)),workUnmet:sum(L.p.demands.filter(x=>x.resource_id===RR.labor).map(x=>x.unmet)),planted,harvested,gross,seedSown,seedRetained,seedClosing:L.stock(a.seed),grainClosing:L.stock(a.grain),rawWater:raw,rawTreated,waterReq,waterDelivered:sum([...localWater,...localDomestic,animalWater].map(x=>x.satisfied)),forageGross:grossForage,forageAccessible:availableForage,forageProduced:currentGrass+newHay,feedNeed,feedDelivered:fd.satisfied,waterNeed,animalWaterDelivered:animalWater.satisfied,careReq,careDone,minFeed,renewal,harvestRaw,stockBefore,stockAfter:mass(herd),adult:herd.a,young:herd.y,targetAdult:herd.targetA,targetYoung:herd.targetY,shipped,haulWorkerDays:haul,haulUsed:haul-remaining,brainSupply:0,fleshSupply:0};
  diagnostics.push(result);L.end();
 }
 L.l.diagnostics=diagnostics;
 const validation=L.validate(),totals={};
 for(const p of L.l.periods.slice(4))for(const dm of p.demands){const k=dm.population_id.startsWith('OWNER/human/')?'human':dm.population_id===cattle?'cattle':dm.population_id.startsWith('OWNER/grimlock/')?'grimlock':'illithid';const key=k+'|'+dm.resource_id,x=totals[key]??={required:0,satisfied:0,unmet:0,unknown:0};if(dm.required===null)x.unknown++;else{x.required+=dm.required;x.satisfied+=dm.satisfied;x.unmet+=dm.unmet;}}
 return {ledger:L.l,summary:{id:c.id,config:c,bounds:b,diagnostics,totals,validation,conditional_pass:false}};
}
