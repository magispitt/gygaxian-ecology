"""Read-only independent R29 validation; reuse predecessor exclusion oracle."""
import collections as C,contextlib,copy,gzip,hashlib,io,json,math,runpy,sys
from pathlib import Path
R=Path('research/reconciliation')
def read(n):return json.loads(gzip.decompress((R/n).read_bytes()) if n.endswith('.gz') else (R/n).read_bytes())
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def near(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-4),(a,b)
with contextlib.redirect_stdout(io.StringIO()):V=runpy.run_path('scripts/validate_specialized_resources_v121i.py')
d=read('v121k_integrated_detail.json.gz');m=read('v121k_integrated_candidate.json');j=read('v121j_ordinary_detail.json.gz');i=read('v121i_specialized_detail.json.gz');g=V['g'];S=g['surface_km2'];tiles={x['tile_id']:x for x in g['tiles']}
assert d['parent']=='05e4c7ab978b01381f99e38c9aaa015979b92eb8' and d['gravity_g']==1 and S==d['surface_km2']==26000000
assert not d['ready_for_R30'] and not d['global_feasible'] and not d['physical_global_verified'] and not d['baseline_changed']
assert m['detail_sha256']==sha(R/'v121k_integrated_detail.json.gz') and d['source_sha256']==sha(sys.argv[1])
for f,h in d['input_sha256'].items():assert sha(R/f)==h
for k,v in m.items():
 if k!='detail_sha256':assert d[k]==v
near(d['radius_km'],math.sqrt(S/(4*math.pi)))
def area(b):return (b[2]-b[0])*(b[3]-b[1])*S
def overlap(a,b):return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))*S
def reject(fn):
 try:fn()
 except AssertionError:return
 raise AssertionError('negative fixture accepted')
def geometry(ss):
 used=copy.deepcopy(V['used']);ids=set()
 for x in ss:
  assert x['id'] not in ids;ids.add(x['id'])
  t=tiles[x['tile']];b=x['box'];near(area(b),x['area_km2']);near(overlap(b,t['box']),area(b));assert t['band']==x['band']
  assert all(overlap(b,q)<1e-5 for q in used[x['tile']]),x['id'];used[x['tile']].append(b)
  if x.get('annex') or x.get('mode')=='shelf':assert t['owner']=='R14:uncredited' and t['medium']=='marine_reserve'
  else:assert t['owner']=='H:reserved' and t['medium']=='land'
  if x.get('subparcels'):
   near(sum(a['area_km2'] for a in x['subparcels']),area(b));ps=[]
   for s in x['subparcels']:
    near(area(s['box']),s['area_km2']);near(overlap(s['box'],b),s['area_km2']);assert all(overlap(s['box'],a)<1e-5 for a in ps);ps.append(s['box'])
  if x.get('route_path'):
   old=x['origin_point'];off=0.;at=x['origin_tile']
   for a,b,pa,pb,link in x['route_path']:
    assert a==at
    if link in ('land','shore_or_mouth'):assert any({a,b}=={e['a'],e['b']} and link==e['interface'] for e in g['edges'])
    else:assert link in ('new_land_coast_contact','shelf_coast_contact') and any({a,b}=={e['a'],e['b']} and e['interface']=='coast' for e in g['edges'])
    off+=V['dist'](old,pa);old=pb;at=b
   assert at==x['tile'];near(off,x['offset_km'])
   bound=off+max(V['dist'](old,[xx,yy]) for xx in (x['box'][0],x['box'][2]) for yy in (x['box'][1],x['box'][3]))
   near(bound,x['route_bound_km'])
   near(x['total_route_bound_km'],bound+x['recipient_spread_km'])
  if x.get('status')=='local_geometry_and_route_bound':assert x['connected_route'] and not x['flags'] and x['total_route_bound_km']<=x['funded_limit_km']+1e-6
sites=[x for x in d['sites'] if 'box'in x]+[f['site'] for f in d['freight'] if 'site'in f]+[d['tarrasque']['site'],d['throat_leech']['site']]+[d['special_mechanisms'][k]['site'] for k in ('mineral','mist','thought_eater') if 'box' in d['special_mechanisms'][k]['site']]
geometry(sites);reject(lambda:geometry(sites+[dict(sites[0],id='duplicate:geometry')]))
oldmods={x['id']:x for x in i['models']+j['models'] if x.get('expansion_district')};assert set(oldmods)=={s['id'] for s in d['sites']} and len(oldmods)==65
for s in d['sites']:
 near(s['area_km2'],oldmods[s['id']]['required_area_km2'])
