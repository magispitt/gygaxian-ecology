"""Independent R21 check: source hash, prior identity/account preservation, seasonal conservation."""
import collections as C
import copy,csv,gzip,hashlib,json,math,sys
from pathlib import Path
R=Path('research/reconciliation')
def get(n):
 b=(R/n).read_bytes();return json.loads(gzip.decompress(b) if n.endswith('.gz') else b)
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
D=get('v121c_subterranean_detail.json.gz');M=get('v121c_subterranean_candidate.json');P=get('v121b_prey_detail.json.gz');A=get('v121a_creature_detail.json.gz');G=get('v120y_physical_geometry.json.gz');Y=get('v120y_physical_detail.json.gz');Z=get('v120z_ordinary_detail.json.gz');B=get('v120t_resource_closure_ledger.json.gz')
E=A['energy_MJ_per_kg'];W=D['reference'];PL={x['id']:x for x in G['placements']};T={x['tile_id']:x for x in G['tiles']}
def close(a,b):assert math.isclose(a,b,rel_tol=2e-8,abs_tol=2e-5),(a,b)
def le(a,b):assert a<=b+max(2e-5,abs(b)*2e-8),(a,b)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def area(b):return D['surface_km2']*(b[2]-b[0])*(b[3]-b[1])
def overlap(a,b):return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))*D['surface_km2']
assert sha(sys.argv[1])==D['source_sha256']==P['source_sha256']
assert sha(R/M['detail'])==M['detail_sha256']
for k,v in D['input_sha256'].items():assert sha(R/k)==v
assert D['surface_km2']==P['surface_km2']==26000000 and D['gravity_g']==P['gravity_g']==1
assert D['additional_surface_km2']==D['additional_humans']==D['additional_managed_livestock']==0
assert not D['baseline_changed'] and not D['global_feasible'] and not D['physical_verified']
assert D['retained_city_services']==dict(ventilation=Y['ventilation'],spring=Y['spring'],not_reused=True)
def geometry(parcels):
 old=A['domains']+P['domains']
 for i,h in enumerate(parcels):
  b=h['box'];t=T[h['tile']]
  assert t['owner']=='H:reserved' and t['medium']=='land'
  close(area(b),h['area_km2']);close(overlap(b,t['box']),area(b));assert h['new_world_area_km2']==0
  assert not any(x['tile']==h['tile'] for x in G['land_uses']+Z['land_uses'])
  for x in old+parcels[:i]:
   if x['tile']==h['tile']:le(overlap(b,x['box']),0)
 close(sum(h['area_km2'] for h in parcels),D['new_existing_reserved_surface_km2'])
geometry(D['parcels'])
# Conditional receiver nodes remain within original placement tile, no active geometry amendment.
for region,x in D['networks'].items():
 t=T[x['receiver_tile']]['box'];a,b=x['recipient_node'];assert t[0]<=a<=t[2] and t[1]<=b<=t[3]
 assert x['internal_collection_km']==2 and x['passive_route_bound_km']>=0
