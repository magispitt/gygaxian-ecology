"""R26: solve finite underground maintenance capacities, preserve all inherited IDs."""
import collections as C, contextlib, gzip, hashlib, io, json, math, runpy, sys
from pathlib import Path
from physical_supply_v120x import materials
from compile_terrestrial_candidate_v120k import stages,phase
R=Path('research/reconciliation')
def read(n):
 p=R/n;return json.loads(gzip.decompress(p.read_bytes()) if n.endswith('.gz') else p.read_bytes())
def sha(n):return hashlib.sha256((R/n).read_bytes()).hexdigest()
def close(a,b):return math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-4)
argv=sys.argv[:];sys.argv=[argv[0]]
with contextlib.redirect_stdout(io.StringIO()): O=runpy.run_path('scripts/compile_terrestrial_resources_v121g.py')
sys.argv=argv
P=read('v121g_terrestrial_detail.json.gz');G=O['G'];pops=O['pops'];gp=O['gp'];tiles=O['tiles'];E=O['E']
M,F,K,I=map(O.get,['M','F','K','I']);MJ=O['MJ'];DAYS=O['DAYS'];q=O['q'];need=O['need'];credit=O['credit'];area=O['area']
rect_options,put,split_components,solve,route,fac=map(O.get,['rect_options','put','split_components','support_solve','service_route','factor'])
rows=[]
for p in P['rows_register']:
 r={k:p[k] for k in ('id','profile','name','population_id','tile','region','plane','period','source_page','scope')}
 r.update(resource=p['resource'],parent_resource=p['resource'],parent_kg=p['remaining_kg'],demand_delta_MJ=0.,credit_kg=0.,remaining_kg=p['remaining_kg'],allocations=[])
 rows.append(r)
def select(profiles,tile=None,scope='deferred_subterranean'):
 return [r for r in rows if r['profile'] in profiles and r['scope']==scope and r['remaining_kg']>1e-7 and (tile is None or r['tile']==tile)]
def retype(rr,res,note):
 for r in rr:
  r['remaining_kg']*=MJ[r['resource']]/MJ[res];r['resource']=res;r['diet_evidence']=note
initial_sub=sum(r['parent_kg']*MJ[r['resource']] for r in rows if r['scope']=='deferred_subterranean')
retype(select(['V7A001'],'tile:0249'),M,'MM p53: organic matter, meat preferred; ordinary maintenance only')
models=[];archive=len(O['models'])
O['prey_params']['medium']=([.8,1.],[2.4,8.],[.65,.8],1.8)
# Large rodent/hare analogue: fewer captures, not increased fertility.
# Native, independent, protected game cohorts. Supplier-paid handling for
# scavengers and tool users; separate live release for hunting animals.
for tile,profiles,kind,delivery in [
 ('tile:0240',['V49A005'],'large','live_release'),
 ('tile:0240',['S0218'],'ungulate','live_release'),
 ('tile:0249',['S0385','S0308','S0043','S0335','V7A001'],'ungulate','fresh_game'),
 ('tile:0249',['S0218','S0219'],'ungulate','live_release'),
 ('tile:0249',['V7A012'],'medium','live_release'),
 ('tile:0474',['S0346'],'ungulate','live_release')]:
 rr=select(profiles,tile)
 if not rr:continue
 pt=gp[rr[0]['population_id']]['point'];id='R26:game:'+tile+':'+profiles[0]
 # The same predecessor model has its own finite protected stage and farm LP.
 # Underground destination is a conditional gallery terminal, not a flat-land lair.
 O['prey'](id,rr,tile,pt,kind,500 if tile!='tile:0249' else 250,covered=True,delivery=delivery)
 m=O['models'][-1];assert m['id']==id
 m['terminal_assumption']='Separate cave entrances and release/collection galleries; no captive humans or mandatory prey; no claim of completed galleries.'
 m['cave_terminal_km']=2.
 heads=sum(pops[k]['quantity'] for k in {r['population_id'] for r in rr})
 nodes=heads if 'V49A005' in profiles else math.ceil(heads/10)
 cross=math.pi*1.5**2 if 'V49A005' in profiles else 4.
 m['terminal_nodes']=nodes;m['terminal_cave_volume_m3']=nodes*2000*cross
 m['source_pages']=sorted({r['source_page'] for r in rr})
 models.append(m)
