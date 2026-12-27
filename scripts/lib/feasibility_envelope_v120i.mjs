// Necessary analytical constraints only. No resource credits or population mutations.
import assert from 'node:assert/strict';
export const sum=x=>x.reduce((a,b)=>a+b,0);
export const div=(a,b)=>{assert(a>=0&&b>=0);return b>0?a/b:a===0?0:null;};
export const maxBound=x=>x.includes(null)?null:Math.max(...x);
export function preyBreakEven(d,L,S,C,access){
 assert([d,L,S,C].every(x=>x>=0)&&access>=0&&access<=1);
 const cap=access*L+Math.min(access*S,C);
 const a=maxBound([div(d,L+S),div(Math.max(0,d-C),L)]);
 const smallNeeded=Math.max(0,d-access*L);
 return {capacity_kg:cap,deficit_kg:Math.max(0,d-cap),minimum_common_access:a,
  feasible_at_perfect_access:a!==null&&a<=1+1e-10,small_required_kg:smallNeeded,
  small_resource_enough:smallNeeded<=access*S+1e-8,
  feasible_small_fraction_interval: d===0?[0,0]:[smallNeeded/d,Math.min(1,access*S/d,C/d)]};
}
// Independent browse and mast lanes, one gross production total. Annual pooled
// is only a lossless-carry relaxation and may fail chronological storage.
export function plantBreakEven(needs,seasons,access,share,area,carry=false){
 assert(share>=0&&share<=1&&area>0);
 const lane=needs[0].map((_,i)=>carry?div(sum(needs.map(q=>q[i])),area*sum(seasons[i].map((s,q)=>s*access[i][q]))):
  maxBound(needs.map((q,j)=>div(q[i],area*seasons[i][j]*access[i][j]))));
 const fixed=maxBound([lane[0]===null?null:div(lane[0],1-share),lane[1]===null?null:div(lane[1],share)]);
 const opt=lane.includes(null)?null:sum(lane);
 return {lane_gross_kg_km2:lane,fixed_share_gross_kg_km2:fixed,free_split_gross_kg_km2:opt,free_split_mast_fraction:opt?lane[1]/opt:null};
}
export function affine3(points){
 const [[x0,y0,z0],[x1,y1,z1],[x2,y2,z2]]=points;
 const dx1=x1-x0,dy1=y1-y0,dx2=x2-x0,dy2=y2-y0,det=dx1*dy2-dy1*dx2;
 assert(Math.abs(det)>1e-12);
 const x=((z1-z0)*dy2-(z2-z0)*dy1)/det,y=(dx1*(z2-z0)-dx2*(z1-z0))/det;
 return [z0-x*x0-y*y0,x,y];
}
export function inequalityInterval(rows,lo=0,hi=1){
 // Each row is a+b*x<=capacity. An empty interval is represented explicitly.
 const limits=rows.map(({id,a,b,capacity})=>({id,a,b,capacity,bound:b===0?null:(capacity-a)/b,direction:b===0?'constant':b>0?'max':'min',constant_impossible:b===0&&a>capacity}));
 const lower=Math.max(lo,...limits.filter(r=>r.b<0).map(r=>r.bound)),upper=Math.min(hi,...limits.filter(r=>r.b>0).map(r=>r.bound));
 return {lower,upper,feasible:lower<=upper+1e-12&&!limits.some(r=>r.constant_impossible),limits};
}
export function cropBounds({demand,gross,seed,retention=1,landKm2,rotation=1.5,sowRate,harvestRate,sowDays,harvestDays,seedBeforeLoss=false}){
 assert(gross>=0&&seed>=0&&retention>0&&retention<=1&&rotation>=1);
 const net=seedBeforeLoss?(gross-seed)*retention:gross*retention-seed;
 const landHa=landKm2*100/rotation,sowHa=sowDays/sowRate,harvestHa=harvestDays/harvestRate;
 const ha=Math.min(landHa,sowHa,harvestHa);
 const required=div(demand,Math.max(0,net)),requiredNet=div(demand,ha);
 return {net_kg_ha:net,land_ha:landHa,sow_ha:sowHa,harvest_ha:harvestHa,max_cropped_ha:ha,
  required_ha:required,maximum_delivered_kg:ha*Math.max(0,net),required_gross_kg_ha:requiredNet===null?null:seedBeforeLoss?seed+requiredNet/retention:(seed+requiredNet)/retention,
  ideal_rotational_km2:required===null?null:required*rotation/100,
  sow_days_required:required===null?null:required*sowRate,harvest_days_required:required===null?null:required*harvestRate};
}
export function waterBounds(litres,area,mm,recovery,rawRate,workerDays){
 assert(recovery>0&&recovery<=1&&rawRate>0);
 // 1 mm over 1 km² = 1 million L.
 return {required_l:litres,raw_l:litres/recovery,minimum_catchment_km2:div(litres,mm*1e6*recovery),
  minimum_capture_mm:div(litres,area*1e6*recovery),minimum_worker_days:litres/(recovery*rawRate),
  required_raw_l_per_worker_day:div(litres,recovery*workerDays),max_delivered_l:Math.min(area*mm*1e6,workerDays*rawRate)*recovery};
}
export function sealShareCeiling(cap,base,slope){
 assert(slope>0);return cap<base?null:Math.min(1,(cap-base)/slope);
}