# Row reconciliation: parent exact, new corrections specifically source-reviewed
# and equal energy; all unseen original scope rows remain unchanged.
def reconcile(rows):
 assert len(rows)==len(P['residual_index'])==2554
 old={r['id']:r for r in P['residual_index']};assert len(old)==2554
 before=C.Counter();corrected=C.Counter();credit=C.Counter();remaining=C.Counter();seen=set();alloc=[]
 for x in rows:
  assert x['id'] not in seen;seen.add(x['id']);z=old[x['id']]
  assert {k:x[k] for k in z}==z
  close(x['R21_before_kg'],z['R20_remaining_kg']);r=x['R21_resource'];prior=z['R19_resource']
  if r!=prior:
   assert x['profile'] in ('S0043','S0057','S0040') and x['placement_tile'] in ('tile:0240','tile:0249') and r=='RES:animal_edible' and prior in ('RES:forage_dry','RES:crop_dry')
  close(x['R21_required_kg']*E[r],x['R21_before_kg']*E[prior])
  close(x['R21_credit_kg']+x['R21_remaining_kg'],x['R21_required_kg'])
  assert x['R21_remaining_kg']>=0
  close(sum(a['credit_kg'] for a in x['R21_allocations']),x['R21_credit_kg'])
  for a in x['R21_allocations']:
   assert a['row']==x['id'] and a['population_id']==x['population_id'] and a['q']==int(x['period'][-1])-1
   alloc.append(a)
  before[prior]+=x['R21_before_kg'];corrected[r]+=x['R21_required_kg'];credit[r]+=x['R21_credit_kg'];remaining[r]+=x['R21_remaining_kg']
 assert seen==set(old)
 for a,b in [(before,D['before_kg']),(corrected,D['corrected_required_kg']),(credit,D['conditional_credit_kg']),(remaining,D['remaining_kg'])]:
  for k in E:close(a[k],b[k])
 close(sum(before[k]*E[k] for k in E),sum(corrected[k]*E[k] for k in E))
 assert sorted(alloc,key=lambda x:(x['row'],x['lane']))==sorted(W['allocations'],key=lambda x:(x['row'],x['lane']))
reconcile(D['residual_index']);rows={x['id']:x for x in D['residual_index']}
# Verify exact V119w encounter group records independently and disjoint
# membership per profile. Full parent pool intervals are not added to groups.
def group_check(groups):
 used=set()
 for scope,o in groups.items():
  src=next(x for x in get(o['source_file'])['scope_groups'] if x['scope']==scope)
  assert len(src['groups'])==len(o['groups'])
  for g,m in zip(src['groups'],o['groups']):
   assert g['size']==m['size']
   assert [dict(pool=src['pool_dictionary'][i],start=a,n=n) for i,a,n in g['slots']]==m['slots']
   assert sum(s['n'] for s in m['slots'])==g['size']
   for s in m['slots']:
    for j in range(s['start'],s['start']+s['n']):
     assert (s['pool'],j) not in used;used.add((s['pool'],j))
group_check(D['scope_groups'])
def membership_check(a):
 m=a['membership'];assert m==PL[a['population_id']]['census_interval']
 end=m['start']
 for p in a['group_partitions']:
  assert p['pool']==m['pool_id'] and p['start']==end and p['n']>0
  end+=p['n'];close(p['credit_kg'],a['credit_kg']*p['n']/m['n']);close(p['worker_days'],a['worker_days']*p['n']/m['n'])
 assert end==m['start']+m['n']<=m['pool_n']
 for selected in D['scope_groups'].values():
  for g in selected['groups']:
   for s in g['slots']:
    if s['pool']==m['pool_id'] and m['start']<=s['start']<m['start']+m['n']:
     assert any(v['group_size']==g['size'] and v['start']==s['start'] for v in a['group_partitions'])
# Work from prior actual ledger (no imported identities nor double-counted service).
prior=C.Counter();old=C.Counter();old_move=C.Counter();prior18=C.Counter()
for q,p in enumerate(B['periods'][:4]):
 for x in p['demands']:
  if x['resource_id'] in E:
   prior[x['population_id'],q]+=x['satisfied']/(8*.65 if x['resource_id'] in ('RES:animal_edible','RES:fish_edible') else 5)
for h in A['domains']:
 for s in h['quarters']:
  q=s['quarter']
  for a in s['allocations']:old[a['population_id'],q]+=a['days']
  for p,x in s.get('labour',{}).items():
   if any(a['population_id']==p and a['actual_kg']>0 for a in s['allocations']):old_move[p,q]+=x['rotation_days']