# Ordinary decay nutrition: same energy; no new calories from retyping.
# Species with uncertain host/conversion or stage-specific diets remain held.
retype(select(['S0153','S0556','S0345'],'tile:0249'),F,'MM pp120, 276-278: ordinary decay/organic input comparator; transformation, mineral and spore dependencies not satisfied')
med=select(['S0313','S0314'],'tile:0249')
retype([r for r in med if r['resource']==F],K,'MM p247 omnivore: edible crop rather than forage; energy conserved')
if med:
 O['agriculture']('R26:medusa-omnivory',med,'tile:0249',gp[med[0]['population_id']]['point'],250)
 m=O['models'][-1];assert m['id']=='R26:medusa-omnivory';m['terminal_assumption']='2km covered producer-delivery terminal; physical alignment and petrification-safe caches held';models.append(m)
# The actual substrate resource is not a second edible crop credit.
# Three *exclusive* surface origins, finite stored dry input, source-era rate
# analogues: 4 t/ha leaf fall x 50% cover x 5% extraction x 75% collection;
# 50t/km² sustained wood x 20% residue; 0.7t/ha straw x 25% recoverable.
SOURCE=[('litter',.5,7500.),('wood_residues',.25,10000.),('crop_residues',.25,17500.)]
def stock_cycle(demand,retain=.95):
 # A single harvest Q3. Solve periodic opening from bank transition;
 # excess harvest only enough to replenish exact seasonal losses.
 weighted=sum(x*retain**(3-j) for j,x in enumerate(demand))
 harvest=weighted/retain
 # At end Q2 stock=0, harvest Q3, close Q2 next year=0.
 harvest=demand[2]+demand[3]/retain+demand[0]/retain**2+demand[1]/retain**3
 bank=(harvest-demand[2])*retain-demand[3];op=bank;ends=[]
 for j,n in enumerate(demand):
  bank=bank*retain+(harvest if j==2 else 0)-n
  ends.append(max(0,bank));assert bank>=-1e-5
 assert close(bank,op)
 return dict(demand=demand,harvest_q=[0,0,harvest,0],close_q=ends,opening=op,retention=retain,capacity=max(op,*ends,harvest))
