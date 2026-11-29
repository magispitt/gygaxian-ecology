// Run node scripts/validate_environment_v73.mjs from repository root.
import fs from 'node:fs';
function parse(s){s=s.replace(/^\uFEFF/,"");let rows=[],r=[],v="",q=false;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='"'&&s[i+1]==='"'){v+='"';i++;}else if(c==='"')q=false;else v+=c;}else if(c==='"'&&!v)q=true;else if(c===','){r.push(v);v="";}else if(c==='\n'){r.push(v.replace(/\r$/,""));rows.push(r);r=[];v="";}else v+=c;}if(q)throw Error("unclosed quote");if(r.length||v){r.push(v);rows.push(r);}const h=rows.shift();return rows.map(r=>{if(r.length!==h.length)throw Error("width");return Object.fromEntries(h.map((k,i)=>[k,r[i]]));});}
function reconcile(issues,ds,logs,profiles){
 const ok=(v,m)=>{if(!v)throw Error(m)},ix=new Map(issues.map(x=>[x.issue_id,x])),dis=new Map(ds.map(x=>[x.issue_id,x])),by=new Map(),seen=new Set();
 ok(ix.size===issues.length&&dis.size===issues.length&&[...ix.keys()].every(k=>dis.has(k)),"issue/disposition parity");
 for(const l of logs){ok(!seen.has(l.version),"duplicate log");seen.add(l.version);const local=new Set();for(const c of l.checks){ok(ix.has(c.issue_id)&&!local.has(c.issue_id),"invalid check");local.add(c.issue_id);if(!by.has(c.issue_id))by.set(c.issue_id,[]);by.get(c.issue_id).push({version:l.version,path:l.path,disposition:c.disposition,verification:c.verification,partial:/partial/i.test(c.disposition||"")});}}
 const links={"ISS-V40-001":"ISS-V39-001","ISS-V41-001":"ISS-V39-001","ISS-V41-002":"ISS-V39-004","ISS-V41-003":"ISS-V39-005","ISS-V41-004":"ISS-V39-006","ISS-V41-005":"ISS-V39-007","ISS-V43-001":"ISS-V42-011"};
 const rows=issues.map(i=>{const h=dis.get(i.issue_id),reviews=by.get(i.issue_id)||[],link=links[i.issue_id]||null;let status;
 if(reviews.length)status=reviews.some(x=>x.partial)?"revisited_partial_or_partial_resolution":"revisited_not_necessarily_resolved";
 else if(h.disposition==="historical_coverage_metadata")status="historical_metadata";
 else if(h.disposition==="resolved_in_V49"){ok(profiles.has(h.related_resolution),"missing restored profile");status="historical_profile_restored";}
 else if(link){ok(ix.has(link)&&by.has(link),"missing cross-reference");status="historical_resolution_crossreferenced";}
 else if(h.disposition==="resolution_record")status="historical_resolution_not_freshly_rechecked";
 else if(h.disposition==="superseded_by_V41")status="historical_supersession_not_freshly_rechecked";
 else status="awaiting_individual_review";
 return {issue_id:i.issue_id,subject:i.subject,printed_page:i.printed_page,historical_disposition:h.disposition,historical_resolution_reference:h.related_resolution||null,related_review_issue:link,reviews,status,closure:"not_inferred_from_review"};});
 const counts={};for(const r of rows)counts[r.status]=(counts[r.status]||0)+1;
 return {rows,counts,total:rows.length,revisited:by.size,review_events:logs.reduce((s,l)=>s+l.checks.length,0)};
}
function validateFacts(x,vocab){
 const ok=(v,m)=>{if(!v)throw Error(m)},str=x=>typeof x==="string"&&x.trim().length>0;
 ok(x&&str(x.site_id)&&["site","patch","region"].includes(x.scale)&&str(x.setting)&&str(x.snapshot_id)&&["synthetic","user_supplied","documented_observation"].includes(x.authority),"fact context");
 ok(x.area_sqmi===null||(typeof x.area_sqmi==="number"&&Number.isFinite(x.area_sqmi)&&x.area_sqmi>0),"area");
 ok(Array.isArray(x.facts),"facts");const facts={climate:{},terrain:{},condition:{},plane:{}},seen=new Set();
 for(const r of x.facts){ok(Object.hasOwn(vocab,r.axis)&&vocab[r.axis].includes(r.term)&&[true,false,null].includes(r.value)&&str(r.provenance),"bad fact");const k=r.axis+":"+r.term;ok(!seen.has(k),"duplicate/conflicting fact");seen.add(k);if(r.value!==null)facts[r.axis][r.term]=r.value;}
 if(x.depth!==null)ok(x.depth&&["water","below_ground"].includes(x.depth.reference)&&typeof x.depth.metres==="number"&&Number.isFinite(x.depth.metres)&&x.depth.metres>=0&&str(x.depth.provenance),"depth");
 return facts;
}
function match(expr,facts){if(expr===null)return "unknown";if(expr.op==="atom"){const v=facts[expr.axis]?.[expr.value];return v===true?"match":v===false?"no_match":"unknown";}if(expr.op==="not"){const v=match(expr.arg,facts);return v==="unknown"?v:v==="match"?"no_match":"match";}const a=expr.args.map(x=>match(x,facts));if(expr.op==="all")return a.includes("no_match")?"no_match":a.every(x=>x==="match")?"match":"unknown";if(expr.op==="any")return a.includes("match")?"match":a.every(x=>x==="no_match")?"no_match":"unknown";throw Error("bad expression");}
function evaluateProfile(profileId,site,hab,inv){
 const f=validateFacts(site,hab.vocabulary),p=inv.crosswalk.find(x=>x.id===profileId);if(!p)throw Error("unknown profile");const c=hab.clauses.find(x=>x.habitat_id===p.habitat_id);if(!c)throw Error("missing clause");
 return {profile_id:profileId,site_id:site.site_id,scale:site.scale,snapshot_id:site.snapshot_id,setting:site.setting,table_match:match(c.expression,f),table_status:c.status,preference_match:match(c.preference,f),qualifications:hab.profile_overlays.filter(o=>o.profile_ids.includes(profileId)).map(o=>({kind:o.kind,note:o.note,printed_page:o.printed_page})),residency:"not_evaluated",encounter:"not_evaluated",temporary_activity:"not_evaluated",placement:"not_authorized"};
}
const d='research/reconciliation/',json=p=>JSON.parse(fs.readFileSync(d+p,'utf8')),csv=p=>parse(fs.readFileSync(d+p,'utf8'));const hab=json('habitat_clauses_v72.json'),inv=json('habitat_inventory_v70.json'),versions=[59,60,61,63,64,65,66,67,68,69,70,71,72,73];const logs=versions.map(version=>({version,path:d+'source_issue_checks_v'+version+'.json',checks:json('source_issue_checks_v'+version+'.json').checks}));const audit=reconcile(csv('source_issue_register_v55.csv'),csv('source_issue_dispositions_v56.csv'),logs,new Set(inv.crosswalk.map(x=>x.id)));if(JSON.stringify(audit)!==JSON.stringify(json('source_issue_coverage_v73.json')))throw Error('audit parity');const fixture=json('environment_fact_fixture_v73.json');if(JSON.stringify(evaluateProfile('S0458',fixture.site,hab,inv))!==JSON.stringify(fixture.expected))throw Error('fixture parity');console.log({counts:audit.counts,revisited:audit.revisited,fixture:fixture.expected});
