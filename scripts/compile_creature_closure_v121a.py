"""R19 bounded conditional native producers; no active baseline/physical credit."""
import collections as C, gzip, hashlib, json, math
from pathlib import Path
from compile_terrestrial_candidate_v120k import stages, phase
R=Path('research/reconciliation')
def read(n):
 p=R/n;return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def sha(n):return hashlib.sha256((R/n).read_bytes()).hexdigest()
def pack(x):return gzip.compress(json.dumps(x,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0)
def close(a,b):return math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-4)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
PARENT='v120z_ordinary_detail.json.gz'; GEO='v120y_physical_geometry.json.gz'; LEDGER='v120t_resource_closure_ledger.json.gz'
D=read(PARENT);G=read(GEO);B=read(LEDGER)
T={t['tile_id']:t for t in G['tiles']};P={p['id']:p for p in G['placements']}
AN='RES:animal_edible';F='RES:forage_dry';CROP='RES:crop_dry';FI='RES:fish_edible'
ENERGY={AN:6,F:7,CROP:14,FI:5};DAYS=[91,91,91,92]
SRC={'bullywug':'MM2E p34: hunts fish and other game; destructive depletion and movement explicitly retained as behavioural hold.',
 'death_dog':'MM2E p57: carnivorous pack hunter; forage proxy retyped to meat on equal inherited gross-energy basis.',
 'tasloi':'MM2E p340: omnivorous, prefers flesh, arboreal villages; distinct plant gathering and animal prey, no blanket diet switch.',
 'cave':'MM2E pp153,174,298,300: selected omnivores, quaggoth hunters, osquip carnivore; surface feeding cave-associated prey and plant delivery are conditional, no underground primary production assumed.',
 'giants':'MM2E p133 cyclopskin omnivore; p145 stone giant requires fresh food and consumes fresh meat, herds and dairy. Fish is not mandatory. Separate native ungulate prey, no mandatory goat identity used.',
 'astral':'MM2E pp153–154: githyanki farmers cultivate fungi and plants without sunlight in artificial chambers and aquatic gardens; substrate, energy, yield and water renewal unquantified.',
 'githzerai':'MM2E pp155–156: Prime fortress distinct from Limbo settlements; no transfer of the already funded Limbo budget.',
 'kuotoa':'MM2E pp215–216: underground aquatic habitat; no compatible verified basin assigned.',
 'analogue':'V119b nutrient density and desert/warm forage comparator; V120k stages/phase; R18 fish recruitment and access. R19 rates are exploratory bounded analogues, not measured or source-mandated.'}
# all old obligations retained, including the zero-remnant index rows
index=[]; per=C.defaultdict(list); by_id={}
for row in D['residual_index']:
 r=dict(row); old=r['R18_remaining_kg'];pr=r['profile'];res=r['resource'];new=AN if pr=='S0089' and res==F else res
 r.update(R19_original_kg=old,R19_resource=new,R19_required_kg=old*ENERGY[res]/ENERGY[new],R19_credit_kg=0.,R19_allocations=[],R19_reason='no compatible new local mechanism demonstrated')
 if new!=res:r['R19_reason']='carnivore diet correction; replacement animal food is still owed'
 r['R19_remaining_kg']=r['R19_required_kg']; r['placement_tile']=P.get(r['population_id'],{}).get('tile')
 r['habitat']=P.get(r['population_id'],{}).get('habitat_id','planar or unplaced')
 index.append(r);by_id[r['id']]=r;per[int(r['period'][-1])-1].append(r)
