"""Independent R31 register, conservation and preserved-hold checks."""
import collections as C,gzip,hashlib,json,math,sys
from pathlib import Path
R=Path('research/reconciliation')
def read(n):return json.loads(gzip.decompress((R/n).read_bytes()) if n.endswith('.gz') else (R/n).read_bytes())
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def near(a,b):assert math.isclose(a,b,abs_tol=1e-3,rel_tol=1e-8),(a,b)
K=read('v121k_integrated_detail.json.gz');L=read('v121l_geographic_detail.json.gz')
D=read('v121m_specialized_detail.json.gz');M=read('v121m_specialized_candidate.json')
assert sha(sys.argv[1])==D['source_sha256']==K['source_sha256']
assert M['detail_sha256']==sha(R/'v121m_specialized_detail.json.gz')
for n,h in D['input_sha256'].items():assert sha(R/n)==h
def check_register(series):
 historical={r['id']:r for r in K['specialized_index']}
 seen=set();ss=set()
 for s in series:
  assert s['id'] not in ss;ss.add(s['id'])
  assert len(s['historical_records'])==8 and len({r['period'] for r in s['historical_records']})==8
  assert s['new_certified_credit']==0
  for r in s['historical_records']:
   assert r['id'] not in seen and historical[r['id']]==r
   assert r['population_id']==s['population_id'] and r['resource_id']==s['resource_id'];seen.add(r['id'])
 assert seen==historical.keys() and len(seen)==2080
 assert sum(r['required'] is None for s in series for r in s['historical_records'])==1856
check_register(D['series'])
assert D['ordinary_rows']==K['ordinary_rows'] and D['ordinary_remaining_MJ']==K['ordinary_remaining_MJ']
for key in ['prior_transfer_holds','base_demand_access_holds','relocated_gateway_pools']:assert D['physical_holds'][key]==L[key]
assert [len(D['physical_holds'][k]) for k in ['prior_transfer_holds','base_demand_access_holds','relocated_gateway_pools']]==[29,2318,161]
assert D['unchanged_prior_special_mechanisms']==K['special_mechanisms']
for i,r in enumerate(D['source_routes']):
 assert r['record_index']==i and all(r[k]==v for k,v in K['source_special_route_index'][i].items())
assert len(D['source_routes'])==112
assert D['source_reviews']==K['source_special_review_index']
S={s['id']:s for s in D['series']}
def check_model_allocations(models):
 seen=set()
 for m in models:
  assert not (set(m['series_ids'])&seen);seen.update(m['series_ids'])
  for q,d in enumerate([91,91,91,92]):
   for i,k in enumerate(['meat','fish','crop','forage','insect']):
    near(m['required_kg_q'][k][q],sum(S[s]['reference']['energy_MJ_y']*S[s]['reference']['diet_energy_shares'][k]*d/365/S[s]['reference']['edible_MJ_kg'][i] for s in m['series_ids']))
  if m['status']=='conditional_capacity':
   assert m['support']['result']['success'];near(m['area_km2'],sum(m['components_km2'].values()))
   for s in m['series_ids']:assert S[s]['producer_id']==m['id']
check_model_allocations(D['models'])
assigned={i for m in D['models'] for i in m['series_ids']}
for a in D['animal_models']:
 assert a['series_id'] not in assigned;assigned.add(a['series_id'])
 if a['status']=='conditional_capacity':
  near(a['area_km2'],sum(a['components_km2'].values()))
  assert a['id']==S[a['series_id']]['producer_id']
  near(a['annual_kg'],sum(a['required_kg_q']))
for x in D['construct_replacement']:
 near(x['conditional_gp_y'][2],.05*x['opening_cost_gp'])
 near(x['conditional_creator_months_y'][2],.05*x['opening_creator_months'])
assert len(D['construct_replacement'])<=13
for x in D['native_fish_alternatives']:
 assert x['replaces'] in {m['id'] for m in D['models']}
 near(x['net_primary_production_kg_y'],3.25*x['fish_feed_dry_kg_y'])
assert sum(D['record_status_counts'].values())==2080 and sum(D['series_status_counts'].values())==260
for k in ['adult_females','adult_males','grimlocks','adult_illithids','elder_brain','brain_reference_equivalents_y','grimlock_raw_flesh_proxy_kg_y','actual_certified_resource','historical_demography']:
 assert D['owner'][k]==K['owner'][k]
assert D['owner']['accepted_opening_human_stock']==16400000 and D['owner']['juvenile_humans']==14400000 and D['owner']['demographic_credit']==0
assert not D['global_feasible'] and D['certified_new_credit']==0 and D['surface_km2']==26000000
# Deliberate duplicated series/producer claims and modified historical obligation.
def reject(fn):
 try:fn()
 except AssertionError:return
 raise AssertionError('negative fixture accepted')
reject(lambda:check_register(D['series']+[D['series'][0]]))
reject(lambda:check_model_allocations(D['models']+[D['models'][0]]))
s=D['series'][0];r=s['historical_records'][0];bad=dict(s,historical_records=[dict(r,required=0)]+s['historical_records'][1:])
# Select a finite or unknown value guaranteed different from the original.
bad['historical_records'][0]['required']=1 if r['required']!=1 else 2
reject(lambda:check_register([bad]+D['series'][1:]))
print('PASS R31 exact source, 2080 historical rows, 260 series, area/input/identity/hold conservation; 3 negative fixtures; no certified resource or physical credit')
