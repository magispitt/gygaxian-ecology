// Run node scripts/validate_habitat_clauses_v72.mjs from repository root.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
function validate(clauses,inv,vocab,overlays){
 const ok=(v,m)=>{if(!v)throw Error(m)},m=new Map(inv.dictionary.map(x=>[x.id,x])),seen=new Set(),profiles=new Map(inv.crosswalk.map(x=>[x.id,x]));
 function expr(x,depth=0){ok(x&&depth<15,"invalid expression");if(x.op==="atom")ok(Object.hasOwn(vocab,x.axis)&&vocab[x.axis].includes(x.value),"unknown vocabulary "+x.axis+":"+x.value);else if(x.op==="not")expr(x.arg,depth+1);else if(["all","any"].includes(x.op)){ok(Array.isArray(x.args)&&x.args.length>=2,"invalid composite");x.args.forEach(y=>expr(y,depth+1));}else throw Error("bad operator");}
 for(const c of clauses){ok(m.has(c.habitat_id)&&m.get(c.habitat_id).raw===c.raw&&!seen.has(c.habitat_id),"invalid raw mapping");seen.add(c.habitat_id);ok(c.eligibility==="not_authorized","unauthorized");ok(["interpreted_table_clause","partial_clause","missing","ambiguous","broad_unresolved","context_unresolved"].includes(c.status),"bad status");if(c.expression!==null){ok(["interpreted_table_clause","partial_clause"].includes(c.status),"unresolved expression");expr(c.expression);}else ok(!["interpreted_table_clause","partial_clause"].includes(c.status),"missing clause");if(c.preference!==null)expr(c.preference);}
 ok(seen.size===m.size,"incomplete habitat coverage");const overlayIds=new Set();
 for(const o of overlays){ok(o.eligibility==="not_authorized"&&o.source_id==="MM2E_1994"&&o.pdf_page_1_indexed===o.printed_page+3&&Array.isArray(o.profile_ids)&&o.profile_ids.length&&o.note,"bad overlay");for(const id of o.profile_ids){ok(profiles.has(id)&&Number(profiles.get(id).page)===o.printed_page&&!overlayIds.has(id),"profile scope mismatch");overlayIds.add(id);}}
 const counts={};for(const c of clauses)counts[c.status]=(counts[c.status]||0)+m.get(c.habitat_id).profile_count;
 return {values:seen.size,profiles:[...seen].reduce((s,id)=>s+m.get(id).profile_count,0),expressions:clauses.filter(c=>c.expression!==null).length,expression_profiles:clauses.filter(c=>c.expression!==null).reduce((s,c)=>s+m.get(c.habitat_id).profile_count,0),status_counts:counts,profile_overlays:overlayIds.size};
}
export function match(expr,facts){
 if(expr===null)return "unknown";
 if(expr.op==="atom"){const v=facts[expr.axis]?.[expr.value];if(v!==undefined&&typeof v!=="boolean")throw Error("bad fact");return v===true?"match":v===false?"no_match":"unknown";}
 if(expr.op==="not"){const v=match(expr.arg,facts);return v==="unknown"?v:v==="match"?"no_match":"match";}
 const vals=expr.args.map(x=>match(x,facts));
 if(expr.op==="all")return vals.includes("no_match")?"no_match":vals.every(x=>x==="match")?"match":"unknown";
 if(expr.op==="any")return vals.includes("match")?"match":vals.every(x=>x==="no_match")?"no_match":"unknown";
 throw Error("bad expression");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
const d='research/reconciliation/',json=p=>JSON.parse(fs.readFileSync(d+p,'utf8'));const inv=json('habitat_inventory_v70.json'),saved=json('habitat_clauses_v72.json');const c=validate(saved.clauses,inv,saved.vocabulary,saved.profile_overlays);if(JSON.stringify(c)!==JSON.stringify(saved.coverage))throw Error('coverage parity');console.log(c);
}
