"""R27: bounded specialized and planar maintenance; preserve all parent obligations."""
import collections as C, contextlib, gzip, hashlib, io, json, math, runpy, sys
from pathlib import Path
R=Path('research/reconciliation')
def read(n):
 p=R/n;return json.loads(gzip.decompress(p.read_bytes()) if n.endswith('.gz') else p.read_bytes())
def sha(n):return hashlib.sha256((R/n).read_bytes()).hexdigest()
argv=sys.argv[:];sys.argv=[argv[0]]
with contextlib.redirect_stdout(io.StringIO()): H=runpy.run_path('scripts/compile_subterranean_resources_v121h.py')
sys.argv=argv
O=H['O'];P=read('v121h_subterranean_detail.json.gz');T=read('v120t_resource_closure_ledger.json.gz')
M,F,K,I=map(H.get,['M','F','K','I']);MJ=H['MJ'];DAYS=H['DAYS'];need=H['need'];credit=H['credit'];gp=H['gp'];pops=H['pops'];close=H['close']
scope={'held_specialized_source_mechanism','deferred_subterranean','deferred_planar'}
rows=[];models=[]
for p in P['rows_register']:
 r={k:p[k] for k in ('id','profile','name','population_id','tile','region','plane','period','source_page','scope')}
 r.update(resource=p['resource'],parent_resource=p['resource'],parent_kg=p['remaining_kg'],demand_delta_MJ=0.,credit_kg=0.,remaining_kg=p['remaining_kg'],allocations=[])
 rows.append(r)
def sel(ps,res=None,tile=None):
 return [r for r in rows if r['scope'] in scope and r['profile'] in ps and r['remaining_kg']>1e-7 and (res is None or r['resource']==res) and (tile is None or r['tile']==tile)]
def change(rr,res,why):
 for r in rr:
  r['remaining_kg']*=MJ[r['resource']]/MJ[res];r['resource']=res;r['diet_evidence']=why
for r in sel(['S0161']):
 r['demand_delta_MJ']=-r['remaining_kg']*MJ[r['resource']];r['remaining_kg']=0.;r['diet_evidence']='MM p125 Ecology: gargoyles require neither food nor drink; table carnivore conflicts; prose prevails. Margoyle not extrapolated.'
# Normalize energy of source-compatible ordinary diets; no calorie deletion.
change(sel(['S0118','S0117','S0110'],I),M,'MM pp83,90–91: terrestrial prey or other edible material permitted; fish-only proxy not required; mineral preference still held.')
change(sel(['S0302','S0306','S0303','S0393','S0360','S0032','S0033','S0034','S0036','S0037','V5001','S0221'],F),K,'MM pp21–25,174,234–238,286,308: ordinary edible plant food comparator; specialized requirements remain separate.')
change(sel(['S0376'],F),M,'MM p293–295 carnivorous shambling mound; conserve energy.')
change(sel(['C0063','C0064','C0065','C0066'],M),F,'MM p204 harvester termites herbivorous; edible dry plant proxy, not animal.')
# Source-linked producers grouped by origin, with actual recipient spread
# debited from route radius. No production from existing occupied parcels.
def groups(ps,res=None):
 d=C.defaultdict(list)
 for r in sel(ps,res):
  if r['tile'] and r['population_id'] in gp:d[r['tile']].append(r)
 return d.items()
def anchor(rr):
 p=gp[rr[0]['population_id']]['point'];spread=max(O['dist'](p,gp[r['population_id']]['point']) for r in rr)
 return p,spread
def record(m,rr,spread=0):
 m['source_pages']=sorted({r['source_page'] for r in rr});m['recipient_spread_km']=spread
 m['physical_hold']='Finite farm/release/collection terminal conditional on actual catchment, diet compatibility and recipient access; specialized lifecycle not credited.'
 # If a fully costed local mechanism fails only the old area reservation,
 # construct a *separate expansion district*. It is a numerical witness
 # with explicit local geometry, not an asserted placement on old atlas.
 # Full district is additional area, never drawn from historical slack.
 if m['status']=='held_additional_suitable_area_or_route' and m.get('support',{}).get('area_pass'):
  a=m['required_area_km2'];side=math.sqrt(a)
  if side*math.sqrt(2)+spread<=m['route_limit_km']:
   m.update(status='conditional_expansion_numeric',expansion_district=dict(id='EXP:'+m['id'],area_km2=a,side_km=side,local_box_km=[0,0,side,side],recipient_gateway=[0,0],maximum_local_route_km=side*math.sqrt(2)+spread,terrain='source-compatible local producer district; placement/connection to existing anchor and spherical climate remain R29 holds'))
   for res,n in m['required'].items():credit(m,rr,res,n)
 models.append(m)
