import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {Ledger,R,makeHerd,renew,mass,quota,harvest,allocateShared,sum,accessibleTransport} from './lib/agriculture_v120a.mjs';
import {species,season,plantAccess,harvestSeason,days,partialSurplus,stageScreen,prideCaps,foodKg,harvestBound} from './lib/terrestrial_prey_v120g.mjs';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
const rec='research/reconciliation/',read=p=>JSON.parse(fs.readFileSync(p)),sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),write=process.argv.includes('--write');
const aPath=rec+'v120a_agriculture.json',cPath=rec+'v119c_wemic_prey.json',wPath=rec+'v119w_mandatory_census.json',fPath=rec+'v120f_free_agriculture.json',gPath=rec+'v120f_global_resource.json',forestPath=rec+'v120d_forest_trophic.json';
const A=read(aPath),C=read(cPath),W=read(wPath),F=read(fPath),G=read(gPath),ref=F.scenarios.find(s=>s.id===F.selected_reference_id),old=JSON.parse(zlib.gunzipSync(fs.readFileSync(ref.ledger)));assert.equal(sha(ref.ledger),ref.sha256);
const base=new Map(W.parts.filter(x=>x.pools).flatMap(x=>{assert.equal(sha(x.path),x.sha256);return read(x.path).pools.map(p=>[p.id,p]);}));
const WILD='conditional:free_wild',T=i=>'surface:face:wemic_range:tribe'+i,isWemic=h=>h.startsWith('surface:face:wemic_range:tribe'),wildHab=h=>isWemic(h)||h===WILD,acc=(h,r)=>h+'/'+r;
const affectedAccount=a=>a.resource_id===R.wild||wildHab(a.habitat_id)&&[R.forage,R.liveBuff,R.liveAnt].includes(a.resource_id);
const affected=new Set(old.accounts.filter(affectedAccount).map(a=>a.id));
const affectedDemand=d=>d.resource_id===R.wild||wildHab(d.habitat_id)&&d.resource_id===R.forage;
const preyPolicy=name=>C.scenarios.find(x=>x.name===name).policy;
const sources=[...old.sources,{id:'V120G_MM',ref:'MM2e TSR2140 1994 pp243,357; SHA256 '+W.source_sha256,evidence:'Fresh extracted prose, checksum verified; no new image review. Wemic carnivory, hunting in prides, territorial passage and maturation; herbivores graze and move. No source measured rations, forage, biomass, prey identity or harvest.'},{id:'V120G_ANALOGUE',ref:'docs/TERRESTRIAL_PREY_V120G.md',evidence:'Owen-Smith and Mills lion female-equivalent 5.8 kg; FAO/East site-specific standing biomass; Hanby et al. seasonal migration; McNaughton and Lauenroth/Sala productivity; all rates and access conditional.'}];
const configs=[
 {id:'inherited_forage',policy:'reference',density:12,forage:40000,ration:7.5,cub:.5,cap:3000,access:[.65,.85,.85,.65]},
 {id:'bounded_forage',policy:'reference',density:12,forage:100000,ration:7.5,cub:.5,cap:3000,access:[.65,.85,.85,.65]},
 {id:'productive_cap_safe',policy:'productive',density:11.2,forage:100000,ration:7.5,cub:.5,cap:4500,access:[.85,.9,.9,.85]},
 {id:'seasonal_migration_disruption',policy:'productive',density:11.2,forage:100000,ration:7.5,cub:.5,cap:4500,access:[.30,.9,.9,.45]}
];
const allPrides=old.populations.filter(p=>p.id.includes('/pride')&&isWemic(p.habitat_id));assert.equal(allPrides.length,240);assert(allPrides.every(p=>p.quantity===52&&p.census_interval.n===52));
const protectedMass=294*400+294*80;
const areas=new Map(old.habitats.filter(x=>wildHab(x.id)).map(x=>[x.id,x.area_km2]));
const refPolicy=preyPolicy('reference'),prior=A.scenarios.find(x=>x.id==='productive_wemic'),historical=A.scenarios.find(x=>x.id==='reference');
const analytic=configs.map(c=>({id:c.id,...harvestBound({policy:preyPolicy(c.policy),density:c.density,cap:c.cap,area:areas.get(T(0)),mandatoryBiomass:protectedMass,forage:c.forage,access:c.access,ration:c.ration,cub:c.cub})}));
const originalOptimistic=harvestBound({policy:preyPolicy('productive'),density:18,cap:4500,area:areas.get(T(0)),mandatoryBiomass:protectedMass,forage:100000,access:[.85,.9,.9,.85],ration:5.8,cub:.4});
const capScreen=harvestBound({policy:refPolicy,density:1,cap:3000,area:areas.get(T(0)),mandatoryBiomass:protectedMass,forage:100000,access:configs[1].access,ration:7.5,cub:.5});
const originalRefCapFailure=capScreen.weakest_pride_quarters.map(x=>{
 const atCap=capScreen.stage.focal_edible_kg_km2*capScreen.cap_density_full_feed_peak*areas.get(T(0))*harvestSeason[x.q]/30;
 const constrained=x.capacity*capScreen.cap_density_full_feed_peak;
 return {...x,cap_density:capScreen.cap_density_full_feed_peak,perfect_access_capacity_at_cap_kg:atCap,capacity_at_cap_with_access_kg:constrained,minimum_area_multiplier_at_cap:x.need/constrained,perfect_access_alone_impossible:atCap<x.need,impossible:x.required_density>capScreen.cap_density_full_feed_peak};});
