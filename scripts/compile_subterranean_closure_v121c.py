"""R21: bounded surface-fed cave food webs; separate conditional overlay only."""
import collections as C
import csv, gzip, hashlib, json, math, sys
from pathlib import Path
from scipy.optimize import linprog
from compile_terrestrial_candidate_v120k import stages, phase
R=Path('research/reconciliation')
def read(n):
 p=R/n
 return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def sha(n):return hashlib.sha256((R/n).read_bytes()).hexdigest()
def pack(x):return gzip.compress(json.dumps(x,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def close(a,b):return math.isclose(a,b,abs_tol=1e-5,rel_tol=1e-8)
PN='v121b_prey_detail.json.gz';AN='v121a_creature_detail.json.gz';GN='v120y_physical_geometry.json.gz';YN='v120y_physical_detail.json.gz';ZN='v120z_ordinary_detail.json.gz';BN='v120t_resource_closure_ledger.json.gz'
P,A,G,Y,Z,B=map(read,(PN,AN,GN,YN,ZN,BN))
O=read('v120e_owner_economy.json');D=read('v120p_demographic_conventions.json')
T={t['tile_id']:t for t in G['tiles']};PL={p['id']:p for p in G['placements']}
E=A['energy_MJ_per_kg'];MEAT='RES:animal_edible';FISH='RES:fish_edible';FOR='RES:forage_dry';CROP='RES:crop_dry';DAYS=[91,91,91,92]
cat={x['stat_id']:dict(name=x['name'],page=x['printed_page'],terrain=x['habitat_value'],diet=x['diet_value']) for x in csv.DictReader(open('data/full_profiles.csv'))}
for x in csv.DictReader(open('data/population_units.csv')):
 cat.setdefault(x['record_id'],dict(name=x['creature'],page=x['printed_page'],terrain='',diet=''))
# Text-only primary prose review; previously checked printed tables retained.
evidence={
 'S0279':{'pages':[215,216],'habitat':'required subterranean aquatic, land/water amphibious adults, aquatic fingerlings until ~1 yr','diet':'flesh preferred; cultivate kelp and fungi to supplement. No requirement that flesh always humanoid; slave and sacrifice obligations retained. Phosphorescent fungi mentioned, no light-energy rate.'},
 'S0385':{'pages':[298],'habitat':'required subterranean caves, mobile territorial bands','diet':'animal prey, aggressive; source also consumes fallen kin, not an eligible supply here'},
 'V7A012':{'pages':[300],'habitat':'required stone-burrowing subterranean rodent, small-dog size, territorial, poor swimmers','diet':'published carnivore table retained; no validated mass or trophic rate. Do not use fish pond habitat as terrestrial access.'},
 'S0330':{'pages':[264,265],'habitat':'remote damp underground; circles farm fungi eight hours daily, other time reserved','diet':'feeds on nutrients from cultivated fungi after decay, not photosynthesis or automatic carrion supply'},
 'V49A005':{'pages':[363,364],'habitat':'required subterranean, solitary adult and dispersing hatchlings','diet':'large burrowing carnivore; even standing body mass and rate unresolved. Do not solve by allocating tiny cave invertebrates'},
 'S0363':{'pages':[290],'habitat':'required caves, preferably near entrances with traffic','diet':'adults ambush prey; young feed on fungi for months; no verified stage-specific demand/membership allocation, so no universal fungal substitution'},
 'S0466':{'pages':[352],'habitat':'deep subterranean burrower; solitary, maternal nursery','diet':'carnivore including young purple worms and ankhegs; prefers humans, not mandatory unique prey. No mandatory prey harvest'},
 'S0043':{'pages':[35],'habitat':'required subterranean','diet':'carrion, living prey if scarce; annual breeding and substantial carrion nursery requirement. Correct dry forage proxy on equal MJ; no unidentified mortality credit'},
 'S0057':{'pages':[40],'habitat':'required caves with ledges and well-travelled paths; small territories','diet':'especially bats and flying prey; opportunistic carnivore. Correct forage proxy on equal MJ, no unverified prey route credit'},
 'S0040':{'pages':[32],'habitat':'wilderness or underground territory described; current site underground candidate','diet':'carnivore both printed table and prose; animals viable, no mandatory humanoid prey; crop proxy retyped on equal MJ'},
 'S0246':{'pages':[193],'habitat':'underground adapted, cave-dwelling','diet':'omnivore, prefers meat; cave fungi permissible, no prescribed percent'},
 'S0153':{'pages':[120,121],'habitat':'subterranean','diet':'fungal decomposers generally nonphotosynthetic, unusual shrieker growth/nutrients not established by generic proxy; held'},
 'S0143':{'pages':[112],'habitat':'subterranean caves/cities','diet':'inherited omnivore field, do not infer agriculture quantities or use existing producers twice'},
 'owner':{'pages':[179,251],'habitat':'grimlock underground society, illithid underground city and briny elder pool; allies not a route certificate','diet':'grimlock only raw humanoid flesh, prefers human; illithid eats brains, prefers thinking creatures but not universal compulsory humanoid diet. Literal tadpole renewal exception unchanged.'}
}
# Only correct strictly carnivorous underground rows actually reviewed, keep old rows byte-value unchanged as nested fields.
rows=[]; byid={}
for x in P['residual_index']:
 old=x['R20_remaining_kg'];r=x['R19_resource'];new=MEAT if x['profile'] in ('S0043','S0057','S0040') and x['placement_tile'] in ('tile:0240','tile:0249') and r in (FOR,CROP) else r
 need=old*E[r]/E[new]
 y=dict(x,R21_before_kg=old,R21_resource=new,R21_required_kg=need,R21_credit_kg=0.,R21_remaining_kg=need,R21_allocations=[])
 rows.append(y);byid[y['id']]=y
# Source habitat audit for existing residuals only, not a fresh catalogue sweep.
def classify(r):
 pr=r['profile']; p=PL.get(r['population_id'],{});cl=cat.get(pr,{}).get('terrain','').lower()
 if pr in ('V7A012','V49A005','S0279','S0385','S0330','S0363','S0466','S0043','S0057','S0246','S0153','S0143'):return 'explicit underground'
 if any(s in cl for s in ['subterr','cave','cavern','underground']):
  if any(s in cl for s in [' or ',' and ','/','wilderness','any land','ocean','forest','desert','mountain','swamp','non-arctic']):return 'optional or mixed underground context'
  return 'explicit underground'
 if p.get('layer')=='subsurface':return 'conditional underground placement, source not exclusive'
 return None
# Geometry: new producer parcels solely in unused H:reserved land, no area obtained from ocean slack.
def area(b):return G['surface_km2']*(b[2]-b[0])*(b[3]-b[1])
def overlap(a,b):return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))
def cut(a,b):
 x,y,X,Y=a;u,v,U,V=max(x,b[0]),max(y,b[1]),min(X,b[2]),min(Y,b[3])
 if U<=u or V<=v:return [a]
 return [z for z in ([x,y,u,Y],[U,y,X,Y],[u,y,U,v],[u,V,U,Y]) if area(z)>1e-7]
