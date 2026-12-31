"""R29: separate candidate, no active resource/identity or historical overwrite."""
import collections as C, contextlib, gzip, hashlib, heapq, io, json, math, runpy, sys
from pathlib import Path
R=Path('research/reconciliation')
def read(n):return json.loads(gzip.decompress((R/n).read_bytes()) if n.endswith('.gz') else (R/n).read_bytes())
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(n,x): (R/n).write_text(json.dumps(x,sort_keys=True,indent=2,allow_nan=False)+'\n')
def packed(n,x): (R/n).write_bytes(gzip.compress(json.dumps(x,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0))
PDF=Path(sys.argv[1])
with contextlib.redirect_stdout(io.StringIO()): prior=runpy.run_path('scripts/validate_specialized_resources_v121i.py')
G=prior['g'];tiles={t['tile_id']:t for t in G['tiles']};used=C.defaultdict(list,{t:[list(b) for b in v] for t,v in prior['used'].items()})
J=read('v121j_ordinary_detail.json.gz');I=read('v121i_specialized_detail.json.gz');T=read('v120t_resource_closure_ledger.json.gz')
P={p['id']:p for p in T['populations']};gp={p['id']:p for p in G['placements']}
S=G['surface_km2'];RADIUS=G['radius_km'];dist=prior['dist'];area=prior['V']['area']
def inter(a,b):
 c=[max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3])]
 return c if c[0]<c[2] and c[1]<c[3] else None
def subtract(a,b):
 p=inter(a,b)
 if p is None:return [a]
 x,y,X,Y=a;u,v,U,V=p
 return [z for z in ([x,y,u,Y],[U,y,X,Y],[u,y,U,v],[u,V,U,Y]) if z[0]<z[2] and z[1]<z[3]]
def center(a):return [(a[0]+a[2])/2,(a[1]+a[3])/2]
def far(a,p):return max(dist(p,[u,v]) for u in (a[0],a[2]) for v in (a[1],a[3]))
def free(t):
 b=[tiles[t]['box']]
 for x in used[t]:b=[p for q in b for p in subtract(q,x)]
 return b
def shape(b,n,p,contact=None):
 # Exact equal-area rectangle. Try aspect ratios and a position nearest the
 # gateway; enforce an actual shared coastline when requesting contact.
 if area(b)<n-1e-6:return
 la=math.asin(2*center(b)[1]-1);c=max(.04,math.cos(la))
 for aspect in (1,2,.5,4,.25,8,.125,16,.0625):
  dx=math.sqrt(n*aspect)/(2*math.pi*RADIUS*c);dy=n/S/dx
  if dx>b[2]-b[0]+1e-12 or dy>b[3]-b[1]+1e-12:continue
  x=min(max(p[0]-dx/2,b[0]),b[2]-dx);y=min(max(p[1]-dy/2,b[1]),b[3]-dy)
  if contact:
   ax,fixed,lo,hi=contact
   if ax==0:
    if abs(b[0]-fixed)<1e-10:x=b[0]
    elif abs(b[2]-fixed)<1e-10:x=b[2]-dx
    else:continue
    y=min(max(p[1]-dy/2,b[1],lo-dy+1e-11),b[3]-dy,hi-1e-11)
    if y<b[1]-1e-11 or min(y+dy,hi)<=max(y,lo):continue
   else:
    if abs(b[1]-fixed)<1e-10:y=b[1]
    elif abs(b[3]-fixed)<1e-10:y=b[3]-dy
    else:continue
    x=min(max(p[0]-dx/2,b[0],lo-dx+1e-11),b[2]-dx,hi-1e-11)
    if x<b[0]-1e-11 or min(x+dx,hi)<=max(x,lo):continue
  q=[x,y,x+dx,y+dy]
  if inter(q,b) and abs(area(inter(q,b))-n)<1e-5:yield q
def eligible(t):
 h=t.get('habitat','')
 return t['owner']=='H:reserved' and t['medium']=='land' and not any(k in h for k in ('uncredited_reservation','buffer','aarakocra_hunt','sprite_wood','elf_support'))
adj=C.defaultdict(list);coasts=C.defaultdict(list)
for e in G['edges']:
 for a,b,pa,pb in [(e['a'],e['b'],e['mid_a'],e['mid_b']),(e['b'],e['a'],e['mid_b'],e['mid_a'])]:
  if e['interface'] in ('land','shore_or_mouth'):adj[a].append((b,pa,pb,e['interface'],0 if e['axis']=='meridian' else 1,e['lo'],e['hi']))
  if e['interface']=='coast' and tiles[b]['owner']=='R14:uncredited':
   coasts[a].append((b,pa,pb,(0 if e['axis']=='meridian' else 1,pb[0 if e['axis']=='meridian' else 1],e['lo'],e['hi'])))
def routes(t,p,limit=600):
 if t not in tiles:return {}
 h=[(0.,t,tuple(p),())];out={}
 while h:
  d,a,pt,path=heapq.heappop(h)
  if a in out or d>limit:continue
  out[a]=(d,pt,path)
  for b,pa,pb,link,ax,lo,hi in adj[a]:
   if b in out or tiles[b]['medium']!='land':continue
   if tiles[a]['medium']!='land' and link!='shore_or_mouth':continue
   pa=list(pa);pb=list(pb);par=1-ax;pa[par]=pb[par]=min(max(pt[par],lo),hi)
   heapq.heappush(h,(d+dist(pt,pa),b,tuple(pb),path+((a,b,tuple(pa),tuple(pb),link),)))
 return out
