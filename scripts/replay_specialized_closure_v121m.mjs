// Independent GE-RESOURCE-1 replay of new conditional producer economies.
// No producer output is credited to the inherited ledger.
import fs from 'node:fs';import zlib from 'node:zlib';import assert from 'node:assert/strict';
import {run} from './compile_agriculture_candidate_v120l.mjs';
import {Ledger,R} from './lib/agriculture_v120a.mjs';
const root='research/reconciliation/',path=root+'v121m_specialized_detail.json.gz';
const read=n=>JSON.parse(zlib.gunzipSync(fs.readFileSync(root+n)));
const D=read('v121m_specialized_detail.json.gz'),T=read('v120t_resource_closure_ledger.json.gz'),days=[91,91,91,92];
const sum=a=>a.reduce((v,x)=>v+x,0),dot=(a,b)=>sum(a.map((x,j)=>x*b[j]));
const near=(a,b)=>assert(Math.abs(a-b)<1e-4+1e-8*Math.max(1,Math.abs(a),Math.abs(b)),[a,b]);
const results=[];
function stage(st,target,mass,survival,recruits,units,opening){
 for(let j=0;j<target.length;j++){
  near(st.opening[j],target[j]*units);near(st.opening[j],opening[j]);
  const pre=j===0?recruits*units:target[j-1]*units*survival[j-1]+(j===target.length-1?target[j]*units*survival[j]:0);
  near(st.pre[j],pre);assert(st.focal[j]<=.7*(pre-st.target[j])+1e-4);
  near(st.other[j],.2*(pre-st.target[j]));assert(st.focal[j]>=0&&st.density_loss[j]>=0);
  near(pre-st.competition[j]-st.other[j]-st.focal[j]-st.density_loss[j],st.closing[j]);near(st.closing[j],st.target[j]);
 }
 const death=sum(target.map((n,j)=>n*units*(1-survival[j])*mass[j]));
 const growth=recruits*units*mass[0]+sum(target.map((n,j)=>n*units*survival[j]*(mass[Math.min(j+1,mass.length-1)]-mass[j])));
 near(st.natural,death);near(st.production,growth);
 near(dot(st.opening,mass)+growth-death-dot(st.competition,mass)-dot(st.other,mass)-dot(st.focal,mass)-dot(st.density_loss,mass),dot(st.closing,mass));
 return st.closing;
}
function stockReplay(p,fish,req){
 const cycles=fish?[p.stage]:p.cycles;let stock=cycles[0].opening,bank=p.live_open_kg;
 for(let t=0;t<8;t++){
  const q=t%4;const annual=fish||p.pulses_per_year===1;
  if(!annual||q===1){const s=cycles[annual?0:q];stock=stage(s,p.stage_target,p.mass,p.survival,p.recruits_per_unit,p.units,stock);if(annual)bank+=dot(s.focal,p.mass);else near(dot(s.focal,p.mass),p.live_kg_q[q]);}
  if(annual)bank-=p.live_kg_q[q];assert(bank>=-1e-4);near(bank,p.live_close_kg_q[q]);near(p.live_kg_q[q]*p.efficiency,req[q]);
  if(fish){near(p.feed_kg_q[q],p.stage.production*2.5*[.15,.35,.35,.15][q]+p.peak_kg*.003*days[q]);assert(p.water_m3_q[q]*.003>=p.oxygen_kg_q[q]-1e-4);assert(p.water_m3_q[q]*.002>=p.nitrogen_kg_q[q]-1e-4);}
  else {near(p.feed_kg_q[q],p.charged_peak_kg*p.feed_rate*days[q]+(p.crop_share===1?5*p.growth_kg_q[q]:0));near(p.drink_l_q[q],p.charged_peak_kg*p.drink_rate*days[q]+(p.crop_share===1?5*p.feed_kg_q[q]:0));}
 }
 near(bank,p.live_open_kg);stock.forEach((n,j)=>near(n,cycles[0].opening[j]));
}
function farm(id,z){
 assert(z.result.success);
 const c=z.cohort,hab='R31:producer:'+id,parent={resources:T.resources,populations:[],periods:Array.from({length:8},()=>({demands:[]}))},cs=new Map(),ids=[];
 for(const [stage,n] of [['adult',c.adults],['child',c.children],['external',1]]){
  const i='SUPPORT:'+id+':'+stage;ids.push(i);cs.set(i,{id:i,n,taxon:stage==='external'?'R31:service_sink':'GROUP:HUMAN',stage:stage==='child'?'juvenile':'adult'});
  parent.populations.push({id:i,quantity:n,habitat_id:hab,role:stage==='external'?'abstract_external_service_sink_not_stock':'conditional_additional_support',original_unit:'individual'});
  for(let q=0;q<4;q++){
   const entries=stage==='external'?[[R.crop,z.demand[q].other_crop??0],[R.managed,z.demand[q].other_meat??0],[R.forage,z.demand[q].other_forage??0],['RES:potable_water',z.demand[q].other_water??0]]:[[R.crop,z.support_demand[q][stage+'_crop']+(stage==='adult'?(z.demand[q].human_crop-z.support_demand[q].adult_crop-z.support_demand[q].child_crop):0)],[R.managed,z.support_demand[q][stage+'_meat']],['RES:potable_water',z.support_demand[q][stage+'_water']]];
   for(const [resource_id,required] of entries)if(required>0)parent.periods[4+q].demands.push({id:i+':'+q+':'+resource_id,population_id:i,habitat_id:hab,resource_id,required});
  }
 }
 const providers=[{pool:ids[0],start:0,workers:c.workers,role:'general',days:c.replay_days,habitat:hab}];
 const ext={supportIds:ids,census:cs,adultId:ids[0],cohort:c,planPath:path,externalForage:true,massDietIds:[ids[2]],extraServiceDays:z.service_days.map(n=>n+z.own_conditional_days_q)};
 const a=run('R31_'+id,z,z.result,hab,providers,parent,false,ext);
 assert(a.quarters.every(q=>q.scope_unmet===0));assert.equal(a.quarters.length,8);
 results.push({id,quarters:8,scope_unmet:0,stage_and_resource_replay:true,physical_access:false});console.log('PASS eight quarters',id);
}
for(const m of D.models.filter(m=>m.status==='conditional_capacity')){
 const f=m.fish,i=m.insect,r=m.required_kg_q;
 if(f)stockReplay(f,true,r.fish.map(x=>x/.9));
 if(i)stockReplay(i,false,days.map((_,q)=>(f?.feed_kg_q[q]??0)+r.insect[q]/.9));
 for(let q=0;q<4;q++){
  near(m.external[q].other_meat,r.meat[q]/.9);
  near(m.external[q].other_crop,r.crop[q]/.9+.75*(f?.feed_kg_q[q]??0)+(i?.feed_kg_q[q]??0));
  near(m.external[q].other_forage,r.forage[q]/.9+8*m.route_cart_days_q[q]);
  if(f){
   // 25% dry insect protein requires four times as much wet insect mass.
   assert(i.live_kg_q[q]*i.efficiency*.25>=f.feed_kg_q[q]*.25-1e-4);
   const cap=m.components_km2.water_catchment*(m.region==='ocean'?2e6*days[q]:100000*days[q]/365);
   assert(cap>=f.water_m3_q[q]-1e-4);
   assert(m.components_km2.waste_treatment*1000*days[q]/365>=f.nitrogen_kg_q[q]+f.phosphorus_kg_q[q]-1e-4);
  }
 }
 farm(m.id,m.support);
}
for(const m of D.animal_models.filter(m=>m.status==='conditional_capacity')){
 const p=m.protected;stockReplay(p,false,m.required_kg_q);
 for(let q=0;q<4;q++){
  near(m.external[q].other_crop,p.feed_kg_q[q]*p.crop_share);
  near(m.external[q].other_forage,p.feed_kg_q[q]*(1-p.crop_share)+8*m.route_cart_days_q[q]);
  near(m.external[q].other_water,p.drink_l_q[q]+40*m.route_cart_days_q[q]+2*p.live_kg_q[q]);
  assert(m.components_km2.protected_range*p.density_kg_km2>=p.charged_peak_kg-1e-4);
 }
 farm(m.id,m.support);
}
const psi=D.brain_mole;
if(psi.support.result?.success){
 assert(psi.support.cohort.workers>=psi.providers);
 // Two 365-day cycles; 144 distinct animals, each served exactly once per
 // seven-day interval. No identity from a mandatory pool credited as donor.
 let prev=Array.from({length:psi.population},(_,j)=>j%7-7),events=0,peak=0;
 for(let d=0;d<730;d++){let count=0;for(let j=0;j<prev.length;j++)if(d%7===j%7){assert.equal(d-prev[j],7);prev[j]=d;count++;}
  assert(count<=psi.sessions_day);assert(count*psi.point_dose_range[2]<=psi.sessions_day*psi.points_per_active_provider_day);events+=count;peak=Math.max(peak,count);
 }
 assert(prev.every(x=>729-x<7));
 farm('R31:brain_mole',psi.support);
 results.push({id:'brain_mole_service',days:730,events,peak,efficacy_verified:false});
}
function reject(fn){assert.throws(fn);}
const f=D.models.find(m=>m.fish)?.fish;
if(f){reject(()=>stockReplay(f,true,f.live_kg_q.map(x=>x*f.efficiency*1.1))); reject(()=>stockReplay({...f,live_open_kg:0},true,f.live_kg_q.map(x=>x*f.efficiency)));}
fs.writeFileSync(root+'v121m_specialized_replay.json',JSON.stringify({version:'V121m',results,negative_fixtures:f?2:0,full_gate:false,global_feasible:false},null,2)+'\n');
console.log('PASS R31 finite stock, stage, work, crop, feed and service replay; no physical or efficacy credit');
