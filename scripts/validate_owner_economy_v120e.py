"""Independent V120e seasonal, demographic, scope and paired-credit reconciliation."""
from pathlib import Path
from collections import defaultdict
import gzip, hashlib, json, math, subprocess, argparse
ROOT=Path(__file__).resolve().parents[1];R='research/reconciliation/'
def read(path):
    b=(ROOT/path).read_bytes();return json.loads(gzip.decompress(b) if path.endswith('.gz') else b)
def sha(path):return hashlib.sha256((ROOT/path).read_bytes()).hexdigest()
def idx(rows,key='id'):
    d={r[key]:r for r in rows};assert len(d)==len(rows);return d
def near(a,b):
    assert math.isclose(a,b,rel_tol=1e-9,abs_tol=1e-4),(a,b)
parser=argparse.ArgumentParser();parser.add_argument('--source-pdf',type=Path);args=parser.parse_args()
m=read(R+'v120e_owner_economy.json');w=read(R+'v119w_mandatory_census.json')
assert m['owner']==w['owner'];assert m['tadpoles'] is None
for a in m['inputs']:assert sha(a['path'])==a['sha256']
if args.source_pdf:
    assert hashlib.sha256(args.source_pdf.read_bytes()).hexdigest()==w['source_sha256']
    g=subprocess.check_output(['pdftotext','-f','182','-l','182','-layout',str(args.source_pdf),'-'],text=True).lower()
    i=subprocess.check_output(['pdftotext','-f','254','-l','254','-layout',str(args.source_pdf),'-'],text=True).lower()
    assert 'raw flesh' in g and 'discarded' in g and 'mind flayers' in g
    assert '125 years' in i and ('10 yean' in i or '10 years' in i) # extraction OCR variation; check separately below
    assert '125 years' in i and 'tadpole' in i and 'which most do' in i and 'twice in its life' in i
    print('PASS authorized MM SHA and p179/p251 extracted prose; no new image review')
pools=idx([p for f in w['parts'] if f.get('pools') for p in read(f['path'])['pools'] if p['id'].startswith('OWNER/')])
counts={p['id']:p['n'] for p in pools.values()}
assert counts=={'OWNER/human/juveniles':14400000,'OWNER/human/adult_females':1000000,'OWNER/human/city_captives':4000,'OWNER/human/adult_males_other':996000,'OWNER/illithid/adult':2000,'OWNER/illithid/elderbrain':1,'OWNER/grimlock/adult_male':19910,'OWNER/grimlock/adult_female':19910,'OWNER/grimlock/juvenile':19910}
assert m['exclusive_census_alternative']==next(x for x in w['scenarios'] if x['id']=='illithid_captives_distinct_untyped')
assert m['exclusive_census_alternative']['delta_stock_by_class']['unresolved_entity']==4000
for d in m['demography']['human']:
    s=d['juvenileAnnualSurvival'];births=14400000/sum(s**a for a in range(18));entrants=births*s**18
    near(d['birthsForStationaryJuvenileStock'],births);near(d['entrantsAt18'],entrants);near(d['adultExitRequiredForStationaryAdultStock'],entrants)
    near(d['adultExitFraction'],entrants/2000000);near(d['impliedAdultResidenceYears'],2000000/entrants)
for d in m['demography']['illithid']:
    near(d['lifetimeAdultReplacementMaximum'],2*d['tadpoleSurvival']);near(d['recruitmentGap'],2000/115*(1-2*d['tadpoleSurvival']))
near(m['demography']['adultFraction'],2/16.4);assert m['demography']['recordedHistoricalFraction']==.1
assert m['certified_eligible_events']==0 and m['actual_paired_certificate']['event_ids']==[]
for d in m['paired']:
    b=d['perfect_co_product_bound'];near(b['brain'],d['conditional_frequency']);near(b['flesh'],min(b['paired']*40,m['analytic'][0]['flesh']))
    assert d['actual_credited']['brain']==d['actual_credited']['flesh']==0
