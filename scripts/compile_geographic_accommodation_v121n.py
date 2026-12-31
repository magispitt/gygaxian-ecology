"""R32: integrate the existing equal-area geometry and retain every access obligation.
No resource creation, native-habitat or port-construction credit is inferred.
"""
import collections as C
import csv,gzip,hashlib,heapq,json,math,re,sys
from pathlib import Path
R=Path('research/reconciliation')
def load(n):return json.loads(gzip.decompress((R/n).read_bytes()))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
names=['v120y_physical_geometry','v120t_resource_closure_ledger','v121k_integrated_detail','v121l_geographic_detail','v121m_specialized_detail','v121d_capacity_detail','v121e_physiology_detail','v121f_giant_detail','v121g_terrestrial_detail','v121h_subterranean_detail','v121i_specialized_detail','v121j_ordinary_detail']
G,T,K,L,M,*stages=[load(n+'.json.gz') for n in names]
assert sha(sys.argv[1])==L['source_sha256']==M['source_sha256']
S=L['surface_km2'];radius=L['radius_km']
EPS=1e-11
def center(b):return [(b[0]+b[2])/2,(b[1]+b[3])/2]
def area(b):return S*(b[2]-b[0])*(b[3]-b[1])
def inter(a,b):
 c=[max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3])]
 return c if c[2]-c[0]>EPS and c[3]-c[1]>EPS else None
def minus(a,b):
 c=inter(a,b)
 if not c:return [a]
 x,y,X,Y=a;u,v,U,V=c
 return [q for q in ([x,y,u,Y],[U,y,X,Y],[u,y,U,v],[u,V,U,Y]) if q[2]-q[0]>EPS and q[3]-q[1]>EPS]
def lat(y):return math.asin(max(-1,min(1,2*y-1)))
def distance(p,q):
 # Meridian then parallel, both segments inside the attributed rectangle.
 return radius*(abs(lat(p[1])-lat(q[1]))+2*math.pi*math.cos(lat(q[1]))*abs(p[0]-q[0]))
def shared(a,b):
 # positive-length shared edge, including longitude seam
 for i in (0,1):
  j=1-i;lo=max(a[j],b[j]);hi=min(a[j+2],b[j+2])
  if hi-lo<=EPS:continue
  for u,v in ((a[i],b[i+2]),(a[i+2],b[i])):
   if abs(u-v)<EPS or (i==0 and abs(abs(u-v)-1)<EPS):
    p=[0.,0.];q=[0.,0.];p[i]=u;q[i]=v;p[j]=q[j]=(lo+hi)/2
    return p,q
 return None
regions={x['id']:x for x in L['regions']};tiles={x['tile_id']:x for x in G['tiles']}
pools={x['id']:x for x in L['relocated_gateway_pools']}
# At most one exclusive surface owner. Navigation is transit only, not resource credit.
obstacles=[x['box'] for x in L['regions']]
for x in K['producer_register']:
 if not x.get('expansion_ref'):
  obstacles.extend(p['box'] for p in x['footprint_refs'] if p.get('box'))
# R29 extra island sites remain excluded from transit where their boxes are recorded.
for x in (K.get('tarrasque',{}),K.get('throat_leech',{})):
 if x.get('site',{}).get('box'):obstacles.append(x['site']['box'])
 for key in ('box','island_box','footprint_box'):
  if isinstance(x.get(key),list) and len(x[key])==4:obstacles.append(x[key])
nodes={}
for t in G['tiles']:
 if t['medium']=='land':nodes[t['tile_id']]={'box':t['box'],'mode':'land','tile':t['tile_id']}
 elif t['medium'] in ('marine','marine_reserve'):
  ps=[t['box']]
  for b in obstacles:ps=[q for p in ps for q in minus(p,b)]
  for i,b in enumerate(ps):nodes['sea:'+t['tile_id']+':'+str(i)]={'box':b,'mode':'sea','tile':t['tile_id']}
