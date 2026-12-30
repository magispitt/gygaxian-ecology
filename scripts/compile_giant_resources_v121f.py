"""R24: restore nonoverlapping held mandatory rows; solve full scoped supply
capacities before spatial admission. No change to the active V120h ledger."""
import collections as C, copy, csv, gzip, hashlib, json, math, sys
from pathlib import Path
from scipy.optimize import linprog
from physical_supply_v120x import candidate
from compile_terrestrial_candidate_v120k import stages, phase
R=Path('research/reconciliation')
def read(n):
 p=R/n;return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def sha(n):return hashlib.sha256((R/n).read_bytes()).hexdigest()
def pack(x):return gzip.compress(json.dumps(x,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0)
def close(x,y):return math.isclose(x,y,abs_tol=1e-4,rel_tol=1e-8)
files=['v121e_physiology_detail.json.gz','v120t_resource_closure_ledger.json.gz','v120t_resource_closure_delta.json.gz','v120t_resource_closure_residual.json.gz','v120h_global_audit.json.gz','v120y_physical_geometry.json.gz','v120y_physical_detail.json.gz','v120z_ordinary_detail.json.gz','v121a_creature_detail.json.gz','v121b_prey_detail.json.gz','v121c_subterranean_detail.json.gz','v121d_capacity_detail.json.gz','v119w_mandatory_census.json']
E,T,L,V,A,G,Y,Z,B,C20,U,D,W=map(read,files)
M,F,K,I='RES:animal_edible','RES:forage_dry','RES:crop_dry','RES:fish_edible'
MJ={M:6.,F:7.,K:14.,I:5.}; DAYS=[91,91,91,92]
pops={p['id']:p for p in T['populations']}; ap={u:x for x in A['census_pools'] for u in x['population_ids']}; gp={p['id']:p for p in G['placements']}
cat={}
for name in ['full_profiles.csv','compact_profiles.csv']:
 for c in csv.DictReader(open('data/'+name)):cat[c.get('stat_id') or c['compact_id']]=c
trows={(p['id'],d['id']):d for p in T['periods'][4:8] for d in p['demands']}
vr={(v['period'],v['id']):v for v in V}
rows=[]
for r in E['rows_register']:
 z={k:r[k] for k in ('id','profile','name','population_id','tile','region','plane','period','resource','source_page')}
 z.update(parent_kg=r['remaining_kg'],restored_kg=0.,diet_delta_kg=0.,credit_kg=0.,remaining_kg=r['remaining_kg'],allocations=[],origin='V121e',bottleneck=r['bottleneck']);rows.append(z)
delta_text=json.dumps(L['demands'],separators=(',',':'));indexes={(r['period'],r['id']) for r in rows}; poolperiod={(r['period'],r['population_id']) for r in rows}; reconciled=[]
# Exact held scope IDs, no assumed offset from differently labelled managed supplies.
for period,rid,pid,res,kg,scope in E['unrepresented_historical_scope_demand']:
 v=vr[period,rid];d=trows[period,rid];p=pops[pid]
 assert close(v['unmet'],kg) and close(d['unmet'],kg) and (period,rid) not in indexes
 if scope=='H:reference_support_held':
  assert v['klass']=='historical_reference_support' and p['quantity'] is None and p['reference_only']
  reconciled.append(dict(id=rid,period=period,population_id=pid,resource=res,kg=kg,status='nonadditive_reference_only_no_selected_stock'));continue
 assert rid not in delta_text # no direct replacement of this exact historical obligation
 assert scope=='H:held' and v['klass']=='mandatory' and p.get('census_interval') and (period,pid) not in poolperiod
 c=cat[ap[pid]['profile']];loc=gp[pid]
 assert res in MJ
 rows.append(dict(id=rid,profile=ap[pid]['profile'],name=c.get('name') or c['creature_or_variant'],population_id=pid,tile=loc['tile'],region=p.get('region_id',loc['habitat_id']),plane=p.get('plane', 'Prime Material' if loc['tile'] and not loc.get('layer')=='planar' else 'held/unplaced'),period=period,resource=res,source_page=c['printed_page'],parent_kg=0.,restored_kg=kg,diet_delta_kg=0.,credit_kg=0.,remaining_kg=kg,allocations=[],origin='restored_V120t_H:held',bottleneck='mandatory residual previously outside ordinary index',provenance=d['provenance']))
 reconciled.append(dict(id=rid,period=period,population_id=pid,resource=res,kg=kg,status='restored_distinct_mandatory_pool_period'))
assert len(reconciled)==1355 and len(rows)==3833
# Roc (p303) explicitly carnivorous: retype forage/crop proxy at equal MJ.
# Keep original ID and quantity history, not an energy credit. Wyvern already carnivorous.
for r in rows:
 if r['profile']=='S0389' and r['resource'] in (F,K) and r['remaining_kg']>0:
  old=r['resource'];kg=r['remaining_kg'];r.update(original_resource=old,original_kg=kg,resource=M,remaining_kg=kg*MJ[old]/MJ[M],diet_delta_kg=kg*MJ[old]/MJ[M]-kg,diet_evidence='MM p303 carnivorous; energy-neutral edible meat proxy')
# Exclusive geometry initialized from all selected preceding spatial claims.
tiles={t['tile_id']:t for t in G['tiles']};used=C.defaultdict(list)
def area(b):return (b[2]-b[0])*(b[3]-b[1])*G['surface_km2']
def intersection(a,b):
 z=[max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3])]
 return z if z[2]>z[0]+1e-12 and z[3]>z[1]+1e-12 else None
