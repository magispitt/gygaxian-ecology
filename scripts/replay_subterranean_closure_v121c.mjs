// GE-RESOURCE-1 R21 conditional flow replay. No claim of actual karst/food feasibility.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
import {pairedCertificates} from './lib/owner_economy_v120e.mjs';
const root='research/reconciliation/';
const D=JSON.parse(zlib.gunzipSync(fs.readFileSync(root+'v121c_subterranean_detail.json.gz')));
const C=D.reference, w=x=>({...x,provenance:['R21:MODEL','R21:MM']});
const E={RES:0,'RES:animal_edible':6,'RES:fish_edible':5,'RES:forage_dry':7,'RES:crop_dry':14};
const l={schema:'GE-RESOURCE-1',scenario_id:'V121c:reference',exclusive_set:'V121c:conditional-cave',census_ref:'V119w',sources:[
{id:'R21:MODEL',ref:'V121c declared surface catchments, stage and trophic budgets',evidence:'conditional'},
{id:'R21:MM',ref:'TSR2140 1994 printed pp179,215-216,251,264-265,298,300 and other scoped pages; see manifest',evidence:'primary prose; numerical rates provisional'}
],regions:[],habitats:[],populations:[],resources:[],accounts:[],access:[],parameters:[],dependencies:[],holds:[],periods:[]};
const seen=new Set(),am=new Map(),pop=new Map(),hm=new Map(),routeMap=new Map();
const habitat=(id,region,area=null)=>{if(!hm.has(id)){const h=w({id,region_id:region,area_km2:area});hm.set(id,h);l.habitats.push(h)}return id};
for(const region of ['north','west','owner'])l.regions.push(w({id:'R21:'+region}));
for(const p of D.parcels)habitat(p.id,'R21:'+(p.id.includes('north')?'north':'west'),p.area_km2);
for(const region of ['north','west'])habitat('R21:'+region+':cave','R21:'+region);
habitat('R21:owner:held','R21:owner');
const resource=(id,unit,kind='physical')=>{if(!seen.has(id)){seen.add(id);l.resources.push(w({id,unit,kind}))}return id};
const live=resource('RES:live_wet','kg_live_wet'), det=resource('RES:R21:surface_detritus','kg_dry'),forage=resource('RES:forage_dry','kg_dry'),water=resource('RES:R21:water','litre'),
 oxygen=resource('RES:R21:oxygen_kg','unit'),air=resource('RES:R21:airflow_volume','m3','service'),n=resource('RES:R21:nitrogen','kg_dry'),p=resource('RES:R21:phosphorus','kg_dry'),work=resource('RES:worker_day','worker_day','service');