def fish_model(demand):
 # Stage unit: two juveniles, one mature fish; 3.5 recruits/year.
 # Protected breeder and competition removal are never sold as food.
 st=[2.,1.];mass=[.15,.8];pre,nat,prod=stages(st,mass,[.6,.85],3.5)
 surplus=[a-b for a,b in zip(pre,st)];assert min(surplus)>0
 efficiency=.60*.90;live=[x/efficiency for x in demand]
 cap=sum(a*b*.7 for a,b in zip(surplus,mass));N=math.ceil(sum(live)/cap)
 sc=lambda a:[x*N for x in a]
 focal=[x*sum(live)/sum(a*b for a,b in zip(surplus,mass)) for x in surplus]
 stage=phase(sc(st),sc(pre),sc(st),mass,prod*N,nat*N,sc(surplus),[0.,0.],sc([x*.2 for x in surplus]),focal)
 peak=sum(a*b for a,b in zip(sc(pre),mass));bank=live[0];ends=[]
 for j,n in enumerate(live):
  if j==1:bank+=sum(live)
  bank-=n;ends.append(bank)
 assert close(bank,live[0])
 # Growth-based conventional carp analogue: 2.5kg dry mixed ration
 # per kg of gross recruitment/growth, PLUS 0.3% peak biomass/day
 # maintenance. Deliberately charge natural and competitor production too.
 # 1.5% peak daily sensitivity retained as an upper comparator.
 feed=[stage['production']*2.5*f+peak*.003*d for f,d in zip([.15,.35,.35,.15],DAYS)]
 volume=peak/1.;oxygen=[x*.6 for x in feed]
 # Once-through 3g O2/m³; natural fall/waterwheel aeration is
 # finite: 20m net head, 45% mechanical efficiency, 0.8kg O2/kWh.
 oxygen_per_m3=.003+1000*9.81*20*.45/3.6e6*.8
 nload=[x*.04 for x in feed];pload=[x*.006 for x in feed]
 # At most 2mg/L added N; solids left to dedicated treatment, no feed credit.
 water=[max(v/oxygen_per_m3,volume*.10*d,n/.002) for v,d,n in zip(oxygen,DAYS,nload)]
 return dict(edible_kg_q=demand,stage=stage,adult_stock=N,peak_live_kg=peak,volume_m3=volume,live_kg_q=live,live_open_kg=live[0],live_close_kg_q=ends,efficiency=efficiency,feed_kg_q=feed,feed_growth_ratio=2.5,feed_maintenance_fraction_daily=.003,high_feed_comparator_kg_q=[peak*.015*d for d in DAYS],oxygen_kg_q=oxygen,oxygen_per_m3=oxygen_per_m3,once_through_O2_m3_q=[x/.003 for x in oxygen],water_m3_q=water,nitrogen_kg_q=nload,phosphorus_kg_q=pload,head_m=20.,shaft_power_efficiency=.45,oxygen_kg_kwh=.8)
