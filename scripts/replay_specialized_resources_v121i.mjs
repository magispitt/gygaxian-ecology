// Two independent annual cycles. Reuse the R4/R6 GE-RESOURCE-1 farm
// replay instead of treating LP output as a finite production certificate.
import fs from 'node:fs';import zlib from 'node:zlib';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {run} from './compile_agriculture_candidate_v120l.mjs';
import {Ledger,R} from './lib/agriculture_v120a.mjs';
const root='research/reconciliation/',read=n=>JSON.parse(n.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(root+n)):fs.readFileSync(root+n));
const D=read('v121i_specialized_detail.json.gz'),T=read('v120t_resource_closure_ledger.json.gz'),path=root+'v121i_specialized_detail.json.gz',days=[91,91,91,92];
const sum=a=>a.reduce((v,x)=>v+x,0),dot=(a,b)=>sum(a.map((x,j)=>x*b[j])),near=(a,b)=>assert(Math.abs(a-b)<1e-4+1e-8*Math.max(1,Math.abs(a),Math.abs(b)),[a,b]),hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const selected=D.models.filter(m=>m.status.startsWith('conditional_')),results=[];
for(const m of selected){
 if(m.mode==='astral_native'){
  const energy={ 'RES:animal_edible':6,'RES:crop_dry':14 };
  let total=0,raw=0,water=0;const quarters=[];
  for(let t=0;t<8;t++){
   const q=t%4,f=days[q]/365;
   let gross=0,input=0,own=0;
   for(const [res,d] of Object.entries(m.required)){
    const self=m.own_food_kg_y[res]*f,production=(d[q]+self)/.9;
    gross+=production;own+=self;input+=production*energy[res]/m.conversion_efficiency;
    assert(production<=m.bed_m2[res]*(res==='RES:crop_dry'?10:3)*f+1e-4);
    near(production*.9,d[q]+self);
    raw+=production*(res==='RES:crop_dry'?1:.25);
   }
   const available=sum(Object.values(m.bed_m2))*m.native_flux_W_m2*m.uptime*days[q]*86400/1e6;
   assert(input<=available+1e-4);total+=input;water+=gross*5;
   const qRaw=Object.entries(m.required).reduce((n,[res,d])=>n+(d[q]+m.own_food_kg_y[res]*f)/.9*(res==='RES:crop_dry'?1:.25),0);
   assert(qRaw<=m.raw_collection_area_m2*m.raw_yield_kg_m2_y*f+1e-4);assert(gross*5<=m.water_collection_area_m2*m.water_yield_l_m2_y*f+1e-4);
   const workerDays=gross/20+sum(Object.values(m.bed_m2))/10*f+2*Math.ceil(gross/100)+qRaw/100+gross*5/2000+m.maintenance_days_y*f;
   assert(workerDays<=m.growers*180*f+1e-4);
   quarters.push({q,scope_unmet:0,gross_kg:gross,own_food_kg:own,input_MJ:input,worker_days:workerDays});
  }
  near(total,2*m.energy_input_MJ_y);near(raw,2*m.raw_dry_input_kg_y);near(water,2*m.water_makeup_l_y);
  assert(m.juvenile_support>= (m.adult_mandatory+m.growers+m.carers)*m.mortality*m.maturation_calendar_y/m.juvenile_survival);
  assert(m.carers*10>=m.juvenile_support);
  results.push({id:m.id,quarters,native_energy_mass_staff_checked:true,physical_access_verified:false});
  console.log('PASS 8 quotas',m.id);continue;
 }
 const z=m.support;assert(z?.result?.success,m.id);
 const c=z.cohort,hab='R27:producer:'+m.id,parent={resources:T.resources,populations:[],periods:Array.from({length:8},()=>({demands:[]}))},cs=new Map(),ids=[];
 for(const [stage,n] of [['adult',c.adults],['child',c.children],['external',1]]){
  const id='SUPPORT:'+m.id+':'+stage;ids.push(id);cs.set(id,{id,n,taxon:stage==='external'?'R27:service_sink':'GROUP:HUMAN',stage:stage==='child'?'juvenile':'adult'});
  parent.populations.push({id,quantity:n,habitat_id:hab,role:stage==='external'?'abstract_external_service_sink_not_stock':'conditional_additional_support',original_unit:'individual'});
  for(let q=0;q<4;q++){
   const entries=stage==='external'?[[R.crop,z.demand[q].other_crop??0],[R.managed,z.demand[q].other_meat??0],[R.forage,z.demand[q].other_forage??0],['RES:potable_water',z.demand[q].other_water??0]]:[[R.crop,z.support_demand[q][stage+'_crop']+(stage==='adult'?(z.demand[q].human_crop-z.support_demand[q].adult_crop-z.support_demand[q].child_crop):0)],[R.managed,z.support_demand[q][stage+'_meat']],['RES:potable_water',z.support_demand[q][stage+'_water']]];
   for(const [resource_id,required] of entries)if(required>0)parent.periods[4+q].demands.push({id:id+':'+q+':'+resource_id,population_id:id,habitat_id:hab,resource_id,required});
  }
 }
 const providers=[{pool:ids[0],start:0,workers:c.workers,role:'general',days:c.replay_days,habitat:hab}];
 const ext={supportIds:ids,census:cs,adultId:ids[0],cohort:c,planPath:path,externalForage:true,massDietIds:[ids[2]],extraServiceDays:z.service_days.map(n=>n+z.own_conditional_days_q)};
 const a=run('R27_'+m.id,z,z.result,hab,providers,parent,false,ext);assert(a.quarters.every(q=>q.scope_unmet===0));assert.equal(a.quarters.length,8);
 // Annual animal stage closure, independently replay the season-specific
 // carryover and conserved hay stocks; two cycles, not eight birth pulses.
 if(m.stage){
  const st=m.stage;for(let j=0;j<st.mass.length;j++){near(st.pre[j]-st.competition[j]-st.other[j]-st.focal[j]-st.density_loss[j],st.closing[j]);near(st.closing[j],st.target[j]);near(st.opening[j],st.target[j]);}
  near(dot(st.opening,st.mass)+st.production-st.natural-dot(st.competition,st.mass)-dot(st.other,st.mass)-dot(st.focal,st.mass)-dot(st.density_loss,st.mass),dot(st.closing,st.mass));
  let hay=m.hay_close_kg_q[3],live=m.live_surplus_open_kg;
  for(let k=0;k<8;k++){let q=k%4;assert(m.grazed_kg_q[q]+m.hay_cut_kg_q[q]<=m.pasture_km2*m.forage_rate_kg_km2_y*m.season[q]*.65+1e-4);hay=hay*.95+m.hay_cut_kg_q[q]*.8+m.grazed_kg_q[q]-m.feed_kg_q[q];near(hay,m.hay_close_kg_q[q]);assert(hay>=-1e-4);if(q===1)live+=dot(st.focal,st.mass);live-=m.live_release_kg_q[q];near(live,m.live_surplus_close_kg_q[q]);near(m.live_release_kg_q[q]*m.edible_conversion*m.capture_or_delivery_efficiency,m.required['RES:animal_edible'][q]);assert(live>=-1e-4);assert(m.drink_l_q[q]<=m.pasture_km2*m.runoff_mm*1e6*.1*m.season[q]+1e-4);}
  near(live,m.live_surplus_open_kg);near(hay,m.hay_close_kg_q[3]);
 }
 if(m.mode==='fresh_plant'){for(let k=0;k<8;k++){const q=k%4;near(m.field_gross_wet_kg_q[q]*.25*.85,m.required['RES:forage_dry'][q]);assert(m.field_gross_wet_kg_q[q]<=m.field_km2*120000*m.field_seasons[q]*.65+1e-4);assert(m.required['RES:forage_dry'][q]<=m.field_km2*120000*m.field_seasons[q]*.65*.85+1e-4);}}
 if(m.mode==='specialized_managed_conversion')for(let q=0;q<4;q++)near(z.demand[q].other_meat*.6,m.required['RES:animal_edible'][q]);
 if(m.mode==='connected_cave_food_web'){
  let storage=Object.fromEntries(Object.entries(m.substrate_sources).map(([k,v])=>[k,v.opening]));const f=m.fish;
  let live=f?.live_open_kg??0;
  if(f){const st=f.stage;near(dot(st.opening,st.mass)+st.production-st.natural-dot(st.competition,st.mass)-dot(st.other,st.mass)-dot(st.focal,st.mass)-dot(st.density_loss,st.mass),dot(st.closing,st.mass));st.closing.forEach((n,i)=>near(n,st.opening[i]));}
  for(let i=0;i<8;i++){const q=i%4;
   let draw=0;
   for(const [k,v] of Object.entries(m.substrate_sources)){
    storage[k]=storage[k]*v.retention+v.harvest_q[q]-v.demand[q];near(storage[k],v.close_q[q]);assert(storage[k]>=-1e-5 && storage[k]<=v.capacity+1e-4);draw+=v.demand[q];
   }
   near(draw,m.substrate_kg_q[q]);near(draw,m.fungus_substrate_kg_q[q]+m.insect_substrate_kg_q[q]);
   near(m.fungus_substrate_kg_q[q]*.08*.85,m.fungus_kg_q[q]);
   near(m.insect_substrate_kg_q[q]*.08,m.insect_dry_kg_q[q]);
   near(m.insect_dry_kg_q[q],m.insect_food_kg_q[q]*.25/.85+(f?.feed_kg_q[q]??0)*.30);
   assert(m.water_m3_q[q]<=m.catchment_km2*m.runoff_mm*1000*m.runoff_capture*m.runoff_fraction_q[q]+1e-4);
   assert(m.air_required_m3_s_q[q]<=m.minimum_each_shaft_cross_section_m2+1e-6);
   near(m.air_oxygen_m3_s_q[q]*days[q]*86400*.015,draw*.8);
   if(f){assert(m.boat_days_q[q]>=Math.ceil(m.gross_delivery_kg_q[q]/m.boat_payload_kg)*Math.ceil(2*m.route_limit_km/m.boat_km_day));assert(m.boat_fleet*days[q]>=m.boat_days_q[q]);assert(z.service_days[q]>=3*m.boat_days_q[q]+2*m.cart_days_q[q]);if(q===1)live+=dot(f.stage.focal,f.stage.mass);live-=f.live_kg_q[q];near(live,f.live_close_kg_q[q]);assert(live>=-1e-4);
    near(f.live_kg_q[q]*f.efficiency,f.edible_kg_q[q]);
    assert(f.water_m3_q[q]*f.oxygen_per_m3>=f.oxygen_kg_q[q]-1e-4);
    assert(f.water_m3_q[q]*.002>=f.nitrogen_kg_q[q]-1e-4);
    assert(f.water_m3_q[q]>=f.volume_m3*.1*days[q]-1e-4);
    near(f.edible_kg_q[q]*5,(m.required['RES:animal_edible']?.[q]??0)*6);
    near(z.demand[q].other_crop,f.feed_kg_q[q]*.7);
   }else near(m.insect_food_kg_q[q],m.required['RES:animal_edible']?.[q]??0);
   near(m.fungus_kg_q[q],m.required['RES:forage_dry']?.[q]??0);
  }
  for(const [k,v] of Object.entries(m.substrate_sources))near(storage[k],v.opening);
  if(f)near(live,f.live_open_kg);
 }
 if(m.capture_days_q)for(let q=0;q<4;q++)assert(m.capture_days_q[q]<=m.capture_days_available_q[q]+1e-4);
 if(m.irrigation){const w=m.irrigation;let bank=w.bank_close_l[3];for(let i=0;i<8;i++){const q=i%4,available=bank*.95+w.catchment_km2*w.net_runoff_mm*1e6*w.runoff_fraction_q[q]-w.draw_l_q[q];assert(available+1e-3>=w.bank_close_l[q]);assert(w.bank_close_l[q]>=0&&w.bank_close_l[q]<=w.storage_l+1e-3);bank=w.bank_close_l[q];}near(bank,w.bank_close_l[3]);}
 results.push({id:m.id,selected:selected.includes(m),validation:a.validation,quarters:a.quarters,ledger_sha256:hash(a.ledger),live_preystate_checked:!!m.stage,food_web_checked:m.mode==='connected_cave_food_web',irrigation_checked:!!m.irrigation});
 console.log('PASS 8 quarters',m.id);
}
// Integrated recipient allocation ledger. Production event is bounded by
// the independently replayed upstream farm/live/fresh model, not a fresh
// unconnected stock. No replacement credit for held comparator.
const L=new Ledger('V121i:R27:ordinary','V121i:conditional','V119w',[{id:'MODEL',ref:path,evidence:'R27 bounded upstream producer replay and exact obligation allocations'}]);
L.l.resources.push({id:'RES:fish_edible',unit:'kg_edible_wet',kind:'physical',provenance:['MODEL']});
const ps=new Map(T.populations.map(x=>[x.id,x])),seen=new Set();
for(const r of D.rows_register){if(seen.has(r.population_id))continue;seen.add(r.population_id);const p=ps.get(r.population_id),h='R27:recipient:'+r.population_id;L.habitat(h,r.tile??'held',null);L.pop(r.population_id,h,p.quantity,'mandatory_catalogue_reference',p.census_interval?{census_interval:p.census_interval}:{unresolved_identity:true});}
for(const m of selected){L.habitat(m.id,m.tile,m.required_area_km2);for(const res of Object.keys(m.required))L.addAccount(m.id+':'+res,m.id,res);}
for(let t=0;t<8;t++){const q=t%4;L.begin(t);L.p.days=days[q];const dem=new Map();
 for(const r of D.rows_register)if(Number(r.period.at(-1))-1===q)dem.set(r.id,L.demand(r.id,r.population_id,'R27:recipient:'+r.population_id,r.resource,r.remaining_kg+r.credit_kg));
 for(const m of selected)for(const [res,quant] of Object.entries(m.required)){const account=m.id+':'+res;L.produce(account,quant[q]);for(const r of D.rows_register){const d=dem.get(r.id);if(!d||d.resource_id!==res)continue;for(const a of r.allocations.filter(a=>a.id===m.id)){L.allocate(account,d,a.kg,L.route(m.id,d.habitat_id,res,Math.max(...quant)));}}near(L.stock(account),0);}
 for(const r of D.rows_register){const d=dem.get(r.id);if(d){near(d.satisfied,r.credit_kg);near(d.unmet,r.remaining_kg);}}
 L.end();}
const out={version:'V121i',conditional_only:true,physical_global_verified:false,results,integrated_validation:L.validate(),integrated_ledger_sha256:hash(L.l)};
const p=root+'v121i_specialized_replay.json',txt=JSON.stringify(out,null,2)+'\n';if(process.argv.includes('--write'))fs.writeFileSync(p,txt);else assert.equal(fs.readFileSync(p,'utf8'),txt);
