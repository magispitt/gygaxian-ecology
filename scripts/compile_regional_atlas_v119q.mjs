// V119q: reproduce an area-equivalent accounting atlas, not a physical world.
// Default is read-only parity; --write creates/replaces only V119q outputs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';

const REC='research/reconciliation/';
const files={
  bridge:REC+'v119p_regional_bridge.json',
  integrated:REC+'v119p_integrated_world.json',
  historical:REC+'v119f_encounter_world.json',
  base:REC+'v119g_ecological_audit.json',
  profiles:REC+'v119e_profile_placements.json',
  claims:REC+'v119e_claim_placements.json',
  encounter:REC+'v119f_encounter_groups.json',
  prides:REC+'v119e_wemic_prides.json',
  scoped:'data/scoped_requirements_v119o.json',
  forest:REC+'v119m_spatial_forest.json',
};
const outputPath=REC+'v119q_regional_atlas.json';
const visualPath=REC+'v119q_regional_atlas.svg';
const root=p=>new URL('../'+p,import.meta.url);
const raw=Object.fromEntries(Object.entries(files).map(([key,path])=>[key,readFileSync(root(path))]));
const inputs=Object.fromEntries(Object.entries(raw).map(([key,value])=>[key,JSON.parse(value)]));
const provenance=Object.fromEntries(Object.entries(files).map(([key,path])=>[key,{path,sha256:createHash('sha256').update(raw[key]).digest('hex')}]));
const sum=xs=>xs.reduce((s,x)=>s+x,0);
const EPS=1e-6; // square miles or schematic miles, not an ecological tolerance
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<EPS;
const uniq=xs=>new Set(xs).size===xs.length;
const area=b=>(b[2]-b[0])*(b[3]-b[1]);

const regions={
  forest:['Forest','land','resource_reservations_and_residual','#4b7953'],
  temperate_land:['Temperate land','land','mixed_budget_fixed_adjustment_not_separately_located','#a7ad6c'],
  warm_land:['Warm land','land','resource_reservations_and_residual','#789844'],
  wemic_steppe:['Wemic steppe','land','conditional_prey_and_range_budget','#c7a95e'],
  mountain:['Mountains','land','mixed_budget_no_subsurface_capacity','#8c8580'],
  wetland:['Wetland','land','mixed_budget_supply_not_habitat_confirmation','#80a99a'],
  desert:['Desert','land','mixed_budget','#dcba83'],
  cold_land:['Cold land','land','mixed_budget','#b8c8d2'],
  legacy_core:['Legacy core','land','inherited_geometry_reserve_not_allocated','#b5aca0'],
  ocean:['Ocean (warm/general proxy)','marine','conditional_marine_production','#397caa'],
  cold_ocean:['Cold ocean','marine','conditional_marine_production','#86bacd'],
  marine_unassigned_reserve:['Unassigned marine reserve','marine','unassigned_capacity_no_habitat_credit','#d1dce3'],
  freshwater:['Freshwater','freshwater','conditional_freshwater_budget','#6faecc'],
};