for r in regions.values():nodes[r['id']]={'box':r['gateway_box'],'mode':'gateway','tile':r['reserve_tile']}
adj=C.defaultdict(list)
def speed(m):return 20 if m in ('land','gateway') else 60
def add(a,b,p,q):
 A=nodes[a];B=nodes[b]
 da=distance(center(A['box']),p);db=distance(q,center(B['box']))
 adj[a].append((da/speed(A['mode'])+db/speed(B['mode']),b,p,q))
keys=list(nodes)
for i,a in enumerate(keys):
 A=nodes[a]
 for b in keys[:i]:
  B=nodes[b]
  # no diagonal jumps, no gateway-to-gateway shortcuts
  if A['mode']==B['mode']=='gateway' or {A['mode'],B['mode']}=={'gateway','land'}:continue
  link=shared(A['box'],B['box'])
  if not link:continue
  p,q=link
  if A['mode']!='gateway' and not (A['mode']=='sea' and B['mode']=='land'):add(a,b,p,q)
  if B['mode']!='gateway' and not (B['mode']=='sea' and A['mode']=='land'):add(b,a,q,p)
def path(start,end,pt,recipient):
 costs={start:0};prev={};heap=[(0,start)]
 while heap:
  cost,a=heapq.heappop(heap)
  if cost!=costs[a]:continue
  if a==end:break
  for w,b,p,q in adj[a]:
   if cost+w<costs.get(b,float('inf')):
    costs[b]=cost+w;prev[b]=(a,p,q);heapq.heappush(heap,(cost+w,b))
 if end not in costs:return None
 chain=[];a=end
 while a!=start:
  b,p,q=prev[a];chain.append((b,a,p,q));a=b
 chain.reverse()
 legs=[]
 def leg(a,p,q):
  if p==q:return
  legs.append({'node':a,'from':p,'to':q,'km':distance(p,q)})
 leg(start,pt,center(nodes[start]['box']))
 for a,b,p,q in chain:
  leg(a,center(nodes[a]['box']),p);leg(b,q,center(nodes[b]['box']))
 leg(end,center(nodes[end]['box']),recipient)
 return legs
models={x['id']:x for x in stages[3]['models']}
# R25 original allocations, no replacement stock or added harvest.
groups=C.defaultdict(list)
for h in L['prior_transfer_holds']:
 p=pools[h['recipient']];groups[h['producer'],p['block']].append(h)
routes=[];links=[];days=[91,91,91,92];source_use=C.defaultdict(lambda:[0]*4);dest_use=C.defaultdict(lambda:[0]*4)
for (producer,block),hs in sorted(groups.items()):
 model=models[producer];f=model['footprint'][0];pt=center(f['box']);recipient=pools[hs[0]['recipient']]['new_point']
 legs=path(f['tile'],block,pt,recipient)
 rid='R32:route:'+str(len(routes)+1)
 delivered=[sum(h['kg'] for h in hs if 'Y1Q'+str(q+1)+'|' in h['obligation_id']) for q in range(4)]
 assert abs(sum(delivered)-sum(h['kg'] for h in hs))<1e-6
 route={'id':rid,'producer':producer,'block':block,'source_tile':f['tile'],'source_point':pt,'recipient_point':recipient,'legs':legs,'delivered_kg_q':delivered,'status':'no navigable path'}
 if legs is not None:
  by=C.Counter()
  for a in legs:by[nodes[a['node']]['mode']]+=a['km']
  qs=[]
  for q,d in enumerate(days):
   gross=delivered[q]/.9;loads=math.ceil(gross/180);sail=math.ceil(gross/10000)
   cart_source=loads*max(1,math.ceil(2*by['land']/20))
   cart_dest=loads*max(1,math.ceil(2*by['gateway']/20))
   sail_duration=math.ceil(2*by['sea']/60)+3
   voyage_days=sail*sail_duration
   # finite seasonal availability, weather and port assumptions. No carried-in stock or extra workers credited.
   fleet=math.ceil(voyage_days/max(1,math.floor(d*.8)))
   time_pass=(not sail or sail_duration<=math.floor(d*.8))
   source_use[producer][q]+=2*cart_source+4*voyage_days+math.ceil(gross/500)
   dest_use[block][q]+=2*cart_dest+math.ceil(gross/500)
   qs.append({'q':q+1,'gross_kg':gross,'delivered_kg':delivered[q],'loss_kg':gross-delivered[q],'source_cart_days':cart_source,'destination_cart_days':cart_dest,'voyages':sail,'round_trip_days':sail_duration,'ship_days':voyage_days,'ship_fleet_lower_bound':fleet,'minimum_ship_km_day_for_same_quarter':2*by['sea']/(math.floor(d*.8)-3),'crew_days':4*voyage_days,'time_pass':time_pass,'cart_forage_kg':8*(cart_source+cart_dest),'cart_water_L':40*(cart_source+cart_dest),'sea_crew_water_L':12*voyage_days,'sea_crew_food_MJ':40*voyage_days})
  route.update(distances_km=dict(by),quarters=qs,status='geometric corridor; labour/capital/port/seasonal screens separate')
 routes.append(route)
 for h in hs:links.append({**h,'route_id':rid,'geometric_route':legs is not None,'certified_delivery':False})
