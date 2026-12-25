// V119r / M1 Prompt 3. Area-conserving candidate topology, not a planetary
// projection or capacity certificate. Run without flags for exact replay.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {match} from './validate_habitat_clauses_v72.mjs';

const root=p=>new URL('../'+p,import.meta.url),REC='research/reconciliation/';
const files={atlas:REC+'v119q_regional_atlas.json',habitat:REC+'habitat_clauses_v72.json',
  crosswalk:REC+'habitat_inventory_v70.json',context:REC+'v101_physical_context_graph.json',
  geography:REC+'v108_geography_policy.json',scope:REC+'v99_spatial_resource_constraints.json',
  spatial:REC+'v97_spatial.json',sites:REC+'v97_context.json',laterHabitat:REC+'v117b_habitat_review.json',
  template:REC+'v105_context_assignment.json',scoped:'data/scoped_requirements_v119o.json'};
const raws=Object.fromEntries(Object.entries(files).map(([k,v])=>[k,readFileSync(root(v))]));
const I=Object.fromEntries(Object.entries(raws).map(([k,v])=>[k,JSON.parse(v)]));
const provenance=Object.fromEntries(Object.entries(files).map(([k,path])=>[k,{path,sha256:createHash('sha256').update(raws[k]).digest('hex')}]));
const sum=a=>a.reduce((s,x)=>s+x,0),EPS=1e-6,near=(a,b)=>Math.abs(a-b)<EPS;
const area=b=>(b[2]-b[0])*(b[3]-b[1]);
const inside=(p,b)=>p[0]>=b[0]-EPS&&p[0]<=b[2]+EPS&&p[1]>=b[1]-EPS&&p[1]<=b[3]+EPS;
const overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
const sharing=(a,b)=>{
  const x=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]));
  const y=Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
  return near(a[2],b[0])||near(a[0],b[2])?y:near(a[3],b[1])||near(a[1],b[3])?x:0;
};
const climates=['arctic','subarctic','temperate','subtropical','tropical'];
const rangeConditions={cold_to_subarctic:[0,1],temperate_to_tropical:[2,4],subarctic_to_subtropical:[1,3],subarctic_to_temperate:[1,2],subarctic_to_tropical:[1,4],subtropical_to_tropical:[3,4],temperate_to_subarctic:[1,2],temperate_to_subtropical:[2,3],warm_temperate_to_tropical:[3,4]};
const assumptions={
  band_heights_mi:{arctic:60,subarctic:60,temperate:1000,subtropical:180,tropical:220},
  cold_land_arctic_share:.55,cold_ocean_arctic_share:.60,
  ocean_temperate_share:.38,ocean_subtropical_share:.25,desert_subtropical_share:.60,
  freshwater_shares:{mountain_lake:.25,temperate_lake:.55,temperate_river:.02,tropical_lake:.17,tropical_river:.01},
  warm_residual:{subtropical_volcanic_hill:1800,tropical_plain:600,tropical_island:1000},
  legacy_other:{banshee_buffer:400,githzerai_buffer:1200},
  notes:['Band heights, regional splits, terrain classes and coordinates are design choices, not source climate/relief calculations.',
    'The irregular, contiguous main surface is a local area-equivalent planar witness; no spherical closure, climate physics, actual hydrology or distances across unmodelled frame edges.',
    'Resource parcels remain budgets, not automatically exclusive territories, occupant plots or reachable productivity. No new area charge or overlap credit.',
    'Marine reserve is area-accounted but not assigned climate, location, resource rights or geographic adjacency.']
};