def center(b):return [(b[0]+b[2])/2,(b[1]+b[3])/2]
def dist(a,b):
 la,lb=[math.asin(2*x[1]-1) for x in (a,b)]
 return G['radius_km']*(abs(la-lb)+2*math.pi*abs(a[0]-b[0])*max(math.cos(la),math.cos(lb),1e-6))
def boxdist(b,p):return max(dist([x,y],p) for x in (b[0],b[2]) for y in (b[1],b[3]))
parcels=[]
def parcel(id,tile,a,near,restrict=None):
 t=T[tile];assert t['owner']=='H:reserved' and t['medium']=='land'
 assert not any(x['tile']==tile for x in G['land_uses']+Z['land_uses'])
 boxes=[restrict or t['box']]
 for h in [x['box'] for x in A['domains']+P['domains']+parcels if x['tile']==tile]:
  boxes=[z for b in boxes for z in cut(b,h)]
 free=[b for b in boxes if area(b)>=a-1e-7];assert free,(tile,a)
 b=list(min(free,key=lambda b:(dist(center(b),near),-area(b))))
 # Narrow both dimensions around the nearest point; enough area, no overlaps.
 factor=math.sqrt(a/area(b));w=(b[2]-b[0])*factor;h=(b[3]-b[1])*factor
 x=max(b[0],min(near[0]-w/2,b[2]-w));y=max(b[1],min(near[1]-h/2,b[3]-h))
 b=[x,y,x+w,y+h];assert close(area(b),a)
 result=dict(id='R21:'+id,tile=tile,box=b,area_km2=area(b),new_world_area_km2=0,physical_verified=False)
 parcels.append(result);return result
# The northern strip borders the R12 mountain parcel: no use of its crops, pasture or water.
t=T['tile:0251']['box'];t0=T['tile:0240']['box'];border=[(t0[0]+t0[2])/2,t[3]]
basin=parcel('north-karst-catchment','tile:0251',8000,border,[t0[0],t[1],t0[2],t[3]])
westpoint=PL['ENCOUNTER/S0385:encounter']['point']
dry=parcel('west-karst-catchment','tile:0249',4800,westpoint)
game=parcel('west-cave-mouth-game','tile:0249',5200,westpoint)
# Conditional cave networks, not excavated/verified geology. Retain original projection;
# north recipients same tile near boundary, avoid an assumed 100+km daily commute.
northnode=[center(basin['box'])[0],t0[1]+.0004]
networks={
 'north':dict(surface_catchment=basin['id'],receiver_tile='tile:0240',recipient_node=northnode,original_projection=PL['V119u/overlay/V106/kuo_toa_base_subsets/base']['point'],surface_inlet=center(basin['box']),passive_route_bound_km=boxdist(basin['box'],northnode)*1.4,passive_route_type='mostly upstream surface channels; only final 2km terminal proposed underground; surface watershed gradient held',internal_collection_km=2,receiving_sites=8,clause='conditional within original placement tile; connected gravity-fed karst streams join an underground lake, freshwater and separate dry galleries; no shared illithid city or R18 basin'),
 'west':dict(surface_catchment=dry['id'],receiver_tile='tile:0249',recipient_node=westpoint,original_projection=westpoint,surface_inlet=center(dry['box']),passive_route_bound_km=boxdist(dry['box'],westpoint)*1.4,passive_route_type='surface drainage to multiple sinks feeding 2km terminal galleries; gradient held',internal_collection_km=2,receiving_sites=12,clause='conditional cave-mouth districts with distinct dry refuges; water and organic matter via gravity, surface prey enter fringe; no underground source credit from R19')}
# Each routed food amount incurs dedicated harvest, handling and delivery effort;
# previous labour and rotation reservation retained. Existing identities only.
existing=C.Counter();old_move=C.Counter()
for h in A['domains']:
 for z in h['quarters']:
  q=z['quarter']
  for a in z['allocations']:existing[a['population_id'],q]+=a['days']
  for p,w in z.get('labour',{}).items():
   if any(a['population_id']==p and a['actual_kg']>0 for a in z['allocations']):old_move[p,q]+=w['rotation_days']
# R20 uses no target R21 pool. Validate rather than assume this if predecessor changes.
for r in rows:
 if r['R20_credit_kg']>1e-7:assert r['profile'] not in ('S0279','S0330','S0385','V7A012','S0246','S0040','S0043','S0057','S0143')
# Add all actual R19 allocation recipient work already included above, not a separate new workforce.
prior=C.Counter();prior18=C.Counter()
for q,period in enumerate(B['periods'][:4]):
 for d in period['demands']:
  if d['resource_id'] in E:
   prior[d['population_id'],q]+=d['satisfied']/(8*.65 if d['resource_id'] in (MEAT,FISH) else 5)
for r in rows:
 # R18 local support producer work is paid in its own ledger; no recipient labour credit
 # to mine/carry R18 allocation. Conservatively reserve recipient handling .05 day/kg.
 prior18[r['population_id'],int(r['period'][-1])-1]+=r['R18_credit_kg']*.05
