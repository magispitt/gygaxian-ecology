"""Independent R28 validator. Never imports the R28 solver."""
import collections as C,copy,gzip,hashlib,json,math,sys
from pathlib import Path
R=Path('research/reconciliation')
def read(n):return json.loads(gzip.decompress((R/n).read_bytes()) if n.endswith('.gz') else (R/n).read_bytes())
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def near(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-4),(a,b)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
D=read('v121j_ordinary_detail.json.gz');P=read('v121i_specialized_detail.json.gz');M=read('v121j_ordinary_candidate.json')
T=read('v120t_resource_closure_ledger.json.gz');B=read('v121b_prey_detail.json.gz');E=read('v121e_physiology_detail.json.gz')
energy={'RES:animal_edible':6,'RES:forage_dry':7,'RES:crop_dry':14,'RES:fish_edible':5};meat,forage,crop,fish=energy
days=[91,91,91,92];pops={p['id']:p for p in T['populations']}
assert M['detail_sha256']==sha(R/'v121j_ordinary_detail.json.gz')
for k,v in M.items():
 if k!='detail_sha256':assert v==D[k]
assert D['source_sha256']==P['source_sha256']==sha(sys.argv[1])
for f,h in D['input_sha256'].items():assert sha(R/f)==h
assert D['parent']=='86c5ce86758b533f0617ee08559427619c2ff403'
assert D['gravity_g']==P['gravity_g']==1 and D['surface_km2']==P['surface_km2']==26000000
assert not D['active'] and not D['baseline_changed'] and not D['global_feasible'] and not D['physical_global_verified']
for k in ['owner_system','nonordinary_index','nonordinary','source_special_review_index','source_special_route_index','inherited_hold_index','inherited_dependency_ids','special_refs','physical_refs','hold_refs']:
 assert D[k]==P[k],k
o=D['owner_system'];assert (o['humans'],o['juveniles'],o['adult_females'],o['adult_males'],o['grimlocks'],o['adult_illithids'],o['elder_brain'],o['tadpoles'])==(16400000,14400000,1000000,1000000,59730,2000,1,None)
assert o['actual_resource_credit_MJ']==0
prior={r['id']:r for r in P['rows_register']}
models={m['id']:m for m in D['models'] if m['status'].startswith('conditional_')}
assert len(models)==D['selected_count'] and len({m['id'] for m in D['models']})==D['model_count']
def validate_rows(rows):
 index={r['id']:r for r in rows};assert len(index)==len(rows)==3833 and set(index)==set(prior)
 allocated=C.Counter()
 for id,r in index.items():
  p=prior[id]
  for k in ('profile','name','population_id','tile','region','plane','period','scope','source_page'):assert r[k]==p[k]
  assert r['parent_resource']==p['resource'];near(r['parent_kg'],p['remaining_kg'])
  assert min(r['credit_kg'],r['remaining_kg'])>=0
  near(r['parent_kg']*energy[r['parent_resource']]+r['demand_delta_MJ'],(r['remaining_kg']+r['credit_kg'])*energy[r['resource']])
  near(sum(a['kg'] for a in r['allocations']),r['credit_kg'])
  for a in r['allocations']:
   assert a['id'] in models and a['kg']>0 and a['interval']==pops[r['population_id']]['census_interval']
   assert r['profile'] in models[a['id']]['profiles'] and r['plane'].startswith('Prime Material')
   assert r['resource'] in models[a['id']]['required'];allocated[a['id'],r['resource'],int(r['period'][-1])-1]+=a['kg']
 for id,m in models.items():
  for res,x in m['required'].items():
   for q,n in enumerate(x):near(allocated[id,res,q],n)
validate_rows(D['rows_register'])
for key,ek,rk in [('parent_MJ','parent_resource','parent_kg'),('new_supply_MJ','resource','credit_kg'),('remaining_MJ','resource','remaining_kg')]:near(D[key],sum(r[rk]*energy[r[ek]] for r in D['rows_register']))
near(D['parent_MJ']+D['demand_delta_MJ']-D['new_supply_MJ'],D['remaining_MJ'])
near(D['demand_delta_MJ'],sum(r['demand_delta_MJ'] for r in D['rows_register']))
assert sum(r['parent_kg']>1e-6 for r in D['rows_register'])==679
assert sum(r['remaining_kg']>1e-6 for r in D['rows_register'])==D['positive_after']
assert len({r['profile'] for r in D['rows_register'] if r['remaining_kg']>1e-6})==D['remaining_profiles']
cal={c['id']:c for c in D['calibrations']};assert len(cal)==4
for r in D['rows_register']:
 if r['id'] not in cal:near(r['demand_delta_MJ'],0);continue
 c=cal[r['id']];assert c['n']==105350 and r['profile']=='S0286'
 full=next(x['reference_known_food_proxy_MJ'] for x in E['global_population_periods'] if x['population_id']==r['population_id'] and x['period']==r['period'])
 near(full,c['full_parent_MJ']);near(full,r['parent_kg']*6);near(c['prior_supplied_MJ'],0)
 near(c['reference_full_MJ'],c['n']*.04*3*days[int(r['period'][-1])-1]/365);near(c['delta_MJ'],r['demand_delta_MJ'])
