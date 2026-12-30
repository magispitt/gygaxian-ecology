"""R23 demand-side overlay; V120h and all older production ledgers remain immutable."""
import collections as C, copy, gzip, hashlib, json, math, sys
from pathlib import Path
from physical_supply_v120x import candidate
R=Path('research/reconciliation')
def read(n):
 p=R/n;return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def sha(n):return hashlib.sha256((R/n).read_bytes()).hexdigest()
def pack(x):return gzip.compress(json.dumps(x,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0)
def close(a,b):return math.isclose(a,b,abs_tol=1e-4,rel_tol=1e-8)
files=['v121d_capacity_detail.json.gz','v120t_resource_closure_ledger.json.gz','v120h_global_audit.json.gz','v120y_physical_geometry.json.gz','v120y_physical_detail.json.gz','v120z_ordinary_detail.json.gz','v121a_creature_detail.json.gz','v121b_prey_detail.json.gz','v121c_subterranean_detail.json.gz','v120h_global_ledger.json.gz','v119w_mandatory_census.json']
D,T,A,G,Y,Z,B,C20,U,H,W=map(read,files)
M,F,K,I='RES:animal_edible','RES:forage_dry','RES:crop_dry','RES:fish_edible'
E={M:6.,F:7.,K:14.,I:5.}
# V120l cereals replace the ordinary crop portion; use inherited dry crop energy
# proxy, not a second crop claim. The specialised ledger's MJ remains MJ.
EF=E|{'RES:managed_animal_edible':6.,'RES:V120l_crop:cereal':14.,'RES:V120l_crop:pulse':14.,'RES:V120l_crop:oilseed':14.,'RES:V120l_human_animal_energy':1.,'RES:forage_dry:browse':7.,'RES:forage_dry:mast':7.}
DAYS=[91,91,91,92]
# body masses (low/ref/high kg), activity/assimilation multiplier (low/ref/high).
# factor multiplies conventional mammalian basal proxy, not empirical fantasy FMR.
# Mammal-like 1.5–3.2; flight elevated; low/intermediate thermal factor for
# ambush/invertebrate/amphibious forms; endothermic alternative retained.
classes={
 'giant_endotherm':(1.5,2.2,3.2),
 'active_flight':(2.,3.5,5.),
 'large_predator':(1.6,2.5,3.8),
 'burrowing_intermediate':(.15,1.2,3.),
 'worm_ectotherm_burrow':(.12,.35,2.5),
 'ambush_ectotherm':(.10,.30,1.5),
 'small_rodent':(1.6,2.8,4.),
 'amphibious_intermediate':(.20,1.4,3.),
 'small_reptile':(.12,.45,2.5),
}
# Named profile reference branches, not permanent owner decisions. Prose reviewed
# on the authorized printing; no new statistical-table transcription.
# Shares apply only to upward incremental demand, never erase prior provision.
spec={}
def add(p,page,cls,mass,share,note):
 spec[p]=dict(page=page,physiology_class=cls,mass_kg=mass,increment_energy_shares=share,evidence=note,source='MM2E_1994 extracted prose; mass estimates and physiology conditional unless explicitly printed')
def giant(p,page,kg,share,note,span=(.8,1.25)):
 add(p,page,'giant_endotherm',[kg*span[0],kg,kg*span[1]],share,note)
lb=.45359237
giant('S0173',133,350*lb,{M:.65,K:.35},'Typical 350 lb; meat preferred, plant foods and herds also used.')
giant('S0174',133,1100,{M:.55,K:.45},'Flesh and plants, giant sheep; mass assumed from giant humanoid scale, not printed weight.',(.5,1.8))
giant('S0175',134,7000*lb,{M:.25,K:.75},'17 ft and 7000 lb; much heavier old individuals; inherited crop/animal branch retained.')
giant('S0176',135,650,{M:1.},'Nocturnal meat-eating ettin; mass inferred for exceptionally large two-headed humanoid.',(.5,1.6))
giant('S0177',136,800*lb,{M:.15,K:.85},'Over 800 lb and 10 ft; plant-forward foraging and trade, small meat share.')
giant('S0178',137,7500*lb,{M:.6,K:.4},'Typical male 7500 lb; meat and bread preferred.')
giant('S0180',139,900,{M:.6,K:.4},'Very large misshapen omnivore; mass proxy, ordinary organic foods allowed.',(.5,1.8))
giant('S0181',140,3600,{M:.8,K:.2},'21 ft male, mostly meat; approximate mass rather than relying on unclear OCR digits.')
giant('S0182',141,4500*lb,{M:.75,K:.25},'4500 lb typical; mainly hunted meat.')
giant('S0184',143,2000*lb,{M:.6,K:.4},'2000 lb, mountain sheep, nuts/tubers/plants.')
giant('S0186',145,9000*lb,{M:.75,F:.25},'9000 lb, only fresh food, traded herd animals; fresh vegetation proxy (dry-equivalent, not stored hay).')
giant('S0187',148,700*lb,{F:1.},'700 lb, plant foods/roots; no meat increment.')
giant('V7A005',146,15000*lb,{M:.25,K:.75},'15000 lb; tilling land and gathering food; mixed reference, preserve existing aquatic alternatives.')
add('S0227',178,'active_flight',[454,550,750],{M:1.},'Adult over half a ton; pride/young; horse-kind prey preferred; powered flight is a fantasy axiom, not aerodynamic claim.')
add('S0243',190,'active_flight',[300,450,650],{M:.5,F:.5},'Hippogriff omnivore, solid meat and other food; horse/eagle composite mass proxy, no horse-only requirement.')
add('S0358',284,'large_predator',[500,635,750],{M:1.},'Adult males 1300–1500 lb; sex/age range unquantified, carnivorous.')
add('S0363',290,'ambush_ectotherm',[10,40,150],{M:1.},'Cave ambush, can fast months; juveniles and stored meals remain separate holds, sedentary ectotherm analogue, no free energy.')
add('S0466',352,'burrowing_intermediate',[200,400,700],{M:1.},'8 ft tall, 5 ft wide, muscular/scaly, burrows and raids in pulses; young purple worms and ankheg-like prey; no mandatory creature consumption.')
# typical 25 ft cylinder, assumed 1.0 m diameter, 75% taper, 950 kg/m3;
# exceptionally large reported individuals not assigned to every mandatory worm.
worm_mass=math.pi*.5**2*(25*.3048)*.75*950
add('V49A005',364,'worm_ectotherm_burrow',[2000,worm_mass,12000],{M:1.},'Typical 25 ft source length in historical table; active burrow and solitary; reference cylinder geometry; exceptional 140–150 ft diameter 8–9 ft report separated. No earth/mineral-food credit.')
add('V7A012',300,'small_rodent',[5,12,18],{M:1.},'Small-dog-sized rodent; R22 upper 15 kg/3 factor retained as alternate; burrowing carnivorous profile.')
add('S0042',34,'amphibious_intermediate',[35,65,100],{M:1.},'Frog-like active humanoid, fish/game, meat preferred; depletes local food and migrates. Thermal state not canonical; keep high endotherm branch.')
add('S0326',259,'small_reptile',[.8,2.5,5],{M:.65,F:.35},'One-foot upright gila-like creature, plants/insects/aquatic prey, warm meat preferred; amphibious stages; provisional mass.')
for s in spec.values():
 s['factor']=classes[s['physiology_class']]
 s['MJ_head_day']=[.293*m**.75*f for m,f in zip(s['mass_kg'],s['factor'])]
P={x['id']:x for x in T['populations']};Gpop={x['id']:x for x in G['placements']}
AP={u:x for x in A['census_pools'] for u in x['population_ids']}
rows=[]
for r0 in D['rows_register']:
 r={k:r0[k] for k in ['id','profile','name','population_id','tile','region','plane','period','resource','source_page','bottleneck']}
 r['prior_remaining_kg']=r0['remaining_kg'];r['prior_R22_credit_kg']=r0['credit_kg'];r['prior_R22_delta_MJ']=r0['demand_delta_MJ'];r['remaining_kg']=r0['remaining_kg'];r['demand_correction_MJ']=0.;r['new_supply_kg']=0.;r['allocations']=[]
 rows.append(r)
by=C.defaultdict(list)
for r in rows:by[r['population_id'],r['period']].append(r)
original={r['id']:r for r in D['rows_register']}
cal=[];full_index=[];unrepresented=[];fullgroups=[]
for per in T['periods'][4:8]:
 p=per['id'];q=int(p[-1])-1; groups=C.defaultdict(list)
 for d in per['demands']:
  groups[d['population_id']].append(d)
  r=original.get(d['id'])
  status='indexed_R22' if r else ('unknown' if d['required'] is None else 'inherited_scope_only')
  full_index.append([d['id'],p,d['population_id'],d['resource_id'],d['required'],d['satisfied'],d['unmet'],d.get('scope'),status])
  if not r and d['resource_id'] in EF and (d['unmet'] or 0)>1e-5:unrepresented.append([p,d['id'],d['population_id'],d['resource_id'],d['unmet'],d.get('scope')])
 for pid,ds in sorted(groups.items()):
  rr=by[pid,p];pr=AP.get(pid,{}).get('profile') or (rr[0]['profile'] if rr else None)
  total=sum(d['required']*EF[d['resource_id']] for d in ds if d['resource_id'] in EF and d['required'] is not None)
  prior_delta=sum(r['prior_R22_delta_MJ'] for r in rr)
  residual=sum(r['remaining_kg']*E[r['resource']] for r in rr)
  old=total+prior_delta
  fullgroups.append(dict(population_id=pid,period=p,profile=pr,known_food_proxy_MJ=total,R22_demand_delta_MJ=prior_delta,R22_indexed_residual_MJ=residual,scope_status='indexed_and_inherited' if rr else 'inherited_scope_only',source_ids=[d['id'] for d in ds],unknown_count=sum(d['required'] is None for d in ds)))
  if pr not in spec or not rr or old<=0:continue
  s=spec[pr];pop=P[pid];n=pop['quantity']
  if n is None or n<=0 or pop.get('unit')!='individual' or residual>old+1e-3:continue
  # Only full T energy of the exact compatible pool/period + R22 delta. No
  # summing H or separate variants. Existing numerical provision retained.
  prior_provision=old-residual
  low,ref,high=[n*DAYS[q]*v for v in s['MJ_head_day']]
  # Explicit young pools: half adult ration, not broad assumed age shares.
  # No selected profile has a separately certified young pool in this overlay.
  new_residual=max(0,ref-prior_provision)
  delta=new_residual-residual
  if delta<0:
   for r in rr:
    change=delta*(r['remaining_kg']*E[r['resource']]/residual) if residual else 0.
    r['remaining_kg']=max(0,r['remaining_kg']+change/E[r['resource']]);r['demand_correction_MJ']=change
  elif delta>0:
   for res,share in s['increment_energy_shares'].items():
    inc=delta*share
    r=next((r for r in rr if r['resource']==res),None)
    if r is None:
     r=dict(id=f'R23|{p}|{pid}|{res}',profile=pr,name=rr[0]['name'],population_id=pid,tile=rr[0]['tile'],region=rr[0]['region'],plane=rr[0]['plane'],period=p,resource=res,source_page=str(s['page']),bottleneck='calibrated additional food; delivery/producer unallocated',prior_remaining_kg=0.,prior_R22_credit_kg=0.,prior_R22_delta_MJ=0.,remaining_kg=0.,demand_correction_MJ=0.,new_supply_kg=0.,allocations=[])
     rows.append(r);rr.append(r)
    r['remaining_kg']+=inc/E[res];r['demand_correction_MJ']+=inc
  cal.append(dict(profile=pr,population_id=pid,period=p,n=n,census_interval=pop.get('census_interval'),source_ids=[d['id'] for d in ds],R120t_full_MJ=total,R22_demand_delta_MJ=prior_delta,R22_full_MJ=old,R22_residual_MJ=residual,prior_provision_MJ=prior_provision,reference_full_MJ=ref,low_full_MJ=low,high_full_MJ=high,reference_residual_MJ=new_residual,full_correction_MJ=ref-old,residual_correction_MJ=delta,excess_prior_provision_held_MJ=max(0,prior_provision-ref),row_ids=[r['id'] for r in rr],status='conditional full-pool energy reconciliation; prior provision implied by parent residual, not new supply or placement'))
# Alternative bounds are separate full-pool scenarios; no double-addition.
calmap={(x['population_id'],x['period']):x for x in cal}
for g in fullgroups:
 c=calmap.get((g['population_id'],g['period']))
 g['reference_known_food_proxy_MJ']=c['reference_full_MJ'] if c else g['known_food_proxy_MJ']+g['R22_demand_delta_MJ']
 g['physiology_status']='calibrated_conditional' if c else 'inherited_not_physiologically_certified'
 g['full_correction_MJ']=c['full_correction_MJ'] if c else 0.
# Reuse exact R22 closed producer module if a new compatible parcel exists.
# The whole cohort, crop/livestock/wood/water/material and seasonal service
# replay is replicated, not free labour or a fraction of people.
def area(b):return (b[2]-b[0])*(b[3]-b[1])*G['surface_km2']
def intersect(a,b):
 v=[max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3])]
 return v if v[2]>v[0]+1e-12 and v[3]>v[1]+1e-12 else None
