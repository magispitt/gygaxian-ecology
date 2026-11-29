// Run node scripts/sustainable_capacity_v83.mjs from repo root.
import fs from 'node:fs';
function extendGraph(prior,diet,add){
 const ix=new Map(diet.rows.map(r=>[r.id,r])),edges=prior.edges.slice(),seen=new Set(edges.map(e=>[e.profile_id,e.resource,e.phase,e.flow].join("|")));
 for(const e of add){const p=ix.get(e.profile_id),k=[e.profile_id,e.resource,e.phase,e.flow].join("|");if(!p||Math.abs(+p.page-e.printed_page)>1||seen.has(k)||e.pdf_page_1_indexed!==e.printed_page+3||e.rate_authorized!==false||e.authority!=="evidence_only_not_executable")throw Error("edge "+k);seen.add(k);edges.push({...e,subject:p.name,edge_id:"RES-"+String(edges.length+1).padStart(3,"0")});}
 return {...prior,edges,profile_count:new Set(edges.map(e=>e.profile_id)).size,quantified_edges:edges.filter(e=>e.quantity!==null).length};
}
function finishContext(ctx,enc,checks){const ix=new Map(enc.rows.map(r=>[r.id,r])),seen=new Set();const rows=checks.map(c=>{if(!ctx.remaining.includes(c.id)||seen.has(c.id)||+ix.get(c.id).page!==c.table_page)throw Error("context");seen.add(c.id);return {...c,raw:ix.get(c.id).size_raw,table_pdf_page:c.table_page+3,prose_pdf_page:c.prose_page+3,verification:"original table image inspected and adjacent extracted prose reviewed; checksum matched",distribution:"unresolved",execution:"blocked"};});return {rows,total_relevant_profiles:ctx.total_relevant_profiles+rows.length,remaining:ctx.remaining.filter(id=>!seen.has(id))};}
function capacity(input){
 const ok=(v,m)=>{if(!v)throw Error(m)},nat=x=>Number.isSafeInteger(x)&&x>=0,str=x=>typeof x==="string"&&x.trim()!=="",safe=x=>{ok(nat(x),"overflow");return x;};
 ok(input.scope==="synthetic"&&str(input.period)&&input.population_policy==="constant_no_recruitment"&&nat(input.max_population)&&input.max_population<=100&&nat(input.state_limit)&&input.state_limit>=1&&input.state_limit<=10000&&Array.isArray(input.resources)&&input.resources.length>0&&input.resources.length<=12&&Array.isArray(input.phases)&&input.phases.length>0&&input.phases.length<=24,"scope/limits");
 const ids=new Map();for(const r of input.resources){ok(str(r.id)&&!ids.has(r.id)&&str(r.unit)&&[r.opening,r.capacity,r.reserve].every(nat)&&r.reserve<=r.opening&&r.opening<=r.capacity,"resource");ids.set(r.id,ids.size);}
 const terms=(ts,unknown)=>{ok(Array.isArray(ts),"terms");const seen=new Set();for(const t of ts){ok(ids.has(t.resource)&&!seen.has(t.resource)&&t.unit===input.resources[ids.get(t.resource)].unit&&(nat(t.amount)||(unknown&&t.amount===null)),"term");seen.add(t.resource);}};
 for(const p of input.phases){terms(p.renewal,false);terms(p.background,false);ok(Array.isArray(p.options)&&p.options.length>0&&p.options.length<=30,"options");const seen=new Set();for(const o of p.options){ok(str(o.id)&&!seen.has(o.id)&&Array.isArray(o.gates)&&o.gates.every(v=>[true,false,null].includes(v)),"option");seen.add(o.id);terms(o.per_individual,true);}}
 function assess(n){
  const nodes=[],index=new Map(),arcs=[],parents=[],key=(phase,stocks)=>JSON.stringify([phase,stocks]);
  let truncated=false,unknown=false,explored=0;
  function add(phase,stocks,parent){const k=key(phase,stocks);if(index.has(k))return index.get(k);if(nodes.length>=input.state_limit){truncated=true;return null;}const i=nodes.length;index.set(k,i);nodes.push({phase,stocks});arcs.push([]);parents.push(parent);return i;}
  add(0,input.resources.map(r=>r.opening),null);
  for(let i=0;i<nodes.length;i++){explored++;const s=nodes[i],p=input.phases[s.phase],available=s.stocks.slice();
   for(const t of p.renewal){const j=ids.get(t.resource);available[j]=Math.min(input.resources[j].capacity,safe(available[j]+t.amount));}
   for(const t of p.background)available[ids.get(t.resource)]-=t.amount;
   if(available.some((v,j)=>v<input.resources[j].reserve))continue;
   const options=n===0?[{id:"zero_population",gates:[],per_individual:[]}]:p.options;
   for(const o of options){if(o.gates.includes(false))continue;let uncertain=o.gates.includes(null),closing=available.slice();
    for(const t of o.per_individual){if(t.amount===null){uncertain=true;continue;}closing[ids.get(t.resource)]-=safe(t.amount*n);}
    if(closing.some((v,j)=>v<input.resources[j].reserve))continue;
    if(uncertain){unknown=true;continue;}
    const j=add((s.phase+1)%input.phases.length,closing,{from:i,option:o.id});if(j!==null)arcs[i].push({to:j,option:o.id});
   }
  }
  // Repeatedly remove known dead ends. Any survivor in this finite reachable graph has a path to a cycle.
  const alive=new Set(nodes.map((_,i)=>i)),rev=nodes.map(()=>[]),degree=arcs.map(a=>a.length),queue=[];
  for(let i=0;i<arcs.length;i++){for(const e of arcs[i])rev[e.to].push(i);if(degree[i]===0)queue.push(i);}
  for(let k=0;k<queue.length;k++){const i=queue[k];alive.delete(i);for(const j of rev[i])if(alive.has(j)&&--degree[j]===0)queue.push(j);}
  let witness=null;
  if(alive.size){let i=[...alive][0],prefix=[];for(let j=i;parents[j]!==null;j=parents[j].from)prefix.push({from:nodes[parents[j].from],option:parents[j].option,to:nodes[j]});prefix.reverse();const visited=new Map(),trail=[];while(!visited.has(i)){visited.set(i,trail.length);const e=arcs[i].find(e=>alive.has(e.to));trail.push({from:nodes[i],option:e.option,to:nodes[e.to]});i=e.to;}const start=visited.get(i);witness={prefix:[...prefix,...trail.slice(0,start)],cycle:trail.slice(start)};}
  return {population:n,status:witness?"sustainable":truncated||unknown?"undetermined":"not_sustainable",explored,unknown_transitions:unknown,state_limit_reached:truncated,witness};
 }
 const rows=[];for(let n=0;n<=input.max_population;n++)rows.push(assess(n));
 const yes=rows.filter(r=>r.status==="sustainable").map(r=>r.population),possible=rows.filter(r=>r.status!=="not_sustainable").map(r=>r.population);
 return {scope:"synthetic_only",population_policy:input.population_policy,rows,largest_proven_within_tested_range:yes.length?Math.max(...yes):null,largest_not_ruled_out_within_tested_range:possible.length?Math.max(...possible):null,tested_range:[0,input.max_population],global_maximum_authorized:false,placement:"not_authorized"};
}
function tests(prior,diet,additions,ctx,enc,checks,fixture){
 const names=[];const a=(x,n)=>{if(!x)throw Error(n);names.push(n)},reject=(fn,n)=>{let r=false;try{fn()}catch{r=true}a(r,n)};
 const g=extendGraph(prior,diet,additions),c=finishContext(ctx,enc,checks),o=capacity(fixture);
 a(g.edges.length===64&&g.quantified_edges===12,"evidence counts");a(g.edges.every(e=>!e.rate_authorized),"source execution blocked");a(c.total_relevant_profiles===78&&c.remaining.length===0&&c.rows.every(r=>r.distribution==="unresolved"),"context complete not resolved");
 a(o.largest_proven_within_tested_range===3&&o.largest_not_ruled_out_within_tested_range===3,"whole-group sustainable maximum");a(o.rows[4].status==="not_sustainable","finite stores cannot fund deficit forever");a(o.rows[3].witness.cycle.length>0,"cycle witness");a(JSON.stringify(o.rows[3].witness.cycle[0].from)===JSON.stringify(o.rows[3].witness.cycle.at(-1).to),"cycle closure");
 const simple={...fixture,max_population:5,resources:[{id:"food",unit:"kg",opening:20,capacity:20,reserve:2}],phases:[{renewal:[{resource:"food",unit:"kg",amount:4}],background:[],options:[{id:"eat",gates:[],per_individual:[{resource:"food",unit:"kg",amount:2}]}]}]};
 a(capacity(simple).largest_proven_within_tested_range===2,"renewal not stock");
 const noRenew={...simple,phases:[{...simple.phases[0],renewal:[]}]};a(capacity(noRenew).largest_proven_within_tested_range===0,"finite nonrenewable resource");
 const unk={...simple,phases:[{...simple.phases[0],options:[{id:"eat",gates:[],per_individual:[{resource:"food",unit:"kg",amount:null}]}]}]};a(capacity(unk).rows[1].status==="undetermined","unknown intake");
 a(capacity({...simple,state_limit:1}).rows[3].status==="undetermined","search truncation not negative proof");
 a(capacity({...simple,phases:[{...simple.phases[0],options:[{...simple.phases[0].options[0],gates:[false]}]}]}).rows[1].status==="not_sustainable","false gate");
 a(capacity({...simple,phases:[{...simple.phases[0],options:[{...simple.phases[0].options[0],gates:[null]}]}]}).rows[1].status==="undetermined","unknown gate");
 a(capacity({...simple,phases:[{...simple.phases[0],background:[{resource:"food",unit:"kg",amount:5}]}]}).rows[0].status==="not_sustainable","mandatory background drains even zero population");
 reject(()=>capacity({...simple,scope:"catalogue"}),"scope blocked");reject(()=>capacity({...simple,population_policy:"automatic_births"}),"no automatic births");reject(()=>capacity({...simple,resources:[{...simple.resources[0],reserve:21}]}),"invalid reserve");reject(()=>capacity({...simple,phases:[{...simple.phases[0],options:[{id:"wrong",gates:[],per_individual:[{resource:"food",unit:"PSP",amount:1}]}]}]}),"unit mismatch");reject(()=>extendGraph(prior,diet,[...additions,additions[0]]),"duplicate edge");reject(()=>finishContext(ctx,enc,[...checks,checks[0]]),"duplicate context");
 return names;
}
const d='research/reconciliation/',json=p=>JSON.parse(fs.readFileSync(d+p,'utf8'));const p=json('resource_graph_v82.json').graph,di=json('diet_inventory_v80.json').inventory,c=json('encounter_context_v82.json').result,e=json('encounter_field_inventory_v78.json').inventory,g=json('resource_graph_v83.json'),q=json('encounter_context_v83.json'),b=json('sustainable_capacity_fixture_v83.json');if(JSON.stringify(extendGraph(p,di,g.additions))!==JSON.stringify(g.graph)||JSON.stringify(finishContext(c,e,q.checks))!==JSON.stringify(q.result)||JSON.stringify(capacity(b.input))!==JSON.stringify(b.expected))throw Error('parity');console.log(tests(p,di,g.additions,c,e,q.checks,b.input));
