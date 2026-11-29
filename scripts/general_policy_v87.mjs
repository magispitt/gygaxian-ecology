// V87 policy search and conditional source arithmetic. Run node scripts/general_policy_v87.mjs.
import fs from 'node:fs';
import {engine} from './population_core_v64_frozen.mjs';
import {integrated} from './integrated_core_v86_frozen.mjs';
function extend(prior,diet,add){
 const ix=new Map(diet.rows.map(r=>[r.id,r])),edges=prior.edges.slice(),keys=new Set(edges.map(e=>[e.profile_id,e.resource,e.phase,e.flow].join("|")));
 for(const e of add){const p=ix.get(e.profile_id),k=[e.profile_id,e.resource,e.phase,e.flow].join("|");if(!p||+p.page!==e.printed_page||e.pdf_page_1_indexed!==e.printed_page+3||keys.has(k)||e.rate_authorized!==false||e.authority!=="evidence_only_not_executable")throw Error("edge "+k);keys.add(k);edges.push({...e,subject:p.name,edge_id:"RES-"+String(edges.length+1).padStart(3,"0")});}
 return {...prior,edges,profile_count:new Set(edges.map(e=>e.profile_id)).size,quantified_edges:edges.filter(e=>e.quantity!==null).length,qualifications:[{target:"RES-030",addition:"RES-083",note:"Depletion implies immediate death, not merely planar displacement; historical note retained."}]};
}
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
function pilot(graph,input){
 const ok=(v,m)=>{if(!v)throw Error(m)},nat=x=>Number.isSafeInteger(x)&&x>=0,edge=id=>graph.edges.find(e=>e.edge_id===id);
 ok(input.scope==="conditional_arithmetic_not_placement"&&edge("RES-030")?.quantity?.unit==="PSP/hour"&&edge("RES-030").quantity.value===3&&edge("RES-082")?.quantity?.bounds?.join(",")==="101,200"&&edge("RES-083")?.phase==="deprivation","source bindings");
 ok(nat(input.horizon_hours)&&input.horizon_hours>0&&input.horizon_hours<=10000&&Array.isArray(input.individuals)&&input.individuals.length>0&&input.individuals.length<=100,"pilot scope");
 const ids=new Set(),rows=input.individuals.map(x=>{
 ok(typeof x.id==="string"&&x.id&&!ids.has(x.id)&&nat(x.capacity)&&x.capacity>=101&&x.capacity<=200&&nat(x.initial)&&x.initial<=x.capacity&&Array.isArray(x.pulses),"reserve");ids.add(x.id);
 let reserve=x.initial,last=0,death=reserve===0?0:null;const events=[];let priorHour=-1;
 for(const p of x.pulses){ok(nat(p.hour)&&p.hour>priorHour&&p.hour<=input.horizon_hours&&nat(p.amount),"pulse");priorHour=p.hour;}
 for(const p of [...x.pulses,{hour:input.horizon_hours,amount:0,terminal:true}]){
  if(death!==null)break;const demand=3*(p.hour-last);if(reserve<=demand){death=last+reserve/3;reserve=0;break;}reserve-=demand;const before=reserve;reserve=Math.min(x.capacity,reserve+p.amount);events.push({hour:p.hour,before,credited:reserve-before,spill:p.amount-(reserve-before),after:reserve});last=p.hour;
 }
 return {id:x.id,death_hour:death,alive_at_horizon:death===null,closing_reserve:reserve,events};});
 return {scope:"conditional_arithmetic_not_placement",source_rate_psp_per_hour:3,source_edges:["RES-030","RES-082","RES-083"],assumptions:["Listed PSP total interpreted as capacity; initial reserve independently supplied.","Exogenous replenishment pulses are assumed available and assigned to individuals; no prey or feeding success model.","Continuous depletion between instantaneous pulses; death at zero occurs before a simultaneous pulse.","No other expenditure, recovery, or resurrection."],rows,regional_density:null,placement:"not_authorized"};
}
function tests(f,old,graph,pi,engine,integrated){
 const t=[],a=(v,n)=>{if(!v)throw Error(n);t.push(n)},bad=(fn,n)=>{let b=false;try{fn()}catch{b=true}a(b,n)},l=integrated(f.config,engine),s=l.initial(f.counts,f.stocks),o=simulate(f.config,f.spec,f.counts,f.stocks,f.renewals,f.criteria,f.horizon,engine,integrated);
 a(o.status==="policy_cycle"&&o.cycle.start===0&&o.cycle.length===1&&o.cycle.criteria_met_throughout,"balanced joint cycle");
 a(o.rows[1].command.events.some(e=>e.rule==="birthHunter"),"predator recruitment");
 a(o.rows[1].command.events.filter(e=>e.rule.startsWith("grow")).length===4,"both sex maturation");
 a(o.rows[1].command.boundary.length===2,"explicit natural mortality");
 a(JSON.stringify(l.replay(f.counts,f.stocks,o.state.journal))===JSON.stringify(o.state),"real integrated replay");
 a(select(f.config,l,s,{...f.spec,max_attempts:1},f.renewals[0]).status==="undetermined_search_limit","search limit distinct");
 const dead=select(f.config,l,s,{...f.spec,axes:[{rule:"naturalF",phase:"boundary",min:4,max:4,order:"asc"}]},f.renewals[0]);a(dead.status==="no_feasible_declared_action","exhausted declared actions");
 const low=select(f.config,l,s,f.spec,[]);a(low.status==="no_feasible_declared_action","resource shortage cannot silently kill");
 const c=JSON.parse(JSON.stringify(f.config));c.maintenance[0].demands[0].amount=null;const u=integrated(c,engine);a(select(c,u,u.initial(f.counts,f.stocks),f.spec,f.renewals[0]).status==="undetermined_resource","unknown upkeep");
 bad(()=>select(f.config,l,s,{...f.spec,axes:[{rule:"birthHerb",phase:"boundary",min:1,max:1,order:"asc"}]},f.renewals[0]),"boundary birth forbidden");
 const lo=integrated(old.config,engine),os=lo.initial(old.counts,old.stocks),held=lo.command(os,old.commands[0]).state;
 a(signature(os,0)!==signature(held,0),"pending included in cycle");
 const shifted=JSON.parse(JSON.stringify(held));shifted.population.tick+=10;shifted.population.pending[0].due+=10;a(signature(held,0)===signature(shifted,0),"relative due times");
 a(signature(held,0)!==signature(held,1),"renewal phase included");
 const op={scope:"synthetic",max_attempts:100,axes:[{rule:"hunt",phase:"immediate",min:0,max:3,order:"desc"}]};const q=select(old.config,lo,held,op,old.renewal);a(q.state&&q.command.events[0].count===2&&q.state.population.counts.preyYoung===4,"pending claims respected and due settled");
 a(!viability({...s,population:{...s.population,counts:{...s.population.counts,am:0}}},f.criteria)[0].met,"sex loss detected");
 a(o.capacity_proof===false,"no maximum capacity inference");
 const p=pilot(graph,pi);a(p.rows[0].death_hour===101/3&&p.rows[1].death_hour===200/3,"depletion times");
 a(p.rows[2].alive_at_horizon&&!p.rows[3].alive_at_horizon,"replenishment sensitivity");
 const simultaneous={...pi,horizon_hours:50,individuals:[{id:"x",capacity:150,initial:150,pulses:[{hour:50,amount:150}]}]};a(pilot(graph,simultaneous).rows[0].death_hour===50,"no resurrection at zero");
 bad(()=>pilot(graph,{...pi,scope:"catalogue"}),"source execution blocked");
 a(graph.edges.length===83&&graph.quantified_edges===22&&graph.qualifications[0].addition==="RES-083","evidence correction");
 return t;
}
const d='research/reconciliation/',json=p=>JSON.parse(fs.readFileSync(d+p,'utf8')),f=json('general_policy_fixture_v87.json'),g=json('resource_graph_v87.json'),p=json('thought_eater_pilot_v87.json'),old=json('integrated_fixture_v86.json'),prior=json('resource_graph_v86.json').graph,diet=json('diet_inventory_v80.json').inventory,src=fs.readFileSync('scripts/integrated_ledger_v86.mjs','utf8');if(integrated.toString().trim()!==src.slice(src.indexOf('function integrated('),src.indexOf('\nfunction policy(')).trim())throw Error('V86 core parity');if(JSON.stringify(extend(prior,diet,g.additions))!==JSON.stringify(g.graph)||JSON.stringify(simulate(f.input.config,f.input.spec,f.input.counts,f.input.stocks,f.input.renewals,f.input.criteria,f.input.horizon,engine,integrated))!==JSON.stringify(f.expected)||JSON.stringify(pilot(g.graph,p.input))!==JSON.stringify(p.expected))throw Error('parity');console.log(tests(f.input,old,g.graph,p.input,engine,integrated));
