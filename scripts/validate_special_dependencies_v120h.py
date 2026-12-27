"""Independent V120h validation: append-only refinement, identity, rates and conservation."""
import argparse, collections, csv, gzip, hashlib, json, math, re
from pathlib import Path
R=Path('research/reconciliation')
def read(p):
    p=Path(p);b=p.read_bytes();return json.loads(gzip.decompress(b) if p.suffix=='.gz' else b)
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def idx(rows,key='id'):
    d={x[key]:x for x in rows};assert len(d)==len(rows),key;return d
def close(a,b):assert math.isclose(a,b,rel_tol=1e-9,abs_tol=1e-5),(a,b)
parser=argparse.ArgumentParser();parser.add_argument('--source-pdf');args=parser.parse_args()
p=read(R/'v120g_global_resource.json');g=read(R/'v120h_global_resource.json')
m=read(R/'v120h_special_dependencies.json');w=read(R/'v119w_mandatory_census.json')
l=read(g['ledger']['path']);old=read(p['ledger']['path']);a=read(g['audit']['path']);oa=read(p['audit']['path'])
for x in [*g['inputs'],g['ledger'],g['audit'],g['special_dependencies']]:assert sha(x['path'])==x['sha256'],x
if args.source_pdf:assert sha(args.source_pdf)==w['source_sha256']==m['source_sha256']
assert g['census']==p['census']==w['reference'] and g['owner']==p['owner']==w['owner']
assert g['area_reference']==p['area_reference'] and g['area_by_face']==p['area_by_face']
assert g['excluded']['prior_failures']=={**p['excluded']['prior_failures'],'V120g':4}
assert sum(g['excluded']['prior_failures'].values())==72
assert g['selected']==p['selected'] and g['excluded']['alternatives']==p['excluded']['alternatives']
assert not any(g[k] for k in ['feasible','physical_placement_verified','resource_credit_authorized','area_credit_authorized','global_census_changed'])
for k in ['regions','habitats','populations','accounts','access','parameters','ownership','census_ref','schema']:assert l[k]==old[k],k
for k in ['construction','profiles','additional_support','mandatory_dependents','owner_support','historical_phases','support_routes','inherited_obligations','special','conditional_conversion_rules']:assert a[k]==oa[k],k
for k in ['resources','sources','dependencies','holds']:assert l[k][:len(old[k])]==old[k],k
pools=idx([x for t in w['parts'] if t.get('pools') for x in read(t['path'])['pools']])
reg=idx(a['census_pools'],'pool_id');oreg=idx(oa['census_pools'],'pool_id');cov=idx(a['special_dependency_coverage'],'pool_id')
assert set(pools)==set(reg)==set(oreg)==set(cov) and len(pools)==1173
deps=idx(l['dependencies']);pop=idx(l['populations']);resources=idx(l['resources']);sources=idx(l['sources'])
added=set(deps)-set(idx(old['dependencies']));seen=set()
for pid,b in pools.items():
    r=reg[pid];o=oreg[pid];c=cov[pid]
    assert {k:v for k,v in r.items() if k!='dependencies'}=={k:v for k,v in o.items() if k!='dependencies'}
    assert r['n']==b['n'] and r['dependencies']==c['dependency_ids']
    assert r['dependencies'][:len(o['dependencies'])]==o['dependencies']
    assert r['dependencies'][len(o['dependencies']):]==c['new_dependency_ids']
    assert all(deps[x]['population_id'] in r['population_ids'] for x in r['dependencies'])
    assert not seen.intersection(c['new_dependency_ids']);seen.update(c['new_dependency_ids'])
    if 'plane_connection' in c['categories']:assert b['plane']!='Prime Material (candidate)' or any(v not in ['Prime Material','Prime Material (candidate)'] for v in b['origin_planes'])
assert seen==added
for x in added:
    d=deps[x];assert d['status']=='unresolved' and d['resource_id'] in resources and all(v in sources for v in d['provenance'])
rr=idx(a['special_dependency_review'],'profile');assert set(oa['special'])<=set(rr)
table= {r.get('stat_id',r.get('compact_id')):r for f in ['full_profiles','compact_profiles'] for r in csv.DictReader(open('data/'+f+'.csv'))}
routes=idx(a['special_dependency_routes'],'profile');assert set(routes)=={r['profile'] for r in oa['support_routes']}
# All known nonstandard labels independently screened, not just V120b's 44.
for k,r in table.items():
    diet=r.get('diet_value',r.get('diet',''))
    if re.search(r'(?i)nil|none|special|unknown|blood|brain|corpse|magic|energy|mineral|metal|soil|sun|air|liquid|host|emot|plant|fung|insect|not applicable',diet) and diet not in ['Not separately stated','Not supplied','Not stated']:
        assert k in rr or k in routes,(k,diet)
for k,r in rr.items():
    assert r['source_id'] in sources
    assert set(r['pool_ids'])=={x['id'] for x in pools.values() if x['profile']==k}|set(routes.get(k,{}).get('current_pools',[]))
    assert r['allocated_supply'] is None
for r in routes.values():
    assert not r['eligible_current_host_certificates'] and r['renewable_event_capacity'] is None and r['conditional_supply'] is None
