"""R30: constructive local regional layout, separate from V120h and V121k.
Equal-area rectangular coastal precincts; no supply or identity credits.
"""
import collections as C, gzip, hashlib, json, math, sys
from pathlib import Path
R=Path('research/reconciliation')
def read(n):return json.loads(gzip.decompress((R/n).read_bytes()) if n.endswith('.gz') else (R/n).read_bytes())
def digest(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def packed(n,d):(R/n).write_bytes(gzip.compress(json.dumps(d,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0))
def save(n,d):(R/n).write_text(json.dumps(d,sort_keys=True,indent=2,allow_nan=False)+'\n')
G=read('v120y_physical_geometry.json.gz');K=read('v121k_integrated_detail.json.gz');I=read('v121i_specialized_detail.json.gz');J=read('v121j_ordinary_detail.json.gz');T=read('v120t_resource_closure_ledger.json.gz')
assert digest(sys.argv[1])==K['source_sha256']
S=G['surface_km2'];rad=G['radius_km'];D=[91,91,91,92]
def ar(b):return (b[2]-b[0])*(b[3]-b[1])*S
def lat(y):return math.asin(2*y-1)
def mer(a,b):return rad*abs(lat(a)-lat(b))
def par(a,b,y):return 2*math.pi*rad*math.cos(lat(y))*abs(a-b)
def overlap(a,b):return min(a[2],b[2])-max(a[0],b[0])>1e-12 and min(a[3],b[3])-max(a[1],b[1])>1e-12
models={m['id']:m for d in (I,J) for m in d['models'] if m.get('expansion_district')}
old={s['id']:s for s in K['sites']}; gp={p['id']:p for p in G['placements']}; pops={p['id']:p for p in T['populations']}
rec=C.defaultdict(set); rowids=C.defaultdict(set)
for d in (I,J):
 for r in d['rows_register']:
  for a in r['allocations']:
   if a['id'] in models:rec[a['id']].add(r['population_id']);rowids[a['id']].add(r['id'])
# Shared individuals must retain one gateway. Bullywug independent intervals
# are split rather than merging a whole pool into one receiving settlement.
groups=[]
for id in sorted(models):
 rs=rec[id]-{'ENCOUNTER/S0042:encounter'}; hit=[g for g in groups if rs & g[1]]
 ids=[id]
 for g in hit:ids+=g[0];rs|=g[1];groups.remove(g)
 groups.append((sorted(ids),rs))
assert max(len(g[0]) for g in groups)<=2
# Select unused ocean from the unchanged base globe. No pre-R30 producer
# footprint is removed; former R29 district boxes are NOT adopted.
reserve=[t for t in G['tiles'] if t['owner']=='R14:uncredited']
# Reserve all inherited selected footprint boxes, and R29 independent
# specialist sites even though their physical witnesses are still held.
def boxes(obj):
 if isinstance(obj,dict):
  if isinstance(obj.get('box'),list) and len(obj['box'])==4:yield obj['box']
  for v in obj.values():yield from boxes(v)
 elif isinstance(obj,list):
  for v in obj:yield from boxes(v)
historical_boxes=list(boxes([p for p in K['producer_register'] if not p.get('expansion_ref')]))+list(boxes([K['tarrasque'],K['throat_leech'],K['special_mechanisms']]))
occupied=historical_boxes[:]; sites=[]; blocks=[]; moved={}; camps=[]; infrastructure=[]
# Coastal islands of a moderate aspect ratio, in a declared local elevation
# mosaic: the inherited temperature band, separate ridge, drainage divide,
# wetland headwater or marine shelf, no arbitrary existing output credit.
def allocate(band,w,h):
 for t in sorted([t for t in reserve if t['band']==band],key=lambda t:-t['area']):
  b=t['box']; y0=b[1]+.003; y1=b[3]-.003
  if y0>=y1:continue
  my=(y0+y1)/2; scale=2*math.pi*rad*math.cos(lat(my))
  dx=w/scale;dy=w*h/S/dx
  # align to fixed grid, then try candidate slots. Open sea gaps retained.
  for y in [y0+i*(dy+.0005) for i in range(max(0,int((y1-y0)/(dy+.0005))+1))]:
   if y+dy>y1:continue
   for x in [b[0]+.002+i*(dx+.0005) for i in range(max(0,int((b[2]-b[0]-.004)/(dx+.0005))+1))]:
    box=[x,y,x+dx,y+dy]
    if box[2]>b[2]-.002:continue
    if not any(overlap(box,z) for z in occupied):
     occupied.append(box);return t['tile_id'],box
 raise ValueError((band,w,h))
def interp(box,u,v):return [box[0]+u*(box[2]-box[0]),box[1]+v*(box[3]-box[1])]
def slice_y(box,lo,hi):return [box[0],box[1]+lo*(box[3]-box[1]),box[2],box[1]+hi*(box[3]-box[1])]
# Approach: districts share an east-west riparian/coastal strip, with
# independent catchments on either side. Terrain is an explicitly declared
# setting axiom, not a measured physical Earth. Width/depth selected to
# minimize conservative north-south spine + east-west collector length.
for ids,rs in sorted(groups,key=lambda g:(-sum(old[x]['area_km2'] for x in g[0]),g[0])):
 band=old[ids[0]]['band'];assert all(old[x]['band']==band for x in ids)
 aa=[old[x]['area_km2'] for x in ids];total=sum(aa)
 # Wider common strip for 71 segregated wetland sites and native shelf coast.
 polar=ids==['R28:polar_native_shelf'];bully=ids[0].startswith('R28:bully-')
 width=math.sqrt(2*max(aa))
 native_area=max(0.25,width*.15) # exclusive shore/refuge gateway buffer, not total hunting territory
 if polar:native_area=width*2 # separate terrestrial haulout / seasonal ice margin 
 if bully:native_area=width*.4
 height=(total+native_area)/width
 tid,b=allocate(band,width,height)
 # Full-width central habitat strip and proportional productive lobes.
 current=0.; sub=[]
 for pos,id in enumerate(ids):
  if pos==1:current+=native_area
  z=slice_y(b,current/(total+native_area),(current+aa[pos])/(total+native_area))
  sub.append(z);current+=aa[pos]
 if len(ids)==1:strip=slice_y(b,total/(total+native_area),1)
 else:strip=slice_y(b,aa[0]/(total+native_area),(aa[0]+native_area)/(total+native_area))
 hub=interp(strip,.5,.5)
 block_id='R30:region:'+ids[0]
 blocks.append(dict(id=block_id,box=b,reserve_tile=tid,band=band,area_km2=ar(b),gateway_habitat_km2=ar(strip),gateway_box=strip,old_origins=sorted({old[x]['origin_tile'] for x in ids}),source_terrain=sorted({gp[p]['habitat_id'] for p in rs if p in gp}),climate='inherited latitude band; conditional maritime exposure, hill/wetland/headwater mosaic, local seasonal production rates unchanged; no validated circulation or new crop productivity',districts=ids))
 for p in sorted(rs):
  assert p not in moved
  pp=pops[p];pl=gp.get(p,{})
  moved[p]=dict(id=p,old_point=pl.get('point'),old_tile=pl.get('tile','unplaced'),new_point=hub,block=block_id,interval=pp['census_interval'],habitat=pp['habitat_id'],profile=next((r['profile'] for r in J['rows_register'] if r['population_id']==p),None),status='gateway placement only; native territory/canonical anchor and prior transfer reconciliation independently held')
 for id,z in zip(ids,sub):
  m=models[id];a=old[id];q=ids.index(id);gateway=[hub[0],z[3] if q==0 else z[1]]
  center=interp(z,.5,.5);latmid=(z[1]+z[3])/2
  # precise worst route along meridian and parallels. No diagonal travel
  # through water or hostile territory: two-stage producer collection/spine.
  cross=max(par(z[0],gateway[0],y) for y in (z[1],z[3],latmid))
  along=mer(z[1],z[3]);last=mer(gateway[1],hub[1]);bound=along+cross+last
  # A freshwater nursery or tidal inlet at the shore; strips follow
  # contour across the district. Staff track geometry allocated separately.
  comp=m.get('components_km2') or {('support_'+k):v for k,v in m['support']['own_area_components'].items()}
  if m['mode']=='connected_cave_food_web':
   comp=dict(comp,**{'organic_'+k:v for k,v in m['source_area_km2'].items()},watershed=m['catchment_km2'],waste_treatment=m['waste_treatment_km2'],source_depot_floor_km2=m['store_m3']/3/1e6,shaft_openings_km2=2*m['minimum_each_shaft_cross_section_m2']/1e6,workshop_woodland=m['capital']['woodland_km2'],workshop_ore_quarry=m['capital']['ore_lot_km2']+m['opening_stone_kg']/1e6)
  if abs(sum(comp.values())-ar(z))>1e-4:comp=dict(comp,other_protected_model_parcels=ar(z)-sum(comp.values()))
  assert min(comp.values())>=-1e-5
  parts=[];cum=0.
  for name,v in sorted(comp.items(),key=lambda kv:(kv[0] in ('nursery_water','tidal_exchange_basin'),kv[0])):
   if v<=1e-9:continue
   # reverse for second lobe, so coastal water components meet strip.
   lo=cum/ar(z);hi=min(1,(cum+v)/ar(z));pbox=slice_y(z,1-hi,1-lo) if q else slice_y(z,lo,hi)
   medium='marine' if name in ('exclusive_polar_shelf','tidal_exchange_basin') or (name=='nursery_water' and m['mode']=='marine_fish') else 'freshwater' if name=='nursery_water' else 'land'
   parts.append(dict(id=id+':'+name,component=name,box=pbox,area_km2=v,medium=medium));cum+=v
  tracks=sum(v for k,v in comp.items() if 'track' in k)
  # Collector routes are conceptual easements carved from paid track area,
  # not a second surface claim. 3 m paths, 3.5 km feeder spacing per R16.
  road_need=along+2*cross*max(1,math.ceil(along/3.5))
  road_area=road_need*.003
  road_budget=(m.get('support') or {}).get('own_capital',{}).get('road_km',0)
  # polar is a natural prey-access route, not cart transport.
  old_days=m.get('route_days_q') or m.get('cart_days_q'); factor=max(1,math.ceil(2*bound/20));oldfactor=max(1,math.ceil(2*m.get('route_limit_km',a['funded_limit_km'])/20))
  if old_days is None and m.get('input_kg_q'):
   old_days=[math.ceil(v/180)*oldfactor for v in m['input_kg_q']]
  if old_days is not None:
   # inherited trip counts are derived from original funded cart-days;
   # exact R28 gross and independent camp visit loads are used where present.
   if 'route_gross_kg_q' in m:
    trips=[math.ceil(v/180)+sum(g['loads_q'][j] for g in m.get('terminal_groups',[])) for j,v in enumerate(m['route_gross_kg_q'])]
   elif m.get('gross_delivery_kg_q'):trips=[math.ceil(v/180) for v in m['gross_delivery_kg_q']]
   elif m.get('input_kg_q'):trips=[math.ceil(v/180) for v in m['input_kg_q']]
   else:trips=[math.ceil(v/oldfactor-1e-10) for v in old_days]
   new_days=[t*factor for t in trips]
  else:trips=None;new_days=None
  terminals=[]
  if bully:
   gs=m['terminal_groups']
   for j,g in enumerate(gs):
    p=interp(strip,(j+.5)/len(gs),.5);d=par(hub[0],p[0],p[1]);terminal=dict(pool=g['pool'],start=g['start'],n=g['n'],point=p,block=block_id,distance_from_depot_km=d,loads_q=g['loads_q'],required_kg_q=g['required_kg_q'],acceptance='held; external cache delivery only')
    terminals.append(terminal);camps.append(terminal)
   if old_days is not None:
    bulk=[math.ceil(v/180)*factor for v in m['route_gross_kg_q']]
    new_days=[bulk[j]+sum(g['loads_q'][j]*max(1,math.ceil(2*g['distance_from_depot_km']/20)) for g in terminals) for j in range(4)]
  # For R27 conversions without recorded route_days, entire funded limit
  # and capacity are retained; cannot claim a verified fleet certificate.
  flags=[]
  if bound>a['funded_limit_km']+1e-6:flags.append('route_distance_exceeds_funded_limit')
  if old_days is None and not polar:flags.append('missing_exact_funded_trip_register')
  if new_days is not None and any(n>p for n,p in zip(new_days,old_days)):flags.append('cart_days_exceed_funded')
  extra_road=max(0.,road_need-road_budget,(road_area-tracks)/.003) if not polar else 0.
  road_extra_area=max(0.,road_area-tracks) if not polar else 0.
  # Existing R16 track/road balance: opening 100 worker-days/km over
  # 30 commissioning years (additional tracks only), annual maintenance 10 worker-days/km.
  # Natural dirt/gravel paths only; no bridges or imported material credit.
  extra_road_days=extra_road*(10+100/30)/4
  savings=[2*(a-b) for a,b in zip(old_days,new_days)] if new_days is not None else [0]*4
  # Reserve the additional easement from the newly allocated (otherwise
  # unproductive) gateway strip, not from producer field allocations.
  road_easement_paid=road_extra_area<=ar(strip)/(2*len(ids))+1e-8
  road_labour_paid=all(v>=extra_road_days-1e-7 for v in savings)
  lp=m.get('support') or {}
  slack=[max(0.,v-w['general_days']) for v,w in zip(lp.get('work',{}).get('general',[]),lp.get('result',{}).get('quarters',[]))] if lp else [0.]*4
  assert len(slack)==4
  infrastructure_days=[0.]*4
  if not polar and not (road_easement_paid and road_labour_paid):flags.append('collector_network_capital_shortfall')
  # Inland farm / cave districts use headwater or coast buffer; no native
  # habitat area automatically certified from this narrow terminal strip.
  water=m.get('fish')
  if water:
   flows=[w/(d*86400) for w,d in zip(water['water_m3_q'],D)]
   # gravity inlet at 0.5 m/s, 2x design factor; discharge oxygen budget
   oxygen=[w*.005 for w in water['water_m3_q']]
   x=dict(id=id,kind='native_shelf' if polar else 'tidal' if m['mode']=='marine_fish' else 'gravity_freshwater',volume_m3=water['volume_m3'],flow_m3_s_q=flows,channel_cross_section_m2=4*max(flows),dissolved_oxygen_capacity_kg_q=oxygen,oxygen_demand_kg_q=water['oxygen_kg_q'],exchange_m3_q=water['water_m3_q'],oxygen_pass=all(x>=y-1e-5 for x,y in zip(oxygen,water['oxygen_kg_q'])),engineering='5 mg/L usable oxygen drawdown; 0.5 m/s gravity flow, double peak section; native shelf uses diffuse flushing not engineered conduit',status='conditional hydraulic cross-section; intake, actual grades, channel construction and downstream treatment not certified')
   if m['mode']=='freshwater_fish':
    catch=comp['exchange_catchment'];inflow=[catch*100000*day/365 for day in D]
    x.update(exclusive_watershed_km2=catch,conditional_net_runoff_mm_y=100,gravity_flow_capacity_m3_q=inflow,water_balance_pass=all(a>=b-1e-5 for a,b in zip(inflow,water['water_m3_q'])),head_m=5,conditional_slope=0.005,source='Existing R28 net-runoff axiom: exclusive watershed and controlled gravity intake; no other consumer credited.')
   elif m['mode']=='marine_fish':
    basin=comp['tidal_exchange_basin'];inflow=[basin*2e6*day for day in D]
    x.update(tidal_basin_km2=basin,two_m_daily_exchange_m3_q=inflow,water_balance_pass=all(a>=b-1e-5 for a,b in zip(inflow,water['water_m3_q'])),source='Existing R28 two metre daily effective exchange; open coast access required.')
   else:
    x.update(productive_depth_m=m['productive_depth_m'],productive_volume_m3=m['oxygenated_volume_m3'],water_balance_pass=all(m['oxygenated_volume_m3']*.1*day>=v-1e-5 for day,v in zip(D,water['water_m3_q'])),source='Existing R28 diffuse shelf flushing at 0.1 volume/day; sea-ice leads and food access remain held.')
   if not polar:
    # Gravity feeder or naturally tidal inlet, separate opening works
    # and clearing days, natural unlined channel; no powered pumping.
    channel_length=1000 if m['mode']=='freshwater_fish' else 100
    opening=x['channel_cross_section_m2']*channel_length/1.5
    annual=channel_length/100*2
    cost=(opening/30+annual)/4
    infrastructure_days=[cost]*4
    x.update(channel_length_m=channel_length,opening_worker_days=opening,recurring_worker_days_y=annual,commissioning_years=30,seasonal_worker_days=cost,labour_screen=all(v+w-extra_road_days>=cost-1e-7 for v,w in zip(savings,slack)))
   infrastructure.append(x)
  cave=m.get('cave_volume_m3',0)
  if cave:
   # 4m galleries, 25m2 shafts; passive stack draft velocity 0.2m/s.
   # Ten exchanges/day is a conservative geometric design assumption,
   # gas-generation, excavation and air-quality balances still held.
   need=max(cave*10/86400,max(m.get('air_required_m3_s_q',[0])))
   section=max(need/.2,m.get('minimum_each_shaft_cross_section_m2',0))
   shaft_excavation=2*section*30
   floor=cave/4
   # Natural pre-existing chamber is a permissible fantasy geography
   # axiom, not a food/energy credit. Two shafts and a sloped floor;
   # quantify opening works separately; no imaginary perpetual ventilation.
   opening=shaft_excavation/1.5+floor/100
   recurring=(2*section+floor/1000)*4
   spare=sum(savings)+sum(slack)-4*extra_road_days
   cave_cost=(opening/30+recurring)/4
   infrastructure_days=[v+cave_cost for v in infrastructure_days]
   infrastructure.append(dict(id=id,kind='subsurface' ,volume_m3=cave,chamber_floor_m2=cave/4,air_m3_s=need,shaft_cross_section_m2=section,shaft_count=2,shaft_height_m=30,opening_excavation_m3=cave,opening_excavation_worker_days=cave/1.5,natural_cavern_alternative=dict(shaft_excavation_m3=shaft_excavation,opening_worker_days=opening,recurring_worker_days_y=recurring,annualized_opening_worker_days=opening/30,annual_released_worker_days_after_roads=spare,annual_labour_screen=all(v+w-extra_road_days>=cost-1e-7 for v,w,cost in zip(savings,slack,infrastructure_days)),seasonal_worker_days=cave_cost,conditional_floor_slope=.01,conditional_stack_delta_K=3,conditional_stack_velocity_m_s=.4*math.sqrt(2*9.81*30*3/285)),engineering='4m galleries; conditional ten air changes/day and 0.2m/s draft; 1.5m3/day excavation upper productivity; ventilation source, drainage, rock strength and excavation labour require certification',status='capacity requirement, no new credits'))
  sites.append(dict(id=id,block=block_id,band=band,box=z,area_km2=ar(z),components=parts,gateway=gateway,recipient_hub=hub,prior_origin=a['origin_tile'],recipient_ids=sorted(rec[id]),obligation_ids=sorted(rowids[id]),old_flags=a['flags'],road_spine=[gateway,[gateway[0],z[1] if q==0 else z[3]]],cross_collectors=math.ceil(along/3.5),route_upper_km=bound,funded_limit_km=a['funded_limit_km'],funded_cart_days_q=old_days,cart_days_q=new_days,tracks_km2=tracks,road_km=road_need,road_budget_km=road_budget,road_area_km2=road_area,additional_road_km=extra_road,additional_road_easement_km2=road_extra_area,additional_road_days_q=extra_road_days,cart_worker_days_saved_q=savings,unused_inherited_general_worker_days_q=slack,additional_infra_worker_days_q=infrastructure_days,infrastructure_labour_pass=all(v+w-extra_road_days>=c-1e-7 for v,w,c in zip(savings,slack,infrastructure_days)),road_easement_paid=road_easement_paid,road_labour_paid=road_labour_paid,flags=flags,terminals=terminals,mode=m['mode'],support_residents=a['support_residents'],status='conditional local geometry; gateway only, prior flows and native habitat not globally certified'))
# Earlier allocations to moved identities must be reconnected before any
# globally physical pass. Retain production and historical geographic IDs.
prior_links=[]
for path in sorted(R.glob('v12*_detail.json.gz')):
 if path.name not in ('v120z_ordinary_detail.json.gz','v121a_creature_detail.json.gz','v121b_prey_detail.json.gz','v121c_subterranean_detail.json.gz','v121d_capacity_detail.json.gz','v121e_physiology_detail.json.gz','v121f_giant_detail.json.gz','v121g_terrestrial_detail.json.gz','v121h_subterranean_detail.json.gz','v121i_specialized_detail.json.gz','v121j_ordinary_detail.json.gz'):continue
 d=read(path.name)
 for r in d.get('rows_register',[]):
  if r.get('population_id') not in moved and r.get('population_id')!='ENCOUNTER/S0042:encounter':continue
  for a in r.get('allocations',[]):
   if a['id'] not in models:prior_links.append(dict(source=path.name,obligation_id=r['id'],recipient=r['population_id'],producer=a['id'],kg=a.get('kg'),status='historical supply conserved; cross-region delivery after relocation needs re-certification'))
# All base audit rows stay present, with no claim that a relocated recipient
# loses its original required food or gets its old food delivered magically.
prior_links=list({(x['obligation_id'],x['producer']):x for x in prior_links}.values())
base_links=[]
for p in T['periods']:
 for d in p.get('demands',[]):
  if d.get('population_id') in moved or d.get('population_id')=='ENCOUNTER/S0042:encounter':base_links.append(dict(id=d['id'],recipient=d['population_id'],resource=d['resource_id'],period=p.get('id'),required=d['required']))
land=sum(x['area_km2'] for s in sites for x in s['components'] if x['medium']=='land')+sum(b['gateway_habitat_km2'] for b in blocks)
fresh=sum(x['area_km2'] for s in sites for x in s['components'] if x['medium']=='freshwater')
marine=sum(x['area_km2'] for s in sites for x in s['components'] if x['medium']=='marine')
assert abs(land+fresh+marine-sum(ar(b['box']) for b in blocks))<1e-4
assert len(sites)==65
d=dict(version='V121l',parent='V121k',active='V120h',surface_km2=S,radius_km=rad,gravity_g=1,source_sha256=K['source_sha256'],input_sha256={n:digest(R/n) for n in ('v120y_physical_geometry.json.gz','v120t_resource_closure_ledger.json.gz','v121i_specialized_detail.json.gz','v121j_ordinary_detail.json.gz','v121k_integrated_detail.json.gz')},districts=sorted(sites,key=lambda x:x['id']),regions=blocks,relocated_gateway_pools=sorted(moved.values(),key=lambda x:x['id']),bully_camps=camps,prior_transfer_holds=prior_links,base_demand_access_holds=base_links,infrastructure=infrastructure,area=dict(new_land_km2=land,new_freshwater_km2=fresh,new_protected_marine_km2=marine,former_uncredited_ocean_km2=land+fresh+marine,base_unchanged=True),support=dict(inherited_R27_R28_residents=sum(s['support_residents'] for s in sites),new_residents=0,extra_track_commissioning_years=30,unbuilt_R29_freight_comparator_excluded=K['freight_additional_residents']),held_specialized_rows=K['specialized_indexed_rows'],ordinary_remaining_MJ=K['ordinary_remaining_MJ'],physical_global_verified=False,global_feasible=False,notes=['Candidate local gateway geometry only. Native range, all relocated prior flows, construction funding and local environmental conditions remain explicit holds. R29 extra sites held separately, not granted credit.','No opening or replacement food, workforce, transport, infrastructure or ore credits beyond inherited models. Existing base geography unchanged; former R29 expansion positions superseded only as alternative.'])
packed('v121l_geographic_detail.json.gz',d)
manifest={k:v for k,v in d.items() if k not in ('districts','regions','relocated_gateway_pools','bully_camps','prior_transfer_holds','base_demand_access_holds','infrastructure')}
manifest.update(detail_sha256=digest(R/'v121l_geographic_detail.json.gz'),district_count=len(sites),region_count=len(blocks),local_geometry_count=len(sites),distance_pass_count=sum('route_distance_exceeds_funded_limit' not in s['flags'] for s in sites),funded_cart_pass_count=sum(s['cart_days_q'] is not None and 'cart_days_exceed_funded' not in s['flags'] for s in sites),flag_counts=dict(C.Counter(f for s in sites for f in s['flags'])),relocated_pools=len(moved),camp_count=len(camps),historical_transfer_hold_count=len(prior_links),base_demand_access_hold_count=len(base_links),infrastructure_count=len(infrastructure),road_unfunded_count=sum('collector_network_capital_shortfall' in s['flags'] for s in sites),extra_road_km=sum(s['additional_road_km'] for s in sites),extra_road_easement_km2=sum(s['additional_road_easement_km2'] for s in sites),cart_days_saved_y=sum(sum(s['funded_cart_days_q'] or [])-sum(s['cart_days_q'] or []) for s in sites),infrastructure_labour_failures=sum(not s['infrastructure_labour_pass'] for s in sites),infrastructure_worker_days_y=sum(sum(s['additional_infra_worker_days_q']) for s in sites))
save('v121l_geographic_candidate.json',manifest)
# Equal-area schematic, retain base geography. Color all new precincts by
# native area, not by claiming unallocated open ocean production.
def rect(b,fill,stroke='none'):
 return f'<rect x="{b[0]*1400:.3f}" y="{(1-b[3])*700:.3f}" width="{(b[2]-b[0])*1400:.3f}" height="{(b[3]-b[1])*700:.3f}" fill="{fill}" stroke="{stroke}" stroke-width=".6"/>'
svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="770" viewBox="0 0 1400 770"><rect width="1400" height="770" fill="#143548"/>']
for t in G['tiles']:svg.append(rect(t['box'],'#819267' if t['medium']=='land' else '#497d9e' if t['medium']=='freshwater' else '#254b62'))
for b in blocks:svg.append(rect(b['box'],'#b0d08a','#f8e8aa'))
for s in sites:
 for p in s['components']:svg.append(rect(p['box'],'#cdaa6e' if p['medium']=='land' else '#70b4dc' if p['medium']=='marine' else '#3fae9e'))
for b in blocks:
 svg.append(rect(b['gateway_box'],'#ffe8a0'))
svg.append('<text x="16" y="724" fill="white" font-family="sans-serif" font-size="19">V121l / R30 conditional equal-area local regions · ochre producers · yellow gateways · blue protected water</text><text x="16" y="748" fill="white" font-family="sans-serif" font-size="15">Base terrain retained. Native territories, historical freight links and construction not yet physically certified.</text></svg>')
(R/'v121l_geographic_map.svg').write_text('\n'.join(svg)+'\n')
print(json.dumps(manifest,indent=2))
