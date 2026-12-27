// R2 only: use existing aquatic GE-RESOURCE-1 engine, not a second accounting system.
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {runAquatic,days} from './lib/aquatic_ecology_v119y.mjs';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
import {near,verifyPhase} from './lib/marine_cycle_v120j.mjs';
const root='research/reconciliation/', read=p=>JSON.parse(fs.readFileSync(p)), sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const write=process.argv.includes('--write'), planPath=root+'v120j_marine_candidate.json',p=read(planPath), c=read(root+'v120c_marine_trophic.json'),y=read(root+'v119y_aquatic_ecology.json'),g=read(root+'v120h_global_resource.json');
for(const row of p.inputs)assert.equal(sha(row.path),row.sha256);
assert.equal(sha(g.ledger.path),g.ledger.sha256);assert.equal(sha(g.audit.path),g.audit.sha256);
assert.equal(sha(p.historical_candidate_ledger),p.historical_candidate_sha256);
const fav=c.scenario_results.find(x=>x.id===p.historical_candidate),old=JSON.parse(zlib.gunzipSync(fs.readFileSync(fav.ledger)));
const H=['marine_shelf','marine_deep'], cfg=p.selected_parameters, s=p.selected;
assert.equal(s.status,'analytical periodic inequalities pass');
const habitats=structuredClone(fav.habitats.filter(h=>H.includes(h.id)));
for(const [i,h] of habitats.entries()){
 h.area_km2=s.areas_km2[i];h.column_area_fraction=h.area_km2/s.total_km2;
 for(const [v,d] of [['total_volume_m3','depth_m'],['usable_volume_m3','oxygenated_depth_m'],['productive_volume_m3','productive_depth_m']])h[v]=h.area_km2*1e6*h[d];
 h.plankton_kg_km2*=cfg.productivity_factor;h.competition=cfg.competition;
 assert.ok(h.depth_m>=h.oxygenated_depth_m&&h.oxygenated_depth_m>=h.productive_depth_m);
}
const seal=structuredClone(p.annual_seal_plan);
const consumers=structuredClone(y.reference_diet_register.filter(x=>H.includes(x.h)));
for(const x of consumers.filter(x=>x.profile==='S0474')){
 const energy=x.n*93.1*365*(x.id.endsWith('/calves')?.5:1)*5;
 x.diet={F:energy*.99/5,M:energy*.01/6};
}
const sources=[...old.sources,
 {id:'R2',ref:'docs/MARINE_CANDIDATE_V120J.md; '+planPath,evidence:'Conditional analytical and staged seasonal witness; not measured or owner-approved supply'},
 {id:'R2_SQUID',ref:'https://www.fisheries.noaa.gov/species/longfin-squid; https://niwa.co.nz/sites/default/files/06_cephalopods_ccamlr_final.pdf',evidence:'Short-lived analogue and seasonal spawning; diverse modelled production-to-biomass ratios, no local fantasy calibration'},
 {id:'R2_OXYGEN',ref:'https://oceanexplorer.noaa.gov/ocean-fact/omz/',evidence:'Oxygen minimum layers and taxon-dependent tolerance; total water volume is not productive or oxygenated capacity'},
 {id:'R2_SEASON',ref:'https://www.fisheries.noaa.gov/species/harbor-seal; https://www.canada.ca/en/environment-climate-change/services/species-risk-public-registry/cosewic-assessments-status-reports/harbour-seal/chapter-6.html',evidence:'Seasonal pupping and nearshore habitat; actual local haul-outs and access unknown'}];
