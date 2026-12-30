"""R28: solve additional exclusive, local producer districts from V121i residuals.
No credit from old stocks, mandatory identities, unknown mechanisms, or existing slack.
All district geometry is local/conditional, not global placement."""
import collections as C, gzip, hashlib, json, math, sys
from pathlib import Path
from physical_supply_v120x import candidate, materials
from compile_terrestrial_candidate_v120k import stages, phase
from scipy.optimize import linprog
R=Path('research/reconciliation')
def read(n):return json.loads(gzip.decompress((R/n).read_bytes()) if n.endswith('.gz') else (R/n).read_bytes())
def sha(n):return hashlib.sha256((R/n).read_bytes()).hexdigest()
P=read('v121i_specialized_detail.json.gz');T=read('v120t_resource_closure_ledger.json.gz');B=read('v121b_prey_detail.json.gz');E=read('v121e_physiology_detail.json.gz')
M,F,K,I='RES:animal_edible','RES:forage_dry','RES:crop_dry','RES:fish_edible'
MJ={M:6.,F:7.,K:14.,I:5.};DAYS=[91,91,91,92]
pops={p['id']:p for p in T['populations']}
def near(a,b):return math.isclose(a,b,abs_tol=1e-4,rel_tol=1e-8)
def q(r):return int(r['period'][-1])-1
def need(rr,res=None):return [sum(r['remaining_kg'] for r in rr if q(r)==j and (res is None or r['resource']==res)) for j in range(4)]
def select(ps,res=None):return [r for r in rows if r['profile'] in ps and r['remaining_kg']>1e-7 and (res is None or r['resource']==res)]
def retag(ps,a,b,note):
 for r in select(ps,a):
  r['remaining_kg']*=MJ[a]/MJ[b];r['resource']=b;r['diet_evidence']=note
rows=[];models=[];holds={}
for p in P['rows_register']:
 r={k:p[k] for k in ('id','profile','name','population_id','tile','region','plane','period','source_page','scope')}
 r.update(resource=p['resource'],parent_resource=p['resource'],parent_kg=p['remaining_kg'],demand_delta_MJ=0.,credit_kg=0.,remaining_kg=p['remaining_kg'],allocations=[])
 rows.append(r)
retag(['S0024'],F,M,'MM p17 predominantly marine animals; replace dry forage proxy by equal-energy marine animal demand. USGS polar bear foraging: ice-associated seals dominate; no terrestrial meat credit.')
retag(['S0160'],I,F,'MM gargantua p123–124: insectoid consumes vegetation and game; conditional vegetation branch, equal energy; legacy fish-only proxy not source requirement.')
retag(['S0085'],I,M,'MM p56 terrestrial carnivore; replace fish-only proxy with equal-energy terrestrial prey.')
retag(['C0083'],F,M,'Jackal carnivore/scavenger comparator; conserve energy, do not assume it digests dry hay.')
retag(['S0029'],F,K,'MM p19 explicitly describes stag beetle crop/grain preference; equal-energy grain.')
retag(['C0125'],M,K,'MM p244 does not specify black squirrel diet; ordinary tree squirrel seed/nut analogue, explicit alternative to inherited meat, equal energy.')
retag(['S0154','S0156'],M,F,'MM pp120–121 table scavenger; adult maintenance conditional organic substrate; living host replacement remains separately unresolved.')
retag(['V7A018'],M,F,'MM land urchin p354: organic refuse/scavenging; conditional decomposer substrate proxy, energy conserved.')
# Source swarm consists of small individual leeches (not 105350 swarms).
# Lent et al. 1988, doi:10.1242/jeb.137.1.513: 8.4–9.7 g per
# meal for 1–2 g medicinal leeches. Multi-month digestion supported by
# doi:10.1371/journal.pone.0074404. Four 10g meals/y, range 16–90g/y
# declared rather than source rates. Check FULL calibrated demand first.
cal=[]
for r in select({'S0286'},M):
 full=next(z['reference_known_food_proxy_MJ'] for z in E['global_population_periods'] if z['population_id']==r['population_id'] and z['period']==r['period'])
 old=r['remaining_kg']*MJ[M]
 assert near(full,old), 'prior provision must be reconciled before calibration'
 n=pops[r['population_id']]['quantity'];new=n*.04*3*DAYS[q(r)]/365
 delta=new-full;r['demand_delta_MJ']=delta;r['remaining_kg']=new/MJ[M]
 r['diet_evidence']='MM p219 small individual leech swarm; Lent et al. 1988 measured 8.4–9.7g meals; reference four 10g meals/y, 3MJ/kg blood; not a generic carnivore ration.'
 cal.append(dict(id=r['id'],n=n,full_parent_MJ=full,prior_supplied_MJ=0.,reference_full_MJ=new,range_MJ=[n*x*3*DAYS[q(r)]/365 for x in (.016,.09)],delta_MJ=delta))
# Other rates remain held rather than reduced from residual-only ration.
# Source-specific units are represented by explicit physical conversions, never
# as raw blood/organic substrate renamed ordinary meat without a conversion.
def credit(m,rr,req):
 for res,qty in req.items():
  for j,n in enumerate(qty):
   rs=[r for r in rr if r['resource']==res and q(r)==j];tot=sum(r['remaining_kg'] for r in rs)
   assert n<=tot+1e-4,(m['id'],j,n,tot)
   for r in rs:
    z=n*r['remaining_kg']/tot if tot else 0.
    if z:r['credit_kg']+=z;r['remaining_kg']=max(0,r['remaining_kg']-z);r['allocations'].append(dict(id=m['id'],kg=z,interval=pops[r['population_id']]['census_interval']))
