// M2 mandatory opening-state census; never add local case totals or compute ecological support.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const D='research/reconciliation/',inputs={};
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const read=p=>{inputs[p]=sha(p);return JSON.parse(fs.readFileSync(p,'utf8'))};
const obj=n=>read(D+n+'.json');
const t=obj('v119t_encounter_register'),u=obj('v119u_settlement_census'),v=obj('v119v_identity_ledger'),cl=obj('v113_unified_claim_ledger'),h=obj('v119s_habitat_coverage'),geo=obj('v119r_geographic_constraints'),atlas=obj('v119q_regional_atlas'),dep=obj('v118a_dependent_stocks'),scopePolicy=read('data/scoped_requirements_v119o.json');
const production=obj('v119v_production');
const part=(m,list,key)=>m[list].filter(p=>p[key]!==undefined).flatMap(p=>{assert.equal(sha(p.path),p.sha256);return read(p.path)[key].map(x=>({...x,input_part:p.path}))});
const T=part(t,'parts','profiles'),U=part(u,'parts','cases'),V=part(v,'partitions','cases'),holds=part(v,'partitions','holds'),variants=read(D+'v119v_variants.json').variants;
const pm=new Map(T.map(r=>[r.profile,r])),um=new Map(U.map(c=>[c.id,c])),vm=new Map(V.map(c=>[c.id,c])),cm=new Map(cl.claims.map(c=>[c.id,c])),hm=new Map(h.profile_route_index.map(r=>[r.profile_id,r])),am=new Map(geo.historical_anchors.map(r=>[r.id,r])),profiles=new Map();
for(let i=1;i<=4;i++)for(const r of obj('v113_profile_ledger_'+i).profiles)profiles.set(r.profile_id,r);
assert.deepEqual([pm.size,um.size,vm.size,cm.size,variants.length,holds.length,cl.identity_relationships.length],[693,162,50,271,137,629,220]);
const scopes=new Map(T.flatMap(r=>[...r.scopes.map(s=>({...s,active:true})),...r.conditional_scopes.map(s=>({...s,active:false}))].map(s=>[s.id,{...s,profile:r.profile}])));
const sum=a=>a.reduce((x,y)=>x+y,0), pos=n=>Number.isSafeInteger(n)&&n>0;
const uniq=a=>[...new Set(a)], slot=(pool,start,n)=>({pool,start,n}), gid=(s,k)=>s+':'+k;
const overlap=(a,b)=>a.pool===b.pool&&a.start<b.start+b.n&&b.start<a.start+a.n;
const inside=(a,b)=>a.pool===b.pool&&a.start>=b.start&&a.start+a.n<=b.start+b.n;
const stable=(a,b)=>a.localeCompare(b,'en');
const owner={
 source:'Recovered prior Gygaxian Ecology 8 owner decision (2026-12-04 Pacific / Dec 5 UTC), subsequently reconfirmed Dec 24: 16.4M exact, ~16M shorthand; prior assistant numerical handoff retained, not primary MM evidence.',
 enslaved_human:{juvenile:14400000,adult_female:1000000,adult_male:1000000,stipulated_adult_fraction:0.10,maturation_years:18,exact_total:16400000,recorded_adult_fraction:2000000/16400000,conflict:'Exact stipulated counts take precedence; recorded adult share 12.195%, not 10%; no revised demography.'},
 grimlock:{adult_male:19910,adult_female:19910,juvenile:19910,total:59730},
 illithid:{adult:2000,elder_brain:1,tadpoles:null},
 human_region_historical_agricultural_reservation_sq_mi:444632,area_reference_sq_mi:atlas.reference.area_sq_mi,
 choice:'The 16.4M owner-stipulated slave support stock is counted once, separately from catalogue-driven mandatory living stocks; 4,000 city captive positions provisionally a subset of adult males, not additional. Free occupational encounter stock distinct from enslaved region; no stipulated free-human total recovered.'
};
// Species key is a provisional lineage/aggregate key, never an assertion that a profile is a species.
const lineage={
 S0194:'S0193',S0270:'S0269',S0290:'S0289',S0316:'S0315',S0238:'S0237',S0444:'S0443',
 C0049:'C0048',C0063:'C0066',C0064:'C0066',C0065:'C0066',C0120:'C0119',V7A004:'V7A003',
 S0336:'S0335',S0144:'S0143',S0439:'GROUP:HUMAN'
};
const stageByProfile={S0193:'adult',S0194:'larva',S0269:'adult',S0270:'larva',S0290:'demilich_state',S0289:'lich_state',S0316:'transferred_glyptar_state',S0237:'lesser_stage_mixed_age',S0238:'greater_stage',S0443:'adult_male',S0444:'adult_female',C0048:'worker_caste',C0049:'soldier_caste',C0063:'king_caste',C0064:'queen_caste',C0065:'soldier_caste',C0066:'worker_caste',S0336:'terminal_master',V7A004:'leader_role',C0119:'managed',C0120:'feral_or_wild'};
const human=p=>pm.get(p)?.name.startsWith('Human NPC:');
const species=(p,s=null)=>p==='V7A011'?('V7A011:'+ (s?.endsWith(':ordinary')?'ordinary_aggregate':'giant')):human(p)?'GROUP:HUMAN':lineage[p]??p??'UNRESOLVED_TAXON';
const nonliving=p=>/undead|nonliving|manufactured construct|animated .*remains|artificial animated|postmortem spirit|task-bound undead/i.test(profiles.get(p)?.operational_class??'');
const collectiveClass=p=>/aggregate|encounter category|wildlife .*category|template/i.test(profiles.get(p)?.operational_class??'');
function route(p,{plane=null,region=null,site=null,visit=false}={}){
 const H=hm.get(p),P=profiles.get(p)?.plane?.explicit_context,anchor=am.get(H?.historical_anchor),native=P?.native??[];
 let loc=plane;
 if(loc==='Prime candidate'||loc==='Prime'||loc==='Prime Material')loc='Prime Material (candidate)';
 if(!loc){
  if(visit)loc='Prime Material (candidate)';
  else if(H?.primary_candidate?.startsWith('plane:')){
   loc=H.primary_candidate.slice(6);if(/unspecified for maharajah/.test(loc))loc='UNRESOLVED_PLANE';
  }else if(/wildspace|arcane.space/i.test(P?.prime??''))loc='Prime Material wildspace (candidate)';
  else if(H?.primary_candidate&&!H.primary_candidate.startsWith('plane:'))loc='Prime Material (candidate)';
  else if(native.length===1)loc=native[0];
  else loc='UNRESOLVED_PLANE';
 }
 if(loc==='Prime Wildspace')loc='Prime Material wildspace (candidate)';
 if(!region){
  if(loc==='Prime Material (candidate)')region=H?.prior_compatibility==='no_match'?'UNASSIGNED_HABITAT_CONFLICT':anchor?.accounting_region??'UNASSIGNED_PRIME_REGION';
  else region=loc==='UNRESOLVED_PLANE'?'UNASSIGNED_REGION':loc.includes('wildspace')?'wildspace':'plane:'+loc;
 }
 return {plane:loc,region,site:site??H?.primary_candidate??null,origin_planes:native,route_ref:H?.source??null,habitat_status:H?.prior_compatibility??'unresolved',physical_placement_verified:false};
}
function stage(id,p){return /(^|_)(young|child|children|cubs|calves|brood|hatchling)(_|$)/i.test(id)?'juvenile':/(^|_)(female|females)(_|$)/i.test(id)?'adult_female':/(^|_)(male|males)(_|$)/i.test(id)?'adult_male':/adult/i.test(id)?'adult':/egg/i.test(id)?'egg':stageByProfile[p]??'age_or_role_unspecified'}
const overlays='V119u/overlay/';
const sids={
 githyanki:overlays+'V114/githyanki_simultaneous',githzerai:overlays+'V114/githzerai_nested',
 orc:overlays+'V115b/orc_distinct_sites',merfolk:overlays+'V115b/merman_community',tabaxi:overlays+'V115b/tabaxi_clan',
 derro:overlays+'V115b/derro_lair',myconid:overlays+'V114/myconid_nested',forest_gnome:overlays+'V114/local_119',
 muck:overlays+'V114/local_143',kobold:overlays+'V106/kobold_boar',goblin:overlays+'V106/goblin_nested_worg_guards',
 hobgoblin:overlays+'V106/hobgoblin_base_and_offices',kuo:overlays+'V106/kuo_toa_base_subsets',
 gnoll:overlays+'V106/gnoll_surface_hyenas',rock_gnome:overlays+'V111/rock_gnome_badgers',
 verbeeg:overlays+'V111/verbeeg_lair',aquatic_elf:overlays+'V111/aquatic_elf_school_overlap',
 ogre:overlays+'V111/ogre_tribe',merrow:overlays+'V111/merrow_tribe',atomie:overlays+'V111/atomie_village',
 pech:overlays+'V112/pech_inclusive',grippli:overlays+'V112/grippli_nested_roles',
 elf:'V119u/elf_balanced',dwarf1:'V119u/S0121_nested_balanced',dwarf2:'V119u/S0122_nested_balanced',
 ixit:'V119u/ixitxachitl_community',dwarf1_guard:'V119u/S0121_guard_brown_bear',dwarf2_guard:'V119u/S0122_guard_brown_bear',
 duergar:'V119u/duergar_candidate_settlement',mold:'V119u/mold_tribe_300_total',thorny:'V119u/thorny_subgroups',
 whales:'V119u/whales_1_nested_phase_reuse',killer_whale:'V119u/killer_whale_pods',
 // Explicit legacy witnesses without newer overlay. Same case family selected once; no old fallback sum.
 tinker:'V114/tinker_gnome_nested',wemic:'V114/wemic_hierarchy',manscorpion:'V114/manscorpion_city',
 termite:'V114/termite_chamber',grell:'V114/grell_hive_joint',shedu:'V114/shedu_herd',jaguar:'V114/jaguar_family',
 tiger:'V114/tiger_family',minotaur:'V114/minotaur_lair',harpy:'V114/harpy_aggregation',piercer:'V114/piercer_aggregation',
 halfogre:'V114/half_ogre_mixed',dragonfly:'V114/jungle_giant_dragonflies',jackalwere:'V114/jackalwere_companions',
 tasloi:'V114/tasloi_associates',trees:'V114/tree_objects',unique:'V114/local_19',balor:'V114/local_31',
 lammasu:'V114/local_133',naga:'V114/local_144',camel:'V114/local_165',cat:'V114/local_192',fish:'V114/local_195',
 brain_mole:'V115b/brain_mole_town',stone_giant:'V115b/stone_giant_network',yellow_musk:'V115b/yellow_musk_capacity',
 dolphin:'V111/dolphin_guard_swordfish',nixie:'V109/nixie_120_gar',sahuagin_lair:'V112/ordinary_sahuagin_lair_distinct',
 sahuagin:'V107/sahuagin_nested_offices',genies:'V107/genie_visitors',
 svirf:'V111/svirfneblin_reported_city',locathah:'V111/locathah_large_clan_partial',broken:'V111/broken_ones_tribe',
 cyclopskin:'V111/cyclopskin_fighters',gorgon:'V111/gorgon_group',mite:'V111/mite_lair_partial',
 halfling:'V111/halfling_shared_village',ogremagi:'V111/ogre_magi_dependents',triton:'V111/triton_lair_partial',
 svirf_captives:'V112/svirf_related_captives_partial'
};
// The inherited tinker case contains the same rock lair as the rock-gnome overlay;
// map that pool and CEN-0117 to the selected overlay instead of adding 400 again.
const legacyReuse=new Set(['tinker','wemic','termite','grell','shedu','jaguar','tiger','minotaur','harpy','piercer','halfogre','unique','balor','lammasu','naga','camel','cat','fish','brain_mole','stone_giant','svirf','broken','cyclopskin','gorgon','halfling','ogremagi','genies']);
const knownNull={
 'V119v/tako_sex_partition:young':'S0443','V119v/bee_colony_castes:workers':'C0048',
};
const typedGenies={djinn:['S0163','living_individual','Elemental Plane of Air'],elementals:[null,'unresolved_entity','Elemental Plane of Air'],jann:['S0167','living_individual','Prime candidate'],dao:['S0164','living_individual','Elemental Plane of Earth'],dao_captives:[null,'unresolved_captive','Elemental Plane of Earth'],efreet:['S0165','living_individual','Elemental Plane of Fire'],pashas:['S0165','living_individual','Elemental Plane of Fire'],marids:['S0166','living_individual','Elemental Plane of Water']};
const regionConflict='UNASSIGNED_HABITAT_CONFLICT';
function stockClass(p,unit){
 if(unit==='egg'||unit==='eggs')return 'egg';
 if(/patch/.test(unit))return 'patch';
 if(unit==='pudding_body')return 'collective_body';
 if(/structure|object|gemstone|shell/.test(unit))return 'physical_object';
 if(/community_unit|site_unit/.test(unit))return 'social_unit';
 if(unit==='composite_entity')return 'composite_entity';
 if(/unresolved_captive|captive_entity|converted_host|unresolved_entity/.test(unit))return 'unresolved_entity';
 if(nonliving(p)||unit==='manufactured_identity')return 'nonliving_entity';
 return 'living_individual';
}
function compile(name,changes={}){
 const chosen={...sids,...changes.cases},pools=new Map(),groups=new Map(),claimAlloc=new Map(),selected=new Map(),aliases=[],phaseRefs=[],holdsLocal=[],reuse=[],sourceGroups=new Set(),caseMap=new Map(),selectedConditional=new Set(),checks={groups:0,claims:0,pools:0};
 const create=(id,n,{profile=null,taxon=null,unit='living_individual',stage:st=null,class_:klass=null,plane=null,region=null,site=null,visit=false,source,reason,role='mandatory_catalogue',scope=null}={})=>{
  assert(!pools.has(id)&&pos(n),id+' identity pool');
  const loc=route(profile,{plane,region,site,visit});let c=klass??stockClass(profile,unit);
  pools.set(id,{id,n,profile,taxon:taxon??species(profile,scope),taxon_status:profile&&collectiveClass(profile)?'unresolved_aggregate':profile?'catalogue_lineage_candidate':taxon==='GROUP:HUMAN'?'human':'unresolved_or_explicit_local_type',stage:st??stage(id.split('/').at(-1),profile),stock_class:c,unit,role,...loc,source,reason});
  return slot(id,0,n);
 };
 const group=(scope,size,slots,source,extras={})=>{
  const s=scopes.get(scope),id=gid(scope,size);assert(s&&s.sizes.includes(size)&&!groups.has(id),id+' unique/source support');
  groups.set(id,{id,scope,profile:s.profile,size,unit:s.unit,slots,source,...extras});if(!s.active)selectedConditional.add(scope);return id;
 };
 function claim(id,refs,source,extra={}){
  const c=cm.get(id);assert(c&&refs.length,id+' claim refs');
  if(claimAlloc.has(id)){holdsLocal.push({id:'overlap/'+id+'/'+source,reason:'Second local witness not added; prior global allocation retained.',claim:id,source});return}
  claimAlloc.set(id,{id,refs,source,...extra});
 }
 const source=(c)=>({file:c.input_part,case:c.id});
 const ownerSource={decision:'OWNER-V119H',reference:owner.source};
 function ownerGroup(p,ss){const s=pm.get(p).scopes[0];let at=0;for(const k of s.sizes){group(s.id,k,[slot(ss.pool,at,k)],ownerSource);at+=k;}assert(at<=ss.n)}
 create('OWNER/human/juveniles',owner.enslaved_human.juvenile,{taxon:'GROUP:HUMAN',stage:'juvenile',plane:'Prime candidate',region:'stipulated_human_region',role:'owner_stipulated_support',source:ownerSource,reason:'Owner fixed stock; no revised births or support calculation'});
 create('OWNER/human/adult_females',owner.enslaved_human.adult_female,{taxon:'GROUP:HUMAN',stage:'adult_female',plane:'Prime candidate',region:'stipulated_human_region',role:'owner_stipulated_support',source:ownerSource,reason:'Owner fixed stock'});
 const captive=changes.captivesDistinct?create('MANDATORY/illithid/city_captives',4000,{taxon:'UNRESOLVED_CITY_CAPTIVES',unit:'unresolved_captive',plane:'Prime candidate',region:route('S0320').region,site:'subsurface:illithid_city',role:'mandatory_dependent',source:{claim:'CEN-0021',file:D+'v113_unified_claim_ledger.json'},reason:'Alternative no proven identity with owner enslaved humans. Source finite lower bound, species and sex unresolved.'}):create('OWNER/human/city_captives',4000,{taxon:'GROUP:HUMAN',stage:'adult_male',plane:'Prime candidate',region:route('S0320').region,site:'subsurface:illithid_city',role:'owner_stipulated_support_and_mandatory_captive_subset',source:ownerSource,reason:'Conditional 4,000 captive positions from within 1M adult males, not additional; source does not specify species/sex, provisional chosen human cohort'});
 create('OWNER/human/adult_males_other',owner.enslaved_human.adult_male-(changes.captivesDistinct?0:captive.n),{taxon:'GROUP:HUMAN',stage:'adult_male',plane:'Prime candidate',region:'stipulated_human_region',role:'owner_stipulated_support',source:ownerSource,reason:'Remaining disjoint adult male identity interval'});
 const ill=create('OWNER/illithid/adult',owner.illithid.adult,{profile:'S0320',stage:'adult',source:ownerSource,reason:'Owner city stock'});
 const brain=create('OWNER/illithid/elderbrain',1,{profile:null,taxon:'S0320:elder_brain',stage:'composite_deceased_brains',unit:'composite_entity',...route('S0320'),source:ownerSource,reason:'One composite entity, constituent deceased brains not counted'});
 // Explicit existing city membership: 10 ordinary encounter slots in the 2,000 adults.
 for(const g of um.get('V119u/overlay/V115b/illithid_city').groups)group(g.scope,g.size,g.slots.map(q=>{assert.equal(q.pool,'residents');return slot(ill.pool,q.start,q.n)}),{...ownerSource,case:'V119u/overlay/V115b/illithid_city'});
 claim('CEN-0020',[{slots:[ill],phase:'initial'}],ownerSource);claim('CEN-0021',[{slots:[captive],phase:'initial'}],ownerSource,{open_lower:true});claim('CEN-0064',[{slots:[brain],phase:'initial'}],ownerSource);
 selected.set('V119u/overlay/V115b/illithid_city',{method:'owner_exact_stock_replaces_local_case',map:{residents:ill.pool,captives:captive.pool,elderbrain:brain.pool},source:'V119u/overlay/V115b/illithid_city'});
 for(const [st,n] of Object.entries(owner.grimlock).filter(([k])=>k!=='total')){let q=create('OWNER/grimlock/'+st,n,{profile:'S0228',stage:st,source:ownerSource,reason:'Fixed owner stock, encounter groups only in adult males'});if(st==='adult_male')ownerGroup('S0228',q)}
 function mapSlot(m,q){const list=m.get(q.pool);assert(list,q.pool+' missing local pool map');const match=list.find(a=>q.start>=a.start&&q.start+q.n<=a.start+a.n);assert(match,q.pool+' bounds in selected current identity interval');return slot(match.global,q.start-match.start+match.offset,q.n)}
 function mapMany(m,ss){return ss.map(q=>mapSlot(m,q))}
 // V119v: form a union of selected *current* local intervals. Historical/alternate phases
 // never create current pools. One case per biological branch; no summing memberships.
 for(const c of V){
  if(c.id.includes('human_occupations_')&&c.id!==('V119v/human_occupations_'+(changes.human??'nested')+'_candidate'))continue;
  const current=c.memberships.filter(m=>['initial','visit','post_event'].includes(m.phase));const map=new Map();
  for(const p of c.pools){
   const ms=current.flatMap(m=>m.slots.filter(q=>q.pool===p.id).map(q=>({q,m})));if(!ms.length)continue;
   const bounds=uniq(ms.flatMap(({q})=>[q.start,q.start+q.n])).sort((a,b)=>a-b);
   // Coalesce contained role memberships into common physical extent, preserving local coordinates.
   const ext=[];for(let i=1;i<bounds.length;i++){const a=bounds[i-1],b=bounds[i];if(!ms.some(x=>x.q.start<=a&&x.q.start+x.q.n>=b))continue;if(ext.at(-1)?.end===a)ext.at(-1).end=b;else ext.push({start:a,end:b})}
   for(const e of ext){
    const applicable=ms.filter(x=>x.q.start<e.end&&x.q.start+x.q.n>e.start),ps=uniq(applicable.map(x=>x.m.profile).filter(Boolean));
    let profile=ps.includes('V6A020')?'V6A020':ps[0]??knownNull[c.id+':'+p.id]??null;
    assert(ps.length<=1||ps.every(human),'cross-profile physical pool without explicit compatible role '+c.id);
    if(c.id==='V119v/neogi_terminal_stage_and_brood'&&p.id==='associated_hulks')profile='S0466';
    if(c.id==='V119v/tako_sex_partition'&&p.id==='young')profile='S0443';
    if(c.id==='V119v/bee_colony_castes'&&p.id==='workers')profile='C0048';
    const phase=applicable[0].m.phase,unit=p.unit;
    const visit=phase==='visit',q=create(c.id+'/'+p.id+(ext.length>1?'/'+e.start:''),e.end-e.start,{profile,unit,stage:stage(p.id,profile),visit,class_:visit&&profile?'temporary_manifestation':undefined,plane:visit||profile==='S0194'?'Prime candidate':null,region:profile==='S0194'?'forest':null,source:source(c),reason:'Selected current interval union of V119v case, not sum of memberships; Tenebrous Worm larva provisionally in Prime forest per V113 explicit context, native origin/transfer held',role:applicable.some(x=>x.m.id==='associated_hulks')?'mandatory_dependent':'mandatory_catalogue'});
    const arr=map.get(p.id)??[];arr.push({start:e.start,n:q.n,global:q.pool,offset:0});map.set(p.id,arr);
   }
  }
  for(const g of c.groups){group(g.scope,g.size,mapMany(map,g.slots),source(c),{phase:g.phase,parent:g.group_parent??null,member:g.member});}
  for(const [id,ss] of Object.entries(c.claim_memberships??{})){
   try{claim(id,[{slots:mapMany(map,ss),phase:'initial'}],source(c))}catch(e){holdsLocal.push({id:'phase/'+id,claim:id,reason:'Claim refers to phased or noncurrent interval; retain case dependency rather than add current population.',source:source(c)});}
  }
  selected.set(c.id,{method:'current_interval_union',map:Object.fromEntries(map),source:source(c)});
  caseMap.set(c.id,map);
  // Keep phase relations as exact input case membership links; only mapped overlaps reuse current identity.
  for(const m of c.memberships.filter(x=>!current.includes(x))){
   const intervals=m.slots.map(q=>{const overlaps=(map.get(q.pool)??[]).filter(z=>q.start<z.start+z.n&&z.start<q.start+q.n).map(z=>{const start=Math.max(q.start,z.start),end=Math.min(q.start+q.n,z.start+z.n);return slot(z.global,start-z.start+z.offset,end-start)});return {local:q,current_identity_overlap_if_explicit:overlaps}});
   phaseRefs.push({case:c.id,id:m.id,phase:m.phase,unit:c.pools.find(p=>p.id===m.slots[0]?.pool)?.unit??null,n:m.n,intervals,source:source(c),current_additive:false});
  }
  for(const r of c.requirements??[])phaseRefs.push({case:c.id,id:r.id,phase:'historical_event_or_input',n:r.n,unit:r.unit,source:source(c),current_additive:false});
 }
 // Settlement branch compiler. Null-profile dependants get an explicit unresolved taxon
 // unless the claim/pool has an unambiguous own-population scope. No identity by name.
 function addU(key,c){
  assert(c,'missing chosen case '+key);const map=new Map();
  const refs=c.claim_refs??c.refs??[],layout=c.group_layout_ref?um.get(c.group_layout_ref):c;
  const focal=uniq(refs.map(r=>cm.get(r.claim)?.profile_id).filter(Boolean));
  const profileFor=(p,claims)=>{
   if(p.profile)return p.profile;
   if(key==='genies')return typedGenies[p.id][0];
   if(key==='sahuagin'||key==='sahuagin_lair')return /shark/.test(p.id)?null:'S0392';
   if(key==='halfling'||key==='halfogre'||(key==='whales'&&p.id==='other_whales'))return null;
   if(/captiv|guard|worg|ape|shark|moray|badger|wolverin|hyena|gar$|pike$|narwhal|swordfish|lion|other_residents|spider|wasp|associated|tree/.test(p.id))return null;
   const own=uniq(claims.filter(x=>['own_settlement','own_group','own_demographic_subset','life_stage','role_membership','egg_stock','unique_entity','social_or_site_unit'].includes(x.semantic)).map(x=>x.profile_id));
   return own.length===1?own[0]:focal.length===1&&claims.some(x=>!['associated_individuals','event_stock','physical_object_or_structure','host_conversion_capacity'].includes(x.semantic))?focal[0]:null;
  };
  for(const p of c.pools){
   if(key==='tinker'&&p.id==='rock'){
    // Existing rock gnome adult and child pools total 400. Claim maps across both
    // explicit disjoint intervals; skip legacy pool; record alias below.
    const rm=caseMap.get(chosen.rock_gnome);assert(rm,'rock gnome first');
    const list=[...rm.get('adults'),...rm.get('children')];let off=0;map.set(p.id,list.map(z=>{const a={...z,start:off};off+=z.n;return a}));assert.equal(off,p.n);
    aliases.push({from:c.id+'/rock',to:list.map(z=>z.global),reason:'CEN-0117 same rock gnome lair already allocated; no second 400-member stock'});continue;
   }
   const cs=refs.filter(r=>r.slots.some(q=>q.pool===p.id)).map(r=>cm.get(r.claim));
   let prof=profileFor(p,cs),unit=p.unit,pl=p.plane,region=null;
   if(key==='genies'){const g=typedGenies[p.id];unit=g[1];pl=g[2]}
   if(key==='sahuagin'){unit=/egg/.test(p.id)?'egg':/shark/.test(p.id)?'living_individual':'living_individual';pl='Prime candidate';region=regionConflict}
   if(key==='sahuagin_lair')region=regionConflict;
   // Explicitly separate known captive taxa without assuming that every captive is human.
   let taxon=null;if(unit==='human_captive')taxon='GROUP:HUMAN';
   if(key==='yellow_musk'&&p.id==='hosts')unit='converted_host';
   if(key==='halfling')taxon='HALFLING:community_unassigned_variant';
   if(key==='halfogre'&&p.id==='other_residents')taxon='UNRESOLVED_MIXED_HUMANOIDS';
   if(!prof&&!taxon)taxon=cs.length?'UNRESOLVED:'+uniq(cs.map(x=>x.id)).join('+'):'UNRESOLVED:'+key+'/'+p.id;
   const role=cs.some(x=>x.semantic==='associated_individuals')||/captiv|guard|mount|worg|ape|shark|moray|badger|wolverin|hyena|gar$|pike$|lion|associated/.test(p.id)?'mandatory_dependent':'mandatory_catalogue';
   const q=create(c.id+'/'+p.id,p.n,{profile:prof,taxon,unit:unit??'unresolved_entity',plane:pl,region,site:p.site,stage:stage(p.id,prof),source:source(c),reason:'Selected case pool with explicit global namespace; other branches excluded; unverified biological/site compatibility',role});
   map.set(p.id,[{start:0,n:q.n,global:q.pool,offset:0}]);
   if(legacyReuse.has(key)&&prof&&pools.get(q.pool).stock_class==='living_individual'&&!/young|child|cub|calf|egg|female|hatchling|brood/i.test(p.id))reuse.push({pool:q.pool,profile:prof,condition:'Conditional same resident cohort; ordinary encounters may be sampled within one compatible pool; disjoint groups reserved before generic supplement'});
  }
  caseMap.set(c.id,map);
  for(const g of layout?.groups??[]){
   if(groups.has(g.id)){assert.fail('selected overlapping encounter group '+c.id+' '+g.id)}
   const extra={phase:g.phase??'initial',layout_ref:c.group_layout_ref??null};
   if(g.ranks)extra.ranks=mapMany(map,g.ranks);
   if(g.members_with_ranks!==undefined)extra.members_with_ranks=g.members_with_ranks;
   group(g.scope,g.size,mapMany(map,g.slots),source(c),extra);
  }
  const byClaim=new Map();for(const r of refs){
   if(key==='tinker'&&r.claim==='CEN-0117')continue;
   const arr=byClaim.get(r.claim)??[];
   // Map intervals spanning the alias split, if ever necessary; all other pools exact.
   const mapped=mapMany(map,r.slots);const phases=uniq(r.slots.map(q=>q.phase??'initial'));
   arr.push({slots:mapped,phase:phases.join('+')});byClaim.set(r.claim,arr)
  }
  for(const [id,rr] of byClaim)claim(id,rr,source(c),{conditional:c.branch??'legacy local candidate'});
  selected.set(c.id,{method:'selected_local_case',family:key,source:source(c),map:Object.fromEntries(map),roles:(c.roles??[]).map(r=>({id:r.id,phase:r.phase,slots:mapMany(map,r.slots)})),exclusive_role_sets:c.exclusive_role_sets??[],phase_assignments:c.phase_assignments??null,layout_ref:c.group_layout_ref??null});
 }
 for(const [key,id] of Object.entries(chosen))addU(key,um.get(id));
 // Distinct current encounter-group allocation into existing compatible stock where
 // explicitly selected above, or provision a new disjoint cohort for unmatched groups.
 function freeIntervals(pool){
  const p=pools.get(pool),used=[...groups.values()].flatMap(g=>[...g.slots,...(g.ranks??[])]).filter(q=>q.pool===pool).sort((a,b)=>a.start-b.start);
  let cursor=0,out=[];for(const q of used){if(q.start>cursor)out.push(slot(pool,cursor,q.start-cursor));cursor=Math.max(cursor,q.start+q.n)}if(cursor<p.n)out.push(slot(pool,cursor,p.n-cursor));return out;
 }
 const groupUsages=new Map();
 function allocateScope(s){
  const missing=s.sizes.filter(k=>!groups.has(gid(s.id,k)));if(!missing.length)return;
  // For source-backed qualified occurrences, count physical individuals only, not adult claims.
  const p=pm.get(s.profile),profile=s.profile;let unit=s.unit==='insects_per_swarm'?'living_individual':s.unit==='pudding_bodies'?'pudding_body':s.unit==='patches'?'patch':'living_individual';
  const pending=[];
  for(const k of [...missing].sort((a,b)=>b-a)){
   let gslot=null;
   if(s.unit==='individuals'){
    for(const r of reuse.filter(r=>r.profile===profile)){
     const f=freeIntervals(r.pool).find(q=>q.n>=k);if(f){gslot=slot(f.pool,f.start,k);group(s.id,k,[gslot],{basis:r.condition,case_pool:r.pool});break}
    }
   }
   if(!gslot)pending.push(k)
  }
  if(!pending.length)return;
  let n=sum(pending);
  const taxon=s.unit==='insects_per_swarm'?s.id:species(profile,s.id),st=s.unit==='insects_per_swarm'?'swarming_form':stageByProfile[profile]??'age_or_size_unspecified';
  let c=stockClass(profile,unit);if(s.unit==='insects_per_swarm')c='swarm_insect';
  if(/summoned|manifestation/i.test(profiles.get(profile).operational_class)&&!nonliving(profile))c='temporary_manifestation';
  if(/manufactured extraplanar messenger/i.test(profiles.get(profile).operational_class))c='nonliving_entity';
  const q=create('ENCOUNTER/'+s.id,n,{profile,taxon,unit,stage:st,class_:c,scope:s.id,source:{file:p.input_part,scope:s.id},reason:'Explicit separate simultaneous cohort for unmatched Option A groups; no automatic overlap across profiles/settlements; conditional disjoint allocation, not minimum',role:'mandatory_catalogue',visit:c==='temporary_manifestation'});
  let start=0;for(const k of pending.sort((a,b)=>a-b)){group(s.id,k,[slot(q.pool,start,k)],{file:p.input_part,scope:s.id});start+=k}assert.equal(start,q.n)
 }
 for(const s of scopes.values())if(s.active)allocateScope(s);
 // Newly source-reviewed V119t foxwoman association is not a V113 census claim.
 // Distinct current associated companions at the same candidate site;
 // optional child remains a conditional branch and never an adult encounter.
 const fox=pm.get('S0304'),foxRoute=route('S0304');
 create('ASSOCIATED/S0304:companions',fox.associated[0].maximum,{taxon:'UNRESOLVED_CHARMED_HUMANOID',stage:'adult_male',plane:foxRoute.plane,region:foxRoute.region,site:foxRoute.site,source:{file:fox.input_part,ref:'S0304:companions'},reason:'Explicit source maximum of five, distinct from foxwoman and other groups; exact species and compatibility unresolved',role:'mandatory_dependent'});
 if(changes.foxDaughter!==false)create('ASSOCIATED/S0304:daughter',1,{taxon:'S0304:infected_or_adopted_child',stage:'juvenile',plane:foxRoute.plane,region:foxRoute.region,site:foxRoute.site,source:{file:fox.input_part,ref:'S0304:daughter'},reason:'Conditional daughter-present branch, not ordinary adult group; infection/identity unresolved',role:'mandatory_dependent'});

 // Retain the highest explicit size as the same current swarm / unique entity, not a second stock.
 for(const [id,scope,size] of [['CEN-0022','S0267:velvet_ant',100000],['CEN-0023','S0268:grasshopper',1000000],['CEN-0024','S0268:locust',2000000]]){
  let g=groups.get(gid(scope,size));assert(g,'maximum swarm');claim(id,[{slots:g.slots,phase:'initial'}],{basis:'same maximum swarm group, not an additional swarm'});
 }
 // Selected conditional alternative scopes: only one interpretation per source; each
 // remains explicitly qualified, never silently promotes an unresolved finite maximum.
 for(const id of changes.conditional??[]){const s=scopes.get(id);assert(s&&!s.active);allocateScope(s)}
 // Fixed grimlock-associated illithid claim is a conditional 2-individual association;
 // no second illithid city added. Site and simultaneous group travel remain held.
 // Claims not allocated by a chosen compatible case remain individually unresolved.
 const claimRows=cl.claims.map(c=>{
  const a=claimAlloc.get(c.id),source={pages:c.source_pages,evidence_ids:c.evidence_ids,source_verification:c.source_verification};
  let status='unresolved',why='No selected compatible current membership; retain source obligation';
  if(a){
   const exact=a.refs.every(r=>sum(r.slots.map(s=>s.n))===c.source_reference);
   const phased=a.refs.some(r=>/visit|emergence|alternative|post_|gathering|event/i.test(r.phase));
   if(exact){status=c.treatment==='open_lower_reference'?'partial_open_lower':phased?'conditional_phase_membership':'allocated_conditional';why=c.treatment==='open_lower_reference'?'Finite lower portion only; upper requirement unresolved':phased?'Phase-specific reference; not an additional simultaneous population':'Selected explicitly mapped membership; scope/source and physical compatibility provisional'}
   else{status='partial_or_nonindividual_reference';why='Reference is not an exact current individual-count witness; preserve original unit/number'}
  }
  return {id:c.id,profile:c.profile_id,semantic:c.semantic,scope:c.scope,unit:c.unit,source_reference:c.source_reference,treatment:c.treatment,status,reason:why,source,certificate:a??null}
 });
 const claimStatus=new Map(claimRows.map(r=>[r.id,r]));
 const scopeRows=[...scopes.values()].map(s=>{
  const missing=s.sizes.filter(k=>!groups.has(gid(s.id,k))),found=s.sizes.length-missing.length;
  return{id:s.id,profile:s.profile,unit:s.unit,active:s.active,source_status:s.status,required_groups:s.sizes.length,allocated_groups:found,unresolved_sizes:missing,status:missing.length?found?'partial':'unresolved':s.active?'allocated_conditional':'selected_conditional_branch',source_basis:s.basis,source:pm.get(s.profile).input_part}
 });
 const profileRows=T.map(p=>{
  const ss=scopeRows.filter(s=>s.profile===p.profile),unknown=t.summary.not_finite_complete.includes(p.profile)||t.summary.qualified_scope_unresolved.includes(p.profile)||(!p.scopes.length&&p.status!=='reference_only');
  return{id:p.profile,name:p.name,classification:profiles.get(p.profile).operational_class,source_status:p.status,source:p.input_part,region_candidate:hm.get(p.profile)?.historical_anchor??null,scopes:ss.map(s=>s.id),claim_ids:p.claim_refs.map(c=>c.id),status:p.status==='reference_only'?'reference_not_population':unknown?'unresolved_numeric_or_context':ss.every(s=>!s.active||s.status==='allocated_conditional')?'allocated_provisional':'unresolved',note:p.note,identity_status:collectiveClass(p.profile)?'taxon_or_aggregate_unresolved':'conditional_lineage'}
 });
 // Complete reporting of local cases and every retained V119v hold / variant / relationship.
 const caseRows=[...U,...V].map(c=>({id:c.id,source:c.input_part,status:selected.has(c.id)?'selected': 'not_selected_or_superseded',reason:selected.has(c.id)?'Explicit global pool mapping; source conditions retained':'Alternative, redundant or unverified case; no additive count',mapping:selected.get(c.id)??null}));
 const support={owner,additional_ecological_support_quantities:null,additional_support_status:'M3: no prey/livestock/resource or supporting-wildlife quantities calculated',owner_stipulated_support_pools:[...pools.values()].filter(p=>p.role.startsWith('owner_stipulated')).map(p=>p.id),mandatory_dependent_pools:[...pools.values()].filter(p=>p.role==='mandatory_dependent').map(p=>p.id),dependent_routes:dep.dependent_routes.map(r=>({profile:r.profile,mechanism:r.mechanism,source:D+'v118a_dependent_stocks.json',current_pools:[...pools.values()].filter(p=>p.profile===r.profile).map(p=>p.id),dependency_status:V.some(c=>selected.has(c.id)&&c.memberships.some(m=>m.profile===r.profile))?'local_phase_witness_selected_conditional':'unresolved_dependency',support_population:null,note:r.note})),historical_phase_requirements:phaseRefs,construct_production_reference:D+'v119v_production.json',construction:production.summary,production_selected:false,resource_credit_authorized:false};
 const pp=[...pools.values()],contexts=T.flatMap(p=>{
  const H=hm.get(p.profile),P=profiles.get(p.profile).plane?.explicit_context,rows=[];
  const members=pp.filter(q=>q.profile===p.profile);
  for(const ctx of uniq([H?.primary_candidate,...(H?.extra_contexts??[])].filter(Boolean))){
    const candidate=members.filter(q=>q.site===ctx||((ctx.startsWith('plane:'))&&q.plane===ctx.slice(6)));
    rows.push({id:p.profile+'/route/'+ctx,profile:p.profile,context:ctx,status:H?.prior_compatibility==='no_match'?'unresolved_habitat_conflict':candidate.length?'candidate_current_stock_route_not_capacity':'unresolved_context_no_current_assignment',pool_ids:candidate.map(q=>q.id),source:H?.source,habitat_compatibility:H?.prior_compatibility});
  }
  if(P){
   for(const native of P.native??[])rows.push({id:p.profile+'/native/'+native,profile:p.profile,context:native,status:members.some(q=>q.plane===native)?'candidate_current_stock_route_not_capacity':'unresolved_native_or_temporal_origin',pool_ids:members.filter(q=>q.plane===native).map(q=>q.id),source:P.basis});
   if(P.prime)rows.push({id:p.profile+'/prime_context',profile:p.profile,context:P.prime,status:members.some(q=>q.plane.startsWith('Prime Material'))?'candidate_Prime_presence_not_all_contexts_verified':'unresolved_Prime_or_visit_context',pool_ids:members.filter(q=>q.plane.startsWith('Prime Material')).map(q=>q.id),source:P.basis});
  }
  if(!rows.length)rows.push({id:p.profile+'/unrouted',profile:p.profile,status:'unresolved_region_or_plane',context:null,pool_ids:members.map(q=>q.id),source:H?.source??p.input_part});
  return rows
 });
 const scoped=T.flatMap(p=>[...p.rank_refs.map(id=>({id:p.profile+'/rank/'+id,profile:p.profile,rule:'rank',source_key:id,status:'selected_conditional_V119u_rank_case',case_ids:[...selected.keys()].filter(c=>c.startsWith('V119u/'+p.profile)||c.startsWith('V119u/elf_'))})),...p.associated_refs.map(id=>({id:p.profile+'/associated/'+id,profile:p.profile,rule:'associated',source_key:id,status:'selected_conditional_V119u_case_unresolved_context',case_ids:[...selected.keys()].filter(c=>c.includes(id))})),...p.associated.map(a=>({id:a.id,profile:p.profile,rule:'associated',range:a.range,maximum:a.maximum,condition:a.condition,status:pools.has('ASSOCIATED/'+a.id)?'conditional_allocated_distinct_associated_members':'unresolved_alternative',pool_id:pools.has('ASSOCIATED/'+a.id)?'ASSOCIATED/'+a.id:null}))]);
 const gg=[...groups.values()],totals={};
 for(const p of pp)totals[p.stock_class]=(totals[p.stock_class]??0)+p.n;
 const grouped=(keys)=>{const m=new Map();for(const p of pp){const k=JSON.stringify(keys.map(k=>p[k]));m.set(k,(m.get(k)??0)+p.n)}return [...m.entries()].map(([k,n])=>Object.fromEntries([...keys.map((key,i)=>[key,JSON.parse(k)[i]]),['n',n]]))};
 const dimensions={by_taxon:grouped(['taxon','stock_class']),by_region:grouped(['plane','region','stock_class']),by_stage:grouped(['taxon','stage','stock_class']),by_plane:grouped(['plane','stock_class']),by_role:grouped(['role','stock_class']),by_taxon_region_stage_plane:grouped(['taxon','plane','region','stage','stock_class','role'])};
 const report={name,pools:pp,groups:gg,claims:claimRows,scopes:scopeRows,profiles:profileRows,case_rows:caseRows,aliases,local_holds:holdsLocal,support,dimensions,contexts,scoped,
  summary:{pool_count:pp.length,group_count:gg.length,active_groups:gg.filter(g=>scopes.get(g.scope).active).length,active_individual_groups:gg.filter(g=>scopes.get(g.scope).active&&g.unit==='individuals').length,active_individual_group_slots:sum(gg.filter(g=>scopes.get(g.scope).active&&g.unit==='individuals').map(g=>g.size)),selected_cases:selected.size,stock_by_class:totals,ordinary_living_excluding_swarm:totals.living_individual??0,swarm_insects:totals.swarm_insect??0,current_living_including_swarm:(totals.living_individual??0)+(totals.swarm_insect??0),owner_stipulated_support_living:sum(pp.filter(x=>x.role.startsWith('owner_stipulated')).map(x=>x.n)),non_stipulated_living_including_swarm:sum(pp.filter(x=>['living_individual','swarm_insect'].includes(x.stock_class)&&!x.role.startsWith('owner_stipulated')).map(x=>x.n)),claim_status_counts:Object.fromEntries(uniq(claimRows.map(c=>c.status)).map(k=>[k,claimRows.filter(c=>c.status===k).length])),numeric_settlement_claims_with_allocation:claimRows.filter(c=>c.semantic==='own_settlement'&&c.source_reference!==null&&c.certificate).length,unresolved_profile_count:profileRows.filter(p=>p.status.startsWith('unresolved')).length,selected_conditional_scopes:[...selectedConditional],context_records:contexts.length,unresolved_context_records:contexts.filter(c=>c.status.startsWith('unresolved')).length,scoped_requirement_records:scoped.length,physical_placement_verified:0,ecological_feasibility:'not_demonstrated',complete_exact_world_total:null}};
 validate(report);return report;
}
// Independent global audit: all intervals within one scenario-wide identity namespace.
// Cross-profile role overlap is allowed ONLY with an explicit corresponding parent
// group in the same selected V119v nested occupation certificate.
function validate(r){
 const p=new Map(r.pools.map(x=>[x.id,x])),g=new Map(r.groups.map(x=>[x.id,x]));
 assert.equal(p.size,r.pools.length,'duplicate global pool');assert.equal(g.size,r.groups.length,'duplicate global group');
 for(const x of p.values())assert(pos(x.n)&&x.stock_class&&x.taxon&&x.region&&x.plane,'invalid stock row');
 function bounds(q){assert(p.has(q.pool)&&Number.isSafeInteger(q.start)&&q.start>=0&&pos(q.n)&&q.start+q.n<=p.get(q.pool).n,'global interval outside '+q.pool)}
 function disjoint(ss,label){const by=new Map();for(const q of ss){bounds(q);const l=by.get(q.pool)??[];l.push(q);by.set(q.pool,l)}for(const l of by.values()){l.sort((a,b)=>a.start-b.start);for(let i=1;i<l.length;i++)assert(!overlap(l[i-1],l[i]),label+' overlapping identity '+l[i].pool);}}
 for(const x of g.values()){
  const s=scopes.get(x.scope);assert(s&&s.profile===x.profile&&s.sizes.includes(x.size)&&x.id===gid(x.scope,x.size)&&x.unit===s.unit,'group scope mismatch');
  assert.equal(sum(x.slots.map(q=>q.n)),x.size,'group cardinality');disjoint(x.slots,x.id);
  for(const q of x.slots){const P=p.get(q.pool);assert(P.profile===x.profile||(x.parent&&P.profile==='V6A020'&&human(x.profile)),'group identity eligibility '+x.id+' '+P.profile);}
  if(x.ranks?.length){for(const q of x.ranks)bounds(q);const n=sum(x.ranks.map(q=>q.n));if(x.members_with_ranks===x.size){assert(x.ranks.every(a=>x.slots.some(b=>inside(a,b))),'nested rank membership')}else{assert.equal(x.members_with_ranks,x.size+n);disjoint([...x.slots,...x.ranks],x.id+' additive rank')}}
  if(x.parent){const parent=g.get(x.parent);assert(x.source.case==='V119v/human_occupations_nested_candidate'&&parent?.source.case===x.source.case&&parent.profile==='V6A020'&&['V6A013','V6A029'].includes(x.profile)&&!parent.parent&&x.slots.every(a=>parent.slots.some(b=>inside(a,b))),'unsupported cross-profile identity parent');}
 }
 // All simultaneous active groups and additive rank members disjoint globally.
 // Whale ordinary/gathering alternative phase allocations are checked in the
 // inherited case; the encounter groups themselves remain simultaneous.
 disjoint(r.groups.filter(x=>!x.parent).flatMap(x=>[...x.slots,...(x.members_with_ranks!==x.size?x.ranks??[]:[])]),'global simultaneous groups');
 disjoint(r.groups.filter(x=>x.parent).flatMap(x=>x.slots),'nested role groups');
 for(const s of scopes.values())if(s.active||r.summary.selected_conditional_scopes.includes(s.id))assert.deepEqual(r.groups.filter(x=>x.scope===s.id).map(x=>x.size).sort((a,b)=>a-b),[...s.sizes].sort((a,b)=>a-b),'active support '+s.id);
 for(const c of r.claims){
  assert(cm.has(c.id),'claim provenance');if(c.certificate)for(const f of c.certificate.refs){disjoint(f.slots,c.id);if(['allocated_conditional','partial_open_lower','conditional_phase_membership'].includes(c.status))assert.equal(sum(f.slots.map(q=>q.n)),c.source_reference,c.id+' claim cardinality')}
 }
 assert.equal(new Set(r.claims.map(x=>x.id)).size,271);assert.equal(new Set(r.profiles.map(x=>x.id)).size,693);assert.equal(new Set(r.case_rows.map(x=>x.id)).size,212);assert.equal(new Set(r.contexts.map(x=>x.id)).size,r.contexts.length,'unique route dispositions');assert.equal(new Set(r.scoped.map(x=>x.id)).size,r.scoped.length,'unique scoped obligations');
 // Every local mapped physical slot is within exactly one global pool, except explicit
 // source-case alias for the same rock gnome stock. Check local selected role subsets.
 for(const c of r.case_rows.filter(x=>x.mapping?.method==='selected_local_case')){
  const m=c.mapping;
  for(const arr of Object.values(m.map))for(const q of arr)bounds(slot(q.global,q.offset,q.n));
  for(const roles of m.exclusive_role_sets){const selected=roles.map(id=>m.roles.find(r=>r.id===id));assert(selected.every(Boolean));disjoint(selected.flatMap(r=>r.slots),c.id+' exclusive local roles')}
 }
 const expected={};for(const x of r.pools)expected[x.stock_class]=(expected[x.stock_class]??0)+x.n;
 assert.deepEqual(expected,r.summary.stock_by_class);
 for(const rows of Object.values(r.dimensions)){const sums={};for(const x of rows)sums[x.stock_class]=(sums[x.stock_class]??0)+x.n;assert.deepEqual(Object.fromEntries(Object.entries(sums).sort()),Object.fromEntries(Object.entries(expected).sort()),'dimension reconciliation')}
 assert.equal(r.summary.active_individual_groups,t.summary.active_finite_individual_groups);
 assert.equal(r.summary.active_individual_group_slots,t.summary.active_finite_individual_slots);
 assert.equal(r.summary.owner_stipulated_support_living,16400000);
 for(const [st,n] of [['juvenile',14400000],['adult_male',1000000],['adult_female',1000000]])assert.equal(sum(r.pools.filter(p=>p.id.startsWith('OWNER/human/')&&p.stage===st).map(x=>x.n)),n,'owner sex-stage partition '+st);
 assert.equal(sum(r.pools.filter(p=>p.stock_class==='swarm_insect').map(x=>x.n)),156550000,'explicit separate Option A swarm cohorts');
 assert.equal(sum(r.pools.filter(p=>p.stock_class==='collective_body').map(x=>x.n)),40);assert.equal(sum(r.pools.filter(p=>p.stock_class==='patch').map(x=>x.n)),3);
 assert.equal(sum(r.pools.filter(p=>p.id.startsWith('OWNER/grimlock')).map(p=>p.n)),59730);
 assert.equal(sum(r.pools.filter(p=>p.id==='OWNER/illithid/adult').map(p=>p.n)),2000);
 assert.equal(sum(r.pools.filter(p=>p.profile==='S0320').map(p=>p.n)),2000);
 assert.equal(sum(r.pools.filter(p=>p.profile==='S0228').map(p=>p.n)),59730);
 assert.equal(r.pools.filter(p=>p.id==='OWNER/illithid/elderbrain').length,1);
 assert.equal(sum(r.pools.filter(p=>production.types.some(t=>t.profile===p.profile)).map(p=>p.n)),99);
 assert.equal(r.summary.physical_placement_verified,0);
}
const baseline=compile('reference');
const scenarios=[
 {id:'githzerai_city_distinct',cases:{githzerai:overlays+'V114/githzerai_distinct'}},
 {id:'demographic_ranks_additive',cases:{elf:'V119u/elf_all_male',dwarf1:'V119u/S0121_additive_all_male',dwarf2:'V119u/S0122_additive_all_male'}},
 {id:'mold_duergar_large_encounters',cases:{mold:'V119u/mold_both_ranges_additive_roles',duergar:'V119u/duergar_both_encounters'}},
 {id:'whales_two_oceans_distinct',cases:{whales:'V119u/whales_2_distinct_contexts',thorny:'V119u/thorny_whole_packs'}},
 {id:'human_occupations_disjoint',human:'distinct'},
 {id:'illithid_captives_distinct_untyped',captivesDistinct:true},
 {id:'foxwoman_daughter_absent',foxDaughter:false},
 {id:'nixie_80_member_tribe',cases:{nixie:'V109/nixie_80_gar'}},
 {id:'sahuagin_offices_distinct',cases:{sahuagin:'V107/sahuagin_distinct_offices'}},
 {id:'tinker_colony_distinct',cases:{tinker:'V114/tinker_gnome_distinct'}},
 {id:'horse_lacedon_reading_1',conditional:['S0253:reading_1','S0170:reading_1']},
 {id:'horse_lacedon_reading_2',conditional:['S0253:reading_2','S0170:reading_2']},
 {id:'guard_and_denominator_alternatives',cases:{kobold:overlays+'V106/kobold_weasel',goblin:overlays+'V106/goblin_disjoint_worg_guards',gnoll:overlays+'V106/gnoll_surface_hyaenodons',rock_gnome:overlays+'V111/rock_gnome_giant_badgers',myconid:overlays+'V114/myconid_distinct',pech:overlays+'V112/pech_adult_denominator',grippli:overlays+'V112/grippli_distinct_roles',dwarf1_guard:'V119u/S0121_guard_wolf',dwarf2_guard:'V119u/S0122_guard_wolf'}}
];
// Alternative scenarios are complete independent recompiles. Their output deltas
// replace/remove IDs in the baseline, never append counts from an alternative.
function delta(a,b,key){const x=new Map(a.map(r=>[r[key],r])),y=new Map(b.map(r=>[r[key],r]));return{remove:[...x.keys()].filter(k=>!y.has(k)),upsert:[...y.values()].filter(r=>!x.has(r[key])||JSON.stringify(x.get(r[key]))!==JSON.stringify(r))}}
function apply(a,d,key){const m=new Map(a.map(r=>[r[key],r]));for(const x of d.remove)m.delete(x);for(const x of d.upsert)m.set(x[key],x);return [...m.values()]}
function compareSet(a,b,key){assert.deepEqual([...a].sort((x,y)=>stable(x[key],y[key])),[...b].sort((x,y)=>stable(x[key],y[key])));}
const alts=[];
for(const s of scenarios){
 const r=compile(s.id,s),patch={id:s.id,changes:s,reference:'reference',selected:false,exclusive_scenario:true,summary:r.summary};
 for(const [k,id] of [['pools','id'],['groups','id'],['claims','id'],['scopes','id'],['case_rows','id'],['contexts','id'],['scoped','id']]){patch[k]=delta(baseline[k],r[k],id);compareSet(apply(baseline[k],patch[k],id),r[k],id);}
 patch.aliases=r.aliases;patch.local_holds=r.local_holds;patch.delta_stock_by_class=Object.fromEntries(uniq([...Object.keys(baseline.summary.stock_by_class),...Object.keys(r.summary.stock_by_class)]).map(k=>[k,(r.summary.stock_by_class[k]??0)-(baseline.summary.stock_by_class[k]??0)]));alts.push(patch);
}
let negatives=0;const reject=(f)=>{assert.throws(f);negatives++};
function mutate(f){const x=structuredClone(baseline);f(x);validate(x)}
reject(()=>mutate(r=>{r.groups.push(r.groups[0])}));
reject(()=>mutate(r=>{let a=r.groups.find(g=>g.scope==='S0228:encounter'&&g.size===20),b=r.groups.find(g=>g.scope==='S0228:encounter'&&g.size===21);b.slots[0].start=a.slots[0].start}));
reject(()=>mutate(r=>{r.groups.find(g=>g.parent).parent='S0228:encounter:20'}));
reject(()=>mutate(r=>{r.pools.find(p=>p.id==='OWNER/human/adult_males_other').n++}));
reject(()=>mutate(r=>{r.groups.find(g=>g.scope==='S0320:encounter').slots[0].start=2000}));
reject(()=>mutate(r=>{r.groups.splice(r.groups.findIndex(g=>g.scope==='S0267:velvet_ant'),1)}));
reject(()=>mutate(r=>{r.claims.find(c=>c.id==='CEN-0020').certificate.refs[0].slots[0].n--}));
reject(()=>mutate(r=>{r.pools.push({...r.pools[0]})}));
reject(()=>mutate(r=>{r.dimensions.by_plane[0].n++}));
reject(()=>mutate(r=>{r.groups.find(g=>g.scope==='S0191:encounter').slots[0].pool='OWNER/illithid/adult'}));
const outputs={},parts=[];
function emit(name,data){const path=D+'v119w_'+name+'.json',content=Object.keys(data).length===1&&Array.isArray(Object.values(data)[0])?'{\n  '+JSON.stringify(Object.keys(data)[0])+': [\n'+Object.values(data)[0].map(x=>'    '+JSON.stringify(x)).join(',\n')+'\n  ]\n}\n':JSON.stringify(data,null,2)+'\n';outputs[path]=content;return{path,sha256:crypto.createHash('sha256').update(content).digest('hex')}}
function split(name,key,rows,maxBytes=100000){let start=0,batch=[],bytes=0,i=1;for(const x of rows){const len=Buffer.byteLength(JSON.stringify(x))+6;if(batch.length&&bytes+len>maxBytes){parts.push({...emit(name+'_'+i++,{[key]:batch}),[key]:batch.length});batch=[];bytes=0}batch.push(x);bytes+=len;}if(batch.length)parts.push({...emit(name+'_'+i,{[key]:batch}),[key]:batch.length})}
split('pools','pools',baseline.pools);
 // Compress group certificates by scope; stable group ID is scope + ':' + size.
 // Keep original interval and explicit role-parent fields; never a raw slot sum.
 function packGroups(rows){
 const poolDictionary=uniq(rows.flatMap(g=>[...g.slots,...(g.ranks??[])].map(q=>q.pool))),sourceDictionary=uniq(rows.map(g=>JSON.stringify(g.source))).map(JSON.parse);
 const pi=new Map(poolDictionary.map((x,i)=>[x,i])),si=new Map(sourceDictionary.map((x,i)=>[JSON.stringify(x),i]));
 const compact=ss=>ss.map(q=>[pi.get(q.pool),q.start,q.n]);
 const groups=rows.map(g=>({size:g.size,scope:g.scope,slots:compact(g.slots),source:si.get(JSON.stringify(g.source)),...(g.ranks?{ranks:compact(g.ranks)}:{}),...(g.members_with_ranks!==undefined?{members_with_ranks:g.members_with_ranks}:{}),...(g.phase?{phase:g.phase}:{}),...(g.parent?{parent:g.parent}:{}),...(g.member?{member:g.member}:{}),...(g.layout_ref?{layout_ref:g.layout_ref}:{})}));
 const recovered=groups.map(g=>({id:gid(g.scope,g.size),scope:g.scope,profile:scopes.get(g.scope).profile,size:g.size,unit:scopes.get(g.scope).unit,slots:g.slots.map(([i,start,n])=>slot(poolDictionary[i],start,n)),source:sourceDictionary[g.source],...(g.phase?{phase:g.phase}:{}),...(g.parent?{parent:g.parent}:{}),...(g.member?{member:g.member}:{}),...(g.layout_ref!==undefined?{layout_ref:g.layout_ref}:g.phase&&sourceDictionary[g.source]?.case?.startsWith('V119u/')?{layout_ref:null}:{}),...(g.ranks?{ranks:g.ranks.map(([i,start,n])=>slot(poolDictionary[i],start,n))}:{}),...(g.members_with_ranks!==undefined?{members_with_ranks:g.members_with_ranks}:{})}));
 // Compare key-insensitive exact logical data, including null optional fields.
 const canonical=g=>JSON.stringify(Object.fromEntries(Object.entries(g).filter(([k,v])=>v!==null).sort(([a],[b])=>stable(a,b))));
 assert.deepEqual(recovered.map(canonical),rows.map(canonical),'packed group round-trip');
 return {pool_dictionary:poolDictionary,source_dictionary:sourceDictionary,groups};
 }
 const compressed=baseline.scopes.map(s=>({scope:s.id,profile:s.profile,unit:s.unit,...packGroups(baseline.groups.filter(g=>g.scope===s.id))}));
 split('groups','scope_groups',compressed.filter(x=>x.groups.length),140000);
 split('claims','claims',baseline.claims);
 split('case_index','cases',baseline.case_rows);
 split('dimensions','dimensions',baseline.dimensions.by_taxon_region_stage_plane);
 split('profile_index','profiles',baseline.profiles,140000);split('scope_index','scopes',baseline.scopes,140000);
 split('context_index','contexts',baseline.contexts,140000);
 parts.push(emit('scoped_requirements',{requirements:baseline.scoped}));
 for(const [key,rows] of Object.entries(baseline.dimensions))if(key!=='by_taxon_region_stage_plane')split('subtotals_'+key,key,rows,140000);
 split('support','routes',baseline.support.dependent_routes);
 split('support_profile_index','profiles',T.map(p=>({profile:p.profile,source:p.input_part,current_pools:baseline.pools.filter(q=>q.profile===p.profile).map(q=>q.id),additional_support_quantities:null,status:'deferred_M3'})),140000);
 parts.push(emit('support_ledger',{...baseline.support,dependent_routes:'see routes partitions'}));
 // Every historical hold is retained individually with original stable ID, not converted to zero.
 split('unresolved','obligations',[
  ...holds.map(x=>({id:x.id,kind:'inherited_V119v_hold',refs:x.refs,reason:x.reason,status:'retained_unresolved',source:x.input_part})),
  ...variants.map(x=>({id:x.id,kind:'variant',reason:x.counting,refs:x.targets,status:'unresolved_identity_or_scope',source:D+'v119v_variants.json'})),
  ...cl.identity_relationships.map(x=>({id:x.id,kind:'relationship',refs:[x.subject.id,...x.targets],reason:x.counting,status:'preserved_relation_no_automatic_global_merge',source:x.source_file})),
  ...baseline.profiles.filter(x=>x.status.startsWith('unresolved')).map(x=>({id:'PROFILE/'+x.id,kind:'incomplete_profile',refs:[x.id],reason:x.note??'Unresolved extent or qualified context',status:'unresolved',source:x.source})),
  ...baseline.scopes.filter(x=>x.status!=='allocated_conditional').map(x=>({id:'SCOPE/'+x.id,kind:'conditional_or_unallocated_scope',refs:[x.profile],reason:'Alternative or unresolved context; no finite maximum inferred',status:x.status,source:x.source})),
  ...baseline.claims.filter(x=>x.status!=='allocated_conditional').map(x=>({id:'CLAIM/'+x.id,kind:'claim',refs:[x.id,x.profile],reason:x.reason,status:x.status,source:D+'v113_unified_claim_ledger.json'})),
  ...baseline.contexts.filter(c=>c.status.startsWith('unresolved')).map(c=>({id:'CONTEXT/'+c.id,kind:'geographic_or_native_context',refs:[c.profile],reason:c.context??'No current geographical route',status:c.status,source:c.source})),
  ...scopePolicy.holds.map((reason,i)=>({id:'V119o/HOLD/'+(i+1),kind:'scoped_rule_hold',reason,status:'retained_unresolved',source:'data/scoped_requirements_v119o.json'})),
  ...baseline.scoped.filter(c=>c.status.includes('unresolved')).map(c=>({id:'SCOPED/'+c.id,kind:'scoped_associated_rule',refs:[c.profile],reason:c.status,status:'retained_unresolved'})),
  ...baseline.local_holds.map((x,i)=>({...x,id:'LOCAL/'+(i+1),kind:'local_case_hold',status:'unresolved'})),
  {id:'OWNER/demographic_fraction',kind:'owner_conflict',refs:['OWNER/human'],reason:owner.enslaved_human.conflict,status:'retained_unresolved'},
  {id:'OWNER/illithid_tadpoles',kind:'unquantified_life_stage',refs:['S0320'],reason:'Owner exact adult and elder-brain stocks exclude unknown tadpole count',status:'unresolved'},
  {id:'M3/ecological_support',kind:'deferred',refs:[],reason:'Additional prey, livestock, demand and supporting wildlife quantities deferred to M3; no invented zeros.',status:'deferred'}
 ]);
 // Emit alternative patches in parts so no scenario duplicates entire reference files.
 for(const a of alts){
  const baseName='alternative_'+a.id;const stats={id:a.id,changes:a.changes,reference:a.reference,selected:false,exclusive_scenario:true,summary:a.summary,delta_stock_by_class:a.delta_stock_by_class,aliases:a.aliases,local_holds:a.local_holds,patches:[]};
  for(const k of ['pools','groups','claims','scopes','case_rows','contexts','scoped']){
   // case rows/groups may be large; split by actual serialized record extent.
   if(k==='groups'){
    const byScope=uniq(a[k].upsert.map(g=>g.scope));
    const rows=byScope.map(scope=>({scope,...packGroups(a[k].upsert.filter(g=>g.scope===scope))}));
    let batch=[],bytes=0,i=1;for(const row of rows){const b=Buffer.byteLength(JSON.stringify(row));if(batch.length&&bytes+b>140000){stats.patches.push({...emit(baseName+'_'+k+'_'+i++,{scope_groups:batch}),codec:'packed_group_upserts'});batch=[];bytes=0}batch.push(row);bytes+=b}
    if(batch.length)stats.patches.push({...emit(baseName+'_'+k+'_'+i,{scope_groups:batch}),codec:'packed_group_upserts'});
    stats.group_remove_ids=a[k].remove;continue;
   }
   const rows=[...a[k].remove.map(id=>({op:'remove',id})),...a[k].upsert.map(value=>({op:'upsert',id:value.id,value}))];let batch=[],bytes=0,i=1;
   for(const row of rows){const b=Buffer.byteLength(JSON.stringify(row));if(batch.length&&bytes+b>120000){stats.patches.push(emit(baseName+'_'+k+'_'+i++,{operations:batch}));batch=[];bytes=0}batch.push(row);bytes+=b}
   if(batch.length)stats.patches.push(emit(baseName+'_'+k+'_'+i,{operations:batch}));
  }
  parts.push(emit(baseName,stats));
 }
