"""R22: a separate demand-first conditional overlay. No changes to mandatory census or prior credit."""
import collections as C,csv,gzip,hashlib,json,math,sys
from pathlib import Path
from scipy.optimize import linprog
from compile_terrestrial_candidate_v120k import stages,phase
from physical_supply_v120x import candidate
R=Path('research/reconciliation')
def read(f):
 p=R/f;return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def sha(f):return hashlib.sha256((R/f).read_bytes()).hexdigest()
def pack(x):return gzip.compress(json.dumps(x,sort_keys=True,separators=(',',':'),allow_nan=False,default=lambda o:o.item()).encode(),mtime=0)
def close(a,b):return math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-4)
files=['v121c_subterranean_detail.json.gz','v121b_prey_detail.json.gz','v121a_creature_detail.json.gz','v120z_ordinary_detail.json.gz','v120y_physical_detail.json.gz','v120y_physical_geometry.json.gz','v120h_global_ledger.json.gz','v120h_global_audit.json.gz','v120t_resource_closure_ledger.json.gz']
D,B,A,Z,Y,G,H,HA,T=map(read,files)
E=A['energy_MJ_per_kg']; M='RES:animal_edible';F='RES:forage_dry';CROP='RES:crop_dry';FI='RES:fish_edible'; DAYS=[91,91,91,92]
cat={x['stat_id']:dict(name=x['name'],page=x['printed_page'],diet=x['diet_value'],terrain=x['habitat_value']) for x in csv.DictReader(open('data/full_profiles.csv'))}
cat.update({x['compact_id']:dict(name=x['creature_or_variant'],page=x['printed_page'],diet=x['diet'],terrain=x['climate_terrain']) for x in csv.DictReader(open('data/compact_profiles.csv'))})
for x in csv.DictReader(open('data/population_units.csv')):cat.setdefault(x['record_id'],dict(name=x['creature'],page=x['printed_page'],diet='',terrain=''))
cat['V7A012'].update(diet='Carnivore',terrain='Subterranean')
P={x['id']:x for x in G['placements']};tiles={x['tile_id']:x for x in G['tiles']};surface=G['surface_km2']
q=lambda r:int(r['period'][-1])-1
# Prose checked against authorized printed pages, not fresh table image transcription.
# Only named retypings with diet evidence; no wholesale convert every carnivore to interchangeable flesh.
cat_ids='S0044 S0047 S0048 S0049 S0051 S0052'.split()
retype={p:{F:M,CROP:M} for p in cat_ids}
retype.update({'S0016':{F:M},'S0173':{FI:M},'S0174':{FI:M},'S0186':{FI:M},'S0227':{FI:M},'S0001':{FI:M},'S0085':{FI:M}})
evidence={
 'cats':'MM p36 great cats strictly carnivorous, land game. Inherited printed table and new extracted prose; equal-energy retyping.',
 'S0016':'MM p15 large bats explicitly carnivorous variety in prose despite table omnivore; new extracted prose.',
 'S0173':'MM p133 enjoys varied flesh and plants, flesh preferred; fish not necessary.',
 'S0174':'MM p133 cyclops eats flesh and plants; fish proxy conditional terrestrial animal alternative.',
 'S0186':'MM p145 only fresh food, goats and fresh flesh; fish not mandatory. No stored meat substitution.',
 'S0227':'MM p178 horse-kind prey preference; not fish. Additional ungulate prey only if compatible, no compulsory horse debit.',
 'S0001':'MM p5 mountain hunter; terrestrial prey comparator, fish not explicitly necessary.',
 'S0085':'MM p56 historical land carnivore table; retained as alternative only (not freshly checked).',
 'S0015':'MM p15 ordinary bat mouse-like body; many species insect/fruit. Physiological proxy still mixed; no universal insect-only conversion.',
 'V7A012':'MM p300 small-dog-sized rodent; inherited carnivore; conservative mammal upper analogue.',
 'V49A005':'MM p364 typical long body, some adults much larger; mass, activity and stage uncertain.',
 'S0363':'MM p290 long fasting and food storage; young fungi and adults ambush; no verified age partition/rate.',
 'S0466':'MM p352 large deep-cave carnivore; source prey types, no verified mass or rate.',
 'S0042':'MM p34 fish and game, depletes supplies then migrates; no assumed voluntary harvest limit.',
 'S0279':'MM pp215–216 flesh preferred, fungi/kelp supplements, aquatic stages; finite cave energy.',
 'S0191':'MM pp153–154 cultivation in enclosed Astral chambers; finite illumination/nutrients held.'}
# S0085 historical text alone insufficient for retyping; retain alternative only.
retype.pop('S0085')
for pr in cat_ids:evidence[pr]=evidence['cats']
# One reusable allometry, deliberately conservative upper gross energy proxy. Fantasy
# morphology classes are conditional and large/cave uncertainty not reduced.
mass_classes={
 'S0015':('small_flying_mammal',.02,.10,3.,True),
 'V7A012':('small_terrestrial_mammal',5.,15.,3.,True),
 'S0016':('large_flying_mammal',5.,25.,4.,False),
 'S0017':('huge_flying_mammal',50.,180.,4.,False),
 'S0042':('active_amphibious_humanoid',35.,90.,3.,False),
 'S0279':('active_amphibious_humanoid',45.,90.,3.,False),
 'S0385':('terrestrial_mammal_like',60.,130.,3.,False),
 'S0186':('giant_mammal_like',4082.,4082.,3.,False),
 'S0173':('giant_mammal_like',159.,159.,3.,False),
 'S0227':('large_flying_mammal',450.,650.,4.,False),
 'V49A005':('giant_burrowing_ectotherm_or_endotherm',3500.,50000.,3.,False),
 'S0363':('ambush_ectotherm_or_endotherm',20.,200.,3.,False),
 'S0466':('large_burrowing_endotherm_or_ectotherm',200.,600.,3.,False)}
# Full original resource requirements, not residual as if complete ration.
full=C.Counter()
for i,per in enumerate(H['periods'][4:8]):
 for d in per['demands']:
  if d['resource_id'] in E and d['required'] is not None:full[d['population_id'],i]+=d['required']*E[d['resource_id']]