def grouped(rr):
 d=C.defaultdict(list)
 for r in rr:d[str(r['tile'] or 'unplaced')].append(r)
 return sorted(d.items())
def request(rr):return {k:need(rr,k) for k in MJ if sum(need(rr,k))>1e-7}
def route(kg,km):return math.ceil(kg/180)*max(1,math.ceil(2*km/20))
def dot(a,b):return sum(x*y for x,y in zip(a,b))
# Quarterly small-stock replacement (rabbit/rodent/insect proxy) and annual
# large stock. Feed peak, including conservative extra annual carryover.
# Fractional stages are aggregate expectations; N is whole breeding units.
# .7 maximum focal share; .2 reserved to other consumers; rest not credited.
PARAM={
 'rabbit':([.8,1.],[.4,2.0],[.65,.82],1.7,4,.065,.15,2500,.35),
 'rodent':([.8,1.],[.10,.35],[.65,.82],2.0,4,.10,.20,1500,.65),
 'ungulate':([.45,1.],[25.,100.],[.80,.90],.65,1,.025,.05,4500,.10),
 'insect':([4.,1.],[.002,.01],[.60,.80],6.,4,.08,.08,2000000,1.),
 'large_insect':([4.,1.],[.025,.10],[.60,.80],6.,4,.08,.08,2000000,1.),
 # Note nonmandatory animals only; blood branch uses no remainder credit.
 'donor':([.45,1.],[60.,300.],[.80,.90],.65,1,.025,.05,4500,.10),
}
# Each cohort is separated from existing producers and recipients. Seasonal
# feed is balanced via inherited support LP incl its own food, worker-day,
# storage, house, water, replacement, capital. Dedicated prey floor/range
# is separate from feed-producing parcels. Native productive soil/temperature
# are explicit conditional district axioms, not uses of historical land.
def renewal(kind,output,eff):
 st,ma,sur,rec,cycles,feedrate,drinkrate,density,crop_share=PARAM[kind]
 pre,nat,prod=stages(st,ma,sur,rec);surplus=[x-y for x,y in zip(pre,st)];assert min(surplus)>0
 per=dot(surplus,ma)*.7;live=[x/eff for x in output];N=math.ceil((max(live) if cycles==4 else sum(live))/per)
 sc=lambda v:[x*N for x in v]
 cycle=[]
 for live_kg in (live if cycles==4 else [sum(live)]):
  focal=[x*live_kg/dot(surplus,ma) for x in surplus]
  assert all(a<=b*.7+1e-6 for a,b in zip(focal,sc(surplus)))
  cycle.append(phase(sc(st),sc(pre),sc(st),ma,prod*N,nat*N,sc(surplus),[0.]*len(st),sc([x*.2 for x in surplus]),focal))
 peak=dot(sc(pre),ma);bank=live[0] if cycles==1 else 0.;ends=[]
 for j,n in enumerate(live):
  if cycles==1 and j==1:bank+=sum(live)
  if cycles==1:bank-=n
  ends.append(bank);assert bank>=-1e-4
 assert near(ends[-1],live[0] if cycles==1 else 0)
 # Separate bank allowance in addition to peak reproduction. Feed includes
 # a gross-growth input bound for insects rather than only maintenance.
 growth=[cycle[0]['production']*f for f in [.15,.35,.35,.15]] if cycles==1 else [x['production'] for x in cycle]
 peak_cost=peak+(sum(live) if cycles==1 else 0)
 feed=[peak_cost*feedrate*d+(5*g if crop_share==1 else 0) for d,g in zip(DAYS,growth)]
 drink=[peak_cost*drinkrate*d+(5*f if crop_share==1 else 0) for d,f in zip(DAYS,feed)]
 count_q=[sum(cycle[0]['focal'])*x/sum(live) for x in live] if cycles==1 else [sum(x['focal']) for x in cycle]
 return dict(kind=kind,stage_target=st,mass=ma,survival=sur,recruits_per_unit=rec,pulses_per_year=cycles,units=N,cycles=cycle,live_kg_q=live,live_open_kg=live[0] if cycles==1 else 0.,live_close_kg_q=ends,efficiency=eff,peak_live_kg=peak,charged_peak_kg=peak_cost,density_kg_km2=density,range_km2=peak_cost/density,feed_kg_q=feed,drink_l_q=drink,crop_share=crop_share,feed_rate=feedrate,drink_rate=drinkrate,capture_count_q=count_q,growth_kg_q=growth)
def fishery(output,eff=.54):
 # Reuse R26 fish stage assumptions, feed cost, water-quality limits,
 # no free ocean biomass. For marine settings natural tidal exchange is
 # an explicitly bounded water flow; nursery must be placed in R29.
 st=[2.,1.];ma=[.15,.8];sur=[.6,.85];rec=3.5
 pre,nat,prod=stages(st,ma,sur,rec);diff=[a-b for a,b in zip(pre,st)]
 live=[x/eff for x in output];N=math.ceil(sum(live)/(dot(diff,ma)*.7));sc=lambda a:[x*N for x in a]
 focal=[x*sum(live)/dot(diff,ma) for x in diff]
 s=phase(sc(st),sc(pre),sc(st),ma,prod*N,nat*N,sc(diff),[0.,0.],sc([x*.2 for x in diff]),focal)
 peak=dot(sc(pre),ma)+sum(live);feed=[s['production']*2.5*f+peak*.003*d for f,d in zip([.15,.35,.35,.15],DAYS)]
 oxygen=[x*.6 for x in feed];water=[max(o/.003,peak*.1*d,f*.04/.002) for o,d,f in zip(oxygen,DAYS,feed)]
 bank=live[0];ends=[]
 for j,l in enumerate(live):
  if j==1:bank+=sum(live)
  bank-=l;ends.append(bank)
 return dict(stage=s,units=N,live_kg_q=live,live_open_kg=live[0],live_close_kg_q=ends,efficiency=eff,peak_kg=peak,volume_m3=peak,feed_kg_q=feed,oxygen_kg_q=oxygen,water_m3_q=water,nitrogen_kg_q=[f*.04 for f in feed],phosphorus_kg_q=[f*.006 for f in feed],nursery_km2=peak/2e6,stage_target=st,mass=ma,survival=sur,recruits_per_unit=rec)
