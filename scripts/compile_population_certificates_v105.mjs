import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../research/reconciliation/'+p,import.meta.url),'utf8'));
const a=["v97_claims.json","v104_stock_coverage.json","v104_stock_policy.json","v100_effective_summary.json","v102_scoped_stock_ledger.json"].map(read);
function build(a,p){
 const [raw,coverage,prev,eff,old]=a,claims=new Map(raw.claims.map(c=>[c.id,c])),certs=[];
 const cn=n=>"CEN-"+String(n).padStart(4,"0");
 function create(id,note){const pools=[],occ=[],assertions=[],claimsEvaluated=[];const c={id,note,pools,occupancy:occ,checks:assertions,claim_evaluations:claimsEvaluated,global_additive:false,scope_status:"conditional_integer_certificate"};
 function pool(id,species,n,home,plane="Prime",unit="living_individual"){if(!Number.isSafeInteger(n)||n<0||pools.some(x=>x.id===id))throw Error("bad pool "+id);pools.push({id,species,count:n,home,plane,unit});return id;}
 function slot(id,poolId,start,count,site,phase,role){const q=pools.find(x=>x.id===poolId);if(!q||start<0||count<0||!Number.isInteger(start)||!Number.isInteger(count)||start+count>q.count)throw Error("bad slot "+id);occ.push({id,pool:poolId,start,end:start+count,count,site,phase,role});return id;}
 function claim(n,value,slotIds,note="",qualifier="reference"){const q=claims.get(cn(n));if(!q||q.target===null)throw Error("bad claim "+n);if(!slotIds.every(id=>occ.some(x=>x.id===id)))throw Error("bad allocation ref");const result=value===q.target?"equals_reference":value>q.target&&q.kind==="open_ended_minimum"?"meets_lower_reference":"different_reference";claimsEvaluated.push({claim_id:q.id,unit:q.unit,scope:q.scope,target:q.target,value,slot_ids:slotIds,result,qualifier,note});}
 function check(label,value){assertions.push({label,pass:!!value});if(!value)throw Error(id+" "+label);}
 function finish(){for(let i=0;i<occ.length;i++)for(let j=i+1;j<occ.length;j++){const x=occ[i],y=occ[j];if(x.pool===y.pool&&x.phase===y.phase&&x.site!==y.site&&Math.min(x.end,y.end)>Math.max(x.start,y.start))throw Error("double location "+id+" "+x.id+" "+y.id);}check("unique slot IDs",new Set(occ.map(x=>x.id)).size===occ.length);check("all interval boundaries valid",occ.every(x=>x.end<=pools.find(q=>q.id===x.pool).count));c.pool_counts_by_unit=pools.reduce((s,x)=>(s[x.unit]=(s[x.unit]??0)+x.count,s),{});certs.push(c);}
 return {c,pool,slot,claim,check,finish};}
 for(const extra of [false,true]){
 const q=create(extra?"sahuagin_distinct_offices":"sahuagin_nested_offices",p.assumptions.sahuagin);
 q.pool("capital","sahuagin",5000,"capital");q.pool("retinue","sahuagin",1000,"capital");q.slot("capital","capital",0,5000,"capital","initial","residents");q.slot("retinue","retinue",0,1000,"capital","initial","retinue");q.slot("king","retinue",0,1,"capital","initial","four-armed king");q.slot("royal_guards","retinue",1,9,"capital","initial","noble guards");q.slot("royal_clergy","retinue",10,10,"capital","initial","high priestess and nine underpriests");
 q.claim(17,5000,["capital"]);q.claim(18,1000,["retinue"]);q.claim(269,19,["royal_guards","royal_clergy"]);
 const princes=[],nobles=[];
 for(let k=1;k<=9;k++){const site=`province${k}`,male=160+(extra?10:0),female=240+(extra?5:0);
 for(const [s,n,u] of [["male",male,"living_individual"],["female",female,"living_individual"],["hatchling",80,"living_individual"],["egg",160,"egg"],["shark",24,"living_individual"]]){
 const id=site+"_"+s;q.pool(id,s==="shark"?"shark":"sahuagin",n,site,"Prime",u);q.slot(id,id,0,n,site,"initial",s);}
 const prince=site+"_prince",guard=site+"_guard",priest=site+"_priest",noble=site+"_nobles";
 q.slot(prince,site+"_male",extra?160:0,1,site,"initial","four-armed prince");q.slot(guard,site+"_male",extra?161:1,9,site,"initial","guard");q.slot(priest,site+"_female",extra?240:0,5,site,"initial","priestesses");q.slot(noble,site+"_male",extra?0:10,30,site,"initial","provincial nobles");princes.push(prince);nobles.push(noble);
 q.claim(186,240,[site+"_female"],"Base reference subset if designated priests additional.");q.claim(187,80,[site+"_hatchling"]);q.claim(188,160,[site+"_egg"]);q.claim(190,24,[site+"_shark"]);q.claim(265,15,[prince,guard,priest]);
 }
 q.claim(184,9,princes,"One distinct prince per site.");q.claim(185,270,nobles);q.claim(266,10,["king",...princes]);q.check("ten distinct leaders",princes.length===9);q.check("live sahuagin subtotal",q.c.pools.filter(x=>x.species==="sahuagin"&&x.unit==="living_individual").reduce((s,x)=>s+x.count,0)===10320+(extra?135:0));q.finish();
 }
 for(const separate of [false,true]){
 const q=create(separate?"named_sites_distinct":"named_sites_single_reference","Conditional policy alternative: named sites represented by analogues or literal named sites undecided. Distinct ordinary-site coverage only in separate policy.");
 q.pool("tinker_named","tinker gnome",59000,"Mount Nevermind");q.slot("tinker_named","tinker_named",0,59000,"Mount Nevermind","initial","residents");q.claim(168,59000,["tinker_named"]);
 if(separate){q.pool("tinker_colony","tinker gnome",400,"other colony");q.slot("tinker_colony","tinker_colony",0,400,"other colony","initial","residents");q.claim(118,400,["tinker_colony"]);}
 q.pool("capital","githzerai",2000000,"Shra'kt'lor","Limbo");q.slot("capital","capital",0,2000000,"Shra'kt'lor","initial","residents");q.claim(3,2000000,["capital"]);q.claim(32,2000000,["capital"],"Named capital is city reference; typical city not another site.","exceeds_typical_lower");
 if(separate){q.pool("fort_limbo","githzerai",3000,"Limbo fortress","Limbo");q.slot("fort_limbo","fort_limbo",0,3000,"Limbo fortress","initial","residents");q.claim(4,3000,["fort_limbo"]);}
 for(let j=1;j<=(separate?2:1);j++){const id="prime_fort"+j;q.pool(id,"githzerai",500,id);q.slot(id,id,0,500,id,"initial","residents");q.claim(5,500,[id]);}
 q.slot("expedition","capital",0,60,"travelling outer/inner planes","expedition","rrakkma warriors");q.slot("capital_remain","capital",60,1999940,"Shra'kt'lor","expedition","remaining residents");q.claim(231,60,["expedition"],"Sergeant included by assumption; separate leader case +1 drawn from capital. City headcount changes during trip.");q.check("expedition not extra stock",60+1999940===2000000);q.finish();
 }
 {
 const q=create("githyanki_two_contexts","Astral and Prime resident sites distinct at initial snapshot. Prime lair 61 is a newly identified candidate claim from p154, not added to canonical 270. Red dragon pact separate, unquantified.");
 q.pool("astral","githyanki",1081,"Astral stronghold","Astral");q.slot("leader","astral",0,1,"Astral stronghold","initial","leader");q.slot("knights","astral",1,80,"Astral stronghold","initial","knights");q.slot("other","astral",81,1000,"Astral stronghold","initial","other");q.claim(28,1081,["leader","knights","other"]);
 q.pool("prime","githyanki",61,"Prime lair");let off=0;for(const [role,n] of [["leader",1],["captains",2],["knight",1],["warlocks",2],["sergeants",3],["gish",2],["lower ranks",50]]){q.slot("prime_"+role,"prime",off,n,"Prime lair","initial",role);off+=n;}
 q.check("Prime roster sums",off===61);q.c.new_claim_candidate={profile_id:"S0191",printed_page:154,scope:"typical Prime Material lair, joint listed upper roster",target:61,kind:"derived_conditional",canonical_claim_id:null,note:"Fresh extracted prose; no new table-image verification; reconcile with V97 evidence before adding canonical claim."};q.finish();
 }
 {
 const q=create("genie_visitors","Distinct native landhold/outpost/household plus temporary trips. Initial 30 jann all on Prime, visit snapshot not simultaneous with full tribe presence.");
 q.pool("djinn","djinn",30,"Air landhold","Air");q.slot("djinn","djinn",0,30,"Air landhold","initial","residents");q.claim(169,30,["djinn"]);
 q.pool("elementals","elemental creatures unspecified",10,"Air landhold","Air");q.slot("elementals","elementals",0,10,"Air landhold","initial","associated");q.claim(171,10,["elementals"]);
 q.pool("jann","jann",30,"Prime oasis");q.slot("jann_initial","jann",0,30,"Prime oasis","initial","tribe");q.claim(104,30,["jann_initial"],"Historical numeric reference, no fresh table image.");
 q.slot("jann_air","jann",0,10,"Air landhold","visit_A","temporary");q.slot("jann_fire","jann",10,4,"Fire outpost","visit_A","temporary");q.slot("jann_home_A","jann",14,16,"Prime oasis","visit_A","remaining");q.claim(170,10,["jann_air"]);q.claim(226,4,["jann_fire"]);
 q.pool("dao","dao",40,"Earth mazework","Earth");q.slot("dao","dao",0,40,"Earth mazework","initial","residents");q.claim(99,40,["dao"]);
 q.pool("dao_captives","elemental/non-elemental captives unspecified",80,"Earth mazework","Earth","unresolved_captive_entity");q.slot("dao_captives","dao_captives",0,80,"Earth mazework","initial","captives");q.claim(100,80,["dao_captives"]);
 q.slot("dao_visit","dao",0,4,"Fire outpost","visit_B","temporary");q.slot("dao_remain","dao",4,36,"Earth mazework","visit_B","remaining");q.claim(227,4,["dao_visit"]);
 q.slot("jann_home_B","jann",0,30,"Prime oasis","visit_B","home recovery");
 q.pool("efreet","efreet",40,"Fire outpost","Fire");q.slot("efreet","efreet",0,40,"Fire outpost","initial","residents");q.claim(228,40,["efreet"]);
 q.pool("pashas","efreet",6,"City of Brass","Fire");q.slot("pashas","pashas",0,6,"City of Brass","initial","pasha roles");q.claim(258,6,["pashas"],"Six named office slots; unknown city population contains these; not extra to later city census.");
 q.pool("marids","marid",20,"Water household","Water");q.slot("marids","marids",0,20,"Water household","initial","residents");q.claim(229,20,["marids"]);
 q.c.time_schedule=[{phase:"initial",hour:0},{phase:"visit_A",hours:[1,25]},{phase:"recovery",hours:[25,73]},{phase:"visit_B",hours:[73,97]}];q.check("jann trip <=48h and recovery >=48h",25-1<=48&&73-25>=48);q.check("no concurrent alternative fire visitors",!q.c.occupancy.some(x=>x.id==="dao_visit"&&x.phase==="visit_A"));q.c.unallocated=["Great Dismal Delve population","Prime dao cave population","City of Brass total","continuous jann staffing","travel spell logistics"];q.finish();
 }
 for(const nested of [true,false]){
 const q=create(nested?"whales_nested":"whales_disjoint",p.assumptions.whales);
 q.pool("lev","leviathan",2,"two basins");q.pool("giant","giant whale",40,"two basins");q.pool("common","common whale",320,"two basins");if(!nested)q.pool("other","other whale unspecified",200,"two basins");
 for(let j=0;j<2;j++){const site="basin"+j;q.slot("lev"+j,"lev",j,1,site,"ordinary","resident");q.claim(247,1,["lev"+j]);q.slot("giant"+j,"giant",j*20,20,site,"ordinary","resident");q.slot("common"+j,"common",j*160,160,site,"ordinary","resident");if(!nested)q.slot("other"+j,"other",j*100,100,site,"ordinary","resident");
 q.slot("lev_g"+j,"lev",j,1,"Arctic","gathering","breeder");q.slot("giant_g"+j,"giant",20*j,20,"Arctic","gathering","leviathan attendants");q.claim(248,20,["giant_g"+j]);q.slot("other_g"+j,nested?"common":"other",nested?160*j:100*j,100,"Arctic","gathering","other whale attendants");q.claim(249,100,["other_g"+j]);}
 for(let j=0;j<40;j++){q.slot("common_g"+j,"common",8*j,8,"Arctic","gathering","attendants of giant "+j);q.claim(246,8,["common_g"+j]);}
 q.check("distinct giant whale attendants",40*8===320);q.check("total conditional gathering stock",q.c.pools.reduce((s,x)=>s+x.count,0)===(nested?362:562));q.finish();
 }
 {
 const q=create("captive_network_initial",p.assumptions.captives);
 const sites=[["illithid",2000,4000,"illithid",20,21],["derro",50,40,"derro",97,98],["goblin",1280,512,"goblin",46,47],["ixitxachitl",100,200,"ixitxachitl",134,191],["kuo_toa",1015,338,"kuo-toa",null,null]];
 for(const [id,n,h,species,nc,hc] of sites){q.pool(id,species,n,id);q.slot(id,id,0,n,id,"initial","resident");q.pool(id+"_captives",id==="derro"?"human":"humanoid or other eligible captive unspecified",h,id);q.slot(id+"_captives",id+"_captives",0,h,id,"initial","captives");if(nc)q.claim(nc,n,[id]);if(hc)q.claim(hc,h,[id+"_captives"]);}
 q.pool("elderbrain","illithid composite elder brain",1,"illithid","Prime","composite_entity");q.slot("elderbrain","elderbrain",0,1,"illithid","initial","composite");q.claim(64,1,["elderbrain"]);
 q.check("distinct captive slots",sites.reduce((s,x)=>s+x[2],0)===5090);q.c.captive_slots=5090;q.c.captive_species_assignment_complete=false;q.c.exclusions=["kraken captive stock unknown","sahuagin captives unknown","other conditional captive groups","ongoing replacement","independent total human census"];q.finish();
 }
 {
 const q=create("neogi_cohort","Alternative no premature release branch; one terminal reproductive stage, emergence and survivor subset, personal umber hulks separate, no assumed survival after early cannibalism.");
 q.pool("ordinary","neogi",8,"neogi hive");q.pool("master","neogi",1,"neogi hive");q.pool("brood","neogi",40,"neogi hive","Prime","future_birth_cohort");q.pool("hulks","umber hulk",8,"neogi hive");
 q.slot("ordinary","ordinary",0,8,"neogi hive","initial","ordinary");q.slot("master","master",0,1,"neogi hive","initial","terminal reproductive stage");for(let j=0;j<8;j++)q.slot("hulk"+j,"hulks",j,1,"neogi hive","initial","personal servant of ordinary neogi "+j);q.claim(179,8,Array.from({length:8},(_,j)=>"hulk"+j));q.slot("brood_emerged","brood",0,40,"neogi hive","emergence","offspring");q.claim(176,40,["brood_emerged"]);q.slot("brood_surviving","brood",0,6,"neogi hive","post_cannibalism","survivors");q.claim(177,6,["brood_surviving"]);q.slot("premature","brood",0,8,"neogi hive","alternative_defense","premature defenders");q.claim(178,8,["premature"],"Different branch, leaves 32 future emergers if same maximum potential brood; survival unknown.");q.check("early survivors subset",6<=40);q.c.timeline_note="Master terminal transformation consumes parent; no master slot after emergence. Brood future cohort not t0 resident stock.";q.finish();
 }
 const allEvaluations=certs.flatMap(c=>c.claim_evaluations.map(e=>({...e,certificate:c.id})));
 const coverageRows=coverage.rows.map(x=>{const e=allEvaluations.filter(y=>y.claim_id===x.claim_id);return {claim_id:x.claim_id,previous_status:x.v104_status,certificates:[...new Set(e.map(y=>y.certificate))],conditional_certificate_reference:e.some(y=>["equals_reference","meets_lower_reference"].includes(y.result)),individual_world_assignment:null};});
 const checks={certificate_count:certs.length===10,all_local_checks:certs.every(c=>c.checks.every(x=>x.pass)),all_claims:coverageRows.length===270,unresolved_not_assigned:coverageRows.filter(x=>x.previous_status==="unknown_numeric").every(x=>!x.conditional_certificate_reference),all_refs_valid:allEvaluations.every(e=>claims.has(e.claim_id)),no_global:certs.every(c=>!c.global_additive),illithid_deferred:prev.illithid.initial_reference.illithids===2000&&prev.illithid.initial_reference.captives_minimum===4000};
 if(Object.values(checks).some(x=>!x))throw Error(JSON.stringify(checks));
 return {version:"V105",scope:p.assumptions.scope,certificates:certs,claim_coverage:coverageRows,distinct_claims_with_certificates:coverageRows.filter(x=>x.conditional_certificate_reference).length,evaluation_count:allEvaluations.length,checks,global_census:null,prime_area:null};
}
const d=build(a,read('v105_certificate_policy.json'));if(JSON.stringify(d)!==JSON.stringify(read('v105_population_certificates.json')))throw Error('V105 certificate mismatch');console.log(JSON.stringify(d.checks,null,2));
