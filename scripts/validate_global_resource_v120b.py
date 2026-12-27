"""Independent integration audit. Reconcile physical owners, inherited flow parity and V119w coverage."""
from pathlib import Path
from collections import defaultdict, Counter
import gzip, hashlib, json, math, sys
ROOT=Path(__file__).resolve().parents[1]
R='research/reconciliation/'
def read(p):
    b=(ROOT/p).read_bytes()
    return json.loads(gzip.decompress(b) if p.endswith('.gz') else b)
def sha(p):return hashlib.sha256((ROOT/p).read_bytes()).hexdigest()
def idx(rows,k='id'):
    d={r[k]:r for r in rows}
    assert len(d)==len(rows),k
    return d
def close(a,b):
    assert math.isclose(a,b,rel_tol=1e-9,abs_tol=1e-5),(a,b)
def part(w,k):return [x for p in w['parts'] if p.get(k) for x in read(p['path'])[k]]
version='v120g' if '--prey-v120g' in sys.argv else 'v120f' if '--free-v120f' in sys.argv else 'v120e' if '--owner-v120e' in sys.argv else 'v120d' if '--forest-v120d' in sys.argv else 'v120c' if '--marine-v120c' in sys.argv else 'v120b'
m=read(R+version+'_global_resource.json');w=read(R+'v119w_mandatory_census.json');g=read(R+'v119r_geographic_constraints.json')
for item in [*m['inputs'],m['ledger'],m['audit']]:assert sha(item['path'])==item['sha256'],item
l=read(m['ledger']['path']);a=read(m['audit']['path'])
assert m['census']==w['reference'] and m['owner']==w['owner']
assert m['excluded']['alternatives']==[s['id'] for s in w['scenarios']]
assert not any(m[k] for k in ['feasible','global_census_changed','physical_placement_verified','resource_credit_authorized','area_credit_authorized'])
base=idx(part(w,'pools'));pops=idx(l['populations']);audit=idx(a['census_pools'],'pool_id')
assert set(base)==set(audit)
intervals=defaultdict(list)
for p in pops.values():
    if p['id'].startswith('SUPPORT:'):
        assert 'census_interval' not in p
        continue
    i=p['census_interval'];b=base[i['pool_id']]
    assert i['pool_n']==b['n'] and i['n']==p['quantity']
    intervals[b['id']].append((i['start'],i['start']+i['n'],p['id']))
for p in base.values():
    rows=sorted(intervals[p['id']]);end=0
    for start,stop,pid in rows:
        assert start==end and stop>start
        end=stop
    assert end==p['n']
    ar=audit[p['id']]
    assert ar['n']==p['n'] and ar['stock_class']==p['stock_class'] and ar['source']==p['source']
    assert set(ar['population_ids'])=={r[2] for r in rows}
    assert ar['dependencies'] or ar['mechanism']=='existing_conditional_ledger'
    assert len({pops[r[2]]['model_owner'] for r in rows})==1
assert Counter({k:sum(x['n'] for x in base.values() if x['stock_class']==k) for k in w['reference']['stock_by_class']})==Counter(w['reference']['stock_by_class'])
assert set(idx(a['profiles'],'profile'))=={x['id'] for x in part(w,'profiles') if 'id' in x}
assert a['inherited_obligations']==part(w,'obligations') and a['support_routes']==part(w,'routes')
support=idx(a['additional_support'])
assert set(support)=={p for p in pops if p.startswith('SUPPORT:')}
for p in support.values():
    b=pops[p['id']];assert p['unit']==b['unit'] and p['opening_quantity']==b['quantity']
    for x in p['opening_live_accounts']:
        for key,i,field in [('initial_live_kg',0,'opening'),('assessment_opening_live_kg',4,'opening'),('assessment_closing_live_kg',7,'closing')]:
            assert x[key]==idx(l['periods'][i]['stocks'])[x['id']][field]
deps=idx(l['dependencies'])
for row in audit.values():
    for dep in row['dependencies']:assert deps[dep]['population_id'] in row['population_ids']
