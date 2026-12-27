"""Independent R3 audit from historic inputs, candidate plans and GE ledger."""
import argparse,gzip,hashlib,json,math,subprocess
from pathlib import Path
R=Path(__file__).resolve().parents[1];D='research/reconciliation/'
def read(p):
    b=(R/p).read_bytes();return json.loads(gzip.decompress(b) if p.endswith('.gz') else b)
def sha(p):return hashlib.sha256((R/p).read_bytes()).hexdigest()
def near(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-5),(a,b)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def idx(a):return {r['id']:r for r in a}
def vec(a,b):
    assert len(a)==len(b)
    for x,y in zip(a,b):near(x,y)
p=read(D+'v120k_terrestrial_candidate.json');r=read(D+'v120k_terrestrial_candidate_replay.json')
for x in p['inputs']+[r['plan'],r['ledger']]:assert sha(x['path'])==x['sha256'],x['path']
f=p['forest'];w=p['wemic'];u=p['regional']['free_wild'];l=read(r['ledger']['path']);K=read(D+'v119k_species_forest.json')
V=read(D+'v120d_forest_trophic.json');G=read(D+'v120g_terrestrial_prey.json');P=read(D+'v119c_wemic_prey.json')
fl=read(V['scenarios'][-1]['ledger']);wl=read(next(s['ledger'] for s in G['scenarios'] if s['id']=='productive_cap_safe'))
FT=V['scenarios'][-1]['config']['trophic'];DAYS=[91,91,91,92];F='surface:face:gibberling_forest';U=u['habitat'];N=79420
pop=idx(l['populations']);old={**idx(fl['populations']),**idx(wl['populations'])}
must={k:v for k,v in pop.items() if not k.startswith('SUPPORT:')}
assert all(v['census_interval']==old[k]['census_interval'] and v['quantity']==old[k]['quantity'] and v['habitat_id']==old[k]['habitat_id'] for k,v in must.items())
assert len(f['groups'])==361 and sum(x['n'] for x in f['groups'])==N
intervals=sorted((x['interval']['start'],x['interval']['n']) for x in f['groups'])
end=0
for start,n in intervals:assert start==end;end+=n
assert end==N and sorted(x['n'] for x in f['groups'])==list(range(40,401))
assert sum(len(t['prides']) for t in w['tribes'])==240
for t in w['tribes']:
    for id in t['prides']:assert pop[id]['quantity']==52 and pop[id]['census_interval']==old[id]['census_interval']
assert len(set(id for t in w['tribes'] for id in t['prides']))==240
near(sum(x['area_km2'] for x in f['groups']),f['area_km2'])
near(f['area_km2'],V['reference_areas_km2']['gibberling_forest'])
near(w['area_km2'],G['territory']['area_km2'])
assert f['minimum_production_kg_km2']>30000 and not f['inherited_fixed_lanes_feasible']
assert u['conditional_area_km2']>u['reference_area_km2'] and u['fixed_area_productivity_needed_kg_km2']>u['forage']
near(u['conditional_area_km2']*u['density'],u['reference_density_area_km2']*3)
# Verify all annual and quarter-stage pulses independently from historical rates.
def pulse(t,m,s,birth):
    pre=[birth]+[0]*(len(t)-1);natural=growth=0
    for j,(n,a,surv) in enumerate(zip(t,m,s)):
        v=n*surv;k=min(j+1,len(t)-1);pre[k]+=v;natural+=(n-v)*a;growth+=v*(m[k]-a)
    return pre,natural,birth*m[0]+growth
def rows(c,pre,nat,prod,t,m,diff,split,comp,oth,focus,forage):
    past=t
    for q,z in enumerate(c['quarters']):
        vec(past,z['opening']);vec(pre if q==0 else past,z['pre']);near(z['production'],prod if q==0 else 0);near(z['natural'],nat if q==0 else 0)
        due=[v*split[q] for v in diff]
        vec(z['competition'],[v*comp for v in due]);vec(z['other'],[v*oth for v in due])
        for j,mass in enumerate(m):
            assert z['focal'][j]<=due[j]*focus+1e-9
            post=z['pre'][j]-z['competition'][j]-z['other'][j]-z['focal'][j]
            close=post-z['density_loss'][j];near(close,z['closing'][j]);near(close,z['pre'][j]-due[j])
            assert close>=z['target'][j]-1e-8
            near(z['density_loss_fraction'][j],z['density_loss'][j]/post if post else 0)
        near(z['dry_kg'],z['peak_kg']*DAYS[q]*forage[q]);past=z['closing']
    vec(past,t)
