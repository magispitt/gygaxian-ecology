"""R20: separate conditional prey candidate. Preserve R19, shared feed and identities."""
import collections as C, gzip, hashlib, json, math, sys
from pathlib import Path
from compile_terrestrial_candidate_v120k import stages, phase
from scipy.optimize import linprog
R=Path('research/reconciliation')
def read(n):
 p=R/n;return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def sha(n):return hashlib.sha256((R/n).read_bytes()).hexdigest()
def pack(x):return gzip.compress(json.dumps(x,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0)
def near(a,b):return math.isclose(a,b,abs_tol=1e-5,rel_tol=1e-8)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
PN='v121a_creature_detail.json.gz';GN='v120y_physical_geometry.json.gz';ZN='v120z_ordinary_detail.json.gz';BN='v120t_resource_closure_ledger.json.gz'
P=read(PN);G=read(GN);Z=read(ZN);B=read(BN)
T={x['tile_id']:x for x in G['tiles']}; places={x['id']:x for x in G['placements']};old={x['id']:x for x in P['domains']}
E=P['energy_MJ_per_kg'];AN='RES:animal_edible';FI='RES:fish_edible';F='RES:forage_dry';CROP='RES:crop_dry';DAYS=[91,91,91,92]
profiles=['S0042','S0089','V7A019','S0464','S0448']
source={
 'S0042':dict(pages=[34],canon='Frog-like amphibian, below human to ~7 ft; swamp, carnivore, group hunting and net/snare fishing, loose territories, skin must stay moist; depletes local food then moves. Females and young about half of tribe. No measured energy or seasonal hibernation.',mass_kg=[40,100],analogue='50 kg mammal proxy inherited; compare cold-blooded and active biped bounds, no automatic winter metabolism reduction.'),
 'S0089':dict(pages=[57],canon='Large two-headed hound, six feet long, nocturnal carnivore, warm desert or underground, large packs. No mass or annual reproduction rate.',mass_kg=[30,80],analogue='30 kg inherited; NPS Yellowstone wolf 3.25 kg/d survival comparator; not a death dog dietary minimum. Retain R19 correction, no forage consumption.'),
 'V7A019':dict(pages=[342],canon='Desert/savanna hunting packs, wide territories, no permanent settlements or sleep requirement; adult roughly 7 ft at shoulder, 11 ft long; carnivore, intelligent prey not compulsory.',mass_kg=[50,180],analogue='50 kg mammal default not a measured giant insect mass/metabolism; retain inherited demand, test placement instead.'),
 'S0464':dict(pages=[349,350],canon='Giant troll carnivore, any land, tribal, resembles troll; giant/troll hybrid. Trolls ravenous and eat animals of very different sizes; regeneration has unknown energy cost.',mass_kg=[200,500],analogue='300 kg inherited comparison. Large ungulate and small game mixture, uncertain metabolic activity/regeneration.'),
 'S0448':dict(pages=[340],canon='2–3 ft tall, tropical jungle, nocturnal, arboreal villages, omnivorous with flesh preference, traps; females hunt, young do not fight. No mandatory prey species or meat percentage.',mass_kg=[10,25],analogue='50 kg inherited generic mass is not supported by height. Compare smaller body-mass envelope; retain full existing energy rather than lowering unverified requirements; no automatic human/elf meat credit.')}
source_refs=[
 {'id':'MM2E','ref':'TSR 2140, Monstrous Manual third printing 1994; SHA-256 as V121a, printed pages +3 PDF; ecological prose text checked, table fields previously image-verified','status':'primary source'},
 {'id':'Nagy','ref':'Nagy 2005, Field metabolic rate and body size, doi:10.1242/jeb.01553; Nagy et al 1999, doi:10.1146/annurev.nutr.19.1.247','status':'vertebrate allometry comparator, no extrapolation certified for fantasy species'},
 {'id':'wolf','ref':'https://www.nps.gov/yell/learn/ys-24-1-yellowstone-wolf-facts.htm','status':'wolf survival ration 3.25 kg/day and territory/pack comparators; no direct transfer to desert hounds'},
 {'id':'muskrat','ref':'Clark 2000 Ecology of muskrats in prairie wetlands, https://hero.epa.gov/reference/3349312/ ; BC Wildlife muskrat https://www2.gov.bc.ca/assets/gov/sports-recreation-arts-and-culture/outdoor-recreation/fishing-and-hunting/hunting/trapping/muskrat.pdf','status':'spring 100–200/km² of suitable marsh, high autumn density, two–three litters, 13–22% annual survival; patchy wetland and winter constraints'},
 {'id':'fish','ref':'Downing & Plante 1993, Production of fish populations in lakes, https://experts.umn.edu/en/publications/production-of-fish-populations-in-lakes/','status':'size/standing biomass/productivity depend on water conditions; use unchanged R18 fish biomass/recruitment, no new productivity'},
 {'id':'model','ref':'V119b/V120k/V121a forage and prey stages; R20 bounds are provisional','status':'assumptions; no physical capacity/food quality certification'}]
# Keep all row IDs/quantities, R19 energy corrections intact.
res=[dict(x,R20_before_kg=x['R19_remaining_kg'],R20_credit_kg=0.,R20_remaining_kg=x['R19_remaining_kg'],R20_allocations=[]) for x in P['residual_index']]
# Full primary group intervals recovered from V119w. No reassignment of pool IDs.
groups={}
for f in sorted(R.glob('v119w_groups_*.json')):
 for x in read(f.name)['scope_groups']:
  if x['profile'] in profiles and x['scope']==x['profile']+':encounter':
   groups[x['profile']]=[dict(size=g['size'],pool=x['pool_dictionary'][g['slots'][0][0]],start=g['slots'][0][1],n=g['slots'][0][2],scope=x['scope'],source_file=f.name) for g in x['groups']]
assert [sum(x['n'] for x in groups[p]) for p in profiles]==[3195,1265,299,78,5005]
# Death dog groups dispersed only in a conditional placement overlay, with no export
# from local R19 food. First 30 pack-size outcomes (5..34) = 585 dogs local.
regions={
 'bully':dict(profile='S0042',tile='tile:0253',members=groups['S0042'],eligible=.5,workshare=.9,speed=18,water=2,old=True),
 'dog-local':dict(profile='S0089',tile='tile:0201',members=groups['S0089'][:30],eligible=.75,workshare=.70,speed=25,water=2,old=True),
 'dog-remote':dict(profile='S0089',tile='tile:0207',members=groups['S0089'][30:],eligible=.75,workshare=.70,speed=25,water=2,old=False),
 'kreen':dict(profile='V7A019',tile='tile:0233',members=groups['V7A019'],eligible=.7,workshare=.70,speed=25,water=1,old=False,relocated_from='tile:0249'),
 'troll':dict(profile='S0464',tile='tile:0474',members=groups['S0464'],eligible=.65,workshare=.7,speed=20,water=5,old=False),
 'tasloi':dict(profile='S0448',tile='tile:0220',members=groups['S0448'],eligible=.65,workshare=.65,speed=18,water=1,old=True)}
# Five neighbouring shore districts; divide stable groups by cumulative members,
# not by repeated census. Local rotations range along the district's bank,
# never all 3,195 individuals commuting to the farthest possible patch.
bully_template=regions.pop('bully')
sector_edges=[.4460949622435916,.466,.486,.506,.526,.5546057831243653]
sets=[[] for _ in range(5)];off=0
for m in bully_template['members']:
 i=min(4,int((off+m['n']/2)*5/3195));sets[i].append(m);off+=m['n']
for i,ms in enumerate(sets):
 regions['bully-%d'%i]=dict(bully_template,members=ms,sector=[sector_edges[i],sector_edges[i+1]])
for r in regions.values():r['n']=sum(x['n'] for x in r['members'])
# Group habitat districts on already suitable receiver tile, exact nonoverlapping
# latitude strips with area proportional to members; not new surface area.
for k,r in regions.items():
 box=T[r['tile']]['box'];a,b,c,d=box;off=0.
 if k.startswith('bully'):
  a,c=r['sector'];b=T['tile:0261']['box'][1];d=T['tile:0261']['box'][3]
 for m in r['members']:
  m['camp_tile']=r['tile'] if not k.startswith('bully') else 'shore district (conditional)';m['camp_box']=[a,b+(d-b)*off/r['n'],c,b+(d-b)*(off+m['n'])/r['n']];off+=m['n']
  if k.startswith('bully'):
   a0=a+(c-a)*(off-m['n'])/r['n'];a1=a+(c-a)*off/r['n']
   m['camp_box']=[a0,b,a1,d]
   m['shore_camp_point']=[(a0+a1)/2,d]
 r['dispersal_status']='conditional camp districts; simultaneous groups intact; actual breeding, local habitat and route occupancy held'
# analytic body-mass comparison, no reduction to inherited resource energy.
for pr,src in source.items():
 rows=[x for x in res if x['profile']==pr]
 ids={x['population_id'] for x in rows}
 gross=sum(x['R19_required_kg']*E[x['R19_resource']] for x in rows)
 # add only already satisfied earlier resource, not historical nominal required again.
 gross+=sum(x['satisfied']*E[x['resource_id']] for p in B['periods'][:4] for x in p['demands'] if x['population_id'] in ids and x['resource_id'] in E)
 gross+=sum(x['R18_credit_kg']*E[x['resource']] for x in rows)
 n=sum(places[i]['quantity'] for i in ids if i in places)
 src['proxy_MJ_per_day_per_placed_equivalent']=gross/(365*n) if n else None
 # Basal reference only: classic mammalian 0.293 M^.75 MJ/d, FMR 1.5–3x scenario;
 # reptiles/amphibians and insects no validated scale, 0.1–1 of mammalian FMR stress only.
 lo,hi=src['mass_kg'];src['mammalian_FMR_screen_MJ_day']=[.293*lo**.75*1.5,.293*hi**.75*3]
 src['ectotherm_screen_MJ_day']=[src['mammalian_FMR_screen_MJ_day'][0]*.1,src['mammalian_FMR_screen_MJ_day'][1]] if pr in ('S0042','V7A019') else None
 src['adopted_change']='none; no verified metabolic measurement, full V121a energy retained'
def area(b):return G['surface_km2']*(b[2]-b[0])*(b[3]-b[1])
def overlap(a,b):return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))
def cut(a,b):
 x,y,X,Y=a;u,v,U,V=max(x,b[0]),max(y,b[1]),min(X,b[2]),min(Y,b[3])
 if U<=u or V<=v:return [a]
 return [z for z in ([x,y,u,Y],[U,y,X,Y],[u,y,U,v],[u,V,U,Y]) if area(z)>1e-7]