# Physical ownership independent of local account or claim names.
faces={x['id']:x['area_sq_mi']*2.589988110336 for x in g['faces']+[g['unlocated_reserve']]}
claims=idx(l['ownership']['claims']);habs=idx(l['habitats']);acs=idx(l['accounts'])
assert {x['id'] for x in l['ownership']['faces']}==set(faces)
for f,area in faces.items():
    end=0
    for c in sorted((x for x in claims.values() if x['face_id']==f),key=lambda x:x['start']):
        assert c['start']>=end-1e-6 and c['end']>c['start'] and c['end']<=area+1e-6
        end=c['end']
for h in habs.values():
    if h['area_km2'] is not None:close(h['area_km2'],sum(x['end']-x['start'] for x in claims.values() if x['habitat_id']==h['id']))
assert len({a['physical_lot'] for a in acs.values()})==len(acs)
for ac in acs.values():
    assert ac['physical_lot']=='|'.join([ac['habitat_id'],ac['resource_id'],ac['lot_lane']])==ac['stock_key']
    for c in ac['parcel_ids']:assert claims[c]['owner']==ac['owner'] and claims[c]['habitat_id']==ac['habitat_id']
    ch=('worker-intervals:'+'+'.join(ac['worker_claim_ids']) if ac.get('worker_claim_ids') else '+'.join(sorted(ac['parcel_ids']))+'|'+ac['resource_id'] if ac['parcel_ids'] and ac['lot_lane']!='seed' else None)
    assert ac['production_channel']==ch
workers=l['ownership']['workers']
for x in workers:assert 0<=x['start']<x['end']<=base[x['pool_id']]['n']
for p in set(x['pool_id'] for x in workers):
    rows=sorted([x for x in workers if x['pool_id']==p],key=lambda x:x['start']);assert all(i['end']<=j['start'] for i,j in zip(rows,rows[1:]))