function build(input){
  const {atlas,habitat,crosswalk,context,geography,scope,spatial,sites,laterHabitat,template,scoped}=input;
  let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++;};
  ck(atlas.version==='V119q'&&atlas.objective.option_a_permanent&&scoped.version==='V119o','active objective');
  ck(atlas.validation.physical_placement_verified===0&&atlas.validation.global_census===null,'no previous proof');
  const regions=new Map(atlas.regional_allocations.map(r=>[r.id,r])),R=id=>regions.get(id).area_sq_mi;
  const SR=id=>atlas.subparcels.find(r=>r.id===id).area_sq_mi;
  const faces=[],bands=[],A=assumptions,H=A.band_heights_mi;
  const add=(id,region,climate,box,terrain,elevation,notes='')=>{
    ck(regions.has(region)&&box[2]>box[0]&&box[3]>box[1]&&box.every(Number.isFinite),'valid face '+id);
    faces.push({id,region,medium:regions.get(region).medium,climate,box,area_sq_mi:area(box),terrain,elevation,altitude_m:null,status:'constructed horizontal candidate; not verified habitat, site or production capacity',notes});
    return faces.at(-1);
  };
  let y=0;
  const coldArctic=R('cold_land')*A.cold_land_arctic_share,coldSeaArctic=R('cold_ocean')*A.cold_ocean_arctic_share;
  const temperateSea=R('ocean')*A.ocean_temperate_share,subtropicalSea=R('ocean')*A.ocean_subtropical_share;
  const tropicalSea=R('ocean')-temperateSea-subtropicalSea;
  const subDesert=R('desert')*A.desert_subtropical_share,tropDesert=R('desert')-subDesert;
  const fresh=Object.fromEntries(Object.entries(A.freshwater_shares).map(([k,v])=>[k,R('freshwater')*v]));
  const warmMold=SR('warm_land:mold_resource'),warmOther=SR('warm_land:remaining');
  const {subtropical_volcanic_hill:subWarm,tropical_plain:plainWarm,tropical_island:island}=A.warm_residual;
  const shoreWarm=warmOther-subWarm-plainWarm-island;ck(shoreWarm>0,'warm shore residual');
  function band(climate,landArea,seaArea){
    const h=H[climate],box=[-landArea/h,y,seaArea/h,y+h];const b={id:'band:'+climate,climate,box,area_sq_mi:landArea+seaArea,height_mi:h,land_width_mi:landArea/h,marine_width_mi:seaArea/h};
    y+=h;bands.push(b);return b;
  }
  // All mainland columns touch the zero-x coast. Polar bands are narrower.
  let b=band('arctic',coldArctic,coldSeaArctic);
  add('arctic_land','cold_land','arctic',[b.box[0],b.box[1],0,b.box[3]],['land','tundra','hill','plain','mountain','cave'],'mixed polar rocky upland');
  add('arctic_sea','cold_ocean','arctic',[0,b.box[1],b.box[2],b.box[3]],['aquatic','marine','sea_bed'],'water surface; depth unknown');
  b=band('subarctic',R('cold_land')-coldArctic,R('cold_ocean')-coldSeaArctic);
  const split=b.box[0]*.40;
  add('subarctic_wood','cold_land','subarctic',[b.box[0],b.box[1],split,b.box[3]],['land','forest','mountain','cave'],'rocky upland');
  add('subarctic_plain','cold_land','subarctic',[split,b.box[1],0,b.box[3]],['land','plain','grassland','open_region'],'low plain');
  add('subarctic_sea','cold_ocean','subarctic',[0,b.box[1],b.box[2],b.box[3]],['marine','aquatic','sea_bed'],'water surface; depth unknown');
  // The temperate coastal complex includes the legacy hunting envelope, mountains,
  // a fully enclosed mountain lake and a second lake with an explicit outlet.
  const complex=R('mountain')+R('legacy_core')+R('wetland')+fresh.mountain_lake+fresh.temperate_lake+fresh.temperate_river;
  const temLand=R('forest')+R('temperate_land')+R('wemic_steppe')+complex;
  b=band('temperate',temLand,temperateSea);
  let x=b.box[0];
  function col(id,region,n,terrain,elev,notes=''){
    const e=x+n/b.height_mi;const v=add(id,region,b.climate,[x,b.box[1],e,b.box[3]],terrain,elev,notes);x=e;return v;
  }
  for(const [id,sub] of [['gibberling_forest','forest:gibberling_resource'],['sprite_wood','forest:sprite_proxy'],['elf_support_wood','forest:elf_rank_support'],['other_forest','forest:remaining']])
    col(id,'forest',SR(sub),['land','forest','hill','meadow','treetop','wilderness'],'wooded rolling terrain','Area budget remains '+sub+'; vegetation and access not calibrated.');
  col('temperate_mixed','temperate_land',R('temperate_land'),['land','plain','grassland','meadow','open_region'],'low plain','Mixed production budget; no city or farm acreage inferred.');
  col('wemic_range','wemic_steppe',R('wemic_steppe'),['land','plain','grassland','meadow','open_region'],'low plain','Historical prey budget; no local food access certified.');
  const cx=x,cw=-cx;ck(near(cw*b.height_mi,complex),'temperate complex width');
  const ty=b.box[1];let cy=ty;
  function block(n){const end=cy+n/cw,box=[cx,cy,0,end];cy=end;return box;}
  const mountainBox=block(R('mountain')+fresh.mountain_lake);
  // Rectangular hole surrounded by four LAND faces; the lake is not double charged.
  function lakeHole(prefix,box,region,climate,lakeArea,lakeId,terrain,elev,position=.5){
    const side=Math.sqrt(lakeArea),mx=(box[0]+box[2])/2,my=box[1]+position*(box[3]-box[1]);
    const L=[mx-side/2,my-side/2,mx+side/2,my+side/2];
    ck(L[0]>box[0]&&L[2]<box[2]&&L[1]>box[1]&&L[3]<box[3],'enclosed lake '+lakeId);
    add(prefix+'_north',region,climate,[box[0],box[1],box[2],L[1]],terrain,elev);
    add(prefix+'_south',region,climate,[box[0],L[3],box[2],box[3]],terrain,elev);
    add(prefix+'_west',region,climate,[box[0],L[1],L[0],L[3]],terrain,elev);
    add(prefix+'_east',region,climate,[L[2],L[1],box[2],L[3]],terrain,elev);
    add(lakeId,'freshwater',climate,L,['freshwater','aquatic','lake'],'upland water surface; depth unknown');
    return L;
  }
  const MT=['land','mountain','hill','ridge','cave','forest'];
  const ml=lakeHole('mountain',mountainBox,'mountain','temperate',fresh.mountain_lake,'mountain_lake_water',MT,'mountain/high relief candidate',.94);
  // Legacy hunting-area design reference (one local envelope only, not census).
  const hunt=spatial.area_reference_scenarios.find(r=>r.id==='AREA-001').area_sq_miles;
  ck(hunt===10000&&R('legacy_core')>hunt+A.legacy_other.banshee_buffer+A.legacy_other.githzerai_buffer,'legacy budget');
  add('aarakocra_hunt','legacy_core','temperate',block(hunt),['land','plain','hill','wilderness'],'rolling terrain','Conditional contiguous hunting envelope, no exclusive territory or usable prey proof.');
  const leg=block(R('legacy_core')-hunt),lh=leg[3]-leg[1];let lx=leg[0];
  for(const [id,n,tags,elev] of [['banshee_buffer',A.legacy_other.banshee_buffer,['land','ruin','grave_area','tomb','wasteland'],'desolate rolling land'],['githzerai_buffer',A.legacy_other.githzerai_buffer,['land','wasteland','broken_terrain','ravine','cave'],'barren broken land'],['legacy_other',R('legacy_core')-hunt-A.legacy_other.banshee_buffer-A.legacy_other.githzerai_buffer,['land','hill','plain','broken_terrain','ravine','cave'],'rolling/broken terrain']]){
    const end=lx+n/lh;add(id,'legacy_core','temperate',[lx,leg[1],end,leg[3]],tags,elev,'Conditional bookkeeping subdivision only; no new productive credit.');lx=end;
  }
  // Lake and river jointly cut out of a rectangular shore complex. River
  // reaches marine edge; no flow direction/discharge proven by geometry.
  function outlet(prefix,box,region,climate,lakeArea,riverArea,terrain,elev){
    const side=Math.sqrt(lakeArea),w=box[2]-box[0],hh=box[3]-box[1];
    const L=[box[0]+.20*(w-side),box[1]+(hh-side)/2,box[0]+.20*(w-side)+side,box[1]+(hh+side)/2];
    const rw=riverArea/(box[2]-L[2]),r0=(L[1]+L[3]-rw)/2,r1=r0+rw;
    ck(L[0]>box[0]&&L[2]<box[2]&&L[1]>box[1]&&L[3]<box[3]&&rw<side,'outlet fits '+prefix);
    const candidates=[['_north',[box[0],box[1],box[2],L[1]]],['_south',[box[0],L[3],box[2],box[3]]],['_west',[box[0],L[1],L[0],L[3]]],['_east_upper',[L[2],L[1],box[2],r0]],['_east_lower',[L[2],r1,box[2],L[3]]]];
    for(const [suffix,q] of candidates)add(prefix+suffix,region,climate,q,terrain,elev);
    add(prefix+'_lake','freshwater',climate,L,['freshwater','aquatic','lake'],'water surface/depth unknown');
    add(prefix+'_river','freshwater',climate,[L[2],r0,box[2],r1],['freshwater','aquatic','river'],'water surface/gradient unknown');
  }
  outlet('temperate_wetland',block(R('wetland')+fresh.temperate_lake+fresh.temperate_river),'wetland','temperate',fresh.temperate_lake,fresh.temperate_river,['land','wetland','bog','marsh','swamp','river_bank'],'low wetland');
  ck(near(cy,b.box[3]),'complete temperate complex');
  add('temperate_sea','ocean','temperate',[0,b.box[1],b.box[2],b.box[3]],['marine','aquatic','sea_bed'],'water surface/depth unknown');
  // Subtropical desert and volcanic/hill land form a coastal transition.
  b=band('subtropical',subDesert+subWarm,subtropicalSea);x=b.box[0];
  col('subtropical_desert','desert',subDesert,['land','desert','plain','oasis'],'dry plain');
  col('subtropical_volcanic','warm_land',subWarm,['land','volcano','hill','mountain','cave'],'volcanic/highland candidate');
  add('subtropical_sea','ocean','subtropical',[0,b.box[1],b.box[2],b.box[3]],['marine','aquatic','sea_bed'],'water surface/depth unknown');
  // Tropical band: mold production stays a single nominal wooded budget; an
  // island is carved from the WARM residual, not added to the ocean area.
  const tropMain=warmMold+plainWarm+shoreWarm+tropDesert+fresh.tropical_lake+fresh.tropical_river;
  b=band('tropical',tropMain,tropicalSea+island);x=b.box[0];
  col('mold_wood','warm_land',warmMold,['forest','jungle','land','treetop','wilderness'],'wooded lowlands','Mold food proxy unchanged; no biological feasibility assumption.');
  col('tropical_desert','desert',tropDesert,['land','desert','plain'],'arid lowland');
  col('tropical_plain','warm_land',plainWarm,['land','grassland','plain','open_region'],'low plain');
  // The small shore budget produces a narrow column. Place the lake and outlet
  // within it without inventing a required minimum lake width.
  const shoreBox=[x,b.box[1],0,b.box[3]],sw=-x;
  ck(near(area(shoreBox),shoreWarm+fresh.tropical_lake+fresh.tropical_river),'tropical shore box total');
  const lakeW=sw*.55,lakeH=fresh.tropical_lake/lakeW;
  const LY=[shoreBox[0]+sw*.15,b.box[1]+(H.tropical-lakeH)/2,shoreBox[0]+sw*.15+lakeW,b.box[1]+(H.tropical+lakeH)/2];
  const rh=fresh.tropical_river/(-LY[2]),r0=(LY[1]+LY[3]-rh)/2,r1=r0+rh;
  ck(lakeH<H.tropical&&rh<lakeH&&LY[2]<0,'tropical outlet fits');
  for(const [suffix,q] of [['_north',[x,b.box[1],0,LY[1]]],['_south',[x,LY[3],0,b.box[3]]],['_west',[x,LY[1],LY[0],LY[3]]],['_east_upper',[LY[2],LY[1],0,r0]],['_east_lower',[LY[2],r1,0,LY[3]]]])
    add('tropical_shore'+suffix,'warm_land','tropical',q,['land','jungle','river_bank','wetland'],'low shore');
  add('tropical_lake','freshwater','tropical',LY,['freshwater','aquatic','lake'],'surface/depth unknown');
  add('tropical_river','freshwater','tropical',[LY[2],r0,0,r1],['freshwater','aquatic','river'],'surface/gradient unknown');
  const seaBox=[0,b.box[1],b.box[2],b.box[3]],side=Math.sqrt(island),ix=b.box[2]*.65,iy=(b.box[1]+b.box[3])/2;
  const ib=[ix-side/2,iy-side/2,ix+side/2,iy+side/2];
  ck(ib[0]>0&&ib[2]<b.box[2]&&ib[1]>b.box[1]&&ib[3]<b.box[3],'island surrounded by ocean');
  for(const [id,q] of [['tropical_sea_north',[0,b.box[1],b.box[2],ib[1]]],['tropical_sea_south',[0,ib[3],b.box[2],b.box[3]]],['tropical_sea_west',[0,ib[1],ib[0],ib[3]]],['tropical_sea_east',[ib[2],ib[1],b.box[2],ib[3]]]])
    add(id,'ocean','tropical',q,['marine','aquatic','sea_bed'],'water surface/depth unknown');
  add('tropical_island','warm_land','tropical',ib,['island','land','jungle','mountain'],'isolated mountainous island candidate');
  // Geometric adjacency is calculated from shared positive-length edges,
  // never from template literals, distance shortcuts, or graphical contact.
  const geoEdges=[];
  for(const [j,f] of faces.entries())for(const g of faces.slice(0,j)){
    ck(overlap(f.box,g.box)<EPS,'face overlap '+f.id+' / '+g.id);
    const length=sharing(f.box,g.box);
    if(length>EPS){
      const pair=[f.medium,g.medium].sort().join('/');
      geoEdges.push({id:'EDGE:'+g.id+'--'+f.id,from:g.id,to:f.id,interface:pair==='land/marine'?'coast':pair==='freshwater/land'?'freshwater_shore':pair==='freshwater/marine'?'river_mouth':f.medium==='land'?'land_contact':f.medium==='marine'?'marine_contact':'freshwater_contact',
        shared_edge_mi:length,travel_capacity:null,physical_access_verified:false});
    }
  }
  const F=new Map(faces.map(f=>[f.id,f]));ck(F.size===faces.length,'unique faces');
  for(const r of regions.values()){
    const n=sum(faces.filter(f=>f.region===r.id).map(f=>f.area_sq_mi));
    ck(near(n,r.id==='marine_unassigned_reserve'?0:r.area_sq_mi),'regional conservation '+r.id);
  }
  for(const band of bands)ck(near(sum(faces.filter(f=>f.climate===band.climate).map(f=>f.area_sq_mi)),band.area_sq_mi),'band fill '+band.climate);
  const reserve=R('marine_unassigned_reserve'),assigned=sum(faces.map(f=>f.area_sq_mi));
  ck(near(assigned+reserve,atlas.reference.area_sq_mi),'complete surface plus reserve');
  ck(near(sum(faces.filter(f=>f.medium==='land').map(f=>f.area_sq_mi)),atlas.reference.land_sq_mi),'land conservation');
  ck(near(sum(faces.filter(f=>f.medium==='marine').map(f=>f.area_sq_mi))+reserve,atlas.reference.marine_sq_mi),'marine conservation');
  ck(near(sum(faces.filter(f=>f.medium==='freshwater').map(f=>f.area_sq_mi)),atlas.reference.freshwater_sq_mi),'freshwater conservation');
  const between=(a,b)=>geoEdges.find(e=>e.from===a&&e.to===b||e.from===b&&e.to===a);
  for(const [a,b] of [['mountain_south','aarakocra_hunt'],['temperate_wetland_lake','temperate_wetland_river'],['temperate_wetland_river','temperate_sea'],['tropical_lake','tropical_river'],['tropical_river','tropical_sea_west'],['tropical_island','tropical_sea_west'],['tropical_island','tropical_sea_east'],['tropical_island','tropical_sea_north'],['tropical_island','tropical_sea_south']])
    ck(!!between(a,b),'required shared edge '+a+' / '+b);
  for(const id of ['mountain_lake_water','tropical_island']){
    const ns=geoEdges.filter(e=>e.from===id||e.to===id);
    ck(ns.length===4&&ns.every(e=>F.get(e.from===id?e.to:e.from).medium===(id==='tropical_island'?'marine':'land')),'enclosure '+id);
  }
  // Explicit design features at the 42 inherited template sites. The climate is
  // derived from the host face; no template literal is copied into the facts.
  // Habitat features are candidate local complexes, not independently surveyed
  // terrain, and unmeasured depths, isolation and inhabited-state facts stay unknown.
  const P={
    temperate_forest:['other_forest',['forest','hill','meadow','treetop','wilderness'],['outside','oak_present']],
    temperate_mountains:['mountain_north',['mountain','ridge','hill','cave'],['high_altitude','rocky']],
    temperate_plains:['wemic_range',['grassland','plain','open_region','meadow'],['outside']],
    temperate_settlement:['temperate_mixed',['city','land'],[]],
    temperate_farm:['temperate_mixed',['grassland','meadow','plain','land'],['outside']],
    temperate_wetland:['temperate_wetland_north',['bog','marsh','swamp','wetland','river_bank'],['damp','moist','wet','outside']],
    temperate_freshwater:['temperate_wetland_lake',['lake_shore','pool','river'],['wet'], 'temperate_wetland_river'],
    temperate_freshwater_deep:['temperate_wetland_lake',['aquatic','lake','freshwater','cave','underground'],['wet']],
    temperate_coast:['temperate_sea',['coast','sea_shore','land'],['wet','outside'],'mountain_north','interface'],
    temperate_marine:['temperate_sea',['reef','sea_bed'],[]],
    warm_marine:['subtropical_sea',['reef','sea_bed'],[]],
    warm_coast:['subtropical_sea',['coast','sea_shore','land'],['wet','outside'],'subtropical_volcanic','interface'],
    tropical_forest:['mold_wood',['jungle','forest','treetop','wilderness'],['wet','moist','outside']],
    tropical_plain:['tropical_plain',['grassland','plain','open_region'],['outside']],
    tropical_freshwater:['tropical_lake',['pool','river','lake'],['wet'],'tropical_river'],
    desert:['subtropical_desert',['oasis','plain','desert'],['arid','dry','sandy','outside']],
    subarctic_forest:['subarctic_wood',['forest','mountain','cave'],['rocky']],
    arctic_land:['arctic_land',['tundra','hill','plain','mountain','cave'],['rocky']],
    arctic_marine:['arctic_sea',['sea_bed'],[]],
    underground:['mountain_north',['cave','chamber','dungeon','labyrinth','underground'],['dark','damp']],
    underground_city:['mountain_north',['cave','chamber','city','underground'],['dark']],
    cloud_island:['mountain_north',['air','cloud','cloud_island'],['high_altitude']],
    ruin_crypt:['banshee_buffer',['dungeon','grave_area','ruin','tomb','underground'],['dark','desolate']],
    volcanic_region:['subtropical_volcanic',['cave','mountain','volcano'],['arid','rocky']],
    mountain_lake:['mountain_south',['mountain','lake_shore','cave'],['rocky'],'mountain_lake_water','interface'],
    extinct_volcano:['subtropical_volcanic',['volcano','mountain','cave'],['extinct','rocky']],
    dry_temperate_hills:['mountain_north',['hill','mountain','cave','land'],['arid','rocky']],
    subarctic_plain:['subarctic_plain',['plain','grassland','land'],['outside']],
    temperate_shallow_sea:['temperate_sea',['reef','marine','aquatic'],[]],
    remote_tropical_island:['tropical_island',['island','jungle','land','mountain'],[]],
    unpopulated_rolling_hill:['legacy_other',['hill','plain','land'],['outside']],
    dark_moist_underground:['mountain_north',['underground','cave'],['dark','moist','damp']],
    forested_ridge:['mountain_north',['forest','ridge','mountain','cave'],[]],
    broken_temperate_land:['legacy_other',['wasteland','broken_terrain','ravine','land','cave'],['rocky']],
    desert_crypt:['subtropical_desert',['desert','underground','tomb'],['dry','dark']],
    dim_aquatic:['temperate_wetland_lake',['aquatic','freshwater','cave'],['dimly_lit']],
    wild_temperate_shore:['temperate_sea',['coast','wilderness','aquatic'],'','temperate_wetland_river','interface'],
    tropical_reef:['tropical_sea_north',['marine','aquatic','reef'],[]],
    warm_hill:['subtropical_volcanic',['hill','land'],['outside']],
    deep_marine_cavern:['temperate_sea',['marine','aquatic','sea_bed','cave'],['dark']],
    arid_land:['tropical_desert',['land','desert','plain'],['arid']],
    underground_pool:['mountain_north',['underground','pool','aquatic','cave'],['dark']]
  };
  const namedOverrides={gnoll_lair:['temperate_mixed',['plain','grassland','open_region','meadow'],['outside']],githzerai_prime:['githzerai_buffer',['dungeon','grave_area','ruin','tomb','underground'],['dark','desolate']]};
  const oldAnchors=atlas.historical_anchors,oldBy=new Map(oldAnchors.map(a=>[a.id,a]));
  ck(oldAnchors.length===65&&oldBy.size===65&&Object.keys(P).length===42,'historical anchor set');
  ck(template.templates.every(t=>P[t.id]&&oldBy.has(t.id)),'template coverage');
  function center(box,ordinal=0){
    // Distinct deterministic display points, not physical territory footprints.
    const fx=.35+(ordinal%7)*.045,fy=.35+(Math.floor(ordinal/7)%7)*.045;
    return [box[0]+fx*(box[2]-box[0]),box[1]+fy*(box[3]-box[1])];
  }
  function interfacePoint(a,b,ordinal){
    ck(!!between(a.id,b.id),'anchor actual adjacent interface '+a.id+' '+b.id);
    const t=.35+(ordinal%7)*.045;
    if(near(a.box[2],b.box[0])||near(a.box[0],b.box[2])){
      const lo=Math.max(a.box[1],b.box[1]),hi=Math.min(a.box[3],b.box[3]);return [near(a.box[2],b.box[0])?a.box[2]:a.box[0],lo+t*(hi-lo)];
    }
    const lo=Math.max(a.box[0],b.box[0]),hi=Math.min(a.box[2],b.box[2]);return [lo+t*(hi-lo),near(a.box[3],b.box[1])?a.box[3]:a.box[1]];
  }
  const factFrom=(climate,terrain,conditions)=>{
    const c=climates.indexOf(climate);ck(c>=0,'anchor climate');
    const facts={climate:Object.fromEntries(climates.map(k=>[k,k===climate])),terrain:{},condition:{},plane:{prime:true}};
    facts.climate.cold=c<=1;facts.climate.warm=c>=3;
    for(const [k,[min,max]] of Object.entries(rangeConditions))facts.condition[k]=c>=min&&c<=max;
    for(const t of terrain)facts.terrain[t]=true;
    for(const t of ['desert','mountain'])if(!facts.terrain[t])facts.terrain[t]=false;
    // Dry, wet, shallow/deep, distance, human presence and occupancy are not
    // treated as closed-world negatives. A missing fact is genuinely unknown.
    for(const t of conditions)facts.condition[t]=true;
    return facts;
  };
  const checksForLiteral=(literal,facts)=>{
    const negative=literal.startsWith('!'),[axis,value]=(negative?literal.slice(1):literal).split(':');
    const atom={op:'atom',axis,value};
    return match(negative?{op:'not',arg:atom}:atom,facts);
  };
  const anchors=oldAnchors.map((a,ordinal)=>{
    const q=namedOverrides[a.id]??P[a.template??a.id];
    ck(!!q,'proposal '+a.id);
    const [faceId,featureTags,conditionTags,secondaryId,mode]=q,primary=F.get(faceId),secondary=secondaryId?F.get(secondaryId):null;
    ck(!!primary&&(!secondaryId||!!secondary),'valid host '+a.id);
    ck(!secondary||between(faceId,secondaryId),'linked features '+a.id);
    ck(primary.region===a.accounting_region_hint,'accounting parent '+a.id);
    const point=mode==='interface'?interfacePoint(primary,secondary,ordinal):center(primary.box,ordinal);
    ck(inside(point,primary.box)&&(!secondary||mode!=='interface'||inside(point,secondary.box)),'anchor horizontal containment '+a.id);
    // The layer constrains what can be claimed. Face terrain is an enclosing
    // complex, not an assertion that a cave, cloud and surface are the same place.
    let terr=[...featureTags];
    if(a.layer==='surface'||a.layer==='water_or_shore')terr=[...terr,...primary.terrain,...(secondary?.terrain??[])];
    const facts=factFrom(primary.climate,[...new Set(terr)],conditionTags||[]);
    const results=a.literals.map(literal=>({literal,state:checksForLiteral(literal,facts)}));
    const failed=results.filter(x=>x.state==='no_match').map(x=>x.literal),unknown=results.filter(x=>x.state==='unknown').map(x=>x.literal);
    const underlyingLayerHold=a.layer==='subsurface'||a.layer==='air'||a.layer==='water_or_shore';
    return {id:a.id,historical_template:a.template,source:files.atlas+'#historical_anchors:'+a.id,layer:a.layer,host_face:faceId,secondary_face:secondaryId??null,accounting_region:a.accounting_region_hint,
      point_mi:point,point_kind:underlyingLayerHold?'horizontal projection only':'candidate point; no site footprint',climate:primary.climate,elevation_class:primary.elevation,altitude_or_depth_m:null,
      design_features:featureTags,design_conditions:conditionTags||[],facts,compatibility:failed.length?'conflict':unknown.length?'partial_unknown':'all_template_literals_match',
      contradicted_literals:failed,unknown_literals:unknown,matched_literal_count:results.filter(x=>x.state==='match').length,
      layer_capacity_hold:underlyingLayerHold,territorial_occupancy_verified:false,physical_placement_verified:false};
  });
  const AN=new Map(anchors.map(a=>[a.id,a]));ck(AN.size===65,'unique anchor checks');
  // An actual point in a region is not proof that every historically associated
  // profile can live there. Re-evaluate original normalized V72 clauses.
  const clauses=new Map(habitat.clauses.map(r=>[r.habitat_id,r])),cross=new Map(crosswalk.crosswalk.map(r=>[r.id,r]));
  const pidToAnchor=new Map(Object.entries(atlas.historical_links.profiles_by_anchor).flatMap(([k,ids])=>ids.map(id=>[id,k])));
  ck(cross.size===693&&pidToAnchor.size===693,'full profile coverage');
  const profileChecks=[...cross.values()].map(p=>{
    const historicalAnchor=pidToAnchor.get(p.id),a=AN.get(historicalAnchor),clause=clauses.get(p.habitat_id);
    ck(!!clause&&historicalAnchor!==undefined,'profile clause/link '+p.id);
    const result=a?match(clause.expression,a.facts):historicalAnchor==='unrouted'?'unrouted':'nonplanetary_deferred';
    const alternatives=result==='no_match'?anchors.filter(t=>match(clause.expression,t.facts)==='match').map(t=>t.id):[];
    return {profile_id:p.id,profile_name:p.name,habitat_id:p.habitat_id,source_page:Number(p.page),source_field_status:p.source_status,
      clause_status:clause.status,historical_anchor:historicalAnchor,result,alternative_anchor_hints:alternatives,
      capacity_verified:false,placement_authority:'conditional table-clause screen only; no reassignment, prose or occupancy proof'};
  });
  // Source constraints as graph edges, with qualified scope. Do not silently turn
  // upper limits, encounter packing, ranges or overlaps into exclusion or area.
  const territoryRules=scope.spatial_reviews.map(r=>({id:r.evidence_id,subject:r.subject,printed_page:r.printed_page,
    semantic:r.semantic,verification:r.verification,interpretation:r.decision,
    source:files.scope+'#spatial_reviews:'+r.evidence_id,executable:false,status:'preserved; exact population allocation not attempted'}));
  ck(territoryRules.length===34&&new Set(territoryRules.map(r=>r.id)).size===territoryRules.length,'source territory review coverage');
  const spatialIndex=scope.routing.map(r=>({id:r.evidence_id,route:r.route,source_recheck:r.source_recheck,executable:false}));
  ck(spatialIndex.length===spatial.spatial_evidence.length,'complete spatial evidence routing');
  const geographicWitnesses=[];
  function circle(id,anchorId,radius,source,note){
    const a=AN.get(anchorId),f=F.get(a.host_face),p=a.point_mi;
    const clearance=Math.min(p[0]-f.box[0],f.box[2]-p[0],p[1]-f.box[1],f.box[3]-p[1]);
    const witness={id,anchor:anchorId,face:f.id,center_mi:p,radius_mi:radius,clearance_mi:clearance,
      footprint_fits:clearance+EPS>=radius,source,note,physically_verified:false};
    geographicWitnesses.push(witness);return witness;
  }
  geographicWitnesses.push({id:'aarakocra_local_reference',face:'aarakocra_hunt',area_sq_mi:F.get('aarakocra_hunt').area_sq_mi,source:'OBS-00080 / V97 AREA-001',footprint_fits:near(F.get('aarakocra_hunt').area_sq_mi,hunt)&&!!between('mountain_south','aarakocra_hunt'),note:'One conditional contiguous area adjoins mountain lake host; no prey proof or multiplication by groups.',physically_verified:false});
  circle('banshee_influence_reference','ruin_crypt',5,'OBS-00098 / V99','One conditional influence circle in reserved desolate legacy face; no productive area credited and no claim that all affected flora/fauna absent.');
  circle('kobold_clan_reference','kobold_lair',10,'OBS-00029 / V108 p214','One conditional clan footprint; denominator not entire tribe; vertical space and control unresolved.');
  circle('nixie_tribe_reference','nixie_lake',5,'OBS-00779 / V99','One upper reference projection fits lake; actual land/water fraction, family/tribe scope and occupancy unresolved.');
  circle('yeti_family_reference','arctic_land',15,'OBS-00871 / V99','Illustrative one-family foraging extent, not exclusive area or proof of prey availability.');
  geographicWitnesses.push({id:'githzerai_exclusion',face:'githzerai_buffer',area_sq_mi:F.get('githzerai_buffer').area_sq_mi,source:'V97 unlinked spatial context, p156',footprint_fits:null,note:'Plan barren legacy block separated from production; unknown many-miles radius cannot be certified; no production or inhabitant credit.',physically_verified:false});
  geographicWitnesses.push({id:'leviathan_basin_and_arctic',source:'OBS-00852 / OBS-00853 / V105 site binding',candidate_basins:['temperate_sea','tropical_sea_north'],migration_corridor:'subtropical_sea → temperate_sea → subarctic_sea → arctic_sea',footprint_fits:null,note:'Two candidate marine districts are connected, not proven distinct oceans/basins. No threshold or annual/depth/access proof. Arctic gathering capacity and attendants unresolved.',physically_verified:false});
  ck(geographicWitnesses.every(w=>w.footprint_fits===null||typeof w.footprint_fits==='boolean'),'all witness results explicitly reported');
  ck(near(F.get('aarakocra_hunt').area_sq_mi,10000),'hunting area reserved not newly charged');
  // Graph routing only: land paths exclude desolate influence envelopes; marine
  // paths are shared-edge connectivity, not navigability, actual distances,
  // supply sufficiency or physical route permissions.
  function path(start,end,medium,blocked=[]){
    if(!F.has(start)||!F.has(end)||F.get(start).medium!==medium||F.get(end).medium!==medium)return null;
    const queue=[[start]],seen=new Set([start,...blocked]);
    if(blocked.includes(start)||blocked.includes(end))return null;
    for(let i=0;i<queue.length;i++){
      const r=queue[i],last=r.at(-1);if(last===end)return r;
      for(const e of geoEdges){const next=e.from===last?e.to:e.to===last?e.from:null;if(next&&!seen.has(next)&&F.get(next).medium===medium){seen.add(next);queue.push([...r,next]);}}
    }return null;
  }
  const components=Object.fromEntries(['land','marine','freshwater'].map(medium=>{
    const remaining=new Set(faces.filter(f=>f.medium===medium).map(f=>f.id)),groups=[];
    while(remaining.size){
      const start=remaining.values().next().value;
      const group=[...remaining].filter(end=>path(start,end,medium));
      for(const id of group)remaining.delete(id);
      groups.push(group);
    }
    return [medium,groups];
  }));
  ck(components.land.length===2&&components.land.some(c=>c.length===1&&c[0]==='tropical_island'),'continent plus separated island');
  ck(components.marine.length===1,'connected assigned marine faces');
  ck(components.freshwater.length===3,'three freshwater systems');
  const blocked=['banshee_buffer','githzerai_buffer'];
  const access=atlas.historical_flows.map((f,i)=>{
    const from=AN.get(f.from)?.host_face??(f.from==='temperate_land'?'temperate_mixed':null),to=AN.get(f.to)?.host_face??null;
    const route=path(from,to,'land',blocked),vertical=AN.get(f.to)?.layer==='subsurface';
    return {id:'FLOW:'+i,from:f.from,to:f.to,source:files.atlas+'#historical_flows:'+i,from_face:from,to_face:to,face_path:route,
      status:!route?'no_horizontal_route':vertical?'horizontal_only_vertical_access_unresolved':'horizontal_graph_reachable',
      actual_distance_mi:null,transport_capacity_kg_year:null,resource_access_verified:false,quantity_recalculated:false};
  });
  const accessProposals=[
    ['farm_to_settlement','temperate_farm','temperate_settlement','land','V101 land→settlement / settlement→route; farming and city support inferred'],
    ['mine_to_fort','orc_mine','orc_fort','land','V101 subsurface→settlement; surface connection only'],
    ['marine_gathering','warm_marine','arctic_marine','marine','OBS-00852/OBS-00853; connectivity only, not viable migration']
  ].map(([id,from,to,medium,source])=>({id,from,to,source,from_face:AN.get(from).host_face,to_face:AN.get(to).host_face,face_path:path(AN.get(from).host_face,AN.get(to).host_face,medium,blocked),status:'candidate connectivity; no physical route/throughput',actual_distance_mi:null,transport_capacity_kg_year:null,resource_access_verified:false}));
  const adjacencyConstraints=[
    ['mountain_lake_water','mountain_south','mountain lake shore','V105 mountain_lake template'],
    ['mountain_south','aarakocra_hunt','hunting envelope adjacent to mountain host','OBS-00080, V97 AREA-001'],
    ['temperate_wetland_lake','temperate_wetland_river','freshwater lake-outlet','V101 land/freshwater interface; design connection'],
    ['temperate_wetland_river','temperate_sea','river mouth, fresh/salt transition','V105 wild_temperate_shore template'],
    ['tropical_lake','tropical_river','tropical lake outlet','V105 tropical_freshwater template; design connection'],
    ['tropical_river','tropical_sea_west','tropical river mouth','V101 physical context; design connection'],
    ['tropical_island','tropical_sea_west','island coastline','V105 remote_tropical_island template']
  ].map(([from,to,relation,source])=>({from,to,relation,source,constructed_shared_edge:!!between(from,to),physical_interface_verified:false}));
  ck(adjacencyConstraints.every(r=>r.constructed_shared_edge),'explicit topological constraints');
  const summary={face_count:faces.length,adjacency_edges:geoEdges.length,coast_edges:geoEdges.filter(e=>e.interface==='coast').length,
    freshwater_shore_edges:geoEdges.filter(e=>e.interface==='freshwater_shore').length,river_mouth_edges:geoEdges.filter(e=>e.interface==='river_mouth').length,
    anchor_count:anchors.length,anchor_statuses:Object.fromEntries(['all_template_literals_match','partial_unknown','conflict'].map(s=>[s,anchors.filter(a=>a.compatibility===s).length])),
    anchor_horizontal_points:anchors.length,layer_capacity_holds:anchors.filter(a=>a.layer_capacity_hold).length,
    historical_profile_clause_results:Object.fromEntries([...new Set(profileChecks.map(p=>p.result))].map(s=>[s,profileChecks.filter(p=>p.result===s).length])),
    geographic_witnesses_fit:geographicWitnesses.filter(w=>w.footprint_fits===true).length,geographic_witnesses_fail:geographicWitnesses.filter(w=>w.footprint_fits===false).length,geographic_witnesses_unresolved:geographicWitnesses.filter(w=>w.footprint_fits===null).length,
    inherited_flow_routes_found:access.filter(a=>a.face_path).length,resource_routes_verified:0,territorial_rules:territoryRules.length,spatial_evidence_refs:spatialIndex.length};
  return {version:'V119r',parent_commit:'e14aa8d5b07c3ca4faef2a0f4dba90ef22cfcd83',scope:'M1 Prompt 3; constructive horizontal geographic graph, all coordinates and relief candidate assumptions. No geometric closure on sphere, climate physics, actual inhabited areas, volumetric placement, ecological sustainability or complete simultaneous occupancy proof.',provenance,source_authority:'MM2E_1994 via existing catalogue and provenance-linked interpretations. No new image or prose verification.',
    objective:{option_a_permanent:true,active_scoped_requirements:files.scoped,unchanged:true},
    reference:{...atlas.reference,change_from_V119q_sq_mi:0,arranged_surface_sq_mi:assigned,unassigned_marine_reserve_sq_mi:reserve,actual_territorial_occupancy_sq_mi:null},
    assumptions,bands,faces,unlocated_reserve:{id:'marine_unassigned_reserve',area_sq_mi:reserve,medium:'marine',box:null,climate:null,capacity_verified:false,edges:[]},
    geographic_graph:{geometric_shared_edges:geoEdges,medium_connected_components:components,anchor_host_edges:anchors.map(a=>({from:a.id,to:a.host_face,relation:'candidate horizontal host',capacity_verified:false})),source_and_design_adjacency:adjacencyConstraints,source_context_edges:context.edges.map(e=>({...e,instantiated:false,interpretation:'historical requirement family; physical implementation not verified'})),inherited_connection_requirements:sites.connection_candidates.map(v=>({...v,capacity_verified:false,disposition:'retained for Prompt 4 and later; not routed here'}))},
    historical_anchors:anchors,profile_clause_screen:profileChecks,source_habitat_clause_index:habitat.clauses.map(c=>({id:c.habitat_id,status:c.status,expression:c.expression,eligibility:c.eligibility})),
    inherited_profile_habitat_overlays:habitat.profile_overlays.map(o=>({profile_ids:o.profile_ids,printed_page:o.printed_page,source_id:o.source_id,verification:o.verification,kind:o.kind,disposition:'retained; no fresh adjudication'})),
    inherited_prose_reviews:laterHabitat.records.map(r=>({profile:r.profile,pages:r.pages,context_status:r.context_status,verification:r.verification,disposition:'retained; no fresh adjudication'})),
    source_territory_constraints:territoryRules,inherited_v108_policy:{source:files.geography,source_review:geography.source_review,fixed:geography.fixed,alternatives:geography.alternatives,historical_assumptions:geography.assumptions,disposition:'Prior alternatives and source review retained; geometry and volume parameters not silently adopted as current placement'},spatial_routing_index:spatialIndex,geographic_witnesses:geographicWitnesses,
    access_graph:{historical_flows:access,other_candidate_links:accessProposals,excluded_land_faces:blocked,limitation:'Topological shared-edge paths only. No transport, travel time, depth, salinity, slope, clearance, scale-specific access or supply certificate.'},
    historical_site_obligations:sites.site_obligations.map(s=>({...s,disposition:'historical scope retained; not new census/geometry'})),
    nonplanetary_context_refs:atlas.historical_nonplanetary_contexts.map(p=>({id:p.id,capacity:null,connected:false})),
    summary,validation:{assertions_passed:checks,geographic_feasibility:'provisional constructive geometry only; all declared footprints and incompatible/unknown template or profile cases reported',forest_spatial_feasibility:atlas.validation.forest_spatial_feasibility,physical_placement_verified:0,global_census:null},
    holds:['Source context and model assumptions remain distinct; no new source review.','All anchor points are illustrative, including cave/cloud/underwater host projections; no capacity asserted.','Biotic exclusion distances, ordinary multi-basin scope, salinity, actual climate and relief, planetary closure and source conflicts unresolved.','Reserve unassigned. Food-access feasibility remains failed in prior cases; no new resource or overlap credit.','All Option A groups, profile/claim/encounter links and old research retained in V119q and upstream artifacts.']};
}

