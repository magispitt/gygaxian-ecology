"""Independent R23 verifier. Source hash, all original IDs, full ration, stage and exclusive placement."""
import collections as C, copy, gzip, hashlib, json, math, sys
from pathlib import Path
R=Path('research/reconciliation')
def rd(n):
 p=R/n;return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def close(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-4),(a,b)
def le(a,b):assert a<=b+max(1e-4,abs(b)*1e-8),(a,b)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
x=rd('v121e_physiology_detail.json.gz');m=rd('v121e_physiology_candidate.json');d=rd('v121d_capacity_detail.json.gz');t=rd('v120t_resource_closure_ledger.json.gz');g=rd('v120y_physical_geometry.json.gz');a=rd('v120h_global_audit.json.gz')
E={'RES:animal_edible':6.,'RES:forage_dry':7.,'RES:crop_dry':14.,'RES:fish_edible':5.}
EF=E|{'RES:managed_animal_edible':6.,'RES:V120l_crop:cereal':14.,'RES:V120l_crop:pulse':14.,'RES:V120l_crop:oilseed':14.,'RES:V120l_human_animal_energy':1.,'RES:forage_dry:browse':7.,'RES:forage_dry:mast':7.}
days=[91,91,91,92];q=lambda p:int(p[-1])-1
assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()==m['source_sha256']==d['source_sha256']
assert hashlib.sha256((R/'v121e_physiology_detail.json.gz').read_bytes()).hexdigest()==m['detail_sha256']
for f,h in m['input_sha256'].items():assert hashlib.sha256((R/f).read_bytes()).hexdigest()==h
assert m['parent']=='b60cd4a2526fed5329066c49cad13416c293d7f6' and x['owner']==d['owner'] and not x['global_feasible'] and not x['baseline_changed']
close(x['surface_km2'],26e6);close(x['gravity_g'],1)
P={p['id']:p for p in t['populations']};G={p['id']:p for p in g['placements']};prev={r['id']:r for r in d['rows_register']}
base={(p['id'],r['id']):r for p in t['periods'][4:8] for r in p['demands']}
assert len(base)==len(x['global_reference_index'])==m['global_reference_rows']
assert len(P)==len(x['global_population_register'])==m['global_reference_populations']
assert len(a['census_pools'])==len(x['mandatory_pool_index'])
for row in x['global_reference_index']:
 id,period,pid,res,required,satisfied,unmet,scope,status=row;orig=base[period,id]
 assert (pid,res,required,satisfied,unmet,scope)==(orig['population_id'],orig['resource_id'],orig['required'],orig['satisfied'],orig['unmet'],orig.get('scope'))
 assert (status=='indexed_R22')==(id in prev)
 if required is None:assert status=='unknown'
for r in x['global_population_register']:
 p=P[r['id']];assert r['quantity']==p['quantity'] and r['census_interval']==p.get('census_interval')
for ref,p in zip(x['mandatory_pool_index'],a['census_pools']):assert ref['id']==p['pool_id'] and ref['n']==p['n'] and ref['population_ids']==p['population_ids']
cache={}
for r in x['support_register']:
 if r['file'] not in cache:cache[r['file']]=rd(r['file'])
 doc=cache[r['file']];v=doc[r['key']];v=v[r['index']] if r['index'] is not None else v
 assert hashlib.sha256(json.dumps(v,sort_keys=True,separators=(',',':')).encode()).hexdigest()==r['sha256']
def rows_check(doc):
 rows={r['id']:r for r in doc['rows_register']};assert len(rows)==len(doc['rows_register']);assert set(prev)<=set(rows)
 for id,r in rows.items():
  e=E[r['resource']]
  if id in prev:
   p=prev[id];assert (r['population_id'],r['profile'],r['resource'],r['period'],r['tile'])==(p['population_id'],p['profile'],p['resource'],p['period'],p['tile'])
   close(r['prior_remaining_kg'],p['remaining_kg']);close(r['prior_R22_credit_kg'],p['credit_kg']);close(r['prior_R22_delta_MJ'],p['demand_delta_MJ'])
  else:assert id.startswith('R23|') and r['prior_remaining_kg']==r['prior_R22_credit_kg']==0
  assert min(r['remaining_kg'],r['new_supply_kg'])>=0
  close(r['prior_remaining_kg']*e+r['demand_correction_MJ'],(r['new_supply_kg']+r['remaining_kg'])*e)
  close(r['new_supply_kg'],sum(i['kg'] for i in r['allocations']))
  close(r['capacity']['delivered_MJ_q'],r['remaining_kg']*e);close(r['capacity']['gross_kg_q'],r['remaining_kg']/.9)
 return rows
