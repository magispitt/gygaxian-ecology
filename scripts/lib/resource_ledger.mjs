// GE-RESOURCE-1: reusable conditional resource accounting, not ecological proof.
import assert from 'node:assert/strict';
export const SCHEMA='GE-RESOURCE-1';
export const UNITS=['kg_live_wet','kg_edible_wet','kg_dry','kg_edible_opportunity','MJ','individual','m3','km2','gp','creator_day','worker_day','litre','unit'];
const n=(x,label)=>assert.ok(Number.isFinite(x)&&x>=0,label);
const near=(a,b,label)=>assert.ok(Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b)),label+': '+a+' != '+b);
function index(rows,name){assert.ok(Array.isArray(rows),name);const m=new Map();for(const x of rows){assert.ok(typeof x.id==='string'&&x.id.length&&!m.has(x.id),name+' duplicate/missing id '+x.id);m.set(x.id,x);}return m;}
const get=(m,id,label)=>{assert.ok(m.has(id),label+' unknown '+id);return m.get(id);};
export function validateResourceLedger(l) {
 assert.equal(l.schema,SCHEMA);assert.ok(l.scenario_id&&l.exclusive_set&&l.census_ref);
 const sources=index(l.sources,'sources'),regions=index(l.regions,'regions'),habitats=index(l.habitats,'habitats'),pop=index(l.populations,'populations'),res=index(l.resources,'resources'),accounts=index(l.accounts,'accounts'),access=index(l.access,'access'),parameters=index(l.parameters,'parameters'),deps=index(l.dependencies,'dependencies'),holds=index(l.holds,'holds');
 const prov=x=>{assert.ok(Array.isArray(x.provenance)&&x.provenance.length,'provenance '+x.id);for(const id of x.provenance)get(sources,id,'source');};
 for(const x of sources.values())assert.ok(x.ref&&x.evidence,'source reference/status');
 for(const x of [...regions.values(),...habitats.values(),...pop.values(),...res.values(),...accounts.values(),...access.values(),...parameters.values(),...deps.values(),...holds.values()])prov(x);
 for(const x of habitats.values()){get(regions,x.region_id,'habitat region');if(x.area_km2!==null)n(x.area_km2,'habitat area');}
 for(const x of pop.values()){assert.ok(x.role&&x.unit&&UNITS.includes(x.unit),'population role/unit');if(x.quantity!==null)n(x.quantity,'population quantity');if(x.habitat_id!==null)get(habitats,x.habitat_id,'population habitat');}
 for(const x of res.values()){assert.ok(UNITS.includes(x.unit)&&['physical','opportunity','service'].includes(x.kind),'resource unit/kind');if(x.kind==='opportunity')assert.equal(x.unit,'kg_edible_opportunity');}
 const stockKeys=new Set();
 for(const x of accounts.values()){get(res,x.resource_id,'account resource');get(habitats,x.habitat_id,'account habitat');if(x.population_id!==null)get(pop,x.population_id,'account owner');assert.ok(x.stock_key&&!stockKeys.has(x.stock_key),'duplicated physical stock account');stockKeys.add(x.stock_key);}
 for(const x of access.values()){get(habitats,x.from_habitat,'access source');get(habitats,x.to_habitat,'access destination');get(res,x.resource_id,'access resource');assert.ok(['verified','provisional','unresolved','excluded'].includes(x.status));if(x.capacity_per_period!==null)n(x.capacity_per_period,'access capacity');}
 for(const x of parameters.values()){assert.ok(x.unit&&x.status);for(const k of ['lower','value','upper'])assert.ok(x[k]===null||Number.isFinite(x[k]),'parameter '+k);if(x.value!==null){assert.ok(x.lower===null||x.value>=x.lower);assert.ok(x.upper===null||x.value<=x.upper);}if(x.lower!==null&&x.upper!==null)assert.ok(x.lower<=x.upper);}
 for(const x of deps.values()){if(x.population_id!==null)get(pop,x.population_id,'dependency population');if(x.resource_id!==null)get(res,x.resource_id,'dependency resource');assert.ok(x.status&&x.note);}
 for(const x of holds.values())assert.ok(x.status&&x.note,'hold incomplete');
 const periods=index(l.periods,'periods'),last=new Map(),allFlowIds=new Set(),stats=[];let priorOrdinal=-1;
 for(const p of periods.values()){
  assert.ok(Number.isInteger(p.ordinal)&&p.ordinal===priorOrdinal+1,'ordered contiguous periods');priorOrdinal=p.ordinal;n(p.days,'period days');assert.ok(p.days>0&&p.season,'season');
  const rows=index(p.stocks,'stocks'),demands=index(p.demands,'demands'),net=new Map(),throughput=new Map(),filled=new Map(),usage=new Map(),productionKeys=new Set();
  assert.equal(rows.size,accounts.size,'account rows must include explicit zero or held account');
  for(const row of rows.values()){
   get(accounts,row.id,'stock account');for(const k of ['opening','production','closing'])n(row[k],k+' '+row.id);
   assert.ok(Array.isArray(row.losses));for(const loss of row.losses){n(loss.amount,'loss');assert.ok(loss.reason,'loss reason');}
   if(row.production>0){assert.ok(row.production_ref&&!productionKeys.has(row.production_ref),'duplicate/missing production reference');productionKeys.add(row.production_ref);prov(row);}
   if(last.has(row.id))near(row.opening,last.get(row.id),'season stock continuity '+row.id);
   net.set(row.id,row.opening+row.production-row.losses.reduce((s,x)=>s+x.amount,0));throughput.set(row.id,row.opening+row.production+row.losses.reduce((s,x)=>s+x.amount,0));
  }
  const delta=(id,x)=>{get(rows,id,'flow account');net.set(id,net.get(id)+x);throughput.set(id,throughput.get(id)+Math.abs(x));};
  const flow=(x)=>{assert.ok(x.id&&!allFlowIds.has(x.id),'duplicate flow id');allFlowIds.add(x.id);prov(x);};
  const route=(x,from,to,resource,amount)=>{const a=get(access,x.access_id,'access');assert.ok(['verified','provisional'].includes(a.status),'unavailable route');assert.equal(a.from_habitat,from);assert.equal(a.to_habitat,to);assert.equal(a.resource_id,resource);const v=(usage.get(a.id)||0)+amount;usage.set(a.id,v);if(a.capacity_per_period!==null)assert.ok(v<=a.capacity_per_period+1e-8*Math.max(1,a.capacity_per_period),'access capacity exceeded');};
  for(const x of p.transfers){flow(x);n(x.amount,'transfer');const a=get(accounts,x.from,'transfer from'),b=get(accounts,x.to,'transfer to');assert.notEqual(a.id,b.id);assert.equal(a.resource_id,b.resource_id,'transfer unit/resource mismatch');route(x,a.habitat_id,b.habitat_id,a.resource_id,x.amount);delta(a.id,-x.amount);delta(b.id,x.amount);}
  for(const x of p.conversions){flow(x);n(x.input,'conversion input');n(x.output,'conversion output');n(x.yield,'conversion yield');const a=get(accounts,x.from,'conversion from'),b=get(accounts,x.to,'conversion to');assert.notEqual(a.id,b.id);assert.equal(a.habitat_id,b.habitat_id,'conversion requires co-location');const ar=get(res,a.resource_id,'conversion input resource'),br=get(res,b.resource_id,'conversion output resource');assert.notEqual(ar.kind,'opportunity','opportunity is not physical stock');assert.notEqual(br.kind,'opportunity');assert.ok(x.basis&&x.basis===br.unit+'/'+ar.unit,'conversion unit basis');near(x.output,x.input*x.yield,'conversion yield');if(ar.unit.startsWith('kg_')&&br.unit.startsWith('kg_'))assert.ok(x.yield<=1,'mass creation');delta(a.id,-x.input);delta(b.id,x.output);}
  for(const x of demands.values()){const owner=get(pop,x.population_id,'demand population');get(habitats,x.habitat_id,'demand habitat');assert.equal(owner.habitat_id,x.habitat_id);const r=get(res,x.resource_id,'demand resource');assert.notEqual(r.kind,'opportunity','opportunity cannot satisfy physical demand');if(x.required!==null)n(x.required,'demand');prov(x);filled.set(x.id,0);}
  for(const x of p.allocations){flow(x);n(x.amount,'allocated');const a=get(accounts,x.account_id,'allocation account'),d=get(demands,x.demand_id,'allocation demand');assert.equal(a.resource_id,d.resource_id,'allocation unit/resource mismatch');assert.ok(d.required!==null,'unknown demand cannot be certified');route(x,a.habitat_id,d.habitat_id,a.resource_id,x.amount);delta(a.id,-x.amount);filled.set(d.id,filled.get(d.id)+x.amount);}
  let maxResidual=0,unknown=0,unmet=0;
  for(const row of rows.values()){assert.ok(Math.abs(net.get(row.id)-row.closing)<=1e-8+1e-10*Math.max(1,throughput.get(row.id)),'stock balance '+p.id+' '+row.id+' residual '+(net.get(row.id)-row.closing));maxResidual=Math.max(maxResidual,Math.abs(net.get(row.id)-row.closing));last.set(row.id,row.closing);}
  for(const d of demands.values()){const f=filled.get(d.id);near(d.satisfied,f,'demand satisfaction '+d.id);if(d.required===null){assert.equal(d.unmet,null);unknown++;}else{n(d.unmet,'unmet');near(d.required,f+d.unmet,'demand balance');if(d.unmet>1e-8*Math.max(1,d.required))unmet++;}}
  stats.push({period:p.id,stock_rows:rows.size,demands:demands.size,unmet_demands:unmet,unknown_demands:unknown,max_residual:maxResidual});
 }
 return {periods:stats,unresolved_holds:l.holds.length,all_finite_demands_met:stats.every(x=>x.unmet_demands===0&&x.unknown_demands===0)};
}
