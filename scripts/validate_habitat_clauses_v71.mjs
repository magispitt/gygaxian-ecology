// Run node scripts/validate_habitat_clauses_v71.mjs from repository root.
import fs from 'node:fs';
function validate(clauses,inv){
 const ok=(v,m)=>{if(!v)throw Error(m)},m=new Map(inv.dictionary.map(x=>[x.id,x])),seen=new Set();
 function expr(x,depth=0){ok(x&&depth<15,"invalid expression");if(x.op==="atom")ok(["climate","terrain","plane","condition"].includes(x.axis)&&/^[a-z][a-z_]*$/.test(x.value),"invalid atom");else if(x.op==="not")expr(x.arg,depth+1);else if(["all","any"].includes(x.op)){ok(Array.isArray(x.args)&&x.args.length>=2,"invalid composite");x.args.forEach(y=>expr(y,depth+1));}else throw Error("bad operator");}
 for(const c of clauses){ok(m.has(c.habitat_id)&&m.get(c.habitat_id).raw===c.raw&&!seen.has(c.habitat_id),"invalid raw mapping");seen.add(c.habitat_id);ok(c.eligibility==="not_authorized","unauthorized");ok(["interpreted_table_clause","partial_clause","missing","ambiguous","broad_unresolved","context_unresolved"].includes(c.status),"bad status");if(c.expression!==null){ok(["interpreted_table_clause","partial_clause"].includes(c.status),"unresolved expression");expr(c.expression);}else ok(!["interpreted_table_clause","partial_clause"].includes(c.status),"missing clause");if(c.preference!==null)expr(c.preference);}
 return {values:seen.size,profiles:[...seen].reduce((s,id)=>s+m.get(id).profile_count,0),clauses:clauses.filter(c=>c.expression!==null).length,expression_profiles:clauses.filter(c=>c.expression!==null).reduce((s,c)=>s+m.get(c.habitat_id).profile_count,0)};
}
function match(expr,facts){
 if(expr===null)return "unknown";
 if(expr.op==="atom"){const v=facts[expr.axis]?.[expr.value];if(v!==undefined&&typeof v!=="boolean")throw Error("bad fact");return v===true?"match":v===false?"no_match":"unknown";}
 if(expr.op==="not"){const v=match(expr.arg,facts);return v==="unknown"?v:v==="match"?"no_match":"match";}
 const vals=expr.args.map(x=>match(x,facts));
 if(expr.op==="all")return vals.includes("no_match")?"no_match":vals.every(x=>x==="match")?"match":"unknown";
 if(expr.op==="any")return vals.includes("match")?"match":vals.every(x=>x==="no_match")?"no_match":"unknown";
 throw Error("bad expression");
}
const d='research/reconciliation/',json=p=>JSON.parse(fs.readFileSync(d+p,'utf8'));const inv=json('habitat_inventory_v70.json'),saved=json('habitat_clauses_v71.json');const c=validate(saved.clauses,inv);if(JSON.stringify(c)!==JSON.stringify(saved.coverage))throw Error('coverage parity');console.log(c);
