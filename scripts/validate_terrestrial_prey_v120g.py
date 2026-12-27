"""Independent conservation, replacement, local access and prior-ledger isolation."""
import argparse, collections, gzip, hashlib, json, math
from pathlib import Path
R=Path('research/reconciliation')
def read(p):
    b=Path(p).read_bytes()
    return json.loads(gzip.decompress(b) if str(p).endswith('.gz') else b)
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def close(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-5),(a,b)
def idx(rows):
    d={x['id']:x for x in rows};assert len(d)==len(rows);return d
arg=argparse.ArgumentParser();arg.add_argument('--source-pdf');args=arg.parse_args()
m=read(R/'v120g_terrestrial_prey.json');w=read(R/'v119w_mandatory_census.json')
if args.source_pdf:assert sha(args.source_pdf)==m['source_sha256']==w['source_sha256']
for x in m['inputs']:assert sha(x['path'])==x['sha256']
f=read(R/'v120f_free_agriculture.json');ref=next(s for s in f['scenarios'] if s['id']==f['selected_reference_id']);orig=read(ref['ledger'])
a=read(R/'v120a_agriculture.json');opt=next(s for s in a['scenarios'] if s['id']=='productive_wemic');assert m['historical']['productive_bounds']==opt['bounds'] and opt['bounds']['wemic_peak_closing_biomass_kg_km2']>4500 and opt['bounds']['wemic_required_kg']==opt['bounds']['wemic_delivered_kg']
assert m['all_m2_alternatives']==f['all_m2_alternatives'] and m['scope_alternatives']==f['scope_alternatives']
wild='RES:animal_edible';forage='RES:forage_dry';live=['RES:live:buffalo','RES:live:antelope'];wh='conditional:free_wild'
def wemic(h):return h.startswith('surface:face:wemic_range:tribe')
def wildhab(h):return wemic(h) or h==wh
def affected(a):return a['resource_id']==wild or wildhab(a['habitat_id']) and a['resource_id'] in [forage,*live]
def affdem(d):return d['resource_id']==wild or wildhab(d['habitat_id']) and d['resource_id']==forage
affected_ids={x['id'] for x in orig['accounts'] if affected(x)}
support_ids={x['population_id'] for x in orig['accounts'] if affected(x) and x['resource_id'] in live}
base_pops=idx(orig['populations']);prides={p['id']:p for p in orig['populations'] if wemic(p['habitat_id']) and '/pride' in p['id']}
assert len(prides)==240 and sum(x['quantity'] for x in prides.values())==12480
assert all(x['quantity']==52 and x['census_interval']['n']==52 for x in prides.values())
pols={x['name']:x['policy'] for x in read(R/'v119c_wemic_prey.json')['scenarios']}
for s in m['scenarios']:
    assert sha(s['ledger'])==s['sha256']
    l=read(s['ledger']);c=s['terrestrial_config'];assert s['land']==ref['land'] and s['labourProviders']==ref['labourProviders'] and s['aggregate']==ref['aggregate'] and s['config']==ref['config']
    assert not s['conditional_pass'] and not s['validation']['all_finite_demands_met']
    assert idx([p for p in l['populations'] if p['id'] not in support_ids])=={k:v for k,v in base_pops.items() if k not in support_ids}
    assert l['habitats']==orig['habitats']
    ac=idx(l['accounts']);pop=idx(l['populations']);carry={};last_herds={};feeds=collections.defaultdict(list);yrQuota={};tot=collections.defaultdict(lambda:[0,0]);pride_stats=[];checks=[]
    for t,(p,o,diag) in enumerate(zip(l['periods'],orig['periods'],l['model_diagnostics']['terrestrial_prey'])):
        dem=idx(p['demands']);st=idx(p['stocks']);unchanged={x['id']:x for x in o['demands'] if not affdem(x)}
        assert all(dem[k]==v for k,v in unchanged.items())
        assert all(st[x['id']]==x for x in o['stocks'] if x['id'] not in affected_ids)
        for kind in ('transfers','conversions','allocations'):
            actual=idx(p[kind])
            for v in o[kind]:
                keep=v['demand_id'] in unchanged if kind=='allocations' else v['from'] not in affected_ids and v['to'] not in affected_ids
                if keep:assert actual[v['id']]==v
        net={};delivered=collections.Counter()
        for x in st.values():
            if t:close(x['opening'],carry[x['id']])
            net[x['id']]=x['opening']+x['production']-sum(z['amount'] for z in x['losses'])
        for x in p['transfers']:net[x['from']]-=x['amount'];net[x['to']]+=x['amount']
        for x in p['conversions']:
            close(x['output'],x['input']*x['yield']);net[x['from']]-=x['input'];net[x['to']]+=x['output']
            if x['to'] in affected_ids:assert ac[x['from']]['population_id'] in support_ids and ac[x['from']]['resource_id'] in live
        for x in p['allocations']:net[x['account_id']]-=x['amount'];delivered[x['demand_id']]+=x['amount']
        for k,v in net.items():close(v,st[k]['closing']);assert st[k]['closing']>=0
        carry={k:x['closing'] for k,x in st.items()}
        for k,d in dem.items():
            close(d['satisfied'],delivered[k])
            if d['required'] is not None:close(d['required'],d['satisfied']+d['unmet'])
        q=t%4;days=92 if q==3 else 91;hs={x['h']:x for x in diag['habitats']}
        for h,x in hs.items():
            pol=pols[c['policy']] if wemic(h) else pols['reference'];gross=x['area']*(c['forage'] if wemic(h) else 40000)*[.1,.35,.35,.2][q];close(gross,x['forage_gross']);close(x['forage_accessible'],gross*[.55,.85,.85,.65][q])
            protected=294*480 if h.endswith('tribe0') else 0;close(x['protected_kg'],protected)
            pre=protected;raw=0;competitor=0;strict_caps=[];next_feed=[]
            for g in x['herds']:
                pid=g['id']; aa=next(z for z in ac.values() if z['population_id']==pid and z['resource_id'] in live);z=st[aa['id']]
                ma,my=(400,140) if aa['resource_id']==live[0] else (80,30)
                opening=last_herds.get(pid,(pop[pid]['quantity']*(1-pol['youngFraction']),pop[pid]['quantity']*pol['youngFraction']))
                close(z['opening'],opening[0]*ma+opening[1]*my);targetA=pop[pid]['quantity']*(1-pol['youngFraction']);targetY=pop[pid]['quantity']*pol['youngFraction']
                close(g['targetA'],targetA);close(g['targetY'],targetY)
                if t==4:
                    ev=next(e for e in x['renewableEvents'] if e['id']==pid);fa=min(feeds[pid]);a0,y0=opening;preA=a0*pol['adultSurvival']+y0*pol['youngMaturationSurvival'];preY=a0*pol['femaleFraction']*pol['recruitsPerFemale']*fa
                    partial=max(0,preA-targetA)*ma+max(0,preY-targetY)*my
                    strict=partial if preA>=targetA-1e-7 and preY>=targetY-1e-7 else 0
                    close(ev['strict_quota'],strict);close(ev['partial_diagnostic'],partial);yrQuota[pid]=strict
                    close(z['production'],y0*pol['youngMaturationSurvival']*(ma-my)+preY*my)
                    close(ev['natural'],a0*(1-pol['adultSurvival'])*ma+y0*(1-pol['youngMaturationSurvival'])*my)
                    feeds[pid]=[]
                else:preA,preY=opening;assert not x['renewableEvents'];assert z['production']==0
                pre+=preA*ma+preY*my
                feed=next(v for v in p['demands'] if v['population_id']==pid and v['resource_id']==forage)
                close(feed['required'],(preA*ma+preY*my)*.02*days);close(g['feed'],feed['satisfied']/feed['required']);feeds[pid].append(g['feed']);next_feed.append(g['feed'])
                close(z['closing'],g['a']*ma+g['y']*my);last_herds[pid]=(g['a'],g['y'])
                harvest=sum(v['input'] for v in p['conversions'] if v['from']==aa['id']);other=sum(v['amount'] for v in z['losses'] if v['reason'].startswith('protected other'))
                if harvest+other>1e-6:assert g['a']>=targetA-1e-6 and g['y']>=targetY-1e-6
                strict_before=max(0,preA-targetA)*ma+max(0,preY-targetY)*my if preA>=targetA-1e-7 and preY>=targetY-1e-7 else 0
                strict_caps.append(min(strict_before,yrQuota.get(pid,0)*[.2,.3,.3,.2][q]*pol['wemicShare']))
                assert harvest+other<=strict_before+1e-5;raw+=harvest;competitor+=other
            close(pre,x['preharvest_kg']);assert x['cap_ok']==(pre<=x['area']*x['cap']+1e-5)
            if not x['cap_ok']:assert raw==competitor==0
            close(x['eligible_raw_harvest'],raw);close(x['competitor_raw'],competitor);close(x['min_feed'],min(next_feed))
            if wemic(h):
                ps=[v for v in diag['prides'] if v['tribe']==int(h.split('tribe')[-1])];assert len(ps)==30 and len({v['id'] for v in ps})==30
                for v in ps:
                    rate=min(1,c['access'][q]*(.8+.4*v['tribe']/7)*(.75+.25*v['slot']/29))
                    cap=sum(strict_caps)*pol['edibleFraction']/30*rate*x['min_feed'] if x['cap_ok'] else 0
                    required=(40+12*c['cub'])*c['ration']*days;close(v['capacity'],cap);close(v['required'],required)
                    d=next(d for d in p['demands'] if d['population_id']==v['id'] and d['resource_id']==wild)
                    close(d['required'],required);close(d['satisfied'],min(cap,required));close(v['delivered'],d['satisfied'])
                    if t>=4:pride_stats.append(v)
        for x in diag['ship']:
            assert x['dispatched']<=x['historical_dispatch']+1e-7 and x['dispatched']<=120*x['booked_days']+1e-7;close(x['delivered'],x['dispatched']*.95)
        if t>=4:
            for d in p['demands']:
                if affdem(d):
                    k=d['habitat_id']+'|'+d['resource_id'];tot[k][0]+=d['required'];tot[k][1]+=d['satisfied']
    for x in s['terrestrial']['target_cycle_closure']:
        hs=[g for g in diag['habitats'] if g['h']==x['h']][0]['herds'];exA=exY=exB=gapA=gapY=0
        for h in hs:
            ma,my=(400,140) if 'buffalo' in h['id'] else (80,30)
            exA+=max(0,h['a']-h['targetA']);exY+=max(0,h['y']-h['targetY']);exB+=max(0,h['a']-h['targetA'])*ma+max(0,h['y']-h['targetY'])*my
            gapA+=max(0,h['targetA']-h['a']);gapY+=max(0,h['targetY']-h['y'])
        for key,value in [('excess_adults',exA),('excess_young',exY),('excess_live_kg',exB),('stage_deficit_adults',gapA),('stage_deficit_young',gapY)]:close(x[key],value)
    for x in s['terrestrial']['next_pulse']:
        hd=next(g for g in diag['habitats'] if g['h']==x['h']);pol=pols[c['policy']] if wemic(x['h']) else pols['reference'];peak=hd['protected_kg'];replacement=True
        for h in hd['herds']:
            ma,my=(400,140) if 'buffalo' in h['id'] else (80,30)
            na=h['a']*pol['adultSurvival']+h['y']*pol['youngMaturationSurvival'];ny=h['a']*pol['femaleFraction']*pol['recruitsPerFemale']*min(feeds[h['id']])
            peak+=na*ma+ny*my;replacement&=na>=h['targetA']-1e-7 and ny>=h['targetY']-1e-7
        close(x['peak_kg_km2'],peak/hd['area']);assert x['stage_replacement']==replacement
    for k,v in s['terrestrial']['aggregate'].items():close(v['required'],tot[k][0]);close(v['satisfied'],tot[k][1])
    assert len(pride_stats)==960
    close(s['terrestrial']['wemic_required_kg'],sum(x['required'] for x in pride_stats));close(s['terrestrial']['wemic_delivered_kg'],sum(x['delivered'] for x in pride_stats));close(s['terrestrial']['weakest_pride_quarter']['fraction'],min(x['fraction'] for x in pride_stats))
    print('PASS independent',s['id'],'pride quotas, stage/partial renewal, mass, eligibility, cap, booked freight, unchanged agriculture')
