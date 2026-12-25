// Scope-local identity allocation over V119t/V113. Do not sum alternative cases or issue food/area credits.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const D='research/reconciliation/', files={
  manifest:D+'v119t_encounter_register.json',claims:D+'v113_unified_claim_ledger.json',
  legacy:D+'v116a_pool_registry.json',v111:D+'v111_population_context_certificates.json',
  v112:D+'v112_remaining_claim_reconciliation.json',scoped:'data/scoped_requirements_v119o.json',
  integrated:D+'v119p_integrated_world.json',audit:'data/settlement_source_review_v119u.json',
  priorWhale:D+'v105_population_certificates.json'
};
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const I=Object.fromEntries(Object.entries(files).map(([k,p])=>[k,read(p)]));
const manifest=I.manifest,rows=manifest.parts.flatMap(p=>{assert.equal(sha(p.path),p.sha256);return read(p.path).profiles});
const profiles=new Map(rows.map(r=>[r.profile,r])),claims=new Map(I.claims.claims.map(c=>[c.id,c]));
assert.equal(profiles.size,693);assert.equal(claims.size,271);assert.equal(I.audit.source_id,manifest.source_id);assert.equal(I.audit.sha256,manifest.source_sha256);
const sum=a=>a.reduce((x,y)=>x+y,0);
const scopes=new Map(rows.flatMap(p=>p.scopes.concat(p.conditional_scopes).map(s=>[s.id,{...s,profile:p.profile}])));
const getScope=(p,id='encounter')=>{const s=scopes.get(p+':'+id);assert(s,p+':'+id);return s};
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++};
const slot=(pool,start,n)=>({pool,start,n});
const pool=(id,n,profile,unit='living_individual',note=null)=>({id,n,profile,unit,note});
const countSlots=ss=>sum(ss.map(s=>s.n));
const group=(scope,size,slots,conditional=false)=>({id:scope.id+':'+size,scope:scope.id,size,profile:scope.profile,conditional,slots});
const ordinaryGroups=(s,poolId,start=0,conditional=false)=>{let pos=start;return s.sizes.map(k=>{const g=group(s,k,[slot(poolId,pos,k)],conditional);pos+=k;return g})};
// All intervals are zero-based half-open. Case-local namespace is mandatory.
function checkIntervals(m,ss,label,disjoint=true){
 const by=new Map();
 for(const x of ss){const b=m.get(x.pool);ok(b&&Number.isSafeInteger(x.start)&&Number.isSafeInteger(x.n)&&x.start>=0&&x.n>0&&x.start+x.n<=b.n,label+' bounds');if(!by.has(x.pool))by.set(x.pool,[]);by.get(x.pool).push([x.start,x.start+x.n])}
 let total=0;for(const v of by.values()){let end=0;for(const [a,b] of v.sort((a,b)=>a[0]-b[0])){if(disjoint)ok(a>=end,label+' overlapping intervals');total+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b)}}return total;
}
function partition(ss,n,offset=0){let rest=n,skip=offset,out=[];for(const s of ss){if(skip>=s.n){skip-=s.n;continue}const t=Math.min(rest,s.n-skip);if(t)out.push(slot(s.pool,s.start+skip,t));rest-=t;skip=0;if(!rest)break}ok(rest===0,'partition capacity');return out}
function role(id,slots,phase='initial',note=null){return{id,slots,phase,note,n:countSlots(slots)}}
const cases=[];
function add(c){
 const m=new Map(c.pools.map(p=>[p.id,p]));ok(m.size===c.pools.length,'duplicate pools '+c.id);
 for(const p of c.pools)ok(Number.isSafeInteger(p.n)&&p.n>0&&(!p.profile||profiles.has(p.profile)),'pool '+c.id);
 const groups=c.groups??[],ids=new Set(),phaseGroups=new Map();
 for(const g of groups){const s=scopes.get(g.scope);ok(s?.unit==='individuals'&&s.sizes.includes(g.size)&&g.id===s.id+':'+g.size&&g.profile===s.profile&&g.size===countSlots(g.slots),'group '+c.id+' '+g.id);ok(!ids.has(g.id),'duplicate group '+c.id+' '+g.id);ids.add(g.id);for(const v of g.slots)ok(m.get(v.pool)?.profile===g.profile,'identity mismatch '+c.id+' '+g.id);let phase=g.phase??'initial';if(!phaseGroups.has(phase))phaseGroups.set(phase,[]);phaseGroups.get(phase).push(...g.slots)}
 for(const [phase,ss] of phaseGroups)checkIntervals(m,ss,c.id+' groups '+phase);
 const rankBlocks=groups.flatMap(g=>g.rank_blocks??[]);
 if(rankBlocks.length){
  checkIntervals(m,rankBlocks.map(r=>r.slot),c.id+' disjoint rank blocks');
  const rankIds=new Set();for(const g of groups){const blocks=g.rank_blocks??[];for(const b of blocks){ok(!rankIds.has(b.id),c.id+' duplicate rank block');rankIds.add(b.id);}
   ok(countSlots(blocks.map(b=>b.slot))===countSlots(g.ranks??[]),c.id+' rank size '+g.id);
   for(const b of blocks)ok((g.ranks??[]).some(t=>t.pool===b.slot.pool&&t.start<=b.slot.start&&t.start+t.n>=b.slot.start+b.slot.n),c.id+' rank block bounds');
   if(g.members_with_ranks===g.size){for(const b of blocks)ok(g.slots.some(t=>t.pool===b.slot.pool&&t.start<=b.slot.start&&t.start+t.n>=b.slot.start+b.slot.n),c.id+' nested rank not member');}
   else {ok(g.members_with_ranks===g.size+countSlots(g.ranks??[]),c.id+' additive rank size');checkIntervals(m,[...g.slots,...(g.ranks??[])],c.id+' additive rank disjoint');}
  }
 }

 // Different role categories may intentionally overlap group membership; within an exclusive role set they may not overlap.
 for(const r of c.roles??[])ok(checkIntervals(m,r.slots,c.id+' role '+r.id)===r.n,'role count');
 for(const a of c.association_pairs??[]){const rider=c.roles.find(r=>r.id===a.riders),mount=c.roles.find(r=>r.id===a.mounts);ok(rider?.n===a.count&&mount?.n===a.count,'association count');}
 for(const set of c.exclusive_role_sets??[]){const rr=set.map(id=>{const r=c.roles.find(x=>x.id===id);ok(r,'role set '+id);return r});checkIntervals(m,rr.flatMap(r=>r.slots),c.id+' roles '+set.join(','))}
 for(const r of c.claim_refs??[]){const src=claims.get(r.claim);ok(src&&Number.isSafeInteger(src.source_reference),'claim ref '+r.claim);ok(checkIntervals(m,r.slots,c.id+' '+r.claim,false)===src.source_reference,'claim reference value '+r.claim)}
 for(const scopeId of c.complete_scopes??[]){const s=scopes.get(scopeId);ok(s&&groups.filter(g=>g.scope===scopeId).length===s.sizes.length,'complete scope '+scopeId)}
 const units={};for(const p of c.pools)units[p.unit]=(units[p.unit]??0)+p.n;
 const groupSummary={};for(const g of groups){const s=groupSummary[g.scope]??={groups:0,slots:0};s.groups++;s.slots+=g.size}
 cases.push({...c,unit_totals:units,group_summary:groupSummary,spatial_verified:false,population_credit_authorized:false,resource_credit_authorized:false,global_additive:false});
 return cases.at(-1);
}
// Imported candidates stay case-local. Reuse the existing normalized registry rather than recalculate V114–V116.
const relevant=new Set(I.claims.claims.filter(c=>['own_settlement','own_demographic_subset','role_membership'].includes(c.semantic)).map(c=>c.id));
const legacyPools=new Map(I.legacy.pools.map(p=>[p.id,p]));
const historical=[];
function referenceCase(key,pools,refs,note,origin){
 const m=new Map(pools.map(p=>[p.id,p]));
 const evaluated=refs.map(r=>{const v=claims.get(r.claim);ok(!!v,key+' claim');const n=checkIntervals(m,r.slots,key+' inherited '+r.claim,false);
  // Imported registry includes repeated reference instances, each independently checked.
  ok(n===v.source_reference,key+' '+r.claim+' expected '+v.source_reference+' got '+n);
  return {...r,value:n}
 });
 const units={};for(const p of pools){const k=p.unit??'untyped_legacy_slot';units[k]=(units[k]??0)+p.n;}
 historical.push({id:key,origin,note,pools:pools.map(p=>({id:p.id,n:p.n,profile:p.profile??null,unit:p.unit??null,site:p.site??null,plane:p.plane??null})),refs:evaluated,unit_totals:units,status:'inherited_local_reference_not_selected',global_additive:false});return historical.at(-1)
}
for(const c of I.legacy.cases){
 const ps=c.pool_ids.map(k=>{const p=legacyPools.get(k);ok(p,'legacy registry pool');return {...p,id:p.local_pool}});
 referenceCase(c.key,ps,c.refs,c.notes,'V116a');
}
// Normalize only relevant older witnesses omitted by V116a, using their existing intervals.
const covered=new Set(historical.flatMap(c=>c.refs.map(r=>r.claim)));
const missing=new Set([...relevant].filter(id=>!covered.has(id)&&claims.get(id).source_reference!==null));
for(const c of I.v111.certificates.filter(c=>c.evaluations.some(r=>missing.has(r.claim_id)))){
 referenceCase('V111/'+c.id,c.pools,c.evaluations.map(r=>({claim:r.claim_id,slots:r.slots.map(s=>slot(s.pool,s.start,s.end-s.start))})),c.note,'V111');
}
for(const c of I.v112.group_certificates.filter(c=>c.evaluations.some(r=>missing.has(r.claim_id)))){
 const refs=c.evaluations.map(r=>({claim:r.claim_id,slots:c.refs.filter(s=>s[0]===Number(r.claim_id.slice(4))).map(s=>slot(s[1],s[2],s[3]))}));
 referenceCase('V112/'+c.id,Object.entries(c.pools).map(([id,n])=>pool(id,n,null,c.units?.[id]??'living_individual')),refs,c.note,'V112');
}
// Explicit new local ixitxachitl certificate; no assumed species for enslaved humanoids.
const  ixit=add({id:'V119u/ixitxachitl_community',family:'ixitxachitl',branch:'one_typical_community',basis:'fresh p209 extract and CEN-0134/0191',assumptions:['100 resident count includes the strongest leader; variant/rank identities unresolved','Humanoid residents not identified as humans','Ordinary encounter groups may be eligible local residents; actual ages and movement unresolved'],pools:[pool('residents',100,'S0272'),pool('associated_humanoids',200,null,'unresolved_captive_entity')],claim_refs:[{claim:'CEN-0134',slots:[slot('residents',0,100)]},{claim:'CEN-0191',slots:[slot('associated_humanoids',0,200)]}],groups:ordinaryGroups(getScope('S0272'),'residents'),complete_scopes:['S0272:encounter'],roles:[role('strongest_leader',[slot('residents',99,1)])]});
// Explicit candidate eligibility policy for inherited local cases. No name-based joins.
const policy=[
 ['V114/githyanki_simultaneous','S0191',['prime_lower'],'Prime lower ranks only; Astral residents not credited to Prime.'],
 ...['nested','distinct'].map(k=>['V114/githzerai_'+k,'S0192',['prime'],'Prime fortress only; Limbo capital not credited.']),
 ['V115b/orc_distinct_sites','S0354',['city'],'City residents conditionally encounter-eligible, fort and mining populations separate. Age/rank eligibility and excursions not demonstrated.'],
 ['V115b/orc_city_only','S0354',['city'],'Alternative city-only case; fort and mine obligations remain uncovered in this branch.'],
 ['V115b/merman_community','S0317',['male'],'Adult male residents only, patrol leader roles unresolved.'],
 ['V115b/tabaxi_clan','S0441',['hunters'],'Hunters only; young excluded.'],
 ['V115b/derro_lair','S0123',['ordinary'],'Ordinary derro only; savants, students, captives excluded.'],
 ['V115b/illithid_city','S0320',['residents'],'Living illithid city residents only; existing stipulated wider network unchanged; no captive or elder-brain membership.'],
 ['V114/tako_shared','S0443',['male'],'Male only, not female/young.'],
 ['V114/tako_shared','S0444',['female'],'Female only, male/young not interchangeable.'],
 ...['nested','distinct'].map(k=>['V114/myconid_'+k,'S0330',Array.from({length:10},(_,i)=>'circle'+i),'Circle members eligible conditionally; one group within each circle; king role not independently duplicated.']),
 ['V114/local_119','S0200',['stock'],'Age structure unspecified; conditionally eligible local forest village population.'],
 ['V114/local_143','S0326',['stock'],'Local lair residents conditionally encounter-eligible.'],
 ...['boar','weasel'].map(k=>['V106/kobold_'+k,'S0277',['males'],'Adult base males only; role inclusion, egg/young and guards remain distinct.']),
 ...['nested','disjoint'].map(k=>['V106/goblin_'+k+'_worg_guards','S0202',['males'],'Adult base warriors only; officers and denominator not conclusively resolved.']),
 ['V106/hobgoblin_base_and_offices','S0244',['males'],'Base adult male warriors, not separate officers or dependants.'],
 ['V106/kuo_toa_base_subsets','S0279',['base'],'Ordinary male fighters only; officer tiers, females and captives separately retained.'],
 ...['hyenas','hyaenodons'].map(k=>['V106/gnoll_surface_'+k,'S0195',['males'],'Adult males only; associated animals/captives and dependants excluded.']),
 ...['badgers','giant_badgers','wolverines'].map(k=>['V111/rock_gnome_'+k,'S0197',['adults'],'Adults only; children and alternative guards excluded.']),
 ['V111/verbeeg_lair','V7A006',['male'],'Lair males conditionally eligible for wandering groups; females and young excluded.'],
 ['V111/aquatic_elf_normal_community','S0142',['normal'],'Only normal aquatic elf residents; adult eligibility and special roles unresolved.'],
 ['V111/aquatic_elf_school_overlap','S0142',['normal'],'Alternative dolphin-school case; no dolphin/cross-profile reuse.'],
 ['V111/ogre_tribe','S0340',['male'],'Adult males only; female eligibility and officer denominator held.'],
 ['V111/merrow_tribe','S0342',['ordinary'],'Ordinary males only; chief, shaman, patrol leaders, women/young excluded.'],
 ['V111/atomie_village','S0433',['adults'],'Adults only; children excluded.'],
 ...['inclusive','adult_denominator'].map(k=>['V112/pech_'+k,'S0131',['male','female'],'Adult pool only; inclusive and adult-denominator cases exclusive alternatives.']),
 ...['nested_roles','distinct_roles'].map(k=>['V112/grippli_'+k,'S0229',['male'],'Defending males only; distinct mother/mates branch not added to nested branch.'])
];
const policyKeys=new Map();for(const p of policy){if(!policyKeys.has(p[0]))policyKeys.set(p[0],[]);policyKeys.get(p[0]).push(p);}
const histMap=new Map(historical.map(c=>[c.id,c]));
for(const [key,pols] of policyKeys){const h=histMap.get(key);ok(h,'missing eligible historical case '+key);
 const ps=h.pools.map(p=>({...p})),gs=[],eligible=[],complete=[];
 for(const [,pid,names,condition] of pols){const r=profiles.get(pid),sc=r.scopes.filter(s=>s.unit==='individuals');ok(sc.length===1,'single scope '+pid);const s=getScope(pid,sc[0].id.slice(pid.length+1));
  const picks=names.map(id=>{const p=ps.find(x=>x.id===id);ok(p&&p.unit==='living_individual'&&(p.profile===null||p.profile===pid),'eligible pool '+key+'/'+id);p.profile=pid;return {id,n:p.n,used:0}});
  const matched=[];for(const size of [...s.sizes].reverse()){const p=picks.find(x=>x.n-x.used>=size);if(!p)continue;gs.push(group(s,size,[slot(p.id,p.used,size)],true));p.used+=size;matched.push(size);}
  if(matched.length===s.sizes.length)complete.push(s.id);
  eligible.push({profile:pid,scope:s.id,eligible_pools:names,condition,matched_groups:matched.length,matched_slots:sum(matched),unmatched_sizes:s.sizes.filter(k=>!matched.includes(k))});
 }
 add({id:'V119u/overlay/'+key,family:key,branch:'inherited_case_conditionally_partitioned',basis:h.id,assumptions:eligible.map(x=>x.condition),pools:ps.map(p=>({...p,unit:p.unit??'untyped_legacy_slot'})),claim_refs:h.refs.map(r=>({claim:r.claim,slots:r.slots})),groups:gs,complete_scopes:complete,eligibility:eligible,note:'Only whole groups fit into selected eligible pool(s); unmatched support remains required outside local case or unresolved. No greedy arrangement claimed globally optimal.'});
}
// Priority elf: independent band of exactly 200 total, and maximum camp, not identical bands.
const E=I.scoped.rank_obligations.elf,EP=I.integrated.memberships.elf;
const es=getScope(E.profile);
for(const mode of ['balanced','all_male']){
 const gs=[],rs=[],exclusive=[];let ordinary=0,ranks=0;
 for(const x of E.groups){
  const n=x.size,rg=x.fighters+x.mages+x.additional100+x.additionalOver160;
  const g=group(es,n,[slot('ordinary',ordinary,n)]);gs.push(g);
  g.rank_blocks=[];let q=ranks;for(const [k,v] of Object.entries(x).filter(([k])=>k!=='size'))if(v){const id='rank:'+n+':'+k;g.rank_blocks.push({id,slot:slot('encounter_ranks',q,v)});q+=v;}
  g.ranks=rg?[slot('encounter_ranks',ranks,rg)]:[];g.members_with_ranks=n+rg;ordinary+=n;ranks+=rg;
 }
 ok(ordinary===E.ordinary_slots&&ranks===E.explicit_additive_roles,'elf parity');
 const independent=gs.find(g=>g.members_with_ranks===200);ok(independent&&independent.size===178,'elf exact band identity');
 const max=gs.at(-1),campRoleN=EP.balanced_maximum_camp.camp_leaders;
 const ps=[pool('ordinary',ordinary,E.profile),pool('encounter_ranks',ranks,E.profile),pool('camp_roles',campRoleN,E.profile)];
 const campCore=[...max.slots,...max.ranks,slot('camp_roles',0,campRoleN)],core=countSlots(campCore);
 let males,females,children;
 if(mode==='balanced'){males=EP.balanced_maximum_camp.men;females=EP.balanced_maximum_camp.women;children=EP.balanced_maximum_camp.children;}
 else{males=EP.all_male_maximum_camp.all_male_example;females=EP.all_male_maximum_camp.females;children=EP.all_male_maximum_camp.children;ps.push(pool('camp_females',females,E.profile));}
 ps.push(pool('camp_children',children,E.profile),pool('camp_guard_eagles',12,'C0004'),pool('mounted_unicorns',30,'S0468'));
 const maleSlots=partition(campCore,males),femaleSlots=mode==='balanced'?partition(campCore,females,males):[slot('camp_females',0,females)];
 rs.push(role('camp_males',maleSlots),role('camp_females',femaleSlots),role('camp_children',[slot('camp_children',0,children)]),role('female_mounted_unit',partition(femaleSlots,30)),role('guard_eagles',[slot('camp_guard_eagles',0,12)]),role('unicorn_mounts',[slot('mounted_unicorns',0,30)]));
 // camp offices distinct; all group leaders disjoint (per-group and entire rank pool).
 rs.push(role('camp_fighter',[slot('camp_roles',0,5)]),role('camp_cleric',[slot('camp_roles',5,5)]),role('camp_multiclass',[slot('camp_roles',10,5)]),...Array.from({length:4},(_,i)=>role('camp_fixed:'+i,[slot('camp_roles',15+i,1)])));
 exclusive.push(['camp_males','camp_females','camp_children'],['camp_fighter','camp_cleric','camp_multiclass',...Array.from({length:4},(_,i)=>'camp_fixed:'+i)]);
 ok(females===males&&children===Math.ceil(males/2)&&core===244,'elf demographics');
 const total=males+females+children;
 ok(total===(mode==='balanced'?305:610),'elf camp total');
 add({id:'V119u/elf_'+mode,family:'elf',branch:mode,basis:'V119o rank register; V119p camp sensitivity; MM pp108–109',assumptions:['All explicit encounter officers distinct from ordinary members.','One maximum camp, not every band a camp. Both camp sex-denominator interpretations conditional.','Independent band of exactly 200 is size-178 group plus 22 leaders, not the maximum ordinary encounter group.','Conditional 30 female riders are members of camp female pool; 30 unicorns and 12 giant eagles kept distinct from wild encounters; coexistence and geography unverified.'],pools:ps,groups:gs,roles:rs,exclusive_role_sets:exclusive,claim_refs:[{claim:'CEN-0174',slots:[...independent.slots,...independent.ranks]}],complete_scopes:[es.id],rank_specification:{fighters:'one per 20; second-/third-level fighter',mages:'one per 40; first-/second-level mage',additional100:['two 4th-level fighters','one 8th-level mage','one multiclass fighter/mage/thief (individual levels not freshly image-verified)'],additionalOver160:['two 6th-level fighter/mage/thief leaders','two 4th-level fighter/5th-level mage retainers','two fighter/mage/thief retainers (exact levels not freshly image-verified)'],camp_fixed:['4th-level fighter/7th-level mage','5th-level fighter','6th-level fighter','7th-level cleric']},census:{independent_band_group:independent.id,independent_band_total:200,ordinary:ordinary,encounter_ranks:ranks,encounter_total:ordinary+ranks,max_camp:males+females+children,adult_males:males,adult_females:females,children,camp_additional_members:total-max.members_with_ranks,elf_union:ordinary+ranks+total-max.members_with_ranks,unicorns:30,giant_eagles:12},association_pairs:[{riders:'female_mounted_unit',mounts:'unicorn_mounts',count:30,condition:'one-to-one in interval order; conditional mounted scenario'}],note:'CEN-0174 historical 200 ordinary-slot credit not reapplied; model identifies exactly 178 ordinary +22 officers. No area adjustment.'});
}
const DW=I.scoped.rank_obligations.dwarf,DP=I.integrated.memberships.dwarf;
for(const pid of DW.profiles)for(const mode of ['nested_balanced','nested_all_male','additive_balanced','additive_all_male']){
 const nested=mode.startsWith('nested'),balanced=mode.endsWith('balanced'),s=getScope(pid),gs=[],rs=[];let q=0,j=0;
 for(const x of DW.groups){const count=x.leaders+x.chief_lieutenant+x.fighter_priest+x.senior;
  const g=group(s,x.size,[slot('ordinary',q,x.size)]);gs.push(g);
  g.ranks=count?[slot(nested?'ordinary':'encounter_ranks',nested?q:j,count)]:[];
  g.rank_blocks=[];let k=nested?q:j;for(const [name,n] of Object.entries(x).filter(([k])=>k!=='size'))if(n){g.rank_blocks.push({id:'rank:'+x.size+':'+name,slot:slot(nested?'ordinary':'encounter_ranks',k,n)});k+=n;}
  q+=x.size;j+=count;g.members_with_ranks=x.size+(nested?0:count);
 }
 ok(q===DW.ordinary_slots_each&&j===DW.rank_roles_each,'dwarf parity');
 const ps=[pool('ordinary',q,pid),pool('home_fighters',12,pid),pool('home_fighter_priests',8,pid)];
 if(!nested)ps.push(pool('encounter_ranks',j,pid));
 const max=gs.at(-1),homeCore=[...max.slots,...(nested?[]:max.ranks),slot('home_fighters',0,12),slot('home_fighter_priests',0,8)];
 const adults=countSlots(homeCore),men=balanced?adults*2/3:adults,women=Math.ceil(men/2),children=Math.ceil(men/4);
 ok(Number.isInteger(men),'dwarf balanced integer');if(balanced)ok(men+women===adults,'dwarf balanced adults');
 if(!balanced)ps.push(pool('home_females',women,pid));ps.push(pool('home_children',children,pid));
 rs.push(role('home_males',partition(homeCore,men)),role('home_females',balanced?partition(homeCore,women,men):[slot('home_females',0,women)]),role('children',[slot('home_children',0,children)]),role('home_extra_fighters',[slot('home_fighters',0,12)]),role('home_extra_fighter_priests',[slot('home_fighter_priests',0,8)]));
 ok(women===Math.ceil(men/2)&&children===Math.ceil(men/4),'dwarf ratios');
 const total=men+women+children;ok(total===({nested_balanced:490,nested_all_male:735,additive_balanced:511,additive_all_male:767})[mode],'dwarf home total');
 if(mode==='nested_balanced')ok(total===DP.balanced_home.total,'historical balanced home');if(mode==='additive_all_male')ok(total===DP.all_male_maximum_home.total,'historical all-male home');
 add({id:'V119u/'+pid+'_'+mode,family:pid,branch:mode,basis:'V119o/V119p and MM p95',assumptions:['One maximum home only. '+(nested?'Encounter ranks assigned inside listed number.':'All encounter ranks additional.')+' '+(balanced?'Female defenders within home encounter adult pool.':'All encounter and home specialists male, female and child pools additional; round child count up.'),'Home extras by source additional; roster and sex ratio not generalized over all roaming encounter groups.','Optional guard alternatives each kept separate, no same-site combined or wild reuse.'],pools:ps,groups:gs,roles:rs,exclusive_role_sets:[['home_males','home_females','children']],complete_scopes:[s.id],rank_specification:{leaders:'one 2nd–6th-level fighter per 40',chief_lieutenant:'6th-level fighter and 4th-level fighter',fighter_priest:'one 3rd–6th fighter/4th–7th priest',senior:['8th-level fighter','7th-level fighter','6th-level fighter/7th-level priest','two 4th-level fighter/priests'],home_fighters:'12 (2d6 max)',home_fighter_priests:'8 (2d4 max)'},census:{ordinary:q,rank_roles:j,additional_encounter_members:nested?0:j,home:total,adult_males:men,adult_females:women,children,additional_home_members:total-max.members_with_ranks,dwarf_union:q+(nested?0:j)+total-max.members_with_ranks},associated_alternatives:[{id:pid+':brown_bear_guard',profile:'S0022',n:8,condition:'optional brown-bear guard branch; disjoint associated pool if selected'},{id:pid+':wolf_guard',profile:'S0478',n:20,condition:'optional wolf guard branch; disjoint associated pool if selected'}]});
}
// These local guard pools are alternative associated assignments per dwarf home; never add both at one site or to wild group partitions.
for(const pid of DW.profiles)for(const [tag,guard,n] of [['brown_bear','S0022',8],['wolf','S0478',20]]){
 add({id:'V119u/'+pid+'_guard_'+tag,family:pid+'_guard_alternative',branch:tag,basis:'MM p95',assumptions:['Optional home guard branch; alternative species not simultaneous at this site. Distinct guard member IDs, no wild encounter reuse. Link to any one compatible home branch only.'],pools:[pool('guards',n,guard)],roles:[role('home_guard',[slot('guards',0,n)])],census:{home_profile:pid,guard_profile:guard,guard_members:n}});
}
// Duergar large-range source hold from V119t; no assumed settled identity.
{
 const s=getScope('S0124','small_encounter'),large=getScope('S0124','large_if_encounters');
 add({id:'V119u/duergar_candidate_settlement',family:'duergar_scope',branch:'large_range_as_settlement',basis:'V119t p96–97 source audit',assumptions:['The 201–300 range might be a settlement; prose distinguishes outside-lair bands but does not explicitly name the large range. The 2–9 ordinary groups fit 300 residents only if eligible; leader/mount counts remain unresolved.'],pools:[pool('residents',300,'S0124')],groups:ordinaryGroups(s,'residents',0,true),complete_scopes:[s.id],census:{candidate_settlement:300,small_encounter_slots:s.member_slots,unallocated_ordinary_residents:300-s.member_slots}});
 add({id:'V119u/duergar_both_encounters',family:'duergar_scope',branch:'both_ranges_as_encounters',basis:'V119t unresolved qualified range',assumptions:['If 201–300 represents encounters, retain every size; no proven settlement population or extra leader membership.'],pools:[pool('encounters',s.member_slots+large.member_slots,'S0124')],groups:[...ordinaryGroups(s,'encounters'),...ordinaryGroups(large,'encounters',s.member_slots,true)],complete_scopes:[s.id,large.id],census:{ordinary_slots:s.member_slots+large.member_slots,candidate_settlement:null}});
}
// Mold: preserve both readings. Conditional tribe branches do not convert the larger range to a settled fact.
const ms=getScope('S0324','small_encounter'),ml=getScope('S0324','large_if_encounters');
for(const branch of ['tribe_300_total','tribe_300_base_plus_roles']){
 const nested=branch==='tribe_300_total',base=nested?293:300,ps=[pool('ordinary',base,'S0324'),pool('subchiefs',6,'S0324'),pool('chief',1,'S0324')];
 const rs=[],gs=ordinaryGroups(ms,'ordinary'),n1=Math.floor(base/2),n2=Math.floor(base/4),n3=Math.floor((base-n1-n2)/2),n4=base-n1-n2-n3;
 rs.push(role('HD1',[slot('ordinary',0,n1)]),role('HD2',[slot('ordinary',n1,n2)]),role('HD3',[slot('ordinary',n1+n2,n3)]),role('HD4',[slot('ordinary',n1+n2+n3,n4)]),role('HD5_subchiefs',[slot('subchiefs',0,6)]),role('HD6_chief',[slot('chief',0,1)]));
 if(!nested){ps.push(pool('subchief_guards',30,'S0324'),pool('chief_guards',8,'S0324'));rs.push(role('HD3_extra_guards',[slot('subchief_guards',0,30)]),role('HD4_extra_guards',[slot('chief_guards',0,8)]));}
 for(let i=0;i<6;i++)rs.push(role('subchief:'+i,[slot('subchiefs',i,1)]),role('subchief_guards:'+i,[slot(nested?'ordinary':'subchief_guards',(nested?n1+n2:0)+5*i,5)]));
 rs.push(role('chief',[slot('chief',0,1)]),role('chief_guards',[slot(nested?'ordinary':'chief_guards',nested?n1+n2+n3:0,8)]));
 ok(n3>=30&&n4>=8,'mold guard HD capacity');
 const total=sum(ps.map(p=>p.n));ok(total===(nested?300:345),'mold total');
 add({id:'V119u/mold_'+branch,family:'mold_scope',branch,basis:'MM p256; V119t held scope; V119i role sensitivity',assumptions:['30–300 only conditionally a tribe population; small encounter groups use ordinary slots.','Six subchiefs at base/reference 300; ordinary HD shares rounded for witness only. '+(nested?'Guard identities are HD3/4 ordinary members; coexistence with hunting groups is conditional, not a credit.':'Guard identities additional, ordinary and guard positions disjoint.'),'No quantified shrieker or russet mold number; thorny packs specified in separate cases tied to CEN-0142.'],pools:ps,groups:gs,roles:rs,exclusive_role_sets:[['HD1','HD2','HD3','HD4','HD5_subchiefs','HD6_chief'],['chief','chief_guards',...Array.from({length:6},(_,i)=>'subchief:'+i),...Array.from({length:6},(_,i)=>'subchief_guards:'+i)]],complete_scopes:[ms.id],census:{ordinary:base,subchiefs:6,chief:1,subchief_guards:30,chief_guards:8,total,small_group_slots:ms.member_slots},unallocated:['Larger encounter interpretation is exclusive; territorial location/role availability unknown.']});
}
{
 const gs=[...ordinaryGroups(ms,'ordinary'),...ordinaryGroups(ml,'ordinary',ms.member_slots,true)],roles=[];
 let q=0;
 for(const g of gs){const n=Math.floor(g.size/50);if(n){roles.push(role(g.id+':subchiefs',[slot('extra_roles',q,n)]));q+=n;roles.push(role(g.id+':guards',[slot('extra_roles',q,5*n)]));q+=5*n;}}
 ok(q===756*6,'mold historic group ranks');
 add({id:'V119u/mold_both_ranges_additive_roles',family:'mold_scope',branch:'both_ranges_as_encounters',basis:'V119t conditional large support and V119i group threshold sensitivity',assumptions:['Both table ranges are encounters (not confirmed); ordinary+additional group subchief/bodyguard interpretation, all at conditional max.','Tribe count, chief and chief guard identity cannot be inferred from group support.'],pools:[pool('ordinary',ms.member_slots+ml.member_slots,'S0324'),pool('extra_roles',q,'S0324')],groups:gs,roles,exclusive_role_sets:[roles.map(r=>r.id)],complete_scopes:[ms.id,ml.id],census:{ordinary:45000,group_subchiefs:q/6,group_guards:5*q/6,union_excluding_tribe_chiefs:45000+q},unallocated:['Actual tribe count and chief/guard scopes, plus conditional settlements.']});
}
{
 const gs=[...ordinaryGroups(ms,'ordinary'),...ordinaryGroups(ml,'ordinary',ms.member_slots,true)],roles=[];let sub=0;
 for(const g of gs){const n=Math.floor(g.size/50);if(n){const base=g.slots[0].start;roles.push(role(g.id+':subchiefs',[slot('ordinary',base,n)]));roles.push(role(g.id+':guards',[slot('ordinary',base+n,5*n)]));sub+=n;}}
 ok(sub===756,'mold historical nested group roles');
 add({id:'V119u/mold_both_ranges_nested_roles',family:'mold_scope',branch:'both_ranges_as_encounters_nested_roles',basis:'V119t conditional large support and V119i included-rank sensitivity',assumptions:['Both table ranges are encounters (not confirmed); group subchiefs/bodyguards are distinct positions within each ordinary-number group, not additional. This requires ordinary HD percentages to exclude high-rank individuals. Tribe-specific chief and chief guards unallocated.'],pools:[pool('ordinary',ms.member_slots+ml.member_slots,'S0324')],groups:gs,roles,exclusive_role_sets:[roles.map(r=>r.id)],complete_scopes:[ms.id,ml.id],census:{group_member_union_excluding_tribe_chiefs:45000,group_subchiefs:sub,group_guards:5*sub},unallocated:['Actual tribe count and chief/guard scopes; unresolved source range interpretation.']});
}
// Thorny packs: exact V119o witnesses, same four packs in the settlement, alternative whole-pack interpretations.
const th=I.scoped.associated_obligations.thorny,ts=getScope('S0379');
for(const branch of ['subgroups','whole_packs']){
 const gs=ordinaryGroups(ts,'ordinary'),ps=[pool('ordinary',th.ordinarySlots,'S0379')],rs=[],packSlots=[];
 if(branch==='subgroups'){for(const comb of th.subgroupExample)packSlots.push(comb.flatMap(n=>gs.find(g=>g.size===n).slots))}
 else{ps.push(pool('additional_packs',th.wholePackExtra,'S0379'));packSlots.push(gs.find(g=>g.size===20).slots);for(let i=0;i<3;i++)packSlots.push([slot('additional_packs',i*20,20)]);}
 for(let i=0;i<4;i++){ok(countSlots(packSlots[i])===20,'thorny size');rs.push(role('resident_pack:'+i,packSlots[i]));}
 add({id:'V119u/thorny_'+branch,family:'thorny',branch,basis:'V119o subgroup/whole-pack arithmetic; MM pp256,293,295',assumptions:['CEN-0142 requires 4 packs conditionally each max 20 from ordinary pack size 2–20.','Subgroup interpretation only if smaller encounters can be subsets of resident packs; whole-pack option keeps additional complete packs.','One candidate hunting party can be accompanied by resident pack 0 when compatible; half of parties is a chance, not an exact concurrent count. No actual movement or guard-duty compatibility proved.'],pools:ps,groups:gs,roles:rs,exclusive_role_sets:[rs.map(r=>r.id)],complete_scopes:[ts.id],association_candidate:{hunting_group:ms.id+':6',pack:'resident_pack:0',condition:'only if compatible tribe, place and phase'},typed_claim_refs:[{claim:'CEN-0142',unit:'packs',roles:rs.map(r=>r.id),value:4}],census:{ordinary_slots:209,resident_packs:4,resident_pack_members:80,union:sum(ps.map(p=>p.n))}});
}
// Whale scenario: explicit per-parent escort and Arctic assignments. Distinct phases, no physical migration proof.
const inheritedWhale=I.priorWhale.certificates.filter(c=>['whales_nested','whales_disjoint'].includes(c.id));ok(inheritedWhale.length===2,'V105 whale cases');for(const c of inheritedWhale){ok(c.pools.find(p=>p.id==='lev').count===2&&c.pools.find(p=>p.id==='giant').count===40&&c.pools.find(p=>p.id==='common').count===320,'V105 whale phase witness parity');}
const ws={common:getScope('S0471'),giant:getScope('S0472'),lev:getScope('S0473')};
for(const oceans of [1,2])for(const mode of ['nested_phase_reuse','distinct_contexts']){
 const nested=mode==='nested_phase_reuse',lev=oceans,giant=oceans*20+(nested?0:3),attendants=giant*8;
 const ps=[pool('leviathans',lev,'S0473'),pool('giant_whales',giant,'S0472'),pool('common_whales',attendants+(nested?0:36),'S0471')];
 if(!nested)ps.push(pool('other_whales',oceans*100,null,'unassigned_whale_individual'));
 const gs=[],rs=[],claimRefs=[],phaseAssignments=[];
 for(let i=0;i<giant;i++)rs.push(role('giant:'+i+':common_attendants',[slot('common_whales',i*8,8)],'ordinary_and_if_gathering','Maximum per-parent accompaniment; disjoint escorts.'));
 for(let l=0;l<lev;l++){
  const ls=[slot('leviathans',l,1)],gi=[slot('giant_whales',l*20,20)],oth=[slot(nested?'common_whales':'other_whales',nested?l*160:l*100,100)];
  rs.push(role('lev:'+l+':gathering_giants',gi,'arctic_gathering'),role('lev:'+l+':gathering_other',oth,'arctic_gathering'));
  ok(countSlots(gi)===20&&countSlots(oth)===100,'leviathan entourage sizes');claimRefs.push({claim:'CEN-0247',slots:ls},{claim:'CEN-0248',slots:gi},{claim:'CEN-0249',slots:oth});
  phaseAssignments.push({leviathan:ls,ordinary_basin:'candidate_basin_'+l,gathering:'Arctic',giants:gi,common_attendants:[slot('common_whales',l*160,160)],other:oth});
 }
 for(let i=0;i<giant;i++)claimRefs.push({claim:'CEN-0246',slots:[slot('common_whales',i*8,8)]});
 gs.push(...ordinaryGroups(ws.lev,'leviathans'));
 gs.push(...ordinaryGroups(ws.giant,'giant_whales',nested?0:oceans*20));
 if(nested){for(const n of ws.common.sizes)gs.push(group(ws.common,n,[slot('common_whales',(n-1)*8,n)],true));}
 else gs.push(...ordinaryGroups(ws.common,'common_whales',attendants));
 // Every ordinary group exists in ordinary snapshot; gathering reuses identity across phases only, not simultaneous sites.
 for(const g of gs)g.phase='ordinary';
 const exclusives=[Array.from({length:giant},(_,i)=>'giant:'+i+':common_attendants'),Array.from({length:lev},(_,i)=>'lev:'+i+':gathering_giants'),Array.from({length:lev},(_,i)=>'lev:'+i+':gathering_other')];
 add({id:'V119u/whales_'+oceans+'_'+mode,family:'whales',branch:mode+'_'+oceans,basis:'MM pp358–359; V119o whale scope; V105 whales_nested/disjoint two-basin witnesses; V119p one-leviathan accounting comparator',assumptions:['One leviathan per candidate ocean; V119s marine regions not necessarily separate oceans. One-ocean example does not certify mating gathering.','Max eight common whales per giant, including ordinary giants. Each attending leviathan gets 20 giants and 100 other whales.','Nested scenario selects common whales as the other species and allows ordinary groups as subsets of escorts; assumes travel and compatible ordinary/gathering phases. Distinct scenario excludes ordinary encounter groups from attendance and keeps unidentified other whales distinct.','No travel, ecology, phase simultaneity across sites, or actual distinct ocean count certified.'],pools:ps,groups:gs,roles:rs,exclusive_role_sets:exclusives,claim_refs:claimRefs,complete_scopes:Object.values(ws).map(s=>s.id),phase_assignments:phaseAssignments,census:{leviathans:lev,giant_whales:giant,common_whales:attendants+(nested?0:36),unassigned_other_whales:nested?0:oceans*100,union:sum(ps.map(p=>p.n)),common_attendant_positions:attendants,other_attendant_positions:oceans*100,multiple_leviathans_in_gathering_candidate:oceans>1}});
}
// Retain typed associated endpoints, including the prior child-pod sensitivity, in a separate whale case.
{
 const S=getScope('S0474'),x=read(D+'v119i_predator_audit.json').whale;
 const gs=ordinaryGroups(S,'adults'),selected=gs.slice(0,x.reference_selected_pods);
 ok(selected.length===9&&x.reference_max_calves===72,'killer whale prior sensitivity');
 const rs=selected.map((g,i)=>role(g.id+':calves',[slot('calves',i*x.calves_per_eligible_pod[1],x.calves_per_eligible_pod[1])]));
 add({id:'V119u/killer_whale_pods',family:'killer_whale',branch:'V119i_conditional_9_of_36_pods',basis:'MM p359 and V119i selected-pod sensitivity',assumptions:['Treat printed pod support as adults; 25% is an encounter chance, not source-guaranteed exact simultaneous count. Preserve earlier 9-pod scenario as conditional; select first nine sizes only for an explicit identity witness.'],pools:[pool('adults',S.member_slots,'S0474'),pool('calves',x.reference_max_calves,'S0474')],groups:gs,roles:rs,exclusive_role_sets:[rs.map(r=>r.id)],complete_scopes:[S.id],census:{adults:S.member_slots,calves:72,total:S.member_slots+72}});
}
// Claim index: all V113 claims survive, including non-settlement or nonstock types.
const identity=new Map(),refMap=new Map(),candidateMap=new Map();
for(const c of historical){ok(!identity.has(c.id),'duplicate history');identity.set(c.id,c);
 for(const r of c.refs){if(!refMap.has(r.claim))refMap.set(r.claim,new Set());refMap.get(r.claim).add(c.id);}}