rows=rows_check(x)
groups=C.defaultdict(list);original=C.defaultdict(list)
for (period,id),r in base.items():groups[r['population_id'],period].append(r)
for r in prev.values():original[r['population_id'],r['period']].append(r)
intervals=C.defaultdict(list);matched=set()
for c in x['calibration']:
 p=c['population_id'];period=c['period'];key=p,period;n=P[p]['quantity'];assert n==c['n'];assert c['census_interval']==P[p].get('census_interval')
 vals=groups[key];assert c['source_ids']==[r['id'] for r in vals]
 full=sum(r['required']*EF[r['resource_id']] for r in vals if r['required'] is not None and r['resource_id'] in EF);delta=sum(r['demand_delta_MJ'] for r in original[key]);res=sum(r['remaining_kg']*E[r['resource']] for r in original[key])
 close(c['R120t_full_MJ'],full);close(c['R22_full_MJ'],full+delta);close(c['R22_residual_MJ'],res);close(c['prior_provision_MJ'],full+delta-res)
 s=x['profile_parameters'][c['profile']]
 v=[.293*mass**.75*f*n*days[q(period)] for mass,f in zip(s['mass_kg'],s['factor'])]
 for j,k in enumerate(['low_full_MJ','reference_full_MJ','high_full_MJ']):close(c[k],v[j])
 ref=max(0,v[1]-(full+delta-res));close(ref,c['reference_residual_MJ']);close(ref-res,c['residual_correction_MJ'])
 assert not matched.intersection(c['row_ids']);matched.update(c['row_ids'])
 rr=[rows[z] for z in c['row_ids']];close(ref,sum((r['remaining_kg']+r['new_supply_kg'])*E[r['resource']] for r in rr))
 iv=c['census_interval']
 if iv:
  assert iv['n']==n and 0<=iv['start']<=iv['pool_n']-iv['n']
  intervals[period,iv['pool_id']].append((iv['start'],iv['start']+iv['n']))
def interval_check(iv):
 for values in iv.values():
  vs=sorted(values);assert all(l[1]<=r[0] for l,r in zip(vs,vs[1:]))
interval_check(intervals)
for id,r in rows.items():
 if id not in matched:close(r['demand_correction_MJ'],0)
close(m['before_MJ']+m['increase_MJ']-m['decrease_MJ']-m['new_supply_MJ'],m['remaining_MJ'])
for res in E:close(sum(r['remaining_kg'] for r in rows.values() if r['resource']==res),m['remaining_kg'][res])
# Geometry: independent rectangle overlap check against every predecessor claim.
Y=rd('v120y_physical_detail.json.gz');Z=rd('v120z_ordinary_detail.json.gz');B=rd('v121a_creature_detail.json.gz');C20=rd('v121b_prey_detail.json.gz');U=rd('v121c_subterranean_detail.json.gz')
occ=C.defaultdict(list)
for r in g['land_uses']+Y['land_uses']+Z['land_uses']+B['domains']+C20['domains']+U['parcels']+Z['fish_access']['sites']:
 if r.get('box') and r.get('tile'):occ[r['tile']].append(r['box'])
for r in d['domains']:occ[r['tile']].extend(r['boxes'])
for r in d['managed_herds']+d['trades']:
 for f in r['footprint']+r.get('support_footprint',[]):occ[f['tile']].append(f['box'])
tiles={r['tile_id']:r for r in g['tiles']}
def overlap(a,b):return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))*g['surface_km2']
def distance(p,r):
 a,b=[math.asin(2*v[1]-1) for v in (p,r)]
 return g['radius_km']*(abs(a-b)+2*math.pi*abs(p[0]-r[0])*max(math.cos(a),math.cos(b),1e-6))