def free(tile,extra=()):
 boxes=[T[tile]['box']]
 for h in [x['box'] for x in old.values() if x['tile']==tile]+list(extra):
  boxes=[z for a in boxes for z in cut(a,h)]
 return boxes
def split(b,weights,axis=1):
 out=[];a=b[axis];span=b[axis+2]-a;off=0
 for w in weights:
  z=list(b);z[axis]=a+span*off;off+=w;z[axis+2]=a+span*off;out.append(z)
 return out
def dist(a,b):
 la,lb=(math.asin(2*p[1]-1) for p in (a,b))
 return G['radius_km']*(abs(la-lb)+2*math.pi*abs(a[0]-b[0])*max(math.cos(la),math.cos(lb),1e-6))
def center(b):return [(b[0]+b[2])/2,(b[1]+b[3])/2]
def boxdist(b,p):return max(dist([x,y],p) for x in (b[0],b[2]) for y in (b[1],b[3]))
# Rotating accessible patches: disjoint seasonal lanes; physical shelter retains
# breeding stock; if a whole patch is depleted down to zero it has no recruits.
# Subsequent three quarters have zero bullywug catch from that patch.
def stage_series(density,kind):
 if kind=='wet':
  mass=[.5,1.3];cycle=[[1.2,2],[0,1.4],[1.8,.98],[3,1.8],[1.2,2]]
  surv=[.65,.7];rec=[0,2.16,3.6,1.44];out=[]
  for q in range(4):
   o=[x*density for x in cycle[q]];t=[x*density for x in cycle[q+1]]
   pre,nat,prod=stages(o,mass,surv,rec[q]*density);out.append((o,pre,t,mass,nat,prod,[max(0,x-y) for x,y in zip(pre,t)]))
  return out
 if kind=='ungulate':
  mass=[20,45];t=[density,2*density];peak,nat,prod=stages(t,mass,[.7,.9],1.5*density)
  surplus=[x-y for x,y in zip(peak,t)];cur=[x+s*.25 for x,s in zip(t,surplus)];out=[]
  for q in range(4):
   o=cur.copy();pre=peak.copy() if q==1 else o.copy();sur=[s*.25 for s in surplus]
   end=[x-y for x,y in zip(pre,sur)]
   out.append((o,pre,t,mass,nat if q==1 else 0,prod if q==1 else 0,sur));cur=end
  return out
 mass=[.5,2];t=[density,2*density];pre,nat,prod=stages(t,mass,[.7,.78],1.8*density)
 return [(t,pre,t,mass,nat,prod,[x-y for x,y in zip(pre,t)]) for q in range(4)]