def get_opts(n,t,p,band,mode='land',limit=250):
 # First actual land/shore path, including new coastal contact (not ocean crossing).
 best=routes(t,p,max(600,limit+100))
 opts=[]
 def add(tid,b,pt,off,path,annex,connected,contact=None):
  for q in shape(b,n,pt,contact):
   if contact and not (q[0]-1e-10<=pt[0]<=q[2]+1e-10 and q[1]-1e-10<=pt[1]<=q[3]+1e-10):continue
   # A path to a connected coastal annex runs via the shared edge.
   end=far(q,pt);opts.append((off+end,not connected,annex,tid,q,list(pt),off,list(path),contact))
 for a,(off,pt,path) in best.items():
  v=tiles[a]
  if mode=='land' and eligible(v) and v['band']==band:
   for b in free(a):add(a,b,pt,off,path,False,True)
  if mode=='land' or mode=='shelf':
   for sea,pa,pb,contact in coasts[a]:
    pa=list(pa);pb=list(pb);ax,fixed,lo,hi=contact;par=1-ax;pa[par]=pb[par]=min(max(pt[par],lo),hi)
    if tiles[sea]['band']!=band:continue
    for b in free(sea):
     add(sea,b,pb,off+dist(pt,pa),path+((a,sea,tuple(pa),tuple(pb),'new_land_coast_contact' if mode=='land' else 'shelf_coast_contact'),),mode=='land',True,contact)
 # Detached alternative, coordinates only. Do not infer a viable route.
 if not opts or min(z[0] for z in opts)>limit:
  for a,v in tiles.items():
   if v['band']!=band:continue
   if not ((mode=='land' and eligible(v)) or v['medium']=='marine_reserve'):continue
   for b in free(a):
    if area(b)<n-1e-5:continue
    nearest=[min(max(p[0],b[0]),b[2]),min(max(p[1],b[1]),b[3])]
    for q in shape(b,n,nearest):
     opts.append((far(q,p),True,mode=='land' and v['medium']=='marine_reserve',a,q,list(p),0.,[],None))
 # Prefer funded, connected, local land. Otherwise choose shortest connected
 # alternative before treating a disconnected rectangle as an island.
 return sorted(opts,key=lambda z:(z[1],z[0]>limit,z[0],z[2],z[3],z[4]))
def rows_for(model,src):
 return [r for r in src['rows_register'] if any(a['id']==model['id'] for a in r['allocations'])]
def anchor(m,rs):
 ti=m['tile']
 if ti not in tiles:return None,None
 p=m.get('point')
 if not p:
  rec=[gp[r['population_id']] for r in rs if r['population_id'] in gp and gp[r['population_id']]['tile']==ti and gp[r['population_id']].get('point')]
  p=rec[0]['point'] if rec else center(tiles[ti]['box'])
 return ti,p
def district(m,src,band_override=None,mode=None):
 n=m['required_area_km2'];rs=rows_for(m,src);t,p=anchor(m,rs)
 if t is None:
  # No placement for this inherited mandatory recipient: site only, never access.
  band=band_override or 'tropic';t='unplaced';p=[.11,.5]
 else:band=band_override or tiles[t]['band']
 mode=mode or ('shelf' if m.get('mode')=='native_polar' else 'land')
 limit=m.get('route_limit_km') or 250.
 # Polar farms require a usable producer climate. Move production comparator
 # to adjacent cold band, retaining the colder recipient and its route hold.
 if mode=='land' and band.startswith('polar'):band='cold'+band[-1]
 opts=get_opts(n,t,p,band,mode,limit)
 if not opts:return dict(id=m['id'],area_km2=n,status='unplaced_no_compatible_rectangle',tile=None)
 km,detached,annex,tid,b,gate,off,path,contact=opts[0];used[tid].append(b)
 # Real recipient spread, and all terminal points, not merely local origin.
 receptors={r['population_id']:gp[r['population_id']] for r in rs if r['population_id'] in gp and gp[r['population_id']].get('point')}
 terminals=m.get('terminal_groups',[]);spread=max([dist(p,x['point']) for x in receptors.values()]+[dist(p,x['original_camp']) for x in terminals]+[0.])
 missing=sorted({r['population_id'] for r in rs if r['population_id'] not in receptors})
 full=km+spread
 flags=[]
 if detached:flags.append('no_connected_route')
 if full>limit+1e-6:flags.append('funded_route_exceeded')
 if missing or t=='unplaced':flags.append('recipient_anchor_missing')
 if any(x['tile']!=t for x in receptors.values()):flags.append('cross_tile_recipient_routes_held')
 if terminals:flags.append('bullywug_terminal_acceptance_and_actual_shore_access_held')
 if m.get('water_surface_km2',0)>0 and mode!='shelf':flags.append('waterbody_depth_exchange_and_recipient_compatibility_held')
 if mode=='shelf':flags.append('seasonal_ice_and_productive_shelf_depth_held')
 if band!=tiles.get(t,{}).get('band'):flags.append('producer_climate_differs_from_recipient')
 if m.get('cave_volume_m3',0):flags.append('cave_shafts_ventilation_held')
 # Imported infrastructure remains explicit conditional costs, not magically installed.
 route_days=m.get('route_days_q')
 increment=[]
 if route_days and full>limit:
  old=max(1,math.ceil(2*limit/20));new=max(1,math.ceil(2*full/20))
  increment=[math.ceil(x/old)*max(0,new-old) for x in route_days]
 components=m.get('components_km2') or {'R27_integrated_local_footprint':n}
 # Preserve component quantities; map each one to disjoint strips inside site.
 sub=[];x=b[0]
 for j,(k,v) in enumerate(components.items()):
  if not v:continue
  dx=(b[2]-b[0])*v/n;z=[x,b[1],x+dx,b[3]];x+=dx
  sub.append(dict(id=m['id']+':'+k,component=k,area_km2=v,box=z))
 return dict(id=m['id'],tile=tid,box=b,area_km2=n,origin_tile=t,origin_point=p,band=band,mode=mode,
  annex=annex,converted_marine_reserve=annex,connected_route=not detached,route_path=path,gateway=gate,
  coast_contact=contact,offset_km=off,route_bound_km=km,recipient_spread_km=spread,total_route_bound_km=full,
  funded_limit_km=limit,extra_cart_days_q=increment,extra_forage_kg_q=[8*x for x in increment],extra_water_l_q=[40*x for x in increment],extra_worker_days_q=[2*x for x in increment],
  terminal_count=len(terminals),unplaced_recipients=missing,recipient_ids=sorted(receptors),flags=flags,
  status='local_geometry_and_route_bound' if not flags else 'geometry_only_conditional',subparcels=sub,
  support_residents=m.get('support',{}).get('cohort',{}).get('residents',0) if m.get('support') else m.get('new_residents',0),
  water_km2=m.get('water_surface_km2',0),water_medium='marine' if mode=='shelf' or 'marine_fish' in m['id'] else 'freshwater')
