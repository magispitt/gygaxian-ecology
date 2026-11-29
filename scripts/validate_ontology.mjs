// Run from repository root: node scripts/validate_ontology.mjs
// Structural verification only; no primary-source adjudication.
import fs from 'node:fs';
function parseCsv(s){
  s=s.replace(/^\uFEFF/,"");let rows=[],row=[],field="",quoted=false;
  for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(c==='"'&&s[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}else if(c==='"'&&field==="")quoted=true;else if(c===','){row.push(field);field="";}else if(c==='\n'){row.push(field.replace(/\r$/,""));rows.push(row);row=[];field="";}else field+=c;}
  if(quoted)throw Error("unclosed CSV quote");if(row.length||field){row.push(field);rows.push(row);}
  const h=rows.shift();if(new Set(h).size!==h.length)throw Error("duplicate headers");return rows.map(r=>{if(r.length!==h.length)throw Error("CSV width mismatch");return Object.fromEntries(h.map((k,i)=>[k,r[i]]));});
}
function buildRegistry(rel,variants,units,relMap,varMap){
  const assert=(x,m)=>{if(!x)throw Error(m);};
  const ids=new Set(units.map(x=>x.record_id));assert(ids.size===units.length,"duplicate unit ID");
  const records=[];
  for(const r of rel){
    const kind=relMap[r.relationship_type];assert(kind,"unmapped "+r.relationship_type);
    assert(ids.has(r.subject_profile_id),"unknown subject "+r.subject_profile_id);
    records.push({id:r.relationship_id,subject:{kind:"profile",id:r.subject_profile_id},targets:[r.target_id],relation:r.relationship_type,semantic_kind:kind,evidence_status:r.status,source_file:"research/reconciliation/profile_relationships_v55.csv",printed_pages:r.printed_pages,evidence:r.inherited_evidence,counting_note:r.counting_rule,execution:"blocked_pending_explicit_rule"});
  }
  for(const r of variants){
    const status=r.v56_status,kind=varMap[r.adjudicated_relationship];assert(kind,"unmapped "+r.adjudicated_relationship);
    assert(["source_supported_operational_relation","existing_catalogue_treatment","source_qualified_rumor","unresolved_after_text_check","pending_primary_check"].includes(status),"unknown status");
    records.push({id:r.candidate_id,subject:{kind:"candidate",id:r.candidate_id,name:r.adjudicated_name||r.name},targets:r.adjudicated_related_ids.split(";").map(x=>x.trim()).filter(Boolean),relation:r.adjudicated_relationship,semantic_kind:status==="source_qualified_rumor"||status==="unresolved_after_text_check"||status==="pending_primary_check"?"unresolved":kind,evidence_status:status,source_file:"research/reconciliation/variant_candidates_v56.csv",printed_pages:r.checked_printed_pages,evidence:r.v56_evidence,counting_note:r.v56_note,execution:"blocked_pending_explicit_rule"});
  }
  assert(new Set(records.map(r=>r.id)).size===records.length,"duplicate evidence row");
  for(const r of records){assert(r.printed_pages&&r.evidence&&r.counting_note,"missing provenance "+r.id);for(const id of r.targets)assert(ids.has(id)||id==="GROUP:HUMAN","unknown target "+id+" in "+r.id);}
  return records;
}
function applyEvent(stock,event){
  const fail=m=>{throw Error(m);};
  const {kind,from,to,count,evidence_id}=event;
  if(!Number.isSafeInteger(count)||count<=0||typeof evidence_id!=="string"||!evidence_id.trim())fail("invalid event");
  const next={...stock};
  for(const n of Object.values(stock))if(!Number.isSafeInteger(n)||n<0)fail("invalid stock");
  const has=k=>typeof k==="string"&&Object.prototype.hasOwnProperty.call(stock,k);
  if(kind==="transfer"){if(!has(from)||!has(to)||from===to||stock[from]<count)fail("invalid transfer");next[from]-=count;next[to]+=count;}
  else if(kind==="birth"||kind==="immigration"||kind==="manufacture"){if(from!=null||!has(to))fail("invalid addition");next[to]+=count;}
  else if(kind==="death"||kind==="emigration"){if(to!=null||!has(from)||stock[from]<count)fail("invalid removal");next[from]-=count;}
  else fail("unsupported kind");
  for(const n of Object.values(next))if(!Number.isSafeInteger(n)||n<0)fail("stock overflow");
  return next;
}
function selfTest(applyEvent){
  let n=0;const a=(v)=>{if(!v)throw Error("test failed");n++;};
  const s={larvae:8,adults:2};const ev={kind:"transfer",from:"larvae",to:"adults",count:3,evidence_id:"synthetic-test"};
  const t=applyEvent(s,ev);a(t.larvae===5&&t.adults===5);a(s.larvae===8&&s.adults===2);a(Object.values(t).reduce((x,y)=>x+y,0)===10);
  a(applyEvent(t,{kind:"birth",to:"larvae",count:2,evidence_id:"test"}).larvae===7);
  a(applyEvent(t,{kind:"death",from:"adults",count:2,evidence_id:"test"}).adults===3);
  for(const bad of [{...ev,count:9},{...ev,count:0},{...ev,count:1.2},{...ev,to:"unknown"},{...ev,to:"larvae"},{...ev,evidence_id:""},{...ev,kind:"rumor"},{kind:"birth",from:"adults",to:"larvae",count:1,evidence_id:"test"}]){let rejected=false;try{applyEvent(s,bad);}catch{rejected=true;}a(rejected);}
  return n;
}
const relMap={
  "member_of_reference_template": "reference_only",
  "overlapping_encounter_category": "nonadditive_category",
  "acquired_membership": "identity_state",
  "life_stage_of": "identity_state",
  "terminal_stage_transition": "identity_state",
  "managed_to_feral": "identity_state",
  "conversion": "identity_state",
  "leadership_role": "identity_state",
  "morph_of": "identity_unresolved",
  "reproductive_counterpart": "reproductive_relation",
  "transformation": "identity_state",
  "reproductive_counterpart_qualified": "reproductive_relation",
  "reproductive_dependency": "reproductive_relation",
  "sex_forms_shared_population": "shared_population",
  "related_identity_unresolved": "identity_unresolved",
  "converted_from": "identity_state",
  "produced_by": "production_dependency"
};
const varMap={
  "associated_stock": "association",
  "acquired_state": "identity_state",
  "age_stage": "identity_state",
  "variant_unknown": "identity_unresolved",
  "conversion": "identity_state",
  "related_form": "identity_unresolved",
  "index_only": "unresolved",
  "stat_reference": "reference_only",
  "habitat_variant": "identity_unresolved",
  "social_role": "identity_state",
  "hybrid": "reproductive_relation",
  "birth_morph": "reproductive_relation",
  "shared_template": "reference_only",
  "managed_breed": "identity_unresolved",
  "occupation_group": "nonadditive_category",
  "caste": "shared_population",
  "unresolved_group": "unresolved",
  "sex_form": "shared_population",
  "size_template": "reference_only",
  "existing_reference": "reference_only",
  "aggregate": "nonadditive_category",
  "rumored_form": "unresolved",
  "aggregate_member": "nonadditive_category",
  "managed_stock": "association",
  "regional_form": "identity_unresolved",
  "named_individual": "individual_reference",
  "listed_planar_type": "identity_unresolved"
};
const read=p=>parseCsv(fs.readFileSync(p,'utf8'));
const actual=buildRegistry(read('research/reconciliation/profile_relationships_v55.csv'),read('research/reconciliation/variant_candidates_v56.csv'),read('data/population_units.csv'),relMap,varMap);
const expected=JSON.parse(fs.readFileSync('research/reconciliation/typed_relationships_v57.json','utf8')).records;
if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('Registry differs from source ledgers');
console.log(JSON.stringify({relationships:actual.length,event_tests:selfTest(applyEvent)},null,2));