# verify repeating parent deficit; all historical allocations retained, no use of unidentified prey stocks.
def norm(s):return s.replace('Y0','Y#').replace('Y1','Y#').replace('Y2','Y#')
orig={(x['id'],d['id']):d for x in B['periods'] for d in x['demands']}
pair={(i%4,norm(d['id']),d['population_id'],d['resource_id']):{} for i,p in enumerate(B['periods']) for d in p['demands']}
for i,p in enumerate(B['periods']):
 for d in p['demands']:pair[i%4,norm(d['id']),d['population_id'],d['resource_id']][i//4]=d
def repeatable(r,q):
 p=pair.get((q,norm(r['id']),r['population_id'],r['resource']),{})
 return len(p)==2 and close(p[0]['unmet'],p[1]['unmet'])
def selected(q,profiles,tile,res):
 return [r for r in per[q] if r['profile'] in profiles and r['placement_tile']==tile and r['R19_resource']==res and r['R19_remaining_kg']>1e-7 and repeatable(r,q)]
def area(box):return G['surface_km2']*(box[2]-box[0])*(box[3]-box[1])
def boxpart(tile,lo,hi,yfraction=1.,center=.5):
 a,b,c,d=T[tile]['box'];yy=b+(d-b)*center;h=(d-b)*yfraction/2
 return [a+(c-a)*lo,yy-h,a+(c-a)*hi,yy+h]
def distance(a,b):
 la,lb=(math.asin(2*p[1]-1) for p in (a,b))
 return G['radius_km']*(abs(la-lb)+2*math.pi*abs(a[0]-b[0])*max(math.cos(la),math.cos(lb),1e-6))
def maxdist(box,rows):
 return max((distance(P[r['population_id']]['point'],[x,y]) for r in rows for x in (box[0],box[2]) for y in (box[1],box[3])),default=0)
def overlap(a,b):return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))
# Existing satisfied food is conservatively charged to the same native workers even when it may be externally delivered.
# 50% duty participation is a conditional ceiling, only 1/2 of those days assigned to foraging.
# Local seasonal rotation: one round-trip per quarter per participant, 20 km/day, residual work days only.
labour_used=C.Counter()
def available(rows,q,dist):
 ids=sorted({r['population_id'] for r in rows}); caps={}
 for id in ids:
  n=P[id]['quantity']; prior=0.
  for d in B['periods'][q]['demands']:
   if d['population_id']!=id:continue
   if d['resource_id'] in (AN,FI):prior+=d['satisfied']/(8*.65)
   if d['resource_id'] in (F,CROP):prior+=d['satisfied']/5
  # R18 prior fish replacements are not again added to the already booked quota.
  eligible=.5*n; rotation=eligible*math.ceil(2*dist/20)
  free=max(0,eligible*DAYS[q]*.5-prior-rotation-labour_used[id,q])
  caps[id]=dict(available=free,eligible=eligible,prior_days=prior,rotation_days=rotation)
 return caps
def distribute(rows,q,net_kg,actual_res,rate_days_per_kg,caps,domain):
 # equal proportional allocation by residual energy; per-pool explicit work cap
 by=C.defaultdict(list)
 for r in rows:by[r['population_id']].append(r)
 total=sum(r['R19_remaining_kg']*ENERGY[r['R19_resource']]/ENERGY[actual_res] for r in rows)
 used=0.;alloc=[]
 for id,rr in sorted(by.items()):
  demand=sum(r['R19_remaining_kg']*ENERGY[r['R19_resource']]/ENERGY[actual_res] for r in rr)
  take=min(demand,net_kg*demand/total if total else 0,caps[id]['available']/rate_days_per_kg)
  for r in rr:
   required=r['R19_remaining_kg']*ENERGY[r['R19_resource']]/ENERGY[actual_res]
   k=take*required/demand if demand else 0
   credit=k*ENERGY[actual_res]/ENERGY[r['R19_resource']]
   if credit<=1e-9:continue
   r['R19_remaining_kg']=max(0,r['R19_remaining_kg']-credit);r['R19_credit_kg']+=credit
   rec=dict(row=r['id'],population_id=id,actual_resource=actual_res,actual_kg=k,credit_kg=credit,days=k*rate_days_per_kg)
   r['R19_allocations'].append(dict(domain=domain,**rec));r['R19_reason']='conditional local energy-equivalent supply; nutritional and physical access holds remain' if r['R19_remaining_kg']<1e-7 else 'partial conditional local supply; finite access, yield or labour binds'
   alloc.append(rec)
  labour_used[id,q]+=take*rate_days_per_kg+(caps[id]['rotation_days'] if take>0 else 0);used+=take
 return used,alloc
