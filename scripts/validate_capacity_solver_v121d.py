"""Independent R22 reconciliation, physical parcels, identities, two-year replay and negative fixtures."""
import collections as C,copy,csv,gzip,hashlib,json,math,sys
from pathlib import Path
R=Path('research/reconciliation')
def rd(f):
 p=R/f;return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def close(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-4),(a,b)
def le(a,b):assert a<=b+max(1e-4,abs(b)*1e-8),(a,b)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
x=rd('v121d_capacity_detail.json.gz');m=rd('v121d_capacity_candidate.json');par=rd('v121c_subterranean_detail.json.gz');g=rd('v120y_physical_geometry.json.gz');a=rd('v121a_creature_detail.json.gz');b=rd('v121b_prey_detail.json.gz');z=rd('v120z_ordinary_detail.json.gz');y=rd('v120y_physical_detail.json.gz');h=rd('v120h_global_ledger.json.gz');t=rd('v120t_resource_closure_ledger.json.gz');HA=rd('v120h_global_audit.json.gz')
E=a['energy_MJ_per_kg'];D=[91,91,91,92];q=lambda r:int(r['period'][-1])-1
assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()==m['source_sha256']
assert hashlib.sha256((R/'v121d_capacity_detail.json.gz').read_bytes()).hexdigest()==m['detail_sha256']
for k,v in m['input_sha256'].items():assert hashlib.sha256((R/k).read_bytes()).hexdigest()==v
assert x['parent']=='ad351ae22ccca6321f3300c2b6cc634917b87fb8' and x['owner']==par['owner'] and not x['baseline_changed'] and not x['global_feasible']
prev={r['id']:r for r in par['residual_index']};P={v['id']:v for v in g['placements']};T={v['tile_id']:v for v in g['tiles']};S=g['surface_km2']
close(S,26e6);close(x['surface_km2'],S);close(x['gravity_g'],1)
full=C.Counter()
for i,p in enumerate(h['periods'][4:8]):
 for d in p['demands']:
  if d['resource_id'] in E and d['required'] is not None:full[d['population_id'],i]+=d['required']*E[d['resource_id']]
audit={v:k for k in HA['census_pools'] for v in k['population_ids']}
def demand_check(doc):
 rows=doc['rows_register'];assert len(rows)==2554==len({r['id'] for r in rows});assert set(r['id'] for r in rows)==set(prev)
 groups=C.defaultdict(list);old=C.Counter();new=C.Counter()
 for r in rows:
  p=prev[r['id']]
  assert (r['profile'],r['period'],r['population_id'],r['tile'],r['old_resource'])==(p['profile'],p['period'],p['population_id'],p['placement_tile'],p['R21_resource'])
  assert r['plane']==audit.get(r['population_id'],{}).get('plane');close(r['old_kg'],p['R21_remaining_kg'])
  close(r['old_kg']*E[r['old_resource']],r['retyped_kg']*E[r['resource']])
  close((r['calibrated_kg']-r['retyped_kg'])*E[r['resource']],r['demand_delta_MJ'])
  close(r['calibrated_kg'],r['credit_kg']+r['remaining_kg']);assert min(r['remaining_kg'],r['credit_kg'],r['calibrated_kg'])>=0
  close(r['credit_kg'],sum(a['kg'] for a in r['allocations']))
  if r['calibrated_kg']>1e-7:assert r['capacity_requirements']['delivered_MJ_q']>=0 and r['bottleneck']
  if r['demand_delta_MJ']< -1e-5:assert r['profile'] in ('S0015','V7A012')
  groups[r['population_id'],q(r)].append(r);old[r['old_resource']]+=r['old_kg'];new[r['resource']]+=r['remaining_kg']
 for k,rr in groups.items():
  before=sum(r['retyped_kg']*E[r['resource']] for r in rr);after=sum(r['calibrated_kg']*E[r['resource']] for r in rr)
  if rr[0]['profile'] in ('S0015','V7A012') and k[0] in P and full[k]+.001>=before:
   mass=.10 if rr[0]['profile']=='S0015' else 15
   cap=P[k[0]]['quantity']*D[k[1]]*.293*mass**.75*3
   close(after,max(0,before-max(0,full[k]-cap)))
  else:close(before,after)
 for k in old:close(old[k],m['before_kg'][k])
 for k in new:close(new[k],m['remaining_kg'][k])
 return {r['id']:r for r in rows}
rows=demand_check(x)
occupied=C.defaultdict(list)
for a0 in g['land_uses']+y['land_uses']+z['land_uses']+a['domains']+b['domains']+par['parcels']+z['fish_access']['sites']:
 if a0.get('tile') and a0.get('box'):occupied[a0['tile']].append(a0['box'])
def area(a):return (a[2]-a[0])*(a[3]-a[1])*S
def overlap(a,b):return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))*S
def dist(a,b):
 l,m0=[math.asin(2*r[1]-1) for r in (a,b)]
 return g['radius_km']*(abs(l-m0)+2*math.pi*abs(a[0]-b[0])*max(math.cos(l),math.cos(m0),1e-6))
