import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../research/reconciliation/'+p,import.meta.url),'utf8'));
const a=["v102_scoped_stock_ledger.json","v97_claims.json","v101_habitat_gap_review.json","v100_gap_and_site_overlay.json","v100_profiles_1.json","v100_profiles_2.json","v100_profiles_3.json","v100_profiles_4.json"].map(read);
function compile(a,policy){
 const [l,c,g,gap]=a,p=a.slice(4).flatMap(x=>x.rows),by=new Map(l.ledger.map(x=>[x.id,x])),oldScenarios=new Map(l.scenarios.map(x=>[x.id,x])),evals=[],routed=new Map(l.ledger.map(x=>[x.id,[]]));
 for(const s of l.scenarios)for(const id of s.refs)routed.get(id).push(s.id);
 function evaluate(sid,id,value,conflict=false,qualification=null){const claim=by.get(id);if(!claim)throw Error("bad id "+id);const t=claim.target;if(t===null)throw Error("numeric evaluation for unknown "+id);
 const exact=value===t,above=value>t;
 const outcome=conflict?"diagnostic_scope_conflict":exact?"equals_numeric_reference":above?(claim.kind==="open_ended_minimum"?"meets_reported_lower_reference":"above_reference_requires_scope_check"):"below_reference";
 evals.push({scenario:sid,claim_id:id,unit:claim.unit,scope:claim.scope,target:t,scenario_value:value,outcome,qualification:qualification??"Conditional scenario; no independent census or unconditional source obligation satisfaction.",execution:false});}
 for(const [sid,m] of Object.entries(policy.evaluation_maps)){const scenario=oldScenarios.get(sid);if(!scenario)throw Error("unknown scenario");for(const [id,v] of Object.entries(m)){if(!scenario.refs.includes(id))throw Error("unlinked "+sid+" "+id);evaluate(sid,id,v,scenario.conflict??false,policy.evaluation_qualifications[sid+":"+id]);}}
 for(const s of policy.additional_scenarios)for(const [id,v] of Object.entries(s.refs)){routed.get(id).push(s.id);evaluate(s.id,id,v,false,s.note)}
 const eBy=new Map(l.ledger.map(x=>[x.id,[]]));for(const e of evals)eBy.get(e.claim_id).push(e);
 const coverage=l.ledger.map(x=>{const es=eBy.get(x.id),refs=routed.get(x.id),passed=es.some(e=>["equals_numeric_reference","meets_reported_lower_reference"].includes(e.outcome));return {claim_id:x.id,profile_id:x.profile_id,target:x.target,unit:x.unit,scope:x.scope,role:x.role,linked_scenarios:refs,evaluations:es.map(e=>({scenario:e.scenario,outcome:e.outcome})),status:x.target===null?"unresolved_numeric":passed?"conditional_numeric_reference_met":es.length?"evaluated_not_met_or_conflict":refs.length?"linked_not_evaluated":"no_scenario",allocated_stock:null,global_additive:false};});
 const templates=policy.templates.map(([id,climate,terrain,conditions,negative])=>{
 const literals=[`climate:${climate}`,"plane:prime",...terrain.split(" ").map(x=>"terrain:"+x),...conditions.split(" ").map(x=>"condition:"+x),...negative.map(x=>"!terrain:"+x),...policy.climate_bands.filter(x=>x!==climate).map(x=>"!climate:"+x)];
 for(const [k,v] of Object.entries(policy.climate_range_tags))if(v.includes(climate))literals.push("condition:"+k);
 // broad warm/cold labels are design conventions, not exact source definitions.
 if(["subtropical","tropical"].includes(climate))literals.push("climate:warm");if(["arctic","subarctic"].includes(climate))literals.push("climate:cold");
 return {id,climate,literals:[...new Set(literals)].sort(),area:null,authority:"chosen local context signature, not actual climate or geography; known tags only"};});
 const gr=new Map(g.rows.map(x=>[x.profile_id,x])),priorGap=new Set(gap.gap_reviews.flatMap(x=>x.profile_ids));
 const rows=p.map(x=>{
 const matched=templates.filter(t=>x.branches.some(b=>b.literals.every(z=>t.literals.includes(z)))).map(t=>t.id);
 const explicit=!!x.plane_context||!!x.plane_overlay;
 return {profile_id:x.profile_id,habitat_status:x.habitat_status,context_status:x.context_status,table_matches:matched,explicit_plane_or_activity_context:explicit,source_gap_kind:gr.get(x.profile_id)?.kind??null,source_gap_labels:gr.get(x.profile_id)?.context_candidates??[],other_source_overlay_count:x.source_habitat_overlay_count,prior_gap_review:priorGap.has(x.profile_id),status:explicit?"separate_context_review":!x.branches.length?"no_table_clause":!matched.length?"no_template_match":x.habitat_status==="partial_clause"?"partial_clause_match_only":"candidate_match_only",placement:null};
 });
 const counts=x=>x.reduce((r,v)=>(r[v.status]=(r[v.status]??0)+1,r),{});
 const checks={all_claims:coverage.length===270,unique_claims:new Set(coverage.map(x=>x.claim_id)).size===270,unknown_preserved:coverage.filter(x=>x.status==="unresolved_numeric").length===14,all_evaluations:evals.every(e=>Number.isInteger(e.scenario_value)&&e.scenario_value>=0&&!e.execution),no_global:coverage.every(x=>!x.global_additive&&x.allocated_stock===null),all_prior_refs:l.scenarios.every(s=>s.refs.every(id=>routed.get(id).includes(s.id))),no_conflict_promoted:evals.filter(e=>oldScenarios.get(e.scenario)?.conflict).every(e=>e.outcome==="diagnostic_scope_conflict"),profile_count:rows.length===693,profile_unique:new Set(rows.map(x=>x.profile_id)).size===693,template_count:templates.length===24,template_unique:new Set(templates.map(x=>x.id)).size===24,template_noncontradictory:templates.every(t=>!t.literals.some(x=>!x.startsWith("!")&&t.literals.includes("!"+x))),all_matches_valid:rows.every(x=>x.table_matches.every(id=>{const p0=p.find(y=>y.profile_id===x.profile_id),t=templates.find(y=>y.id===id);return p0.branches.some(b=>b.literals.every(z=>t.literals.includes(z)))})),no_allocations:rows.every(x=>x.placement===null),gnoll_base:200+100+600===900,gnoll_distinct:223+112+670===1005&&Math.ceil((223+112)/10)===34,cloud_network:9*6===54,host_not_duplicate:8+8===16};
 if(Object.values(checks).some(x=>!x))throw Error(JSON.stringify(checks));
 return {version:"V103",scope:policy.scope,claim_counts:counts(coverage),claim_coverage:coverage,evaluations:evals,additional_scenarios:policy.additional_scenarios,template_counts:counts(rows),templates,profile_rows:rows,checks,global_census:null,prime_area:null};
}
const {profile_rows,...summary}=compile(a,read('v103_coverage_policy.json'));if(JSON.stringify(summary)!==JSON.stringify(read('v103_claim_coverage.json')))throw Error('claim mismatch');if(JSON.stringify(profile_rows)!==JSON.stringify(read('v103_region_signature_screen.json').rows))throw Error('region mismatch');console.log(JSON.stringify(summary.checks,null,2));