# small negative and positive fixture: annual stage sequence closes with
# available tranche removed, but breeding-stock harvest fails.
for o,pre,t,m,nat,prod,s in stage_series(1,'wet'):
 assert all(x>=y-1e-7 for x,y in zip(pre,t))
 try:phase(o,pre,t,m,prod,nat,s,[0,0],[0,0],[x+3 for x in s])
 except AssertionError:pass
 else:raise AssertionError('breeding liquidation accepted')
fish_site=Z['fish_access']['intensified_existing_fishery_alternatives'][1]['sites'][0]
def build(mult,access_bonus,scenario,allocate=False):
 dom=[]
 # Domain's boxes are either exclusive new lane or expressly shared existing
 # forage/expiry. Never add area for shared lanes; validate parent depletion.
 def add(name,k,tile,b,kind,rate,*,density=0,forage=0,water=0,season=(.25,)*4,access=.6,comp=.5,rot=None,parent=None):
  a=area(b);h=dict(id='R20:'+name,region=k,tile=tile,box=b,area_km2=a,kind=kind,rate_live_kg_day=rate,source_parent=parent,shared_existing=bool(parent),additional_world_area_km2=0,quarter_rotation=rot,quarters=[],physical_verified=False)
  if not parent and kind!='fish':
   assert T[tile]['owner']=='H:reserved' and not any(u['tile']==tile for u in G['land_uses']+Z['land_uses'])
  actual=FI if kind=='fish' else F if kind=='plant-expiry' else AN
  h['actual_resource']=actual;h['parameters']=dict(density_scale=density*mult,forage_kg_dry_km2_y=forage,water_mm_y=water,season=season,access=min(.9,access+access_bonus),competing_fraction=comp,edible_yield=1 if kind=='plant-expiry' else .65,handling=.10,work_MJ_day=2.5)
  if kind in ('wet','dry','ungulate'):
   # Maximum density must fit each quarterly feed and water bound. Lower
   # the PREY stock, never user demand; solve linear bound before replay.
   serial=stage_series(density*mult,kind);cap=1.
   for q,(o,pre,t,m,nat,prod,s) in enumerate(serial):
    if parent:
     z=old[parent]['quarters'][q];fd=z['forage_production_kg']*.6*.75-z['forage_consumed_kg'];wa=z['water_expired_l']
     # shared native biomass peak cap ensures no unbounded stacking; desert
     # 150kg/km², island 1100kg/km² provisional.
     cap=min(cap,max(0,(150 if k.startswith('dog') else 1100)*a-z['stage']['peak_kg'])/(dot(pre,m)*a))
    else:fd=a*forage*season[q]*.6*.75;wa=a*water*1e6*season[q]*.1
    cap=min(cap,fd/(dot(pre,m)*a*.025*DAYS[q]),wa/(dot(pre,m)*a*.05*DAYS[q]))
   h['density_bound_factor']=max(0,cap);serial=stage_series(density*mult*max(0,cap)*a,kind)
  for q in range(4):
   if kind in ('wet','dry','ungulate'):
    o,pre,t,m,nat,prod,s=serial[q]
    assert all(x>=y-1e-5 for x,y in zip(pre,t))
    if parent:
     z=old[parent]['quarters'][q];fd=z['forage_production_kg']*.6*.75-z['forage_consumed_kg'];wa=z['water_expired_l'];gross=fd;competitor_feed=0
    else:gross=a*forage*season[q];competitor_feed=.4*gross;fd=.75*(gross-competitor_feed);wa=a*water*1e6*season[q]*.1
    feed=dot(pre,m)*.025*DAYS[q];drink=dot(pre,m)*.05*DAYS[q]
    assert feed<=fd+1e-5 and drink<=wa+1e-5
    limit=dot(s,m)*(1-comp)*h['parameters']['access'] if rot in (None,q) else 0.
    z=dict(quarter=q,opening_live_kg=dot(o,m),pre=pre,target=t,opening=o,mass=m,natural_live_kg=nat,production_live_kg=prod,scheduled=s,competing_live_kg=dot(s,m)*comp,forage_production_kg=gross,forage_competing_kg=competitor_feed,forage_accessible_kg=fd,forage_consumed_kg=feed,water_production_l=wa,water_consumed_l=drink,cap_live_kg=limit)
   elif kind=='fish':
    z0=fish_site['quarters'][q];scale=a/fish_site['area_km2'];expiry=z0['expiry_before_live_kg']*scale
    limit=min(expiry,a*z0['available_live_per_km2']*(.9-z0['old_access'])) if rot==q else 0.
    z=dict(quarter=q,opening_live_kg=z0['opening_live_kg']*scale,closing_live_kg=z0['closing_live_kg']*scale,production_live_kg=z0['recruit_live_kg']*scale,natural_live_kg=z0['mortality_live_kg']*scale,competing_live_kg=z0['competing_live_kg']*scale,old_harvest_live_kg=z0['old_harvest_live_kg']*scale,expiry_before_kg=expiry,cap_live_kg=limit,water_production_l=0,water_consumed_l=0)
   elif kind=='prey-expiry':
    z0=old[parent]['quarters'][q];available=z0['expiry_live_kg'];surplus=dot(z0['stage']['focal'],z0['stage']['mass'])+available
    limit=min(available,max(0,surplus*h['parameters']['access']-z0['catch_live_kg']))
    z=dict(quarter=q,expiry_before_kg=available,cap_live_kg=limit,water_production_l=0,water_consumed_l=0)
   else:
    z0=old[parent]['quarters'][q];available=z0['expiry_kg'];limit=min(available,max(0,z0['production_kg']*.5*h['parameters']['access']-z0['harvest_kg']))
    z=dict(quarter=q,expiry_before_kg=available,cap_live_kg=limit,water_production_l=0,water_consumed_l=0)
   h['quarters'].append(z)
  dom.append(h)
 # Only physically disjoint slices in the existing fishery, same R18 recruitment.
 # Shore blocks rotate by quarter; no use of the other R18 site, old fish catch retained.
 for k,r in regions.items():
  if not k.startswith('bully'):continue
  u,U=r['sector']
  def clipped(boxes):
   return [z for b in boxes if (z:=[max(b[0],u),b[1],min(b[2],U),b[3]])[2]>z[0]+1e-12]
  for i,b in enumerate(clipped(free('tile:0253',[fish_site['box']]))):
   for q,z in enumerate(split(b,[.43,.07,.07,.43],1)):
    add('%s-fish-%d-%d'%(k,i,q),k,'tile:0253',z,'fish',12,rot=q)
  for tile in ('tile:0260','tile:0261','tile:0262'):
   for i,b in enumerate(clipped(free(tile))):
    for q,z in enumerate(split(b,[.43,.07,.07,.43],1)):
     add('%s-marsh-%s-%d-%d'%(k,tile[-4:],i,q),k,tile,z,'wet',10,density=110,forage=45000,water=100,season=(.15,.25,.35,.25),access=.65,comp=.55,rot=q)
 for i,b in enumerate(free('tile:0201')):
  add('dog-local-%d'%i,'dog-local','tile:0201',b,'dry',8,density=24,forage=4000,water=5,season=(.2,.3,.3,.2),access=.65,comp=.50)
 add('dog-local-additional-prey','dog-local','tile:0201',old['R19:desert-game']['box'],'dry',8,density=12,season=(.2,.3,.3,.2),access=.65,comp=.5,parent='R19:desert-game')
 add('dog-remote-desert','dog-remote','tile:0207',T['tile:0207']['box'],'dry',8,density=24,forage=4000,water=5,season=(.25,.25,.25,.25),access=.65,comp=.50)
 add('thri-kreen-desert','kreen','tile:0233',T['tile:0233']['box'],'dry',10,density=24,forage=4000,water=5,season=(.2,.3,.3,.2),access=.7,comp=.5)
 a,b=split(T['tile:0474']['box'],[.78,.22],0)
 add('troll-ungulates','troll','tile:0474',a,'ungulate',42,density=6,forage=45000,water=100,season=(.15,.25,.35,.25),access=.65,comp=.65)
 add('troll-marsh-game','troll','tile:0474',b,'wet',28,density=110,forage=45000,water=100,season=(.15,.25,.35,.25),access=.6,comp=.65)
 add('tasloi-shared-native-feed','tasloi','tile:0220',old['R19:island-game']['box'],'dry',6,density=70,access=.7,comp=.5,parent='R19:island-game')
 add('tasloi-game-expiry','tasloi','tile:0220',old['R19:island-game']['box'],'prey-expiry',6,access=.85,parent='R19:island-game')
 add('tasloi-plant-expiry','tasloi','tile:0220',old['R19:island-edible-plants']['box'],'plant-expiry',5,access=.9,parent='R19:island-edible-plants')
 # immutable R19 labour and satisfied food charged to old recipient region.
 def prior(k,q):
  r=regions[k];ids={x['population_id'] for x in res if x['profile']==r['profile'] and x['placement_tile']==r.get('tile')};used=0.
  if not r['old']:return 0.
  for x in B['periods'][q]['demands']:
   if x['population_id'] not in ids or x['resource_id'] not in E:continue
   used+=x['satisfied']/(8*.65 if x['resource_id'] in (AN,FI) else 5)
  for h in P['domains']:
   z=h['quarters'][q];active={a['population_id'] for a in z['allocations'] if a['population_id'] in ids}
   used+=sum(a['days'] for a in z['allocations'] if a['population_id'] in ids)
   used+=sum(z['labour'][id]['rotation_days'] for id in sorted(active))
  return used*(r['n']/3195 if k.startswith('bully') else 1.)
 def quota(k,q):
  r=regions[k];pr=r['profile'];rr=[x for x in res if x['profile']==pr and int(x['period'][-1])-1==q and x['placement_tile'] is not None and x['R20_before_kg']>0]
  out=[]
  for x in rr:
   if pr=='S0089':
    # Allocate the full old corrected requirement to disjoint packs by head;
    # R19 catch retained entirely in original desert, never exported.
    v=x['R19_required_kg']*r['n']/1265-(x['R19_credit_kg'] if k=='dog-local' else 0.)
    assert v>=-1e-6
   else:v=x['R20_before_kg']*(r['n']/3195 if k.startswith('bully') else 1.)
   out.append(dict(row=x['id'],resource=x['R19_resource'],kg=max(0,v)))
  return out
 work=[];outrows=[]
 for k,r in regions.items():
  hs=[h for h in dom if h['region']==k]
  for q in range(4):
   qq=quota(k,q);demand={resource:sum(x['kg'] for x in qq if x['resource']==resource) for resource in [AN,F]}
   # Use one movement budget for ALL lanes, not one free movement per stock.
   # Dispersed remote groups occupy their conditional districts; old anchor
   # group travels to seasonal lake/wetland blocks, returning to preserve R19.
   possible=[h for h in hs if h['quarters'][q]['cap_live_kg']>1e-6]
   if k.startswith('bully'):
    # Each group moves within its local district, not the whole basin.
    # Same shore catchment can access R19 seasonal food; charge additional
    # anchor-to-district movement in Q2 and Q4 when harvesting regimes change.
    camps=[m['shore_camp_point'] for m in r['members']]
    distance=max((boxdist(h['box'],p) for h in possible for p in camps),default=0)
    legacy=places['ENCOUNTER/S0042:encounter']['point']
    legacy_transition=max(dist(legacy,p) for p in camps) if q in (1,3) else 0.
    distance+=legacy_transition/2
   elif k in ('dog-local','tasloi'):
    key='ENCOUNTER/S0089:encounter' if k=='dog-local' else 'ENCOUNTER/S0448:encounter:forage:0'
    distance=max((boxdist(h['box'],places[key]['point']) for h in possible),default=0)
   else:
    distance=max(boxdist(m['camp_box'],center(m['camp_box'])) for m in r['members'])
   moves=math.ceil(distance*2/r['speed']);available=max(0,r['n']*r['eligible']*(DAYS[q]*r['workshare']-moves)-prior(k,q))
   # One LP, seasonal energy and unique worker-day caps. All quotas remain
   # region-specific. No stock sold across desert/plane.
   factors=[(1 if h['kind']=='plant-expiry' else .65)*.9-2.5/h['rate_live_kg_day']/E[h['actual_resource']] for h in hs]
   equivalent=[f*E[h['actual_resource']]/E[F if h['kind']=='plant-expiry' else AN] for h,f in zip(hs,factors)]
   caps=[h['quarters'][q]['cap_live_kg'] for h in hs]
   lp=linprog([-f*E[h['actual_resource']] for h,f in zip(hs,factors)],A_ub=[[1/h['rate_live_kg_day'] for h in hs],[v if h['kind']!='plant-expiry' else 0 for h,v in zip(hs,equivalent)],[v if h['kind']=='plant-expiry' else 0 for h,v in zip(hs,equivalent)]],b_ub=[available,demand[AN],demand[F]],bounds=[(0,c) for c in caps],method='highs')
   assert lp.success,(k,q,lp.message)
   actual_work=sum(v/h['rate_live_kg_day'] for h,v in zip(hs,lp.x))
   base_water=(6 if k=='dog-remote' else 5 if k=='kreen' else 0)*r['n']*DAYS[q]
   water_extra=(actual_work+r['n']*r['eligible']*moves)*r['water']+base_water
   # Actual water available to new work only from finite unused water, not
   # R19 drinking stock or newly invented wells. Island shared-feed lane
   # debits R19 water expiry. Bullywug lake water distinct withdrawal held.
   wfree=sum(max(0,h['quarters'][q]['water_production_l']-h['quarters'][q]['water_consumed_l']) for h in hs)
   assert water_extra<=wfree+1e-5,(k,q,water_extra,wfree)
   remwater=water_extra
   for h,v,f,ev in zip(hs,lp.x,factors,equivalent):
    z=h['quarters'][q];v=float(v);ed=v*(1 if h['kind']=='plant-expiry' else .65);delivered=v*f;resource=F if h['kind']=='plant-expiry' else AN
    z.update(catch_live_kg=v,edible_yield=(1 if h['kind']=='plant-expiry' else .65),handling_loss_kg=ed*.1,work_food_kg=v/h['rate_live_kg_day']*2.5/E[h['actual_resource']],delivered_kg=delivered,credit_resource=resource,credit_kg=v*ev,allocations=[],work_days=v/h['rate_live_kg_day'])
    w=min(remwater,max(0,z['water_production_l']-z['water_consumed_l']));z['work_water_l']=w;remwater-=w
    if h['kind'] in ('wet','dry','ungulate'):
     s=z['scheduled'];den=dot(s,z['mass']);p=phase(z['opening'],z['pre'],z['target'],z['mass'],z['production_live_kg'],z['natural_live_kg'],s,[x*h['parameters']['competing_fraction'] for x in s],[0,0],[x*v/den if den else 0 for x in s])
     z['stage']=p;z['closing_live_kg']=dot(p['closing'],z['mass']);z['expiry_live_kg']=dot(p['density_loss'],z['mass'])
     z['forage_expired_kg']=z['forage_production_kg']-z['forage_competing_kg']-z['forage_consumed_kg']
    else:z['expiry_live_kg']=z['expiry_before_kg']-v
    z['water_expired_l']=z['water_production_l']-z['water_consumed_l']-z['work_water_l']
    # Explicitly allocate proportional credits against each regional row quota.
    for x in qq:
     if x['resource']==resource and demand[resource]>0 and v>1e-9:
      proportion=x['kg']/demand[resource];rec=dict(row=x['row'],region=k,domain=h['id'],q=q,actual_resource=h['actual_resource'],actual_kg=delivered*proportion,credit_kg=v*ev*proportion)
      z['allocations'].append(rec);outrows.append(rec)
   assert abs(remwater)<1e-5
   work.append(dict(region=k,quarter=q,live_capture_work_lower_days_if_full_demand=sum(demand.values())/max((f*h['rate_live_kg_day'] for h,f in zip(hs,equivalent)),default=1),demand_kg=demand,credit_kg={x:sum(h['quarters'][q]['credit_kg'] for h in hs if h['quarters'][q]['credit_resource']==x) for x in demand},production_only_cap_kg={x:sum(c*v for h,c,v in zip(hs,caps,equivalent) if (F if h['kind']=='plant-expiry' else AN)==x) for x in demand},prior_days=prior(k,q),eligible=r['n']*r['eligible'],movement_days=moves,collection_bound_km=distance,available_days=available,new_work_days=actual_work,additional_work_water_l=water_extra,relocated_opening_water_l=base_water))
 # Two cycles must close each distinct prey stage; R19 biomass never reproduced twice.
 for h in dom:
  if h['kind'] in ('wet','dry','ungulate'):
   for q in range(4):
    for a,b in zip(h['quarters'][q]['stage']['closing'],h['quarters'][(q+1)%4]['stage']['opening']):assert near(a,b)
 return dict(scenario=scenario,domains=dom,work=work,allocations=outrows)
