export function compile({r,f,l,legacy}){
let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};const pm=new Map(f.profiles.map(p=>[p.profile,p]));const cm=new Map(l.claims.map(c=>[c.id,c]));const nameMap={"kobold":"S0277","wild boar":"C0074","goblin":"S0202","worg":"S0479","bugbear":"S0040","hobgoblin":"S0244","carnivorous ape":"C0069","kuo-toa":"S0279","gnoll":"S0195","hyena":"C0082"};
const matches=[];function link(p,id,basis){ok(pm.has(id),"unknown profile "+id);matches.push({pool:p.id,profile:id,profile_name:pm.get(id).name,basis,habitat_partition:pm.get(id).habitat_partition,habitat_template:pm.get(id).template,identity_equivalence:false,placement:null});}
for(const p of r.pools.filter(p=>!p.profile)){let id=nameMap[p.species_label];let basis="explicit V106 species label matched to catalogue name";let x=p.case.split("/")[1],k=p.local_pool;
if(!id){basis="inherited certificate explicit pool role and source profile; candidate association only";
if(x.startsWith("migratory_"))id="S0268";
else if(x==="beholder_control_ordinary"&&k==="ordinary")id="V5001";
else if(x==="storm_guard_rocs")id="S0389";
else if(x==="storm_guard_griffons")id="S0227";
else if(x.startsWith("rock_gnome_")&&["adults","children"].includes(k))id="S0197";
else if(x==="rock_gnome_badgers"&&k==="badgers")id="C0071";
else if(x==="rock_gnome_wolverines"&&k==="wolverines")id="C0097";
else if(x.startsWith("nixie_"))id=k.startsWith("family")?"S0432":k==="gar"?"C0027":k==="pike"?"C0032":null;
else if(x==="ordinary_sahuagin_lair_distinct"&&k!=="sharks")id="S0392";
else if(x.startsWith("sahuagin_")&&!k.endsWith("_shark"))id="S0392";
else if(x==="neogi_cohort")id=({ordinary:"S0335",master:"S0336",hulks:"S0466"})[k];
else if(x==="genie_visitors")id=({djinn:"S0163",jann:"S0167",dao:"S0164",efreet:"S0165",pashas:"S0165",marids:"S0166"})[k];
else if(x.startsWith("whales_"))id=({lev:"S0473",giant:"S0472",common:"S0471"})[k];
}
if(id)link(p,id,basis);}
const matched=new Map(matches.map(x=>[x.pool,x]));ok(matched.size===matches.length,"duplicate mapping");const unresolved=r.pools.filter(p=>!p.profile&&!matched.has(p.id)).map(p=>({pool:p.id,unit:p.unit,species:p.species_label,reason:p.unit==="ordinary_tree_object"?"noncreature object":/captive|host|converted/.test(p.unit??"")?"host/captive identity unresolved":p.unit==="community_unit"?"group unit not individuals":"specific form or identity not proven"}));
const joins=[];function join(id,refs,n,kind,condition){for(const x of refs){ok(r.pools.some(p=>p.id===x)||x.startsWith("V107/captive_network_initial/")&&legacy.legacy_repair.find(c=>c.id==="captive_network_initial").slots.some(s=>s.pool===x.split("/").at(-1)),"missing join "+x)}joins.push({id,refs,n,kind,condition,selected:false,global_additive:false})}
join("derro_captives",["V114/human_partial_roles_and_hosts/derro_captives","V115b/derro_lair/captives","V107/captive_network_initial/derro_captives"],40,"conditional_equivalence","Same initial lair and human captives per CEN-0098; different source units normalized only under this branch.");
join("yellow_musk_hosts",["V114/human_partial_roles_and_hosts/converted","V115b/yellow_musk_capacity/hosts"],6,"conditional_equivalence","Same active converted host phase and same creeper site; living host source not assigned.");
join("illithid_city",["V115b/illithid_city/residents","V107/captive_network_initial/illithid"],2000,"conditional_equivalence","Same initial underground city under CEN-0020.");
join("illithid_captives",["V115b/illithid_city/captives","V107/captive_network_initial/illithid_captives"],4000,"conditional_equivalence","Same captive stock, floor not cap; host species unspecified.");
join("elderbrain",["V115b/illithid_city/elderbrain","V107/captive_network_initial/elderbrain"],1,"conditional_equivalence","Same composite at same city; not a living illithid.");
join("derro_residents",["V115b/derro_lair/ordinary","V115b/derro_lair/savants","V115b/derro_lair/students","V107/captive_network_initial/derro"],50,"partition_equivalence","42+3+5 equals prior lair stock; no separate lair implied.");
for(const j of joins){let vals=j.refs.map(id=>r.pools.find(p=>p.id===id)?.n??legacy.legacy_repair.find(c=>c.id==="captive_network_initial").slots.find(s=>s.pool===id.split("/").at(-1)).count);ok(j.kind==="partition_equivalence"?vals.slice(0,-1).reduce((a,b)=>a+b,0)===vals.at(-1)&&vals.at(-1)===j.n:vals.every(n=>n===j.n),"join quantity "+j.id)}
const routes=f.profiles.map(p=>{let added=matches.filter(x=>x.profile===p.profile).map(x=>x.pool);let candidates=[...new Set([...p.explicit_pool_candidates,...added])];let mode=p.action==="presence_only_not_numeric_census"?"presence_requirement":p.action==="no_fallback_reference_template_or_unresolved"?"template_or_unresolved":p.action==="special_fallback_unit_or_open_reference"?"special_unit_review":candidates.length?"pool_membership_review":p.action==="retain_fallback_check_equivalence_to_scoped_stock"?"seek_existing_claim_stock":"encounter_group_candidate";return {...p,explicit_pool_candidates:candidates,route_mode:mode,independent_stock_selected:null,encounter_candidate:mode==="encounter_group_candidate"?{n:p.target,unit:p.unit,site:null,identity_scope:null,global_additive:false}:null}})
ok(routes.length===693,"roster");const routeCounts={};for(const p of routes)routeCounts[p.route_mode]=(routeCounts[p.route_mode]??0)+1;
const kuo=[];for(const male of [550,582]){const femaleExact=male/5;for(const policy of ["floor","ceil"]){let round=policy==="floor"?Math.floor:Math.ceil;let female=round(femaleExact),adult=male+female,young=round(adult/4);kuo.push({male,female,young,captives:round(male/2),total:adult+young,policy,young_fraction:young/(adult+young),exact_female_ratio:female*5===male,exact_young_ratio:young*4===adult,selected:false})}}
for(const k of kuo)ok(k.total===k.male+k.female+k.young,"kuo arithmetic");
return {version:"V116b",scope:"Candidate catalogue links and conditional identity joins; no cross-case stock addition. Source inherited, no new primary checks.",summary:{prior_mapped:r.summary.pools_with_profile,new_candidate_links:matches.length,mapped_or_candidate:r.summary.pools_with_profile+matches.length,unresolved_pools:unresolved.length,profiles_with_candidates:routes.filter(p=>p.explicit_pool_candidates.length).length,conditional_joins:joins.length,route_counts:routeCounts,assertions},matches,unresolved,joins,kuo_toa_rounding_sensitivity:kuo,held_routes:r.held_routes,roster:routes,global_census:null,prime_area:null}}

import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const paths={"r":"v116a_pool_registry.json","f":"v116a_fallback_registry.json","l":"v113_unified_claim_ledger.json","legacy":"v107_site_phase_constraints.json"};console.log(JSON.stringify(compile(Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,JSON.parse(fs.readFileSync('research/reconciliation/'+p,'utf8'))]))),null,2));}