def subtract(a,b):
 z=intersection(a,b)
 if not z:return [a]
 x,y,X,Y=a;u,v,U,V=z
 return [k for k in ([x,y,u,Y],[U,y,X,Y],[u,y,U,v],[u,V,U,Y]) if area(k)>1e-7]
def dist(p,r):
 a,b=[math.asin(2*x[1]-1) for x in (p,r)]
 return G['radius_km']*(abs(a-b)+2*math.pi*abs(p[0]-r[0])*max(math.cos(a),math.cos(b),1e-6))
def maxdist(b,p):return max(dist(p,[x,y]) for x in (b[0],b[2]) for y in (b[1],b[3]))
for x in G['land_uses']+Y['land_uses']+Z['land_uses']+B['domains']+C20['domains']+U['parcels']+Z['fish_access']['sites']:
 if x.get('box') and x.get('tile'):used[x['tile']].append(x['box'])
for x in D['domains']:used[x['tile']].extend(x['boxes'])
for x in D['managed_herds']+D['trades']+E['new_trade_modules']:
 for k in ('footprint','support_footprint'):
  for a in x.get(k,[]):used[a['tile']].append(a['box'])
adj=C.defaultdict(list)
for e in G['edges']:
 if e['interface']=='land':
  adj[e['a']].append((e['b'],e['mid_a'],e['mid_b']));adj[e['b']].append((e['a'],e['mid_b'],e['mid_a']))
def free(tid):
 f=[tiles[tid]['box']]
 for a in used[tid]:f=[z for b in f for z in subtract(b,a)]
 return f
# Same-tile and one directly connected edge, conservative rectilinear routes.
# Reject source-protected adjacency/terrain; candidate producers use explicitly
# defined upland/agricultural subparcels, not cleared forest/wetland by fiat.
def options(tid,point,lim,include=None,annex=False):
 out=[]
 # Reachable land graph, with actual edge positions and accumulated
 # conservative travel distance. Intermediate cells provide passage only.
 import heapq
 heap=[(0.,tid,point,[])];best={}
 while heap:
  off,t,p,path=heapq.heappop(heap)
  if off>=lim or t in best:continue
  best[t]=(off,p,path)
  for v,e,f in adj[t]:
   if tiles[v]['medium']=='land' and tiles[v]['band']==tiles[tid]['band'] and v not in best:
    heapq.heappush(heap,(off+dist(p,e),v,f,path+[t]))
 for t,(off,p,path) in best.items():
  z=tiles[t]
  if include is not None and t not in include:continue
  if z['owner']!='H:reserved' or z['medium']!='land':continue
  if t!=tid and include is None and z['face']!=tiles[tid]['face']:continue
  # Clip using conservative metric with actual latitude, then split larger
  # boxes to retain valid diamond-shaped local catchment, not just one square.
  def collect(b,depth=0):
   mx=off+maxdist(b,p)
   if mx<=lim+1e-7:
    out.append(dict(tile=t,box=b,anchor=p,offset=off,max_km=mx,path=path,annex=False));return
   near=[min(max(p[0],b[0]),b[2]),min(max(p[1],b[1]),b[3])]
   if off+dist(near,p)>=lim or depth>=12 or area(b)<.05:return
   x,y,X,Y=b
   if dist([x,y],[X,y])>=dist([x,y],[x,Y]):
    u=(x+X)/2;parts=([x,y,u,Y],[u,y,X,Y])
   else:
    v=(y+Y)/2;parts=([x,y,X,v],[x,v,X,Y])
   for k in parts:collect(k,depth+1)
  for b in free(t):collect(b)
 # Candidate coastal annex is an explicit new landform on UNASSIGNED
 # marine reserve, no prior marine output. A single contiguous rectangle
 # must touch the actual coast and a route to the recipient. No islands
 # spontaneously appearing in assigned shelf/water.
 if annex:
  for e in G['edges']:
   if e['interface']!='coast' or tid not in (e['a'],e['b']):continue
   t,p,entry=(e['b'],e['mid_b'],e['mid_a']) if e['a']==tid else (e['a'],e['mid_a'],e['mid_b'])
   z=tiles[t];off=dist(point,entry)
   if z['owner']!='R14:uncredited' or z['medium']!='marine_reserve' or z['band']!=tiles[tid]['band'] or off>=lim:continue
   la=math.asin(2*p[1]-1);da=(lim-off)/(2*G['radius_km'])
   dx=da/(2*math.pi*max(.1,math.cos(la-da),math.cos(la+da)))
   clip=[p[0]-dx,(math.sin(max(-math.pi/2,la-da))+1)/2,p[0]+dx,(math.sin(min(math.pi/2,la+da))+1)/2]
   b=intersection(z['box'],clip)
   if not b or off+maxdist(b,p)>lim+1e-7 or used[t]:continue
   # Reserve full rectangle if chosen; its landform physically touches coast.
   out.append(dict(tile=t,box=b,anchor=p,offset=off,max_km=off+maxdist(b,p),path=[tid],annex=True))
 return sorted(out,key=lambda x:(x['annex'],x['max_km'],x['tile'],x['box']))