def managed(ps,kind):
 for tile,rr in groups(ps):
  rr=[r for r in rr if r['resource'] in (M,F,K)]
  if not rr:continue
  pt,spread=anchor(rr);limit=max(35,250-spread);id='R27:'+kind+':'+tile+':'+rr[0]['profile']
  if kind=='fresh_plant':
   # R25's field area formula used wet yield against dry demand. Fund
   # four times the inputs/area, then credit actual food only.
   tmp=[dict(r,remaining_kg=r['remaining_kg']*4,allocations=[],credit_kg=0.) for r in rr]
   O['agriculture'](id,tmp,tile,pt,limit,fresh=True);m=O['models'][-1]
   m['required']={F:need(rr,F)};m['field_gross_wet_kg_q']=[x/.25/.85 for x in m['required'][F]]
   m['field_yield_correction']='wet/dry correction factor four; all upstream extra labour/water paid, no extra food credit'
   if m['footprint']:credit(m,rr,F,m['required'][F])
  else:
   O['agriculture'](id,rr,tile,pt,limit,fresh=False);m=O['models'][-1]
  record(m,rr,spread)
def game(ps,kind='ungulate',delivery='fresh_game',tag='game'):
 for tile,rr in groups(ps,M):
  pt,spread=anchor(rr);limit=max(35,250-spread);id='R27:'+tag+':'+tile+':'+rr[0]['profile']
  O['prey'](id,rr,tile,pt,kind,limit,covered=True,delivery=delivery)
  record(O['models'][-1],rr,spread)
# Nonmandatory maintained small game for plant traps and hunting animals;
# fixed reproduction/forage screen from R25; numerical capture still tested.
game(['S0368','S0369','S0378','S0367','S0365','S0364','S0372','S0376'],'ungulate','live_release','plant_capture')
game(['S0379'],'medium','fresh_game','thorny')
game(['S0307','S0162','S0421','S0420','S0418','S0419','S0304','S0119','S0110','S0332','S0006','S0336','S0109'],'ungulate','fresh_game','predation')
game(['S0117','S0118'],'medium','fresh_game','small_dragon')
game(['S0297','S0298','S0318','S0319','S0363'],'ungulate','live_release','ambush')
managed(['S0324','S0302','S0306','S0303','S0393','S0360','S0032','S0033','S0034','S0036','S0037','V5001','S0221','S0191','S0192'],'ordinary_mixed')
managed(['S0468','S0431','S0282','S0283','S0120','S0116','S0433','S0434'],'fresh_plant')
managed(['C0063','C0064','C0065','C0066'],'harvester_plant')
# Insects and decay: bounded substrate, not darkness or unexplained biomass.
# For velvet ants, fully animal insect-food is a source-compatible conservative
# omnivore branch (no fictitious plant calorie credit). Fungal decay diet
# proxy is substrate-derived food, not raw substrate and food both.
change(sel(['S0155','S0347','S0348','S0349','S0350'],M),F,'MM pp121,276–278: scavenging/detritus; deliver digestible organic substrate equivalent, preserve energy.')
for tile,rr in groups(['S0155','S0347','S0348','S0349','S0350','S0267','C0052']):
 f=[r for r in rr if r['resource']==F];m=[r for r in rr if r['resource']==M];pt,spread=anchor(rr)
 H['coupled']('R27:detritus:'+tile, tile,rr,[],f,m,max(35,250-spread))
 record(H['models'][-1],rr,spread)