def capdist(box,p):return max(dist(p,[u,v]) for u in (box[0],box[2]) for v in (box[1],box[3]))
def check_parcels(doc):
 occ=C.defaultdict(list,{k:list(v) for k,v in occupied.items()})
 for d in doc['domains']+doc['managed_herds']+doc['trades']:
  if 'boxes' in d:foot=[dict(tile=d['tile'],box=b) for b in d['boxes']]
  else:foot=d['footprint']+d.get('support_footprint',[])
  total=0
  for f in foot:
   tile=f['tile'];box=f['box'];ar=area(box);assert ar>0 and T[tile]['owner']=='H:reserved'
   close(overlap(box,T[tile]['box']),ar)
   assert all(overlap(box,p)<1e-5 for p in occ[tile]),(d['id'],tile)
   occ[tile].append(box);total+=ar
   if 'anchor' in f:
    pid=d.get('population_id') or next(rows[a['row']]['population_id'] for s in d['quarters'] for a in s['allocations'])
    p=P[pid];valid=[]
    if tile==p['tile']:valid.append((p['point'],0.))
    for edge in g['edges']:
     if edge['interface']!='land':continue
     if edge['a']==p['tile'] and edge['b']==tile:valid.append((edge['mid_b'],dist(p['point'],edge['mid_a'])))
     if edge['b']==p['tile'] and edge['a']==tile:valid.append((edge['mid_a'],dist(p['point'],edge['mid_b'])))
    assert any(v==f['anchor'] and math.isclose(w,f['offset'],abs_tol=1e-5) for v,w in valid)
    le(f['offset']+capdist(box,f['anchor']),d.get('local_route_limit_km',d.get('route_max_km')))
   else:le(capdist(box,d['point']),d['local_route_limit_km'])
  close(total,d['area_km2'])
def stage_check(s):
 m=s['mass'];open_=s['opening'];end=s['closing'];pre=s['pre']
 for i in range(len(m)):
  close(end[i],s['target'][i]);close(pre[i]-s['competition'][i]-s['other'][i]-s['focal'][i]-s['density_loss'][i],end[i]);assert min(s['competition'][i],s['other'][i],s['focal'][i],s['density_loss'][i])>=-1e-8
 close(dot(open_,m)+s['production']-s['natural'],dot(pre,m))
 close(dot(pre,m)-dot([sum(v) for v in zip(s['competition'],s['other'],s['focal'],s['density_loss'])],m),dot(end,m))
