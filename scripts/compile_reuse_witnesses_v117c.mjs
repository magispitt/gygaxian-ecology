export function compile({r,b,a,v111,v112,v109,l}){
let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};const cm=new Map(l.claims.map(c=>[c.id,c]));const src={"V111":v111.certificates,"V112":v112.group_certificates,"V109":v109.population_certificates};
const policy={
S0001:{pools:["tribe"],condition:"Ten eligible tribe members may form encounter at same mountain site or hunting range; ages and travel not proven."},
S0002:{hold:"Brood contains one parent and three offspring; encounter eligibility of offspring not established."},
S25A001:{pools:["ordinary"],condition:"Ordinary members only; encounter at lair or compatible excursion."},
S0091:{pools:["dolphins"],condition:"Use existing school-overlap branch; no addition to aquatic elf associated school."},
S0131:{pools:["male","female"],condition:"Adult members only; retain inclusive and adult denominator scenarios independently."},
S0177:{pools:["clan"],condition:"At least one encounter-eligible clan member; no extra shaman assumed."},
S0178:{pools:["adults"],condition:"Eight of ten mature residents, subject to sex/combat eligibility and same lair or excursion."},
S0181:{pools:["adults"],condition:"Eight mature residents in normal lair branch; no large-band requirement discharged."},
S0182:{pools:["male","female"],condition:"Eight adult males and four adult females; encounter eligibility of females explicitly assumed, not demonstrated."},
S0198:{hold:"Reported city existence and patrol/mining-party membership not demonstrated; cannot establish same encounter site or actual stock."},
S0240:{hold:"Native-plane pack cannot automatically discharge Prime encounter requirement; movement or native encounter scope unresolved."},
S0242:{hold:"Herd includes unspecified young; eight encounter-eligible individuals not established."},
S0283:{pools:["greater"],phase:"co_residence",condition:"Two greater lammasu from co-residence interval, not an additional monthly gathering stock."},
S0360:{pools:["residents"],condition:"Nest residents assumed eligible; eggs excluded."},
S0464:{pools:["giant_trolls"],condition:"Giant troll residents only; ordinary troll servants excluded."},
S0465:{pools:["trolls"],condition:"Ice troll residents only; captive stock excluded."}
};
const claims=[];for(const x of r.claim_checks.filter(x=>x.any_conditional_subset)){let pol=policy[x.profile];ok(!!pol,"policy");let witnesses=[];for(const c of x.candidates.filter(c=>c.conditional_subset_candidate)){let claim=cm.get(c.claim);ok(claim?.profile_id===x.profile,"profile claim");for(const key of c.certificates){let [ver,id]=key.split("/");let z=src[ver].find(z=>z.id===id);ok(!!z,"certificate");let refSlots,poolSizes;if(ver==="V111"){refSlots=z.evaluations.find(e=>e.claim_id===c.claim).slots.map(s=>[s.pool,s.start,s.end-s.start]);poolSizes=Object.fromEntries(z.pools.map(p=>[p.id,p.n]));}else if(ver==="V112"){refSlots=z.refs.filter(s=>s[0]===Number(c.claim.slice(4))).map(s=>s.slice(1));poolSizes=z.pools;}else{refSlots=z.refs.find(e=>e.claim_id===c.claim).slots;poolSizes=Object.fromEntries(z.pools.map(p=>[p.id,p.n]));}let total=0;for(const [pool,start,n] of refSlots){ok(Number.isInteger(start)&&Number.isInteger(n)&&start>=0&&n>0&&start+n<=poolSizes[pool],"reference bounds");total+=n;}ok(total===c.value,"reference total");if(pol.hold){witnesses.push({certificate:key,claim:c.claim,reference:total,disposition:"held",reason:pol.hold,slots:[]});continue;}let remain=x.target,slots=[];for(const [pool,start,n] of refSlots.filter(s=>pol.pools.includes(s[0]))){let take=Math.min(remain,n);if(take>0)slots.push({pool,start,n:take});remain-=take;}ok(remain===0,"eligible numeric capacity "+x.profile);witnesses.push({certificate:key,claim:c.claim,reference:total,disposition:"conditional_subset",slots,phase:pol.phase??"same_reference_site_or_compatible_excursion",site:z.site??null,condition:pol.condition,selected:null,global_additive:false});}}
claims.push({profile:x.profile,target:x.target,witnesses,disposition:pol.hold?"held":"conditional_subset"});}
const mp={
C0005:{hold:"Feeding aggregation only, not proven resident group; separate encounter phase needed."},
S0057:{condition:"Four eligible cave lair residents assumed at encounter phase."},
C0033:{condition:"Same aquatic school and encounter phase; not independent fish population."},
S0197:{condition:"Twelve eligible rock gnome residents assumed at same lair or excursion."},
S0199:{hold:"Named settlement versus ordinary colony and expedition membership unresolved; do not choose automatically."},
S0200:{condition:"Four eligible forest village residents assumed."},
S0287:{condition:"Twenty clan members assumed encounter-eligible; age structure unresolved."},
S0311:{prefix:"squad",condition:"One eight-member squad, not other city residents. Alternative squad choices are not simultaneous requirements."},
S0326:{condition:"Twenty wetland lair residents assumed encounter-eligible."},
S0447:{condition:"Unique known individual satisfies one-individual encounter; no extra stock."},
S0470:{hold:"Pride has mixed demographic stock; 16 eligible members and excursion context not established."}
};
const members=[];for(const x of r.membership_checks.filter(x=>x.any_conditional_subset&&!b.records.find(y=>y.profile===x.profile)?.verified_prior_slot_witnesses.length)){let pol=mp[x.profile];ok(!!pol,"membership policy");let witnesses=[];for(const c of x.candidates.filter(y=>y.conditional_subset_candidate)){let parts=c.pool.split("/"),local=parts.at(-1),z=a.allocation_cases.find(z=>z.id===parts[1]);let p=z?.pools.find(p=>p.id===local);ok(!!p&&p.profile===x.profile&&p.n>=x.target,"member pool");if(pol.hold||pol.prefix&&!local.startsWith(pol.prefix))continue;witnesses.push({case:c.case,pool:c.pool,start:0,n:x.target,site:p.site,plane:p.plane,phase:"same_stock_encounter_reference",condition:pol.condition,selected:null,global_additive:false});}
ok(pol.hold||witnesses.length>0,"member witness");members.push({profile:x.profile,target:x.target,disposition:pol.hold?"held":"conditional_subset",reason:pol.hold??null,witnesses});}
ok(claims.length===16&&members.length===11,"coverage");let all=[...claims,...members];return {version:"V117c",scope:"Conditional encounter reuse witnesses with explicit eligible intervals. Inherited source evidence only. No physical site or phase verified, no automatic stock merge; alternative witnesses not additive.",summary:{routes_reviewed:all.length,conditional_routes:all.filter(x=>x.disposition==="conditional_subset").length,held_routes:all.filter(x=>x.disposition==="held").length,claim_conditional_routes:claims.filter(x=>x.disposition==="conditional_subset").length,membership_conditional_routes:members.filter(x=>x.disposition==="conditional_subset").length,conditional_witnesses:all.flatMap(x=>x.witnesses).filter(x=>x.disposition!=="held").length,assertions},claims,members,global_census:null,prime_area:null}}

import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const paths={"r":"v117a_reuse_checks.json","b":"v117b_reuse_witnesses.json","a":"v114_joint_allocations.json","v111":"v111_population_context_certificates.json","v112":"v112_remaining_claim_reconciliation.json","v109":"v109_compact_integration.json","l":"v113_unified_claim_ledger.json"};console.log(JSON.stringify(compile(Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,JSON.parse(fs.readFileSync('research/reconciliation/'+p,'utf8'))]))),null,2));}