def reserve(opts,need):
 if sum(area(x['box']) for x in opts)<need-1e-5:return None
 out=[]
 for x in opts:
  if need<=1e-6:break
  b=x['box'];take=min(need,area(b));a=b.copy();
  if not x.get('annex'):a[2]=a[0]+(a[2]-a[0])*take/area(b)
  out.append(dict(x,box=a,area_km2=area(a),productive_claim_km2=take,max_km=x['offset']+maxdist(a,x['anchor'])));need-=area(a)
 for x in out:used[x['tile']].append(x['box'])
 return out
def q(r):return int(r['period'][-1])-1
def needs(rr,res):return [sum(r['remaining_kg'] for r in rr if r['resource']==res and q(r)==j) for j in range(4)]
def allocate(m,rr,res,delivery):
 for j,kg in enumerate(delivery):
  sel=[r for r in rr if r['resource']==res and q(r)==j];total=sum(r['remaining_kg'] for r in sel)
  assert close(total,kg) or kg<=total
  for r in sel:
   k=kg*r['remaining_kg']/total if total else 0
   r['remaining_kg']=max(0.,r['remaining_kg']-k);r['credit_kg']+=k
   if k:r['allocations'].append(dict(id=m['id'],kg=k,interval=pops[r['population_id']]['census_interval']))
# Capacity design: physical economies use inherited R16 cyclic LP, funded
# resident workers, opening capital, renewable herd, seed and commodity stocks.
# Transport is a conservative distinct 180kg pack/cart payload, 20km/day return.
# Additional traction ration and operators charged; no free giant labor.
models=[]
def ag(id,rr,tid,point,res,limit,factor,allowed=None,extra=None,irrig=False):
 n=needs(rr,res);m=dict(id=id,profiles=sorted({r['profile'] for r in rr}),resource=res,required_kg_q=n,tile=tid,mode='managed_local_agriculture',route_limit_km=limit)
 if not sum(n):return
 opt=options(tid,point,limit,allowed,annex=tid in ('tile:0201','tile:0007'));avail=sum(area(x['box']) for x in opt);route=limit
 # 180 kg delivered, 10% spoilage, 2-person crew and draft animal at 8kg/day
 # (cart used round trip); explicit additional hay/water and labour included.
 gross=[k/.9 for k in n];days=[math.ceil(k/180)*max(1,math.ceil(2*route/20)) for k in gross]
 key={M:'other_meat',K:'other_crop',F:'other_forage'}[res]
 external=[dict(**{key:gross[i]},other_water=days[i]*40) for i in range(4)]
 for j,b in enumerate(external):b['other_forage']=b.get('other_forage',0)+days[j]*8
 track=limit*100/25/4+limit*10/4 # opening connector and annual maintenance, paid separately
 service=[2*d+track for d in days];support=None;ir=None
 # Irrigated crop: finite seasonal watershed, storage and gravity-channel maintenance.
 # Irrigate all rotational farmland and managed pasture conservatively, not only exports;
 # use reference 350mm net crop, 150mm net pasture, 60% conveyance.
 # Reiterate added workers/crops/water until conservative capacity fixed point.
 for it in range(10 if irrig else 1):
  support=candidate(id,external,service,days,1e7,factor)
  if not support.get('area_pass'):break
  if not irrig:break
  land=support['result']['land'];planted=sum(support['result']['crop_ha'].values());wet=planted*1e4*350/.60
  # separately reserved watershed; effective collectible 15mm/y AFTER
  # prior ecology and conveyance, conservative usable reservoir 1m depth.
  # Supply timing not demand timing; annual cyclic bank with 5%/q loss.
  draw=[wet*x for x in (.10,.35,.40,.15)];run=[.20,.35,.25,.20]
  # Solve catchment and reservoir jointly for exact quantities.
  le=[];be=[];eq=[];rhs=[]
  for j in range(4):
   z=[0.]*6;z[0]=-30e6*run[j];z[j+2]=1;z[2+(j-1)%4]-=.95;le.append(z);be.append(-draw[j])
   z=[0.]*6;z[j+2]=1;z[1]=-1;le.append(z);be.append(0.)
  sol=linprog([1.,1e-9,0,0,0,0],A_ub=le,b_ub=be,bounds=[(0,None)]*6,method='highs');assert sol.success
  a,storage,*bank=map(float,sol.x);reservoir=storage/5e9
  # Opening earthworks: 0.5m average excavation over reservoir area,
  # 1m3/adult day, 25-year staged construction; channel/embankment maintenance.
  peak_m3_s=max(draw[j]/1000/(DAYS[j]*86400) for j in range(4));channel_xsection=peak_m3_s/.5;channel_length_km=80.;channel_width_m=2*math.sqrt(channel_xsection)+2;channel_area=channel_length_km*channel_width_m/1000;earth=reservoir*1e6*.1+channel_length_km*1000*channel_xsection;maint=(earth/25+earth*.01)/4
  newservice=[2*d+track+maint+draw[j]/1e7 for j,d in enumerate(days)]
  ir=dict(annual_draw_l=wet,draw_l_q=draw,catchment_km2=a,reservoir_km2=reservoir,storage_l=storage,bank_close_l=bank,runoff_fraction_q=run,net_runoff_mm=30,evap_loss_q=.05,required_service_days_q=newservice,opening_earthwork_m3=earth,channel_area_km2=channel_area,channel_length_km=channel_length_km,channel_cross_section_m2=channel_xsection,peak_flow_m3_s=peak_m3_s,assumption='conditional seasonal harvested runoff after protected uses; 350mm net planted crop; rain-fed managed pasture on separate coastal/upland grassland (0.48 t/ha reference dry production); 5m usable reservoir depth; gravity distribution; separate from own domestic catchment; no existing basin supply credit')
  if all(x<=y+1e-4 for x,y in zip(newservice,service)):break
  service=[max(x,y*1.08) for x,y in zip(service,newservice)]
 m.update(support=support,available_km2=avail,route_days_q=days,route_gross_kg_q=gross,irrigation=ir)
 if not support.get('area_pass'):m.update(status='support_capacity_solver_failed');models.append(m);return
 req=support['exclusive_area_km2']+(ir['catchment_km2']+ir['reservoir_km2']+ir['channel_area_km2'] if ir else 0)
 m.update(required_area_km2=req,min_additional_area_km2=max(0,req-avail),required_residents=support['cohort']['residents'])
 funded=not ir or all(x<=y+1e-4 for x,y in zip(ir['required_service_days_q'],support['service_days']))
 footprint=reserve(opt,req) if funded else None
 # Polar agriculture and wetland/volcanic actual recipient access cannot
 # use generic field assumptions; place moderate upland producers only.
 if footprint:
  m.update(status='conditional_numeric_and_local_placement',footprint=footprint);allocate(m,rr,res,n)
 else:m.update(status='held_spatial_or_irrigation_capacity',footprint=[],binding='exclusive compatible catchment/field area or irrigation maintenance fixed point')
 models.append(m)
 print(id,m['status'],round(sum(n)/1000,1),round(req,1),round(avail,1),flush=True)