def subtract(b,a):
 k=intersect(b,a)
 if k is None:return [b]
 x,y,X,Y=b;u,v,U,V=k
 return [z for z in ([x,y,u,Y],[U,y,X,Y],[u,y,U,v],[u,V,U,Y]) if z[2]>z[0] and z[3]>z[1] and area(z)>1e-7]
def dist(p,r):
 a,b=[math.asin(2*x[1]-1) for x in (p,r)]
 return G['radius_km']*(abs(a-b)+2*math.pi*abs(p[0]-r[0])*max(math.cos(a),math.cos(b),1e-6))
def maxdist(b,p):return max(dist(p,[x,y]) for x in (b[0],b[2]) for y in (b[1],b[3]))
used=C.defaultdict(list)
for x in G['land_uses']+Y['land_uses']+Z['land_uses']+B['domains']+C20['domains']+U['parcels']+Z['fish_access']['sites']:
 if x.get('box') and x.get('tile'):used[x['tile']].append(x['box'])
for x in D['domains']:
 used[x['tile']].extend(x['boxes'])
for x in D['managed_herds']+D['trades']:
 for k in ('footprint','support_footprint'):
  for a in x.get(k,[]):used[a['tile']].append(a['box'])
template=D['trades'][-1]; stone=[r for r in rows if r['profile']=='S0186' and r['resource']==M]
tiles={x['tile_id']:x for x in G['tiles']};dest=template['recipient_tile'];point=Gpop[stone[0]['population_id']]['point'];lim=120.0 # inherited R22 search radius; cost actual route anew
modules=[];trial=[]
for e in G['edges']:
 if e['interface']!='land' or dest not in (e['a'],e['b']):continue
 tid,anchor,entry=(e['b'],e['mid_b'],e['mid_a']) if e['a']==dest else (e['a'],e['mid_a'],e['mid_b'])
 t=tiles[tid];base=tiles[template['tile']]
 if any(t.get(k)!=base.get(k) for k in ('band','face','owner','medium')):continue
 off=dist(point,entry);dr=(lim-off)/(2*G['radius_km'])
 if dr<=0:continue
 la=math.asin(2*anchor[1]-1);dx=dr/(2*math.pi)
 clip=[anchor[0]-dx,(math.sin(max(-math.pi/2,la-dr))+1)/2,anchor[0]+dx,(math.sin(min(math.pi/2,la+dr))+1)/2]
 b=intersect(t['box'],clip)
 if not b:continue
 free=[b]
 for a in used[tid]:free=[z for b in free for z in subtract(b,a)]
 free=[b for b in free if off+maxdist(b,anchor)<=lim+1e-7]
 avail=sum(map(area,free))
 # Scale exact protected herds/feed-hay cycle, then solve a new integer
 # resident cohort and route costs; no scaling of people or reused workforce.
 route=max((off+maxdist(b,anchor) for b in free),default=0)
 if modules or avail<10:trial.append(dict(tile=tid,available_km2=avail,route_limit_km=lim,status='no suitable remaining parcel or already scoped one module'));continue
 N=min(150,math.floor(avail*.72/(template['pasture_km2']/template['adult_herd'])))
 if N<=0:continue
 frac=N/template['adult_herd'];pasture=template['pasture_km2']*frac
 mod=copy.deepcopy(template);mod['id']='R23:stone-trade-replica:0';mod['template_id']=template['id'];mod['tile']=tid
 external=[];service=[];cartdays=[]
 for q,k in enumerate(mod['quarters']):
  for field in ('delivered_kg','live_harvest_kg','feed_kg','forage_available_kg','grazed_kg','cut_kg','hay_open_kg','hay_close_kg','water_available_l','water_used_l'):k[field]*=frac
  st=k['stage']
  for field in ('opening','closing','target','pre','competition','density_loss','focal','other'):st[field]=[v*frac for v in st[field]]
  for field in ('peak_kg','natural','production'):st[field]*=frac
  journey=math.ceil(route/10);live=k['live_harvest_kg'];hay=live*.025*journey;water=live*.05*journey
  drive=math.ceil(live/50/30+1)*2*journey;cart=math.ceil((hay+water)/180)*max(1,math.ceil(2*route/20))
  wd=N*1.55*DAYS[q]/80+k['cut_kg']/60+N*1.55*3/200/4+drive+cart+k['delivered_kg']/30
  external.append(dict(other_forage=hay,other_water=water));service.append(wd);cartdays.append(cart)
  k.update(journey_days=journey,route_feed_kg=hay,route_water_l=water,drive_days=drive,cart_days=cart,service_days=wd)
 support=candidate(mod['id'],external,service,cartdays,avail-pasture,.8)
 trial.append(dict(tile=tid,available_km2=avail,pasture_km2=pasture,human_area_km2=support.get('exclusive_area_km2'),route_cost_km=route,adult_herd=N,status=support.get('status'),pass_area=support.get('area_pass')))
 if not support.get('area_pass'):continue
 def take(v):
  out=[]
  while v>1e-7:
   b=free.pop(0);n=min(v,area(b));a=b.copy();a[2]=a[0]+(a[2]-a[0])*n/area(b)
   out.append(dict(tile=tid,box=a,area_km2=area(a),anchor=anchor,offset=off,max_km=off+maxdist(a,anchor)));v-=area(a)
   free[:0]=subtract(b,a)
  return out
 mod.update(adult_herd=N,juvenile_herd=.55*N,opening_heads=1.55*N,pasture_km2=pasture,productive_pasture_km2=template['productive_pasture_km2']*frac,opening_material_stone_kg=template['opening_material_stone_kg']*frac,renewal_material_stone_kg_y=template['renewal_material_stone_kg_y']*frac,area_km2=pasture+support['exclusive_area_km2'],support=support,footprint=take(pasture),support_footprint=take(support['exclusive_area_km2']),route_cost_km=route)
 mod['route_max_km']=max(x['max_km'] for x in mod['footprint']+mod['support_footprint'])
 for q,k in enumerate(mod['quarters']):
  rr=[r for r in stone if int(r['period'][-1])-1==q];need=sum(r['remaining_kg'] for r in rr);assert need>=k['delivered_kg']
  k['allocations']=[]
  for r in rr:
   kg=k['delivered_kg']*r['remaining_kg']/need;r['remaining_kg']-=kg;r['new_supply_kg']+=kg
   a=dict(domain=mod['id'],kg=kg,recipient_interval=Gpop[r['population_id']]['census_interval']);r['allocations'].append(a);k['allocations'].append(dict(row=r['id'],**a))
 modules.append(mod)