domains=[]
def new_domain(name,tile,box,kind,src,profile,res):
 assert area(box)>0
 assert overlap(box,T[tile]['box'])*G['surface_km2']>=area(box)-1e-5
 assert all(not overlap(box,x['box']) for x in domains if x['tile']==tile)
 if T[tile]['medium']=='land':assert not any(x['tile']==tile for x in D['land_uses']+G['land_uses'])
 h=dict(id='R19:'+name,tile=tile,box=box,area_km2=area(box),kind=kind,source=src,profiles=profile,actual_resource=res,quarters=[],area_credit_km2=0.,physical_verified=False)
 domains.append(h);return h
# Miniature stage fixture before scaling; malformed harvest must fail.
pre,nat,prod=stages([20,40],[.5,2],[.75,.90],24);sur=[a-b for a,b in zip(pre,[20,40])]
assert phase([20,40],pre,[20,40],[.5,2],prod,nat,sur,[a*.5 for a in sur],[0,0],[a*.2 for a in sur])['closing']==[20,40]
try:phase([20,40],pre,[20,40],[.5,2],prod,nat,sur,[0,0],[0,0],[a+1 for a in sur])
except AssertionError:pass
else:raise AssertionError('overharvest fixture')
def prey(name,tile,box,profiles,receiver,src,density,forage,season,access,water_mm,breeding=(1.2,1.2,1.2,1.2),seasonal=False,annual_ungulate=False,demand_res=AN):
 h=new_domain(name,tile,box,'prey',src,profiles,AN);a=h['area_km2'];mass=[20.,45.] if annual_ungulate else [.5,2.]
 h['assumptions']=dict(seasonal_breeding=seasonal,annual_ungulate=annual_ungulate,density=density,masses_kg=mass,quarterly_survival=[.75,.9],recruits_per_female=breeding,forage_dry_kg_km2_y=forage,forage_season=season,forage_access=.75,forage_competitor_fraction=.4,water_mm_y=water_mm,water_usable_fraction=.1,prey_feed_kg_dry_per_live_kg_day=.025,prey_water_l_livekg_day=.05,competition_surplus_fraction=.5,access=access,live_capture_kg_per_day=8,edible_fraction=.65,handling_loss_fraction=.1,extra_work_MJ_day=2.5)
 # first screen all quarters for feed/water/replacement (conditional rates).
 cycle=[[.5,2],[0,2],[1.6,1.8],[2,2],[.5,2]] if seasonal else [[1,2]]*5
 h['assumptions']['stage_cycle_per_density']=cycle
 if seasonal:h['assumptions'].update(recruits_per_female=None,seasonal_birth_rule='1.2 times desired ending juvenile stage; zero winter births')
 if annual_ungulate:
  # Spring annual birth/maturation pulse; retain an intact breeding stock.
  target_ann=[density*a,density*2*a]
  peak,annual_nat,annual_prod=stages(target_ann,mass,[.7,.9],target_ann[-1]*.5*1.5)
  annual_sur=[v-t for v,t in zip(peak,target_ann)]
  assert min(annual_sur)>=0
  h['assumptions'].update(quarterly_survival=None,recruits_per_female=None,stage_cycle_per_density=None,annual_survival=[.7,.9],recruits_per_female_y=1.5,surplus_harvest_season=[0,.30,.35,.35])
  cur=target_ann.copy()
 for q in range(4):
  opening=[n*density*a for n in cycle[q]];target=[n*density*a for n in cycle[q+1]]
  recruit=target[0] if seasonal else opening[-1]*.5*breeding[q]
  # Temperate breeding is seasonal, including no winter birth pulse; reserve young/adult survivors.
  if seasonal:recruit*=1.2
  pre,nat,prod=stages(opening,mass,[.75,.9],recruit)
  sur=[max(0,x-y) for x,y in zip(pre,target)]
  if annual_ungulate:
   opening=cur.copy();target=target_ann.copy()
   pre=peak.copy() if q==1 else opening.copy();nat=annual_nat if q==1 else 0;prod=annual_prod if q==1 else 0
   sur=[v*[0,.30,.35,.35][q] for v in annual_sur]
  assert all(x+1e-7>=y for x,y in zip(pre,target))
  gross=a*forage*season[q];feed=dot(pre,mass)*.025*DAYS[q];water=dot(pre,mass)*.05*DAYS[q]
  available_feed=gross*.6*.75;water_production=a*water_mm*1e6*season[q]*.1
  assert feed<=available_feed and water<=water_production,(name,q,feed,available_feed)
  rows=selected(q,profiles,receiver,demand_res);dist=maxdist(box,rows);caps=available(rows,q,dist)
  catch_cap=dot(sur,mass)*.5*access[q];net_per_live=.65*.9-2.5/8/6
  used,alloc=distribute(rows,q,catch_cap*net_per_live,AN,1/(8*net_per_live),caps,h['id'])
  catch=used/net_per_live;frac=catch/dot(sur,mass) if dot(sur,mass) else 0
  ph=phase(opening,pre,target,mass,prod,nat,sur,[s*.5 for s in sur],[0,0],[s*frac for s in sur]);cur=ph['closing'].copy()
  h['quarters'].append(dict(quarter=q,stage=ph,opening_live_kg=dot(opening,mass),closing_live_kg=dot(ph['closing'],mass),production_live_kg=prod,natural_live_kg=nat,competing_live_kg=dot(ph['competition'],mass),expiry_live_kg=dot(ph['density_loss'],mass),catch_live_kg=catch,edible_yield=.65,handling_loss_kg=catch*.65*.1,work_food_kg=catch/8*2.5/6,delivered_kg=used,allocations=alloc,forage_production_kg=gross,forage_competing_kg=gross*.4,forage_consumed_kg=feed,forage_expired_kg=gross*.6-feed,water_production_l=water_production,water_consumed_l=water,water_expired_l=water_production-water,access_cap_live_kg=catch_cap,labour=caps,collection_km=dist))
 return h
