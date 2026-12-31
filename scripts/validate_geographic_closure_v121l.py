"""Independent checks of R30 local candidate; deliberately cannot certify global physics."""
import gzip,json,math,hashlib,sys,collections
from pathlib import Path
R=Path('research/reconciliation')
def load(n):
 b=(R/n).read_bytes();return json.loads(gzip.decompress(b) if n.endswith('.gz') else b)
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
d=load('v121l_geographic_detail.json.gz');s=load('v121l_geographic_candidate.json');g=load('v120y_physical_geometry.json.gz');k=load('v121k_integrated_detail.json.gz');j=load('v121j_ordinary_detail.json.gz');i=load('v121i_specialized_detail.json.gz');t=load('v120t_resource_closure_ledger.json.gz')
assert sha(sys.argv[1])==d['source_sha256']==k['source_sha256']
assert s['detail_sha256']==sha(R/'v121l_geographic_detail.json.gz')
for n,h in d['input_sha256'].items():assert sha(R/n)==h
near=lambda a,b:math.isclose(a,b,rel_tol=1e-9,abs_tol=1e-5)
S=d['surface_km2'];r=d['radius_km'];assert near(4*math.pi*r*r,S) and S==g['surface_km2'] and d['gravity_g']==1
def area(b):return S*(b[2]-b[0])*(b[3]-b[1])
def inside(x,b):return all(b[n]-1e-10<=x[n] and x[n+2]<=b[n+2]+1e-10 for n in (0,1))
def intersects(a,b):return all(min(a[n+2],b[n+2])-max(a[n],b[n])>1e-12 for n in (0,1))
def point(p,b):return all(b[n]-1e-10<=p[n]<=b[n+2]+1e-10 for n in (0,1))
def unique_boxes(bs):
 for n,a in enumerate(bs):
  assert not any(intersects(a,b) for b in bs[:n])
regions={x['id']:x for x in d['regions']};tiles={x['tile_id']:x for x in g['tiles']};unique_boxes([x['box'] for x in regions.values()])
for b in regions.values():
 src=tiles[b['reserve_tile']];assert src['owner']=='R14:uncredited' and src['band']==b['band'] and inside(b['box'],src['box'])
 assert near(area(b['box']),b['area_km2']) and near(area(b['gateway_box']),b['gateway_habitat_km2'])
 for m in k['producer_register']:
  if not m.get('expansion_ref'):
   for p in m['footprint_refs']:
    if p.get('box'):assert not intersects(b['box'],p['box'])
models={x['id']:x for a in (i,j) for x in a['models'] if x.get('expansion_district')};old={x['id']:x for x in k['sites']}
assert set(models)==set(old)=={x['id'] for x in d['districts']} and len(old)==65
for b in regions.values():
 children=[x for x in d['districts'] if x['block']==b['id']]
 unique_boxes([x['box'] for x in children]+[b['gateway_box']])
 assert near(sum(area(x['box']) for x in children)+b['gateway_habitat_km2'],b['area_km2'])
 assert sum(x['additional_road_easement_km2'] for x in children)<=b['gateway_habitat_km2']/2+1e-8
for x in d['districts']:
 m=models[x['id']];b=x['box'];reg=regions[x['block']]
 assert inside(b,reg['box']) and near(area(b),old[x['id']]['area_km2'])
 unique_boxes([p['box'] for p in x['components']])
 assert all(inside(p['box'],b) and near(area(p['box']),p['area_km2']) for p in x['components'])
 assert near(sum(p['area_km2'] for p in x['components']),area(b))
 assert point(x['gateway'],b) and point(x['recipient_hub'],reg['gateway_box'])
 # Recompute all corner routes via meridian and parallel collectors.
 la=lambda y:math.asin(2*y-1)
 route=max(r*(abs(la(y)-la(x['gateway'][1]))+2*math.pi*math.cos(la(y))*abs(u-x['gateway'][0])+abs(la(x['gateway'][1])-la(x['recipient_hub'][1]))) for u in (b[0],b[2]) for y in (b[1],b[3]))
 assert route<=x['route_upper_km']+1e-6 and x['route_upper_km']<=x['funded_limit_km']+1e-6
 if x['funded_cart_days_q'] is not None:
  assert all(a<=b for a,b in zip(x['cart_days_q'],x['funded_cart_days_q']))
  assert all(near(v,2*(a-b)) for v,a,b in zip(x['cart_worker_days_saved_q'],x['funded_cart_days_q'],x['cart_days_q']))
  assert all(v>=x['additional_road_days_q']-1e-6 for v in x['cart_worker_days_saved_q'])
  assert near(x['additional_road_days_q'],x['additional_road_km']*(10+100/30)/4)
 assert not x['flags']
# The camps exhaust exactly the original protected disjoint pool.
def intervals(rows,n):
 a=sorted((x['start'],x['start']+x['n']) for x in rows)
 assert a[0][0]==0 and a[-1][1]==n and all(x[1]==y[0] for x,y in zip(a,a[1:]))
assert len(d['bully_camps'])==71;intervals(d['bully_camps'],3195)
pop={x['id']:x for x in t['populations']}
assert len({x['id'] for x in d['relocated_gateway_pools']})==len(d['relocated_gateway_pools'])
for p in d['relocated_gateway_pools']:
 assert p['interval']==pop[p['id']]['census_interval'] and point(p['new_point'],regions[p['block']]['gateway_box'])
assert sum(x['support_residents'] for x in d['districts'])==k['inherited_R27_R28_expansion_residents']==357712
assert d['support']['new_residents']==0 and d['ordinary_remaining_MJ']==k['ordinary_remaining_MJ']
assert not d['physical_global_verified'] and not d['global_feasible']
assert len(d['prior_transfer_holds'])==s['historical_transfer_hold_count'] and len(d['base_demand_access_holds'])==s['base_demand_access_hold_count']
assert near(sum(d['area'][a] for a in ('new_land_km2','new_freshwater_km2','new_protected_marine_km2')),sum(b['area_km2'] for b in regions.values()))
for h in d['infrastructure']:
 if h['kind']=='subsurface':
  assert near(h['shaft_cross_section_m2']*.2,h['air_m3_s']) and near(h['chamber_floor_m2']*4,h['volume_m3'])
 else:
  assert all(near(v*.005,o) and o>=need for v,o,need in zip(h['exchange_m3_q'],h['dissolved_oxygen_capacity_kg_q'],h['oxygen_demand_kg_q']))
def reject(f):
 try:f()
 except AssertionError:return
 raise AssertionError('negative fixture accepted')
reject(lambda:unique_boxes([next(iter(regions.values()))['box']]*2))
reject(lambda:intervals(d['bully_camps']+[d['bully_camps'][0]],3195))
print('PASS R30 independent source/area/geometry/identity/route and hydraulic bounds, 2 negative fixtures; global accommodation HELD')