# Repeating parent demand; a new credit cannot be booked on a non-repeatable obligation.
def norm(s):return s.replace('Y0','Y#').replace('Y1','Y#').replace('Y2','Y#')
repeat={}
for i,p in enumerate(B['periods']):
 for d in p['demands']:repeat.setdefault((i%4,norm(d['id']),d['population_id'],d['resource_id']),{})[i//4]=d['unmet']
def repeatable(r):
 p=repeat.get((int(r['period'][-1])-1,norm(r['id']),r['population_id'],r['resource']),{})
 return len(p)==2 and p[0] is not None and p[1] is not None and close(p[0],p[1])
selected={'S0279','S0330','S0385','V7A012','S0246','S0040','S0143'}
# Source diet/size limits avoid feeding huge predators on hypothetical small food.
# Direct fungal supplementation is capped at 20% of the inherited residual energy for kuo-toa/hook horrors.
def options(r):
 if r['R21_required_kg']<=1e-7 or r['profile'] not in selected or not repeatable(r):return []
 p=r['profile'];res=r['R21_resource'];tile=r['placement_tile']
 if p=='S0279' and tile=='tile:0240' and res==MEAT:return [('north-fungus',.2),('north-invert',.5),('north-fish',1)]
 if p=='S0330' and tile=='tile:0240' and res==FOR:return [('north-myc',1)]
 if p=='S0246' and tile=='tile:0249' and res==MEAT:return [('west-fungus',.2),('west-invert',.5),('west-game',1)]
 if p in ('S0385','V7A012','S0040','S0143') and tile=='tile:0249' and res==MEAT:return [('west-game',1),('west-invert',.20 if p in ('S0385','V7A012') else .3)]
 return []
# Seasonal biological stage schedules, independent renewable support only.
# Warm-stable detritivore cohorts recruit each quarter; fish cohorts reproduce ONCE/year,
# four equally sized staggered cohorts. Annual timing remains a conditional assumption.
def template(kind,q):
 if kind=='invert':
  o=[100.,200.];m=[.005,.02];s=[.7,.8];rec=200.;factor=1.;t=o.copy()
 elif kind=='fish':
  o=[100.,200.];m=[.05,.2];s=[.7,.85];rec=160.;factor=.25;t=o.copy()
 else:
  cyc=[[.5,2],[0,2],[1.6,1.8],[2,2],[.5,2]]
  o=cyc[q];t=cyc[q+1];m=[.5,2.];s=[.75,.9];rec=1.2*t[0];factor=1
 pre,nat,prod=stages(o,m,s,rec);sur=[a-b for a,b in zip(pre,t)];assert min(sur)>=-1e-8
 # For fish the nonspawning 3/4 stay at target; count each cohort once/year.
 return dict(opening=o,target=t,mass=m,pre=pre,sur=sur,natural=nat,production=prod,factor=factor,
  standing=dot(o,m),peak=dot(pre,m)*factor+dot(o,m)*(1-factor),surplus=dot(sur,m)*factor,prod=prod*factor,nat=nat*factor)
# A deterministic sanity fixture: harvest includes predator feed plus direct harvest,
# never the opening breeders. Includes negative attempt to take more than renewal.
f=template('invert',0);s=f['sur'];phase(f['opening'],f['pre'],f['target'],f['mass'],f['production'],f['natural'],s,[v*.5 for v in s],[0,0],[v*.3 for v in s])
try:phase(f['opening'],f['pre'],f['target'],f['mass'],f['production'],f['natural'],s,[v*.5 for v in s],[0,0],[v*.8 for v in s])
except AssertionError:pass
else:raise AssertionError('breeding stock overdraw accepted')
# Bounds and alternatives; litterfall 2 t/ha effective over patchy wooded catchment;
# 99% retained in reference, only half of exported fraction reaches suitable cave.
SCENARIOS={
 'lower':dict(export=.006,arrival=.4,runoff_mm=70,fungus_yield=.04,invert_yield=.06,catch_factor=.75,density_factor=.7,myc_eligible=.6,patrol_share=.5,kuo_fungus_share=.15),
 'reference':dict(export=.01,arrival=.5,runoff_mm=100,fungus_yield=.08,invert_yield=.10,catch_factor=1.,density_factor=1.,myc_eligible=.7,patrol_share=.65,kuo_fungus_share=.20),
 'favourable':dict(export=.02,arrival=.6,runoff_mm=150,fungus_yield=.092,invert_yield=.14,catch_factor=1.25,density_factor=1.3,myc_eligible=.8,patrol_share=.75,kuo_fungus_share=.35)}
LITTER_SEASON=[.10,.20,.25,.45];WATER_SEASON=[.16,.34,.32,.18]
# one resource budget per producer land parcel; no double-credited litter, water, or old surface game.
# LP variables: global cohort scale, per-quarter direct harvest and fungal substrate;
# each row's raw quantities bounded by demand and actual eligible worker pool.
def solve(sname):
 cfg=SCENARIOS[sname];var=[];bounds=[];obj=[];ineq=[];rhs=[]
 def v(k,ub=None,c=0):
  i=len(var);var.append(k);bounds.append((0,ub));obj.append(c);return i
 def le(d,b):
  ineq.append(d);rhs.append(b)
 def add(d,k,x):
  d[k]=d.get(k,0)+x
 cohort={}
 for lane,kind,pa in [('north-invert','invert',basin),('north-fish','fish',basin),('west-invert','invert',dry),('west-game','game',game)]:
  # separate fish and invertebrate densities capped by physical volume below; max
  # plausible cohorts chosen by food/space bounds, not imposed opening stocks.
  unit=template(kind,0)
  cap=(35*pa['area_km2']*cfg['density_factor']) if kind=='game' else None
  cohort[lane]=v(('scale',lane),cap,c=1e-8 if kind!='game' else 1e-7)
 # Resource output factors: inputs are live kg caught or dry substrate processed.
 # Convert actual edible dry/animal or fish output to kg of inherited proxy by net MJ.
 # Includes handling loss, incremental worker energy and route loss. No exchange solely by kg.
 chan={}
 for lane in ['north-fungus','north-myc','west-fungus','north-invert','north-fish','west-invert','west-game']:
  if 'fungus' in lane or lane=='north-myc':
   farm=(20 if lane=='north-myc' else 25)*cfg['catch_factor']
   # cultivate and handle, passive detritus input. 10% fungus dry output, 20% retention/competition,
   # 10% handling; 10 MJ/kg useful dry organic substrate comparator.
   yield_=cfg['fungus_yield'];avail=.8;edible=avail*.9;rate=farm;energy=10;kind='fungal';res='RES:R21:fungal_dry'
  else:
   yield_=.65 if lane in ('north-fish','west-game') else .70
   edible=.9;rate=(6 if lane in ('north-fish','west-game') else 3)*cfg['catch_factor'];energy=5 if lane=='north-fish' else (6 if lane=='west-game' else 4);kind='live';res=FISH if lane=='north-fish' else ('RES:R21:invertebrate_edible' if 'invert' in lane else MEAT)
  # harvest/farm days plus a local handling/delivery day per 20kg actual product (separate route).
  edible_kg=yield_*edible
  # For fungus, an absorbed-nutrient equivalent from controlled decay, not consumption of myconids.
  days_per_raw=1/rate+edible_kg/20
  if lane=='west-game':
   # One seasonal round-trip per equivalent full game worker. Allocate
   # fractional participation, not all cave workers moving unnecessarily.
   move_days=math.ceil(2*boxdist(game['box'],westpoint)/20)
   days_per_raw*=1+move_days/max(1,min(DAYS)*.5-move_days)
  net=edible_kg*energy-days_per_raw*2.5
  assert net>0
  chan[lane]=dict(kind=kind,resource=res,yield_fraction=yield_,edible_fraction=edible,edible_kg_per_raw=edible_kg,days_per_raw=days_per_raw,energy_MJ_per_kg=energy,net_MJ_per_raw=net)
 # Prioritize primary five (incl already identified myconids) then other creatures; preserve proportional allocation
 # within each pool and local role rather than automatically sharing all hunting effort.
 work={};vs=[];byrow=C.defaultdict(list);bylane=C.defaultdict(list);bypool=C.defaultdict(list)
 for r in rows:
  opts=options(r)
  if not opts:continue
  q=int(r['period'][-1])-1;p=r['population_id'];pr=r['profile'];n=PL[p]['quantity']
  for lane,cap in opts:
   if lane=='north-fungus':cap=cfg['kuo_fungus_share']
   ch=chan[lane];credit=ch['net_MJ_per_raw']/E[r['R21_resource']]
   wgt=1 if pr in ('S0279','S0385','V7A012','S0330') else .6
   i=v(('supply',r['id'],lane),r['R21_required_kg']*cap/credit,c=-wgt*ch['net_MJ_per_raw'])
   vs.append((i,r,lane,credit));byrow[r['id']].append((i,credit));bylane[lane,q].append(i);bypool[p,q].append((i,ch['days_per_raw']))
  if (p,q) not in work:
   # Myconid fixed daily farm time; assume 60% circle members eligible. Other roles reserve half
   # of potential working time for nonfood activity and at least half of all heads ineligible.
   # Keep actual R19 rotation/service days in same work envelope. No new captive/slave labour.
   elig=cfg['myc_eligible']*n if pr=='S0330' else .50*n
   allowance=elig*DAYS[q]*(1 if pr=='S0330' else (cfg['patrol_share'] if pr in ('S0385','V7A012') else .5))
   # Two km local collection corridor, one round-trip per quarter; west game extra location travel
   # is charged by per kg route effort below; actual distributed deployment remains a hold.
   move=elig*math.ceil(2*networks['north' if r['placement_tile']=='tile:0240' else 'west']['internal_collection_km']/20)
   prev=prior[p,q]+prior18[p,q]+existing[p,q]+old_move[p,q]
   # For west surface game, new trips across source parcel: limit daily capture rate
   # additionally via maximum district range below, not assume free longhaul.
   work[p,q]=dict(pool=p,quarter=q,n=n,eligible=elig,allowance_days=allowance,prior_days=prev,local_rotation_days=move,available_days=max(0,allowance-prev-move))
 for id,it in byrow.items():le(dict(it),byid[id]['R21_required_kg'])
 # Same proportional credit within compatible Kuo-toa ranks and myconid circles;
 # identical quaggoth/osquip encounter pools share seasonal food opportunity.
 fair=C.defaultdict(list)
 for id,it in byrow.items():
  r=byid[id];pr=r['profile']
  if pr in ('S0279','S0330','S0385','V7A012'):
   fair['west-pair' if pr in ('S0385','V7A012') else pr,r['period']].append(id)
 for ids in fair.values():
  ref=ids[0];a=byid[ref]['R21_required_kg']
  for id in ids[1:]:
   b=byid[id]['R21_required_kg'];coeff={i:z for i,z in byrow[id]}
   for i,z in byrow[ref]:add(coeff,i,-z*b/a)
   le(coeff,0);le({i:-z for i,z in coeff.items()},0)
 # A mixed-diet reference: at least a quarter of NEW aquatic animal energy
 # from fish, rest edible crustacean/invertebrate. Not a source diet percentage.
 for q in range(4):
  coeff={}
  for i in bylane['north-invert',q]:add(coeff,i,.25*chan['north-invert']['net_MJ_per_raw'])
  for i in bylane['north-fish',q]:add(coeff,i,-.75*chan['north-fish']['net_MJ_per_raw'])
  le(coeff,0)
 for key,it in bypool.items():le(dict(it),work[key]['available_days'])
 # Record the same game travel rate used in the single combined work constraint.
 for w in work.values():w['game_roundtrip_days_per_full_worker']=math.ceil(2*boxdist(game['box'],westpoint)/20) if PL[w['pool']]['tile']=='tile:0249' else 0
 # Reserve water and respiration for ALL selected local receiver pools, rather
 # than assuming only positively-fed groups breathe or drink.
 residents={r:sum(PL[p]['quantity'] for p in sorted({p for p,q in work if PL[p]['tile']==networks[r]['receiver_tile']})) for r in networks}
 # Shared catchment input caps. No dark energy production. Invertebrate feed must
 # finance both body metabolism and growth; fish eat only a conserved part of new invert surplus.
 quarters=[]
 for q,days in enumerate(DAYS):
  qm={}
  for region,pa in [('north',basin),('west',dry)]:
   a=pa['area_km2'];gross=a*200000*LITTER_SEASON[q]
   export=gross*cfg['export'];incoming=export*cfg['arrival'];runoff=a*cfg['runoff_mm']*1000*WATER_SEASON[q] # m3
   water_aq=runoff*.20 if region=='north' else 0;water_clean=runoff*.05;waste_flow=runoff*.20
   inv=region+'-invert';t=template('invert',q)
   # dry per live production <= chosen conversion, 2.5% body mass/day dry feed.
   feed=max(t['prod']/cfg['invert_yield'],t['peak']*.025*days)
   # N/P: maximum tissue contents 2.5%N/0.4%P vs litter 1%N/.06%P.
   feed=max(feed,t['prod']*.025/.01,t['prod']*.004/.0006)
   det={cohort[inv]:feed}
   fungus_lanes=['north-fungus','north-myc'] if region=='north' else ['west-fungus']
   for lane in fungus_lanes:
    for i in bylane[lane,q]:add(det,i,1)
   le(det,incoming)
   # Conservative export/disposal clearance: distinct gravity return flow.
   # Bound ALL applied dry mass as potentially exported residual rather than
   # crediting decomposed biomass again; dissolved/solid thresholds are engineering
   # comparators, not validated environmental quality or actual sediment transport.
   le(det,waste_flow*.020)
   le({i:c*.01 for i,c in det.items()},waste_flow*.001)
   le({i:c*.0006 for i,c in det.items()},waste_flow*.0001)
   # O2 for aquatic organic respiration and fish maintenance; dedicated clean water
   # and dry-gallery flow are not counted as the same oxygen twice.
   inv_take={i:1 for i in bylane[inv,q]};fishfeed=0;tf=None
   if region=='north':
    tf=template('fish',q)
    fishfeed=max(tf['prod']*5,tf['peak']*.006*days)
    add(inv_take,cohort['north-fish'],fishfeed)
    le({cohort[inv]:feed*.8,cohort['north-fish']:tf['peak']*.004*days},water_aq*.003)
    # 2-day residence; volume and opening density screen, not total rock volume.
    vol=water_aq/days*2
    le({cohort[inv]:t['peak'],cohort['north-fish']:tf['peak']},vol*.05)
    le({**{i:1 for i in bylane['north-fish',q]},cohort['north-fish']:-tf['surplus']*.6*.75},0)
   else:
    # Conditional floor habitat, at most 10 kg live/m2 of litter bed is excessive;
    # adopt 0.2 kg/m2 for sparse cave detritivores and 0.005% catchment as usable galleries.
    le({cohort[inv]:t['peak']},a*1e6*.00005*.2)
   add(inv_take,cohort[inv],-t['surplus']*.5*.7);le(inv_take,0)
   # Dry fungus/terrestrial feed water; separate catchment potable flow including worker drinking.
   clean={}
   if region=='west':add(clean,cohort[inv],feed*5) # litres wetting/drinking per dry kg
   for lane in fungus_lanes:
    for i in bylane[lane,q]:add(clean,i,5+2*chan[lane]['days_per_raw'])
   for lane in ([inv,'north-fish'] if region=='north' else [inv]):
    for i in bylane[lane,q]:add(clean,i,2*chan[lane]['days_per_raw'])
   le(clean,water_clean*1000-residents[region]*3*days)
   # Additional passive air capacity comparator sized from bounded forest-cave gallery
   # area; 50 m2 aggregate effective shaft cross-section ×0.5m/s, CO2 dilution 0.002 volume fraction.
   # Wet oxygen demand is accounted in water, no second free air transfer.
   air={}
   if region=='west':add(air,cohort[inv],feed*1.5)
   for lane in fungus_lanes:
    for i in bylane[lane,q]:add(air,i,1.5)
   le(air,25*days*86400*.0036-residents[region]*.75*days)
   qm[region]=dict(gross_litter_kg=gross,surface_export_kg=export,eligible_inlet_kg=incoming,runoff_m3=runoff,aquatic_flow_m3=water_aq,clean_flow_m3=water_clean,waste_flow_m3=waste_flow,inv_feed_per_scale_kg=feed,fish_feed_per_scale_kg=fishfeed,det_coeff=det,water_coeff=clean,air_coeff=air)
  # Separate surface prey lane: no litter input credited from this parcel, leave 40% forage for
  # competitors, access 75% of remainder, inherited R19 seasonal forest comparator.
  t=template('game',q);a=game['area_km2'];gross=a*22000*[.13,.27,.35,.25][q]
  feed=t['peak']*.025*days;wa=a*60*1e6*WATER_SEASON[q]*.1
  le({cohort['west-game']:feed},gross*.6*.75)
  gc={cohort['west-game']:t['peak']*.05*days}
  for i in bylane['west-game',q]:add(gc,i,2*chan['west-game']['days_per_raw'])
  le(gc,wa)
  le({**{i:1 for i in bylane['west-game',q]},cohort['west-game']:-t['surplus']*.5*[.20,.30,.35,.25][q]},0)
  qm['game']=dict(gross_forage_kg=gross,feed_per_scale_kg=feed,water_l=wa)
  quarters.append(qm)
 # Actual LP (small, no large ecosystem search).
 import numpy as np
 arr=np.zeros((len(ineq),len(var)))
 for j,d in enumerate(ineq):
  for i,x in d.items():arr[j,i]=x
 out=linprog(obj,A_ub=arr,b_ub=rhs,bounds=bounds,method='highs')
 assert out.success,out.message
 x=[max(0,float(n)) for n in out.x]
 assert max(arr@x-np.array(rhs))<1e-3
 alloc=[];scales={k:x[i] for k,i in cohort.items()}
 for i,r,lane,credit in vs:
  if x[i]<=1e-8:continue
  a=dict(row=r['id'],population_id=r['population_id'],q=int(r['period'][-1])-1,lane=lane,raw_kg=x[i],credit_kg=x[i]*credit,actual_resource=chan[lane]['resource'],net_actual_kg=x[i]*chan[lane]['net_MJ_per_raw']/chan[lane]['energy_MJ_per_kg'],worker_days=x[i]*chan[lane]['days_per_raw'])
  alloc.append(a)
 # Explicit single pool group certificates, compare R19 and R20 scope intervals; subdivide only
 # by published group membership, not duplicate the current standing population.
 for key in work:
  work[key]['new_days']=sum(a['worker_days'] for a in alloc if (a['population_id'],a['q'])==key)
  assert work[key]['new_days']<=work[key]['available_days']+1e-5
 # Build stage records and fully conserved flow quantities from chosen scales.
 seasons=[]
 for q,days in enumerate(DAYS):
  z=dict(q=q,days=days,catchments={},cohorts={},allocations=[a for a in alloc if a['q']==q])
  for lane,kind in [('north-invert','invert'),('north-fish','fish'),('west-invert','invert'),('west-game','game')]:
   c=scales[lane];t=template(kind,q);factor=t['factor'];sur=[a*c*factor for a in t['sur']]
   # each phase recorded at reproductive fraction; remaining fish cohorts remain standing.
   o=[a*c*factor for a in t['opening']];pre=[a*c*factor for a in t['pre']];target=[a*c*factor for a in t['target']]
   competitor=.4 if kind=='fish' else .5
   cap=dot(sur,t['mass'])
   take=sum(a['raw_kg'] for a in z['allocations'] if a['lane']==lane)
   feedfish=scales['north-fish']*quarters[q]['north']['fish_feed_per_scale_kg'] if lane=='north-invert' else 0
   def fraction(n):return [a*n/cap if cap else 0 for a in sur]
   st=phase(o,pre,target,t['mass'],t['prod']*c,t['nat']*c,sur,[a*competitor for a in sur],fraction(feedfish),fraction(take))
   rest=t['standing']*c*(1-factor)
   z['cohorts'][lane]=dict(stage=st,scale=c,nonspawning_live_kg=rest,opening_live_kg=dot(o,t['mass'])+rest,closing_live_kg=dot(st['closing'],t['mass'])+rest,peak_live_kg=t['peak']*c,
    production_live_kg=t['prod']*c,natural_live_kg=t['nat']*c,competing_live_kg=cap*competitor,fish_feed_live_kg=feedfish,catch_live_kg=take,expiry_live_kg=dot(st['density_loss'],t['mass']),
    opening_head_equivalent=sum(t['opening'])*c,access_cap_live_kg=cap*(1-competitor)*(.75 if kind=='fish' else ([.20,.30,.35,.25][q] if kind=='game' else .7)))
  for region in ('north','west'):
   qm=quarters[q][region];pa=basin if region=='north' else dry
   ix={k:sum(x[i]*v for i,v in qm[k].items()) for k in ('det_coeff','water_coeff','air_coeff')}
   inv=region+'-invert';feed=scales[inv]*qm['inv_feed_per_scale_kg'];fn=[l for l in ('north-fungus','north-myc','west-fungus') if l.startswith(region)]
   fungus_input=sum(a['raw_kg'] for a in z['allocations'] if a['lane'] in fn);fungus_prod=fungus_input*cfg['fungus_yield']
   # nutrient balance: no return/reuse of waste, feed conversion losses explicitly
   # move to respiration, retained in sediments/outflow or unverified disposal.
   invprod=z['cohorts'][inv]['production_live_kg'];inputN=ix['det_coeff']*.01;inputP=ix['det_coeff']*.0006
   outN=invprod*.025+fungus_prod*.04;outP=invprod*.004+fungus_prod*.004
   assert outN<=inputN+1e-5 and outP<=inputP+1e-5
   wateroxy=feed*.8+z['cohorts']['north-fish']['peak_live_kg']*.004*days if region=='north' else 0
   # wet biomass's nutrients cannot be offered twice; no additional production from losses.
   z['catchments'][region]={k:v for k,v in qm.items() if not k.endswith('_coeff')}|dict(area_km2=pa['area_km2'],detritus_used_kg=ix['det_coeff'],detritus_bypassed_kg=qm['eligible_inlet_kg']-ix['det_coeff'],invert_feed_dry_kg=feed,fungus_input_dry_kg=fungus_input,fungal_production_dry_kg=fungus_prod,
     nitrogen_input_kg=inputN,phosphorus_input_kg=inputP,biomass_nitrogen_kg=outN,biomass_phosphorus_kg=outP,uncredited_nitrogen_kg=inputN-outN,uncredited_phosphorus_kg=inputP-outP,
     organic_input_MJ=ix['det_coeff']*15,biomass_MJ=invprod*4+fungus_prod*10,clean_used_l=ix['water_coeff'],oxygen_used_kg=wateroxy,oxygen_available_kg=qm['aquatic_flow_m3']*.003,
     resident_count=residents[region],resident_basic_water_l=residents[region]*3*days,CO2_kg=ix['air_coeff'],resident_CO2_kg=residents[region]*.75*days,required_airflow_m3_s=ix['air_coeff']/(days*86400*.0036),oxygenated_water_volume_m3=qm['aquatic_flow_m3']/days*2,bed_floor_m2=ix['det_coeff']/10,
     dry_organic_residue_kg=max(0,ix['det_coeff']-fungus_prod-invprod*.25),waste_capacity_dry_kg=qm['waste_flow_m3']*.020,waste_capacity_N_kg=qm['waste_flow_m3']*.001,waste_capacity_P_kg=qm['waste_flow_m3']*.0001,
     potential_oxygen_if_all_inlet_processed_kg=qm['eligible_inlet_kg']*.8 if region=='north' else 0,effluent_disposal_verified=False)
  t=template('game',q);qm=quarters[q]['game'];qu=z['cohorts']['west-game']
  z['fish_transfer']=dict(feed_live_kg=z['cohorts']['north-invert']['fish_feed_live_kg'],production_live_kg=z['cohorts']['north-fish']['production_live_kg'],feed_energy_MJ=z['cohorts']['north-invert']['fish_feed_live_kg']*4,production_energy_MJ=z['cohorts']['north-fish']['production_live_kg']*5)
  assert z['fish_transfer']['feed_energy_MJ']>=z['fish_transfer']['production_energy_MJ']
  z['game']=qm|dict(forage_used_kg=qm['feed_per_scale_kg']*scales['west-game'],prey_water_l=t['peak']*.05*days*scales['west-game'],worker_water_l=sum(a['worker_days']*2 for a in z['allocations'] if a['lane']=='west-game'),feed_N_kg=qm['feed_per_scale_kg']*scales['west-game']*.02,feed_P_kg=qm['feed_per_scale_kg']*scales['west-game']*.002,forage_competing_kg=qm['gross_forage_kg']*.4)
  seasons.append(z)
 # Report per-profile results and actual finite supply; all branches separate.
 profile_credit=C.Counter()
 for a in alloc:profile_credit[byid[a['row']]['profile']]+=a['credit_kg']
 return dict(scenario=sname,config=cfg,channels=chan,scales=scales,seasons=seasons,work=[work[k] for k in sorted(work)],allocations=alloc,profile_credit_kg=dict(profile_credit),unique_lp_variables=len(var),constraints=len(ineq))

# Exact encounter intervals for all reference allocation pools: full census intervals
# and disjoint encounter certificates preserved independently of overlapping role overlays.
scope_groups={}
for fp in sorted(R.glob('v119w_groups_*.json')):
 for x in read(fp.name)['scope_groups']:
  if x['profile'] in selected and x['scope']==x['profile']+':encounter':
   scope_groups[x['scope']]=dict(source_file=fp.name,groups=[dict(size=g['size'],slots=[dict(pool=x['pool_dictionary'][i],start=a,n=n) for i,a,n in g['slots']]) for g in x['groups']])
for scope,g in scope_groups.items():
 assert len(g['groups'])==len({x['size'] for x in g['groups']})
seen=set()
for x in scope_groups.values():
 for g in x['groups']:
  for m in g['slots']:
   for j in range(m['start'],m['start']+m['n']):
    assert (m['pool'],j) not in seen;seen.add((m['pool'],j))
screens=[solve(n) for n in SCENARIOS];ref=screens[1]
for a in ref['allocations']:
 r=byid[a['row']];r['R21_credit_kg']+=a['credit_kg'];r['R21_allocations'].append(a)
 r['R21_remaining_kg']=max(0,r['R21_required_kg']-r['R21_credit_kg'])
 assert r['R21_credit_kg']<=r['R21_required_kg']+1e-5
 # Complete pool interval is a recipient cohort; group partitions for encounter groups
 # are not added to it. Profile ranks and circle sizes remain disjoint.
 a['membership']=PL[a['population_id']]['census_interval']
 # Per disjoint encounter group and non-encounter complement, proportional credit.
 pool=a['membership'];matches=[]
 for sg in scope_groups.values():
  for g in sg['groups']:
   for m in g['slots']:
    if m['pool']==pool['pool_id']:
     lo=max(pool['start'],m['start']);hi=min(pool['start']+pool['n'],m['start']+m['n'])
     if hi>lo:matches.append(dict(group_size=g['size'],pool=m['pool'],start=lo,n=hi-lo))
 end=pool['start']+pool['n'];i=pool['start'];partition=[]
 for m in sorted(matches,key=lambda m:m['start']):
  assert m['start']>=i
  if i<m['start']:partition.append(dict(pool=pool['pool_id'],start=i,n=m['start']-i,group_size=None))
  partition.append(m);i=m['start']+m['n']
 if i<end:partition.append(dict(pool=pool['pool_id'],start=i,n=end-i,group_size=None))
 for m in partition:
  m['credit_kg']=m['n']/pool['n']*a['credit_kg'];m['worker_days']=m['n']/pool['n']*a['worker_days']
 a['group_partitions']=partition
 # Local route nodes shared by each region's small districts; actual passage remains a hold.
 a['network']='north' if a['lane'].startswith('north') else 'west'
 a['local_route_km']=networks[a['network']]['internal_collection_km']

# Indexed residuals: optional habitat isn't assigned to caves merely because convenient.
rank=C.defaultdict(lambda:dict(before_kg=0.,required_kg=0.,credit_kg=0.,remaining_kg=0.,rows=0))
before=C.Counter();corrected=C.Counter();credits=C.Counter();remain=C.Counter()
for r in rows:
 before[r['R19_resource']]+=r['R21_before_kg'];corrected[r['R21_resource']]+=r['R21_required_kg'];credits[r['R21_resource']]+=r['R21_credit_kg'];remain[r['R21_resource']]+=r['R21_remaining_kg']
 cl=classify(r)
 if cl and r['R21_required_kg']>1e-7:
  k=(r['profile'],cl,r['placement_tile'],r['R21_resource']);b=rank[k]
  b['before_kg']+=r['R21_before_kg'];b['required_kg']+=r['R21_required_kg'];b['credit_kg']+=r['R21_credit_kg'];b['remaining_kg']+=r['R21_remaining_kg'];b['rows']+=1
ranked=[dict(profile=k[0],name=cat.get(k[0],{}).get('name'),classification=k[1],tile=k[2],resource=k[3],**v) for k,v in sorted(rank.items(),key=lambda x:(-x[1]['remaining_kg'],str(x[0])))]
# Existing city spring, cave/city ventilation and freight are reserved for the
# previously modelled populations. Quantify the new natural-cave capacity; no
# new excavation, magical light, or city service free credit.
infra={}
for region,net in networks.items():
 q=[z['catchments'][region] for z in ref['seasons']]
 flow=max(z['required_airflow_m3_s'] for z in q)
 # respiration of recipient bodies was not included in substrate oxidation:
 # separate screen assuming 0.75 kg CO2/person/day (nonhuman analogue).
 # All connected source-specified consumers in selected allocations, not new people.
 pools=sorted({w['pool'] for w in ref['work'] if PL[w['pool']]['tile']==net['receiver_tile']})
 n=sum(PL[p]['quantity'] for p in pools)
 consumer_air=n*.75/(86400*.0036)
 # Allocate primary resident respiration from the same 25 m3/s design cap; if
 # combined capacity exceeds cap, flag and do not certify ventilation.
 total_air=flow+consumer_air
 water_peak=max(z['oxygenated_water_volume_m3'] for z in q)
 bed=max(z['bed_floor_m2'] for z in q);refuge=n*10
 # separate inlet and outlet, 0.5m/s, each shaft floor area flow/speed;
 # illustrative 30m length each, not a surveyed depth or material prescription.
 shaft_section=total_air/.5;shaft_void=2*shaft_section*30
 volume=bed*4+water_peak+refuge+shaft_void
 # For natural galleries no constructed material assumed. If engineered,
 # illustrative two round lined shafts, 0.2m stone lining, 30m long, 2400kg/m3.
 rad=math.sqrt(shaft_section/math.pi);stone=2*math.pi*((rad+.2)**2-rad**2)*30*2400
 fan_power=total_air*50/.5;staff=math.ceil(fan_power/60)*3;days=staff*365

 infra[region]=dict(recipient_pools=pools,recipient_count=n,recipient_respiration_kg_CO2_head_day_assumed=.75,substrate_airflow_m3_s=flow,recipient_airflow_m3_s=consumer_air,required_airflow_m3_s=total_air,design_cap_airflow_m3_s=25,
  natural_airflow_required=True,airflow_capacity_screen=total_air<=25,shaft_cross_section_each_m2=shaft_section,shaft_void_at_30m_each_m3=shaft_void,bed_floor_m2=bed,bed_gallery_volume_m3=bed*4,oxygenated_volume_m3=water_peak,water_floor_at_3m_depth_m2=water_peak/3,resident_refuge_lower_volume_m3=refuge,total_void_comparator_m3=volume,
  excavation_worker_days_at_1m3_day_if_artificial=volume,shaft_lining_stone_kg_if_built=stone,fan_power_W_if_no_passive_air=fan_power,fan_unique_operator_days_y_if_built=days,fan_extra_crop_equiv_kg_y_if_built=days*60*8*3600/1e6/.25/14,opening_capital_funded=False,physical_verified=False,
  clean_water_allocated_l_y=sum(z['clean_used_l'] for z in q),hypothetical_potable_reserve_l_y=sum(z['clean_flow_m3']*1000-z['clean_used_l']-z['resident_basic_water_l'] for z in q),resident_basic_water_requirement_l_y_assumed=n*3*365,
  dedicated_no_existing_city_service_reuse=True)
# No assumption of free city food, transferable worker-days, or demographic attrition.
# Abstract owner dependency ledger reproduces all actual specialized rows, including unknowns.
owner_rows=[]
for q,p in enumerate(B['periods'][:4]):
 for d in p['demands']:
  if d['population_id'].startswith(('OWNER/illithid/','OWNER/grimlock/')) and d['resource_id'] in ('RES:brain_victim_equivalent','RES:humanoid_flesh','RES:maintenance'):
   owner_rows.append(dict(period=q,original_id=d['id'],population_id=d['population_id'],resource=d['resource_id'],required=d['required'],satisfied=d['satisfied'],remaining=d['unmet'],eligible_event_certificates=[]))
assert all(r['satisfied']==0 for r in owner_rows)
owner=dict(stipulated=O['owner'],source=evidence['owner'],rows=owner_rows,
 annual_brain_equivalent=sum(r['remaining'] or 0 for r in owner_rows if r['resource']=='RES:brain_victim_equivalent'),annual_humanoid_flesh_kg=sum(r['remaining'] or 0 for r in owner_rows if r['resource']=='RES:humanoid_flesh'),
 eligible_event_count=0,conditional_paired_bounds=O['paired'],city_identity_alternative=O['exclusive_census_alternative'],unknown_tadpoles=None,elder_maintenance=None,demographic_flow='J_next=J+entries-transitions-outflows; A_next=A+transitions+entries-outflows. No flows selected or converted into resource. Exact starting stock does not certify independent eligible future supply.',
 literal_replacement='At most two lifetime offspring, most fail to mature: R<=2s<1. Approved V120s exception; not an ecological resource credit.',
 compatibility='Nonthinking brains not categorically excluded by source, preference for thinking retained; a non-humanoid does not meet grimlock diet. No certified event, suitable nonmandatory population, or compatible transport. No credit for human or grimlock demographic losses. A single abstract eligible event may contribute one brain-equivalent and capped distinct residual resource only once; reuse V120e pairedCertificates. No additional actual source assigned.')
# Canon/source and analytic bound list, not any automatic habitat credit.
# Headwater sunlight alternative: reuse the actual R18 reference per-km2
# rates, not its already claimed water. A new 5m oxygenated, 3m productive
# candidate would need separate survey/land-water conversion. Test necessary
# area/seasonal workforce first; no allocation from this unbuilt branch.
r18site=Z['fish_access']['intensified_existing_fishery_alternatives'][1]['sites'][0]
headwater=[]
for q,qr in enumerate(r18site['quarters']):
 rr=[r for r in rows if r['profile']=='S0279' and r['period']==f'Y1Q{q+1}']
 need=sum(r['R21_remaining_kg'] for r in rr)
 wk=sum(w['available_days']-w['new_days'] for w in ref['work'] if 'kuo_toa' in w['pool'] and w['quarter']==q)
 # 3/10 of productive thickness, 50% of surplus remaining after natural
 # mortality and native competition can pass into safely accessible cave water.
 rec=qr['recruit_live_kg']/r18site['area_km2']*.3
 surplus=(qr['recruit_live_kg']-qr['mortality_live_kg']-qr['competing_live_kg'])/r18site['area_km2']*.3
 raw=surplus*.5
 ch=ref['channels']['north-fish'];net=ch['net_MJ_per_raw']/6
 area_needed=need/(raw*net) if raw else None
 workers_needed=need/net*ch['days_per_raw']
 headwater.append(dict(q=q,deficit_animal_equiv_kg=need,incremental_days_available=wk,days_needed_at_unchanged_capture=workers_needed,
  raw_fish_per_km2=raw,conditional_ideal_area_km2=area_needed,fish_recruit_live_per_km2=rec,candidate_800km2_area_kg_credit_upper=min(800*raw*net,wk*net/ch['days_per_raw'])))
# Compare alternative metabolic proxy only; no demand deletion or newly revised owner policy.
metabolism=[]
for pr,mass in [('S0279',(45,90)),('S0385',(60,130)),('V7A012',(5,15)),('V49A005',(1000,10000))]:
 rr=[r for r in rows if r['profile']==pr and r['R21_before_kg']>0]
 ids={r['population_id'] for r in rr};n=sum(PL[i]['quantity'] for i in sorted(ids) if i in PL)
 residual=sum(r['R21_before_kg']*E[r['R19_resource']] for r in rr)/(365*n)
 prior_credit=sum(r['R19_credit_kg']*E[r['R19_resource']] for r in rr)/(365*n)
 metabolism.append(dict(profile=pr,conditional_mass_kg=list(mass),residual_before_MJ_head_day=residual,plus_R19_MJ_head_day=prior_credit,mammal_screen_MJ_head_day=[.293*mass[0]**.75*1.5,.293*mass[1]**.75*3],note='Illustrative body mass and mammal FMR only; ectotherm/giant biology and actual energy unknown. No demand change. Residual plus R19 is not full daily ration.'))
holds=[
 'Source-specific dietary energy, nutrient assimilation, actual fungal growth and food chemistry unverified; dark kelp has no photosynthetic energy credit.',
 'Proposed karst, runoff, cavities, local shafts, oxygen, food delivery routes and settling/disposal not surveyed. Existing city/cavemen spring/ventilator and R18 fish allocations all reserved; no spare access granted.',
 'Wet basin fingerling pools, associated captives, separate territories and settlement identity need physical accommodation. Predator renewal/size-specific demand unknown.',
 'Large purple worms, piercers, umber hulks, specialized fungi/hosts and other cave ambush diets remain unclosed. Optional habitats not forced underground.',
 'No eligible independent illithid/grimlock food event verified; literal nonreplacement exception separate; no demographic losses, compulsory individuals or source-free magic credited.',
 'Astral crop & animal proxy, remaining R20 terrestrial deficits and all unrelated specialized obligations deferred. No M4.'
]
inputs={n:sha(n) for n in (PN,AN,GN,YN,ZN,BN,'v120e_owner_economy.json','v120p_demographic_conventions.json')}
manifest=dict(version='V121c',parent='V121b',active=False,baseline_changed=False,global_feasible=False,physical_verified=False,source_sha256=P['source_sha256'],input_sha256=inputs,surface_km2=P['surface_km2'],radius_km=P['radius_km'],gravity_g=1,additional_surface_km2=0,additional_humans=0,additional_managed_livestock=0,before_kg=dict(before),corrected_required_kg=dict(corrected),conditional_credit_kg=dict(credits),remaining_kg=dict(remain),credits_energy_MJ=sum(credits[r]*E[r] for r in E),new_existing_reserved_surface_km2=sum(p['area_km2'] for p in parcels),reference_profiles=ref['profile_credit_kg'],owner=dict(annual_brain_equivalent=owner['annual_brain_equivalent'],annual_humanoid_flesh_kg=owner['annual_humanoid_flesh_kg'],eligible_events=0),infrastructure=infra,holds=holds)
detail=dict(manifest,source_review=evidence,analytical_headwater_alternative=headwater,metabolic_sensitivity=metabolism,source_refs=[
 dict(id='MM2E',ref='TSR 2140 1994 third printing pp32,35,40,179,193,215–216,251,264–265,290,298,300,352,363–364; fresh extracted ecological prose, historical page image table checks retained; no fresh statistical image claims'),
 dict(id='cave',ref='https://doi.org/10.1038/s41598-021-84521-1; https://doi.org/10.1093/oso/9780198820765.003.0002; https://doi.org/10.1016/j.gecco.2023.e02704',note='Typical cave dependence on imported organic matter, energy limitation, bottom-up food webs and finite transport; no measured Gygaxian rates'),
 dict(id='litter',ref='Novak et al 2014 Quantity and quality of litterfall in young oak stands, https://www.agriculturejournals.cz/pdfs/jfs/2014/06/01.pdf',note='~4 Mg dry/ha/y, ~40–55kg N, ~2–3kg P/ha/y; half effective woodland area and 1% export, .5 arrival conditional; no proof of local karst/forest'),
 dict(id='cave_stream',ref='Graening & Brown 2003 JAWRA 39:1497–1507, https://www.csus.edu/indiv/g/graeningg/pubs/jawra_39_6_1497-1507.pdf',note='Observed cave streams with finite imports/export and low trophic structure; aggregate high-flow comparison not a measured yield'),
 dict(id='fungal_yield',ref='Grimm, Sonntag & Rahmann 2024 doi:10.48130/sif-0024-0010',note='Dry biomass conversion 3.8–9.2% for cultivated oyster mushrooms on low-quality cereal/legume straw; fresh biological efficiency is not dry yield. R21 .04/.08/.092 conditional comparison on cave litter, not measured myconid fungi.'),
 dict(id='oxygen',ref='https://www.fao.org/4/AC257E/AC257E05.htm; https://www.fao.org/4/ac155e/AC155E07.htm',note='DO saturation and organic loading constraint; 8→5mg/L net O2 and 0.8kg oxygen/kg processed substrate conditional; cold fish may need >=7 mg/L'),
 dict(id='assumptions',ref='R21 analytical conditional conversion and V120k stages/V121a surface game comparator',note='Not measured densities/assimilation or actual flow; no extra energy from darkness, waste, or source descriptions of magic')
 ],parcels=parcels,networks=networks,scope_groups=scope_groups,reference=ref,exclusive_sensitivity=[dict(scenario=s['scenario'],config=s['config'],profile_credit_kg=s['profile_credit_kg'],scales=s['scales'],credits_by_channel_kg={l:sum(a['credit_kg'] for a in s['allocations'] if a['lane']==l) for l in s['channels']}) for s in screens],residual_index=rows,ranked_underground=ranked,owner_dependency=owner,retained_city_services=dict(ventilation=Y['ventilation'],spring=Y['spring'],not_reused=True),deferred=['Astral economy','R20 terrestrial residuals','physical construction and specialized dependencies'])
# Compact details to avoid duplicating ledger history: parent-preserving computed row index as gzip.
outname='v121c_subterranean_detail.json.gz';mb='v121c_subterranean_candidate.json'
data=pack(detail);manifest['detail']=outname;manifest['detail_sha256']=hashlib.sha256(data).hexdigest()
manifest['annual_conditional_preys']={k:ref['seasons'][0]['cohorts'][k]['opening_head_equivalent'] for k in ref['scales']}
manifest['new_supported_rows']=sum(r['R21_credit_kg']>1e-7 for r in rows)
manifest['top_underground_remaining']=ranked[:25]
manifest['headwater_alternative']=headwater
mtext=json.dumps(manifest,indent=2,sort_keys=True,allow_nan=False)+'\n'
if '--write' in sys.argv:
 (R/outname).write_bytes(data);(R/mb).write_text(mtext)
else:
 assert (R/outname).read_bytes()==data,'nonreproducible detail'
 assert (R/mb).read_text()==mtext,'nonreproducible manifest'
print('R21 credits',dict(credits),'remaining',dict(remain),'reference profiles',ref['profile_credit_kg'])
print('scales',ref['scales'],'support rows',manifest['new_supported_rows'])
print('owner hold',manifest['owner'])
for k,v in infra.items():print(k,{x:v[x] for x in ('required_airflow_m3_s','airflow_capacity_screen','total_void_comparator_m3','bed_floor_m2','oxygenated_volume_m3')})
