// V84: run node scripts/coupled_foodweb_v84.mjs from repository root.
import fs from 'node:fs';
import {engine} from './population_core_v64_frozen.mjs';
function extend(prior,diet,additions){
 const m=new Map(diet.rows.map(r=>[r.id,r])),edges=prior.edges.slice(),keys=new Set(edges.map(e=>[e.profile_id,e.resource,e.phase,e.flow].join("|")));
 for(const e of additions){const p=m.get(e.profile_id),k=[e.profile_id,e.resource,e.phase,e.flow].join("|");if(!p||+p.page!==e.printed_page||keys.has(k)||e.pdf_page_1_indexed!==e.printed_page+3||e.rate_authorized!==false||e.authority!=="evidence_only_not_executable"||e.quantity!==null||e.source_sha256!=="3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977")throw Error("bad evidence "+k);keys.add(k);edges.push({...e,subject:p.name,edge_id:"RES-"+String(edges.length+1).padStart(3,"0")});}
 return {...prior,edges,profile_count:new Set(edges.map(e=>e.profile_id)).size,quantified_edges:edges.filter(e=>e.quantity!==null).length};
}
function coupled(config,engine){
 const ok=(v,m)=>{if(!v)throw Error(m)},nat=x=>Number.isSafeInteger(x)&&x>=0,pos=x=>nat(x)&&x>0,str=x=>typeof x==="string"&&x.trim()!=="",id=x=>str(x)&&/^[A-Za-z][A-Za-z0-9:_-]*$/.test(x)&&!["constructor","prototype","toString","valueOf","hasOwnProperty","isPrototypeOf","propertyIsEnumerable","toLocaleString"].includes(x),safe=x=>{ok(nat(x),"overflow");return x;},clone=x=>JSON.parse(JSON.stringify(x));
 const cfg=clone(config);ok(cfg.scope==="synthetic"&&cfg.population.scope==="synthetic"&&str(cfg.period),"synthetic only");
 const e=engine(cfg.population),D=new Map(cfg.population.stocks.map(x=>[x.id,x])),R=new Map(cfg.population.rules.map(x=>[x.id,x])),S=new Map(),M=new Map(),B=new Map();
 ok(cfg.population.stocks.every(s=>s.region===cfg.region)&&str(cfg.region),"single-region prototype");
 for(const r of cfg.resources){ok(id(r.id)&&!S.has(r.id)&&str(r.unit)&&nat(r.capacity)&&nat(r.reserve)&&r.reserve<=r.capacity,"resource");S.set(r.id,r);}
 function terms(ts){ok(Array.isArray(ts),"terms");const seen=new Set();for(const t of ts){ok(S.has(t.resource)&&!seen.has(t.resource)&&S.get(t.resource).unit===t.unit&&(t.amount===null||nat(t.amount)),"resource term");seen.add(t.resource);}}
 for(const m of cfg.maintenance){ok(D.has(m.stock)&&!M.has(m.stock)&&str(m.assumption),"maintenance definition");terms(m.demands);M.set(m.stock,m);}
 ok(M.size===D.size,"explicit maintenance required for every partition");
 for(const b of cfg.bindings){ok(R.has(b.rule)&&!B.has(b.rule)&&str(b.assumption),"binding");terms(b.costs);const rule=R.get(b.rule);
  if(b.harvest!==null){const h=b.harvest,prey=D.get(h.prey),hunter=D.get(h.hunter);ok(prey&&hunter&&prey.region===hunter.region&&prey.id!==hunter.id&&S.has(h.resource)&&S.get(h.resource).unit===h.unit&&h.unit==="kg_edible"&&pos(h.edible_kg_per_death)&&str(h.assumption),"harvest scope");
   ok(rule.legs.length===1&&rule.legs[0].kind==="destroy"&&rule.legs[0].cause==="death"&&rule.legs[0].from===h.prey&&rule.reserve?.some(q=>q.stock===h.hunter),"harvest must correspond to actual prey death and hunter reservation");}
  // Birth actions explicitly require a parent reservation; no unbound automatic recruitment.
  if(rule.legs.some(l=>l.kind==="create"&&l.cause==="birth"))ok(rule.reserve?.some(q=>{const p=D.get(q.stock);return rule.legs.some(l=>l.kind==="create"&&l.cause==="birth"&&D.get(l.to).identity===p.identity)&&p.stage==="adult";}),"birth requires same-identity adult reservation");
  B.set(b.rule,b);
 }
 ok(B.size===R.size,"every population rule explicitly resource-bound");
 function initial(counts,resources){ok(Object.keys(resources).length===S.size&&Object.entries(resources).every(([k,v])=>S.has(k)&&nat(v)&&v>=S.get(k).reserve&&v<=S.get(k).capacity),"opening resources");return {scope:"synthetic_only",period:0,population:e.initial(counts),resources:clone(resources),journal:[]};}
 function step(s,c){
  ok(s.scope==="synthetic_only"&&nat(s.period)&&s.period===s.journal.length&&s.population.tick===s.period&&s.population.pending.length===0&&c.expected_period===s.period,"stale/unsupported state");
  ok(Array.isArray(c.events),"events");terms(c.renewal);ok(c.renewal.every(t=>t.amount!==null),"known renewal required");
  const a=new Map();for(const [k,r] of S){ok(nat(s.resources[k])&&s.resources[k]>=r.reserve&&s.resources[k]<=r.capacity,"resource state");a.set(k,{id:k,unit:r.unit,opening:s.resources[k],renewal:0,harvest:0,maintenance:0,event_cost:0,spill:0,closing:null});}
  for(const t of c.renewal)a.get(t.resource).renewal=t.amount;
  let unknown=false;
  for(const [k,m] of M){const n=s.population.counts[k];if(n===0)continue;for(const t of m.demands){if(t.amount===null){unknown=true;continue;}const r=a.get(t.resource);r.maintenance=safe(r.maintenance+safe(n*t.amount));}}
  for(const j of c.events){const b=B.get(j.rule);ok(b&&pos(j.count),"event binding");for(const t of b.costs){if(t.amount===null){unknown=true;continue;}const r=a.get(t.resource);r.event_cost=safe(r.event_cost+safe(j.count*t.amount));}
   if(b.harvest){const h=b.harvest,kills=safe(j.count*R.get(j.rule).legs[0].factor),r=a.get(h.resource);r.harvest=safe(r.harvest+safe(kills*h.edible_kg_per_death));}}
  // V64 runs on a clone. No tentative population result is returned on resource failure.
  let nextPop=c.events.length?e.command(s.population,{kind:"immediate",events:c.events,expected_revision:s.population.revision}):clone(s.population);
  const accounting=c.events.length?nextPop.journal.at(-1).results[0].accounting:{};
  for(const [k,r] of a){const def=S.get(k),gross=safe(safe(r.opening+r.renewal)+r.harvest),avail=Math.min(gross,def.capacity);r.spill=gross-avail;const demand=safe(r.maintenance+r.event_cost);if(demand>avail-def.reserve)return {status:"infeasible",reason:"known_resource_shortfall",resource:k,state:null};r.closing=avail-demand;}
  if(unknown)return {status:"undetermined",reason:"unknown_positive_demand",state:null};
  nextPop=e.command(nextPop,{kind:"advance",to:s.period+1,expected_revision:nextPop.revision});
  const rec={command:clone(c),population_accounting:accounting,resource_accounting:[...a.values()]};
  return {status:"committed_synthetic",state:{scope:"synthetic_only",period:s.period+1,population:nextPop,resources:Object.fromEntries([...a].map(([k,r])=>[k,r.closing])),journal:[...s.journal,rec]}};
 }
 function replay(counts,resources,journal){let s=initial(counts,resources);for(const record of journal){const out=step(s,record.command);ok(out.state&&JSON.stringify(out.state.journal.at(-1))===JSON.stringify(record),"coupled replay discrepancy");s=out.state;}return s;}
 return {initial,step,replay};
}
function runFixture(config,counts,resources,commands,engine){const c=coupled(config,engine);let s=c.initial(counts,resources);for(const cmd of commands){const o=c.step(s,cmd);if(!o.state)throw Error("fixture not feasible");s=o.state;}return s;}
function runTests(prior,diet,add,config,counts,resources,commands,engine){
 const ev=(rule,count,id)=>({rule,count,id,authority:"SYNTHETIC:"+rule});
 const tests=[],a=(v,n)=>{if(!v)throw Error(n);tests.push(n)},bad=(fn,n)=>{let v=false;try{fn()}catch{v=true}a(v,n)},c=coupled(config,engine),s=c.initial(counts,resources),first=c.step(s,commands[0]).state,last=runFixture(config,counts,resources,commands,engine);
 a(extend(prior,diet,add).edges.length===72,"evidence edge count");
 a(first.population.counts.preyMale===1&&first.population.counts.preyYoung===4,"prey death and natal output separate");
 a(first.journal[0].population_accounting.prey.death===2&&first.journal[0].population_accounting.prey.birth===2,"identity accounting");
 a(first.journal[0].resource_accounting.find(r=>r.id==="meat").harvest===6&&first.resources.meat===2,"actual deaths fund edible yield");
 a(first.resources.plants===18,"opening-cohort maintenance plus reproduction cost");
 a(first.population.counts.hostFree===0&&first.population.counts.hostChanged===1&&first.journal[0].population_accounting.host.net===0,"host state conversion conserves identity");
 a(last.population.counts.preyFemale===5&&last.population.counts.preyYoung===2&&last.resources.meat===1&&last.period===2,"second period linked flows");
 a(JSON.stringify(c.replay(counts,resources,last.journal))===JSON.stringify(last),"coupled journal replay");
 const snap=JSON.stringify(s);const shortage=c.step(s,{...commands[0],events:[ev("hunt",1,"one")]});a(shortage.status==="infeasible"&&shortage.state===null&&JSON.stringify(s)===snap,"shortfall atomic rollback");
 bad(()=>c.step(s,{...commands[0],events:[ev("hunt",3,"over")]}),"hunter reservation");
 bad(()=>c.step(s,{...commands[0],events:[ev("hunt",2,"hunt"),ev("recruit",2,"birth")]}),"prey male double claim");
 bad(()=>c.step(s,{...commands[0],events:[ev("hunt",2,"hunt"),ev("recruit",1,"birth"),ev("mature",3,"mature")]}),"no spending same-period newborn");
 bad(()=>c.step(first,{...commands[1],events:[ev("hunt",1,"hunt0")]}),"event replay");
 bad(()=>c.step(first,commands[0]),"stale period");
 const m=JSON.parse(JSON.stringify(config));m.maintenance.find(x=>x.stock==="predator").demands[0].amount=null;const u=coupled(m,engine);a(u.step(u.initial(counts,resources),commands[0]).status==="undetermined","unknown rate no execution");
 bad(()=>coupled({...config,maintenance:config.maintenance.slice(1)},engine),"missing maintenance partition");
 bad(()=>coupled({...config,bindings:config.bindings.map(b=>b.rule==="hunt"?{...b,harvest:{...b.harvest,unit:"heads"}}:b)},engine),"headcount not biomass");
 bad(()=>coupled({...config,bindings:config.bindings.map(b=>b.rule==="mature"?{...b,harvest:config.bindings[0].harvest}:b)},engine),"nondeath cannot generate edible mass");
 bad(()=>coupled({...config,scope:"catalogue"},engine),"catalogue execution blocked");
 const tam=JSON.parse(JSON.stringify(last.journal));tam[0].resource_accounting[0].closing++;bad(()=>c.replay(counts,resources,tam),"journal tampering");
 a(c.step(s,{...commands[0],events:[ev("hunt",2,"huntOnly")]}).state.population.counts.preyYoung===2,"recruitment optional");
 return tests;
}
const source=fs.readFileSync('scripts/population_engine_v64.mjs','utf8');if(engine.toString().trim()!==source.slice(source.indexOf('function engine('),source.indexOf('\nfunction fixture(')).trim())throw Error('V64 core parity');const d='research/reconciliation/',json=p=>JSON.parse(fs.readFileSync(d+p,'utf8'));const p=json('resource_graph_v83.json').graph,di=json('diet_inventory_v80.json').inventory,g=json('resource_graph_v84.json'),b=json('coupled_foodweb_fixture_v84.json');if(JSON.stringify(extend(p,di,g.additions))!==JSON.stringify(g.graph)||JSON.stringify(runFixture(b.config,b.counts,b.resources,b.commands,engine))!==JSON.stringify(b.expected))throw Error('parity');console.log(runTests(p,di,g.additions,b.config,b.counts,b.resources,b.commands,engine));