def area_check(mods):
 used=copy.deepcopy(occ)
 for mod in mods:
  total=0
  for f in mod['footprint']+mod['support_footprint']:
   tile=f['tile'];b=f['box'];area=overlap(b,b);assert tiles[tile]['owner']=='H:reserved' and area>0;close(area,overlap(b,tiles[tile]['box']))
   assert all(overlap(b,v)<1e-5 for v in used[tile]);used[tile].append(b);total+=area
   pid=next(v['row'] for k in mod['quarters'] for v in k['allocations']);p=G[rows[pid]['population_id']]
   edges=[e for e in g['edges'] if e['interface']=='land' and {e['a'],e['b']}=={tile,p['tile']}]
   assert any((e['mid_a'] if e['a']==tile else e['mid_b'])==f['anchor'] and math.isclose(f['offset'],distance(p['point'],e['mid_b'] if e['a']==tile else e['mid_a']),abs_tol=1e-5) for e in edges)
   le(f['offset']+max(distance(f['anchor'],[u,v]) for u in (b[0],b[2]) for v in (b[1],b[3])),mod['route_cost_km'])
  close(total,mod['area_km2'])
area_check(x['new_trade_modules'])
def renewal_check(mod):
 qq=mod['quarters'];initial=qq[0]['stage']['opening'];stock=[list(initial) for _ in range(4)];hay=qq[0]['hay_open_kg']
 for year in range(2):
  for i,k in enumerate(qq):
   s=k['stage'];assert stock[i]==s['opening'];mass=s['mass']
   for j in range(2):
    close(s['pre'][j]-sum(s[z][j] for z in ('competition','other','focal','density_loss')),s['closing'][j]);assert min(s[z][j] for z in ('competition','other','focal','density_loss'))>=0
   close(dot(stock[i],mass)+s['production']-s['natural'],dot(s['pre'],mass))
   close(dot(s['focal'],mass),k['live_harvest_kg']);close(k['live_harvest_kg']*.65*.95,k['delivered_kg'])
   close(hay,k['hay_open_kg']);close(.95*hay+.8*k['cut_kg']+k['grazed_kg']-k['feed_kg'],k['hay_close_kg']);hay=k['hay_close_kg'];le(k['grazed_kg']+k['cut_kg'],k['forage_available_kg']);le(k['water_used_l'],k['water_available_l'])
   assert all(k0['recipient_interval']==G[rows[k0['row']]['population_id']]['census_interval'] for k0 in k['allocations'])
   close(sum(v['kg'] for v in k['allocations']),k['delivered_kg']);stock[i]=s['closing']
  assert stock==[initial]*4;close(hay,qq[0]['hay_open_kg'])
 z=mod['support'];assert z['area_pass'];assert z['cohort']['births']==z['cohort']['deaths'];assert z['cohort']['adult_entries']==z['cohort']['adult_exits']
 for i,k in enumerate(qq):close(z['service_days'][i],k['service_days']);close(k['route_feed_kg'],k['live_harvest_kg']*.025*k['journey_days']);close(k['route_water_l'],k['live_harvest_kg']*.05*k['journey_days'])
for mod in x['new_trade_modules']:renewal_check(mod)
# Negative fixtures: not optional; each deliberately corrupted case must fail.
def rejects(fn,arg):
 try:fn(arg)
 except AssertionError:return
 raise AssertionError('negative fixture unexpectedly passed')
bad=copy.deepcopy(x);bad['rows_register'].append(bad['rows_register'][0]);rejects(rows_check,bad)
bad=copy.deepcopy(x);bad['rows_register'][0]['new_supply_kg']+=1;rejects(rows_check,bad)
rejects(interval_check,{('Y1Q1','test'):[(0,10),(9,20)]})
if x['new_trade_modules']:
 mod=x['new_trade_modules'][0];rejects(area_check,[mod,copy.deepcopy(mod)])
 bad=copy.deepcopy(mod);bad['quarters'][0]['stage']['closing'][0]+=1;rejects(renewal_check,bad)
print('PASS independent full-demand index, 2554 stable inherited IDs, physiology/full-energy reconciliation, source and predecessor hashes, unique intervals, 2-year stage/parcel/resource checks and negative fixtures')