exp=[(m,I) for m in I['models'] if m.get('expansion_district')]+[(m,J) for m in J['models'] if m.get('expansion_district')]
# Place largest requirements first, reserving unique physical owners. For small
# sites choosing nearby land before detached land is deliberate, not a minimum.
import copy
base_used=copy.deepcopy(used);trials=[]
for label,key in [('largest_first',lambda a:(-a[0]['required_area_km2'],a[0]['id'])),
                  ('smallest_first',lambda a:(a[0]['required_area_km2'],a[0]['id'])),
                  ('tight_routes_first',lambda a:(a[0].get('route_limit_km') or 250.,a[0]['required_area_km2'],a[0]['id']))]:
 used=copy.deepcopy(base_used);ss=[district(m,src) for m,src in sorted(exp,key=key)]
 # Prefer more actually bounded routes, then connectivity, then additional
 # cart-days. This is a bounded search, not a minimum-area optimization.
 score=(sum('box'in x for x in ss),sum(x['status']=='local_geometry_and_route_bound' for x in ss),
        sum(x.get('connected_route',False) for x in ss),-sum(sum(x.get('extra_cart_days_q',[])) for x in ss if x.get('connected_route')))
 trials.append((score,label,ss,copy.deepcopy(used)))
score,selected_order,sites,used=max(trials,key=lambda x:x[0])
placement_trials=[dict(order=t[1],placed=t[0][0],local=t[0][1],connected=t[0][2],extra_cart_days_y=-t[0][3]) for t in trials]
print('placement trials',placement_trials,selected_order,flush=True)
print('R29 expansion sites',len(sites),'placed',sum('box'in s for s in sites),'local',sum(s['status']=='local_geometry_and_route_bound' for s in sites),flush=True)
print('flags',C.Counter(f for x in sites for f in x.get('flags',[])),flush=True)
print('connected',sum(x.get('connected_route',False) for x in sites),'within route',sum(x.get('total_route_bound_km',1e9)<=x.get('funded_limit_km',0) for x in sites),flush=True)
# Reuse the existing capacity solver: incremental freight only; original farm
# workforce and food obligations remain charged in their original ledgers.
from physical_supply_v120x import candidate
DAYS=[91,91,91,92]
freight=[]
for band in sorted({s.get('band') for s in sites if s.get('connected_route') and s.get('extra_cart_days_q')}):
 group=[s for s in sites if s.get('band')==band and s.get('connected_route') and s.get('extra_cart_days_q') and max(s['extra_cart_days_q'])>0]
 if not group:continue
 cart=[sum(s['extra_cart_days_q'][q] for s in group) for q in range(4)]
 # Additional road alignment is a conservative infrastructure bound, not
 # a certificate of legal/terrain easements. Include 2.5m width tracks.
 road=sum(max(0,s['total_route_bound_km']-s['funded_limit_km']) for s in group)
 road_days=road*(100/25+10)/4
 ext=[dict(other_forage=8*c,other_water=40*c) for c in cart]
 service=[2*c+road_days for c in cart]
 z=candidate('R29:freight:'+band,ext,service,cart,1e9,.65 if band.startswith('cold') else 1.)
 f=dict(id='R29:freight:'+band,band=band,districts=[s['id'] for s in group],extra_cart_days_q=cart,
        external_demand=ext,service_days_q=service,road_km_upper=road,road_area_km2=road*.0025,support=z)
 if z.get('area_pass') and z.get('result',{}).get('success'):
  n=z['exclusive_area_km2']+f['road_area_km2'];p=group[0]['origin_point'];t=group[0]['origin_tile']
  opts=get_opts(n,t,p,band,'land',250)
  if opts:
   km,detached,annex,tid,b,gate,off,path,contact=opts[0];used[tid].append(b)
   f.update(site=dict(id=f['id'],tile=tid,box=b,area_km2=n,annex=annex,band=band,mode='land',water_km2=0,
                      connected_route=not detached,route_bound_km=km,status='conditional_freight_depot_and_track_area_not_easement_certificate'))
  f['status']='conditional_incremental_capacity_not_depot_distribution_or_easement_certificate'
 else:f['status']='incremental_workforce_solver_failed'
 freight.append(f)
 print(f['id'],cart,z.get('cohort',{}).get('residents'),z.get('exclusive_area_km2'),flush=True)
# Physical reference placement for a unique creature, deliberately remote
# uncredited island rather than shared farmland. Minimum separation is a
# design assumption protecting mandatory settlements, not canon territory.
def spherical_box_min(p,b):
 lat=math.asin(2*p[1]-1)
 lo,hi=math.asin(2*b[1]-1),math.asin(2*b[3]-1)
 dx=min(abs(p[0]+k-min(max(p[0]+k,b[0]),b[2])) for k in (-1,0,1))
 a=math.sin(lat);c=math.cos(lat)*math.cos(2*math.pi*dx)
 angles=[lo,hi];candidate_lat=math.atan2(a,c)
 if lo<=candidate_lat<=hi:angles.append(candidate_lat)
 best=max(a*math.sin(v)+c*math.cos(v) for v in angles)
 return RADIUS*math.acos(min(1,max(-1,best)))
def isolated_reserve(id,n,band):
 candidates=[]
 land=[t for t in tiles.values() if t['medium']!='marine_reserve']
 for tid,t in tiles.items():
  if t['medium']!='marine_reserve' or t['band']!=band:continue
  for b in free(tid):
   for p in ([.80,center(b)[1]],[.90,center(b)[1]],center(b)):
    for q in shape(b,n,p):
     pt=center(q)
     sep=min(spherical_box_min(pt,z['box']) for z in land)
     # Previous allocations in source marine reserve also excluded; isolation
     # from settlements is not inferred from the longitude alone.
     for x in sites:
      if 'box' in x:sep=min(sep,spherical_box_min(pt,x['box']))
     if sep-far(q,pt)>100:candidates.append((sep-far(q,pt),tid,q))
 if not candidates:raise RuntimeError('no isolated reserve')
 sep,tid,q=max(candidates);used[tid].append(q)
 return dict(id=id,tile=tid,box=q,area_km2=n,annex=True,band=band,mode='land',water_km2=0,
             minimum_great_circle_separation_lower_bound_km=sep,status='conditional_new_island_not_old_anchor')