def support(id,ext,work,cart,factor):
 return candidate(id,ext,work,cart,1e9,factor)
def district(id,rr,req,kind,site,params=None,groups=None):
 # Build capacity with total full new parcel budgets. No area or supply
 # is obtained from old reservations. Solve directly for staff.
 params=params or {};out=[sum(v[j] for v in req.values()) for j in range(4)]
 prey=None;fish=None;insects=None;field=None
 ext=[dict(other_crop=0.,other_meat=0.,other_forage=0.,other_water=0.) for _ in DAYS]
 own={};tasks=[0.]*4;gross=[0.]*4;extra={}
 if kind in PARAM:
  eff=params.get('eff',.65*.95*.85)
  prey=renewal(kind,req[M],eff)
  own['protected_breeding_and_release_range']=prey['range_km2']
  # Habitat volume/floor; roofed brood refuge and access corridors.
  floor=prey['charged_peak_kg']*(.5 if kind not in ('insect','large_insect') else .5)
  own['breeding_refuge_floor']=floor/1e6
  for j,d in enumerate(DAYS):
   f=prey['feed_kg_q'][j];ext[j]['other_crop']+=f*prey['crop_share'];ext[j]['other_forage']+=f*(1-prey['crop_share']);ext[j]['other_water']+=prey['drink_l_q'][j]
   tasks[j]+=prey['charged_peak_kg']*d/(1000 if kind in ('insect','large_insect') else 400)+max(prey['live_kg_q'][j]/40,prey['capture_count_q'][j]/(300 if kind in ('insect','large_insect') else 30 if kind in ('rodent','rabbit') else 4))
   gross[j]+=prey['live_kg_q'][j]+f*.1 # co-located farm feed, 10% bulk inter-hamlet haul beyond R4 farm freight
  extra['refuge_floor_m2']=floor
  if params.get('blood'):
   # Dedicated nonmandatory donor cohort replaced, whole live mass
   # removed, no leftover meat credit. Separate waste capacity.
   own['noncredited_donor_residue_treatment']=sum(prey['live_kg_q'])/1e6
   if params.get('wetland'):own['live_host_water_edge']=max(.01,prey['range_km2']*.02)
   for j,n in enumerate(prey['live_kg_q']):
    tasks[j]+=n/40;ext[j]['other_water']+=n*2
 elif kind in ('marine_fish','freshwater_fish'):
  fish=fishery(req[I]);insects=None
  # 75% dry grain, 25% insect-derived dry feed; insect output is wet;
  # dry yield .25, multiply by four. Insect growth receives paid feed.
  insects=renewal('insect',[x*.25/.25 for x in fish['feed_kg_q']],.85)
  own.update(nursery_water=fish['nursery_km2'],insect_brood=insects['range_km2'])
  # Separate water exchange corridor or freshwater watershed and waste
  # treatment beds, explicit seasonal capture (100mm net runoff y).
  if kind=='freshwater_fish':own['exchange_catchment']=max(w/(100000*d/365) for w,d in zip(fish['water_m3_q'],DAYS))
  else:own['tidal_exchange_basin']=max(w/(2*1000000*d) for w,d in zip(fish['water_m3_q'],DAYS))
  own['waste_treatment']=max((n+p)/(1000*d/365) for n,p,d in zip(fish['nitrogen_kg_q'],fish['phosphorus_kg_q'],DAYS))
  for j,d in enumerate(DAYS):
   feed=fish['feed_kg_q'][j];ext[j]['other_crop']+=feed*.75+insects['feed_kg_q'][j];ext[j]['other_water']+=insects['drink_l_q'][j]
   tasks[j]+=feed/80+fish['live_kg_q'][j]/40+insects['charged_peak_kg']*d/1000+insects['live_kg_q'][j]/20+(fish['nitrogen_kg_q'][j]+fish['phosphorus_kg_q'][j])/20
   gross[j]+=fish['live_kg_q'][j]+feed+insects['feed_kg_q'][j]
  extra['refuge_floor_m2']=insects['charged_peak_kg']*.5
 elif kind in ('fruit','plant','decay','beetle_wood'):
  # F is dry-equivalent energy. Fruit 25% dry matter, protected
  # rotation and storage; pay gross wet food and seasonal irrigation.
  f=req.get(F,[0.]*4);season=[.15,.35,.35,.15];yielddry=40000. if kind=='fruit' else 60000. if kind=='plant' else 18000.
  efficiency=.85 if kind in ('fruit','plant') else .50
  # Crop/organic source paid by farm (no unallocated litter credit).
  # For fruit/plants exclusive dedicated orchard/field. For decay,
  # conversion input dry grain/wood residue; use separate gross crop
  # budget for conservative organic source, no additional coproduct.
  if kind in ('fruit','plant'):
   area=max(n/(yielddry*.65*s*efficiency) for n,s in zip(f,season));own['edible_plant_field']=area
   for j,n in enumerate(f):
    gross[j]+=n/.25/efficiency;ext[j]['other_water']+=area*80e6*season[j];tasks[j]+=gross[j]/80+area*20
  else:
   area=max(n/(yielddry*efficiency*s) for n,s in zip(f,season));own['organic_conversion_floor']=sum(f)/efficiency/40/1e6
   for j,n in enumerate(f):
    ext[j]['other_crop']+=n/efficiency;gross[j]+=n/efficiency;tasks[j]+=n/efficiency/80;ext[j]['other_water']+=n/efficiency*5
  field=dict(conditional_kind=kind,dry_mass_q=f,season=season,efficiency=efficiency,yield_dry_kg_km2_y=yielddry,field_km2=area,wet_gross_kg_q=[n/.25/efficiency for n in f] if kind in ('fruit','plant') else [n/efficiency for n in f])
 elif kind in ('managed','grain'):
  res=M if kind=='managed' else K
  retention=.9*.85 if groups else .9
  for j,n in enumerate(req[res]):
   ext[j]['other_meat' if res==M else 'other_crop']+=n/retention;gross[j]+=n/retention;tasks[j]+=n/80
  if groups:
   # Seven-day full wet-equivalent protected cache; preserved meat
   # ration in edible-energy units, not a claim of fresh unrefrigerated
   # meat over multi-day routes. Extra processing loss, labour, fuel
   # and store capital paid; daily exposed cache at camp consumed/cleared.
   storage=max(g/d*7 for g,d in zip(gross,DAYS));floor=storage/100.
   fuel=sum(gross)*.5;own['preservation_fuel_woodland']=fuel/50000
   own['preservation_store_floor']=floor/1e6;extra['refuge_floor_m2']=floor
   for j,g in enumerate(gross):
    tasks[j]+=g/40+g*.5/150+storage/25/4/40
    ext[j]['other_meat']+=storage/25/4 # opening buffer stock produced in separate 25-year commissioning budget; no recurring recipient credit
   extra['preservation']=dict(retention=.85,distribution_retention=.9,wet_equivalent_gross_kg_q=gross[:],buffer_days=7,capacity_kg=storage,opening_kg=storage,commissioning_years=25,commissioning_kg_q=storage/25/4,fuel_dry_kg_y=fuel,source='Conditional smoke/dry preservation; self-funded opening reserve across 25 commissioning years; actual acceptance and placement held. No recipient storage labour.')
 else:raise AssertionError(kind)
 # Recipients do not receive an abstract zero-distance transfer. Charge
 # terminal work/mass and finite round trips. Every row has a distinct
 # terminal; hostile groups receive unattended prey, never assumed trade.
 groupchecks=[];delivery=params.get('delivery','paid_terminal')
 if groups:
  for g in groups:
   g=dict(g);share=g['share'];ns=[n*share for n in req[M]];g['required_kg_q']=ns
   # One service visit per day when demand positive; 180kg cart loads.
   g['loads_q']=[max(d,math.ceil(n/.85/180)) if n else 0 for n,d in zip(ns,DAYS)]
   g['terminal_owner']='conditional external support; unattended provisioning/diversion, no cooperative recipient collection'
   groupchecks.append(g)
 for j,d in enumerate(DAYS):
  tasks[j]+=out[j]/80
  if groups:tasks[j]+=2*sum(g['loads_q'][j] for g in groupchecks)
 # Protected capital and recurrent material. Finite labour and local
 # geometry; solve again if initial route bound insufficient.
 floor=extra.get('refuge_floor_m2',0.)+own.get('organic_conversion_floor',0.)*1e6
 if fish:floor+=fish['volume_m3']*.2
 wood=floor*20;iron=floor*.1
 mat=materials(wood,iron,wood*.03,iron*.05)
 own['capital_woodland']=mat['woodland_km2'];own['capital_ore']=mat['ore_lot_km2']
 for j in range(4):tasks[j]+=(mat['annual_material_days']+floor/25+floor*.04)/4
 maxkm=35.
 z=None
 for _ in range(5):
  cart=[route(n,maxkm) for n in gross]
  # Additional separate round trips, no unpaid last-mile handling.
  if groups:cart=[cart[j]+sum(g['loads_q'][j] for g in groupchecks)*math.ceil(2*maxkm/20) for j in range(4)]
  e=[dict(x,other_forage=x['other_forage']+cart[j]*8,other_water=x['other_water']+cart[j]*40) for j,x in enumerate(ext)]
  service=[tasks[j]+2*cart[j]+maxkm*10/4 for j in range(4)]
  z=support(id,e,service,cart,params.get('factor',.8))
  if not z.get('area_pass'):break
  amounts={**{'staff_'+k:v for k,v in z['own_area_components'].items()},**own};a=sum(amounts.values())
  if math.sqrt(2*a)+2<=maxkm:break
  maxkm=max(maxkm*1.25,math.sqrt(2*a)+3)
 m=dict(id=id,mode=kind,tile=site,profiles=sorted({r['profile'] for r in rr}),source_pages=sorted({r['source_page'] for r in rr}),required=req,prey=prey,fish=fish,insect_feed=insects,field=field,external_base=ext,work_base_q=tasks,route_gross_kg_q=gross,route_limit_km=maxkm,route_days_q=cart,support=z,terminal_groups=groupchecks,delivery=delivery,params=params,capital=mat,opening_floor_m2=floor,preservation=extra.get('preservation'),footprint=[],physical_hold='Separate conditional local district; compatible climate/terrain, terminal siting, protected breeder access, actual routes and recipients remain R29 physical holds; no old area credit.')
 if not z.get('area_pass'):
  m['status']='held_support_solver';models.append(m);print(id,m['status'],flush=True);return
 m['required_area_km2']=a;m['components_km2']=amounts
 if math.sqrt(2*a)+2>maxkm:
  m['status']='held_route_geometry';models.append(m);print(id,m['status'],flush=True);return
 # Capture is not automatic: named source-predators require bounded local
 # take rates; each population's allocation is independently tested, rather
 # than using an aggregate capacity across disjoint other recipients.
 checks=[]
 if delivery=='live_release' and prey:
  for rsrc in sorted({r['population_id'] for r in rr}):
   rs=[r for r in rr if r['population_id']==rsrc];n=pops[rsrc]['quantity'];qn=need(rs,M)
   for j,x in enumerate(qn):
    share=x/req[M][j] if req[M][j] else 0;cap=prey['capture_count_q'][j]*share
    # Conditional high-access release lanes; no new source group count.
    # At least half head-days eligible, finite captures per eligible day.
    c=params['captures_per_eligible_day'];avail=n*DAYS[j]*.5*c
    checks.append(dict(population_id=rsrc,quarter=j,n=n,captures=cap,available=avail,rate=c))
  if any(x['captures']>x['available']+1e-5 for x in checks):
   m.update(status='held_capture',capture_checks=checks);models.append(m);print(id,m['status'],flush=True);return
 m['capture_checks']=checks
 m['prior_capture_work_hold']='Capture bound is incremental local throughput only; actual simultaneous allocation of earlier hunting tasks and all Option A group-specific sites must be reconciled in R29.'
 # Local subparcels are explicit strips of a square, disjoint by
 # construction. Marine water separated in component labels.
 side=math.sqrt(a);x=0.;parcels=[]
 for k,v in sorted(amounts.items()):
  if v:
   end=x+v/side;parcels.append(dict(id=id+':'+k,component=k,area_km2=v,box=[x,0,end,side]));x=end
 assert near(x,side)
 if params.get('underground'):
  # R26 oxygen allowance (.015kg/m3), independent shaft pair and
  # nutrient return, no invisible energy. Included in capital/volume.
  organic=[max(ext[j]['other_crop'],gross[j]) for j in range(4)]
  air=[v*.8/.015/(d*86400)+z['cohort']['workers']*.05 for v,d in zip(organic,DAYS)]
  m['cave_air_m3_s_q']=air;m['minimum_each_shaft_m2']=max(air)
 m.update(status='conditional_expansion_numeric',expansion_district=dict(id='EXP:'+id,area_km2=a,side_km=side,local_box_km=[0,0,side,side],maximum_route_km=math.sqrt(2*a)+2,subparcels=parcels),
          water_surface_km2=sum(v for k,v in amounts.items() if k in ('nursery_water','tidal_exchange_basin')),cave_volume_m3=(floor*3+m.get('minimum_each_shaft_m2',0)*200 if params.get('underground') else 0.))
 credit(m,rr,req);models.append(m);print(id,m['status'],round(a,2),z['cohort']['residents'],flush=True)
