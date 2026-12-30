"""Independent read-only reconciliation, conservation, placement and negatives."""
import collections as C,gzip,hashlib,json,math,sys
from pathlib import Path
R=Path('research/reconciliation')
def read(n):
 p=R/n;return json.loads(gzip.decompress(p.read_bytes()) if n.endswith('.gz') else p.read_bytes())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def near(x,y):assert math.isclose(x,y,abs_tol=1e-4,rel_tol=1e-8),(x,y)
d=read('v121f_giant_detail.json.gz');m=read('v121f_giant_candidate.json')
assert m['detail_sha256']==sha(R/'v121f_giant_detail.json.gz') and sha(Path(sys.argv[1]))==d['source_sha256']
for n,h in m['input_sha256'].items():assert sha(R/n)==h
e=read('v121e_physiology_detail.json.gz');t=read('v120t_resource_closure_ledger.json.gz');v=read('v120t_resource_closure_residual.json.gz');delta=read('v120t_resource_closure_delta.json.gz')
g=read('v120y_physical_geometry.json.gz');y,z,b,c,u,k=[read(n) for n in ['v120y_physical_detail.json.gz','v120z_ordinary_detail.json.gz','v121a_creature_detail.json.gz','v121b_prey_detail.json.gz','v121c_subterranean_detail.json.gz','v121d_capacity_detail.json.gz']]
P={x['id']:x for x in t['populations']};G={x['tile_id']:x for x in g['tiles']};gp={x['id']:x for x in g['placements']}
old={x['id']:x for x in e['rows_register']};rows={x['id']:x for x in d['rows_register']};assert len(rows)==len(d['rows_register'])==3833
assert set(old)<=set(rows) and len(set(rows)-set(old))==1215
res={(x['period'],x['id']):x for x in v};rec={(x['period'],x['id']):x for x in d['reconciliation']};assert len(rec)==1355
idx={(x['period'],x['population_id']) for x in old.values()};delta_text=json.dumps(delta['demands'],separators=(',',':'))
for period,rid,pid,resource,amount,scope in e['unrepresented_historical_scope_demand']:
 x=rec[period,rid];v0=res[period,rid];near(x['kg'],amount);near(v0['unmet'],amount);assert x['population_id']==pid and x['resource']==resource
 if scope=='H:reference_support_held':assert rid not in rows and P[pid]['reference_only'] and P[pid]['quantity'] is None and x['status'].startswith('nonadditive')
 else:
  r=rows[rid];assert r['population_id']==pid and r['period']==period and (period,pid) not in idx and v0['klass']=='mandatory';near(r['restored_kg'],amount);assert rid not in delta_text
models={x['id']:x for x in d['models']};assert len(models)==len(d['models']);selected={mid:x for mid,x in models.items() if x['status']=='conditional_numeric_and_local_placement'}
E={'RES:animal_edible':6.,'RES:forage_dry':7.,'RES:crop_dry':14.,'RES:fish_edible':5.}
def validate_rows(rr):
 allocated=C.Counter();seen=set()
 for r in rr:
  assert r['id'] not in seen;seen.add(r['id'])
  if r['id'] in old:
   x=old[r['id']];assert x['population_id']==r['population_id'] and x['period']==r['period'];near(r['parent_kg'],x['remaining_kg'])
  assert r['remaining_kg']>=-1e-6
  near((r['parent_kg']+r['restored_kg'])*E[r.get('original_resource',r['resource'])],(r['remaining_kg']+r['credit_kg'])*E[r['resource']])
  near(sum(a['kg'] for a in r['allocations']),r['credit_kg'])
  for a in r['allocations']:
   assert a['id'] in selected and a['interval']==P[r['population_id']]['census_interval'] and a['kg']>=0
   assert selected[a['id']]['resource']==r['resource'];allocated[a['id'],int(r['period'][-1])-1]+=a['kg']
 for id,x in selected.items():
  for q,n in enumerate(x['required_kg_q']):near(allocated[id,q],n)
validate_rows(list(rows.values()))
near(d['parent_MJ']+d['restored_MJ']-d['new_supply_MJ'],d['remaining_MJ'])
# Independently reconstruct all pre-existing allocated footprints.
used=C.defaultdict(list)
for x in g['land_uses']+y['land_uses']+z['land_uses']+b['domains']+c['domains']+u['parcels']+z['fish_access']['sites']:
 if x.get('box') and x.get('tile'):used[x['tile']].append(x['box'])