for(const c of cases){ok(!identity.has(c.id),'duplicate new case');identity.set(c.id,c);
 for(const r of [...(c.claim_refs??[]),...(c.typed_claim_refs??[])]){ok(claims.has(r.claim),'typed claim');if(r.unit==='packs'){ok(r.value===claims.get(r.claim).source_reference&&r.roles.length===r.value&&new Set(r.roles).size===r.value&&r.roles.every(id=>c.roles.some(x=>x.id===id&&x.n===20)),'pack typed reference');}
 if(!candidateMap.has(r.claim))candidateMap.set(r.claim,new Set());candidateMap.get(r.claim).add(c.id);}}
const claimIndex=I.claims.claims.map(c=>({id:c.id,profile:c.profile_id,scope:c.scope,semantic:c.semantic,unit:c.unit,kind:c.kind,treatment:c.treatment,source_reference:c.source_reference,endpoint:c.scoped_endpoint_candidate,source_pages:c.source_pages,evidence_ids:c.evidence_ids,legacy_cases:[...(refMap.get(c.id)??[])],membership_cases:[...(candidateMap.get(c.id)??[])],status:c.source_reference===null?'unquantified_retained':candidateMap.has(c.id)?'provisional_local_membership':refMap.has(c.id)?'inherited_case_reference_only':'retained_unallocated',global_additive:false}));
const settlements=claimIndex.filter(x=>x.semantic==='own_settlement');
const numericSettlements=settlements.filter(x=>Number.isSafeInteger(x.source_reference));
const unresolvedNumeric=numericSettlements.filter(x=>!x.legacy_cases.length&&!x.membership_cases.length);
ok(settlements.length===48&&numericSettlements.length===44,'settlement denominator');
ok(!unresolvedNumeric.length,'missing numeric settlement certificate '+unresolvedNumeric.map(x=>x.id));
const groupCounts=cases.filter(c=>c.id.includes('/overlay/')).map(c=>({id:c.id,groups:c.groups.length,slots:sum(c.groups.map(g=>g.size)),complete_scopes:c.complete_scopes}));
// Negative tests for bounds, duplicate group memberships, and profile identity mismatch.
const testPools=new Map([['t',pool('t',4,'S0141')]]);
assert.throws(()=>checkIntervals(testPools,[slot('t',0,3),slot('t',2,2)],'negative overlap'));
assert.throws(()=>checkIntervals(testPools,[slot('t',3,2)],'negative bounds'));
assert.throws(()=>checkIntervals(testPools,[slot('t',0,0)],'negative zero'));
assert.throws(()=>add({id:'negative',pools:[pool('x',20,'S0121')],groups:[group(es,20,[slot('x',0,20)])]}));
assert.throws(()=>add({id:'negative',pools:[pool('x',20,'S0141')],groups:[group(es,20,[slot('x',0,20)]),group(es,20,[slot('x',0,20)])]}));
ok(!cases.some(c=>c.id==='negative'),'negative cases not persisted');
const summary={catalogue_profiles:profiles.size,v113_claims:claimIndex.length,own_settlement_claims:settlements.length,numeric_own_settlement_claims:numericSettlements.length,numeric_settlement_with_local_certificate:numericSettlements.length-unresolvedNumeric.length,unquantified_settlements:settlements.filter(x=>x.source_reference===null).map(x=>x.id),inherited_reference_cases:historical.length,new_membership_cases:cases.length,conditional_inherited_case_overlays:groupCounts.length,overlay_distinct_profiles:[...new Set(cases.filter(c=>c.id.includes('/overlay/')).flatMap(c=>c.eligibility.map(e=>e.profile)))].length,claims_with_new_membership:claimIndex.filter(x=>x.membership_cases.length).length,claims_with_historical_case:claimIndex.filter(x=>x.legacy_cases.length).length,claims_without_local_case:claimIndex.filter(x=>!x.membership_cases.length&&!x.legacy_cases.length).length,overlay_distinct_encounter_scopes:new Set(cases.filter(c=>c.id.includes('/overlay/')).flatMap(c=>c.groups.map(g=>g.scope))).size,negative_fixtures:5,population_credit_authorized:0,resource_credit_authorized:0,global_census:null,physical_placement_verified:0,feasibility:'not_demonstrated'};
for(const c of cases.filter(x=>x.census)){
 const z=c.census, own=(id)=>sum(c.pools.filter(p=>p.profile===id).map(p=>p.n));
 if(c.family==='elf')ok(own('S0141')===z.elf_union,'elf census union');
 if(DW.profiles.includes(c.family))ok(own(c.family)===z.dwarf_union,'dwarf census union');
 if(c.family==='whales'||c.family==='thorny')ok(sum(c.pools.map(p=>p.n))===z.union,'census union '+c.id);
 if(c.family==='mold_scope')ok(sum(c.pools.map(p=>p.n))===(z.total??z.union_excluding_tribe_chiefs??z.group_member_union_excluding_tribe_chiefs),'mold census union');
}
const priority=cases.filter(c=>!c.id.includes('/overlay/')&&c.census).map(c=>({id:c.id,family:c.family,branch:c.branch,census:c.census}));
const result={
 version:'V119u',scope:'M2 Prompt 6 provisional scope-local settlement census and explicit conditional identity certificates, no global population or area credit',
 policy:'All case pools explicitly namespaced by case ID. Zero-based half-open intervals; group IDs preserve V119t. Branch cases are alternatives, never additive. Historical cases reproduced and linked, not merged. Group members disjoint within one snapshot; roles may be subsets of group members only where explicitly assigned. Age/site/plane/phase eligibility is provisional. Existing V113 relationships and V119p area unchanged.',
 source_id:I.audit.source_id,source_sha256:I.audit.sha256,inputs:Object.fromEntries([...Object.values(files),D+'v119i_predator_audit.json',...manifest.parts.map(p=>p.path)].map(p=>[p,sha(p)])),summary,priority,groupCounts,claim_index:claimIndex,settlement_claim_ids:settlements.map(x=>x.id),
 historical_cases:historical.map(c=>({id:c.id,origin:c.origin,note:c.note,unit_totals:c.unit_totals,refs:c.refs.map(r=>({claim:r.claim,value:r.value})),status:c.status,global_additive:false})),
 inherited_relationship_counts:{scope:I.claims.scope_relationships.length,alternatives:I.claims.alternative_groups.length,identity:I.claims.identity_relationships.length,variants:I.claims.variant_obligations.length},
 outstanding:['Source held scope and alternate readings in V119t unchanged; no closed upper for unbounded claims.','44 numeric settlement claims have case-local reference, not a globally selected settlement configuration; 4 unquantified contexts retained.','Demographic role denominator sensitivities, named geography and physical/temporal compatibility remain conditional.','No case-local overlap may debit V119p population/resource reservations before a joint identity/geographic feasibility test.','Fixed user-approved human/illithid/grimlock wider stock and regional reservation unchanged; local captive references do not add to or replace it.','V119m forest feasibility failed 10/10; exact reference not tested. Cold freshwater footprint and S0392 conflict remain.'],
 checks,parts:[]};