for i,(name,t,m,s,fert) in enumerate(K['inputs']['ungulates']):
    t=[v*1.25 for v in t];pre,nat,prod=pulse(t,m,s,t[-1]*.5*fert);diff=[v-n for v,n in zip(pre,t)]
    assert min(diff)>=0
    rows(f['cohorts'][i],pre,nat,prod,t,m,diff,[.3,.2,.2,.3],.7*(1-.35*1.5),.3,.7*.35*1.5,FT['ungulateDryRate'])
for i,(name,t,s,b,m) in enumerate(K['inputs']['rodents']):
    t=[v*.65 for v in t];b=[v*.65 for v in b];c=f['cohorts'][5+i]
    for q,z in enumerate(c['quarters']):
        pre=t[q]*s[q]+b[q];diff=pre-t[(q+1)%4]
        near(z['opening'][0],t[q]);near(z['pre'][0],pre);near(z['closing'][0],t[(q+1)%4])
        near(z['production'],b[q]*m);near(z['natural'],t[q]*(1-s[q])*m);near(z['competition'][0],diff*.68);near(z['other'][0],diff*.2)
        assert z['focal'][0]<=diff*.12+1e-8;near(z['density_loss'][0],diff*.12-z['focal'][0])
        near(z['dry_kg'],max(pre,t[q])*m*DAYS[q]*.3138)
pol={x['name']:x['policy'] for x in P['scenarios']}
for t in w['tribes']+[u]:
    density=w['density'] if t is not u else u['density'];a=pol['productive' if t is not u else 'reference']
    for i,(ma,my) in enumerate([(400,140),(80,30)]):
        tar=[density/2*a['youngFraction'],density/2*(1-a['youngFraction'])];pre,nat,prod=pulse(tar,[my,ma],[a['youngMaturationSurvival'],a['adultSurvival']],tar[-1]*a['femaleFraction']*a['recruitsPerFemale'])
        rows(t['cohorts'][i],pre,nat,prod,tar,[my,ma],[x-y for x,y in zip(pre,tar)],[.2,.3,.3,.2],1-a['wemicShare'],0,a['wemicShare'],[.02]*4)
# Finite age bank: prior carried mass must be available, expires at age 2.
for i,lane in enumerate(f['plant_lanes']):
    for q,z in enumerate(lane['phases']):
        vec(z['closing'],lane['phases'][(q+1)%4]['opening']);near(sum(z['use']),z['need'])
        need=sum(x['quarters'][q]['mast_kg' if i else 'browse_kg'] for x in f['cohorts']);near(z['need'],need)
        assert sum(z['opening'])<=lane['bank_fraction']*lane['gross']+1e-7
        assert z['use'][0]+(z['closing'][0] if lane['ages'] else 0)<=z['eligible']+1e-7
        for j,a in enumerate(z['opening']):assert z['use'][j+1]+(z['closing'][j+1] if j+1<lane['ages'] else 0)<=a*lane['survival']+1e-7
        near(sum(z['opening'])+z['gross']-z['inaccessible']-z['storage_loss']-z['expiry']-z['need'],sum(z['closing']))
# Each nightly parcel gets only its own renewal quota and capture count.
for q,food in enumerate(f['food']):
    for x in f['groups']:
        for cl in ['large','small']:
            assert food[cl+'_per_member_day']*x['n']<=food[cl+'_quota_edible_kg_km2']*x['cell_area_km2']*f['access']+1e-7
            assert food[cl+'_capture_count_per_member_day']<=f[cl+'_capture_cap']+1e-9
        near(x['area_km2'],x['cell_area_km2']*92)