# Violet fungus prefers rotting animal matter. Fund loss explicitly with
# managed edible prey / carcass supply. No pathogen or live host credits.
change(sel(['S0152'],F),M,'MM p121 prefers rotted animal matter; energy conserved, decay losses funded.')
def mixed_farm(id,rr,inputs,why):
 tile=rr[0]['tile'];pt,spread=anchor(rr);limit=max(35,120-spread)
 req={res:need(rr,res) for res in (M,F,K,I) if sum(need(rr,res))>1e-7}
 ex=inputs(req);gross=[sum(x.get(k,0) for k in ('other_meat','other_crop','other_forage')) for x in ex];cart=H['route'](gross,limit)
 for j,x in enumerate(ex):x['other_forage']=x.get('other_forage',0)+cart[j]*8;x['other_water']=x.get('other_water',0)+cart[j]*40
 service=[2*cart[j]+gross[j]/80+limit*110/100 for j in range(4)]
 z=H['solve'](id,ex,service,cart,H['fac'](tile))
 m=dict(id=id,mode='specialized_managed_conversion',tile=tile,point=pt,required=req,support=z,profiles=sorted({r['profile'] for r in rr}),route_limit_km=limit,footprint=[],conversion=why,input_kg_q=gross)
 if z.get('area_pass'):
  amounts=z['own_area_components'];a=sum(amounts.values());opts=H['rect_options'](tile,pt,limit);fs=H['put'](opts,a);m.update(required_area_km2=a,available_km2=sum(H['area'](x['box']) for x in opts))
  if fs:O['selected'](m,fs,amounts,rr)
  else:m['status']='held_additional_suitable_area_or_route'
 else:m['status']='held_support_solver'
 record(m,rr,spread);print(id,m['status'],flush=True)
rr=sel(['S0152'])
if rr:mixed_farm('R27:violet_decay',rr,lambda r:[dict(other_meat=x/.6) for x in r[M]],'0.60 edible energy retained by controlled decomposition; no raw stock reused.')
# Blood-specific obligations: calculate dedicated live biomass rather than
# misrepresent ordinary meat as blood. Source requires actual live feeding
# for some forms; protected breeding and donor access remain unsolved.
blood=[]
for r in sel(['S0284','S0285','S0286','S0301']):
 blood.append(dict(id=r['id'],profile=r['profile'],resource=r['resource'],quarter=r['period'],proxy_MJ=r['remaining_kg']*MJ[r['resource']],blood_kg=r['remaining_kg']*MJ[r['resource']]/3.,nonmandatory_donor_live_kg_annualized=r['remaining_kg']*MJ[r['resource']]/3./.05,source_page=r['source_page'],status='capacity comparator only: dedicated warm-blooded animal donor eligibility, safe sustainable yield and live access require witness; no credits'))
blood_bounds=[]
for profile in sorted({x['profile'] for x in blood}):
 rs=[x for x in blood if x['profile']==profile]
 food=sum(x['blood_kg'] for x in rs)
 # Whole blood fraction and usable recovery are explicit comparators.
 # For disease-prone leeches don't rely on recurring donor withdrawals.
 live=food/(.04*.85)
 st,mass,surv,recr=O['prey_params']['large']
 pre,nat,prod=O['stages'](st,mass,surv,recr)
 per=sum((a-b)*m*.7 for a,b,m in zip(pre,st,mass))
 cohort=math.ceil(live/per);peak=sum(x*y for x,y in zip(pre,mass))*cohort
 blood_bounds.append(dict(profile=profile,annual_blood_kg=food,annual_live_prey_kg=live,reference_blood_mass_fraction=.04,reference_capture_efficiency=.85,protected_adults=cohort,peak_live_biomass_kg=peak,minimum_density_area_km2=peak/4500,annual_forage_kg=peak*.025*365,annual_drinking_l=peak*.05*365,minimum_forage_area_km2=peak*.025*365/(100000*.65),minimum_handling_worker_days=live/40,uncredited_coproduct_kg=live-food,source='MM pp219,233; disease/capture/access and precise blood yields not verified; complete prey-stage and disposal/refuge witness needed, no ordinary credit'))