def coupled(id,tile,rr,fishrows,organicrows,insectrows,limit):
 pt=gp[rr[0]['population_id']]['point']
 requested={res:need(rr,res) for res in (M,F,I,K) if sum(need(rr,res))>1e-7}
 fneed=[x*6/5 for x in need(fishrows,M)]
 fish=fish_model(fneed) if sum(fneed) else None
 # Invertebrate food proxy 6MJ/kg wet, 25% solids, 8% dry
 # biomass conversion. Myconid/fungus dry-equivalent: 8% yield,
 # 85% usable; explicit food energy held constant, never credit raw substrate too.
 fungus=need(organicrows,F);fung_sub=[x/(.08*.85) for x in fungus]
 insect_food=need(insectrows,M)
 insect_dry=[x*.25/.85+(fish['feed_kg_q'][j]*.30 if fish else 0) for j,x in enumerate(insect_food)]
 insect_sub=[x/.08 for x in insect_dry];sub=[a+b for a,b in zip(fung_sub,insect_sub)]
 stocks={name:stock_cycle([x*share for x in sub]) for name,share,_ in SOURCE}
 acres={name:sum(stocks[name]['harvest_q'])/rate for name,_,rate in SOURCE}
 # Independent watershed; annual runoff 200mm, retain 80% for native
 # streams, fraction by quarter. No reuse of allocated freshwater.
 season=[.20,.30,.30,.20];water=[(fish['water_m3_q'][j] if fish else 0)+sub[j]*.003 for j in range(4)]
 catch=max(n/(200000*.2*s) for n,s in zip(water,season))
 # Polishing wetlands: independently reserved land for maximal seasonal
 # N/P assimilation/export (200kg N and 10kg P per ha/y). No waste feed credit.
 treatment=max([max(n/(20000*f),p/(1000*f)) for n,p,f in zip(fish['nitrogen_kg_q'],fish['phosphorus_kg_q'],season)] if fish else [0.])
 # Bed floor (40kg dry substrate / m²/y), aerated rather than
 # anaerobic respiration. 15g O2/m³ allowable depletion. Worker air
 # separately funded by 0.05m³/s per active worker equivalent.
 bed=sum(sub)/40;process=[x/80 for x in sub]
 # Finite storage and drainage space, at 200 kg dry substrate/m³.
 store=sum(x['capacity'] for x in stocks.values())/200
 air_oxygen=[x*.8/.015/(d*86400) for x,d in zip(sub,DAYS)]
 labour=[process[j]+sum(s['harvest_q'][j] for s in stocks.values())/100+(fish['feed_kg_q'][j]/100+fish['live_kg_q'][j]/40+(fish['nitrogen_kg_q'][j]+fish['phosphorus_kg_q'][j])/20 if fish else 0) for j in range(4)]
 air=[x+labour[j]/DAYS[j]*.05 for j,x in enumerate(air_oxygen)]
 # Two separated shafts per district, 1m/s each; signed pressure/head
 # not established. Additional cave volume requirement, not free geology.
 shaft=max(air);cavern=bed*3+store+(fish['volume_m3']*1.5 if fish else 0)+shaft*200
 # Transport dry substrate to distributed mouth, not unlimited water
 # hauling; water moves by gravity. Include two-km underground terminal.
 gross=[sub[j]+sum(n[j] for n in requested.values())+(fish['feed_kg_q'][j]*.7+fish['edible_kg_q'][j]-need(fishrows,M)[j] if fish else 0) for j in range(4)]
 # River-fed fisheries: finite barge network rather than long-distance
 # overland bulk freight. Local 24km feeder + 2km terminal, return trips,
 # 2t payload, 30km/day, 3 crew/tow handlers. Natural navigable reaches
 # are an explicit conditional terrain axiom, not verified from atlas.
 boat=[math.ceil(n/2000)*math.ceil(2*limit/30) for n in gross] if fish else [0]*4
 cart=route(gross,26 if fish else limit+2)
 fleet=math.ceil(max(n/d for n,d in zip(boat,DAYS)))
 wood=bed*12+store*8+shaft*50+fleet*600;iron=shaft*20+(fish['volume_m3']*.015 if fish else 0)+fleet*15
 mat=materials(wood,iron,wood*.03+fleet*60,iron*.05+fleet*1.5)
 stone=bed*50+shaft*200+(fish['volume_m3']*2 if fish else 0);quarry=stone/1e6
 service=[labour[j]+2*cart[j]+3*boat[j]+(mat['annual_material_days']+stone/25/10+bed/25/10+limit*10)/4 for j in range(4)]
 ext=[dict(other_crop=fish['feed_kg_q'][j]*.7 if fish else 0,other_forage=(cart[j]+boat[j])*8,other_water=(cart[j]+boat[j])*40) for j in range(4)]
 z=solve(id,ext,service,cart,fac(tile))
 m=dict(id=id,mode='connected_cave_food_web',profiles=sorted({r['profile'] for r in rr}),tile=tile,point=pt,required=requested,footprint=[],support=z,fish=fish,fish_profiles=sorted({r['profile'] for r in fishrows}),fungus_kg_q=fungus,fungus_substrate_kg_q=fung_sub,insect_food_kg_q=insect_food,insect_dry_kg_q=insect_dry,insect_substrate_kg_q=insect_sub,substrate_kg_q=sub,substrate_sources=stocks,origin_yield_kg_km2_y={n:r for n,_,r in SOURCE},source_area_km2=acres,food_web_assumptions='native nonmandatory fish & invertebrates; decomposer nutrition proxy, no host/transformative credit; grain feed protein supplementation, stable nutrients only conditional',catchment_km2=catch,water_m3_q=water,runoff_mm=200,runoff_capture=.2,runoff_fraction_q=season,waste_treatment_km2=treatment,bed_m2=bed,store_m3=store,storage_location='distributed dry source depots, seasonal draw to cave; peak intake and storage funded at origin',air_oxygen_m3_s_q=air_oxygen,air_required_m3_s_q=air,minimum_each_shaft_cross_section_m2=shaft,cave_volume_m3=cavern,route_limit_km=limit,cart_days_q=cart,boat_days_q=boat,boat_fleet=fleet,boat_payload_kg=2000,boat_km_day=30,boat_crew=3,feeder_limit_km=26 if fish else limit+2,gross_delivery_kg_q=gross,processing_days_q=labour,opening_wood_kg=wood,opening_iron_kg=iron,opening_stone_kg=stone,capital=mat,physical_hold='finite gravity/head, shaft pressure differential, pollutant treatment, food-cache alignment and actual natural cavern geology, nutrient/amino-acid feed quality and continuous navigable channels/portages not certified')
 if not z.get('area_pass'):
  m['status']='held_support_solver';models.append(m);return
 # Water and producer areas are exclusive. Bed/store volume separate;
 # only shafts/entrances charged on surface, no underground surface duplication.
 amounts=dict(z['own_area_components']);amounts.update({f'organic_{k}':v for k,v in acres.items()});amounts.update(watershed=catch,waste_treatment=treatment,source_depot_floor_km2=store/3/1e6,shaft_openings_km2=2*shaft/1e6,workshop_woodland=mat['woodland_km2'],workshop_ore_quarry=mat['ore_lot_km2']+quarry)
 a=sum(amounts.values());opts=rect_options(tile,pt,limit,annex=True);avail=sum(area(x['box']) for x in opts)
 m.update(required_area_km2=a,available_km2=avail)
 fs=put(opts,a)
 if fs:
  m['footprint']=fs;m['status']='conditional_numeric_and_local_placement';split_components(m,amounts,fs)
  for res,n in requested.items():credit(m,rr,res,n)
 else:m.update(status='held_additional_suitable_area_or_route',minimum_additional_accessible_area_km2=max(0,a-avail))
 models.append(m);print(id,m['status'],round(a,2),round(avail,2),flush=True)
