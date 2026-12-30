// Two independent annual cycles. Reuse the R4/R6 GE-RESOURCE-1 farm
// replay instead of treating LP output as a finite production certificate.
import fs from 'node:fs';import zlib from 'node:zlib';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {run} from './compile_agriculture_candidate_v120l.mjs';
import {Ledger,R} from './lib/agriculture_v120a.mjs';
const root='research/reconciliation/',read=n=>JSON.parse(n.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(root+n)):fs.readFileSync(root+n));
const D=read('v121j_ordinary_detail.json.gz'),T=read('v120t_resource_closure_ledger.json.gz'),path=root+'v121j_ordinary_detail.json.gz',days=[91,91,91,92];
const sum=a=>a.reduce((v,x)=>v+x,0),dot=(a,b)=>sum(a.map((x,j)=>x*b[j])),near=(a,b)=>assert(Math.abs(a-b)<1e-4+1e-8*Math.max(1,Math.abs(a),Math.abs(b)),[a,b]),hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const selected=D.models.filter(m=>m.status.startsWith('conditional_')),results=[];

// Recalculate birth/survival/growth and removals independently, then
// carry stock from each season into the next (including year boundary).
function stage(st, target, mass, survival, recruits, units, expectedOpen){
 for(let j=0;j<target.length;j++){
  near(st.opening[j],target[j]*units);near(st.opening[j],expectedOpen[j]);
  const pre=j===0?recruits*units:target[j-1]*units*survival[j-1]+(j===target.length-1?target[j]*units*survival[j]:0);
  near(st.pre[j],pre);
  assert(st.focal[j]<=.7*(pre-st.target[j])+1e-4);
  near(st.other[j],.2*(pre-st.target[j]));assert(st.focal[j]>=0&&st.density_loss[j]>=0);
  near(pre-st.competition[j]-st.other[j]-st.focal[j]-st.density_loss[j],st.closing[j]);near(st.closing[j],st.target[j]);
 }
 const death=sum(target.map((n,j)=>n*units*(1-survival[j])*mass[j]));
 const growth=recruits*units*mass[0]+sum(target.map((n,j)=>n*units*survival[j]*(mass[Math.min(j+1,mass.length-1)]-mass[j])));
 near(st.natural,death);near(st.production,growth);
 near(dot(st.opening,mass)+growth-death-dot(st.competition,mass)-dot(st.other,mass)-dot(st.focal,mass)-dot(st.density_loss,mass),dot(st.closing,mass));
 return st.closing;
}
function prey(p,requested){
 let bank=p.live_open_kg,stock=p.cycles[0].opening;const n=p.pulses_per_year;
 for(let t=0;t<8;t++){
  const q=t%4;if(n===4){const s=p.cycles[q];stock=stage(s,p.stage_target,p.mass,p.survival,p.recruits_per_unit,p.units,stock);near(dot(s.focal,p.mass),p.live_kg_q[q]);}
  else {if(q===1){const s=p.cycles[0];stock=stage(s,p.stage_target,p.mass,p.survival,p.recruits_per_unit,p.units,stock);bank+=dot(s.focal,p.mass);}
    bank-=p.live_kg_q[q];assert(bank>=-1e-4);near(bank,p.live_close_kg_q[q]);}
  near(p.live_kg_q[q]*p.efficiency,requested[q]);
  const growth=p.growth_kg_q[q];near(p.feed_kg_q[q],p.charged_peak_kg*p.feed_rate*days[q]+(p.crop_share===1?5*growth:0));
  near(p.drink_l_q[q],p.charged_peak_kg*p.drink_rate*days[q]+(p.crop_share===1?5*p.feed_kg_q[q]:0));
  assert(p.range_km2*p.density_kg_km2>=p.charged_peak_kg-1e-4);
 }
 near(bank,p.live_open_kg);stock.forEach((n,j)=>near(n,p.cycles[0].opening[j]));
}
function aquatic(f,req){let bank=f.live_open_kg,stock=f.stage.opening;
 for(let t=0;t<8;t++){let q=t%4;if(q===1){stock=stage(f.stage,f.stage_target,f.mass,f.survival,f.recruits_per_unit,f.units,stock);bank+=dot(f.stage.focal,f.mass);}
  bank-=f.live_kg_q[q];near(bank,f.live_close_kg_q[q]);assert(bank>=-1e-4);near(f.live_kg_q[q]*f.efficiency,req[q]);
  near(f.feed_kg_q[q],f.stage.production*2.5*[.15,.35,.35,.15][q]+f.peak_kg*.003*days[q]);
  assert(f.water_m3_q[q]*.003>=f.oxygen_kg_q[q]-1e-4);assert(f.water_m3_q[q]*.002>=f.nitrogen_kg_q[q]-1e-4);assert(f.water_m3_q[q]>=.1*f.volume_m3*days[q]-1e-4);
 }
 near(bank,f.live_open_kg);stock.forEach((n,j)=>near(n,f.stage.opening[j]));
}
const M='RES:animal_edible',F='RES:forage_dry',I='RES:fish_edible';
for(const m of selected){
 if(m.mode==='native_polar'){
  const s=m.seal;let bank=s.live_open_kg,stock=s.stage.opening;
  aquatic(m.fish,s.fish_feed_kg_q);
  for(let t=0;t<8;t++){let q=t%4;if(q===1){stock=stage(s.stage,s.stage_target,s.mass,s.survival,s.recruits_per_unit,s.units,stock);bank+=dot(s.stage.focal,s.mass);}
   bank-=s.live_kg_q[q];near(bank,s.live_close_kg_q[q]);near(s.live_kg_q[q]*s.efficiency,m.required[M][q]);
   near(s.fish_feed_kg_q[q],s.charged_peak_kg*.035*days[q]);assert(s.captures_q[q]<=s.captures_available_q[q]);
   near(m.fish_growth_energy_MJ_q[q],m.fish.stage.production*6*m.season[q]);
   assert(m.fish_growth_energy_MJ_q[q]<=m.required_area_km2*m.fish_energy_capacity_MJ_km2_y*m.season[q]+1e-4);
   assert(m.oxygenated_volume_m3>=m.fish.volume_m3);assert(m.oxygenated_volume_m3*.1*days[q]>=m.fish.water_m3_q[q]);
  }near(bank,s.live_open_kg);stock.forEach((n,j)=>near(n,s.stage.opening[j]));
  results.push({id:m.id,quarters:8,native_trophic_stage_and_access_bounds_checked:true});console.log('PASS 8 quarters',m.id);continue;
 }
 const z=m.support;assert(z?.result?.success,m.id);
 const c=z.cohort,hab='R28:producer:'+m.id,parent={resources:T.resources,populations:[],periods:Array.from({length:8},()=>({demands:[]}))},cs=new Map(),ids=[];
 for(const [stage,n] of [['adult',c.adults],['child',c.children],['external',1]]){
  const id='SUPPORT:'+m.id+':'+stage;ids.push(id);cs.set(id,{id,n,taxon:stage==='external'?'R28:service_sink':'GROUP:HUMAN',stage:stage==='child'?'juvenile':'adult'});
  parent.populations.push({id,quantity:n,habitat_id:hab,role:stage==='external'?'abstract_external_service_sink_not_stock':'conditional_additional_support',original_unit:'individual'});
  for(let q=0;q<4;q++){
   const entries=stage==='external'?[[R.crop,z.demand[q].other_crop??0],[R.managed,z.demand[q].other_meat??0],[R.forage,z.demand[q].other_forage??0],['RES:potable_water',z.demand[q].other_water??0]]:[[R.crop,z.support_demand[q][stage+'_crop']+(stage==='adult'?(z.demand[q].human_crop-z.support_demand[q].adult_crop-z.support_demand[q].child_crop):0)],[R.managed,z.support_demand[q][stage+'_meat']],['RES:potable_water',z.support_demand[q][stage+'_water']]];
   for(const [resource_id,required] of entries)if(required>0)parent.periods[4+q].demands.push({id:id+':'+q+':'+resource_id,population_id:id,habitat_id:hab,resource_id,required});
  }
 }
 const providers=[{pool:ids[0],start:0,workers:c.workers,role:'general',days:c.replay_days,habitat:hab}];
 const ext={supportIds:ids,census:cs,adultId:ids[0],cohort:c,planPath:path,externalForage:true,massDietIds:[ids[2]],extraServiceDays:z.service_days.map(n=>n+z.own_conditional_days_q)};
 const a=run('R28_'+m.id,z,z.result,hab,providers,parent,false,ext);assert(a.quarters.every(q=>q.scope_unmet===0));assert.equal(a.quarters.length,8);

 if(m.prey){
  prey(m.prey,m.required[M]);
  for(let q=0;q<4;q++){
   near(m.external_base[q].other_crop,m.prey.feed_kg_q[q]*m.prey.crop_share);
   near(m.external_base[q].other_forage,m.prey.feed_kg_q[q]*(1-m.prey.crop_share));
   assert(m.external_base[q].other_water>=m.prey.drink_l_q[q]-1e-4);
   if(m.params.blood){near(m.prey.live_kg_q[q]*.04*.85*3,m.required[M][q]*6);assert(m.components_km2.noncredited_donor_residue_treatment>0);}
  }
 }
 if(m.fish){aquatic(m.fish,m.required[I]);prey(m.insect_feed,m.fish.feed_kg_q);
  for(let q=0;q<4;q++){
   // Wet insect output at 25% dry matter, grain 75% of dry feed.
   near(m.insect_feed.live_kg_q[q]*m.insect_feed.efficiency*.25,m.fish.feed_kg_q[q]*.25);
   near(m.external_base[q].other_crop,m.fish.feed_kg_q[q]*.75+m.insect_feed.feed_kg_q[q]);
   if(m.mode==='freshwater_fish')assert(m.components_km2.exchange_catchment*100000*days[q]/365>=m.fish.water_m3_q[q]-1e-4);
   else assert(m.components_km2.tidal_exchange_basin*2e6*days[q]>=m.fish.water_m3_q[q]-1e-4);
   assert(m.components_km2.waste_treatment*1000*days[q]/365>=m.fish.nitrogen_kg_q[q]+m.fish.phosphorus_kg_q[q]-1e-4);
  }
 }
 if(m.field){let f=m.field;for(let q=0;q<4;q++){
   near(f.dry_mass_q[q],m.required[F][q]);
   if(m.mode==='fruit'||m.mode==='plant'){near(f.wet_gross_kg_q[q]*.25*f.efficiency,m.required[F][q]);assert(m.required[F][q]<=f.field_km2*f.yield_dry_kg_km2_y*.65*f.season[q]*f.efficiency+1e-4);}
   else near(m.external_base[q].other_crop*f.efficiency,m.required[F][q]);
  }}
 if(m.mode==='managed')for(let q=0;q<4;q++)near((m.external_base[q].other_meat-(m.preservation?.commissioning_kg_q??0))*.9*(m.preservation?.retention??1),m.required[M][q]);
 if(m.preservation){const p=m.preservation;let bank=p.opening_kg;
  for(let t=0;t<8;t++){let q=t%4;let delivered=p.wet_equivalent_gross_kg_q[q]*p.retention*p.distribution_retention;
   near(delivered,m.required[M][q]);assert(p.capacity_kg>=p.wet_equivalent_gross_kg_q[q]/days[q]*p.buffer_days-1e-4);
   // Continuous rolling seven-day buffer: pay full reconditioning
   // loss in gross, issue before replacement, maintain opening capital.
   bank-=p.wet_equivalent_gross_kg_q[q]/days[q]*p.buffer_days;assert(bank>=-1e-4);
   bank+=p.wet_equivalent_gross_kg_q[q]/days[q]*p.buffer_days;near(bank,p.opening_kg);
  }near(p.fuel_dry_kg_y,sum(p.wet_equivalent_gross_kg_q)*.5);near(p.commissioning_kg_q*4*p.commissioning_years,p.opening_kg);
 }
 if(m.mode==='grain')for(let q=0;q<4;q++)near(m.external_base[q].other_crop*.9,m.required['RES:crop_dry'][q]);
 for(const c of m.capture_checks)assert(c.captures<=c.available+1e-4);
 for(let q=0;q<4;q++){
   let trip=Math.max(1,Math.ceil(2*m.route_limit_km/20)),loads=Math.ceil(m.route_gross_kg_q[q]/180);
   if(m.terminal_groups.length){
    near(sum(m.terminal_groups.map(g=>g.required_kg_q[q])),m.required[M][q]);
    for(const g of m.terminal_groups)assert(g.loads_q[q]*180>=g.required_kg_q[q]/.85-1e-4);
    loads+=sum(m.terminal_groups.map(g=>g.loads_q[q]));
   }
   assert(m.route_days_q[q]>=trip*loads);
   near(z.demand[q].other_forage,m.external_base[q].other_forage+m.route_days_q[q]*8);
   near(z.demand[q].other_water,m.external_base[q].other_water+m.route_days_q[q]*40);
   near(z.service_days[q],m.work_base_q[q]+2*m.route_days_q[q]+m.route_limit_km*10/4);
 }
 results.push({id:m.id,quarters:a.quarters,validation:a.validation,ledger_sha256:hash(a.ledger),prey_stage_checked:!!m.prey,fish_stage_checked:!!m.fish,local_delivery_capacity_checked:true,physical_access_verified:false});
 console.log('PASS 8 quarters',m.id);
}
// Integrated recipient allocation ledger. Production event is bounded by
// the independently replayed upstream farm/live/fresh model, not a fresh
// unconnected stock. No replacement credit for held comparator.
const L=new Ledger('V121j:R28:ordinary','V121j:conditional','V119w',[{id:'MODEL',ref:path,evidence:'R28 bounded upstream producer replay and exact obligation allocations'}]);
L.l.resources.push({id:'RES:fish_edible',unit:'kg_edible_wet',kind:'physical',provenance:['MODEL']});
const ps=new Map(T.populations.map(x=>[x.id,x])),seen=new Set();
for(const r of D.rows_register){if(seen.has(r.population_id))continue;seen.add(r.population_id);const p=ps.get(r.population_id),h='R28:recipient:'+r.population_id;L.habitat(h,r.tile??'held',null);L.pop(r.population_id,h,p.quantity,'mandatory_catalogue_reference',p.census_interval?{census_interval:p.census_interval}:{unresolved_identity:true});}
for(const m of selected){L.habitat(m.id,m.tile,m.required_area_km2);for(const res of Object.keys(m.required))L.addAccount(m.id+':'+res,m.id,res);}
for(let t=0;t<8;t++){const q=t%4;L.begin(t);L.p.days=days[q];const dem=new Map();
 for(const r of D.rows_register)if(Number(r.period.at(-1))-1===q)dem.set(r.id,L.demand(r.id,r.population_id,'R28:recipient:'+r.population_id,r.resource,r.remaining_kg+r.credit_kg));
 for(const m of selected)for(const [res,quant] of Object.entries(m.required)){const account=m.id+':'+res;L.produce(account,quant[q]);for(const r of D.rows_register){const d=dem.get(r.id);if(!d||d.resource_id!==res)continue;for(const a of r.allocations.filter(a=>a.id===m.id)){L.allocate(account,d,a.kg,L.route(m.id,d.habitat_id,res,Math.max(...quant)));}}near(L.stock(account),0);}
 for(const r of D.rows_register){const d=dem.get(r.id);if(d){near(d.satisfied,r.credit_kg);near(d.unmet,r.remaining_kg);}}
 L.end();}
const out={version:'V121j',conditional_only:true,physical_global_verified:false,results,integrated_validation:L.validate(),integrated_ledger_sha256:hash(L.l)};
const p=root+'v121j_ordinary_replay.json',txt=JSON.stringify(out,null,2)+'\n';if(process.argv.includes('--write'))fs.writeFileSync(p,txt);else assert.equal(fs.readFileSync(p,'utf8'),txt);