audit_pools={x:y for y in HA['census_pools'] for x in y['population_ids']}
rows=[];by_pool=C.defaultdict(list)
for x in D['residual_index']:
 assert x['R21_remaining_kg']>=0
 p=x['profile'];old=x['R21_resource'];res=retype.get(p,{}).get(old,old);v=x['R21_remaining_kg']*E[old]/E[res]
 r=dict(id=x['id'],profile=p,name=cat[p]['name'],population_id=x['population_id'],tile=x['placement_tile'],region=audit_pools.get(x['population_id'],{}).get('region'),plane=audit_pools.get(x['population_id'],{}).get('plane'),period=x['period'],source_page=cat[p]['page'],source_diet=cat[p]['diet'],source_terrain=cat[p]['terrain'],old_resource=old,old_kg=x['R21_remaining_kg'],resource=res,retyped_kg=v,calibrated_kg=v,demand_delta_MJ=0.,evidence=evidence.get(p,'Inherited source fields; quantitative demand unchanged, no new source adjudication.'),physiology_class=mass_classes.get(p,('inherited_unresolved',))[0],credit_kg=0.,allocations=[],prior_reason=x['reason'])
 rows.append(r);by_pool[r['population_id'],q(r)].append(r)
metabolic=[]
for key,rr in sorted(by_pool.items()):
 p=rr[0]['profile'];old=sum(r['retyped_kg']*E[r['resource']] for r in rr)
 if p not in mass_classes or key[0] not in P:continue
 cls,lo,hi,mul,apply=mass_classes[p];n=P[key[0]]['quantity'];oldfull=full[key]
 if not n or oldfull+1e-3<old:continue
 low=.293*lo**.75*(.125 if 'ectotherm' in cls or 'amphibious' in cls else 1.5)
 high=.293*hi**.75*mul; cap=n*DAYS[key[1]]*high
 # Demand reduction only from remaining, prior credits untouched and excess held.
 # Reference uses conservative upper bound ONLY for ordinary mouse-like bats and small-dog osquip.
 new=max(0.,old-max(0.,oldfull-cap)) if apply else old
 factor=new/old if old else 1.
 for r in rr:
  r['calibrated_kg']=r['retyped_kg']*factor;r['demand_delta_MJ']=(r['calibrated_kg']-r['retyped_kg'])*E[r['resource']]
 metabolic.append(dict(pool=key[0],q=key[1],profile=p,n=n,physiology=cls,mass_kg=[lo,hi],gross_MJ_head_day=[low,high],old_full_MJ=oldfull,old_residual_MJ=old,previous_satisfied_MJ=oldfull-old,calibrated_residual_MJ=new,applied=apply,high_alternative_increment_MJ=max(0,cap-oldfull),low_alternative_reduction_MJ=max(0,oldfull-n*DAYS[key[1]]*low)))
# Prior identity/work debits. Use previous exact allowances where available
# and never claim an already booked day. All R19-21 actual days preserved.
prior=C.Counter();r19=C.Counter();r20=C.Counter();r21=C.Counter();rotation=C.Counter();oldwork={}
for i,per in enumerate(T['periods'][4:8]):
 for d in per['demands']:
  if d['resource_id'] in E and d['satisfied'] is not None:prior[d['population_id'],i]+=d['satisfied']/(5.2 if d['resource_id'] in (M,FI) else 5.)
for d in A['domains']:
 for per in d['quarters']:
  for k,w in per.get('labour',{}).items():
   # exact rotation booked if allocated, conservatively reserve max per domain where used
   if any(x['population_id']==k for x in per.get('allocations',[])):rotation[k,per['quarter']]+=w.get('rotation_days',0)
for x in D['residual_index']:
 key=x['population_id'],q(x)
 r19[key]+=sum(a.get('days',0) for a in x['R19_allocations'])
 r21[key]+=sum(a.get('worker_days',0) for a in x['R21_allocations'])
for w in B['work']:
 for x in w.get('group_work',[]):r20[x['pool'],w.get('quarter',w.get('q',0))]+=x['new_days']
for w in D['reference']['work']:oldwork[w['pool'],w['quarter']]=w
def work(pid,quarter,n):
 k=pid,quarter;w=oldwork.get(k)
 if w:return max(0,w['available_days']-w['new_days'])
 return max(0,n*DAYS[quarter]*.25-prior[k]-r19[k]-r20[k]-r21[k]-rotation[k])
# Retain all previous explicit production claims; union boxes (some shared existing).
occupied=C.defaultdict(list)
for x in G['land_uses']+Y['land_uses']+Z['land_uses']+A['domains']+B['domains']+D['parcels']+Z['fish_access']['sites']:
 if x.get('box') and x.get('tile'):occupied[x['tile']].append(x['box'])
def area(b):return (b[2]-b[0])*(b[3]-b[1])*surface
def intersection(a,b):
 z=[max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3])]
 return z if z[2]>z[0]+1e-12 and z[3]>z[1]+1e-12 else None
def subtract(a,b):
 k=intersection(a,b)
 if not k:return [a]
 x,y,X,Y=a;u,v,U,V=k
 return [z for z in ([x,y,u,Y],[U,y,X,Y],[u,y,U,v],[u,V,U,Y]) if area(z)>1e-5 and z[2]>z[0] and z[3]>z[1]]
def free(t):
 boxes=[tiles[t]['box']]
 for ob in occupied[t]:boxes=[z for a in boxes for z in subtract(a,ob)]
 return boxes
def dist(a,b):
 l0,l1=[math.asin(2*x[1]-1) for x in (a,b)];return G['radius_km']*(abs(l0-l1)+2*math.pi*abs(a[0]-b[0])*max(math.cos(l0),math.cos(l1),1e-6))
def maxdist(b,p):return max(dist(p,[x,y]) for x in (b[0],b[2]) for y in (b[1],b[3]))
def clip_local(b,p,maxkm):
 # axis-aligned square contained in conservative L1 travel radius
 la=math.asin(2*p[1]-1);dr=maxkm/(2*G['radius_km']);dy=(math.sin(min(math.pi/2,la+dr))+1)/2-p[1];dy0=p[1]-(math.sin(max(-math.pi/2,la-dr))+1)/2
 dx=dr/(2*math.pi) # conservative at equator
 return intersection(b,[p[0]-dx,p[1]-dy0,p[0]+dx,p[1]+dy])
# Native crop/grazing prey rates: explicit analogues, no credit to specialized bodies
# or unverified compulsory diet. Q1–Q4 seasonal forage availability (dry kg/km²).
# Rock/arid habitat is not relabelled as grass: separate density/productivity.
def rates(t):
 face=(t.get('face') or '').lower();band=t['band']
 if 'polar' in band.lower():return 1500,[.02,.40,.56,.02],.35,35
 if 'desert' in face or 'volcan' in face:return 3500,[.15,.35,.30,.20],.4,30
 if 'cold' in band.lower() or 'subarctic' in face:return 6500,[.05,.39,.48,.08],.65,75
 if 'mountain' in face:return 12000,[.08,.37,.40,.15],.8,100
 if 'tropic' in band.lower() or 'mold' in face:return 24000,[.23,.28,.27,.22],1.,150
 return 18000,[.12,.34,.36,.18],1.,130
