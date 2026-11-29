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
export {integrated};
