// Independent seasonal replay of the incremental R23 demand + producer module.
// Prior stocks remain in their exact parent replays; no resurrected credit.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {Ledger,R} from './lib/agriculture_v120a.mjs';
import {run} from './compile_agriculture_candidate_v120l.mjs';
const root='research/reconciliation/',read=f=>JSON.parse(f.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(root+f)):fs.readFileSync(root+f));
const D=read('v121e_physiology_detail.json.gz'),G=read('v120y_physical_geometry.json.gz'),B=read('v120h_global_ledger.json.gz'),T=read('v120t_resource_closure_ledger.json.gz');
const E={'RES:animal_edible':6,'RES:forage_dry':7,'RES:crop_dry':14,'RES:fish_edible':5};
const P=new Map(T.populations.map(x=>[x.id,x])),rows=new Map(D.rows_register.map(x=>[x.id,x]));
const near=(a,b)=>assert(Math.abs(a-b)<1e-4+1e-8*Math.max(1,Math.abs(a),Math.abs(b)),[a,b]);
const sha=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex'),sum=a=>a.reduce((x,y)=>x+y,0),dot=(a,b)=>sum(a.map((v,i)=>v*b[i]));
const L=new Ledger('V121e:ordinary','V121e:separate-candidate','V119w',[{id:'MODEL',ref:root+'v121e_physiology_detail.json.gz',evidence:'Conditional calibrated incremental demand and conserved producer witness'}]);
const live='RES:R23:live',water='RES:R23:water';
for(const [id,unit] of [['RES:fish_edible','kg_edible_wet'],[live,'kg_live_wet'],[water,'litre']])L.l.resources.push({id,unit,kind:'physical',provenance:['MODEL']});
const seen=new Set();
for(const r of rows.values()){
 if(seen.has(r.population_id))continue;seen.add(r.population_id);
 const h='R23:receiver:'+r.population_id,p=P.get(r.population_id);
 L.habitat(h,r.tile??'planar_or_unplaced',null);L.pop(r.population_id,h,p?.quantity??null,'mandatory_catalogue_reference',p?.census_interval?{census_interval:p.census_interval}:{unresolved_identity:true});
}
for(const m of D.new_trade_modules){
 L.habitat(m.id,m.tile,m.area_km2);const owner='SUPPORT:'+m.id;
 L.pop(owner,m.id,m.opening_heads,'conditional_independent_support',{nonmandatory:true});
 for(let j=0;j<4;j++)L.addAccount(m.id+':live:'+j,m.id,live,dot(m.quarters[0].stage.opening,m.quarters[0].stage.mass),owner);
 L.addAccount(m.id+':food',m.id,R.wild);L.addAccount(m.id+':grass',m.id,R.forage);L.addAccount(m.id+':hay',m.id,R.forage,m.quarters[0].hay_open_kg);L.addAccount(m.id+':water',m.id,water);
}
for(let t=0;t<8;t++){
 const q=t%4;L.begin(t);L.p.days=[91,91,91,92][q];const dem=new Map();
 for(const r of rows.values())if(Number(r.period.at(-1))-1===q)dem.set(r.id,L.demand(r.id,r.population_id,'R23:receiver:'+r.population_id,r.resource,r.remaining_kg+r.new_supply_kg));
 for(const m of D.new_trade_modules){
  const s=m.quarters[q],st=s.stage,a=m.id+':live:'+q,h=m.id+':hay',g=m.id+':grass',f=m.id+':food',w=m.id+':water';
  near(L.stock(a),dot(st.opening,st.mass));L.produce(a,st.production);L.loss(a,st.natural,'natural mortality');
  for(const k of ['competition','other','density_loss'])L.loss(a,dot(st[k],st.mass),k);
  near(s.live_harvest_kg,dot(st.focal,st.mass));near(s.delivered_kg,s.live_harvest_kg*.65*.95);
  L.convert(a,f,s.live_harvest_kg,.65*.95);near(L.stock(a),dot(st.closing,st.mass));
  near(L.stock(h),s.hay_open_kg);L.produce(g,s.forage_available_kg);L.loss(h,s.hay_open_kg*.05,'storage loss');L.convert(g,h,s.cut_kg,.8);L.loss(g,s.grazed_kg,'grazing');L.loss(g,L.stock(g),'unused forage');L.loss(h,s.feed_kg-s.grazed_kg,'hay ration');near(L.stock(h),s.hay_close_kg);
  L.produce(w,s.water_available_l);L.loss(w,s.water_used_l,'herd water');L.loss(w,L.stock(w),'unused water');
  for(const v of s.allocations){const d=dem.get(v.row);assert(d&&d.resource_id===R.wild);L.allocate(f,d,v.kg,L.route(m.id,d.habitat_id,R.wild,Math.max(...m.quarters.map(x=>x.delivered_kg))));}
  near(L.stock(f),0);
 }
 for(const [id,d] of dem){const r=rows.get(id);near(d.satisfied,r.new_supply_kg);near(d.unmet,r.remaining_kg);}
 L.end();
}
const validation=L.validate();assert.equal(L.l.periods.length,8);
const trades=[];
const cp=D.desert_giant_crop_capacity;const economies=[...D.new_trade_modules];
if(cp.support.result)economies.push({id:'R23:unplaced-desert-crop-comparator',support:cp.support,crop_only:true,quarters:cp.gross_kg_q.map(crop_kg=>({crop_kg}))});
for(const tr of economies){
 const z=tr.support, c=z.cohort,hab='R23:support:'+tr.id,cs=new Map(),supportIds=[],parent={resources:B.resources,populations:[],periods:Array.from({length:8},()=>({demands:[]}))};
 for(const [stage,n] of [['adult',c.adults],['child',c.children],['drive',1]]){
  const id='SUPPORT:'+tr.id+':'+stage;supportIds.push(id);cs.set(id,{id,n,taxon:stage==='drive'?'R23:independent_service_stock':'GROUP:HUMAN',stage:stage==='child'?'juvenile':'adult'});
  parent.populations.push({id,quantity:n,habitat_id:hab,role:'conditional_additional_support',original_unit:'individual'});
  for(let q=0;q<4;q++){
   if(stage==='drive'){
    for(const [r,k] of (tr.crop_only?[[R.crop,'crop_kg']]:[[R.forage,'route_feed_kg'],['RES:potable_water','route_water_l']]))parent.periods[4+q].demands.push({id:id+':'+q+':'+k,population_id:id,habitat_id:hab,resource_id:r,required:tr.quarters[q][k]});
   }else for(const [r,k] of [[R.crop,'crop'],[R.managed,'meat'],['RES:potable_water','water']]){
    let v=z.support_demand[q][stage+'_'+k];if(stage==='adult'&&k==='crop')v+=(z.demand[q].human_crop??0)-z.support_demand[q].adult_crop-z.support_demand[q].child_crop;
    parent.periods[q+4].demands.push({id:id+':'+q+':'+k,population_id:id,habitat_id:hab,resource_id:r,required:v});
   }
  }
 }
 const adultId=supportIds[0],providers=[{pool:adultId,start:0,workers:c.workers,role:'general',days:c.replay_days,habitat:hab}];
 const ext={supportIds,census:cs,adultId,cohort:c,planPath:root+'v121e_physiology_detail.json.gz',externalForage:true,massDietIds:[supportIds[2]],extraServiceDays:z.service_days.map(n=>n+z.own_conditional_days_q)};
 const result=run(tr.id,z,z.result,hab,providers,parent,false,ext);
 assert(result.quarters.every(q=>q.scope_unmet===0));assert.equal(result.quarters.length,8);
 trades.push({id:tr.id,unplaced_comparator_only:!!tr.crop_only,validation:result.validation,ledger_sha256:sha(result.ledger),quarters:result.quarters});
}
const output={version:'V121e',validation,ordinary_ledger_sha256:sha(L.l),quarters:L.l.periods.map(p=>({id:p.id,demands:p.demands.length,allocations:p.allocations.length,stocks:p.stocks.length})),trade_support_replays:trades,global_feasible:false};
const out=root+'v121e_physiology_replay.json',data=JSON.stringify(output,null,2)+'\n';
if(process.argv.includes('--write'))fs.writeFileSync(out,data);else assert.equal(data,fs.readFileSync(out,'utf8'));
console.log('PASS GE-RESOURCE-1 eight quarters: demand/renewal/seasonal food and independent trade-support communities',trades.length);