# Release old cart budget only for the rerouted cargo; keep other services reserved.
source_budget=[]
for producer,used in sorted(source_use.items()):
 m=models[producer];moved=[sum(x['delivered_kg_q'][q] for x in routes if x['producer']==producer) for q in range(4)]
 total=m['required']['RES:forage_dry']; old=m['route_days_q']
 release=[2*(old[q]-math.ceil((total[q]-moved[q])/.9/180)*math.ceil(2*m['route_limit_km']/20)) for q in range(4)]
 # Actual existing aggregate return-cart allowance, old remaining cargo conservatively retains ceil.
 source_budget.append({'producer':producer,'rerouted_kg_q':moved,'old_cart_days_q':old,'retained_kg_q':[total[q]-moved[q] for q in range(4)],'released_worker_days_q':release,'required_worker_days_q':used,'shortfall_worker_days_q':[max(0,a-b) for a,b in zip(used,release)],'capital_held':'ships, seaworthy timber, rigging, harbour, storage, maintenance and skills not funded by cart allowance'})
dest_budget=[]
for block,used in sorted(dest_use.items()):
 ds=[x for x in L['districts'] if x['block']==block and x['funded_cart_days_q'] is not None]
 release=[sum(x['cart_worker_days_saved_q'][q]-x['additional_road_days_q']-x['additional_infra_worker_days_q'][q]+x['unused_inherited_general_worker_days_q'][q] for x in ds) for q in range(4)]
 dest_budget.append({'block':block,'available_worker_days_q':release,'required_worker_days_q':used,'shortfall_worker_days_q':[max(0,a-b) for a,b in zip(used,release)],'capital_held':'cart fleet reallocation, actual port and terminal store not certified'})
# Source-backed habitat and mutually exclusive gateway subparcels. Reserve half as collector/road/shore commons.
sources={}
for file,key,name,hab in [('full_profiles.csv','stat_id','name','habitat_value'),('compact_profiles.csv','compact_id','creature_or_variant','climate_terrain')]:
 for p in csv.DictReader(open('data/'+file)):
  sources[p[key]]={'name':p[name],'source_page':p['printed_page'],'habitat':p[hab]}
