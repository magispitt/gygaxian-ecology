import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../research/reconciliation/'+p,import.meta.url),'utf8'));
const a=["v103_region_signature_screen.json","v103_claim_coverage.json","v100_profiles_1.json","v100_profiles_2.json","v100_profiles_3.json","v100_profiles_4.json"].map(read);
function build(a,p){
const old=a[0].rows,profiles=a.slice(2).flatMap(x=>x.rows),targets=old.filter(x=>x.status==="no_template_match"),by=new Map(profiles.map(x=>[x.profile_id,x]));
const templates=p.templates.map(([id,climate,terrain,conditions,expected,note])=>({id,literals:[`climate:${climate}`,"plane:prime",...(climate==="subtropical"||climate==="tropical"?["climate:warm"]:[]),...terrain.split(" ").map(s=>"terrain:"+s),...conditions.split(" ").map(s=>"condition:"+s)],expected,note,placement:null}));
const rows=targets.map(x=>{const q=by.get(x.profile_id);return {profile_id:x.profile_id,matching_templates:templates.filter(t=>q.branches.some(b=>b.literals.every(l=>t.literals.includes(l)))).map(t=>t.id),status:"conditional_table_match_only",actual_placement:null}});
const checks={target_count:targets.length===23,all_targets_matched:rows.every(x=>x.matching_templates.length>0),expected_matches:templates.every(t=>t.expected.every(id=>rows.find(r=>r.profile_id===id)?.matching_templates.includes(t.id))),no_allocations:rows.every(x=>x.actual_placement===null),kraken_depth_unquantified:p.additional_constraints.find(x=>x.profile_id==="S0436").depth_ft===null};
if(Object.values(checks).some(x=>!x))throw Error(JSON.stringify({checks,rows:rows.filter(x=>!x.matching_templates.length),expected:templates.filter(t=>!t.expected.every(id=>rows.find(r=>r.profile_id===id)?.matching_templates.includes(t.id))).map(t=>t.id)}));
return {version:"V104",scope:p.scope,templates,rows,additional_constraints:p.additional_constraints,checks,global_census:null,prime_area:null};
}
const d=build(a,read('v104_signature_policy.json'));if(JSON.stringify(d)!==JSON.stringify(read('v104_signature_extension.json')))throw Error('V104 signature mismatch');console.log(JSON.stringify(d.checks,null,2));