// Split a parent box proportionally. Use stable ordering; adjacency is graphical only.
function split(box,parts,axis){
  const total=sum(parts.map(x=>x.area_sq_mi));
  assert.ok(total>0&&parts.every(x=>x.area_sq_mi>0));
  let cursor=box[axis];const span=box[axis+2]-cursor;
  return parts.map((p,i)=>{
    const end=i===parts.length-1?box[axis+2]:cursor+span*p.area_sq_mi/total;
    const b=[...box];b[axis]=cursor;b[axis+2]=end;cursor=end;
    return {...p,box:b};
  });
}
function tile(box,parts){
  if(parts.length===1)return [{...parts[0],box}];
  const half=sum(parts.map(x=>x.area_sq_mi))/2;
  let best=1,acc=0,gap=Infinity;
  for(let i=1;i<parts.length;i++){acc+=parts[i-1].area_sq_mi;if(Math.abs(acc-half)<gap){gap=Math.abs(acc-half);best=i;}}
  const lists=[parts.slice(0,best),parts.slice(best)];
  const halves=split(box,lists.map(list=>({area_sq_mi:sum(list.map(x=>x.area_sq_mi)),list})),box[2]-box[0]>=box[3]-box[1]?0:1);
  return halves.flatMap(x=>tile(x.box,x.list));
}
function checkPartition(parent,children,ok){
  ok(close(sum(children.map(x=>x.area_sq_mi)),area(parent)),'partition area total');
  ok(uniq(children.map(x=>x.id)),'partition IDs');
  for(const [i,c] of children.entries()){
    const b=c.box;
    ok(b.length===4&&b.every(Number.isFinite)&&b[2]>b[0]&&b[3]>b[1],'valid box '+c.id);
    ok(close(area(b),c.area_sq_mi),'box area '+c.id);
    ok(b[0]>=parent[0]-EPS&&b[1]>=parent[1]-EPS&&b[2]<=parent[2]+EPS&&b[3]<=parent[3]+EPS,'box bounds '+c.id);
    for(const d of children.slice(0,i)){
      const overlap=Math.max(0,Math.min(b[2],d.box[2])-Math.max(b[0],d.box[0]))*
        Math.max(0,Math.min(b[3],d.box[3])-Math.max(b[1],d.box[1]));
      ok(overlap<EPS,'no overlap '+c.id+' / '+d.id);
    }
  }
}
function compile(I){
  let checks=0;
  const ok=(v,m)=>{assert.ok(v,m);checks++;};
  const {bridge,integrated,historical,base,profiles,claims,encounter,prides,scoped,forest}=I;
  ok(bridge.version==='V119p.1'&&scoped.version==='V119o'&&scoped.raw_catalogue_preserved===true,'versioned parents');
  const reference=bridge.scenarios.find(s=>s.name==='V119p_explicit_elf_ranks');
  const comparison=bridge.scenarios.find(s=>s.name==='V119o');
  const balance=bridge.scenarios.find(s=>s.name==='V119p_balanced_camps');
  const scenario=integrated.scenarios.find(s=>s.name==='explicit_elf_ranks');
  const g=base.scenarios.find(s=>s.name==='reference');
  const rank=integrated.modelAxes.rank.find(s=>s.id==='explicit_elf_ranks').area_delta;
  ok(reference&&comparison&&balance&&scenario&&g&&rank>0,'required scenarios');
  ok(scenario.feasibility==='not_demonstrated'&&bridge.validation.physical_placement_verified===0&&bridge.validation.global_census===null,'no placement or census credit');
  ok(bridge.scenarios.every(s=>Object.keys(s.regions).length===Object.keys(regions).length&&Object.keys(s.regions).every(k=>k in regions)),'all region keys');
  ok(close(reference.area_sq_mi,scenario.area_sq_mi),'integrated total');
  const records=Object.entries(regions).map(([id,[label,medium,kind,color]])=>{
    const old=historical.area_budgets[id]??0;
    const baseArea=g.regions[id]??0;
    const moves=bridge.moves.filter(s=>s.region===id).map(s=>({id:s.id,delta_sq_mi:s.delta,note:s.note}));
    const comparator=baseArea+sum(moves.map(m=>m.delta_sq_mi));
    const incremental=id==='forest'?rank:0;
    const area_sq_mi=reference.regions[id];
    ok(Number.isFinite(area_sq_mi)&&area_sq_mi>0,'positive '+id);
    ok(close(comparator,comparison.regions[id]),'bridge reconciliation '+id);
    ok(close(comparator+incremental,area_sq_mi),'reference reconciliation '+id);
    return {id,label,medium,kind,color,area_sq_mi,percent_of_surface:100*area_sq_mi/reference.area_sq_mi,
      inhabited_territory_area_sq_mi:null,physical_placement_verified:false,
      trace:{historical_v119f_sq_mi:old,v119g_base_sq_mi:baseArea,v119g_minus_v119f_sq_mi:baseArea-old,
        bridge_moves:moves,v119o_comparator_sq_mi:comparison.regions[id],
        v119p_reference_increment_sq_mi:incremental,v119p1_reference_sq_mi:area_sq_mi,
        change_since_v119f_sq_mi:area_sq_mi-old,balanced_camps_alternative_sq_mi:balance.regions[id]}};
  });
  ok(close(sum(records.map(r=>r.trace.historical_v119f_sq_mi)),historical.area_sq_mi),'old region total');
  ok(close(sum(records.map(r=>r.trace.v119g_base_sq_mi)),g.area_sq_mi),'historical base total');
  for(const s of bridge.scenarios){
    for(const m of ['land','marine','freshwater'])
      ok(close(sum(records.filter(r=>r.medium===m).map(r=>s.regions[r.id])),s.totals[m]),s.name+' '+m);
    ok(close(sum(Object.values(s.regions)),s.area_sq_mi),'scenario total '+s.name);
  }
  const by=new Map(records.map(x=>[x.id,x]));
  const land=reference.totals.land,marine=reference.totals.marine,fresh=reference.totals.freshwater,total=reference.area_sq_mi;
  const forestArea=by.get('forest').area_sq_mi,warmArea=by.get('warm_land').area_sq_mi;
  const gib=bridge.componentNotes.forest.gibberling_resource_sq_mi;
  const mold=bridge.componentNotes.warm_land.mold_resource_sq_mi;
  const sprite=bridge.moves.find(x=>x.id==='V119i:sprite:add').delta;
  const reserve=by.get('marine_unassigned_reserve').area_sq_mi;
  const forestResidual=forestArea-gib-rank-sprite;
  const warmResidual=warmArea-mold;
  const otherRegions=records.filter(r=>r.medium==='land'&&r.id!=='forest'&&r.id!=='warm_land');
  const otherRegionsArea=sum(otherRegions.map(x=>x.area_sq_mi));
  ok(close(gib,integrated.modelAxes.forest.find(x=>x.id==='regional_reference').area),'gibberling axis');
  ok(close(mold,integrated.modelAxes.mold.find(x=>x.id==='prior_mass').area),'mold axis');
  ok(close(forestArea-gib,bridge.componentNotes.forest.other_forest_sq_mi),'forest residual bridge');
  ok(close(warmResidual,bridge.componentNotes.warm_land.other_warm_land_sq_mi),'warm residual bridge');
  ok(forestResidual>0&&warmResidual>0,'positive residuals');
  ok(close(forestResidual+sprite+warmResidual+otherRegionsArea,integrated.other_land_sq_mi),'integrated residual land exact disaggregation');
  ok(close(gib+mold+rank+integrated.other_land_sq_mi,land),'land decomposition');
  ok(close(by.get('ocean').area_sq_mi+by.get('cold_ocean').area_sq_mi+reserve,marine),'marine no lost reserve');
  ok(close(land+marine+fresh,total),'surface total');
  const subparcels=[
    {id:'forest:gibberling_resource',region:'forest',label:'Gibberling food reservation',area_sq_mi:gib,kind:'resource_production_proxy',color:'#4b7953',source:'bridge.componentNotes.forest.gibberling_resource_sq_mi',status:'spatial access failed in earlier scenarios; exact reference not tested'},
    {id:'forest:sprite_proxy',region:'forest',label:'Sprite woodland proxy',area_sq_mi:sprite,kind:'inherited_geometric_proxy',color:'#9ab798',source:'bridge.moves[V119i:sprite:add]',status:'not actual occupied woodland'},
    {id:'forest:elf_rank_support',region:'forest',label:'Explicit elf-rank support',area_sq_mi:rank,kind:'resource_production_proxy',color:'#d0ddbd',source:'integrated.modelAxes.rank[explicit_elf_ranks].area_delta',status:'membership pricing not site capacity'},
    {id:'forest:remaining',region:'forest',label:'Other forest budget',area_sq_mi:forestResidual,kind:'residual_accounting_not_free_land',color:'#73996c',source:'reference forest less three separately recorded components',status:'not uninhabited or free land'},
    {id:'warm_land:mold_resource',region:'warm_land',label:'Mold-man food reservation',area_sq_mi:mold,kind:'resource_production_proxy',color:'#789844',source:'bridge.componentNotes.warm_land.mold_resource_sq_mi',status:'conditional proxy, no local placement'},
    {id:'warm_land:remaining',region:'warm_land',label:'Other warm-land budget',area_sq_mi:warmResidual,kind:'residual_accounting_not_free_land',color:'#b8c78c',source:'reference warm land less mold reservation',status:'not uninhabited or free land'},
  ];
  // One equal-area diagram frame; these coordinates are NEVER site coordinates.
  const width=Math.sqrt(total*2),height=total/width,frame=[0,0,width,height];
  const mediums=split(frame,[{id:'land',area_sq_mi:land},{id:'water',area_sq_mi:marine+fresh}],0);
  const water=split(mediums[1].box,[{id:'marine',area_sq_mi:marine},{id:'freshwater',area_sq_mi:fresh}],1);
  const compartments=[mediums[0],...water];
  checkPartition(frame,compartments,ok);
  const layout=compartments.flatMap(p=>{
    const rs=records.filter(r=>r.medium===p.id).map(r=>({id:r.id,area_sq_mi:r.area_sq_mi}));
    const result=p.id==='marine'?split(p.box,rs,1):tile(p.box,rs);
    checkPartition(p.box,result,ok);
    return result;
  });
  checkPartition(frame,layout,ok);
  const sublayout=[];
  for(const region of ['forest','warm_land']){
    const parent=layout.find(x=>x.id===region);
    const child=tile(parent.box,subparcels.filter(x=>x.region===region).map(x=>({id:x.id,area_sq_mi:x.area_sq_mi})));
    checkPartition(parent.box,child,ok);sublayout.push(...child);
  }
  // Historical anchors survive as indexed requirements, not occupied sites.
  const anchors=historical.sites.map(s=>{
    const historicLink=bridge.historical_anchor_register.find(x=>x.id===s.id);
    ok(historicLink?.region===s.region&&historicLink.layer===s.layer&&historicLink.prior_status===s.status,'anchor bridge '+s.id);
    const hint=s.region==='wetland_west'?'wetland':s.region;
    ok(by.has(hint)&&hint!=='marine_unassigned_reserve','anchor candidate parent '+s.id);
    return {id:s.id,layer:s.layer,historical_region:s.region,accounting_region_hint:hint,
      hint_status:'historical association only; not a placement or resource-access claim',
      historic_status:s.status,template:s.template??null,literals:s.literals,
      historical_note:s.note??null, // original historical context only; not reaffirmed population data
      historical_source:files.historical+'#sites:'+s.id,
      coordinate:null,territory_area_sq_mi:null,capacity_verified:false,
      access_verified:false,placement_status:'unplaced'};
  });
  ok(anchors.length===bridge.anchor_count&&anchors.length===65&&uniq(anchors.map(x=>x.id)),'complete unique anchors');
  const anchorIds=new Set(anchors.map(a=>a.id));
  ok(anchors.every(a=>a.template===null||anchorIds.has(a.template)),'all named templates retained');
  const planes=historical.planes.map(p=>({...p,capacity_verified:false,connection_verified:false}));
  ok(planes.length===18&&uniq(planes.map(p=>p.id))&&planes.every(p=>p.area_sq_mi===null),'plane contexts kept off surface');
  const allIds=new Set([...anchorIds,...planes.map(p=>p.id)]);
  const links=(rows,idField)=>rows.map(r=>({id:r[idField],historical_anchor:r.site,placement_status:'historical reference only'}));
  const historicalLinks={
    profiles:links(profiles,'profile'),claims:links(claims,'id'),encounter_profiles:links(encounter,'profile'),
    extra_context_profiles:profiles.filter(r=>r.extra_contexts.length).map(r=>({id:r.profile,contexts:r.extra_contexts})),
    wemic_prides:prides.map(p=>({id:p.id,tribe:p.tribe,prior_area_sq_mi:p.area_sq_mi,coordinate:null,placement_status:'historical layout retired; obligation carried forward'})),
  };
  for(const [key,rows] of Object.entries(historicalLinks)){
    ok(uniq(rows.map(r=>r.id)),'unique historical references '+key);
    if(['profiles','claims','encounter_profiles'].includes(key))ok(rows.every(r=>r.historical_anchor===null||allIds.has(r.historical_anchor)),'no dangling historical refs '+key);
  }
  ok(historicalLinks.extra_context_profiles.every(p=>p.contexts.every(c=>allIds.has(c))),'extra plane links');
  ok(profiles.length===693&&claims.length===271&&encounter.length===693,'historical reference denominators');
  ok(encounter.every(r=>profiles.some(p=>p.profile===r.profile)),'encounter profile coverage');
  ok(prides.length===240&&close(sum(prides.map(p=>p.area_sq_mi)),by.get('wemic_steppe').area_sq_mi),'wemic historical area retained without coordinates');
  ok(historical.flows.every(r=>(allIds.has(r.from)||by.has(r.from))&&allIds.has(r.to)),'historical flow endpoints');
  const byAnchor=rows=>Object.fromEntries([...new Set(rows.map(r=>r.historical_anchor))].map(id=>[id??'unrouted',rows.filter(r=>r.historical_anchor===id).map(r=>r.id)]));
  const linkIndex={
    status:'Historical references only; no new placement, membership, or source adjudication.',
    profiles_by_anchor:byAnchor(historicalLinks.profiles),
    claims_by_anchor:byAnchor(historicalLinks.claims),
    encounter_profiles_by_anchor:byAnchor(historicalLinks.encounter_profiles),
    extra_contexts_by_profile:Object.fromEntries(historicalLinks.extra_context_profiles.map(r=>[r.id,r.contexts])),
    wemic_pride_ids_by_tribe:Object.fromEntries([...new Set(prides.map(p=>p.tribe))].map(t=>[t,prides.filter(p=>p.tribe===t).map(p=>p.id)])),
    wemic_pride_geometry_status:'All 240 prior site IDs retained; previous box/center coordinates retired, no new geographic coordinates.',
  };
  const flows=historical.flows.map(f=>({...f,route:null,route_verified:false,capacity_verified:false,status_now:'historical conditional flow only; not reaffirmed or geographically routed'}));
  const forestFailed=forest.world_scenarios.filter(s=>!s.passes_all_group_quarters).length;
  ok(forestFailed===10&&forest.world_scenarios.length===10,'historical forest feasibility failures retained');
  ok(scenario.forest_test==='not_tested_for_this_exact_reservation','exact reference forest not tested');
  return {version:'V119q',parent_commit:'1817a91346a90d26d3b0de81417e4de13061bd4b',scope:'New area-equivalent regional accounting atlas; replaces V119f diagram arrangement only. No geographic adjacency, climate, census, territorial occupation, access or feasibility inferred.',source_registry:'MM2E_1994; inherited evidence only, no fresh image or source transcription review',provenance,
    objective:{option_a_permanent:true,active_register:files.scoped,scope:'No change to any source or encounter/settlement obligation; old V119f encounter links are historical, superseded in scope by V119o as applicable.'},
    reference:{name:reference.name,area_sq_mi:total,land_sq_mi:land,marine_sq_mi:marine,freshwater_sq_mi:fresh,radius_mi:scenario.radius_mi,delta_from_integrated_sq_mi:total-scenario.area_sq_mi,change_from_V119p1_sq_mi:0,historical_V119f_area_sq_mi:historical.area_sq_mi,change_from_V119f_pct:100*(total/historical.area_sq_mi-1),status:'conditional accounting only'},
    comparison_scenarios:bridge.scenarios.map(s=>({name:s.name,area_sq_mi:s.area_sq_mi,totals:s.totals,reference:s.name===reference.name,status:'mutually exclusive conditional accounting case'})),
    regional_allocations:records,subparcels,
    reconciliation:{land:{gibberling_resource_sq_mi:gib,mold_resource_sq_mi:mold,explicit_elf_ranks_sq_mi:rank,
      integrated_other_land_sq_mi:integrated.other_land_sq_mi,
      other_land_components:{forest_sprite_proxy_sq_mi:sprite,forest_remaining_sq_mi:forestResidual,warm_land_remaining_sq_mi:warmResidual,other_land_regions:otherRegions.map(r=>({id:r.id,area_sq_mi:r.area_sq_mi})),other_land_regions_sq_mi:otherRegionsArea},
      note:'Residual is already priced area, not new free land. V119h fixed adjustment retained within temperate budget without re-estimation or deduced footprint.'},
      water:{marine_production_sq_mi:marine-reserve,marine_unassigned_reserve_sq_mi:reserve,freshwater_sq_mi:fresh,note:'Reserve retained as separate unmapped capacity; no site or habitat assigned.'}},
    schematic:{type:'equal_area_nonoverlapping_rectangular_accounting_diagram',coordinate_system:'diagram miles, no physical coordinate system, direction or adjacency implied',frame,medium_compartments:compartments,region_boxes:layout,subparcel_boxes:sublayout},
    historical_anchors:anchors,historical_nonplanetary_contexts:planes,historical_links:linkIndex,historical_flows:flows,
    site_capacity:{inhabited_territory_area_sq_mi:null,actual_geographic_sites_placed:0,subsurface_volume:null,aquatic_depth_capacity:null,aerial_capacity:null,extraplanar_area:null,physical_placement_verified:0,global_census:null},
    summary:{regions:records.length,anchors:anchors.length,named_anchors:anchors.filter(a=>a.historic_status==='named_site_anchor').length,template_anchors:anchors.filter(a=>a.historic_status==='provisional_microhabitat').length,anchor_layers:Object.fromEntries([...new Set(anchors.map(a=>a.layer))].map(layer=>[layer,anchors.filter(a=>a.layer===layer).length])),plane_contexts:planes.length,historical_profile_refs:profiles.length,historical_claim_refs:claims.length,historical_encounter_profile_refs:encounter.length,historical_wemic_pride_refs:prides.length,historical_flow_refs:flows.length},
    validation:{arithmetic_and_reference_assertions:checks,forest_spatial_feasibility:{prior_cases:10,failed:forestFailed,exact_reference:'not tested'},feasibility:'not_demonstrated',physical_placement_verified:0,global_census:null},
    holds:['All source/scope holds retained; no new source adjudication.','No adjacency, elevation, climate, coast/island geometry, resource access or territorial exclusivity certified.','No inhabited territory area assessed; all anchors are historical hints only.','Marine reserve remains unassigned; depth and subsurface/air/plane capacities unquantified.','Historical routes and wemic pride coordinates retired, not silently transferred.','Ten forest spatial food tests failed; exact reference not tested.']};
}

