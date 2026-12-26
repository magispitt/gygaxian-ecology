import assert from 'node:assert/strict';
import {sealPlan,sealQuarter,baselineVital} from './lib/seal_demography_v120c.mjs';
import {runAquatic} from './lib/aquatic_ecology_v119y.mjs';
const close=(x,y)=>assert(Math.abs(x-y)<1e-7*Math.max(1,Math.abs(x),Math.abs(y)),[x,y]);
for(const mode of ['uniform','adult_only']){
 const p=sealPlan(1000,baselineVital,mode);
 const a=p.age_stocks.map(x=>x.n);
 let n=a,harvest=0;
 for(const d of [91,91,91,92]){const t=sealQuarter(p,n,1,d/365,1000*d/365);close(t.closing_kg,p.mass);t.closing.forEach((x,i)=>close(x,a[i]));harvest+=t.harvest_live;n=t.closing;}
 close(harvest*.65,1000);
 const t=sealQuarter(p,a,.4,.25,250);assert.equal(t.harvest_live,0);assert(t.stress>0);
 close(t.closing_kg,p.mass+t.production-t.natural-t.stress);
}
assert.equal(sealPlan(1000,{...baselineVital,juvenile:.75,adult:.87}),null);
const p=sealPlan(1000,baselineVital,'adult_only'); const h={id:p.h,region_id:'ocean',area_km2:10000,productive:true,usable_volume_m3:1e12,fish_biomass_kg_km2:2800,squid_biomass_kg_km2:0,plankton_kg_km2:40000,fish_share:1,fish_recruit_cap:2460,squid_recruit_cap:0,production_depth_factor:1,access:[1,1,1,1]};
const args={id:'aquatic-fixture',habitats:[h],consumers:[{id:'orca',n:1,role:'mandatory',h:p.h,diet:{M:1000},source:'fixture'}],seal:p,parameters:{fish_density_kg_m3:.01,squid_density_kg_m3:.01,productivity:1,shock:0,competition:.35,migration:.05,fish_edible:.65,squid_edible:.85},sources:['MODEL','HIST','CENSUS'].map(id=>({id,ref:'fixture',evidence:'synthetic'})),censusRef:'fixture',years:2};
assert(runAquatic(args).validation.all_finite_demands_met);
const failed=runAquatic({...args,habitats:[{...h,area_km2:.01}]});assert(!failed.validation.all_finite_demands_met);assert(failed.diagnostics.every(x=>x.age_transition.harvest_live===0));
console.log('PASS seal stationary age stocks, selectivity, no-surplus/stress and integrated GE-RESOURCE-1 fixture');