# Live annual cohort model. Spring pulse, finite carryover of excess through
# following winter; each cohort replaces stage targets exactly in the year.
# Maximum harvest includes 20% competing of each stage surplus. Native
# seasonal forage + bounded hay stock LP; water separate after ecological reserve.
def herd(id,rr,tid,point,kind,limit,territory=None):
 n=needs(rr,M); f=needs(rr,F);m=dict(id=id,profiles=sorted({r['profile'] for r in rr}),resource=M,required_kg_q=n,forage_kg_q=f,tile=tid,mode='live_prey_capacity',route_limit_km=limit)
 if not sum(n):return
 # Protected stock, age ladder, natural survival, annual recruitment per adult.
 if kind=='horse':stock,mass,surv,recr=[.36,.30,.26,1.],[80.,180.,250.,400.],[.85,.92,.95,.92],.42
 elif kind=='goat':stock,mass,surv,recr=[.55,1.],[50.,150.],[.75,.90],.8
 else:stock,mass,surv,recr=[.45,1.],[25.,100.],[.8,.90],.65
 pre,nat,prod=stages(stock,mass,surv,recr);delta=[a-b for a,b in zip(pre,stock)]
 assert min(delta)>0
 cap=[v*.8 for v in delta];other=[v*.2 for v in delta];per=sum(x*y for x,y in zip(cap,mass))*.65*.95
 adult=math.ceil(sum(n)/per);peak=sum(x*y for x,y in zip(pre,mass))*adult
 # native or managed productive meadow: rate is explicit conditional
 # usable dry matter after protected ecological use. Conservative 0.6t/ha
 # for maintained temperate meadow; 0.065t/ha cold natural; desert 0.035.
 band=tiles[tid]['band']
 if 'polar' in band.lower():rate,season,runoff=1500,[.02,.40,.56,.02],35
 elif 'cold' in band.lower():rate,season,runoff=6500,[.05,.39,.48,.08],75
 elif kind=='desert' or tid=='tile:0201':rate,season,runoff=3500,[.15,.35,.30,.20],30
 else:rate,season,runoff=60000,[.08,.37,.40,.15],100
 # All peak biomass charged in every quarter. Feed reserved also for spring
 # surplus competing animals, and hippogriff grazing where applicable.
 feed=[peak*.025*d+f[j] for j,d in enumerate(DAYS)];water=[peak*.05*d for d in DAYS]
 # A, graze4, cut4, hay close4; explicit winter opening stock and loss.
 ub=[];bu=[];eq=[];be=[]
 for j in range(4):
  z=[0.]*13;z[0]=-rate*season[j]*.65;z[1+j]=1;z[5+j]=1;ub.append(z);bu.append(0)
  z=[0.]*13;z[1+j]=1;ub.append(z);bu.append(feed[j])
  z=[0.]*13;z[9+j]=1;z[9+(j-1)%4]-=.95;z[5+j]-=.8;z[1+j]-=1;eq.append(z);be.append(-feed[j])
  z=[0.]*13;z[0]=-runoff*1e6*.10*season[j];ub.append(z);bu.append(-water[j])
  z=[0.]*13;z[0]=-rate*.30;z[9+j]=1;ub.append(z);bu.append(0)
 # 4500 kg/km2 peak live biomass maximum; preserve existing Wemic screen.
 sol=linprog([1.]+[0.]*12,A_ub=ub,b_ub=bu,A_eq=eq,b_eq=be,bounds=[(peak/4500,None)]+[(0,None)]*12,method='highs');assert sol.success
 a,*v=map(float,sol.x);g=v[:4];h=v[4:8];bank=v[8:]
 # Seasonal live reserve: all surplus is born in spring, q1 .. q0 harvest.
 # Stage-specific proportional harvest and end-of-year close; density removal
 # is recorded, does not supply other systems.
 total_live=sum(n)/(.65*.95);focal=[x*total_live/(sum(cap[i]*mass[i] for i in range(len(mass)))) for x in cap]
 sc=lambda z:[x*adult for x in z]
 st=phase(sc(stock),sc(pre),sc(stock),mass,prod*adult,nat*adult,sc(delta),[0.]*len(stock),sc(other),focal)
 surplus0=sum(x*y for x,y in zip(focal,mass));live=[k/(.65*.95) for k in n];opening=live[0];end=[]
 for j in range(4):
  opening+=surplus0 if j==1 else 0.;opening-=live[j];end.append(opening)
 assert min(end)>-1e-4 and close(end[-1],live[0])
 # Humans fund animal husbandry, hay labour, structures, feed/water for
 # live drives, transport, own food, water, housing and demographic renewal.
 travel=max(1,math.ceil(limit/10));days=[math.ceil(x/180)*max(1,math.ceil(2*limit/20)) for x in live]
 external=[dict(other_forage=live[j]*.025*travel,other_water=live[j]*.05*travel) for j in range(4)]
 service=[adult*sum(stock)*DAYS[j]/80+h[j]/60+live[j]/30+days[j]*2+limit*100/25/4+limit*10/4 for j in range(4)]
 support=candidate(id,external,service,days,1e7,.8)
 req=a+support.get('exclusive_area_km2',0);opt=options(tid,point,limit, {'tile:0481','tile:0482','tile:0483','tile:0484','tile:0485','tile:0486','tile:0249','tile:0251','tile:0252'} if kind=='goat' else None,annex=kind=='desert');avail=sum(area(x['box']) for x in opt)
 m.update(kind=kind,adult_stock=adult,stock_stage=sc(stock),mass_kg=mass,stage=st,peak_live_kg=peak,edible_per_adult_y=per,meat_live_kg_q=live,live_surplus_close_kg_q=end,live_surplus_open_kg=live[0],forage_yield_kg_km2_y=rate,season=season,water_runoff_mm=runoff,feed_kg_q=feed,water_l_q=water,grazed_kg_q=g,hay_cut_kg_q=h,hay_close_kg_q=bank,prey_area_km2=a,support=support,required_area_km2=req,available_km2=avail,territory_cap_km2=territory,min_additional_area_km2=max(0,req-avail),territory_gap_km2=max(0,a-territory) if territory is not None else None,route_days_q=days)
 # For wild hunters: a mere aggregate area cannot establish disjoint
 # accessible hunting groups. Do not credit if group placements unproven.
 # Stone: local live delivery is source-compatible, but orchard/fresh
 # vegetation is an independent lane. Desert: native seasonal pasture.
 hunter=kind in ('horse','hippo','owl','roc','wyvern')
 if not hunter and support.get('area_pass') and (territory is None or a<=territory):
  footprint=reserve(opt,req)
 else:footprint=None
 if footprint:m.update(status='conditional_numeric_and_local_placement',footprint=footprint);allocate(m,rr,M,n)
 else:m.update(status='held_capacity_or_hunting_geometry',footprint=[],binding='disjoint hunter territories/capture or additional local exclusive land/transport and climate')
 models.append(m)
 print(id,m['status'],round(sum(n)/1000,1),round(req,1),round(avail,1),flush=True)
