"""R18 incremental local food witnesses. Parent geometry and all prior credits remain immutable."""
import collections as C
import csv,gzip,hashlib,heapq,json,math
from pathlib import Path
from physical_supply_v120x import candidate,materials,STAGE
from compile_agriculture_candidate_v120l import DAYS

R=Path('research/reconciliation')
def read(n):
    p=R/n
    return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def sha(n):return hashlib.sha256((R/n).read_bytes()).hexdigest()
def pack(x):return gzip.compress(json.dumps(x,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0)
def qindex(x):return int(x[-1])-1
def close(a,b):return math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-4)
PARENT='v120y_physical_detail.json.gz'; GEO='v120y_physical_geometry.json.gz'
RESOURCE='v120t_resource_closure_ledger.json.gz'
A=read(PARENT);G=read(GEO);B=read(RESOURCE)
T={t['tile_id']:t for t in G['tiles']};P={p['id']:p for p in G['placements']}
rad=G['radius_km']
def path(a,b):
    la,lb=(math.asin(2*u[1]-1) for u in (a,b))
    return rad*(abs(la-lb)+2*math.pi*abs(a[0]-b[0])*max(math.cos(la),math.cos(lb),1e-6))
def centre(t):
    a,b,c,d=T[t]['box'];return [(a+c)/2,(b+d)/2]
edges=C.defaultdict(list)
for e in G['edges']:
    if e['interface']=='land' and T[e['a']]['medium']==T[e['b']]['medium']=='land':
        edges[e['a']].append((e['b'],e['mid_a'],e['mid_b']))
        edges[e['b']].append((e['a'],e['mid_b'],e['mid_a']))
def route(s,target,p):
    # Dijkstra over connected land, using conservative contact/centre distances.
    best={s:(0,[s])};todo=[(0,s)]
    while todo:
        d,u=heapq.heappop(todo)
        if d!=best[u][0]:continue
        if u==target:break
        for v,a,b in edges[u]:
            dd=d+path(centre(u),a)+path(b,centre(v))
            if dd<best.get(v,(math.inf,[]))[0]:
                best[v]=(dd,best[u][1]+[v]);heapq.heappush(todo,(dd,v))
    if target not in best:return None
    a,b,c,d=T[s]['box'];corners=[(x,y) for x in (a,c) for y in (b,d)]
    dist=best[target][0]+max(path(centre(s),k) for k in corners)+path(centre(target),p)
    for v,m,n in edges[s]:
        if v==target:dist=min(dist,max(path(k,m) for k in corners)+path(n,p))
    if s==target:dist=max(path(k,p) for k in corners)
    return dict(source_tile=s,target_tile=target,point=p,nodes=best[target][1],oneway_km=dist)
# Explicit targeted compatibility decisions. Dry stored plant food and canned/
# salted/dried meat are conditional mass comparators, not nutritional proof.
# No fresh-only, mandatory live hunting, host, specialized or planar credit.
M='RES:managed_animal_edible'; F='RES:forage_dry'; CROP='RES:crop_dry'
AN='RES:animal_edible'; FI='RES:fish_edible'
profiles={x['stat_id']:x for x in csv.DictReader(open('data/full_profiles.csv'))}
rules={}
def rule(ids,resources,replacement,evidence,sub=False):
    for pr in ids.split():
        for res in resources:rules[pr,res]=(replacement,evidence,sub)