for(const [lane,ch] of Object.entries(C.channels))resource(ch.resource,ch.kind==='fungal'?'kg_dry':'kg_edible_wet');
resource('RES:brain_victim_equivalent','unit');resource('RES:humanoid_flesh','kg_edible_wet');resource('RES:maintenance','unit');
const account=(id,h,r,owner=null)=>{assert.ok(!am.has(id));const a=w({id,habitat_id:h,resource_id:r,population_id:owner,stock_key:id});am.set(id,a);l.accounts.push(a);return id};
const addPop=(id,habitat_id,quantity,role='mandatory_catalogue',unit='individual')=>{if(!pop.has(id)){const x=w({id,habitat_id,quantity,role,unit});pop.set(id,x);l.populations.push(x)}return id};
for(const wkey of C.work){
 const id=wkey.pool;const region=id.includes('kuo_toa')||id.includes('myconid')?'north':'west';
 const h=habitat('R21:recipient:'+id,'R21:'+region);
 addPop(id,h,wkey.n);
 if(!am.has('R21:time:'+id))account('R21:time:'+id,h,work,id);
}
for(const r of D.owner_dependency.rows){const id=r.population_id;const quantity=id.includes('elderbrain')?1:id.includes('illithid')?2000:19910;addPop(id,'R21:owner:held',quantity,'mandatory_catalogue',id.includes('elderbrain')?'unit':'individual')}
const regions={north:'R21:north-karst-catchment',west:'R21:west-karst-catchment'};
for(const region of ['north','west']){
 const surf=regions[region],cave='R21:'+region+':cave';
 account(region+':surface_det',surf,det);account(region+':cave_det',cave,det);
 account(region+':surface_water',surf,water);account(region+':clean_water',cave,water);account(region+':aquatic_water',cave,water);account(region+':waste_water',cave,water);
 account(region+':oxygen',cave,oxygen);account(region+':air',cave,air);
 account(region+':N',cave,n);account(region+':P',cave,p);
}
const game='R21:west-cave-mouth-game';
account('game:forage',game,forage);account('game:water',game,water);
for(const [lane,ch] of Object.entries(C.channels)){
 const h=lane==='west-game'?game:'R21:'+lane.split('-')[0]+':cave';
 if(ch.kind==='live'){
  const qty=C.seasons[0].cohorts[lane].opening_head_equivalent;
  const owner=addPop('SUPPORT:R21:'+lane,h,qty,'conditional_nonmandatory_prey_equivalent');
  account(lane+':live',h,live,owner);
 } 
 account(lane+':edible',h,ch.resource);
}
for(const a of D.holds)l.holds.push(w({id:'R21:hold:'+l.holds.length,status:'unresolved',note:a}));
const route=(from,to,res,cap)=>{
 const id='route:'+from+'|'+to+'|'+res;
 if(!routeMap.has(id)){const t=w({id,from_habitat:from,to_habitat:to,resource_id:res,status:'provisional',capacity_per_period:cap});l.access.push(t);routeMap.set(id,t)}else routeMap.get(id).capacity_per_period=Math.max(routeMap.get(id).capacity_per_period,cap);
 return id;
};
const loss=(reason,amount)=>({reason,amount:Math.max(0,amount)});
for(let y=0;y<2;y++)for(let q=0;q<4;q++){
 const z=C.seasons[q],pre='Y'+(y+1)+'Q'+(q+1),period={id:pre,ordinal:y*4+q,season:'Q'+(q+1),days:z.days,stocks:[],transfers:[],conversions:[],demands:[],allocations:[]};
 const stock=(id,opening,production,closing,losses=[])=>period.stocks.push(w({id,opening,production,production_ref:pre+':'+id,closing,losses}));
 const transfer=(f,t,a,id)=>{const f0=am.get(f),t0=am.get(t);period.transfers.push(w({id:pre+':'+id,from:f,to:t,amount:a,access_id:route(f0.habitat_id,t0.habitat_id,f0.resource_id,a)}))};
 const cv=(f,t,i,o,ref)=>{const a=am.get(f),b=am.get(t);const ar=l.resources.find(r=>r.id===a.resource_id),br=l.resources.find(r=>r.id===b.resource_id);
  assert.ok(i>=0&&o>=0);if(i===0){assert.equal(o,0);return}
  period.conversions.push(w({id:pre+':'+ref,from:f,to:t,input:i,output:o,yield:o/i,basis:br.unit+'/'+ar.unit}))};
 for(const region of ['north','west']){
  const c=z.catchments[region],surf=regions[region],cave='R21:'+region+':cave';
  stock(region+':surface_det',0,c.gross_litter_kg,0,[loss('surface retention (not available)',c.gross_litter_kg-c.surface_export_kg),loss('delivery loss before cave',c.surface_export_kg-c.eligible_inlet_kg),loss('unused bypass outside productive gallery',c.detritus_bypassed_kg)]);
  stock(region+':cave_det',0,0,0);
  transfer(region+':surface_det',region+':cave_det',c.detritus_used_kg,region+':det-inlet');
  const clean=c.clean_flow_m3*1000,aq=c.aquatic_flow_m3*1000,returnFlow=c.waste_flow_m3*1000;
  stock(region+':surface_water',0,c.runoff_m3*1000,0,[loss('retained outside cave',c.runoff_m3*1000-clean-aq-returnFlow)]);
  stock(region+':clean_water',0,0,0,[loss('processing and work water',c.clean_used_l),loss('separate basic water reserve for scoped recipients',c.resident_basic_water_l),loss('unused clean flow',clean-c.clean_used_l-c.resident_basic_water_l)]);
  stock(region+':aquatic_water',0,0,0,[loss('throughflow and explicitly unverified effluent',aq)]);
  transfer(region+':surface_water',region+':clean_water',clean,region+':clean-transfer');
  transfer(region+':surface_water',region+':aquatic_water',aq,region+':aquatic-transfer');
  stock(region+':waste_water',0,0,0,[loss('dedicated gravity return flow for unverified waste clearance',returnFlow)]);
  transfer(region+':surface_water',region+':waste_water',returnFlow,region+':waste-transfer');
  assert.ok(c.detritus_used_kg<=c.waste_capacity_dry_kg+1e-5);
  assert.ok(c.nitrogen_input_kg<=c.waste_capacity_N_kg+1e-5);
  assert.ok(c.phosphorus_input_kg<=c.waste_capacity_P_kg+1e-5);
  stock(region+':oxygen',0,c.oxygen_available_kg,0,[loss('finite dissolved oxygen consumed',c.oxygen_used_kg),loss('unspent oxygen above minimum DO',c.oxygen_available_kg-c.oxygen_used_kg)]);
  // Linked dose/oxygen and nutrient dimensions independently tracked; no additional material credit from these bookkeeping rows.
  const av=25*z.days*86400,need=(c.CO2_kg+c.resident_CO2_kg)/.0036;
  stock(region+':air',0,av,0,[loss('required substrate & recipient airflow',need),loss('unclaimed air capacity',av-need)]);
  stock(region+':N',0,c.nitrogen_input_kg,0,[loss('bound to new biomass already in food accounts',c.biomass_nitrogen_kg),loss('uncredited residual N; no recycled food',c.uncredited_nitrogen_kg)]);
  stock(region+':P',0,c.phosphorus_input_kg,0,[loss('bound to new biomass already in food accounts',c.biomass_phosphorus_kg),loss('uncredited residual P; no recycled food',c.uncredited_phosphorus_kg)]);
 }
 stock('game:forage',0,z.game.gross_forage_kg,0,[loss('surface competitors',z.game.forage_competing_kg),loss('uncredited forage',z.game.gross_forage_kg-z.game.forage_competing_kg-z.game.forage_used_kg)]);
 stock('game:water',0,z.game.water_l,0,[loss('prey water',z.game.prey_water_l),loss('worker water',z.game.worker_water_l),loss('uncredited runoff',z.game.water_l-z.game.prey_water_l-z.game.worker_water_l)]);
 for(const [lane,ch] of Object.entries(C.channels)){
  const xs=z.allocations.filter(x=>x.lane===lane),raw=xs.reduce((s,x)=>s+x.raw_kg,0),actual=xs.reduce((s,x)=>s+x.net_actual_kg,0),days=xs.reduce((s,x)=>s+x.worker_days,0);
  const ed=raw*ch.yield_fraction;
  const region=lane.split('-')[0];
  if(ch.kind==='fungal'){
   cv(region+':cave_det',lane+':edible',raw,ed,lane+':fungal-culture');
   stock(lane+':edible',0,0,0,[loss('competition and retention',ed*.2),loss('handling, decomposition/absorption loss',ed*.8*.1),loss('work energy',days*2.5/ch.energy_MJ_per_kg)]);
  }else{
   const s=z.cohorts[lane];
   stock(lane+':live',s.opening_live_kg,0,s.closing_live_kg,[loss('natural mortality uncredited',s.natural_live_kg),loss('native competing consumers',s.competing_live_kg),loss('density regulation not reused',s.expiry_live_kg)]);
   if(lane==='north-fish')cv('north-invert:live',lane+':live',z.fish_transfer.feed_live_kg,s.production_live_kg,lane+':growth-recruitment');
   else if(lane==='west-game')cv('game:forage',lane+':live',z.game.forage_used_kg,s.production_live_kg,lane+':growth-recruitment');
   else cv(region+':cave_det',lane+':live',z.catchments[region].invert_feed_dry_kg,s.production_live_kg,lane+':growth-recruitment');
   cv(lane+':live',lane+':edible',raw,ed,lane+':catch');
   stock(lane+':edible',0,0,0,[loss('handling loss',ed*.1),loss('forager extra energy',days*2.5/ch.energy_MJ_per_kg)]);
  }
  for(const a of xs){
   const id=pre+':'+lane+'|'+a.row,dst=pop.get(a.population_id).habitat_id,source=am.get(lane+':edible').habitat_id;
   const h=w({id,population_id:a.population_id,habitat_id:dst,resource_id:ch.resource,required:a.net_actual_kg,satisfied:a.net_actual_kg,unmet:0,original_ref:a.row});
   period.demands.push(h);period.allocations.push(w({id:id+':food',account_id:lane+':edible',demand_id:id,amount:a.net_actual_kg,access_id:route(source,dst,ch.resource,a.net_actual_kg+(routeMap.get('route:'+source+'|'+dst+'|'+ch.resource)?.capacity_per_period||0))}));
  }
 }
 for(const wk of C.work.filter(x=>x.quarter===q)){
  const id='R21:time:'+wk.pool;
  stock(id,0,wk.allowance_days,0,[loss('retained older commitments and rotation',wk.allowance_days-wk.available_days),loss('new local production duty',wk.new_days),loss('unspent service',wk.available_days-wk.new_days)]);
 }
 for(const d of D.owner_dependency.rows.filter(x=>x.period===q)){
  period.demands.push(w({id:pre+':'+d.original_id,population_id:d.population_id,habitat_id:'R21:owner:held',resource_id:d.resource,required:d.required,satisfied:0,unmet:d.remaining,original_ref:d.original_id}));
 }
 l.periods.push(period);
}
// The route cap is actual shared seasonal throughput, not an independently
// rising account. Recompute max across periods, then use that one cap.
for(const a of l.access){
 let cap=0;
 for(const p of l.periods){const m=p.transfers.filter(x=>x.access_id===a.id).reduce((s,x)=>s+x.amount,0)+p.allocations.filter(x=>x.access_id===a.id).reduce((s,x)=>s+x.amount,0);cap=Math.max(cap,m)}
 a.capacity_per_period=cap;
}
const result=validateResourceLedger(l);
assert.equal(result.periods.length,8);assert.equal(result.all_finite_demands_met,false);
// Scoped food transactions pass, specialized owner obligations remain explicitly unmet.
for(const period of l.periods){
 assert.ok(period.demands.filter(x=>!x.original_ref?.includes('OWNER/')).every(x=>x.unmet===0));
 assert.ok(period.demands.some(x=>x.required===null));
}
for(const s of C.seasons)for(const h of Object.values(s.cohorts)){
 const sum=(a,b)=>a.reduce((z,x,i)=>z+x*b[i],0);
 assert.ok(Math.abs(sum(h.stage.closing,h.stage.mass)+h.nonspawning_live_kg-h.closing_live_kg)<1e-6);
}
const bad=(name,f)=>{const c=structuredClone(l);f(c);assert.throws(()=>validateResourceLedger(c),undefined,name);console.log('PASS reject '+name)};
bad('duplicated physical catchment',c=>c.accounts.push({...c.accounts[0],id:'duplicate'}));
bad('dark production without funded organic input',c=>c.periods[0].stocks.find(x=>x.id==='north-invert:live').production+=100);
bad('duplicated animal food debit',c=>{const a=c.periods[0].allocations[0];c.periods[0].allocations.push({...a,id:'extra'})});
bad('oxygen deficit',c=>c.periods[0].stocks.find(x=>x.id==='north:oxygen').production=0);
bad('overdraft of old worker pool',c=>c.periods[0].stocks.find(x=>x.id.startsWith('R21:time:')).production=0);
bad('unavailable cave mouth route',c=>c.access.find(x=>x.from_habitat.includes('catchment')).status='unresolved');
bad('nonreplenished cohort',c=>c.periods[4].stocks.find(x=>x.id==='north-fish:live').opening-=10);
// Existing V120e exact abstract event fixture: no actual consumable identity.
const e={id:'fixture:abstract',identityRef:'fixture:nonmandatory',eligible:true,mandatory:false,provenance:['fixture'],residualKg:1};
assert.equal(pairedCertificates([],1,1).brain,0);
assert.equal(pairedCertificates([e],1,1).brain,1);
assert.throws(()=>pairedCertificates([e,{...e,id:'fixture:dup'}],2,2));
assert.throws(()=>pairedCertificates([{...e,mandatory:true}],1,1));
assert.throws(()=>pairedCertificates([{...e,eligible:false}],1,1));
console.log('PASS reject duplicate/unverified/mandatory owner events');
const out={version:D.version,physical_verified:false,ordinary_feasible:false,owner_eligible_events:0,scoped_new_transactions_reconciled:true,validation:result,total_annual_new_food_energy_MJ:C.allocations.reduce((s,x)=>s+x.credit_kg*E[D.residual_index.find(r=>r.id===x.row).R21_resource],0)};
const path=root+'v121c_subterranean_replay.json',txt=JSON.stringify(out,null,2)+'\n';
if(process.argv.includes('--write'))fs.writeFileSync(path,txt);else assert.equal(fs.readFileSync(path,'utf8'),txt);
console.log('PASS eight quarters conserved physical input, conversion, access, stocks, labour, oxygen and owner holds');