# Each bullywug group is disjoint in V119w; no cooperation or extra
# recipient harvesting. Provider-paid unattended winter provisioning at
# the camp boundary is a reversible behaviour/access axiom. Five sector
# districts and exact group-specific demand are retained, not pooled.
br=select(['S0042'],M);bn=need(br,M);sectors=[(k,v) for k,v in sorted(B['regions'].items()) if k.startswith('bully-')]
total=sum(g['n'] for _,v in sectors for g in v['members']);assert total==3195
for key,reg in sectors:
 n=sum(g['n'] for g in reg['members']);req={M:[x*n/total for x in bn]}
 gs=[dict(pool=g['pool'],start=g['start'],n=g['n'],share=g['n']/n,original_camp=g['shore_camp_point']) for g in reg['members']]
 district('R28:'+key,br,req,'managed','tile:0253',dict(delivery='unattended_preserved_game_at_camp_boundary',factor=.8,behavior='MM p34 game and fish; skilled hunters but deplete territories and hate humans. Independently provisioned preserved game beyond protected farms, no recipient collection/negotiation or restraint assumed; preserved meat acceptance, protection and actual camp connection held.'),gs)
# Small-prey classes: explicit disjoint origin districts. Live release
# is necessary for many hunting creatures; capture capacity at producer
# release lanes is a conditional axiom, not a global placement certificate.
insect={'S0015','S0018','S0229','S0423','S0422','S0424','V49A002','V49A003','S0454','S0452','S0453','S0062','S0326','S0412','S0411','S0409','S0440','C0068'}
largein={'S0451','S0425','V49A004','S0427'}
rodent={'S0407','S0408','S0415','S0413','S0294','S0291','S0200'}
rabbit={'S0016','S0019','S0017','S0020','S0145','S0292','S0410','S0085','S0046','S0045','S0088'}
generic={'S0428','S0293','S0258','V49A001','S0441','S0442','S0448','S0068','S0386','S0487','S0486','V17A001','C0083','C0115'}
hold_profiles={'S0024','S0285','S0370','S0447'}
# Source permits captured vermin and yuan-ti leftovers; fund traps and
# direct deposition, not 56 new successful captures per histachii-day.
for tile,rr in grouped(select({'V49A009'},M)):
 district('R28:vermin:'+tile,rr,request(rr),'rodent',tile,dict(delivery='paid_terminal_vermin',factor=.8,evidence='MM p370 rats, worms, vermin and leftovers; nonmandatory rodent prey captured and delivered by separate paid producers.'))