def plants(name,tile,box,profiles,receiver,src,yield_y,season,access,res=F):
 h=new_domain(name,tile,box,'plants',src,profiles,F);a=h['area_km2']
 h['assumptions']=dict(edible_dry_kg_km2_y=yield_y,season=season,access=access,competition=.5,collection_dry_kg_day=5,handling_loss=.1,extra_work_MJ_day=2.5)
 for q in range(4):
  rows=selected(q,profiles,receiver,res);dist=maxdist(box,rows);caps=available(rows,q,dist)
  gross=a*yield_y*season[q];net_per=.9-2.5/5/7
  used,alloc=distribute(rows,q,gross*.5*access[q]*net_per,F,1/(5*net_per),caps,h['id'])
  picked=used/net_per
  h['quarters'].append(dict(quarter=q,production_kg=gross,competing_kg=gross*.5,harvest_kg=picked,expiry_kg=gross*.5-picked,handling_loss_kg=picked*.1,work_food_kg=picked/5*2.5/7,delivered_kg=used,allocations=alloc,collection_km=dist,labour=caps))
 return h
# R18 fish access slice is immutable. Additional slice is geographically disjoint
# and only uses remaining expiry under the same density, recruitment and prior harvest.
site=D['fish_access']['intensified_existing_fishery_alternatives'][1]['sites'][0]
box=[.478,site['box'][1],site['box'][0],site['box'][3]]
assert not overlap(box,site['box'])
h=new_domain('western-fish','tile:0253',box,'fish','bullywug',['S0042'],FI);a=h['area_km2'];scale=a/site['area_km2']
h['assumptions']=dict(R18_slice=site['box'],old_account='R9:fish:temperate_freshwater',oxygenated_volume_m3=a*15e6,productive_volume_m3=a*10e6,access_ceiling=.9,edible_fraction=.65,handling_loss=.1,catch_kg_per_day=8,extra_work_MJ_day=2.5)
for q,z in enumerate(site['quarters']):
 rows=selected(q,['S0042'],'tile:0253',AN);dist=maxdist(box,rows);caps=available(rows,q,dist)
 catch_cap=min(z['expiry_before_live_kg']*scale,a*z['available_live_per_km2']*(.9-z['old_access']))
 net_per=.65*.9-2.5/8/5
 used,alloc=distribute(rows,q,catch_cap*net_per,FI,1/(8*net_per),caps,h['id']);catch=used/net_per
 h['quarters'].append(dict(quarter=q,opening_live_kg=z['opening_live_kg']*scale,closing_live_kg=z['closing_live_kg']*scale,production_live_kg=z['recruit_live_kg']*scale,natural_live_kg=z['mortality_live_kg']*scale,competing_live_kg=z['competing_live_kg']*scale,old_harvest_live_kg=z['old_harvest_live_kg']*scale,expiry_live_kg=z['expiry_before_live_kg']*scale-catch,catch_live_kg=catch,edible_yield=.65,handling_loss_kg=catch*.65*.1,work_food_kg=catch/8*2.5/5,delivered_kg=used,allocations=alloc,access_cap_live_kg=catch_cap,collection_km=dist,labour=caps))
