// V119v: conditional identity certificates, not a world census. Run from repo root.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {compile as compileProduction} from './compile_dependent_stocks_v118a.mjs';
const D='research/reconciliation/', inputs={};
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const read=p=>{inputs[p]=sha(p);return JSON.parse(fs.readFileSync(p,'utf8'))};
const bytes=p=>{inputs[p]=sha(p);return fs.readFileSync(p,'utf8')};
const obj=n=>read(D+n+'.json');
let checks=0,negative=0;
const ok=(b,m)=>{assert.ok(b,m);checks++};
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const sum=a=>a.reduce((x,y)=>x+y,0);
const t=obj('v119t_encounter_register'),u=obj('v119u_settlement_census'),v=obj('v113_unified_claim_ledger'),a=obj('v118a_dependent_stocks'),links=obj('v116b_pool_links');
const parts=(x,key)=>x.parts.flatMap(p=>{ok(sha(p.path)===p.sha256,p.path+' hash');return read(p.path)[key].map(r=>({...r,input_part:p.path}))});
const profiles=parts(t,'profiles'), settlements=parts(u,'cases');
const pm=new Map(profiles.map(p=>[p.profile,p])), sm=new Map(settlements.map(c=>[c.id,c]));
const cl=new Map(v.claims.map(c=>[c.id,c])),vr=new Map(), rr=new Map(v.identity_relationships.map(r=>[r.id,r]));
for(let i=1;i<=4;i++)for(const p of obj('v113_profile_ledger_'+i).profiles)vr.set(p.profile_id,p);
eq([pm.size,vr.size,cl.size,rr.size,v.variant_obligations.length,sm.size],[693,693,271,220,137,162],'upstream coverage');
const active=new Map(profiles.flatMap(p=>p.scopes.map(s=>[s.id,{...s,profile:p.profile}])));
const scopes=new Map(profiles.flatMap(p=>[...p.scopes,...p.conditional_scopes].map(s=>[s.id,{...s,profile:p.profile}])));
const n=p=>{const s=pm.get(p)?.scopes;ok(s?.length===1&&s[0].unit==='individuals'&&Number.isSafeInteger(s[0].member_slots)&&s[0].member_slots===sum(s[0].sizes),'explicit individual scope '+p);return s[0].member_slots};
const cases=[],edges=[],holds=[];
const hold=(id,refs,reason,extra={})=>{holds.push({id,refs,reason,...extra});};
const endpoint=new Set([...pm.keys(),...v.variant_obligations.map(x=>x.candidate_id),'GROUP:HUMAN',...cl.keys(),...sm.keys()]);
const relationPolicy={
 reference_only:'reference_not_individual',nonadditive_category:'category_not_additional',
 identity_state:'phase_or_role_compatibility_required',identity_unresolved:'no_merge_or_independent_count',
 reproductive_relation:'distinct_related_entities_not_equivalence',shared_population:'compatible_subsets_only',
 production_dependency:'producer_distinct_from_product',association:'association_not_equivalence',
 unresolved:'presence_or_scope_unresolved',individual_reference:'named_identity_not_extra_species'
};
for(const r of v.identity_relationships){
 ok(endpoint.has(r.subject.id)&&r.targets.every(t=>endpoint.has(t)),'relationship endpoints '+r.id);
 ok(relationPolicy[r.semantic_kind],'relation kind');
 // Direction exactly as registered, not an inferred direction of transformation.
 edges.push({id:r.id,from:r.subject.id,to:r.targets,kind:r.relation,semantic:r.semantic_kind,rule:relationPolicy[r.semantic_kind],blocked:r.blocked,source:{file:r.source_file,pages:r.printed_pages,verification:r.evidence_status,ref:r.id}});
 if(r.blocked||['identity_state','shared_population','nonadditive_category','reproductive_relation','association','identity_unresolved','unresolved','individual_reference','production_dependency'].includes(r.semantic_kind))
  hold('V119v/relationship/'+r.id,[r.id,r.subject.id,...r.targets],'Cross-case identity/scope remains unselected; '+r.counting,{source_blocked:r.blocked});
}
for(const x of v.variant_obligations)hold('V119v/variant/'+x.candidate_id,[x.candidate_id,...x.targets],x.counting,{source_status:x.status});
const routeMap=new Map(a.dependent_routes.map(r=>[r.profile,r]));
const oldCases=new Map();
for(const ver of ['v118b1','v118b2','v118b3'])for(const c of obj(ver+'_dependent_phases').cases)oldCases.set(c.id,{...c,input:D+ver+'_dependent_phases.json'});
eq([oldCases.size,routeMap.size],[30,112],'phase model coverage');
const slot=(pool,start,n)=>({pool,start,n});
const positive=x=>Number.isSafeInteger(x)&&x>0;
const overlaps=(a,b)=>a.pool===b.pool&&a.start<b.start+b.n&&b.start<a.start+a.n;
function checkCase(c){
 const pools=new Map(c.pools.map(p=>[p.id,p]));
 assert.equal(pools.size,c.pools.length,c.id+' pool ids');
 for(const p of c.pools)assert(positive(p.n),c.id+' capacity');
 const check=s=>{assert(pools.has(s.pool)&&Number.isSafeInteger(s.start)&&s.start>=0&&positive(s.n)&&s.start+s.n<=pools.get(s.pool).n,c.id+' interval bounds')};
 const disjoint=(ss,label)=>{for(const s of ss)check(s);const a=[...ss].sort((a,b)=>a.pool.localeCompare(b.pool)||a.start-b.start);for(let i=1;i<a.length;i++)assert(!overlaps(a[i-1],a[i]),label+' overlap')};
 const members=new Map(c.memberships.map(m=>[m.id,m]));assert.equal(members.size,c.memberships.length);
 for(const m of c.memberships){disjoint(m.slots,c.id+' '+m.id);assert.equal(sum(m.slots.map(s=>s.n)),m.n)}
 // Physical states in a simultaneous phase may never overlap. Roles/subsets are checked separately.
 for(const phase of new Set(c.memberships.map(m=>m.phase)))disjoint(c.memberships.filter(m=>m.phase===phase&&m.exclusive).flatMap(m=>m.slots),c.id+' '+phase+' exclusive states');
 const groupIds=new Set();
 for(const g of c.groups){
  const s=active.get(g.scope),m=members.get(g.member);
  assert(s&&s.profile===g.profile&&s.sizes.includes(g.size)&&g.id===s.id+':'+g.size&&!groupIds.has(g.id),c.id+' group support');
  groupIds.add(g.id);assert(m&&m.profile===g.profile&&g.phase===m.phase&&sum(g.slots.map(s=>s.n))===g.size,c.id+' group membership');
  for(const q of g.slots){check(q);assert(m.slots.some(b=>b.pool===q.pool&&b.start<=q.start&&b.start+b.n>=q.start+q.n),c.id+' group not in membership')}
 }
 for(const phase of new Set(c.groups.map(g=>g.phase))){
  const gs=c.groups.filter(g=>g.phase===phase);
  disjoint(gs.filter(g=>!g.group_parent).flatMap(g=>g.slots),c.id+' group disjointness');
  disjoint(gs.filter(g=>g.group_parent).flatMap(g=>g.slots),c.id+' role group disjointness');
  for(const g of gs.filter(g=>g.group_parent)){const parent=gs.find(p=>p.id===g.group_parent&&!p.group_parent);assert(parent&&parent.profile==='V6A020'&&['V6A013','V6A029'].includes(g.profile)&&g.slots.every(a=>parent.slots.some(b=>a.pool===b.pool&&b.start<=a.start&&b.start+b.n>=a.start+a.n)),c.id+' role parent eligibility')}
 }
 for(const s of c.complete_scopes)assert.deepEqual(c.groups.filter(g=>g.scope===s).map(g=>g.size).sort((a,b)=>a-b),[...active.get(s).sizes].sort((a,b)=>a-b));
 const values=Object.fromEntries(c.memberships.map(m=>[m.id,m.n]));for(const r of c.requirements){assert(Number.isSafeInteger(r.n)&&r.n>=0&&!Object.hasOwn(values,r.id));values[r.id]=r.n}
 for(const r of c.inherited_constraints??[]){const z=sum(Object.entries(r.terms).map(([k,v])=>{assert(Object.hasOwn(values,k));return values[k]*v}));assert(r.op==='eq'?z===r.rhs:r.op==='ge'&&z>=r.rhs,c.id+' inherited constraint')}
 for(const l of c.links){
  const x=members.get(l.from),y=members.get(l.to);
  assert(x&&y,c.id+' link endpoints');
  if(l.kind==='same_identity_across_phases'){assert(x.phase!==y.phase,c.id+' same identity phase');assert.deepEqual(x.slots,y.slots,c.id+' same identity intervals')}
  else if(l.kind==='distinct_entities'){assert(!x.slots.some(a=>y.slots.some(b=>overlaps(a,b))),c.id+' distinct dependency entities')}
  else if(l.kind==='subset'){assert(x.slots.every(a=>y.slots.some(b=>a.pool===b.pool&&b.start<=a.start&&b.start+b.n>=a.start+a.n)),c.id+' subset membership');}
  else throw Error('unknown link '+l.kind);
  if(l.ratio)assert(x.n===y.n*l.ratio[0]/l.ratio[1],c.id+' dependency ratio');
 }
 for(const [claimId,ss] of Object.entries(c.claim_memberships??{})){disjoint(ss,c.id+' claim');assert.equal(sum(ss.map(s=>s.n)),cl.get(claimId)?.source_reference)}
}
function make(id,source,assumptions=[]){
 const old=oldCases.get(id);
 const c={id:'V119v/'+id,source:old?{file:old.input,case:id,pages:old.printed_pages??old.source?.printed_pages,verification:old.verification??old.source?.verification}:source,assumptions,holds:old?.holds??[],pools:[],memberships:[],groups:[],complete_scopes:[],requirements:[],links:[],inherited_constraints:old?.rows??old?.constraints??[],selected:false,global_additive:false,population_credit_authorized:false};
 const pool=(id,k,unit='individual_identity')=>{ok(positive(k),'positive pool');c.pools.push({id,n:k,unit});return id};
 const mem=(id,phase,ss,profile=null,exclusive=true)=>{c.memberships.push({id,phase,slots:ss,n:sum(ss.map(s=>s.n)),profile,exclusive});return id};
 const cohort=(id,k,phase,unit='individual_identity',profile=null)=>mem(id,phase,[slot(pool(id,k,unit),0,k)],profile);
 const req=(id,k,unit)=>{c.requirements.push({id,n:k,unit,stock:false});return id};
 const link=(kind,from,to,ratio=null)=>c.links.push({id:c.id+'/link/'+(c.links.length+1),kind,from,to,ratio});
 const group=(id,p,phase='initial',existing=null,exclusive=true)=>{
   const s=pm.get(p).scopes[0], count=n(p);
   const ss=existing??[slot(pool(id,count),0,count)];
   ok(sum(ss.map(x=>x.n))===count,'complete encounter membership '+p);
   mem(id,phase,ss,p,exclusive);let start=0;
   for(const size of s.sizes){let skip=start,left=size,gslots=[];for(const x of ss){if(skip>=x.n){skip-=x.n;continue}const k=Math.min(left,x.n-skip);gslots.push(slot(x.pool,x.start+skip,k));left-=k;skip=0;if(!left)break}ok(left===0,'group fill');
    c.groups.push({id:s.id+':'+size,scope:s.id,profile:p,size,phase,member:id,slots:gslots});start+=size}
   c.complete_scopes.push(s.id);return id;
 };
 const same=(id,phase,from,profile=null)=>{const m=c.memberships.find(x=>x.id===from);mem(id,phase,structuredClone(m.slots),profile);link('same_identity_across_phases',id,from);return id};
 const finish=()=>{checkCase(c);checks++;cases.push(c);for(const m of c.memberships)edges.push({id:c.id+'/contains/'+m.id,from:c.id,to:[c.id+'/member/'+m.id],kind:'case_local_membership',phase:m.phase,source:c.source});for(const l of c.links)edges.push({...l,from:c.id+'/member/'+l.from,to:[c.id+'/member/'+l.to],source:c.source});
  for(const m of c.memberships)if(m.profile)edges.push({id:c.id+'/membership/'+m.id,from:m.profile,to:[c.id+'/member/'+m.id],kind:'conditional_membership',source:c.source});
  for(const r of c.requirements)edges.push({id:c.id+'/requirement/'+r.id,from:c.id,to:[c.id+'/requirement/'+r.id],kind:'historical_event_or_input_requirement',unit:r.unit,source:c.source});
  for(let i=0;i<c.holds.length;i++)hold(c.id+'/hold/'+(i+1),[c.id,...(old?.profiles??[])],c.holds[i]);return c};
 return {c,pool,mem,cohort,req,link,group,same,finish};
}
const G=(id,fn,assumptions=[])=>{const x=make(id,null,assumptions);fn(x);return x.finish()};
// Explicit phase certificates. Retain all historical formula rows; values now cover V119t, not V118 maxima.
G('gloomwing_concurrent_stages',x=>{x.group('adults','S0193');const larvae=x.pool('clutch',5,'hatchling_identity');x.group('larvae','S0194','initial',[slot(larvae,0,1)]);x.cohort('past_incubation_corpses',1,'preinitial','corpse');x.mem('past_hatchlings','preinitial',[slot(larvae,0,5)]);x.link('subset','larvae','past_hatchlings');},['Inherited illustrative clutch of five; surviving larva not additional to that clutch. First interval denotes the one illustrative surviving larva; individual selection is arbitrary, not source evidence.']);
G('lich_demilich_concurrent_states',x=>{x.group('lich','S0289');x.group('demilich','S0290');const slots=x.c.memberships.flatMap(m=>m.slots);x.mem('prior_wizard_identities','preinitial',slots);},['Separate current lich and demilich; historical precursor membership reuses their two identity slots, not current living wizards.']);
G('histachii_conversion',x=>{x.group('histachii','V49A009');x.group('yuan_ti','S0487');x.same('successful_human_precursors','preinitial','histachii');x.link('distinct_entities','histachii','yuan_ti');},['One successful human conversion per current histachii; does not debit current living humans or assert producer capacity.']);
G('invisible_stalker_visit',x=>{x.group('prime_visitor','S0271','visit');x.same('native_identity','previsit','prime_visitor');});
G('intellect_devourer_stage_and_prey',x=>{x.group('adult','S0269');x.group('larva','S0270');x.req('prior_maturations',n('S0269'),'event');x.cohort('prior_psionic_brains',n('S0269'),'preinitial','consumed_brain');x.link('distinct_entities','prior_psionic_brains','adult',[1,1]);},['Inherited one consumed brain per ordinary maturation; no host species or annual prey inferred.']);
G('maedar_glyptar_transfer',x=>{x.group('living_maedar','S0315');x.group('glyptar','S0316');x.req('prior_maedar_transfers',1,'event');x.cohort('occupied_crystals',1,'initial','gemstone');x.same('pretransfer_maedar','preinitial','glyptar');x.link('distinct_entities','glyptar','occupied_crystals',[1,1]);});
G('red_slaad_host_birth',x=>{let k=n('S0404');x.group('red_slaad','S0404');x.same('successful_eggs','preinitial','red_slaad');x.req('fatal_host_events',k,'host_death_event');x.cohort('illustrative_distinct_hosts',k,'preinitial','host_identity');x.link('distinct_entities','illustrative_distinct_hosts','successful_eggs',[1,1]);x.link('distinct_entities','illustrative_distinct_hosts','red_slaad');},['Retains V118b2 one fatal event per successful egg scenario; distinct-host assumption is illustrative, not a universal ratio (multiple implants unresolved).']);
G('phycomid_host_conversion',x=>{let k=n('S0154');x.group('phycomids','S0154');x.req('successful_conversions',k,'event');x.cohort('consumed_hosts',k,'preinitial','host_identity');x.link('distinct_entities','consumed_hosts','phycomids',[1,1]);},['Conditional all-host-conversion history; inherited table/prose conflict preserved; no universal reproductive route.']);
G('gas_spore_terminal_host_batch',x=>{let k=n('S0156');x.group('gas_spores','S0156');x.req('infection_batches',1,'event');x.cohort('dead_parent_spores',1,'preinitial','dead_spore');x.cohort('dead_hosts',1,'preinitial','host_identity');x.same('emerged_spores','emergence','gas_spores');x.link('distinct_entities','dead_hosts','dead_parent_spores',[1,1]);x.link('distinct_entities','dead_parent_spores','gas_spores');x.c.alternatives={exact_emerged:k,batch_counts:Array.from({length:Math.floor(k/2)-Math.ceil(k/8)+1},(_,i)=>Math.ceil(k/8)+i),source_clutch_range:[2,8],selection:null};},['One successful batch of six shown; alternative 2–3 batches retained, extra non-survivors/failed batches unbounded.']);
G('phoenix_terminal_replacement',x=>{let k=n('S0362'),p=x.pool('survivors',k-1),old=x.pool('terminal_adult',1),young=x.pool('replacement_young',1);x.mem('before','pre_event',[slot(p,0,k-1),slot(old,0,1)]);x.group('after','S0362','post_event',[slot(p,0,k-1),slot(young,0,1)]);x.req('terminal_events',1,'event');x.req('adult_deaths',1,'death');x.req('young_births',1,'birth');x.mem('old_parent','transition',[slot(old,0,1)]);x.mem('offspring','transition',[slot(young,0,1)]);x.link('distinct_entities','old_parent','offspring',[1,1]);},['Replacement birth does not equate parent and offspring; whether young satisfy ordinary encounter profile held (post-event encounter group eligibility conditional).']);
G('rot_grub_refuse_presence',x=>{x.group('refuse_grubs','V49A008');x.req('living_hosts_required_by_witness',0,'host_identity');},['Refuse-only presence witness, not proof that ongoing host demand is zero.']);
G('wolfwere_alternate_forms',x=>{let k=n('S0481');x.group('wolfwere_identities','S0481');const ss=x.c.memberships[0].slots;x.mem('wolf_form','initial',ss,null,false);x.link('subset','wolf_form','wolfwere_identities',[1,1]);x.req('humanoid_form',0,'state_membership');x.req('hybrid_form',0,'state_membership');x.same('alternate_humanoid_state','alternate_time','wolfwere_identities');x.same('alternate_hybrid_state','another_time','wolfwere_identities');},['All initial groups provisionally wolf form; alternate form witnesses temporal only, not ordinary human/wolf profiles.']);
G('hatori_size_stages',x=>{x.group('lesser','S0237');x.group('greater','S0238');},['Concurrent stages distinct.']);
for(const [suffix,p] of [['air','S0125'],['earth','S0126'],['fire','S0127'],['water','S0128']])G('elemental_'+suffix+'_transfer',x=>{let k=n(p);x.group('prime_visitor',p,'visit');x.same('native_before','previsit','prime_visitor');x.same('native_returned','postvisit','prime_visitor');x.cohort('local_shell',k,'visit','shell_not_independent_creature');x.link('distinct_entities','local_shell','prime_visitor',[1,1]);},['Conditional ordinary summoning/return; no concurrent native-residence credit.']);
for(const [suffix,p] of [['common','S0400'],['animal','S0401'],['monster','S0402'],['giant','S0403'],['common_zombie','S0491'],['monster_zombie','S0492']])G('remains_'+suffix,x=>{let k=n(p),old=oldCases.get('remains_'+suffix);const ss=[slot(x.pool('body_identities',k,old.variables[1].unit),0,k)];x.group('active_undead',p,'initial',ss);x.same('distinct_body_inputs','preinitial','active_undead');x.req('successful_animations',k,'individual_animation_outcome');},['Each animated body uses distinct remains in this route; no living person assigned. Across these six concurrent candidates body pools must stay distinct.']);
for(const [suffix,p] of [['banshee','S0011'],['ghost','S0168'],['revenant','S0388'],['wight','S0476'],['wraith','S0482'],['spectre','S0417'],['sea_zombie','S0495']])G('postmortem_'+suffix,x=>{let k=n(p),old=oldCases.get('postmortem_'+suffix);const ss=[slot(x.pool('historical_to_undead_identity',k,old.variables[1].unit),0,k)];x.group('current_undead',p,'initial',ss);x.same('prior_precursors','preinitial','current_undead');},['Conditional same historical identity; no concurrent living precursor. Body, soul and master/follower eligibility remain unproved across cases.']);
eq(cases.length,30,'all old cases extended');
// Extend existing V119u/V114 membership layouts; references are explicit, not cross-case credit.
function fromSettlement(id,basis,assumptions,fn){
 const s=sm.get(basis);ok(s,'settlement basis');
 const x=make(id,{file:s.input_part,case:s.id,verification:'inherited V119u certificate; no new source reading'},assumptions);
 x.c.settlement_basis=basis;fn(x,s);return x.finish();
}
fromSettlement('tako_sex_partition','V119u/overlay/V114/tako_shared',['Existing local tribe slots are retained; other groups are separate compatible adults, not additional sexes of same individuals. No other tribe allocation.'],(x,s)=>{
 for(const p of s.pools)x.pool(p.id,p.n,p.unit);
 const claims=Object.fromEntries(s.claim_refs.map(r=>[r.claim,r.slots.map(q=>slot(q.pool,q.start,q.n))]));x.c.claim_memberships=claims;
 for(const p of ['S0443','S0444']){
  const g=s.groups.find(g=>g.profile===p),pname=g.slots[0].pool,remaining=n(p)-g.size,extra=x.pool(pname+'_outside_tribe',remaining);
  // Preserve the original matched group's interval, then allocate all remaining sizes.
  const xid=pname+'_encounters',ss=[slot(pname,0,g.size),slot(extra,0,remaining)];
  x.mem(xid,'initial',ss,p);
  let pos=0;for(const size of pm.get(p).scopes[0].sizes){const groupSlots=size===g.size?g.slots:[slot(extra,pos,size)];if(size!==g.size)pos+=size;x.c.groups.push({...g,id:g.scope+':'+size,size,member:xid,phase:'initial',slots:groupSlots});}eq(pos,remaining,'tako unmatched sizes');x.c.complete_scopes.push(g.scope);
 }
 x.mem('tribe_young','initial',[slot('young',0,6)]);x.c.holds.push('Juvenile sex/form and other tribal memberships unresolved.');
});
fromSettlement('bee_colony_castes','V114/giant_bee_hive',['All ordinary worker groups and the soldier encounter can fit within the inherited colony candidate if compatible; queen not quantified. Worker and soldier are physically distinct.'],(x,s)=>{
 for(const p of s.pools)x.pool(p.id,p.n,p.unit);
 x.group('worker_groups','C0048','initial',[slot('workers',0,n('C0048'))]);
 x.group('soldier_groups','C0049','initial',[slot('soldier',0,n('C0049'))]);
 x.mem('worker_colony','initial',[slot('workers',0,200)],null,false);x.link('subset','worker_groups','worker_colony');x.link('distinct_entities','worker_groups','soldier_groups');
 x.c.claim_memberships={'CEN-0057':[slot('workers',0,200)]};x.c.holds.push('Queen and whole colony caste composition, simultaneous hive and encounter context unknown.');
});
fromSettlement('human_occupations_nested_candidate','V114/human_partial_roles_and_hosts',['Conditional occupation reading: all farmer groups coincide exactly with corresponding peasant groups; craft groups fit as subgroups of peasant groups 21–31, separate from farmer roles. This assumes cross-profile simultaneous co-membership is permitted; independent groups remain an alternative. No identity join to V114 captives or converted hosts.'],(x,s)=>{
 x.group('peasant_groups','V6A020');const parents=x.c.groups.slice();const farmerSizes=pm.get('V6A013').scopes[0].sizes,craftSizes=pm.get('V6A029').scopes[0].sizes;
 const role=(id,p,sizes,pick)=>{let ss=sizes.map((k,i)=>{let g=parents.find(g=>g.size===pick(k,i));return slot(g.slots[0].pool,g.slots[0].start,k)});x.group(id,p,'initial',ss,false);let gs=x.c.groups.filter(g=>g.member===id);for(let i=0;i<gs.length;i++)gs[i].group_parent=parents.find(g=>g.size===pick(sizes[i],i)).id;x.link('subset',id,'peasant_groups')};
 role('farmer_groups','V6A013',farmerSizes,k=>k);role('craft_groups','V6A029',craftSizes,(_,i)=>21+i);x.link('distinct_entities','farmer_groups','craft_groups');
 x.c.holds.push('Whether occupational groups can be simultaneously the same parties is not settled; maintain separate disjoint-group alternative. V114’s 100 free adult example and separate captive/converted pools are retained as references, not global credits.');
});
{
 const x=make('human_occupations_distinct_candidate',{file:'research/reconciliation/v119u_membership_cases_1.json',case:'V114/human_partial_roles_and_hosts',verification:'provisional incompatible co-membership branch'},['No cross-profile group overlap; role categories still not independent species.']);
 x.group('peasant_groups','V6A020');x.group('farmer_groups','V6A013');x.group('craft_groups','V6A029');x.finish();
}
fromSettlement('neogi_terminal_stage_and_brood','V107/neogi_cohort',['Conditional simultaneous ordinary and great-old-master cohorts; source terminal transition and brood/defense phases retained. One personal slave per ordinary neogi under inherited CEN-0179 interpretation; species eligibility and inter-profile matching remain unselected.'],(x,s)=>{
 const k=n('S0335');x.group('ordinary','S0335');x.group('master','S0336');x.same('prior_ordinary_master','preinitial','master');
 x.cohort('associated_hulks',k,'initial','associated_umber_hulk_identity');x.link('distinct_entities','associated_hulks','ordinary',[1,1]);
 const brood=x.pool('brood',40,'brood_identity');x.mem('emerging_brood','emergence',[slot(brood,0,40)]);x.mem('surviving_brood','post_cannibalism',[slot(brood,0,6)]);x.mem('defensive_release','alternative_defense',[slot(brood,0,8)]);x.link('subset','surviving_brood','emerging_brood');x.link('subset','defensive_release','emerging_brood');
 x.c.claim_memberships={'CEN-0176':[slot(brood,0,40)],'CEN-0177':[slot(brood,0,6)],'CEN-0178':[slot(brood,0,8)],'CEN-0179':[slot('associated_hulks',0,8)]};x.c.alternatives={defensive_release_vs_ordinary_emergence:'alternative, not additive',selected:null};
 x.c.holds.push('Do not assume the 8-slot inherited slave claim is the world total, or match the 36 candidate associated hulks to S0466 encounter groups without explicit context; no living support population or new ecological credit.');
});
// Managed and feral forms may be connected by escape in a different phase, but
// their required simultaneous groups use distinct identities.
{
 const x=make('managed_feral_pig',{file:D+'v113_unified_claim_ledger.json',ref:'REL-0070',verification:'inherited source-reviewed relationship'},['Illustrative history for feral cohort via escape, not a claim that all wild pigs originate from domestics. Other origin and breed alternatives retained.']);
 x.group('managed_current','C0119');x.group('feral_current','C0120');x.same('managed_before_escape','preinitial','feral_current');x.link('distinct_entities','managed_current','feral_current');x.c.holds.push('Wild ancestry, escaped fraction, managed reproduction and site/context not established.');x.finish();
}
{
 const x=make('lizard_king_role',{file:D+'v113_unified_claim_ledger.json',ref:'REL-0072',verification:'inherited source-reviewed relationship'},['Conservative simultaneous ordinary lizard-man groups and king group; king is a leadership role within the lineage, not another breeding species. No automatic membership as an ordinary lizard man.']);
 x.group('ordinary','V7A003');x.group('king_role','V7A004');x.link('distinct_entities','ordinary','king_role');x.c.holds.push('If ordinary profile eligibility includes king, compatible nested allocation may be possible; no source-backed group equivalence verified. Soft CEN-0167 threshold is not a finite maximum.');x.finish();
}
inputs['data/dragon_age_stages.csv']=sha('data/dragon_age_stages.csv');
hold('V119v/dragon_age_partitions', ['data/dragon_age_stages.csv'], 'The 12 inherited age brackets are mutually exclusive at a given age; no demographic age distribution or encounter age-composition allocation is established. Preserve stage-specific requirements without multiplying each profile by 12.');
const localFamilies=[{id:'V119v/human_occupation_overlap',branches:['V119v/human_occupations_nested_candidate','V119v/human_occupations_distinct_candidate'],selected:null,additive:false}];
// Reuse V118a's production compiler, adjusting ONLY its 13 target inputs. Do not alter historical files.
const prodInputs={production:bytes('data/construct_production.csv'),local:obj('v117a_site_allocations')};
const prodIds=new Set(a.production.map(p=>p.profile));
for(let i=1;i<=4;i++){prodInputs['p'+i]=obj('v116c_encounter_witnesses_'+i);for(const p of prodInputs['p'+i].profiles)if(prodIds.has(p.profile))p.encounter_target=n(p.profile)}
const newProd=compileProduction(prodInputs);
const production={basis:D+'v118a_dependent_stocks.json',method:'reuse compile_dependent_stocks_v118a.compile; 30-day months, standard creation, no initial inventory, serial per creator, parallel roles; conditional, not actual resource debit',historical_summary:a.summary,summary:newProd.summary,types:newProd.production,schedules:newProd.schedules,creator_eligibility:'No actual qualified wizard/priest identified; V118b1 creator screen retained.',selected:false};
function validateSchedule(s){
 const types=new Map(production.types.map(p=>[p.profile,p]));assert.equal(s.jobs.length,types.size);
 const seen=new Set(),work={W:0,P:0};
 for(const j of s.jobs){const p=types.get(j.profile);assert(p&&!seen.has(j.profile));seen.add(j.profile);assert(p.creator_options.includes(j.creator+j.minimum_level)&&s.creator_levels[j.creator]>=j.minimum_level);assert.equal(j.end_day-j.start_day,p.serial_creator_days);assert.equal(j.start_day,work[j.creator]);work[j.creator]=j.end_day;}
 assert.deepEqual(work,s.creator_days);assert.equal(s.completion_days,Math.max(work.W,work.P));
}
for(const s of production.schedules){validateSchedule(s);checks++}
for(const p of production.types){
 const x=make('construct/'+p.profile,{file:'data/construct_production.csv',ref:p.profile,pages:[p.printed_page],verification:p.source},['Conditional no-existing-inventory standard production; alternative manuals/materials retained.']);
 const ids=[slot(x.pool('manufactured_items',p.n,'manufactured_identity'),0,p.n)];x.group('manufactured',p.profile,'initial',ids);x.same('completed_products','preinitial','manufactured');x.req('successful_standard_creations',p.n,'creation_event');x.c.job_refs=production.schedules.map((s,i)=>({schedule:i,job:p.profile}));x.c.holds.push('Eligible creator, actual inventory, material inputs, time and activation not verified. No live creator roster or resource allocation.');x.finish();
}
eq(production.summary.construct_slots,99,'Option A construct group slots');
const oldProd=new Map(a.production.map(p=>[p.profile,p]));
for(const p of production.types){const old=oldProd.get(p.profile);eq([p.published_time,p.published_cost_gp,p.creator_options],[old.published_time,old.published_cost_gp,old.creator_options],'source production unchanged');}
const byCase=new Map(cases.map(c=>[c.id,c]));
const reject=(tag,mutate,check)=>{assert.throws(()=>check(mutate()),undefined,tag);negative++;};
const find=id=>structuredClone(byCase.get('V119v/'+id));
reject('Option A same-phase overlap',()=>{let c=find('wolfwere_alternate_forms');c.groups[1].slots[0].start=0;return c},checkCase);
reject('simultaneous incompatible forms',()=>{let c=find('elemental_air_transfer');c.memberships.find(m=>m.id==='native_before').phase='visit';return c},checkCase);
reject('host is not offspring',()=>{let c=find('red_slaad_host_birth');const m=c.memberships.find(m=>m.id==='illustrative_distinct_hosts');m.slots=structuredClone(c.memberships.find(m=>m.id==='successful_eggs').slots);m.phase='other';return c},checkCase);
reject('host ratio shortfall',()=>{let c=find('histachii_conversion');c.memberships.find(m=>m.id==='successful_human_precursors').slots[0].n--;return c},checkCase);
reject('ineligible sex identity',()=>{let c=find('tako_sex_partition');let g=c.groups.find(g=>g.profile==='S0444');g.slots=[slot('male',0,g.size)];return c},checkCase);
reject('incompatible occupation group parent',()=>{let c=find('human_occupations_nested_candidate');c.groups.find(g=>g.group_parent).group_parent='V6A020:encounter:100';return c},checkCase);
reject('construct creator overlap',()=>{let s=structuredClone(production.schedules[0]);let j=s.jobs.find(j=>j.start_day>0);j.start_day--;j.end_day--;return s},validateSchedule);
reject('construct creator underlevel',()=>{let s=structuredClone(production.schedules[0]);s.creator_levels.W=1;return s},validateSchedule);
reject('construct item missing',()=>{let c=find('construct/S0214');c.groups.pop();return c},checkCase);
// Keep every prior case in its exact namespace, including branch and layout references.
const settlementIndex=settlements.map(c=>{
 const intervalClaims=(c.claim_refs??c.refs??[]).map(r=>r.claim);
 const indexedClaims=u.claim_index.filter(q=>q.legacy_cases.includes(c.id)||q.membership_cases.includes(c.id)).map(q=>q.id);
 const claims=[...new Set([...intervalClaims,...indexedClaims])];
 for(const id of claims)ok(cl.has(id),'prior claim '+id);
 if(c.group_layout_ref)ok(sm.has(c.group_layout_ref),'layout ref');
 for(const p of c.pools??[])ok(!p.profile||pm.has(p.profile),'prior pool profile');
 return {id:c.id,file:c.input_part,family:c.family??null,branch:c.branch??null,layout_ref:c.group_layout_ref??null,pools:(c.pools??[]).map(p=>p.id),claims,interval_claims:[...new Set(intervalClaims)],complete_scopes:c.complete_scopes??[],selected:false,global_additive:false};
});
for(const j of links.joins)hold('V119v/prior_pool_join/'+j.id,j.refs,j.condition,{selected:false});
for(const r of links.unresolved)hold('V119v/legacy_pool/'+r.pool,[r.pool],r.reason);
const coveredClaims=new Set(settlementIndex.flatMap(c=>c.claims));
for(const c of v.claims)if(!coveredClaims.has(c.id))hold('V119v/claim/'+c.id,[c.id,c.profile_id],'No local settlement membership certificate; preserve original scope and unit.',{semantic:c.semantic,treatment:c.treatment});
for(const p of profiles){
 for(const s of p.conditional_scopes)hold('V119v/conditional_scope/'+s.id,[p.profile,s.id],'Conditional scope remains unselected, not additive.');
 if(t.summary.not_finite_complete.includes(p.profile)||t.summary.qualified_scope_unresolved.includes(p.profile))hold('V119v/encounter/'+p.profile,[p.profile],p.note??'Incomplete or qualified encounter support; preserve V119t.');
}
const profileCases=new Map(profiles.map(p=>[p.profile,[]]));
for(const c of cases)for(const m of c.memberships)if(m.profile)profileCases.get(m.profile).push(c.id);
for(const r of a.dependent_routes)if(!profileCases.get(r.profile).length)hold('V119v/dependent/'+r.profile,[r.profile],r.note,{mechanism:r.mechanism,prior_target:r.n});
for(const [i,r] of v.identity_records.entries())hold('V119v/identity_record/'+(i+1),[...r.profile_ids,...(r.variant_ids??[])],r.note,{source_pages:[r.printed_page],evidence_ids:r.evidence_ids,record:r.scope});
for(const [i,r] of v.alternative_groups.entries())hold('V119v/claim_alternative/'+(i+1),[r.id??String(i+1)],'Inherited V113 mutually exclusive or scope-dependent claims; unselected.',{record:r});
hold('V119v/cross_case_precursors',cases.filter(c=>c.id.includes('remains_')||c.id.includes('postmortem_')).map(c=>c.id),'Concurrent distinct active states may not reuse the same body or precursor; no cross-case identity matching or eligible body source established.');
hold('V119v/illithid_composite',['S0320','V115b/illithid_city','V119u/overlay/V115b/illithid_city','CEN-0020','CEN-0021','CEN-0064'],'Existing owner-approved human/illithid/grimlock scenario unchanged. Local city resident, captive and elder-brain units distinct; tadpole-to-adult, dead constituent brains and eligible hosts have no explicit global joins.');
const profilesIndex=profiles.map(p=>{const r=vr.get(p.profile),ids=v.identity_relationships.filter(e=>e.subject.id===p.profile||e.targets.includes(p.profile)).map(e=>e.id);return {id:p.profile,name:p.name,classification:r.operational_class,encounter_status:p.status,obligation_part:p.input_part,active_scopes:p.scopes.map(s=>s.id),conditional_scopes:p.conditional_scopes.map(s=>s.id),claim_ids:[...new Set([...r.claim_ids,...r.shared_claim_ids,...p.claim_refs.map(c=>c.id)])],relation_ids:ids,dependency_mechanism:routeMap.get(p.profile)?.mechanism??null,local_identity_cases:[...new Set(profileCases.get(p.profile))],settlement_cases:settlementIndex.filter(c=>settlements.find(s=>s.id===c.id)?.pools?.some(q=>q.profile===p.profile)).map(c=>c.id),global_identity:null,independent_population:null}});
for(const r of profilesIndex){ok(r.claim_ids.every(id=>cl.has(id)),'profile claim');ok(r.relation_ids.every(id=>rr.has(id)),'profile rel')}
const variantIndex=v.variant_obligations.map(r=>({id:r.candidate_id,name:r.name,targets:r.targets,semantic:r.semantic_kind,relation:r.relation,counting:r.counting,source:r.provenance,independent_population:null}));
const claimsIndex=v.claims.map(c=>({id:c.id,profile:c.profile_id,semantic:c.semantic,treatment:c.treatment,source_pages:c.source_pages,evidence_ids:c.evidence_ids,settlement_cases:settlementIndex.filter(s=>s.claims.includes(c.id)).map(s=>s.id),identity_cases:cases.filter(s=>Object.hasOwn(s.claim_memberships??{},c.id)).map(s=>s.id),numeric_reference:c.source_reference,unit:c.unit}));
for(const c of cases){
 for(const id of c.complete_scopes)edges.push({id:c.id+'/covers/'+id,from:c.id,to:[id],kind:'conditional_scope_coverage',source:c.source});
 for(const id of Object.keys(c.claim_memberships??{}))edges.push({id:c.id+'/claim/'+id,from:id,to:[c.id],kind:'conditional_claim_membership',source:c.source});
 if(c.settlement_basis)edges.push({id:c.id+'/settlement_basis',from:c.id,to:[c.settlement_basis],kind:'extends_case_layout_not_global_identity',source:c.source});
}
for(const c of settlementIndex)for(const id of c.claims)edges.push({id:'V119v/settlement/'+c.id+'/'+id,from:id,to:[c.id],kind:'inherited_case_reference',source:{file:c.file,case:c.id}});
const graphNodes=new Set([...endpoint,...scopes.keys(),...cases.flatMap(c=>[c.id,...c.memberships.map(m=>c.id+'/member/'+m.id),...c.requirements.map(r=>c.id+'/requirement/'+r.id)])]);
for(const e of edges)ok(graphNodes.has(e.from)&&e.to.every(id=>graphNodes.has(id)), 'graph endpoint '+e.id);
eq(new Set(holds.map(h=>h.id)).size,holds.length,'unique unresolved ids');
eq(new Set(edges.map(e=>e.id)).size,edges.length,'unique graph edges');
const scopeGroups=sum(profiles.flatMap(p=>p.scopes.filter(s=>s.unit==='individuals').map(s=>s.groups)));
eq(scopeGroups,t.summary.active_finite_individual_groups,'upstream groups unchanged');
eq(sum(profiles.flatMap(p=>p.scopes.filter(s=>s.unit==='individuals').map(s=>s.member_slots))),t.summary.active_finite_individual_slots,'upstream individual slots unchanged');
eq(coveredClaims.size,271-u.summary.claims_without_local_case,'prior settlement claim coverage');
const caseProfiles=new Set(cases.flatMap(c=>c.memberships.map(m=>m.profile).filter(Boolean)));
const routeCovered=a.dependent_routes.filter(r=>caseProfiles.has(r.profile)).length;
const outputs={},emit=(name,data)=>{const path=D+'v119v_'+name+'.json',content=Object.keys(data).length===1&&Array.isArray(Object.values(data)[0])?'{\n  '+JSON.stringify(Object.keys(data)[0])+': [\n'+Object.values(data)[0].map(x=>'    '+JSON.stringify(x)).join(',\n')+'\n  ]\n}\n':JSON.stringify(data,null,2)+'\n';outputs[path]=content;return{path,sha256:crypto.createHash('sha256').update(content).digest('hex')}};
const partitions=[];
for(let i=0;i<profilesIndex.length;i+=140)partitions.push({...emit('profiles_'+(i/140+1),{profiles:profilesIndex.slice(i,i+140)}),profiles:profilesIndex.slice(i,i+140).length});
for(let i=0;i<cases.length;i+=8)partitions.push({...emit('cases_'+(i/8+1),{cases:cases.slice(i,i+8)}),cases:cases.slice(i,i+8).length});
for(let i=0;i<edges.length;i+=220)partitions.push({...emit('edges_'+(i/220+1),{edges:edges.slice(i,i+220)}),edges:edges.slice(i,i+220).length});
for(let i=0;i<holds.length;i+=220)partitions.push({...emit('holds_'+(i/220+1),{holds:holds.slice(i,i+220)}),holds:holds.slice(i,i+220).length});
partitions.push(emit('variants',{variants:variantIndex}),emit('claims',{claims:claimsIndex}),emit('settlements',{cases:settlementIndex}),emit('production',production));
const summary={profiles:profilesIndex.length,variants:variantIndex.length,claims:claimsIndex.length,legacy_relationships:rr.size,legacy_settlement_cases:settlementIndex.length,prior_claims_without_local_case:271-coveredClaims.size,prior_dependent_routes:a.dependent_routes.length,dependent_routes_with_local_identity_case:routeCovered,dependent_routes_without_local_identity_case:a.dependent_routes.length-routeCovered,expanded_phase_cases:30,new_local_cases:cases.length,profiles_with_explicit_new_local_cases:caseProfiles.size,graph_nodes:graphNodes.size,graph_edges:edges.length,unresolved_records:holds.length,unresolved_by_type:Object.fromEntries([...new Set(holds.map(x=>x.id.split('/')[1]))].map(k=>[k,holds.filter(x=>x.id.split('/')[1]===k).length])),construction:production.summary,checks,negative_fixtures:negative,original_individual_scope_groups:t.summary.active_finite_individual_groups,original_individual_slots:t.summary.active_finite_individual_slots,global_census:null,resource_credit_authorized:0,area_credit_authorized:0,physical_placement_verified:0,feasibility:'not_demonstrated'};
const manifest={version:'V119v',scope:'M2 Prompt 7 only. Conditional identity membership and dependencies; no global census or placement.',source_id:t.source_id,source_sha256:t.source_sha256,source_verification:'Inherited V113/V118/V119t/V119u; no fresh primary image or text adjudication.',policy:'Permanent Option A; explicit case/pool/interval identities, phase-exclusive states, role subset only with compatibility, mutually exclusive alternative cases never additive. No global identity merges. Historical quantities are not current residents.',inputs,summary,partitions,local_alternative_families:localFamilies,upstream_alternative_groups:v.alternative_groups,settlement_alternative_membership:'Use V119u family/branch and layout refs; no union across branches. All original inputs hash-linked.',external_nodes:['GROUP:HUMAN'],graph_node_convention:'Profile IDs, candidate IDs, case IDs, namespaced member and requirement IDs; historical relationship targets preserve original direction. Input source rows are authoritative.',outstanding:'All unresolved case IDs indexed in holds; even validated local witnesses are conditional, not selected stock. No area, ecological-support or source-scope changes.'};
emit('identity_ledger',manifest);
for(const [path,content] of Object.entries(outputs)){if(process.argv.includes('--write'))fs.writeFileSync(path,content);else assert.equal(fs.readFileSync(path,'utf8'),content,'artifact parity '+path);}
console.log(JSON.stringify(summary,null,2));