near(sum(s['area_km2'] for s in sites),d['new_footprint_km2']);near(sum(d['composition_km2'].values()),S)
assert d['composition_km2']['marine_reserve']>=0
E={'RES:animal_edible':6,'RES:forage_dry':7,'RES:crop_dry':14,'RES:fish_edible':5}
orig={x['id']:x for x in j['rows_register']};rr=d['ordinary_rows']
def validate_rows(rr):
 seen=set()
 for r in rr:
  assert r['id'] not in seen;seen.add(r['id']);o=orig[r['id']]
  assert all(r[k]==o[k] for k in ('profile','population_id','period','resource'))
  near(r['parent_MJ'],o['remaining_kg']*E[o['resource']]);near(r['parent_MJ']+r['delta_MJ'],r['conditional_new_MJ']+r['remaining_MJ'])
  assert min(r['remaining_MJ'],r['conditional_new_MJ'])>=0
  if r['mechanism']:assert r['profile'] in ('S0447','S0285') and r['parent_MJ']>0
  else:near(r['delta_MJ'],0);near(r['conditional_new_MJ'],0)
 assert seen==set(orig) and len(seen)==3833
validate_rows(rr);reject(lambda:validate_rows(rr+[rr[0]]))
for k in ['parent_MJ','delta_MJ','remaining_MJ','conditional_new_MJ']:near(sum(x[k] for x in rr),d[{'parent_MJ':'ordinary_parent_MJ','delta_MJ':'ordinary_delta_MJ','remaining_MJ':'ordinary_remaining_MJ','conditional_new_MJ':'ordinary_conditional_supply_MJ'}[k]])
assert sum(r['remaining_MJ']>1e-6 for r in rr)==4 and {r['profile'] for r in rr if r['remaining_MJ']>1e-6}=={'S0370'}
tr=d['tarrasque'];near(tr['bmr_MJ_day'],.293*tr['mass_kg']**.75);near(sum(e['active_days']+e['dormant_days'] for e in tr['events']),4380)
assert 29<tr['dormant_days']/tr['active_days']<31 and len(tr['replay'])==24
near(tr['annualized_MJ'],sum(e['food_energy_MJ'] for e in tr['events'])/12)
for e in tr['events']:
 near(e['food_energy_MJ'],e['active_days']*tr['active_MJ_day']+e['dormant_days']*tr['dormant_MJ_day'])
 near(e['plant_dry_kg']*7+e['animal_edible_kg']*6,e['food_energy_MJ'])
 near(e['animal_live_removed_for_food_kg'],e['animal_edible_kg']/.65)
 assert e['plant_dry_kg']<=e['plant_disturbance_kg'] and e['animal_live_removed_for_food_kg']<=e['animal_disturbance_kg']
 assert e['storage_fat_equiv_kg']<=.3*tr['mass_kg']
near(sum(tr['area_components_km2'].values()),tr['site']['area_km2'])
for q,days in zip(tr['game_forage_seasons'],[91,91,91,92]):
 near(q['demand_kg'],tr['max_native_game_live_kg']*.03*days);assert q['available_kg']>=q['demand_kg']
assert sum(q['water_l'] for q in tr['game_forage_seasons'])<=tr['accessible_water_l_y']

near(sum(x['conditional_new_MJ'] for x in rr if x['profile']=='S0447'),tr['annualized_MJ'])
le=d['throat_leech'];near(le['required_blood_kg_y'],le['n']*le['reference_blood_kg_head_y']);near(le['full_MJ_y'],le['required_blood_kg_y']*3)
near(sum(x['conditional_new_MJ'] for x in rr if x['profile']=='S0285'),le['full_MJ_y'])
assert le['n']==21 and le['annual_donor_capacity_kg']>=le['required_blood_kg_y']
for x in le['stage_cycles']:
 near(x['adults_open']-x['adult_natural_loss']+x['maturation'],x['adults_close']);near(x['young_open']-x['juvenile_natural_loss']-x['maturation']-x['uncredited_dispersal']+x['births'],x['young_close'])
