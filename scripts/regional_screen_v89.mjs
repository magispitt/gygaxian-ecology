// Run node scripts/regional_screen_v89.mjs from repo root.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {assertIntervalParity} from './assert_interval_parity.mjs';
import {engine} from './population_core_v64_frozen.mjs';
import {integrated} from './integrated_core_v86_frozen.mjs';
function poissonCDF(k,lambda){
 if(!Number.isSafeInteger(k)||k<0||k>1000||typeof lambda!=="number"||!Number.isFinite(lambda)||lambda<0)throw Error("unsupported Poisson input");
 if(lambda===0)return 1;
 let logTerm=-lambda,max=logTerm,sum=1;for(let i=1;i<=k;i++){logTerm+=Math.log(lambda)-Math.log(i);if(logTerm>max){sum=sum*Math.exp(max-logTerm)+1;max=logTerm;}else sum+=Math.exp(logTerm-max);}
 return Math.min(1,Math.exp(max+Math.log(sum)));
}
function poissonInterval(k,exposure,confidence=.95){
 if(!Number.isSafeInteger(k)||k<0||k>1000||typeof exposure!=="number"||!Number.isFinite(exposure)||exposure<=0||!Number.isFinite(confidence)||confidence<=0||confidence>=1)throw Error("unsupported interval input");
 const alpha=(1-confidence)/2;
 if(alpha===0||1-alpha===1)throw Error("confidence exceeds numerical resolution");
 function invert(j,target){let lo=0,hi=Math.max(1,j+1);while(poissonCDF(j,hi)>target){hi*=2;if(!Number.isFinite(hi))throw Error("bracket overflow");}for(let i=0;i<100;i++){let mid=(lo+hi)/2;if(poissonCDF(j,mid)>target)lo=mid;else hi=mid;}return (lo+hi)/2;}
 const lower=k===0?0:invert(k-1,1-alpha),upper=invert(k,alpha);
 const bounds=[lower/exposure,upper/exposure];if(!bounds.every(Number.isFinite))throw Error("interval overflow");
 return {scope:"synthetic_only",method:"equal-tailed exact Poisson count interval (Garwood)",confidence,count:k,effective_effort_sqmi:exposure,group_density_mle:k/exposure,group_density_interval:bounds,assumes_known_exposure:true,includes_detection_uncertainty:false,placement:"not_authorized"};
}
function regional(graph,input,poissonInterval){
 const ok=(v,m)=>{if(!v)throw Error(m)},nn=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0,nat=x=>Number.isSafeInteger(x)&&x>=0,prob=x=>nn(x)&&x<=1;
 const e=graph.edges.find(e=>e.edge_id==="RES-015");ok(input.scope==="conditional_regional_scenario"&&input.profile_id==="S0416"&&e?.profile_id===input.profile_id&&e.quantity.value===10&&e.quantity.unit==="mass of fruit per body mass per day"&&e.rate_authorized===false,"source binding");
 ok(nn(input.region_area_sqmi)&&input.region_area_sqmi>0&&Array.isArray(input.patches)&&input.patches.length&&input.patches.length<=100,"region");
 const seen=new Set();let area=0,suitable=0,unknown=0,fruit=0;const patches=[];
 for(const p of input.patches){ok(typeof p.id==="string"&&p.id&&!seen.has(p.id)&&nn(p.area_sqmi)&&p.area_sqmi>0&&[true,false,null].includes(p.habitat_match),"patch");seen.add(p.id);area+=p.area_sqmi;
 if(p.habitat_match===null){unknown+=p.area_sqmi;ok(p.gross_kg_per_sqmi_day===null&&p.accessible_fraction===null,"unknown patch must not imply food");}
 else if(p.habitat_match===true){ok(nn(p.gross_kg_per_sqmi_day)&&prob(p.accessible_fraction),"productivity");suitable+=p.area_sqmi;fruit+=p.area_sqmi*p.gross_kg_per_sqmi_day*p.accessible_fraction;}
 else ok(p.gross_kg_per_sqmi_day===null&&p.accessible_fraction===null,"outside habitat excluded");
 patches.push(p.id);}
 ok(Math.abs(area-input.region_area_sqmi)<1e-9&&nn(fruit),"area or production");
 ok(nn(input.assumed_body_mass_kg)&&input.assumed_body_mass_kg>0&&nn(input.other_kg_day)&&nn(input.protected_kg_day)&&input.other_kg_day+input.protected_kg_day<=fruit,"food assumptions");
 const d=input.demography;ok(d&&nat(d.individuals_per_group)&&d.individuals_per_group>0&&nat(d.minimum_groups)&&Array.isArray(d.per_group_partitions)&&d.per_group_partitions.length>0,"group assumptions");
 const parts=new Set();let groupTotal=0;for(const p of d.per_group_partitions){ok(typeof p.id==="string"&&p.id&&!parts.has(p.id)&&nat(p.count),"partition");parts.add(p.id);groupTotal+=p.count;}ok(groupTotal===d.individuals_per_group,"partition sum");
 ok(d.recruitment_model==="not_calibrated"&&d.mortality_model==="not_calibrated","no unverified demography");
 const per=10*input.assumed_body_mass_kg,net=fruit-input.other_kg_day-input.protected_kg_day,foodIndividuals=Math.floor(net/per),foodGroups=Math.floor(foodIndividuals/d.individuals_per_group);ok(nat(foodGroups),"food overflow");
 const s=input.survey;ok(s&&s.assumption==="independent_poisson_homogeneous_within_suitable_area"&&s.area_basis==="known_suitable_area"&&Array.isArray(s.observations)&&s.observations.length>0&&s.observations.length<=100,"survey scope");
 let k=0,lo=0,hi=0;const si=new Set();
 for(const q of s.observations){ok(typeof q.id==="string"&&q.id&&!si.has(q.id)&&nat(q.events)&&nn(q.effort_sqmi)&&Array.isArray(q.availability)&&q.availability.length===2&&q.availability.every(prob)&&q.availability[0]<=q.availability[1]&&Array.isArray(q.detection)&&q.detection.length===2&&q.detection.every(prob)&&q.detection[0]<=q.detection[1],"survey");si.add(q.id);const a=q.effort_sqmi*q.availability[0]*q.detection[0],b=q.effort_sqmi*q.availability[1]*q.detection[1];ok(b>0||q.events===0,"events with zero exposure");k+=q.events;lo+=a;hi+=b;}
 ok(nat(k)&&k<=1000&&nn(lo)&&nn(hi)&&hi>0&&suitable>0,"exposure/habitat");
 const densityLo=poissonInterval(k,hi,s.confidence).group_density_interval[0],densityHi=lo===0?null:poissonInterval(k,lo,s.confidence).group_density_interval[1];
 const surveyMin=Math.ceil(densityLo*suitable-1e-10),surveyMax=densityHi===null?null:Math.floor(densityHi*suitable+1e-10),jointMin=Math.max(d.minimum_groups,surveyMin),jointMax=Math.min(foodGroups,surveyMax===null?foodGroups:surveyMax);ok(nat(surveyMin)&&(surveyMax===null||nat(surveyMax)),"survey overflow");
 const status=unknown>0?"partial_habitat_undetermined":jointMin>jointMax?"conditional_constraints_conflict":"conditional_overlap";
 return {scope:input.scope,source_edge:e.edge_id,known_suitable_sqmi:suitable,unknown_habitat_sqmi:unknown,gross_accessible_fruit_kg_day:fruit,net_fruit_kg_day:net,reference_intake_kg_day:per,food_only_individual_ceiling:foodIndividuals,food_only_complete_group_ceiling:foodGroups,survey:{events:k,effective_effort_bounds:[lo,hi],conditional_density_interval_envelope:[densityLo,densityHi],integer_group_screen:[surveyMin,surveyMax],confidence:s.confidence},demographic_minimum_groups:d.minimum_groups,status,joint_known_habitat_groups:unknown>0||jointMin>jointMax?null:[jointMin,jointMax],joint_known_habitat_individuals:unknown>0||jointMin>jointMax?null:[jointMin*d.individuals_per_group,jointMax*d.individuals_per_group],assumptions:["Patch areas are supplied disjoint and exhaustive; habitat labels are scenario inputs, not an automated eligibility decision.","Typical approximate intake treated as fixed reference. Recurring fruit available after other demand and protection. No stock subsidy.","Resident groups assumed fixed size with stipulated sex/age composition and minimum count; not derived from Number Appearing. No natal or survival rates.","Survey envelope is union of conditional Poisson intervals across assumed exposure bounds, not joint confidence interval; overlap is a screening result, not posterior or calibrated estimate."],placement:"not_authorized",biological_carrying_capacity:null};
}
function choose(config,ledger,s,input){
 const ok=(v,m)=>{if(!v)throw Error(m)},nat=x=>Number.isSafeInteger(x)&&x>=0;
 ok(config.scope==="synthetic"&&input.scope==="synthetic"&&["preserve_commitments","maximize_closing_population"].includes(input.objective)&&Array.isArray(input.candidates)&&input.candidates.length>0&&input.candidates.length<=1000&&nat(input.max_attempts)&&input.max_attempts>0&&Array.isArray(input.cancellable_ids),"scope");
 const allowed=new Set(input.cancellable_ids),pending=new Set(s.population.pending.map(j=>j.id)),ids=new Set(),rules=new Map(config.population.rules.map(r=>[r.id,r]));ok(allowed.size===input.cancellable_ids.length&&[...allowed].every(id=>pending.has(id)),"cancellation authority");
 // Validate every declared candidate before bounded search. Core still performs actual transaction checks.
 for(const c of input.candidates){ok(typeof c.id==="string"&&c.id&&!ids.has(c.id)&&Array.isArray(c.boundary)&&Array.isArray(c.events)&&Array.isArray(c.cancel_ids)&&new Set(c.cancel_ids).size===c.cancel_ids.length&&c.cancel_ids.every(x=>allowed.has(x)),"candidate/cancel");ids.add(c.id);const jobs=new Set();for(const j of [...c.boundary,...c.events]){ok(rules.has(j.rule)&&j.authority===rules.get(j.rule).authority&&nat(j.count)&&j.count>0&&typeof j.id==="string"&&!jobs.has(j.id)&&!s.population.used.includes(j.id),"job");jobs.add(j.id);}}
 const evaluated=[];let best=null,unknown=false;
 for(const c of input.candidates.slice(0,input.max_attempts)){
  const cmd={kind:"period",expected_revision:s.revision,boundary:c.boundary,events:c.events,cancel_ids:c.cancel_ids,renewal:input.renewal};let o;
  try{o=ledger.command(s,cmd);}catch(err){const m=String(err.message);if(m==="occupancy mismatch"||m.startsWith("unavailable stock ")){evaluated.push({id:c.id,status:"population_constraint_rejected",reason:m});continue;}throw err;}
  if(!o.state){if(o.status==="undetermined")unknown=true;else ok(o.status==="infeasible","ledger status");evaluated.push({id:c.id,status:o.status});continue;}
  const n=Object.values(o.state.population.counts).reduce((a,b)=>a+b,0),score=input.objective==="preserve_commitments"?[-c.cancel_ids.length,n]:[n,-c.cancel_ids.length];ok(nat(n),"population sum");evaluated.push({id:c.id,status:"feasible",score});if(!best||score[0]>best.score[0]||score[0]===best.score[0]&&score[1]>best.score[1])best={id:c.id,score,command:cmd,state:o.state};
 }
 const truncated=evaluated.length<input.candidates.length;return {status:best?"selected":truncated?"undetermined_search_limit":unknown?"undetermined_resource":"no_feasible_declared_action",objective:input.objective,evaluated,search_truncated:truncated,unknown_candidates:unknown,optimal_within_declared_candidates:!!best&&!truncated&&!unknown,selected:best,capacity_proof:false};
}
function tests(graph,variants,old,ocConfig,ocCounts,ocStocks,ocInput,cancelInput,engine,integrated,poissonInterval){
 const t=[],a=(v,n)=>{if(!v)throw Error(n);t.push(n)},bad=(fn,n)=>{let b=false;try{fn()}catch{b=true}a(b,n)},rs=variants.map(x=>regional(graph,x.input,poissonInterval)),r=rs[0];
 a(r.known_suitable_sqmi===40&&r.net_fruit_kg_day===160,"area and food");a(r.food_only_complete_group_ceiling===4&&r.joint_known_habitat_individuals.join(",")==="8,16","joint scenario overlap");a(rs[1].food_only_complete_group_ceiling===8&&rs[2].food_only_complete_group_ceiling===2,"mass sensitivity");a(rs[3].status==="conditional_constraints_conflict"&&rs[3].joint_known_habitat_groups===null,"conflict not averaged");a(rs[4].survey.integer_group_screen[1]===null,"unbounded detection interval");a(rs[5].status==="partial_habitat_undetermined"&&rs[5].joint_known_habitat_groups===null,"unknown habitat");
 bad(()=>regional(graph,{...variants[0].input,region_area_sqmi:90},poissonInterval),"area mismatch");bad(()=>regional(graph,{...variants[0].input,demography:{...variants[0].input.demography,individuals_per_group:5}},poissonInterval),"group partition mismatch");
 const l=integrated(ocConfig,engine),s=l.initial(ocCounts,ocStocks),o=choose(ocConfig,l,s,ocInput);a(o.evaluated[0].status==="population_constraint_rejected"&&o.selected.id==="joint","occupancy actual core");a(o.selected.state.population.counts.host===1&&o.selected.state.population.counts.occupant===1,"joint death conservation");a(JSON.stringify(l.replay(ocCounts,ocStocks,o.selected.state.journal))===JSON.stringify(o.selected.state),"occupancy replay");
 a(choose(ocConfig,l,s,{...ocInput,max_attempts:1}).status==="undetermined_search_limit","truncation");
 const p=integrated(old.config,engine),held=p.command(p.initial(old.counts,old.stocks),old.commands[0]).state,c=choose(old.config,p,held,cancelInput);a(c.selected.id==="keep"&&c.evaluated[2].status==="population_constraint_rejected","preserve commitment and reject overlapping claims");a(c.selected.state.population.pending.length===0&&c.selected.state.population.counts.preyYoung===4,"due completion");
 const x=choose(old.config,p,held,{...cancelInput,candidates:[cancelInput.candidates[1]]});a(x.selected.state.journal.at(-1).held_after.plants===0&&x.selected.state.journal.at(-1).accounting.due_ids.length===0,"cancel release then immediate birth");bad(()=>choose(old.config,p,held,{...cancelInput,cancellable_ids:[]}),"unauthorized cancel");a(JSON.stringify(p.replay(old.counts,old.stocks,x.selected.state.journal))===JSON.stringify(x.selected.state),"cancellation replay");return t;
}
const d='research/reconciliation/',json=p=>JSON.parse(fs.readFileSync(d+p,'utf8')),g=json('resource_graph_v88.json').graph,b=json('regional_screen_fixture_v89.json'),c=json('constrained_policy_fixture_v89.json'),old=json('integrated_fixture_v86.json');const l=integrated(c.occupancy.config,engine),o=integrated(old.config,engine),held=o.command(o.initial(old.counts,old.stocks),old.commands[0]).state;const regionalResults=b.variants.map(x=>({id:x.id,result:regional(g,x.input,poissonInterval)}));
assert.equal(regionalResults.length,b.results.length);
for(const [i,actual] of regionalResults.entries()){
 const expected=b.results[i];
 assertIntervalParity(actual.result.survey,expected.result.survey,'conditional_density_interval_envelope');
 assert.deepEqual({...actual,result:{...actual.result,survey:expected.result.survey}},expected);
}
if(JSON.stringify(choose(c.occupancy.config,l,l.initial(c.occupancy.counts,c.occupancy.stocks),c.occupancy.input))!==JSON.stringify(c.occupancy.expected)||JSON.stringify(choose(old.config,o,held,c.cancellation.input))!==JSON.stringify(c.cancellation.expected))throw Error('parity');console.log(tests(g,b.variants,old,c.occupancy.config,c.occupancy.counts,c.occupancy.stocks,c.occupancy.input,c.cancellation.input,engine,integrated,poissonInterval));