# Dedicated live animal donors. Entire live yield removed as a conservative
# disease/mortality budget, no unused edible credit. Contact, host choice,
# safe spatial separation and actual live feeding remain R29 holds.
for pr in ('S0284','S0286','S0301'):
 for tile,rr in grouped(select({pr},M)):
  district('R28:blood:'+pr+':'+tile,rr,request(rr),'ungulate' if pr=='S0286' else 'donor',tile,dict(delivery='live_release',captures_per_eligible_day=2,blood=True,wetland=pr!='S0301',eff=.04*.85*3/6,factor=.8,evidence='MM p219 live warm-blooded prey; p233 cattle and horses permitted for werebats. 4% blood mass, 85% usable and 3MJ/kg blood vs 6MJ/kg proxy are conditional; remainder disposed separately.'))
# Explicit source-specific group classes; broad dietary diversity still
# requires nutritional composition and actual capture to be verified.
for kind,ps,rate in [('insect',insect,1500),('large_insect',largein,120),('rodent',rodent,30),('rabbit',rabbit,12),('ungulate',generic,4)]:
 rr=select(ps,M)
 for tile,rs in grouped(rr):
  # Sentient vermin hunters can receive paid live release; no extra
  # harvesting besides finite capture, no other historical stock reused.
  district('R28:'+kind+':'+tile,rs,request(rs),kind,tile,dict(delivery='live_release',captures_per_eligible_day=rate,factor=.65 if tile in ('tile:0002','tile:0007') else .8,underground=tile=='tile:0249'))