# Lower and upper credible sensitivity screens are mutually exclusive. Middle
# reference preserves legacy rates, higher prey density still capped by feed,
# combined biomass and water; not an owner-approved actual ecology.
candidates=[build(.65,-.10,'lower'),build(1.,0.,'reference'),build(1.35,.08,'favourable')]
# choose reference (avoids optimizing on favourable assumptions), report alternatives.
chosen=candidates[1];byid={x['id']:x for x in res}
for a in chosen['allocations']:
 x=byid[a['row']];x['R20_allocations'].append(a);x['R20_credit_kg']+=a['credit_kg']
for x in res:
 x['R20_remaining_kg']=x['R20_before_kg']-x['R20_credit_kg'];assert x['R20_remaining_kg']>=-1e-5
 x['R20_remaining_kg']=max(0,x['R20_remaining_kg'])
before=C.Counter();credit=C.Counter();remaining=C.Counter();species=C.defaultdict(C.Counter)
for x in res:
 k=x['R19_resource'];before[k]+=x['R20_before_kg'];credit[k]+=x['R20_credit_kg'];remaining[k]+=x['R20_remaining_kg']
 if x['profile'] in profiles:species[x['profile']][k]+=x['R20_remaining_kg']
for k in before:assert near(before[k],P['remaining_kg'][k])
# Group-level closing credits: intersect physical V119w slots with each
# demand interval; local/remote death dog subsets are disjoint. Crews pool
# time inside a region, not new identity. Charge old work before new work.
def intersection(m,iv):
 return max(0,min(m['start']+m['n'],iv['start']+iv['n'])-max(m['start'],iv['start'])) if m['pool']==iv['pool_id'] else 0
