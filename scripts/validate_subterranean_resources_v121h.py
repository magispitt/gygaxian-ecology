"""Independent read-only reconciliation, conservation, placement and negatives."""
import collections as C,gzip,hashlib,json,math,sys
from pathlib import Path
R=Path('research/reconciliation')
def read(n):
 p=R/n;return json.loads(gzip.decompress(p.read_bytes()) if n.endswith('.gz') else p.read_bytes())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def near(x,y):assert math.isclose(x,y,abs_tol=1e-4,rel_tol=1e-8),(x,y)
d=read('v121h_subterranean_detail.json.gz');m=read('v121h_subterranean_candidate.json');p=read('v121g_terrestrial_detail.json.gz')
assert m['detail_sha256']==sha(R/'v121h_subterranean_detail.json.gz') and sha(Path(sys.argv[1]))==d['source_sha256']==p['source_sha256']
for n,h in m['input_sha256'].items():assert sha(R/n)==h
e=read('v121e_physiology_detail.json.gz');t=read('v120t_resource_closure_ledger.json.gz')
g=read('v120y_physical_geometry.json.gz');y,z,b,c,u,k=[read(n) for n in ['v120y_physical_detail.json.gz','v120z_ordinary_detail.json.gz','v121a_creature_detail.json.gz','v121b_prey_detail.json.gz','v121c_subterranean_detail.json.gz','v121d_capacity_detail.json.gz']]
P={x['id']:x for x in t['populations']};G={x['tile_id']:x for x in g['tiles']};gp={x['id']:x for x in g['placements']}
old={x['id']:x for x in p['rows_register']};rows={x['id']:x for x in d['rows_register']};assert len(rows)==len(d['rows_register'])==len(old)==3833 and set(rows)==set(old)
models={x['id']:x for x in d['models']};assert len(models)==len(d['models']);selected={mid:x for mid,x in models.items() if x['status']=='conditional_numeric_and_local_placement'}
E={'RES:animal_edible':6.,'RES:forage_dry':7.,'RES:crop_dry':14.,'RES:fish_edible':5.}
def validate_rows(rr):
 allocated=C.Counter();seen=set()
 for r in rr:
  assert r['id'] not in seen;seen.add(r['id']);x=old[r['id']]
  assert (x['population_id'],x['period'],x['profile'],x['resource'])==(r['population_id'],r['period'],r['profile'],r['parent_resource'])
  near(r['parent_kg'],x['remaining_kg']);
  if x['scope']!='deferred_subterranean' and not r['demand_delta_MJ']:
   near(r['remaining_kg'],x['remaining_kg']);assert not r['allocations'] and r['resource']==x['resource']
  assert r['remaining_kg']>=-1e-6
  if r['demand_delta_MJ']:
   assert r['profile']=='S0191' and r['plane']=='Astral Plane' and 'astral' in r['population_id'];near(r['demand_delta_MJ'],-.85*r['parent_kg']*E[r['parent_resource']])
  near(r['parent_kg']*E[r['parent_resource']]+r['demand_delta_MJ'],(r['remaining_kg']+r['credit_kg'])*E[r['resource']])
  near(sum(a['kg'] for a in r['allocations']),r['credit_kg'])
  for a in r['allocations']:
   assert a['id'] in selected and a['interval']==P[r['population_id']]['census_interval'] and a['kg']>=0
   assert r['resource'] in selected[a['id']]['required'];allocated[a['id'],r['resource'],int(r['period'][-1])-1]+=a['kg']
 for id,x in selected.items():
  for res,quant in x['required'].items():
   for q,n in enumerate(quant):near(allocated[id,res,q],n)
validate_rows(list(rows.values()))
near(sum(r['parent_kg']*E[r['parent_resource']] for r in rows.values()),d['parent_MJ'])
near(sum(r['demand_delta_MJ'] for r in rows.values()),d['demand_delta_MJ'])
near(sum(r['credit_kg']*E[r['resource']] for r in rows.values()),d['new_supply_MJ'])
near(sum(r['remaining_kg']*E[r['resource']] for r in rows.values()),d['remaining_MJ'])
near(d['parent_MJ']+d['demand_delta_MJ']-d['new_supply_MJ'],d['remaining_MJ'])
assert sum(r['remaining_kg']>1e-6 for r in rows.values())==d['positive_after']
# Independently reconstruct all pre-existing allocated footprints.
used=C.defaultdict(list)
for x in g['land_uses']+y['land_uses']+z['land_uses']+b['domains']+c['domains']+u['parcels']+z['fish_access']['sites']:
 if x.get('box') and x.get('tile'):used[x['tile']].append(x['box'])