for tile,fp,op,ip in [('tile:0240',[],['S0330'],[]),('tile:0249',[],['S0153','S0556','S0345'],['S0466']),('tile:0240',['S0279'],[],[])]:
 fishrows=select(fp,tile);organic=select(op,tile);insect=select(ip,tile)
 coupled('R26:cave:'+tile+(':'+fp[0] if fp else ':organic'),tile,fishrows+organic+insect,fishrows,organic,insect,500 if fp else (350 if tile=='tile:0240' else 250))
# Astral source: verified indexed original-page prose, not a source PDF checksum.
# Off-plane duty is a reference convention, NOT canon or an owner decision.
# Recompute residual from full total, respecting already supplied food.
astral=[];astro_ids={'S0191'}
for r in rows:
 if r['profile'] not in astro_ids or 'astral' not in r['population_id'].lower() or r['remaining_kg']<=1e-7:continue
 if not str(r['plane']).lower().startswith('astral') and 'astral' not in str(r['plane']).lower():continue
 # These three Astral pools' ordinary residuals have no prior supplies.
 # Cross-check against calibrated full pool-quarter energy below.
 pool=next(x for x in E['global_population_periods'] if x['population_id']==r['population_id'] and x['period']==r['period'])
 peers=[x for x in rows if x['population_id']==r['population_id'] and x['period']==r['period']]
 assert close(sum(x['parent_kg']*MJ[x['parent_resource']] for x in peers),pool['reference_known_food_proxy_MJ'])
 delta=-r['remaining_kg']*.85*MJ[r['resource']]
 r['demand_delta_MJ']=delta;r['remaining_kg']*=.15;r['diet_evidence']='Guide to Astral Plane p46: no need on-plane; conditional 10% off-plane x 1.5 resumed demand. Unknown juvenile maturation and exact duty.'
 astral.append(r['id'])
