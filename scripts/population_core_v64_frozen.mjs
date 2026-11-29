function engine(config){
 const assert=(v,m)=>{if(!v)throw Error(m)},nat=x=>Number.isSafeInteger(x)&&x>=0,pos=x=>nat(x)&&x>0,ident=x=>typeof x==="string"&&/^[A-Za-z][A-Za-z0-9:_-]*$/.test(x)&&!["constructor","prototype","toString","valueOf","hasOwnProperty","isPrototypeOf","propertyIsEnumerable","toLocaleString"].includes(x),clone=x=>JSON.parse(JSON.stringify(x)),add=(a,b)=>{const c=a+b;assert(Number.isSafeInteger(c),"overflow");return c},mul=(a,b)=>{const c=a*b;assert(nat(c),"overflow");return c};
 const cfg=clone(config);assert(cfg.scope==="synthetic","catalogue not authorized");
 const D=new Map(),R=new Map(),tuples=new Set();
 for(const d of cfg.stocks){assert(ident(d.id)&&!D.has(d.id),"bad stock ID");const axes=["identity","region","stage","sex","ageBand","state"].map(k=>d[k]);assert(axes.every(ident),"bad axes");const k=JSON.stringify(axes);assert(!tuples.has(k),"duplicate partition");tuples.add(k);D.set(d.id,d);}
 for(const r of cfg.rules){
  assert(ident(r.id)&&!R.has(r.id)&&r.authority==="SYNTHETIC:"+r.id&&Array.isArray(r.legs)&&r.legs.length,"bad authority/rule");
  for(const l of r.legs){assert(pos(l.factor),"bad factor");const a=D.get(l.from),b=D.get(l.to);
   if(l.kind==="transfer")assert(a&&b&&a.id!==b.id&&a.identity===b.identity,"nonconserving transfer");
   else if(l.kind==="create")assert(l.from==null&&b&&["birth","manufacture","immigration"].includes(l.cause),"bad creation");
   else if(l.kind==="destroy")assert(a&&l.to==null&&["death","emigration"].includes(l.cause),"bad destruction");
   else throw Error("unknown leg");
  }
  for(const q of r.reserve||[])assert(D.has(q.stock)&&pos(q.factor),"bad reserve");
  R.set(r.id,r);
 }
 const occSeen=new Set();
 for(const c of cfg.occupancy||[]){const a=D.get(c.occupant);assert(a&&!occSeen.has(c.occupant)&&c.bins.length,"bad occupancy");occSeen.add(c.occupant);const seen=new Set();for(const b of c.bins){const h=D.get(b.host);assert(h&&h.identity!==a.identity&&h.region===a.region&&nat(b.load)&&!seen.has(b.host),"bad occupancy bin");seen.add(b.host);}}
 const inc=(m,k,n)=>m.set(k,add(m.get(k)||0,n));
 function rule(j){const r=R.get(j.rule);assert(r&&r.authority===j.authority&&ident(j.id)&&pos(j.count),"unauthorized or invalid event");return r;}
 function claims(j){const r=rule(j),m=new Map();for(const l of r.legs)if(l.from)inc(m,l.from,mul(l.factor,j.count));for(const q of r.reserve||[])inc(m,q.stock,mul(q.factor,j.count));return m;}
 function reservations(jobs){const m=new Map();for(const j of jobs)for(const [k,n] of claims(j))inc(m,k,n);return m;}
 function totals(counts){const m=new Map();for(const [k,d] of D)inc(m,d.identity,counts[k]);return m;}
 function validate(s){
  assert(nat(s.tick)&&nat(s.revision)&&Array.isArray(s.used)&&Array.isArray(s.pending)&&Array.isArray(s.journal)&&s.revision===s.journal.length,"bad state");
  assert(Object.keys(s.counts).length===D.size&&Object.entries(s.counts).every(([k,v])=>D.has(k)&&nat(v)),"bad stock counts");
  const used=new Set(s.used),pending=new Set();assert(used.size===s.used.length&&s.used.every(ident),"bad event IDs");
  for(const j of s.pending){rule(j);assert(used.has(j.id)&&!pending.has(j.id)&&nat(j.due)&&j.due>s.tick,"bad pending event");pending.add(j.id);}
  for(const [k,v] of reservations(s.pending))assert(v<=s.counts[k],"overreserved "+k);
  for(const c of cfg.occupancy||[]){let v=0;for(const b of c.bins)v=add(v,mul(s.counts[b.host],b.load));assert(v===s.counts[c.occupant],"occupancy mismatch");}
  totals(s.counts);return s;
 }
 function initial(counts){return validate({tick:0,revision:0,counts:clone(counts),used:[],pending:[],journal:[]});}
 function flows(s,jobs){
  const debit=new Map(),credit=new Map(),acc=new Map();
  for(const [k,v] of totals(s.counts))acc.set(k,{opening:v,birth:0,manufacture:0,immigration:0,death:0,emigration:0,transferred:0,closing:null,net:null});
  for(const j of jobs){for(const l of rule(j).legs){const q=mul(l.factor,j.count);if(l.from)inc(debit,l.from,q);if(l.to)inc(credit,l.to,q);const a=acc.get(D.get(l.from||l.to).identity);const type=l.kind==="transfer"?"transferred":l.cause;a[type]=add(a[type],q);}}
  for(const [k] of D){const n=debit.get(k)||0;assert(n<=s.counts[k],"overdraw "+k);s.counts[k]=add(s.counts[k]-n,credit.get(k)||0);}
  for(const [k,v] of totals(s.counts)){const a=acc.get(k);a.closing=v;a.net=v-a.opening;assert(a.net===add(add(add(a.birth,a.manufacture),a.immigration),-add(a.death,a.emigration)),"balance");}
  return Object.fromEntries(acc);
 }
 function command(s,c){
  validate(s);assert(c.expected_revision===s.revision,"stale revision");
  const t=clone(s),results=[];
  function use(j){rule(j);assert(!t.used.includes(j.id),"replayed ID");t.used.push(j.id);}
  function cancel(id){assert(t.pending.some(j=>j.id===id),"unknown pending ID");t.pending=t.pending.filter(j=>j.id!==id);}
  function requireAvailable(jobs){for(const [k,n] of reservations([...t.pending,...jobs]))assert(n<=t.counts[k],"unavailable stock "+k);}
  if(c.kind==="schedule"){const j=clone(c.job);use(j);assert(nat(j.due)&&j.due>t.tick,"nonfuture due");t.pending.push(j);}
  else if(c.kind==="cancel"){cancel(c.id);}
  else if(c.kind==="reduce"){const j=t.pending.find(j=>j.id===c.id);assert(j&&pos(c.count)&&c.count<j.count,"invalid reduction");j.count=c.count;}
  else if(c.kind==="immediate"){
   assert(Array.isArray(c.events)&&c.events.length,"empty batch");
   for(const id of c.cancel_ids||[])cancel(id);
   const jobs=clone(c.events);for(const j of jobs)use(j);requireAvailable(jobs);results.push({tick:t.tick,ids:jobs.map(j=>j.id),accounting:flows(t,jobs)});
  }else if(c.kind==="advance"){
   assert(nat(c.to)&&c.to>t.tick,"nonmonotonic time");
   for(const due of [...new Set(t.pending.filter(j=>j.due<=c.to).map(j=>j.due))].sort((a,b)=>a-b)){
    const jobs=t.pending.filter(j=>j.due===due);t.pending=t.pending.filter(j=>j.due!==due);requireAvailable(jobs);t.tick=due;results.push({tick:due,ids:jobs.map(j=>j.id),accounting:flows(t,jobs)});validate(t);
   }t.tick=c.to;
  }else throw Error("unknown command");
  t.revision=add(t.revision,1);t.journal.push({command:clone(c),results});return validate(t);
 }
 function replay(counts,journal){let s=initial(counts);for(const entry of journal){s=command(s,entry.command);assert(JSON.stringify(s.journal.at(-1))===JSON.stringify(entry),"journal mismatch");}return s;}
 return {initial,command,replay};
}
export {engine};