const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const fmt=n=>Math.round(n).toLocaleString('en-US');
const pct=n=>n.toFixed(2)+'%';
function render(a){
  const {reference:R,schematic:S,reconciliation:C}=a;
  const by=new Map(a.regional_allocations.map(r=>[r.id,r]));
  const sub=new Map(a.subparcels.map(r=>[r.id,r]));
  const W=1440,H=964;
  const out=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="title desc">`,
    '<title id="title">Gygaxian Ecology V119q — provisional regional accounting atlas</title>',
    '<desc id="desc">Area-equivalent diagram of 13 regional budgets and their split resource reservations. The diagram is not geography. No inhabited territories or historical site coordinates have been assigned.</desc>',
    '<defs><pattern id="reserve" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#e0e8ed"/><path d="M-2 2L2 -2 M0 9L9 0 M7 11L11 7" stroke="#597382" stroke-width="1.3"/></pattern><pattern id="legacy" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#c2b9ac"/><path d="M0 8L8 0" stroke="#766f66" stroke-width="1"/></pattern></defs>',
    '<rect width="1440" height="964" fill="#f6f3ea"/>'];
  const rect=(x,y,w,h,fill,stroke='none',sw=1,extra='')=>out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`);
  const txt=(x,y,t,opt={})=>out.push(`<text x="${x}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-size="${opt.size??18}" font-weight="${opt.weight??400}" fill="${opt.fill??'#263b36'}" text-anchor="${opt.anchor??'start'}">${xml(t)}</text>`);
  const line=(x1,y1,x2,y2)=>out.push(`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#c3c5b6" stroke-width="1"/>`);
  const fill=r=>r.id==='marine_unassigned_reserve'?'url(#reserve)':r.id==='legacy_core'?'url(#legacy)':r.color;
  txt(36,40,'GYGAXIAN ECOLOGY / V119q',{size:14,weight:700,fill:'#65746a'});
  txt(36,81,'Provisional regional atlas',{size:36,weight:700});
  txt(36,112,'Area-equivalent accounting parcels — no physical geography or inhabited territories established.',{size:18,fill:'#56675d'});
  txt(1404,64,fmt(R.area_sq_mi)+' mi²',{size:34,weight:700,anchor:'end'});
  txt(1404,91,'same reference as V119p.1',{size:16,anchor:'end',fill:'#56675d'});
  line(36,130,1404,130);

  const x0=36,y0=163,mapW=918,mapH=459,k=mapW/S.frame[2];
  const coords=b=>[x0+b[0]*k,y0+b[1]*k,(b[2]-b[0])*k,(b[3]-b[1])*k];
  txt(x0,153,'Equal-area surface diagram',{size:14,weight:700});
  for(const b of S.region_boxes){
    const r=by.get(b.id),[x,y,w,h]=coords(b.box);
    rect(x,y,w,h,fill(r),'none',0);
    // Outlines are presentation only; layout areas live at full precision in the JSON.
    const child=S.subparcel_boxes.filter(s=>sub.get(s.id).region===r.id);
    if(child.length)for(const q of child){const c=sub.get(q.id);rect(...coords(q.box),c.color,'none',0);}
    rect(x,y,w,h,'none','#f6f3ea',1);
    if(w>125&&h>58){
      const light=['forest','warm_land','mountain'].includes(r.id);
      const f=light?'#ffffff':'#263b36';
      txt(x+(w<160?9:14),y+25,r.label,{size:w<160?15:19,weight:700,fill:f});
      txt(x+14,y+47,fmt(r.area_sq_mi)+' mi²',{size:15,fill:f});
      if(r.id==='forest')txt(x+14,y+69,'Includes gibberling food proxy',{size:13,fill:f});
      if(r.id==='warm_land')txt(x+14,y+69,'Includes mold-man food proxy',{size:13,fill:f});
      if(r.id==='temperate_land')txt(x+14,y+69,'Fixed adjustment retained',{size:13,fill:f});
    }
  }
  txt(x0,647,'Box positions, boundaries and shape are schematic only; not climate bands, coasts or routes.',{size:15,fill:'#59675b'});
  txt(x0,670,'Land '+pct(100*R.land_sq_mi/R.area_sq_mi)+'   /   Marine '+pct(100*R.marine_sq_mi/R.area_sq_mi)+'   /   Freshwater '+pct(100*R.freshwater_sq_mi/R.area_sq_mi),{size:16,weight:700});

  const tx=986;
  txt(tx,153,'Regional ledger',{size:20,weight:700});
  txt(1404,153,'mi² (rounded)',{size:14,fill:'#59675b',anchor:'end'});
  const regional=a.regional_allocations;
  for(const [i,r] of regional.entries()){
    const y=178+i*32;
    rect(tx,y-15,16,16,fill(r),'#637064',0.5);
    txt(tx+26,y-2,r.label,{size:16});
    txt(1404,y-2,fmt(r.area_sq_mi),{size:16,weight:700,anchor:'end'});
    line(tx,y+9,1404,y+9);
  }
  txt(tx,612,'TOTAL',{size:18,weight:700});
  txt(1404,612,fmt(R.area_sq_mi),{size:18,weight:700,anchor:'end'});
  txt(tx,645,'65 historical anchors · 0 physically placed',{size:15,weight:700});
  txt(tx,668,'18 nonplanetary contexts held separately.',{size:14,fill:'#59675b'});

  line(36,690,1404,690);
  const title=(x,t)=>txt(x,720,t,{size:19,weight:700});
  const ruleRow=(x,y,label,value,end)=>{txt(x,y,label,{size:15});txt(end,y,fmt(value),{size:15,weight:700,anchor:'end'});};
  title(36,'Forest allocation');
  for(const [i,s] of a.subparcels.filter(s=>s.region==='forest').entries()){rect(36,735+i*25,14,14,s.color,'#637064',0.5);ruleRow(58,748+i*25,s.label,s.area_sq_mi,446);}
  txt(36,868,'Warm-land allocation',{size:19,weight:700});
  for(const [i,s] of a.subparcels.filter(s=>s.region==='warm_land').entries()){rect(36,883+i*24,14,14,s.color,'#637064',0.5);ruleRow(58,896+i*24,s.label,s.area_sq_mi,446);}

  title(484,'Residual land reconciliation');
  ruleRow(484,748,'Other land (inherited integrated ledger)',C.land.integrated_other_land_sq_mi,930);
  ruleRow(484,775,'Other regional budgets',C.land.other_land_components.other_land_regions_sq_mi,930);
  ruleRow(484,801,'Forest: remaining + sprite proxy',C.land.other_land_components.forest_remaining_sq_mi+C.land.other_land_components.forest_sprite_proxy_sq_mi,930);
  ruleRow(484,827,'Warm land: remaining',C.land.other_land_components.warm_land_remaining_sq_mi,930);
  txt(484,864,'Residual budgets are already reserved.',{size:16,weight:700});
  txt(484,889,'They are not unallocated or uninhabited land.',{size:15,fill:'#56675d'});
  txt(484,915,'No territory acreage inferred.',{size:15,fill:'#56675d'});

  title(970,'Marine inset (magnified)');
  const marine=a.regional_allocations.filter(r=>r.medium==='marine');
  let mx=970;
  for(const r of marine){const ww=434*r.area_sq_mi/R.marine_sq_mi;rect(mx,736,ww,24,fill(r),'#f6f3ea',0.5);mx+=ww;}
  ruleRow(970,790,'Marine production proxy',C.water.marine_production_sq_mi,1404);
  ruleRow(970,816,'Unassigned marine reserve',C.water.marine_unassigned_reserve_sq_mi,1404);
  ruleRow(970,842,'Freshwater separate',C.water.freshwater_sq_mi,1404);
  txt(970,878,'Reserve has no assigned habitat or site.',{size:15,weight:700});
  txt(970,903,'Depth and circulation remain unverified.',{size:15,fill:'#56675d'});
  txt(970,928,'Prior spatial forest tests: 0/10 feasible.',{size:15,fill:'#915343'});
  out.push('</svg>');
  return out.join('\n')+'\n';
}

