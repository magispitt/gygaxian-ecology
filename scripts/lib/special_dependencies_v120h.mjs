// Bounds and eligibility screens for M3 13F; existing GE-RESOURCE-1 does accounting.
import assert from 'node:assert/strict';
export const DAYS=365;
export const cadence=(n,maxDays)=>{assert(n>=0&&maxDays>0);return n*DAYS/maxDays;};
export function ventilation(n,co2Lps,deltaPpm){
 assert(n>=0&&co2Lps>0&&deltaPpm>0);
 const flow_m3_s=n*co2Lps/1000/(deltaPpm/1e6);
 return {flow_m3_s,annual_m3:flow_m3_s*86400*DAYS};
}
// Fresh mushroom yield per dry feedstock is NOT dry food yield.
export function substrate(dryFoodKg,freshYieldPerDry,dryFraction){
 assert(dryFoodKg>=0&&freshYieldPerDry>0&&dryFraction>0&&dryFraction<=1&&freshYieldPerDry*dryFraction<=1);
 return dryFoodKg/(freshYieldPerDry*dryFraction);
}
// Donor/event certificates distinguish current mandatory stock and historical phases.
// One eligible event is one claim; nonlethal repeats need separately certified
// renewal events. A multi-output conversion must be one event with disjoint outputs.
export function validateEventClaims(events,uses){
 const map=new Map(events.map(e=>[e.id,e]));assert.equal(map.size,events.length,'duplicate event');
 const used=new Set();
 for(const u of uses){
  const e=map.get(u.event_id);assert(e&&e.phase==='assessment'&&e.eligible===true&&!e.mandatory,'ineligible or historical event');
  assert(e.resource===u.resource&&e.compatible.includes(u.recipient),'incompatible host or donor');
  assert(!used.has(e.id),'duplicate donor event');used.add(e.id);
  assert(Number.isFinite(u.amount)&&u.amount>0&&u.amount<=e.capacity,'event capacity exceeded');
 }
 return used.size;
}
// A positive closing stock is not a certified surplus. Neither route nor
// recipient availability is inferred merely from shared geography.
export function transferable({closing,reserved,renewableSurplus,routeCapacity,compatible,certified}){
 for(const n of [closing,reserved])assert(Number.isFinite(n)&&n>=0);
 if(!compatible||!certified||renewableSurplus===null||routeCapacity===null)return 0;
 assert(renewableSurplus>=0&&routeCapacity>=0);
 return Math.min(Math.max(0,closing-reserved),renewableSurplus,routeCapacity);
}