def box_area(b):return (b[2]-b[0])*(b[3]-b[1])
def overlap(a,b):return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))
old_exp={m['expansion_district']['id'] for m in P['models'] if m.get('expansion_district')}
def geometry(ms):
 ids=set(old_exp);parcels=set();area=0.
 for m in ms:
  d=m['expansion_district'];assert d['id'] not in ids;ids.add(d['id'])
  assert not m['footprint'];near(d['area_km2'],m['required_area_km2']);near(d['side_km']**2,d['area_km2'])
  b=d['local_box_km'];near(box_area(b),d['area_km2'])
  boxes=[]
  for s in d['subparcels']:
   assert s['id'] not in parcels;parcels.add(s['id']);near(box_area(s['box']),s['area_km2']);near(overlap(s['box'],b),s['area_km2'])
   assert all(overlap(s['box'],x)<1e-5 for x in boxes);boxes.append(s['box'])
   near(s['area_km2'],m['components_km2'][s['component']])
  near(sum(s['area_km2'] for s in d['subparcels']),m['required_area_km2']);near(sum(m['components_km2'].values()),m['required_area_km2'])
  if m['mode']!='native_polar':
   near(d['maximum_route_km'],math.sqrt(2*m['required_area_km2'])+2);assert d['maximum_route_km']<=m['route_limit_km']+1e-4
  area+=m['required_area_km2']
 return area
area=geometry(list(models.values()));near(area,D['new_expansion_area_km2']);near(D['new_land_surface_km2']+D['new_water_surface_km2'],area)
near(D['conditional_surface_if_expanded_km2'],P['conditional_surface_if_expanded_km2']+area);near(D['conditional_radius_if_expanded_km'],math.sqrt(D['conditional_surface_if_expanded_km2']/(4*math.pi)))
def stage(s,t,m,v,r,N):
 # No mandatory population pool in the breeder source: new unit IDs
 # are local to an exclusive district, production from independent stock.
 for j in range(len(t)):
  op=t[j]*N;pre=r*N if j==0 else t[j-1]*v[j-1]*N+(t[j]*v[j]*N if j==len(t)-1 else 0)
  near(s['opening'][j],op);near(s['pre'][j],pre)
  assert 0<=s['focal'][j]<=.7*(pre-op)+1e-5 and s['density_loss'][j]>=0
  near(s['other'][j],.2*(pre-op));near(s['closing'][j],op)
  near(pre-s['competition'][j]-s['focal'][j]-s['other'][j]-s['density_loss'][j],op)
 death=dot([n*N*(1-v[j]) for j,n in enumerate(t)],m)
 prod=r*N*m[0]+sum(n*N*v[j]*(m[min(j+1,len(t)-1)]-m[j]) for j,n in enumerate(t))
 near(s['natural'],death);near(s['production'],prod)
 near(dot(s['opening'],m)+prod-death-dot(s['competition'],m)-dot(s['other'],m)-dot(s['focal'],m)-dot(s['density_loss'],m),dot(s['closing'],m))
def renewal(x,qty):
 for s in x['cycles']:stage(s,x['stage_target'],x['mass'],x['survival'],x['recruits_per_unit'],x['units'])
 near(sum(x['live_kg_q']),sum(dot(s['focal'],x['mass']) for s in x['cycles']))
 for j,n in enumerate(qty):near(n,x['live_kg_q'][j]*x['efficiency'])
 assert x['charged_peak_kg']<=x['range_km2']*x['density_kg_km2']+1e-5
def capacity(m):
 if m['mode']=='native_polar':
  s=m['seal'];f=m['fish']
  stage(s['stage'],s['stage_target'],s['mass'],s['survival'],s['recruits_per_unit'],s['units'])
  stage(f['stage'],f['stage_target'],f['mass'],f['survival'],f['recruits_per_unit'],f['units'])
  near(m['fish_energy_capacity_MJ_km2_y'],m['npp_g_C_m2_y']*1000*m['carbon_energy_MJ_kg']*m['transfer_per_level']**2)
  for j,d in enumerate(days):
   near(s['live_kg_q'][j]*s['efficiency'],m['required'][meat][j]);near(s['fish_feed_kg_q'][j],s['charged_peak_kg']*.035*d)
   near(f['live_kg_q'][j]*f['efficiency'],s['fish_feed_kg_q'][j]);assert s['captures_q'][j]<=s['captures_available_q'][j]
   assert m['fish_growth_energy_MJ_q'][j]<=m['required_area_km2']*m['fish_energy_capacity_MJ_km2_y']*m['season'][j]+1e-4
  return
 z=m['support'];assert z['area_pass'] and z['result']['success']
 c=z['cohort'];assert c['adults']+c['children']==c['residents'] and c['workers']<=c['adults']
 assert c['births']==c['deaths'] and c['adult_entries']==c['adult_exits']
 if m['prey']:renewal(m['prey'],m['required'][meat])
 if m['fish']:
  f=m['fish'];stage(f['stage'],f['stage_target'],f['mass'],f['survival'],f['recruits_per_unit'],f['units'])
  renewal(m['insect_feed'],f['feed_kg_q'])
 for j,d in enumerate(days):
  route=max(1,math.ceil(2*m['route_limit_km']/20))
  loads=math.ceil(m['route_gross_kg_q'][j]/180)+sum(g['loads_q'][j] for g in m['terminal_groups'])
  assert m['route_days_q'][j]>=route*loads
  near(z['demand'][j]['other_forage'],m['external_base'][j]['other_forage']+m['route_days_q'][j]*8)
  near(z['demand'][j]['other_water'],m['external_base'][j]['other_water']+m['route_days_q'][j]*40)
  near(z['service_days'][j],m['work_base_q'][j]+2*m['route_days_q'][j]+m['route_limit_km']*10/4)
  assert z['result']['quarters'][j]['general_days']<=z['work']['general'][j]+1e-4
  if m['params'].get('blood'):near(m['prey']['live_kg_q'][j]*.04*.85*3,m['required'][meat][j]*6)
 for x in m['capture_checks']:assert x['captures']<=x['available']+1e-4 and x['n']==pops[x['population_id']]['quantity']