byblock=C.defaultdict(list)
for p in pools.values():byblock[p['block']].append(p)
habitats=[]
for block,ps in sorted(byblock.items()):
 b=regions[block]['gateway_box'];width=(b[2]-b[0])/(2*len(ps))
 for i,p in enumerate(sorted(ps,key=lambda x:x['id'])):
  s=sources.get(p['profile'],{});cl=s.get('habitat','').lower();old=tiles.get(p['old_tile'],{'band':'unplaced'});band=regions[block]['band'];oldband=old['band'];patch=[b[0]+i*width,b[1],b[0]+(i+1)*width,b[3]]
  reasons=[]
  if not s:reasons.append('source lineage/association habitat not resolved')
  if re.search(r'arctic|polar',cl) and not band.startswith('polar'):reasons.append('strict polar climate not established')
  if re.search(r'tropical|subtropical',cl) and not (band=='tropic' or ('subtropical' in cl and band.startswith('warm'))):reasons.append('warm native climate not established')
  if oldband!=band:reasons.append('changed latitude band; seasonal temperature and production compatibility need joint validation')
  if re.search(r'underground|subterranean|cave|cavern',cl) or 'under' in p['habitat']:reasons.append('connected cave/refuge volume and air/water not assigned')
  if re.search(r'ocean|sea|marine|freshwater|aquatic|water|swamp|marsh|wetland',cl) or re.search(r'water|marine|wetland',p['habitat']):reasons.append('connected native water, depth, flow or wetland catchment not assigned')
  if re.search(r'limbo|astral|plane',cl) or 'plan' in p['habitat']:reasons.append('plane/Prime identity branch and native access not verified')
  if re.search(r'forest|jungle|wood|mountain|hill|desert|grass|plain',cl):reasons.append('native terrain, movement and territory not certified by gateway strip')
  reasons.append('exclusive gateway patch is not a native territory/association certificate')
  habitats.append({**p,'source':s,'old_band':oldband,'proposed_band':band,'exclusive_gateway_patch':patch,'patch_km2':area(patch),'reasons':reasons,'native_placement_pass':False})

from physical_supply_v120x import candidate
local_alternatives=[]
annexes=[]
for route in routes:
 block=regions[route['block']];gbox=block['gateway_box'];b=block['box'];src=tiles[block['reserve_tile']]['box']
 # solve backwards at a conservative 80% regional yield, local 10 km return carts.
 qkg=route['delivered_kg_q'];cart=[math.ceil(z/.9/180) for z in qkg]
 ext=[dict(other_forage=z/.9+8*c,other_water=40*c) for z,c in zip(qkg,cart)]
 m=candidate(route['id']+':local_replacement',ext,[2*c for c in cart],cart,1e9,.8)
 place=None
 if m.get('area_pass'):
  a=m['exclusive_area_km2']
  # Try adjacent continuation along either side of gateway, not its existing footprint.
  for x,y,X,Y in ([b[2],gbox[1],src[2],gbox[3]],[src[0],gbox[1],b[0],gbox[3]],[gbox[0],b[3],gbox[2],src[3]]):
   if X-x<=EPS or Y-y<=EPS:continue
   if S*(X-x)*(Y-y)<a:continue
   # Compact annex, centered on the existing gateway rather than extending to remote reserve edge.
   if abs(y-b[3])<EPS:
    w=min(X-x,math.sqrt(a)/(2*math.pi*radius*max(.1,math.cos(lat(y)))))
    h=a/S/w
    if h>Y-y:continue
    xx=max(x,min(X-w,route['recipient_point'][0]-w/2));box=[xx,y,xx+w,y+h]
   else:
    w=a/S/(Y-y)
    if abs(X-b[0])<EPS:box=[X-w,y,X,Y]
    else:box=[x,y,x+w,Y]
   if not any(inter(box,other) for other in obstacles+annexes):
    # exact positive-width connection and local terminal distance bound
    link=shared(box,gbox)
    if link:
     pt=center(box);gp=route['recipient_point'];dist=max(distance([u,v],link[0])+distance(link[1],gp) for u in (box[0],box[2]) for v in (box[1],box[3]))
     if dist<=10:place={'box':box,'km_upper':dist,'reserve_tile':block['reserve_tile'],'area_km2':a};annexes.append(box);break
 local_alternatives.append({'route_id':route['id'],'mutually_exclusive_with_historical_freight':True,'adopted':False,'same_delivered_kg_q':qkg,'local_cart_days_q':cart,'model':m,'placement':place,'diet_hold':'same historical dry-forage proxy; verify diet before adopting replacement','source_note':'replace only linked historical fractions; do not also credit original harvest; R31 comparator excluded'})