const holds=old.holds.map(({status,provenance,...h})=>h);
holds.push(...[
 ['diet','Positive mammal energy fraction, seal species/age selection and vital rates remain alternatives, not owner policy.'],
 ['stock','Fish and squid protected-cohort sizes, age turnover, timing, access, survival and density are conditional; no species-specific recruitment study or guaranteed producer.'],
 ['season','Seasonal production evenly streamed within each quarter; real redirection and movement routes and local predator access remain unverified.'],
 ['geometry','New conditional warm shelf/deep area and productive/oxygenated volume; no reservation or physical placement change.'],
 ['scope','Cold marine, unallocated cold freshwater, S0392 and other non-warm populations not replayed; historical holds remain; distinct whale contexts exclusive.'],
].map(([id,note])=>({id:'V120j:'+id,note})));
const witnesses={};
for(const h of habitats)for(const k of ['f','s']){
 const a=h.id+'/'+k,fish=k==='f',core=cfg[fish?'fish_core':'squid_core'],turn=cfg[fish?'fish_turnover':'squid_turnover'],carry=cfg[fish?'fish_carry':'squid_carry'];
 const target=Math.min(h[fish?'fish_biomass_kg_km2':'squid_biomass_kg_km2'],h.oxygenated_depth_m*1e6*(fish?.0001:.00002))*h.area_km2;
 const cycle=s.phases[a];
 assert.equal(cfg.squid_efficiency,1/15,'candidate retains existing aquatic trophic conversion');
 witnesses[a]=cycle.map((r,q)=>{
  const f=[.15,.35,.3,.2][q];
  const gross=Math.min(h.plankton_kg_km2*.8*(fish?h.fish_share:1-h.fish_share)*(fish?.06:1/15),h[fish?'fish_recruit_cap':'squid_recruit_cap'])*h.area_km2*f;
  near(r.gross_kg,gross);near(r.competition_kg,gross*cfg.competition);
  near(r.core_kg,core*h.area_km2);near(r.core_replacement_kg,r.core_kg*turn/4);
  near(r.background_loss_kg,Math.max(gross*.25,r.core_replacement_kg));
  near(r.bank_cap_kg,.2*target);near(r.capacity_kg,1.25*target);
  near(r.closing_kg,cycle[(q+1)%4].opening_kg,'annual stock closure');
  return verifyPhase(r,h.access[q],carry);
 });
}
for(let q=0;q<4;q++){
 const sh=s.phases['marine_shelf/s'][q],de=s.phases['marine_deep/s'][q],T=s.migration_kg[q];
 near(sh.migration_net_kg,-T);near(de.migration_net_kg,T);
 assert.ok((q===0||q===3)||T===0);
 assert.ok(T<=cfg.migration*Math.min(sh.capacity_kg,de.capacity_kg)/1.25+1e-5);
 assert.ok(T<=.2*(sh.gross_kg-sh.competition_kg-sh.background_loss_kg)+1e-5,'donor renewable quota');
}
const run=runAquatic({id:'V120j:conditional_mixed_warm',habitats,consumers,seal,cycle:{phases:s.phases,seal:p.seal_cycle},
 parameters:{...fav.parameters,id:'V120j',migration:cfg.migration,r2_fish_core_kg_km2:cfg.fish_core,r2_squid_core_kg_km2:cfg.squid_core,
 r2_fish_turnover:cfg.fish_turnover,r2_squid_turnover:cfg.squid_turnover,r2_fish_carry:cfg.fish_carry,r2_squid_carry:cfg.squid_carry},holds,sources,censusRef:old.census_ref,years:2});
for(const h of run.ledger.habitats)h.provenance.push('R2','R2_OXYGEN');
for(const q of run.ledger.parameters.filter(x=>x.id.startsWith('r2_')))q.provenance.push('R2');
for(const q of run.ledger.populations.filter(x=>x.id.startsWith('SUPPORT:')))q.provenance.push('R2');
for(const q of run.ledger.holds.filter(x=>x.id.startsWith('V120j:')))q.provenance.push('R2');
const validation=validateResourceLedger(run.ledger);
const mandatory=run.ledger.populations.filter(x=>!x.id.startsWith('SUPPORT:'));
assert.deepEqual(mandatory.map(x=>[x.id,x.quantity,x.membership_ref]),old.populations.filter(x=>!x.id.startsWith('SUPPORT:')&&H.includes(x.habitat_id)).map(x=>[x.id,x.quantity,x.membership_ref]));
assert.ok(run.ledger.periods.every(q=>q.demands.every(d=>d.required===null||d.unmet<=1e-5+1e-9*d.required)));
const yearly=run.ledger.periods.slice(0,4).map(q=>{
 const known=q.demands.filter(d=>d.required!==null),sum=a=>a.reduce((u,v)=>u+v,0);
 return {period:q.id,known_demands:known.length,unknown_demands:q.demands.length-known.length,
   deficit_kg:sum(known.map(d=>d.unmet)),minimum_fed_fraction:Math.min(...known.filter(d=>d.required>0).map(d=>d.satisfied/d.required))};
});
for(const account of run.ledger.accounts){
 const rows=run.ledger.periods.map(q=>q.stocks.find(x=>x.id===account.id));
 near(rows[0].opening,rows[3].closing,'year 1 closure');near(rows[0].opening,rows[7].closing,'year 2 closure');
}
const bytes=Buffer.from(JSON.stringify(run.ledger)+'\n'),file=root+'v120j_marine_candidate_ledger.json.gz',gz=zlib.gzipSync(bytes,{level:9,mtime:0});
if(write)fs.writeFileSync(file,gz);else assert.ok(gz.equals(fs.readFileSync(file)),'conditional ledger replay');
const report={version:'V120j',scope:'conditional warm only, excludes all untested systems',plan:{path:planPath,sha256:sha(planPath)},ledger:{path:file,sha256:sha(file)},active_global_ledger:g.ledger,active_global_audit:g.audit,
  mandatory_warm_pools:mandatory.length,unknown_warm_pools:p.unknown_warm_demands.length,validation,known_finite_food_closed:true,
  yearly,physical_witness:witnesses,seal_diagnostics:run.diagnostics,geometry:habitats,resource_credit_authorized:false,area_credit_authorized:false,physical_accommodation_verified:false,global_ecology_pass:false};
const resultPath=root+'v120j_marine_candidate_replay.json',out=JSON.stringify(report,null,2)+'\n';
if(write)fs.writeFileSync(resultPath,out);else assert.equal(out,fs.readFileSync(resultPath,'utf8'),'candidate report replay');
console.log('PASS warm candidate',mandatory.length,'pools;',yearly.length,'quarters x 2, finite food closed;',p.unknown_warm_demands.length,'unknown pools retained; full ecology remains failed');
