"""Independent local reconciliation, affected-flow isolation and V120e parity."""
import collections, gzip, hashlib, json, math, argparse
from pathlib import Path
R=Path('research/reconciliation')
def read(p):
    b=Path(p).read_bytes()
    return json.loads(gzip.decompress(b) if str(p).endswith('.gz') else b)
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def close(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-5),(a,b)
def idx(rows):
    d={x['id']:x for x in rows};assert len(d)==len(rows);return d
args=argparse.ArgumentParser();args.add_argument('--source-pdf');a=args.parse_args()
m=read(R/'v120f_free_agriculture.json');w=read(R/'v119w_mandatory_census.json')
if a.source_pdf:assert sha(a.source_pdf)==m['source_sha256']==w['source_sha256']
for f in m['inputs']:assert sha(f['path'])==f['sha256']
old=read(R/'v120a_agriculture.json');hist=old['scenarios'][0];orig=read(hist['ledger'])
base=idx([x for p in w['parts'] if p.get('pools') for x in read(p['path'])['pools']])
H='conditional:free_farm';farm='SUPPORT:'+H+':cattle_analogue';crop='RES:crop_dry';meat='RES:managed_animal_edible';labor='RES:ag_worker_day';water='RES:potable_water';forage='RES:forage_dry'
def wemic(h):return h.startswith('surface:face:wemic_range:')
def affected(a):return not wemic(a['habitat_id']) and (a['resource_id'] in (crop,meat) or a['habitat_id']==H and a['resource_id'] in (forage,labor,'RES:live:cattle_analogue'))
affected_ids={a['id'] for a in orig['accounts'] if affected(a)}
def affected_d(d):return not wemic(d['habitat_id']) and (d['resource_id'] in (crop,meat) or d['resource_id']==labor and not d['id'].endswith(':RES:animal_edible') or d['habitat_id']==H and d['resource_id']==forage)
parent=read(R/'v120e_global_resource.json');close(m['historical']['worker_day_gap'],parent['totals_assessment_year']['V120a|mandatory|RES:ag_worker_day']['unmet'])
close(m['historical']['dedicated_harvest_workers'],hist['targetCrop']/(750-120)*24/25);assert m['historical']['workers']==3535 and m['historical']['failures']==13
assert m['scope_alternatives']==old['scope_alternatives'] and m['all_m2_alternatives']==old['all_alternatives']
for s in m['scenarios']:
    assert sha(s['ledger'])==s['sha256']
    l=read(s['ledger']);assert not s['conditional_pass'] and not s['validation']['all_finite_demands_met']
    assert idx([p for p in l['populations'] if p['id']!=farm])==idx([p for p in orig['populations'] if p['id']!=farm])
    assert l['habitats']==orig['habitats'];land=s['land'];close(land['pasture']+land['water'],hist['land']['pasture'])
    for k in ('crop','wild','wemic','face','human_ringfence'):close(land[k],hist['land'][k])
    assert len({x['pool'] for x in s['labourProviders']})==len(s['labourProviders'])
    for p in s['labourProviders']:
        assert not p['pool'].startswith('OWNER/') and 0<=p['start']<p['start']+p['workers']<=base[p['pool']]['n']
        if p['role']=='freight':assert base[p['pool']]['profile']=='V6A018' and p['workers']<=base[p['pool']]['n']*.10
    ac=idx(l['accounts']);carry={};tot=collections.defaultdict(lambda:[0,0]);work=[0,0,0]
    for t,(p,o,diag) in enumerate(zip(l['periods'],orig['periods'],l['model_diagnostics']['free_agriculture'])):
        dem=idx(p['demands']);old_dem=idx(o['demands']);unchanged={k:v for k,v in old_dem.items() if not affected_d(v)}
        assert all(dem[k]==v for k,v in unchanged.items())
        st=idx(p['stocks']);assert all(st[x['id']]==x for x in o['stocks'] if x['id'] not in affected_ids)
        for k in ('transfers','conversions','allocations'):
            actual=idx(p[k])
            for v in o[k]:
                keep=v['demand_id'] in unchanged if k=='allocations' else v['from'] not in affected_ids and v['to'] not in affected_ids
                if keep:assert actual[v['id']]==v
        net={};delivered=collections.Counter()
        for x in st.values():
            if t:close(x['opening'],carry[x['id']])
            net[x['id']]=x['opening']+x['production']-sum(z['amount'] for z in x['losses'])
        for x in p['transfers']:net[x['from']]-=x['amount'];net[x['to']]+=x['amount']
        for x in p['conversions']:close(x['output'],x['input']*x['yield']);net[x['from']]-=x['input'];net[x['to']]+=x['output']
        for x in p['allocations']:net[x['account_id']]-=x['amount'];delivered[x['demand_id']]+=x['amount']
        for k,v in net.items():close(v,st[k]['closing']);assert st[k]['closing']>=0
        carry={k:x['closing'] for k,x in st.items()}
        for k,d in dem.items():
            close(d['satisfied'],delivered[k])
            if d['required'] is not None:close(d['required'],d['satisfied']+d['unmet'])
        q=t%4;expected=sum(x['workers']*x['days'][q] for x in s['labourProviders']);close(st['STOCK:free:labour']['production'],expected)
        close(diag['available'],expected)
        close(sum(x['used'] for x in diag['tasks'].values())+diag['retained_wild_haul_days']+diag['unused'],expected)
        nonhaul=sum(x['used'] for k,x in diag['tasks'].items() if not k.startswith('haul:'))
        assert nonhaul<=diag['general']+1e-6
        for h in {x['h'] for x in diag['shipping']}:
            rr=[x for x in diag['shipping'] if x['h']==h];assert sum(x['dispatched'] for x in rr)<=rr[0]['cap']+1e-6
            for x in rr:close(x['dispatched']*(1-x['loss']),x['delivered']);close(x['dispatched']/x['rate'],x['days'])
        # Check each population energy, not just aggregate, even for plant-forward.
        oe=collections.Counter();ne=collections.Counter();days=92 if q==3 else 91
        for x in o['demands']:
            if x['resource_id'] in (crop,meat) and not wemic(x['habitat_id']):oe[x['population_id']]+=x['required']*(14 if x['resource_id']==crop else 6)*days/91
        for x in p['demands']:
            if x['resource_id'] in (crop,meat) and not wemic(x['habitat_id']):ne[x['population_id']]+=x['required']*(14 if x['resource_id']==crop else 6)
        assert set(oe)==set(ne)
        for k,v in oe.items():close(v,ne[k])
        close(st[H+'/RES:live:cattle_analogue']['closing'],diag['herd']['adults']*300+diag['herd']['young']*100)
        if diag['herd']['rawHarvest']>0:assert diag['herd']['adults']>=diag['herd']['targetA']-1e-6 and diag['herd']['young']>=diag['herd']['targetY']-1e-6
        if t>=4:
            for k,x in diag['stat'].items():tot[k][0]+=x['required'];tot[k][1]+=x['satisfied']
            work[0]+=sum(x['required'] for x in diag['tasks'].values())+diag['retained_wild_haul_required']
            work[1]+=sum(x['used'] for x in diag['tasks'].values())+diag['retained_wild_haul_days'];work[2]+=expected
    for k,x in s['aggregate'].items():close(x['required'],tot[k][0]);close(x['satisfied'],tot[k][1])
    for k,v in zip(['required','used','available'],work):close(s['labour'][k],v)
    assert s['herd_replaced']==all(x['herd']['adults']>=x['herd']['targetA']-1e-7 and x['herd']['young']>=x['herd']['targetY']-1e-7 for x in l['model_diagnostics']['free_agriculture'][4:])
    print('PASS independent',s['id'],'stock/flow, worker and freight bounds, energy, herd, unchanged wild/wemic')
