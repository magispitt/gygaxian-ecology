import assert from 'node:assert/strict';
import {runAquatic} from './lib/aquatic_ecology_v119y.mjs';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
const sources=[{id:'MODEL',ref:'deterministic fixture',evidence:'assumption'},{id:'HIST',ref:'fixture',evidence:'assumption'},{id:'CENSUS',ref:'fixture',evidence:'synthetic'}];
const h={id:'fixture',region_id:'freshwater',area_km2:10,productive:true,usable_volume_m3:1e8,fish_biomass_kg_km2:2800,squid_biomass_kg_km2:0,plankton_kg_km2:40000,fish_share:1,fish_recruit_cap:2460,squid_recruit_cap:0,production_depth_factor:1,access:[.8,.8,.8,.8]};
const params={fish_density_kg_m3:.01,squid_density_kg_m3:.01,productivity:1,shock:0,competition:.35,migration:.05,fish_edible:.65,squid_edible:.85};
const c=(id,n,req)=>({id,n,role:'mandatory',h:'fixture',diet:{F:req},source:'synthetic'});
const f=consumers=>runAquatic({id:'fixture',habitats:[h],consumers,parameters:params,sources,censusRef:'synthetic',years:1});
const a=f([c('A',1,100),c('B',1,100)]);assert(a.validation.all_finite_demands_met);
const b=f([c('A',1,1e6),c('B',1,1e6)]);assert(!b.validation.all_finite_demands_met);
for(const p of b.ledger.periods){assert.equal(p.demands[0].satisfied,p.demands[1].satisfied);assert(p.demands.every(d=>d.unmet>0));}
const bad=structuredClone(b.ledger); bad.periods[0].allocations.push({...bad.periods[0].allocations[0],id:'counterfeit'});assert.throws(()=>validateResourceLedger(bad));
const noOxygen=runAquatic({id:'fixture-oxygen',habitats:[{...h,usable_volume_m3:0,production_depth_factor:0}],consumers:[c('A',1,100)],parameters:params,sources,censusRef:'synthetic',years:1});assert(noOxygen.ledger.periods.every(p=>p.demands.every(d=>d.satisfied===0)));
const held=f([{...c('unknown',1,0),diet:{U:null}}]);assert.equal(held.ledger.periods[0].demands[0].unmet,null);assert(!held.validation.all_finite_demands_met);
console.log('Aquatic fixture: small pass, competing deficit, duplicate debit rejection, oxygen constraint, unknown demand PASS');