# Exact quarterly repeatable two-stage prey basis reused from previous ecology.
def prey_basis(t,kind):
 forage,seasons,density,runoff=rates(t)
 # Small/medium mammals. Large cat/griffon requirement uses large ungulates instead.
 # Large ungulate breeding annual vs quarter model; annual cohorts distributed
 # across four asynchronous seasonal districts, no quadruple recruitment.
 if kind=='ungulate':
  mass=[20.,45.];stock=[4*density,8*density];surv=[.6,.85];recr=stock[1]*.5*1.2
  pre,nat,prod=stages(stock,mass,surv,recr);delta=[a-b for a,b in zip(pre,stock)]
  if min(delta)<0:return None
  # fraction of four disjoint staggered subcohorts breeding; same annual rate
  stock=[a/4 for a in stock];pre=[a/4 for a in pre];nat/=4;prod/=4;delta=[a/4 for a in delta]
  # 4 subcohorts counted, each quarter only one cycles
  peak=sum(a*m for a,m in zip(pre,mass))+3*sum(a*m for a,m in zip(stock,mass))
 else:
  mass=[.5,2.];stock=[40*density,80*density];surv=[.75,.9];recr=stock[1]*.5*1.2
  pre,nat,prod=stages(stock,mass,surv,recr);delta=[a-b for a,b in zip(pre,stock)]
  if min(delta)<0:return None
  peak=sum(a*m for a,m in zip(pre,mass))
 comp=[a*.50 for a in delta];other=[a*.15 for a in delta];cap=[a*.35 for a in delta]
 live=sum(a*m for a,m in zip(cap,mass));edible=live*.65*.9
 # Limit density to minimum-season forage and water; no borrowing from mandatory habitat.
 factor=min(1,min(forage*z*.60/(peak*.025*d) if peak else 1 for z,d in zip(seasons,DAYS)),min(runoff*1e6*.1*z/(peak*.05*d) if peak else 1 for z,d in zip(seasons,DAYS)))
 stock,pre,delta,comp,other,cap=[[x*factor for x in v] for v in (stock,pre,delta,comp,other,cap)]
 return dict(kind=kind,mass=mass,stock=stock,pre=pre,natural=nat*factor,production=prod*factor,delta=delta,competition=comp,other=other,cap=cap,peak_live_kg=peak*factor,edible_kg_q=edible*factor,annual_forage_kg=forage,season=seasons,runoff_mm=runoff,subcohorts=4 if kind=='ungulate' else 1,density_factor=factor)
# Strongly eligible native generalist predators; large obligate prey not simulated with rodents.
large=set('S0044 S0047 S0048 S0049 S0050 S0051 S0052 S0227 S0358 S0478 S0479 S0480 S0465 S0458'.split())
small=set('S0089 S0085 S0021 S0022 S0023 S0024 S0001 S0236 S0441 S0307 S0308 S0293 S0428 S0368 S0369 S0378 S0379 S0267 S0326 S0448 V49A009'.split())
# Ambush plants, giant insects and supernatural bodies require mechanism/size and
# are deliberately not granted a generic game food credit.
small-=set('S0368 S0369 S0378 S0379 S0267 S0428 V49A009'.split())
# Full claims solved as required capacities even when no admission evidence.
# Native actual placement must be surface, explicit habitat; no generic portal or tunnel.
def mode(r):
 p=r['profile'];res=r['resource'];t=r['tile'];pl=P.get(r['population_id'],{})
 if not t or t not in tiles:return 'planar_or_unplaced'
 if t=='tile:0522' and p=='S0192':return 'planar_or_unplaced'
 if pl.get('layer')!='surface' or tiles[t]['medium']!='land':return 'aquatic_or_terminal_access'
 if p in ('V7A012','S0385','S0279','S0330','V49A005','S0363','S0466','S0043','S0057','S0153','S0246','S0143','S0017'):return 'underground_mechanism'
 if p=='S0042':return 'rotation_and_aquatic_access'
 if res==FI:return 'fish_or_diet_evidence'
 if res==M and p in large:return 'ungulate'
 if res==M and p in small:return 'small_game'
 if res==F and ('herbivor' in r['source_diet'].lower()) and not any(s in r['name'].lower() for s in ('fungus','dryad','sprite','pixie','atomie','grig','dragon','lammasu','unicorn','dinosaur')):
  return 'grazing'
 return 'diet_or_delivery_evidence'
# LP solves for area and seasonal allocations, not a preselected footprint.
# One solve per unique population / resource, prioritized by recoverable energy,
# with actual free physical parcel clipping. Underlying pool work is shared.
# No second opening stock or reselling surplus.
groups=C.defaultdict(list)
for r in rows:
 r['mode']=mode(r);r['remaining_kg']=r['calibrated_kg']
 if r['calibrated_kg']>1e-8:groups[r['population_id'],r['resource'],r['mode']].append(r)
domains=[];newwork=C.Counter()
def take_boxes(t,p,need,lim):
 opts=sorted([z for b in free(t) if (z:=clip_local(b,p,lim))],key=lambda z:(maxdist(z,p),z))
 result=[]
 for b in opts:
  if need<1e-7:break
  n=min(need,area(b));a=b.copy();a[2]=b[0]+(b[2]-b[0])*n/area(b)
  assert maxdist(a,p)<=lim+1e-5
  result.append(a);need-=area(a)
 assert need<1e-4
 return result