# Fruit rather than hay for grippli; other habitat-specific plant branches.
for kind,ps in [('fruit',{'S0229','S0448','S0440','C0115','S0326','S0028'}),('plant',{'S0160'}),('decay',{'V7A018','S0154','S0156'})]:
 for tile,rr in grouped(select(ps,F)):district('R28:'+kind+':'+tile,rr,request(rr),kind,tile,dict(factor=.65 if tile=='tile:0007' else .8,underground=tile=='tile:0249'))
for tile,rr in grouped(select({'S0029','C0125'},K)):district('R28:grain:'+tile,rr,request(rr),'grain',tile,dict(factor=.65,evidence='MM p19 grain/crop raids; p244 black squirrel nut/seed analogue, separately budgeted fields.'))
# Separate marine and river catchments. Source overrides incompatible
# old inland/freshwater anchor; only local conditional geometry is credited.
for kind,ps in [('marine_fish',{'S0435','S0115','V5003'}),('freshwater_fish',{'S0030'})]:
 for tile,rr in grouped(select(ps,I)):district('R28:'+kind+':'+tile,rr,request(rr),kind,tile,dict(delivery='live_aquatic_prey',factor=.8,source_habitat='separate oxygenated seawater' if kind=='marine_fish' else 'connected fresh water with at least 30ft recipient depth (MM p19; producer nursery is separate)',legacy_anchor_not_certified=True))
# Natural polar shelf witness: NPP to zooplankton to fish to seals.
# Site axiom is productive shelf with seasonal sea-ice leads (NOT pack
# ice productivity). Four trophic ledgers are separate; natural mortality,
# competition and density feedback get no food credits. No human workers
# or aquaculture imports. All output is a conditional local prey witness.
pol=select({'S0024'},M)
if pol:
 req=request(pol);food=req[M];eff=.55*.85
 st=[.35];sur=[.8,.85,.85,.85,.85,.90]
 for j in range(4):st.append(st[-1]*sur[j]*.98)
 st.append(1.)
 ma=[20.,32.,44.,60.,75.,100.];rec=.425
 pre,nat,prod=stages(st,ma,sur,rec);diff=[a-b for a,b in zip(pre,st)]
 assert min(diff)>0
 live=[v/eff for v in food];N=math.ceil(sum(live)/(dot(diff,ma)*.7));sc=lambda a:[x*N for x in a]
 focal=[x*sum(live)/dot(diff,ma) for x in diff]
 stage=phase(sc(st),sc(pre),sc(st),ma,prod*N,nat*N,sc(diff),[0.]*6,sc([x*.2 for x in diff]),focal)
 peak=dot(sc(pre),ma)+sum(live)
 # 3.5% body mass/day whole fish demand, prior diet not relaxed.
 # Fishery capacity for seals interpreted as edible fish equivalent;
 # full live fish harvest exceeds the actual requirement conservatively.
 seal_feed=[peak*.035*d for d in DAYS];fish=fishery(seal_feed,eff=.9)
 # Explicit finite oxygenated shelf area. Native fish growth and
 # maintenance energy supported by conservative primary production;
 # charge full gross dry feed-energy comparator (14MJ/kg) as trophic
 # output, rather than only net harvest. 20g C/m²/y = 20t C/km²/y.
 npp=60.;mj_c=39.;transfer=.1;season=[.02,.48,.48,.02]
 # Ecological trophic transfer is production-to-production, already
 # incorporates respiration and other trophic losses. Do NOT multiply
 # aquaculture dry feed demand by trophic loss again. Fish stage gross
 # production during ice-edge bloom funds annual live bank.
 energy=[fish['stage']['production']*6*s for s in season];available_per=npp*1000*mj_c*transfer**2
 a=max(max(v/(available_per*s) for v,s in zip(energy,season)),fish['volume_m3']/30e6,peak/500.)
 # Seal/killer whale and fish stocks not from V120j; exclusive new shelf.
 heads=sum(pops[p]['quantity'] for p in {r['population_id'] for r in pol})
 captures=[sum(focal)*v/sum(live) for v in live];avail=[heads*d*.5 for d in DAYS]
 bank=live[0];ends=[]
 for j,v in enumerate(live):
  if j==1:bank+=sum(live)
  bank-=v;ends.append(bank)
 m=dict(id='R28:polar_native_shelf',mode='native_polar',tile='tile:0007',profiles=['S0024'],required=req,support=None,footprint=[],required_area_km2=a,water_surface_km2=a,cave_volume_m3=0.,source_pages=['17'],seal=dict(stage=stage,units=N,stage_target=st,mass=ma,survival=sur,recruits_per_unit=rec,live_kg_q=live,live_open_kg=live[0],live_close_kg_q=ends,efficiency=eff,charged_peak_kg=peak,fish_feed_kg_q=seal_feed,captures_q=captures,captures_available_q=avail),fish=fish,npp_g_C_m2_y=npp,carbon_energy_MJ_kg=mj_c,transfer_per_level=transfer,season=season,fish_growth_energy_MJ_q=energy,fish_energy_capacity_MJ_km2_y=available_per,productive_depth_m=30,oxygenated_volume_m3=a*30e6,physical_hold='Exclusive new polar shelf; 60 g C/m²/year productive shelf, winter 2% and seasonal ice leads are conditional axioms; actual temperature, ice and seal access and predator coexistence remain R29 holds. No primary productivity from unassigned ocean.')
 if all(x<=y+1e-7 for x,y in zip(captures,avail)):
  side=math.sqrt(a);m.update(status='conditional_expansion_numeric',components_km2={'exclusive_polar_shelf':a},expansion_district=dict(id='EXP:'+m['id'],area_km2=a,side_km=side,local_box_km=[0,0,side,side],maximum_route_km=math.sqrt(2*a),subparcels=[dict(id=m['id']+':shelf',component='exclusive_polar_shelf',area_km2=a,box=[0,0,side,side])]))
  credit(m,pol,req)
 else:m['status']='held_capture'
 models.append(m);print(m['id'],m['status'],round(a,2),flush=True)

