// Run node scripts/encounter_allocation_v79.mjs from repository root.
import fs from 'node:fs';
function review(inv,fspec,cspec,schecks){
 const ok=(v,m)=>{if(!v)throw Error(m)},ix=new Map(inv.rows.map(r=>[r.id,r])),fq=inv.rows.filter(r=>["qualified_or_alternative","context_reference"].includes(r.frequency.status)),sz=inv.rows.filter(r=>["qualified_or_alternative","context_reference","malformed","contradictory_range_dice"].includes(r.size.status)),fmap=new Map(fspec.map(x=>[x[0],x])),cmap=new Map();
 for(const [kind,values] of cspec)for(const raw of values){ok(!cmap.has(raw),"duplicate category");cmap.set(raw,kind);}
 ok(fmap.size===fspec.length&&fq.length===fmap.size&&fq.every(r=>fmap.has(r.id)),"frequency coverage");ok(sz.every(r=>cmap.has(r.size_raw))&&new Set(sz.map(r=>r.size_raw)).size===cmap.size,"size coverage");
 const fs=fq.map(r=>{const [,status,note,page,mode]=fmap.get(r.id);ok(+r.page===page,"source page");return {id:r.id,raw:r.frequency_raw,status,note,printed_page:page,pdf_page_1_indexed:page+3,verification:mode==="image"?"direct original page image; checksum matched":"extracted text; checksum matched",probability:null,authority:"evidence_only"};});
 const rows=sz.map(r=>({id:r.id,raw:r.size_raw,category:cmap.get(r.size_raw),status:"catalogue_wording_triage",resident_group_size:null,authority:"evidence_only"}));
 const checks=schecks.map(c=>{ok(c.ids.length>0&&c.ids.every(id=>ix.has(id)&&rows.some(r=>r.id===id)),"size check IDs");if(c.branches){ok(Math.abs(c.branches.reduce((s,b)=>s+b.mass,0)-1)<1e-12&&c.branches.every(b=>b.mass>=0&&b.bounds.length===2&&b.bounds[0]<=b.bounds[1]),"branch mass");}
 return {...c,pdf_page_1_indexed:c.page+3,verification:c.mode==="image"?"direct original page image; checksum matched":"extracted text; checksum matched",expected_size_bounds:c.branches?[c.branches.reduce((s,b)=>s+b.mass*b.bounds[0],0),c.branches.reduce((s,b)=>s+b.mass*b.bounds[1],0)]:null,execution:"blocked"};});
 return {frequency:fs,size_triage:rows,source_checks:checks,frequency_count:fs.length,size_count:rows.length,distinct_size_values:cmap.size,source_checked_size_profiles:new Set(checks.flatMap(c=>c.ids)).size};
}
function allocate(input){
 const ok=(v,m)=>{if(!v)throw Error(m)},finite=x=>typeof x==="number"&&Number.isFinite(x),pos=x=>finite(x)&&x>0,prob=x=>finite(x)&&x>=0&&x<=1,tol=1e-10;
 ok(input.scope==="synthetic"&&["class_mass","explicit_weights"].includes(input.mode)&&prob(input.check_probability)&&Array.isArray(input.events),"scope and check probability");
 const ids=new Set(),profiles=new Set(),events=input.events;
 for(const e of events){ok(typeof e.id==="string"&&e.id&&!ids.has(e.id)&&pos(e.weight)&&Array.isArray(e.alternatives)&&e.alternatives.length,"event identity/weight");ids.add(e.id);let total=0;
 for(const a of e.alternatives){ok(typeof a.profile==="string"&&a.profile&&!profiles.has(a.profile)&&prob(a.share),"duplicate alternative or invalid share");profiles.add(a.profile);total+=a.share;}ok(Math.abs(total-1)<=tol,"alternative mass");}
 const result=[];let unresolved=0;
 const add=(e,mass)=>{result.push({event_id:e.id,class:e.class??null,conditional_mass:mass,per_check_mass:mass*input.check_probability,alternatives:e.alternatives.map(a=>({profile:a.profile,conditional_within_event:a.share,per_check_mass:mass*input.check_probability*a.share}))});};
 function weights(es,mass){const total=es.reduce((s,e)=>s+e.weight,0);ok(pos(total),"invalid total weights");for(const e of es)add(e,mass*(e.weight/total));}
 if(input.mode==="class_mass"){
 ok(input.class_masses&&Object.getPrototypeOf(input.class_masses)===Object.prototype&&Object.keys(input.class_masses).length>0&&Object.values(input.class_masses).every(prob),"class masses");
 ok(Math.abs(Object.values(input.class_masses).reduce((s,v)=>s+v,0)-1)<=tol,"class mass conservation");
 ok(events.every(e=>typeof e.class==="string"&&Object.hasOwn(input.class_masses,e.class)),"unknown class");
 for(const [c,m] of Object.entries(input.class_masses)){const es=events.filter(e=>e.class===c);if(es.length)weights(es,m);else unresolved+=m;}
 }else{ok(input.class_masses===null,"weights cannot silently use class masses");if(events.length)weights(events,1);else unresolved=1;}
 const noEncounter=1-input.check_probability,unresolvedPerCheck=unresolved*input.check_probability,total=result.reduce((s,e)=>s+e.per_check_mass,0)+noEncounter+unresolvedPerCheck;ok(Math.abs(total-1)<=tol,"total conservation");
 return {scope:"synthetic_only",mode:input.mode,events:result,no_encounter_mass:noEncounter,unresolved_encounter_mass:unresolvedPerCheck,total_mass:total,placement:"not_authorized"};
}
function exposureBounds(surveys){
 const ok=(v,m)=>{if(!v)throw Error(m)},range=(x,max)=>Array.isArray(x)&&x.length===2&&x.every(v=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=max)&&x[0]<=x[1];
 ok(Array.isArray(surveys)&&surveys.length>0,"survey list");let lo=0,hi=0,k=0;const ids=new Set();
 for(const s of surveys){ok(typeof s.id==="string"&&s.id&&!ids.has(s.id)&&Number.isSafeInteger(s.count)&&s.count>=0&&range(s.effort,Infinity)&&range(s.availability,1)&&range(s.detection,1),"survey bounds");ids.add(s.id);lo+=s.effort[0]*s.availability[0]*s.detection[0];hi+=s.effort[1]*s.availability[1]*s.detection[1];k+=s.count;}
 ok(Number.isSafeInteger(k)&&Number.isFinite(hi)&&hi>0,"nonidentifiable exposure");
 return {scope:"synthetic_only",count:k,exposure_bounds:[lo,hi],conditional_mle_bounds:[k/hi,lo===0?null:k/lo],note:"Sensitivity envelope over assumed exposure bounds, not a confidence interval. Zero lower exposure permits unbounded positive-count MLE; zero-count case at zero exposure is unidentifiable.",placement:"not_authorized"};
}
const d='research/reconciliation/',json=p=>JSON.parse(fs.readFileSync(d+p,'utf8'));const q=json('qualified_encounters_v79.json'),r=review(json('encounter_field_inventory_v78.json').inventory,q.frequency_specs,q.category_specs,q.size_checks);if(JSON.stringify(r)!==JSON.stringify(q.result))throw Error('review parity');const fixture=json('encounter_allocation_fixtures_v79.json');for(const f of fixture.allocations)if(JSON.stringify(allocate(f.input))!==JSON.stringify(f.expected))throw Error('allocation parity');if(JSON.stringify(exposureBounds(fixture.sensitivity.input))!==JSON.stringify(fixture.sensitivity.expected))throw Error('sensitivity parity');console.log({frequency:r.frequency_count,size:r.size_count,allocations:fixture.allocations.map(f=>f.expected)});