# Workforce requirements are completely incremental by district; no worker,
# crop, cart, or geometric capacity credit from the earlier producer models.
seen=set();by={x['id']:x for x in d['sites']}
for f in d['freight']:
 assert not seen.intersection(f['districts']);seen.update(f['districts'])
 z=f['support'];assert z['result']['success'] and z['area_pass'];c=z['cohort'];assert c['workers']<=c['adults'] and c['adults']+c['children']==c['residents'];assert c['births']==c['deaths'] and c['adult_entries']==c['adult_exits']
 for q,n in enumerate(f['extra_cart_days_q']):
  near(n,sum(by[x]['extra_cart_days_q'][q] for x in f['districts']));near(f['external_demand'][q]['other_forage'],8*n);near(f['external_demand'][q]['other_water'],40*n)
  near(f['service_days_q'][q],2*n+f['road_km_upper']*14/4)
  assert z['result']['quarters'][q]['general_days']<=z['work']['general'][q]+1e-5
 near(f['site']['area_km2'],z['exclusive_area_km2']+f['road_area_km2'])
assert seen=={x['id'] for x in d['sites'] if x.get('connected_route') and any(x.get('extra_cart_days_q',[]))}
# Specialized historical period IDs are immutable and unknowns not converted.
old={x['id']:x for x in i['nonordinary_index']};assert len(old)==2080;assert set(old)=={x['id'] for x in d['specialized_index']}
for x in d['specialized_index']:
 o=old[x['id']]
 for k in ('resource_id','population_id','period','required','disposition'):assert x[k]==o[k]
 assert x['new_certified_credit']==0
assert sum(x['required'] is None for x in d['specialized_index'])==1856
assert sum('conditional_reference_witness' in x for x in d['specialized_index'])==32
sp=d['special_mechanisms'];rock=sp['mineral'];near(rock['conservative_events_y']*rock['reference_meal_kg'],rock['short_interval_kg_y']);near(rock['short_interval_exposure_km2']*rock['exposed_rock_kg_km2_y'],rock['annual_exposure_capacity_kg'])
for y in rock['cycle_years']:
 near(y['accessible_open_kg']+y['new_exposure_kg']-y['food_kg'],y['accessible_close_kg']);near(y['finite_bedrock_open_kg']-y['new_exposure_kg'],y['finite_bedrock_close_kg']);assert y['finite_bedrock_close_kg']>=0
mist=sp['mist'];near(mist['game_points_y']*mist['kg_per_game_point'],mist['required_blood_kg_y']);assert mist['adult_annual_blood_capacity_kg']>=mist['required_blood_kg_y']
for y in mist['stage_cycles']:
 near(y['adults_open']-y['adult_loss']+y['maturation'],y['adults_close']);near(y['young_open']-y['young_loss']-y['maturation']-y['dispersal']+y['births'],y['young_close'])
for frac,days in zip(mist['seasonal_forage_shares'],[91,91,91,92]):assert mist['annual_forage_capacity_kg']*frac>=mist['annual_forage_dry_kg']*days/365
psych=sp['thought_eater'];assert psych['daily_cast_slots']<=psych['daily_slots_capacity'];near(psych['daily_cast_slots']*5,psych['daily_required_points']+psych['daily_unused_per_recipient']*psych['n'])
near(psych['site']['area_km2'],sp['psionic']['support_economy']['exclusive_area_km2'])
for ref in d['producer_register']:assert sha(R/ref['source'])==ref['source_sha256']
for n,h in d['prior_geometry_refs'].items():assert sha(R/n)==h

o=d['owner'];assert (o['humans'],o['juveniles'],o['adult_females'],o['adult_males'],o['grimlocks'],o['adult_illithids'],o['elder_brain'],o['tadpoles'])==(16400000,14400000,1000000,1000000,59730,2000,1,None)
assert o['actual_resource_credit_MJ']==0 and all(v==0 for v in o['verified_eligible_supply'].values())
assert d['inherited_dependency_ids']==j['inherited_dependency_ids'] and d['inherited_hold_index']==j['inherited_hold_index']
replay=read('v121k_integrated_replay.json');assert not replay['global_feasible'];assert len(replay['results'])==len(d['freight'])+3
print('PASS R29 source/IDs/area and overlap negatives, route bounds, numerical scoped resources, owner/planar specialization holds, replay')