for x in k['domains']:used[x['tile']].extend(x['boxes'])
for x in k['managed_herds']+k['trades']+e['new_trade_modules']:
 for name in ('footprint','support_footprint'):
  for a in x.get(name,[]):used[a['tile']].append(a['box'])
for x in read('v121f_giant_detail.json.gz')['models']+p['models']:
 for a in x.get('footprint',[]):used[a['tile']].append(a['box'])
def area(x):return (x[2]-x[0])*(x[3]-x[1])*g['surface_km2']
def overlap(a,b):return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))*g['surface_km2']
def dist(a,b):
 l,m=[math.asin(2*x[1]-1) for x in (a,b)];return g['radius_km']*(abs(l-m)+2*math.pi*abs(a[0]-b[0])*max(math.cos(l),math.cos(m),1e-6))
def check_box(a,boxes):
 b=a['box'];tile=G[a['tile']];near(area(b),a['area_km2']);near(overlap(b,tile['box']),area(b));assert all(overlap(b,p)<1e-5 for p in boxes[a['tile']]);boxes[a['tile']].append(b)
 if a.get('annex'):
  assert tile['owner']=='R14:uncredited' and tile['medium']=='marine_reserve'
 else:assert tile['owner']=='H:reserved' and tile['medium']=='land'
area_total=annex=0
def validate_stages(x):
 st=x['stage'];dot=lambda a,b:sum(v*w for v,w in zip(a,b))
 for op,pre,c,o,f,dl,end,target in zip(st['opening'],st['pre'],st['competition'],st['other'],st['focal'],st['density_loss'],st['closing'],st['target']):
  near(pre-c-o-f-dl,end);near(op,target);near(end,target);assert min(op,pre,c,o,f,dl,end,target)>=-1e-6
 near(dot(st['opening'],st['mass'])+st['production']-st['natural']-dot(st['competition'],st['mass'])-dot(st['other'],st['mass'])-dot(st['focal'],st['mass'])-dot(st['density_loss'],st['mass']),dot(st['closing'],st['mass']))
 assert x['peak_live_kg']<=x['pasture_km2']*4500+1e-4
 near(sum(x['live_release_kg_q']),dot(st['focal'],st['mass']))
 bank=x['live_surplus_open_kg'];hay=x['hay_close_kg_q'][-1]
 for k in range(8):
  j=k%4
  if j==1:bank+=dot(st['focal'],st['mass'])
  bank-=x['live_release_kg_q'][j];near(bank,x['live_surplus_close_kg_q'][j]);assert bank>=-1e-4
  near(x['live_release_kg_q'][j]*x['edible_conversion']*x['capture_or_delivery_efficiency'],x['required']['RES:animal_edible'][j])
  assert x['hay_cut_kg_q'][j]+x['grazed_kg_q'][j]<=x['pasture_km2']*x['forage_rate_kg_km2_y']*x['season'][j]*.65+1e-4
  hay=hay*.95+x['hay_cut_kg_q'][j]*.8+x['grazed_kg_q'][j]-x['feed_kg_q'][j];near(hay,x['hay_close_kg_q'][j]);assert hay>=-1e-4
  assert x['drink_l_q'][j]<=x['pasture_km2']*x['runoff_mm']*1e6*.1*x['season'][j]+1e-4
 near(bank,x['live_surplus_open_kg']);near(hay,x['hay_close_kg_q'][-1])
def validate_work(x):
 if 'capture_days_q' in x:
  for req,cap in zip(x['capture_days_q'],x['capture_days_available_q']):assert req<=cap+1e-4
 for z in x.get('group_work_checks',[]):assert z['required_days']<=z['available_days']+1e-4

