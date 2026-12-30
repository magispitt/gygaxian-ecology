"""Independent R27 reconciliation: no solver imports, historical geometry oracle reused."""
import collections as C,copy,contextlib,gzip,hashlib,io,json,math,runpy,sys
from pathlib import Path
with contextlib.redirect_stdout(io.StringIO()): V=runpy.run_path('scripts/validate_subterranean_resources_v121h.py')
read,near,check_box,overlap,dist,validate_stages,validate_work,web,reject=map(V.get,['read','near','check_box','overlap','dist','validate_stages','validate_work','web','reject'])
R=Path('research/reconciliation');d=read('v121i_specialized_detail.json.gz');m=read('v121i_specialized_candidate.json');p=read('v121h_subterranean_detail.json.gz')
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
assert m['detail_sha256']==sha(R/'v121i_specialized_detail.json.gz')
assert sha(Path(sys.argv[1]))==d['source_sha256']==p['source_sha256']
for n,h in m['input_sha256'].items():assert sha(R/n)==h
E=V['E'];P=V['P'];g=V['g'];T=V['t'];DAYS=[91,91,91,92];M,F,K,I='RES:animal_edible','RES:forage_dry','RES:crop_dry','RES:fish_edible'
old={r['id']:r for r in p['rows_register']};rows={r['id']:r for r in d['rows_register']}
assert len(rows)==len(old)==len(d['rows_register'])==3833 and set(rows)==set(old)
models={x['id']:x for x in d['models']};selected={k:x for k,x in models.items() if x['status'].startswith('conditional_')};assert len(models)==len(d['models'])
scope={'held_specialized_source_mechanism','deferred_subterranean','deferred_planar'}
def validate_rows(rr):
 seen=set();allocated=C.Counter()
 for r in rr:
  assert r['id'] not in seen;seen.add(r['id']);x=old[r['id']]
  assert all(r[k]==x[k] for k in ('profile','population_id','period','scope','plane','tile'))
  assert r['parent_resource']==x['resource'];near(r['parent_kg'],x['remaining_kg'])
  if r['scope'] not in scope:assert r['resource']==x['resource'] and not r['allocations'] and not r['demand_delta_MJ'];near(r['remaining_kg'],x['remaining_kg'])
  if r['demand_delta_MJ']:
   assert r['profile']=='S0161';near(r['demand_delta_MJ'],-r['parent_kg']*E[r['parent_resource']])
  assert min(r['remaining_kg'],r['credit_kg'])>=-1e-6
  near(r['parent_kg']*E[r['parent_resource']]+r['demand_delta_MJ'],(r['remaining_kg']+r['credit_kg'])*E[r['resource']])
  near(sum(a['kg'] for a in r['allocations']),r['credit_kg'])
  for a in r['allocations']:
   x=selected[a['id']];assert a['interval']==P[r['population_id']]['census_interval'] and a['kg']>=0 and r['profile'] in x['profiles']
   if x.get('plane'):assert r['plane']==x['plane']
   else:assert r['plane'].startswith('Prime Material') and r['tile']==x['tile']
   allocated[a['id'],r['resource'],int(r['period'][-1])-1]+=a['kg']
 assert seen==set(old)
 for id,x in selected.items():
  for res,quant in x['required'].items():
   for j,n in enumerate(quant):near(allocated[id,res,j],n)
validate_rows(list(rows.values()))
for key,rkey,ekey in [('parent_MJ','parent_kg','parent_resource'),('new_supply_MJ','credit_kg','resource'),('remaining_MJ','remaining_kg','resource')]:
 near(d[key],sum(r[rkey]*E[r[ekey]] for r in rows.values()))