# Source-specific residuals that cannot be represented by generic
# managed prey. Calculate necessary conditional capacities, no credit.
for pr in sorted(hold_profiles):
 rr=select({pr});req=request(rr)
 if not rr:continue
 energy=sum(sum(v)*MJ[k] for k,v in req.items())
 h=dict(profile=pr,name=rr[0]['name'],ids=[r['id'] for r in rr],remaining_MJ=energy,required=req)
 if pr=='S0024':
  # Ringed-seal empirical analogue: late maturity and annual pup. Nine
  # stages incl adult; reference survival is stated, not observed here.
  target=[.55,.45,.37,.31,.28,.25,.23,.21,1.];ma=[20,30,40,50,60,70,80,90,100]
  # Bound from adult mortality/age structure rather than quick-reproducing ungulate.
  h.update(reason='Marine prey and ice-access seasonal capture; no seal-stock/seawater and local ice witness yet. Terrestrial forage and livestock rejected.',seal_edible_kg_y=energy/6,seal_live_kg_y=energy/6/.55,reference_protected_peak_lower_kg=(energy/6/.55)/.08,reference_net_harvest_fraction=.08,fish_feed_kg_y_lower=(energy/6/.55)/.08*.035*365,assumptions='USGS seal-centric diet; NOAA ringed seal maturation 3–9y; 8% net annual live harvest and 3.5% daily fish feed illustrative only, not established stage replacement; sensitivity .04–.12 net harvest.')
 elif pr in {'S0284','S0285','S0286','S0301'}:
  b=energy/3;live=b/(.04*.85)
  h.update(reason='MM p219 throat leech is ingested with drinking water; compatible nonmandatory live host contact, swallowing and return/replacement not demonstrated by ordinary carcass or blood stock.',blood_kg_y=b,donor_live_kg_y=live,uncredited_coproduct_kg=live-b,conditional_donor_stage=renewal('donor',[sum(need(rr,k)[j]*MJ[k] for k in MJ)/3 for j in range(4)],.04*.85))
 elif pr in ('S0154','S0156','S0370'):
  h.update(reason='MM p292 intelligence-draining roots and man-sized humanoid zombie developmental phase; eligible nonmandatory host and equivalent nutrition not demonstrated. No protected humanoid or demographic credit.',conditional_organic_dry_kg_y=energy/7/.5)
 else:
  h.update(reason='Tarrasque episodic awakening and extensive vegetation/animal consumption; tiny annual residual cannot certify entire episodic feeding event; timing and burst resource mechanism unresolved.',legacy_forage_equivalent_kg_y=energy/7,conditional_active_fraction=1/31,legacy_active_day_equivalent_kg=energy/7/(365/31),note='MM p339 active:dormant about 1:30; this is merely annualized residual concentrated in active days, no full feeding claim.')
 holds[pr]=h
# Explicit residual case for all unmet records, no silent drop.
for r in rows:
 if r['remaining_kg']<=1e-6:continue
 if r['profile'] in holds:r['binding_constraint']=holds[r['profile']]['reason']
 else:
  relevant=[m for m in models if r['profile'] in m['profiles'] and r['resource'] in m['required'] and (m['tile']==str(r['tile'] or 'unplaced') or r['profile']=='S0042')]
  r['binding_constraint']='; '.join(sorted({m['status'] for m in relevant if not m['status'].startswith('conditional_')})) or 'source-compatible producer/placement not selected; exact seasonal capacity retained'
def total(key,rkey):return sum(r[key]*MJ[r[rkey]] for r in rows)
before=total('parent_kg','parent_resource');after=total('remaining_kg','resource');new=total('credit_kg','resource');delta=sum(r['demand_delta_MJ'] for r in rows);assert near(before+delta-new,after)
residual=C.defaultdict(lambda:dict(kg=C.Counter(),quarters=C.Counter(),reasons=set(),rows=0));scope=C.defaultdict(C.Counter)
for r in rows:
 a=scope[r['scope']];a['before_MJ']+=r['parent_kg']*MJ[r['parent_resource']];a['after_MJ']+=r['remaining_kg']*MJ[r['resource']];a['new_supply_MJ']+=r['credit_kg']*MJ[r['resource']];a['delta_MJ']+=r['demand_delta_MJ']
 if r['remaining_kg']>1e-6:
  x=residual[r['profile']];x['name']=r['name'];x['kg'][r['resource']]+=r['remaining_kg'];x['quarters'][r['period']]+=r['remaining_kg']*MJ[r['resource']];x['reasons'].add(r['binding_constraint']);x['rows']+=1
