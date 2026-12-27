import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {runOwner,analytical,demographicBounds,pairedBound,pairedCertificates,scenarios,days} from './lib/owner_economy_v120e.mjs';
import {mi2} from './lib/global_resource_v120b.mjs';
const rec='research/reconciliation/',read=p=>JSON.parse(fs.readFileSync(p)),sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),write=process.argv.includes('--write');
const census=rec+'v119w_mandatory_census.json',W=read(census),parent=rec+'v120d_global_resource.json',old=read(parent),A=rec+'v120a_agriculture.json',F=rec+'v119b_reference_food_detail.json';
const inputs=[census,parent,A,F,rec+'v119w_alternative_illithid_captives_distinct_untyped.json'];
const pools=W.parts.filter(p=>p.pools).flatMap(p=>{assert.equal(sha(p.path),p.sha256);inputs.push(p.path);return read(p.path).pools}).filter(p=>p.id.startsWith('OWNER/'));
assert.equal(pools.length,9);assert.equal(pools.filter(x=>x.id.startsWith('OWNER/human/')).reduce((n,p)=>n+p.n,0),16400000);
const reserve=W.owner.human_region_historical_agricultural_reservation_sq_mi*mi2,brain=read(F).find(x=>x.id==='CEN-0020').annual.brain_victims;
assert.equal(reserve,read(A).scenarios.find(s=>s.id==='reference').land.human_ringfence);
const sources=[
 {id:'MODEL',ref:'docs/OWNER_ECONOMY_V120E.md; scripts/lib/owner_economy_v120e.mjs',evidence:'conditional aggregate model; not physical capacity or owner policy'},
 {id:'CENSUS',ref:census,evidence:'fixed owner populations and exclusive captive interpretations'},
 {id:'HIST',ref:A+'; '+F+'; '+parent,evidence:'V120a agricultural and V119b proxy rates, V120d owner audit; no additional stock credit'},
 {id:'MM',ref:'MM2E_1994 TSR2140 pp179,251, SHA256 '+W.source_sha256,evidence:'fresh authorized extracted-text review: grimlock raw humanoid flesh and illithid discarded-body co-product; illithid tadpole phase, lifespan, births and mortality; no numerical food rate or certified eligible event'},
 {id:'GRAIN',ref:'https://www.basvanleeuwen.net/bestanden/agricenglandpre1500.pdf#page=18; https://julespretty.com/content/uploads/2024/06/1-Agric-Hist-Rev-1990.pdf',evidence:'medieval England yield and seed ranges; conversion/proxy, not world yield'},
 {id:'LABOUR',ref:'https://onlinelibrary.wiley.com/doi/pdfdirect/10.1111/1468-0289.00205; https://www.persee.fr/doc/hism_0982-1783_1997_num_12_1_1489',evidence:'historical task-specific labour and technology; numerical labour windows and availability assumptions'},
 {id:'DEMO',ref:'https://neilcummins.com/Papers/AER_2009.pdf; https://www.cambridge.org/core/books/abs/poverty-progress-and-population/no-death-without-birth-the-implications-of-english-mortality-in-the-early-modern-period/CCA15BD3884D8F19788AAE0CAD79F7F5',evidence:'preindustrial child mortality and vital-rate context; age-uniform sensitivity not demographic reconstruction'},
 {id:'WATER',ref:'https://www.ontario.ca/page/water-requirements-livestock; https://www.livestock-emergency.net/wp-content/uploads/2012/01/Livestock-related-interventions-during-emergencies-FAO-how-to-do-it-manual.pdf',evidence:'livestock watering varies; conditional rates, no measured catchment'},
 {id:'DOMESTIC',ref:'https://iris.who.int/bitstream/handle/10665/338044/9789240015241-eng.pdf',evidence:'WHO 20 L/person/day basic domestic benchmark; model 10 L additional plus drinking is a lower conditional screen, not adequate hygiene certification'},
 {id:'FORAGE',ref:'https://extension.okstate.edu/fact-sheets/supplementing-beef-cows; docs/AGRICULTURE_V120A.md',evidence:'modern functional cattle dry matter proxy; not historic breed calibration'},
];
const emit=(path,x,gz=false)=>{const b=Buffer.from(JSON.stringify(x)+'\n'),out=gz?zlib.gzipSync(b,{level:9,mtime:0}):b;if(write)fs.writeFileSync(path,out);else assert(out.equals(fs.readFileSync(path)),path+' byte-exact replay mismatch');return {path,sha256:crypto.createHash('sha256').update(out).digest('hex')};};
const analytic=scenarios.map(c=>({id:c.id,...analytical(pools,c,reserve,brain)}));
const demo=demographicBounds(),ref=analytic[0];
const paired=[.5,1,2].map(m=>({rate_multiplier:m,conditional_frequency:brain*m,perfect_co_product_bound:pairedBound(brain*m,brain*m,ref.flesh),actual_credited:pairedBound(0,brain*m,ref.flesh)}));
const results=[];
for(const c of scenarios){const {ledger,summary}=runOwner(pools,c,reserve,brain,census,sources);const r=emit(rec+'v120e_ledger_'+c.id+'.json.gz',ledger,true);results.push({...summary,ledger:r.path,sha256:r.sha256});console.log(c.id,JSON.stringify({crop:summary.totals['human|RES:crop_dry'],meat:summary.totals['human|RES:managed_animal_edible'],water:summary.totals['human|RES:potable_water'],labour:summary.totals['human|RES:ag_worker_day'],pass:false}));}
const manifest={version:'V120e',scope:'M3 Prompt 13C; owner region conditional agriculture and demographic audit; no new certified eligible resource events or owner decisions',parent,inputs:inputs.map(path=>({path,sha256:sha(path)})),sources,owner:W.owner,exclusive_census_alternative:W.scenarios.find(s=>s.id==='illithid_captives_distinct_untyped'),selected_reference_id:scenarios[0].id,selection_note:'Historical mixed diet .5 juvenile and inherited hand-harvest technology reference; conditional adult worker shares, internal production parcels and water/labour/freight assumptions only. Alternatives not summed.',area_km2:reserve,analytic,demography:demo,seasonal_demographic_bounds:days.map((d,i)=>({quarter:i+1,days:d,stationary_human_entrants_reference:demo.human[1].entrantsAt18*d/365,stationary_adult_exit_required_reference:demo.human[1].adultExitRequiredForStationaryAdultStock*d/365,ordinary_adult_loss_range:demo.human[1].ordinaryAdultLossAt2to5Pct.map(x=>x*d/365),illithid_entrants_reference:2000/115*d/365,grimlock_actual_recruits:null,credit_eligible_events:0})),paired,energy_water_sensitivity:[.35,.5,.75].flatMap(j=>[3650,4562.5].map(e=>{const eq=2e6+14.4e6*j;return {juvenile_factor:j,adult_energy_MJ_year:e,adult_equivalent:eq,crop_kg:eq*e*.8/14,other_wet_kg:eq*e*.2/6,ideal_harvest_workers:eq*e*.8/14/630*24/25,drinking_litre:eq*3*365,basic_domestic_20L_head_day_total:16400000*20*365};})),minimum_compatible_flesh_events_at_40kg:ref.flesh/40,certified_eligible_events:0,actual_paired_certificate:pairedCertificates([],brain,ref.flesh),tadpoles:null,scenarios:results,conditional_passes:0,global_census_changed:false,area_credit_authorized:false,resource_credit_authorized:false,stop_before_13D:true};
emit(rec+'v120e_owner_economy.json',manifest);
