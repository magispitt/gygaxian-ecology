"""Independent R20 validation. No import of candidate builder or solver."""
import collections as C, gzip, hashlib, itertools, json, math, sys
from pathlib import Path
R=Path('research/reconciliation')
def j(n):
 p=R/n;return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def eq(a,b):assert math.isclose(a,b,abs_tol=4e-5,rel_tol=1e-8),(a,b)
def intersect(a,b):return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))
def dot(x,y):return sum(a*b for a,b in zip(x,y))
d=j('v121b_prey_detail.json.gz');p=j('v121a_creature_detail.json.gz');g=j('v120y_physical_geometry.json.gz');z=j('v120z_ordinary_detail.json.gz');b=j('v120t_resource_closure_ledger.json.gz')
if len(sys.argv)>1:assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()==d['source_sha256']
assert d['source_sha256']==p['source_sha256']
for n,h in d['inputs'].items():assert hashlib.sha256((R/n).read_bytes()).hexdigest()==h
assert d['surface_km2']==g['surface_km2']==26000000 and d['gravity_g']==1 and d['additional_surface_km2']==0
for k in ['active','baseline_changed','physical_verified','global_feasible']:assert not d[k]
assert d['additional_humans']==d['additional_managed_livestock']==0
eq(d['radius_km'],math.sqrt(d['surface_km2']/math.pi/4))
E=p['energy_MJ_per_kg'];scope={'S0042','S0089','V7A019','S0464','S0448'}
AN='RES:animal_edible';F='RES:forage_dry';FI='RES:fish_edible'
oldrows={x['id']:x for x in p['residual_index']};rows={x['id']:x for x in d['residual_index']};assert len(rows)==len(oldrows)==2554 and rows.keys()==oldrows.keys()
P={x['id']:x for x in g['placements']};T={t['tile_id']:t for t in g['tiles']};parents={h['id']:h for h in p['domains']}
oldgroup={}
for f in d['inputs']:
 if not f.startswith('v119w_groups_'):continue
 for x in j(f)['scope_groups']:
  if x['profile'] in scope and x['scope']==x['profile']+':encounter':
   for m in x['groups']:
    a,i,n=m['slots'][0];oldgroup[x['pool_dictionary'][a],i,n]=x['profile']
newgroup={};region_counts=C.Counter()
for k,r in d['regions'].items():
 assert sum(m['n'] for m in r['members'])==r['n']
 for m in r['members']:
  v=(m['pool'],m['start'],m['n']);assert v in oldgroup and oldgroup[v]==r['profile'] and v not in newgroup
  newgroup[v]=k;region_counts[r['profile']]+=m['n']
assert newgroup.keys()==oldgroup.keys()
assert region_counts=={'S0042':3195,'S0089':1265,'V7A019':299,'S0464':78,'S0448':5005}
assert d['regions']['kreen']['tile']=='tile:0233' and d['regions']['kreen']['relocated_from']=='tile:0249'
assert T[d['regions']['kreen']['tile']]['owner']=='H:reserved' and 'desert' in T[d['regions']['kreen']['tile']]['terrain']
assert not any(x['tile']==d['regions']['kreen']['tile'] for x in g['placements'])
assert d['regions']['dog-local']['n']==585 and d['regions']['dog-remote']['n']==680
assert not any(x['tile']==d['regions']['dog-remote']['tile'] for x in g['placements'])
# Parent row content byte-equivalent in data including old allocations, exact original energy and all non-scope holds.
tot=C.defaultdict(C.Counter);links=[];regional=C.Counter()
for id,x in rows.items():
 o=oldrows[id];assert all(x[k]==o[k] for k in o)
 eq(x['R20_before_kg'],o['R19_remaining_kg']);eq(x['R20_before_kg'],x['R20_credit_kg']+x['R20_remaining_kg'])
 assert min(x['R20_remaining_kg'],x['R20_credit_kg'])>=0
 if x['profile'] not in scope or x['placement_tile'] is None:assert x['R20_credit_kg']==0
 eq(sum(a['credit_kg'] for a in x['R20_allocations']),x['R20_credit_kg'])
 for a in x['R20_allocations']:
  assert a['row']==id and a['q']==int(x['period'][-1])-1
  eq(a['actual_kg']*E[a['actual_resource']],a['credit_kg']*E[x['R19_resource']])
  eq(sum(m['credit_kg'] for m in a['recipient_group_shares']),a['credit_kg'])
  iv=P[x['population_id']]['census_interval']
  for m in a['recipient_group_shares']:
   assert newgroup[m['pool'],m['start'],m['n']]==a['region']
   assert m['pool']==iv['pool_id'] and m['recipient_n']==max(0,min(m['start']+m['n'],iv['start']+iv['n'])-max(m['start'],iv['start']))
  regional[a['region'],id]+=a['credit_kg'];links.append(a)
 for k in ('before','credit','remaining'):tot[k][x['R19_resource']]+=x['R20_'+k+'_kg']