for pr,x in residual.items():x['reasons']=sorted(x['reasons']);x['MJ_y']=sum(v*MJ[k] for k,v in x['kg'].items())
selected=[m for m in models if m['status'].startswith('conditional_')]
# Explicit independent breeder/support identities. Stage quantities are
# expected cohort stocks (not integer mandatory encounter counts).
stocks=[]
for m in selected:
 id=m['id']
 if m['support']:
  c=m['support']['cohort']
  for k in ('adults','children'):stocks.append(dict(id='SUPPORT:'+id+':'+('adult' if k=='adults' else 'child'),model=id,kind='additional_human',stage=k,opening_quantity=c[k],protected=True))
 for k in ('prey','fish','insect_feed','seal'):
  x=m.get(k)
  if not x:continue
  st=x['cycles'][0] if 'cycles' in x else x['stage']
  for j,n in enumerate(st['opening']):
   stocks.append(dict(id='SUPPORT:'+id+':'+k+':stage:'+str(j),model=id,kind=k,stage=j,opening_quantity=n,unit='expected_individuals',protected=True))
assert len({x['id'] for x in stocks})==len(stocks) and not set(x['id'] for x in stocks)&set(pops)
area=sum(m['required_area_km2'] for m in selected);water=sum(m['water_surface_km2'] for m in selected)
surface=P['conditional_surface_if_expanded_km2']+area
kg=C.Counter()
for r in rows:kg[r['resource']]+=r['remaining_kg']
manifest=dict(version='V121j',parent='86c5ce86758b533f0617ee08559427619c2ff403',active=False,baseline_changed=False,global_feasible=False,physical_global_verified=False,source_sha256=P['source_sha256'],input_sha256={n:sha(n) for n in ['v121i_specialized_detail.json.gz','v121e_physiology_detail.json.gz','v121b_prey_detail.json.gz','v120t_resource_closure_ledger.json.gz','v119w_mandatory_census.json','v120h_global_audit.json.gz']},surface_km2=P['surface_km2'],radius_km=P['radius_km'],gravity_g=1,rows=len(rows),positive_before=sum(r['parent_kg']>1e-6 for r in rows),parent_MJ=before,new_supply_MJ=new,demand_delta_MJ=delta,remaining_MJ=after,remaining_kg=kg,scope_totals=scope,positive_after=sum(r['remaining_kg']>1e-6 for r in rows),remaining_profiles=len(residual),model_count=len(models),selected_count=len(selected),new_expansion_area_km2=area,new_water_surface_km2=water,new_land_surface_km2=area-water,additional_cave_volume_m3=sum(m['cave_volume_m3'] for m in selected),new_support_residents=sum(m['support']['cohort']['residents'] for m in selected if m['support']),conditional_surface_if_expanded_km2=surface,conditional_radius_if_expanded_km=math.sqrt(surface/(4*math.pi)),inherited_planar_area_km2=P['planar_area_km2'],special_refs=P['special_refs'],physical_refs=P['physical_refs'],hold_refs=P['hold_refs'])
detail=dict(manifest,evidence_index=[
 {'source':'authorized MM2E 1994','pages':[15,16,17,18,19,34,56,120,121,123,124,180,219,226,233,242,244,259,291,292,326,334,339,340,345,354,370],'role':'source ecology, not measured numerical rates'},
 {'source':'Lent et al., Ingestive behaviour and physiology of the medicinal leech (1988)','url':'https://pubmed.ncbi.nlm.nih.gov/3209972/','role':'measured meal mass, 8.4–9.7g; four meals/year assumption'},
 {'source':'May Salivary Gland Secretory Proteins from Hematophagous Leeches (2013)','url':'https://pmc.ncbi.nlm.nih.gov/articles/PMC3776796/','role':'multi-month digestion, not feeding rate'},
 {'source':'USGS Polar bear foraging behavior','url':'https://www.usgs.gov/publications/polar-bear-foraging-behavior','role':'seal and ice access analogy'},
 {'source':'NOAA Ringed Seal: Science','url':'https://www.fisheries.noaa.gov/species/ringed-seal/science','role':'maturation and ice nursery analogue'},
 {'source':'AMAP Arctic phytoplankton production table','url':'https://www.amap.no/documents/download/90/inline#page=15','role':'Alaskan coastal shelf 60g C/m²/y analogue; conditional local rate not central pack ice'},
 {'source':'FAO Edible insects (2013)','url':'https://www.fao.org/3/i3253e/i3253e.pdf','role':'feed conversion analogue; model conservative 5kg feed/kg gross growth plus maintenance'}
 ],calibrations=cal,support_stock_register=stocks,rows_register=rows,models=models,residual_by_profile=residual,mechanism_holds=holds,owner_system=P['owner_system'],nonordinary_index=P['nonordinary_index'],nonordinary=P['nonordinary'],source_special_review_index=P['source_special_review_index'],source_special_route_index=P['source_special_route_index'],inherited_hold_index=P['inherited_hold_index'],inherited_dependency_ids=P['inherited_dependency_ids'])
data=gzip.compress(json.dumps(detail,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0);manifest['detail_sha256']=hashlib.sha256(data).hexdigest()
for n,b in [('v121j_ordinary_detail.json.gz',data),('v121j_ordinary_candidate.json',(json.dumps(manifest,indent=2,sort_keys=True)+'\n').encode())]:
 if '--write' in sys.argv:(R/n).write_bytes(b)
 else:assert (R/n).read_bytes()==b,n
print(json.dumps(manifest,indent=2),flush=True)