for a in chosen['allocations']:
 x=byid[a['row']];r=regions[a['region']];iv=places[x['population_id']]['census_interval']
 eligible=[(m,intersection(m,iv)) for m in r['members']]
 n=sum(n for m,n in eligible);assert n>0
 a['recipient_group_shares']=[dict(pool=m['pool'],start=m['start'],n=m['n'],recipient_n=o,credit_kg=a['credit_kg']*o/n) for m,o in eligible if o]
 # row and domain allocations reference same object; both carry shares
for w in chosen['work']:
 r=regions[w['region']];q=w['quarter']
 # Aggregate within a single region's unique group crews. For old tasloi
 # charge prior by real slot intervals; for original dog and bully pool
 # historical catch is assigned only to locally compatible groups.
 prior_per=C.Counter()
 if r['profile']=='S0448':
  ids={x['population_id'] for x in res if x['profile']=='S0448' and x['placement_tile']=='tile:0220'}
  for x in B['periods'][q]['demands']:
   if x['population_id'] not in ids or x['resource_id'] not in E:continue
   iv=places[x['population_id']]['census_interval'];cost=x['satisfied']/(8*.65 if x['resource_id'] in (AN,FI) else 5)
   for m in r['members']:prior_per[m['start']]+=cost*intersection(m,iv)/iv['n']
  for h in P['domains']:
   z=h['quarters'][q];used={a['population_id'] for a in z['allocations'] if a['population_id'] in ids}
   for id in sorted(used):
    iv=places[id]['census_interval'];cost=z['labour'][id]['rotation_days']+sum(a['days'] for a in z['allocations'] if a['population_id']==id)
    for m in r['members']:prior_per[m['start']]+=cost*intersection(m,iv)/iv['n']
 else:
  for m in r['members']:prior_per[m['start']]=w['prior_days']*m['n']/r['n']
 assert near(sum(prior_per.values()),w['prior_days'])
 caps=[max(0,m['n']*r['eligible']*(DAYS[q]*r['workshare']-w['movement_days'])-prior_per[m['start']]) for m in r['members']]
 assert w['new_work_days']<=sum(caps)+1e-5
 w['group_work']=[dict(pool=m['pool'],start=m['start'],n=m['n'],prior_days=prior_per[m['start']],available_days=v,new_days=w['new_work_days']*v/sum(caps) if sum(caps)>0 else 0) for m,v in zip(r['members'],caps)]
 w['necessary_production_multiplier']={k:(w['demand_kg'][k]/w['production_only_cap_kg'][k] if w['production_only_cap_kg'][k]>1e-8 else None) for k in w['demand_kg']}
 w['necessary_capture_productivity_multiplier']=(w['live_capture_work_lower_days_if_full_demand']/w['available_days'] if w['available_days']>1e-8 else None)