# Independent GE-RESOURCE-1 conservation and allocation check.
accounts=idx(l['accounts']);assert len(set(a['stock_key'] for a in accounts.values()))==len(accounts)
assert all(a['population_id'] is None or a['population_id'].startswith('SUPPORT:') for a in accounts.values())
prev=None
for t,per in enumerate(l['periods']):
    q=t%4;ds=idx(per['demands']);rs=idx(per['stocks'])
    net={k:s['opening']+s['production']-sum(x['amount'] for x in s['losses']) for k,s in rs.items()}
    assert not per['transfers'];assert all(accounts[x['from']]['population_id'].startswith('SUPPORT:') for x in per['conversions'])
    for x in per['conversions']:net[x['from']]-=x['input'];net[x['to']]+=x['output'];near(x['output'],x['input']*x['yield'])
    filled={}
    for a in per['allocations']:net[a['account_id']]-=a['amount'];filled[a['demand_id']]=filled.get(a['demand_id'],0)+a['amount']
    for k,s in rs.items():
        near(net[k],s['closing'])
        if prev:near(prev[k]['closing'],s['opening'])
    prev=rs
    for k,d in ds.items():
        near(filled.get(k,0),d['satisfied'])
        if d['required'] is None:assert d['unmet'] is None and d['satisfied']==0
        else:near(d['required'],d['satisfied']+d['unmet'])
    for x in f['groups']:
        a=ds[per['id']+':'+x['id']+':animal'];near(a['satisfied'],x['n']*V['energyAudit']['inherited_proxy_daily_kg']*DAYS[q]);near(a['unmet'],0)
    for x in w['tribes']:
        for j,id in enumerate(x['prides']):
            a=ds[per['id']+':'+id+':wild'];near(a['satisfied'],46*7.5*DAYS[q]);near(a['unmet'],0)
            assert a['satisfied']<=x['food'][q]['capacity'][j]+1e-6
    for d in ds.values():
        if d['habitat_id']==U and d['resource_id'] in ['RES:animal_edible','RES:forage_dry'] and d['required'] is not None:near(d['unmet'],0)
    for h in p['regional']['bounds']:
        if h['habitat']==U:continue
        z=[d for d in ds.values() if d['habitat_id']==h['habitat']];near(sum(d['required'] for d in z),h['quarter_need_kg'][q]);assert all(d['satisfied']==0 for d in z)
    assert r['summaries'][t]['known_target_unmet']<1e-6
    assert len(set(r['summaries'][t]['visited_cell_indices']))==DAYS[q]
for a in accounts:
    s=[idx(t['stocks'])[a] for t in l['periods']];near(s[0]['opening'],s[3]['closing']);near(s[0]['opening'],s[7]['closing'])
assert not r['validation']['all_finite_demands_met'] and r['unresolved_diet_rows']==72
for x in (p,r):assert not x['resource_credit_authorized'] and not x['area_credit_authorized'] and not x['physical_accommodation_verified']
s=read('PROJECT_STATE.json');assert s['v120h_special_dependencies']['historical_failed_screens']=={'V119m':10,'V119x':7,'V119y':12,'V119z':10,'V120a':13,'V120c':4,'V120d':4,'V120e':4,'V120f':4,'V120g':4}
ap=argparse.ArgumentParser();ap.add_argument('--source-pdf');a=ap.parse_args()
if a.source_pdf:
    pdf=Path(a.source_pdf);assert hashlib.sha256(pdf.read_bytes()).hexdigest()==p['primary_source_sha256']
    def extract(n):return subprocess.check_output(['pdftotext','-f',str(n),'-l',str(n),'-layout',str(pdf),'-'],text=True).lower()
    assert 'burrow into' in extract(152) and 'carnivore' in extract(152)
    assert 'herd animals eat grass' in extract(246)
    assert 'prides' in extract(360) and 'hunting' in extract(360)
    print('PASS authorized MM2e SHA256 and printed pp149,243,357 extracted prose')
print('PASS independent R3 stage, age-bank, per-herd/pride access, two-cycle conservation/identity and active invariants')