# Capacities are necessary ideal quantities, not actual additional land credited.
# Per pool/resource/quarter, summed annual stock requirement via annual turnover,
# separate peak storage, crew and water. Reference R22 stage/food/water rates;
# capture support/housing/food costs via whole trade module scaling where compatible.
def capacities(r):
 v=r['remaining_kg'];res=r['resource'];q=int(r['period'][-1])-1
 gross=v/.9
 c=dict(gross_kg_q=gross,delivered_MJ_q=v*E[res],return_cart_days_at_180kg_10km=gross/180*2,prior_season_storage_kg=gross)
 if res==M:
  live=gross/.65;stock=live*4/.2;c.update(live_harvest_kg_q=live,standing_live_kg_if_equal_quarters=stock,forage_kg_q=stock*.025*DAYS[q],prey_water_L_q=stock*.05*DAYS[q],pasture_km2_at_4500kg_live=stock/4500,native_capture_worker_days=v/5.2)
 elif res==I:c.update(live_harvest_kg_q=gross/.65,productive_fish_km2_q_at_20kg=gross/20)
 elif res==F:c.update(forage_kg_q=gross,productive_forage_km2_q_at_3000kg=gross/3000)
 else:c.update(planted_km2_at_600kg_ha=gross/60000,harvest_worker_days_at_150kg_day=gross/150,illumination_MJ_q_at_2pct=gross*20/.02)
 return c
