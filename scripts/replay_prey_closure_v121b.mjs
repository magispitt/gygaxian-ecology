import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
const root='research/reconciliation/',read=n=>JSON.parse(zlib.gunzipSync(fs.readFileSync(root+n+'.json.gz')));
const D=read('v121b_prey_detail'),P=read('v121a_creature_detail');
const old=new Map(P.domains.map(h=>[h.id,h])),pr=['R20:prey'],w=x=>({...x,provenance:pr});
const l={schema:'GE-RESOURCE-1',scenario_id:'V121b:conditional-prey',exclusive_set:'V121a-plus-R20-replacement-slices',census_ref:'V119w',sources:[{id:pr[0],ref:'V121b R20 detail/source review, V121a parent stocks and V120z fish',evidence:'conditional geometry, prey renewal, access and energy; not physical delivery'}],regions:[w({id:'R20:Prime'})],habitats:[],populations:[],resources:[],accounts:[],access:[],parameters:[],dependencies:[],holds:[w({id:'R20:physical',status:'unresolved',note:'site, soil, water, refuges, group access, nutritional and behavioural assumptions; ordinary residuals separately indexed'})],periods:[]};
const FOOD='RES:animal_edible',FISH='RES:fish_edible',DRY='RES:forage_dry',LIVE='RES:R20_live_prey',LF='RES:R20_live_fish',FEED='RES:R20_native_feed',WATER='RES:R20_water';
const units={[FOOD]:'kg_edible_wet',[FISH]:'kg_edible_wet',[DRY]:'kg_dry',[LIVE]:'kg_live_wet',[LF]:'kg_live_wet',[FEED]:'kg_dry',[WATER]:'litre'};
for(const [id,unit] of Object.entries(units))l.resources.push(w({id,unit,kind:'physical'}));
const habitats=new Set(),accounts=new Set(),routes=new Set(),population=new Set(),parentIds=new Set();
function hab(id,area=null){if(!habitats.has(id)){habitats.add(id);l.habitats.push(w({id,region_id:'R20:Prime',area_km2:area}));}}
const parentHab=h=>h.source_parent||h.id;
function account(id,res,habitat){if(!accounts.has(id)){accounts.add(id);l.accounts.push(w({id,stock_key:id,resource_id:res,habitat_id:habitat,population_id:null}));}}
function route(id,from,to,res,cap){if(!routes.has(id)){routes.add(id);l.access.push(w({id,from_habitat:from,to_habitat:to,resource_id:res,status:'provisional',capacity_per_period:cap}));}}
const groupId=(m)=>m.pool+'@'+m.start+'+'+m.n;
for(const [id,r] of Object.entries(D.regions)){
 const dest='R20:recipient:'+id;hab(dest);
 for(const m of r.members){const pid=groupId(m);assert(!population.has(pid));population.add(pid);l.populations.push(w({id:pid,quantity:m.n,unit:'individual',role:'mandatory_catalogue',habitat_id:dest,census_interval:{pool_id:m.pool,start:m.start,n:m.n}}));}
}
for(const h of D.domains){
 const hh=parentHab(h);hab(hh,h.area_km2);
 if(h.source_parent)parentIds.add(h.source_parent);
 account(h.id+':edible',h.actual_resource,hh);
 if(['wet','dry','ungulate','fish'].includes(h.kind))account(h.id+':live',h.kind==='fish'?LF:LIVE,hh);
 if(['wet','dry','ungulate'].includes(h.kind)&&!h.source_parent){account(h.id+':feed',FEED,hh);account(h.id+':water',WATER,hh);}
 route(h.id+':delivery',hh,'R20:recipient:'+h.region,h.actual_resource,Math.max(...h.quarters.map(q=>q.delivered_kg)));
}
// One and only one parent stock ledger per shared producer, preserving earlier
// production, consumers and old credited withdrawal. This is a replacement
// accounting view, NOT an extra resource production ledger to add to V121a.
for(const id of parentIds){
 const h=old.get(id);assert(h);
 if(h.kind==='prey'){account(id+':shared-feed',FEED,id);account(id+':shared-water',WATER,id);}
 if(D.domains.some(x=>x.source_parent===id&&x.kind==='prey-expiry'))account(id+':old-live',LIVE,id);
 if(D.domains.some(x=>x.source_parent===id&&x.kind==='plant-expiry'))account(id+':old-plant',DRY,id);
}
const loss=(reason,amount)=>({reason,amount:Math.max(0,amount)});
const sum=(xs,f)=>xs.reduce((a,b)=>a+f(b),0);
for(let i=0;i<8;i++){
 const q=i%4,p={id:'Y'+Math.floor(i/4)+'Q'+(q+1),ordinal:i,days:[91,91,91,92][q],season:'Q'+(q+1),stocks:[],transfers:[],conversions:[],demands:[],allocations:[]};
 const stock=(id,opening,production,closing,losses)=>p.stocks.push(w({id,opening,production,closing,production_ref:p.id+'|'+id,losses}));
 for(const id of parentIds){
  const h=old.get(id),z=h.quarters[q],children=D.domains.filter(x=>x.source_parent===id);
  if(h.kind==='prey'){
   const feed=sum(children.filter(x=>x.kind==='dry'),x=>x.quarters[q].forage_consumed_kg);
   const water=sum(children,x=>(x.quarters[q].water_consumed_l||0)+(x.quarters[q].work_water_l||0));
   stock(id+':shared-feed',0,z.forage_production_kg,0,[loss('retained competitors',z.forage_competing_kg),loss('retained R19 prey feed',z.forage_consumed_kg),loss('R20 additional prey feed debit',feed),loss('remaining expiry',z.forage_expired_kg-feed)]);
   stock(id+':shared-water',0,z.water_production_l,0,[loss('retained R19 prey water',z.water_consumed_l),loss('R20 prey and movement water debit',water),loss('remaining expiry',z.water_expired_l-water)]);
   const ch=children.find(x=>x.kind==='prey-expiry');
   if(ch){const v=ch.quarters[q].catch_live_kg;
    stock(id+':old-live',z.opening_live_kg,z.production_live_kg,z.closing_live_kg,[loss('natural mortality',z.natural_live_kg),loss('retained competitors',z.competing_live_kg),loss('retained R19 credited harvest',z.catch_live_kg),loss('remaining density expiry',z.expiry_live_kg-v)]);
   }
  }else{
   const ch=children.find(x=>x.kind==='plant-expiry');assert(ch);
   const v=ch.quarters[q].catch_live_kg;
   stock(id+':old-plant',0,z.production_kg,0,[loss('retained competitors',z.competing_kg),loss('retained R19 harvest',z.harvest_kg),loss('remaining expiry',z.expiry_kg-v)]);
  }
 }
 for(const h of D.domains){
  const z=h.quarters[q],pre=p.id+'|'+h.id,physical=['wet','dry','ungulate','fish'].includes(h.kind);
  if(physical){
   stock(h.id+':live',z.opening_live_kg,z.production_live_kg,z.closing_live_kg,[loss('natural mortality',z.natural_live_kg),loss('retained competitor food',z.competing_live_kg),loss('old fish harvest',z.old_harvest_live_kg||0),loss('unclaimed density feedback',z.expiry_live_kg)]);
   if(h.kind!=='fish'&&!h.source_parent){
    stock(h.id+':feed',0,z.forage_production_kg,0,[loss('competitors',z.forage_competing_kg),loss('prey intake',z.forage_consumed_kg),loss('remaining expiry',z.forage_expired_kg)]);
    stock(h.id+':water',0,z.water_production_l,0,[loss('prey water',z.water_consumed_l),loss('work and relocated population water',z.work_water_l),loss('remaining expiry',z.water_expired_l)]);
   }
  }
  stock(h.id+':edible',0,0,0,[loss('handling loss',z.handling_loss_kg),loss('extra forager energy',z.work_food_kg)]);
  const from=physical?h.id+':live':h.source_parent+':'+(h.kind==='plant-expiry'?'old-plant':'old-live');
  p.conversions.push(w({id:pre+':catch',from,to:h.id+':edible',input:z.catch_live_kg,output:z.catch_live_kg*z.edible_yield,yield:z.edible_yield,basis:h.kind==='plant-expiry'?'kg_dry/kg_dry':'kg_edible_wet/kg_live_wet'}));
  for(const a of z.allocations)for(const m of a.recipient_group_shares){
   const amount=a.actual_kg*m.credit_kg/a.credit_kg;
   if(amount<1e-10)continue;
   const pid=groupId(m),id=pre+'|'+a.row+'|'+pid,dest='R20:recipient:'+h.region;
   p.demands.push(w({id,population_id:pid,habitat_id:dest,resource_id:h.actual_resource,required:amount,satisfied:amount,unmet:0,original_ref:a.row}));
   p.allocations.push(w({id:id+':allocate',account_id:h.id+':edible',demand_id:id,amount,access_id:h.id+':delivery'}));
  }
 }
 l.periods.push(p);
}
const result=validateResourceLedger(l);
assert.equal(result.periods.length,8);
for(const h of D.domains.filter(x=>['wet','dry','ungulate'].includes(x.kind))){
 for(let i=0;i<8;i++){
  const z=h.quarters[i%4].stage,next=h.quarters[(i+1)%4].stage;
  z.closing.forEach((v,j)=>assert.ok(Math.abs(v-next.opening[j])<1e-5));
 }
}
const bad=(name,f)=>{const c=structuredClone(l);f(c);assert.throws(()=>validateResourceLedger(c));console.log('PASS reject '+name);};
bad('duplicate physical parent account',c=>c.accounts.push({...c.accounts.find(x=>x.id==='R19:island-game:shared-feed'),id:'duplicate'}));
bad('double spend R19 island feed',c=>c.periods[0].stocks.find(x=>x.id==='R19:island-game:shared-feed').losses[2].amount+=100);
bad('remove retained R19 game harvest',c=>c.periods[0].stocks.find(x=>x.id==='R19:island-game:old-live').losses[2].amount-=100);
bad('unfunded new harvest',c=>c.periods[0].conversions[0].input+=100);
bad('depleted opening stock',c=>c.periods[4].stocks.find(x=>x.id.endsWith(':live')).opening-=100);
bad('unavailable delivery',c=>{const a=c.periods[0].allocations[0];c.access.find(x=>x.id===a.access_id).status='unresolved'});
const out={version:'V121b',physical_verified:false,global_food_feasibility:false,validation:result,annual_actual_kg:sum(l.periods.slice(4).flatMap(p=>p.allocations),x=>x.amount),parent_reconciled_stocks:[...parentIds],all_scope_allocations_pass:result.all_finite_demands_met};
const path=root+'v121b_prey_replay.json',txt=JSON.stringify(out,null,2)+'\n';
if(process.argv.includes('--write'))fs.writeFileSync(path,txt);else assert.equal(fs.readFileSync(path,'utf8'),txt);
console.log('PASS eight quarters and conserved replacement stocks; actual physical or ordinary world feasibility not certified');
