// Run node scripts/resilience_v88.mjs from repo root.
import fs from 'node:fs';
import {engine} from './population_core_v64_frozen.mjs';
import {integrated} from './integrated_core_v86_frozen.mjs';
function select(config,ledger,s,spec,renewal){
 const ok=(x,m)=>{if(!x)throw Error(m)},nat=x=>Number.isSafeInteger(x)&&x>=0,copy=x=>JSON.parse(JSON.stringify(x));
 ok(config.scope==="synthetic"&&spec.scope==="synthetic"&&(!config.population.occupancy||config.population.occupancy.length===0)&&Array.isArray(spec.axes)&&spec.axes.length<=24&&nat(spec.max_attempts)&&spec.max_attempts>0&&spec.max_attempts<=100000,"policy scope");
 const rules=new Map(config.population.rules.map(r=>[r.id,r])),bindings=new Map(config.bindings.map(b=>[b.rule,b])),axes=new Set();
 function claims(j){const r=rules.get(j.rule),m=new Map();ok(r&&nat(j.count),"claim");for(const l of r.legs)if(l.from)m.set(l.from,(m.get(l.from)||0)+l.factor*j.count);for(const q of r.reserve||[])m.set(q.stock,(m.get(q.stock)||0)+q.factor*j.count);ok([...m.values()].every(nat),"claim overflow");return m;}
 for(const a of spec.axes){ok(rules.has(a.rule)&&!axes.has(a.rule)&&["boundary","immediate"].includes(a.phase)&&nat(a.min)&&nat(a.max)&&a.min<=a.max&&a.max<=20&&["asc","desc"].includes(a.order),"axis");axes.add(a.rule);if(a.phase==="boundary"){const r=rules.get(a.rule),b=bindings.get(a.rule);ok(r.legs.every(l=>l.kind==="destroy"&&l.cause==="death")&&!(r.reserve||[]).length&&b.harvest===null&&b.costs.length===0,"invalid boundary rule");}}
 const seenPending=new Map();for(const j of s.population.pending)for(const [k,n] of claims(j))seenPending.set(k,(seenPending.get(k)||0)+n);
 const counts=s.population.counts,free=Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,n-(seenPending.get(k)||0)]));ok(Object.values(free).every(nat),"pending claims");
 let visited=0,submitted=0,unknown=false,truncated=false,chosen=null;
 function visit(i,remaining,boundary,events){
  if(chosen||truncated)return;
  if(visited>=spec.max_attempts){truncated=true;return;}visited++;
  if(i===spec.axes.length){
   const cmd={kind:"period",expected_revision:s.revision,boundary,events,renewal};submitted++;const o=ledger.command(s,cmd);
   if(o.state)chosen={command:cmd,state:o.state};else if(o.status==="undetermined")unknown=true;else ok(o.status==="infeasible","unexpected ledger result");return;
  }
  const a=spec.axes[i],r=rules.get(a.rule),values=Array.from({length:a.max-a.min+1},(_,j)=>a.order==="asc"?a.min+j:a.max-j);
  for(const n of values){if(chosen||truncated)break;const j={rule:a.rule,count:n,id:`auto${s.revision}:${a.rule}`,authority:r.authority};if(!n){visit(i+1,remaining,boundary,events);continue;}const m=claims(j);if([...m].some(([k,v])=>v>remaining[k]))continue;const next=copy(remaining);for(const [k,v] of m)next[k]-=v;visit(i+1,next,a.phase==="boundary"?[...boundary,j]:boundary,a.phase==="immediate"?[...events,j]:events);}
 }
 visit(0,free,[],[]);
 return {status:chosen?"selected":truncated?"undetermined_search_limit":unknown?"undetermined_resource":"no_feasible_declared_action",visited,submitted,search_truncated:truncated,prior_unknown:unknown,command:chosen?.command||null,state:chosen?.state||null};
}
function signature(s,phase){
 const sort=x=>Object.entries(x).sort(([a],[b])=>a.localeCompare(b));
 return JSON.stringify({phase,counts:sort(s.population.counts),resources:sort(s.resources),pending:s.population.pending.map(j=>[j.rule,j.count,j.due-s.population.tick]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))});
}
function viability(s,criteria){
 return criteria.map(c=>({identity:c.identity,met:c.minimums.every(m=>Number.isSafeInteger(s.population.counts[m.stock])&&s.population.counts[m.stock]>=m.count),minimums:c.minimums.map(m=>({...m,actual:s.population.counts[m.stock]}))}));
}
function simulate(config,spec,counts,stocks,renewals,criteria,horizon,engine,integrated){
 if(!Number.isSafeInteger(horizon)||horizon<1||horizon>1000||!renewals.length)throw Error("horizon");
 const ledger=integrated(config,engine);let s=ledger.initial(counts,stocks);const seen=new Map(),rows=[{tick:0,counts:s.population.counts,resources:s.resources,viability:viability(s,criteria)}];let cycle=null,status="horizon_reached";
 for(let i=0;i<=horizon;i++){const sig=signature(s,i%renewals.length);if(seen.has(sig)){cycle={start:seen.get(sig),length:i-seen.get(sig),criteria_met_throughout:rows.slice(seen.get(sig),i).every(r=>r.viability.every(v=>v.met))};status="policy_cycle";break;}seen.set(sig,i);if(i===horizon)break;const o=select(config,ledger,s,spec,renewals[i%renewals.length]);if(!o.state){status=o.status;break;}s=o.state;rows.push({tick:i+1,counts:s.population.counts,resources:s.resources,viability:viability(s,criteria),visited:o.visited,submitted:o.submitted,command:o.command});}
 return {status,cycle,rows,state:s,capacity_proof:false,placement:"not_authorized"};
}
function extend(prev,add){const keys=new Set(prev.edges.map(e=>[e.profile_id,e.resource,e.phase,e.flow].join("|"))),edges=prev.edges.slice();for(const e of add){const k=[e.profile_id,e.resource,e.phase,e.flow].join("|"),related=prev.edges.find(x=>x.profile_id===e.profile_id&&x.printed_page===e.printed_page);if(keys.has(k)||!related||e.rate_authorized!==false||e.source_sha256!==related.source_sha256||e.pdf_page_1_indexed!==e.printed_page+3||e.authority!=="evidence_only_not_executable")throw Error("evidence scope");keys.add(k);edges.push({...e,subject:related.subject,edge_id:"RES-"+String(edges.length+1).padStart(3,"0")});}return {...prev,edges,profile_count:new Set(edges.map(e=>e.profile_id)).size,quantified_edges:edges.filter(e=>e.quantity!==null).length};}
function pilots(graph,input){
 const ok=(v,m)=>{if(!v)throw Error(m)},nat=x=>Number.isSafeInteger(x)&&x>=0,finite=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0,edge=id=>graph.edges.find(e=>e.edge_id===id);
 ok(input.scope==="conditional_arithmetic_not_placement"&&Array.isArray(input.cases)&&input.cases.length<=100,"scope");const ids=new Set();
 const defs={winged:{id:"RES-015",sourceUnit:"mass of fruit per body mass per day",unit:"kg_fruit/day"},wyvern:{id:"RES-078",sourceUnit:"man-sized to large prey equivalent/day",unit:"prey_equivalent/day"},crimson:{id:"RES-075",sourceUnit:"victim/week",unit:"victim/week"}};
 return {scope:input.scope,rows:input.cases.map(c=>{
 const d=defs[c.kind],e=d&&edge(d.id);ok(d&&e?.quantity?.unit===d.sourceUnit&&e.rate_authorized===false&&typeof c.id==="string"&&c.id&&!ids.has(c.id)&&nat(c.population)&&c.unit===d.unit&&finite(c.supply)&&finite(c.other_demand)&&finite(c.protected_supply)&&c.other_demand+c.protected_supply<=c.supply,"case/unit");ids.add(c.id);
 let per=e.quantity.value;
 if(c.kind==="winged"){ok(finite(c.assumed_body_mass_kg)&&c.assumed_body_mass_kg>0,"body mass required");per*=c.assumed_body_mass_kg;}else ok(c.assumed_body_mass_kg===null,"no prey mass conversion");
 const available=c.supply-c.other_demand-c.protected_supply,demand=per*c.population;ok(Number.isFinite(demand)&&Number.isFinite(per)&&per>0,"overflow");const cap=Math.floor(available/per);ok(nat(cap),"capacity overflow");
 return {id:c.id,source_edge:d.id,unit:d.unit,per_individual_reference:per,demand,available,net:available-demand,typical_reference_budget_met:available>=demand,conditional_resource_only_integer_ceiling:cap,approximate:c.kind!=="crimson"||true,interpretation:"Arithmetic ceiling under stipulated fixed typical consumption and accessible renewable supply, not biological carrying capacity or survival threshold."};
 }),assumptions:["Supply is assumed accessible every stated period, after other demand and protected supply; no opening stock subsidy.","All individuals are scoped to the published typical rate (adult wyverns); body mass for winged serpents is assumed, not observed.","Victim counts and prey-equivalent units never converted to biomass or each other. No feeding distribution, recruitment, territory, or detection model."],placement:"not_authorized",regional_density:null};
}
function perturb(f,scenario,engine,integrated,select,signature,viability){
 const l=integrated(f.config,engine);let s=l.initial(f.counts,f.stocks),rows=[{tick:0,counts:s.population.counts,resources:s.resources,viability:viability(s,f.criteria)}],seen=new Map(),cycle=null,status="horizon_reached",recovered=null;const baseline=signature(s,0),spec=scenario.spec||f.spec;
 for(let i=0;i<=scenario.horizon;i++){
  // No cycle claim while one-off forcing is still scheduled.
  if(i>=scenario.pulse.length){const phase=(i-scenario.pulse.length)%scenario.periodic.length,sig=signature(s,phase);if(signature(s,0)===baseline&&recovered===null&&scenario.pulse.length>0)recovered=i;if(seen.has(sig)){cycle={start:seen.get(sig),length:i-seen.get(sig),criteria_met:rows.slice(seen.get(sig),i).every(r=>r.viability.every(v=>v.met))};status="policy_cycle";break;}seen.set(sig,i);}
  if(i===scenario.horizon)break;
  const renewal=i<scenario.pulse.length?scenario.pulse[i]:scenario.periodic[(i-scenario.pulse.length)%scenario.periodic.length];
  const o=select(f.config,l,s,spec,renewal);if(!o.state){status=o.status;break;}s=o.state;rows.push({tick:i+1,counts:s.population.counts,resources:s.resources,viability:viability(s,f.criteria),command:o.command,visited:o.visited});
 }
 return {id:scenario.id,status,cycle,recovered_baseline_tick:recovered,criteria_met_at_all_committed_states:rows.every(r=>r.viability.every(v=>v.met)),rows,final:s,capacity_proof:false};
}
function ageFixture(engine,integrated){
 const stocks=[0,1,2].map(i=>({id:"age"+i,identity:"synthetic",region:"r",stage:i===0?"juvenile":"adult",sex:"unknown",ageBand:"year"+i,state:"ordinary"}));
 const rules=[{id:"age01",legs:[{kind:"transfer",from:"age0",to:"age1",factor:1}],reserve:[]},{id:"age12",legs:[{kind:"transfer",from:"age1",to:"age2",factor:1}],reserve:[]},{id:"expire",legs:[{kind:"destroy",from:"age2",cause:"death",factor:1}],reserve:[]}].map(r=>({...r,authority:"SYNTHETIC:"+r.id}));
 const cfg={scope:"synthetic",region:"r",period:"year",population:{scope:"synthetic",stocks,rules},resources:[{id:"food",unit:"kg",capacity:20,reserve:0}],maintenance:stocks.map(s=>({stock:s.id,assumption:"synthetic",demands:[{resource:"food",unit:"kg",amount:1}]})),bindings:rules.map(r=>({rule:r.id,assumption:"synthetic",costs:[],harvest:null}))};
 const l=integrated(cfg,engine),opening={age0:2,age1:1,age2:1},resource={food:20};let s=l.initial(opening,resource);const rows=[{tick:0,counts:s.population.counts}];for(let i=0;i<3;i++){const p=s.population.counts,ev=(rule,count)=>({rule,count,id:`age${i}:${rule}`,authority:"SYNTHETIC:"+rule}),cmd={kind:"period",expected_revision:s.revision,boundary:p.age2?[ev("expire",p.age2)]:[],events:[...(p.age0?[ev("age01",p.age0)]:[]),...(p.age1?[ev("age12",p.age1)]:[])],renewal:[]};const o=l.command(s,cmd);if(!o.state)throw Error("age fixture");s=o.state;rows.push({tick:i+1,counts:s.population.counts,food:s.resources.food});}
 return {rows,final:s,replay_verified:JSON.stringify(l.replay(opening,resource,s.journal))===JSON.stringify(s),scope:"synthetic fixed age bins; no recruitment"};
}
function tests(f,scenarios,graph,pi,engine,integrated,select,signature,viability){
 const a=[],check=(v,n)=>{if(!v)throw Error(n);a.push(n)},bad=(fn,n)=>{let b=false;try{fn()}catch{b=true}check(b,n)};
 const res=scenarios.map(s=>perturb(f,s,engine,integrated,select,signature,viability)),p=pilots(graph,pi),age=ageFixture(engine,integrated);
 check(res[0].cycle?.length===1&&res[0].criteria_met_at_all_committed_states,"baseline repeats");
 check(res[1].rows.length>1&&res[1].rows[1].command.events.every(e=>e.rule!=="birthHerb"),"shortage suppresses prey recruitment");
 check(res[1].recovered_baseline_tick!==0,"no recovery before disturbance");
 check(res[2].cycle===null||res[2].cycle.length%2===0,"seasonal phase preserved");
 check(res[3].status==="no_feasible_declared_action"&&res[3].rows.length===1,"no renewal blocked");
 check(res[4].criteria_met_at_all_committed_states===false,"restricted predator recruitment loses criteria");
 for(const x of res)check(JSON.stringify(integrated(f.config,engine).replay(f.counts,f.stocks,x.final.journal))===JSON.stringify(x.final),"replay "+x.id);
 check(age.rows[1].counts.age1===2&&age.rows[1].counts.age2===1,"opening cohort advances once");
 check(Object.values(age.rows[3].counts).every(n=>n===0)&&age.replay_verified,"finite lifespan and replay");
 check(p.rows[0].conditional_resource_only_integer_ceiling===16&&p.rows[1].conditional_resource_only_integer_ceiling===4,"mass sensitivity");
 check(p.rows[2].conditional_resource_only_integer_ceiling===6&&p.rows[3].conditional_resource_only_integer_ceiling===4,"distinct counted units");
 bad(()=>pilots(graph,{...pi,cases:[{...pi.cases[0],assumed_body_mass_kg:null}]}),"missing mass");
 bad(()=>pilots(graph,{...pi,cases:[{...pi.cases[2],unit:"kg_fruit/day"}]}),"no unit substitution");
 bad(()=>pilots(graph,{...pi,scope:"catalogue"}),"no placement");
 check(graph.edges.length===88&&graph.quantified_edges===22,"evidence coverage");
 return a;
}
const d='research/reconciliation/',json=p=>JSON.parse(fs.readFileSync(d+p,'utf8')),f=json('general_policy_fixture_v87.json').input,b=json('resilience_fixture_v88.json'),g=json('resource_graph_v88.json'),p=json('consumption_pilots_v88.json');if(JSON.stringify(extend(json('resource_graph_v87.json').graph,g.additions))!==JSON.stringify(g.graph)||JSON.stringify(b.scenarios.map(s=>perturb(f,s,engine,integrated,select,signature,viability)))!==JSON.stringify(b.results)||JSON.stringify(ageFixture(engine,integrated))!==JSON.stringify(b.age)||JSON.stringify(pilots(g.graph,p.input))!==JSON.stringify(p.expected))throw Error('parity');console.log(tests(f,b.scenarios,g.graph,p.input,engine,integrated,select,signature,viability));