// Deterministic shard output: one compact JSON line per case to minimize duplicated payload.
const out=new Map(),groupLayouts=new Map();
const compactCases=cases.map(c=>{
 const key=JSON.stringify(c.groups??[]);
 if(c.groups?.length&&groupLayouts.has(key)){
  const {groups,...rest}=c;return {...rest,group_layout_ref:groupLayouts.get(key),group_layout_rule:'Replay referenced group intervals under THIS case-local pool namespace; no cross-case identity sharing.'};
 }
 if(c.groups?.length)groupLayouts.set(key,c.id);
 return c;
});
const priorityCases=compactCases.filter(c=>!c.id.includes('/overlay/'));
const chunks=[historical,compactCases.filter(c=>c.id.includes('/overlay/')),priorityCases.filter(c=>c.family==='elf'||DW.profiles.includes(c.family)),priorityCases.filter(c=>c.family!=='elf'&&!DW.profiles.includes(c.family))];
for(const c of compactCases.filter(c=>c.group_layout_ref)){const original=cases.find(x=>x.id===c.id),reference=cases.find(x=>x.id===c.group_layout_ref);assert.deepEqual(original.groups,reference.groups);assert(c.group_layout_ref!==c.id);}
for(let i=0;i<chunks.length;i++){
 const path=D+'v119u_membership_cases_'+(i+1)+'.json';
 const content='{"version":"V119u","part":'+(i+1)+',"cases":[\n'+chunks[i].map(c=>JSON.stringify(c)).join(',\n')+'\n]}\n';
 result.parts.push({path,cases:chunks[i].length,sha256:crypto.createHash('sha256').update(content).digest('hex')});out.set(path,content)
}
out.set(D+'v119u_settlement_census.json',JSON.stringify(result,null,2)+'\n');
if(process.argv.includes('--write'))for(const [p,v] of out)fs.writeFileSync(p,v);
else for(const [p,v] of out)assert.equal(fs.readFileSync(p,'utf8'),v,'artifact parity '+p);
console.log(JSON.stringify({summary,priority,checks},null,2));
