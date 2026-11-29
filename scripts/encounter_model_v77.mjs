// V77 label triage and synthetic encounter model; run from repository root.
import fs from 'node:fs';
function triage(prior,inv,v75,categories){
 const ok=(v,m)=>{if(!v)throw Error(m)},map=new Map(inv.candidates.map(x=>[x.observation_id,x])),remaining=new Set(prior.untyped_candidates),seen=new Set(),rows=[];
 for(const [category,note,ids] of categories)for(const n of ids){const id=typeof n==="number"?"OBS-"+String(n).padStart(5,"0"):n;ok(remaining.has(id)&&!seen.has(id)&&map.has(id),"invalid triage "+id);seen.add(id);const r=map.get(id);rows.push({...r,category,note,status:"reviewed_label_scope_only",authority:"evidence_only_not_executable",density:null});}
 ok(seen.size===remaining.size,"missing triage: "+[...remaining].filter(id=>!seen.has(id)).join(","));
 const already=[...v75.typed.map(r=>r.observation_id),...prior.counts.map(r=>r.observation_id)];ok(new Set(already).size===already.length&&already.every(id=>map.has(id)&&!remaining.has(id))&&already.length+seen.size===map.size,"inventory coverage");
 const counts={};for(const r of rows)counts[r.category]=(counts[r.category]||0)+1;
 return {rows:rows.sort((a,b)=>a.observation_id.localeCompare(b.observation_id)),counts,reviewed_candidates:map.size,previously_typed:already.length,newly_triaged:seen.size,awaiting_label_triage:0};
}
function encounter(input){
 const ok=(v,m)=>{if(!v)throw Error(m)},nn=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0,prob=x=>nn(x)&&x<=1;
 ok(input.scope==="synthetic"&&input.assumption==="homogeneous_poisson_group_events"&&typeof input.snapshot==="string"&&input.snapshot&&Array.isArray(input.types)&&input.types.length>0&&nn(input.effort_sqmi),"scope/effort");
 const ids=new Set();const rows=input.types.map(t=>{
 ok(typeof t.id==="string"&&t.id&&!ids.has(t.id),"duplicate type");ids.add(t.id);
 ok(nn(t.group_density)&&prob(t.availability)&&prob(t.detection_given_available),"density/activity/detection");
 ok(t.resident_mean_group_size===null||(nn(t.resident_mean_group_size)&&t.resident_mean_group_size>=1),"resident group size");
 ok(t.detected_mean_group_size===null||(nn(t.detected_mean_group_size)&&t.detected_mean_group_size>=1),"detected group size");
 const exposure=input.effort_sqmi*t.availability*t.detection_given_available,lambda=exposure*t.group_density;
 const individualDensity=t.resident_mean_group_size===null?null:t.group_density*t.resident_mean_group_size,detectedIndividuals=t.detected_mean_group_size===null?null:lambda*t.detected_mean_group_size;
 ok(nn(exposure)&&nn(lambda)&&(individualDensity===null||nn(individualDensity))&&(detectedIndividuals===null||nn(detectedIndividuals)),"numeric overflow");
 return {id:t.id,effective_effort_sqmi:exposure,expected_group_events:lambda,probability_any_group_event:-Math.expm1(-lambda),resident_individual_density:individualDensity,expected_detected_individual_events:detectedIndividuals};
 });
 const total=rows.reduce((s,r)=>s+r.expected_group_events,0);ok(nn(total),"total overflow");
 return {scope:"synthetic_only",snapshot:input.snapshot,expected_group_events:total,probability_any_group_event:-Math.expm1(-total),types:rows.map(r=>({...r,share_of_expected_group_events:total===0?null:r.expected_group_events/total})),rarity_mapping:null,placement:"not_authorized"};
}
function estimateGroupDensity(input){
 const ok=(v,m)=>{if(!v)throw Error(m)},nn=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0,prob=x=>nn(x)&&x<=1;
 ok(input.scope==="synthetic"&&input.assumption==="independent_poisson_same_group_density"&&typeof input.identity==="string"&&input.identity&&typeof input.snapshot==="string"&&input.snapshot&&Array.isArray(input.surveys)&&input.surveys.length>0,"inverse scope");
 let exposure=0,count=0;const ids=new Set();for(const s of input.surveys){
 ok(typeof s.id==="string"&&s.id&&!ids.has(s.id)&&s.identity===input.identity&&s.snapshot===input.snapshot,"survey identity");ids.add(s.id);
 ok(Number.isSafeInteger(s.group_events)&&s.group_events>=0&&nn(s.effort_sqmi),"survey count/effort");
 ok(prob(s.availability)&&prob(s.detection_given_available),"calibrated activity/detection required");
 const e=s.effort_sqmi*s.availability*s.detection_given_available;ok(e>0||s.group_events===0,"positive events at zero exposure");exposure+=e;count+=s.group_events;
 }
 ok(Number.isSafeInteger(count)&&nn(exposure)&&exposure>0,"nonidentifiable zero exposure");
 const mle=count/exposure;ok(nn(mle),"density overflow");
 return {scope:"synthetic_only",group_events:count,effective_effort_sqmi:exposure,group_density_mle:mle,individual_density:null,zero_events_prove_absence:false,uncertainty_interval:null,placement:"not_authorized"};
}
const d='research/reconciliation/',json=p=>JSON.parse(fs.readFileSync(d+p,'utf8'));const saved=json('spatial_triage_v77.json'),actual=triage(json('spatial_measure_additions_v76.json').result,json('spatial_evidence_inventory_v74.json').inventory,json('spatial_measures_v75.json').result,saved.categories);if(JSON.stringify(actual)!==JSON.stringify(saved.result))throw Error('triage parity');const fixture=json('encounter_fixture_v77.json');if(JSON.stringify(encounter(fixture.forward.input))!==JSON.stringify(fixture.forward.expected)||JSON.stringify(estimateGroupDensity(fixture.inverse.input))!==JSON.stringify(fixture.inverse.expected))throw Error('fixture parity');console.log({triage:actual.counts,forward:fixture.forward.expected,inverse:fixture.inverse.expected});
