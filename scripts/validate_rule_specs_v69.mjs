// V69 rule specification validation; run from repository root.
import fs from 'node:fs';
function parse(s){s=s.replace(/^\uFEFF/,"");let rows=[],r=[],v="",q=false;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='"'&&s[i+1]==='"'){v+='"';i++;}else if(c==='"')q=false;else v+=c;}else if(c==='"'&&!v)q=true;else if(c===','){r.push(v);v="";}else if(c==='\n'){r.push(v.replace(/\r$/,""));rows.push(r);r=[];v="";}else v+=c;}if(q)throw Error("unclosed quote");if(r.length||v){r.push(v);rows.push(r);}const h=rows.shift();return rows.map(r=>{if(r.length!==h.length)throw Error("width");return Object.fromEntries(h.map((k,i)=>[k,r[i]]));});}
function dice(expression){
 if(typeof expression!=="string")throw Error("not dice string");
 const s=expression.replace(/\s+/g,"").toLowerCase(),m=s.match(/^(?:(\d+)\+)?(\d+)d(\d+)(?:([+-])(\d+))?$/);
 if(!m||m[1]&&m[4])throw Error("unsupported dice syntax");
 const n=Number(m[2]),sides=Number(m[3]),offset=m[1]?Number(m[1]):m[4]?(m[4]==="-"?-1:1)*Number(m[5]):0;
 if(!Number.isSafeInteger(n)||n<1||n>50||!Number.isSafeInteger(sides)||sides<2||sides>100||!Number.isSafeInteger(offset)||Math.abs(offset)>1000000)throw Error("unsupported dice bounds");
 let a=[1n];for(let i=0;i<n;i++){const b=Array(a.length+sides-1).fill(0n);for(let j=0;j<a.length;j++)for(let k=0;k<sides;k++)b[j+k]+=a[j];a=b;}
 const total=BigInt(sides)**BigInt(n);if(a.reduce((x,y)=>x+y,0n)!==total)throw Error("mass mismatch");
 return {canonical:n+"d"+sides+(offset>0?"+"+offset:offset<0?String(offset):""),minimum:n+offset,maximum:n*sides+offset,mean:n*(sides+1)/2+offset,denominator:total.toString(),weights:a.map(x=>x.toString())};
}
function validate(rows,observations,activeGroups){
 const ok=(v,m)=>{if(!v)throw Error(m)},num=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0,nonempty=x=>typeof x==="string"&&x.trim().length>0;
 const ids=new Set(),types=["exact","dice","range","approximate","conditional_probability","rumor","unknown","assumption","incomplete_distribution"];
 for(const p of rows){ok(/^PAR-\d{4}$/.test(p.id)&&!ids.has(p.id),"bad ID");ids.add(p.id);ok(types.includes(p.type)&&p.execution==="blocked"&&nonempty(p.subject)&&nonempty(p.quantity)&&nonempty(p.unit)&&nonempty(p.denominator)&&nonempty(p.scope)&&Array.isArray(p.conditions)&&p.conditions.length>0&&p.conditions.every(nonempty),"invalid metadata");
  if(p.type==="assumption"){ok(p.authority==="unapproved_assumption"&&p.evidence.length===0&&nonempty(p.rationale),"assumption provenance");}
  else{ok(p.authority==="catalogue_evidence_only"&&p.evidence.length>0&&p.evidence.every(e=>observations.has(e.observation_id)&&activeGroups.has(e.observation_id)&&e.raw_value===observations.get(e.observation_id).published_value),"source reference/value");}
  const v=p.value;
  if(p.type==="exact"||p.type==="approximate"||p.type==="assumption")ok(num(v),"invalid scalar");
  else if(p.type==="dice"){const a=dice(v);ok(a.minimum>=0,"negative outcome");}
  else if(p.type==="range")ok(Array.isArray(v)&&v.length===2&&v.every(num)&&v[0]<=v[1],"invalid range");
  else if(p.type==="conditional_probability")ok(num(v)&&v<=1&&["exact","approximate"].includes(p.precision)&&p.unit==="probability"&&p.denominator!=="unspecified","invalid probability");
  else if(p.type==="incomplete_distribution"){ok(p.unit==="probability"&&Array.isArray(v)&&v.length>0&&v.every(x=>nonempty(x.category)&&num(x.probability)&&x.probability<=1)&&new Set(v.map(x=>x.category)).size===v.length,"invalid categories");const mass=v.reduce((s,x)=>s+x.probability,0);ok(mass<1-1e-12&&Math.abs((1-mass)-p.unspecified_mass)<1e-12,"invalid residual");}
  else if(p.type==="unknown")ok(v===null,"unknown cannot have value");
  else if(p.type==="rumor")ok(nonempty(v)&&p.precision==="unconfirmed","rumor must remain unconfirmed");
 }
 return rows.length;
}

