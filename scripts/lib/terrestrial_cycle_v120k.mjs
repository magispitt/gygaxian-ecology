// R3: deterministic physical witnesses for conditional GE-RESOURCE-1 stocks.
// A calibrated survival feedback is a testable condition, not a certified K.
import assert from 'node:assert/strict';
export const sum=a=>a.reduce((x,y)=>x+y,0);
export const dot=(a,b)=>sum(a.map((v,i)=>v*b[i]));
export const near=(a,b,label='balance')=>assert.ok(Math.abs(a-b)<=1e-6+1e-9*Math.max(Math.abs(a),Math.abs(b)),label+': '+a+' != '+b);
export function verifyCohort(r,prior){
 const m=r.mass;
 for(const k of ['opening','pre','closing','target','competition','other','focal','density_loss','density_loss_fraction']){
  assert.equal(r[k].length,m.length);assert(r[k].every(v=>Number.isFinite(v)&&v>=-1e-9),k);
 }
 prior.forEach((v,i)=>near(v,r.opening[i],'stage continuity'));
 near(dot(r.opening,m)+r.production-r.natural,dot(r.pre,m),'pulse mass');
 for(let i=0;i<m.length;i++){
  const post=r.pre[i]-r.competition[i]-r.other[i]-r.focal[i];
  assert.ok(post>=r.closing[i]-1e-8&&r.closing[i]>=r.target[i]-1e-8,'protected stage retained');
  near(post-r.density_loss[i],r.closing[i],'stage closure');
  near(r.density_loss_fraction[i],post?r.density_loss[i]/post:0,'density feedback');
 }
 near(r.peak_kg,Math.max(dot(r.opening,m),dot(r.pre,m)),'full seasonal peak feeding');
 return r.closing.slice();
}
export function verifyPlant(lane,q,prior){
 const r=lane.phases[q],n=lane.ages;assert.equal(prior.length,n);
 prior.forEach((x,i)=>near(x,r.opening[i],'bank continuity'));
 assert.equal(r.use.length,n+1);assert.equal(r.closing.length,n);
 for(const a of [...r.opening,...r.closing,...r.use])assert.ok(Number.isFinite(a)&&a>=0);
 near(sum(r.use),r.need,'plant nutrition');
 assert.ok(sum(r.opening)<=lane.bank_fraction*lane.gross+1e-7&&sum(r.closing)<=lane.bank_fraction*lane.gross+1e-7);
 assert.ok(r.use[0]+(r.closing[0]||0)<=r.eligible+1e-7,'current production counted once');
 for(let i=0;i<n;i++)assert.ok(r.use[i+1]+(r.closing[i+1]||0)<=r.opening[i]*lane.survival+1e-7,'aged carry cannot be renewed or duplicated');
 near(r.inaccessible,r.gross-r.eligible);near(r.storage_loss,sum(r.opening)*(1-lane.survival));
 near(sum(r.opening)+r.gross-r.inaccessible-r.storage_loss-r.expiry-r.need,sum(r.closing),'plant mass');
 return r.closing.slice();
}
// 4x23 loop: traverse the top row, snake remaining rows excluding column 0,
// finish up column 0. Exactly 92 distinct squares, edge-to-edge move.
export function refugeLoop(){
 const a=[[0,0]];for(let c=1;c<23;c++)a.push([0,c]);
 for(let r=1;r<4;r++)if(r%2){for(let c=22;c>=1;c--)a.push([r,c]);}else{for(let c=1;c<23;c++)a.push([r,c]);}
 for(let r=3;r>=1;r--)a.push([r,0]);
 assert.equal(a.length,92);assert.equal(new Set(a.map(x=>x.join(','))).size,92);
 for(let i=0;i<92;i++){const [x,y]=a[i],[u,v]=a[(i+1)%92];assert.equal(Math.abs(x-u)+Math.abs(y-v),1);}
 return a;
}
export function checkHunt({group,food,access,days,largeCap,smallCap,ration}){
 assert.ok(group.step_km<=20&&group.cells===92);
 near(group.cell_area_km2*92,group.area_km2);
 for(const cl of ['large','small']){
  const capture=food[cl+'_per_member_day']*group.n;
  const quota=food[cl+'_quota_edible_kg_km2']*group.cell_area_km2*access;
  assert.ok(capture<=quota+1e-7,'one visited parcel quota, no credit from unvisited cells');
  assert.ok(food[cl+'_capture_count_per_member_day']<=(cl==='large'?largeCap:smallCap)+1e-9,'capture effort cap');
 }
 near(food.large_per_member_day+food.small_per_member_day,ration,'nightly appetite');
 assert.ok(days<=92);
 return (food.large_per_member_day+food.small_per_member_day)*group.n*days;
}