# Local native producer budget and access lengths. Use explicit own land only,
# foraging within 30km for mobile wild species, 10km for grazing residency.
for (pid,res,k),rr in sorted(groups.items(),key=lambda item:(-sum(r['calibrated_kg']*E[r['resource']] for r in item[1]),item[0])):
 p=P.get(pid); t=rr[0]['tile']; need=[sum(r['calibrated_kg'] for r in rr if q(r)==i) for i in range(4)]
 for r in rr:r['bottleneck']='no verified compatible producer mechanism or terminal access';r['capacity_requirements']={}
 if not p or not t or t not in tiles:continue
 n=p['quantity'];tile=tiles[t];forage,season,dens,runoff=rates(tile)
 # Quantify analytical producer requirements even if not admitted.
 if res==M or res==FI:
  basis=prey_basis(tile,'ungulate' if rr[0]['profile'] in large else 'small_game')
  if basis and basis['edible_kg_q']>0:
   for r in rr:r['capacity_requirements']={'analogue_prey_area_km2':r['calibrated_kg']/basis['edible_kg_q'],'native_capture_days_at_5_2kg':r['calibrated_kg']/5.2,'note':'terrestrial game comparator only, not actual aquatic/planar or specialized-food compatibility'}
 elif res in (F,CROP):
  for r in rr:r['capacity_requirements']={'direct_forage_area_km2':r['calibrated_kg']/(forage*season[q(r)]*.4),'crop_area_km2_at_600kg_ha_annual':r['calibrated_kg']/60000,'note':'necessary production comparator, not diet or delivery certificate'}
 if k not in ('grazing','small_game','ungulate') or tile['owner']!='H:reserved':continue
 lim=10 if k=='grazing' else 30
 boxes=[z for b in free(t) if (z:=clip_local(b,p['point'],lim))]
 avail=sum(area(b) for b in boxes)
 basis=prey_basis(tile,k) if k!='grazing' else None
 if k!='grazing' and (not basis or basis['edible_kg_q']<=0):continue
 unit=[forage*z*.4 for z in season] if k=='grazing' else [basis['edible_kg_q']]*4
 # net of work energy 2.5 MJ/d and 10% handling already deducted; 8kg live/day, .65 edible.
 # seasonal movement allowance charged to same remaining days; use a per-day 30km/20km
 # round-trip shared rotation cost allocated per 20 hunting days.
 dpk=0 if k=='grazing' else (1+2*lim/20/20)/(8*.65*.9-2.5/E[M])
 days=[max(0,work(pid,i,n)-newwork[pid,i]) for i in range(4)]
 if basis:unit=[u/(1+2.5*dpk/E[M]) for u in unit]
 # Additional local drinking is supported by bounded runoff, no double claim: 3 L/head/day
 # from each new exclusive patch. Hold actual water if area lacks required flow.
 # Grazing consumption/capacity: 15kg dry/head/day very generous ceiling; only an
 # independent intake bound, no claim of nutrition adequacy for fantasy anatomy.
 water=[runoff*1e6*.10*z-(basis['peak_live_kg']*.05*DAYS[i] if basis else 0) for i,z in enumerate(season)]
 conswater=[n*3*ds for ds in DAYS]
 # decision [area, four credited kg]; lexicographic capacity then tiny area penalty
 mat=[];rhs=[]
 for i in range(4):
  z=[-unit[i],0,0,0,0];z[i+1]=1;mat.append(z);rhs.append(0)
  # water scales with food served, full resident water not counted as free; charge proportional to residual coverage
  z=[-water[i],0,0,0,0];z[i+1]=conswater[i]/max(need[i],1);mat.append(z);rhs.append(0)
 caps=[min(need[i],n*15*DAYS[i] if k=='grazing' else days[i]/dpk) for i in range(4)]
 z=linprog([1e-6,-1,-1,-1,-1],A_ub=mat,b_ub=rhs,bounds=[(0,avail)]+[(0,u) for u in caps],method='highs')
 assert z.success
 land,deliv=float(z.x[0]),list(map(float,z.x[1:]))
 ideal=max((need[i]/unit[i] for i in range(4)),default=0)
 for r in rr:r['capacity_requirements'].update(peak_required_area_km2=ideal,local_available_area_km2=avail,quarter_native_days_required=(need[q(r)]*dpk),quarter_native_days_available=days[q(r)],unit_yield_kg_km2_q=unit[q(r)])
 if sum(deliv)<1e-5:
  for r in rr:r['bottleneck']='zero compatible unclaimed local habitat or residual foraging time'
  continue
 # LP area may select nonminimal due numerical tolerance; actual exact necessary
 land=max([deliv[i]/unit[i] for i in range(4)]+[deliv[i]*conswater[i]/max(need[i],1)/water[i] for i in range(4)])
 boxes=take_boxes(t,p['point'],land,lim);land=sum(map(area,boxes));id='R22:native:'+str(len(domains))
 occupied[t].extend(boxes);seasons=[]
 for i,v in enumerate(deliv):
  alloc=[]
  for r in rr:
   if q(r)!=i:continue
   kg=v*r['calibrated_kg']/need[i] if need[i] else 0
   if kg>1e-8:
    rec=dict(domain=id,kg=kg,worker_days=kg*dpk,recipient_interval=p['census_interval'])
    r['allocations'].append(rec);r['credit_kg']+=kg;r['remaining_kg']=max(0,r['calibrated_kg']-r['credit_kg']);alloc.append(dict(row=r['id'],**rec))
   r['bottleneck']='closed conditional native model' if r['remaining_kg']<1e-5 else ('foraging labour' if caps[i]<need[i]-1e-6 else 'local exclusive area/seasonal production')
  newwork[pid,i]+=v*dpk
  out=dict(q=i,required_kg=need[i],delivered_kg=v,capacity_kg=land*unit[i],worker_days=v*dpk,uncommitted_before_days=days[i],water_used_l=conswater[i]*v/max(need[i],1),water_available_l=land*runoff*1e6*.10*season[i],allocations=alloc)
  if basis:
   live=v*(1+2.5*dpk/E[M])/(.65*.9)
   focus=[x*live/(sum(a*b for a,b in zip(basis['cap'],basis['mass']))*land) if land else 0 for x in basis['cap']]
   # phase expects one-cohort scale and checks closing target; same new cohort per period.
   sc=lambda a:[x*land for x in a]
   out['stage']=phase(sc(basis['stock']),sc(basis['pre']),sc(basis['stock']),basis['mass'],basis['production']*land,basis['natural']*land,sc(basis['delta']),sc(basis['competition']),sc(basis['other']),sc(focus))
   out['live_harvest_kg']=live;out['handling_loss_kg']=live*.65*.1;out['work_energy_MJ']=v*dpk*2.5
   out['feed_kg']=basis['peak_live_kg']*land*.025*DAYS[i];out['feed_available_kg']=land*forage*season[i]*.6
   out['prey_water_l']=basis['peak_live_kg']*land*.05*DAYS[i]
   # Separate prey water from recipient water: 10% runoff was used for both;
   # water capacity conservative extra requirement must hold.
   assert out['feed_kg']<=out['feed_available_kg']+1e-5 and out['water_used_l']+out['prey_water_l']<=out['water_available_l']+1e-4
  seasons.append(out)
 domains.append(dict(id=id,tile=t,boxes=boxes,area_km2=land,mode=k,population_id=pid,resource=res,point=p['point'],local_route_limit_km=lim,max_route_km=max(maxdist(b,p['point']) for b in boxes),basis=basis,unit_kg_q=unit,worker_days_per_kg=dpk,quarters=seasons,ideal_area_km2=ideal,available_area_km2=avail,conditional=True))
# Explicit source-supported managed herds for stone giants, cyclopskin and cyclops.
# Solve jointly for opening stock, area, seasonal grazing, hay and paid work.
# Distinct cohorts never consume V119w mandatory prey. Source p133/p145 specifies
# pastoral practice; no universal assumption of trade or obedience to quotas.
managed=[]
adj=C.defaultdict(list)
for e in G['edges']:
 if e['interface']=='land':
  adj[e['a']].append((e['b'],e['mid_a'],e['mid_b']))
  adj[e['b']].append((e['a'],e['mid_b'],e['mid_a']))