for r in rows:
 r['capacity']=capacities(r)
 if r['demand_correction_MJ']!=0:r['bottleneck']='corrected physiological energy; finite renewable producer, compatible nutrition and local access required'
 if r['profile']=='S0186':r['bottleneck']='fresh herd trade/pasture, paid labour, fresh access; existing modules preserved'
 if r['remaining_kg']<1e-7:r['remaining_kg']=0.
# Exact scale comparator: copy whole worst-season module with fully paid
# support humans, own livestock, materials, forage/water storage/route costs.
stoneq=[sum(r['remaining_kg'] for r in stone if int(r['period'][-1])-1==q) for q in range(4)]
mult=max(stoneq[q]/template['quarters'][q]['delivered_kg'] for q in range(4))
whole=math.ceil(mult)
trade_bound=dict(reference_template_id=template['id'],required_whole_modules=whole,conditional_humans=whole*template['support']['cohort']['residents'],giant_goat_equiv=whole*template['opening_heads'],own_cattle_equiv=whole*template['support']['result']['herd'],land_km2=whole*template['area_km2'],seasonal_delivery_kg=[whole*x['delivered_kg'] for x in template['quarters']],residual_kg_q=stoneq,opening_stone_kg=whole*template['opening_material_stone_kg'],renewal_stone_kg_y=whole*template['renewal_material_stone_kg_y'],status='sufficient numerical template multiplier if independent compatible parcels/access and finite input infrastructure; not placed, not credit')
# Capacity summaries with distinct annual vs peak-season stock.
capacity_by=C.defaultdict(lambda:[0.,0.,0.,0.])
for r in rows:capacity_by[r['profile'],r['region'],r['plane'],r['resource']][int(r['period'][-1])-1]+=r['remaining_kg']
capacity_summary=[]
for (pr,reg,plane,res),qq in sorted(capacity_by.items(),key=lambda z:str(z[0])):
 if not sum(qq):continue
 a=sum(qq)/.9;peak=max(qq)/.9
 x=dict(profile=pr,region=reg,plane=plane,resource=res,delivered_kg_q=qq,gross_kg_y=a,peak_prior_season_storage_kg=peak,cart_days_q=[v/.9/180*2 for v in qq])
 if res==M:
  live=a/.65;stock=live/.2;x.update(live_harvest_kg_y=live,standing_live_kg=stock,stock_density_area_km2=[stock/d for d in (500,1500,4500)],feed_kg_q=[stock*.025*d for d in DAYS],water_L_q=[stock*.05*d for d in DAYS],capture_days_q=[v/5.2 for v in qq])
 elif res==K:x.update(planted_ha_at_600_kg_ha=a/600,harvest_worker_days_at_150kg_day=a/150,plant_production_MJ_at_2pct=a*20/.02)
 elif res==F:x.update(annual_forage_km2_at_12000kg=a/12000)
 else:x.update(productive_fish_area_km2_at_80kg_y=a/80,live_harvest_kg_y=a/.65)
 capacity_summary.append(x)
