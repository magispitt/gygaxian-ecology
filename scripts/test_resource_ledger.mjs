import assert from 'node:assert/strict';
import {SCHEMA,validateResourceLedger} from './lib/resource_ledger.mjs';
const P=['fixture'],ref={provenance:P};
export function fixture(){
 const r=(id,unit,kind='physical')=>({id,unit,kind,...ref});
 const a=(id,resource_id,habitat_id)=>({id,resource_id,habitat_id,population_id:null,stock_key:id,...ref});
 const route=(id,from_habitat,to_habitat,resource_id,capacity_per_period)=>({id,from_habitat,to_habitat,resource_id,status:'provisional',capacity_per_period,...ref});
 const stock=(id,opening,production,closing,loss=0)=>({id,opening,production,production_ref:id+'/birth',closing,losses:[{amount:loss,reason:'natural'}],...ref});
 const period=(i,opening)=>({id:'Q'+i,ordinal:i,season:['winter','spring'][i],days:91,stocks:[stock('prey',opening,20,opening,0),stock('meatA',0,0,0,0),stock('meatB',0,0,0,0)],transfers:[{id:'transfer'+i,from:'meatA',to:'meatB',amount:10,access_id:'road',...ref}],conversions:[{id:'kill'+i,from:'prey',to:'meatA',input:20,output:10,yield:.5,basis:'kg_edible_wet/kg_live_wet',...ref}],demands:[{id:'d'+i,habitat_id:'B',population_id:'herd',resource_id:'meat',required:12,satisfied:10,unmet:2,...ref}],allocations:[{id:'eat'+i,account_id:'meatB',demand_id:'d'+i,amount:10,access_id:'local',...ref}]});
 return {schema:SCHEMA,scenario_id:'fixture',exclusive_set:'fixture_set',census_ref:'fixture:synthetic',sources:[{id:'fixture',ref:'synthetic deterministic test',evidence:'assumption'}],regions:[{id:'R',...ref}],habitats:[{id:'A',region_id:'R',area_km2:1,...ref},{id:'B',region_id:'R',area_km2:1,...ref}],populations:[{id:'herd',role:'mandatory_catalogue',quantity:2,unit:'individual',habitat_id:'B',...ref}],resources:[r('live','kg_live_wet'),r('meat','kg_edible_wet')],accounts:[a('prey','live','A'),a('meatA','meat','A'),a('meatB','meat','B')],access:[route('road','A','B','meat',10),route('local','B','B','meat',10)],parameters:[{id:'rate',unit:'kg_live_wet',status:'assumption',lower:10,value:20,upper:30,...ref}],dependencies:[{id:'diet',population_id:'herd',resource_id:'meat',status:'conditional',note:'test',...ref}],holds:[{id:'unknown',status:'unresolved',note:'unknown source',...ref}],periods:[period(0,100),period(1,100)]};
}
const good=validateResourceLedger(fixture());assert.equal(good.all_finite_demands_met,false);assert.equal(good.periods[0].unmet_demands,1);
const bad=[
 x=>x.accounts[1].stock_key=x.accounts[0].stock_key,
 x=>x.periods[0].allocations.push({...x.periods[0].allocations[0],id:'double'}),
 x=>x.periods[0].stocks[0].closing=99,
 x=>x.periods[1].stocks[0].opening=101,
 x=>x.access[0].status='unresolved',
 x=>x.access[0].capacity_per_period=9,
 x=>x.periods[0].conversions[0].output=11,
 x=>x.periods[0].conversions[0].basis='wrong',
 x=>x.periods[0].demands[0].required=null,
 x=>x.parameters[0].value=31,
 x=>x.periods[0].conversions[0].yield=2,
 x=>x.periods[0].stocks[0].production_ref=null,
 x=>x.periods[0].allocations[0].account_id='prey',
 x=>x.periods[0].allocations[0].amount=-1
];
for(const f of bad){const x=fixture();f(x);assert.throws(()=>validateResourceLedger(x));}
console.log('GE-RESOURCE-1 fixture passed: two seasons, 14 invalid fixtures rejected; unmet demand preserved.');