near(d['demand_delta_MJ'],sum(r['demand_delta_MJ'] for r in rows.values()));near(d['parent_MJ']+d['demand_delta_MJ']-d['new_supply_MJ'],d['remaining_MJ'])
assert sum(r['remaining_kg']>1e-6 for r in rows.values())==d['positive_after']
used=V['used'];exp=set()
def check_expansion(x,ids):
 a=x['expansion_district'];assert a['id'] not in ids;ids.add(a['id']);near(a['side_km']**2,x['required_area_km2']);near(a['area_km2'],x['required_area_km2']);assert a['maximum_local_route_km']<=x['route_limit_km']+1e-4;near(a['side_km']*math.sqrt(2)+x['recipient_spread_km'],a['maximum_local_route_km']);assert not x['footprint'] and 'plane' not in x
def astral(x):
 assert x['adult_mandatory']==1081 and x['plane']=='Astral Plane'
 near(x['required_area_km2']*1e6,sum(x['bed_m2'].values())+x['raw_collection_area_m2']+x['water_collection_area_m2']+x['housing_m2']+x['stock_rooms_m2'])
 near(x['raw_dry_input_kg_y'],x['gross_kg_y'][K]+x['gross_kg_y'][M]*.25)
 near(x['raw_collection_area_m2']*x['raw_yield_kg_m2_y'],x['raw_dry_input_kg_y']);near(x['water_collection_area_m2']*x['water_yield_l_m2_y'],x['water_makeup_l_y'])
 near(x['energy_input_MJ_y'],sum(v*E[k]/x['conversion_efficiency'] for k,v in x['gross_kg_y'].items()))
 assert x['energy_input_MJ_y']<=sum(x['bed_m2'].values())*x['native_flux_W_m2']*x['uptime']*365*86400/1e6
 assert x['worker_days_y']<=x['worker_days_available_y']
 assert x['carers']*10>=x['juvenile_support'] and x['juvenile_support']*x['juvenile_survival']/x['maturation_calendar_y']>=(x['adult_mandatory']+x['carers']+x['growers'])*x['mortality']
 for res,n in x['required'].items():near(x['gross_kg_y'][res]*.9,sum(n)+x['own_food_kg_y'][res])
 near(sum(x['own_food_kg_y'][k]*E[k] for k in (M,K)),x['support_MJ_y'])
areas=C.Counter();people=C.Counter()
for id,x in selected.items():
 if x.get('footprint'):
  near(sum(a['productive_claim_km2'] for a in x['footprint']),x['required_area_km2'])
  for a in x['footprint']:
   check_box(a,used);areas['annex']+=a['area_km2'] if a.get('annex') else 0
   mx=max(dist(a['anchor'],[v,w]) for v in [a['box'][0],a['box'][2]] for w in [a['box'][1],a['box'][3]])
   near(mx+a['offset'],a['max_km']);assert a['max_km']<=x['route_limit_km']+1e-5
   for edge in a['path']:assert any({edge['a'],edge['b']}=={v['a'],v['b']} and v['interface']==('coast' if edge['interface']=='new_land_coast_contact' else edge['interface']) for v in g['edges'])
  sub=C.defaultdict(list)
  for a in x['subparcels']:
   assert any(a['tile']==j['tile'] and math.isclose(overlap(a['box'],j['box']),a['area_km2'],abs_tol=1e-5) for j in x['footprint'])
   assert all(overlap(a['box'],v)<1e-5 for v in sub[a['tile']]);sub[a['tile']].append(a['box'])
  near(sum(a['area_km2'] for a in x['subparcels']),sum(a['area_km2'] for a in x['footprint']))
  areas['prime']+=x['required_area_km2'];people['prime']+=x['support']['cohort']['residents']
 elif x.get('expansion_district'):
  check_expansion(x,exp);areas['expansion']+=x['required_area_km2'];people['expansion']+=x['support']['cohort']['residents']
 else:
  assert x.get('plane') in ('Astral Plane','Elemental Plane of Earth');areas[x['plane']]+=x['required_area_km2']
 if x.get('stage'):validate_stages(x)
 if x['mode']=='connected_cave_food_web':web(x)
 if x['mode']=='fresh_plant':
  for j in range(4):
   near(x['field_gross_wet_kg_q'][j]*.25*.85,x['required'][F][j]);assert x['field_gross_wet_kg_q'][j]<=x['field_km2']*120000*x['field_seasons'][j]*.65+1e-4
 if x['mode']=='specialized_managed_conversion':
  for j in range(4):near(x['support']['demand'][j]['other_meat']*.6,x['required'][M][j])
 if x['mode']=='astral_native':astral(x)
 else:assert x['support']['area_pass'] and x['support']['result']['success']
 validate_work(x)
