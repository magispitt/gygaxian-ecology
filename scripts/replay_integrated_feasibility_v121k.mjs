// R29 scoped conditional replay. Uses GE-RESOURCE-1 and established R4
// seasonal farm replay. Unknowns/physical holds never become allocations.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {run} from './compile_agriculture_candidate_v120l.mjs';
import {R} from './lib/agriculture_v120a.mjs';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
const root='research/reconciliation/',read=n=>JSON.parse(n.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(root+n)):fs.readFileSync(root+n));
const D=read('v121k_integrated_detail.json.gz'),T=read('v120t_resource_closure_ledger.json.gz'),path=root+'v121k_integrated_detail.json.gz';
const near=(a,b)=>assert(Math.abs(a-b)<=1e-4+1e-8*Math.max(Math.abs(a),Math.abs(b)),[a,b]),sum=a=>a.reduce((s,x)=>s+x,0);
const results=[];
for(const m of [...D.freight,{id:'R29:thought_eater_spell_court',support:D.special_mechanisms.psionic.support_economy}]){
 const z=m.support;if(!z.area_pass||!z.result?.success)continue;
 const c=z.cohort,hab='R29:freight:'+m.id,parent={resources:T.resources,populations:[],periods:Array.from({length:8},()=>({demands:[]}))},cs=new Map(),ids=[];
 for(const [stage,n] of [['adult',c.adults],['child',c.children],['external',1]]){
  const id='SUPPORT:'+m.id+':'+stage;ids.push(id);cs.set(id,{id,n,taxon:stage==='external'?'R29:service_sink':'GROUP:HUMAN',stage:stage==='child'?'juvenile':'adult'});
  parent.populations.push({id,quantity:n,habitat_id:hab,role:stage==='external'?'abstract_external_service_sink_not_stock':'conditional_additional_support',original_unit:'individual'});
  for(let q=0;q<4;q++){
   const entries=stage==='external'?[[R.crop,z.demand[q].other_crop??0],[R.managed,z.demand[q].other_meat??0],[R.forage,z.demand[q].other_forage??0],['RES:potable_water',z.demand[q].other_water??0]]:[[R.crop,z.support_demand[q][stage+'_crop']+(stage==='adult'?(z.demand[q].human_crop-z.support_demand[q].adult_crop-z.support_demand[q].child_crop):0)],[R.managed,z.support_demand[q][stage+'_meat']],['RES:potable_water',z.support_demand[q][stage+'_water']]];
   for(const [resource_id,required] of entries)if(required>0)parent.periods[4+q].demands.push({id:id+':'+q+':'+resource_id,population_id:id,habitat_id:hab,resource_id,required});
  }
 }
 const providers=[{pool:ids[0],start:0,workers:c.workers,role:'general',days:c.replay_days,habitat:hab}];
 const ext={supportIds:ids,census:cs,adultId:ids[0],cohort:c,planPath:path,externalForage:true,massDietIds:[ids[2]],extraServiceDays:z.service_days.map(n=>n+z.own_conditional_days_q)};
 const a=run('R29_'+m.id,z,z.result,hab,providers,parent,false,ext);assert(a.quarters.every(q=>q.scope_unmet===0));assert.equal(a.quarters.length,8);
 results.push({id:m.id,quarters:8,scope_unmet:0,route_access_certificate:false});
 console.log('PASS freight capacity LP/replay',m.id);
}
// Native tarrasque biomass ledger. Separate actual food removals from other
// ecological disturbance, and net refugee recruitment from density outflow.
const provenance=['MM','AXIOM'],entry=(id,x)=>({id,provenance,...x});
const tr=D.tarrasque;for(let year=0;year<24;year++){for(const q of tr.game_forage_seasons)assert(q.available_kg>=q.demand_kg);assert(sum(tr.game_forage_seasons.map(q=>q.water_l))<=tr.accessible_water_l_y);}
let ledger={schema:'GE-RESOURCE-1',scenario_id:'R29:tarrasque',exclusive_set:'R29-only',census_ref:'V119w',sources:[{id:'MM',ref:'MM p339',evidence:'source'},{id:'AXIOM',ref:path,evidence:'conditional model'}],
 regions:[entry('island',{})],habitats:[entry('island',{region_id:'island',area_km2:tr.site.area_km2})],
 populations:[entry('tarrasque',{role:'mandatory existing pool',unit:'individual',quantity:1,habitat_id:'island'}),entry('game',{role:'conditional nonmandatory wildlife',unit:'kg_live_wet',quantity:tr.replay[0].refuge_open_kg,habitat_id:'island'})],
 resources:[entry('plant',{unit:'kg_dry',kind:'physical'}),entry('game',{unit:'kg_live_wet',kind:'physical'})],
 accounts:[],access:[],parameters:[],dependencies:[],holds:[entry('anchor',{status:'unresolved',note:'Provisional isolated island and cave; unique identity anchor relocation held'})],periods:[]};
