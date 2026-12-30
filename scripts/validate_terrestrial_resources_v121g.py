"""Independent read-only reconciliation, conservation, placement and negatives."""
import collections as C,gzip,hashlib,json,math,sys
from pathlib import Path
R=Path('research/reconciliation')
def read(n):
 p=R/n;return json.loads(gzip.decompress(p.read_bytes()) if n.endswith('.gz') else p.read_bytes())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def near(x,y):assert math.isclose(x,y,abs_tol=1e-4,rel_tol=1e-8),(x,y)
d=read('v121g_terrestrial_detail.json.gz');m=read('v121g_terrestrial_candidate.json');p=read('v121f_giant_detail.json.gz')
assert m['detail_sha256']==sha(R/'v121g_terrestrial_detail.json.gz') and sha(Path(sys.argv[1]))==d['source_sha256']==p['source_sha256']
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
  near(r['parent_kg'],x['remaining_kg']);assert r['demand_delta_MJ']>=0 and r['remaining_kg']>=-1e-6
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
near(sum(r['demand_delta_MJ'] for r in rows.values()),d['demand_increase_MJ'])
near(sum(r['credit_kg']*E[r['resource']] for r in rows.values()),d['new_supply_MJ'])
near(sum(r['remaining_kg']*E[r['resource']] for r in rows.values()),d['remaining_MJ'])
near(d['parent_MJ']+d['demand_increase_MJ']-d['new_supply_MJ'],d['remaining_MJ'])
assert sum(r['remaining_kg']>1e-6 for r in rows.values())==d['positive_after']
# Independently reconstruct all pre-existing allocated footprints.
used=C.defaultdict(list)
for x in g['land_uses']+y['land_uses']+z['land_uses']+b['domains']+c['domains']+u['parcels']+z['fish_access']['sites']:
 if x.get('box') and x.get('tile'):used[x['tile']].append(x['box'])
for x in k['domains']:used[x['tile']].extend(x['boxes'])
for x in k['managed_herds']+k['trades']+e['new_trade_modules']:
 for name in ('footprint','support_footprint'):
  for a in x.get(name,[]):used[a['tile']].append(a['box'])
for x in p['models']:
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
# Independent V119w group codec, not T's resource accounting aliases
# (owlbear and roc have split audit-pool IDs).
canon_groups={}
for f in sorted(R.glob('v119w_groups_*.json')):
 for x in read(f.name)['scope_groups']:
  if x['scope']==x['profile']+':encounter':
   for h in x['groups']:
    canon_groups[x['scope']+':'+str(h['size'])]=[dict(pool=x['pool_dictionary'][n[0]],start=n[1],n=n[2]) for n in h['slots']]
for id,x in selected.items():
 near(sum(j['productive_claim_km2'] for j in x['footprint']),x['required_area_km2'])
 for a in x['footprint']:
  check_box(a,used);area_total+=a['area_km2'];annex+=a['area_km2'] if a.get('annex') else 0
  mx=max(dist(a['anchor'],[v,w]) for v in [a['box'][0],a['box'][2]] for w in [a['box'][1],a['box'][3]])
  near(mx+a['offset'],a['max_km']);assert a['max_km']<=x['route_limit_km']+1e-5
  if a.get('island'):assert 2*mx<=x['route_limit_km']+1e-5
  for edge in a['path']:
   assert any({edge['a'],edge['b']}=={v['a'],v['b']} and v['interface']==('coast' if edge['interface']=='new_land_coast_contact' else edge['interface']) for v in g['edges'])
 # Subparcel areas must be fully exclusive; slack is not farmed.
 sub=C.defaultdict(list)
 for a in x['subparcels']:
  assert any(a['tile']==j['tile'] and math.isclose(overlap(a['box'],j['box']),a['area_km2'],abs_tol=1e-5) for j in x['footprint'])
  check_box(a,sub)
 near(sum(a['area_km2'] for a in x['subparcels']),sum(a['area_km2'] for a in x['footprint']))
 near(sum(a['area_km2'] for a in x['subparcels'] if a['purpose']!='uncredited_slack'),x['required_area_km2'])
 co=x['support']['cohort'];assert co['adult_entries']==co['adult_exits'] and co['births']==co['deaths'];assert co['workers']<=co['adults'];near(co['residents'],co['adults']+co['children'])
 assert x['support']['result']['success'] and x['support']['result']['max_equality_residual_scaled']<1e-5 and x['support']['result']['max_inequality_violation_scaled']<1e-5
 if x.get('stage'):validate_stages(x)
 validate_work(x)
 if x.get('territory_sites'):
  sites=x['territory_sites'];starts=C.defaultdict(list);geo=C.defaultdict(list)
  for site in sites:
   f=site['site'];assert any(f['tile']==j['tile'] and math.isclose(overlap(f['box'],j['box']),f['area_km2'],abs_tol=1e-5) for j in x['footprint'])
   a=dict(f,annex=True);check_box(a,geo)
   assert canon_groups[site['group']['group_id']]==site['group']['members']
   for v in site['group']['members']:starts[v['pool']].append((v['start'],v['n']))
  for pid,ss in starts.items():
   end=0
   for i,n in sorted(ss):assert i==end;end+=n
   assert end==sum(v['n'] for sid,mem in canon_groups.items() if sid.startswith(x['profiles'][0]+':encounter:') for v in mem if v['pool']==pid)
  near(sum(s['site']['area_km2'] for s in sites),sum(a['area_km2'] for a in x['subparcels'] if a['purpose']=='mandatory_hunting_territories'))
 if x.get('regional_certificate'):
  reg=x['regional_certificate'];assert reg['members']==c['regions'][reg['region']]['members']
  for j,w in enumerate(reg['work']):
   near(x['required']['RES:animal_edible'][j],w['demand_kg']['RES:animal_edible']-w['credit_kg']['RES:animal_edible'])
near(area_total,d['gross_exclusive_footprint_km2']);near(annex,d['new_annex_land_km2'])
assert d['surface_km2']==26000000 and d['gravity_g']==1 and not d['global_feasible'] and not d['baseline_changed']
for x in models.values():
 if x['id'] not in selected:assert not x['footprint'] and not any(a['id']==x['id'] for r in rows.values() for a in r['allocations'])
def mustfail(fn):
 try:fn()
 except (AssertionError,KeyError):return
 raise AssertionError('negative fixture unexpectedly passed')
mustfail(lambda:validate_rows(list(rows.values())+[next(iter(rows.values()))]))
a=next(x for x in rows.values() if x['allocations']);fake=dict(a,credit_kg=a['credit_kg']+1);mustfail(lambda:validate_rows([fake if r['id']==a['id'] else r for r in rows.values()]))
px=next(iter(selected.values()))['footprint'][0];mustfail(lambda:check_box(px,used))
prey=next(x for x in selected.values() if 'stage' in x)
import copy
fake=copy.deepcopy(prey);fake['stage']['closing'][0]+=1;mustfail(lambda:validate_stages(fake))
fake=copy.deepcopy(prey);fake['capture_days_q'][0]=fake['capture_days_available_q'][0]+1;mustfail(lambda:validate_work(fake))
r=read('v121g_terrestrial_replay.json');assert len(r['results'])==len(selected) and all(len(x['quarters'])==8 and all(q['scope_unmet']==0 for q in x['quarters']) for x in r['results'])
print('PASS source, parent hashes, 3833 unique identities, exact recipient energy/allocations, exclusive area and routes, seasonal stock and stage replacement, workforce, five negative fixtures')