# Largest new crop demand (desert giants): solve the existing R16
# self-support LP with finite terminal service, no credit without a verified
# oasis irrigation and route. Scope-specific cereal interpretation provisional.
desert_q=[sum(r['remaining_kg'] for r in rows if r['profile']=='S0175' and r['resource']==K and int(r['period'][-1])-1==q) for q in range(4)]
gross_q=[v/.9 for v in desert_q] # extra transport/handling loss
# 20km one-way, 180kg carried, 20km/day including return.
freight_days=[math.ceil(v/180)*2 for v in gross_q]
crop_support=candidate('R23:desert-giant-crop', [dict(other_crop=v) for v in gross_q], freight_days, freight_days, 1e6, .8)
crop_compare=dict(required_delivered_kg_q=desert_q,gross_kg_q=gross_q,freight_days_q=freight_days,route_assumption_km=20,status='unplaced conditional crop/self-support LP; no food credit; irrigation and compatible oasis access still required',support=crop_support)
if crop_support.get('result'):
 # Extra irrigation is not included in the potable/animal water model.
 # Conservative sensitivity 250–500 mm net crop water, 60% conveyance efficiency.
 hectares=sum(crop_support['result']['crop_ha'].values())
 crop_compare.update(planted_ha=hectares,additional_irrigation_L_y=[hectares*10000*mm/.6 for mm in (250,350,500)],additional_irrigation_status='separate finite basin capacity, pumps/canals and maintenance not certified; source-supported desert/oasis placement required')
