// GE-RESOURCE-1 replacement slice, not an additional fishery stock.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
const root='research/reconciliation/',read=n=>JSON.parse(zlib.gunzipSync(fs.readFileSync(root+n+'.json.gz')));
const D=read('v120z_ordinary_detail'),P=read('v120y_physical_detail'),G=read('v120y_physical_geometry');
const sites=D.fish_access.intensified_existing_fishery_alternatives.find(x=>x.access_ceiling===.9).sites;
const prov=['R18:freshwater'], withProv=x=>({...x,provenance:prov});
const places=new Map(G.placements.map(x=>[x.id,x]));
const l={schema:'GE-RESOURCE-1',scenario_id:'V120z:local-fish-access-replacement',exclusive_set:'V120y:extension-access-or-R18:in-place-intensification',census_ref:'V119w',
 sources:[{id:prov[0],ref:'V120y fish_access, V120z intensification and service comparators; MM2E p34',evidence:'conditional, not physically certified'}],
 regions:[withProv({id:'R18:basin'})],habitats:[],populations:[],resources:[withProv({id:'RES:fish_live',unit:'kg_live_wet',kind:'physical'}),withProv({id:'RES:fish_edible',unit:'kg_edible_wet',kind:'physical'})],accounts:[],access:[],parameters:[],dependencies:[],holds:[withProv({id:'R18:catch-and-landing',status:'unresolved',note:'0.90 local capture ceiling, actual gear, shoreline encampments and food acceptance not certified'})],periods:[]};
const ids=new Set();
for(const site of sites){
 const h=site.tile;l.habitats.push(withProv({id:h,region_id:'R18:basin',area_km2:site.area_km2,existing_water_owner:site.existing_water_owner,additional_area_credit_km2:0}));
 for(const [key,res] of [['live','RES:fish_live'],['edible','RES:fish_edible']])l.accounts.push(withProv({id:h+':'+key,stock_key:'R9:fish:existing:'+h+':R18-slice:'+key,resource_id:res,habitat_id:h,population_id:null}));
 l.access.push(withProv({id:h+':delivery',from_habitat:h,to_habitat:h,resource_id:'RES:fish_edible',status:'provisional',capacity_per_period:Math.max(...site.quarters.map(x=>x.kg))}));
 for(const q of P.fish_access.slice(0,4))for(const [id,kg] of Object.entries(q.conditional_replacement_by_recipient_kg)){
  const p=places.get(id);if(!kg||p.tile!==h||ids.has(id))continue;ids.add(id);
  l.populations.push(withProv({id,quantity:p.quantity,unit:'individual',role:'mandatory_catalogue',habitat_id:h,census_interval:p.census_interval}));
 }
}
for(let i=0;i<8;i++){
 const per=P.fish_access[i],p={id:per.period,ordinal:i,days:[91,91,91,92][i%4],season:['winter','spring','summer','autumn'][i%4],stocks:[],transfers:[],conversions:[],demands:[],allocations:[]};
 for(const s of sites){
  const h=s.tile,z=s.quarters[i%4],prefix=per.period+'|'+h;
  const losses=[['natural mortality',z.mortality_live_kg],['retained competing predators',z.competing_live_kg],['historical harvest retained: not new credit',z.old_harvest_live_kg],['unharvested density surplus',Math.max(0,z.expiry_after_live_kg)]].map(([reason,amount])=>({reason,amount}));
  p.stocks.push(withProv({id:h+':live',opening:z.opening_live_kg,production:z.recruit_live_kg,production_ref:prefix+':existing-recruitment-slice',closing:z.closing_live_kg,losses}),withProv({id:h+':edible',opening:0,production:0,closing:0,losses:[{reason:'finite delivery loss',amount:z.delivery_loss_edible_kg}]}));
  p.conversions.push(withProv({id:prefix+':catch',from:h+':live',to:h+':edible',input:z.new_harvest_live_kg,output:z.new_harvest_live_kg*.65,yield:.65,basis:'kg_edible_wet/kg_live_wet'}));
  for(const [id,kg] of Object.entries(per.conditional_replacement_by_recipient_kg)){
   if(!kg||places.get(id).tile!==h)continue;
   const d=prefix+'|'+id;p.demands.push(withProv({id:d,population_id:id,habitat_id:h,resource_id:'RES:fish_edible',required:kg,satisfied:kg,unmet:0}));
   p.allocations.push(withProv({id:d+':allocate',account_id:h+':edible',demand_id:d,amount:kg,access_id:h+':delivery'}));
  }
 }
 l.periods.push(p);
}
const result=validateResourceLedger(l);
assert.equal(result.periods.length,8);
assert(result.periods.every(p=>p.unmet_demands===0));
const bad=(name,f)=>{const c=structuredClone(l);f(c);assert.throws(()=>validateResourceLedger(c));console.log('PASS reject '+name)};
bad('recount previously booked fish harvest',x=>x.periods[1].stocks[0].losses[2].amount-=100);
bad('double fish stock',x=>x.accounts.push({...x.accounts[0],id:'duplicate'}));
bad('unfunded catch',x=>x.periods[0].conversions[0].input+=100);
bad('carryover depletion',x=>x.periods[4].stocks[0].opening-=100);
bad('overdraw local access route',x=>x.access[0].capacity_per_period=0);
const out={version:'V120z',exclusive_set:l.exclusive_set,physical_verified:false,validation:result,annual_conditional_delivered_kg:l.periods.slice(4).flatMap(p=>p.demands).reduce((a,b)=>a+b.satisfied,0),net_access_credit_kg_y:0};
const path=root+'v120z_fish_replay.json', txt=JSON.stringify(out,null,2)+'\n';
if(process.argv.includes('--write'))fs.writeFileSync(path,txt);else assert.equal(fs.readFileSync(path,'utf8'),txt);
console.log('PASS fish replacement GE-RESOURCE-1, two annual cycles; actual capture and landing held');
