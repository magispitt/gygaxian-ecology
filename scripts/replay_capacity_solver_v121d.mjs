// Independent GE-RESOURCE-1 replay of R22 demand/producer/transfer ledger and
// each self-supporting trade economy. No active V120h credit.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {Ledger,R} from './lib/agriculture_v120a.mjs';
import {run} from './compile_agriculture_candidate_v120l.mjs';
const root='research/reconciliation/',read=f=>JSON.parse(f.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(root+f)):fs.readFileSync(root+f));
const D=read('v121d_capacity_detail.json.gz'), G=read('v120y_physical_geometry.json.gz'), B=read('v120h_global_ledger.json.gz'), W=read('v119w_mandatory_census.json');
const E={'RES:animal_edible':6,'RES:forage_dry':7,'RES:crop_dry':14,'RES:fish_edible':5};
const P=new Map(G.placements.map(x=>[x.id,x])), rows=new Map(D.rows_register.map(x=>[x.id,x]));
const near=(a,b)=>assert(Math.abs(a-b)<1e-4+1e-8*Math.max(1,Math.abs(a),Math.abs(b)),[a,b]);
const sha=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const days=[91,91,91,92], sum=x=>x.reduce((a,b)=>a+b,0);
const dot=(a,b)=>sum(a.map((x,i)=>x*b[i]));
const L=new Ledger('V121d:ordinary','V121d:separate-candidate','V119w',[{id:'MODEL',ref:root+'v121d_capacity_detail.json.gz',evidence:'Conditional primary-source diet and numerical constraints, not canonical supply'}]);
const fish='RES:fish_edible',water='RES:R22:water',live='RES:R22:live';
for(const [id,unit] of [[fish,'kg_edible_wet'],[water,'litre'],[live,'kg_live_wet']])L.l.resources.push({id,unit,kind:'physical',provenance:['MODEL']});
const hs=new Map(),pop=new Set();const hab=(id,t,a=null)=>{if(!hs.has(id)){L.habitat(id,t,a);hs.set(id,t)}return id};
for(const r of rows.values()){
 if(pop.has(r.population_id))continue;
 const p=P.get(r.population_id),h=hab('R22:receiver:'+r.population_id,r.tile??'planar_or_unplaced');
 L.pop(r.population_id,h,p?.quantity??null,'mandatory_catalogue_reference',{...(p?.census_interval?{census_interval:p.census_interval}:{unresolved_identity:true})});pop.add(r.population_id);
}
const producers=[...D.domains,...D.managed_herds,...D.trades];
for(const d of producers){
 const h=hab(d.id,d.tile??'regional',d.area_km2), res=d.resource??R.wild;
 const k=d.quarters[0],n=d.basis?.subcohorts??(k.stage?4:0);
 L.addAccount(d.id+':food',h,res);
 if(k.stage){
  const owner='SUPPORT:'+d.id;
  L.pop(owner,h,sum(k.stage.opening)*n,'conditional_independent_support',{nonmandatory:true});
  for(let j=0;j<n;j++)L.addAccount(d.id+':live:'+j,h,live,dot(k.stage.opening,k.stage.mass),owner);
  L.addAccount(d.id+':grazing',h,R.forage);L.addAccount(d.id+':water',h,water);
 }
 if(d.mode==='managed_herd'||d.id.startsWith('R22:stone-trade'))L.addAccount(d.id+':hay',h,R.forage,k.hay_open_kg);
}
// Every row in shared demand-side ledger, including held/unplaced rows.
for(let t=0;t<8;t++){
 const q=t%4;L.begin(t);L.p.days=days[q];const dem=new Map();
 for(const r of rows.values())if(Number(r.period.at(-1))-1===q)dem.set(r.id,L.demand('R22:'+r.id,r.population_id,'R22:receiver:'+r.population_id,r.resource,r.calibrated_kg));
 for(const d of producers){
  const s=d.quarters[q],r=d.resource??R.wild;const n=d.basis?.subcohorts??(s.stage?4:0);
  const h=d.id,sid=h+':food';
  if(s.stage){
   const st=s.stage, a=h+':live:'+(q%n);near(L.stock(a),dot(st.opening,st.mass));
   L.produce(a,st.production);L.loss(a,st.natural,'natural mortality');L.loss(a,dot(st.competition,st.mass),'competing consumers');L.loss(a,dot(st.other,st.mass),'protected other losses');L.loss(a,dot(st.density_loss,st.mass),'uncredited density regulation');
   const harv=dot(st.focal,st.mass);near(harv,s.live_harvest_kg);
   // Avoid conditional operator ambiguity: direct computed gross after handling.
   const gross=s.gross_edible_kg??(d.id.startsWith('R22:stone-trade')?s.delivered_kg:harv*.65*.9);
   near(gross,harv*.65*(d.mode==='small_game'||d.mode==='ungulate'?.9:.95));
   L.convert(a,sid,harv,gross/harv);near(L.stock(a),dot(st.closing,st.mass));
   L.loss(sid,Math.max(0,gross-s.delivered_kg),'incremental food energy for existing eligible workers');
   const feed=s.feed_kg, forage=s.forage_available_kg??s.feed_available_kg;
   if(d.mode==='managed_herd'||d.id.startsWith('R22:stone-trade')){
    const hay=h+':hay',g=h+':grazing';near(L.stock(hay),s.hay_open_kg);L.produce(g,forage);
    L.loss(hay,s.hay_open_kg*.05,'storage loss');
    L.convert(g,hay,s.cut_kg,.8);L.loss(g,s.grazed_kg,'live-stock feeding');L.loss(g,L.stock(g),'unallocated standing forage');
    L.loss(hay,feed-s.grazed_kg,'hay livestock feeding');near(L.stock(hay),s.hay_close_kg);
   }else{
    L.produce(h+':grazing',forage);L.loss(h+':grazing',feed,'live-stock feeding');L.loss(h+':grazing',L.stock(h+':grazing'),'unallocated forage');
   }
   const use=s.water_used_l+(s.prey_water_l??0);L.produce(h+':water',s.water_available_l);L.loss(h+':water',use,'recipient and herd water');L.loss(h+':water',L.stock(h+':water'),'unused water');
  }else{
   L.produce(sid,s.capacity_kg);L.loss(sid,s.capacity_kg-s.delivered_kg,'unused renewable forage');
  }
  for(const a of s.allocations){
   const dr=dem.get(a.row);assert(dr);assert.equal(dr.resource_id,r);
   L.allocate(sid,dr,a.kg,L.route(h,dr.habitat_id,r,Math.max(...d.quarters.map(x=>x.delivered_kg))));
  }
  near(L.stock(sid),0);
 }
 for(const [id,dr] of dem){const r=rows.get(id);near(dr.satisfied,r.credit_kg);near(dr.unmet,r.remaining_kg);}
 L.end();
}
const validation=L.validate();assert.equal(L.l.periods.length,8);
// Existing R18/R16 agriculture engine checks all new communities' own diet,
// water, full working time, seed/hay and cattle renewal, plus external live-drive
// forage/water and capital/transport services.
const trades=[];
for(const tr of D.trades){
 const z=tr.support, c=z.cohort,hab='R22:support:'+tr.id,cs=new Map(),supportIds=[],parent={resources:B.resources,populations:[],periods:Array.from({length:8},()=>({demands:[]}))};
 for(const [stage,n] of [['adult',c.adults],['child',c.children],['drive',1]]){
  const id='SUPPORT:'+tr.id+':'+stage;supportIds.push(id);cs.set(id,{id,n,taxon:stage==='drive'?'R22:independent_service_stock':'GROUP:HUMAN',stage:stage==='child'?'juvenile':'adult'});
  parent.populations.push({id,quantity:n,habitat_id:hab,role:'conditional_additional_support',original_unit:'individual'});
  for(let q=0;q<4;q++){
   if(stage==='drive'){
    for(const [r,k] of [[R.forage,'route_feed_kg'],['RES:potable_water','route_water_l']])parent.periods[4+q].demands.push({id:id+':'+q+':'+k,population_id:id,habitat_id:hab,resource_id:r,required:tr.quarters[q][k]});
   }else for(const [r,k] of [[R.crop,'crop'],[R.managed,'meat'],['RES:potable_water','water']]){
    let v=z.support_demand[q][stage+'_'+k];if(stage==='adult'&&k==='crop')v+=(z.demand[q].human_crop??0)-z.support_demand[q].adult_crop-z.support_demand[q].child_crop;
    parent.periods[q+4].demands.push({id:id+':'+q+':'+k,population_id:id,habitat_id:hab,resource_id:r,required:v});
   }
  }
 }
 const adultId=supportIds[0],providers=[{pool:adultId,start:0,workers:c.workers,role:'general',days:c.replay_days,habitat:hab}];
 const ext={supportIds,census:cs,adultId,cohort:c,planPath:root+'v121d_capacity_detail.json.gz',externalForage:true,massDietIds:[supportIds[2]],extraServiceDays:z.service_days.map(n=>n+z.own_conditional_days_q)};
 const result=run(tr.id,z,z.result,hab,providers,parent,false,ext);
 assert(result.quarters.every(q=>q.scope_unmet===0));assert.equal(result.quarters.length,8);
 trades.push({id:tr.id,validation:result.validation,ledger_sha256:sha(result.ledger),quarters:result.quarters});
}
const output={version:'V121d',validation,ordinary_ledger_sha256:sha(L.l),quarters:L.l.periods.map(p=>({id:p.id,demands:p.demands.length,allocations:p.allocations.length,stocks:p.stocks.length})),trade_support_replays:trades,global_feasible:false};
const out=root+'v121d_capacity_replay.json',data=JSON.stringify(output,null,2)+'\n';
if(process.argv.includes('--write'))fs.writeFileSync(out,data);else assert.equal(data,fs.readFileSync(out,'utf8'));
console.log('PASS GE-RESOURCE-1 eight quarters: demand/renewal/seasonal food and independent trade-support communities',trades.length);
