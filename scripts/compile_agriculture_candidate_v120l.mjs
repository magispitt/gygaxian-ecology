// R4 local conditional periodic witness using the existing GE-RESOURCE-1 assembler.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {Ledger, R, makeHerd, renew, quota, harvest, mass, sum} from './lib/agriculture_v120a.mjs';
const root='research/reconciliation/', read=p=>JSON.parse(p.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(p)):fs.readFileSync(p)),
 sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'), write=process.argv.includes('--write');
const planPath=root+'v120l_agriculture_candidate.json', P=read(planPath), F=read(root+'v120f_free_agriculture.json'), W=read(root+'v119w_mandatory_census.json'),
 E=read(root+'v120e_owner_economy.json'), freeParent=read(F.scenarios[3].ledger), ownerParent=read(E.scenarios[2].ledger);
const census=new Map(W.parts.filter(x=>x.pools).flatMap(x=>read(x.path).pools.map(p=>[p.id,p])));
const DAYS=[91,91,91,92], crops=[['cereal',14,2,3],['pulse',14,3,1],['oilseed',24,2,1]],
 energy='RES:V120l_human_animal_energy',dairy='RES:V120l_preserved_dairy',milk='RES:V120l_net_milk',rawW='RES:V120l_raw_water',potable='RES:potable_water';