# Every previously chosen supporting system remains indexed in its own units.
# Link required and renewal arrays to immutable sources rather than sum
# historical alternative snapshots. T already contains R2–R12 support systems.
support_refs=[]
for fn,doc,keys in [(files[4],Y,['support']),(files[5],Z,['support','fish_access']),(files[6],B,['domains']),(files[7],C20,['domains']),(files[8],U,['networks','reference']),(files[0],D,['domains','managed_herds','trades'])]:
 for key in keys:
  val=doc[key]
  for i,item in enumerate(val if isinstance(val,list) else [val]):
   support_refs.append(dict(file=fn,key=key,index=i if isinstance(val,list) else None,id=item.get('id',item.get('scope')),sha256=hashlib.sha256(json.dumps(item,sort_keys=True,separators=(',',':')).encode()).hexdigest(),role='selected predecessor witness or indexed scope; quantities conserved in referenced ledgers, not new stock'))
def sums(key):
 out=C.Counter()
 for r in rows:out[r['resource']]+=r[key]
 return dict(out)
def rank(k):
 out=C.defaultdict(lambda:dict(before_MJ=0.,demand_correction_MJ=0.,new_supply_MJ=0.,remaining_MJ=0.,kg=C.Counter(),positive=0))
 for r in rows:
  v=out[str(r[k])];e=E[r['resource']];v['before_MJ']+=r['prior_remaining_kg']*e;v['demand_correction_MJ']+=r['demand_correction_MJ'];v['new_supply_MJ']+=r['new_supply_kg']*e;v['remaining_MJ']+=r['remaining_kg']*e;v['kg'][r['resource']]+=r['remaining_kg'];v['positive']+=int(r['remaining_kg']>1e-7)
 return dict(out)