const result=compile(inputs);
// Negative regressions: demonstrate that accounting, history and feasibility
// tags cannot silently be altered while regenerating the atlas.
const rejectionCases=[
  ['lost marine reserve',I=>{delete I.bridge.scenarios[1].regions.marine_unassigned_reserve;}],
  ['changed forest budget',I=>{I.bridge.scenarios[1].regions.forest+=10;}],
  ['lost historical anchor',I=>{I.historical.sites.pop();}],
  ['dangling encounter anchor',I=>{I.encounter[0].site='missing_site';}],
  ['false feasibility promotion',I=>{I.integrated.scenarios.find(s=>s.name==='explicit_elf_ranks').feasibility='demonstrated';}],
  ['hidden forest failure',I=>{I.forest.world_scenarios[0].passes_all_group_quarters=true;}],
];
for(const [label,mutate] of rejectionCases){
  const test=structuredClone(inputs);mutate(test);
  assert.throws(()=>compile(test),{name:'AssertionError'},label);
}
assert.throws(()=>checkPartition([0,0,2,1],[
  {id:'a',area_sq_mi:1,box:[0,0,1,1]},
  {id:'b',area_sq_mi:1,box:[0.5,0,1.5,1]},
],(value,msg)=>assert.ok(value,msg)),/no overlap/);

const json=JSON.stringify(result,null,2)+'\n';
const svg=render(result);
const args=process.argv.slice(2);
assert.ok(args.length===0||(args.length===1&&args[0]==='--write'),'usage: node scripts/compile_regional_atlas_v119q.mjs [--write]');
if(args.includes('--write')){
  writeFileSync(root(outputPath),json);
  writeFileSync(root(visualPath),svg);
}else{
  assert.deepEqual(result,JSON.parse(readFileSync(root(outputPath),'utf8')),'atlas JSON parity');
  assert.equal(svg,readFileSync(root(visualPath),'utf8'),'atlas SVG parity');
}
console.log(JSON.stringify({version:result.version,assertions:result.validation.arithmetic_and_reference_assertions,reference:result.reference,summary:result.summary,negative_regressions_passed:rejectionCases.length+1,feasibility:result.validation.feasibility,forest:result.validation.forest_spatial_feasibility,mode:args.includes('--write')?'regenerated':'exact output parity'},null,2));