# Scope: all identified conventional giants plus large flying meat eaters;
# owl bear retained from R23 but source hibernation not recalibrated here.
giants=set('S0173 S0174 S0175 S0176 S0177 S0178 S0180 S0181 S0182 S0184 S0186 S0187 V7A005 V7A006 S0340'.split())
fly=set('S0227 S0243 S0389 S0483'.split());scope=giants|fly|{'S0358'}
def subset(profiles):return [r for r in rows if r['profile'] in profiles and r['remaining_kg']>1e-8]
def point(rr):return gp[rr[0]['population_id']]['point']
# Each agricultural district sized for full demand; combined scopes share
# no producers, labour, land or stocks. Avoid wetlands for field placement.
for name,profiles,tid,lim,factor,allowed in [
 ('north',{'S0177','V7A005','V7A006'},'tile:0249',120,.8,None),
 ('cold',{'S0176','S0180','S0182','S0184'},'tile:0007',160,.6,{'tile:0007','tile:0008'}),
 ('southern-mountain',{'S0173','S0174'},'tile:0481',160,.8,{'tile:0481','tile:0482','tile:0483','tile:0484','tile:0485','tile:0486','tile:0249'}),
 ('fire-and-ogre',{'S0178','S0340'},'tile:0474',220,.8,{'tile:0249','tile:0251','tile:0252','tile:0481','tile:0484','tile:0486'}),
 ('wood',{'S0187'},'tile:0465',80,.8,None)]:
 rr=subset(profiles)
 if not rr:continue
 for res in (M,K,F):
  if res==F:continue # fresh forest plants not dried hay
  ag('R24:ag:'+name+':'+res.split(':')[1],rr,tid,point(rr),res,lim,factor,allowed)