near(m['minimum_compatible_flesh_events_at_40kg'],m['analytic'][0]['flesh']/40)
totals=defaultdict(int)
for s in m['scenarios']:
    assert not s['conditional_pass'];assert sha(s['ledger'])==s['sha256']
    l=read(s['ledger']);c=s['config'];b=s['bounds']
    assert l['diagnostics']==s['diagnostics'] and l['census_ref']==R+'v119w_mandatory_census.json'
    pmap=idx(l['populations']);accounts=idx(l['accounts']);routes=idx(l['access']);resources=idx(l['resources'])
    assert {p['id'] for p in l['populations'] if 'census_interval' in p}==set(pools)
    for p in pools.values():
        q=pmap[p['id']];assert q['quantity']==p['n'] and q['census_interval']=={'pool_id':p['id'],'start':0,'n':p['n']}
    assert len(b['workers'])==2 and {x['pool'] for x in b['workers']}=={'OWNER/human/adult_females','OWNER/human/adult_males_other'}
    for x in b['workers']:
        assert x['workers']==math.floor(pools[x['pool']]['n']*(c['femaleWorker'] if x['pool'].endswith('females') else c['maleWorker']))
        assert 0<=x['start']<=x['start']+x['workers']<=pools[x['pool']]['n']
    near(b['nWorkers'],sum(x['workers'] for x in b['workers']))
    eq=2000000+14400000*c['juvenile'];near(eq,b['eq']);near(b['crop'],eq*3650*c['cropShare']/14);near(b['meat'],eq*3650*(1-c['cropShare'])/6)
    near(b['idealHarvestWorkers'],b['crop']/(c['yield']-c['seedRate'])*c['harvestDays']/c['workDays'][2])
    near(sum(b['land'][k] for k in ('crop','pasture','water','reserved')),m['area_km2'])
    assert all(v>=0 for v in b['land'].values());near(b['land']['pasture'],b['herdN']/c['cattleDensity'])
    assert b['herdN']<=b['idealCattle'];near(b['idealCattle'],b['meat']/b['ediblePerHead'])
    assert set(resources[x['resource_id']]['unit'] for x in accounts.values())=={'kg_dry','kg_live_wet','kg_edible_wet','worker_day','litre'}
    prev={};year_totals=defaultdict(lambda:{'required':0,'satisfied':0,'unmet':0,'unknown':0})
    for t,(p,d) in enumerate(zip(l['periods'],s['diagnostics'])):
        totals['periods']+=1; q=t%4; assert p['days']==(92 if q==3 else 91)
        stocks=idx(p['stocks']);demands=idx(p['demands']);assert set(stocks)==set(accounts)
        net={k:v['opening']+v['production']-sum(j['amount'] for j in v['losses']) for k,v in stocks.items()}
        for k,v in stocks.items():
            assert min(v['opening'],v['production'],v['closing'])>=0
            if prev:near(v['opening'],prev[k])
        used=defaultdict(float);fill=defaultdict(float)
        for a in p['allocations']:
            ac=accounts[a['account_id']];dm=demands[a['demand_id']];r=routes[a['access_id']]
            assert ac['resource_id']==dm['resource_id']==r['resource_id'];assert r['from_habitat']==ac['habitat_id'] and r['to_habitat']==dm['habitat_id']
            net[ac['id']]-=a['amount'];fill[dm['id']]+=a['amount'];used[ac['id']]+=a['amount']
        for x in p['conversions']:
            near(x['output'],x['input']*x['yield']);assert x['from'] in ['STOCK:owner:raw_water','STOCK:owner:cattle_live']
            net[x['from']]-=x['input'];net[x['to']]+=x['output']
            if x['from'].endswith('cattle_live'):assert q==3 and d['minFeed']>=1-1e-9;near(x['input'],d['harvestRaw']);near(x['yield'],.6)
        for x in p['transfers']:
            assert x['from']=='STOCK:owner:grain' and x['to']=='STOCK:owner:seed'
            net[x['from']]-=x['amount'];net[x['to']]+=x['amount']
        for k,v in stocks.items():near(net[k],v['closing'])
        prev={k:v['closing'] for k,v in stocks.items()}
        for dm in demands.values():
            near(fill[dm['id']],dm['satisfied']);assert pmap[dm['population_id']]['habitat_id']==dm['habitat_id']
            if dm['required'] is None:assert dm['unmet'] is None and dm['satisfied']==0
            else:near(dm['required'],dm['satisfied']+dm['unmet'])
            if dm['population_id'].endswith('city_captives') or dm['population_id'].startswith(('OWNER/illithid','OWNER/grimlock')):assert dm['satisfied']==0
            if t>=4:
                k=('human' if dm['population_id'].startswith('OWNER/human/') else 'cattle' if dm['population_id'].startswith('SUPPORT:') else 'grimlock' if dm['population_id'].startswith('OWNER/grimlock') else 'illithid')+'|'+dm['resource_id'];v=year_totals[k]
                if dm['required'] is None:v['unknown']+=1
                else:
                    for field in ('required','satisfied','unmet'):v[field]+=dm[field]
        lab=stocks['STOCK:owner:labour'];near(lab['production'],b['nWorkers']*c['workDays'][q]);near(lab['opening'],0);near(lab['closing'],0);near(used['STOCK:owner:labour'],d['workConsumed'])
        def service(name):return sum(dm['satisfied'] for dm in demands.values() if dm['id'].endswith(':'+name) and dm['resource_id']=='RES:ag_worker_day')
        near(d['rawWater'],b['land']['water']*c['catchmentMm']*1e6*[.15,.35,.30,.20][q])
        assert d['rawTreated']<=d['rawWater']+1e-4 and d['rawTreated']<=service('water_collection_treatment')*c['waterPerDay']+1e-4
        assert d['seedSown']<=stocks['STOCK:owner:seed']['opening']+1e-4
        if q==1:near(d['seedSown'],d['planted']*c['seedRate']);assert d['planted']*c['sowDays']<=service('sow')+1e-4
        if q==2:assert d['harvested']<=d['planted'] and d['harvested']<=b['arableHa'];near(d['gross'],d['harvested']*c['yield']);assert d['harvested']*c['harvestDays']<=service('harvest')+1e-4
        else:near(d['gross'],0)
        near(stocks['STOCK:owner:grain']['production'],d['gross']);near(stocks['STOCK:owner:forage']['production'],d['forageProduced'])
        assert d['forageProduced']<=d['forageAccessible']+1e-4;near(d['stockAfter'],stocks['STOCK:owner:cattle_live']['closing'])
        assert sum(d['shipped'].values())<=service('food_freight')*c['haulRate']+1e-4
        if d['harvestRaw']>0:assert d['adult']>=d['targetAdult']-1e-5 and d['young']>=d['targetYoung']-1e-5
        assert d['brainSupply']==d['fleshSupply']==0
        totals['demands']+=len(demands);totals['allocations']+=len(p['allocations'])
    assert set(year_totals)==set(s['totals'])
    for k,v in year_totals.items():
        for f,n in v.items():near(n,s['totals'][k][f])
    assert year_totals['human|RES:crop_dry']['unmet']>0 and year_totals['human|RES:managed_animal_edible']['unmet']>0