for m in models.values():capacity(m)
register={x['id']:x for x in D['support_stock_register']}
assert len(register)==len(D['support_stock_register']) and not set(register)&set(pops)
for m in models.values():
 if m['support']:
  for life,k in [('adult','adults'),('child','children')]:near(register['SUPPORT:'+m['id']+':'+life]['opening_quantity'],m['support']['cohort'][k])
 for k in ('prey','fish','insect_feed','seal'):
  x=m.get(k)
  if x:
   st=x['cycles'][0] if 'cycles' in x else x['stage']
   for j,n in enumerate(st['opening']):
    r=register['SUPPORT:'+m['id']+':'+k+':stage:'+str(j)];assert r['protected'];near(r['opening_quantity'],n)
 if m.get('preservation'):
  p=m['preservation'];near(p['commissioning_kg_q']*4*p['commissioning_years'],p['opening_kg'])
  for j,n in enumerate(m['required'][meat]):near((m['external_base'][j]['other_meat']-p['commissioning_kg_q'])*.9*p['retention'],n)
near(D['new_water_surface_km2'],sum(m['water_surface_km2'] for m in models.values()))
assert D['new_support_residents']==sum(m['support']['cohort']['residents'] for m in models.values() if m['support'])
# Every original bullywug group represented exactly once, no cross-group
# sharing, all four food quarters charged including no winter new hunting.
def groups(ms):
 refs={(g['pool'],g['start'],g['n']) for k,v in B['regions'].items() if k.startswith('bully-') for g in v['members']}
 got=[]
 for m in ms:
  gs=m.get('terminal_groups',[])
  if not gs:continue
  for g in gs:
   got.append((g['pool'],g['start'],g['n']))
   for q,n in enumerate(g['required_kg_q']):assert g['loads_q'][q]*180>=n/.85-1e-4
  for q,n in enumerate(m['required'][meat]):near(sum(g['required_kg_q'][q] for g in gs),n)
 assert set(got)==refs and len(got)==len(refs)==71 and sum(x[2] for x in got)==3195
groups(list(models.values()))
# Negative fixtures: duplicate IDs, area, stage harvest, route capacity,
# and group membership. Assert the mutated record is actually rejected.
def reject(fn,*a):
 try:fn(*a)
 except AssertionError:return
 raise AssertionError('negative fixture accepted')
rr=copy.deepcopy(D['rows_register']);rr.append(copy.deepcopy(rr[0]));reject(validate_rows,rr)
rr=copy.deepcopy(D['rows_register']);r=next(r for r in rr if r['allocations']);r['allocations'][0]['kg']*=2;reject(validate_rows,rr)
rr=copy.deepcopy(D['rows_register']);r=next(r for r in rr if r['allocations']);r['allocations'][0]['interval']={'pool_id':'unrelated','start':0,'n':1};reject(validate_rows,rr)
mm=list(models.values());reject(geometry,mm+[mm[0]])
x=copy.deepcopy(next(m for m in mm if len(m['expansion_district']['subparcels'])>1));x['expansion_district']['subparcels'][1]['box']=x['expansion_district']['subparcels'][0]['box'];reject(geometry,[x])
x=copy.deepcopy(next(m for m in mm if m.get('prey')));x['prey']['cycles'][0]['focal'][0]*=10;reject(capacity,x)
x=copy.deepcopy(next(m for m in mm if m.get('support') and max(m['route_days_q'])>0));x['route_days_q']=[0]*4;reject(capacity,x)
x=copy.deepcopy(mm);g=next(m for m in x if m.get('terminal_groups'));g['terminal_groups'][0]['start']+=1;reject(groups,x)
x=copy.deepcopy(next(m for m in mm if m.get('params',{}).get('blood')));x['prey']['efficiency']*=2;reject(capacity,x)
print('PASS independent R28: source/input checksums, 3833 identities, 679 parent residuals, conserved energy, exclusive district geometry, all selected stage/work/route certificates, 71 group terminals, 9 negative fixtures.')