before=sum(r['prior_remaining_kg']*E[r['resource']] for r in rows);after=sum(r['remaining_kg']*E[r['resource']] for r in rows)
increase=sum(max(0,r['demand_correction_MJ']) for r in rows);decrease=-sum(min(0,r['demand_correction_MJ']) for r in rows);supply=sum(r['new_supply_kg']*E[r['resource']] for r in rows);assert close(before+increase-decrease-supply,after)
manifest=dict(version='V121e',parent='b60cd4a2526fed5329066c49cad13416c293d7f6',active=False,baseline_changed=False,source_sha256=D['source_sha256'],input_sha256={n:sha(n) for n in files},surface_km2=G['surface_km2'],radius_km=G['radius_km'],gravity_g=1,original_rows=len(original),rows=len(rows),calibrated_profiles=len({x['profile'] for x in cal}),calibrated_pool_quarters=len(cal),global_reference_rows=len(full_index),global_reference_populations=len(P),census_pools=len(A['census_pools']),support_refs=len(support_refs),selected_full_energy_before_MJ=sum(c['R22_full_MJ'] for c in cal),selected_full_energy_reference_MJ=sum(c['reference_full_MJ'] for c in cal),selected_full_energy_low_MJ=sum(c['low_full_MJ'] for c in cal),selected_full_energy_high_MJ=sum(c['high_full_MJ'] for c in cal),excess_prior_provision_held_MJ=sum(c['excess_prior_provision_held_MJ'] for c in cal),unrepresented_scope_rows=len(unrepresented),special_refs=D['special_demand_records'],physical_refs=D['physical_records'],hold_refs=D['hold_records'],before_kg=D['remaining_kg'],remaining_kg=sums('remaining_kg'),new_supply_kg=sums('new_supply_kg'),before_MJ=before,increase_MJ=increase,decrease_MJ=decrease,new_supply_MJ=supply,remaining_MJ=after,positive_after=sum(r['remaining_kg']>1e-7 for r in rows),profiles_positive_after=len({r['profile'] for r in rows if r['remaining_kg']>1e-7}),new_humans=sum(m['support']['cohort']['residents'] for m in modules),new_area_km2=sum(m['area_km2'] for m in modules),new_modules=len(modules),global_feasible=False,physical_global_verified=False,owner=D['owner'],stone_trade_bound=trade_bound,desert_crop_capacity_summary=dict(delivered_kg_y=sum(desert_q),gross_kg_y=sum(gross_q),conditional_humans=crop_support.get('cohort',{}).get('residents'),conditional_area_km2=crop_support.get('exclusive_area_km2'),additional_irrigation_L_y=crop_compare.get('additional_irrigation_L_y'),status=crop_support.get('status'),credited=False))
detail=dict(manifest,physiology_classes=classes,profile_parameters=spec,calibration=cal,rows_register=rows,global_reference_columns=['id','period','population_id','resource_id','required','satisfied','unmet','scope','status'],global_reference_index=full_index,global_population_periods=fullgroups,global_population_register=[dict(id=x['id'],role=x['role'],quantity=x.get('quantity'),unit=x.get('unit'),census_interval=x.get('census_interval')) for x in T['populations']],mandatory_pool_index=[dict(id=x['pool_id'],profile=x['profile'],n=x['n'],population_ids=x['population_ids'],stock_class=x['stock_class']) for x in A['census_pools']],support_register=support_refs,unrepresented_historical_scope_demand=unrepresented,scope_note='V120t base reference and R22 residual overlay are linked, not added; unindexed historical/parallel demands require scope adjudication, not automatically supplied or additive; unknowns remain null. R22 holds/special/physical and full predecessors retained by exact input hashes.',aggregates={k:rank(k) for k in ('profile','resource','region','plane','period','bottleneck')},annual_capacity_summary=capacity_summary,new_trade_modules=modules,placement_trials=trial,desert_giant_crop_capacity=crop_compare,source_analogue=['https://pubmed.ncbi.nlm.nih.gov/15855393/','https://pubmed.ncbi.nlm.nih.gov/10448524/'],exceptional_worm_mass_kg=math.pi*(2.6/2)**2*(150*.3048)*.75*950)
data=pack(detail);manifest['detail_sha256']=hashlib.sha256(data).hexdigest()
for name,b in [('v121e_physiology_detail.json.gz',data),('v121e_physiology_candidate.json',(json.dumps(manifest,sort_keys=True,indent=2)+'\n').encode())]:
 if '--write' in sys.argv:(R/name).write_bytes(b)
 else:assert (R/name).read_bytes()==b,name
print(json.dumps({k:v for k,v in manifest.items() if k!='input_sha256'},indent=2))