const localFood=old.periods[0].demands.filter(d=>d.resource_id===R.wild&&!isWemic(d.habitat_id)),regionalIdeal=stageScreen(3,refPolicy);
const regionalBounds=[...new Set(localFood.map(d=>d.habitat_id))].map(h=>{const need=sum(localFood.filter(d=>d.habitat_id===h).map(d=>d.required))*365/91,remote=['conditional:mountain_settlements','conditional:cold_settlements'].includes(h),rate=remote?42:120,loss=remote?.12:.05,unknown=['conditional:ag_unassigned','conditional:wetland_settlements'].includes(h),cap=remote?500000:3000000,existing=ref.bounds.freight_lower_bounds.find(x=>x.h===h);return {habitat:h,annual_wild_demand_kg:need,ideal_independent_local_area_km2:need/regionalIdeal.focal_edible_kg_km2,freight_days_if_imported:h===WILD?0:unknown?null:need/(1-loss)/rate,route_annual_delivered_cap_kg:h===WILD||unknown?null:cap*4*(1-loss),existing_agriculture_delivered_need_kg:existing?.delivered_kg??null,combined_route_gap_if_imported_kg:h===WILD||unknown?null:Math.max(0,need+(existing?.delivered_kg||0)-cap*4*(1-loss)),local_placement_verified:false};});
function run(c){
 const L=new Ledger('V120g:'+c.id,'V120g_terrestrial_prey',wPath,sources);L.prov=['MODEL','V120G_ANALOGUE'];L.l.regions=structuredClone(old.regions);L.l.habitats=structuredClone(old.habitats);L.l.populations=structuredClone(old.populations);L.l.resources=structuredClone(old.resources);L.l.holds=structuredClone(old.holds);
 for(const [id,note] of Object.entries({diet:'Ration and stage factors conditional; 5.8 kg is adult female lion analogue, not wemic requirement; prey eligibility and body mass unresolved.',space:'Equal 30 production shares per tribal parcel are accounting proxies, not surveyed individual pride boundaries; no migration/import credit or terrain verified.',renewal:'Strict per-taxon replacement and cap apply to live support biomass plus known mandatory herd; stage-only excess when another stage deficient is diagnostic, not sustainable harvest. No water, actual productivity, age structure or density regulation verified.',freight:'No new freight labour. Only measured V120f conditional booked wild haul, may remain ineffective; no food grant to other regions or new independent land.'}))L.l.holds.push({id:'HOLD:V120g:'+id,status:'unresolved',note,provenance:['V120G_MM','V120G_ANALOGUE']});
 const groups=new Map();for(const a of old.accounts.filter(affectedAccount)){
  let opening=0;if([R.liveBuff,R.liveAnt].includes(a.resource_id)){const h=a.habitat_id,w=isWemic(h),p=w?preyPolicy(c.policy):refPolicy,s=species.find(x=>x.resource===a.resource_id),n=areas.get(h)*(w?c.density:3)/2,herd=makeHerd(n,{...p,...s});opening=mass(herd);L.l.populations.find(x=>x.id===a.population_id).quantity=n;const ar=groups.get(h)||[];ar.push({id:a.population_id,account:a.id,herd,annualQuota:0,feedHistory:[]});groups.set(h,ar);}
  L.addAccount(a.id,a.habitat_id,a.resource_id,opening,a.population_id);
 }
 const diag=[];for(let t=0;t<8;t++){
  const q=t%4,d=days[q];L.begin(t);
  const demands=old.periods[t].demands.filter(x=>affectedDemand(x)&&!x.population_id.startsWith('SUPPORT:')).map(x=>{const n=x.resource_id===R.wild&&isWemic(x.habitat_id)?foodKg(c.ration,c.cub,d):x.required*d/91;const y={...x,required:n,satisfied:0,unmet:n,calendar_days:d,provenance:L.prov};L.p.demands.push(y);return y;});
  const list=(h,r)=>demands.filter(x=>x.habitat_id===h&&x.resource_id===r),hdiag=[],prides=[],ship=[];
  for(const [h,gs] of groups){
   const w=isWemic(h),i=w?Number(h.split('tribe').at(-1)):null,p=w?preyPolicy(c.policy):refPolicy,area=areas.get(h),cap=w?c.cap:3000,protectedKg=h===T(0)?protectedMass:0;
   const renewableEvents=[];
   // One pulse only after four observed seasons. Start Y0 with target stock, no harvest credit.
   if(q===0&&t>0){for(const g of gs){const e=renew(g.herd,Math.min(...g.feedHistory));g.annualQuota=quota(g.herd);g.feedHistory=[];L.produce(g.account,e.production);L.loss(g.account,e.natural,'natural mortality');renewableEvents.push({id:g.id,...e,strict_quota:g.annualQuota,partial_diagnostic:partialSurplus(g.herd)});}}
   const pre= sum(gs.map(g=>mass(g.herd)))+protectedKg,capOK=pre<=area*cap+1e-5;
   const gross=area*(w?c.forage:40000)*season[q],avail=gross*plantAccess[q],forage=acc(h,R.forage);
   L.produce(forage,gross);L.loss(forage,gross-avail,'seasonally inaccessible or unusable grass');
   const feedDs=gs.map(g=>{const x=L.demand('forage',g.id,h,R.forage,mass(g.herd)*.02*d);x.calendar_days=d;return x;});
   L.shared(forage,[...list(h,R.forage),...feedDs]);L.loss(forage,L.stock(forage),'unconsumed wild forage turnover');
   for(const [j,g] of gs.entries())g.feedHistory.push(feedDs[j].required?feedDs[j].satisfied/feedDs[j].required:1);
   const fed=Math.min(...gs.map(g=>g.feedHistory.at(-1)));
   const grossRaw=gs.map(g=>Math.min(quota(g.herd),g.annualQuota*harvestSeason[q]*p.wemicShare)),focalRaw=capOK?sum(grossRaw):0;
   const edible=focalRaw*p.edibleFraction,meat=acc(h,R.wild),need=list(h,R.wild),alloc=[];
   let wanted=0;
   if(w){
    const ordered=need.slice().sort((a,b)=>Number(a.population_id.split('pride').at(-1))-Number(b.population_id.split('pride').at(-1)));assert.equal(ordered.length,30);
    const caps=prideCaps(edible,i,c.access[q],fed);
    for(const [j,x] of ordered.entries()){const n=Math.min(x.required,caps[j]);alloc.push([x,n]);wanted+=n;prides.push({id:x.population_id,tribe:i,slot:j,period:L.p.id,required:x.required,capacity:caps[j],delivered:n,fraction:n/x.required});}
   }else{
    const localNeed=sum(need.map(x=>x.required)),booked=old.periods[t].transfers.filter(x=>x.from===meat),extra=sum(booked.map(x=>x.amount));wanted=Math.min(edible*configs[0].access[q]*fed,localNeed+extra);
    const ns=allocateShared(need.map(x=>x.required),Math.min(localNeed,wanted));for(const [j,x] of need.entries())alloc.push([x,ns[j]]);
   }
   const raw=allocateShared(grossRaw,Math.min(focalRaw,wanted/p.edibleFraction));let totalRaw=0;
   for(const [j,g] of gs.entries()){const n=harvest(g.herd,raw[j]);totalRaw+=n;L.convert(g.account,meat,n,p.edibleFraction);}
   for(const [x,n] of alloc)L.allocate(meat,x,Math.min(n,L.stock(meat)),L.route(h,h,R.wild));
   // Each explicitly booked V120f haul is the ceiling; no new worker or delay credit.
   if(!w)for(const x of old.periods[t].transfers.filter(x=>x.from===meat)){
    const dst=old.accounts.find(a=>a.id===x.to).habitat_id,ds=list(dst,R.wild),req=sum(ds.map(d=>d.unmet)),booked=old.periods[t].demands.find(d=>d.id.endsWith(':haul:'+h+'>'+dst+':'+R.wild))?.satisfied||0;
    const possible=accessibleTransport({stock:L.stock(meat),required:req,workerDays:booked,kgPerDay:120,cap:x.amount,loss:.05}),n=possible>1e-7?possible:0;
    if(n>0){L.transfer(meat,x.to,n,L.route(h,dst,R.wild,3000000));L.loss(x.to,n*.05,'transport loss');L.shared(x.to,ds);}
    ship.push({dst,booked_days:booked,dispatched:n,delivered:n*.95,unused_booked_days:booked-n/120,historical_dispatch:x.amount});
   }
   L.loss(meat,L.stock(meat),'unconsumed perishable prey meat');
   // Reserve competitor share separately, with no food credit anywhere.
   let competitor=0;for(const g of gs){const n=capOK?harvest(g.herd,Math.min(quota(g.herd),g.annualQuota*harvestSeason[q]*(1-p.wemicShare))):0;competitor+=n;L.loss(g.account,n,'protected other predator off-take; not focal food');}
   for(const g of gs)assert(Math.abs(L.stock(g.account)-mass(g.herd))<1e-6*Math.max(1,mass(g.herd)));
   hdiag.push({h,area,cap,protected_kg:protectedKg,preharvest_kg:pre,cap_ok:capOK,closing_kg:sum(gs.map(g=>mass(g.herd)))+protectedKg,forage_gross:gross,forage_accessible:avail,forage_required:sum([...list(h,R.forage),...feedDs].map(d=>d.required)),forage_delivered:sum([...list(h,R.forage),...feedDs].map(d=>d.satisfied)),min_feed:fed,renewableEvents,eligible_raw_harvest:totalRaw,competitor_raw:competitor,herds:gs.map(g=>({id:g.id,a:g.herd.a,y:g.herd.y,targetA:g.herd.targetA,targetY:g.herd.targetY,feed:g.feedHistory.at(-1),remaining_quota:quota(g.herd)}))});
  }
  diag.push({period:L.p.id,habitats:hdiag,prides,ship});L.end();
 }
 const out=structuredClone(old);out.scenario_id=L.l.scenario_id;out.exclusive_set=L.l.exclusive_set;out.sources=sources;out.holds=L.l.holds;out.populations=L.l.populations;
 out.accounts=[...old.accounts.filter(a=>!affectedAccount(a)),...L.l.accounts];const routes=new Map(old.access.map(a=>[a.id,a]));for(const a of L.l.access){if(!routes.has(a.id))routes.set(a.id,a);}
 out.access=[...routes.values()];out.periods=old.periods.map((p,t)=>{const n=L.l.periods[t],removed=new Set(p.demands.filter(affectedDemand).map(d=>d.id)),flow=x=>({...x,id:x.id.replace(p.id+':',p.id+':V120g:')});return {...p,stocks:[...p.stocks.filter(x=>!affected.has(x.id)),...n.stocks],demands:[...p.demands.filter(d=>!removed.has(d.id)),...n.demands],allocations:[...p.allocations.filter(x=>!removed.has(x.demand_id)),...n.allocations.map(flow)],transfers:[...p.transfers.filter(x=>!affected.has(x.from)&&!affected.has(x.to)),...n.transfers.map(flow)],conversions:[...p.conversions.filter(x=>!affected.has(x.from)&&!affected.has(x.to)),...n.conversions.map(flow)]};});
 out.model_diagnostics={...old.model_diagnostics,terrestrial_prey:diag};
 const validation=validateResourceLedger(out),yr=diag.slice(4),pstats=yr.flatMap(x=>x.prides),wh=yr.flatMap(x=>x.habitats.filter(y=>isWemic(y.h))),rh=yr.flatMap(x=>x.habitats.filter(y=>y.h===WILD));
 const next=[...groups].map(([h,gs])=>{const proj=gs.map(g=>{const copy=structuredClone(g.herd);renew(copy,Math.min(...g.feedHistory));return {id:g.id,peak:mass(copy),replacement:copy.a>=copy.targetA-1e-7&&copy.y>=copy.targetY-1e-7,quota:quota(copy)};});const peak=(sum(proj.map(x=>x.peak))+(h===T(0)?protectedMass:0))/areas.get(h);return {h,peak_kg_km2:peak,cap:isWemic(h)?c.cap:3000,minimum_winter_gross_forage_kg_km2:peak*.02*91/(season[0]*plantAccess[0]),stage_replacement:proj.every(x=>x.replacement),quota:sum(proj.map(x=>x.quota))};});
 const aggregate={};for(const p of out.periods.slice(4))for(const d of p.demands.filter(affectedDemand)){const k=d.habitat_id+'|'+d.resource_id,x=aggregate[k]??={required:0,satisfied:0};x.required+=d.required;x.satisfied+=d.satisfied;}
 const closure=[...groups].map(([h,gs])=>({h,excess_adults:sum(gs.map(g=>Math.max(0,g.herd.a-g.herd.targetA))),excess_young:sum(gs.map(g=>Math.max(0,g.herd.y-g.herd.targetY))),excess_live_kg:sum(gs.map(g=>partialSurplus(g.herd))),stage_deficit_adults:sum(gs.map(g=>Math.max(0,g.herd.targetA-g.herd.a))),stage_deficit_young:sum(gs.map(g=>Math.max(0,g.herd.targetY-g.herd.y)))}));
 const stats={target_cycle_closure:closure, wemic_required_kg:sum(pstats.map(x=>x.required)),wemic_delivered_kg:sum(pstats.map(x=>x.delivered)),weakest_pride_quarter:pstats.reduce((a,b)=>b.fraction<a.fraction?b:a),peak_wemic_kg_km2:Math.max(...wh.map(x=>x.preharvest_kg/x.area)),peak_wild_kg_km2:Math.max(...rh.map(x=>x.preharvest_kg/x.area)),wemic_strict_quota_raw_kg:sum(wh.flatMap(x=>x.renewableEvents.map(e=>e.strict_quota))),wemic_partial_diagnostic_raw_kg:sum(wh.flatMap(x=>x.renewableEvents.map(e=>e.partial_diagnostic))),wemic_raw_harvest_kg:sum(wh.map(x=>x.eligible_raw_harvest)),wemic_protected_competitor_raw_kg:sum(wh.map(x=>x.competitor_raw)),regional_raw_harvest_kg:sum(rh.map(x=>x.eligible_raw_harvest)),weakest_wemic_feed:Math.min(...wh.map(x=>x.min_feed)),weakest_wild_feed:Math.min(...rh.map(x=>x.min_feed)),stage_replacement:wh.every(x=>x.herds.every(g=>g.a>=g.targetA-1e-7&&g.y>=g.targetY-1e-7)),regional_stage_replacement:rh.every(x=>x.herds.every(g=>g.a>=g.targetA-1e-7&&g.y>=g.targetY-1e-7)),cap_ok:wh.every(x=>x.cap_ok)&&rh.every(x=>x.cap_ok),next_pulse:next,booked_ship_days:sum(yr.flatMap(p=>p.ship.map(s=>s.booked_days))),shipment_delivered:sum(yr.flatMap(p=>p.ship.map(s=>s.delivered))),aggregate};
 const path=rec+'v120g_ledger_'+c.id+'.json.gz',buf=zlib.gzipSync(JSON.stringify(out),{level:9,mtime:0});if(write)fs.writeFileSync(path,buf);else assert(buf.equals(fs.readFileSync(path)),path+' replay differs');
 const summary={...ref,id:c.id,terrestrial_config:c,ledger:path,sha256:crypto.createHash('sha256').update(buf).digest('hex'),terrestrial:stats,validation,conditional_pass:validation.all_finite_demands_met&&validation.unresolved_holds===0&&stats.stage_replacement&&stats.regional_stage_replacement&&stats.cap_ok&&next.every(x=>x.stage_replacement&&x.peak_kg_km2<=x.cap)};
 console.log(c.id,'wemic',Math.round(stats.wemic_delivered_kg),'/',Math.round(stats.wemic_required_kg),'worst',stats.weakest_pride_quarter.fraction,'peak',stats.peak_wemic_kg_km2,'replacement',stats.stage_replacement,'next peak',Math.max(...next.filter(x=>isWemic(x.h)).map(x=>x.peak_kg_km2)));return summary;
}
const scenarios=configs.map(run);assert(scenarios.every(x=>!x.conditional_pass));
const manifest={version:'V120g',scope:'Prompt 13E only; unchanged V119w and V120f agriculture, V120e owner, V120d forest, V120c marine',source_sha256:W.source_sha256,inputs:[aPath,cPath,wPath,fPath,ref.ledger,gPath,forestPath,'data/scoped_requirements_v119o.json'].map(path=>({path,sha256:sha(path)})),sources,selected_reference_id:'bounded_forage',selection_note:'Preserves 7.5 kg adult-equivalent reference ration, historical density 12 and 3,000 kg/km² cap; improved conditional usable grass only, not a certified local ecology. Productive-rate and migration alternatives retain the 7.5 kg ration; historical lower-ration case remains exclusive.',historical:{ref_bounds:historical.bounds,productive_bounds:prior.bounds,failures:A.scenarios.filter(x=>!x.conditional_pass).length},analytics:analytic,original_optimistic_first_pulse:originalOptimistic,lower_ration_sensitivity:{annual_kg:foodKg(5.8,.4,365)*240,reference_annual_kg:foodKg(7.5,.5,365)*240,male_7_5_female_5_8_cub_point4_annual_kg:(16*7.5+24*5.8+12*.4*5.8)*365*240},original_reference_cap_failure:originalRefCapFailure,energy_MJ_per_kg_inherited:6,territory:{pride_count:240,pride_members:52,tribe_count:8,prides_per_tribe:30,area_km2:ref.land.wemic,accounting_share_per_pride_km2:ref.land.wemic/240,territorial_geometry_verified:false},regional_bounds:regionalBounds,all_m2_alternatives:F.all_m2_alternatives,scope_alternatives:F.scope_alternatives,scenarios,global_census_changed:false,area_credit_authorized:false,resource_credit_authorized:false,physical_placement_verified:false,stop_before_13F:true};
const path=rec+'v120g_terrestrial_prey.json',data=JSON.stringify(manifest)+'\n';if(write)fs.writeFileSync(path,data);else assert.equal(data,fs.readFileSync(path,'utf8'));
