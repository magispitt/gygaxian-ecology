import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../research/reconciliation/'+p,import.meta.url),'utf8'));
const a=["v101_physical_context_graph.json","v102_scoped_stock_ledger.json","v102_source_policy.json","v97_profiles_1.json","v97_profiles_2.json","v97_profiles_3.json","v97_profiles_4.json"].map(read);
function build(a){
 const [old,ledger,policy]=a,profiles=a.slice(3).flatMap(x=>x.profiles),pids=new Set(profiles.map(x=>x.profile_id));
 const areas=[...old.geometry.boxes.map(b=>({...b,design:"inherited reservation"})),
 {id:"DESERT",medium:"land",box:[-110,0,0,100],design:"illustrative arid rain-shadow region; jann qualitative large range may exceed this"},
 {id:"SEA2",medium:"marine",box:[-110,100,-10,140],design:"second basin context; no demonstrated ocean capacity"},
 {id:"STRAIT",medium:"marine",box:[-10,130,0,140],design:"chosen connecting navigable channel; depth and passage capacity assumed"},
 {id:"ARCTIC_SEA",medium:"marine",box:[0,140,100,180],design:"cold gathering region; not a climate simulation"},
 {id:"ARCTIC_LAND",medium:"land",box:[0,180,100,200],design:"polar land strip; caves and cold habitat candidates"},
 {id:"TROPICAL",medium:"land",box:[0,-50,100,0],design:"warm land reservation; actual latitude/planet climate untested"}];
 const area=b=>(b[2]-b[0])*(b[3]-b[1]),overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1])),inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[2]<=b[2]&&a[3]<=b[3];
 const edgeLength=(a,b)=>{if(a[2]===b[0]||b[2]===a[0])return Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));if(a[3]===b[1]||b[3]===a[1])return Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]));return 0};
 const edges=areas.flatMap((a,i)=>areas.slice(i+1).map(b=>({from:a.id,to:b.id,shared_edge_miles:edgeLength(a.box,b.box),same_medium:a.medium===b.medium})).filter(e=>e.shared_edge_miles>0));
 const region=id=>areas.find(x=>x.id===id);
 const boxes=old.geometry.placements.filter(x=>!["MERROW","BROWN"].includes(x.id)).map(x=>({...x,scope:"inherited V101 candidate"}));
 const sites=[
 {id:"BROWN",profile:"S0107",region:"DESERT",point:[-35,50],depth_ft:1000,stock:null,note:"approximate source depth; chamber volume unresolved"},
 {id:"BLUE",profile:"S0095",region:"DESERT",point:[-10,70],stock:null,note:"separate candidate lair from brown dragon; actual territories unknown"},
 {id:"JANN_OASIS_A",profile:"S0167",region:"DESERT",point:[-55,10],stock:null,note:"same mobile tribe may visit both oases; not independent counts"},
 {id:"JANN_OASIS_B",profile:"S0167",region:"DESERT",point:[-55,90],stock:null,note:"same tribe; 80-mile route, not proof sufficient range"},
 {id:"GITH_FORT_A",profile:"S0192",region:"DESERT",point:[-90,20],stock:500,exclusion_radius_mi:10,note:"chosen radius only; source many miles, not quantified"},
 {id:"GITH_FORT_B",profile:"S0192",region:"DESERT",point:[-90,80],stock:500,exclusion_radius_mi:10,note:"two sites conditional plural coverage; not exact source count"},
 {id:"TINKER_NAMED",profile:"S0199",region:"LAND",point:[90,10],depth_ft:null,stock:59000,note:"literal named-site vs generic analogue undecided; point not capacity"},
 {id:"TINKER_OTHER",profile:"S0199",region:"LAND",point:[90,30],depth_ft:null,stock:400,note:"separate illustrative colony; not hard upper"},
 {id:"DEEPSPAWN_A",profile:"V7A001",region:"LAND",point:[65,45],depth_ft:1000,level:"U1",stock:1,note:"chosen level and lair; second site conditional"},
 {id:"DEEPSPAWN_B",profile:"V7A001",region:"LAND",point:[70,45],depth_ft:3000,level:"U2",stock:1,note:"different levels can permit nearer lairs; exact separation not guaranteed"},
 {id:"STORM_CLOUD",profile:"V7A005",region:"LAND",point:[85,90],altitude_ft:5000,platform_box:[84,89,86,91],stock:null,alternative:"storm_castle",note:"solid magical support and altitude assumed; not extra planetary surface"},
 {id:"STORM_MOUNTAIN",profile:"V7A005",region:"LAND",point:[90,90],stock:null,alternative:"storm_castle",note:"alternative mountain castle; site not simultaneously mandatory"},
 {id:"STORM_WATER",profile:"V7A005",region:"SEA2",point:[-60,120],depth_ft:100,stock:null,alternative:"storm_castle",note:"underwater alternative, depth assumed"},
 {id:"LEVIATHAN_A",profile:"S0473",region:"SEA",point:[50,120],stock:1,note:"ordinary basin residence, not additive with gathering"},
 {id:"LEVIATHAN_B",profile:"S0473",region:"SEA2",point:[-60,120],stock:1,note:"ordinary basin residence, not additive with gathering"},
 {id:"LEVIATHAN_GATHER",profile:"S0473",region:"ARCTIC_SEA",point:[50,160],stock:2,note:"same two whales seasonally gather; no third/fourth stock; attendants unresolved spatial capacity"},
 {id:"WHITE_DRAGON",profile:"V32A001",region:"ARCTIC_LAND",point:[50,190],stock:null,note:"cold candidate; family size/lair geometry unresolved"},
 {id:"MERROW_LAIR",profile:"S0342",region:"LAKE",point:[105,15],depth_ft:100,stock:64,note:"mixed range centered at shoreline [100,15], lair point offset 5 mi; 100 ft is chosen within source reference"},
 {id:"NIXIE_LAIR",profile:"S0432",region:"LAKE",point:[120,15],stock:80,note:"5-mile circular reference envelope; chosen center, compatibility untested"},
 ];
 // Remove prior nixie box because its center was changed. Add shoreline-crossing merrow envelope without treating it as exclusive occupied area.
 const placementBoxes=boxes.filter(x=>x.id!=="NIXIE");
 const mixedRange={profile:"S0342",center:[100,15],radius_mi:15,bounding_box:[85,0,115,30],regions:["LAND","LAKE"],idealized_land_half_sq_mi:Math.PI*15**2/2,idealized_water_half_sq_mi:Math.PI*15**2/2,authority:"chosen circular envelope bisected by straight shoreline; not density, exclusive habitat or source required area"};
 const oceanRoute=["SEA2","STRAIT","SEA","ARCTIC_SEA"];
 const seaPassage={regions:oceanRoute,chosen_channel_min_depth_ft:200,chosen_channel_width_mi:10,source_whale_length_ft:[500,1000],qualification:"Connectivity/topology only. Depth, clearance, food, turning and actual ocean ecology not proved."};
 const underground={levels:[{id:"U1",depth_ft:1000},{id:"U2",depth_ft:3000}],connections:[{from:"LAND",to:"U1",type:"assumed access shaft"},{from:"U1",to:"U2",type:"assumed tunnel"}],depths_not_source_required:true,volume_cu_mi:null};
 const namedExtraplanar=[{site:"Shra'kt'lor",plane:"Limbo",reference_population:2000000},{site:"Native githzerai fortress",plane:"Limbo",reference_population:3000},{site:"Great Dismal Delve",plane:"Elemental Plane of Earth",reference_population:null},{site:"City of Brass",plane:"Elemental Plane of Fire",reference_population:null,reported_support_diameter_mi:40}];
 const footprint=areas.reduce((n,x)=>n+area(x.box),0),mediumArea={};for(const x of areas)mediumArea[x.medium]=(mediumArea[x.medium]??0)+area(x.box);
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const fort=sites.filter(x=>x.exclusion_radius_mi),nonfort=sites.filter(x=>x.region==="DESERT"&&!x.exclusion_radius_mi);
 const reserveSensitivity=[5,10,15,20,30].map(r=>({radius_mi:r,two_disjoint_circles_sq_mi:2*Math.PI*r*r,centers_distance_mi:dist(fort[0].point,fort[1].point),fits_current_rectangles:fort.every(f=>inside([f.point[0]-r,f.point[1]-r,f.point[0]+r,f.point[1]+r],region(f.region).box))&&dist(fort[0].point,fort[1].point)>=2*r,source_radius:null}));
 const jannSensitivity=[100,200,300].map(r=>({assumed_radius_mi:r,circular_envelope_sq_mi:Math.PI*r*r,source_minimum:false,not_additive_to_world:true}));
 // Periodic living-prey reserve. A reserve is accessible living prey equivalent, not carcasses.
 function seasonal(supply,demand,retention,cap){
  function simulate(x){let stock=x,min=x,trajectory=[];for(let q=0;q<supply.length;q++){let after=stock+supply[q]-demand[q];min=Math.min(min,after);stock=Math.min(cap,after*retention);trajectory.push({after_demand:after,closing:stock});}return {min,closing:stock,trajectory};}
  if(simulate(cap).min < -1e-8)return {status:"infeasible_with_capacity",opening:null};
  let lo=0,hi=cap;for(let i=0;i<90;i++){let m=(lo+hi)/2;if(simulate(m).min>=0)hi=m;else lo=m;}
  const x=hi,t=simulate(x);if(t.closing+1e-7<x)return {status:"no_repeatable_cycle",opening:null,minimum_one_year_opening:x,closing:t.closing};
  return {status:"conditional_repeatable",opening:x,closing:t.closing,trajectory:t.trajectory};
 }
 const supplies=[200,800,850,650],resourceCases=[];
 for(const competition of [0,100,310,400])for(const retention of [1,0.95,0.9])for(const cap of [300,500,1000]){
  const dem=Array(4).fill((2190+competition)/4);resourceCases.push({competition_per_year:competition,retention_per_quarter:retention,reserve_capacity:cap,annual_net:2500-2190-competition,...seasonal(supplies,dem,retention,cap)});
 }
 const illithid=[0.1,0.25,0.4,0.49,0.5,0.6].map(s=>({assumed_tadpole_survival:s,lifetime_births:2,expected_adult_replacements:2*s,closed_replacement_met:2*s>=1,compatible_with_most_die:s<0.5,expected_adults_next_generation_from_2000:2000*2*s,minimum_external_adult_replacements_per_generation_at_2000:Math.max(0,2000-2000*2*s)}));
 const checks={region_unique:new Set(areas.map(x=>x.id)).size===areas.length,nonoverlap:areas.every((x,i)=>areas.slice(i+1).every(y=>overlap(x.box,y.box)===0)),area:footprint===41100,area_by_medium:Object.values(mediumArea).reduce((n,x)=>n+x,0)===footprint,all_sites_in_region:sites.every(s=>inside([...s.point,...s.point],region(s.region).box)),all_boxes_in_region:placementBoxes.filter(s=>s.box).every(s=>inside(s.box,region(s.region).box)),all_profiles:[...sites,...placementBoxes].every(x=>pids.has(x.profile)),ocean_path:oceanRoute.slice(1).every((x,i)=>edges.some(e=>[e.from,e.to].includes(x)&&[e.from,e.to].includes(oceanRoute[i])&&e.same_medium&&e.shared_edge_miles>0)),fort_circles_disjoint:dist(fort[0].point,fort[1].point)>=20,fort_within_desert:reserveSensitivity.find(r=>r.radius_mi===10).fits_current_rectangles,other_desert_sites_clear:nonfort.every(s=>fort.every(f=>dist(s.point,f.point)>f.exclusion_radius_mi)),merrow_bisected:region("LAND").box[2]===mixedRange.center[0]&&region("LAKE").box[0]===mixedRange.center[0],storm_alternatives:sites.filter(s=>s.alternative==="storm_castle").length===3,leviathan_seasonal_nonadditive:sites.filter(s=>s.id.startsWith("LEVIATHAN_")&&s.id!=="LEVIATHAN_GATHER").reduce((n,s)=>n+s.stock,0)===sites.find(s=>s.id==="LEVIATHAN_GATHER").stock,source_null_radius:reserveSensitivity.every(s=>s.source_radius===null),winter_capacity_reject:resourceCases.find(s=>s.competition_per_year===0&&s.retention_per_quarter===1&&s.reserve_capacity===300).status==="infeasible_with_capacity",winter_reserve:Math.abs(resourceCases.find(s=>s.competition_per_year===0&&s.retention_per_quarter===1&&s.reserve_capacity===500).opening-347.5)<1e-6,annual_deficit_reject:resourceCases.filter(s=>s.competition_per_year===400).every(s=>s.status!=="conditional_repeatable"),illithid_conflict:illithid.filter(s=>s.compatible_with_most_die).every(s=>!s.closed_replacement_met),no_global:ledger.global_census===null&&old.prime_area===null};
 if(Object.values(checks).some(x=>!x))throw Error(JSON.stringify(checks));
 return {version:"V102",scope:"Conditional geometric reservation and scoped resource sensitivity, not feasible world or global bound. No complete habitat compatibility, physical climate, actual bathymetry or demographic persistence proof.",regions:areas,edges,footprint_sq_mi:footprint,medium_area_sq_mi:mediumArea,sites,placement_boxes:placementBoxes,mixed_range:mixedRange,ocean_route:seaPassage,underground,named_extraplanar:namedExtraplanar,fort_radius_sensitivity:reserveSensitivity,jann_extent_sensitivity:jannSensitivity,resources:{source_wyvern_adults:6,annual_demand:2190,supply:supplies,assumptions:"Four equal accounting periods; accessible net renewable prey production chosen, not published. Competitor demand uniform and from same compatible prey pool, retention applied to nonconsumed live reserve each quarter, capacity cap, no carrion assumption. Conditional repeatable means one-year closing stock >= opening under identical annual cycle.",cases:resourceCases,illithid_replacement:{assumptions:"Closed lineage, maximum two lifetime offspring/adult, survival to reproductive adult assumed equal to tadpole survival (optimistic; further mortality can only lower replacement). Most tadpoles die implies survival <0.5. Generation arithmetic, not time projection or strict proof of extinction for every finite stochastic realization.",cases:illithid}},checks,global_census:null,prime_area:null};
}
const d=build(a);if(JSON.stringify(d)!==JSON.stringify(read('v102_region_resource_scenarios.json')))throw Error('V102 scenario mismatch');console.log(JSON.stringify(d.checks,null,2));