for x in k['domains']:used[x['tile']].extend(x['boxes'])
for x in k['managed_herds']+k['trades']+e['new_trade_modules']:
 for name in ('footprint','support_footprint'):
  for a in x.get(name,[]):used[a['tile']].append(a['box'])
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
for id,x in selected.items():
 near(sum(j['productive_claim_km2'] for j in x['footprint']),x['required_area_km2'])
 for a in x['footprint']:
  check_box(a,used);area_total+=a['area_km2'];annex+=a['area_km2'] if a.get('annex') else 0
  mx=max(dist(a['anchor'],[v,w]) for v in [a['box'][0],a['box'][2]] for w in [a['box'][1],a['box'][3]])
  near(mx+a['offset'],a['max_km']);assert a['max_km']<=x['route_limit_km']+1e-5
  # All links are actual land adjacency or selected coastal extension.
  route=a['path']+[a['tile']]
  for p,q in zip(route,route[1:]):
   assert any({p,q}=={v['a'],v['b']} and v['interface']==('coast' if a.get('annex') and q==a['tile'] else 'land') for v in g['edges'])
 # Subparcels disjoint and sum to the entire footprint incl. idle new land.
 sub=C.defaultdict(list)
 for a in x['subparcels']:
  assert any(a['tile']==j['tile'] and math.isclose(overlap(a['box'],j['box']),a['area_km2'],abs_tol=1e-5) for j in x['footprint'])
  check_box(a,sub)
 near(sum(a['area_km2'] for a in x['subparcels']),sum(a['area_km2'] for a in x['footprint']))
 near(sum(a['area_km2'] for a in x['subparcels'] if a['purpose']!='uncredited_annex_slack'),x['required_area_km2'])
 s=x['support'];co=s['cohort'];assert co['adult_entries']==co['adult_exits'] and co['births']==co['deaths'];assert co['workers']<=co['adults'];near(co['residents'],co['adults']+co['children'])
 assert s['result']['success'] and s['result']['max_equality_residual_scaled']<1e-5 and s['result']['max_inequality_violation_scaled']<1e-5
 if x.get('irrigation'):
  w=x['irrigation'];near(w['storage_l'],w['reservoir_km2']*5e9);assert all(a<=b+1e-5 for a,b in zip(w['required_service_days_q'],s['service_days']))
  near(w['annual_draw_l'],sum(s['result']['crop_ha'].values())*10000*350/.6)
near(area_total,d['gross_exclusive_footprint_km2']);near(annex,d['new_annex_land_km2'])
assert d['surface_km2']==26000000 and d['gravity_g']==1 and not d['global_feasible'] and not d['baseline_changed']
for x in models.values():
 if x['id'] not in selected:assert not x['footprint'] and not any(a['id']==x['id'] for r in rows.values() for a in r['allocations'])
 if x.get('group_hunting_alternative'):
  a=x['group_hunting_alternative'];groups=a['sites'];s=sorted(groups,key=lambda g:g['start']);assert len(s)==a['group_count'];start=0
  for z in s:assert z['start']==start;start+=z['n']
  assert start==a['total_heads']
# Negative fixtures must fail, not merely be described.
def mustfail(fn):
 try:fn()
 except (AssertionError,KeyError):return
 raise AssertionError('negative fixture unexpectedly passed')
mustfail(lambda:validate_rows(list(rows.values())+[next(iter(rows.values()))]))
a=next(x for x in rows.values() if x['allocations']);fake=dict(a,credit_kg=a['credit_kg']+1);mustfail(lambda:validate_rows([fake if r['id']==a['id'] else r for r in rows.values()]))
p=next(iter(selected.values()))['footprint'][0];mustfail(lambda:check_box(p,used))
fake=dict(p,area_km2=p['area_km2']+1);mustfail(lambda:check_box(fake,C.defaultdict(list)))
r=read('v121f_giant_replay.json');assert len(r['results'])==len(models) and all(len(x['quarters'])==8 and all(q['scope_unmet']==0 for q in x['quarters']) for x in r['results'])
print('PASS source, hashes, historical scope classification, unique identities, all recipient energy, 19 upstream replays, selected spatial/area/irrigation conservation, four negative fixtures')