def nearby(pid,lim):
 p=P[pid];t=p['tile'];opts=[]
 for tile,anchor,offset in [(t,p['point'],0.)]+[(v,b,dist(p['point'],a)) for v,a,b in adj[t] if tiles[v]['owner']=='H:reserved' and tiles[v].get('face')==tiles[t].get('face') and tiles[v]['band']==tiles[t]['band']]:
  if tiles[tile]['medium']!='land' or tiles[tile]['owner']!='H:reserved' or offset>=lim:continue
  for b in free(tile):
   z=clip_local(b,anchor,lim-offset)
   if z:opts.append(dict(tile=tile,box=z,anchor=anchor,offset=offset,max_km=offset+maxdist(z,anchor)))
 return sorted(opts,key=lambda x:(x['max_km'],x['tile'],x['box']))
def reserve_near(opts,need):
 out=[]
 for x in opts:
  if need<1e-7:break
  b=x['box'];n=min(need,area(b));a=b.copy();a[2]=a[0]+(a[2]-a[0])*n/area(b)
  z=dict(x,box=a,area_km2=area(a),max_km=x['offset']+maxdist(a,x['anchor']));out.append(z);occupied[x['tile']].append(a);need-=area(a)
 assert need<1e-4
 return out
pastoral={'S0186':([50.,150.],30.,'giant goats (source p145, body mass conditional)'), 'S0173':([15.,45.],16.,'goats/sheep (source p133)'), 'S0174':([35.,100.],30.,'giant sheep (source p133, body mass conditional)')}
for (pid,res,k),rr in sorted(groups.items(),key=lambda x:(-sum(r['remaining_kg'] for r in x[1]),x[0])):
 pr=rr[0]['profile']
 if res!=M or pr not in pastoral or pid not in P:continue
 p=P[pid];t=tiles[p['tile']];mass,lim,source=pastoral[pr];n=p['quantity'];need=[sum(r['remaining_kg'] for r in rr if q(r)==i) for i in range(4)]
 if not sum(need):continue
 opts=nearby(pid,lim);avail=sum(area(x['box']) for x in opts);forage,season,_,runoff=rates(t)
 stock=[.55,1.];pre,natural,prod=stages(stock,mass,[.75,.90],.8);delta=[a-b for a,b in zip(pre,stock)]
 assert min(delta)>0
 # Four independent annual cohorts, each has a single birth pulse/year.
 # Adult/juvenile mass, protected replacements, 10% unallocated competing loss.
 cap=[x*.9 for x in delta];other=[x*.1 for x in delta]
 live_q=sum(x*m for x,m in zip(cap,mass))/4
 peak=(sum(x*m for x,m in zip(pre,mass))+3*sum(x*m for x,m in zip(stock,mass)))/4
 # variables: pasture A, opening adults N; delivered d, graze g, cut h, hay closing stock s
 NVAR=18;Aidx=0;Nidx=1;dids=range(2,6);gids=range(6,10);hids=range(10,14);sids=range(14,18)
 ub=[];bu=[];eq=[];be=[]
 def le(z,b):ub.append(z);bu.append(b)
 def equal(z,b):eq.append(z);be.append(b)
 def vec(**kw):return [0.]*NVAR
 days=[max(0,work(pid,i,n)-newwork[pid,i]) for i in range(4)]
 # All animal forage including breeding stock; own herding/transport duties,
 # hay cut, 2% annual dry-stone pen repair, opening 50 kg/head capital amortized
 # over 25-year settlement preparation; no imported materials. 2km²/1k adult
 # separate corral/material storage subset inside charged pasture parcel.
 # Labour cost includes 1 herd keeper per 80 adult-equivalent stock, giant
 # labour only at 25kg/day but body-mass energetic surcharge 10 MJ/day.
 wdN=[DAYS[i]*1.55/80 + (50/25+1)*1.55/200/4 for i in range(4)]
 wdD=1/25;wdH=1/60;energy=10.;meatE=E[M]
 # Fresh delivery same local catchment only. Net food after incremental
 # activity, not an unlimited productive labour increase.
 for i in range(4):
  fd=peak*.025*DAYS[i];water=peak*.05*DAYS[i]+wdN[i]*4
  z=vec();z[Aidx]=-forage*season[i]*.40;z[Nidx]=.003*forage*season[i]*.40;z[gids[i]]=1;z[hids[i]]=1;le(z,0)
  z=vec();z[gids[i]]=1;z[Nidx]=-fd;le(z,0)
  z=vec();z[sids[i]]=1;z[sids[(i-1)%4]]=-.95;z[hids[i]]=-.8;z[gids[i]]=-1;z[Nidx]=fd;equal(z,0)
  z=vec();z[dids[i]]=1+wdD*energy/meatE;z[hids[i]]=wdH*energy/meatE;z[Nidx]=-live_q*.65*.95+wdN[i]*energy/meatE;le(z,0)
  z=vec();z[dids[i]]=wdD;z[hids[i]]=wdH;z[Nidx]=wdN[i];le(z,days[i])
  z=vec();z[Aidx]=-runoff*1e6*.1*season[i];z[Nidx]=water;z[hids[i]]=wdH*4;z[dids[i]]=wdD*4;le(z,0)
  # opening pasture/shelter and hay structure physically reserved inside A;
  # max 1000 kg dry stored / m²-volume comparator with explicit floor allowance.
  z=vec();z[Aidx]=-1;z[Nidx]=.003;le(z,0);z=vec();z[Nidx]=-.001;z[sids[i]]=1/1000/1e6;le(z,0)
 # seasonal necessary mean output and food-neutral holding capacities even if no supply.
 for r in rr:
  i=q(r);r['capacity_requirements'].update(managed_herd_adults_ideal=(need[i]/(live_q*.65*.95-wdN[i]*energy/meatE) if live_q*.65*.95>wdN[i]*energy/meatE else None),managed_marginal_net_kg_per_adult_q=live_q*.65*.95-wdN[i]*energy/meatE,managed_local_area_km2=avail,managed_days_available=days[i],managed_min_processing_days=need[i]*wdD)
 # First maximize food with available local area, then minimize actual area/stock
 # holding the obtained seasonal result. No area if there is no feasible credit.
 bounds=[(0,avail),(0,None)]+[(0,v) for v in need]+[(0,None)]*12
 obj=[1e-5,1e-6]+[-1.]*4+[0.]*12
 sol=linprog(obj,A_ub=ub,b_ub=bu,A_eq=eq,b_eq=be,bounds=bounds,method='highs');assert sol.success
 x=sol.x;deliv=list(map(float,x[2:6]));land=float(x[0]);adults=float(x[1])
 if sum(deliv)<1e-4:
  for r in rr:r['bottleneck']='source-compatible goat/sheep mechanism; local pasture or paid labour/seasonal hay constraint'
  continue
 footprint=reserve_near(opts,land);domain_id='R22:herd:'+str(len(managed));seas=[]
 for i in range(4):
  v=deliv[i];wd=wdN[i]*adults+wdD*v+wdH*x[hids[i]]; gross=v+wd*energy/meatE
  live=gross/(.65*.95);scale=adults/4
  focal=[a*live/max(live_q*adults,1e-9) for a in cap]
  sc=lambda l:[v*scale for v in l]
  st=phase(sc(stock),sc(pre),sc(stock),mass,prod*scale,natural*scale,sc(delta),[0.,0.],sc(other),sc(focal))
  alloc=[]
  for r in rr:
   if q(r)!=i:continue
   kg=v*r['remaining_kg']/need[i] if need[i] else 0
   if kg>1e-8:
    rec=dict(domain=domain_id,kg=kg,recipient_interval=p['census_interval']);r['allocations'].append(rec);r['credit_kg']+=kg;r['remaining_kg']=max(0,r['remaining_kg']-kg);alloc.append(dict(row=r['id'],**rec))
   r['bottleneck']='closed conditional managed herd' if r['remaining_kg']<1e-5 else 'managed pasture, seasonal hay, renewable herd, or unique existing labour capacity'
  newwork[pid,i]+=wd
  seas.append(dict(q=i,required_kg=need[i],delivered_kg=v,gross_edible_kg=gross,worker_days=wd,allowance_before_days=days[i],work_energy_MJ=wd*energy,live_harvest_kg=live,stage=st,grazed_kg=float(x[gids[i]]),cut_kg=float(x[hids[i]]),hay_open_kg=float(x[sids[(i-1)%4]]),hay_close_kg=float(x[sids[i]]),hay_eaten_kg=peak*.025*DAYS[i]*adults-float(x[gids[i]]),feed_kg=peak*.025*DAYS[i]*adults,forage_available_kg=(land-.003*adults)*forage*season[i]*.4,water_used_l=(peak*.05*DAYS[i]+wdN[i]*4)*adults+4*wdH*x[hids[i]]+4*wdD*v,water_available_l=land*runoff*1e6*.1*season[i],allocations=alloc))
 managed.append(dict(id=domain_id,mode='managed_herd',population_id=pid,resource=M,source=source,adults=adults,juveniles=.55*adults,opening_heads=1.55*adults,masses=mass,area_km2=land,footprint=footprint,local_route_limit_km=lim,available_area_km2=avail,annual_gross_forage_kg_km2=forage,season=season,runoff_mm=runoff,peak_live_kg_per_adult=peak,annual_live_harvest_cap_kg_per_adult=live_q*4,opening_stone_kg=50*1.55*adults,renew_stone_kg_y=1.55*adults,opening_stone_and_renewal_worker_days_y=(50/25+1)*1.55*adults/200,opening_hay_kg=seas[0]['hay_open_kg'],hay_max_kg=max(s['hay_close_kg'] for s in seas),quarters=seas,conditional=True))