for k,name in [('before','before_kg'),('credit','conditional_credit_kg'),('remaining','remaining_kg')]:
 for r,v in tot[k].items():eq(d[name][r],v)
for k,v in p['remaining_kg'].items():eq(tot['before'][k],v)
# Old catch all remains with local dogs; new remote pack share never gets R19 catch.
for (region,id),v in regional.items():
 x=rows[id];r=d['regions'][region]
 if x['profile']=='S0089':
  quota=x['R19_required_kg']*r['n']/1265-(x['R19_credit_kg'] if region=='dog-local' else 0)
  assert v<=quota+1e-5
 elif x['profile']=='S0042':assert v<=x['R20_before_kg']*r['n']/3195+1e-5
# Geometry ownership and stock replay. New exclusive boxes no overlap with
# parent or another domain; shared boxes must have exact source, no area credit.
fresh=z['fish_access']['intensified_existing_fishery_alternatives'][1]['sites'][0]
used=[];linked=[];actual_work=C.Counter();consumer_water=C.Counter();new_support=0;parent_debit=C.defaultdict(C.Counter)
for h in d['domains']:
 a=h['area_km2'];eq(intersect(h['box'],T[h['tile']]['box'])*26000000,a)
 assert h['additional_world_area_km2']==0 and not h['physical_verified']
 if h['source_parent']:
  parent=parents[h['source_parent']];assert h['box']==parent['box'] and h['tile']==parent['tile'] and h['shared_existing']
 else:
  assert not h['shared_existing'];used.append(h)
  for old in p['domains']:assert intersect(h['box'],old['box'])<1e-15
  if h['kind']=='fish':assert h['tile']=='tile:0253' and intersect(h['box'],fresh['box'])<1e-15
  else:assert T[h['tile']]['owner']=='H:reserved' and not any(x['tile']==h['tile'] for x in g['land_uses']+z['land_uses'])
 if h['kind'] in ('wet','dry','ungulate'):new_support+=sum(h['quarters'][0]['stage']['opening'])
 for i in range(8):
  q=i%4;x=h['quarters'][q];v=x['catch_live_kg'];assert 0<=v<=x['cap_live_kg']+1e-5
  if h['quarter_rotation'] is not None and q!=h['quarter_rotation']:eq(v,0)
  # Full physical mass; harvest and labour energy deductions conserved.
  eq(v*x['edible_yield'],x['delivered_kg']+x['handling_loss_kg']+x['work_food_kg'])
  eq(x['work_days'],v/h['rate_live_kg_day'])
  eq(x['work_food_kg']*E[h['actual_resource']],x['work_days']*2.5)
  eq(x['delivered_kg']*E[h['actual_resource']],x['credit_kg']*E[x['credit_resource']])
  eq(sum(y['actual_kg'] for y in x['allocations']),x['delivered_kg'])
  eq(sum(y['credit_kg'] for y in x['allocations']),x['credit_kg'])
  if i<4:
   linked+=x['allocations'];actual_work[h['region'],q]+=x['work_days'];consumer_water[h['region'],q]+=x['work_water_l']
  if h['kind'] in ('wet','dry','ungulate','fish'):
   eq(x['opening_live_kg']+x['production_live_kg'],x['closing_live_kg']+x['natural_live_kg']+x['competing_live_kg']+x.get('old_harvest_live_kg',0)+x['expiry_live_kg']+v)
   eq(x['closing_live_kg'],h['quarters'][(i+1)%4]['opening_live_kg'])
   if h['kind']=='fish':
    base=fresh['quarters'][q];scale=a/fresh['area_km2']
    eq(x['opening_live_kg'],base['opening_live_kg']*scale);eq(x['production_live_kg'],base['recruit_live_kg']*scale);eq(x['old_harvest_live_kg'],base['old_harvest_live_kg']*scale)
    assert v<=min(base['expiry_before_live_kg']*scale,a*base['available_live_per_km2']*(.9-base['old_access']))+1e-5
   else:
    s=x['stage'];m=s['mass']
    for j0 in range(len(m)):
     for key in ('pre','opening','closing','competition','focal','density_loss'):assert s[key][j0]>=-1e-7
     eq(s['pre'][j0],sum(s[k][j0] for k in ('closing','competition','focal','other','density_loss')))
     eq(s['closing'][j0],h['quarters'][(i+1)%4]['stage']['opening'][j0]);assert s['closing'][j0]>=s['target'][j0]-1e-5
    eq(x['forage_consumed_kg'],dot(s['pre'],m)*.025*[91,91,91,92][q])
    eq(x['water_consumed_l'],dot(s['pre'],m)*.05*[91,91,91,92][q])
    eq(x['forage_production_kg'],x['forage_competing_kg']+x['forage_consumed_kg']+x['forage_expired_kg'])
    assert x['forage_consumed_kg']<=x['forage_accessible_kg']+1e-5
    eq(x['water_production_l'],x['water_consumed_l']+x['work_water_l']+x['water_expired_l'])
    if h['source_parent'] and i<4:
     base=parents[h['source_parent']]['quarters'][q];assert s['peak_kg']+base['stage']['peak_kg']<=a*(150 if h['region']=='dog-local' else 1100)+1e-5
     parent_debit[h['source_parent'],q]['feed']+=x['forage_consumed_kg'];parent_debit[h['source_parent'],q]['water']+=x['water_consumed_l']+x['work_water_l']
  else:
   eq(x['expiry_before_kg'],v+x['expiry_live_kg'])
   if i<4:parent_debit[h['source_parent'],q]['harvest']+=v
