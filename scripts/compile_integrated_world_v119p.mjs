import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const paths={
  "g": "research/reconciliation/v119g_ecological_audit.json",
  "i": "research/reconciliation/v119i_predator_audit.json",
  "j": "research/reconciliation/v119j_forest_food_web.json",
  "k": "research/reconciliation/v119k_species_forest.json",
  "l": "research/reconciliation/v119l_marine_spatial.json",
  "m": "research/reconciliation/v119m_spatial_forest.json",
  "n": "research/reconciliation/v119n_marine_animals.json",
  "o": "research/reconciliation/v119o_scope_integration.json",
  "s": "data/scoped_requirements_v119o.json",
  "f": "research/reconciliation/v119b_reference_food_detail.json",
  "e": "research/reconciliation/v119f_encounter_groups.json",
  "c": "research/reconciliation/v119e_claim_placements.json"
};
function compile({g,i,j,k,l,m,n,o,s,f,e,c}){
 const sum=a=>a.reduce((x,y)=>x+y,0), close=(a,b)=>Math.abs(a-b)<1e-7*Math.max(1,Math.abs(b)), mi=2.589988110336;let assertions=0;const ok=(v,msg)=>{if(!v)throw Error(msg);assertions++};
 const G=g.scenarios.find(x=>x.name==="reference"),I=i.area_scenarios.reference_with_rat_sprite,J=j.world_scenarios.find(x=>x.name==="reference"),K=k.world_scenarios.species_reference,L=l.world_scenarios.find(x=>x.name==="marine_reference"),O=o.area_bridge;
 const old=[G.area_sq_mi,i.area_scenarios.prior_interactive.area_sq_mi,I.area_sq_mi,J.area_sq_mi,K.area_sq_mi,L.total_sq_mi,O.corrected_conditional_area_sq_mi];
 const bridge=[
 {id:"V119g",type:"historical_base",delta:old[0]},
 {id:"V119h",type:"inherited_stipulated_region",delta:old[1]-old[0],note:"Carry forward recorded regional reservation unchanged; no new demographic, dietary or support calculation."},
 {id:"V119i:rat",type:"replace",delta:i.rat.giant_area_sq_mi+i.rat.normal_area_sq_mi-i.rat.prior_giant_area_sq_mi},
 {id:"V119i:sprite",type:"replace",delta:i.sprite.new_area_sq_mi-i.sprite.prior_full_area_sq_mi},
 {id:"V119j:forest",type:"replace",delta:J.forest_area_sq_mi-i.gibberling.areas_sq_mi["40"]},
 {id:"V119j:warm_forest",type:"replace",delta:J.warm_forest_area_sq_mi-i.mold_man.areas_at_40_sq_mi.prior},
 {id:"V119k:species_forest",type:"replace",delta:k.forest.area_sq_mi-J.forest_area_sq_mi},
 {id:"V119l:marine",type:"replace",delta:L.marine_sq_mi-K.marine_sq_mi},
 {id:"V119o:sea_lion_land",type:"replace",delta:O.sea_lion_land_delta_sq_mi},
 {id:"V119o:sea_lion_marine",type:"replace",delta:O.sea_lion_marine_delta_sq_mi},
 {id:"V119o:wolf",type:"add",delta:O.wolf_delta_sq_mi}];
 let cumulative=0;for(const r of bridge){cumulative+=r.delta;r.cumulative_sq_mi=cumulative}ok(close(bridge[1].cumulative_sq_mi,old[1]),"h");ok(close(bridge[3].cumulative_sq_mi,old[2]),"i");ok(close(bridge[5].cumulative_sq_mi,old[3]),"j");ok(close(bridge[6].cumulative_sq_mi,old[4]),"k");ok(close(bridge[7].cumulative_sq_mi,old[5]),"l");ok(close(cumulative,old[6]),"o");ok(close(O.land_sq_mi+O.marine_sq_mi+O.freshwater_sq_mi,old[6]),"surface");
 const E=s.rank_obligations.elf,D=s.rank_obligations.dwarf;const oldE=e.find(x=>x.profile==="S0141"),elfClaim=c.filter(x=>x.profile==="S0141"&&x.disposition==="separate_reservation"),elfFood=f.find(x=>x.id==="CEN-0174");
 ok(oldE.credited===200&&elfClaim.length===1&&elfClaim[0].n===200&&elfFood.n===200,"elf existing credit");
 ok(E.pre_overlap_members===E.ordinary_slots+E.explicit_additive_roles,"elf leaders distinct");
 const dwarfFood=G.details.filter(x=>D.profiles.includes(x.id));ok(dwarfFood.length===2&&dwarfFood.every(x=>x.n===79420),"dwarf price bases");
 function priced(name,adults,children,perAdultArea,childFactor=1){return{name,adult_increment:adults,child_increment:children,child_equivalent:childFactor,area_per_adult_sq_mi:perAdultArea,increment_area_sq_mi:(adults+children*childFactor)*perAdultArea}}
 const ef=elfFood.area_sq_mi/elfFood.n;
 const rankOnly=[priced("Elf explicitly additive encounter leaders",E.explicit_additive_roles,0,ef)];
 const balanced=[priced("Elf leaders, camp specialists and children",E.explicit_additive_roles+19,61,ef),...dwarfFood.map(x=>priced(x.name+" maximum home extra roles and children",20,70,x.newArea/x.n))];
 const additive=[priced("Elf additional leaders, camp specialists, female dependents and children",E.explicit_additive_roles+19+244,122,ef),...dwarfFood.map(x=>priced(x.name+" additive rank and all-male maximum home dependents",D.rank_roles_each+20+219,110,x.newArea/x.n))];
 const rankCases=[{id:"historical",entries:[],note:"Retain unresolved extra membership costs as holds; comparator only."},{id:"explicit_elf_ranks",entries:rankOnly,note:"Prior 200-member elf claim consumed by ordinary encounter credit; no separate priced leader claim in inspected ledger. Price all 1959 distinct explicit roles; other holds retained."},{id:"balanced_maximum_camps",entries:balanced,note:"Hypothetical home/camp adult sex mix, not source maximum or global sex assignment: elf adults 244=122+122, children61; each dwarf home 420=280+140, children70. Dwarf encounter ranks assigned within ordinary slots, additional home roles distinct. All children charged full adult-equivalent conservatively; no verified local compatibility."},{id:"additive_all_male_maximum_camps",entries:additive,note:"All encounter ranks distinct for dwarf sensitivity; all ordinary and leader adults male in one maximum home/camp only, add associated female/young. No multiplication of households across groups."}].map(x=>({...x,area_delta:sum(x.entries.map(y=>y.increment_area_sq_mi))}));
 const owl=k.source_audits.owlbear.seasonal_area_sq_mi-k.source_audits.owlbear.oldArea,thorn=k.source_audits.thornies.extra_area_inherited_proxy_sq_mi;
 const modelAxes={forest:[{id:"regional_reference",area:k.forest.area_sq_mi,spatial_test:"not_tested_for_this_exact_reservation"},...m.world_scenarios.map(x=>({id:x.name,area:x.forest_sq_mi,spatial_test:"failed",normal_fed_fraction:x.normal_fed_fraction,worst_group_quarter:x.worst_group_quarter}))],mold:[{id:"prior_mass",area:J.warm_forest_area_sq_mi},{id:"geometric_mass",area:j.world_scenarios.find(x=>x.name==="reference_geometric_mold").warm_forest_area_sq_mi}],marine:n.scenarios.map(x=>({id:x.name,area:x.marineSqMi,notes:"V119n candidate; sea lion land correction already in V119o; no second land subtraction"})),rank:rankCases,owlbear:[{id:"prior_proxy",delta:0},{id:"seasonal_candidate",delta:owl}],thorny:[{id:"subgroups_candidate",delta:0},{id:"whole_pack_candidate",delta:thorn}]};
 const otherLand=O.land_sq_mi-k.forest.area_sq_mi-J.warm_forest_area_sq_mi;ok(otherLand>0,"residual land");
 const make=(name,F,M,N,R,W,T)=>{const land=otherLand+F.area+M.area+R.area_delta+W.delta+T.delta,marine=N.area,fresh=O.freshwater_sq_mi,total=land+marine+fresh;ok(close(total,land+marine+fresh)&&land>0&&marine>0,"area "+name);return{name,choices:{forest:F.id,mold:M.id,marine:N.id,rank:R.id,owlbear:W.id,thorny:T.id},land_sq_mi:land,marine_sq_mi:marine,freshwater_sq_mi:fresh,area_sq_mi:total,radius_mi:Math.sqrt(total/(4*Math.PI)),change_pct:100*(total/old[6]-1),forest_test:F.spatial_test,feasibility:"not_demonstrated"}};
 const a=modelAxes;const selected=(key,id)=>a[key].find(x=>x.id===id);const ref=[a.forest[0],a.mold[0],a.marine[0],a.rank[0],a.owlbear[0],a.thorny[0]];
 const scenarios=[make("reproduced_V119o",...ref),make("explicit_elf_ranks",ref[0],ref[1],ref[2],a.rank[1],ref[4],ref[5]),make("balanced_camps_with_owlbear_and_whole_packs",ref[0],ref[1],ref[2],a.rank[2],a.owlbear[1],a.thorny[1]),make("additive_ranks_all_male_camps",ref[0],ref[1],ref[2],a.rank[3],a.owlbear[1],a.thorny[1]),make("geometric_mold_balanced_camps",ref[0],a.mold[1],ref[2],a.rank[2],a.owlbear[1],a.thorny[1]),make("seal_split_balanced_camps",ref[0],ref[1],selected("marine","seal_stock_split"),a.rank[2],a.owlbear[1],a.thorny[1]),make("giant_150ft_balanced_camps",ref[0],ref[1],selected("marine","giant_150_ft_split"),a.rank[2],a.owlbear[1],a.thorny[1]),make("combined_shock_seal_giant_150ft",selected("forest","large_shock"),ref[1],selected("marine","giant_150_ft_split"),a.rank[2],a.owlbear[1],a.thorny[1])];
 ok(close(scenarios[0].area_sq_mi,old[6]),"reference reproduction");ok(close(scenarios[1].area_sq_mi-old[6],rankCases[1].area_delta),"rank once");ok(close(scenarios[5].marine_sq_mi,n.scenarios.find(x=>x.name==="seal_stock_split").marineSqMi),"marine replacement");ok(close(scenarios[4].area_sq_mi-scenarios[2].area_sq_mi,a.mold[1].area-a.mold[0].area),"mold once");
 const memberships={elf:{existing_claim:elfClaim[0].id,ordinary_credit:200,ordinary_slots:E.ordinary_slots,explicit_leader_slots:E.explicit_additive_roles,ordinary_and_leader_total:E.pre_overlap_members,balanced_maximum_camp:{ordinary:200,encounter_leaders:25,camp_leaders:19,men:122,women:122,children:61,total:305,new_beyond_encounter:80},all_male_maximum_camp:E.maximum_camp},dwarf:{ordinary_slots_each:79420,rank_roles_each:D.rank_roles_each,balanced_home:{ordinary:400,rank_roles_within_ordinary:18,additional_home_roles:20,men:280,women:140,children:70,total:490,new_beyond_encounter:90},all_male_maximum_home:D.maximum_home},whale:{giant_planning_slots:23,existing_common_attendant_claim:8,ordinary_common_slots:36,leviathan_other_attendant_slots:100,per_giant_max_attendant_sensitivity:23*8,extra_if_no_reuse_and_all_max:23*8-8,note:"No price/credit: per-giant versus per-context maximum and gathering overlap unresolved; all prior whale budgets retained."},thorny:s.associated_obligations.thorny};
 ok(memberships.elf.balanced_maximum_camp.total===244+61&&memberships.dwarf.balanced_home.total===420+70,"camp composition");
 return{version:"V119p",scope:"Reproducible integration of existing V119g–o overlays and incremental nonhuman rank/settlement sensitivities. No new human demographic/support calculation. Historical raw data and compilers unchanged. No physical placements or census. All axes conditional, not feasible bounds.",bridge,modelAxes,other_land_sq_mi:otherLand,memberships,scenarios,assertions_passed:assertions,validation:{connector_execution:true,standalone_node_execution:false,python_validator_execution:false,physical_placement_verified:0,global_census:null},holds:["Forest spatial tests all failed and reproduction unknown; no result here fixes this.","Marine prey life-history and geography remain conditional; no new whale overlap credit.","Rank area uses inherited adult proxies; child full adult-equivalent deliberately conservative. No food sharing credits.","Separate rank and camp role requirements from unknown global demographics.","Legacy reserve within residual land not repartitioned; geography and plane obligations not automatically validated.","Source-backed elf rank addition has no dedicated existing priced claim; conditional credits preserved elsewhere."]};
}
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const output=compile(Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,read(p)])));
assert.deepEqual(output,read('research/reconciliation/v119p_integrated_world.json'));
console.log(JSON.stringify({assertions:output.assertions_passed,scenarios:output.scenarios},null,2));