astral_total=sum(r['remaining_kg']*MJ[r['resource']] for r in rows if r['id'] in astral)
# Native crop and tank production capacity comparator: finite local
# magic/energy, finite water/nutrients, no claim of source quantities or staff.
native={}
for res,yield_rate,energy in [(K,10.,14.),(M,3.,6.)]:
 n=sum(r['remaining_kg'] for r in rows if r['id'] in astral and r['resource']==res)
 native[res]=dict(required_kg_y=n,conditional_yield_kg_m2_y=yield_rate,bed_m2=n/yield_rate,edible_MJ_y=n*energy,minimum_10pct_conversion_input_MJ_y=n*energy/.1,conditional_grower_days_y=n/20,conditional_water_makeup_L_y=n*5)
# Retain exact historical abstract demand & demographic contradiction.
# No identities consumed, no demographic attrition credited; no new
# resource transactions. Preference is not compulsory illithid sapient diet.
H=read('v120e_owner_economy.json');dem=H['demography'];paired=H['paired'][1]
owner=dict(humans=16400000,juveniles=14400000,adult_females=1000000,adult_males=1000000,grimlocks=59730,adult_illithids=2000,elder_brain=1,tadpoles=None,adult_fraction=2e6/16.4e6,historical_adult_fraction=.1,brain_reference_equivalents_y=paired['conditional_frequency'],grimlock_raw_flesh_proxy_kg_y=paired['actual_credited']['fleshUnmet'],historical_abstract_co_product_bound=paired['perfect_co_product_bound'],actual_certified_resource=paired['actual_credited'],historical_demography=dem,source_pages=[179,251],renewal_exception='literal at most two tadpoles with majority mortality => lifetime replacement <1; opening accommodation not indefinite persistence',status='opening census preserved; stationary age distributions not established; no demographic exit is eligible resource; no new credit')
# Explicit residual profile register; source-dependent mechanisms are not zero.
residual=C.defaultdict(lambda:dict(kg=C.Counter(),quarters=C.defaultdict(C.Counter),scopes=set(),rows=0))
for r in rows:
 if r['remaining_kg']<=1e-6:continue
 a=residual[r['profile']];a['name']=r['name'];a['kg'][r['resource']]+=r['remaining_kg'];a['quarters'][r['period']][r['resource']]+=r['remaining_kg'];a['scopes'].add(r['scope']);a['rows']+=1
remaining_cave={
 'S0152':'Violet fungus: active predation/decay mechanism and digestible fraction not adjudicated; retain both proxy components.',
 'S0154':'Phycomid: infectious host lifecycle and distinct substrate eligibility, no host credit.',
 'S0155':'Ascomoid: attack/feeding mode and digestive energy uncertain; no generic prey assumption.',
 'S0156':'Gas spore: host-dependent terminal reproduction and ordinary nutrition unresolved.',
 'S0336':'Great Old Master: terminal gorging and nonstationary brood cycle; ordinary periodic adult ledger not a replacement certificate.',
 'S0347':'Mustard jelly: source-defined scavenging and prey compatibility; finite organic input required but digestible fraction unknown.',
 'S0348':'Stunjelly: scavenging/attack mode, digestible input and territorial access held.',
 'S0363':'Piercer: juveniles feed on fungi, adults ambush; exact age allocation and stage-compatible capture sites unresolved.'}
for p,a in residual.items():
 a['scopes']=sorted(a['scopes'])
 if p in remaining_cave:
  a['binding_constraint']=remaining_cave[p]
  a['necessary_capacity']=dict(annual_current_proxy_MJ=sum(v*MJ[k] for k,v in a['kg'].items()),minimum_edible_mass_by_current_proxy_kg=dict(a['kg']),status='conditional demand magnitude, not proof of acceptable food mechanism')
def sums(key):
 c=C.Counter()
 for r in rows:c[r['resource']]+=r[key]
 return dict(c)