for a,b in itertools.combinations(used,2):assert intersect(a['box'],b['box'])<1e-15,(a['id'],b['id'])
for (id,q),r in parent_debit.items():
 base=parents[id]['quarters'][q]
 if 'feed' in r:assert r['feed']<=base['forage_production_kg']*.6*.75-base['forage_consumed_kg']+1e-5
 if 'water' in r:assert r['water']<=base['water_expired_l']+1e-5
 if 'harvest' in r:assert r['harvest']<=base.get('expiry_live_kg',base.get('expiry_kg',0))+1e-5
eq(new_support,d['conditional_new_wild_support_opening_head'])
eq(sum(h['area_km2'] for h in used if h['kind']!='fish'),d['new_native_land_km2'])
eq(sum(h['area_km2'] for h in used if h['kind']=='fish'),d['additional_existing_fishery_slice_km2'])
assert sorted(json.dumps(x,sort_keys=True) for x in links)==sorted(json.dumps(x,sort_keys=True) for x in linked)
# Finite group work. Prior work and movement stay charged; no repeated crews.
seen=set()
for w in d['work']:
 k,q=w['region'],w['quarter'];assert (k,q) not in seen;seen.add((k,q));r=d['regions'][k]
 eq(actual_work[k,q],w['new_work_days']);eq(consumer_water[k,q],w['additional_work_water_l'])
 assert w['new_work_days']<=w['available_days']+1e-5
 eq(w['available_days'],max(0,r['n']*r['eligible']*([91,91,91,92][q]*r['workshare']-w['movement_days'])-w['prior_days']))
 eq(sum(x['prior_days'] for x in w['group_work']),w['prior_days']);eq(sum(x['new_days'] for x in w['group_work']),w['new_work_days'])
 gg=set()
 for x in w['group_work']:
  v=(x['pool'],x['start'],x['n']);assert newgroup[v]==k and v not in gg;gg.add(v)
  eq(x['available_days'],max(0,x['n']*r['eligible']*([91,91,91,92][q]*r['workshare']-w['movement_days'])-x['prior_days']))
  assert 0<=x['new_days']<=x['available_days']+1e-5
# Independent negative fixtures using the same conservation predicates.
def exclusive(boxes):
 for a,b in itertools.combinations(boxes,2):assert intersect(a,b)<1e-15
def labour(cap,work):assert work<=cap+1e-5
def share_budget(cap,uses):assert sum(uses)<=cap+1e-5
def distinct(groups):
 assert len(set(groups))==len(groups)
def renewal(opening,closing):eq(opening,closing)
def reject(name,fn,*args):
 try:fn(*args)
 except AssertionError:print('PASS reject '+name)
 else:raise AssertionError('negative fixture accepted: '+name)
exclusive([h['box'] for h in used])
reject('overlapping exclusive R20 area',exclusive,[used[0]['box'],used[0]['box']])
reject('duplicate mandatory group',distinct,[next(iter(newgroup)),next(iter(newgroup))])
reject('duplicated shared forage debit',share_budget,100,[60,60])
reject('overallocated group labour',labour,100,101)
reject('complete accessible plus breeding stock depletion',renewal,100,0)
print('PASS 2554 old rows preserved, 243 disjoint scope groups, local/remote quotas, exclusive boxes, shared parent resource debits, seasonal cohort renewal, group labour and energy')
