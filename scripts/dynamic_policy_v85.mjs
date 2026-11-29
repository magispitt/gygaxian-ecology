// V85 synthetic policy and independent escrow contract. Run node scripts/dynamic_policy_v85.mjs
import fs from 'node:fs';
function model(config){
 const ok=(v,m)=>{if(!v)throw Error(m)},nat=x=>Number.isSafeInteger(x)&&x>=0,pos=x=>nat(x)&&x>0,add=(a,b)=>{const c=a+b;ok(nat(c),"overflow/negative");return c},mul=(a,b)=>{const c=a*b;ok(nat(c),"overflow");return c},copy=x=>JSON.parse(JSON.stringify(x)),keys=["females","males","youngFemale","youngMale","predators"];
 const c=copy(config);ok(c.scope==="synthetic"&&c.assumption==="bounded_counted_foodweb"&&c.period==="day","scope");
 for(const k of ["plantCapacity","plantReserve","meatCapacity","plantRenewal","plantPerPrey","meatPerPredator","ediblePerKill","birthPlantCost","maxPairs","maxHuntsPerPredator","maxMaturePerSex","maxBoundaryDeaths","maxPopulation"])ok(nat(c[k]),"parameter "+k);
 ok(c.plantReserve<=c.plantCapacity&&pos(c.plantPerPrey)&&pos(c.meatPerPredator)&&pos(c.ediblePerKill)&&c.maxPopulation<=1000&&c.maxBoundaryDeaths<=1000,"bounds");
 const total=p=>keys.reduce((s,k)=>add(s,p[k]),0),prey=p=>keys.slice(0,4).reduce((s,k)=>add(s,p[k]),0);
 function initial(p,plants,meat){ok(Object.keys(p).length===keys.length&&keys.every(k=>nat(p[k]))&&total(p)<=c.maxPopulation&&nat(plants)&&plants>=c.plantReserve&&plants<=c.plantCapacity&&nat(meat)&&meat<=c.meatCapacity,"initial");return {scope:"synthetic_only",tick:0,population:copy(p),plants,meat,journal:[]};}
 function step(s){
  ok(s.scope==="synthetic_only"&&nat(s.tick)&&s.journal.length===s.tick,"state");const p=copy(s.population),opening=copy(p),renewed=add(s.plants,c.plantRenewal),available=Math.min(c.plantCapacity,renewed),plantSpill=renewed-available,loss={females:0,males:0,youngFemale:0,youngMale:0,predators:0};let deaths=0;
  // Explicit deterministic boundary cull: juvenile males, juvenile females, adult males, adult females.
  // Not a physiological model: assumes deaths before maintenance and no edible salvage.
  let deficit=Math.max(0,mul(prey(p),c.plantPerPrey)-(available-c.plantReserve));
  for(const k of ["youngMale","youngFemale","males","females"]){if(deficit===0)break;const n=Math.min(p[k],Math.ceil(deficit/c.plantPerPrey));p[k]-=n;loss[k]+=n;deaths+=n;deficit=Math.max(0,deficit-n*c.plantPerPrey);}
  // Predation limited to adult males, never consumes newborns. Predator deaths at boundary are chosen
  // before maintenance using feasible harvest capacity; integer search, maximal survivors.
  let survivors=p.predators,hunts=0;
  for(;survivors>=0;survivors--){const demand=mul(survivors,c.meatPerPredator),need=Math.max(0,demand-s.meat),h=Math.ceil(need/c.ediblePerKill);
   if(demand<=c.meatCapacity&&h<=p.males&&h<=mul(survivors,c.maxHuntsPerPredator)){hunts=h;break;}}
  loss.predators=p.predators-survivors;deaths+=loss.predators;p.predators=survivors;
  if(deaths>c.maxBoundaryDeaths)return {status:"blocked_boundary_death_limit",state:null,proposedDeaths:loss};
  const afterBoundary=copy(p),plantMaintenance=mul(prey(p),c.plantPerPrey),meatMaintenance=mul(p.predators,c.meatPerPredator);
  // All harvest and parent claims drawn from opening survivors; mature only opening juveniles.
  const pairs=Math.min(c.maxPairs,p.females,p.males-hunts,c.birthPlantCost===0?c.maxPairs:Math.floor((available-c.plantReserve-plantMaintenance)/c.birthPlantCost),Math.max(0,Math.floor((c.maxPopulation-total(p)+hunts)/2)));
  const mf=Math.min(p.youngFemale,c.maxMaturePerSex),mm=Math.min(p.youngMale,c.maxMaturePerSex);
  p.males-=hunts;p.females+=mf;p.males+=mm;p.youngFemale=p.youngFemale-mf+pairs;p.youngMale=p.youngMale-mm+pairs;
  const birthCost=mul(pairs,c.birthPlantCost),plants=available-plantMaintenance-birthCost,harvest=mul(hunts,c.ediblePerKill),meatGross=add(s.meat,harvest),meatSpill=Math.max(0,meatGross-c.meatCapacity),meat=Math.min(meatGross,c.meatCapacity)-meatMaintenance;
  ok(plants>=c.plantReserve&&nat(meat)&&total(p)<=c.maxPopulation&&keys.every(k=>nat(p[k])),"stock balance");
  ok(prey(p)===prey(opening)-Object.entries(loss).filter(([k])=>k!=="predators").reduce((sum,[,n])=>sum+n,0)-hunts+2*pairs&&p.predators===opening.predators-loss.predators,"population conservation");
  const record={tick:s.tick,opening,afterBoundary,boundaryDeaths:loss,hunts,birthPairs:pairs,births:2*pairs,matureFemale:mf,matureMale:mm,plantRenewal:c.plantRenewal,plantSpill,plantMaintenance,birthCost,harvest,meatSpill,meatMaintenance,closing:copy(p),plants,meat};
  return {status:"committed_synthetic",state:{scope:"synthetic_only",tick:s.tick+1,population:p,plants,meat,journal:[...s.journal,record]}};
 }
 function simulate(p,plants,meat,horizon){ok(pos(horizon)&&horizon<=1000,"horizon");let s=initial(p,plants,meat),seen=new Map(),cycle=null,status="horizon_reached";
  const key=s=>JSON.stringify([keys.map(k=>s.population[k]),s.plants,s.meat]);
  for(let i=0;i<horizon;i++){const k=key(s);if(seen.has(k)){cycle={start:seen.get(k),length:s.tick-seen.get(k)};status="policy_cycle";break;}seen.set(k,s.tick);const o=step(s);if(!o.state){status=o.status;break;}s=o.state;}
  if(status==="horizon_reached"&&seen.has(key(s))){cycle={start:seen.get(key(s)),length:s.tick-seen.get(key(s))};status="policy_cycle";}
  return {status,cycle,state:s,capacity_proof:false,placement:"not_authorized"};
 }
 return {initial,step,simulate};
}
function escrow(config){
 const ok=(v,m)=>{if(!v)throw Error(m)},nat=x=>Number.isSafeInteger(x)&&x>=0,copy=x=>JSON.parse(JSON.stringify(x));
 const defs=new Map();for(const r of config.resources){ok(typeof r.id==="string"&&!defs.has(r.id)&&typeof r.unit==="string"&&nat(r.reserve)&&nat(r.capacity)&&r.reserve<=r.capacity,"resource");defs.set(r.id,r);}ok(config.scope==="synthetic","scope");
 function initial(stock){ok(Object.keys(stock).length===defs.size&&[...defs].every(([k,r])=>nat(stock[k])&&stock[k]>=r.reserve&&stock[k]<=r.capacity),"stock");return {stock:copy(stock),pending:[],used:[],tick:0};}
 function command(s,c){ok(nat(c.tick)&&c.tick>=s.tick,"time");const t=copy(s);t.tick=c.tick;
  const locked=k=>t.pending.reduce((n,j)=>n+(j.costs.find(x=>x.resource===k)?.amount||0),0);
  if(c.kind==="reserve"){ok(typeof c.id==="string"&&c.id&&!t.used.includes(c.id)&&nat(c.due)&&c.due>t.tick&&Array.isArray(c.costs),"reservation");const seen=new Set();
   for(const x of c.costs){const r=defs.get(x.resource);ok(r&&r.unit===x.unit&&!seen.has(x.resource)&&nat(x.amount)&&x.amount<=t.stock[x.resource]-r.reserve-locked(x.resource),"unknown/insufficient cost");seen.add(x.resource);}
   t.pending.push({id:c.id,due:c.due,costs:copy(c.costs)});t.used.push(c.id);
  }else if(c.kind==="cancel"||c.kind==="settle"){const j=t.pending.find(x=>x.id===c.id);ok(j,"unknown reservation");if(c.kind==="settle"){ok(j.due===t.tick&&c.syntheticReceipt==="confirmed_test_only","settlement timing/receipt");for(const x of j.costs)t.stock[x.resource]-=x.amount;}t.pending=t.pending.filter(x=>x.id!==c.id);
  }else if(c.kind==="spend"){const r=defs.get(c.resource);ok(r&&r.unit===c.unit&&nat(c.amount)&&c.amount<=t.stock[c.resource]-r.reserve-locked(c.resource),"spend reserved stock");t.stock[c.resource]-=c.amount;
  }else throw Error("command");
  ok(t.pending.every(j=>j.due>=t.tick),"overdue reservation must settle or cancel");return t;
 }
 return {initial,command};
}
function escrowFixture(f){const e=escrow(f.config);let s=e.initial(f.stock);for(const c of f.commands)s=e.command(s,c);return s;}
function tests(f,ef){const names=[],a=(v,n)=>{if(!v)throw Error(n);names.push(n)},bad=(fn,n)=>{let b=false;try{fn()}catch{b=true}a(b,n)},m=model(f.config),r=m.simulate(f.population,f.plants,f.meat,f.horizon),s=m.initial(f.population,f.plants,f.meat),first=m.step(s).state;
 a(first.journal[0].hunts===2&&first.journal[0].birthPairs===2,"opening male hunt and pair claims");
 a(first.population.males===3&&first.population.youngMale===2&&first.population.youngFemale===2,"maturation and natal balance");
 a(first.meat===2&&first.plants===16,"resource accounting");
 a(r.status==="policy_cycle"&&r.cycle.length>0,"deterministic cycle");
 a(r.capacity_proof===false,"not capacity proof");
 a(JSON.stringify(m.simulate(f.population,f.plants,f.meat,f.horizon))===JSON.stringify(r),"deterministic replay");
 const stressed={...f.config,plantRenewal:0,maxBoundaryDeaths:100};const b=model(stressed),starve=b.step(b.initial(f.population,2,0));a(starve.state.journal[0].boundaryDeaths.females===4&&starve.state.journal[0].boundaryDeaths.predators===2,"explicit boundary mortality");
 a(starve.state.journal[0].plantMaintenance===0&&starve.state.journal[0].harvest===0,"no maintenance or salvage from boundary deaths");
 const cap=model({...stressed,maxBoundaryDeaths:0});const init=cap.initial(f.population,2,0),snapshot=JSON.stringify(init);a(cap.step(init).state===null&&JSON.stringify(init)===snapshot,"death limit atomic block");
 bad(()=>model({...f.config,scope:"catalogue"}),"catalogue blocked");
 bad(()=>model({...f.config,ediblePerKill:null}),"unknown yield rejected");
 bad(()=>m.initial({...f.population,males:-1},20,0),"negative counts");
 const e=escrow(ef.config),es=e.initial(ef.stock),held=e.command(es,ef.commands[0]);
 a(held.stock.food===10&&held.pending.length===1,"reserve without debit");
 bad(()=>e.command(held,{kind:"spend",tick:1,resource:"food",unit:"kg",amount:5}),"cannot consume reserved stock");
 bad(()=>e.command(held,{...ef.commands[0],id:"birth2",costs:[{resource:"food",unit:"kg",amount:5}]}),"no double reserve");
 bad(()=>e.command(held,{...ef.commands[0],id:"unknown",costs:[{resource:"food",unit:"kg",amount:null}]}),"unknown cost cannot reserve");
 bad(()=>e.command(held,{...ef.commands[2],tick:1}),"early settlement blocked");
 bad(()=>e.command(held,{...ef.commands[2],syntheticReceipt:null}),"receipt required");
 a(escrowFixture(ef).stock.food===2,"settlement debits exactly once");
 const canceled=e.command(held,{kind:"cancel",id:"birth1",tick:1});a(e.command(canceled,{kind:"spend",tick:1,resource:"food",unit:"kg",amount:8}).stock.food===2,"cancellation frees reservation");
 bad(()=>e.command(canceled,{...ef.commands[0],tick:1,due:3}),"reservation ID replay");
 bad(()=>e.command(held,{kind:"spend",tick:3,resource:"food",unit:"kg",amount:0}),"overdue reservation blocked");
 return names;}
const f=JSON.parse(fs.readFileSync('research/reconciliation/dynamic_policy_fixture_v85.json','utf8')),e=JSON.parse(fs.readFileSync('research/reconciliation/delayed_escrow_fixture_v85.json','utf8'));if(JSON.stringify(model(f.input.config).simulate(f.input.population,f.input.plants,f.input.meat,f.input.horizon))!==JSON.stringify(f.expected)||JSON.stringify(escrowFixture(e.input))!==JSON.stringify(e.expected))throw Error('parity');console.log(tests(f.input,e.input));