# Explicit land subparcels, no crop clearance or additional world area.
prey('wetland-game','tile:0261',boxpart('tile:0261',.20,.48),['S0042'],'tile:0253','bullywug',75,45000,[.15,.25,.35,.25],[.45,.6,.65,.5],100,seasonal=True)
prey('desert-game','tile:0201',boxpart('tile:0201',.15,.85,.65),['S0089'],'tile:0201','death_dog',12,4000,[.2,.3,.3,.2],[.4,.55,.35,.45],5)
plants('island-edible-plants','tile:0220',boxpart('tile:0220',0,.55),['S0448'],'tile:0220','tasloi',1300,[.23,.27,.27,.23],[.70,.8,.75,.65])
prey('island-game','tile:0220',boxpart('tile:0220',.55,1),['S0448'],'tile:0220','tasloi',100,60000,[.23,.27,.27,.23],[.5,.6,.65,.55],120)
prey('cave-edge-game','tile:0249',boxpart('tile:0249',.1,.5,.35),['S0385','V7A012','S0226','S0224','S0131','S0287'],'tile:0249','cave',45,22000,[.13,.27,.35,.25],[.20,.30,.35,.25],60,seasonal=True)
# Prime fortress: not a Limbo crop obligation. Native edible plant comparator at 7 MJ/kg vs crop 14;
# retain separate plant and prey lanes plus each existing adult's limited collection time.
plants('prime-fortress-plants','tile:0522',boxpart('tile:0522',0,.55),['S0192'],'tile:0522','githzerai',700,[.12,.27,.36,.25],[.55,.7,.75,.6],res=CROP)
prey('giant-mountain-ungulates','tile:0481',boxpart('tile:0481',0,1),['S0186','S0173'],'tile:0481','giants',4,26000,[.18,.25,.32,.25],[0,.5,.6,.6],60,annual_ungulate=True,demand_res=FI)
prey('prime-fortress-game','tile:0522',boxpart('tile:0522',.55,1),['S0192'],'tile:0522','githzerai',35,18000,[.16,.25,.34,.25],[.35,.45,.5,.4],70,seasonal=True)
# No crop/planar credit without actual mechanism. Conditional lower bounds for native chambers
# and cave ponds, not arbitrary self-sustaining magic. Keep exact Prime/plane placements.
planar=[]
for r in index:
 if r['R19_required_kg']>0 and r['profile'] in ('S0191','S0192') and r['resource']==CROP:
  p=P.get(r['population_id'],{});planar.append(dict(row=r['id'],population_id=r['population_id'],location='Astral' if r['profile']=='S0191' and p.get('tile') is None else 'Prime',crop_kg=r['R19_remaining_kg'],conditional_credit_kg=r['R19_credit_kg'],energy_MJ=r['R19_remaining_kg']*14))