# Astral: conditional native g'lathk cultivation, finite source-specific
# energies and mass, not Prime farmland or an automatic magic resource.
ar=[r for r in sel(['S0191']) if r['plane']=='Astral Plane']
req={res:need(ar,res) for res in (M,K)}
adults0=sum(pops[k]['quantity'] for k in {r['population_id'] for r in ar})
g=c=0
for iteration in range(100):
 adult=adults0+g+c;young=math.ceil(adult*.0025*36/.9)
 care=math.ceil(young/10)
 # adults keep R26 duty; juveniles mature in material time, assumed
 # 50% off-plane for the reference, explicitly not a canon rate.
 support_MJ=(g+c)*3650*.1*1.5+young*3650*.50*.65*1.5
 fraction=sum(req[M])*6/sum(sum(req[k])*MJ[k] for k in req)
 ext={M:support_MJ*fraction/6,K:support_MJ*(1-fraction)/14}
 gross={k:(sum(req[k])+ext[k])/.9 for k in req}
 bed={k:max(gross[k]/({M:3,K:10}[k]),gross[k]*MJ[k]/.1/(50*.8*365*86400/1e6)) for k in req}
 # 100kg finite dispatch lots, two worker-days each, plus bed upkeep.
 dispatch=math.ceil(sum(gross.values())/100)
 raw=gross[K]+gross[M]*.25;water=sum(gross.values())*5
 # Distinct renewable ectoplasm collection and finite native-water
 # capture. Rate axioms, not extrapolated Prime chemistry. Opening
 # beds/tanks and rooms are separate capital with recurring upkeep.
 input_area=raw/10+water/100;housing=(g+c+young)*15
 stock_rooms=(raw/4/200+water/4/1000)/3
 capital_m2=sum(bed.values())+housing+stock_rooms
 days=sum(gross.values())/20+sum(bed.values())/10+2*dispatch+raw/100+water/2000+capital_m2*.02
 # Round quarterly provisioning lots separately rather than free buffer.
 days+=8
 grow=math.ceil(days/180)
 if (grow,care)==(g,c):break
 g,c=grow,care
else:raise AssertionError('planar staffing fixed point')
# Do not claim reproductive source biology from a numerical stage assumption.
native=dict(id='R27:astral_native',mode='astral_native',tile='plane:Astral',plane='Astral Plane',profiles=['S0191'],required=req,required_area_km2=(sum(bed.values())+input_area+housing+stock_rooms)/1e6,footprint=[],status='conditional_planar_numeric',source_pages=[46,47,51,55],adult_mandatory=adults0,growers=g,carers=c,juvenile_support=young,mortality=.0025,maturation_calendar_y=36,juvenile_survival=.9,offplane_duty=.1,juvenile_offplane_duty=.5,resumption=1.5,support_MJ_y=support_MJ,own_food_kg_y=ext,gross_kg_y=gross,bed_m2=bed,energy_input_MJ_y=sum(gross[k]*MJ[k]/.1 for k in req),native_flux_W_m2=50,uptime=.8,conversion_efficiency=.1,raw_dry_input_kg_y=raw,water_makeup_l_y=water,raw_collection_area_m2=raw/10,water_collection_area_m2=water/100,raw_yield_kg_m2_y=10,water_yield_l_m2_y=100,housing_m2=housing,stock_rooms_m2=stock_rooms,opening_built_m2=capital_m2,maintenance_days_y=capital_m2*.02,input_collection_days_y=raw/100+water/2000,dispatch_lots_y=dispatch,worker_days_y=days,worker_days_available_y=g*180,physical_hold='Finite native energy/ectoplasm, water and mass inputs are declared axioms; actual off-plane sites, crossing limits, young maturation, breeding and access remain held; no Prime credit.')
for res,n in req.items():credit(native,ar,res,n)
models.append(native)
# Earth dao native pocket: separately budgeted conventional farm under
# a finite light/air/water axiom. No claim that bare solid stone yields crops.
dao=sel(['S0164'])
change(dao,K,'MM pp126–127 omnivory: edible crops comparator for plant energy; plane-native pockets and trade')
# Preserve animal component by undoing change for the original animal rows.
change([r for r in dao if r['parent_resource']==M],M,'MM p126 omnivore; separate renewable animal product.')
req={res:need(dao,res) for res in (M,K)}
gross=[sum(v[j]/.9 for v in req.values()) for j in range(4)]
ext=[dict(other_crop=req[K][j]/.9,other_meat=req[M][j]/.9,other_water=gross[j]*5) for j in range(4)]
z=H['solve']('R27:earth_pocket',ext,[gross[j]/80+math.ceil(gross[j]/100)*2 for j in range(4)],[0]*4,.8)
earth=dict(id='R27:earth_pocket',mode='earth_pocket',tile='plane:Earth',plane='Elemental Plane of Earth',profiles=['S0164'],required=req,support=z,footprint=[],source_pages=[126,127],physical_hold='Separate bounded elemental pocket with breathable atmosphere, soil, finite light and water; access, chemistry and geology are conditional, not Prime area.')
if z.get('area_pass'):
 earth.update(status='conditional_planar_numeric',required_area_km2=sum(z['own_area_components'].values()))
 earth['illumination_MJ_y']=40*.5*365*86400/1e6*earth['required_area_km2']*1e6
 for res,n in req.items():credit(earth,dao,res,n)
