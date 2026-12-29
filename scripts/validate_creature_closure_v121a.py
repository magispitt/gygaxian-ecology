"""Independent reconciliation: do not import the R19 builder."""
import collections as C, gzip, hashlib, itertools, json, math, sys
from pathlib import Path
R=Path('research/reconciliation')
def j(n):return json.loads(gzip.decompress((R/n).read_bytes()) if n.endswith('.gz') else (R/n).read_bytes())
def eq(a,b):assert math.isclose(a,b,abs_tol=2e-5,rel_tol=1e-8),(a,b)
def check_intersection(a,b):return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))
d=j('v121a_creature_detail.json.gz');p=j('v120z_ordinary_detail.json.gz');g=j('v120y_physical_geometry.json.gz');b=j('v120t_resource_closure_ledger.json.gz')
if len(sys.argv)>1:assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()==d['source_sha256']
assert d['source_sha256']==p['authorized_primary_source_sha256']
for n,sha in d['input_sha256'].items():assert hashlib.sha256((R/n).read_bytes()).hexdigest()==sha
assert d['surface_km2']==g['surface_km2']==26000000 and d['gravity_g']==1 and d['additional_surface_km2']==0
assert not d['global_feasible'] and not d['physical_verified'] and not d['baseline_changed']
eq(d['radius_km'],math.sqrt(d['surface_km2']/4/math.pi))
eq(d['existing_access_witness_kg_y'],p['fish_access']['conditional_numeric_access_kg_y'])
old={x['id']:x for x in p['residual_index']};rows={x['id']:x for x in d['residual_index']};assert len(rows)==len(old)==2554 and rows.keys()==old.keys()
e=d['energy_MJ_per_kg'];assert e=={'RES:animal_edible':6,'RES:crop_dry':14,'RES:fish_edible':5,'RES:forage_dry':7}
tot=C.defaultdict(C.Counter);link=[]
for i,x in rows.items():
 o=old[i];assert all(x[k]==o[k] for k in o)
 eq(x['R19_original_kg'],o['R18_remaining_kg'])
 eq(x['R19_original_kg']*e[o['resource']],x['R19_required_kg']*e[x['R19_resource']])
 assert x['R19_resource']==('RES:animal_edible' if o['profile']=='S0089' and o['resource']=='RES:forage_dry' else o['resource'])
 eq(x['R19_required_kg'],x['R19_credit_kg']+x['R19_remaining_kg'])
 assert min(x['R19_credit_kg'],x['R19_remaining_kg'])>=0
 eq(sum(y['credit_kg'] for y in x['R19_allocations']),x['R19_credit_kg'])
 for y in x['R19_allocations']:
  assert y['row']==i and y['population_id']==o['population_id'];eq(y['actual_kg']*e[y['actual_resource']],y['credit_kg']*e[x['R19_resource']]);link.append(y)
 for key,res,value in [('before_kg',x['resource'],x['R19_original_kg']),('corrected_required_kg',x['R19_resource'],x['R19_required_kg']),('conditional_credit_kg',x['R19_resource'],x['R19_credit_kg']),('remaining_kg',x['R19_resource'],x['R19_remaining_kg'])]:tot[key][res]+=value
for key,t in tot.items():
 for r,v in t.items():eq(d[key][r],v)
for key,v in p['ordinary_conditional_remaining_kg_y'].items():eq(tot['before_kg'][key],v)
ts={x['tile_id']:x for x in g['tiles']};ps={x['id']:x for x in g['placements']}
site=p['fish_access']['intensified_existing_fishery_alternatives'][1]['sites'][0]
work=C.Counter();prior_by=C.Counter();linked=[]
for q,period in enumerate(b['periods'][:4]):
 for x in period['demands']:
  if x['resource_id'] in ('RES:animal_edible','RES:fish_edible'):prior_by[x['population_id'],q]+=x['satisfied']/(8*.65)
  elif x['resource_id'] in ('RES:forage_dry','RES:crop_dry'):prior_by[x['population_id'],q]+=x['satisfied']/5