# Tarrasque, MM p339. No source mass or metabolic rate; explicit fantasy
# analogue, canonical ordinary + decadal extended active/dormant sequence.
# All numbers below are conditional assumptions, not a literal canon ration.
# Count solid food actually eaten separately from ecological disturbance.
trsite=isolated_reserve('R29:tarrasque_island',3600,'tempS')
mass=60000.;bmr=.293*mass**.75;active_rate=2*bmr;dormant_rate=.05*bmr
# 4 short awakenings, one exceptional decadal awakening, 12 year repeat.
events=[(0,10),(365,10),(730,10),(1095,10),(1460,101)]
cycle_days=12*365
sector_area=[100,100,100,100,900]
# Each event burns its own finite local reserve. 1300 km2 foraging patches,
# 2000 km2 protected source habitat, 300 km2 uncredited buffer/cave/water.
# Plant edible production 0.5t dry/km2/y; animal opening biomass 200kg/km2;
# quarter of the disturbed patch wildlife stock escapes to independent
# refuge or remains unavailable; no mandatory prey. 10% net natural surplus
# (after natural mortality, recruits + growth) in protected range supports
# immigration. Recovery uses a bounded annual net replacement cap.
refuge_area=2000.;patch_plant_density=1000.;patch_animal_density=200.
refuge_biomass=refuge_area*patch_animal_density
hist=[];total_energy=0.;total_plant=0.;total_animal=0.;peak_storage=0.
for i,(start,act) in enumerate(events):
 nxt=events[i+1][0] if i+1<len(events) else cycle_days
 sleep=nxt-start-act;assert sleep>0
 e=act*active_rate+sleep*dormant_rate
 plant=e*.8/7;animal=e*.2/6
 a=sector_area[i];plant_cap=a*patch_plant_density;animal_cap=a*patch_animal_density
 # 90% edible vegetation disturbance (including food), 75% animal
 # mortality/departure/consumption; unconsumed loss is not feed for others.
 plant_loss=.9*plant_cap;animal_loss=.75*animal_cap
 assert plant<=plant_loss and animal/.65<=animal_loss
 assert (plant+animal)/act<=mass*.02
 storage=sleep*dormant_rate/30
 assert storage<=.3*mass
 peak_storage=max(peak_storage,storage)
 hist.append(dict(event=i,start_day=start,active_days=act,dormant_days=sleep,area_km2=a,
                  food_energy_MJ=e,plant_dry_kg=plant,animal_edible_kg=animal,animal_live_removed_for_food_kg=animal/.65,
                  plant_capacity_kg=plant_cap,animal_capacity_kg=animal_cap,
                  plant_disturbance_kg=plant_loss,animal_disturbance_kg=animal_loss,
                  storage_fat_equiv_kg=storage))
 total_energy+=e;total_plant+=plant;total_animal+=animal
# Replay two 12-year cycles: recover each patch from actual finite input.
# Recruitment/growth is explicitly a biomass model (not a species-stage
# census certificate); refuge net replacement capped, no unexplained supply.
patches=[[e['plant_capacity_kg'],e['animal_capacity_kg']] for e in hist];tr_replay=[]
for year in range(24):
 p_open=[list(x) for x in patches];p_loss=[[0.,0.] for _ in hist]
 for e in hist:
  if year%12==e['start_day']//365:
   i=e['event'];assert patches[i][0]>=e['plant_disturbance_kg'] and patches[i][1]>=e['animal_disturbance_kg']
   loss=[e['plant_disturbance_kg'],e['animal_disturbance_kg']];p_loss[i]=loss
   patches[i]=[x-y for x,y in zip(patches[i],loss)]
 regain=[];refuge_available=.10*refuge_biomass
 for i,e in enumerate(hist):
  up=min(e['plant_capacity_kg']-patches[i][0],e['area_km2']*500)
  animal=min(e['animal_capacity_kg']-patches[i][1],e['animal_capacity_kg']*.20,refuge_available)
  refuge_available-=animal;patches[i][0]+=up;patches[i][1]+=animal;regain.append([up,animal])
 tr_replay.append(dict(year=year+1,opening=p_open,disturbance=p_loss,recovery=regain,closing=[list(x) for x in patches],
    refuge_open_kg=refuge_biomass,refuge_net_recruitment_kg=.10*refuge_biomass,refuge_export_kg=.10*refuge_biomass-refuge_available,
    refuge_other_density_regulation_kg=refuge_available,refuge_close_kg=refuge_biomass))
 # At the repeat boundary every sector is fully recovered.
 if year%12==11:
  assert all(abs(patches[i][0]-e['plant_capacity_kg'])<1e-6 and abs(patches[i][1]-e['animal_capacity_kg'])<1e-6 for i,e in enumerate(hist))
# Explicit catchment-water bound, no shared farm supply. 100mm/year net
# available precipitation over allocated catchment; 5% accessible.
trsite['water_km2']=1.;trsite['water_medium']='freshwater';trsite['relocates']='V114/local_19/stock';trsite['previous_anchor']=gp['V114/local_19/stock']
phys=read('v121e_physiology_detail.json.gz');previous_full=sum(x['reference_known_food_proxy_MJ'] for x in phys['global_population_periods'] if x['population_id']=='V114/local_19/stock');previous_resid=sum(x['remaining_kg']*7 for x in J['rows_register'] if x['profile']=='S0447' and x['remaining_kg']>1e-6)
tr=dict(id='R29:tarrasque_cycle',previous_full_proxy_MJ_y=previous_full,previous_residual_MJ_y=previous_resid,previous_provision_not_credited_MJ_y=previous_full-previous_resid,sensitivity_MJ_y=[.293*m**.75*(2*141+.05*(4380-141))/12 for m in (25000,100000)],source='MM p339 (50 ft long, omnivore; short 1–2 week wake intervals, prolonged decadal awakening, long underground dormancy and ~1:30 active:dormant); no source metabolic rate',
 site=trsite,source_length_ft=50,original_printed_page_image_verified=339,mass_kg=mass,bmr_MJ_day=bmr,active_MJ_day=active_rate,dormant_MJ_day=dormant_rate,active_days=sum(x['active_days'] for x in hist),
 dormant_days=sum(x['dormant_days'] for x in hist),cycle_days=cycle_days,events=hist,full_cycle_MJ=total_energy,annualized_MJ=total_energy/12,
 annualized_plant_dry_kg=total_plant/12,annualized_animal_edible_kg=total_animal/12,peak_fat_equiv_kg=peak_storage,
 area_components_km2={'disturbed_patches':sum(sector_area),'protected_refuge':refuge_area,'buffer_lair_watershed':299.,'surface_water':1.},
 cave_volume_m3=50000,catchment_km2=50.,accessible_water_l_y=50*1e6*.1*.05*1000,
 max_daily_water_l=mass*.04,
 # Separate native grass/litter forage compartment from tarrasque edible
 # plant standing stock. Exclude the largest disturbed sector every year;
 # no credit from damaged vegetation or mandatory animals.
 max_native_game_live_kg=(refuge_area+sum(sector_area))*patch_animal_density,
 game_forage_rate_kg_per_live_kg_day=.03,game_water_l_per_live_kg_day=.06,
 resident_undisturbed_forage_km2=refuge_area+sum(sector_area)-max(sector_area),
 game_forage_net_kg_km2_y=6000,forage_season_shares=[.15,.30,.35,.20],
 game_forage_seasons=[dict(q=q+1,demand_kg=(refuge_area+sum(sector_area))*patch_animal_density*.03*days,
   available_kg=(refuge_area+sum(sector_area)-max(sector_area))*6000*[.15,.30,.35,.20][q],
   water_l=((refuge_area+sum(sector_area))*patch_animal_density*.06+mass*.04)*days) for q,days in enumerate(DAYS)],
 replay=tr_replay,protected_stock_id='SUPPORT:R29:tarrasque:protected_native_game',
 assumption='Conditional 60 t large reptilian fantasy metabolic analogue; 2 basal active and 5% basal dormant, 2% live mass/day intake ceiling, 30 MJ/kg usable reserve; source supports episodic devastating omnivory, not exact territory/biomass. All sector damage and renewal are charged, no compulsory prey.',
 uncertainty='Protected game biomass renewal is a conditional mixed-wildlife aggregate; stage-specific rates, exact mass, source-devastation footprint, actual cave, durable ecological isolation and relocated anchor require confirmation.')