const out=REC+'v119r_geographic_constraints';
function svg(model){
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const col={forest:'#52774c',warm_land:'#759952',temperate_land:'#d6c58b',mountain:'#8b8782',wetland:'#8ca99c',wemic_steppe:'#c49b57',legacy_core:'#a0806e',cold_land:'#c8d7dc',desert:'#e1b275',ocean:'#548cba',cold_ocean:'#82adcc',freshwater:'#5fbfc9',marine_unassigned_reserve:'#b9c5cd'};
  const f=n=>n.toFixed(3),parts=['<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="940" viewBox="0 0 1440 940" role="img" aria-labelledby="title desc">','<title id="title">V119r provisional geographic arrangement</title>','<desc id="desc">Area-conserving planar witness; not a planetary map or verified habitat. Five bands, rectangular land and water faces, and separate unlocated marine reserve.</desc>','<rect width="1440" height="940" fill="#f7f5ef"/>','<g font-family="Arial, sans-serif" fill="#202f33">'];
  const txt=(x,y,s,size=16,attrs='')=>parts.push('<text x="'+x+'" y="'+y+'" font-size="'+size+'" '+attrs+'>'+esc(s)+'</text>');
  txt(32,42,'V119r  |  Provisional geographic constraint graph',29,'font-weight="bold"');
  txt(32,72,'Area-equivalent horizontal witness — all positions, climates and relief are design assumptions.',17);
  txt(32,96,'No globe closure, inhabited territory, actual habitat capacity or ecological feasibility established.',17);
  const minX=Math.min(...model.faces.map(v=>v.box[0])),maxX=Math.max(...model.faces.map(v=>v.box[2])),maxY=Math.max(...model.faces.map(v=>v.box[3]));
  const draw=(view,x,y,w,h,labels=false)=>{
    const scale=Math.min(w/(view[2]-view[0]),h/(view[3]-view[1])),px=z=>x+(z-view[0])*scale,py=z=>y+(z-view[1])*scale;
    const key='clip'+x;parts.push('<clipPath id="'+key+'"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/></clipPath><g clip-path="url(#'+key+')">');
    for(const v of model.faces){
      const [a,b,c,d]=v.box;if(c<view[0]||a>view[2]||d<view[1]||b>view[3])continue;
      parts.push('<rect x="'+f(px(a))+'" y="'+f(py(b))+'" width="'+f((c-a)*scale)+'" height="'+f((d-b)*scale)+'" fill="'+col[v.region]+'" stroke="#ffffff" stroke-width=".4"><title>'+esc(v.id+' • '+v.area_sq_mi.toFixed(2)+' mi²')+'</title></rect>');
    }
    for(const a of model.historical_anchors){
      if(a.id===a.historical_template||!a.historical_template)continue;
      const [u,v]=a.point_mi;if(u<view[0]||u>view[2]||v<view[1]||v>view[3])continue;
      parts.push('<circle cx="'+f(px(u))+'" cy="'+f(py(v))+'" r="'+(labels?2.7:2)+'" fill="'+(a.layer_capacity_hold?'#fff':'#222')+'" stroke="#222" stroke-width=".8"><title>'+esc(a.id+' ('+a.compatibility+')')+'</title></circle>');
    }
    parts.push('</g>');
    return {px,py,scale};
  };
  const main=draw([minX,0,maxX,maxY],32,127,890,748);
  for(const b of model.bands)txt(890,main.py((b.box[1]+b.box[3])/2)+4,b.climate,12,'text-anchor="end"');
  const F=new Map(model.faces.map(f=>[f.id,f]));
  for(const [id,label] of [['gibberling_forest','Gibberling forest budget'],['temperate_mixed','Temperate land'],['mold_wood','Mold forest budget']]){
    const b=F.get(id).box;txt(main.px((b[0]+b[2])/2),main.py((b[1]+b[3])/2),label, id==='wemic_range'?11:14,'text-anchor="middle" fill="#202f33" font-weight="bold"');
  }
  const wb=F.get('wemic_range').box,wx=main.px((wb[0]+wb[2])/2),wy=main.py((wb[1]+wb[3])/2);
  txt(wx,wy-7,'Wemic prey',11,'text-anchor="middle" font-weight="bold"');txt(wx,wy+6,'budget',11,'text-anchor="middle" font-weight="bold"');
  txt(32,895,'Rectangles preserve regional areas, not natural outlines. Dots mark named anchor projections; hollow = layer hold.',14);
  txt(32,918,'Unlocated reserve: '+model.unlocated_reserve.area_sq_mi.toFixed(3)+' mi² (not drawn or connected).',14);
  txt(955,129,'Regional budget legend',19,'font-weight="bold"');
  let yy=153;for(const [k,v] of Object.entries(col)){parts.push('<rect x="955" y="'+(yy-12)+'" width="15" height="15" fill="'+v+'" stroke="#69777b" stroke-width=".5"/>');txt(979,yy,k.replaceAll('_',' '),13);yy+=19;}
  txt(955,422,'Coastal detail (magnified)',19,'font-weight="bold"');
  const m=F.get('mountain_lake_water').box,r=F.get('temperate_wetland_river').box,bb=F.get('banshee_buffer').box;
  draw([Math.min(bb[0],m[0])-8,m[1]-10,12,r[3]+10],955,437,220,235,true);
  const r2=F.get('tropical_river').box,is=F.get('tropical_island').box;
  draw([-8,is[1]-10,is[2]+15,is[3]+10],1192,437,213,235,true);
  txt(955,687,'Mountain lake, legacy buffers,',12);txt(955,704,'wetland outlet',12);txt(1192,687,'Tropical river mouth and',12);txt(1192,704,'island in marine faces',12);
  txt(955,746,'Graph checks',19,'font-weight="bold"');
  const s=model.summary;let y=772;
  for(const line of [s.face_count+' faces / '+s.adjacency_edges+' shared-edge links',s.anchor_count+' anchors; '+s.layer_capacity_holds+' layer holds',s.anchor_statuses.all_template_literals_match+' template matches / '+s.anchor_statuses.partial_unknown+' partial / '+s.anchor_statuses.conflict+' conflicts',s.geographic_witnesses_fit+' local reference fits / '+s.geographic_witnesses_fail+' fail / '+s.geographic_witnesses_unresolved+' unresolved',s.inherited_flow_routes_found+' of 4 inherited flows connected horizontally','0 physically verified placements or resource routes']){txt(955,y,line,14);y+=22;}
  parts.push('</g></svg>');return parts.join('\n')+'\n';
}
const model=build(I),json=JSON.stringify(model,null,2)+'\n',visual=svg(model);
let negative=0;
function rejects(change,expected){const copy=structuredClone(I);change(copy);assert.throws(()=>build(copy),expected);negative++;}
rejects(i=>i.atlas.reference.area_sq_mi+=1,/complete surface plus reserve/);
rejects(i=>i.atlas.historical_anchors[1].id=i.atlas.historical_anchors[0].id,/historical anchor set/);
rejects(i=>i.atlas.historical_anchors[0].accounting_region_hint='impossible',/accounting parent/);
rejects(i=>i.scope.routing.pop(),/complete spatial evidence routing/);
rejects(i=>i.atlas.objective.option_a_permanent=false,/active objective/);
assert.equal(match({op:'not',arg:{op:'atom',axis:'terrain',value:'desert'}},{terrain:{}}),'unknown');negative++;
assert.equal(match({op:'not',arg:{op:'atom',axis:'terrain',value:'desert'}},{terrain:{desert:true}}),'no_match');negative++;
assert.ok(model.summary.anchor_count===65&&Object.values(model.summary.historical_profile_clause_results).reduce((a,b)=>a+b,0)===693);
if(process.argv.includes('--write')){writeFileSync(root(out+'.json'),json);writeFileSync(root(out+'.svg'),visual);}
else{assert.equal(readFileSync(root(out+'.json'),'utf8'),json,'JSON replay parity');assert.equal(readFileSync(root(out+'.svg'),'utf8'),visual,'SVG replay parity');}
console.log(JSON.stringify({version:model.version,...model.summary,assertions_passed:model.validation.assertions_passed,negative_regressions:negative,physical_placement_verified:0,replay:!process.argv.includes('--write')},null,2));
