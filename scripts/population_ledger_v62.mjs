// V62 synthetic-only prototype. Run: node scripts/population_ledger_v62.mjs
function makeEngine(definitions,rules,occupancies){
 const fail=m=>{throw Error(m);},assert=(v,m)=>{if(!v)fail(m);},int=n=>Number.isSafeInteger(n)&&n>=0;
 const add=(a,b)=>{const n=a+b;assert(Number.isSafeInteger(n),"integer overflow");return n;};
 const validId=s=>typeof s==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]*$/.test(s);
 const defs=new Map(),keys=new Set();
 for(const d of definitions){assert(validId(d.id)&&!defs.has(d.id)&&["synthetic"].includes(d.scope),"invalid stock definition");for(const k of ["identity","region","stage","state"])assert(validId(d[k]),"invalid partition axis");const key=JSON.stringify([d.identity,d.region,d.stage,d.state]);assert(!keys.has(key),"overlapping stock tuple");keys.add(key);defs.set(d.id,{...d});}
 const ruleMap=new Map();
 for(const r of rules){assert(validId(r.id)&&!ruleMap.has(r.id)&&r.authority===`SYNTHETIC:${r.id}`&&r.scope==="synthetic"&&Array.isArray(r.legs)&&r.legs.length,"invalid rule authority");const checkLeg=l=>{assert(["create","destroy","transfer"].includes(l.kind)&&Number.isSafeInteger(l.factor)&&l.factor>0,"invalid leg");const from=defs.get(l.from),to=defs.get(l.to);if(l.kind==="transfer"){assert(from&&to&&from.id!==to.id&&from.identity===to.identity,"transfer must conserve identity");}else if(l.kind==="create")assert(l.from==null&&to,"invalid creation");else assert(from&&l.to==null,"invalid destruction");};
 for(const l of r.legs)checkLeg(l);for(const p of r.requires||[])assert(defs.has(p.stock)&&Number.isSafeInteger(p.per_unit)&&p.per_unit>0,"invalid prerequisite");
 ruleMap.set(r.id,{...r,legs:r.legs.map(l=>({...l})),requires:(r.requires||[]).map(p=>({...p}))});}
 for(const c of occupancies){const a=defs.get(c.host),b=defs.get(c.occupant);assert(a&&b&&a.identity!==b.identity&&a.region===b.region&&Number.isSafeInteger(c.capacity)&&c.capacity>0,"invalid occupancy");}
 const constraints=occupancies.map(c=>({...c}));
 function validate(s){assert(int(s.revision)&&Array.isArray(s.applied)&&s.applied.every(validId)&&new Set(s.applied).size===s.applied.length,"invalid journal");const keys=Object.keys(s.counts);assert(keys.length===defs.size&&keys.every(k=>defs.has(k)&&int(s.counts[k])),"invalid counts");for(const c of constraints){const max=s.counts[c.host]*c.capacity;assert(Number.isSafeInteger(max)&&s.counts[c.occupant]<=max&&s.counts[c.occupant]>=s.counts[c.host],"occupancy invariant");}return s;}
 function initial(counts){return validate({revision:0,counts:{...counts},applied:[]});}
 function transact(s,batch){
  validate(s);assert(batch&&batch.expected_revision===s.revision&&Array.isArray(batch.events)&&batch.events.length>0,"stale or empty batch");
  const used=new Set(s.applied),debits=new Map(),credits=new Map(),accounting=new Map();
  const inc=(m,k,n)=>m.set(k,add(m.get(k)||0,n));
  const record=(id,kind,n)=>{const a=accounting.get(id)||{created:0,destroyed:0,net:0};a[kind]=add(a[kind],n);accounting.set(id,a);};
  for(const e of batch.events){assert(e&&validId(e.id)&&!used.has(e.id)&&Number.isSafeInteger(e.count)&&e.count>0,"invalid or replayed event");used.add(e.id);const r=ruleMap.get(e.rule_id);assert(r&&r.authority===e.authority,"unapproved rule or evidence authority");for(const p of r.requires){const n=p.per_unit*e.count;assert(Number.isSafeInteger(n)&&s.counts[p.stock]>=n,"missing prerequisite");}
   for(const l of r.legs){const n=l.factor*e.count;assert(Number.isSafeInteger(n),"leg overflow");if(l.from)inc(debits,l.from,n);if(l.to)inc(credits,l.to,n);if(l.kind==="create")record(defs.get(l.to).identity,"created",n);if(l.kind==="destroy")record(defs.get(l.from).identity,"destroyed",n);}
  }
  const counts={};for(const id of defs.keys()){const debit=debits.get(id)||0;assert(debit<=s.counts[id],"insufficient opening stock "+id);counts[id]=add(s.counts[id]-debit,credits.get(id)||0);}
  const next=validate({revision:add(s.revision,1),counts,applied:[...used]});
  const oldTotals=new Map(),newTotals=new Map();for(const [id,d] of defs){inc(oldTotals,d.identity,s.counts[id]);inc(newTotals,d.identity,counts[id]);}
  for(const id of oldTotals.keys()){const a=accounting.get(id)||{created:0,destroyed:0,net:0};a.net=add(a.created,-a.destroyed);assert(add(oldTotals.get(id),a.net)===newTotals.get(id),"identity balance mismatch");accounting.set(id,a);}
  return {state:next,accounting:Object.fromEntries(accounting)};
 }
 return {initial,transact};
}
function fixture(){
 const stock=(id,identity,stage,state="ordinary",region="west")=>({id,identity,region,stage,state,scope:"synthetic"});
 const defs=[stock("adult","animal","adult"),stock("egg","animal","egg"),stock("juvenile","animal","juvenile"),stock("changed","animal","adult","changed"),stock("east","animal","adult","ordinary","east"),stock("host_free","host","adult","free"),stock("host_occupied","host","adult","occupied"),stock("parasite_free","parasite","egg","free"),stock("parasite_attached","parasite","egg","attached"),stock("parasite_young","parasite","juvenile")];
 const tr=(from,to,factor=1)=>({kind:"transfer",from,to,factor}),cr=(to,factor=1)=>({kind:"create",to,factor}),de=(from,factor=1)=>({kind:"destroy",from,factor});
 const rule=(id,legs,requires=[])=>({id,scope:"synthetic",authority:`SYNTHETIC:${id}`,legs,requires});
 const rules=[rule("lay",[cr("egg",3)],[{stock:"adult",per_unit:1}]),rule("hatch",[tr("egg","juvenile")]),rule("egg_loss",[de("egg")]),rule("mature",[tr("juvenile","adult")]),rule("convert",[tr("adult","changed")]),rule("migrate",[tr("adult","east")]),rule("terminal_birth",[de("adult"),cr("egg",2)]),rule("attach",[tr("host_free","host_occupied"),tr("parasite_free","parasite_attached")]),rule("emerge",[tr("host_occupied","host_free"),tr("parasite_attached","parasite_young")]),rule("fatal_emerge",[de("host_occupied"),tr("parasite_attached","parasite_young")]),rule("bad_host_loss",[de("host_occupied")])];
 const occupancy=[{host:"host_occupied",occupant:"parasite_attached",capacity:1}];
 const counts={adult:5,egg:2,juvenile:1,changed:0,east:0,host_free:3,host_occupied:0,parasite_free:4,parasite_attached:0,parasite_young:0};
 return {defs,rules,occupancy,counts};
}
function tests(){
 const x=fixture(),engine=makeEngine(x.defs,x.rules,x.occupancy),s=engine.initial(x.counts);let pass=[];
 const a=(v,name)=>{if(!v)throw Error(name);pass.push(name);};
 const reject=(fn,name)=>{let caught=false;try{fn();}catch{caught=true;}a(caught,name);};
 const ev=(rule_id,count=1,id=rule_id)=>({id,rule_id,count,authority:`SYNTHETIC:${rule_id}`});
 const tx=(s,...events)=>engine.transact(s,{expected_revision:s.revision,events});
 let b=tx(s,ev("lay",2));a(b.state.counts.egg===8&&b.state.counts.adult===5&&b.accounting.animal.created===6,"gross natal output");
 let c=tx(b.state,ev("hatch",4),ev("egg_loss",2));a(c.state.counts.egg===2&&c.state.counts.juvenile===5&&c.accounting.animal.destroyed===2&&c.accounting.animal.created===0,"hatching versus egg mortality");
 let m=tx(c.state,ev("mature",3));a(m.state.counts.adult===8&&m.state.counts.juvenile===2&&m.accounting.animal.net===0,"recruitment conserved");
 let k=tx(s,ev("convert",2),ev("migrate",1));a(k.state.counts.adult===2&&k.state.counts.changed===2&&k.state.counts.east===1&&k.accounting.animal.net===0,"conversion and migration conserved");
 let t=tx(s,ev("terminal_birth",2));a(t.state.counts.adult===3&&t.state.counts.egg===6&&t.accounting.animal.created===4&&t.accounting.animal.destroyed===2&&t.accounting.animal.net===2,"terminal death plus offspring");
 let h=tx(s,ev("attach",2));a(h.state.counts.host_occupied===2&&h.state.counts.parasite_attached===2&&h.accounting.host.net===0&&h.accounting.parasite.net===0,"host occupancy is not host creation");
 let e=tx(h.state,ev("emerge"),ev("fatal_emerge"));a(e.state.counts.host_free===2&&e.state.counts.host_occupied===0&&e.state.counts.parasite_young===2&&e.accounting.host.net===-1&&e.accounting.parasite.net===0,"host survival and parasite recruitment separate");
 reject(()=>tx(h.state,ev("bad_host_loss")),"orphaned parasite rejected");
 const snapshot=JSON.stringify(s);reject(()=>tx(s,ev("convert",4),ev("migrate",2)),"double spend opening stock");a(JSON.stringify(s)===snapshot,"atomic rollback leaves input untouched");
 reject(()=>tx(s,ev("lay",1),ev("hatch",3)),"cannot spend newborn in same batch");
 reject(()=>tx(s,ev("attach",4)),"host capacity constrained");
 reject(()=>tx(s,ev("lay",6)),"parent availability prerequisite");
 reject(()=>tx(b.state,ev("lay")),"event replay blocked");
 reject(()=>engine.transact(s,{expected_revision:1,events:[ev("hatch")]}),"stale revision blocked");
 reject(()=>tx(s,{...ev("hatch"),authority:"OBS-00084"}),"catalogue evidence cannot authorize synthetic rule");
 reject(()=>tx(s,ev("unknown")),"unapproved rule blocked");
 reject(()=>tx(s,ev("hatch",0)),"zero event count");
 reject(()=>tx(s,ev("hatch",1.5)),"fractional count");
 reject(()=>tx(s,ev("hatch",-1)),"negative count");
 reject(()=>tx(s,ev("lay",Number.MAX_SAFE_INTEGER)),"excess count");
 reject(()=>engine.initial({...x.counts,egg:-1}),"invalid initial stock");
 reject(()=>engine.initial({...x.counts,host_occupied:1}),"occupied host without parasite");
 reject(()=>makeEngine([...x.defs,{...x.defs[0],id:"duplicate"}],x.rules,x.occupancy),"duplicate partition tuple");
 reject(()=>makeEngine(x.defs,[...x.rules,{id:"invalid",scope:"synthetic",authority:"SYNTHETIC:invalid",legs:[{kind:"transfer",from:"adult",to:"host_free",factor:1}]}],x.occupancy),"cross identity transfer rejected");
 reject(()=>makeEngine(x.defs,[{...x.rules[0],authority:"OBS-00086"}],x.occupancy),"source authority not synthetic");
 reject(()=>engine.initial({...x.counts,extra:1}),"unknown stock");
 return pass;
}
console.log(JSON.stringify({passed:tests()},null,2));