for r in rows.values():prior18[r['population_id'],int(r['period'][-1])-1]+=r['R18_credit_kg']*.05
def work_check(work,alloc):
 keys=set()
 for w in work:
  key=w['pool'],w['quarter'];assert key not in keys;keys.add(key)
  n=PL[w['pool']]['quantity'];q=w['quarter'];days=[91,91,91,92][q];assert w['n']==n
  pr=next(r['profile'] for r in rows.values() if r['population_id']==w['pool'])
  cfg=W['config'];eligible=n*(cfg['myc_eligible'] if pr=='S0330' else .5)
  allowance=eligible*days*(1 if pr=='S0330' else cfg['patrol_share'] if pr in ('S0385','V7A012') else .5)
  close(w['eligible'],eligible);close(w['allowance_days'],allowance)
  previous=prior[key]+old[key]+old_move[key]+prior18[key];close(w['prior_days'],previous)
  close(w['local_rotation_days'],eligible);close(w['available_days'],max(0,allowance-previous-eligible))
  used=sum(a['worker_days'] for a in alloc if (a['population_id'],a['q'])==key)
  close(used,w['new_days']);le(used,w['available_days'])
  assert not w['pool'].startswith('OWNER/')
work_check(W['work'],W['allocations'])
# Validate production independent of compiler solver: recorded physical amounts,
# deaths, cohorts, transfers, nutrition, oxygen and wastewater caps.
def check_alloc(a):
 membership_check(a);r=rows[a['row']];h=W['channels'][a['lane']]
 raw=a['raw_kg'];assert raw>=0
 close(a['worker_days'],raw*h['days_per_raw'])
 close(a['net_actual_kg'],raw*h['yield_fraction']*h['edible_fraction']-a['worker_days']*2.5/h['energy_MJ_per_kg'])
 close(a['credit_kg']*E[r['R21_resource']],a['net_actual_kg']*h['energy_MJ_per_kg'])
 assert a['network']==('north' if a['lane'].startswith('north') else 'west')
 assert a['local_route_km']==2
