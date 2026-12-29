import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
const root='research/reconciliation/',read=n=>JSON.parse(zlib.gunzipSync(fs.readFileSync(root+n+'.json.gz')));
const D=read('v121a_creature_detail'),G=read('v120y_physical_geometry');
const places=new Map(G.placements.map(p=>[p.id,p]));
const prov=['R19:native'],w=x=>({...x,provenance:prov});
const l={schema:'GE-RESOURCE-1',scenario_id:'V121a:conditional-creature-closure',exclusive_set:'V120z-plus-R19-uncredited-slices',census_ref:'V119w',
 sources:[{id:prov[0],ref:'V121a creature detail, MM2E targeted pages, V120k stages and V120z fish recruitment',evidence:'conditional analogues and source requirements separated; no physical accommodation'}],
 regions:[w({id:'R19:Prime'})],habitats:[],populations:[],resources:[],accounts:[],access:[],parameters:[],dependencies:[],holds:[w({id:'R19:physical',status:'unresolved',note:'conditional energy only: precise producer/access footprint, competition and nutrition unverified'}),w({id:'R19:planar',status:'unresolved',note:'Astral substrate/energy and underground fish held'})],periods:[]};
const resources={'RES:animal_edible':'kg_edible_wet','RES:fish_edible':'kg_edible_wet','RES:forage_dry':'kg_dry','RES:R19_live_game':'kg_live_wet','RES:R19_live_fish':'kg_live_wet','RES:R19_native_feed':'kg_dry','RES:R19_water':'litre'};
for(const [id,unit] of Object.entries(resources))l.resources.push(w({id,unit,kind:'physical'}));
const habitats=new Set(),ids=new Set(),access=new Set();
function hab(id,area=null){if(!habitats.has(id)){habitats.add(id);l.habitats.push(w({id,region_id:'R19:Prime',area_km2:area}));}}
function account(h,s,res){l.accounts.push(w({id:h+':'+s,stock_key:h+':exclusive:'+s,resource_id:res,habitat_id:h,population_id:null}));}
for(const h of D.domains){
 hab(h.id,h.area_km2);
 account(h.id,'edible',h.actual_resource);
 if(h.kind!=='plants')account(h.id,'live',h.kind==='fish'?'RES:R19_live_fish':'RES:R19_live_game');
 if(h.kind==='prey'){account(h.id,'feed','RES:R19_native_feed');account(h.id,'water','RES:R19_water');}
 for(const q of h.quarters)for(const a of q.allocations){
  const p=places.get(a.population_id), dest='R19:recipient:'+p.tile;
  hab(dest);
  if(!ids.has(p.id)){ids.add(p.id);l.populations.push(w({id:p.id,quantity:p.quantity,unit:'individual',role:p.role,habitat_id:dest,census_interval:p.census_interval}));}
  const route=h.id+'|'+dest;
  if(!access.has(route)){access.add(route);l.access.push(w({id:route,from_habitat:h.id,to_habitat:dest,resource_id:h.actual_resource,status:'provisional',capacity_per_period:Math.max(...h.quarters.map(x=>x.delivered_kg))}));}
 }
}
const loss=(reason,amount)=>({reason,amount:Math.max(0,amount)});
for(let i=0;i<8;i++){
 const q=i%4,p={id:'Y'+Math.floor(i/4)+'Q'+(q+1),ordinal:i,days:[91,91,91,92][q],season:['Q1','Q2','Q3','Q4'][q],stocks:[],transfers:[],conversions:[],demands:[],allocations:[]};
 for(const h of D.domains){
  const z=h.quarters[q],pre=p.id+'|'+h.id;
  const stock=(s,opening,production,closing,losses)=>p.stocks.push(w({id:h.id+':'+s,opening,production,closing,production_ref:pre+':'+s,losses}));
  if(h.kind==='plants'){
   stock('edible',0,z.production_kg,0,[loss('retained competing consumers',z.competing_kg),loss('uncollected plant production',z.expiry_kg),loss('handling and decay',z.handling_loss_kg),loss('forager energy debit (dry edible proxy)',z.work_food_kg)]);
  }else{
   stock('live',z.opening_live_kg,z.production_live_kg,z.closing_live_kg,[loss('natural mortality',z.natural_live_kg),loss('competing consumers',z.competing_live_kg),loss('existing credited fish harvest',z.old_harvest_live_kg||0),loss('unclaimed density feedback',z.expiry_live_kg)]);
   stock('edible',0,0,0,[loss('handling and decay',z.handling_loss_kg),loss('forager energy debit (edible proxy)',z.work_food_kg)]);
   p.conversions.push(w({id:pre+':catch',from:h.id+':live',to:h.id+':edible',input:z.catch_live_kg,output:z.catch_live_kg*z.edible_yield,yield:z.edible_yield,basis:'kg_edible_wet/kg_live_wet'}));
   if(h.kind==='prey'){
    stock('feed',0,z.forage_production_kg,0,[loss('other consumers',z.forage_competing_kg),loss('prey intake',z.forage_consumed_kg),loss('remaining forage expiry or inaccessible',z.forage_expired_kg)]);
    stock('water',0,z.water_production_l,0,[loss('prey intake',z.water_consumed_l),loss('unclaimed renewable water',z.water_expired_l)]);
   }
  }
  for(const a of z.allocations){
   const dest='R19:recipient:'+places.get(a.population_id).tile,id=pre+'|'+a.row;
   p.demands.push(w({id,population_id:a.population_id,habitat_id:dest,resource_id:h.actual_resource,required:a.actual_kg,satisfied:a.actual_kg,unmet:0,original_ref:a.row}));
   p.allocations.push(w({id:id+':allocate',account_id:h.id+':edible',demand_id:id,amount:a.actual_kg,access_id:h.id+'|'+dest}));
  }
 }
 l.periods.push(p);
}
const result=validateResourceLedger(l);
assert.equal(result.periods.length,8);
for(const h of D.domains.filter(h=>h.kind==='prey')){
 for(let i=0;i<8;i++){
  const z=h.quarters[i%4].stage,next=h.quarters[(i+1)%4].stage;
  z.closing.forEach((v,j)=>assert.ok(Math.abs(v-next.opening[j])<1e-6));
 }
}
const bad=(name,f)=>{const c=structuredClone(l);f(c);assert.throws(()=>validateResourceLedger(c));console.log('PASS reject '+name)};
bad('duplicate native producer credit',c=>c.accounts.push({...c.accounts[0],id:'copied-stock'}));
bad('retained historic fish harvest removed',c=>c.periods[0].stocks.find(x=>x.id==='R19:western-fish:live').losses[2].amount-=100);
bad('unfunded prey harvest',c=>c.periods[0].conversions[0].input+=100);
bad('depleted opening live stock',c=>c.periods[4].stocks.find(x=>x.id==='R19:western-fish:live').opening-=100);
bad('unavailable collection route',c=>c.access[0].status='unresolved');
const out={version:'V121a',physical_verified:false,all_scope_allocations_pass:result.all_finite_demands_met,validation:result,annual_actual_kg:l.periods.slice(4).flatMap(p=>p.allocations).reduce((a,b)=>a+b.amount,0),global_food_feasibility:false};
const path=root+'v121a_creature_replay.json',txt=JSON.stringify(out,null,2)+'\n';
if(process.argv.includes('--write'))fs.writeFileSync(path,txt);else assert.equal(fs.readFileSync(path,'utf8'),txt);
console.log('PASS eight quarters; existing fish stocks retained; scope food accounting only');
