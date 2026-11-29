// V64 consolidated synthetic engine. Run node scripts/population_engine_v64.mjs.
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
function fixture(){
 const st=(id,identity,stage,state="ordinary",region="west",sex="unknown")=>({id,identity,stage,state,region,sex,ageBand:stage});
 const stocks=[st("female","animal","adult","ordinary","west","female"),st("male","animal","adult","ordinary","west","male"),st("egg","animal","egg"),st("young","animal","juvenile"),st("changed","animal","adult","changed","west","male"),st("east","animal","adult","ordinary","east","male"),...Array.from({length:4},(_,i)=>st("host"+i,"host","adult","load"+i)),st("free","parasite","egg","free"),st("attached","parasite","egg","attached"),st("emerged","parasite","adult")];
 const tr=(from,to,factor=1)=>({kind:"transfer",from,to,factor}),cr=(to,factor=1,cause="birth")=>({kind:"create",to,factor,cause}),de=(from,factor=1,cause="death")=>({kind:"destroy",from,factor,cause}),r=(id,legs,reserve=[])=>({id,authority:"SYNTHETIC:"+id,legs,reserve});
 const rules=[r("lay",[cr("egg",3)],[{stock:"female",factor:1}]),r("hatch",[tr("egg","young")]),r("egg_loss",[de("egg")]),r("mature",[tr("young","female")]),r("convert",[tr("male","changed")]),r("migrate",[tr("male","east")]),r("terminal",[de("male"),cr("egg",2)]),r("female_death",[de("female")]),r("attach1",[tr("host0","host1"),tr("free","attached")]),r("attach3",[tr("host0","host3"),tr("free","attached",3)]),r("partial",[tr("host3","host2"),tr("attached","emerged")]),r("release2",[tr("host2","host0"),tr("attached","emerged",2)]),r("fatal3",[de("host3"),tr("attached","emerged",3)]),r("bad_host",[de("host3")]),r("immigrate",[cr("male",1,"immigration")]),r("emigrate",[de("male",1,"emigration")])];
 return {config:{scope:"synthetic",stocks,rules,occupancy:[{occupant:"attached",bins:[0,1,2,3].map(load=>({host:"host"+load,load}))}]},counts:{female:2,male:2,egg:2,young:1,changed:0,east:0,host0:2,host1:0,host2:0,host3:0,free:6,attached:0,emerged:0}};
}
function tests(){
 const {config,counts}=fixture(),e=engine(config),s=e.initial(counts),out=[];const a=(v,k)=>{if(!v)throw Error(k);out.push(k)},bad=(f,k)=>{let b=false;try{f()}catch{b=true}a(b,k)};
 const ev=(rule,count=1,id=rule)=>({rule,count,id,authority:"SYNTHETIC:"+rule}),cmd=(s,c)=>e.command(s,{...c,expected_revision:s.revision}),imm=(s,events,cancel_ids=[])=>cmd(s,{kind:"immediate",events,cancel_ids}),sched=(s,rule,count,due,id=rule)=>cmd(s,{kind:"schedule",job:{...ev(rule,count,id),due}}),adv=(s,to)=>cmd(s,{kind:"advance",to}),acc=(s,k)=>s.journal.at(-1).results.at(-1).accounting[k];
 let b=imm(s,[ev("lay",2)]);a(b.counts.egg===8&&acc(b,"animal").birth===6,"natal output");b=imm(b,[ev("hatch",4),ev("egg_loss",2)]);a(b.counts.egg===2&&b.counts.young===5&&acc(b,"animal").birth===0&&acc(b,"animal").death===2&&acc(b,"animal").transferred===4,"hatch vs death");b=imm(b,[ev("mature",3)]);a(b.counts.female===5&&acc(b,"animal").net===0,"maturation");
 let m=imm(s,[ev("convert"),ev("migrate")]);a(m.counts.male===0&&m.counts.changed===1&&m.counts.east===1&&acc(m,"animal").net===0,"conversion and spatial transfer");
 let t=imm(s,[ev("terminal",2)]);a(t.counts.male===0&&t.counts.egg===6&&acc(t,"animal").birth===4&&acc(t,"animal").death===2,"terminal birth");
 let mig=imm(s,[ev("immigrate",2),ev("emigrate")]);a(acc(mig,"animal").immigration===2&&acc(mig,"animal").emigration===1&&acc(mig,"animal").birth===0&&acc(mig,"animal").death===0,"boundary flows distinct");
 let l=sched(s,"lay",2,4);a(l.counts.egg===2,"no early birth");bad(()=>sched(l,"lay",1,5,"lay2"),"exclusive parent reservation");bad(()=>imm(l,[ev("female_death")]),"reserved mortality requires explicit cancellation");
 let red=cmd(l,{kind:"reduce",id:"lay",count:1});a(red.pending[0].count===1,"partial cancellation");let loss=imm(red,[ev("female_death")]);a(loss.counts.female===1,"unreserved mortality");loss=adv(loss,4);a(loss.counts.egg===5&&acc(loss,"animal").birth===3,"reduced scheduled cohort");
 let killed=imm(l,[ev("female_death")],["lay"]);a(killed.pending.length===0&&killed.counts.female===1,"atomic cancellation and mortality");bad(()=>sched(killed,"lay",1,5),"cancelled ID replay");
 const before=JSON.stringify(l);bad(()=>imm(l,[ev("female_death",3)],["lay"]),"failed cancellation/mortality batch");a(JSON.stringify(l)===before,"rollback retains reservations");
 bad(()=>imm(s,[ev("lay",2),ev("hatch",3)]),"cannot spend newborn in same batch");bad(()=>imm(s,[ev("convert",2),ev("migrate")]),"opening stock double spend");bad(()=>imm(s,[ev("lay",2),ev("lay",1,"lay2")]),"same tick parent reservation");
 let timed=sched(s,"lay",2,4);timed=adv(timed,3);a(timed.counts.egg===2,"before due");timed=adv(timed,4);a(timed.counts.egg===8,"due birth");timed=sched(timed,"hatch",4,6);timed=adv(timed,6);a(timed.counts.young===5&&acc(timed,"animal").birth===0,"delayed hatch");
 let h=imm(s,[ev("attach3"),ev("attach1")]);a(h.counts.host3===1&&h.counts.host1===1&&h.counts.attached===4&&acc(h,"host").net===0&&acc(h,"parasite").birth===0,"heterogeneous occupancy");let partial=imm(h,[ev("partial")]);a(partial.counts.host2===1&&partial.counts.attached===3,"partial emergence");let rel=imm(partial,[ev("release2")]);a(rel.counts.host0===1&&rel.counts.attached===1&&rel.counts.emerged===3,"host release");
 let fat=imm(h,[ev("fatal3")]);a(acc(fat,"host").death===1&&acc(fat,"parasite").death===0&&fat.counts.emerged===3,"fatal emergence");bad(()=>imm(h,[ev("bad_host")]),"orphaned occupants");
 bad(()=>sched(s,"attach3",3,1),"capacity reservation");bad(()=>sched(s,"lay",1,0),"nonfuture scheduling");bad(()=>adv(s,0),"nonmonotonic clock");bad(()=>imm(s,[ev("hatch",0)]),"zero");bad(()=>imm(s,[ev("hatch",1.5)]),"fractional");bad(()=>imm(s,[ev("hatch",-1)]),"negative");bad(()=>imm(s,[ev("lay",Number.MAX_SAFE_INTEGER)]),"overflow");bad(()=>imm(s,[{...ev("lay"),authority:"OBS-00086"}]),"source authority blocked");bad(()=>imm(s,[ev("missing")]),"unknown rule");bad(()=>e.command(s,{kind:"advance",to:1,expected_revision:1}),"stale revision");bad(()=>e.initial({...counts,attached:1}),"initial occupancy");bad(()=>e.initial({...counts,egg:-1}),"negative stock");
 bad(()=>engine({...config,stocks:[...config.stocks,{...config.stocks[0],id:"duplicate"}]}),"duplicate partition");bad(()=>engine({...config,rules:[...config.rules,{id:"invalid",authority:"SYNTHETIC:invalid",legs:[{kind:"transfer",from:"female",to:"host0",factor:1}]}]}),"cross identity transfer");bad(()=>engine({...config,scope:"catalogue"}),"catalogue config blocked");
 a(JSON.stringify(e.replay(counts,loss.journal))===JSON.stringify(loss),"journal replay");let tam=JSON.parse(JSON.stringify(loss.journal));tam.at(-1).results=[];bad(()=>e.replay(counts,tam),"journal discrepancy");
 let pending=sched(h,"bad_host",1,2);let snap=JSON.stringify(pending);bad(()=>adv(pending,2),"scheduled occupancy failure");a(JSON.stringify(pending)===snap,"failed advance rollback");
 return out;
}
console.log(JSON.stringify({passed:tests()},null,2));
