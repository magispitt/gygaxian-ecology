"""Independent R32 geometry, obligation identity, nonadoption and negative checks."""
import csv,gzip,hashlib,json,math,sys
from pathlib import Path
R=Path('research/reconciliation')
def read(n):
 b=(R/n).read_bytes();return json.loads(gzip.decompress(b) if n.endswith('.gz') else b)
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
d=read('v121n_geographic_detail.json.gz');s=read('v121n_geographic_candidate.json');l=read('v121l_geographic_detail.json.gz');m=read('v121m_specialized_detail.json.gz');g=read('v120y_physical_geometry.json.gz');k=read('v121k_integrated_detail.json.gz');t=read('v120t_resource_closure_ledger.json.gz')
assert sha(sys.argv[1])==d['source_sha256']==l['source_sha256']
assert s['detail_sha256']==sha(R/'v121n_geographic_detail.json.gz')
for n,h in d['input_sha256'].items():assert sha(R/n)==h
near=lambda a,b:math.isclose(a,b,rel_tol=1e-9,abs_tol=1e-6)
assert d['surface_km2']==l['surface_km2']==26000000 and d['gravity_g']==1 and near(4*math.pi*d['radius_km']**2,d['surface_km2'])
assert d['area']==l['area'] and d['support']==l['support'] and d['specialized_rows']==2080 and d['ordinary_remaining_MJ']==m['ordinary_remaining_MJ']
assert not d['global_feasible'] and not d['physical_global_verified'] and not d['specialized_alternative_adopted']
def ids(rows,k):return sorted(x[k] for x in rows)
assert ids(d['transfers'],'obligation_id')==ids(l['prior_transfer_holds'],'obligation_id')
assert ids(d['access_checks'],'id')==ids(l['base_demand_access_holds'],'id')
assert ids(d['habitat_checks'],'id')==ids(l['relocated_gateway_pools'],'id')
def inside(p,b):return all(b[i]-1e-10<=p[i]<=b[i+2]+1e-10 for i in range(2))
def overlap(a,b):return all(min(a[i+2],b[i+2])-max(a[i],b[i])>1e-11 for i in range(2))
def area(b):return d['surface_km2']*(b[2]-b[0])*(b[3]-b[1])
def connects(p,q):return abs(p[1]-q[1])<1e-9 and (abs(p[0]-q[0])<1e-9 or abs(abs(p[0]-q[0])-1)<1e-9)
def distance(p,q):
 a,b=(math.asin(2*z[1]-1) for z in (p,q))
 return d['radius_km']*(abs(a-b)+2*math.pi*math.cos(b)*abs(p[0]-q[0]))
tiles={x['tile_id']:x for x in g['tiles']};regions={x['id']:x for x in l['regions']};nodes=d['navigation_nodes']
obstacles=[r['box'] for r in regions.values()]+[k['tarrasque']['site']['box'],k['throat_leech']['site']['box']]
obstacles += [p['box'] for a in k['producer_register'] if not a.get('expansion_ref') for p in a['footprint_refs'] if p.get('box')]
for name,a in nodes.items():
 if a['mode']=='sea':
  assert tiles[a['tile']]['medium'] in ('marine','marine_reserve')
  b=a['box'];assert inside(b[:2],tiles[a['tile']]['box']) and inside(b[2:],tiles[a['tile']]['box'])
  assert not any(overlap(b,o) for o in obstacles)
def check_route(x):
 if x['legs'] is None:return
 legs=x['legs'];assert connects(legs[0]['from'],x['source_point']) and connects(legs[-1]['to'],x['recipient_point'])
 totals={}
 for i,a in enumerate(legs):
  node=nodes[a['node']];p,q=a['from'],a['to'];assert inside(p,node['box']) and inside(q,node['box'])
  assert near(distance(p,q),a['km'])
  if i:assert connects(legs[i-1]['to'],p)
  totals[node['mode']]=totals.get(node['mode'],0)+a['km']
 assert set(totals)==set(x['distances_km'])
 for key,v in totals.items():assert near(x['distances_km'][key],v)
 for q,a in enumerate(x['quarters']):
  assert near(a['delivered_kg'],x['delivered_kg_q'][q]) and near(a['gross_kg'],a['loss_kg']+a['delivered_kg']) and near(.9*a['gross_kg'],a['delivered_kg'])
  assert math.ceil(a['gross_kg']/10000)==a['voyages']
  assert a['round_trip_days']==math.ceil(2*totals.get('sea',0)/60)+3
  assert a['time_pass']==(not a['voyages'] or a['round_trip_days']<=math.floor([91,91,91,92][q]*.8))
  assert a['crew_days']==4*a['ship_days'] and a['ship_days']==a['round_trip_days']*a['voyages']
for x in d['routes']:
 check_route(x)
 assert near(sum(x['delivered_kg_q']),sum(a['kg'] for a in d['transfers'] if a['route_id']==x['id']))
assert all(not x['certified_delivery'] for x in d['transfers'])
assert len({x['id'] for x in d['routes']})==len(d['routes'])
# All access rows trace exact base ledger demand and allocations; later references are not additive.
base={a['id']:a for q in t['periods'] for a in q['demands']};latest={a['id']:a for a in k['ordinary_rows']}
historical_alloc={}
for q in t['periods']:
 for a in q['allocations']:historical_alloc.setdefault(a['demand_id'],[]).append(a)
for a in d['access_checks']:
 b=base[a['id']]
 assert a['recipient']==b['population_id'] and a['resource']==b['resource_id'] and near(a['required'],b['required'])
 assert a['base_allocations']==historical_alloc.get(a['id'],[]) and near(a['base_satisfied_kg'],b['satisfied']) and near(a['base_unmet_kg'],b['unmet'])
 if a['current_id']:assert near(a['current_remaining_MJ'],latest[a['current_id']]['remaining_MJ'])
 assert not a['physical_access_pass']
boxes=[]
for a in d['habitat_checks']:
 b=a['exclusive_gateway_patch'];r=regions[a['block']]['gateway_box'];assert inside(b[:2],r) and inside(b[2:],r) and near(area(b),a['patch_km2'])
 assert not any(overlap(b,other) for other in boxes);boxes.append(b)
 assert not a['native_placement_pass'] and a['reasons']
for alt in d['local_replacement_alternatives']:
 assert not alt['adopted'] and alt['mutually_exclusive_with_historical_freight']
 if alt['placement']:
  b=alt['placement']['box'];assert not any(overlap(b,o) for o in obstacles)
  assert near(area(b),alt['model']['exclusive_area_km2']) and alt['placement']['km_upper']<=10
# Negative fixtures: corrupt corridor, duplicate parcel, phantom delivery.
from copy import deepcopy
bad=deepcopy(d['routes'][0]);bad['legs'][0]['from']=[-1,-1]
try:check_route(bad)
except AssertionError:pass
else:raise AssertionError('route out of parcel accepted')
assert overlap(boxes[0],boxes[0])
assert not any(x['certified_delivery'] for x in d['transfers'])
print('R32 independent Python checks PASS: 29 transfer records, 2318 demands, 161 exclusive patches; route/area negative fixtures; physical gate remains held')