astral=sum(x['crop_kg'] for x in planar if x['location']=='Astral')
bounds=dict(astral=dict(crop_proxy_kg_y=astral,fungal_dry_energy_MJ_kg_assumed=10,edible_dry_kg_y=astral*1.4,dry_substrate_kg_y_at_yield_0_2=astral*7,dry_substrate_kg_y_at_yield_0_1=astral*14,chamber_floor_m2_at_5kg_m2_y=astral*1.4/5,water_l_y_at_10L_kg=astral*14,credit_kg=0,hold='p153–154 native cultivation established; finite carbon/energy, water, crop quality and associated animal supply unknown. No transfer from Prime or Limbo.'),
 prime_gith=dict(crop_proxy_kg_y=sum(x['crop_kg'] for x in planar if x['location']=='Prime'),credit_kg=sum(r['R19_credit_kg'] for r in index if r['profile'] in ('S0191','S0192') and r['resource']==CROP),hold='Prime fortress populations not extraplanar; local producer and access held. Limbo not charged twice.'))
kuo=sum(r['R19_remaining_kg'] for r in index if r['profile']=='S0279' and r['resource']==AN)
bounds['kuo_toa']=dict(animal_kg_y=kuo,fish_energy_equiv_kg_y=kuo*6/5,conditional_area_km2_at_50kg_edible_km2_y=kuo*6/5/50,productive_volume_m3_at_10m=kuo*6/5/50*10e6,oxygenated_volume_m3_at_15m=kuo*6/5/50*15e6,organic_input_and_oxygen='unfunded; no cave water-column or throughflow certificate, no fish credit',credit_kg=0)
# Rank all residuals by creature, habitat and resource; preserve stable row IDs.
rank=C.defaultdict(lambda:dict(original_kg=0.,corrected_kg=0.,credit_kg=0.,remaining_kg=0.,rows=[],constraints=set()))
before=C.Counter();corrected=C.Counter();credits=C.Counter();remaining=C.Counter()
for r in index:
 old,new=r['resource'],r['R19_resource'];before[old]+=r['R19_original_kg'];corrected[new]+=r['R19_required_kg'];credits[new]+=r['R19_credit_kg'];remaining[new]+=r['R19_remaining_kg']
 if r['R19_original_kg']:
  v=rank[r['profile'],r['habitat'],r['placement_tile'],new];v['original_kg']+=r['R19_original_kg'];v['corrected_kg']+=r['R19_required_kg'];v['credit_kg']+=r['R19_credit_kg'];v['remaining_kg']+=r['R19_remaining_kg'];v['rows'].append(r['id']);v['constraints'].add(r['R19_reason']+'; '+r.get('R18_reason',''))
assert all(close(before[k],D['ordinary_conditional_remaining_kg_y'][k]) for k in before)
assert close(sum(before[k]*ENERGY[k] for k in before),sum(corrected[k]*ENERGY[k] for k in corrected))
ranked=[dict(profile=k[0],habitat=k[1],tile=k[2],resource=k[3],**{**v,'constraints':sorted(v['constraints'])}) for k,v in sorted(rank.items(),key=lambda x:(-x[1]['remaining_kg'],str(x[0])))]
# Explicit stock footprint and sensitivity: thresholds on catch caps, not a
# new run or an implicit acreage credit. Lower access cannot improve a deficit.
for h in domains:
 h['opening_support_prey_equivalent_head']=sum(h['quarters'][0]['stage']['opening']) if h['kind']=='prey' else None
 h['max_season_support_prey_equivalent_head']=max(sum(q['stage']['pre']) for q in h['quarters']) if h['kind']=='prey' else None
 h['conditional_supply_kg_y']=sum(q['delivered_kg'] for q in h['quarters'])
 h['capture_sensitivity_20pct_lower_access_upper_kg_y']=sum(min(q['delivered_kg'],q.get('access_cap_live_kg',0)*.8*(.65*.9-2.5/8/ENERGY[h['actual_resource']])) if h['kind']!='plants' else min(q['delivered_kg'],q['production_kg']*.5*h['assumptions']['access'][q['quarter']]*.8*(.9-2.5/5/7)) for q in h['quarters'])
