// V63 synthetic scheduler; run node scripts/population_scheduler_v63.mjs
function scheduler(){
 const fail=m=>{throw Error(m)},ok=(x,m)=>{if(!x)fail(m)},n=x=>Number.isSafeInteger(x)&&x>=0,positive=x=>n(x)&&x>0,id=x=>typeof x==="string"&&/^[a-zA-Z][a-zA-Z0-9:_-]*$/.test(x),sum=(a,b)=>{const v=a+b;ok(Number.isSafeInteger(v),"overflow");return v},mul=(a,b)=>{const v=a*b;ok(n(v),"overflow");return v};
 // Synthetic only. Cohort age and sex are labels, not inferred biological values.
 const defs=[
 ["female","animal","adult","female","adult","ordinary"],["male","animal","adult","male","adult","ordinary"],["eggs","animal","egg","unknown","egg","ordinary"],["young","animal","juvenile","unknown","juvenile","ordinary"],
 ["host0","host","adult","unknown","adult","occupancy0"],["host1","host","adult","unknown","adult","occupancy1"],["host2","host","adult","unknown","adult","occupancy2"],["host3","host","adult","unknown","adult","occupancy3"],
 ["free","parasite","egg","unknown","egg","free"],["attached","parasite","egg","unknown","egg","attached"],["emerged","parasite","adult","unknown","adult","free"]
 ].map(([stock,identity,stage,sex,ageBand,state])=>({stock,identity,region:"synthetic_region",stage,sex,ageBand,state}));
 const D=new Map(defs.map(d=>[d.stock,d]));
 const rules=[
 ["lay",{}, {eggs:3},{female:1}],
 ["hatch",{eggs:1},{young:1},{}],
 ["terminal",{male:1},{eggs:2},{}],
 ["attach1",{host0:1,free:1},{host1:1,attached:1},{}],
 ["attach3",{host0:1,free:3},{host3:1,attached:3},{}],
 ["partial",{host3:1,attached:1},{host2:1,emerged:1},{}],
 ["release2",{host2:1,attached:2},{host0:1,emerged:2},{}],
 ["fatal3",{host3:1,attached:3},{emerged:3},{}],
 ["bad_host_loss",{host3:1},{},{}]
 ].map(([rule,consume,produce,reserve])=>({rule,consume,produce,reserve,authority:"SYNTHETIC:"+rule}));
 const R=new Map(rules.map(r=>[r.rule,r]));
 const clone=x=>JSON.parse(JSON.stringify(x));
 const entries=o=>Object.entries(o);
 const addInto=(m,k,v)=>m[k]=sum(m[k]||0,v);
 const totals=counts=>{const t={};for(const d of defs)addInto(t,d.identity,counts[d.stock]);return t};
 const claims=(job)=>{const r=R.get(job.rule);ok(r&&r.authority===job.authority&&positive(job.count),"unapproved rule/count");const c={};for(const part of [r.consume,r.reserve])for(const [k,v] of entries(part))addInto(c,k,mul(v,job.count));return c};
 const reserved=pending=>{const m={};for(const j of pending)for(const [k,v] of entries(claims(j)))addInto(m,k,v);return m};
 function validate(s){
  ok(n(s.tick)&&n(s.revision)&&Array.isArray(s.pending)&&Array.isArray(s.journal)&&Array.isArray(s.used),"bad state");
  ok(Object.keys(s.counts).length===D.size&&entries(s.counts).every(([k,v])=>D.has(k)&&n(v)),"bad stocks");
  ok(s.counts.attached===sum(sum(s.counts.host1,mul(2,s.counts.host2)),mul(3,s.counts.host3)),"host occupancy mismatch");
  ok(new Set(s.used).size===s.used.length&&s.used.every(id),"bad IDs");const jids=new Set();
  for(const j of s.pending){ok(id(j.id)&&s.used.includes(j.id)&&!jids.has(j.id)&&n(j.due)&&j.due>s.tick,"bad pending");jids.add(j.id);claims(j);}
  for(const [k,v] of entries(reserved(s.pending)))ok(v<=s.counts[k],"overreserved "+k);
  totals(s.counts);return s;
 }
 function initial(counts){return validate({tick:0,revision:0,counts:clone(counts),pending:[],used:[],journal:[]});}
 function command(s,c){
  validate(s);ok(c.expected_revision===s.revision,"stale revision");
  const t=clone(s);const results=[];
  if(c.kind==="schedule"){
   const j=clone(c.job);ok(id(j.id)&&!t.used.includes(j.id)&&n(j.due)&&j.due>t.tick,"bad job ID/time");claims(j);t.used.push(j.id);t.pending.push(j);
  }else if(c.kind==="cancel"){
   ok(t.pending.some(j=>j.id===c.id),"not pending");t.pending=t.pending.filter(j=>j.id!==c.id);
  }else if(c.kind==="advance"){
   ok(n(c.to)&&c.to>t.tick,"invalid advance");
   const due=[...new Set(t.pending.filter(j=>j.due<=c.to).map(j=>j.due))].sort((a,b)=>a-b);
   for(const at of due){
    const jobs=t.pending.filter(j=>j.due===at),debit={},credit={},created={},destroyed={};
    const before=totals(t.counts);
    for(const j of jobs){const r=R.get(j.rule);for(const [k,v] of entries(r.consume)){const q=mul(v,j.count);addInto(debit,k,q);addInto(destroyed,D.get(k).identity,q);}for(const [k,v] of entries(r.produce)){const q=mul(v,j.count);addInto(credit,k,q);addInto(created,D.get(k).identity,q);}}
    for(const d of defs){const k=d.stock;ok((debit[k]||0)<=t.counts[k],"opening stock exhausted");t.counts[k]=sum(t.counts[k]-(debit[k]||0),credit[k]||0);}
    const after=totals(t.counts);for(const k of Object.keys(before))ok(after[k]===sum(before[k]-(destroyed[k]||0),created[k]||0),"identity balance");
    t.pending=t.pending.filter(j=>j.due!==at);t.tick=at;validate(t);
    results.push({tick:at,ids:jobs.map(j=>j.id),before,after,net:Object.fromEntries(Object.keys(before).map(k=>[k,after[k]-before[k]]))});
   }
   t.tick=c.to;
  }else fail("unknown command");
  t.revision=sum(t.revision,1);t.journal.push({command:clone(c),results});return validate(t);
 }
 function replay(counts,journal){let s=initial(counts);for(const entry of journal){s=command(s,entry.command);ok(JSON.stringify(s.journal.at(-1))===JSON.stringify(entry),"journal result mismatch");}return s;}
 return {defs,rules,initial,command,replay};
}
function tests(){
 const e=scheduler(),counts={female:2,male:2,eggs:0,young:0,host0:2,host1:0,host2:0,host3:0,free:6,attached:0,emerged:0};
 let passed=[];const a=(v,l)=>{if(!v)throw Error(l);passed.push(l)},reject=(f,l)=>{let b=false;try{f()}catch{b=true}a(b,l)};
 const cmd=(s,c)=>e.command(s,{...c,expected_revision:s.revision}),schedule=(s,id,rule,count,due)=>cmd(s,{kind:"schedule",job:{id,rule,count,due,authority:"SYNTHETIC:"+rule}}),advance=(s,to)=>cmd(s,{kind:"advance",to}),cancel=(s,id)=>cmd(s,{kind:"cancel",id});
 const s=e.initial(counts),l=schedule(s,"layA","lay",2,4);
 a(l.counts.eggs===0&&l.pending.length===1,"delayed event does not create stock early");
 reject(()=>schedule(l,"layB","lay",1,5),"aggregate parent reservation");
 reject(()=>schedule(l,"hatchA","hatch",1,5),"future eggs unavailable for reservation");
 const c=cancel(l,"layA");a(c.pending.length===0&&c.counts.female===2,"cancel releases claim");
 reject(()=>schedule(c,"layA","lay",1,5),"cancelled ID cannot be reused");
 const l2=schedule(c,"layB","lay",2,4),early=advance(l2,3);a(early.counts.eggs===0,"advance before due");
 const born=advance(early,4);a(born.counts.eggs===6&&born.counts.female===2&&born.pending.length===0,"due egg production");
 const hatch=schedule(born,"hatchA","hatch",4,6);
 reject(()=>schedule(hatch,"hatchB","hatch",3,7),"cross-time reservations");
 const young=advance(hatch,6);a(young.counts.eggs===2&&young.counts.young===4,"delayed hatching conserves count");
 let t=schedule(s,"terminalA","terminal",1,2);t=advance(t,2);a(t.counts.male===1&&t.counts.eggs===2,"terminal compound event");
 let h=schedule(s,"attachA","attach3",1,1);h=schedule(h,"attachB","attach1",1,1);h=advance(h,1);a(h.counts.host3===1&&h.counts.host1===1&&h.counts.attached===4,"heterogeneous host occupancy");
 let partial=schedule(h,"partialA","partial",1,2);partial=advance(partial,2);a(partial.counts.host2===1&&partial.counts.host1===1&&partial.counts.attached===3&&partial.counts.emerged===1,"partial emergence preserves occupancy");
 let rel=schedule(partial,"releaseA","release2",1,3);rel=advance(rel,3);a(rel.counts.host0===1&&rel.counts.host1===1&&rel.counts.attached===1&&rel.counts.emerged===3,"host release");
 let fatal=schedule(h,"fatalA","fatal3",1,2);fatal=advance(fatal,2);a(fatal.counts.host3===0&&fatal.counts.host1===1&&fatal.counts.attached===1&&fatal.counts.emerged===3,"fatal emergence separates host death");
 const bad=schedule(h,"badA","bad_host_loss",1,2),before=JSON.stringify(bad);reject(()=>advance(bad,2),"orphaned occupants rejected");a(JSON.stringify(bad)===before,"failed advance rolls back");
 reject(()=>schedule(s,"zero","lay",0,1),"zero count");
 reject(()=>schedule(s,"fraction","lay",0.5,1),"fractional count");
 reject(()=>schedule(s,"past","lay",1,0),"nonfuture scheduling");
 reject(()=>advance(s,0),"nonmonotonic clock");
 reject(()=>e.command(s,{kind:"advance",to:1,expected_revision:1}),"stale revision");
 reject(()=>cmd(s,{kind:"schedule",job:{id:"sourceA",rule:"lay",count:1,due:1,authority:"OBS-00086"}}),"unapproved evidence");
 reject(()=>schedule(s,"over","attach3",3,1),"host and parasite capacity");
 reject(()=>e.initial({...counts,attached:1}),"invalid initial occupancy");
 a(JSON.stringify(e.replay(counts,rel.journal))===JSON.stringify(rel),"deterministic JSON journal replay");
 const tampered=JSON.parse(JSON.stringify(rel.journal));tampered.at(-1).results=[];reject(()=>e.replay(counts,tampered),"journal discrepancy detection");
 return passed;
}
console.log(JSON.stringify({passed:tests()},null,2));
