import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Ledger,R,makeHerd,renew,harvest,quota,mass,cropPlan,accessibleTransport,allocateShared,sum,DAYS,Q} from './lib/agriculture_v120a.mjs';
const rec='research/reconciliation/', read=p=>JSON.parse(fs.readFileSync(p,'utf8')),sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),mi=2.589988110336,write=process.argv.includes('--write');
const files=['v119w_mandatory_census','v119r_geographic_constraints','v119p_regional_bridge','v119c_wemic_prey','v119d_shared_prey','v119b_nutrition_assignments','v119b_reference_food_detail','v119z_forest_ecology','v119y_aquatic_ecology','v119x_gibberling_ecology'].map(x=>rec+x+'.json');
const [W,G,B,C,D,A,F,Z,Y,X]=files.map(read), inputs=[...files,'data/scoped_requirements_v119o.json'];
const base=new Map();for(const p of W.parts){if(p.pools||p.obligations||p.scope_groups){assert.equal(sha(p.path),p.sha256);inputs.push(p.path);}if(p.pools)for(const v of read(p.path).pools){assert(!base.has(v.id));base.set(v.id,v);}}
const prior=new Set([...Z.reference_register.map(x=>x.pool_id),...Y.reference_diet_register.map(x=>x.id)]);
const extra=new Set(['S0121','S0122','S0123','S0124','S0197','S0198','S0199','S0200','S0233','S0234','S0235','S0202','S0244','S0277','S0355','S0195','S0325']);
const candidate=p=>['temperate_land','wemic_steppe'].includes(p.region)||extra.has(p.profile)||p.taxon==='GROUP:HUMAN'&&!p.id.startsWith('OWNER/');
const scope=p=>candidate(p)&&!prior.has(p.id)&&!p.id.startsWith('OWNER/');
const poolMap=new Map(),altIndex={};
for(const s of W.scenarios){const path=rec+'v119w_alternative_'+s.id+'.json',m=read(path),p=m.patches.find(x=>x.path.includes('_pools_'));if(!p)continue;assert.equal(sha(p.path),p.sha256);inputs.push(path,p.path);const map=new Map(base);for(const op of read(p.path).operations){if(op.op==='remove')map.delete(op.id);else map.set(op.id,op.value);}poolMap.set(s.id,map);const changed=[...map.values()].filter(x=>scope(x)&&JSON.stringify(base.get(x.id))!==JSON.stringify(x));const removed=[...base.values()].filter(x=>scope(x)&&!map.has(x.id));if(changed.length||removed.length)altIndex[s.id]={manifest:path,patch:p.path,changed:changed.map(x=>({id:x.id,n:x.n})),removed:removed.map(x=>x.id)};}
const sources=[
{id:'MODEL',ref:'scripts/lib/agriculture_v120a.mjs; docs/AGRICULTURE_V120A.md',evidence:'conditional rates and routing, not verified capacity'},
{id:'CENSUS',ref:files[0],evidence:'owner fixed pools and exact disjoint allocations, immutable'},
{id:'GEO',ref:files[1]+'; '+files[2],evidence:'conditional geography and V119h fixed reservation charged in temperate land'},
{id:'HIST',ref:files[3]+'; '+files[4]+'; '+files[5]+'; '+files[6],evidence:'V119c/d stage and lion proxies; V119b per-individual diet rates; no old pool sums or sharing credits'},
{id:'FOREST',ref:files[7],evidence:'shared proportional allocation, preserve forest deficits and keys; prior scope excluded'},
{id:'AQUATIC',ref:files[8],evidence:'preserve aquatic failure, no cross-credit'},
{id:'MM',ref:'MM 2e TSR2140 1994 pp94–95,159–161,183,197–200,243,281,357; SHA256 '+W.source_sha256,evidence:'fresh extracted relevant prose (wemic, herd, orc, occupations, dwarf, gnome, halfling); historical table evidence only, no fresh page-image check'},
{id:'GRAIN',ref:'https://cei.ier.hit-u.ac.jp/English/events/documents/BritishGDPLongRun.pdf#page=36',evidence:'historical England net grain yields ~6.5–8.5 bushels/acre medieval; gross yield proxy not literal world value'},
{id:'SEED',ref:'https://www.bahs.org.uk/AGHR/ARTICLES/33n1a2.pdf',evidence:'historical seed/yield ratios vary; provisional 120 kg/ha'},
{id:'WORK',ref:'https://www.persee.fr/doc/hism_0982-1783_1997_num_12_1_1489',evidence:'historical hand cultivation, threshing and harvest season labour; exact chosen days are assumptions'},
{id:'STORAGE',ref:'https://www.fao.org/4/x5015e/x5015e01.htm',evidence:'storage loss depends on duration; no fixed empirical world rate'},
{id:'FORAGE',ref:'https://extension.okstate.edu/fact-sheets/supplementing-beef-cows',evidence:'modern cow dry matter intake 1.8–2.7% live mass/day; provisional 2.2%'},
];
const faces=Object.fromEntries(G.faces.map(x=>[x.id,x.area_sq_mi*mi])),humanReserve=W.owner.human_region_historical_agricultural_reservation_sq_mi*mi,freeArea=faces.temperate_mixed-humanReserve;
assert(freeArea>0);assert(B.moves.some(x=>x.id==='V119h:fixed_region'&&x.region==='temperate_land'));
const named=p=>p.profile==='S0470';const domestic=p=>p.profile==='V6A020';const wildHerd=p=>['C0100','C0101'].includes(p.profile);
const Wp=C.scenarios.find(x=>x.name==='reference').policy;
const old=new Map();for(const a of A)if(a.n>0&&a.kind!=='associated_individuals'){const f=F.find(f=>f.id===a.id&&f.n>0);if(f){const v={a,f};if(!old.has(a.profile)||a.id===a.profile)old.set(a.profile,v);}}
const H={farm:'conditional:free_farm',wild:'conditional:free_wild',urban:'conditional:free_urban',orc:'conditional:orc_city',mount:'conditional:mountain_settlements',cold:'conditional:cold_settlements',wet:'conditional:wetland_settlements',held:'conditional:ag_unassigned'},T=i=>'surface:face:wemic_range:tribe'+i;
const regions={farm:'temperate_land',wild:'temperate_land',urban:'temperate_land',orc:'temperate_land',mount:'mountain',cold:'cold_land',wet:'wetland',held:'UNASSIGNED_PRIME_REGION'};
const rate=(p,c)=>{
 const d={crop:0,forage:0,wild:0,managed:0}, oldRow=old.get(p.profile);let note='',unknown=false;
 if(p.stock_class!=='living_individual')return {diet:d,unknown:p.stock_class!=='nonliving_entity',note:'Nonliving/collective/egg obligations not current dietary individuals; retain original units and unresolved production'};
 if(named(p)){d.wild=(16+24+12*c.cubRation)*c.wemicRation*DAYS;return {diet:d,unknown:false,note:'V119c pride composition 16 male 24 female 12 cubs; V119c reference 7.5 kg/day adult-equivalent, 5.8 lion sensitivity, no Wemic mass inferred'};}
 if(wildHerd(p)){d.forage=p.n*(p.profile==='C0100'?400:80)*.02*DAYS;return {diet:d,unknown:false,note:'Protected mandatory encounter herd, adult-equivalent mass; no harvest/overlap credit'};}
 if(p.profile==='C0030'||p.profile==='C0108')return {diet:d,unknown:true,note:'Land lamprey / gopher diet and prey eligibility unresolved; no buffalo credit'};
 if(!oldRow)return {diet:d,unknown:true,note:'No same-profile historical dietary vector'};
 const {a,f}=oldRow, ratio=p.n/f.n*DAYS/365*(p.stage==='juvenile'?.5:1);
 for(const k of Object.keys(d))d[k]=f.annual[k]*ratio;
 const E=14*d.crop+7*d.forage+6*(d.wild+d.managed),s=a.source_diet||'';
 if(/carnivor|meat|blood/i.test(s)&&!/omnivor/i.test(s)){d.crop=0;d.forage=0;d.wild=E/6*(a.managed_eligible?.5:1);d.managed=E/6-d.wild;note='Source carnivore; split managed/wild conditional if eligible';}
 else if(/herbivor|vegetarian|plant/i.test(s)){d.crop=0;d.wild=0;d.managed=0;d.forage=E/7;note='Source plant diet; dry forage equivalent';}
 else if(/special|water|soil|energy|see below|nothing/i.test(s)||f.annual.fish>0||f.annual.plankton>0||f.annual.brain_victims>0){for(const k of Object.keys(d))d[k]=0;unknown=true;note='Special, aquatic or nonstandard diet not credited';}
 else note='Same-profile V119b proxy, no duplicate past cohort values; uncalibrated physiology';
 if(['S0233','S0234','S0235'].includes(p.profile)){d.crop=E*.85/14;d.forage=0;d.wild=E*.075/6;d.managed=E*.075/6;note+='; source plant-preferred omnivory; illustrative 85% crop energy';}
 if(p.profile==='S0354'){d.crop=0;d.forage=0;d.wild=E/12;d.managed=E/12;note+='; preserve historical 50/50 orc wild/managed energy split';}
 if(c.grainForward&&p.taxon==='GROUP:HUMAN'&&!unknown){d.crop=E*.8/14;d.wild=E*.05/6;d.managed=E*.15/6;d.forage=0;note+='; 80% crop, 5% wild and 15% managed energy sensitivity, same energy';}
 if(sum(Object.values(d))===0)unknown=true;
 return {diet:d,unknown,note,basis:a.id};
};
function loc(p){
 if(named(p))return T(Math.floor(Number(p.id.match(/pride(\d+)$/)[1])/30));
 if(p.region==='wemic_steppe')return T(0);
 if(p.region==='temperate_land'){
  if(p.profile==='S0354')return H.orc;
  if(domestic(p)||p.profile==='S0233')return H.farm;
  if(p.taxon==='GROUP:HUMAN'||p.profile==='S0325')return H.urban;
  if(p.site==='surface:anchor:temperate_settlement'||p.site==='surface:anchor:temperate_farm'||p.site==='surface_hyenas gnoll lair')return H.wild;
  return H.held;
 }
 if(p.region==='mountain')return H.mount;
 if(p.region==='cold_land')return H.cold;
 if(p.region==='wetland')return H.wet;
 return H.held;
}
const config=[
{id:'reference'},{id:'better_access',huntAccess:[.9,.95,.95,.9],transportKgDay:220,transportLoss:.02,routeCap:2e7},
{id:'higher_agriculture',cropYield:1100,forageYield:100000,pastureYield:120000,workerFraction:1,days:[65,65,40,65],cropSpring:12,cropHarvest:16},
{id:'expanded_seasonal_labour',workerFraction:1,otherWorkers:.25,days:[65,65,40,65]},
{id:'grain_forward',grainForward:true},
{id:'staffed_livestock',staffedHerd:true,workerFraction:1,otherWorkers:.25},
{id:'trade_and_shared_prey',trade:true,transportKgDay:220,routeCap:1e7},
{id:'recruitment_harvest_shock',shock:true,density:6,cropYield:500,forageYield:20000,pastureYield:30000,storeLoss:.05},
{id:'lion_ration',wemicRation:5.8},
{id:'productive_wemic',density:18,wemicRation:5.8,cubRation:.4,preyPolicy:'productive',huntAccess:[.85,.9,.9,.85],forageYield:100000},
{id:'human_disjoint',alt:'human_occupations_disjoint'},
{id:'ranks_additive',alt:'demographic_ranks_additive'},
{id:'tinker_distinct',alt:'tinker_colony_distinct'}
].map(c=>({density:12,preyPolicy:'reference',cubRation:.5,wemicRation:7.5,forageYield:40000,pastureYield:60000,cropYield:750,seedRate:120,workerFraction:.7,otherWorkers:0,days:[50,55,25,45],cropSpring:18,cropHarvest:24,storeLoss:.025,hayLoss:.06,transportKgDay:120,transportLoss:.05,routeCap:3e6,huntAccess:[.65,.85,.85,.65],trade:false,shock:false,...c}));
const holdText=['No verified settlement positions, soil or usable agricultural land, water, actual food routes, land tenure, worker skill/age/availability, draft animals, tools, irrigation, fuel, produce diversity or micronutrients','Other consumers, rotational fallow, pasture carrying capacity and water need remain uncalibrated; opening food/seed and support stocks not verified','No cross-credit to stipulated human/illithid/grimlock stock; no M2 changes; no physical placement or land/resource/territory credit','Wemic leadership, gestation and age/sex compatibility, real prey spatial distribution and survival remain unresolved; no mandatory herd is slaughtered','V119z and V119y scopes deliberately excluded, not fed by this ledger; no global integration yet'];
const run=(c)=>{
 const pools=[...(poolMap.get(c.alt)||base).values()].filter(scope);
 const reg=pools.map(p=>({...p,...rate(p,c),h:loc(p)}));
 const L=new Ledger('V120a:'+c.id,'V120a_agriculture',c.alt?altIndex[c.alt].manifest:files[0],sources);
 const hpop=new Map();for(const v of reg){if(!hpop.has(v.h))hpop.set(v.h,[]);hpop.get(v.h).push(v);}
 const totalsFor=(hs,k)=>sum(reg.filter(p=>hs.includes(p.h)).map(p=>p.diet[k]||0));
 const local=[H.farm,H.urban,H.orc,H.wild],external=[H.mount,H.cold,H.wet],use=c.trade?[...local,...external]:local;
 const targetCrop=totalsFor(use,'crop'),targetManaged=totalsFor(use,'managed'),targetWild=totalsFor(use,'wild');
 const cropArea=Math.min(freeArea*.15,1.5*targetCrop*1.2/(100*(c.cropYield-c.seedRate)));
 const cattleP={ma:300,my:100,youngFraction:.20,adultSurvival:.94,youngMaturationSurvival:.85,femaleFraction:.5,recruitsPerFemale:.7,edibleFraction:.6};
 const unit=makeHerd(1,cattleP);renew(unit);const yieldC=quota(unit)*cattleP.edibleFraction;assert(yieldC>0);
 const peasants=reg.filter(p=>domestic(p));assert(peasants.length===1);const farmer=peasants[0].id;
 const labourProviders=reg.filter(p=>p.h===H.farm&&domestic(p)||c.otherWorkers&&p.h===H.urban&&['V6A017','V6A018','V6A019','V6A021','V6A025','V6A030'].includes(p.profile)).map(p=>({pool:p.id,start:0,eligible:p.n,workers:Math.floor(p.n*(domestic(p)?c.workerFraction:c.otherWorkers))}));
 const workers=sum(labourProviders.map(p=>p.workers));
 // The staffed-herd sensitivity does not claim a new mandatory population; size the extra cattle to weakest seasonal labour.
 const staffedCap=Math.min(...c.days)*workers*.35*50/Q/1.3;
 const cattleN=Math.min(targetManaged/yieldC,freeArea*.35*10,c.staffedHerd?staffedCap:Infinity);
 const pastureArea=cattleN/10,wildArea=freeArea-cropArea-pastureArea;assert(wildArea>=0);
 L.habitat('surface:face:temperate_mixed:ringfenced_human','temperate_land',humanReserve,{note:'Historical reservation, excluded from all V120a production and labour'});
 for(const [key,id] of Object.entries(H))L.habitat(id,regions[key],key==='farm'?cropArea+pastureArea:key==='wild'?wildArea:null,{note:'Conditional budget only; preserve original sites, no inferred inhabited territory'});
 for(let i=0;i<8;i++)L.habitat(T(i),'wemic_steppe',faces.wemic_range/8,{note:'Equal provisional tribal production parcel; 30 pride IDs, not measured exclusive territory'});
 for(const p of reg)L.pop(p.id,p.h,p.n,p.role,{unit:p.stock_class==='living_individual'?'individual':'unit',original_unit:p.unit,census_interval:{pool_id:p.id,start:0,n:p.n},profile:p.profile,original_site:p.site,original_region:p.region,provenance:['CENSUS','HIST','MODEL']});
 for(const p of reg.filter(p=>p.unknown||[H.held,...external].includes(p.h)))L.l.holds.push({id:'HOLD:'+p.id,status:'unresolved',note:p.note+'; independent actual habitat/access unresolved',provenance:['CENSUS','MODEL']});
 for(let i=0;i<holdText.length;i++)L.l.holds.push({id:'HOLD:global:'+i,status:'unresolved',note:holdText[i],provenance:['MODEL']});
 for(const [k,v] of Object.entries(c))if(typeof v==='number')L.l.parameters.push({id:'PARAM:'+k,unit:'explicit model basis in docs',status:'provisional',value:v,lower:null,upper:null,provenance:['MODEL']});
 const acc=(h,r)=>h+'/'+r;const a=(h,r)=>acc(h,r);
 const foodH=[...Object.values(H),...Array.from({length:8},(_,i)=>T(i))];
 for(const h of foodH)for(const r of [R.crop,R.forage,R.wild,R.managed])L.addAccount(a(h,r),h,r,h===H.farm&&r===R.crop?targetCrop*.5:0);
 const seed='STOCK:free:seed',labor='STOCK:free:labour';
 const feasiblePlannedHa=Math.min(cropArea*100*2/3,workers*c.days[1]*.6/c.cropSpring,workers*c.days[2]*.6/c.cropHarvest), seedTarget=feasiblePlannedHa*c.seedRate;
 L.addAccount(seed,H.farm,R.crop,seedTarget);L.addAccount(labor,H.farm,R.labor);
 const herdGroups=[];function addHerd(h,r,name,n,p){const id='SUPPORT:'+h+':'+name,herd=makeHerd(n,p),account=a(h,r);L.pop(id,h,n,'additional_expected_support',{provenance:['HIST','MODEL']});L.addAccount(account,h,r,mass(herd),id);herdGroups.push({h,r,id,account,herd,feed:1,feedParts:[],annualQuota:0,annual:null});}
 const preyP=C.scenarios.find(x=>x.name===c.preyPolicy).policy;
 for(let i=0;i<8;i++){const area=faces.wemic_range/8;for(const [r,name,ma,my] of [[R.liveBuff,'buffalo',400,140],[R.liveAnt,'antelope',80,30]])addHerd(T(i),r,name,area*c.density/2,{...preyP,ma,my});}
 for(const [r,name,ma,my] of [[R.liveBuff,'buffalo_functional',400,140],[R.liveAnt,'antelope_functional',80,30]])addHerd(H.wild,r,name,wildArea*3/2,{...Wp,ma,my});
 addHerd(H.farm,R.liveCattle,'cattle_analogue',cattleN,cattleP);
 const diag=[],season=[.1,.35,.35,.2],plantAccess=[.55,.85,.85,.65],harvestSeason=[.2,.3,.3,.2];
 let planted=0;
 const demandBy=(h,r,ds)=>ds.filter(d=>d.habitat_id===h&&d.resource_id===r&&d.required!==null);
 for(let t=0;t<8;t++){const q=t%4,y=Math.floor(t/4),shock=c.shock&&y===1; L.begin(t);
  const ds=[];for(const p of reg){for(const [k,n] of Object.entries(p.diet))if(n>0)ds.push(L.demand(k,p.id,p.h,R[k],n/4));if(p.unknown)ds.push(L.demand('unknown',p.id,p.h,R.unknown,null));}
  const laborAvail=workers*c.days[q];L.produce(labor,laborAvail);
  // Existing service slot is charged once; labour source is explicit subset, not new people.
  const laborUse=(label,required,cap)=>{const d=L.demand(label,farmer,H.farm,R.labor,required),n=Math.min(required,cap,L.stock(labor));L.shared(labor,[d],n);return n;};
  for(const h of foodH){const s=a(h,R.crop),f=a(h,R.forage),m=a(h,R.managed),w=a(h,R.wild);L.loss(s,L.stock(s)*c.storeLoss,'seasonal grain storage loss');L.loss(f,L.stock(f)*(h===H.farm?c.hayLoss:1),'hay spoilage or wild forage turnover');L.loss(m,L.stock(m),'perishable meat turnover');L.loss(w,L.stock(w),'perishable wild meat turnover');}
  L.loss(seed,L.stock(seed)*c.storeLoss,'seed storage loss');
  let cropHa=0,gross=0,seedSown=0;
  if(q===1){const work=laborUse('sowing',cropArea*100*c.cropSpring,Math.min(laborAvail*.6,feasiblePlannedHa*c.cropSpring,L.stock(seed)/c.seedRate*c.cropSpring));planted=cropPlan({areaHa:feasiblePlannedHa,seedKg:L.stock(seed),labourDays:work,seedRate:c.seedRate,daysPerHa:c.cropSpring});seedSown=planted*c.seedRate;L.loss(seed,seedSown,'seed sown on cultivated hectares');}
  if(q===2){const work=laborUse('reaping',planted*c.cropHarvest,laborAvail*.6);cropHa=Math.min(planted,work/c.cropHarvest);gross=cropHa*c.cropYield*(shock?.6:1);L.produce(a(H.farm,R.crop),gross);const reserved=Math.min(L.stock(a(H.farm,R.crop)),Math.max(0,seedTarget-L.stock(seed)));L.transfer(a(H.farm,R.crop),seed,reserved,L.route(H.farm,H.farm,R.crop));}
  const cattle=herdGroups.find(h=>h.h===H.farm);const herdLaborReq=(cattle.herd.a+cattle.herd.y)*Q/50;
  const shepherd=laborUse('herding',herdLaborReq,laborAvail*.35),care=herdLaborReq?Math.min(1,shepherd/herdLaborReq):1;
  const hdiag=[];
  for(const h of [...Array.from({length:8},(_,i)=>T(i)),H.wild,H.farm]){
   const gs=herdGroups.filter(g=>g.h===h),area=h===H.farm?pastureArea:h===H.wild?wildArea:faces.wemic_range/8;
   const grossGrass=area*(h===H.farm?c.pastureYield:c.forageYield)*season[q]*(shock?.65:1), grass=grossGrass*plantAccess[q];
   L.produce(a(h,R.forage),grossGrass);L.loss(a(h,R.forage),grossGrass-grass,'seasonally inaccessible dry forage');
   const localD=demandBy(h,R.forage,ds),feeding=gs.map(g=>L.demand('forage',g.id,h,R.forage,mass(g.herd)*(h===H.farm?.022:.02)*Q));
   // Wild forage no carry; farm pasture/hay shared, conditional care limits use.
   L.shared(a(h,R.forage),[...localD,...feeding],L.stock(a(h,R.forage))*(h===H.farm?care:1));
   for(const [i,g] of gs.entries()){
    const fed=feeding[i].required?feeding[i].satisfied/feeding[i].required:1;g.feedParts.push(fed);
    if(q===0){g.feed=y===0?1:sum(g.feedParts.slice(-5,-1))/4;g.feedParts=[fed];g.annual=renew(g.herd,g.feed,shock?.5:1);L.produce(g.account,g.annual.production);L.loss(g.account,g.annual.natural,'annual natural mortality');g.annualQuota=quota(g.herd);}
    hdiag.push({id:g.id,opening_feed_required_kg:feeding[i].required,forage_fed_kg:feeding[i].satisfied,opening_stage_event:q===0?g.annual:null,year_quota_raw_kg:g.annualQuota,harvest_raw_kg:0,gross_forage_kg:grossGrass,accessible_forage_kg:grass,feed_fraction:fed});
   }
  }
  // Harvest one live-stock quota, never a second resource stock. Preserve protected competitors in wemic budgets.
  function take(h,amount,share,feedScale=1){
   const groups=herdGroups.filter(g=>g.h===h),yieldFactor=groups[0].herd.edibleFraction,cap=groups.map(g=>Math.min(quota(g.herd),g.annualQuota*harvestSeason[q]*share*feedScale));
   const raw=allocateShared(cap,Math.min(sum(cap),amount/yieldFactor));let made=0;
   for(const [i,g] of groups.entries()){let kg=harvest(g.herd,raw[i]);if(kg>0){L.convert(g.account,a(h,h===H.farm?R.managed:R.wild),kg,yieldFactor);hdiag.find(x=>x.id===g.id).harvest_raw_kg+=kg;made+=kg*yieldFactor;}}
   return made;
  }
  // Wemic: explicit 30 prides per tribal parcel. Inaccessible annual quota is not food.
  const wstats=[];
  for(let i=0;i<8;i++){const h=T(i),gs=herdGroups.filter(g=>g.h===h),needs=demandBy(h,R.wild,ds),req=sum(needs.map(d=>d.required));
   const feed=Math.min(...gs.map(g=>g.feedParts.at(-1))),access=c.huntAccess[q]*(.8+.4*i/7),share=preyP.wemicShare;
   const produced=take(h,req,share,Math.min(1,access)*feed);L.shared(a(h,R.wild),needs);
   // Other predators not named receive no food credit; protect/remove reserved share.
   const reserve=(1-share)*(c.trade?.5:1);
   for(const g of gs){const raw=Math.min(quota(g.herd),g.annualQuota*harvestSeason[q]*reserve);const kg=harvest(g.herd,raw);L.loss(g.account,kg,'protected competing predator off-take; not focal food');hdiag.find(x=>x.id===g.id).competing_raw_kg=kg;}
   if(c.trade)take(h,sum(demandBy(H.orc,R.wild,ds).map(d=>d.unmet))+sum(demandBy(H.mount,R.wild,ds).map(d=>d.unmet)),(1-share)*.5,Math.min(1,access)*feed);
   wstats.push({tribe:i,required:req,delivered:sum(needs.map(d=>d.satisfied)),potential_direct:sum(gs.map(g=>g.annualQuota*harvestSeason[q]*share*g.herd.edibleFraction)),territory_area_km2:faces.wemic_range/8,access_factor:Math.min(1,access),meat_produced:produced});
  }
  const wildGroups=herdGroups.filter(g=>g.h===H.wild),wildReq=totalsFor(use,'wild')/4;
  take(H.wild,wildReq,.6,Math.min(...wildGroups.map(g=>g.feedParts.at(-1)))*c.huntAccess[q]);
  const mreq=targetManaged/4;take(H.farm,mreq,1,care*cattle.feedParts.at(-1));
  for(const h of [H.farm,H.wild])for(const r of [R.crop,R.wild,R.managed])L.shared(a(h,r),demandBy(h,r,ds));
  // Dispatch from shared store once; debit same finite transport labour, explicit losses.
  const remoteReq=sum(ds.filter(d=>[H.urban,H.orc,...(c.trade?external:[])].includes(d.habitat_id)&&[R.crop,R.wild,R.managed].includes(d.resource_id)&&d.required!==null).map(d=>d.unmet));
  const transport=[];function send(src,dst,r,required,allow){
   if(!allow||required<=0)return;
   const from=a(src,r),to=a(dst,r),kg=accessibleTransport({stock:L.stock(from),required,workerDays:L.stock(labor),kgPerDay:c.transportKgDay,cap:c.routeCap,loss:c.transportLoss});
   const d=L.demand('haul:'+src+'>'+dst+':'+r,farmer,H.farm,R.labor,required/(1-c.transportLoss)/c.transportKgDay);
   L.shared(labor,[d],kg/c.transportKgDay);
   if(kg>0){L.transfer(from,to,kg,L.route(src,dst,r,c.routeCap));L.loss(to,kg*c.transportLoss,'transport loss');}
   transport.push({src,dst,r,requested_delivered_kg:required,dispatched_kg:kg,delivered_kg:kg*(1-c.transportLoss),worker_days:kg/c.transportKgDay});
  }
  // Proportional destination shortages determine requested deliveries (explicit priority farm before town).
  for(const src of [H.farm,H.wild,...(c.trade?Array.from({length:8},(_,i)=>T(i)):[])])for(const r of [R.crop,R.managed,R.wild]){
   const dests=(src.startsWith('surface:face:wemic_range')?[H.orc,H.mount]:[H.farm,H.urban,H.orc,...(c.trade?external:[])]).filter(h=>h!==src);
   const demands=dests.map(h=>sum(demandBy(h,r,ds).map(d=>d.unmet)));
   const cap=Math.min(L.stock(a(src,r))*(1-c.transportLoss),L.stock(labor)*c.transportKgDay*(1-c.transportLoss));const allowed=allocateShared(demands,cap);
   for(const [i,h] of dests.entries()){if(demands[i]>0){send(src,h,r,Math.min(demands[i],allowed[i]),true);L.shared(a(h,r),demandBy(h,r,ds));}}
  }
  // Unknown access (outside conditional routes) cannot receive supply.
  for(const h of [H.farm,H.wild,...Array.from({length:8},(_,i)=>T(i))])if(h!==H.farm)L.loss(a(h,R.forage),L.stock(a(h,R.forage)),'inaccessible seasonal forage turnover');
  // Conditional hay/crop storage cap, measured closing stocks; no accumulation of labour/service or meat.
  L.loss(a(H.farm,R.forage),Math.max(0,L.stock(a(H.farm,R.forage))-pastureArea*c.pastureYield*.25),'hay capacity and inaccessible forage');
  for(const h of foodH)for(const r of [R.wild,R.managed])L.loss(a(h,r),L.stock(a(h,r)),'unconsumed perishable meat');
  L.loss(a(H.farm,R.crop),Math.max(0,L.stock(a(H.farm,R.crop))-targetCrop*.75),'grain storage capacity overflow');
  L.loss(labor,L.stock(labor),'unused seasonal worker-days');
  for(const g of herdGroups){const d=hdiag.find(x=>x.id===g.id);d.closing_biomass_kg=mass(g.herd);d.closing_adults=g.herd.a;d.closing_young=g.herd.y;d.target_adults=g.herd.targetA;d.target_young=g.herd.targetY;assert(Math.abs(L.stock(g.account)-mass(g.herd))<=1e-7*Math.max(1,mass(g.herd)));}
  diag.push({period:L.p.id,ordinal:t,labour_available: laborAvail,workers,cropPlantedHa:planted,cropHarvestedHa:cropHa,seedSownKg:seedSown,cropGrossKg:gross,grainClosingKg:L.stock(a(H.farm,R.crop)),seedClosingKg:L.stock(seed),herdCareFraction:care,remoteFoodPreDispatchKg:remoteReq,minimumRemoteHaulDays:remoteReq/(1-c.transportLoss)/c.transportKgDay,transport,wstats,herds:hdiag});
  L.end();
 }
 const valid=L.validate(),totals={};for(const p of L.l.periods)for(const d of p.demands){const key=[Math.floor(p.ordinal/4),d.habitat_id,d.resource_id,d.population_id.startsWith('SUPPORT:')?'support':'mandatory'].join('|'),v=totals[key]??={required:0,satisfied:0,unmet:0,unknown:0,minFraction:1};if(d.required===null)v.unknown++;else{v.required+=d.required;v.satisfied+=d.satisfied;v.unmet+=d.unmet;if(d.required>0)v.minFraction=Math.min(v.minFraction,d.satisfied/d.required);}}
 L.l.model_diagnostics=diag; const path=rec+'v120a_ledger_'+c.id+'.json.gz',buf=zlib.gzipSync(JSON.stringify(L.l),{level:9});if(write)fs.writeFileSync(path,buf);else assert(buf.equals(fs.readFileSync(path)),path+' replay differs');
 const summary={id:c.id,config:c,ledger:path,sha256:crypto.createHash('sha256').update(buf).digest('hex'),scope_pools:reg.length,scope_living:sum(reg.filter(p=>p.stock_class==='living_individual').map(p=>p.n)),land:{face:faces.temperate_mixed,human_ringfence:humanReserve,free:freeArea,crop:cropArea,pasture:pastureArea,wild:wildArea,wemic:faces.wemic_range},workers,labourProviders,feasiblePlannedHa,seedTarget,staffedHerdCap:staffedCap,targetCrop,targetManaged,targetWild,cattleN,wildSupportOpeningN:wildArea*3,wemicSupportOpeningN:faces.wemic_range*c.density,cattleIdealYieldKgPerHead:yieldC,totals,validation:valid,conditional_pass:valid.all_finite_demands_met&&valid.unresolved_holds===0&&diag.slice(4).every(x=>x.herds.every(g=>g.closing_adults>=g.target_adults-1e-8&&g.closing_young>=g.target_young-1e-8))};
 const yr=diag.slice(4), wr=sum(yr.flatMap(d=>d.wstats.map(w=>w.required))),wf=sum(yr.flatMap(d=>d.wstats.map(w=>w.delivered))),wp=sum(yr.flatMap(d=>d.wstats.map(w=>w.potential_direct)));
 summary.bounds={wemic_required_kg:wr,wemic_delivered_kg:wf,wemic_potential_kg:wp,wemic_worst_tribe_quarter:Math.min(...yr.flatMap(d=>d.wstats.map(w=>w.delivered/w.required))),wemic_ideal_area_km2:wp?faces.wemic_range*wr/wp:null,wemic_ideal_seasonal_area_km2:yr.every(d=>sum(d.wstats.map(w=>w.potential_direct))>0)?Math.max(...yr.map(d=>faces.wemic_range*sum(d.wstats.map(w=>w.required))/sum(d.wstats.map(w=>w.potential_direct)))):null,grain_net_ideal_ha:targetCrop/(c.cropYield-c.seedRate),grain_ideal_rotational_arable_ha:1.5*targetCrop/(c.cropYield-c.seedRate),grain_planned_ha:cropArea*100,worker_sow_needed:cropArea*100*2/3*c.cropSpring/(c.days[1]*.6),worker_harvest_needed:cropArea*100*2/3*c.cropHarvest/(c.days[2]*.6),ideal_managed_support_cattle:targetManaged/yieldC,ideal_managed_pasture_km2:targetManaged/yieldC/10,herd_workers_needed_peak:Math.max(...yr.map(d=>d.herdCareFraction>0?d.workers/d.herdCareFraction:0)),minimum_remote_haul_days:sum(yr.map(d=>d.minimumRemoteHaulDays)),actual_haul_days:sum(yr.flatMap(d=>d.transport.map(v=>v.worker_days))),crop_gross_kg:sum(yr.map(d=>d.cropGrossKg)),crop_seed_sown_kg:sum(yr.map(d=>d.seedSownKg)),
 wemic_opening_biomass_kg_km2:sum(herdGroups.filter(g=>g.h.startsWith('surface:face:wemic_range')).map(g=>g.herd.targetA*g.herd.ma+g.herd.targetY*g.herd.my))/faces.wemic_range,
 wemic_peak_closing_biomass_kg_km2:Math.max(...yr.map(d=>sum(d.herds.filter(g=>g.id.includes('wemic_range')).map(g=>g.closing_biomass_kg))/faces.wemic_range)),
 wemic_historical_biomass_cap_kg_km2:c.preyPolicy==='productive'?4500:3000,
 geographic_production_bounds: Object.fromEntries([...local,...external,H.held].map(h=>{const crop=totalsFor([h],'crop'),managed=totalsFor([h],'managed');return [h,{crop_kg:crop,ideal_rotational_arable_ha:1.5*crop/(c.cropYield-c.seedRate),managed_kg:managed,ideal_cattle:managed/yieldC,ideal_pasture_km2:managed/yieldC/10}];})),
 grain_open_assessment_kg:L.l.periods[4].stocks.find(x=>x.id===a(H.farm,R.crop)).opening,
 grain_close_assessment_kg:L.l.periods[7].stocks.find(x=>x.id===a(H.farm,R.crop)).closing};
 console.log(c.id,'pools',reg.length,'workers',workers,'crop ha',Math.round(cropArea*100),'crop gross Y1',Math.round(sum(diag.slice(4).map(x=>x.cropGrossKg))), 'wemic fed',Math.round(sum(diag.slice(4).flatMap(x=>x.wstats.map(w=>w.delivered)))), 'PASS',false);return {summary,reg};
};
const results=config.map(run), reference=results[0].reg;assert(results.every(x=>!x.summary.conditional_pass));assert.equal(reference.filter(p=>p.profile==='S0470').length,240);assert(reference.filter(p=>p.profile==='S0470').every(p=>p.n===52));
const relevant=new Set(reference.map(p=>p.profile).filter(Boolean)),holds=W.parts.filter(p=>p.obligations).flatMap(p=>read(p.path).obligations.filter(o=>(o.refs||[]).some(r=>relevant.has(r)||[...relevant].some(id=>String(r).startsWith(id+':')||String(r).startsWith(id+'/')))).map(o=>({...o,part:p.path})));
const manifest={version:'V120a',scope:'M3 Prompt 12 only; no M2 changes; existing aquatic/forest scopes excluded; all scenario ledgers mutually exclusive',source_sha256:W.source_sha256,sources,inputs:[...new Set(inputs)].map(path=>({path,sha256:sha(path)})),reference_register:reference.map(p=>({id:p.id,n:p.n,profile:p.profile,taxon:p.taxon,stock_class:p.stock_class,unit:p.unit,original_site:p.site,original_region:p.region,h:p.h,diet:p.diet,unknown:p.unknown,note:p.note,basis:p.basis,source:p.source})),excluded_prior_candidates:[...base.values()].filter(p=>candidate(p)&&prior.has(p.id)).map(p=>({id:p.id,n:p.n,profile:p.profile,owner:Z.reference_register.some(x=>x.pool_id===p.id)?'V119z':'V119y'})),owner:W.owner,all_alternatives:W.scenarios.map(x=>x.id),scope_alternatives:altIndex,inherited_holds:holds,scenarios:results.map(x=>x.summary),physical_placement_verified:false,resource_credit_authorized:false,area_credit_authorized:false,global_census_changed:false,prior_forest_aquatic_failures_preserved:true,stop_before_prompt_13:true};
const path=rec+'v120a_agriculture.json',data=JSON.stringify(manifest)+'\n';if(write)fs.writeFileSync(path,data);else assert.equal(data,fs.readFileSync(path,'utf8'),'manifest replay differs');
