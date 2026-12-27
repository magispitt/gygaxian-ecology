import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {Ledger,R,makeHerd,renew,quota,harvest,mass,cropPlan,accessibleTransport,allocateShared,sum} from './lib/agriculture_v120a.mjs';
import {cattlePolicy,bounds,TimeBudget,workerDays} from './lib/free_agriculture_v120f.mjs';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
const rec='research/reconciliation/', read=p=>JSON.parse(fs.readFileSync(p)), sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'), write=process.argv.includes('--write');
const oldPath=rec+'v120a_agriculture.json', wPath=rec+'v119w_mandatory_census.json', ePath=rec+'v120e_owner_economy.json', globalPath=rec+'v120e_global_resource.json';
const A=read(oldPath), W=read(wPath), ref=A.scenarios.find(x=>x.id==='reference'), old=JSON.parse(zlib.gunzipSync(fs.readFileSync(ref.ledger)));assert.equal(sha(ref.ledger),ref.sha256);
const base=new Map(W.parts.filter(x=>x.pools).flatMap(x=>{assert.equal(sha(x.path),x.sha256);return read(x.path).pools.map(p=>[p.id,p]);}));
const H='conditional:free_farm', U='conditional:free_urban', M='conditional:mountain_settlements', C='conditional:cold_settlements', O='conditional:orc_city', WILD='conditional:free_wild', cattle='SUPPORT:'+H+':cattle_analogue', farmer=ref.labourProviders[0].pool;
const water='RES:potable_water', raw='RES:free_raw_water', labor='STOCK:free:labour', seed='STOCK:free:seed', acc=(h,r)=>h+'/'+r;
const isWemic=h=>h.startsWith('surface:face:wemic_range:'), farmResources=new Set([R.crop,R.managed]);
const affectedAccount=a=>!isWemic(a.habitat_id)&&(farmResources.has(a.resource_id)||a.habitat_id===H&&[R.forage,R.liveCattle,R.labor].includes(a.resource_id));
const affected=new Set(old.accounts.filter(affectedAccount).map(a=>a.id));
const isWildHaul=d=>d.resource_id===R.labor&&d.id.endsWith(':'+R.wild);
const affectedDemand=d=>!isWemic(d.habitat_id)&&(farmResources.has(d.resource_id)||d.resource_id===R.labor&&!isWildHaul(d)||d.habitat_id===H&&d.resource_id===R.forage);
const sources=[...old.sources,{id:'V120F_MM',ref:'MM2e TSR2140 1994 pp196–199; SHA256 '+W.source_sha256,evidence:'Fresh extracted prose; primary roles distinguished from exclusive time commitments; no page-image check; adult/season/time eligibility not established'},{id:'V120F_ANALOGUE',ref:'docs/OWNER_ECONOMY_V120E.md and docs/FREE_AGRICULTURE_V120F.md',evidence:'Inherited V120e historical grain, labour and water analogues; new choices conditional'}];
const getPool=profile=>A.reference_register.find(p=>p.profile===profile);
const configs=[
 {id:'historical_workforce',herd:ref.cattleN,window:'reference'},
 {id:'bounded_seasonal',peasant:.85,other:true,herd:15000,window:'reference'},
 {id:'improved_window',peasant:.9,other:true,herd:20000,yield:1100,sow:12,reap:16,days:[55,65,40,55],haul:240,waterRate:4000,hayRate:700,window:'conditional traction / greater task productivity'},
 {id:'plant_forward',peasant:.9,other:true,herd:12000,yield:1100,sow:12,reap:16,days:[55,65,40,55],haul:240,waterRate:4000,hayRate:700,plant:true,window:'conditional traction / greater task productivity'},
].map(c=>({peasant:.7,other:false,yield:750,seed:120,sow:18,reap:24,days:[50,55,25,45],storage:.025,loss:.05,haul:120,waterRate:2000,hayRate:250,catchment:100,catchMm:20,plant:false,...c}));
function providers(c){
 const rows=[{pool:farmer,start:0,eligible:5050,workers:Math.floor(5050*c.peasant),role:'general',days:c.days,note:'Age unspecified; provisional working subset, after primary household/social obligations'}];
 // Only conditional intervals. Middle-class travellers have no agriculture requirement;
 // tribespeople are settled villagers in one alternative but actual farming/access unproved.
 if(c.other)for(const [profile,fraction,role,days,note] of [
 ['V6A019',.25,'general',[10,12,12,10],'Personal business travellers, conditional adult/local off-duty participation'],
 ['V6A030',.20,'general',[8,12,12,8],'Village residents, conditional adult/local off-duty participation; no extra women/slaves'],
 ['V6A018',.10,'freight',[10,10,10,10],'Drover fraction in merchant caravan; only conditional off-duty haul, no guards credited']
 ]){const p=getPool(profile);rows.push({pool:p.id,start:0,eligible:p.n,workers:Math.floor(p.n*fraction),role,days,note});}
 for(const p of rows){assert(!p.pool.startsWith('OWNER/'));assert(p.workers<=base.get(p.pool).n);assert(p.days.every(x=>x<=91));}return rows;
}
function run(c){
 const land={...ref.land,pasture:ref.land.pasture-c.catchment,water:c.catchment};assert(land.pasture>0);const rows=providers(c),workers=sum(rows.map(x=>x.workers));
 const L=new Ledger('V120f:'+c.id,'V120f_free_agriculture',wPath,sources);L.prov=['MODEL','V120F_ANALOGUE'];L.l.regions=structuredClone(old.regions);L.l.habitats=structuredClone(old.habitats);L.l.populations=structuredClone(old.populations);L.l.populations.find(x=>x.id===cattle).quantity=c.herd;
 L.l.resources=structuredClone(old.resources);for(const r of [water,raw])L.l.resources.push({id:r,unit:'litre',kind:'physical',provenance:['V120F_ANALOGUE']});
 L.l.holds=structuredClone(old.holds);for(const [id,note] of Object.entries({work:'Source roles not generally exclusive but no verified adult off-duty intervals, access, consent, skills, or seasonal participation. Naval, pilgrims, guards, captives and owner region excluded.',trade:'Conditional routes and capacities only; mountain/cold routes not measured, no local arable/transport or water credit there.',land:'Fixed V120a footprint, water catchment partition of pasture, rainfed yield conditional; no certified water renewal, traction, tools, soil or storage.',stock:'First year starts with seed and support animals only; food, winter hay and replacement require renewable production. No mandatory herd harvest.',diet:'Plant-forward human energy substitution is exclusive sensitivity, not dietary source requirement; nutrients and age-specific energy unknown.'}))L.l.holds.push({id:'HOLD:V120f:'+id,status:'unresolved',note,provenance:['V120F_MM','V120F_ANALOGUE']});
 const origDem=old.periods[0].demands.filter(affectedDemand).filter(d=>farmResources.has(d.resource_id));
 const demandFor=(d)=>{let n=d.required;if(c.plant&&base.get(d.population_id)?.taxon==='GROUP:HUMAN'){
   const other=origDem.find(x=>x.population_id===d.population_id&&x.resource_id===R.managed)?.required||0;
   if(d.resource_id===R.crop)n+=other*.75*6/14;else n*=.25;
 }return n;};
 // Only change human rows already having both crop and managed components; preserve total energy.
 const food=origDem.map(d=>({...d,required:base.get(d.population_id)?.taxon==='GROUP:HUMAN'&&c.plant&&!origDem.some(x=>x.population_id===d.population_id&&x.resource_id===R.crop)?d.required:demandFor(d)}));
 const targets=Object.fromEntries([R.crop,R.managed].map(r=>[r,(365/91)*sum(food.filter(d=>d.resource_id===r).map(d=>d.required))]));
 const b=bounds(targets[R.crop],targets[R.managed],c,land);
 b.energy_basis='Crop and managed-food portions only; inherited wild/forage diets remain separate.';
 b.freight_lower_bounds=[U,O,WILD,M,C].map(h=>{const local=[M,C].includes(h),rate=c.haul*(local?.35:1),loss=local?.12:c.loss,cap=local?500000:3000000,need=(365/91)*sum(food.filter(d=>d.habitat_id===h).map(d=>d.required));return {h,delivered_kg:need,minimum_dispatched_kg:need/(1-loss),worker_days:need/(1-loss)/rate,annual_dispatch_cap:cap*4,annual_delivered_cap:cap*4*(1-loss),annual_route_gap_kg:Math.max(0,need-cap*4*(1-loss))};});
 b.minimum_freight_days=sum(b.freight_lower_bounds.map(x=>x.worker_days));
 b.grain_store_lower_bound_kg=targets[R.crop]/365*(92/(1-c.storage)+91/(1-c.storage)**2+91/(1-c.storage)**3);
 b.grain_store_conditional_cap_kg=targets[R.crop]*.75;
 b.yield_sensitivity=[500,750,1100].map(y=>({gross_kg_ha:y,seed_kg_ha:c.seed,net_cropped_ha:targets[R.crop]/(y-c.seed),rotational_km2:1.5*targets[R.crop]/(y-c.seed)/100}));
 b.water_sensitivity=[20,40,60].map(rate=>({litre_per_head_day:rate,ideal_cattle_litre_year:b.ideal_cattle*rate*365}));
 const herd=makeHerd(c.herd,cattlePolicy);
 const planned=Math.min(b.arable_cap_ha,b.loss_ha,workerDays(rows,1).general*.65/c.sow,workerDays(rows,2).general*.65/c.reap),seedTarget=planned*c.seed/(1-c.storage)**3;
 for(const a of old.accounts.filter(affectedAccount))L.addAccount(a.id,a.habitat_id,a.resource_id,a.id===seed?seedTarget:a.population_id===cattle?mass(herd):0,a.population_id);
 for(const r of [raw,water])L.addAccount(acc(H,r),H,r);
 const waterPops=L.l.populations.filter(p=>!isWemic(p.habitat_id)&&p.id!==cattle&&!p.id.startsWith('SUPPORT:')&&base.get(p.id)?.stock_class==='living_individual'&&(base.get(p.id).taxon==='GROUP:HUMAN'||[H,U,O,M,C].includes(p.habitat_id)&&food.some(d=>d.population_id===p.id)));
 const waterIds=new Set(waterPops.map(p=>p.id));
 let planted=0,feedHistory=[],annualQuota=0;
 const diag=[];
 for(let t=0;t<8;t++){
  const q=t%4,days=q===3?92:91;L.begin(t);const budget=workerDays(rows,q), time=new TimeBudget(budget.general,budget.freight);L.produce(labor,time.initial);
  // Preserve the inherited 91-day wemic calendar; revised agricultural rows explicitly cover day 365.
  const demandTimed=(label,pop,h,r,n)=>{const d=L.demand(label,pop,h,r,n);d.calendar_days=days;return d;};
  const ds=food.map(d=>demandTimed(d.resource_id===R.crop?'crop':'managed',d.population_id,d.habitat_id,d.resource_id,d.required*days/91));
  const fd=old.periods[t].demands.filter(d=>affectedDemand(d)&&d.resource_id===R.forage&&d.population_id!==cattle).map(d=>demandTimed('forage',d.population_id,d.habitat_id,d.resource_id,d.required*days/91));
  const drinking=waterPops.map(p=>L.demand('drinking',p.id,p.habitat_id,water,p.quantity*(base.get(p.id).stage==='juvenile'?.5:1)*3*days));
  const domestic=waterPops.map(p=>L.demand('domestic',p.id,p.habitat_id,water,p.quantity*10*days));
  const tasks={};function work(label,req,cap=Infinity,haul=false){const d=L.demand(label,farmer,H,R.labor,req),v=time.take(req,cap,haul);L.shared(labor,[d],v);tasks[label]={required:req,used:v};return v;}
  // Preserve exact historical wild food deliveries and their time cost. No extra wild supply.
  const preservedWild=old.periods[t].demands.filter(isWildHaul);
  for(const d of preservedWild){assert(Math.abs(time.take(d.satisfied,Infinity,true)-d.satisfied)<1e-7);L.delta(labor,-d.satisfied);}
  for(const a of L.l.accounts){if(a.resource_id===R.crop)L.loss(a.id,L.stock(a.id)*c.storage,'quarterly dry grain/seed loss');if(a.resource_id===R.forage)L.loss(a.id,L.stock(a.id)*.06,'winter hay spoilage');}
  const g=acc(H,R.crop),f=acc(H,R.forage),live=acc(H,R.liveCattle),meat=acc(H,R.managed),rw=acc(H,raw),pw=acc(H,water);
  // No unmeasured local nonfarm water supply. Conditional rain catchment uses a separate existing pasture slice.
  const grossWater=land.water*c.catchMm*1e6*[.15,.35,.30,.20][q];L.produce(rw,grossWater);
  const actualCattle=herd.a+herd.y,wd=L.demand('cattle_water',cattle,H,water,actualCattle*40*days);
  const localWater=[...drinking,...domestic,wd].filter(d=>d.habitat_id===H),waterReq=sum(localWater.map(d=>d.required));
  const collected=work('water_collection',waterReq/(.9*c.waterRate),Math.min(time.general*.25,L.stock(rw)/c.waterRate))*c.waterRate;
  L.convert(rw,pw,collected,.9);L.shared(pw,localWater);L.loss(rw,L.stock(rw),'uncollected water runoff');L.loss(pw,L.stock(pw),'unretained treated water');
  const careReq=actualCattle*days/50,care=careReq?work('herding',careReq,time.general*.4)/careReq:1;
  const carriedHay=L.stock(f),forage=land.pasture*60000*[.1,.35,.35,.2][q],accessible=forage*[.55,.85,.85,.65][q];L.produce(f,forage);L.loss(f,forage-accessible,'unavailable seasonal grass');
  const feed=demandTimed('forage',cattle,H,R.forage,mass(herd)*.022*days);
  L.shared(f,[...fd,feed],L.stock(f)*care);const fraction=Math.min(care,wd.required?wd.satisfied/wd.required:1,feed.required?feed.satisfied/feed.required:1);
  const hayCap=mass(herd)*.022*92/.94,remainingHay=Math.min(hayCap,carriedHay,L.stock(f)),hay=Math.min(Math.max(0,hayCap-remainingHay),Math.max(0,L.stock(f)-remainingHay)),hayMade=work('hay_cut_store',hay/c.hayRate,time.general*.25)*c.hayRate;L.loss(f,Math.max(0,L.stock(f)-remainingHay-hayMade),'uncollected forage or hay capacity');
  let event=null;if(q===0&&t>0){event=renew(herd,Math.min(...feedHistory));L.produce(live,event.production);L.loss(live,event.natural,'natural mortality');annualQuota=quota(herd);feedHistory=[];}
  feedHistory.push(fraction);
  let gross=0,harvestHa=0;
  if(q===1){const req=b.loss_ha*c.sow,workDone=work('sowing',req,Math.min(time.general,L.stock(seed)/c.seed*c.sow));planted=cropPlan({areaHa:planned,seedKg:L.stock(seed),labourDays:workDone,seedRate:c.seed,daysPerHa:c.sow});L.loss(seed,planted*c.seed,'seed sown');}
  if(q===2){const workDone=work('harvest',b.loss_ha*c.reap,Math.min(time.general,planted*c.reap));harvestHa=Math.min(planted,workDone/c.reap);gross=harvestHa*c.yield;L.produce(g,gross);L.transfer(g,seed,Math.min(L.stock(g),Math.max(0,seedTarget-L.stock(seed))),L.route(H,H,R.crop));}
  // Renewable quota only after a year of measured feeding, with stages protected.
  const rawHarvest=harvest(herd,Math.min(quota(herd),annualQuota*[.2,.3,.3,.2][q]*fraction));L.convert(live,meat,rawHarvest,cattlePolicy.edibleFraction);
  for(const r of [R.crop,R.managed])L.shared(acc(H,r),ds.filter(d=>d.habitat_id===H&&d.resource_id===r));
  const shipping=[],routeRemaining=new Map([U,O,WILD,M,C].map(h=>[h,[M,C].includes(h)?500000:3000000]));
  // One shared freight budget; local/urban/orc and cold/mountain routes are competing, not independent food sources.
  for(const r of [R.crop,R.managed]){
    const dests=[U,O,WILD,M,C],need=dests.map(h=>sum(ds.filter(d=>d.habitat_id===h&&d.resource_id===r).map(d=>d.unmet)));
    const requested=allocateShared(need,L.stock(acc(H,r))*(1-c.loss));
    for(let i=0;i<dests.length;i++){const h=dests[i],remote=[M,C].includes(h),rate=c.haul*(remote?.35:1),loss=remote?.12:c.loss,cap=remote?500000:3000000;if(need[i]<=0)continue;
      const max=accessibleTransport({stock:L.stock(acc(H,r)),required:requested[i],workerDays:time.remaining,kgPerDay:rate,cap:routeRemaining.get(h),loss});
      const workDone=work('haul:'+h+':'+r,need[i]/(1-loss)/rate,max/rate,true),n=workDone*rate;
      routeRemaining.set(h,routeRemaining.get(h)-n);if(n>0){L.transfer(acc(H,r),acc(h,r),n,L.route(H,h,r,cap));L.loss(acc(h,r),n*loss,'route loss');L.shared(acc(h,r),ds.filter(d=>d.habitat_id===h&&d.resource_id===r));}
      shipping.push({h,r,required:need[i],dispatched:n,delivered:n*(1-loss),days:workDone,cap,rate,loss});
    }
  }
  for(const a of L.l.accounts.filter(a=>a.resource_id===R.managed))L.loss(a.id,L.stock(a.id),'perishable food turnover');
  L.loss(g,Math.max(0,L.stock(g)-targets[R.crop]*.75),'grain store limit');
  assert(Math.abs(time.remaining-L.stock(labor))<1e-5);L.loss(labor,L.stock(labor),'unused noncarry worker-days');assert(Math.abs(mass(herd)-L.stock(live))<1e-5*Math.max(1,mass(herd)));
  const stat={};for(const d of [...ds,...drinking,...domestic,wd,feed,...fd]){const k=d.habitat_id+'|'+d.resource_id,x=stat[k]??={required:0,satisfied:0};x.required+=d.required;x.satisfied+=d.satisfied;}
  diag.push({period:L.p.id,available:time.initial,general:budget.general,freight:budget.freight,tasks,retained_wild_haul_required:sum(preservedWild.map(d=>d.required)),retained_wild_haul_days:sum(preservedWild.map(d=>d.satisfied)),unused:time.remaining,planted,harvestHa,gross,grain:L.stock(g),seed:L.stock(seed),hay:L.stock(f),feedFraction:fraction,care,waterFraction:wd.required?wd.satisfied/wd.required:1,herd:{adults:herd.a,young:herd.y,targetA:herd.targetA,targetY:herd.targetY,event,rawHarvest},shipping,stat});
  L.end();
 }
 // Replace only connected agriculture rows in a full local ledger, retaining original IDs
 // and byte-identical wild/wemic flows (including wild haul allocations).
 const out=structuredClone(old);out.scenario_id=L.l.scenario_id;out.exclusive_set=L.l.exclusive_set;out.sources=sources;out.holds=L.l.holds;out.populations=L.l.populations;out.resources=L.l.resources;
 out.accounts=[...old.accounts.filter(a=>!affectedAccount(a)),...L.l.accounts];const routes=new Map(old.access.map(a=>[a.id,a]));
 for(const a of L.l.access){const o=routes.get(a.id);if(o&&o.capacity_per_period!==a.capacity_per_period){assert(o.capacity_per_period===null||a.capacity_per_period===null);if(a.capacity_per_period===null)continue;}routes.set(a.id,a);}out.access=[...routes.values()];
 out.periods=old.periods.map((p,t)=>{const n=L.l.periods[t],removed=new Set(p.demands.filter(affectedDemand).map(d=>d.id)),flow=x=>({...x,id:x.id.replace(p.id+':',p.id+':V120f:')});
  return {...p,stocks:[...p.stocks.filter(x=>!affected.has(x.id)),...n.stocks],demands:[...p.demands.filter(d=>!removed.has(d.id)),...n.demands],allocations:[...p.allocations.filter(x=>!removed.has(x.demand_id)),...n.allocations.map(flow)],transfers:[...p.transfers.filter(x=>!affected.has(x.from)&&!affected.has(x.to)),...n.transfers.map(flow)],conversions:[...p.conversions.filter(x=>!affected.has(x.from)&&!affected.has(x.to)),...n.conversions.map(flow)]};});
 out.model_diagnostics={historical_unaffected:old.model_diagnostics.map(x=>({period:x.period,wstats:x.wstats,herds:x.herds.filter(h=>h.id!==cattle)})),free_agriculture:diag};
 const validation=validateResourceLedger(out),yr=diag.slice(4),aggregate={};for(const p of yr)for(const [k,d] of Object.entries(p.stat)){const a=aggregate[k]??={required:0,satisfied:0};a.required+=d.required;a.satisfied+=d.satisfied;}
 const labour={required:sum(yr.flatMap(p=>Object.values(p.tasks).map(v=>v.required)))+sum(yr.map(p=>p.retained_wild_haul_required)),used:sum(yr.flatMap(p=>Object.values(p.tasks).map(v=>v.used)))+sum(yr.map(p=>p.retained_wild_haul_days)),available:sum(yr.map(p=>p.available))};
 const summary={id:c.id,config:c,land,workers,labourProviders:rows,cattleN:c.herd,bounds:{...ref.bounds,...b,worker_harvest_needed:b.loss_adjusted_harvest_workers,ideal_managed_pasture_km2:b.ideal_pasture_km2,grain_net_ideal_ha:b.net_ha},water_population_ids:[...waterIds],aggregate,labour,minimum_habitat_seasons:yr.flatMap(p=>Object.entries(p.stat).filter(([k,d])=>farmResources.has(k.split('|')[1])&&d.required>0).map(([k,d])=>({period:p.period,key:k,required:d.required,satisfied:d.satisfied,fraction:d.satisfied/d.required}))).sort((a,b)=>a.fraction-b.fraction).slice(0,10),gross_kg:sum(yr.map(p=>p.gross)),closing_seed:yr.at(-1).seed,seed_target:seedTarget,planned_cropped_ha:planned,seed_replacement_next_sowing:yr.at(-1).seed*(1-c.storage)**2>=planned*c.seed-1e-6,closing_grain:yr.at(-1).grain,opening_assessment_grain:diag[3].grain,closing_hay:yr.at(-1).hay,herd_replaced:yr.every(p=>p.herd.adults>=p.herd.targetA-1e-7&&p.herd.young>=p.herd.targetY-1e-7),validation,conditional_pass:validation.all_finite_demands_met&&validation.unresolved_holds===0&&yr.every(p=>p.herd.adults>=p.herd.targetA-1e-7&&p.herd.young>=p.herd.targetY-1e-7)};
 const path=rec+'v120f_ledger_'+c.id+'.json.gz',buf=zlib.gzipSync(JSON.stringify(out),{level:9,mtime:0});if(write)fs.writeFileSync(path,buf);else assert(buf.equals(fs.readFileSync(path)),path+' replay differs');summary.ledger=path;summary.sha256=crypto.createHash('sha256').update(buf).digest('hex');console.log(c.id,JSON.stringify({workers,gross:summary.gross_kg,labour,herd_replaced:summary.herd_replaced}));return summary;
}
const scenarios=configs.map(run);assert(scenarios.every(x=>!x.conditional_pass));const path=rec+'v120f_free_agriculture.json',manifest={version:'V120f',scope:'M3 Prompt 13D only; unchanged V119w and V120e nonfree flows',source_sha256:W.source_sha256,inputs:[oldPath,ref.ledger,wPath,ePath,globalPath].map(path=>({path,sha256:sha(path)})),sources,selected_reference_id:'bounded_seasonal',selection_note:'Conditional bounded workforce and staffed additional herd with inherited crop/energy rates; not certified labour or capacity. Exclusive scenarios, no mandatory population or land increase.',historical:{workers:ref.workers,dedicated_harvest_workers:ref.bounds.grain_net_ideal_ha*24/25,worker_day_gap:read(globalPath).totals_assessment_year['V120a|mandatory|RES:ag_worker_day'].unmet,failures:A.scenarios.filter(x=>!x.conditional_pass).length},scope_alternatives:A.scope_alternatives,all_m2_alternatives:A.all_alternatives,scenarios,global_census_changed:false,resource_credit_authorized:false,area_credit_authorized:false,physical_placement_verified:false,stop_before_13E:true};
const data=JSON.stringify(manifest)+'\n';if(write)fs.writeFileSync(path,data);else assert.equal(data,fs.readFileSync(path,'utf8'));