for a in W['allocations']:check_alloc(a)
def season_check(z):
 q=z['q'];days=z['days'];assert days==[91,91,91,92][q]
 for lane,h in z['cohorts'].items():
  st=h['stage'];m=st['mass'];o=st['opening'];pre=st['pre'];target=st['target'];sc=h['scale']
  assert lane in W['scales'];close(sc,W['scales'][lane]);assert not any(v< -1e-8 for v in o+pre+target)
  # independently derive surviving/age transitions, recruits, and growth.
  if lane=='west-game':
   cyc=[[.5,2],[0,2],[1.6,1.8],[2,2],[.5,2]];orig=cyc[q];end=cyc[q+1];surv=[.75,.9];recruits=1.2*end[0];fac=1;assert m==[.5,2.]
  elif lane=='north-fish':
   orig=end=[100.,200.];surv=[.7,.85];recruits=160;fac=.25;assert m==[.05,.2]
  else:
   orig=end=[100.,200.];surv=[.7,.8];recruits=200;fac=1;assert m==[.005,.02]
  for j in range(2):
   close(o[j],orig[j]*sc*fac);close(target[j],end[j]*sc*fac)
  close(pre[0],recruits*sc*fac);close(pre[1],(orig[0]*surv[0]+orig[1]*surv[1])*sc*fac)
  close(h['nonspawning_live_kg'],dot(orig,m)*sc*(1-fac))
  natural=sum(orig[j]*(1-surv[j])*m[j] for j in range(2))*sc*fac
  prod=(recruits*m[0]+orig[0]*surv[0]*(m[1]-m[0]))*sc*fac
  close(natural,h['natural_live_kg']);close(prod,h['production_live_kg'])
  for j in range(2):
   assert min(st[k][j] for k in ('competition','other','focal','density_loss'))>=-1e-8
   close(pre[j]-sum(st[k][j] for k in ('competition','other','focal','density_loss')),st['closing'][j])
   close(st['closing'][j],target[j])
  close(h['fish_feed_live_kg'],dot(st['other'],m));close(h['catch_live_kg'],dot(st['focal'],m))
  close(h['catch_live_kg'],sum(a['raw_kg'] for a in z['allocations'] if a['lane']==lane))
  le(h['fish_feed_live_kg']+h['catch_live_kg'],h['access_cap_live_kg'])
  close(h['opening_live_kg']+prod-natural-h['competing_live_kg']-h['fish_feed_live_kg']-h['catch_live_kg']-h['expiry_live_kg'],h['closing_live_kg'])
 fish=z['cohorts']['north-fish'];feed=z['cohorts']['north-invert']['fish_feed_live_kg']
 le(fish['production_live_kg']*5,feed);le(fish['peak_live_kg']*.006*days,feed)
 le(fish['production_live_kg']*5,feed*4)
 for region,c in z['catchments'].items():
  a=c['area_km2'];cfg=W['config']
  close(c['gross_litter_kg'],a*200000*[.10,.20,.25,.45][q]);close(c['surface_export_kg'],c['gross_litter_kg']*cfg['export']);close(c['eligible_inlet_kg'],c['surface_export_kg']*cfg['arrival'])
  close(c['detritus_bypassed_kg']+c['detritus_used_kg'],c['eligible_inlet_kg'])
  inv=z['cohorts'][region+'-invert'];fe=c['invert_feed_dry_kg']
  le(inv['production_live_kg']/cfg['invert_yield'],fe);le(inv['peak_live_kg']*.025*days,fe)
  ff=sum(x['raw_kg'] for x in z['allocations'] if x['lane'] in (('north-myc','north-fungus') if region=='north' else ('west-fungus',)))
  close(c['fungus_input_dry_kg'],ff);close(c['fungal_production_dry_kg'],ff*cfg['fungus_yield']);close(c['detritus_used_kg'],ff+fe)
  close(c['organic_input_MJ'],c['detritus_used_kg']*15);close(c['biomass_MJ'],inv['production_live_kg']*4+c['fungal_production_dry_kg']*10);le(c['biomass_MJ'],c['organic_input_MJ'])
  close(c['nitrogen_input_kg'],c['detritus_used_kg']*.01);close(c['phosphorus_input_kg'],c['detritus_used_kg']*.0006)
  close(c['biomass_nitrogen_kg'],inv['production_live_kg']*.025+c['fungal_production_dry_kg']*.04)
  close(c['biomass_phosphorus_kg'],inv['production_live_kg']*.004+c['fungal_production_dry_kg']*.004)
  close(c['biomass_nitrogen_kg']+c['uncredited_nitrogen_kg'],c['nitrogen_input_kg'])
  close(c['biomass_phosphorus_kg']+c['uncredited_phosphorus_kg'],c['phosphorus_input_kg'])
  assert c['uncredited_nitrogen_kg']>=0 and c['uncredited_phosphorus_kg']>=0
  close(c['runoff_m3'],a*cfg['runoff_mm']*1000*[.16,.34,.32,.18][q])
  le(c['clean_flow_m3']+c['aquatic_flow_m3']+c['waste_flow_m3'],c['runoff_m3'])
  close(c['waste_flow_m3'],c['runoff_m3']*.2);close(c['waste_capacity_dry_kg'],c['waste_flow_m3']*.020);le(c['detritus_used_kg'],c['waste_capacity_dry_kg'])
  le(c['nitrogen_input_kg'],c['waste_flow_m3']*.001);le(c['phosphorus_input_kg'],c['waste_flow_m3']*.0001)
  close(c['resident_basic_water_l'],c['resident_count']*3*days);le(c['clean_used_l']+c['resident_basic_water_l'],c['clean_flow_m3']*1000)
  close(c['CO2_kg'],(ff+(fe if region=='west' else 0))*1.5);close(c['resident_CO2_kg'],c['resident_count']*.75*days)
  le(c['CO2_kg']+c['resident_CO2_kg'],25*days*86400*.0036)
  if region=='north':
   close(c['oxygen_used_kg'],fe*.8+fish['peak_live_kg']*.004*days);close(c['oxygen_available_kg'],c['aquatic_flow_m3']*.003);le(c['oxygen_used_kg'],c['oxygen_available_kg'])
   le(inv['peak_live_kg']+fish['peak_live_kg'],c['oxygenated_water_volume_m3']*.05)
  assert not c['effluent_disposal_verified']
 g=z['game'];h=z['cohorts']['west-game']
 le(g['forage_used_kg'],g['gross_forage_kg']*.6*.75)
 close(g['forage_used_kg'],h['peak_live_kg']*.025*days)
 le(g['prey_water_l']+g['worker_water_l'],g['water_l'])
 le(h['production_live_kg']*.025,g['feed_N_kg']);le(h['production_live_kg']*.004,g['feed_P_kg'])