# Exact historical rows; index current stage evidence rather than summing predecessor deficits.
stage_indices=[{x['id']:x for x in m['rows_register']} for m in stages]
current={x['id']:x for x in K['ordinary_rows']}
assert len(current)==3833
alloc_index=C.defaultdict(list);base={}
for p in T['periods']:
 for d in p['demands']:base[d['id']]=(p['id'],d)
 for a in p['allocations']:alloc_index[a['demand_id']].append(a)
access=[]
local_d={x['id']:x for x in L['districts']}
for h in L['base_demand_access_holds']:
 per,d=base[h['id']];norm=h['id'].replace('Y0Q','Y1Q',1);latest=current.get(norm)
 # R12 fish substitution and V119y Y2 rows have their own historical IDs, not new residuals.
 chain=[]
 for name,index in zip(names[5:],stage_indices):
  a=index.get(norm)
  if a is not None:
   chain.append({'stage':name[:5],'resource':a.get('resource'),'remaining_kg':a.get('remaining_kg'),'allocations':a.get('allocations',[])})
 credited=[{'stage':a['stage'],'producer':v['id'],'kg':v.get('kg'),'district':local_d[v['id']]['block'] if v['id'] in local_d else None} for a in chain for v in a['allocations']]
 old=alloc_index[h['id']]
 route_refs=sorted({a['route_id'] for a in links if a['obligation_id']==norm})
 if old:
  status='historical native supply access held'
 elif latest is None:status='historical row correspondence held'
 elif any(a['district'] and (h['recipient'] in local_d[a['producer']]['recipient_ids'] or h['recipient'] in pools and pools[h['recipient']]['block']==a['district']) for a in credited):status='local producer corridor conditional; native recipient and earlier credits held'
 elif any(a['district'] for a in credited):status='expansion producer/recipient correspondence held'
 elif route_refs:status='marine freight corridor conditional; diet and port capital held'
 elif credited:status='historical producer location/recipient access held'
 else:status='calibrated or inherited reference; exact supply path held'
 access.append({**h,'base_scope':d.get('scope'),'base_satisfied_kg':d['satisfied'],'base_unmet_kg':d['unmet'],'base_allocations':old,'current_id':norm if latest else None,'current_remaining_MJ':latest['remaining_MJ'] if latest else None,'stage_evidence':chain,'producer_allocations':credited,'route_refs':route_refs,'status':status,'physical_access_pass':False})
# Quantified historic live/native allocations cannot be converted into new delivered commodities.
native=C.defaultdict(lambda:[0.]*4)
for a in access:
 if a['base_allocations'] and a['period'].startswith('Y1'):
  native[a['recipient'],a['resource']][int(a['period'][-1])-1]+=a['base_satisfied_kg']