before=sum(r['parent_kg']*MJ[r['parent_resource']] for r in rows);delta=sum(r['demand_delta_MJ'] for r in rows);new=sum(r['credit_kg']*MJ[r['resource']] for r in rows);after=sum(r['remaining_kg']*MJ[r['resource']] for r in rows)
assert close(before+delta-new,after)
sel=[m for m in models if m['footprint']]
manifest=dict(version='V121h',parent='3c409af96df8d111547f002de8883e8687c8b299',active=False,baseline_changed=False,global_feasible=False,physical_global_verified=False,source_sha256=P['source_sha256'],input_sha256={n:sha(n) for n in ['v121g_terrestrial_detail.json.gz','v120e_owner_economy.json','v119w_mandatory_census.json','v121e_physiology_detail.json.gz','v120y_physical_geometry.json.gz']},surface_km2=G['surface_km2'],radius_km=G['radius_km'],gravity_g=1,rows=len(rows),parent_MJ=before,demand_delta_MJ=delta,new_supply_MJ=new,remaining_MJ=after,subterranean_before_MJ=initial_sub,subterranean_after_MJ=sum(r['remaining_kg']*MJ[r['resource']] for r in rows if r['scope']=='deferred_subterranean'),parent_kg=P['remaining_kg'],remaining_kg=sums('remaining_kg'),new_supply_kg=sums('credit_kg'),positive_after=sum(r['remaining_kg']>1e-6 for r in rows),remaining_profiles=len(residual),model_count=len(models),selected_count=len(sel),new_residents=sum(m['support']['cohort']['residents'] for m in sel),new_area_km2=sum(m['required_area_km2'] for m in sel),gross_exclusive_footprint_km2=sum(x['area_km2'] for m in sel for x in m['footprint']),new_annex_land_km2=sum(x['area_km2'] for m in sel for x in m['footprint'] if x.get('annex')),special_refs=P['special_refs'],physical_refs=P['physical_refs'],hold_refs=P['hold_refs'],astral_demand_rows=len(astral),astral_reference_remaining_MJ=astral_total)
detail=dict(manifest,rows_register=rows,models=models,residual_by_profile=residual,owner_system=owner,astral=dict(source='A Guide to the Astral Plane (1996), printed pp46,47,51; indexed PDF prose verified, direct PDF fetch unavailable',url='https://housegriffon.com/RPG/Games/DnD/add2/Planescape/A%20Guide%20to%20the%20Astral%20Plane.pdf',on_plane_food_required=False,offplane_duty=.1,resumption_multiplier=1.5,rows=astral,native_production_comparator=native,status='conditional reference demand reduction only; Prime pools unchanged; native garden capacity, labour, young maturing off-plane, supply and exact duty held',sensitivity=[dict(offplane=f,resumption=m,energy_MJ=astral_total/.15*f*m) for f in (.05,.1,.25) for m in (1.,1.5,2.)]),scope_note='Numerical conditional underground maintenance only; geometry of natural caves, head, ventilation, water chemistry, opening works, specialized biology and persistent demographics not certified.')
# Necessary incremental recipient respiration (food-energy equivalent),
# separate from the producer ventilation. 14MJ/kg oxygen proxy, no
# assumption that specialized slime/fungal respiration obeys it.
for m in models:
 m['additional_recipient_O2_kg_q']=[sum(v[j]*MJ[res] for res,v in m['required'].items())/14 for j in range(4)]
 m['additional_recipient_air_m3_s_q']=[v/.015/(d*86400) for v,d in zip(m['additional_recipient_O2_kg_q'],DAYS)]
 m['recipient_air_status']='conditional conventional oxygen ceiling from residual food energy, not actual physiology or shaft certificate'
data=gzip.compress(json.dumps(detail,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0);manifest['detail_sha256']=hashlib.sha256(data).hexdigest()
for n,b in [('v121h_subterranean_detail.json.gz',data),('v121h_subterranean_candidate.json',(json.dumps(manifest,indent=2,sort_keys=True)+'\n').encode())]:
 if '--write' in sys.argv:(R/n).write_bytes(b)
 else:assert (R/n).read_bytes()==b,n
print(json.dumps(manifest,indent=2))