# Source-explicit stone giant trade in herd animals. Solve additional independent
# producer labour costs, rather than borrowing from giant/clan worker pools.
# Separate human cohort self-support via the existing R16/R18 cyclic LP.
trades=[];trade_trials=[]
for trade_idx in range(3):
 stone=[r for r in rows if r['profile']=='S0186' and r['resource']==M and r['remaining_kg']>1e-8]
 if not stone:break
 pid=stone[0]['population_id'];point=P[pid]['point'];need=[sum(r['remaining_kg'] for r in stone if q(r)==i) for i in range(4)]
 assert all(P[r['population_id']]['point']==point for r in stone)
 opts=[x for x in nearby(pid,120) if x['tile']!=P[pid]['tile']]
 # one adjacent producer district; compact trade route with conserved return and no
 # use of the existing occupied mountain habitat. Bounded traditional technology.
 bytile=C.defaultdict(list)
 for x in opts:bytile[x['tile']].append(x)
 if bytile:
  tid,choices=max(bytile.items(),key=lambda it:(sum(area(x['box']) for x in it[1]),it[0]));available=sum(area(x['box']) for x in choices);route=max(x['max_km'] for x in choices)
  forage,seasons,_,runoff=rates(tiles[tid]);mass=[50.,150.];stock=[.55,1.];pre,nat,prod=stages(stock,mass,[.75,.9],.8);delta=[a-b for a,b in zip(pre,stock)];cap=[x*.9 for x in delta];other=[x*.1 for x in delta]
  live_per_adult_q=sum(a*b for a,b in zip(cap,mass))/4;peak=(sum(a*b for a,b in zip(pre,mass))+3*sum(a*b for a,b in zip(stock,mass)))/4
  # Exact annual cyclic feed linear solve per adult (grazing, hay cut, hay bank).
  # area, 4 grazing, 4 cut, 4 closing hay. Feed loss 5%/q, hay cure 20%.
  AA=[];bb=[];EQ=[];eb=[]
  for i in range(4):
   row=[0.]*13;row[0]=-forage*seasons[i]*.4;row[1+i]=1;row[5+i]=1;AA.append(row);bb.append(0)
   row=[0.]*13;row[1+i]=1;AA.append(row);bb.append(peak*.025*DAYS[i])
   row=[0.]*13;row[9+i]=1;row[9+(i-1)%4]=-.95;row[5+i]=-.8;row[1+i]=-1;EQ.append(row);eb.append(-peak*.025*DAYS[i])
  fit=linprog([1.]+[0.]*12,A_ub=AA,b_ub=bb,A_eq=EQ,b_eq=eb,bounds=[(0,None)]*13,method='highs');assert fit.success
  u=fit.x;fullN=max(need)/(live_per_adult_q*.65*.95);unit_area=float(u[0])+.002+max(u[9:])/1000/1e6
  fullarea=fullN*unit_area
  # Start at analytically necessary pasture upper bound, leave 20% for self support.
  # If producer self-support exceeds remainder, solve again with scaled delivery.
  frac=min(1.,available*.8/fullarea) if fullarea else 0.
  for trial_i in range(3):
   if frac<.002:break
   N=math.ceil(fullN*frac);target=[v*frac for v in need];pasture=N*unit_area
   ext=[{} for _ in range(4)];service=[];freight=[];deliver=[]
   for i,v in enumerate(target):
    live=v/(.65*.95);journey=math.ceil(route/10);roundtrip=2*journey
    drive_days=math.ceil(live/50/30+1)*roundtrip # count using smallest 50kg stage; 30 animals/team
    # live load eats/waters en route; these are extra exported materials from
    # producer, not renewable stock from the terrain along the way.
    hay=live*.025*journey;water=live*.05*journey
    # 180 kg cart payload with feed and water; 20 km/day including return
    cart=math.ceil((hay+water)/180)*max(1,math.ceil(2*route/20))
    wd=N*1.55*DAYS[i]/80+N*u[5+i]/60+N*1.55*3/200/4+drive_days+cart+v/30
    ext[i]={'other_forage':hay,'other_water':water};service.append(wd);freight.append(cart)
    deliver.append(dict(q=i,delivered_kg=v,live_harvest_kg=live,journey_days=journey,drive_days=drive_days,cart_days=cart,route_feed_kg=hay,route_water_l=water,service_days=wd))
   domain_id='R22:stone-trade:'+str(trade_idx)
   z=candidate(domain_id,ext,service,freight,max(0,available-pasture),.8)
   trade_trials.append(dict(tile=tid,route_max_km=route,full_pasture_km2=fullarea,full_adult_herd=fullN,fraction=frac,herd_pasture_km2=pasture,human_area_km2=z.get('exclusive_area_km2'),status=z.get('status'),available_km2=available))
   if not z.get('area_pass'):
    if not z.get('exclusive_area_km2'):frac*=.5
    else:frac*=min(.75,.9*available/(pasture+z['exclusive_area_km2']))
    continue
   # Reserve physically disjoint animal pasture and human support parcels; no
   # mandatory goat or existing human worker credited. Source fresh live animal
   # trade, processing at recipient terminal. Explicit conditional trade convention.
   footprint=reserve_near(choices,pasture)
   support_choices=[dict(x,box=inter,max_km=x['offset']+maxdist(inter,x['anchor'])) for x in choices for b in free(x['tile']) if (inter:=intersection(b,x['box']))]
   support_boxes=reserve_near(support_choices,z['exclusive_area_km2'])
   for i,v in enumerate(target):
    rec=deliver[i];scale=N/4;sc=lambda a:[x*scale for x in a];focal=[x*rec['live_harvest_kg']/(live_per_adult_q*N) for x in cap]
    rec.update(stage=phase(sc(stock),sc(pre),sc(stock),mass,prod*scale,nat*scale,sc(delta),[0.,0.],sc(other),sc(focal)),grazed_kg=float(u[1+i])*N,cut_kg=float(u[5+i])*N,hay_open_kg=float(u[9+(i-1)%4])*N,hay_close_kg=float(u[9+i])*N,feed_kg=peak*.025*DAYS[i]*N,water_used_l=peak*.05*DAYS[i]*N,water_available_l=pasture*runoff*1e6*.1*seasons[i],forage_available_kg=N*float(u[0])*forage*seasons[i]*.4,allocations=[])
    for r in stone:
     if q(r)!=i:continue
     kg=v*r['remaining_kg']/need[i] if need[i] else 0
     if kg>1e-8:
      ar=dict(domain=domain_id,kg=kg,recipient_interval=P[r['population_id']]['census_interval']);r['allocations'].append(ar);r['credit_kg']+=kg;r['remaining_kg']=max(0,r['remaining_kg']-kg);rec['allocations'].append(dict(row=r['id'],**ar))
     r['bottleneck']='closed conditional fresh livestock trade' if r['remaining_kg']<1e-5 else 'adjacent producer pasture plus independent support economy capacity'
   trades.append(dict(id=domain_id,tile=tid,recipient_tile=P[pid]['tile'],route_max_km=route,source='MM p145: stone giants trade for herd animals, consume fresh food; conditional local trade, not owner adoption',adult_herd=N,juvenile_herd=.55*N,opening_heads=1.55*N,area_km2=pasture+z['exclusive_area_km2'],pasture_km2=pasture,footprint=footprint,support_footprint=support_boxes,support=z,quarters=deliver,productive_pasture_km2=N*float(u[0]),opening_material_stone_kg=N*1.55*50,renewal_material_stone_kg_y=N*1.55,full_ideal_pasture_km2=fullarea,conditional=True))
   break