rule('S0226 S0224 S0131 S0287',[F],CROP,'Omnivore or food trade; dry crop comparator for generic forage proxy, nutritional adequacy and underground receipt held.',True)
rule('S0226 S0224 S0131 S0287',[AN],M,'Omnivore or food trade; preserved managed flesh comparator, receiving tunnel/market held.',True)
rule('S0177',[AN],M,'Firbolg trades and supplements diet with small quantities of meat (p136).')
rule('S0173',[FI],M,'Cyclopskin eats varied animal and plant food (p133); wet-food mass comparator, fish not mandated.')
rule('S0464 S0458',[AN],M,'Troll diet permits animal flesh/carrion; preserved managed meat comparator, actual acceptance held.')
rule('S0058',[AN],M,'Centaur omnivory; managed meat conditional supply (p41).')
rule('S0468',[F],F,'Unicorn eats tender grasses (p353); fresh grazing only, stored dry forage not credited.') # explicitly held below
rule('S0326',[F],CROP,'Muckdweller eats plant and animal food; dry plant proxy only, fresh meat not substituted.')
rule('S0225',[F],CROP,'Snyad table omnivory (p174); dry plant analogue, cave delivery held.',True)
rule('S0225',[AN],M,'Snyad table omnivory (p174); managed flesh analogue, cave delivery held.',True)
rule('S0022',[F],CROP,'Brown bear omnivory (p17); dry plant-food proxy, voluntary feeding and nutrition held.')
rule('S0178 S0181',[AN],M,'Fire/frost giants explicitly consume meat (pp137,140); preserve hunting/raiding behaviour separately.')
rule('S0438',[F],CROP,'Su-monster table omnivory (p333); dry plant analogue, actual wild access held.')
rule('S0246',[F],CROP,'Hook horror omnivory, dry plant comparator; actual cave intake held.',True)
rule('S0448',[F],CROP,'Tasloi eats nearly anything, prefers flesh (p340).')
rule('S0448',[AN],M,'Tasloi eats nearly anything, prefers flesh (p340).')
# Candidate-only, non-overlapping additional lanes in existing annex reserves.
scope_tiles={x['owner'].split('R16:annex:')[1]:x['tile_id'] for x in G['tiles'] if x['owner'].startswith('R16:annex:') and x['owner'] not in ('R16:annex:R4:owner','R16:annex:R4:farm','R16:annex:R11:city')}
caps={}
for s,t in scope_tiles.items():
    used=max((x['end_km2'] for x in G['land_uses'] if x['tile']==t),default=0)
    caps[s]=(T[t]['area']-used,used)
