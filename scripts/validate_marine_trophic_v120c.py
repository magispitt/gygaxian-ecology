"""Independent numerical/replacement audit; no claim of ecological feasibility."""
import argparse, gzip, hashlib, json, math, subprocess
from pathlib import Path
R=Path(__file__).resolve().parents[1]
D='research/reconciliation/'
def read(p):
    b=(R/p).read_bytes()
    return json.loads(gzip.decompress(b) if p.endswith('.gz') else b)
def sha(p): return hashlib.sha256((R/p).read_bytes()).hexdigest()
def close(a,b): assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-5),(a,b)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def index(rows,key='id'):return {r[key]:r for r in rows}
parser=argparse.ArgumentParser()
parser.add_argument('--source-pdf')
args=parser.parse_args()
m=read(D+'v120c_marine_trophic.json'); y=read(D+'v119y_aquatic_ecology.json')
parent=read(D+'v120b_global_resource.json'); g=read(D+'v120c_global_resource.json')
previous=read(parent['ledger']['path']); glob=read(g['ledger']['path'])
if args.source_pdf:
    p=Path(args.source_pdf)
    assert hashlib.sha256(p.read_bytes()).hexdigest()==m['primary_source_sha256']
    t=subprocess.check_output(['pdftotext','-f','362','-l','362','-layout',str(p),'-'],text=True)
    assert 'diet consists of both fish and warm-blooded' in t and 'animals.' in t
    print('PASS primary authorized PDF SHA and p359 extracted text')
for x in m['inputs']:assert sha(x['path'])==x['sha256']
assert len(m['historical_failures'])==12 and len(m['analytical_sensitivity'])==44
assert sum(x['n'] for x in m['orca_mandatory'])==882
assert {x['id']:x['n'] for x in m['orca_mandatory']}=={'V119u/killer_whale_pods/adults':810,'V119u/killer_whale_pods/calves':72}
old=y['scenario_results'][0]; oldl=read(old['ledger'])
mand=lambda l:{p['id']:(p['quantity'],p['membership_ref'],p['habitat_id']) for p in l['populations'] if not p['id'].startswith('SUPPORT:')}
for s in m['scenario_results']:
    assert sha(s['ledger'])==s['sha256']; l=read(s['ledger']);assert mand(l)==mand(oldl) and l['census_ref']==oldl['census_ref']
    assert {h['id']:(h['area_km2'],h['column_refs']) for h in l['habitats']}=={h['id']:(h['area_km2'],h['column_refs']) for h in oldl['habitats']}
    assert set(h['id'] for h in oldl['holds'])<=set(h['id'] for h in l['holds'])
    assert not s['conditional_pass'] and not s['validation']['all_finite_demands_met']
    p=s['seal']; c=s['config']; v=c['vitals']; biomass=v['mass']; f=v['fec']/2
    mammal=846*c['ration']*365*5*c['share']/6
    if p:
        x=[r['n'] for r in p['age_stocks']]; close(sum(x),p['n']);close(dot(x,biomass),p['mass'])
        close(dot(x,p['fish_per_stage_kg_year']),p['fish']);close(dot(p['annual_removals'],biomass)*v['edible'],mammal)
        pre=[x[4]*f, x[0]*v['juvenile'],x[1]*v['juvenile'],x[2]*v['juvenile'],x[3]*v['juvenile']+x[4]*v['adult']]
        for a,b,h in zip(x,pre,p['annual_removals']):close(a+h,b)
        for d,per in zip(s['diagnostics'],l['periods']):
            z=d['age_transition'];feed=d['seal_feed_fraction']; frac=per['days']/365
            for a,b in zip(x,z['opening']):close(a,b)
            close(z['births'],x[4]*f*frac*feed)
            close(z['natural'],sum(a*frac*(1-(v['adult'] if i==4 else v['juvenile']))*biomass[i] for i,a in enumerate(x)))
            close(dot(x,biomass)+z['production']-z['natural']-z['stress']-z['harvest_live'],z['closing_kg'])
            close(dot(z['closing'],biomass),z['closing_kg'])
            close(dot(z['removed'],biomass),z['harvest_live'])
            stock=index(per['stocks'])['marine_shelf/m'];close(stock['opening'],dot(x,biomass));close(stock['closing'],z['closing_kg'])
            harvested=sum(r['input'] for r in per['conversions'] if r['from']=='marine_shelf/m');close(harvested,z['harvest_live'])
            if feed<1-1e-10:assert harvested==0
            fed=next(r for r in per['demands'] if r['population_id']==p['id']);close(fed['required'],p['fish']*frac);close(feed,fed['satisfied']/fed['required'])
            x=z['closing']
    else:assert mammal==0 and not any(x['id'].endswith('harbour_seal_analogue') for x in l['populations'])
    for yr in (0,4):
        demands=[r for per in l['periods'][yr:yr+4] for r in per['demands'] if r['resource_id']=='RES:marine_mammal_edible']
        close(sum(r['required'] for r in demands),mammal)
    sh,de=s['production_bounds'][:2]
    close(s['annual_fixed_partition_km2'],max(sh['necessary_area_km2_at_fixed_partition']/.7,de['necessary_area_km2_at_fixed_partition']/.3))
    close(s['annual_pooled_lower_bound_km2'],max((sh['required_kg'][k]+de['required_kg'][k])/(.7*sh['optimistic_yield_kg_km2'][k]+.3*de['optimistic_yield_kg_km2'][k]) for k in ('F','S','Z')))
    for b in s['production_bounds']:
        h=index(s['habitats'])[b['habitat']]
        for k in ['F','S','Z']:close(b['required_yield_at_inherited_area'][k]*h['area_km2'],b['required_kg'][k])
# No unknown survival case assigned a finite sufficient area.
assert all(r['annual_fixed_partition_km2'] is None for r in m['analytical_sensitivity'] if r['seal_no_renewable_surplus'])
# Global overlay parity: exact nonaquatic V120b flows, physical parcels, membership, audit-only deficits.
assert g['census']==parent['census'] and g['owner']==parent['owner'] and g['coverage']==parent['coverage']
assert previous['ownership']==glob['ownership']
assert g['selected']['V119z']==parent['selected']['V119z'] and g['selected']['V120a']==parent['selected']['V120a']
assert g['selected']['V119y']['ledger']==next(s['ledger'] for s in m['scenario_results'] if s['id']==m['selected_reference_id'])
assert g['excluded']['prior_failures']==parent['excluded']['prior_failures']
assert all(g['totals_assessment_year'][k]==v for k,v in parent['totals_assessment_year'].items() if not k.startswith('V119y|'))
def global_mand(l):
    return {p['id']:{k:v for k,v in p.items() if k!='provenance'} for p in l['populations'] if not p['id'].startswith('SUPPORT:')}
assert global_mand(previous)==global_mand(glob)
ac=index(previous['accounts']);oldpop=index(previous['populations'])
for a,b in zip(previous['periods'],glob['periods']):
    assert [r for r in a['stocks'] if ac[r['id']]['owner']!='V119y']==[r for r in b['stocks'] if ac[r['id']]['owner']!='V119y']
    for k in ('demands','allocations','conversions','transfers'):
        assert [r for r in a[k] if not r['id'].startswith('V119y:')]==[r for r in b[k] if not r['id'].startswith('V119y:')],k
print('PASS V120c: 44 analytical alternatives; 4 seasonal scenarios (all ecology FAILED); explicit age/biomass/food/debit parity; unchanged census, physical claims and nonaquatic flows')