# Capacity register for *every* positive row including unplaced/planar.
# These are transparent necessary comparator quantities only, never credited
# if the required mechanism or physical connection is not supported.
for r in rows:
 if r['calibrated_kg']<=1e-8:continue
 v=r['calibrated_kg'];res=r['resource'];c=r.setdefault('capacity_requirements',{})
 c['delivered_MJ_q']=v*E[res];c['gross_producer_kg_at_10pct_loss']=v/.9
 c['crew_days_180kg_10km_return_cart']=v/.9/180*2 # loaded+return, conservative day allowance
 c['minimum_storage_kg_if_prior_season']=v/.9
 if res==M:
  c['renewable_edible_prey_kg_q']=v/.9;c['live_harvest_kg_q_at_65pct_edible']=v/.9/.65
  c['support_live_stock_kg_at_annual_20pct_renewable_harvest']=c['live_harvest_kg_q_at_65pct_edible']*4/.2
 elif res==FI:
  c['fish_live_kg_q_at_65pct_edible']=v/.9/.65;c['fish_productive_km2_at_20kg_edible_km2_q']=v/.9/20
 elif res==CROP:
  c['crop_planted_km2_at_600kg_ha_q_if_one_harvest']=v/.9/60000
  c['plant_illumination_MJ_q_at_2pct_dry_biomass_conversion']=v/.9*20/.02
 elif res==F:c['renewable_forage_kg_q']=v/.9
 if r['tile'] is None or r['mode']=='planar_or_unplaced':
  r['bottleneck']='independent planar energy/inputs and placement or unplaced identity; no planetary land credit'
 elif r['profile']=='S0042':
  r['bottleneck']='canonical depletion/rotation, protected breeding access and native collection labour; R20 witness preserved'
 elif r['mode']=='underground_mechanism':
  r['bottleneck']='finite local cavern prey/organic input, ventilation and access; R21 witness preserved'
 elif r['mode']=='aquatic_or_terminal_access':
  r['bottleneck']='aquatic productive depth/route or terminal receipt; no new water credit'
 elif r['mode']=='fish_or_diet_evidence':
  r['bottleneck']='actual fish diet/terrestrial alternative and finite reachable recruitment'

# Scoped behavioural bottleneck: R20 group harvest budgets and residual needs.
bully=[]
for i in range(4):
 rr=[r for r in rows if r['profile']=='S0042' and q(r)==i];need=sum(r['remaining_kg'] for r in rr)
 wk=[w for w in B['work'] if w.get('quarter',w.get('q'))==i and any(a['pool'].startswith('ENCOUNTER/S0042:') for a in w.get('group_work',[]))]
 spare=sum(max(0,a['available_days']-a['new_days']) for w in wk for a in w.get('group_work',[]) if a['pool'].startswith('ENCOUNTER/S0042:'))
 bully.append(dict(q=i,residual_kg=need,remaining_unique_native_days=spare,minimum_additional_days_at_5_2=need/5.2,break_even_kg_day=need/spare if spare>1e-6 else None))
 for r in rr:r['capacity_requirements'].update(bullywug_available_days=spare,bullywug_break_even_kg_day=need/spare if spare>1e-6 else None,protected_breeding_and_rotation_required=True)

