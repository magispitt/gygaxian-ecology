import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
const root='research/reconciliation/';
const read=n=>JSON.parse(n.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(root+n)):fs.readFileSync(root+n));
const d=read('v121l_geographic_detail.json.gz'),i=read('v121i_specialized_detail.json.gz'),j=read('v121j_ordinary_detail.json.gz');
const models=new Map([...i.models,...j.models].filter(m=>m.expansion_district).map(m=>[m.id,m]));
const days=[91,91,91,92],near=(a,b)=>assert(Math.abs(a-b)<Math.max(1e-5,Math.abs(a)*1e-9));
function replay(x){
 const m=models.get(x.id);const qs=[];
 if(x.mode==='native_polar')return {id:x.id,kind:'native seasonal access bound only',quarters:8,prior_renewal_replay_required:true};
 for(let t=0;t<8;t++){
  const q=t%4, funded=x.funded_cart_days_q[q],actual=x.cart_days_q[q];
  assert(actual<=funded);
  // No workforce created: retain ALL original food, feed, water and carts.
  // Road commission + upkeep is charged only against released service time.
  const saved=2*(funded-actual);
  assert(saved>=x.additional_road_days_q-1e-6);
  const slack=m.support.work.general[q]-m.support.result.quarters[q].general_days;
  near(slack,x.unused_inherited_general_worker_days_q[q]);
  assert(saved+slack>=x.additional_road_days_q+x.additional_infra_worker_days_q[q]-1e-6);
  assert(actual<=m.support.own_capital.peak_handcart_fleet*days[q]);
  if(m.route_gross_kg_q){
   let needed=Math.ceil(m.route_gross_kg_q[q]/180)*Math.max(1,Math.ceil(2*x.route_upper_km/20));
   for(const g of x.terminals)needed+=g.loads_q[q]*Math.max(1,Math.ceil(2*g.distance_from_depot_km/20));
   near(actual,needed);
  }
  qs.push({year:Math.floor(t/4)+1,quarter:q+1,funded_cart_days:funded,used_cart_days:actual,released_worker_days:saved,additional_road_worker_days:x.additional_road_days_q,additional_infrastructure_worker_days:x.additional_infra_worker_days_q[q],inherited_unused_general_worker_days:slack,remaining_worker_days:saved+slack-x.additional_road_days_q-x.additional_infra_worker_days_q[q]});
 }
 return {id:x.id,quarters:qs,capital_commissioning_years:30,local_route_bound_pass:true,global_delivery_held:true};
}
const results=d.districts.map(replay);
const sample=structuredClone(d.districts.find(x=>x.cart_days_q&&x.cart_days_q[0]>0));sample.cart_days_q[0]=sample.funded_cart_days_q[0]+1;assert.throws(()=>replay(sample));
const bad=structuredClone(d.districts.find(x=>x.cart_days_q&&x.cart_days_q[0]>0));bad.additional_road_days_q=1e20;assert.throws(()=>replay(bad));
fs.writeFileSync(root+'v121l_geographic_replay.json',JSON.stringify({version:'V121l',results,negative_fixtures:2,global_physical_pass:false,scope:'two-year cart/fleet and released worker-day screens; predecessor production replay separate'},null,2)+'\n');
console.log('PASS R30 eight-quarter local cart/fleet/road time budget, 2 negative fixtures; global delivery HELD');