# Throat leech, MM219, 21 one-inch life stages. Conservatively reuse R28
# medicinal leech upper comparator 40g blood/individual/year, not 1kg/year.
# Natural drinking-water exposure of independently eligible nonhuman wild
# hosts is an explicit fictional ecology axiom (no captive humans or mandatory
# stocks). The model bounds total donor production and host stage replacement.
leechsite_m=dict(id='R29:throat_leech_pond',required_area_km2=12.02,tile=gp['ENCOUNTER/S0285:encounter']['tile'],
 point=gp['ENCOUNTER/S0285:encounter']['point'],route_limit_km=35,mode='land',components_km2={'native_breeding_range':12.,'pond':.02},
 water_surface_km2=.02)
leechsite=district(leechsite_m,{'rows_register':[]})
leechsite['conditional_relocation']='ENCOUNTER/S0285:encounter';leechsite['prior_anchor']=gp['ENCOUNTER/S0285:encounter'];leechsite['relocation_status']='one intact mandatory interval only; provisional new source-compatible pond; inherited anchor and dependent flows not retired'
leech_n=P['ENCOUNTER/S0285:encounter']['quantity'];leech_blood=leech_n*.04
leech=dict(id='R29:throat_leech_pond',source='MM p219; pools, lakes, streams; naturally taken in with drinking water; blood feeding. R28 40g/year medicinal-leech analogue is conservative for 1in organism, not measured this species.',site=leechsite,
 n=leech_n,reference_blood_kg_head_y=.04,sensitivity_kg_head_y=[.01,.08],required_blood_kg_y=leech_blood,full_MJ_y=leech_blood*3,
 host_stock_id='SUPPORT:R29:leech:independent_nonhuman_wild_hosts',adult=20,young=10,adult_kg=50,young_kg=20,
 annual_donor_capacity_kg=20*50*.04,renewable_forage_dry_kg_y=12*5000,annual_forage_dry_kg=1200*.03*365,
 catchment_km2=12.,available_water_l_y=12e6*.5*.01*1000,annual_host_water_l=(20*4+10*2)*365,
 pond_volume_m3=.02*1e6*1.5,
 stage_cycles=[dict(year=y,adults_open=20,young_open=10,adult_natural_loss=2,juvenile_natural_loss=2,maturation=2,
   uncredited_dispersal=6,births=10,adults_close=20,young_close=10) for y in (1,2)],
 assumption='Independent small wild ungulate hosts, naturally shared pond, finite nonlethal blood-feed analogue; actual leech attachment to these host species, seasonal exposure/return to water and exact life-stage recruitment unverified. No host injury/attrition credited as meat.',
 season=[dict(period=q+1,blood_kg=leech_blood*d/365,capacity_kg=40*d/365,forage_kg=1200*.03*d,water_l=100*d) for q,d in enumerate(DAYS)])
# Ordinary residual ledger: full tarrasque energy is annualized only for
# reconciliation, actual burst cycle above; no uncounted old supply assumed.
E={'RES:animal_edible':6.,'RES:forage_dry':7.,'RES:crop_dry':14.,'RES:fish_edible':5.}
rr=[]
for r in J['rows_register']:
 v=r['remaining_kg']*E[r['resource']];q=int(r['period'][-1])-1;ref=v;credit=0.;mechanism=None;status='unchanged'
 if r['profile']=='S0447' and v>1e-6:
  ref=tr['annualized_MJ']*DAYS[q]/365;credit=ref;mechanism=tr['id'];status='conditional_full_cycle_energy_not_physical_certificate'
 elif r['profile']=='S0285' and v>1e-6:
  ref=leech['full_MJ_y']*DAYS[q]/365;credit=ref;mechanism=leech['id'];status='conditional_donor_capacity_not_host_access_certificate'
 elif r['profile']=='S0370' and v>1e-6:
  status='held_cognition_conversion_and_live_developmental_identity'
 rr.append(dict(id=r['id'],profile=r['profile'],population_id=r['population_id'],period=r['period'],resource=r['resource'],
    parent_MJ=v,reference_MJ=ref,delta_MJ=ref-v,conditional_new_MJ=credit,remaining_MJ=ref-credit,mechanism=mechanism,status=status))
