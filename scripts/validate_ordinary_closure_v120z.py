"""Independent R18 reconciliations. No compiler imports; negative tests on copies."""
import collections as C
from copy import deepcopy
import gzip,hashlib,json,math
from pathlib import Path
R=Path('research/reconciliation')
def load(n):
    b=(R/n).read_bytes();return json.loads(gzip.decompress(b) if n.endswith('.gz') else b)
def sha(n):return hashlib.sha256((R/n).read_bytes()).hexdigest()
def eq(a,b):assert math.isclose(a,b,abs_tol=1e-4,rel_tol=1e-8),(a,b)
def le(a,b):assert a<=b+max(1e-4,abs(b)*1e-8),(a,b)
a=load('v120y_physical_detail.json.gz');g=load('v120y_physical_geometry.json.gz');b=load('v120t_resource_closure_ledger.json.gz')
d=load('v120z_ordinary_detail.json.gz');m=load('v120z_ordinary_candidate.json');n=load('v120z_ordinary_replay.json');f=load('v120z_fish_replay.json')
assert m['detail_sha256']==sha('v120z_ordinary_detail.json.gz')
for k,v in d['source_inputs'].items():assert sha(k)==v
assert d['active']=='V120h' and d['parent']=='V120y' and not d['baseline_changed'] and not d['global_feasible'] and not d['physical_accommodation']
eq(d['surface_km2'],a['surface_km2']);eq(d['radius_km'],a['radius_km']);assert d['cosmological_axioms']==a['cosmological_axioms']
T={x['tile_id']:x for x in g['tiles']};P={x['id']:x for x in g['placements']}
B={(p['id'],x['id']):x for p in b['periods'] for x in p['demands']}
OLD={(x['period'],x['id']):x for x in a['ordinary_residual_index']}
PC={(x['period'],x['prior']):x['conditional_numeric_delivered_kg'] for rows in a['ordinary_targets'].values() for x in rows}
W={x['id']:x for x in b['populations']};E={frozenset((x['a'],x['b'])) for x in g['edges'] if x['interface']=='land'}
def validate(x):
    assert len(x['residual_index'])==len(OLD)==2554
    seen=set();tot=C.Counter();left=C.Counter();held=C.Counter();sums=C.Counter()
    scope={z['scope']:z for z in x['support']};assert len(scope)==len(x['support'])
    for s,rows in x['ordinary_targets'].items():
        assert scope[s]['area_pass']
        for r in rows:
            k=(r['period'],r['prior']);assert k not in seen;seen.add(k)
            orig=B[k];assert r['population_id']==orig['population_id'] and r['resource']==orig['resource_id']
            assert W[r['population_id']]['census_interval']
            assert r['source_id']=='MM2E_1994' and int(r['source_printed_page'])>0
            eq(r['prior_credit_kg'],PC.get(k,0.));le(r['prior_credit_kg']+r['unmet_kg'],orig['unmet'])
            eq(r['producer_kg']*.9,r['unmet_kg'])
            rt=r['route'];assert rt['nodes'][0]==rt['source_tile'] and rt['nodes'][-1]==rt['target_tile']
            assert rt['target_tile']==P[r['population_id']]['tile'];assert rt['point']==P[r['population_id']]['point']
            assert all(frozenset(t) in E for t in zip(rt['nodes'],rt['nodes'][1:]))
            le(rt['oneway_km'],500)
            if r['period'].startswith('Y1'):
                tot[r['resource']]+=r['unmet_kg']
                if r['underground_terminal_hold']:held[r['resource']]+=r['unmet_kg']
                sums[k]+=r['unmet_kg']
    indexed=set()
    for r in x['residual_index']:
        k=(r['period'],r['id']);assert k not in indexed;indexed.add(k)
        old=OLD[k]
        for field in ('id','period','population_id','profile','resource','opening_deficit_kg','conditional_credit_kg','remaining_kg'):assert r[field]==old[field]
        eq(r['R18_credit_kg'],sums[k])
        if old['remaining_kg'] is None:assert r['R18_remaining_kg'] is None and r['R18_credit_kg']==0
        else:
            le(r['R18_credit_kg'],old['remaining_kg']);eq(r['R18_remaining_kg']+r['R18_credit_kg'],old['remaining_kg']);left[r['resource']]+=r['R18_remaining_kg']
    assert indexed==set(OLD)
    for k,v in x['ordinary_before_kg_y'].items():
        eq(v,a['ordinary_conditional_remaining_kg_y'][k]);eq(v-left[k],tot[k]);eq(x['ordinary_conditional_closed_kg_y'].get(k,0),tot[k]);eq(x['ordinary_terminal_hold_kg_y'].get(k,0),held[k]);eq(x['ordinary_conditional_remaining_kg_y'][k],left[k])
    # Slice intervals against exact previously committed reserve intervals.
    owners=C.defaultdict(list)
    for z in g['land_uses']+x['land_uses']:owners[z['tile']].append(z)
    for t,rows in owners.items():
        rows.sort(key=lambda z:z['start_km2'])
        for r,s in zip(rows,rows[1:]):le(r['end_km2'],s['start_km2'])
        for r in rows:
            eq(r['end_km2']-r['start_km2'],r['area_km2'])
            le(r['end_km2'],r.get('parent_reserve_km2',T[t]['area']))
            if r.get('box'):
                x0,y0,x1,y1=r['box'];A,B0,C0,D0=T[t]['box'];le(A,x0);le(B0,y0);le(x1,C0);le(y1,D0);eq((x1-x0)*(y1-y0)*26e6,r['area_km2'])
        local=[r for r in rows if r.get('local_box')]
        if local:
            box=local[0]['local_box'];assert all(r['local_box']==box for r in local)
            a0,b0,c0,d0=box;area=(c0-a0)*(d0-b0)*26e6
            old_frac=sum(r.get('fraction_of_each_cell',0) for r in rows if not r.get('local_box'))
            new_frac=sum(r['fraction_of_local_cell'] for r in local)
            le(old_frac+new_frac,local[0]['parent_reserve_km2']/T[t]['area'])
            eq(new_frac*area,sum(r['area_km2'] for r in local))
    # Independent worker and cohort replacement; separate identities.
    for s,z in scope.items():
        if not z['area_pass']:continue
        c=z['cohort'];eq(c['births'],c['deaths']);eq(c['adult_entries'],c['adult_exits']);assert c['workers']<=c['adults'];eq(c['residents'],c['adults']+c['children'])
        for q in range(4):
            le(z['service_days'][q]+z['own_conditional_days_q'],c['net'][q])
            assert z['work']['general'][q]>=0
        allocated=sum(r['area_km2'] for r in x['land_uses'] if r['owner']==s)
        eq(allocated,z['exclusive_area_km2']+z.get('extra_boat_area_km2',0))
        assert not z['physical_delivery_verified']
        for r in z.get('fish_service',[]):
            rt=r['route'];assert all(frozenset(t) in E for t in zip(rt['nodes'],rt['nodes'][1:]))
            assert r['site_deployment_pass']
            le(45+math.ceil(2*rt['oneway_km']/20),[91,91,91,92][r['quarter']])
    assert x['fish_access']['net_access_credit_kg_y']==0
    fish=x['fish_access']['intensified_existing_fishery_alternatives'][1]
    assert fish['passes_production'] and not fish['physically_certified']
    # Two consecutive annual cycles, existing harvest retained, incremental
    # capture exactly debited from unused density surplus, no displaced quota.
    for site in fish['sites']:
        assert site['area_credit_km2']==0 and site['existing_water_owner']==T[site['tile']]['owner']
        le(site['area_km2'],T[site['tile']]['area'])
        stock=site['quarters'][0]['opening_live_kg']
        for cy in range(2):
            for r in site['quarters']:
                eq(stock,r['opening_live_kg'])
                renew=r['recruit_live_kg']-r['mortality_live_kg']-r['competing_live_kg']
                eq(r['old_harvest_live_kg'],renew*r['old_access'])
                le(r['old_harvest_live_kg']+r['new_harvest_live_kg'],renew*fish['access_ceiling'])
                eq(r['expiry_before_live_kg']-r['new_harvest_live_kg'],r['expiry_after_live_kg'])
                le(0,r['expiry_after_live_kg']);eq(r['new_harvest_live_kg']*.65*.9,r['kg'])
                stock=stock+renew-r['old_harvest_live_kg']-r['new_harvest_live_kg']-r['expiry_after_live_kg']
                eq(stock,r['closing_live_kg']);le(stock+r['recruit_live_kg'],r['oxygenated_capacity_kg'])
            eq(stock,site['quarters'][0]['opening_live_kg'])
    eq(sum(r['kg'] for s in fish['sites'] for r in s['quarters']),x['fish_access']['original_access_kg_y'])
    eq(x['fish_access']['conditional_numeric_access_kg_y'],x['fish_access']['original_access_kg_y'])