# Desert oasis crop: solve irrigation rather than using terrestrial rainfall.
rr=subset({'S0175'});ag('R24:desert-oasis',rr,'tile:0201',point(rr),K,220,.8,{'tile:0201','tile:0202'},irrig=True)
for p,k,lim,territory in [('S0175','desert',350,None),('S0186','goat',240,None),('S0181','cold',120,None),('S0227','horse',32.18688,11*math.pi*32.18688**2),('S0243','hippo',32.,15*40*2.589988),('S0358','owl',15.,None),('S0389','roc',100.,None),('S0483','wyvern',80.,None)]:
 rr=subset({p})
 if rr:herd('R24:live:'+p,rr,rr[0]['tile'],point(rr),k,lim,territory)
# Fresh vegetation: intact roots/leaf forage, not hay, processed dry-equivalent
# demand converted to 25% dry matter; 15% transport loss. Harvest fresh
# lower-elevation sheltered plots, including winter root beds, under declared
# seasonal growth/standing-root axiom. No reserve reuse or crop credit.
def fresh(p,rate,season,lim,allowed):
 rr=subset({p});n=needs(rr,F)
 if not sum(n):return
 tid=rr[0]['tile'];pt=point(rr);gross=[k/.25/.85 for k in n]
 field=max(n[j]/.85/(rate*season[j]*.65) for j in range(4))
 # 100mm supplemental delivered water per planted km²; finite distinct
 # catchment in existing R16 economy. Gravity pipes/channels not assumed free.
 water=[field*100e6*s for s in season]
 days=[math.ceil(x/180)*max(1,math.ceil(2*lim/20)) for x in gross]
 service=[gross[j]/80+2*days[j]+water[j]/1000000+lim*100/25/4+lim*10/4 for j in range(4)]
 ex=[dict(other_forage=days[j]*8,other_water=days[j]*40+water[j]) for j in range(4)]
 z=candidate('R24:fresh:'+p,ex,service,days,1e7,.8)
 m=dict(id='R24:fresh:'+p,profiles=[p],resource=F,required_kg_q=n,mode='fresh_plant',tile=tid,route_limit_km=lim,field_km2=field,rate_kg_dry_km2_y=rate,seasons=season,gross_wet_kg_q=gross,route_days_q=days,irrigation_l_q=water,support=z,assumption='fresh intact roots and leaves, quarter-specific harvest, 25% dry fraction, 15% field/transport spoilage, 65% accessible crop/plant production, sheltered lower slopes with winter root beds; not dried hay')
 req=field+z.get('exclusive_area_km2',0);opt=options(tid,pt,lim,allowed);avail=sum(area(x['box']) for x in opt)
 m.update(required_area_km2=req,available_km2=avail,min_additional_area_km2=max(0,req-avail))
 footprint=reserve(opt,req) if z.get('area_pass') else None
 if footprint:m.update(status='conditional_numeric_and_local_placement',footprint=footprint);allocate(m,rr,F,n)
 else:m.update(status='held_fresh_plant_area_or_access',footprint=[],binding='additional compatible fresh growing plots and supported delivery required')
 models.append(m)
 print(m['id'],m['status'],round(sum(n)/1000,1),round(req,1),round(avail,1),flush=True)