# Specialized/unknown/physical obligations carried via immutable references,
# not added as ordinary tonnes or claimed resolved. IDs and each record content digest.
def dig(x):return hashlib.sha256(json.dumps(x,sort_keys=True,separators=(',',':')).encode()).hexdigest()
holds=[]
for path,items in [('V120h:ledger_holds',H['holds']),('V120h:inherited_obligations',HA['inherited_obligations']),('V120h:special_dependency_routes',HA['special_dependency_routes']),('V120y:inherited_holds',Y['inherited_holds']),('V120z:inherited_holds',Z['inherited_holds']),('V121b:holds',B['holds']),('V121c:holds',D['holds'])]:
 if isinstance(items,dict):items=list(items.items())
 for i,x in enumerate(items):holds.append(dict(ref=path,index=i,stable_id=x.get('id') if isinstance(x,dict) else None,sha256=dig(x),record=x))
# Every nonordinary finite or unknown demand in active reference: preserve actual
# period/id, scope and amount separately; repetitions not annual additive.
special=[]
for per in H['periods']:
 for d in per['demands']:
  if d['resource_id'] not in E or d['required'] is None:
   special.append(dict(snapshot='V120h',period=per['id'],record=d))
for per in T['periods']:
 for d in per['demands']:
  if d['resource_id'] not in E or d['required'] is None:
   special.append(dict(snapshot='V120t',period=per['id'],record=d))
physical=[]
for name,doc,keys in [('V120y',Y,['ordinary_held_routes','freshwater_route_witnesses','physical_accommodation','refuges','ventilation','capital','crew_routes']),('V120y:geometry',G,['anchors','water_use','shaft_claims','basin_allocations','connected_freshwater_basins','cross_reconciliation']),('V120z',Z,['fish_access','physical_accommodation']),('V121c',D,['infrastructure','owner_dependency','headwater_alternative'])]:
 for key in keys:
  if key not in doc:continue
  val=doc[key];items=val if isinstance(val,list) else [val]
  for i,v in enumerate(items):physical.append(dict(ref=name+':'+key,index=i,stable_id=v.get('id') if isinstance(v,dict) else None,sha256=dig(v),record=v))
# Aggregate stable row IDs and explicit q/profile/tile/resource/reason indexes.
def aggregates(field):
 c=C.defaultdict(lambda:[0.,0.,0.,0])
 for r in rows:
  k=str(r[field]);v=c[k];v[0]+=r['calibrated_kg']*E[r['resource']];v[1]+=r['credit_kg']*E[r['resource']];v[2]+=r['remaining_kg']*E[r['resource']];v[3]+=int(r['remaining_kg']>1e-6)
 return dict(sorted(c.items()))
def sums(field,resfield):
 c=C.Counter()
 for r in rows:c[r[resfield]]+=r[field]
 return dict(sorted(c.items()))
for r in rows:
 if r['calibrated_kg']<=1e-8:r['bottleneck']='previously closed or calibrated demand zero';r.setdefault('capacity_requirements',{})
 else:r.setdefault('bottleneck','mechanism, access or source unresolved');r.setdefault('capacity_requirements',{})
manifest=dict(version='V121d',parent='ad351ae22ccca6321f3300c2b6cc634917b87fb8',active=False,baseline_changed=False,surface_km2=surface,radius_km=G['radius_km'],gravity_g=1,rows=len(rows),positive_before=sum(r['old_kg']>1e-7 for r in rows),profiles_positive_before=len({r['profile'] for r in rows if r['old_kg']>1e-7}),positive_after=sum(r['remaining_kg']>1e-6 for r in rows),profiles_positive_after=len({r['profile'] for r in rows if r['remaining_kg']>1e-6}),before_kg=sums('old_kg','old_resource'),retyped_kg=sums('retyped_kg','resource'),calibrated_kg=sums('calibrated_kg','resource'),credit_kg=sums('credit_kg','resource'),remaining_kg=sums('remaining_kg','resource'),demand_delta_MJ=sum(r['demand_delta_MJ'] for r in rows),production_credit_MJ=sum(r['credit_kg']*E[r['resource']] for r in rows),new_native_area_km2=sum(d['area_km2'] for d in domains),new_managed_area_km2=sum(d['area_km2'] for d in managed),managed_opening_heads=sum(d['opening_heads'] for d in managed),managed_count=len(managed),trade_support_cattle_equiv=sum(d['support']['result']['herd'] for d in trades),trade_count=len(trades),trade_area_km2=sum(d['area_km2'] for d in trades),trade_opening_heads=sum(d['opening_heads'] for d in trades),domain_count=len(domains),new_humans=sum(d['support']['cohort']['adults']+d['support']['cohort']['children'] for d in trades),native_opening_head_equiv=sum(sum(d['basis']['stock'])*d['basis']['subcohorts']*d['area_km2'] for d in domains if d['basis']),source_sha256=D['source_sha256'],input_sha256={f:sha(f) for f in files},global_feasible=False,physical_global_verified=False,owner=D['owner'],hold_records=len(holds),special_demand_records=len(special),physical_records=len(physical))
detail=dict(manifest,rows_register=rows,domains=domains,managed_herds=managed,trades=trades,trade_trials=trade_trials,bullywug_capacity=bully,metabolic=metabolic,holds=holds,special_demands=special,physical_register=physical,source_review=evidence,aggregate={k:aggregates(k) for k in ('profile','tile','region','plane','period','resource','bottleneck')},physiology_basis={'formula':'gross MJ/head/day = 0.293 * mass_kg^0.75 * factor; factor is explicit generous uncertainty and assimilation margin, not measured fantasy rate','sources':['https://pubmed.ncbi.nlm.nih.gov/15855393/','https://pubmed.ncbi.nlm.nih.gov/10448524/','https://ecotox.oehha.ca.gov/species/mammals/bats-chiroptera?page=1','https://www.fao.org/4/R7488E/r7488e04.htm'],'assumptions':'reference only reduces ordinary common bats and osquip; other fantasy morphologies held with independent high/low sensitivity. No source values changed.'})
data=pack(detail);manifest['detail_sha256']=hashlib.sha256(data).hexdigest()
for name,content in [('v121d_capacity_detail.json.gz',data),('v121d_capacity_candidate.json',(json.dumps(manifest,indent=2,sort_keys=True,default=lambda o:o.item())+'\n').encode())]:
 if '--write' in sys.argv:(R/name).write_bytes(content)
 else:assert (R/name).read_bytes()==content,'nonreproducible '+name
print(json.dumps({k:v for k,v in manifest.items() if k not in ('input_sha256',)},indent=2,default=lambda o:o.item()))