out={'version':'V121n','parent':'V121m','parent_commit':'dc3559eefd6e117819c8674a35178d3a07ee456d','source_sha256':L['source_sha256'],'input_sha256':{n+'.json.gz':sha(R/(n+'.json.gz')) for n in names},'surface_km2':S,'radius_km':radius,'gravity_g':1,'area':L['area'],'support':L['support'],'specialized_alternative_adopted':False,'ordinary_remaining_MJ':M['ordinary_remaining_MJ'],'specialized_rows':M['row_count'],'navigation_nodes':nodes,'routes':routes,'transfers':links,'source_budgets':source_budget,'destination_budgets':dest_budget,'local_replacement_alternatives':local_alternatives,'habitat_checks':habitats,'access_checks':access,'native_access_holds':[{'recipient':p,'resource':r,'kg_q':q,'annual_kg':sum(q)} for (p,r),q in sorted(native.items())],'physical_global_verified':False,'global_feasible':False,'axioms':{'ship_payload_kg':10000,'ship_km_day':60,'crew':4,'round_trip_handling_days':3,'weather_available_fraction':.8,'cart_payload_kg':180,'cart_km_day':20,'cart_crew':2,'loss_fraction':.1,'handling_kg_worker_day':500,'note':'scenario for sealed dry-goods freight; no new ships, crew, ports, stores or food credit adopted; sea transit not fishing credit'}}
def write(n,data): (R/n).write_text(json.dumps(data,sort_keys=True,indent=2)+'\n')
b=json.dumps(out,sort_keys=True,separators=(',',':')).encode()
(R/'v121n_geographic_detail.json.gz').write_bytes(gzip.compress(b,mtime=0))
summary={k:out[k] for k in ['version','parent','parent_commit','source_sha256','surface_km2','radius_km','gravity_g','area','support','specialized_alternative_adopted','ordinary_remaining_MJ','specialized_rows','physical_global_verified','global_feasible','native_access_holds']}
summary['local_replacement_alternatives']=[{'route_id':x['route_id'],'status':x['model'].get('status'),'area_km2':x['model'].get('exclusive_area_km2'),'residents':sum(x['model'].get('cohort',{}).get(k,0) for k in ('adults','children')),'placement':x['placement'],'adopted':False} for x in local_alternatives]
summary.update(detail_sha256=sha(R/'v121n_geographic_detail.json.gz'),transfer_count=len(links),geometric_transfer_count=sum(x['geometric_route'] for x in links),route_count=len(routes),access_count=len(access),access_status_counts=dict(C.Counter(x['status'] for x in access)),matched_current_count=sum(x['current_id'] is not None for x in access),habitat_count=len(habitats),habitat_reason_counts=dict(C.Counter(r for x in habitats for r in x['reasons'])),annual_freight_kg=sum(h['kg'] for h in links),source_budgets=source_budget,destination_budgets=dest_budget,route_summary=[{k:x[k] for k in ['id','producer','block','status','delivered_kg_q','distances_km','quarters'] if k in x} for x in routes])
write('v121n_geographic_candidate.json',summary)
# Overlay route traces on existing map, using same map coordinate projection (standalone schematic).
svg=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 790"><rect width="1440" height="790" fill="#102432"/><text x="20" y="25" fill="white" font-size="19">V121n — geographic corridors; native access and capital remain conditional</text>']
def rect(b,color):return f'<rect x="{b[0]*1400+20:.4f}" y="{(1-b[3])*700+40:.4f}" width="{(b[2]-b[0])*1400:.4f}" height="{(b[3]-b[1])*700:.4f}" fill="{color}" stroke="#20333c" stroke-width=".15"/>'
def xy(p):return (p[0]*1400+20,(1-p[1])*700+40)
for t in G['tiles']:svg.append(rect(t['box'],{'land':'#526c51','marine':'#2c6379','freshwater':'#598eab','marine_reserve':'#193b50'}.get(t['medium'],'#bbb')))
for r in regions.values():svg.append(rect(r['box'],'#ddaf5d'))
for a in local_alternatives:
 if a['placement']:svg.append(rect(a['placement']['box'],'#64d6b3'))
for a in routes:
 for l in a['legs'] or []:
  p,q=l['from'],l['to'];u=(p[0],q[1]);X,Y=xy(p);U,V=xy(u);Z,W=xy(q)
  svg.append(f'<path d="M{X:.3f},{Y:.3f} L{U:.3f},{V:.3f} L{Z:.3f},{W:.3f}" stroke="#f4f0cf" stroke-width="1.4" fill="none" opacity=".9"/>')
 X,Y=xy(a['recipient_point']);svg.append(f'<circle cx="{X}" cy="{Y}" r="4" fill="#e95768"/><text x="{X+5}" y="{Y-5}" fill="white" font-size="11">{a["id"].split(":")[-1]}</text>')
svg.append('<text x="20" y="771" fill="white" font-size="13">Green: inherited land • gold: R30 precincts • white: conditional land/sea freight • red: destination gateways. Equal-area schematic; no new habitat or yield credit.</text></svg>')
(R/'v121n_geographic_map.svg').write_text('\n'.join(svg)+'\n')
print(json.dumps({k:summary[k] for k in ['transfer_count','geometric_transfer_count','route_count','annual_freight_kg','access_count','matched_current_count','access_status_counts','habitat_count','native_access_holds']},indent=2))
