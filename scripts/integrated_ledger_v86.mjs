// V86. Run node scripts/integrated_ledger_v86.mjs from repository root.
import fs from 'node:fs';
import {engine} from './population_core_v64_frozen.mjs';
function extend(prior,diet,add){
 const ix=new Map(diet.rows.map(r=>[r.id,r])),edges=prior.edges.slice(),keys=new Set(edges.map(e=>[e.profile_id,e.resource,e.phase,e.flow].join("|")));
 for(const e of add){const p=ix.get(e.profile_id),k=[e.profile_id,e.resource,e.phase,e.flow].join("|");if(!p||keys.has(k)||e.pdf_page_1_indexed!==e.printed_page+3||Math.abs(+p.page-e.printed_page)>(e.profile_id==="S0207"?3:0)||e.rate_authorized!==false||e.authority!=="evidence_only_not_executable"||e.source_sha256!=="3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977")throw Error("edge "+k);const q=e.quantity;if(!q||!q.unit||!q.kind||!q.basis||!(Number.isFinite(q.value)&&q.value>0||q.dice&&Number.isSafeInteger(q.dice.n)&&q.dice.n>0&&Number.isSafeInteger(q.dice.sides)&&q.dice.sides>1))throw Error("quantity");keys.add(k);edges.push({...e,subject:p.name,edge_id:"RES-"+String(edges.length+1).padStart(3,"0")});}
 return {...prior,edges,profile_count:new Set(edges.map(e=>e.profile_id)).size,quantified_edges:edges.filter(e=>e.quantity!==null).length};
}
function integrated(config,engine){
 const ok=(v,m)=>{if(!v)throw Error(m)},nat=x=>Number.isSafeInteger(x)&&x>=0,pos=x=>nat(x)&&x>0,safe=x=>{ok(nat(x),"overflow");return x;},clone=x=>JSON.parse(JSON.stringify(x));
 const cfg=clone(config);ok(cfg.scope==="synthetic"&&cfg.population.scope==="synthetic","scope");
 const core=engine(cfg.population),R=new Map(cfg.population.rules.map(r=>[r.id,r])),D=new Map(cfg.population.stocks.map(r=>[r.id,r])),S=new Map(),B=new Map(),M=new Map();
 ok(cfg.population.stocks.every(s=>s.region===cfg.region),"single region");
 for(const r of cfg.resources){ok(typeof r.id==="string"&&r.id&&!S.has(r.id)&&typeof r.unit==="string"&&nat(r.reserve)&&nat(r.capacity)&&r.reserve<=r.capacity,"resource");S.set(r.id,r);}
 function terms(ts){ok(Array.isArray(ts),"terms");const seen=new Set();for(const t of ts){ok(S.has(t.resource)&&!seen.has(t.resource)&&S.get(t.resource).unit===t.unit&&(t.amount===null||nat(t.amount)),"term");seen.add(t.resource);}}
 for(const m of cfg.maintenance){ok(D.has(m.stock)&&!M.has(m.stock)&&m.assumption,"maintenance");terms(m.demands);M.set(m.stock,m);}
 ok(M.size===D.size,"maintenance coverage");
 for(const b of cfg.bindings){ok(R.has(b.rule)&&!B.has(b.rule)&&b.assumption,"binding");terms(b.costs);const r=R.get(b.rule);
 if(b.harvest!==null){const h=b.harvest;ok(D.has(h.prey)&&D.has(h.hunter)&&h.prey!==h.hunter&&S.has(h.resource)&&S.get(h.resource).unit===h.unit&&h.unit==="kg_edible"&&pos(h.edible_kg_per_death)&&h.assumption&&r.legs.length===1&&r.legs[0].kind==="destroy"&&r.legs[0].cause==="death"&&r.legs[0].from===h.prey&&r.reserve?.some(x=>x.stock===h.hunter),"harvest");}
 if(r.legs.some(l=>l.kind==="create"&&l.cause==="birth"))ok(r.reserve?.some(q=>D.get(q.stock)?.stage==="adult"&&r.legs.some(l=>l.kind==="create"&&l.cause==="birth"&&D.get(l.to).identity===D.get(q.stock).identity)),"birth parent");
 B.set(b.rule,b);}
 ok(B.size===R.size,"binding coverage");
 const empty=()=>Object.fromEntries([...S.keys()].map(k=>[k,0]));
 function costs(jobs){const n=empty();let unknown=false;for(const j of jobs){const b=B.get(j.rule);ok(b&&pos(j.count),"event");for(const t of b.costs){if(t.amount===null){unknown=true;continue;}n[t.resource]=safe(n[t.resource]+safe(j.count*t.amount));}}return {n,unknown};}
 function escrow(p){const x=costs(p.pending);ok(!x.unknown,"unknown scheduled cost");return x.n;}
 function assertStocks(p,stocks){const held=escrow(p);ok(Object.keys(stocks).length===S.size&&[...S].every(([k,r])=>nat(stocks[k])&&stocks[k]<=r.capacity&&stocks[k]>=safe(r.reserve+held[k])),"resource reservation shortfall");return held;}
 function initial(counts,stocks){const p=core.initial(counts);assertStocks(p,stocks);return {scope:"synthetic_only",revision:0,population:p,resources:clone(stocks),journal:[]};}
 const pc=(p,c)=>core.command(p,{...c,expected_revision:p.revision});
 function command(s,c){
  ok(s.scope==="synthetic_only"&&s.revision===s.journal.length&&c.expected_revision===s.revision,"stale revision");
  const held=assertStocks(s.population,s.resources);let p=clone(s.population),stocks=clone(s.resources),accounting=null;
  if(["schedule","cancel","reduce"].includes(c.kind)){
   if(c.kind==="schedule"){const b=B.get(c.job.rule);ok(b&&b.harvest===null,"delayed harvest unsupported");}
   const op=c.kind==="schedule"?{kind:c.kind,job:c.job}:c.kind==="reduce"?{kind:c.kind,id:c.id,count:c.count}:{kind:c.kind,id:c.id};
   p=pc(p,op);assertStocks(p,stocks);
  }else if(c.kind==="period"){
   ok(Array.isArray(c.boundary)&&Array.isArray(c.events),"period arrays");terms(c.renewal);ok(c.renewal.every(t=>t.amount!==null),"unknown renewal");
   for(const j of c.boundary){const r=R.get(j.rule),b=B.get(j.rule);ok(r&&b&&b.harvest===null&&b.costs.length===0&&r.legs.every(l=>l.kind==="destroy"&&l.cause==="death")&&!(r.reserve||[]).length,"boundary deaths only");}
   // Explicit cancellation only at boundary, atomically with death when provided.
   if(c.boundary.length)p=pc(p,{kind:"immediate",events:c.boundary,cancel_ids:c.cancel_ids||[]});
   else for(const id of c.cancel_ids||[])p=pc(p,{kind:"cancel",id});
   const boundaryHeld=assertStocks(p,stocks),due=p.pending.filter(j=>j.due===p.tick+1),dueCost=costs(due).n,immediate=costs(c.events),maintenance=empty(),harvest=empty(),renewal=empty();let unknown=immediate.unknown;
   for(const t of c.renewal)renewal[t.resource]=t.amount;
   for(const [k,m] of M){const n=p.counts[k];if(!n)continue;for(const t of m.demands){if(t.amount===null){unknown=true;continue;}maintenance[t.resource]=safe(maintenance[t.resource]+safe(n*t.amount));}}
   for(const j of c.events){const h=B.get(j.rule).harvest;if(h)harvest[h.resource]=safe(harvest[h.resource]+safe(safe(j.count*R.get(j.rule).legs[0].factor)*h.edible_kg_per_death));}
   const popBefore=clone(p.counts);if(c.events.length)p=pc(p,{kind:"immediate",events:c.events});
   const rows=[];
   for(const [k,r] of S){const gross=safe(safe(stocks[k]+renewal[k])+harvest[k]),available=Math.min(gross,r.capacity),ordinary=safe(maintenance[k]+immediate.n[k]);if(ordinary>available-r.reserve-boundaryHeld[k])return {status:"infeasible",resource:k,state:null};const closing=available-ordinary-dueCost[k];rows.push({resource:k,unit:r.unit,opening:stocks[k],renewal:renewal[k],harvest:harvest[k],spill:gross-available,maintenance:maintenance[k],immediate_cost:immediate.n[k],due_cost:dueCost[k],closing});stocks[k]=closing;}
   if(unknown)return {status:"undetermined",state:null};
   // Due population jobs actually execute on the core; no supplied success receipt.
   p=pc(p,{kind:"advance",to:p.tick+1});assertStocks(p,stocks);
   accounting={after_boundary:popBefore,due_ids:due.map(j=>j.id),resources:rows};
  }else throw Error("command kind");
  const record={command:clone(c),held_before:held,held_after:escrow(p),accounting,population_revision:p.revision};
  return {status:"committed_synthetic",state:{scope:"synthetic_only",revision:s.revision+1,population:p,resources:stocks,journal:[...s.journal,record]}};
 }
 function replay(counts,stocks,journal){let s=initial(counts,stocks);for(const r of journal){const o=command(s,r.command);ok(o.state&&JSON.stringify(o.state.journal.at(-1))===JSON.stringify(r),"replay mismatch");s=o.state;}return s;}
 return {initial,command,replay,held:s=>escrow(s.population)};
}
function policy(config,ledger,s,renewal,limits){
 // Explicit bounded policy for V84 fixture rule IDs only. No catch-and-ignore invalid transactions.
 const ok=(x,m)=>{if(!x)throw Error(m)},nat=x=>Number.isSafeInteger(x)&&x>=0;
 ok(config.scope==="synthetic"&&s.population.pending.length===0&&["max_pairs","max_mature","max_boundary_predator_deaths"].every(k=>nat(limits[k])&&limits[k]<=20),"policy scope");
 const p=s.population.counts;ok(["preyFemale","preyMale","preyYoung","predator"].every(k=>nat(p[k])&&p[k]<=50),"policy counts");
 const id=(r,n)=>({rule:r,count:n,id:`p${s.population.tick}:${r}`,authority:"SYNTHETIC:"+r});
 let attempts=0;
 // Prioritize survival of predators, then minimum hunting sufficient, then most births and maturation.
 for(let deaths=0;deaths<=Math.min(p.predator,limits.max_boundary_predator_deaths);deaths++){
  for(let h=0;h<=Math.min(p.predator-deaths,p.preyMale);h++){
   for(let b=Math.min(p.preyFemale,p.preyMale-h,limits.max_pairs);b>=0;b--){
    const m=Math.min(p.preyYoung,limits.max_mature),cmd={kind:"period",expected_revision:s.revision,boundary:deaths?[id("loss",deaths)]:[],events:[...(h?[id("hunt",h)]:[]),...(b?[id("recruit",b)]:[]),...(m?[id("mature",m)]:[])],renewal};
    attempts++;const o=ledger.command(s,cmd);if(o.state)return {status:"selected",attempts,command:cmd,state:o.state};if(o.status==="undetermined")return {status:"undetermined",attempts,state:null};
   }
  }
 }
 return {status:"blocked_no_feasible_policy_action",attempts,state:null};
}
function execute(ledger,counts,stocks,commands){let s=ledger.initial(counts,stocks);for(const c of commands){const o=ledger.command(s,c);if(!o.state)throw Error("fixture rejected");s=o.state;}return s;}
function simulate(config,counts,stocks,renewal,limits,engine){const l=integrated(config,engine);let s=l.initial(counts,stocks),rows=[];for(let i=0;i<12;i++){const o=policy(config,l,s,renewal,limits);rows.push({tick:i,status:o.status,attempts:o.attempts,command:o.command||null,counts:o.state?.population.counts||null,resources:o.state?.resources||null});if(!o.state)break;s=o.state;}return {rows,state:s,capacity_proof:false};}
function tests(config,counts,stocks,commands,renewal,limits,engine,prior,diet,additions){
 const names=[],a=(v,n)=>{if(!v)throw Error(n);names.push(n)},bad=(fn,n)=>{let b=false;try{fn()}catch{b=true}a(b,n)},l=integrated(config,engine),s=l.initial(counts,stocks),held=l.command(s,commands[0]).state,done=l.command(held,commands[1]).state,final=execute(l,counts,stocks,commands);
 a(extend(prior,diet,additions).edges.length===79,"source edge count");
 a(held.population.pending.length===1&&held.resources.plants===20&&l.held(held).plants===2,"joint parent and resource reservation");
 a(done.population.pending.length===0&&done.population.counts.preyYoung===4&&done.resources.plants===18,"actual due birth plus debit");
 a(done.journal[1].accounting.due_ids[0]==="delayed"&&done.journal[1].accounting.resources[0].due_cost===2,"settlement provenance");
 a(final.population.counts.preyFemale===5&&final.resources.meat===1,"second period conservation");
 a(JSON.stringify(l.replay(counts,stocks,final.journal))===JSON.stringify(final),"joint replay");
 bad(()=>l.command(s,{...commands[0],job:{...commands[0].job,rule:"hunt",authority:"SYNTHETIC:hunt"}}),"delayed harvest prohibited");
 bad(()=>l.command(held,{...commands[0],expected_revision:1,job:{...commands[0].job,id:"over",count:3}}),"parent overlap");
 const low=l.initial(counts,{...stocks,plants:3});bad(()=>l.command(low,commands[0]),"cannot reserve future renewal");
 const reduced=l.command(l.command(s,{...commands[0],job:{...commands[0].job,count:2}}).state,{kind:"reduce",expected_revision:1,id:"delayed",count:1}).state;a(l.held(reduced).plants===2,"partial release");
 const canceled=l.command(held,{kind:"cancel",expected_revision:1,id:"delayed"}).state;a(l.held(canceled).plants===0&&canceled.population.pending.length===0,"joint cancellation");
 bad(()=>l.command(canceled,{...commands[0],expected_revision:2}),"canceled ID replay");
 const snap=JSON.stringify(held);bad(()=>l.command(held,{...commands[1],events:[{rule:"hunt",count:3,id:"overhunt",authority:"SYNTHETIC:hunt"}]}),"no reserved prey spending");a(JSON.stringify(held)===snap,"atomic parent failure");
 const deficit=l.command(held,{...commands[1],renewal:[],events:[]});a(deficit.status==="infeasible"&&deficit.state===null&&JSON.stringify(held)===snap,"resource failure retains pending");
 const b=l.command(s,{kind:"period",expected_revision:0,boundary:[{rule:"loss",count:2,id:"death",authority:"SYNTHETIC:loss"}],events:[],renewal}).state;a(b.population.counts.predator===0&&b.journal[0].accounting.resources.find(x=>x.resource==="meat").maintenance===0,"explicit boundary mortality before upkeep");
 bad(()=>l.command(s,{kind:"period",expected_revision:0,boundary:[{rule:"recruit",count:1,id:"bad",authority:"SYNTHETIC:recruit"}],events:[],renewal}),"birth cannot bypass boundary");
 const u=JSON.parse(JSON.stringify(config));u.bindings.find(x=>x.rule==="recruit").costs[0].amount=null;const ul=integrated(u,engine);bad(()=>ul.command(ul.initial(counts,stocks),commands[0]),"unknown scheduled cost");
 bad(()=>l.command(done,commands[1]),"stale revision");
 const tam=JSON.parse(JSON.stringify(final.journal));tam[1].held_after.plants=1;bad(()=>l.replay(counts,stocks,tam),"tamper detection");
 const sim=simulate(config,counts,stocks,renewal,limits,engine);a(sim.rows[0].status==="selected"&&sim.state.journal.length>0,"policy submits real commands");a(JSON.stringify(l.replay(counts,stocks,sim.state.journal))===JSON.stringify(sim.state),"policy replay");
 a(sim.capacity_proof===false,"no capacity proof");bad(()=>integrated({...config,scope:"catalogue"},engine),"source blocked");
 return names;
}
const d='research/reconciliation/',json=p=>JSON.parse(fs.readFileSync(d+p,'utf8')),b=json('integrated_fixture_v86.json'),g=json('resource_graph_v86.json'),p=json('resource_graph_v84.json').graph,di=json('diet_inventory_v80.json').inventory;const source=fs.readFileSync('scripts/population_engine_v64.mjs','utf8');if(engine.toString().trim()!==source.slice(source.indexOf('function engine('),source.indexOf('\nfunction fixture(')).trim())throw Error('core parity');if(JSON.stringify(execute(integrated(b.config,engine),b.counts,b.stocks,b.commands))!==JSON.stringify(b.expected)||JSON.stringify(simulate(b.config,b.counts,b.stocks,b.renewal,b.limits,engine))!==JSON.stringify(b.policy_expected)||JSON.stringify(extend(p,di,g.additions))!==JSON.stringify(g.graph))throw Error('fixture parity');console.log(tests(b.config,b.counts,b.stocks,b.commands,b.renewal,b.limits,engine,p,di,g.additions));