def web(x):
 f=x['fish'];water=x['water_m3_q'];a=x['substrate_sources'];bank={k:v['opening'] for k,v in a.items()}
 assert set(a)=={'litter','wood_residues','crop_residues'}
 for k,v in a.items():near(sum(v['harvest_q']),x['source_area_km2'][k]*x['origin_yield_kg_km2_y'][k])
 for i in range(8):
  j=i%4;draw=0
  for k,v in a.items():
   bank[k]=bank[k]*v['retention']+v['harvest_q'][j]-v['demand'][j]
   near(bank[k],v['close_q'][j]);assert bank[k]>=-1e-5 and bank[k]<=v['capacity']+1e-4
   draw+=v['demand'][j]
  near(draw,x['substrate_kg_q'][j]);near(draw,x['fungus_substrate_kg_q'][j]+x['insect_substrate_kg_q'][j])
  near(x['fungus_substrate_kg_q'][j]*.08*.85,x['fungus_kg_q'][j])
  near(x['insect_substrate_kg_q'][j]*.08,x['insect_dry_kg_q'][j])
  near(x['insect_food_kg_q'][j]*.25/.85+(f['feed_kg_q'][j]*.30 if f else 0),x['insect_dry_kg_q'][j])
  assert water[j]<=x['catchment_km2']*x['runoff_mm']*1000*x['runoff_capture']*x['runoff_fraction_q'][j]+1e-4
  near(x['air_oxygen_m3_s_q'][j]*[91,91,91,92][j]*86400*.015,draw*.8)
  assert x['minimum_each_shaft_cross_section_m2']>=x['air_required_m3_s_q'][j]-1e-5
 for k,v in a.items():near(bank[k],v['opening'])
 if f:
  st=f['stage'];dot=lambda a,b:sum(v*w for v,w in zip(a,b))
  for op,pre,c,o,foc,dl,end in zip(st['opening'],st['pre'],st['competition'],st['other'],st['focal'],st['density_loss'],st['closing']):
   near(op,end);near(pre-c-o-foc-dl,end);assert min(op,pre,c,o,foc,dl,end)>=-1e-5
  near(dot(st['opening'],st['mass'])+st['production']-st['natural']-dot(st['competition'],st['mass'])-dot(st['other'],st['mass'])-dot(st['focal'],st['mass'])-dot(st['density_loss'],st['mass']),dot(st['closing'],st['mass']))
  bank=f['live_open_kg']
  for i in range(8):
   j=i%4
   assert x['boat_days_q'][j]>=math.ceil(x['gross_delivery_kg_q'][j]/x['boat_payload_kg'])*math.ceil(2*x['route_limit_km']/x['boat_km_day'])
   assert x['boat_fleet']*[91,91,91,92][j]>=x['boat_days_q'][j]
   assert x['support']['service_days'][j]>=3*x['boat_days_q'][j]+2*x['cart_days_q'][j]
   if j==1:bank+=dot(st['focal'],st['mass'])
   bank-=f['live_kg_q'][j];near(bank,f['live_close_kg_q'][j]);assert bank>=-1e-5
   near(f['live_kg_q'][j]*f['efficiency'],f['edible_kg_q'][j]);near(f['edible_kg_q'][j]*5,x['required']['RES:animal_edible'][j]*6)
   near(f['feed_kg_q'][j],st['production']*f['feed_growth_ratio']*[.15,.35,.35,.15][j]+f['peak_live_kg']*f['feed_maintenance_fraction_daily']*[91,91,91,92][j])
   near(f['oxygen_per_m3'],.003+1000*9.81*f['head_m']*f['shaft_power_efficiency']/3.6e6*f['oxygen_kg_kwh'])
   assert f['water_m3_q'][j]*f['oxygen_per_m3']>=f['oxygen_kg_q'][j]-1e-4
   assert f['water_m3_q'][j]*.002>=f['nitrogen_kg_q'][j]-1e-4
   assert f['water_m3_q'][j]>=f['volume_m3']*.1*[91,91,91,92][j]-1e-4
   assert x['waste_treatment_km2']*20000*x['runoff_fraction_q'][j]>=f['nitrogen_kg_q'][j]-1e-4
   assert x['waste_treatment_km2']*1000*x['runoff_fraction_q'][j]>=f['phosphorus_kg_q'][j]-1e-4
   near(x['support']['demand'][j]['other_crop'],f['feed_kg_q'][j]*.7)
  near(bank,f['live_open_kg'])
 else:
  for j in range(4):near(x['insect_food_kg_q'][j],x['required'].get('RES:animal_edible',[0]*4)[j])