# Global parent parity: compare every preexisting physical transaction except
# the nine owner audit populations. The only new account owner is V120e.
g=read(R+'v120e_global_resource.json');old=read(R+'v120d_global_resource.json')
L=read(g['ledger']['path']);P=read(old['ledger']['path']);A=read(g['audit']['path']);B=read(old['audit']['path'])
assert g['owner']==old['owner'] and g['census']==old['census'] and g['area_reference']==old['area_reference']
for k in ['V119y','V119z','V120a']:assert g['selected'][k]==old['selected'][k]
for k in ['profiles','inherited_obligations','support_routes','mandatory_dependents','owner_support','historical_phases','construction','conditional_conversion_rules']:assert A[k]==B[k]
assert g['excluded']['alternatives']==old['excluded']['alternatives']
for x in B['census_pools']:
    if x['pool_id'] not in pools:assert x==next(y for y in A['census_pools'] if y['pool_id']==x['pool_id'])
for p in P['populations']:
    if p['id'] not in pools:assert p==idx(L['populations'])[p['id']]
for a in P['accounts']:assert a==idx(L['accounts'])[a['id']]
for x,y in zip(P['periods'],L['periods']):
    for field in ['stocks','allocations','conversions','transfers','demands']:
        parent=[r for r in x[field] if r.get('population_id') not in pools];new=idx(y[field]);parent_idx=idx(parent)
        for r in parent:assert new[r['id']]==r,(field,r['id'])
        assert len([r for r in y[field] if r['id'] in parent_idx])==len(parent)
        if field=='demands':
            assert all(r['id'].startswith('V120e:') for r in y[field] if r['id'] not in parent_idx)
for x in P['ownership']['claims']:
    if x['habitat_id']=='surface:face:temperate_mixed:ringfenced_human':
        ch=[r for r in L['ownership']['claims'] if r.get('parent_claim_id')==x['id']]
        near(sum(r['end']-r['start'] for r in ch),x['end']-x['start']);assert all(r['owner']=='V120e' for r in ch)
    else:assert x==idx(L['ownership']['claims'])[x['id']]
print('PASS V120e independent owner audit:',len(m['scenarios']),'exclusive scenarios',dict(totals),'all four ecological failures; V120d unrelated flows and V119w exact')
