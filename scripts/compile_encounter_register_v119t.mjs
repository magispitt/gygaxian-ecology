// V119t active obligation register; historical allocators remain unchanged.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const d='research/reconciliation/', addr={
  claims:d+'v113_unified_claim_ledger.json',
  legacy:d+'v119f_encounter_groups.json',
  fields:d+'encounter_field_inventory_v78.json',
  scoped:'data/scoped_requirements_v119o.json',
  audit:'data/encounter_source_audit_v119t.json'
};
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const sum=a=>a.reduce((n,x)=>n+x,0);
const expand=ranges=>[...new Set(ranges.flatMap(([a,b])=>Array.from({length:b-a+1},(_,i)=>a+i)))].sort((a,b)=>a-b);
function finite(profile,scope,sizes,{unit='individuals',status='finite',basis='inherited_v119f',claim=null}={}){
  assert(sizes.length&&sizes.every((v,i)=>Number.isSafeInteger(v)&&v>0&&(i===0||v>sizes[i-1])),profile+' invalid finite support');
  const memberSlots=unit==='individuals'||unit==='insects_per_swarm'?sum(sizes):null;
  return {id:scope.includes(':')&&scope.startsWith(profile+':')?scope:profile+':'+scope,unit,status,basis,sizes,groups:sizes.length,member_slots:memberSlots,collective_units:['patches','pudding_bodies'].includes(unit)?sum(sizes):unit==='insects_per_swarm'?sizes.length:null,claim};
}
// Adversarial checks: malformed supports cannot silently turn into finite partitions.
assert.throws(()=>finite('TEST','bad',[2,2]));
assert.throws(()=>finite('TEST','bad',[2,1]));
assert.throws(()=>finite('TEST','bad',[0,1]));
assert.throws(()=>finite('TEST','bad',[]));
assert.throws(()=>finite('TEST','bad',[1.5]));
assert.equal(finite('TEST','patch',[1],{unit:'patches'}).member_slots,null);
const fullProfiles=Array.from({length:4},(_,i)=>d+'v113_profile_ledger_'+(i+1)+'.json');
const historicalInput=[...Object.values(addr),...fullProfiles];
const inventory=read(addr.fields).inventory.rows;
const sources=read(addr.audit), scoped=read(addr.scoped), claims=read(addr.claims);
const ledger=fullProfiles.flatMap(f=>read(f).profiles), legacy=read(addr.legacy);
const map=(rows,key)=>{const out=new Map(rows.map(r=>[r[key],r]));assert.equal(out.size,rows.length,'duplicate '+key);return out};
const byProfile=map(ledger,'profile_id'), byField=map(inventory,'id'), byClaim=map(claims.claims,'id');
const legacyById=map(legacy,'profile');
const audit=map(sources.records.flatMap(a=>a.profiles.map(profile=>({...a,profile}))), 'profile');
const priorScopes=map(scoped.encounter_scopes,'id');
assert.equal(sources.source_id,scoped.source_registry);
assert.equal(ledger.length,693);assert.equal(legacy.length,693);assert.equal(inventory.length,693);assert.equal(claims.claims.length,271);
const rankRefs=new Map();
for(const [id,r] of Object.entries(scoped.rank_obligations))for(const p of r.profiles??[r.profile])rankRefs.set(p,[...(rankRefs.get(p)??[]),id]);
const assocRefs={S0324:['thorny'],S0379:['thorny'],S0471:['whales'],S0472:['whales']};
const ordinary=new Set(['range_unspecified_distribution','point','range_with_consistent_dice','printed_dice']);
const rows=[];
for(const l of ledger){
  const id=l.profile_id, h=legacyById.get(id), f=byField.get(id), a=audit.get(id);
  assert(h&&f&&h.raw===l.encounter_raw,id+' raw historical join');
  assert(h.raw===f.size_raw||(id==='S0371'&&f.size_raw==='1 per 2 flowers (10 or better)'&&h.raw==='1 per 2 flowers'),id+' unexpected V78 raw divergence');
  assert.equal(h.groups.length,h.group_count,id+' legacy group count');
  assert.equal(sum(h.groups.map(g=>g.size)),h.encounter_sum,id+' legacy slot count');
  if(h.hold)assert(a&&a.review===undefined,id+' missing fresh held review');
  if(a){assert.equal(a.raw,h.raw,id+' audit raw mismatch'); assert(a.pages.includes(Number(l.printed_page)),id+' audit page mismatch');}
  const claimIds=[...new Set([...l.claim_ids,...l.shared_claim_ids])];
  const refs=claimIds.map(cid=>{const c=byClaim.get(cid);assert(c,id+' missing claim '+cid);return {id:cid,kind:c.kind,semantic:c.semantic,unit:c.unit,scope:c.scope,endpoint:c.scoped_endpoint_candidate,source_pages:c.source_pages,role:l.claim_ids.includes(cid)?'own_profile_link':'shared_link'}});
  const status=a?.status??(ordinary.has(h.status)?'finite':h.status==='qualified_or_alternative'?'qualified_inherited':h.status==='not_applicable'?'reference_only':null);
  assert(status,id+' unclassified historical status');
  const row={profile:id,name:l.name,page:l.printed_page,raw:h.raw,original_field:f.size_raw,field_provenance:f.size_provenance,legacy_status:h.status,legacy_hold:h.hold,status,source_review:a?(a.review??'fresh_printed_cell_and_extracted_context'):'inherited',source_pages:a?.pages??[Number(l.printed_page)],note:a?.note??(status==='qualified_inherited'?h.note||'Printed qualified numeric outcomes; inherited support, context/membership not fully adjudicated.':status==='reference_only'?'Reference template; not an independent group obligation.':null),
    scopes:[],conditional_scopes:[],context:null,settlement:null,associated:a?.associated??[],claim_refs:refs,identity_refs:l.identity_refs,own_stock_compatible_claims:l.own_stock_compatible_claims,shared_stock_compatible_claims:l.shared_stock_compatible_claims,rank_refs:rankRefs.get(id)??[],associated_refs:assocRefs[id]??[],fallback:l.fallback,legacy:{group_count:h.group_count,slots:h.encounter_sum,conditional_credited:h.credited,credit_source:h.credit_source,credit_type:h.credit_type,additional_slots:h.additional_slots},membership:null};
  const take=(s,scope='encounter',options={})=>row.scopes.push(finite(id,scope,s,options));
  const candidate=(s,scope,options={})=>row.conditional_scopes.push(finite(id,scope,s,{status:'conditional_not_additive',...options}));
  const evidence=a?'fresh_source_interpretation':'inherited_v119f';
  switch(status){
    case 'finite': take(h.groups.map(g=>g.size));break;
    case 'qualified_inherited': candidate(h.groups.map(g=>g.size),'qualified_union');break;
    case 'finite_qualified':case 'finite_and_settlement':
      take(expand(a.support),'encounter',{status:status,basis:evidence});
      if(a.settlement)row.settlement={...a.settlement,status:'source_supported_scope',additive:false};
      break;
    case 'finite_entity': take(expand(a.support),'bodies',{unit:'pudding_bodies',status:'finite_qualified',basis:evidence});break;
    case 'qualified_scope_unresolved': candidate(expand(a.support),'qualified_union',{basis:evidence});break;
    case 'scope_ambiguous':
      take(expand(a.support),'small_encounter',{basis:'source_supported_small_range'});
      candidate(expand(a.alternative),'large_if_encounters',{basis:evidence});
      row.settlement={maximum_total:a.candidate_settlement_max,status:'alternative_if_settlement_not_confirmed',range:a.alternative[0],additive:false};
      row.context={kind:'scope_alternative',exclusive_at_interpretation_level:true,finite_complete:false};
      break;
    case 'malformed':case 'contradictory':
      a.candidate_supports.forEach((s,i)=>candidate(expand(s),'reading_'+(i+1),{basis:evidence}));
      row.context={kind:status,exclusive_at_interpretation_level:true,finite_complete:false};break;
    case 'variable': row.context={kind:'variable',finite_complete:false,presence_required:true};break;
    case 'context_presence':
      candidate(expand(a.support),'presence_candidate',{basis:'solitary_organization_not_exhaustive'});
      row.context={kind:'context_presence',finite_complete:false,presence_required:true};break;
    case 'finite_plus_variable':
      take(expand(a.support),'printed_range',{basis:evidence});row.context={kind:'variable_crew',finite_complete:false};break;
    case 'unbounded':row.context={kind:'unbounded',lower_bound:a.lower_bound,upper_bound:null,finite_complete:false};break;
    case 'collective':
      for(const sw of a.swarms){assert(byClaim.has(sw.claim));take(Array.from({length:sw.outcomes},(_,i)=>(i+1)*sw.step),sw.scope,{unit:'insects_per_swarm',basis:evidence,claim:sw.claim});}
      if(a.swarms.length>1)row.context={kind:'form_specific_coverage',identity_and_simultaneous_membership_unresolved:true};break;
    case 'patch': take([1],'patch',{unit:'patches',basis:evidence});break;
    case 'host_capacity':row.context={kind:'host_capacity',host_profile:a.host_profile,maximum_per_host:a.maximum,claim:a.claim,independent_encounter:false};assert(byProfile.has(a.host_profile)&&byClaim.has(a.claim));break;
    case 'v119o_scoped':
      for(const sc of scoped.encounter_scopes.filter(s=>s.profile===id)){
        let prev=0;for(const g of sc.groups){assert.equal(g.member_start,prev+1);assert.equal(g.member_end-g.member_start+1,g.size);prev=g.member_end;}
        assert.deepEqual(sc.sizes,sc.groups.map(g=>g.size));assert.equal(prev,sc.slots);
        take(sc.sizes,sc.id,{basis:'preserved_V119o_scope'});
      }assert(row.scopes.length>0);break;
    case 'reference_only':break;
    default:throw Error(id+' unhandled '+status);
  }
  // Never promote an alternative to an additive reservation. Scoped V113 obligations are retained by stable IDs.
  for(const s of row.scopes.concat(row.conditional_scopes)){assert(s.claim===null||claimIds.includes(s.claim),id+' swarm claim not linked');}
  if(row.settlement?.claim)assert(claimIds.includes(row.settlement.claim),id+' settlement claim not linked');
  rows.push(row);
}
assert.equal(audit.size,67);assert.equal(rows.filter(r=>r.legacy_hold).length,24);
assert.deepEqual(new Set(rows.flatMap(r=>r.claim_refs.map(c=>c.id))),new Set(byClaim.keys()));
assert.deepEqual(rows.flatMap(r=>r.scopes.filter(s=>s.basis==='preserved_V119o_scope').map(s=>s.id)).sort(),[...priorScopes.keys()].sort());
const index=map(rows,'profile');
assert.deepEqual(index.get('S0170').scopes,[]);assert.deepEqual(index.get('S0253').scopes,[]);
assert.equal(index.get('S0311').context.upper_bound,null);assert(!index.get('S0311').scopes.length);
assert.equal(index.get('S0371').context.maximum_per_host,6);assert(!index.get('S0371').scopes.length);
assert.equal(sum(index.get('V7A011').scopes.map(s=>s.member_slots)),6315);assert.equal(index.get('S0478').scopes[0].member_slots,78);
assert.equal(index.get('V7A006').scopes[0].member_slots,21);assert.equal(index.get('V7A006').settlement.maximum_total,72);
assert.equal(index.get('S0267').scopes[0].member_slots,5050000);
assert.equal(index.get('S0267').scopes[0].sizes.length,100);
assert.equal(index.get('S0267').scopes[0].sizes[1],2000);
assert.equal(index.get('S0324').scopes[0].member_slots,285);
assert.equal(index.get('S0124').scopes[0].member_slots,44);
assert.equal(index.get('S0124').conditional_scopes[0].member_slots,25050);
assert.equal(index.get('S0324').conditional_scopes[0].member_slots,44715);
assert.equal(index.get('S0371').original_field,'1 per 2 flowers (10 or better)');
assert.equal(index.get('S0304').associated[0].maximum,5);
for(const p of ['S0381','S0382','S0383','S0384'])assert.equal(index.get(p).scopes[0].member_slots,null);
assert.equal(sum(index.get('S0268').scopes.map(s=>s.member_slots)),151500000);
assert.equal(rows.filter(r=>r.status==='patch').reduce((n,r)=>n+r.scopes[0].collective_units,0),3);
const byStatus={};for(const r of rows)byStatus[r.status]=(byStatus[r.status]??0)+1;
const activeScopes=rows.flatMap(r=>r.scopes), conditionalScopes=rows.flatMap(r=>r.conditional_scopes);
const uniqueScope=new Set();for(const s of activeScopes.concat(conditionalScopes)){assert(!uniqueScope.has(s.id));uniqueScope.add(s.id);}
const summary={profiles:rows.length,claims:byClaim.size,by_status:byStatus,legacy_held:rows.filter(r=>r.legacy_hold).length,fresh_held_cell_reviews:rows.filter(r=>r.legacy_hold&&r.source_review==='fresh_printed_cell_and_extracted_context').length,additional_text_reviewed:rows.filter(r=>r.source_review==='fresh_extracted_text_only').length,generic_prose_reviewed:rows.filter(r=>r.source_review==='inherited_table_fresh_generic_prose').length,active_finite_individual_groups:sum(activeScopes.filter(s=>s.unit==='individuals').map(s=>s.groups)),active_finite_individual_slots:sum(activeScopes.filter(s=>s.unit==='individuals').map(s=>s.member_slots)),conditional_profile_count:rows.filter(r=>r.conditional_scopes.length).length,conditional_scope_count:conditionalScopes.length,legacy_raw_encounter_slots:sum(legacy.map(r=>r.encounter_sum)),legacy_raw_encounter_groups:sum(legacy.map(r=>r.group_count)),swarm_group_obligations:sum(activeScopes.filter(s=>s.unit==='insects_per_swarm').map(s=>s.groups)),swarm_member_slots_by_form:Object.fromEntries(activeScopes.filter(s=>s.unit==='insects_per_swarm').map(s=>[s.id,s.member_slots])),patches:sum(activeScopes.filter(s=>s.unit==='patches').map(s=>s.collective_units)),pudding_body_groups:sum(activeScopes.filter(s=>s.unit==='pudding_bodies').map(s=>s.groups)),pudding_bodies:sum(activeScopes.filter(s=>s.unit==='pudding_bodies').map(s=>s.collective_units)),not_finite_complete:rows.filter(r=>r.context?.finite_complete===false).map(r=>r.profile),qualified_scope_unresolved:rows.filter(r=>['qualified_inherited','qualified_scope_unresolved','scope_ambiguous'].includes(r.status)).map(r=>r.profile),global_census:null,placement_verified:0,feasibility:'not_demonstrated'};
const manifest={version:'V119t',authority:'active obligation register (not an allocated population)',source_id:sources.source_id,source_sha256:sources.sha256,policy:'Permanent Option A: one distinct simultaneous group per attainable finite encounter size, plus maximum applicable settlement and demographic obligations. Scope-specific units; conditional interpretations not additive. Within each scope, group ID is scope ID + colon + size; sizes ordered ascending partition abstract slots contiguously from one. No member identity allocated.',inputs:Object.fromEntries(historicalInput.map(p=>[p,sha(p)])),claim_register:{source:addr.claims,claims:claims.claims.length,scope_relationships:claims.scope_relationships.length,alternative_groups:claims.alternative_groups.length,identity_relationships:claims.identity_relationships.length,variant_obligations:claims.variant_obligations.length,authority:'all stable V113 claims, relationship, identity, alternative and variant records retained; no automatic addition or deletion'},scoped_register:{source:addr.scoped,encounter_scope_ids:[...priorScopes.keys()],rank_keys:Object.keys(scoped.rank_obligations),associated_keys:Object.keys(scoped.associated_obligations),other_keys:['resource_mapping','holds'],authority:'V119o scope/rank/associated rules and holds remain unchanged, not additive to groups without membership proof'},summary,parts:[]};
// Shard by original V113 profiling order to keep individual files manageable.
// Rows are one line each, JSON still directly parseable; content hashes link to a single active manifest.
const files=new Map();
let start=0;
for(let i=0;i<fullProfiles.length;i++){
 const count=read(fullProfiles[i]).profiles.length;
 const part={version:'V119t',part:i+1,profiles:rows.slice(start,start+count)};start+=count;
 const filename=d+'v119t_encounter_register_'+(i+1)+'.json';
 const content='{"version":"V119t","part":'+part.part+',"profiles":[\n'+part.profiles.map(r=>JSON.stringify(r)).join(',\n')+'\n]}\n';
 files.set(filename,content);manifest.parts.push({path:filename,profiles:count,sha256:crypto.createHash('sha256').update(content).digest('hex')});
}
assert.equal(start,693);
files.set(d+'v119t_encounter_register.json',JSON.stringify(manifest,null,2)+'\n');
if(process.argv.includes('--write'))for(const [p,v] of files)fs.writeFileSync(p,v);
else for(const [p,v] of files)assert.equal(fs.readFileSync(p,'utf8'),v,'artifact parity '+p);
console.log(JSON.stringify(summary,null,2));
