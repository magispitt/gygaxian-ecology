// Prompt 13E: use the V120a two-cohort mass balance, V120d-style
// per-taxon stage replacement and eligibility; no harvest of mandatory pools.
import assert from 'node:assert/strict';
import {makeHerd,renew,mass,quota,sum} from './agriculture_v120a.mjs';
export const species=[{resource:'RES:live:buffalo',ma:400,my:140},{resource:'RES:live:antelope',ma:80,my:30}];
export const season=[.1,.35,.35,.2],plantAccess=[.55,.85,.85,.65],harvestSeason=[.2,.3,.3,.2],days=[91,91,91,92];
export function partialSurplus(h){return Math.max(0,h.a-h.targetA)*h.ma+Math.max(0,h.y-h.targetY)*h.my;}
export function stageScreen(density,policy,feed=1){
 const rows=species.map(s=>{const h=makeHerd(density/2,{...policy,...s});const opening=mass(h),event=renew(h,feed);return {resource:s.resource,opening,peak:mass(h),strict:quota(h),partial:partialSurplus(h),event,targetA:h.targetA,targetY:h.targetY,adult:h.a,young:h.y};});
 const total=k=>sum(rows.map(x=>x[k]));
 return {rows,opening_kg_km2:total('opening'),preharvest_kg_km2:total('peak'),strict_raw_kg_km2:total('strict'),partial_raw_kg_km2:total('partial'),focal_edible_kg_km2:total('strict')*policy.edibleFraction*policy.wemicShare};
}
// Equal provisional production shares, without automatically sharing another
// pride's inaccessible surplus. Access factors are test assumptions, not geography.
export const prideAccess=(tribe,slot,access)=>Math.min(1,access*(.8+.4*tribe/7)*(.75+.25*slot/29));
export function prideCaps(total,tribe,access,feed=1){assert(total>=0&&feed>=0&&feed<=1);return Array.from({length:30},(_,i)=>total/30*prideAccess(tribe,i,access)*feed);}
export function foodKg(ration,cub,day){return (16+24+12*cub)*ration*day;}
export function harvestBound({policy,density,cap,area,mandatoryBiomass=0,forage,access,ration,cub}){
 const full=stageScreen(density,policy),perHead=stageScreen(1,policy),capDensity=(cap-mandatoryBiomass/area)/perHead.preharvest_kg_km2;
 const foragePerQuarter=days.map((d,q)=>full.preharvest_kg_km2*.02*d);
 return {stage:full,cap_density_full_feed_peak:capDensity,cap,area,forage_per_km2:foragePerQuarter,forage_min_gross_kg_km2:Math.max(...foragePerQuarter.map((n,q)=>n/(season[q]*plantAccess[q]))),opening_forage_min_gross_kg_km2:Math.max(...days.map((d,q)=>full.opening_kg_km2*.02*d/(season[q]*plantAccess[q]))),annual_demand_kg:sum(days.map(d=>foodKg(ration,cub,d)))*30,ideal_focal_annual_kg:full.focal_edible_kg_km2*area,weakest_pride_quarters:days.map((d,q)=>({q,need:foodKg(ration,cub,d),capacity:full.focal_edible_kg_km2*area*harvestSeason[q]/30*prideAccess(0,0,access[q]),required_density:foodKg(ration,cub,d)/(perHead.focal_edible_kg_km2*area*harvestSeason[q]/30*prideAccess(0,0,access[q]))})),forage_shortfall_kg_km2:foragePerQuarter.map((n,q)=>Math.max(0,n-forage*season[q]*plantAccess[q]))};
}