# Exact inherited flow parity (the only extra finite demand: calendar gap and new uncredited audit).
selected={k:read(v['ledger']) for k,v in m['selected'].items()}
assert set(selected)=={'V119y','V119z','V120a'}|({'V120e'} if version in ('v120e','v120f','v120g') else set())
resources=idx(l['resources']);access=idx(l['access'])
prior={};events=set();totals=defaultdict(lambda:dict(required=0,satisfied=0,unmet=0,unknown=0,rows=0)); counts=Counter()
for t,p in enumerate(l['periods']):
    stocks=idx(p['stocks']);demands=idx(p['demands'])
    assert set(stocks)==set(acs)
    assert p['days']==(92 if t%4==3 else 91)
    inherited=set()
    for owner,d in selected.items():
        source=d['periods'][t];local_accounts={x['id'] for x in d['accounts']}
        actual={k:v for k,v in stocks.items() if acs[k]['owner']==owner};assert set(actual)==local_accounts
        for s in source['stocks']:
            v=actual[s['id']]
            assert all(v[k]==s[k] for k in ['opening','production','closing','losses'])
            assert v.get('local_production_ref')==s.get('production_ref')
        for kind in ['demands','transfers','conversions','allocations']:
            gl=idx([x for x in p[kind] if x['id'].startswith(owner+':') and not x.get('calendar_extra')])
            assert set(gl)=={owner+':'+x['id'] for x in source[kind]}
            for row in source[kind]:
                v=gl[owner+':'+row['id']]
                for k,value in row.items():
                    if k=='provenance':assert v[k]==[owner+':'+s for s in value]
                    elif k in ['id','access_id','demand_id']:assert v[k]==owner+':'+value
                    else:assert v[k]==value
                if kind=='demands':
                    inherited.add(v['id'])
                    extr=demands.get(v['id']+':calendar_extra')
                    expected=p['days']>source['days'] and row.get('calendar_days')!=p['days'] and row['required'] is not None and row['required']>0 and resources[row['resource_id']]['unit'] in ['kg_dry','kg_edible_wet']
                    assert bool(extr)==expected
                    if extr:
                        close(extr['required'],row['required']*(p['days']-source['days'])/source['days']);assert extr['satisfied']==0;inherited.add(extr['id'])
    net={};delivered=defaultdict(float);routeUse=defaultdict(float)
    for s in stocks.values():
        ac=acs[s['id']]
        assert all(math.isfinite(s[k]) and s[k]>=0 for k in ['opening','closing','production'])
        if t:close(s['opening'],prior[s['id']])
        if s['production']:
            key=p['id']+'|'+ac['production_channel'];assert s['production_ref']==key and key not in events;events.add(key)
            assert ac['parcel_ids'] or ac.get('worker_claim_ids')
        net[s['id']]=s['opening']+s['production']-sum(x['amount'] for x in s['losses'])
    for x in p['transfers']:
        f,b=acs[x['from']],acs[x['to']];assert f['resource_id']==b['resource_id']
        ar=access[x['access_id']];assert ar['from_habitat']==f['habitat_id'] and ar['to_habitat']==b['habitat_id'] and ar['resource_id']==f['resource_id'] and ar['status'] in ['verified','provisional']
        routeUse[ar['id']]+=x['amount'];net[x['from']]-=x['amount'];net[x['to']]+=x['amount']
    for x in p['conversions']:
        assert acs[x['from']]['habitat_id']==acs[x['to']]['habitat_id']
        close(x['output'],x['input']*x['yield']);net[x['from']]-=x['input'];net[x['to']]+=x['output']
    for x in p['allocations']:
        d=demands[x['demand_id']];ac=acs[x['account_id']];ar=access[x['access_id']]
        assert ac['resource_id']==d['resource_id']==ar['resource_id'] and ar['from_habitat']==ac['habitat_id'] and ar['to_habitat']==d['habitat_id'] and ar['status'] in ['verified','provisional']
        routeUse[ar['id']]+=x['amount'];net[x['account_id']]-=x['amount'];delivered[d['id']]+=x['amount']
    for id,amount in routeUse.items():
        cap=access[id]['capacity_per_period'];assert cap is None or amount<=cap+1e-7*max(1,cap)
    for id,n in net.items():
        s=stocks[id];assert abs(n-s['closing'])<=1e-4+1e-9*(s['opening']+s['production']+abs(n)),(p['id'],id,n,s['closing'])
    prior={id:s['closing'] for id,s in stocks.items()}
    for id,d in demands.items():
        close(delivered[id],d['satisfied'])
        assert pops[d['population_id']]['habitat_id']==d['habitat_id']
        if id not in inherited:assert d.get('audit') and d['satisfied']==0,'unexpected added supply'
        if d['required'] is None:assert d['unmet'] is None
        else:close(d['required'],d['satisfied']+d['unmet'])
        if t>=4:
            x=pops[d['population_id']];k='|'.join([x['model_owner'],'support' if x['id'].startswith('SUPPORT:') else 'mandatory',d['resource_id']])
            b=totals[k];b['rows']+=1
            if d['required'] is None:b['unknown']+=1
            else:
                for key in ('required','satisfied','unmet'):b[key]+=d[key]
    for k in ['demands','allocations','conversions','transfers','stocks']:counts[k]+=len(p[k])
for k,b in totals.items():
    for f,n in b.items():close(n,m['totals_assessment_year'][k][f])
assert set(totals)==set(m['totals_assessment_year'])
assert len(events)==m['validation']['production_events']
assert m['excluded']['prior_failures']=={'V119m':10,'V119x':7,'V119y':12,'V119z':10,'V120a':13,**({'V120c':4} if version in ('v120d','v120e','v120f','v120g') else {}),**({'V120d':4} if version in ('v120e','v120f','v120g') else {}),**({'V120e':4} if version in ('v120f','v120g') else {}),**({'V120f':4} if version=='v120g' else {})}
print('PASS '+version.upper()+' independent: census',len(base),'profiles',len(a['profiles']),'support',len(support),'holds',len(a['inherited_obligations']),'lots',len(acs),'production events',len(events),dict(counts),'historical flows exact; global ecological feasibility FAILED.')