# Reconcile stable original demand ID across two periods, not inferred by name.
parents={(x['period'],x['prior']):x['conditional_numeric_delivered_kg'] for rows in A['ordinary_targets'].values() for x in rows}
bykey={}
for i,per in enumerate(B['periods']):
    for d in per['demands']:
        key=(i%4,d['id'].replace('Y0','Y#').replace('Y1','Y#').replace('Y2','Y#'),d['population_id'],d['resource_id'])
        bykey.setdefault(key,{})[i//4]=d
original={(p['id'],d['id']):d for p in B['periods'] for d in p['demands']}
targets=C.defaultdict(list);index=[];r_cache={};estimated=C.Counter()
def pair(r):
    d=original[r['period'],r['id']]
    key=(qindex(r['period']),d['id'].replace('Y0','Y#').replace('Y1','Y#').replace('Y2','Y#'),d['population_id'],d['resource_id'])
    z=bykey[key]
    if len(z)!=2 or not close(z[0]['unmet']-parents.get(('Y0Q'+r['period'][-1],z[0]['id']),0),r['remaining_kg']):return None
    return z
for r in sorted(A['ordinary_residual_index'],key=lambda r:(-(r['remaining_kg'] or 0),r['id'])):
    rr=dict(r,prior_R18_kg=r['remaining_kg'],R18_credit_kg=0.,R18_reason='source-specific intake or compatible local producer not established')
    index.append(rr)
    if not r['remaining_kg']:continue
    pr,res=r['profile'],r['resource'];p=P.get(r['population_id'])
    if pr in ('S0191','S0192'):rr['R18_reason']='planar/identity hold; no Prime credit';continue
    if (pr,res) in {('S0089',F),('S0047',F),('S0049',F),('S0330',F),('S0078',F),('S0015',F),('S0016',F),('S0017',F),('S0227',FI),('S0118',FI),('S0001',FI),('S0186',FI)}:
        rr['R18_reason']='inherited generic food proxy conflicts with or is not required by original diet; live prey/fresh/specialized substitute and energy/access held';continue
    if pr=='S0042':rr['R18_reason']='hunt/fish, dedicated local renewable prey needed';continue
    if pr=='S0468':rr['R18_reason']='fresh grazing and actual access not represented by stored hay';continue
    if (pr,res) not in rules:continue
    repl,evidence,sub=rules[pr,res]
    if not p or not p.get('tile') or T[p['tile']]['medium']!='land':rr['R18_reason']='no compatible land receiving point';continue
    z=pair(r)
    if not z:rr['R18_reason']='no exact periodic residual match';continue
    opts=[]
    for s,t in scope_tiles.items():
        cap,_=caps[s]
        if cap<=0 or T[t]['band'][-1]!=T[p['tile']]['band'][-1]:continue
        key=(t,p['tile'],tuple(p['point']))
        if key not in r_cache:r_cache[key]=route(t,p['tile'],p['point'])
        rt=r_cache[key]
        if not rt or rt['oneway_km']>500:continue
        # Approximate admission screen only; actual coupled LP sizes land.
        est=r['remaining_kg']*(.0065 if repl==M else .0018)
        if estimated[s]+est<=cap*.9:opts.append((rt['oneway_km'],s,rt,est))
    if not opts:rr['R18_reason']='no bounded same-hemisphere land delivery with spare exclusive reserve';continue
    _,s,rt,est=min(opts,key=lambda x:(x[0],x[1]));estimated[s]+=est
    underground=sub or p['layer']=='subsurface' or 'underground' in (p.get('anchor') or '')
    for year in (0,1):
        period=f'Y{year}Q{r["period"][-1]}'
        targets[s].append(dict(period=period,prior=z[year]['id'],population_id=r['population_id'],profile=pr,resource=res,replacement_resource=repl,unmet_kg=r['remaining_kg'],producer_kg=r['remaining_kg']/.9,prior_credit_kg=parents.get((period,z[year]['id']),0.),delivery_loss_fraction=.1,source_evidence=evidence,source_printed_page=profiles[pr]['printed_page'],source_diet_status=profiles[pr]['diet_status'],source_id='MM2E_1994',underground_terminal_hold=underground,route=rt))
    rr['R18_reason']='candidate route and LP pending'
# One bounded coupled solve per scope. Conservative freight includes round
# trip and loading; coalesce deliveries at common endpoint, add cave porter
# allowance (not a shaft or receiving certificate).
support=[];uses=[];routes=[];passed={}
def scope_inputs(rows,s):
    ex=[{} for _ in range(4)];cargo=C.defaultdict(float);porter=[0.]*4
    for x in rows:
        if not x['period'].startswith('Y1'):continue
        q=qindex(x['period']);k={M:'other_meat',F:'other_forage',CROP:'other_crop'}[x['replacement_resource']]
        ex[q][k]=ex[q].get(k,0)+x['producer_kg'];rt=x['route']
        cargo[q,rt['target_tile'],tuple(rt['point']),rt['oneway_km']]+=x['producer_kg']
        if x['underground_terminal_hold']:porter[q]+=math.ceil(x['producer_kg']/25)*.5
    freight=[0.]*4;local=[]
    for (q,t,p,d),kg in sorted(cargo.items()):
        trips=math.ceil(kg/180);days=trips*math.ceil((1+2*d/2.5)/8)
        freight[q]+=days;local.append(dict(scope='R18:'+s,quarter=q,target_tile=t,point=p,oneway_km=d,producer_kg=kg,trips=trips,worker_days=days))
    return ex,freight,porter,local
for s,rows in sorted(targets.items()):
    ex,freight,porter,local=scope_inputs(rows,s)
    cap,off=caps[s];factor=.8 if any(k in s for k in ('cold','mountain','desert')) else 1.
    scope='R18:'+s
    print('R18 solve',scope,round(sum(sum(x.values()) for x in ex)),round(sum(freight)),round(cap),flush=True)
    z=candidate(scope,ex,[a+b for a,b in zip(freight,porter)],freight,cap,factor)
    print('R18 result',scope,z.get('status'),z.get('exclusive_area_km2'),flush=True)
    if not z.get('area_pass') and z.get('exclusive_area_km2',0)>cap>0:
        # One bounded partial-delivery alternative; original demand remains
        # indexed. Recompute integer trips and full cohort food costs.
        failure=dict(status=z['status'],required_km2=z['exclusive_area_km2'],cap_km2=cap)
        ratio=.9*cap/z['exclusive_area_km2']
        rows=[dict(x,unmet_kg=x['unmet_kg']*ratio,producer_kg=x['producer_kg']*ratio) for x in rows]
        ex,freight,porter,local=scope_inputs(rows,s)
        z=candidate(scope,ex,[a+b for a,b in zip(freight,porter)],freight,cap,factor)
        z['failed_full_scope']=failure;z['partial_delivery_fraction']=ratio
        print('R18 partial',scope,z.get('status'),z.get('exclusive_area_km2'),ratio,flush=True)
    z.update(annex_tile=scope_tiles[s],porter_days=porter,freight_days=freight,physical_delivery_verified=False)
    support.append(z)
    if not z.get('area_pass'):continue
    t=scope_tiles[s];a,b,c,d=T[t]['box'];area=T[t]['area']
    for k,n in z['own_area_components'].items():
        if n<=0:continue
        uses.append(dict(id=scope+':'+k,owner=scope,tile=t,purpose=k,start_km2=off,end_km2=off+n,area_km2=n,box=[a+(c-a)*off/area,b,a+(c-a)*(off+n)/area,d]));off+=n
    assert off<=area+1e-5
    routes.extend(local);passed[scope]=rows
credits={(x['period'],x['prior']):x for rows in passed.values() for x in rows}
tot=C.Counter();hold=C.Counter()
for r in index:
    z=credits.get((r['period'],r['id']))
    if z:
        r['R18_credit_kg']=z['unmet_kg'];r['R18_reason']='conditional numerical producer and freight; final receipt/physiology held' if z['underground_terminal_hold'] else 'conditional numerical producer and conserved delivery comparator'
        tot[r['resource']]+=z['unmet_kg']
        if z['underground_terminal_hold']:hold[r['resource']]+=z['unmet_kg']
    elif r['R18_reason']=='candidate route and LP pending':r['R18_reason']='bounded producer LP or exclusive area failed'
    r['R18_remaining_kg']=None if r['remaining_kg'] is None else max(0,r['remaining_kg']-r['R18_credit_kg'])
# Freshwater: compare distributed equal-volume production exchange. All
# original productive columns remain booked. Any moved historical production
# and its original recipient access are a paired unresolved obligation.
fish=[]
for t in ('tile:0253','tile:0258'):
    tt=T[t];rows=[]
    for q in range(4):
        x=A['fish_access'][q];kg=sum(v for pid,v in x['conditional_replacement_by_recipient_kg'].items() if P[pid]['tile']==t)
        f=x['phase'];rate=f['accessible_kg']*.65/400
        rows.append(dict(quarter=q,kg=kg,edible_access_kg_per_km2=rate,minimum_km2=kg/rate))
    need=max(x['minimum_km2'] for x in rows)
    fish.append(dict(tile=t,area_minimum_km2=need,depth_m=tt['depth_m'],productive_depth_m=tt['productive_depth_m'],oxygenated_depth_m=tt['oxygenated_depth_m'],quarters=rows))
# Assign just the minimum productive area, retain balance at original
# extension; no displaced historical flows resolved or net production claimed.
area=sum(x['area_minimum_km2'] for x in fish)
for site in fish:
    t=T[site['tile']];a,b,c,d=t['box'];n=site['area_minimum_km2']
    # site-level exact horizontal footprint near recipient shoreline
    points=[P[pid]['point'] for x in A['fish_access'][:4] for pid,v in x['conditional_replacement_by_recipient_kg'].items() if v and P[pid]['tile']==site['tile']]
    mx=sum(p[0] for p in points)/len(points);my=sum(p[1] for p in points)/len(points)
    w=min(c-a,math.sqrt(n/26e6));h=n/26e6/w
    if h>d-b:h=d-b;w=n/26e6/h
    x=max(a,min(c-w,mx-w/2));y=max(b,min(d-h,my-h/2));box=[x,y,x+w,y+h]
    distance=max(path(pt,(u,v)) for pt in points for u in (x,x+w) for v in (y,y+h))
    site.update(box=box,max_collection_km=distance,productive_volume_m3=n*1e6*site['productive_depth_m'],oxygenated_volume_m3=n*1e6*site['oxygenated_depth_m'])
    for z in site['quarters']:
        q=z['quarter'];old=A['fish_access'][q]['phase'];scale=n/400
        open_=old['opening_kg']*scale;recruit=old['recruit_kg']*scale;natural=old['natural_mortality_kg']*scale;comp=old['competing_predator_kg']*scale
        harvest=z['kg']/.65;expiry=recruit-natural-comp-harvest
        # Explicit stage replacement and density-dependent surplus, no harvest credit for expiry.
        z.update(opening_kg=open_,recruit_kg=recruit,mortality_kg=natural,competing_kg=comp,harvest_live_kg=harvest,unharvested_surplus_loss_kg=expiry,closing_kg=open_+recruit-natural-comp-harvest-expiry,oxygenated_capacity_kg=old['oxygenated_capacity_kg']*scale,peak_kg=open_+recruit)
        assert expiry>=-1e-6 and z['peak_kg']<=z['oxygenated_capacity_kg']+1e-6
# Actual crew alternative, 300 kg payload, losses incurred, return crew
# labour counted; direct native capture not silently assumed.
for site in fish:
    d=site['max_collection_km']
    for z in site['quarters']:
        trips=math.ceil(z['kg']/.9/300);z['crew_days_with_loss']=2*trips*math.ceil((1+2*d/4)/8)
        z['additional_edible_loss_kg']=z['kg']/.9-z['kg']
fishout=dict(sites=fish,area_minimum_km2=area,exchange_available_km2=400,existing_extension_tile='tile:0255',exchange_area_pass=area<=400,displaced_historical_credits_held=True,net_access_credit_kg_y=0.,original_access_kg_y=sum(x['prior_local_gap_kg'] for x in A['fish_access'][4:]),original_crew_days_y=sum(r.get('crew_days',0) or 0 for r in A['freshwater_route_witnesses'] if r['period'].startswith('Y1')),local_crew_days_y=sum(q['crew_days_with_loss'] for s in fish for q in s['quarters']),remaining_ordinary_fish_kg_y=A['ordinary_conditional_remaining_kg_y'][FI]-tot[FI],note='Minimum area for no-loss native capture only; boat loss requires larger capacity and paid crews. Exchange would displace equal already committed productive volume and original recipient access; no incremental or access credit until both sides certified.')
# In-place intensification: debit the *unharvested renewable surplus* in
# previously reserved production, not a second standing stock or area.
# Unlike the equal-area exchange, this leaves original quotas untouched.
# Conditional catch/access ceiling, not a source fact or an adopted rate.
def intensify(access_ceiling):
    result=[]
    for t in ('tile:0253','tile:0258'):
        tt=T[t];rows=[]
        for q,x in enumerate(A['fish_access'][:4]):
            f=x['phase'];old=f['accessible_kg']/f['available_kg']
            per=f['available_kg']/400
            need=sum(kg for pid,kg in x['conditional_replacement_by_recipient_kg'].items() if P[pid]['tile']==t)
            rate=per*max(0,access_ceiling-old)*.65*.9
            rows.append(dict(quarter=q,kg=need,old_access=old,available_live_per_km2=per,extra_edible_delivered_per_km2=rate,area_required_km2=need/rate if rate>0 else None))
        if any(x['area_required_km2'] is None and x['kg']>0 for x in rows):
            result.append(dict(tile=t,area_pass=False,quarters=rows));continue
        n=max(x['area_required_km2'] or 0 for x in rows)
        fit=n<=tt['area']
        if not fit:result.append(dict(tile=t,area_pass=False,area_km2=n,quarters=rows));continue
        a,b,c,d=tt['box'];points=[P[pid]['point'] for x in A['fish_access'][:4] for pid,v in x['conditional_replacement_by_recipient_kg'].items() if v and P[pid]['tile']==t]
        mx=sum(p[0] for p in points)/len(points);my=sum(p[1] for p in points)/len(points)
        # Aspect ratio in equal-area coordinates roughly matches metric
        # longitude/latitude scale at this latitude. Exact area conserved.
        cos=math.sqrt(1-(2*my-1)**2);ratio=1/(math.pi*cos*cos)
        w=min(c-a,math.sqrt(n/26e6*ratio));h=n/26e6/w
        if h>d-b:h=d-b;w=n/26e6/h
        x=max(a,min(c-w,mx-w/2));y=max(b,min(d-h,my-h/2));box=[x,y,x+w,y+h]
        dist=max(path(pt,(u,v)) for pt in points for u in (x,x+w) for v in (y,y+h))
        for z in rows:
            q=z['quarter'];old=A['fish_access'][q]['phase'];scale=n/400
            opening=old['opening_kg']*scale;rec=old['recruit_kg']*scale
            mort=old['natural_mortality_kg']*scale;comp=old['competing_predator_kg']*scale
            previous=old['accessible_kg']*scale
            extra=z['kg']/.65/.9;expiry_before=rec-mort-comp-previous;expiry_after=expiry_before-extra
            assert expiry_after>=-1e-6
            assert previous+extra<=access_ceiling*(rec-mort-comp)+1e-6
            trips=math.ceil(z['kg']/.9/300)
            z.update(opening_live_kg=opening,recruit_live_kg=rec,mortality_live_kg=mort,competing_live_kg=comp,old_harvest_live_kg=previous,new_harvest_live_kg=extra,expiry_before_live_kg=expiry_before,expiry_after_live_kg=expiry_after,closing_live_kg=opening+rec-mort-comp-previous-extra-expiry_after,delivery_loss_edible_kg=z['kg']/.9-z['kg'],boat_crew_days=2*trips*math.ceil((1+2*dist/4)/8),oxygenated_capacity_kg=old['oxygenated_capacity_kg']*scale)
        result.append(dict(tile=t,area_pass=True,area_km2=n,box=box,area_credit_km2=0.,existing_water_owner=tt['owner'],max_collection_km=dist,quarters=rows,productive_volume_m3=n*1e6*tt['productive_depth_m'],oxygenated_volume_m3=n*1e6*tt['oxygenated_depth_m']))
    return dict(access_ceiling=access_ceiling,passes_production=all(s['area_pass'] for s in result),sites=result,crew_days_y=sum(z.get('boat_crew_days',0) for s in result for z in s['quarters']),conditional_target_kg_y=sum(z['kg'] for s in result for z in s['quarters']),physically_certified=False,credit_kg_y=0.,note='Replaces proposed extension harvest, not adds to it. Prior harvest and competing demand retained; incremental catch comes from reduced density surplus expiry in already booked water. Additional access effort, harvest gear, native intake, site-level food-web impacts and crew/community supply not verified.')
fishout['intensified_existing_fishery_alternatives']=[intensify(x) for x in (.85,.90,.95)]
# Native fishing workload for the largest access obligation; preserve entire
# old allocation in threshold, do not double count ordinary residual.
fishout['bullywug_native_capture']=[]
for q,x in enumerate(A['fish_access'][:4]):
    pid='ENCOUNTER/S0042:encounter';n=P[pid]['quantity'];old=x['recipients'].get(pid,0);gap=x['conditional_replacement_by_recipient_kg'].get(pid,0)
    fishout['bullywug_native_capture'].append(dict(quarter=q,individuals=n,prior_allocated_edible_kg=old,access_replacement_kg=gap,complete_existing_live_catch_kg_per_individual_day=old/.65/n/DAYS[q],incremental_live_catch_kg_per_individual_day=gap/.65/n/DAYS[q],source='MM2E printed p34, hunts and fishes; aggregate catch effort only; no individual labour or ordinary food credit.'))

# Independent additional local fish husbandry bound, not an adopted diet or
# physically placed pond. FAO extensive traditional pond comparator (100 kg live/ha-y).
bully=sum(r['remaining_kg'] or 0 for r in A['ordinary_residual_index'] if r['profile']=='S0042' and r['resource']==AN)
fishout['bullywug_pond_alternative']=dict(edible_demand_kg_y=bully,live_yield_kg_ha_y=100,edible_fraction=.65,delivery_fraction=.9,ideal_productive_pond_km2=bully/(100*100*.65*.9),source='FAO CAFCAC 2011, extensive fish husbandry comparator; https://www.fao.org/fishery/docs/DOCUMENT/sec/CAFCAC_2011/4e.pdf',held='No eligible uncredited adjacent pond footprint, water inputs, finite labour or source-compatible capture certificate; no stock or area credit.')

# Fund a separate conditional fish-service community for the 90% access
# alternative. Crew is not borrowed from existing farmers or recipients.
# 8 kg live/crew-day is a deliberately explicit productivity comparator,
# not a source-certified catch rate. Pay capture in addition to boat transit.
selected=fishout['intensified_existing_fishery_alternatives'][1]
# Local shore-side producer locations within unused *existing* reserve:
# west uses a bounded northern distributed mosaic, east uses previously
# unused city annex land only (no borrowing the city's held workers).
funded=[]
for label,site,t,shore,landing in [
    ('west',selected['sites'][0],'tile:0242','tile:0261',[.4909305681182522,.8531950565404124]),
    ('east',selected['sites'][1],'tile:0248','tile:0263',[.5546057831243653,.8572734266627815])]:
    tt=T[t];a,b,c,d=tt['box'];old=[u for u in G['land_uses'] if u['tile']==t]
    used=max([0.]+[u['end_km2'] for u in old]+[u['end_km2'] for u in uses if u['tile']==t])
    distributed=any(u.get('distributed') for u in old)
    reserve=next((u['parent_reserve_km2'] for u in old if u.get('distributed')),tt['area'])
    remaining=reserve-used
    # Localize to northern strip rather than arbitrarily occupy entire region.
    local=[a,max(b,d-.015),c,d] if distributed else [a,b,c,d]
    local_area=(local[2]-local[0])*(local[3]-local[1])*26e6
    cap=remaining*local_area/tt['area'] if distributed else remaining
    crossx=landing[0] if label=='west' else .5550152165387181
    contact1=[crossx,d];contact2=[crossx,T['tile:0252']['box'][3]]
    distance=max(path([x,y],contact1) for x in (local[0],local[2]) for y in (local[1],local[3]))+path(contact1,contact2)+path(contact2,landing)
    rt=dict(source_tile=t,target_tile=shore,point=landing,nodes=[t,'tile:0252',shore],oneway_km=distance,contacts=[contact1,contact2],source_box=local)
    fish_service=[];service=[0.]*4;cart=[0.]*4;boats=0;camp_person_days=0
    for z in site['quarters']:
        q=z['quarter'];catch=math.ceil(z['new_harvest_live_kg']/8)
        wet=catch+z['boat_crew_days'];transit=math.ceil(2*distance/20)
        crew=2*math.ceil(wet/90);onshore=crew*transit
        mass=crew*DAYS[q]*14
        trips=math.ceil(mass/180);haul=trips*math.ceil((1+2*distance/2.5)/8)
        service[q]+=wet+onshore+haul;cart[q]+=haul
        camp_person_days+=crew*DAYS[q];boats+=crew//2
        fish_service.append(dict(site=site['tile'],shore=shore,quarter=q,route=rt,capture_days=catch,boat_transit_crew_days=z['boat_crew_days'],deployment_crew=crew,land_transit_crew_days=onshore,camp_supply_kg=mass,camp_supply_cart_days=haul,site_deployment_pass=transit+45<=DAYS[q],actual_landing_camp_held=True))
    peak_camp=max((r['deployment_crew'] for r in fish_service),default=0)
    boatmat=materials(boats*300,boats*20,boats*30,boats*2,peak_camp*300)
    extra_area=boatmat['woodland_km2']+boatmat['ore_lot_km2']
    extra_days=(boatmat['annual_material_days']+boats*40/10+peak_camp*10/STAGE)/4
    service=[v+extra_days for v in service]
    ex=[dict(human_crop=boats*30/10/4+boats*30/10/4) for _ in range(4)]
    scope='R18:fish-service:'+label
    print('R18 solve',scope,round(sum(service)),round(cap),flush=True)
    z=candidate(scope,ex,service,cart,max(0,cap-extra_area),.8)
    print('R18 result',scope,z.get('status'),z.get('exclusive_area_km2'),flush=True)
    z.update(annex_tile=t,physical_delivery_verified=False,fish_service=fish_service,boat_materials=boatmat,opening_boats=boats,extra_boat_area_km2=extra_area,shore_camp_area_km2=peak_camp*30/1e6,shore_camp_site_held=True)
    support.append(z)
    if z.get('area_pass'):
        off=used
        for k,n in (z['own_area_components']|{'boat_material_woodland':boatmat['woodland_km2'],'boat_material_ore':boatmat['ore_lot_km2']}).items():
            if n<=0:continue
            row=dict(id=scope+':'+k,owner=scope,tile=t,purpose=k,start_km2=off,end_km2=off+n,area_km2=n)
            if distributed:row.update(distributed=True,local_box=local,parent_reserve_km2=reserve,fraction_of_local_cell=n/local_area)
            else:row['box']=[a+(c-a)*off/tt['area'],b,a+(c-a)*(off+n)/tt['area'],d]
            uses.append(row);off+=n
        assert off-used<=cap+1e-5
        passed[scope]=[]
    funded.append(dict(scope=scope,conditional_LP_pass=bool(z.get('area_pass')),seasonal_deployment_pass=all(r['site_deployment_pass'] for r in fish_service),capture_live_kg_per_crew_day=8,opening_boats=boats,annual_service_days=sum(service),annual_capture_days=sum(r['capture_days'] for r in fish_service),annual_camp_person_days=camp_person_days,crew_transport_and_harvest_material_area_km2=extra_area,shore_camp_area_km2=peak_camp*30/1e6,shore_camp_site_held=True,actual_catch_and_access_held=True))
fishout['funded_service_comparators']=funded
fishout['conditional_numeric_access_kg_y']=fishout['original_access_kg_y'] if all(x['conditional_LP_pass'] and x['seasonal_deployment_pass'] for x in funded) and selected['passes_production'] else 0.

out=dict(version='V120z',parent='V120y',active='V120h',baseline_changed=False,global_feasible=False,physical_accommodation=False,surface_km2=A['surface_km2'],radius_km=A['radius_km'],cosmological_axioms=A['cosmological_axioms'],authorized_primary_source_sha256='3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977',source_inputs={n:sha(n) for n in (PARENT,GEO,RESOURCE)},support=support,ordinary_targets=passed,ordinary_routes=routes,land_uses=uses,residual_index=index,ordinary_before_kg_y=A['ordinary_conditional_remaining_kg_y'],ordinary_conditional_closed_kg_y=dict(tot),ordinary_terminal_hold_kg_y=dict(hold),ordinary_conditional_remaining_kg_y={k:v-tot[k] for k,v in A['ordinary_conditional_remaining_kg_y'].items()},fish_access=fishout,inherited_holds='All V120y and active V120h obligations, historical failures and owner stipulations preserved. No specialized, planar, mandatory identity, or infrastructure credit.')
detail=pack(out);(R/'v120z_ordinary_detail.json.gz').write_bytes(detail)
manifest={k:v for k,v in out.items() if k not in ('support','ordinary_targets','ordinary_routes','land_uses','residual_index')}
manifest.update(detail_sha256=hashlib.sha256(detail).hexdigest(),new_support_residents=sum(z['cohort']['residents'] for z in support if z.get('area_pass')),new_exclusive_used_land_km2=sum(x['area_km2'] for x in uses),support_summary=[dict(scope=z['scope'],status=z['status'],residents=z.get('cohort',{}).get('residents'),area=z.get('exclusive_area_km2'),extra_boat_area_km2=(z.get('extra_boat_area_km2',0.) if z.get('area_pass') else 0.)) for z in support])
(R/'v120z_ordinary_candidate.json').write_text(json.dumps(manifest,indent=2,sort_keys=True)+'\n')
print('R18 totals:',manifest['ordinary_conditional_remaining_kg_y'],manifest['new_support_residents'],manifest['new_exclusive_used_land_km2'],flush=True)