fresh('S0186',120000,[.08,.37,.40,.15],200,{'tile:0481','tile:0482','tile:0483','tile:0484','tile:0485','tile:0486','tile:0249','tile:0251','tile:0252'})
# Voadkyn forest plant food is not substitute grain. Native woody browse
# model uses a small fraction of the existing forest, with all workers paid.
fresh('S0187',18000,[.12,.34,.36,.18],60,None)
# Hunting geometry alternatives: split the exact Option A group sizes,
# not the aggregate census into fictitious extra individuals. Use actual
# free rectangles and group-specific radius/territory and capture bounds.
# These are alternatives, not selected credits: protected breeding herds
# and capture access remain an explicit requirement rather than assuming
# flying hunters respect fences/harvest quotas.
enc={}
for i in range(1,5):
 for x in read('v119t_encounter_register_'+str(i)+'.json')['profiles']:enc[x['profile']]=x
def hunter_sites(m,pr):
 sizes=enc[pr]['scopes'][0]['sizes'];total=sum(sizes)
 rr=subset({pr});pid=rr[0]['population_id'];assert pops[pid]['quantity']==total
 # No relocation of an existing supplied prey lane; only these two have
 # zero prior full-pool supply per R23. Preserve historical point.
 assert all(x['prior_provision_MJ']==0 for x in E['calibration'] if x['profile']==pr)
 eligible=['tile:0481','tile:0249','tile:0251','tile:0252','tile:0484','tile:0486'] if pr=='S0227' else ['tile:0522','tile:0521']
 f={t:free(t) for t in eligible};sites=[];start=0
 for ix,n in sorted(enumerate(sizes),key=lambda x:-x[1]):
  wanted=m['prey_area_km2']*n/total;sup=m['support']['exclusive_area_km2']*n/total
  sourcecap=40*2.589988 if pr=='S0243' else None
  # Required hunting land and supporting settlement land kept distinct.
  # Attempt a compact actual box of the hunting land at a new lair centre.
  box=None
  for t in eligible:
   for b in sorted(f[t],key=area,reverse=True):
    if area(b)<wanted or (sourcecap and wanted>sourcecap+1e-7):continue
    x,y,X,Y=b;side=math.sqrt(wanted);la=math.asin(y+Y-1)
    du=side/(G['radius_km']*2*math.pi*max(.05,math.cos(la)));dv=wanted/G['surface_km2']/du
    if du>X-x or dv>Y-y:continue
    a=[x,y,x+du,y+dv];pt=[x+du/2,y+dv/2]
    if maxdist(a,pt)>m['route_limit_km']:continue
    box=(t,a,pt);f[t]=[z for c in f[t] for z in subtract(c,a)];break
   if box:break
  # Stage-specific mean capture count, no use of mandatory animals.
  counts=sum(m['stage']['focal'])*n/total;cap=min(DAYS)*n/4
  sites.append(dict(group_id=f'{pr}:encounter:{ix}',start=sum(sizes[:ix]),n=n,pool_id=pops[pid]['census_interval']['pool_id'],prey_area_km2=wanted,support_area_km2=sup,territory_cap_km2=sourcecap,annual_capture_count_equivalent=counts,max_captures_q=cap,peak_expected_captures_q=counts*max(m['required_kg_q'])/sum(m['required_kg_q']),site=dict(tile=box[0],box=box[1],point=box[2],max_km=maxdist(box[1],box[2])) if box else None))
 m['group_hunting_alternative']=dict(group_count=len(sizes),total_heads=total,sites=sites,placed_groups=sum(x['site'] is not None for x in sites),protected_stock_required_heads=sum(m['stock_stage']),covered_refuge_floor_m2=sum(m['stock_stage'])*8,opening_refuge_material_kg_floor=sum(m['stock_stage'])*8*30,assumption='one successful capture per pair per two days conditional; protect breeding stock physically; source radius/preferred territory tested; new lair locations provisional, no active relocation or credit; refuge/capture and full support footprints not certified')
for m in models:
 if m['id'] in ('R24:live:S0227','R24:live:S0243'):hunter_sites(m,m['profiles'][0])
# Quantify plant/crop remaining without equating fresh vegetation with hay.
holds=[]
for p,res,status,rate,season in [('S0186',F,'fresh root/leaf plots and direct winter access; cannot count hay',120000,[.08,.37,.40,.15]),('S0187',F,'fresh woodland plants; exclusive native harvest and competitors',18000,[.12,.34,.36,.18]),('S0181',K,'arctic cropland incompatible; separate subarctic producer and seasonal sea freight required',70000,[.1,.35,.35,.2])]:
 rr=subset({p});n=needs(rr,res)
 if sum(n):holds.append(dict(profile=p,resource=res,required_kg_q=n,conditional_ideal_area_km2=max(v/(rate*s*.65) for v,s in zip(n,season)),annual_kg_km2=rate,seasons=season,binding=status))
