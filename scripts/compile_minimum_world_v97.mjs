import fs from "node:fs";
const read=p=>JSON.parse(fs.readFileSync(new URL("../research/reconciliation/"+p,import.meta.url),"utf8"));
function compile(b,vs,h,sp,sp6,tri){
 const v4=vs[3],v5=vs[4],v6=vs[5],map=new Map(),audit=[],assertions=[];const ck=(n,ok)=>{if(!ok)throw Error(n);assertions.push(n)};
 const copy=x=>JSON.parse(JSON.stringify(x)), uniq=x=>[...new Set(x)], E=n=>"CEN-"+String(n).padStart(4,"0");
 const es=new Set(b.result.evidence.map(x=>x.group_id)), ps=new Set(b.result.rows.map(x=>x.profile_id));
 for(const layer of [{version:"V90",claims:b.claims},...vs]){
 for(const c of layer.claims){if(map.has(c.id))throw Error("duplicate "+c.id);map.set(c.id,{...copy(c),introduced:layer.version,patch_history:[]})}
 for(const p of layer.claim_patches||[]){const c=map.get(p.claim_id);if(!c)throw Error("missing patch target "+p.claim_id);const fields=p.replacement_fields||Object.fromEntries(["verification","note","evidence_ids"].filter(k=>k in p&&!(k==="note"&&p.add_evidence_ids)).map(k=>[k,p[k]]));for(const [k,v] of Object.entries(p.before||{}))if(JSON.stringify(c[k]??null)!==JSON.stringify(v))throw Error("patch before mismatch "+p.claim_id+" "+k);
 const prior=Object.fromEntries(Object.keys(fields).map(k=>[k,c[k]??null]));if(p.add_evidence_ids)prior.evidence_ids=copy(c.evidence_ids);Object.assign(c,copy(fields));if(p.add_evidence_ids)c.evidence_ids=uniq([...(c.evidence_ids||[]),...p.add_evidence_ids]);const entry={version:layer.version,claim_id:p.claim_id,before:prior,after:Object.fromEntries(Object.keys(prior).map(k=>[k,copy(c[k]??null)])),patch_note:p.note||null};c.patch_history.push(entry);audit.push(entry);
 }}
 // Specific semantic overrides reviewed against the scope and units, not solely the profile identity.
 const special=new Map();const tag=(ns,k)=>ns.forEach(n=>{if(special.has(E(n)))throw Error("duplicate type "+n);special.set(E(n),k)});
 tag([22,23,24,57,83,84,196,200,202,203,204,220,231,264],"temporary_or_encounter_stock");
 tag([13,71,85,87,106,123,142,155,184,224],"social_or_site_unit");
 tag([36,55,62,65,66,70,124,185,201,236,256,258,259,260,261,262,263,265,266,269],"role_or_caste_membership");
 tag([11,34,40,45,53,73,75,79,90,91,93,107,122,131,148,151,154,173,176,177,178,187,188],"life_stage_stock");
 tag([250,251,252,267,268,270,222,223,221],"capacity_structure_or_ratio");
 tag([6,7,10,33,38,39,43,44,51,52,72,77,78,96,105,108,120,121,129,130,147,160,186,253,254,255,257],"demographic_or_subgroup");
 tag([64],"composite_entity");
 tag([19],"unique_entity");
 tag([3,4,5,14,15,16,17,18,20,28,29,30,32,41,46,54,58,63,76,80,89,97,99,101,102,103,114,116,117,118,119,125,134,143,145,149,156,157,158,168,169,172,174,175,183,228,229],"settlement_or_resident_stock");
 const cls=c=>special.get(c.id)||(/^associated /.test(c.unit)||/captives|slave/.test(c.unit)?"associated_stock":/eggs|cubs|hatchlings|young|children|subadults/.test(c.unit)?"life_stage_stock":/roles/.test(c.unit)?"role_or_caste_membership":"local_group_or_presence");
 const claims=[...map.values()].map(c=>({...c,constraint_type:cls(c),numeric_interpretation:c.target===null?"unresolved_not_zero":c.kind==="finite_maximum"?"published_scoped_upper_endpoint_design_floor_candidate":c.kind==="open_ended_minimum"?"open_lower_reference":c.kind==="derived_conditional"?"conditional_arithmetic_not_unconditional":c.kind==="approximate_report"||c.kind==="soft_reference_not_maximum"||c.kind==="reported_upper"?"qualified_reference_not_hard_bound":"scoped_report_or_membership",source_check_level:/image/i.test(c.verification||"")&&!/no (fresh|new) (original )?image|not fresh image|not a fresh image|no fresh visual/i.test(c.verification||"")?"image_claimed_in_history":/fresh extracted|fresh partial/i.test(c.verification||"")?"extracted_text_claimed_in_history":"historical_or_other",sum_policy:"prohibited_pending_scope_identity_placement",executable_population_floor:false}));
 const by=new Map(claims.map(c=>[c.id,c]));
 // Relationships constrain inclusion, not additive population. No automated union of profiles.
 const rels=[];function rel(type,parents,children,note){let id="OVL-"+String(rels.length+1).padStart(3,"0");const a=parents.map(E),z=children.map(E);if([...a,...z].some(x=>!by.has(x)))throw Error(id);rels.push({id,type,parents:a,children:z,note,authority:"provisional scope constraint; not a solved population allocation"})}
 rel("nested",[27],[26,25],"Nation contains tribes and prides; do not sum levels.");
 rel("nested",[26],[25],"Thirty prides per maximal tribe scenario.");
 rel("components",[41],[38,39,40],"Three mutually exclusive demographic groups under shared community scope.");
 rel("components",[46],[43,44,45],"Goblin base composition; leadership alternatives separately modelled.");
 rel("components",[54],[51,52,53],"Hobgoblin base composition excludes additional offices.");
 rel("nested",[58],[59,60,61,62],"City may contain squads, swarms and roles; distinct separate presence not established.");
 rel("nested",[61],[60,59],"Two swarms and command roles, squads nested.");
 rel("nested",[60],[59],"Three squads plus leadership.");
 rel("components",[76],[74,75],"Hunting adults and young; other roles unresolved.");
 rel("components",[80],[77,78,79],"Male and female tako profiles share one tribe.");
 rel("nested",[89],[88],"Town contains families.");
 rel("components",[97],[96],"Ordinary derro included; savant/student addition specified in prose.");
 rel("nested",[114],[113],"Mountain-range clans contain clan members.");
 rel("alternative_scope",[168],[118],"Named Krynn city and ordinary colony distinct descriptions; literal site vs generic analogue unresolved.");
 rel("potentially_overlapping",[16],[14,15],"Orc city, fort and mining settlement; separate physical sites not decided.");
 rel("composition_conflict",[156],[157],"Nixie printed tribe 80 vs joint family endpoint 120; do not force both exact.");
 rel("composition_conflict",[12],[13,242],"Ten circles of 20 vs king inclusion and table count 200 unresolved.");
 rel("temporal_stock",[176],[177,178],"Emerging brood, survivors and premature release are not independent cohorts.");
 rel("same_host_capacity",[251],[268,250],"Six converted hosts at 12 flowers; same producer/host constraint.");
 rel("components",[255],[129,253,254],"400 ordinary plus additional fighter tiers.");
 rel("components",[257],[255,256],"582 conditional subtotal before other demographics.");
 rel("potentially_overlapping",[257],[130,131,132],"Kuo-toa ratios must use consistent full denominator, not base-only components plus full scenario.");
 rel("potentially_overlapping",[17,18],[185,266,269],"Capital and retinue include some kingdom roles; site placement unresolved.");
 rel("disjoint_reported_components",[17],[18],"Source explicitly excludes retinue from 5000 residents; only scoped total at least 6000.");
 rel("alternative_site_scope",[153,154,189],[186,187,188,190,265],"Ordinary vs prince lair counts; not automatically same site or simultaneous addition.");
 rel("potentially_overlapping",[3],[4,32],"Capital may satisfy typical city; fortress relation unresolved; separate Prime fortress CEN-0005.");
 rel("distinct_plane_context",[3],[5],"Native capital vs Prime fortress; cannot be the same simultaneous residents.");
 rel("potentially_overlapping",[23],[24],"Locust type of grasshopper; separate swarm form coverage, identity and timing unresolved.");
 rel("potentially_overlapping",[20],[64],"Elder-brain composite separate from living members; constituent deceased not added to living census.");
 rel("potentially_overlapping",[248],[246],"Giant whale attendants may overlap other whale entourage counts only if compatible.");
 rel("potentially_overlapping",[249],[246],"Other whales and common whale attendants may share actual individuals; identities unresolved.");
 rel("conditional_alternatives",[67],[68],"Kobold boars or giant weasels, alternative guard event.");
 rel("potentially_overlapping",[43],[259,260,261],"Goblin leadership count may overlap adult males; scenario explicit.");
 rel("potentially_overlapping",[51],[55,262],"Hobgoblin leadership roles and demographic denominators.");
 rel("potentially_overlapping",[10],[65,66,263],"Kobold leader and guards may overlap; no unconditional addition.");
 rel("potentially_overlapping",[168],[117],"Different gnome forms; no identity merge inferred; placement may share wider geographic area.");
 // The prior alternative_group attributes plus explicit manual guard alternative.
 const groups=new Map();for(const c of claims)if(c.alternative_group){if(!groups.has(c.alternative_group))groups.set(c.alternative_group,[]);groups.get(c.alternative_group).push(c.id)}
 groups.set("kobold_lair_guard", [E(67),E(68)]);
 const alternatives=[...groups].map(([id,members])=>({id,members,policy:"alternative at the specified event/site; coverage of both forms may occur elsewhere or at different times",global_exclusivity:false}));
 const related=new Map();for(const r of rels)for(const id of [...r.parents,...r.children]){if(!related.has(id))related.set(id,[]);related.get(id).push(r.id)}
 for(const c of claims)c.scope_relation_ids=related.get(c.id)||[];
 const planeMap=new Map(v6.plane_contexts.map(x=>[x.profile_id,x])),hab=new Map(h.clauses.map(x=>[x.habitat_id,x])),byProfile=new Map();for(const c of claims){if(!byProfile.has(c.profile_id))byProfile.set(c.profile_id,[]);byProfile.get(c.profile_id).push(c.id)}
 const corrections=new Map(v6.canonical_corrections.map(x=>[x.profile_id,x]));
 const profiles=b.result.rows.map(r=>{const p=planeMap.get(r.profile_id),q=hab.get(r.habitat_id),fix=corrections.get(r.profile_id),over=h.profile_overlays.filter(x=>x.profile_ids.includes(r.profile_id));if(!p||!q)throw Error("missing join "+r.profile_id);
 return {profile_id:r.profile_id,name:r.name,printed_page:r.printed_page,operational_class:r.operational_class,encounter_raw:fix?fix.after:r.encounter_raw,encounter_status:fix?"corrected_scoped_capacity":r.encounter_status,fallback:fix?fix.derived_fallback:r.fallback,fallback_authority:"design fallback only; not independent census",claim_ids:byProfile.get(r.profile_id)||[],shared_claim_ids:claims.filter(c=>(c.shared_profile_ids||[]).includes(r.profile_id)&&c.profile_id!==r.profile_id).map(c=>c.id),evidence_group_ids:r.linked_evidence_groups,relationship_ids:r.relationship_ids,habitat:{id:r.habitat_id,status:q.status,expression:q.expression,preference:q.preference,source_overlays:over,eligibility:"not_authorized"},plane:p,placement_status:p.explicit_context?"provisional_explicit_context":q.expression?"table_habitat_candidate_native_unresolved":"habitat_or_plane_unresolved",independent_population:null,world_area:null}});
 const spatialMap=new Map();function merge(id,version,kind,value){if(!id)return;if(!spatialMap.has(id))spatialMap.set(id,{evidence_id:id,representations:[],executable:false});spatialMap.get(id).representations.push({version,kind,value:copy(value)})}
 for(const x of sp.result.typed)merge(x.group_id||x.observation_id,"V75","typed",x);
 for(const x of sp.result.measures)merge(x.observation_id,"V75","area_measure",x);
 for(const x of sp6.result.counts)merge(x.group_id||x.observation_id,"V76","count",x);
 for(const x of sp6.result.distances)merge(x.group_id||x.observation_id,"V76","distance",x);
 for(const x of tri.result.rows)merge(x.group_id||x.observation_id,"V77","triage",x);
 for(const x of v5.spatial_constraints)merge(x.group_id,"V95","context",x);
 for(const x of v6.spatial_contexts)merge(x.group_id,"V96","context",x);
 const spatial=[...spatialMap.values()];const pairConstraints=sp.result.pairs.map(x=>({...x,scope_followup:sp6.pair_scope_checks.filter(y=>y.pair_id===x.id),executable:false}));
 // Conditional geometry only. The handbook's approximate hunting area is not a hard minimum.
 const areaModels=[
 {id:"AREA-001",label:"Aarakocra one-tribe hunting-area reference",evidence_ids:["OBS-00080"],area_sq_miles:10000,assumptions:["Treat the approximate hunting-area reference as a design scenario requiring an actual contiguous surface region."],authority:"conditional reference, not universal lower bound"},
 {id:"AREA-002",label:"Aarakocra + behir + unicorn territories, fully overlapping arithmetic relaxation",evidence_ids:["OBS-00080","OBS-00046","OBS-00836"],area_sq_miles:Math.max(10000,400,400),assumptions:["One local group of each","Treat approximate values as reference requirements","Allow complete area overlap for this arithmetic relaxation; habitat compatibility not established"],authority:"conditional optimistic area envelope, not feasible placement"},
 {id:"AREA-003",label:"Same three territories, fully disjoint arithmetic scenario",evidence_ids:["OBS-00080","OBS-00046","OBS-00836"],area_sq_miles:10000+400+400,assumptions:["One local group of each","Reference values as design areas","No overlap between the three; no proof disjointness is needed"],authority:"conditional subtotal, not feasible-world upper bound"}
 ].map(x=>({...x,area_sq_km:x.area_sq_miles*2.589988110336,spherical_surface_equivalent_radius_miles:Math.sqrt(x.area_sq_miles/(4*Math.PI)),radius_interpretation:"If this subtotal were the entire surface of a sphere; not a physically viable planetary radius or final minimum."}));
 const sphereFixture=[0.1,0.25,0.5,1].map(f=>({assumed_fraction_of_total_surface_available_to_reference_region:f,total_surface_sq_miles:10000/f,equivalent_radius_miles:Math.sqrt(10000/f/(4*Math.PI)),authority:"sensitivity scenario; no fraction selected"}));
 const otherGeometry=[
 {id:"GEO-001",subject:"City of Brass",plane:"Elemental Plane of Fire",diameter_miles:40,projected_area_sq_miles:400*Math.PI,source:"V95 site obligation",authority:"circular support projection only; excluded from Prime area"},
 {id:"GEO-002",subject:"Weed eel central cave",dimensions_feet:[30,20,20],rectangular_envelope_cubic_feet:12000,source:"OBS-00242",authority:"bounding box, not actual volume or surface area"},
 {id:"GEO-003",subject:"Brown dragon burrow",approx_depth_feet:1000,source:"OBS-00175",authority:"depth reference, not area"},
 {id:"GEO-004",subject:"Naga foraging area",conditional_side_miles:0.25,conditional_area_sq_miles:0.0625,source:"OBS-00629",authority:"wording interpretation, not verified exclusive area"},
 {id:"GEO-005",subject:"Leviathan oceans",conditional_ordinary_ocean_contexts:2,source:"OBS-00852, OBS-00853",authority:"pair mating and ordinary one-per-ocean scenario; no ocean area established"},
 {id:"GEO-006",subject:"Githzerai fortress wasteland",radius_miles:null,source:"V96 p156",authority:"qualitative, no numerical area"}
 ];
 const evidence=b.result.evidence.map(e=>({group_id:e.group_id,subject:e.subject,measure:e.measure,raw:e.raw,profile_candidates:e.profile_candidates,queue:v6.queue.find(x=>x.group_id===e.group_id),claim_ids:claims.filter(c=>c.evidence_ids.includes(e.group_id)||(c.supporting_evidence_ids||[]).includes(e.group_id)).map(c=>c.id),scope_review_not_source_verification:true}));
 const out={version:"V97",base:"V96",source_status:"Compiles frozen source-backed records; no fresh primary-source verification in V97",claims,patch_audit:audit,scope_relationships:rels,alternative_groups:alternatives,profiles,evidence,variant_obligations:v4.variant_obligations,relationship_obligations:v4.relationship_obligations,identity_records:vs[1].identity||[],composition_scenarios:v6.composition_scenarios,site_obligations:v5.site_obligations,connection_candidates:v6.connection_candidates,spatial_evidence:spatial,spatial_pairs:pairConstraints,unlinked_spatial_contexts:v6.spatial_contexts.filter(x=>!x.group_id),area_reference_scenarios:areaModels,area_fraction_sensitivity:sphereFixture,other_geometry:otherGeometry,global_census:null,prime_area:null,executable:false};
 ck("270 unique claims",claims.length===270&&by.size===270);ck("37 patches",audit.length===37);ck("all claim profile refs",claims.every(c=>ps.has(c.profile_id)));ck("all evidence refs",claims.every(c=>[...c.evidence_ids,...(c.supporting_evidence_ids||[])].every(id=>es.has(id))));ck("efreet corrected",by.get(E(228)).target===40&&by.get(E(228)).kind==="finite_maximum");ck("zombie corrected",profiles.find(x=>x.profile_id==="S0371").encounter_raw==="1 per 2 flowers"&&profiles.find(x=>x.profile_id==="S0371").fallback.target===6);ck("V92 note retained",by.get(E(21)).note.includes("4,000")&&by.get(E(21)).evidence_ids.includes("OBS-00592"));ck("link-only patches not replacing original note",by.get(E(89)).note.includes("18")&&by.get(E(89)).evidence_ids.includes("OBS-00120"));ck("all patch histories retained",claims.reduce((n,c)=>n+c.patch_history.length,0)===audit.length);ck("profiles joined",profiles.length===693&&new Set(profiles.map(x=>x.profile_id)).size===693);ck("evidence joined",evidence.length===884&&evidence.every(x=>x.queue));ck("variant/relationship parity",out.variant_obligations.length===137&&out.relationship_obligations.length===220);ck("all overlap references valid",rels.every(r=>[...r.parents,...r.children].every(id=>by.has(id))));ck("no duplicates alternative group",alternatives.every(a=>new Set(a.members).size===a.members.length&&a.members.every(x=>by.has(x))&&!a.global_exclusivity));ck("shared tako profile coverage",profiles.find(x=>x.profile_id==="S0444").shared_claim_ids.includes(E(80)));ck("spatial IDs unique",new Set(spatial.map(x=>x.evidence_id)).size===spatial.length);ck("all spatial nonexecutable",spatial.every(x=>!x.executable));ck("no hard bounds inferred",areaModels.every(x=>x.authority.startsWith("conditional")));ck("disjoint scenario arithmetic",areaModels[2].area_sq_miles===10800&&areaModels[1].area_sq_miles===10000);ck("spherical calculation",areaModels.every(x=>Math.abs(4*Math.PI*x.spherical_surface_equivalent_radius_miles**2-x.area_sq_miles)<1e-7));ck("no extraplanar area in scenarios",areaModels.every(x=>!x.evidence_ids.includes("City of Brass")));ck("no inferred totals or executable claims",out.global_census===null&&out.prime_area===null&&claims.every(c=>!c.executable_population_floor)&&profiles.every(p=>p.independent_population===null));ck("no unauthorized habitat eligibility",profiles.every(x=>x.habitat.eligibility==="not_authorized"));ck("unresolved numeric counts preserved",claims.filter(x=>x.target===null).every(x=>x.numeric_interpretation==="unresolved_not_zero"));out.assertions=assertions;return out;
}
const b=read("minimum_census_v90.json"),vs=[91,92,93,94,95,96].map(n=>read("minimum_census_v"+n+"_overlay.json"));const out=compile(b,vs,read("habitat_clauses_v72.json"),read("spatial_measures_v75.json"),read("spatial_measure_additions_v76.json"),read("spatial_triage_v77.json"));const expected=read("minimum_world_constraints_v97.json");if(JSON.stringify(out)!==JSON.stringify(expected))throw Error("committed compiler output mismatch");console.log(out.assertions);