assert not any(x.get('current_additive') for x in a['historical_phases'])
# Existing stock and all transactions are literally identical; independently recompute
# mass and time continuity, demand balances, and new rates without relying on Node.
accounts=idx(l['accounts']);carry={};tot=collections.Counter();new_count=0
for q,oq in zip(l['periods'],old['periods']):
    assert {k:v for k,v in q.items() if k!='demands'}=={k:v for k,v in oq.items() if k!='demands'}
    assert q['demands'][:len(oq['demands'])]==oq['demands']
    stock=idx(q['stocks']);dem=idx(q['demands']);net={}
    flow=collections.Counter()
    for x in stock.values():
        if carry:close(x['opening'],carry[x['id']])
        net[x['id']]=x['opening']+x['production']-sum(v['amount'] for v in x['losses'])
    for x in q['transfers']:net[x['from']]-=x['amount'];net[x['to']]+=x['amount']
    for x in q['conversions']:net[x['from']]-=x['input'];net[x['to']]+=x['output']
    for x in q['allocations']:net[x['account_id']]-=x['amount'];flow[x['demand_id']]+=x['amount']
    for k,x in stock.items():
        # independent signed-flow tolerance scaled to the native stock magnitude
        assert abs(net[k]-x['closing'])<=1e-5+1e-9*max(x['opening'],x['production'],x['closing'],1),(k,net[k],x['closing'])
    carry={k:x['closing'] for k,x in stock.items()}
    for d in dem.values():
        close(d['satisfied'],flow[d['id']])
        if d['required'] is None:assert d['unmet'] is None
        else:close(d['required'],d['satisfied']+d['unmet'])
    for d in q['demands'][len(oq['demands']):]:
        new_count+=1;pid=pop[d['population_id']]['census_interval']['pool_id'];b=pools[pid]
        rate={'RES:psionic_feed_event':365/7,'RES:homewind_feed_event':365/30,'RES:blood_game_point':1460,'RES:mineral_meal_event':4,'RES:ventilation_air':.005/1000/.001*86400*365}[d['resource_id']]
        if d['resource_id']=='RES:ventilation_air':assert pid in ['OWNER/human/city_captives','ENCOUNTER/V6A008:encounter']
        else:assert b['profile']=={'RES:psionic_feed_event':'S0038','RES:homewind_feed_event':'S0130','RES:blood_game_point':'S0323','RES:mineral_meal_event':'S0157'}[d['resource_id']]
        close(d['annual_per_unit'],rate);close(d['required'],rate*pop[d['population_id']]['quantity']*q['days']/365)
        assert d['satisfied']==0 and d['unmet']==d['required']
        if q['ordinal']>=4:tot[d['resource_id']]+=d['required']
        assert d['id'].split(':',1)[1] in added
bounds=m['bounds'];assert a['special_dependency_bounds']==bounds
assert new_count==m['coverage']['new_demand_rows'];assert len(added)==m['coverage']['new_dependencies']
assert sum(bool(x['new_dependency_ids']) for x in cov.values())==m['coverage']['focused_pools']
for k,v in [('RES:psionic_feed_event',bounds['psionic']['brain_mole_annualized_feed_events']),('RES:homewind_feed_event',bounds['psionic']['homewind_annualized_events']),('RES:blood_game_point',bounds['blood']['game_blood_points_per_year']),('RES:mineral_meal_event',bounds['galeb_duhr']['annual_meal_event_range'][0]),('RES:ventilation_air',bounds['underground']['air_human_subset']['sensitivity'][1]['annual_m3'])]:close(tot[k],v)
close(bounds['psionic']['thought_year_PSP'],6*3*24*365)
for x in bounds['psionic']['donor_sensitivity']:assert x['minimum_donors']==math.ceil(432/x['renewable_surplus_PSP_per_donor_day'])
myco=bounds['underground']['myconid']
for x in myco['conditional_same_dry_edible_substrate_kg']:close(x['if_equal_to_inherited_forage_proxy'],myco['inherited_forage_proxy_kg_dry']/x['fresh_kg_per_dry_kg']/x['dry_fraction'])
assert bounds['minerals']['mass_rate_kg_per_head_day'] is None and bounds['minerals']['enchanted_metal_annual_unit'] is None
for x in bounds['minerals']['sensitivity']:close(x['annual_kg'],bounds['minerals']['n']*365*x['rate_kg_per_day']);close(x['example_ore_kg_10pct_grade_75pct_recovery'],x['annual_kg']/.1/.75)
close(bounds['manifestations']['water_shell_m3'],1000*.3048**3)
assert bounds['historical_events']['actual_new_eligible_events']==0 and not bounds['historical_events']['body_uses']
assert bounds['construction']['body_input_requirement']==6
assert sum(x['n'] for x in bounds['construction']['standard_types'])==99
assert sum(x['cost_gp'] for x in bounds['construction']['standard_types'])==8663100
assert sum(x['creator_days'] for x in bounds['construction']['standard_types'])==10501
for x in bounds['construction']['replacement_sensitivity']:close(x['cost_gp'],8663100*x['annual_fraction']);close(x['creator_days'],10501*x['annual_fraction'])
assert bounds['new_transfer_count']==0 and all(x['credited_transfer']==0 and x['certified_renewable_surplus'] is None for x in bounds['transfer_candidates'])
for k in ['physical_claims','physical_lots','production_events','producing_accounts','mandatory_pools','worker_claims']:assert g['validation'][k]==p['validation'][k]
assert m['coverage']['all_mandatory_pools']==1173 and not g['validation']['all_finite_demands_met']
print('PASS V120h independent: all 1173 pools, 693 profiles,',len(rr),'special reviews,',len(routes),'routes,',len(added),'new unresolved dependencies,',new_count,'unmet cadence/air rows; all inherited ownership/stock/demand/transaction rows exact; ecological and physical gates FAILED')
