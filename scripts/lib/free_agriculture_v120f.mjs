// Prompt 13D: reuse V120a accounting and V120e agricultural analogues.
import assert from 'node:assert/strict';
import {sum,makeHerd,renew,quota} from './agriculture_v120a.mjs';
export const cattlePolicy={ma:300,my:100,youngFraction:.20,adultSurvival:.94,youngMaturationSurvival:.85,femaleFraction:.5,recruitsPerFemale:.7,edibleFraction:.6};
export function bounds(crop,meat,c,land){
 const h=makeHerd(1,cattlePolicy);renew(h);const edible=quota(h)*h.edibleFraction;
 const netHa=crop/(c.yield-c.seed),lossHa=crop/(c.yield*(1-c.storage)**3*(1-c.loss)-c.seed);
 return {crop_kg:crop,meat_kg:meat,energy_MJ:14*crop+6*meat,net_ha:netHa,loss_ha:lossHa,rotational_km2:1.5*lossHa/100,dedicated_harvest_workers:netHa*c.reap/c.days[2],loss_adjusted_harvest_workers:lossHa*c.reap/c.days[2],ideal_cattle:meat/edible,ideal_pasture_km2:meat/edible/10,edible_per_head:edible,ideal_cattle_feed_kg:meat/edible*260*.022*365,ideal_cattle_water_l:meat/edible*40*365,ideal_cattle_care_days:meat/edible*365/50,arable_cap_ha:land.crop*100/1.5,irrigation_l:[100,300,500].map(mm=>({mm,litre:netHa*mm*10000}))};
}
// General workers can do either task; restricted drover days may only haul.
export class TimeBudget{
 constructor(general,freight){this.general=general;this.freight=freight;this.initial=general+freight;}
 take(required,cap=Infinity,haul=false){const amount=Math.min(required,cap,this.general+(haul?this.freight:0));const f=haul?Math.min(amount,this.freight):0;this.freight-=f;this.general-=amount-f;assert(this.general>=-1e-7);return amount;}
 get remaining(){return this.general+this.freight;}
}
export function workerDays(rows,q){return {general:sum(rows.filter(x=>x.role==='general').map(x=>x.workers*x.days[q])),freight:sum(rows.filter(x=>x.role==='freight').map(x=>x.workers*x.days[q]))};}