function validateRuleSpecs(rules,parameters){
 const ok=(v,m)=>{if(!v)throw Error(m)},nonempty=x=>typeof x==="string"&&x.trim().length>0,ids=new Set(),p=new Map(parameters.map(r=>[r.id,r]));
 ok(p.size===parameters.length,"duplicate parameter");
 for(const r of rules){ok(/^RULE-\d{3}$/.test(r.id)&&!ids.has(r.id)&&r.execution==="blocked"&&r.authority==="unapproved_specification"&&nonempty(r.subject)&&nonempty(r.trigger)&&nonempty(r.output)&&nonempty(r.scope),"rule authority/metadata");ids.add(r.id);
 ok(Array.isArray(r.slots)&&r.slots.length>0&&new Set(r.slots.map(x=>x.name)).size===r.slots.length,"slot coverage");
 for(const s of r.slots){ok(nonempty(s.name)&&nonempty(s.unit)&&nonempty(s.denominator),"slot metadata");if(s.status==="evidence_bound"){const q=p.get(s.parameter);ok(q&&q.subject===r.subject&&q.unit===s.unit&&q.denominator===s.denominator&&q.execution==="blocked","parameter scope/units");ok(!["unknown","rumor","assumption","incomplete_distribution"].includes(q.type),"unusable evidence");}
 else if(s.status==="missing"){ok(s.parameter===null&&nonempty(s.reason),"missing slot must remain missing");}else throw Error("unknown slot status");}
 ok(r.slots.some(s=>s.status==="missing"),"draft needs explicit unresolved conditions");ok(r.assumption_policy==="owner_approval_required_no_defaults","assumption policy");}
 return rules.map(r=>({id:r.id,bound:r.slots.filter(s=>s.status==="evidence_bound").length,missing:r.slots.filter(s=>s.status==="missing").length,execution:r.execution}));
}
function nestedChain(nodes,parameters){
 const ok=(v,m)=>{if(!v)throw Error(m)},p=new Map(parameters.map(x=>[x.id,x])),seen=new Set();let parent="all rakshasas",n=1n,d=1n,approx=false;const out=[];
 function gcd(a,b){while(b){[a,b]=[b,a%b]}return a;}
 for(const x of nodes){const q=p.get(x.parameter);ok(q&&q.type==="conditional_probability"&&q.subject==="Rakshasa"&&q.denominator===parent&&x.parent===parent&&!seen.has(x.child)&&x.child!==parent,"invalid hierarchy");ok(Number.isSafeInteger(x.numerator)&&Number.isSafeInteger(x.denominator)&&x.numerator>=0&&x.denominator>0&&x.numerator<=x.denominator&&Math.abs(x.numerator/x.denominator-q.value)<1e-12,"probability mismatch");
 n*=BigInt(x.numerator);d*=BigInt(x.denominator);const g=gcd(n,d);n/=g;d/=g;approx||=q.precision==="approximate";out.push({category:x.child,numerator:n.toString(),denominator:d.toString(),approximate:approx});seen.add(x.child);parent=x.child;}
 return out;
}
const d='research/reconciliation/',csv=p=>parse(fs.readFileSync(d+p,'utf8')),json=p=>JSON.parse(fs.readFileSync(d+p,'utf8'));const ix=new Map([...csv('observation_index_v55.csv'),...csv('observation_index_additions_v65.csv'),...csv('observation_index_additions_v67.csv')].map(r=>[r.observation_id,r])),groups=new Set(json('normalized_evidence_membership_v67.json').groups.map(g=>g[0])),parameters=[...json('parameter_registry_v68.json').parameters,...json('parameter_additions_v69.json').parameters],r=json('rule_specs_v69.json');const readiness=validateRuleSpecs(r.rules,parameters),products=nestedChain(r.hierarchy,parameters);if(JSON.stringify(readiness)!==JSON.stringify(r.readiness)||JSON.stringify(products)!==JSON.stringify(r.products))throw Error('registry parity');console.log({parameters:validate(parameters,ix,groups),readiness,products});