def replay(doc):
 alloc=C.Counter();work=C.Counter()
 d0={d['id']:d for d in doc['domains']+doc['managed_herds']+doc['trades']};assert len(d0)==len(doc['domains'])+len(doc['managed_herds'])+len(doc['trades'])
 for d in d0.values():
  qq=d['quarters'];assert len(qq)==4
  prior_hay=qq[0].get('hay_open_kg')
  stages= d.get('basis',{}).get('subcohorts',0) if d.get('basis') else (4 if 'stage' in qq[0] else 0)
  initial=qq[0].get('stage',{}).get('opening');stocks=[list(initial) for _ in range(stages)] if initial else []
  for yr in range(2):
   for i,s in enumerate(qq):
    close(s['delivered_kg'],sum(a['kg'] for a in s['allocations']))
    if 'worker_days' in s:
     le(s['worker_days'],s.get('uncommitted_before_days',s.get('allowance_before_days')));work[d['population_id'],i,yr]+=s['worker_days']
    if 'stage' in s:
     k=i%stages;st=s['stage'];stage_check(st);[close(v,w) for v,w in zip(stocks[k],st['opening'])];stocks[k]=list(st['closing'])
     close(dot(st['focal'],st['mass']),s['live_harvest_kg'])
     gross=s.get('gross_edible_kg',s['live_harvest_kg']*.65*(.95 if d['id'].startswith('R22:stone-trade') else .9))
     close(gross,s['delivered_kg']+s.get('work_energy_MJ',0)/6)
     if 'hay_open_kg' in s:
      close(prior_hay,s['hay_open_kg']);close(.95*prior_hay+.8*s['cut_kg']+s['grazed_kg']-s['feed_kg'],s['hay_close_kg']);prior_hay=s['hay_close_kg']
      le(s['grazed_kg']+s['cut_kg'],s['forage_available_kg'])
     else:le(s['feed_kg'],s['feed_available_kg'])
     le(s['water_used_l']+s.get('prey_water_l',0),s['water_available_l'])
    else:le(s['delivered_kg'],s['capacity_kg'])
    for a0 in s['allocations']:
     r=rows[a0['row']];assert q(r)==i and a0['domain']==d['id'] and a0['recipient_interval']==P[r['population_id']]['census_interval'];alloc[a0['row'],yr]+=a0['kg']
     assert a0['kg']>=0
   if prior_hay is not None:close(prior_hay,qq[0]['hay_open_kg'])
   for st in stocks:
    for v,w in zip(st,initial):close(v,w)
  if d['id'].startswith('R22:stone-trade'):
   sp=d['support'];assert sp['area_pass'] and sp['result']['success']
   close(sum(f['area_km2'] for f in d['support_footprint']),sp['exclusive_area_km2'])
   assert sp['cohort']['workers']<=sp['cohort']['adults']
   assert sp['cohort']['births']==sp['cohort']['deaths'] and sp['cohort']['adult_entries']==sp['cohort']['adult_exits']
   for i,s in enumerate(qq):
    close(sp['service_days'][i],s['service_days']);close(sp['demand'][i]['other_forage'],s['route_feed_kg']);close(sp['demand'][i]['other_water'],s['route_water_l'])
    le(s['route_feed_kg'],s['live_harvest_kg']*.025*s['journey_days']+1e-8);le(s['route_water_l'],s['live_harvest_kg']*.05*s['journey_days']+1e-8)
 for r in rows.values():
  for yr in range(2):close(alloc[r['id'],yr],r['credit_kg'])
 # Independently debit all parent native work, including prior allocations and
 # actual R19 movement, R20 group work and R21 existing time certificates.
 prior=C.Counter();old19=C.Counter();old20=C.Counter();old21=C.Counter();rot=C.Counter()
 for i,per in enumerate(t['periods'][4:8]):
  for a0 in per['demands']:
   if a0['resource_id'] in E and a0['satisfied'] is not None:prior[a0['population_id'],i]+=a0['satisfied']/(5.2 if a0['resource_id'] in ('RES:animal_edible','RES:fish_edible') else 5)
 for r in par['residual_index']:
  key=r['population_id'],q(r);old19[key]+=sum(a0.get('days',0) for a0 in r['R19_allocations']);old21[key]+=sum(a0.get('worker_days',0) for a0 in r['R21_allocations'])
 for dom in a['domains']:
  for s in dom['quarters']:
   for p,w in s.get('labour',{}).items():
    if any(aa['population_id']==p for aa in s.get('allocations',[])):rot[p,s['quarter']]+=w.get('rotation_days',0)
 for w in b['work']:
  for grp in w.get('group_work',[]):old20[grp['pool'],w['quarter']]+=grp['new_days']
 r21={(w['pool'],w['quarter']):w for w in par['reference']['work']}
 for (pid,i,yr),spent in work.items():
  key=pid,i;avail=(max(0,r21[key]['available_days']-r21[key]['new_days']) if key in r21 else max(0,P[pid]['quantity']*D[i]*.25-prior[key]-old19[key]-old20[key]-old21[key]-rot[key]))
  le(spent,avail)
 # Conserved actual allocations by pool and period across new domains. Each
 # declared available budget is already post-parent; compare to first allowance.
 for (pid,i,yr),v in work.items():
  available=max(s.get('uncommitted_before_days',s.get('allowance_before_days',0)) for d in d0.values() if d.get('population_id')==pid for s in d['quarters'] if s['q']==i)
  le(v,available)
check_parcels(x);replay(x)
assert len(x['holds'])==m['hold_records'] and len(x['special_demands'])==m['special_demand_records'] and len(x['physical_register'])==m['physical_records']
# Confirm exact specialized rows, not summed across alternate snapshots or years.
expected=[(label,p['id'],d['id']) for label,source in [('V120h',h),('V120t',t)] for p in source['periods'] for d in p['demands'] if d['resource_id'] not in E or d['required'] is None]
assert expected==[(s['snapshot'],s['period'],s['record']['id']) for s in x['special_demands']]
for a0 in x['holds']+x['physical_register']:assert hashlib.sha256(json.dumps(a0['record'],sort_keys=True,separators=(',',':')).encode()).hexdigest()==a0['sha256']
def reject(name,test,mut):
 c=copy.deepcopy(x);mut(c)
 try:test(c)
 except (AssertionError,KeyError):print('PASS negative',name)
 else:raise AssertionError('accepted '+name)
reject('lost stable id',demand_check,lambda c:c['rows_register'].pop())
reject('demand deleted without calibration',demand_check,lambda c:c['rows_register'][0].update(calibrated_kg=0))
reject('overlapping producer parcel',check_parcels,lambda c:c['domains'].append(copy.deepcopy(c['domains'][0])))
j=next(i for i,d in enumerate(x['domains']) if 'stage' in d['quarters'][0]);reject('nonreplacement',replay,lambda c:c['domains'][j]['quarters'][0]['stage']['closing'].__setitem__(0,0))
reject('duplicate food credit',replay,lambda c:c['domains'][j]['quarters'][0]['allocations'].append(copy.deepcopy(next(a for s in c['domains'][j]['quarters'] for a in s['allocations']))))
reject('unfunded additional support labour',replay,lambda c:c['trades'][0]['support']['service_days'].__setitem__(0,0))
print('PASS exact source/parents, all stable row ids, calibrated energy, exclusive parcels/route and two-year stock/identity conservation')