detail=dict(version='V121a',parent='V120z',source_sha256=D['authorized_primary_source_sha256'],input_sha256={n:sha(n) for n in (PARENT,GEO,LEDGER,'v120z_fish_replay.json')},evidence=SRC,energy_MJ_per_kg=ENERGY,surface_km2=G['surface_km2'],radius_km=G['radius_km'],gravity_g=1,active=False,baseline_changed=False,physical_verified=False,global_feasible=False,domains=domains,residual_index=index,ranked=ranked,planar_crop_rows=planar,analytical_bounds=bounds,before_kg=before,corrected_required_kg=corrected,conditional_credit_kg=credits,remaining_kg=remaining,additional_surface_km2=0,additional_humans=0,additional_managed_livestock=0,conditional_new_wild_support_equivalent_opening_head=sum(h['opening_support_prey_equivalent_head'] or 0 for h in domains),conditional_used_native_land_km2=sum(h['area_km2'] for h in domains if h['kind']!='fish'),conditional_reused_freshwater_km2=sum(h['area_km2'] for h in domains if h['kind']=='fish'),existing_access_witness_kg_y=D['fish_access']['conditional_numeric_access_kg_y'],risk='All additional harvests are conditional and do not demonstrate terminal receipt, nutritional adequacy, compatibility with unquantified competitors, or consumer demographic renewal.')
out=R/'v121a_creature_detail.json.gz';blob=pack(detail)
if '--write' in __import__('sys').argv:out.write_bytes(blob)
else:assert out.read_bytes()==blob
manifest={k:detail[k] for k in ('version','parent','source_sha256','input_sha256','surface_km2','radius_km','gravity_g','active','baseline_changed','physical_verified','global_feasible','before_kg','corrected_required_kg','conditional_credit_kg','remaining_kg','additional_surface_km2','additional_humans','additional_managed_livestock','conditional_new_wild_support_equivalent_opening_head','conditional_used_native_land_km2','conditional_reused_freshwater_km2','existing_access_witness_kg_y','analytical_bounds')}
manifest.update(detail='research/reconciliation/v121a_creature_detail.json.gz',detail_sha256=hashlib.sha256(blob).hexdigest(),replay='research/reconciliation/v121a_creature_replay.json',indexed_rows=len(index),credited_rows=sum(x['R19_credit_kg']>0 for x in index),conditionally_closed_rows=sum(x['R19_credit_kg']>0 and x['R19_remaining_kg']<.01 for x in index),domains=[{k:h[k] for k in ('id','tile','area_km2','conditional_supply_kg_y','capture_sensitivity_20pct_lower_access_upper_kg_y','opening_support_prey_equivalent_head','max_season_support_prey_equivalent_head')} for h in domains])
mf=R/'v121a_creature_candidate.json';txt=json.dumps(manifest,indent=2,sort_keys=True)+'\n'
if '--write' in __import__('sys').argv:mf.write_text(txt)
else:assert mf.read_text()==txt
print('corrected',dict(corrected));print('credits',dict(credits));print('remaining',dict(remaining))
for h in domains:print(h['id'],h['area_km2'],sum(q['delivered_kg'] for q in h['quarters']),max(q['collection_km'] for q in h['quarters']))