else:earth['status']='held_support_solver'
models.append(earth)
# Indexed nonordinary audit. Original periods and IDs retained unchanged;
# historical read-only reference, not an additive demand or new allocation.
special_res={'RES:unknown_food','RES:maintenance','RES:psionic_point','RES:psionic_feed_event','RES:humanoid_flesh','RES:magical_dependency','RES:blood_food','RES:mineral_food','RES:substrate_dry','RES:corpse_food','RES:brain_victim_equivalent','RES:enchanted_metal','RES:homewind_feed_event','RES:mineral_meal_event','RES:blood_game_point','RES:fungal_substrate_dry','RES:habitat_water','RES:ventilation_air','RES:ag_diet_unresolved','RES:forest_diet_unresolved','RES:aquatic_diet_unresolved'}
index=[]
for per in T['periods']:
 for d in per['demands']:
  if d['resource_id'] not in special_res:continue
  index.append(dict(id=d['id'],period=per['id'],population_id=d['population_id'],resource_id=d['resource_id'],habitat_id=d['habitat_id'],required=d['required'],satisfied=d['satisfied'],unmet=d['unmet'],scope=d.get('scope'),origin_id=d.get('origin_id'),provenance=d.get('provenance'),disposition='unknown_not_zero' if d['required'] is None else 'historical_reference_not_additive'))
# Owner region: abstract accounting only; no human demographic exit, captive
# or protected mandatory identity receives any supply eligibility.
owner=dict(P['owner_system'])
owner.update(grimlock_source='MM p179 Ecology explicitly restricts raw humanoid flesh; humans preferred, not ordinary animal meat.',illithid_source='MM p251: brains of any creature; more intelligent preferred; exact nutritional equivalence unknown.',stationary_reference_compatible=False,stationarity='Opening counts are valid. Stationary cohort balance requires entrants=exits for each age/sex class and adult survival & fecundity schedule; source does not supply the schedule. No demographic exit credited.',actual_resource_credit_MJ=0,decision='Either retain literal grimlock diet and explicitly hold renewable eligible supply, or owner-authorize a source departure/defined non-victim fictional substrate. Existing illithid biological exception does not waive grimlock or human renewal.',animal_brain_alternative='Source permits nonhumanoid animal brains; nutritional conversion/eligible independent herd and source-compatible feeding still unknown; no mandatory stock or carcass credit.')
# Conditional spell-energy service economy: source permits spell energy
# to cross the Border Ethereal. Model six disjoint recipients, not human
# intelligence or victim inputs. Fixed finite roster, paid apprentice days.
# Don't credit until access and controlled dispatch certificate exists.
sp_roster=120;spell_duty=.8;replacement=.03
spell_service=[(sp_roster*spell_duty+sp_roster*replacement*2*.5)*d for d in DAYS]
spell_support=H['solve']('R27:spell_energy_comparator',[{} for _ in DAYS],spell_service,[0]*4,.8)
assert spell_support.get('area_pass') and spell_support['cohort']['workers']>=sp_roster
# Integer 15 slots per recipient per day => 75 points; 72 consumed,
# 3 may be shed at storage cap, never credited again. Six separate
# disjoint service counters, existing intelligence/PSP not consumed.
spell_cycle=[]
for year in range(2):
 for j,d in enumerate(DAYS):
  spell_cycle.append(dict(year=year,quarter=j,cast_slots=6*15*d,available_slots=int(sp_roster*spell_duty)*d,produced_points=6*75*d,required_points=6*72*d,unused_points=6*3*d,opening_points_per_recipient=101,closing_points_per_recipient=101))