for(let i=0;i<tr.events.length;i++)for(const res of ['plant','game'])ledger.accounts.push(entry(i+':'+res,{resource_id:res,habitat_id:'island',population_id:null,stock_key:'patch:'+i+':'+res}));
ledger.accounts.push(entry('refuge',{resource_id:'game',habitat_id:'island',population_id:'game',stock_key:'refuge:game'}));
for(const res of ['plant','game'])ledger.access.push(entry(res,{from_habitat:'island',to_habitat:'island',resource_id:res,status:'provisional',capacity_per_period:null}));
for(const y of tr.replay){
 const p={id:'Y'+y.year,ordinal:y.year-1,days:365,season:'annual biological recovery',stocks:[],demands:[],allocations:[],transfers:[],conversions:[]};
 for(let i=0;i<tr.events.length;i++){
  const e=tr.events[i],active=y.disturbance[i][0]>0;let use=active?[e.plant_dry_kg,e.animal_edible_kg/.65]:[0,0];
  for(const [j,res] of ['plant','game'].entries()){
   const id=i+':'+res,loss=y.disturbance[i][j]-use[j];
   p.stocks.push(entry(id,{opening:y.opening[i][j],closing:y.closing[i][j],production:j===0?y.recovery[i][j]:0,production_ref:p.id+':'+id,losses:loss>0?[{amount:loss,reason:'disturbance not credited to food'}]:[]}));
   if(use[j]>0){const dem=p.id+':'+id;
    p.demands.push(entry(dem,{population_id:'tarrasque',habitat_id:'island',resource_id:res,required:use[j],satisfied:use[j],unmet:0}));
    p.allocations.push(entry(dem+':allocation',{account_id:id,demand_id:dem,access_id:res,amount:use[j]}));
   }
   if(j===1&&y.recovery[i][j]>0)p.transfers.push(entry(p.id+':immigrate:'+i,{from:'refuge',to:id,access_id:'game',amount:y.recovery[i][1]}));
  }
 }
 p.stocks.push(entry('refuge',{opening:y.refuge_open_kg,production:y.refuge_net_recruitment_kg,closing:y.refuge_close_kg,
   production_ref:p.id+':refuge',losses:[{amount:y.refuge_other_density_regulation_kg,reason:'uncredited density regulation'}]}));
 ledger.periods.push(p);
}
const v=validateResourceLedger(ledger);assert(v.all_finite_demands_met);assert.equal(v.periods.length,24);
// Negative: duplicate stock owner, incorrect movement, or lost renewal.
let bad=structuredClone(ledger);bad.accounts[1].stock_key=bad.accounts[0].stock_key;assert.throws(()=>validateResourceLedger(bad));
bad=structuredClone(ledger);bad.periods[0].stocks[0].closing+=1;assert.throws(()=>validateResourceLedger(bad));
bad=structuredClone(ledger);bad.access[0].status='unresolved';assert.throws(()=>validateResourceLedger(bad));
results.push({id:tr.id,years:24,accounting:v,physical_certificate:false});
const le=D.throat_leech;
for(const y of le.stage_cycles){near(y.adults_open-y.adult_natural_loss+y.maturation,y.adults_close);near(y.young_open-y.juvenile_natural_loss-y.maturation-y.uncredited_dispersal+y.births,y.young_close);}
for(let y=0;y<2;y++)for(const q of le.season){assert(q.blood_kg<=q.capacity_kg);near(q.blood_kg/le.n,le.reference_blood_kg_head_y*[91,91,91,92][q.period-1]/365);}
assert(le.annual_forage_dry_kg<=le.renewable_forage_dry_kg_y&&le.annual_host_water_l<=le.available_water_l_y);
results.push({id:le.id,quarters:8,stage_replacement:true,donor_capacity_pass:true,host_access_held:true});
const o=D.owner;assert.equal(o.actual_resource_credit_MJ,0);assert.equal(o.verified_eligible_supply.brain_equivalent_y,0);assert.equal(o.verified_eligible_supply.humanoid_food_kg_y,0);
const w=D.special_mechanisms.homewind;assert(w.native_supply_capacity_events_y>=w.required_events_y);
const spec=D.special_mechanisms,psych=spec.thought_eater;let bank=psych.daily_open_per_recipient;for(let day=0;day<730;day++){bank-=psych.daily_consumed_per_recipient;assert(bank>=0);bank+=psych.daily_cast_slots*5/psych.n-psych.daily_unused_per_recipient;near(bank,psych.daily_close_per_recipient);assert(bank<=psych.point_capacity_per_recipient);}
for(const y of spec.mineral.cycle_years){near(y.accessible_open_kg+y.new_exposure_kg-y.food_kg,y.accessible_close_kg);near(y.finite_bedrock_open_kg-y.new_exposure_kg,y.finite_bedrock_close_kg);assert(y.finite_bedrock_close_kg>=0);}
for(const y of spec.mist.stage_cycles){near(y.adults_open-y.adult_loss+y.maturation,y.adults_close);near(y.young_open-y.young_loss-y.maturation-y.dispersal+y.births,y.young_close);assert(spec.mist.adult_annual_blood_capacity_kg>=spec.mist.required_blood_kg_y);}
const sp=spec.psionic;for(const q of sp.cycle){assert(q.cast_slots<=q.available_slots);near(q.produced_points,q.required_points+q.unused_points);}
assert(D.specialized_index.every(x=>x.new_certified_credit===0));
fs.writeFileSync(root+'v121k_integrated_replay.json',JSON.stringify({version:'V121k',results,global_feasible:false,physical_certificate:false,predecessor_selected_replays_retained:true,negative_fixtures:3},null,2)+'\n');
console.log('PASS R29 GE-RESOURCE-1 24-year tarrasque biomass, eight-quarter leech donor capacity and scoped freight, negative fixtures');