for y in range(2):
 for q,z in enumerate(W['seasons']):
  season_check(z)
  for lane,h in z['cohorts'].items():close(h['closing_live_kg'],W['seasons'][(q+1)%4]['cohorts'][lane]['opening_live_kg'])
# Verify material prior requirements and exact specialized inherited rows.
owner=D['owner_dependency'];O=get('v120e_owner_economy.json')
assert owner['stipulated']==O['owner'] and owner['eligible_event_count']==0 and owner['unknown_tadpoles'] is None
assert owner['stipulated']['enslaved_human']['exact_total']==16400000 and owner['stipulated']['grimlock']['total']==59730 and owner['stipulated']['illithid']==dict(adult=2000,elder_brain=1,tadpoles=None)
ex={d['id']:d for p in B['periods'][:4] for d in p['demands'] if d['population_id'].startswith(('OWNER/illithid/','OWNER/grimlock/')) and d['resource_id'] in ('RES:brain_victim_equivalent','RES:humanoid_flesh','RES:maintenance')}
assert len(ex)==len(owner['rows'])
for r in owner['rows']:
 x=ex[r['original_id']];assert (r['required'],r['satisfied'],r['remaining'])==(x['required'],0,x['unmet']);assert not r['eligible_event_certificates']
for k,res in [('annual_brain_equivalent','RES:brain_victim_equivalent'),('annual_humanoid_flesh_kg','RES:humanoid_flesh')]:close(owner[k],sum(r['remaining'] or 0 for r in owner['rows'] if r['resource']==res))
# Explicit negative fixtures. Independent mutations fail the same check functions.
def bad(label,fn,obj,mut):
 obj=copy.deepcopy(obj);mut(obj)
 try:fn(obj)
 except (AssertionError,KeyError):print('PASS reject '+label)
 else:raise AssertionError('accepted '+label)
bad('overlapping habitat',geometry,D['parcels'],lambda x:x.append(copy.deepcopy(x[0])))
bad('altered prior R20 row',reconcile,D['residual_index'],lambda x:x[0].update(R20_remaining_kg=0))
bad('overspent prior work',lambda x:work_check(x,W['allocations']),W['work'],lambda x:x[0].update(available_days=x[0]['available_days']+10))
bad('duplicate encounter membership',group_check,D['scope_groups'],lambda x:next(iter(x.values()))['groups'].append(copy.deepcopy(next(iter(x.values()))['groups'][0])))
bad('unfunded dark biomass',season_check,W['seasons'][0],lambda x:x['catchments']['north'].update(detritus_used_kg=0))
bad('oxygen deficit',season_check,W['seasons'][0],lambda x:x['catchments']['north'].update(oxygen_available_kg=0))
bad('double claimed fish prey',season_check,W['seasons'][0],lambda x:x['cohorts']['north-invert'].update(fish_feed_live_kg=x['cohorts']['north-invert']['fish_feed_live_kg']+1))
bad('unfunded waste disposal',season_check,W['seasons'][0],lambda x:x['catchments']['north'].update(waste_capacity_dry_kg=0))
print('PASS source checksum, unchanged V121b rows, exact census intervals, exclusive parcels, prior labour, two-year stages, finite energy/N/P/O2/waste, owner specialized unmet obligations')