g=read(R/'v120f_global_resource.json');p=read(parent['ledger']['path']);n=read(g['ledger']['path']);assert g['census']==parent['census'] and g['owner']==parent['owner']
for k in ('V119y','V119z','V120e'):assert g['selected'][k]==parent['selected'][k]
for k in ('claims','workers'):
    assert [x for x in p['ownership'][k] if x['owner']!='V120a']==[x for x in n['ownership'][k] if x['owner']!='V120a']
assert [x for x in p['ownership']['claims'] if x['habitat_id']!=H]==[x for x in n['ownership']['claims'] if x['habitat_id']!=H]
pa=idx(p['accounts']);na=idx(n['accounts'])
for k,v in pa.items():
    if v['owner']!='V120a':assert na[k]==v
for a,b in zip(p['periods'],n['periods']):
    for kind in ('demands','allocations','conversions','transfers'):
        oldrows={x['id']:x for x in a[kind] if x['id'].startswith(('V119y:','V119z:','V120e:'))}
        assert oldrows=={x['id']:x for x in b[kind] if x['id'].startswith(('V119y:','V119z:','V120e:'))}
    assert [x for x in a['stocks'] if pa[x['id']]['owner']!='V120a']==[x for x in b['stocks'] if na[x['id']]['owner']!='V120a']
    removed_water=set(m['scenarios'][1]['water_population_ids'])|{farm}
    def unaffected_audit(x):return x.get('audit') and not(x['population_id'] in removed_water and x['resource_id']==water)
    assert [x for x in a['demands'] if unaffected_audit(x)]==[x for x in b['demands'] if unaffected_audit(x)]
print('PASS V120f independent isolation: owner, marine, forest, wemic, wild and unrelated audit/claims exact; ecological feasibility FAILED.')
