// M1 Prompt 4: regional 3D/planar representation, not physical capacity proof.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {build as replayV108} from './compile_geography_v108.mjs';

const REC='research/reconciliation/',root=p=>new URL('../'+p,import.meta.url);
const paths={atlas:REC+'v119q_regional_atlas.json',geo:REC+'v119r_geographic_constraints.json',
  habitat:REC+'habitat_clauses_v72.json',gaps:REC+'v101_habitat_gap_review.json',context:REC+'v101_physical_context_graph.json',
  sites:REC+'v97_context.json',spatial:REC+'v97_spatial.json',scope:REC+'v99_spatial_resource_constraints.json',
  assignment:REC+'v105_context_assignment.json',integrated:REC+'v105_integrated_subsets.json',integratedPolicy:REC+'v105_integrated_policy.json',
  phase:REC+'v107_site_phase_constraints.json',cert:REC+'v106_population_certificates.json',effective:REC+'v100_effective_summary.json',
  geography:REC+'v108_geography_policy.json',witness:REC+'v108_geography_witnesses.json',compact:REC+'v109_compact_integration.json',
  compactPolicy:REC+'v109_compact_integration_policy.json',scoped:'data/scoped_requirements_v119o.json'};
const raw=Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,readFileSync(root(p))]));
const I=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,JSON.parse(v)]));
const prov=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,{path:paths[k],sha256:createHash('sha256').update(v).digest('hex')}]));
const sum=x=>x.reduce((a,b)=>a+b,0),near=(a,b)=>Math.abs(a-b)<=1e-6;
const area=b=>(b[2]-b[0])*(b[3]-b[1]),dims=b=>[b[2]-b[0],b[3]-b[1]];
const U='unmeasured; no capacity proven',ref=(k,id)=>paths[k]+'#'+id;
function build(i){
 const {atlas,geo,habitat,gaps,context,sites,spatial,scope,assignment,integrated,integratedPolicy,phase,cert,effective,geography,witness,compact,compactPolicy,scoped}=i;
 let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++;};
 ck(atlas.version==='V119q'&&geo.version==='V119r'&&atlas.objective.option_a_permanent&&geo.objective.option_a_permanent&&scoped.version==='V119o','permanent Option A');
 ck(near(atlas.reference.area_sq_mi,geo.reference.area_sq_mi)&&geo.validation.physical_placement_verified===0&&geo.validation.global_census===null,'unchanged reference');
 const F=new Map(geo.faces.map(f=>[f.id,f])),A=new Map(geo.historical_anchors.map(a=>[a.id,a]));
 ck(F.size===46&&A.size===65&&atlas.historical_anchors.every(a=>A.has(a.id)),'stable faces and anchors');
 const ledger={surface:{faces:[],anchors:[],feature_candidates:[]},subsurface:{chambers:[]},aquatic:{water_columns:[],habitats:[]},aerial:{habitats:[]},planar:{environments:[],sites:[]}};
 const N=new Map(),links=[];
 function node(list,v){ck(!N.has(v.id),'unique node '+v.id);const n={...v,physical_capacity_verified:false,occupied_capacity:null};N.set(n.id,n);list.push(n);return n.id;}
 const faceId=f=>(f.medium==='land'?'surface:':'aquatic:')+'face:'+f.id;
 function edge(id,from,to,kind,source,missing){ck(N.has(from)&&N.has(to),'edge endpoints '+id);links.push({id,from,to,kind,source,missing,physical_connection_verified:false,capacity:null,distance:null});}
 for(const f of geo.faces){
   const common={id:faceId(f),face_id:f.id,region:f.region,climate:f.climate,horizontal_box_mi:f.box,surface_area_sq_mi:f.area_sq_mi,source:ref('geo','faces:'+f.id),surface_area_accounted_once:true};
   ck(near(area(f.box),f.area_sq_mi),'face area '+f.id);
   if(f.medium==='land')node(ledger.surface.faces,{...common,terrain:f.terrain,relief:f.elevation,elevation_m:null,usable_floor_area_sq_mi:null});
   else node(ledger.aquatic.water_columns,{...common,medium:f.medium,water_surface_elevation_ft:null,depth_ft:null,water_volume_ft3:null,bottom_relief:null,depth_layers:['surface/shore','shallow','deep','very_deep'],depth_layer_boundaries_ft:null,status:'candidate column; depth labels describe possible constraints, not actual bathymetry'});
 }
 const reserve=geo.unlocated_reserve;
 node(ledger.aquatic.water_columns,{id:'aquatic:reserve:'+reserve.id,face_id:null,region:'marine_unassigned_reserve',medium:'marine',surface_area_sq_mi:reserve.area_sq_mi,horizontal_box_mi:null,depth_ft:null,water_volume_ft3:null,surface_area_accounted_once:true,source:ref('geo','unlocated_reserve'),status:'unassigned; no depth, climate, adjacency or access assigned'});
 ck(near(sum(ledger.surface.faces.map(f=>f.surface_area_sq_mi)),atlas.reference.land_sq_mi),'surface land ledger');
 ck(near(sum(ledger.aquatic.water_columns.filter(f=>f.medium==='marine').map(f=>f.surface_area_sq_mi)),atlas.reference.marine_sq_mi),'marine surface ledger');
 ck(near(sum(ledger.aquatic.water_columns.filter(f=>f.medium==='freshwater').map(f=>f.surface_area_sq_mi)),atlas.reference.freshwater_sq_mi),'freshwater surface ledger');
 ck(near(sum([...ledger.surface.faces,...ledger.aquatic.water_columns].map(f=>f.surface_area_sq_mi)),atlas.reference.area_sq_mi),'surface counted exactly once');
 const primary=new Map(),cavityByAnchor=new Map(),waterByAnchor=new Map();
 const fields={floor_area_ft2:null,clear_height_ft:null,roof_depth_ft:null,usable_cavity_volume_ft3:null,rock_strength:null,entrance_count:null};
 function cavity(a,kind,extra={}){
   const f=F.get(a.host_face),id=node(ledger.subsurface.chambers,{id:'subsurface:'+a.id,anchor_id:a.id,host:faceId(f),horizontal_projection_mi:a.point_mi,kind,
     depth_datum:f.medium==='land'?'relative to local ground':'relative to seabed or lake bed; unknown bed depth',
     ...fields,source:ref('geo','historical_anchors:'+a.id),status:U,...extra});
   cavityByAnchor.set(a.id,id);edge('access:'+id,faceId(f),id,f.medium==='land'?'surface-to-cavity':'water/bed-to-cavity',ref('context','edges:vertical/flooded access'),['entrance location and depth','clearance, gradient and passage','air/water exchange and accessibility']);return id;
 }
 function waterSite(a,idKind='water_or_shore'){
   const f=F.get(a.host_face),s=a.secondary_face?F.get(a.secondary_face):null,waters=[f,s].filter(q=>q&&q.medium!=='land');
   const cavern=a.layer==='surface'?null:(cavityByAnchor.get(a.id)??null);
   const media=[...new Set(waters.map(w=>w.medium))];
   const depth=a.unknown_literals.filter(x=>['condition:deep','condition:shallow','condition:very_deep'].includes(x)).map(x=>x.split(':')[1]);
   const id=node(ledger.aquatic.habitats,{id:'aquatic:anchor:'+a.id,anchor_id:a.id,host_columns:waters.map(faceId),cavity_ref:cavern,horizontal_projection_mi:a.point_mi,kind:idKind,
     required_depth_labels:depth,depth_ft:null,water_volume_ft3:null,salinity:media.length===1?(media[0]==='marine'?'marine candidate; salinity unmeasured':'freshwater candidate; salinity unmeasured'):'unresolved or mixed',separate_water_volume_additive:false,
     source:ref('geo','historical_anchors:'+a.id),status:U});
   waterByAnchor.set(a.id,id);
   for(const w of waters)edge('water:'+id+':'+w.id,faceId(w),id,'candidate water/shore host',ref('geo','historical_anchors:'+a.id),['depth, salinity, substrate, tidal/flow conditions','usable water volume']);
   if(cavern)edge('coupled:'+id,cavern,id,'same physical cavity / aquatic component; not additive',ref('context','edges:aquatic caves'),['water/air fraction, connectivity, salinity and occupied volume']);
   return id;
 }
 for(const a of geo.historical_anchors){
   const f=F.get(a.host_face);ck(!!f&&a.point_mi.every(Number.isFinite)&&a.point_mi[0]>=f.box[0]-1e-8&&a.point_mi[0]<=f.box[2]+1e-8&&a.point_mi[1]>=f.box[1]-1e-8&&a.point_mi[1]<=f.box[3]+1e-8,'anchor contained '+a.id);
   const base={anchor_id:a.id,host:faceId(f),horizontal_projection_mi:a.point_mi,source:ref('geo','historical_anchors:'+a.id),template_compatibility:a.compatibility,unknown_literals:a.unknown_literals};
   let id;
   if(a.layer==='surface'){
     id=node(ledger.surface.anchors,{id:'surface:anchor:'+a.id,...base,feature_tags:a.design_features,relief:f.elevation,elevation_m:null,site_footprint_sq_mi:null,status:U});
     edge('host:'+id,faceId(f),id,'horizontal surface candidate',base.source,['actual site footprint, relief and accessibility']);
     if(a.design_features.some(t=>['cave','underground'].includes(t)))cavity(a,'associated cave feature; extent not inferred');
     if(a.secondary_face&&F.get(a.secondary_face).medium!=='land')waterSite(a,'associated shore/lake feature');
   }else if(a.layer==='subsurface'){
     const wet=a.design_features.some(t=>['aquatic','pool','sea_bed'].includes(t));
     id=cavity(a,wet?'wet cavity or bed-associated cavern; liquid fraction unknown':a.design_features.includes('city')?'subterranean settlement/chamber complex':'cave, crypt, burrow or chamber');
     if(wet)waterSite(a,'subsurface aquatic component');
   }else if(a.layer==='water_or_shore'){
     if(a.design_features.includes('cave'))cavity(a,'water-associated cave; depth below bed unknown');
     id=waterSite(a,'water or shore habitat');
     if(a.secondary_face&&F.get(a.secondary_face).medium==='land')edge('shore:'+id,faceId(F.get(a.secondary_face)),id,'shore connection',base.source,['actual tidal or bank access']);
   }else if(a.layer==='air'){
     id=node(ledger.aerial.habitats,{id:'aerial:'+a.id,...base,kind:'cloud island / possible magical support',support_type:'unresolved magical or other support; not inferred physical rock',elevation_ft:null,vertical_extent_ft:null,support_area_sq_mi:null,airspace_volume_ft3:null,status:U});
     edge('access:'+id,faceId(f),id,'flight or magical access',ref('context','edges:land/aerial'),['altitude, flight path, landing and support']);
   }else throw Error('unhandled layer '+a.layer);
   primary.set(a.id,id);ck(N.has(id),'anchor representation '+a.id);
 }
 ck(primary.size===65&&ledger.surface.anchors.length===29&&geo.historical_anchors.filter(a=>a.layer==='subsurface').every(a=>cavityByAnchor.has(a.id))&&geo.historical_anchors.filter(a=>a.layer==='water_or_shore').every(a=>waterByAnchor.has(a.id)),'anchor layer coverage');
 // Explicit additional feature candidates, not new land or water charges.
 const extraFeature=(name,host,feature,source)=>node(ledger.surface.feature_candidates,{id:'surface:feature:'+name,host:primary.get(host),kind:feature,site_footprint_sq_mi:null,elevation_ft:null,source,status:'unmeasured design candidate on inherited host; no new area'});
 const tableland=extraFeature('arid_tableland','dry_temperate_hills','arid tableland/plateau',ref('habitat','HAB-0085'));
 const hot=extraFeature('extreme_heat','volcanic_region','extreme heat/fire context; temperature and scale not assigned',ref('phase','separate_context_profiles:V6A034/V6A035'));
 edge('tableland-host',primary.get('dry_temperate_hills'),tableland,'provisional relief feature',ref('habitat','HAB-0085'),['extent, elevation, slope and aridity']);
 edge('extreme-heat-host',primary.get('volcanic_region'),hot,'candidate thermal feature',ref('phase','separate_context_profiles:V6A034/V6A035'),['heat source, temperature scale, extent and persistence']);
 const coldFresh=node(ledger.aquatic.habitats,{id:'aquatic:feature:cold_freshwater',kind:'cold freshwater candidate; no cold freshwater face in V119r',host_columns:[],candidate_host:primary.get('subarctic_plain'),horizontal_projection_mi:null,surface_area_sq_mi:null,depth_ft:null,water_volume_ft3:null,salinity:'freshwater candidate',source:ref('gaps','context_candidates:cold_freshwater'),status:'unallocated; requires explicit transfer within surface ledger or revised area, not new acreage here'});
 edge('cold_freshwater:host',primary.get('subarctic_plain'),coldFresh,'potential catchment only',ref('gaps','cold_freshwater'),['cold freshwater surface budget and hydrology']);
 const unspecifiedWater=node(ledger.aquatic.habitats,{id:'aquatic:feature:unspecified',kind:'water medium unspecified / underwater structure',host_columns:ledger.aquatic.water_columns.filter(c=>c.face_id).map(c=>c.id),surface_area_sq_mi:null,depth_ft:null,water_volume_ft3:null,salinity:'unresolved; alternatives not simultaneous assignments',source:ref('context','nodes:water_unspecified'),status:U});
 const airspace=node(ledger.aerial.habitats,{id:'aerial:flight_space',kind:'airspace above represented Prime surface faces; no altitude bound',host_faces:geo.faces.map(faceId),elevation_ft:null,vertical_extent_ft:null,airspace_volume_ft3:null,support_area_sq_mi:null,source:ref('context','nodes:aerial'),status:U});
 const mountainAir=node(ledger.aerial.habitats,{id:'aerial:mountain_access',kind:'flight/nesting and access to cloud-covered mountain castles; distinct from magical floating islands',host:primary.get('temperate_mountains'),elevation_ft:null,vertical_extent_ft:null,airspace_volume_ft3:null,support_area_sq_mi:null,source:ref('geography','source_review:S0172'),status:U});
 edge('mountain-flight',primary.get('temperate_mountains'),mountainAir,'flight and mountain landing',ref('context','edges:land/aerial'),['elevation, safe approach, landing capacity']);
 edge('cloud-flight',mountainAir,primary.get('cloud_island'),'conditional air connection; no floating support proved',ref('context','edges:aerial/settlement'),['flight range, altitude, cloud support']);
 // Additional source geometries retain their published qualifier and their own
 // local domain. No dimensional extrapolation to all encounter groups.
 const sourceGeometry=spatial.other_geometry;
 const G=id=>sourceGeometry.find(x=>x.id===id);
 ck(G('GEO-002').rectangular_envelope_cubic_feet===12000&&G('GEO-003').approx_depth_feet===1000,'source geometry provenance');
 const brown=node(ledger.subsurface.chambers,{id:'subsurface:source:brown_dragon_burrow',anchor_id:'desert',host:primary.get('desert'),kind:'desert burrow and vast chambers',...fields,depth_datum:'below sand; approximate reference only',source_geometry:G('GEO-003'),source:ref('scope','spatial_reviews:OBS-00175'),status:'approximate source depth, actual chamber size and access unknown'});
 edge('brown:access',primary.get('desert'),brown,'burrow access',ref('spatial','GEO-003'),['shaft, substrate and chamber cross-section']);
 const weed=node(ledger.subsurface.chambers,{id:'subsurface:source:weed_eel_chamber',anchor_id:'temperate_freshwater_deep',host:primary.get('temperate_freshwater_deep'),kind:'one central weed eel chamber, water-associated cave candidate',...fields,source_geometry:G('GEO-002'),source:ref('spatial','GEO-002'),status:'rectangular source envelope only; accessible cavity volume, count and salinity unknown'});
 const weedWater=node(ledger.aquatic.habitats,{id:'aquatic:source:weed_eel_chamber',kind:'aquatic component of same source chamber',host_columns:[faceId(F.get(A.get('temperate_freshwater_deep').host_face))],cavity_ref:weed,separate_water_volume_additive:false,depth_ft:null,water_volume_ft3:null,source:ref('assignment','siteBindings:C0026'),status:U});
 edge('weed:water',weed,weedWater,'same chamber, not additive',ref('spatial','GEO-002'),['water fraction, depth, salinity and connection to water body']);
 edge('weed:host',primary.get('temperate_freshwater_deep'),weed,'candidate cave access',ref('assignment','siteBindings:C0026'),['host medium, entrance and depth']);
 // Nonplanetary contexts: preserve every V119q ID and add source-backed
 // connection endpoints absent from the earlier register. No added population.
 const P=new Map(),planeNode=(id,name,kind,source)=>{const n=node(ledger.planar.environments,{id,name,kind,source,area_sq_mi:null,volume_ft3:null,coordinates:null,connection_verified:false,planetary_surface_additive:false,status:U});P.set(name,n);return n;};
 const prime=planeNode('context:Prime Material','Prime Material','endpoint to represented planetary surface and its vertical layers',ref('context','planes'));
 for(const p of atlas.historical_nonplanetary_contexts)planeNode(p.id,p.plane,p.plane==='Prime Wildspace'?'Prime offworld spatial domain, not an independent plane':p.plane.includes('unspecified')||p.plane==='mobile extraplanar'?'unresolved context family or mobile domain, not a defined distinct plane':'nonplanetary context',ref('atlas','historical_nonplanetary_contexts:'+p.id));
 const missingPlaneContexts=[
 ['Hades','periodic event location, not inferred native population'],
 ['Nirvana','summoning origin/return context'],
 ['Negative Material','existence/animation resource linkage, not travel or resident stock'],
 ['Evil planes (unspecified)','unresolved alternative origin family'],
 ['Outer/Inner Planes (unspecified)','expedition destination family; not an additional definite plane'],
 ['guarded site (plane unspecified)','site endpoint, plane unknown'],
 ['unknown_planes','unresolved native/visitor context; no inferred plane']
 ];
 for(const [name,kind] of missingPlaneContexts)planeNode('context:'+name,name,kind,ref('context','planes/nodes'));
 const aliases={'Astral':'Astral Plane','Ethereal':'Ethereal Plane','Elemental Air':'Elemental Plane of Air','Elemental Earth':'Elemental Plane of Earth','Elemental Fire':'Elemental Plane of Fire','Elemental Water':'Elemental Plane of Water','Plane of Shadow':'Demiplane of Shadow'};
 function planeRefs(name){
   if(name==='Astral/Ethereal/Elemental Air')return ['Astral Plane','Ethereal Plane','Elemental Plane of Air'].map(n=>P.get(n));
   const n=P.get(aliases[name]??name);ck(!!n,'plane context '+name);return [n];
 }
 ck(atlas.historical_nonplanetary_contexts.length===18&&atlas.historical_nonplanetary_contexts.every(p=>N.has(p.id)),'historical plane ID coverage');
 const planarConnections=context.planes.map((r,j)=>{const from=planeRefs(r.from),to=planeRefs(r.to);
   ck(from.concat(to).every(id=>N.has(id)),'plane route endpoints');
   const historicalIndex=sites.connection_candidates.findIndex(x=>x.from===r.from&&x.to===r.to&&x.mechanism===r.mechanism);
   return {id:'V101:plane-link:'+j,from_options:from,to_options:to,alternatives_not_joint:from.length>1||to.length>1,original:r,
      source:ref('context','planes:'+j),inherited_v97_ref:historicalIndex<0?null:ref('sites','connection_candidates:'+historicalIndex),
      kind:r.direction?.includes('historical origin')?'historical_not_current_route':r.direction?.includes('resource interaction')||r.mechanism.includes('not direct travel')?'resource_link_not_travel':'qualified connection requirement; no direct portal inferred',
      portal_count:null,travel_capacity:null,frequency:null,connection_verified:false};});
 ck(planarConnections.length===19&&planarConnections.filter(x=>x.inherited_v97_ref).length===15,'all 19 plane links including 15 V97');
 // Named site binding stays distinct from environment identity. For example
 // Limbo's fortress and named capital are not merged with Prime forts.
 const namedSites=sites.site_obligations.map((s,j)=>{
   const host=s.plane==='Prime Material'?primary.get(s.site==='Mount Nevermind'?'mount_nevermind':'sahuagin_capital'):planeRefs(s.plane)[0];
   ck(!!host,'named site host '+s.site);
   return {id:'V97:site:'+j,site:s.site,host,source:ref('sites','site_obligations:'+j),original:s,site_capacity:null,site_volume_ft3:null,planetary_surface_additive:false,
     status:'historical named-site obligation, no numeric capacity proof'};
 });
 for(const s of namedSites.filter(s=>s.original.plane!=='Prime Material')){
   const geometry=s.site==='City of Brass'?G('GEO-001'):null;
   const id=node(ledger.planar.sites,{...s,id:'planar:site:'+s.site,source_geometry:geometry,area_sq_mi:null,volume_ft3:null});
   edge('planarSite:'+s.site,s.host,id,'named place in separate context',s.source,['local geometry, access and capacity']);
 }
 ck(near(G('GEO-001').projected_area_sq_miles,Math.PI*(G('GEO-001').diameter_miles/2)**2),'City of Brass source projection');
 const bindingOverrides={'Astral stronghold':'plane:Astral Plane','Prime lair':'githyanki_prime',"Shra'kt'lor":"planar:site:Shra'kt'lor",'Limbo fortress':'plane:Limbo','Prime forts':'githzerai_prime','Mount Nevermind':'mount_nevermind',
 'illithid city':'illithid_city','goblin lair':'goblin_lair','kuo-toa religious site':'kuo_toa_lair','capital/provinces':'sahuagin_capital','nixie lake':'nixie_lake','weed eel chamber':weed,'kraken':'kraken_trench'};
 function nodeRef(x){return primary.get(x)??(N.has(x)?x:null);}
 const bindings=assignment.siteBindings.map((b,j)=>{
   const candidates=bindingOverrides[b.site]?[nodeRef(bindingOverrides[b.site])]:b.context==='temperate_marine/arctic_marine'?[primary.get('temperate_marine'),primary.get('arctic_marine'),primary.get('warm_marine')]:primary.has(b.context)?[primary.get(b.context)]:planeRefs(b.context);
   ck(candidates.length>0&&candidates.every(id=>N.has(id)),'binding host '+b.site);
   return {id:'V105:binding:'+j,profile_id:b.profile_id,site:b.site,original_context:b.context,candidates,source:ref('assignment','siteBindings:'+j),original:b,capacity_verified:false,geometry_verified:false,placement:null,
     status:b.profile_id==='S0392'?'historical warm capital conflicts with temperate clause and V105 binding; no reassignment':'represented as candidate site requirement, not additional population/volume'};
 });
 ck(bindings.length===32,'V105 site binding coverage');
 // Distinguish explicitly scoped sites even where they share a common host.
 // A repeated stage (neogi terminal stage) references the same hive; likewise
 // the Limbo capital already has its V97 named-site record.
 for(const b of bindings.filter(b=>['Astral stronghold','Limbo fortress','Air landhold','Earth mazework','Fire outpost','Water household'].includes(b.site))){
   const id=node(ledger.planar.sites,{id:'planar:binding:'+b.site,site:b.site,host:b.candidates[0],binding_id:b.id,kind:b.original.note,source:b.source,area_sq_mi:null,volume_ft3:null,planetary_surface_additive:false,connection_verified:false,status:U});
   edge('bound-site:'+b.site,b.candidates[0],id,'qualified site within planar context',b.source,['local footprint, geometry, access and resource support']);b.site_representation=id;
 }
 for(const b of bindings.filter(b=>['derro lair','neogi hive'].includes(b.site))){
   const id=node(ledger.subsurface.chambers,{id:'subsurface:binding:'+b.site,anchor_id:'underground',host:primary.get('underground'),kind:'separate site requirement within underground candidate; not instantiated',...fields,source:b.source,binding_id:b.id,status:U});
   edge('bound-site:'+b.site,primary.get('underground'),id,'candidate independent site access',b.source,['disjoint geometry, entrance, route, chamber capacity']);b.site_representation=id;
 }
 bindings.find(b=>b.site==='neogi terminal stage').site_representation='subsurface:binding:neogi hive';
 bindings.find(b=>b.site==="Shra'kt'lor").site_representation="planar:site:Shra'kt'lor";
 edge('astral-wildspace','plane:Astral Plane','plane:Prime Wildspace','source travel/return, no portal or throughput',ref('context','planes:Astral Plane to Prime Material; S0190 p152'),['route mechanism, endpoint location, ship access']);

 const separateProfiles=phase.separate_context_profiles.map(s=>{
   const explicit=s.explicit_context,planes=[...new Set([...(explicit?.native??[]),...(explicit?.resident_contexts??[])])].flatMap(planeRefs);
   const historical=geo.profile_clause_screen.find(p=>p.profile_id===s.profile_id).historical_anchor;
   const historicalNode=nodeRef(historical);
   return {profile_id:s.profile_id,explicit_context:explicit,plane_overlay:s.plane_overlay,stage_overlay:s.stage_overlay,historical_anchor:historical,
     native_or_resident_context_options:planes,historical_candidate:historicalNode,extra_context_refs:atlas.historical_links.extra_contexts_by_profile[s.profile_id]??[],
     source:ref('phase','separate_context_profiles:'+s.profile_id),scope:'original qualifiers govern; native alternatives, stage association, visits or resource linkage are not automatically additional resident stock',placement:null};
 });
 ck(separateProfiles.length===51&&separateProfiles.every(s=>s.native_or_resident_context_options.every(p=>N.has(p))&&s.extra_context_refs.every(p=>N.has(p))),'explicit context coverage');
 // V101 context vocabulary and the 220 source-linked gap routes. Map each
 // label to a concrete candidate representation or a dependency/alternative
 // family. A missing source habitat does not become an assigned habitat.
 const contextMap={
 terrestrial:['temperate_plains'],wetland:['temperate_wetland'],remote_wilderness:['temperate_forest'],desert:['desert'],loose_sand:['desert'],cold_mountain:['arctic_land','subarctic_forest'],woodland_edge:['temperate_forest'],plain:['temperate_plains'],woodland:['temperate_forest'],feral_range:['temperate_plains','temperate_forest'],desolate_zone:['githzerai_prime','ruin_crypt'],temperate_land:['temperate_plains'],tropical_land:['tropical_plain','tropical_forest'],remote_woodland:['temperate_forest'],glacier:['arctic_land'],jungle:['tropical_forest'],mountain:['temperate_mountains'],prehistoric_region:['remote_tropical_island','tropical_forest'],mobile_foraging:['temperate_plains','temperate_forest'],arboreal:['temperate_forest','tropical_forest'],herd_range:['temperate_plains'],
 freshwater:['temperate_freshwater','tropical_freshwater'],cold_freshwater:[coldFresh],warm_freshwater:['tropical_freshwater'],marine:['temperate_marine','warm_marine','arctic_marine'],warm_marine:['warm_marine'],water_unspecified:[unspecifiedWater],underwater_castle:[unspecifiedWater],
 subsurface:['underground'],cave:['underground','dark_moist_underground'],burrow:[brown,'underground'],crypt:['ruin_crypt','desert_crypt'],aquatic_cave:['deep_marine_cavern','underground_pool',weed],
 air:[airspace],cloud_island:['cloud_island'],settlement_edge:['temperate_settlement','temperate_farm'],
 settlement:['temperate_settlement','underground_city'],fortified_site:['orc_fort','githzerai_prime'],ruin:['ruin_crypt'],farm:['temperate_farm'],community_site:['temperate_settlement','underground_city'],military_site:['orc_fort','githyanki_prime'],guard_site:['temperate_settlement','orc_fort','context:guarded site (plane unspecified)'],grave_area:['ruin_crypt'],battlefield:['temperate_plains'],wall_site:['temperate_settlement'],
 ship:['temperate_coast','warm_coast','plane:Prime Wildspace'],known_worlds:['context:Prime Material','plane:Prime Wildspace'],route:['temperate_settlement','temperate_coast','plane:Prime Wildspace'],
 nest_site:[mountainAir,'temperate_forest','temperate_wetland'],colony_site:['temperate_settlement','underground_city'],living_host:['temperate_settlement','temperate_forest'],carrion_site:['temperate_plains','temperate_forest'],managed_stock:['temperate_farm','temperate_settlement'],creator_site:['temperate_settlement','underground_city','context:Prime Material'],former_warrior:['temperate_settlement','ruin_crypt'],dragon_lair:['desert','temperate_mountains',brown],emotion_site:['temperate_settlement'],death_site:['ruin_crypt','temperate_settlement'],stone_host:['temperate_mountains','underground'],
 wildspace:['plane:Prime Wildspace'],lower_planes:['plane:Lower Planes (unspecified)'],evil_planes_unspecified:['context:Evil planes (unspecified)'],unknown_planes:['context:unknown_planes'],ethereal:['plane:Ethereal Plane','plane:Border Ethereal'],negative_material:['context:Negative Material'],prime:['context:Prime Material']};
 const contextLabels=context.nodes.flatMap(n=>n.labels.map(label=>{const refs=contextMap[label]?.map(nodeRef);
   ck(refs?.length&&refs.every(x=>N.has(x)),'context label '+label);
   return {label,node:n.id,candidates:refs,source:ref('context','nodes:'+n.id),scope:n.kind==='physical_medium'?'provisional physical medium':'candidate context/dependency interface, not independent habitable area',verified:false};}));
 const CL=new Map(contextLabels.map(c=>[c.label,c]));
 ck(CL.size===Object.keys(contextMap).length,'context labels exact');
 const gapRoutes=gaps.rows.map(r=>{ck(r.context_candidates.every(c=>CL.has(c)),'gap label '+r.profile_id);return {profile_id:r.profile_id,pages:r.pages,kind:r.kind,authority:r.authority,source:ref('gaps','rows:'+r.profile_id),candidate_labels:r.context_candidates,represented_candidate_nodes:[...new Set(r.context_candidates.flatMap(c=>CL.get(c).candidates))],status:r.context_candidates.length?'candidate contexts only':'no environmental basis; unresolved, do not invent',placement:null};});
 ck(gapRoutes.length===220,'all V101 gaps');
 const contextEdges=context.edges.map((e,j)=>{const candidates=id=>[...new Set(contextLabels.filter(l=>l.node===id).flatMap(l=>l.candidates))];const from=candidates(e.from),to=candidates(e.to);ck(from.length&&to.length,'context edge endpoints');return {id:'V101:medium-link:'+j,original:e,from_candidates:from,to_candidates:to,source:ref('context','edges:'+j),kind:'interface family; alternatives not Cartesian links',missing:['specific endpoints','physical route geometry','clearance and throughput'],verified:false};});
 ck(contextEdges.length===16,'all V101 medium links');
 // Index all normalized positive and negative atoms across table clauses AND
 // preferences. Only positive atoms imply a candidate feature; preferences
 // and alternative branches are not independent mandatory habitat obligations.
 const atomRefs=new Map();
 function atoms(e,habitatId,channel,negative=false){
   if(!e)return;
   if(e.op==='atom'){const key=e.axis+':'+e.value,arr=atomRefs.get(key)??[];arr.push({habitat_id:habitatId,channel,negative});atomRefs.set(key,arr);}
   else if(e.op==='not')atoms(e.arg,habitatId,channel,!negative);else for(const a of e.args)atoms(a,habitatId,channel,negative);
 }
 for(const c of habitat.clauses){atoms(c.expression,c.habitat_id,'clause');atoms(c.preference,c.habitat_id,'preference');}
 const planeVocab={shadow:'Demiplane of Shadow',astral:'Astral Plane',prime:'Prime Material',elysium:'Elysium',ethereal:'Ethereal Plane',limbo:'Limbo',lower_planes:'Lower Planes (unspecified)',olympus:'Olympus',abyss:'Abyss',nine_hells:'Nine Hells',wildspace:'Prime Wildspace'};
 const extras={'terrain:tableland':[tableland],'terrain:sylvan_glen':['temperate_forest'],'climate:hot':[hot],
   'condition:dense_forest':['temperate_forest','tropical_forest'],'condition:low_tide':['temperate_coast','warm_coast'],'condition:near_settlement':['temperate_settlement'],
   'condition:deep':['underground','temperate_freshwater_deep','temperate_marine'],'condition:very_deep':['kraken_trench'],'condition:shallow':['temperate_shallow_sea','tropical_freshwater'],
   'condition:magical':['cloud_island']};
 const templateBy=new Map(atlas.historical_anchors.map(a=>[a.id,a]));
 const habitatTerms=Object.entries(habitat.vocabulary).flatMap(([axis,values])=>values.map(value=>{
   const key=axis+':'+value,refs=atomRefs.get(key)??[],positive=refs.some(r=>!r.negative);
   const candidates=new Set();
   const facts=geo.historical_anchors.filter(a=>a.facts[axis]?.[value]===true);
   const literal=geo.historical_anchors.filter(a=>templateBy.get(a.id).literals.includes(key));
   for(const a of [...facts,...literal]){
     if(axis==='terrain'&&['underground','cave','chamber','dungeon','labyrinth','tomb'].includes(value)&&cavityByAnchor.has(a.id))candidates.add(cavityByAnchor.get(a.id));
     else if(axis==='terrain'&&['aquatic','freshwater','marine','lake','pool','river','reef','sea_bed','coast','lake_shore','sea_shore'].includes(value)&&waterByAnchor.has(a.id))candidates.add(waterByAnchor.get(a.id));
     else candidates.add(primary.get(a.id));
   }
   if(axis==='plane')for(const p of planeRefs(planeVocab[value]))candidates.add(p);
   for(const s of extras[key]??[])candidates.add(nodeRef(s));
   // Depth labels can refer to a cave or a water column, not a measured stratum.
   if(axis==='condition'&&['deep','very_deep','shallow'].includes(value)){
     for(const h of ledger.aquatic.habitats.filter(h=>h.required_depth_labels?.includes(value)))candidates.add(h.id);
     if(value==='deep')for(const c of ledger.subsurface.chambers.filter(c=>c.anchor_id==='underground'))candidates.add(c.id);
   }
   ck([...candidates].every(id=>N.has(id)),'habitat candidate exists '+key);
   return {axis,value,positive_use:positive,clause_refs:refs,candidates:[...candidates],status:candidates.size?'explicit candidate representation; term not physically verified':positive?'unrepresented positive term':'unused or negative only; no separate positive habitat inferred'};
 }));
 ck([...atomRefs.keys()].every(k=>habitatTerms.some(t=>t.axis+':'+t.value===k)),'vocabulary complete');
 const missingTerms=habitatTerms.filter(t=>t.positive_use&&!t.candidates.length).map(t=>t.axis+':'+t.value);
 // Preserve exact historical profile anchor links and results. Nonplanetary
 // and explicit extra contexts are separate references, not counted stock.
 const profileRoutes=geo.profile_clause_screen.map(p=>{
   const node=nodeRef(p.historical_anchor),extras=atlas.historical_links.extra_contexts_by_profile[p.profile_id]??[];
   ck((node||p.historical_anchor==='unrouted')&&extras.every(id=>N.has(id)),'profile anchor resolution '+p.profile_id);
   return {profile_id:p.profile_id,habitat_id:p.habitat_id,source_page:p.source_page,source_field_status:p.source_field_status,historical_anchor:p.historical_anchor,primary_candidate:node,extra_contexts:extras,prior_compatibility:p.result,source:ref('geo','profile_clause_screen:'+p.profile_id),physical_placement_verified:false};
 });
 ck(profileRoutes.length===693&&new Set(profileRoutes.map(p=>p.profile_id)).size===693&&profileRoutes.filter(p=>p.prior_compatibility==='no_match').length===1,'profile coverage and conflict');
 // Frozen V108 witness generator is reused, not reimplemented. Retain the
 // exact old scenario IDs. Rehost each individual horizontal plot at the
 // candidate anchor for a fit screen; do not treat independently centered
 // plots as disjoint or sum across alternatives.
 const candidateSites=new Map(phase.site_candidates.map(s=>[s.id,s]));
 function hostFor(s){
   const c=s.certificate;
   if(c.startsWith('gnoll_surface'))return 'gnoll_lair';
   if(c==='gnoll_subterranean')return 'underground';
   if(c.startsWith('kobold_'))return 'kobold_lair';
   if(c.startsWith('goblin_'))return 'goblin_lair';
   if(c==='hobgoblin_base_and_offices')return 'hobgoblin_lair';
   if(c==='merfolk_community')return 'merfolk_community';
   if(c==='kuo_toa_base_subsets')return 'kuo_toa_lair';
   if(c.startsWith('myconid_'))return 'myconid_colony';
   if(c==='wemic_nested_hierarchy')return 'wemic_nation';
   if(c.startsWith('orc_'))return s.site==='orc mine'?'orc_mine':s.site==='orc fort'?'orc_fort':'orc_city';
   if(c==='tako_tribe')return 'tako_tribe';
   if(c==='tabaxi_clan')return 'tropical_forest';
   if(c==='cloud_giant_clans'||c==='giant_eagle_nests')return 'temperate_mountains';
   throw Error('unhandled site '+s.id);
 }
 function fit(box,anchor){
   const a=A.get(anchor),f=F.get(a.host_face),[w,h]=dims(box),[x,y]=a.point_mi,b=f.box;
   return {host:faceId(f),anchor,dimensions_mi:[w,h],candidate_center_mi:a.point_mi,
     host_dimensions_fit:w<=b[2]-b[0]+1e-8&&h<=b[3]-b[1]+1e-8,
     centered_fit:x-w/2>=b[0]-1e-8&&x+w/2<=b[2]+1e-8&&y-h/2>=b[1]-1e-8&&y+h/2<=b[3]+1e-8};
 }
 const envelopes=new Map(),caseResults=[];
 const replay=replayV108([phase,cert,spatial,effective,integrated],geography,c=>{
   let fits=0,failures=[];
   for(const p of c.plots){
     const s=candidateSites.get(p.site);ck(!!s,'V108 site ref');
     const anchor=hostFor(s),f=fit(p.box,anchor),actualMedium=p.medium;
     const expected=s.certificate.startsWith('kobold_')?'subsurface':s.medium;ck(actualMedium===expected,'V108 medium retained');
     ck(actualMedium==='marine'?N.has(waterByAnchor.get(anchor)):actualMedium.startsWith('subsurface')?cavityByAnchor.has(anchor):A.get(anchor).layer==='surface','plot host layer '+p.site);
     const [w,h]=f.dimensions_mi;
     const key=p.site+'|bundle'+c.bundle+(s.certificate==='kuo_toa_base_subsets'?'|'+c.kuo_policy:'');
     const data={site_id:p.site,profile_id:s.profile_id,certificate:p.stock.certificate,source_site:ref('phase','site_candidates:'+p.site),
       historical_scenario:c.id,bundle:c.bundle,kuo_policy:s.certificate==='kuo_toa_base_subsets'?c.kuo_policy:null,medium:actualMedium,
       candidate_node:primary.get(anchor),original_stock:p.stock,footprint_area_sq_mi:w*h,required_floor_ft2:p.required_floor_ft2??null,
       reserved_floor_ft2:p.reserved_floor_ft2??null,roof_depth_ft:p.depth_top_ft??null,clear_height_ft:actualMedium==='subsurface'?p.clear_height_ft:null,
       assumed_water_depth_ft:actualMedium==='marine'?geography.assumptions.marine_depth_ft[c.bundle]:actualMedium==='subsurface_aquatic'?p.clear_height_ft:null,
       required_water_ft3:p.required_water_ft3??null,historical_volume_ft3:p.volume_ft3??null,
       volume_basis:actualMedium==='subsurface'?'historical assumed floor × clearance':actualMedium==='subsurface_aquatic'?'historical water-column proxy; not full air/rock chamber':actualMedium==='marine'?'historical water-column proxy':'no volume in ground site model',
       ...f,capacity_verified:false,additive_to_active_world:false};
     if(!envelopes.has(key))envelopes.set(key,{id:key,...data,case_occurrences:0});
     const e=envelopes.get(key);
     // Layout offsets differ across alternatives, but old nominal dimensions and
     // stock for a site/bundle are equal up to floating-point cancellation.
     ck(near(e.footprint_area_sq_mi,data.footprint_area_sq_mi)&&e.centered_fit===data.centered_fit&&e.host_dimensions_fit===data.host_dimensions_fit,'equivalent retained envelope '+key);
     e.case_occurrences++;if(f.centered_fit)fits++;else failures.push({site:p.site,host:f.host,host_dimensions_fit:f.host_dimensions_fit,centered_fit:false});
   }
   caseResults.push({id:c.id,bundle:c.bundle,kuo_policy:c.kuo_policy,plot_count:c.plots.length,individual_horizontal_fits:fits,failed_fits:failures,simultaneous_placement_tested:false,capacity_verified:false});
 });
 ck(JSON.stringify(replay)===JSON.stringify(witness),'exact V108 replay parity');
 ck(caseResults.length===288&&new Set([...envelopes.values()].map(e=>e.site_id)).size===29&&envelopes.size===90,'V108 coverage of site/bundle/kuo variants');
 const krakenAnchor='kraken_trench';
 const depthCases=new Map();
 for(const c of integrated.combined_scenarios){
   const b=c.rects.find(r=>r.id==='kraken_depth_reservation').box;
   ck(c.geometry_pass&&!c.capacity_complete&&near(area(b),c.extra_depth_reservation),'V105 prior depth geometry');
   const key=c.extra_depth_reservation+'mi2-'+c.depth_ft+'ft';
   const record={id:key,source:ref('integrated','combined_scenarios:'+c.id),area_sq_mi:c.extra_depth_reservation,assumed_depth_ft:c.depth_ft,water_column_proxy_cu_mi:c.depth_water_column_proxy_cu_mi,
      ...fit(b,krakenAnchor),source_constraint:'qualitative thousands of feet; not measured minimum',actual_depth_ft:null,actual_cavern_volume_ft3:null,case_occurrences:0,
      additive_to_current_area:false,capacity_verified:false};
   if(!depthCases.has(key))depthCases.set(key,record);
   const d=depthCases.get(key);ck(near(d.water_column_proxy_cu_mi,record.water_column_proxy_cu_mi)&&d.centered_fit===record.centered_fit,'depth scenario collapse');d.case_occurrences++;
 }
 ck(integrated.combined_scenarios.length===192&&depthCases.size===4,'V105 depth cases');
 // Compact V109 representatives use a different historical horizontal layout.
 // Replay validator covers all 55,296 old cross-products; use only the two
 // retained explicit representative geometries in this new local fit screen.
 const compactChecks=compact.representatives.map(r=>{
   const e=r.extension,rows=[...e.plots,...e.marine].map(p=>{
     const s=candidateSites.get(p.id);ck(!!s,'V109 compact site ref');const a=hostFor(s);
     return {site_id:p.id,...fit(p.box,a),original_medium:p.medium,roof_depth_ft:p.medium.startsWith('subsurface')?p.depth_ft:null,assumed_clearance_ft:p.medium==='subsurface'?p.height_ft:null,
       assumed_water_depth_ft:p.medium==='marine'?p.depth_ft:p.medium==='subsurface_aquatic'?p.height_ft:null,source:ref('compact','representatives:'+r.extension_id),capacity_verified:false,additive_to_current_area:false};
   });
   return {base_id:r.base_id,extension_id:r.extension_id,rows,simultaneous_placement_tested:false};
 });
 ck(compactChecks.length===2&&compact.summary.combined_cases===55296,'V109 historical representatives');
 // Flow endpoints preserved, vertical transitions remain explicitly held.
 const flowConnections=geo.access_graph.historical_flows.map((f,j)=>{
   const from=nodeRef(f.from)??(f.from==='temperate_land'?faceId(F.get('temperate_mixed')):null),to=nodeRef(f.to);
   ck(!!from&&!!to,'historical flow endpoints');
   return {id:'V119r:flow:'+j,from,to,original:f,vertical_access_required:geo.historical_anchors.some(a=>a.id===f.to&&a.layer==='subsurface'),capacity:null,physical_connection_verified:false};
 });
 const proposedConnections=geo.access_graph.other_candidate_links.map((f,j)=>{const from=nodeRef(f.from),to=nodeRef(f.to);ck(!!from&&!!to,'candidate flow endpoints');return {id:'V119r:proposal:'+j,from,to,original:f,capacity:null,physical_connection_verified:false,vertical_access_required:[f.from,f.to].some(a=>A.get(a)?.layer==='subsurface')};});
 ck(flowConnections.length===4&&proposedConnections.length===3,'resource connections retained');
 ck(new Set(links.map(l=>l.id)).size===links.length&&links.every(l=>N.has(l.from)&&N.has(l.to)),'unique cross-layer link IDs');
 ck([...N.values()].every(n=>!n.physical_capacity_verified&&n.occupied_capacity===null),'no false physical capacity');
 const caseFailures=caseResults.flatMap(c=>c.failed_fits),compactFailures=compactChecks.flatMap(c=>c.rows.filter(r=>!r.centered_fit)),depthFailures=[...depthCases.values()].filter(c=>!c.centered_fit);
 const summary={land_faces:ledger.surface.faces.length,water_faces:ledger.aquatic.water_columns.filter(c=>c.face_id).length,marine_reserve_rows:1,primary_anchor_count:primary.size,
  surface_anchors:ledger.surface.anchors.length,subsurface_chambers:ledger.subsurface.chambers.length,aquatic_habitats:ledger.aquatic.habitats.length,aerial_habitats:ledger.aerial.habitats.length,
  historic_planar_contexts:18,additional_nonplanetary_or_unresolved_endpoints:missingPlaneContexts.length,prime_endpoint:1,planar_named_sites:ledger.planar.sites.length,layer_links:links.length,planar_connections:planarConnections.length,physical_context_edges:contextEdges.length,
  context_labels:contextLabels.length,gap_routes:gapRoutes.length,gap_routes_without_candidates:gapRoutes.filter(g=>!g.candidate_labels.length).length,habitat_vocabulary_terms:habitatTerms.length,positive_habitat_terms:habitatTerms.filter(t=>t.positive_use).length,unrepresented_positive_terms:missingTerms,profile_routes:profileRoutes.length,explicit_context_profiles:separateProfiles.length,site_bindings:bindings.length,
  v108_cases:caseResults.length,v108_unique_site_envelopes:envelopes.size,v108_individual_plot_checks:sum(caseResults.map(c=>c.plot_count)),v108_individual_plot_failures:caseFailures.length,v105_depth_cases:integrated.combined_scenarios.length,v105_unique_depth_envelopes:depthCases.size,v105_depth_fit_failures:depthFailures.length,v109_representative_plot_checks:sum(compactChecks.map(c=>c.rows.length)),v109_representative_plot_failures:compactFailures.length,verified_physical_capacities:0};
 const allKnownRepresented=missingTerms.length===0&&primary.size===65&&contextLabels.every(l=>l.candidates.length)&&planarConnections.every(c=>c.from_options.length&&c.to_options.length)&&bindings.every(b=>b.candidates.length)&&gapRoutes.length===220;
 const localFits=caseFailures.length===0&&compactFailures.length===0&&depthFailures.length===0;
 return {version:'V119s',parent_commit:'97d8c6e668e9b37b4abbb3fcd0cb5e7b9e9cee18',scope:'M1 Prompt 4: separate geographical capacity ledgers; symbolic vertical and nonplanetary representations with inherited conditional historical envelopes only; no new numerical volume assumption and no census, capacity or sustainability certificate',
  provenance:prov,source_authority:'MM2E_1994 via retained qualified evidence and historical models; no fresh page review',objective:{option_a_permanent:true,scoped_register:paths.scoped,unchanged:true},
  reference:{...geo.reference,change_from_V119r_sq_mi:0,actual_prime_subsurface_volume_ft3:null,actual_prime_water_volume_ft3:null,actual_prime_airspace_volume_ft3:null,actual_nonplanetary_area_sq_mi:null,actual_nonplanetary_volume_ft3:null,global_census:null},
  ledgers:ledger,anchor_index:geo.historical_anchors.map(a=>({id:a.id,layer:a.layer,primarily:primary.get(a.id),secondary_cavity:cavityByAnchor.get(a.id)??null,secondary_aquatic:waterByAnchor.get(a.id)??null,host_face:a.host_face,source:ref('geo','historical_anchors:'+a.id)})),
  connections:{layer_links:links,physical_context_families:contextEdges,planar_connections:planarConnections,resource_flows:flowConnections,other_candidate_links:proposedConnections,geographic_shared_edges:{source:ref('geo','geographic_graph.geometric_shared_edges'),count:geo.geographic_graph.geometric_shared_edges.length,physical_connection_verified:false},known_wildspace_note:'Prime offworld ship/crew context; not a new plane or surface settlement; launch/return and Astral travel unmeasured'},
  known_source_geometry:sourceGeometry,named_site_obligations:namedSites,v105_site_bindings:bindings,v107_explicit_contexts:separateProfiles,context_label_index:contextLabels,source_gap_routes:gapRoutes,habitat_term_index:habitatTerms,profile_route_index:profileRoutes,
  legacy_conditional_geometry:{v108:{source:paths.witness,original_summary:witness.summary,original_policy:paths.geography,replay_exact:true,site_envelopes:[...envelopes.values()],case_results:caseResults,range_scope:'historical scenarios, not a total for V119s; per-site centering tested independently, not simultaneous; eggs and Option A expanded membership not included'},
      v105_kraken:{source:paths.integrated,depth_policy:paths.integratedPolicy,qualifier:integratedPolicy.geometry_policy.notes,examples:[...depthCases.values()],not_current_bathymetry:true},
      v109:{source:paths.compact,geometry_policy:paths.compactPolicy,original_summary:compact.summary,representatives:compactChecks,scope:'Only old representative plots checked locally; full old geometry replayed by standalone validator. Older food/area totals not additive.'}},
  summary,gate:{known_habitat_type_representation:allKnownRepresented?'PASS':'FAIL',universal_habitat_specificity:'unresolved where source lacks environment; no invented assignments',integrated_geography:'conditional known-type representation only; cold freshwater footprint, profile conflicts and unknown dimensions remain holds',historical_individual_horizontal_fit_screen:localFits?'PASS':'FAIL',simultaneous_placement:'NOT TESTED',actual_capacity:'NOT ESTABLISHED',assertions_passed:checks,forest_spatial_feasibility:geo.validation.forest_spatial_feasibility,prior_profile_conflict:'S0392 Sahuagin remains unresolved',no_new_depth_or_volume_assumptions:true},
  holds:['Cold freshwater has an explicit unallocated representation only; no cold freshwater footprint charged or transferred. Water salinity unspecified where source is unspecified.',
   'All actual layer heights, depth/clearance, water/air fractions, void floor/volume, entrances, structural viability, light, pressure, salinity, oxygen, and routes remain unverified. Neither overlapping representations nor nested domains are additive.',
   'Historic engineering scenarios use old selected population certificates, not permanent Option A complete stock or current illithid/human reservation; no reapplication of former area or food totals.',
   'Planar sites, alternative native contexts, visits, event-only contexts, historic origins and resource links are distinct; no permanent portals or resident populations inferred. Prime Wildspace is offworld, not an independent plane.',
   'S0392 habitat conflict, prior forest spatial failure, leviathan basin/attendant and water-food capacities, actual occupancy and all unresolved demographic/resource constraints remain open.']};
}
const model=build(I);
const serialize=x=>JSON.stringify(x,null,2)+'\n';
const {ledgers,legacy_conditional_geometry,context_label_index,source_gap_routes,habitat_term_index,profile_route_index,v107_explicit_contexts,v105_site_bindings,...manifest}=model;
const artifacts={};
const register=(name,payload)=>{
  const path=REC+'v119s_'+name+'.json',data=serialize({version:model.version,...payload});
  artifacts[path]=data;return {path,sha256:createHash('sha256').update(data).digest('hex')};
};
manifest.ledger_files=Object.fromEntries(Object.entries(ledgers).map(([k,data])=>[k,register(k+'_ledger',{ledger:k,...data})]));
manifest.legacy_geometry_file=register('legacy_capacity_scenarios',{legacy_conditional_geometry});
manifest.source_coverage_file=register('habitat_coverage',{context_label_index,source_gap_routes,habitat_term_index,profile_route_index,v107_explicit_contexts,v105_site_bindings});
artifacts[REC+'v119s_capacity_ledgers.json']=serialize(manifest);
let negative=0;
function rejects(mutate,regex){const clone=structuredClone(I);mutate(clone);assert.throws(()=>build(clone),regex);negative++;}
rejects(x=>x.atlas.objective.option_a_permanent=false,/permanent Option A/);
rejects(x=>x.geo.faces[0].area_sq_mi+=1,/face area/);
rejects(x=>x.geo.historical_anchors.pop(),/stable faces and anchors/);
rejects(x=>x.context.planes[0].from='Unknown invented plane',/plane context/);
rejects(x=>x.gaps.rows[0].context_candidates.push('invented_medium'),/gap label/);
rejects(x=>x.witness.summary.scenario_count=0,/exact V108 replay parity/);
rejects(x=>x.atlas.historical_nonplanetary_contexts.pop(),/historical plane ID coverage/);
rejects(x=>x.geo.unlocated_reserve.area_sq_mi+=1,/marine surface ledger/);
// Negative feasibility probes: explicitly fail the relevant gate rather than
// silently accept an unrepresented required feature or impossible centering.
{
 const copy=structuredClone(I);copy.habitat.vocabulary.terrain.push('unrepresented_required_terrain');copy.habitat.clauses[0].expression={op:'atom',axis:'terrain',value:'unrepresented_required_terrain'};
 assert.equal(build(copy).gate.known_habitat_type_representation,'FAIL');negative++;
}
{
 const copy=structuredClone(I),a=copy.geo.historical_anchors.find(a=>a.id==='kobold_lair'),f=copy.geo.faces.find(f=>f.id===a.host_face);
 a.point_mi=[f.box[0],a.point_mi[1]];
 assert.equal(build(copy).gate.historical_individual_horizontal_fit_screen,'FAIL');negative++;
}
for(const [p,data] of Object.entries(artifacts)){
 if(process.argv.includes('--write'))writeFileSync(root(p),data);
 else assert.equal(readFileSync(root(p),'utf8'),data,'V119s exact replay '+p);
}
console.log(JSON.stringify({version:model.version,...model.summary,gate:model.gate,negative_regressions_passed:negative,replay:!process.argv.includes('--write')},null,2));