const near=(a,b,desc='')=>assert.ok(Math.abs(a-b)<=1e-4+1e-8*Math.max(1,Math.abs(a),Math.abs(b)),desc+': '+a+' != '+b);
const tiny=x=>Math.max(0,x);
export function run(id,t,s,hab,providers,parent,owner,extension=null){
 const scopeCensus=extension?.census??census;
 assert(s.success);const cfg=t.config,qrs=s.quarters, N=s.herd, land=s.land;
 const L=new Ledger('V120l:'+id,'V120l:R4:conditional_local:'+id,'V119w',[{id:'MODEL',ref:planPath,evidence:'Conditional mass/time replay; sources/assumptions in V120l report. No actual allocation or new acreage.'},{id:'CENSUS',ref:root+'v119w_mandatory_census.json',evidence:'Unchanged original population pools and identity intervals'}]);
 if(extension)L.l.sources.push({id:'R6',ref:extension.planPath,evidence:'Conditional support cohort and service rates; not primary evidence or approved policy'});
 L.habitat(hab,owner?'stipulated_human_region':'free_settlements',land.total,{conditional:true,verified:false,subparcels:land});
 const city='uncredited:mountain';
 if(owner)L.habitat(city,'stipulated_human_region',null,{conditional:true,verified:false});
 for(const [r,unit] of [[energy,'MJ'],[dairy,'kg_edible_wet'],[milk,'litre'],[rawW,'litre'],[potable,'litre']])L.l.resources.push({id:r,unit,kind:'physical',provenance:['MODEL']});
 for(const [n] of crops)L.l.resources.push({id:'RES:V120l_crop:'+n,unit:'kg_dry',kind:'physical',provenance:['MODEL']});
 const parentPop=new Map(parent.populations.map(p=>[p.id,p]));
 const ids=parent.populations.filter(p=>(p.habitat_id===hab||owner&&p.habitat_id===city&&p.id==='OWNER/human/city_captives')&&(!p.id.startsWith('SUPPORT:')||extension?.supportIds.includes(p.id))).map(p=>p.id);
 for(const pr of providers){assert(ids.includes(pr.pool));assert(scopeCensus.get(pr.pool).stage!=='juvenile');assert(pr.start+pr.workers<=scopeCensus.get(pr.pool).n);}
 assert.equal(new Set(providers.map(p=>p.pool)).size,providers.length);
 for(const i of ids){
  const p=parentPop.get(i);const orig=scopeCensus.get(i);assert(orig);
  L.pop(i,p.habitat_id,p.quantity,p.role,{...(extension?.supportIds.includes(i)?{nonmandatory:true}:{census_interval:p.census_interval??{pool_id:i,start:0,n:orig.n}}),original_unit:p.original_unit,provenance:extension?.supportIds.includes(i)?['R6','MODEL']:['CENSUS','MODEL']});
 }
 const support='SUPPORT:V120l:'+id+':cattle';L.pop(support,hab,N,'conditional_additional_support',{nonmandatory:true});
 if(extension)L.l.resources.push({id:'RES:V120n_housing_material',unit:'kg_dry',kind:'physical',provenance:['R6']});
 const worker=providers[0].pool, herd=makeHerd(N,{ma:300,my:100,youngFraction:.2,adultSurvival:cfg.adult_survival,youngMaturationSurvival:cfg.maturation,recruitsPerFemale:cfg.recruit,femaleFraction:.5,edibleFraction:cfg.edible});
 const acc=(n,r,opening=0,owner=null)=>{const key='STOCK:V120l:'+id+':'+n;L.addAccount(key,hab,r,opening,owner);return key;};
 const cropAcc=crops.map(([n])=>{const r='RES:V120l_crop:'+n,prev=qrs[3].crops[n];return {r,raw:acc(n+':raw',r,prev.raw),seed:acc(n+':seed',r,prev.seed),food:acc(n+':food',r,prev.food)};});
 const prev=qrs[3], me=acc('meat',R.managed,prev.meat), da=acc('dairy',dairy,prev.dairy), ml=acc('milk',milk), en=acc('human_animal_MJ',energy), fresh=acc('fresh_forage',R.forage),hay=acc('hay',R.forage,prev.hay), live=acc('live',R.liveCattle,mass(herd),support),raw=acc('raw_water',rawW),pot=acc('water',potable);
 const workAcc=providers.map(p=>acc('time:'+p.pool,R.labor,0,p.pool));
 const initial=new Map(L.closing);
 const fill=(a,ds,r)=>{for(const dm of ds)L.allocate(a,dm,Math.min(L.stock(a),dm.unmet),L.route(hab,hab,r));};
 L.l.holds.push({id:'HOLD:V120l:'+id+':physical',status:'unresolved',note:'Conditional local producer parcel, field-to-recipient access, tool/traction, crop variety, milk processing/storage and water infrastructure unverified',provenance:['MODEL']},
 {id:'HOLD:V120l:'+id+':nutrition',status:'unresolved',note:'Energy/rough protein/fat proxy only; real micronutrients, bioavailability, age-specific health and labour energy unknown',provenance:['MODEL']},
 {id:'HOLD:V120l:'+id+':global',status:'unresolved',note:'Other settlements, wild food, specialized and demographic obligations remain in V120h/V120k; no additional credit or interregional transfer',provenance:['MODEL']});
 if(owner)L.l.holds.push({id:'HOLD:V120l:owner:stationarity',status:'unresolved',note:'Exact 16.4M counts (city 4000 nested, separately held), demographic nonstationarity, specialized illithid/grimlock requirements and alternate city interpretation remain',provenance:['MODEL']});
 const out=[];
 for(let t0=0;t0<8;t0++){
  const q=t0%4,d=DAYS[q],row=qrs[q], par=parent.periods[4+q];L.begin(t0);L.p.days=d;
  let known=[],held=[],animalHuman=[],animalOther=[],externalForage=[],water=[],cropDm=crops.map(()=>[]);
  // Exact historical local population IDs, preserving known/unquantified outside-R4
  // requirements as unallocated. Energy substitutions only for humans.
  const group=new Map();
  function add(k,p,n){const x=group.get(k)??{p,n:0};x.n+=n;group.set(k,x);}
  for(const x of par.demands.filter(x=>ids.includes(x.population_id))){
   if(x.resource_id===R.labor)continue;
   const p=parentPop.get(x.population_id),h=p.habitat_id,hu=scopeCensus.get(p.id)?.taxon==='GROUP:HUMAN';
   if([R.crop,R.managed,potable].includes(x.resource_id)||extension?.externalForage&&x.resource_id===R.forage){
    let n=x.required;
    // owner parent already uses 95% crop share, free parent is V120f plant-forward.
    assert(Number.isFinite(n));
    const key=p.id+'|'+x.resource_id;add(key,p,n);continue;
   }
   // Other demands in current candidate locality explicitly unresolved.
   if(!L.l.resources.some(r=>r.id===x.resource_id)){const r=parent.resources.find(r=>r.id===x.resource_id);assert(r);L.l.resources.push({...r,provenance:['MODEL']});}
   held.push(L.demand('held:'+x.id,p.id,h,x.resource_id,x.required));
  }
  for(const [key,{p,n}] of group){
   const resource=key.split('|').at(-1),hu=!extension?.massDietIds?.includes(p.id)&&(scopeCensus.get(p.id)?.taxon==='GROUP:HUMAN'||extension?.energyDietIds?.includes(p.id))&&!(resource===R.managed&&extension?.meatOnlyIds?.includes(p.id)),local=p.habitat_id===hab;
   if(resource===R.crop){
    for(let i=0;i<3;i++){
     const need=hu?n*14*cfg.energy_fractions[i]/crops[i][1]:i===0?n:0;if(need===0)continue;
     const dm=L.demand('crop:'+crops[i][0],p.id,p.habitat_id,cropAcc[i].r,need);(local?cropDm[i]:held).push(dm);if(local)known.push(dm);
    }
   } else if(resource===R.managed){
    const dm=L.demand(hu?'animal_energy':'managed_meat',p.id,p.habitat_id,hu?energy:R.managed,hu?n*6:n);
    if(local){(hu?animalHuman:animalOther).push(dm);known.push(dm);}else held.push(dm);
   } else if(resource===R.forage){
    const dm=L.demand('external_forage',p.id,p.habitat_id,R.forage,n);if(local){externalForage.push(dm);known.push(dm);}else held.push(dm);
   } else{
    const dm=L.demand('water',p.id,p.habitat_id,potable,n);if(local){water.push(dm);known.push(dm);}else held.push(dm);
   }
  }
  // Crop accounting. Dry raw, seed and processed food remain distinct accounts.
  const loss=(a,rate,label)=>L.loss(a,L.stock(a)*rate,label);
  const route=r=>L.route(hab,hab,r);
  let team=0, cropWork=0, dispatch=0,reapWork=0;
  for(let i=0;i<3;i++){
   const [n,mj,hq,pq]=crops[i],a=cropAcc[i],cp=row.crops[n],ha=s.crop_ha[n];
   loss(a.raw,cfg.raw_loss,'unprocessed dry storage loss');loss(a.seed,cfg.seed_loss,'seed storage loss');loss(a.food,cfg.food_loss,'edible crop storage loss');
   if(q===pq){L.loss(a.seed,ha*cfg.seed[i],'seed sown');cropWork+=ha*cfg.prep;team+=ha*cfg.passes/cfg.team_ha_day;}
   if(q===hq){L.produce(a.raw,ha*cfg.yields[i]);cropWork+=ha*cfg.reap[i];reapWork+=ha*cfg.reap[i];}
   if(q===(pq+1)%4)cropWork+=ha*cfg.weed;
   cropWork+=cp.process/cfg.thresh;
   L.transfer(a.raw,a.seed,cp.seedadd,route(a.r));L.transfer(a.raw,a.food,cp.process-cp.seedadd,route(a.r));
   const need=sum(cropDm[i].map(x=>x.required));near(need,row.need_crop_kg[n],'crop pool sum');
   const sent=need/(1-cfg.field_loss);dispatch+=sent;L.loss(a.food,sent-need,'local food movement loss');
   fill(a.food,cropDm[i],a.r);
   near(L.stock(a.raw),cp.raw,'raw closure');near(L.stock(a.seed),cp.seed,'seed closure');near(L.stock(a.food),cp.food,'food closure');
   assert(L.stock(a.raw)+L.stock(a.seed)+L.stock(a.food)<=ha*cfg.yields[i]*cfg.storage_fraction+1e-4+1e-8*ha*cfg.yields[i]);
  }
  assert(team<=N*cfg.draft_share*.5*cfg.team_days[q]+1e-4);assert(reapWork<=t.work.reap_window[q]+1e-4);
  // Renewal and animal by-products. Fully fed at periodic preceding state.
  let liveHarvest=0,ev=null;
  if(q===1){ev=renew(herd,1);L.produce(live,ev.production);L.loss(live,ev.natural,'natural mortality (not harvested)');assert(ev.targetGapA<1e-6&&ev.targetGapY<1e-6);liveHarvest=harvest(herd,quota(herd));}
  const grossMeat=liveHarvest*cfg.edible,netMilk=(q===1||q===2)?N*s.stage.net_milk_l_head*.5:0;
  const peak=q===1?N*(300*s.stage.post_adult+100*s.stage.post_young):N*260;
  const forageNeed=peak*.022*d+netMilk+team*2*1.32;
  const forageGross=land.pasture*cfg.forage_yield*[.1,.35,.35,.2][q],accessible=forageGross*[.55,.85,.85,.65][q];
  loss(hay,cfg.hay_loss,'hay storage loss');L.produce(fresh,forageGross);L.loss(fresh,forageGross-accessible,'inaccessible forage');
  const feed=L.demand('livestock_forage',support,hab,R.forage,forageNeed);known.push(feed);
  L.allocate(hay,feed,row.hay_feed,route(R.forage));L.allocate(fresh,feed,tiny(forageNeed-row.hay_feed),route(R.forage));L.transfer(fresh,hay,row.hay_cut,route(R.forage));
  const externalNeed=sum(externalForage.map(d=>d.required)),externalSent=externalNeed/(1-cfg.field_loss);
  if(externalNeed){L.loss(hay,externalSent-externalNeed,'external hay delivery loss');fill(hay,externalForage,R.forage);dispatch+=externalSent;}
  L.loss(fresh,L.stock(fresh),'unused forage expires');near(L.stock(hay),row.hay);
  near(herd.a,herd.targetA);near(herd.y,herd.targetY);
  const cowWater=L.demand('livestock_water',support,hab,potable,N*cfg.water_l_head_day*d);known.push(cowWater);water.push(cowWater);
  const wneed=sum(water.map(x=>x.required)),rawNeed=wneed/.9,available=land.water*cfg.capture*1e6*[.15,.35,.30,.20][q];
  L.produce(raw,available);L.convert(raw,pot,rawNeed,.9);L.loss(raw,L.stock(raw),'unused runoff');fill(pot,water,potable);
  loss(me,cfg.meat_store_loss,'preserved wet-equivalent storage loss');loss(da,cfg.dairy_store_loss,'preserved dairy loss');
  L.convert(live,me,liveHarvest,cfg.edible);near(L.stock(live),mass(herd));
  L.produce(ml,netMilk);L.convert(ml,da,netMilk,.1);
  const otherNeed=sum(animalOther.map(p=>p.required)),humanNeed=sum(animalHuman.map(p=>p.required));
  near(humanNeed,row.human_meat*6+row.human_dairy*18.8,'animal pool energy');
  const meatSent=(otherNeed+row.human_meat)/(1-cfg.field_loss),dairySent=row.human_dairy/(1-cfg.field_loss);
  dispatch+=meatSent+dairySent;L.loss(me,meatSent-otherNeed-row.human_meat,'local food handling loss');L.loss(da,dairySent-row.human_dairy,'local food handling loss');
  fill(me,animalOther,R.managed);L.convert(me,en,row.human_meat,6);L.convert(da,en,row.human_dairy,18.8);fill(en,animalHuman,energy);
  L.loss(me,row.meat_expiry,'uncredited surplus');L.loss(da,row.dairy_expiry,'uncredited surplus');near(L.stock(me),row.meat);near(L.stock(da),row.dairy);
  const task={crop:cropWork,husbandry_water:N*d/cfg.care+row.hay_cut/cfg.hay_rate+netMilk/cfg.milk_work+grossMeat/cfg.meat_work+rawNeed/cfg.water_rate,freight:dispatch/cfg.haul};
  near(task.crop,row.crop_days,'crop work');near(task.husbandry_water,row.animal_water_days,'animal/water work');near(task.freight,row.freight_days,'freight work');
  // Both passing witnesses have only general local providers; each
  // unchanged adult interval creates one bounded service stock per season.
  for(let i=0;i<providers.length;i++){assert.equal(providers[i].role,'general');
   const housing=extension&&providers[i].pool===extension.adultId?extension.cohort.housing_days[q]:0;
   if(housing)assert(providers[i].workers*providers[i].days[q]+housing<=extension.cohort.gross[q]);
   L.produce(workAcc[i],providers[i].workers*providers[i].days[q]+housing);
  }
  if(extension&&extension.cohort.adults){
   const dm=L.demand('housing_maintenance',extension.adultId,hab,R.labor,extension.cohort.housing_days[q]);known.push(dm);
   L.allocate(workAcc[providers.findIndex(p=>p.pool===extension.adultId)],dm,dm.required,route(R.labor));
   held.push(L.demand('housing_material_unknown',extension.adultId,hab,'RES:V120n_housing_material',null));
  }
  for(const [name,requisite] of Object.entries(task)){
   const dm=L.demand('task:'+name,worker,hab,R.labor,requisite);known.push(dm);
   for(const a of workAcc)L.allocate(a,dm,Math.min(L.stock(a),dm.unmet),route(R.labor));
  }
  if(extension?.extraServiceDays){
   const n=extension.extraServiceDays[q];assert(Number.isFinite(n)&&n>=0);
   if(n){const dm=L.demand('R16:reserved_service_and_capital',worker,hab,R.labor,n);known.push(dm);
    for(const a of workAcc)L.allocate(a,dm,Math.min(L.stock(a),dm.unmet),route(R.labor));}
  }
  for(const a of workAcc)L.loss(a,L.stock(a),'unused seasonal worker-days');
  for(const dm of known)near(dm.required,dm.satisfied,'known local demand '+dm.id);
  if(q===3)for(const [a,value] of initial)near(L.stock(a),value,'annual periodic stock '+a);
  L.end();out.push({period:L.p.id,scope_rows:known.length,held_rows:held.length,held_unknown:held.filter(d=>d.required===null).length,scope_unmet:known.filter(d=>d.unmet>1e-6*Math.max(1,d.required)).length,herd_adult:herd.a,herd_young:herd.y,forage_kg:forageNeed,water_l:wneed,work_days:sum(Object.values(task)),crop_kg:sum(cropDm.flat().map(x=>x.required)),human_animal_MJ:humanNeed,nonhuman_meat_kg:otherNeed,live_harvest_kg:liveHarvest,net_milk_l:netMilk,task,peak_stock_kg:peak});
 }
 const val=L.validate();
 if(extension)return {ledger:L.l,quarters:out,validation:val};
 const path=root+'v120l_ledger_'+id+'.json.gz',buf=zlib.gzipSync(JSON.stringify(L.l),{mtime:0,level:9});
 if(write)fs.writeFileSync(path,buf);else assert(buf.equals(fs.readFileSync(path)),'ledger reproduction '+path);
 return {id,path,sha256:sha(path),validation:val,quarters:out,physical_placement_verified:false,resource_credit_authorized:false};
}
if(import.meta.url===new URL(process.argv[1], 'file://'+process.cwd()+'/').href){
const o=P.owner.find(x=>x.id==='plant_forward_scythe_flail'),f=P.free_local.find(x=>x.id==='conditional:free_farm');
const ownHab='surface:face:temperate_mixed:ringfenced_human';
const ss=[run('owner_surface',o,o.repartition_or_larger,ownHab,P.owner_worker_intervals,ownerParent,true),run('free_farm',f,f.fixed,'conditional:free_farm',P.free_worker_intervals.filter(x=>x.habitat==='conditional:free_farm'),freeParent,false)];
const path=root+'v120l_agriculture_candidate_replay.json',result={version:'V120l',plan:{path:planPath,sha256:sha(planPath)},replays:ss,active_ecology:'V120h',physical_accommodation_verified:false,global_ecological_feasibility:false,area_credit_authorized:false,resource_credit_authorized:false};
const data=JSON.stringify(result,null,2)+'\n';if(write)fs.writeFileSync(path,data);else assert.equal(data,fs.readFileSync(path,'utf8'));
console.log('PASS two local conditional crop/livestock/water/work witnesses, eight quarters each; city, wild, specialized and free-regional holds remain.');
}