for h in chosen['domains']:
 if h['quarter_rotation'] is not None:
  q=h['quarter_rotation'];z=h['quarters'][q]
  h['accessible_tranche_fraction_taken']=z['catch_live_kg']/z['cap_live_kg'] if z['cap_live_kg']>0 else None
  h['behaviour_status']='depletion of accessible tranche only if protected brood refuges actually inaccessible; partial catch does not establish voluntary departure'
 h['opening_new_support_head']=sum(h['quarters'][0]['stage']['opening']) if h['kind'] in ('wet','dry','ungulate') else None
 h['annual_delivered_kg']=sum(z['delivered_kg'] for z in h['quarters'])
summary=[]
for c in candidates:
 by=C.defaultdict(C.Counter)
 for w in c['work']:
  for k,v in w['demand_kg'].items():by[w['region']][k]+=v-w['credit_kg'][k]
 summary.append(dict(scenario=c['scenario'],remaining_by_region_kg=by,work=c['work']))
detail=dict(version='V121b',parent='V121a',source_sha256=P['source_sha256'],inputs={n:sha(n) for n in (PN,GN,ZN,BN,'v119w_mandatory_census.json',*sorted({m['source_file'] for x in regions.values() for m in x['members']}))},surface_km2=G['surface_km2'],radius_km=G['radius_km'],gravity_g=1,active=False,baseline_changed=False,physical_verified=False,global_feasible=False,source_review=source,source_refs=source_refs,regions=regions,domains=chosen['domains'],work=chosen['work'],alternative_screens=summary,residual_index=res,before_kg=before,conditional_credit_kg=credit,remaining_kg=remaining,scoped_remaining_kg=species,additional_surface_km2=0,additional_humans=0,additional_managed_livestock=0,conditional_new_wild_support_opening_head=sum(h['opening_new_support_head'] or 0 for h in chosen['domains']),new_native_land_km2=sum(h['area_km2'] for h in chosen['domains'] if not h['shared_existing'] and h['kind']!='fish'),additional_existing_fishery_slice_km2=sum(h['area_km2'] for h in chosen['domains'] if h['kind']=='fish'),deferred=['underground systems','Astral production','unplaced tasloi','other mandatory resource/physical obligations'],holds=['No source evidence of voluntary sustainable bullywug quotas; physically inaccessible breeding refuges and catch-limited rotation are conditional. Full breeding-stock depletion fails replacement.','Water/food access, precise group occupancy and local competition remain unverified; no actual territory claimed.','Conditional source-compatible thri-kreen and remote dog group placement overlays, active geometry unchanged.','Existing R19 terminal and all unrelated obligations preserved; no magical or mandatory identity prey.'])
out=R/'v121b_prey_detail.json.gz';blob=pack(detail)
if '--write' in sys.argv:out.write_bytes(blob)
else:assert out.read_bytes()==blob
manifest={k:detail[k] for k in ('version','parent','source_sha256','inputs','surface_km2','radius_km','gravity_g','active','baseline_changed','physical_verified','global_feasible','before_kg','conditional_credit_kg','remaining_kg','scoped_remaining_kg','additional_surface_km2','additional_humans','additional_managed_livestock','conditional_new_wild_support_opening_head','new_native_land_km2','additional_existing_fishery_slice_km2','deferred','holds')}
manifest.update(detail=str(out),detail_sha256=hashlib.sha256(blob).hexdigest(),replay='research/reconciliation/v121b_prey_replay.json',scenarios=[dict(scenario=x['scenario'],remaining_by_region_kg=x['remaining_by_region_kg']) for x in summary],scope_work=[{k:v for k,v in w.items() if k!='group_work'} for w in chosen['work']],credited_rows=sum(x['R20_credit_kg']>0 for x in res))
mf=R/'v121b_prey_candidate.json';txt=json.dumps(manifest,indent=2,sort_keys=True)+'\n'
if '--write' in sys.argv:mf.write_text(txt)
else:assert mf.read_text()==txt
print('R20 credits',dict(credit),'remaining',dict(remaining))
for k,v in species.items():print(k,dict(v))