validate(d)
for name,mut in [
    ('duplicate parcel',lambda x:x['land_uses'].append(deepcopy(x['land_uses'][0]))),
    ('duplicate demand',lambda x:next(iter(x['ordinary_targets'].values())).append(deepcopy(next(iter(x['ordinary_targets'].values()))[0]))),
    ('steal historical fish stock',lambda x:x['fish_access']['intensified_existing_fishery_alternatives'][1]['sites'][0]['quarters'][0].update(old_harvest_live_kg=0)),
    ('duplicate labour',lambda x:x['support'][0]['service_days'].__setitem__(0,1e12)),
    ('changed mandatory identity',lambda x:next(iter(x['ordinary_targets'].values()))[0].update(population_id='OWNER/illithid/adult')),
    ('failed replacement',lambda x:x['support'][0]['cohort'].update(deaths=0)),
]:
    bad=deepcopy(d);mut(bad)
    try:validate(bad)
    except (AssertionError,KeyError):print('PASS reject',name)
    else:raise AssertionError('negative fixture accepted: '+name)
assert {z['scope'] for z in d['support'] if z.get('area_pass')}=={z['scope'] for z in n['results']}
for z in n['results']:assert len(z['quarters'])==8 and all(q['scope_unmet']==0 for q in z['quarters'])
eq(f['annual_conditional_delivered_kg'],d['fish_access']['conditional_numeric_access_kg_y'])
assert not f['physical_verified'] and len(f['validation']['periods'])==8
eq(m['new_exclusive_used_land_km2'],sum(x['area_km2'] for x in d['land_uses']))
eq(m['new_support_residents'],sum(z['cohort']['residents'] for z in d['support'] if z.get('area_pass')))
print('PASS R18 independent residual, identity, area, workforce, fish renewal, two-cycle replay; global feasibility explicitly FALSE')