for id,x in selected.items():
 near(sum(a['productive_claim_km2'] for a in x['footprint']),x['required_area_km2'])
 for a in x['footprint']:
  check_box(a,used);area_total+=a['area_km2'];annex+=a['area_km2'] if a.get('annex') else 0
  mx=max(dist(a['anchor'],[v,w]) for v in [a['box'][0],a['box'][2]] for w in [a['box'][1],a['box'][3]])
  near(mx+a['offset'],a['max_km']);assert a['max_km']<=x['route_limit_km']+1e-5
  for edge in a['path']:
   assert any({edge['a'],edge['b']}=={v['a'],v['b']} and v['interface']==('coast' if edge['interface']=='new_land_coast_contact' else edge['interface']) for v in g['edges'])
 sub=C.defaultdict(list)
 for a in x['subparcels']:
  assert any(a['tile']==j['tile'] and math.isclose(overlap(a['box'],j['box']),a['area_km2'],abs_tol=1e-5) for j in x['footprint'])
  assert all(overlap(a['box'],v)<1e-5 for v in sub[a['tile']]);sub[a['tile']].append(a['box'])
 near(sum(a['area_km2'] for a in x['subparcels']),sum(a['area_km2'] for a in x['footprint']))
 if x.get('stage'):validate_stages(x)
 if x['mode']=='connected_cave_food_web':web(x)
 validate_work(x)
near(area_total,d['gross_exclusive_footprint_km2']);near(annex,d['new_annex_land_km2'])
assert d['owner_system']['humans']==16400000 and d['owner_system']['juveniles']==14400000
assert d['owner_system']['adult_females']==d['owner_system']['adult_males']==1000000
assert d['owner_system']['grimlocks']==59730 and d['owner_system']['adult_illithids']==2000 and d['owner_system']['elder_brain']==1 and d['owner_system']['tadpoles'] is None
assert d['owner_system']['actual_certified_resource']['brain']==d['owner_system']['actual_certified_resource']['flesh']==0
assert not d['global_feasible'] and not d['physical_global_verified'] and not d['baseline_changed']
assert d['astral']['on_plane_food_required'] is False and len(d['astral']['rows'])==24
for x in selected.values():
 for j,n in enumerate(x['additional_recipient_O2_kg_q']):
  near(n,sum(v[j]*E[res] for res,v in x['required'].items())/14)
  near(x['additional_recipient_air_m3_s_q'][j]*.015*[91,91,91,92][j]*86400,n)
# Negative fixtures: double allocate, duplicate exclusive land, organic
# draw from two mechanisms, water/oxygen shortage, unauthorized Prime correction.
import copy
def reject(fn):
 try:fn()
 except AssertionError:return
 raise AssertionError('negative fixture unexpectedly passed')
r0=next(r for r in rows.values() if r['allocations'])
bad=copy.deepcopy(list(rows.values()));next(r for r in bad if r['id']==r0['id'])['allocations'].append(copy.deepcopy(r0['allocations'][0]));reject(lambda:validate_rows(bad))
first=next(a for x in selected.values() for a in x['footprint']);reject(lambda:check_box(first,used))
w=next(x for x in selected.values() if x['mode']=='connected_cave_food_web')
badw=copy.deepcopy(w);badw['fungus_substrate_kg_q'][0]+=1;reject(lambda:web(badw))
badw=copy.deepcopy(w);badw['catchment_km2']=0;reject(lambda:web(badw))
badw=copy.deepcopy(w);badw['minimum_each_shaft_cross_section_m2']=0;reject(lambda:web(badw))
bad=copy.deepcopy(list(rows.values()));r=next(r for r in bad if r['profile']=='S0191' and r['plane'].startswith('Prime') and r['parent_kg']>0);r['demand_delta_MJ']=-1;reject(lambda:validate_rows(bad))
if any(x.get('fish') for x in selected.values()):
 fishweb=next(x for x in selected.values() if x.get('fish'))
 badw=copy.deepcopy(fishweb);badw['fish']['stage']['closing'][0]-=1;reject(lambda:web(badw))
 badw=copy.deepcopy(fishweb);badw['boat_fleet']=0;reject(lambda:web(badw))
print('PASS R26 stable IDs, source hash, exclusive footprint, two-cycle prey/substrate/water/O2, owner census and eight negative fixtures')