# Specialized source-index accounting: retain all exact IDs; don't sum
# nonadditive history or unlike units. Conditional mechanisms evaluated apart
# from historical references and still require compatible recipient/access.
non=I['nonordinary_index']
families={
 'RES:psionic_point':('finite_spell_energy','existing R27 120 trained adults, 5 PSP/spell level; explicit independent Border Ethereal access and training held'),
 'RES:psionic_feed_event':('finite_psionic_native_or_spell_service','source-specific eligible points and event conversion not known'),
 'RES:homewind_feed_event':('native_homewind','native Elemental Air location, finite seasonal event availability; excursions separately require bounded access'),
 'RES:mineral_meal_event':('rock_renewal','source meal cadence known; meal mass and source-specific mineral cycle uncertain'),
 'RES:mineral_food':('mineral_cycle','finite material stock/recycling needs exact consumed mass, return conversion and separate geology'),
 'RES:enchanted_metal':('finite_forge_enchantment','known ore/capital comparator; enchantment throughput and material losses unknown'),
 'RES:blood_game_point':('blood_donor_service','source game point not mass; no direct conversion or independent compatible donor evidence'),
 'RES:blood_food':('blood_donor_service','prior R28 conditional donor models preserved; these historical periods not additive; exact source coverage held'),
 'RES:brain_victim_equivalent':('owner_demography_hold','literal source allows brains of other creatures; equivalence not established'),
 'RES:humanoid_flesh':('owner_demography_hold','literal raw humanoid flesh; independently eligible renewable supply not established'),
 'RES:corpse_food':('eligible_nonmandatory_stock','no demographic exit or mandatory identity automatically eligible'),
 'RES:ventilation_air':('existing_ventilation_witness','historical satisfied numerical ventilation; actual caves/shafts held'),
 'RES:habitat_water':('local_water','round-trip extraction/flow and source-specific placement held'),
 'RES:maintenance':('maintenance_vs_manufacture','finite material and labour replacement, periodic rate unknown'),
 'RES:magical_dependency':('bounded_magic','specific renewable source, demand and service access not established'),
 'RES:fungal_substrate_dry':('renewable_substrate','prior R26/R27 organic allocation retained; no duplicate input; other exact scope held'),
 'RES:substrate_dry':('renewable_substrate','same stock conservation, exact residual unknown')}
idx=[]
for x in non:
 f,note=families.get(x['resource_id'],('source_diet_hold','cannot infer source-compatible resource or quantity from unknown row'))
 idx.append(dict(id=x['id'],population_id=x['population_id'],resource_id=x['resource_id'],period=x['period'],required=x['required'],
  inherited_satisfied=x['satisfied'],inherited_unmet=x['unmet'],disposition=x['disposition'],mechanism=f,note=note,new_certified_credit=0))
# Finite homewind native witness: monthly event access, NOT ordinary mass/
# wind energy assumed. Model 1 continuous native Wind supply location with
# distinct recipient events and no free Prime transport. Source duration
# cadence refers to time outside home plane; native location conditional.
pop='ENCOUNTER/S0130:encounter'
wind=dict(source='MM p101: feed on wind from native plane at least once per month; existing event count is a comparator',
 population_id=pop,required_events_y=sum(x['required'] for x in non if x['population_id']==pop and x['resource_id']=='RES:homewind_feed_event' and x['period'].startswith('Y1')),
 native_supply_capacity_events_y=24,site='Elemental Plane of Air: conditional native permanent wind catchment',
 event_cycle_months=list(range(1,13)),native_capacity_per_month=2,cycle_years=2,status='native periodic access conditional, off-plane encounters and reentry not certified; no historical credit')
# Galeb duhr eats granite every two/three months. Finite accessible rock
# turnover through natural denudation and local exposed bedrock. Rate is
# an axiom (not evidence), no resource taken from existing building quarries.
mineral=dict(source='MM p122: galeb duhr consumes rock (granite preferred), meal every 2–3 months; mass unknown.',
 meal_events_y=40,conditional_kg_per_meal=[10,100,1000],conditional_reference_kg_y=4000,
 exposed_rock_kg_km2_y=1000,reference_exposure_km2=4,upper_exposure_km2=40,
 status='accessible material throughput comparator; source meal mass, actual outcrop, waste return and long-run geological renewal held')
# The known specialized references receive separate *conditional* mapped
# numerical witnesses, never certified credits to unknown or historical rows.
# Native galeb duhr granite exposure, expanded from the 3-month reference
# to the shorter source-compatible 2-month interval. Finite geological
# reserve is not claimed as indefinitely renewed.
def native_site(id,pop,n,parts,mode='land'):
 old=gp.get(pop,{})
 m=dict(id=id,tile=old.get('tile','unplaced'),point=old.get('point'),required_area_km2=n,route_limit_km=35,
        mode=mode,components_km2=parts)
 x=district(m,{'rows_register':[]})
 x['conditional_recipient']=pop;x['previous_anchor']=old
 return x
rock_site=native_site('R29:galeb_duhr_rock','ENCOUNTER/S0157:encounter',6.,{'granite_exposure':6.})
mineral.update(site=rock_site,reference_headcount=P['ENCOUNTER/S0157:encounter']['quantity'],conservative_events_y=60,
 reference_meal_kg=100,short_interval_kg_y=6000,short_interval_exposure_km2=6,
 opening_exposed_rock_kg=6e6*.1*2700,annual_exposure_capacity_kg=6000,geological_stock_horizon_y=6e6*.1*2700/6000,
 cycle_years=[dict(year=y,accessible_open_kg=6000,new_exposure_kg=6000,food_kg=6000,accessible_close_kg=6000,
                  finite_bedrock_open_kg=6e6*.1*2700-(y-1)*6000,finite_bedrock_close_kg=6e6*.1*2700-y*6000) for y in (1,2)])
# A reversible setting conversion (game blood point has no physical mass in
# canon). Independent nonhuman native hosts, no opening mandatory stock,
# no demographic exits credited. No experimental biological claim.
mist_site=native_site('R29:vampiric_mist_native','ENCOUNTER/S0323:encounter',250.,{'exclusive_native_host_wetland':250.})
mist=dict(source='MM p254 vampiric mist needs fresh living blood, loses 1 HP/12h without feed, 2 blood HP restores 1; reference 6 individuals. Mass conversion explicitly conditional.',
 site=mist_site,headcount=P['ENCOUNTER/S0323:encounter']['quantity'],game_points_y=8760,kg_per_game_point=.1,
 range_kg_per_game_point=[.01,1.],required_blood_kg_y=876.,adult_hosts=100,young_hosts=50,adult_kg=300,young_kg=100,
 protected_stock_id='SUPPORT:R29:mist:independent_nonhuman_wild_herd',adult_annual_blood_capacity_kg=1200,
 annual_forage_dry_kg=35000*.03*365,annual_forage_capacity_kg=250*5000,
 annual_water_l=(100*30+50*10)*365,annual_local_water_capacity_l=250e6*.5*.01*1000,
 seasonal_forage_shares=[.10,.30,.40,.20],
 stage_cycles=[dict(year=y,adults_open=100,young_open=50,adult_loss=10,young_loss=10,maturation=10,dispersal=30,births=50,adults_close=100,young_close=50) for y in (1,2)],
 status='conditional game-to-mass and nonhuman host compatibility; no certification of actual living access or species lifecycle')