# Disjoint producer-component subparcels, including separately charged
# watershed, reservoir and channel right of way. Rectangular blocks are
# aggregate design catchments; actual canal profile/soil remain held.
def split_components(m):
 amounts=dict(m['support']['own_area_components'])
 if 'prey_area_km2' in m:amounts['live_prey_and_forage']=m['prey_area_km2']
 if 'field_km2' in m:amounts['fresh_plant_plots']=m['field_km2']
 if m.get('irrigation'):
  ir=m['irrigation'];amounts.update(irrigation_watershed=ir['catchment_km2'],irrigation_reservoir=ir['reservoir_km2'],irrigation_channel=ir['channel_area_km2'])
 assert close(sum(amounts.values()),m['required_area_km2'])
 blocks=[dict(x) for x in m['footprint']];out=[]
 for purpose,need in amounts.items():
  while need>1e-6:
   x=blocks.pop(0);b=x['box'];v=min(need,area(b));a=b.copy();a[2]=a[0]+(a[2]-a[0])*v/area(b)
   out.append(dict(purpose=purpose,tile=x['tile'],box=a,area_km2=area(a),annex=x.get('annex',False)));need-=v
   blocks[:0]=[dict(x,box=z) for z in subtract(b,a)]
 for x in blocks:out.append(dict(purpose='uncredited_annex_slack',tile=x['tile'],box=x['box'],area_km2=area(x['box']),annex=x.get('annex',False)))
 m['subparcels']=out
for m in models:
 if m['footprint']:split_components(m)
# No blanket credit for scoped demand still held; include exact residual IDs.
def sums(field,rr=rows):
 c=C.Counter()
 for r in rr:c[r['resource']]+=r[field]
 return dict(c)
def energy(key):
 return sum(r[key]*MJ[r.get('original_resource',r['resource'] if key in ('parent_kg','restored_kg') else r['resource'])] for r in rows) if key in ('parent_kg','restored_kg') else sum(r[key]*MJ[r['resource']] for r in rows)
before=energy('parent_kg');restored=energy('restored_kg');credit=energy('credit_kg');after=energy('remaining_kg')
assert close(before+restored-credit,after)
scoped=[r for r in rows if r['profile'] in scope]
rank={}
for pr in sorted(scope):
 rr=[r for r in scoped if r['profile']==pr]
 if rr:rank[pr]=dict(name=rr[0]['name'],required_kg=sums('parent_kg',rr),restored_kg=sums('restored_kg',rr),credit_kg=sums('credit_kg',rr),remaining_kg=sums('remaining_kg',rr),positive=sum(r['remaining_kg']>1e-7 for r in rr))
selected=[m for m in models if m['status']=='conditional_numeric_and_local_placement']
manifest=dict(version='V121f',parent='c17eb66e68315650c10496c028bfd4ad0af2f175',active=False,baseline_changed=False,global_feasible=False,physical_global_verified=False,source_sha256=E['source_sha256'],input_sha256={n:sha(n) for n in files},surface_km2=G['surface_km2'],radius_km=G['radius_km'],gravity_g=1,rows=len(rows),restored_rows=sum(x['status'].startswith('restored') for x in reconciled),reference_nonadditive_rows=sum(x['status'].startswith('nonadditive') for x in reconciled),parent_MJ=before,restored_MJ=restored,new_supply_MJ=credit,remaining_MJ=after,parent_kg=E['remaining_kg'],restored_kg=sums('restored_kg'),remaining_kg=sums('remaining_kg'),new_supply_kg=sums('credit_kg'),positive_after=sum(r['remaining_kg']>1e-7 for r in rows),scoped_profiles=rank,model_count=len(models),selected_count=len(selected),new_residents=sum(m['support']['cohort']['residents'] for m in selected),new_area_km2=sum(m['required_area_km2'] for m in selected),new_annex_land_km2=sum(x['area_km2'] for m in selected for x in m['footprint'] if x.get('annex')),new_existing_reserve_km2=sum(x['area_km2'] for m in selected for x in m['footprint'] if not x.get('annex')),gross_exclusive_footprint_km2=sum(x['area_km2'] for m in selected for x in m['footprint']),special_refs=E['special_refs'],physical_refs=E['physical_refs'],hold_refs=E['hold_refs'])
detail=dict(manifest,rows_register=rows,reconciliation=reconciled,models=models,remaining_scoped_capacity_holds=holds,scope_note='Selected resource/area claims separate conditional overlay. All unselected capacity solutions zero credit, no physical world expansion. Prior supply retained, specialized/unknown/physical hold indices remain in parent.')
data=pack(detail);manifest['detail_sha256']=hashlib.sha256(data).hexdigest()
for n,b in [('v121f_giant_detail.json.gz',data),('v121f_giant_candidate.json',(json.dumps(manifest,sort_keys=True,indent=2)+'\n').encode())]:
 if '--write' in sys.argv:(R/n).write_bytes(b)
 else:assert (R/n).read_bytes()==b,n
print(json.dumps({k:v for k,v in manifest.items() if k not in ('input_sha256','scoped_profiles')},indent=2))