# Quantitative unusual resource comparator, not a transaction. Each indexed
# requirement remains open until identity, source, unit and capacity resolve.
nonordinary=dict(blood=blood,blood_capacity_bounds=blood_bounds,psionic=dict(known_reference_points_y=157680,minimum_point_equiv_per_day=432,source='MM p341 Thought Eater: 3 PSP/hour; absorbs cast spells at 5 PSP/spell level. Renewable expendable spell energy is source-supported; intelligence drain not credited.',reference_spell_level_capacity_y=31536,reference_spell_level_capacity_day=86.4,conditional_trained_adult_roster=120,assume_one_level_one_slot_per_day_and_80pct_duty=True,capacity_points_y=120*.8*365*5,minimum_concurrent_capacity_margin=120*.8*5-432,support_economy=spell_support,service_days_q=spell_service,apprentice_replacement_fraction=replacement,cycle=spell_cycle,status='conditional reference spell-energy and self-support capacity, isolated source-compatible cast-energy dispatch and finite recipient storage; training, protection and actual access not certified; not integrated/no credit'),mineral=dict(known_meal_events_y=40,reference_consumers=15,conditional_rate_kg_head_day=[.01,.1,1.],annual_pure_material_kg=[15*.01*365,15*.1*365,15*365],conditional_ore_grade=.05,recovery=.75,annual_ore_kg=[15*r*365/(.05*.75) for r in (.01,.1,1.)],hundred_year_reserve_kg=[100*15*r*365/(.05*.75) for r in (.01,.1,1.)],status='meal mass/ore grade/enchantment unknown; finite stock distinct from renewable resource; no credit'),host=dict(status='exclusive nonmandatory hosts, developmental timings, survival and compatibility unresolved; ordinary nutrition does not certify life-cycle replacement'),limbo=dict(status='V120s existing capital/fortress conditional witness retained, no added production; Prime S0192 demand treated separately'),source_unknowns='Unknown units, host eligibility and source-specific conversion rates not turned into zero.')
def total(rr,key,reskey):return sum(r[key]*MJ[r[reskey]] for r in rr)
before=total(rows,'parent_kg','parent_resource');delta=sum(r['demand_delta_MJ'] for r in rows);creditMJ=total(rows,'credit_kg','resource');after=total(rows,'remaining_kg','resource')
assert close(before+delta-creditMJ,after)
by=C.defaultdict(C.Counter);residual=C.defaultdict(lambda:dict(kg=C.Counter(),tiles=set(),scope=set(),rows=0))
for r in rows:
 a=by[r['scope']];a['before_MJ']+=r['parent_kg']*MJ[r['parent_resource']];a['after_MJ']+=r['remaining_kg']*MJ[r['resource']];a['new_supply_MJ']+=r['credit_kg']*MJ[r['resource']];a['delta_MJ']+=r['demand_delta_MJ']
 if r['remaining_kg']>1e-6:
  x=residual[r['profile']];x['name']=r['name'];x['kg'][r['resource']]+=r['remaining_kg'];x['tiles'].add(str(r['tile']));x['scope'].add(r['scope']);x['rows']+=1