# Thought eaters: printed p341 permits spell absorption through the Border
# Ethereal, no Prime manifestation. Reuse the exact R27 812-resident support
# economy and seat its spell court at one Prime site and a co-located, separate
# Border Ethereal catchment. 90 slots/day supplies 6×72 PSP plus spill;
# 120 trained adults, 0.8 slot duty =96 slots/day. No protection mechanism
# or exclusive spell allocation assumed beyond declared conditional roster.
sp=I['nonordinary']['psionic'];psite=isolated_reserve('R29:thought_eater_spell_court',sp['support_economy']['exclusive_area_km2'],'tempS')
psite.update(mode='land',status='conditional_co_located_spell_court_no_caster_safety_certificate')
psych=dict(site=psite,plane='Border Ethereal',same_projection=center(psite['box']),support_residents=sp['support_economy']['cohort']['residents'],
 source='MM p341 transplanar feeding from Prime, 3 PSP/hour and 5 PSP per spell level. Border Ethereal survival only.',n=6,
 daily_required_points=432,daily_cast_slots=90,daily_slots_capacity=96,point_capacity_per_recipient=101,
 daily_open_per_recipient=101,daily_close_per_recipient=101,daily_consumed_per_recipient=72,daily_unused_per_recipient=3,
 two_year_slots=90*730,status='conditional source-compatible energy and synchronized daily feeding, safe selective spell absorption, training, and eligible access not yet certified; no intelligence drain credited')
# Attach known reference rows to exactly one of these mechanisms; a
# compatible numerical witness is not a new certified historical credit.
for x in idx:
 kind=x['resource_id']
 if x['required'] is None:continue
 if kind in ('RES:psionic_point','RES:homewind_feed_event','RES:mineral_meal_event','RES:blood_game_point'):
  x['conditional_reference_witness']={'RES:psionic_point':'R29:thought_eater_spell_court','RES:homewind_feed_event':'R29:native_homewind',
    'RES:mineral_meal_event':'R29:galeb_duhr_rock','RES:blood_game_point':'R29:vampiric_mist_native'}[kind]
# Owner-region accounting (at an aggregate, non-operational level).
owner=dict(I['owner_system']);owner['verified_eligible_supply']={'brain_equivalent_y':0,'humanoid_food_kg_y':0}
owner['mass_ratio_kg_per_brain_equivalent']=owner['grimlock_raw_flesh_proxy_kg_y']/owner['brain_reference_equivalents_y']
owner['opening_age_balance_equations']=['juvenile entries = juvenile exits + maturation','adult entrants = adult exits for each sex; no exits assumed eligible for food','adult count must stay exactly stipulated at the opening; stability is not implied by a headcount']
owner['constraint']='Without independently source-compatible eligible renewable flows, no mass or identity resource credit. The same aggregate resource cannot be credited twice. Headcounts alone cannot verify any annual flow; 100% reference demand remains held.'
# Preserve precedent planar footprints and keep them out of the planetary sum.
planar=dict(limbo_km2=G['planar_area_km2'],astral_km2=I['planar_area_km2'].get('Astral Plane'),
 earth_km2=I['planar_area_km2'].get('Elemental Plane of Earth'),models=[dict(id=m['id'],plane=m['plane'],area_km2=m['required_area_km2'],status=m['status']) for m in I['models'] if m.get('plane')],
 status='separate numerical conditional native economies; no Prime surface credit, actual planar location and access remain held')
all_sites=[x for x in sites if 'box'in x]+[f['site'] for f in freight if 'site'in f]+[trsite]+([leechsite] if 'box'in leechsite else [])+[x for x in (rock_site,mist_site,psite) if 'box'in x]
# Count only newly allocated reserve conversions. Land within reserved tiles
# is an exclusive allocation, not a new world surface; water conversion
# inside actual land is explicit. No uncredited slack treated as food.
base=C.Counter()
for t in tiles.values():base[t['medium']]+=t['area']
land=sum(s['area_km2']-s.get('water_km2',0) for s in all_sites if s.get('annex'))
shelf=sum(s['area_km2'] for s in all_sites if s.get('mode')=='shelf')
fresh=sum(s.get('water_km2',0) for s in all_sites if s.get('water_medium')=='freshwater')
salt_nursery=sum(s.get('water_km2',0) for s in all_sites if s.get('water_medium')=='marine' and s.get('mode')!='shelf')
water_on_land=sum(s.get('water_km2',0) for s in all_sites if s.get('mode')!='shelf' and not s.get('annex'))
water_on_reserve=fresh+salt_nursery-water_on_land
composition=dict(base);composition['land']+=land-water_on_land;composition['freshwater']+=fresh;composition['marine']+=shelf+salt_nursery;composition['marine_reserve']-=land+water_on_reserve+shelf
assert abs(sum(composition.values())-S)<1e-4
producer_register=[]
for n in ['v121f_giant_detail.json.gz','v121g_terrestrial_detail.json.gz','v121h_subterranean_detail.json.gz','v121i_specialized_detail.json.gz','v121j_ordinary_detail.json.gz']:
 source=read(n)
 for model in source['models']:
  if not model['status'].startswith('conditional_'):continue
  producer_register.append(dict(id=model['id'],source=n,source_sha256=sha(R/n),mode=model.get('mode'),plane=model.get('plane'),
    footprint_refs=[dict(tile=x['tile'],box=x['box']) for x in model.get('footprint',[])],
    expansion_ref=model.get('expansion_district',{}).get('id') if model.get('expansion_district') else None,
    status='historical_local_witness_retained_no_new_credit' if not model.get('expansion_district') else 'R29_positioned_expansion_no_duplicate_credit'))