g=read(R/'v120g_global_resource.json');p=read(R/'v120f_global_resource.json');oldg=read(p['ledger']['path']);newg=read(g['ledger']['path'])
assert g['census']==p['census'] and g['owner']==p['owner'] and g['area_reference']==p['area_reference']
for k in ('V119y','V119z','V120e'):assert g['selected'][k]==p['selected'][k]
assert oldg['ownership']==newg['ownership']
oa=idx(oldg['accounts']);na=idx(newg['accounts'])
for k,v in oa.items():
    if v['owner']!='V120a' or not affected(v):assert na[k]==v
for a,b in zip(oldg['periods'],newg['periods']):
    for kind in ('demands','allocations','transfers','conversions'):
        oo=idx(a[kind]);nn=idx(b[kind]);old_dem=idx(a['demands'])
        for k,v in oo.items():
            if not k.startswith('V120a:'):assert nn[k]==v;continue
            keep=not affdem(v) if kind=='demands' else not affdem(old_dem[v['demand_id']]) if kind=='allocations' else v['from'] not in affected_ids and v['to'] not in affected_ids
            if keep:assert nn[k]==v
    for v in a['stocks']:
        if oa[v['id']]['owner']!='V120a' or not affected(oa[v['id']]):assert idx(b['stocks'])[v['id']]==v
print('PASS V120g isolation: exact V120f land/ownership, agriculture, water, freight, V120e owner, marine, forest and unrelated audit flows; ecological feasibility FAILED.')