near(areas['prime'],d['new_prime_area_km2']);near(areas['annex'],d['new_annex_land_km2']);near(areas['expansion'],d['expansion_area_km2'])
near(d['conditional_surface_if_expanded_km2'],d['surface_km2']+areas['expansion'])
assert people['prime']==d['new_prime_residents'] and people['expansion']==d['expansion_residents']
for k,a in d['planar_area_km2'].items():near(areas[k],a)
o=d['owner_system'];assert (o['humans'],o['juveniles'],o['adult_females'],o['adult_males'],o['grimlocks'],o['adult_illithids'],o['elder_brain'],o['tadpoles'])==(16400000,14400000,1000000,1000000,59730,2000,1,None)
assert o['actual_certified_resource']==p['owner_system']['actual_certified_resource'] and o['actual_resource_credit_MJ']==0 and not o['stationary_reference_compatible']
idx={x['id']:x for x in d['nonordinary_index']};assert len(idx)==len(d['nonordinary_index'])==d['indexed_nonordinary_period_rows']
orig={x['id']:x for q in T['periods'] for x in q['demands']}
for id,x in idx.items():
 y=orig[id]
 for k in ('required','satisfied','unmet','resource_id','population_id','habitat_id'):assert x[k]==y[k]
 if x['required'] is None:assert x['disposition']=='unknown_not_zero'
assert {x['id'] for x in d['inherited_hold_index']}=={x['id'] for x in T['holds']}
assert set(d['inherited_dependency_ids'])=={x['id'] for x in T['dependencies']}
sp=d['nonordinary']['psionic'];assert len(sp['cycle'])==8 and sp['support_economy']['cohort']['workers']>=sp['conditional_trained_adult_roster']
for q in sp['cycle']:
 assert q['cast_slots']<=q['available_slots'];near(q['produced_points'],q['cast_slots']*5);near(q['produced_points'],q['required_points']+q['unused_points']);near(q['opening_points_per_recipient'],q['closing_points_per_recipient'])
assert len(d['source_special_review_index'])==88 and len(d['source_special_route_index'])==112
assert not d['global_feasible'] and not d['physical_global_verified'] and not d['baseline_changed']
# Negative fixtures: double credits, prior parcel overlap, unauthorized diet
# reduction, impossible planar energy, duplicate expansion claim, host credit.
r0=next(r for r in rows.values() if r['allocations']);bad=copy.deepcopy(list(rows.values()));next(r for r in bad if r['id']==r0['id'])['allocations'].append(r0['allocations'][0]);reject(lambda:validate_rows(bad))
first=next(a for x in selected.values() for a in x['footprint']);reject(lambda:check_box(first,used))
x=next(x for x in selected.values() if x.get('expansion_district'));reject(lambda:check_expansion(x,exp))
a=next(x for x in selected.values() if x['mode']=='astral_native');bad=copy.deepcopy(a);bad['native_flux_W_m2']=0;reject(lambda:astral(bad))
bad=copy.deepcopy(list(rows.values()));r=next(r for r in bad if r['profile']=='S0154' and r['parent_kg']>0);r['demand_delta_MJ']=-r['parent_kg']*E[r['parent_resource']];r['remaining_kg']=0;reject(lambda:validate_rows(bad))
replay=read('v121i_specialized_replay.json');assert {x['id'] for x in replay['results']}==set(selected)
assert all(len(x['quarters'])==8 and all(q['scope_unmet']==0 for q in x['quarters']) for x in replay['results'])
print('PASS R27 source, 3833 stable identities, allocation/plane/area conservation, renewable replay, indexed holds and negative fixtures')