const manifest={version:'V119w',scope:'M2 Prompt 8 global provisional mandatory census. Exact current allocations within reference or separately replayable alternatives, not a complete finite census or accommodation proof.',source_id:t.source_id,source_sha256:t.source_sha256,source_verification:'Inherited source evidence and owner decision recovered from prior conversation; checksum only; no fresh primary image/prose adjudication.',policy:'Permanent Option A. Group IDs scope:size, one group per attainable size, disjoint globally across current groups except explicit compatible nested V119v occupational parents. Each scenario has one shared namespace; group codec scope_groups uses pool_dictionary/source_dictionary indexes and [pool_index,start,n]; group IDs scope:size; packed alternative group upserts replace by ID, remove listed group_remove_ids. Alternative patches REPLACE reference records, never sum. Species keys are provisional lineage/aggregate categories, not independent species claims. Current stock classes disjoint; historical phases and support quantities separate. Region is candidate accounting/site-route, not capacity or placement.',inputs,parts,owner,reference:baseline.summary,scenarios:alts.map(a=>({id:a.id,summary:a.summary,delta_stock_by_class:a.delta_stock_by_class})),coverage:{catalogue_profiles:693,claims:271,variants:137,relationships:220,prior_cases:212,original_active_individual_groups:t.summary.active_finite_individual_groups,original_active_individual_slots:t.summary.active_finite_individual_slots,full_exact_world_total:null,unresolved_source_obligations_remain:true,negative_fixtures:negatives},acceptance:'Every active finite group has explicit globally unique simultaneous interval or compatible role parent; each original profile, claim, variant, relationship, case and unresolved scope indexed. Numerically unresolved mandatory requirements remain open; all reported classes and dimensions reconcile; no cross-branch addition; no M3 ecological support or placement.',historical_forest_feasibility:'10/10 failed; exact V119p.1 reservation untested',physical_placement_verified:0,additional_ecological_support_quantities:null,resource_credit_authorized:0,area_credit_authorized:0};
emit('mandatory_census',manifest);
for(const [p,content] of Object.entries(outputs)){if(process.argv.includes('--write'))fs.writeFileSync(p,content);else assert.equal(fs.readFileSync(p,'utf8'),content,'artifact parity '+p)}
console.log(JSON.stringify({reference:baseline.summary,scenarios:alts.map(a=>({id:a.id,delta:a.delta_stock_by_class})),negative_fixtures:negatives,files:Object.keys(outputs).length},null,2));