for h in d['domains']:
 a=h['area_km2'];eq(check_intersection(h['box'],ts[h['tile']]['box'])*26000000,a)
 assert h['area_credit_km2']==0 and not h['physical_verified']
 assert all(x['tile']!=h['tile'] for x in p['land_uses']+g['land_uses'])
 if h['kind']=='fish':assert not check_intersection(h['box'],site['box'])
 for i in range(8):
  q=i%4;z=h['quarters'][q]
  eq(z['delivered_kg'],sum(x['actual_kg'] for x in z['allocations']))
  for x in z['allocations']:
   assert rows[x['row']]['period'].endswith('Q'+str(q+1));assert ps[x['population_id']]['census_interval']['n']==ps[x['population_id']]['quantity']
   assert rows[x['row']]['profile'] in h['profiles']
  if h['kind']!='plants':
   eq(z['opening_live_kg']+z['production_live_kg'],z['closing_live_kg']+z['natural_live_kg']+z['competing_live_kg']+z.get('old_harvest_live_kg',0)+z['expiry_live_kg']+z['catch_live_kg'])
   eq(z['catch_live_kg']*.65,z['delivered_kg']+z['handling_loss_kg']+z['work_food_kg'])
   assert z['catch_live_kg']<=z['access_cap_live_kg']+1e-6
   eq(z['closing_live_kg'],h['quarters'][(i+1)%4]['opening_live_kg'])
   if h['kind']=='fish':
    x=site['quarters'][q];scale=a/site['area_km2']
    eq(z['old_harvest_live_kg'],x['old_harvest_live_kg']*scale)
    eq(z['production_live_kg'],x['recruit_live_kg']*scale)
    eq(z['opening_live_kg'],x['opening_live_kg']*scale)
    assert z['catch_live_kg']<=min(x['expiry_before_live_kg']*scale,a*(.9-x['old_access'])*x['available_live_per_km2'])+1e-6
   else:
    st=z['stage'];m=st['mass'];assert all(v>=0 for k in ['opening','pre','closing','competition','focal','density_loss'] for v in st[k])
    for j in range(len(m)):
     eq(st['pre'][j],sum(st[k][j] for k in ['closing','competition','other','focal','density_loss']))
     eq(st['closing'][j],h['quarters'][(i+1)%4]['stage']['opening'][j])
    eq(z['forage_production_kg'],z['forage_competing_kg']+z['forage_consumed_kg']+z['forage_expired_kg'])
    assert z['forage_consumed_kg']<=z['forage_production_kg']*.6*.75+1e-6
    eq(z['water_production_l'],z['water_consumed_l']+z['water_expired_l'])
    eq(z['forage_consumed_kg'],sum(st['pre'][j]*m[j] for j in range(len(m)))*.025*[91,91,91,92][q])
    eq(z['water_consumed_l'],sum(st['pre'][j]*m[j] for j in range(len(m)))*.05*[91,91,91,92][q])
  else:
   eq(z['production_kg'],z['competing_kg']+z['expiry_kg']+z['handling_loss_kg']+z['work_food_kg']+z['delivered_kg'])
  if i<4:
   used=C.Counter()
   for x in z['allocations']:used[x['population_id']]+=x['days'];linked.append(dict(domain=h['id'],**x))
   for id,days in used.items():
    eq(z['labour'][id]['prior_days'],prior_by[id,q]);eq(z['labour'][id]['eligible'],ps[id]['quantity']*.5)
    work[id,q]+=days+z['labour'][id]['rotation_days']
for (id,q),v in work.items():
 assert v+prior_by[id,q]<=ps[id]['quantity']*.25*[91,91,91,92][q]+1e-6,(id,q,v)
# Explicit stable half-open identity intervals for distinct participating placements.
intervals=C.defaultdict(list)
for id in sorted({x['population_id'] for x in linked}):
 x=ps[id]['census_interval'];intervals[x['pool_id']].append((x['start'],x['start']+x['n']))
for ls in intervals.values():
 ls.sort();assert all(a[1]<=b[0] for a,b in zip(ls,ls[1:]))
assert sorted(json.dumps(x,sort_keys=True) for x in link)==sorted(json.dumps(x,sort_keys=True) for x in linked)
for a,b in itertools.combinations(d['domains'],2):
 assert not check_intersection(a['box'],b['box']), (a['id'],b['id'])
# negative fixtures for independently checked area, labour and energy.
assert check_intersection(d['domains'][0]['box'],d['domains'][0]['box'])>0
for x in rows.values():
 if x['R19_required_kg']>0 and x['R19_resource']!=x['resource']:
  assert not math.isclose(x['R19_original_kg']*e[x['resource']],x['R19_original_kg']*e[x['R19_resource']]);break
else:raise AssertionError('missing death dog conversion')
print('PASS 2,554 residual rows; energy crosswalk, habitat slices, prior fish harvest, two-year stages, finite labour and disjoint identities')