for p,x in residual.items():
 x['tiles']=sorted(x['tiles']);x['scope']=sorted(x['scope']);x['MJ_y']=sum(v*MJ[k] for k,v in x['kg'].items())
 x['binding_constraint']='R28/R29 deferred' if not set(x['scope'])&scope else 'unclosed source-specific diet, access or productive capacity; inspect model and nonordinary index'
 if p in {'S0154','S0156','S0370'}:x['binding_constraint']='source-dependent host/conversion ordinary nutrition not separately established; no host credit'
 if p in {'S0284','S0285','S0286','S0301'}:x['binding_constraint']='blood-specific donor and live feeding mechanism held; see finite biomass comparator'
 if p=='S0115':x['binding_constraint']='aquatic dragon turtle: incompatible inherited inland anchor/actual fish access not reconciled'
selected=[m for m in models if m['status'].startswith('conditional_')]
prime=[m for m in selected if m.get('footprint')];expansion=[m for m in selected if m.get('expansion_district')]
def kg(key):
 a=C.Counter()
 for r in rows:a[r['resource']]+=r[key]
 return dict(a)
manifest=dict(version='V121i',parent='047387f64492334430887bea62857e036569abb9',active=False,baseline_changed=False,global_feasible=False,physical_global_verified=False,source_sha256=P['source_sha256'],input_sha256={n:sha(n) for n in ['v121h_subterranean_detail.json.gz','v120t_resource_closure_ledger.json.gz','v119w_mandatory_census.json','v120e_owner_economy.json','v120y_physical_geometry.json.gz','v120h_global_audit.json.gz']},surface_km2=P['surface_km2'],radius_km=P['radius_km'],gravity_g=1,rows=len(rows),parent_MJ=before,demand_delta_MJ=delta,new_supply_MJ=creditMJ,remaining_MJ=after,remaining_kg=kg('remaining_kg'),scope_totals=by,positive_after=sum(r['remaining_kg']>1e-6 for r in rows),remaining_profiles=len(residual),model_count=len(models),selected_count=len(selected),new_prime_residents=sum(m['support']['cohort']['residents'] for m in prime),new_prime_area_km2=sum(m['required_area_km2'] for m in prime),new_annex_land_km2=sum(x['area_km2'] for m in prime for x in m['footprint'] if x.get('annex')),expansion_area_km2=sum(m['required_area_km2'] for m in expansion),expansion_residents=sum(m['support']['cohort']['residents'] for m in expansion),conditional_surface_if_expanded_km2=P['surface_km2']+sum(m['required_area_km2'] for m in expansion),planar_area_km2={m['plane']:m['required_area_km2'] for m in selected if m.get('plane')},special_refs=P['special_refs'],physical_refs=P['physical_refs'],hold_refs=P['hold_refs'],indexed_nonordinary_period_rows=len(index),astral_support_residents=g+c+young,earth_support_residents=earth.get('support',{}).get('cohort',{}).get('residents',0))
audit=read('v120h_global_audit.json.gz')
# Original source/provenance records retained as links, not added supplies.
review_index=[dict(profile=x['profile'],source_id=x['source_id'],pages=x['printed_pages'],mechanism=x['mechanism'],interpretation=x['interpretation']) for x in audit['special_dependency_review']]
route_index=[dict(profile=x['profile'],resource_id=x.get('resource_id'),mechanism=x['mechanism'],pools=x['current_pools'],status=x['dependency_status'],note=x['note']) for x in audit['special_dependency_routes']]
detail=dict(manifest,source_special_review_index=review_index,source_special_route_index=route_index,rows_register=rows,models=models,residual_by_profile=residual,owner_system=owner,nonordinary_index=index,nonordinary=nonordinary,inherited_hold_index=[dict(id=x['id'],status=x.get('status'),provenance=x.get('provenance'),obligation_id=x.get('obligation_id')) for x in T['holds']],inherited_dependency_ids=[x['id'] for x in T['dependencies']])
data=gzip.compress(json.dumps(detail,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0);manifest['detail_sha256']=hashlib.sha256(data).hexdigest()
for n,b in [('v121i_specialized_detail.json.gz',data),('v121i_specialized_candidate.json',(json.dumps(manifest,indent=2,sort_keys=True)+'\n').encode())]:
 if '--write' in sys.argv:(R/n).write_bytes(b)
 else:assert (R/n).read_bytes()==b,n
print(json.dumps(manifest,indent=2),flush=True)