# Earlier local accounts remain exclusive prior claims and their geometry
# is excluded exactly by the independent R27 validator. These are source
# references, not summed independent new stocks.
prior_geometry_refs={n:sha(R/n) for n in ['v120y_physical_geometry.json.gz','v120y_physical_detail.json.gz','v120z_ordinary_detail.json.gz',
 'v121a_creature_detail.json.gz','v121b_prey_detail.json.gz','v121c_subterranean_detail.json.gz','v121d_capacity_detail.json.gz','v121e_physiology_detail.json.gz']}
summary=dict(version='V121k',parent='05e4c7ab978b01381f99e38c9aaa015979b92eb8',active=False,baseline_changed=False,global_feasible=False,physical_global_verified=False,ready_for_R30=False,
 gravity_g=1,surface_km2=S,radius_km=RADIUS,source_sha256=sha(PDF),input_sha256={n:sha(R/n) for n in ['v120y_physical_geometry.json.gz','v121i_specialized_detail.json.gz','v121j_ordinary_detail.json.gz','v120t_resource_closure_ledger.json.gz']},
 ordinary_ids=len(rr),ordinary_positive_before=J['positive_after'],ordinary_positive_after=sum(x['remaining_MJ']>1e-6 for x in rr),
 ordinary_parent_MJ=sum(x['parent_MJ'] for x in rr),ordinary_delta_MJ=sum(x['delta_MJ'] for x in rr),ordinary_conditional_supply_MJ=sum(x['conditional_new_MJ'] for x in rr),ordinary_remaining_MJ=sum(x['remaining_MJ'] for x in rr),
 expansion_count=len(exp),expansions_positioned=sum('box'in s for s in sites),local_route_bound_count=sum(s['status']=='local_geometry_and_route_bound' for s in sites),connected_count=sum(s.get('connected_route',False) for s in sites),
 within_funded_bound_count=sum(s.get('total_route_bound_km',1e9)<=s.get('funded_limit_km',0) for s in sites),spatial_flags=dict(C.Counter(f for s in sites for f in s.get('flags',[]))),
 new_footprint_km2=sum(s['area_km2'] for s in all_sites),former_ocean_to_land_km2=land,new_shelf_km2=shelf,new_surface_water_km2=fresh,new_saltwater_nursery_km2=salt_nursery,placement_trials=placement_trials,selected_order=selected_order,composition_km2=composition,
 freight_capacity_modules=len(freight),freight_extra_cart_days_y=sum(sum(f['extra_cart_days_q']) for f in freight),freight_additional_residents=sum(f['support'].get('cohort',{}).get('residents',0) for f in freight),
 inherited_R27_R28_expansion_residents=I['expansion_residents']+J['new_support_residents'],
 producer_register_count=len(producer_register),specialized_conditional_known_reference_rows=sum('conditional_reference_witness' in x for x in idx),specialized_additional_support_residents=psych['support_residents'],specialized_indexed_rows=len(idx),specialized_unknown_rows=sum(x['required'] is None for x in idx),historical_physical_refs=J['physical_refs'],planar=planar,owner_status=owner['constraint'],specialized_known_Y1_reference={k:sum(x['required'] for x in non if x['resource_id']==k and x['required'] is not None and x['period'].startswith('Y1')) for k in sorted({x['resource_id'] for x in non if x['required'] is not None})})
detail=summary|dict(producer_register=producer_register,prior_geometry_refs=prior_geometry_refs,sites=sites,freight=freight,ordinary_rows=rr,tarrasque=tr,throat_leech=leech,specialized_index=idx,
 source_special_review_index=I['source_special_review_index'],source_special_route_index=I['source_special_route_index'],inherited_hold_index=I['inherited_hold_index'],inherited_dependency_ids=I['inherited_dependency_ids'],
 special_mechanisms=dict(homewind=wind,mineral=mineral,psionic=I['nonordinary']['psionic'],blood=I['nonordinary']['blood_capacity_bounds'],mist=mist,thought_eater=psych),owner=owner,
 yellow_musk=dict(source='MM printed p291–292; intelligence-draining plant; only man-sized humanoids become reproductive zombie stage; no source conversion from plant energy to cognition; no independent eligible host certificate.',status='held',ordinary_proxy_MJ=sum(r['remaining_MJ'] for r in rr if r['profile']=='S0370')))
packed('v121k_integrated_detail.json.gz',detail);save('v121k_integrated_candidate.json',summary|dict(detail_sha256=sha(R/'v121k_integrated_detail.json.gz')))
# Equal-area schematic; actual coordinates and ID labels provided in detail.
# Small allocations are emphasized with point markers, never area inflation.
def svgrect(b,color,stroke='none',opacity=1.):
 x,y,X,Y=b;return f'<rect x="{x*1200:.4f}" y="{(1-Y)*600:.4f}" width="{(X-x)*1200:.4f}" height="{(Y-y)*600:.4f}" fill="{color}" stroke="{stroke}" opacity="{opacity}"/>'
svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="685" viewBox="0 0 1200 685"><title>V121k conditional placement, not feasibility certificate</title><rect width="1200" height="685" fill="#f7f3e8"/>']
colors={'land':'#819e78','marine':'#6fadc1','marine_reserve':'#d1e6ef','freshwater':'#598fb7'}
for t in G['tiles']:svg.append(svgrect(t['box'],colors[t['medium']]))
for s in all_sites:
 col='#ca6d32' if s['status']!='local_geometry_and_route_bound' else '#24664e';svg.append(svgrect(s['box'],col,'#452d26'))
 pt=center(s['box']);svg.append(f'<circle cx="{pt[0]*1200:.3f}" cy="{(1-pt[1])*600:.3f}" r="2.4" fill="{col}" stroke="#fff" stroke-width=".7"/>')
svg.append('<text x="14" y="625" font-size="17" font-family="sans-serif">V121k — 26 million km² | equal-area schematic | conditional placements</text><text x="14" y="649" font-size="14" font-family="sans-serif">Green: inherited land; blue: water; orange: positioned but held; dark green: local route bound. Markers enlarged for visibility.</text><text x="14" y="670" font-size="13" font-family="sans-serif">Planetary geometry only; planar sites separate. No claim of global physical or ecological feasibility.</text></svg>')
(R/'v121k_integrated_map.svg').write_text('\n'.join(svg)+'\n')
print(json.dumps(summary,sort_keys=True),flush=True)
