"""R31: reconcile recurring specialized requirements without changing the active ledger."""
import collections as C, csv, gzip, hashlib, json, math, sys
from pathlib import Path
from physical_supply_v120x import candidate
from resource_renewal_v121j import fishery, renewal
R=Path('research/reconciliation')
def read(n):return json.loads(gzip.decompress((R/n).read_bytes()) if n.endswith('.gz') else (R/n).read_bytes())
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def packed(n,d):(R/n).write_bytes(gzip.compress(json.dumps(d,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0))
def save(n,d):(R/n).write_text(json.dumps(d,sort_keys=True,indent=2,allow_nan=False)+'\n')
K=read('v121k_integrated_detail.json.gz');L=read('v121l_geographic_detail.json.gz');T=read('v120t_resource_closure_ledger.json.gz')
assert sha(sys.argv[1])==K['source_sha256']
DAYS=[91,91,91,92];pop={p['id']:p for p in T['populations']}
P={}
for file,idkey in [('full_profiles.csv','stat_id'),('compact_profiles.csv','compact_id')]:
 for a in csv.DictReader(open('data/'+file)):P[a[idkey]]=a
def profile(id):
 p=id.split('/')[1].split(':')[0] if id.startswith('ENCOUNTER/') else None
 if p in P:return p
 # Census provenance, not inferred identity from a similar name.
 for p in P:
  if pop[id].get('membership_ref',{}).get('scope','').startswith(p+':'):return p
 return None
rows=C.defaultdict(list)
for r in K['specialized_index']:rows[(r['population_id'],r['resource_id'],r['required'] is None)].append(r)
assert len(rows)==260 and all(len(v)==8 for v in rows.values())
# Shared reference physiological classes. Masses, temperature/activity and
# edible energy are scenario assumptions, not source facts or inferred age distributions.
# Diet shares: meat/fish/grain/dry browse. MJ/kg basis avoids wet/dry conversion ambiguity.
# Source MM 63 permits dragon ordinary food fallback; specialist preferences/habitat remain.
MEAT=(1,0,0,0,0);FISH=(0,1,0,0,0);MIX=(.2,0,.8,0,0);AQUA=(0,.5,.5,0,0);BROWSE=(0,0,0,1,0);INSECT=(0,0,0,0,1)
# (kg, thermal/activity correction, mix). No assumed allometry for incorporeal entities.
aq={
'S0069':(50,.7,AQUA),'S0073':(100,.3,FISH),'S0101':(10000,.5,FISH),'S0111':(10000,.5,FISH),
'S0377':(20,.2,FISH),'S0399':(60,1,AQUA),'S0461':(200,1,FISH),
'C0020':(60,.2,AQUA),'C0021':(100,.2,FISH),'C0022':(100,.2,FISH),'C0023':(20,.2,FISH),'C0024':(100,.2,FISH),
'C0031':(500,.2,FISH),'C0033':(.5,.2,FISH),'C0034':(15,.2,FISH),'C0035':(30,.2,FISH),'C0037':(70,.2,FISH),
'C0038':(150,.2,FISH),'C0039':(2000,.2,FISH),'C0040':(30,.2,FISH),'C0103':(20,1,BROWSE),'C0116':(10,1,FISH),'C0118':(80,1,FISH)}
land={'S0035':(70,1,INSECT),'C0002':(100,1,MEAT),'C0006':(15,1,MEAT),'S0151':(.5,.3,INSECT),
'S0172':(8000,1,MIX),'C0042':(50,.3,INSECT),'C0051':(.05,.3,BROWSE),'C0078':(20,1,MEAT),'C0088':(350,1,BROWSE),'C0093':(100,1,MIX),
'S0113':(10000,.5,MIX),'S0321':(250,1,MEAT),'V7A003':(90,.6,MEAT),'V7A004':(120,.6,MEAT)}
for i in ['S0094','S0095','S0096','S0097','V32A001','S0098','S0099','V32A002','S0102','S0103','S0104','S0105','S0106','S0107','S0108','S0112','S0100']:
 land[i]=(10000,.5,FISH if i in ('S0094','S0098','S0103') else MIX if i in ('S0105','S0106') else MEAT)
# Source-specific support-class mappings only for separately named populations.
named={'V114/minotaur_lair/elder':(250,1,MEAT),'V114/minotaur_lair/others':(250,1,MEAT),
'V119v/lizard_king_role/ordinary':(90,.6,MEAT),'V119v/lizard_king_role/king_role':(120,.6,MEAT),
'V119u/overlay/V106/goblin_nested_worg_guards/worgs':(100,1,MEAT),
'V119u/overlay/V106/goblin_nested_worg_guards/bugbears':(120,1,MIX),
'V119u/overlay/V106/hobgoblin_base_and_offices/apes':(70,1,MIX),
'V119u/overlay/V111/rock_gnome_badgers/badgers':(12,1,MEAT),
'V111/dolphin_guard_swordfish/swordfish':(100,.3,FISH),'V109/nixie_120_gar/gar':(45,.2,FISH),
'V111/locathah_large_clan_partial/morays':(20,.2,FISH),'V111/halfling_shared_village/residents':(35,1,MIX),
'V111/triton_lair_partial/base_females':(55,1,AQUA),'V111/triton_lair_partial/base_young':(25,1,AQUA),'V111/triton_lair_partial/sea_lions':(150,1,FISH),
'V114/local_195/stock':(.5,.2,FISH),'ENCOUNTER/S0158:encounter:forage:0':None}
# These are reference total needs for previously unknown rows, never incremental
# historic demands unless the same recipients are checked for overlapping flows.
known_other=C.defaultdict(set)
for p in T['periods']:
 for d in p['demands']:
  if (d.get('required') or 0)>0:known_other[d['population_id']].add(d['resource_id'])
for d in K['ordinary_rows']:
 if (d.get('reference_MJ') or 0)>0:known_other[d['population_id']].add(d['resource'])
series=[];budget=C.defaultdict(list)
for idx,((pid,res,unknown),rs) in enumerate(sorted(rows.items())):
 p=pop[pid]; n=p['quantity']; sid=profile(pid); reg=p.get('original_region','unknown')
 m={'id':'R31:series:%03d'%idx,'population_id':pid,'profile':sid,'region':reg,'quantity':n,'resource_id':res,'historical_records':rs,'status':'held','mechanism':'unresolved_identity_or_quantity','reason':'No supported finite intake or identity certificate; not zero.','reference':None,'new_certified_credit':0}
 def setm(status,mechanism,reason,ref=None):m.update(status=status,mechanism=mechanism,reason=reason,reference=ref)
 if not unknown:
  if res=='RES:ventilation_air':setm('prior_numerical','ventilation','Existing R9 water/air ledger; physical delivery remains R32.')
  elif res in ['RES:homewind_feed_event','RES:mineral_meal_event','RES:blood_game_point','RES:psionic_point']:setm('prior_conditional','retained_R29','Retain distinct R29 finite witness; no second production credit.')
  elif res=='RES:psionic_feed_event':setm('new_conditional','brain_mole','Weekly source cadence; shared bounded renewable service comparator; efficacy/access held.')
  else:setm('owner_hold','owner_aggregate','Source-required diet and renewable eligible supply held; opening stocks not production.')
 elif res=='RES:fungal_substrate_dry':setm('nonadditive','mold_man_diet','MM p256 meat/carrion primary food, fungi shortage alternative; no compulsory second fungal ration. Life-cycle substrate/food access remains separate.')
 elif pid=='V119u/ixitxachitl_community/residents':setm('nonadditive','existing_aquatic_diet','Existing positive fish demand for same population; MM p209 carnivorous. No automatic second diet debit.')
 elif res=='RES:psionic_point' and 'brain_mole_town' in pid:setm('linked','brain_mole','Point dose is unknown, not an extra feeding event; shared 1–10 point sensitivity.')
 elif (pid=='ENCOUNTER/S0130:encounter' or pid=='ENCOUNTER/S0157:encounter' or pid=='ENCOUNTER/S0323:encounter'):setm('linked','retained_R29','Unknown magnitude linked to finite event/game-point reference, not additive.')
 elif res=='RES:substrate_dry' and ('treants' in pid or sid in ['S0455','S0366']):
  canopy=(100 if sid=='S0455' or 'treants' in pid else 4)*n
  setm('capacity_hold','plant_photo','MM pp291,346 light/soil/water; 50–200% canopy and 250–600 mm accessible water provisional; exclusive leaf area, no other producer credit.',dict(canopy_m2=canopy,water_m3_y=[canopy*.25,canopy*.6],incident_GJ_y=[canopy*3,canopy*5],net_GJ_y=[canopy*3*.005,canopy*5*.02]))
 elif res in ['RES:mineral_food','RES:enchanted_metal']:
  if 'elemental_earth_transfer' in pid:setm('linked','elemental_phase','Native visitor and shell are one phase; actual access not proven.')
  else:
   kg=n*365*.1
   setm('capacity_hold','mineral_exposure','MM pp102,305,367; raw ore or native minerals allowed, enchanted metal separately mandatory for xaren. Conditional 0.01–1 kg/day; 5% grade, 75% recovery; geological stock is finite, not renewable.',dict(annual_kg=[kg*.1,kg,kg*10],gross_ore_kg_y=kg/.0375,stock_100yr_kg=100*kg/.0375,ore_lot_km2_100yr=100*kg/.0375/1e6,ore_handling_days_y=kg/.0375/50,unresolved_enchantment=sid=='S0485'))
 elif res=='RES:habitat_water' or 'elemental_' in pid:
  setm('capacity_hold','medium_and_access','Native medium/shell or moisture requirement; no separate consumer body. Actual medium quantity, phase duration and habitat exchange held.')
 elif res=='RES:maintenance':
  if 'yellow_musk' in pid:setm('linked','yellow_musk','Flowers/hosts part of one plant life-cycle, no additional independent food or host credit.')
  elif p.get('census_unit') in ['physical_object','nonliving_entity'] and sid not in ['S0463','S0469','S0476','S0417']:
   setm('nonadditive','object_or_undead','Not independent ordinary metabolic consumers; creation, damage, persistence and source-specific renewal are separate held conditions.')
  else:setm('held','maintenance','Living/temporary/composite/unknown entities or collective bodies; repair/maintenance may be nonzero; phase/identity and rate held.')
 elif res=='RES:corpse_food':setm('capacity_hold','carrion_eligibility','MM pp131,373: corpse/carrion, but eligible species and intake not quantified. No mandatory or ordinary mortality credit.',dict(conditional_kg_y_at_0_1_to_2_kg_day=[n*36.5,n*730]))
 elif res=='RES:blood_food':setm('capacity_hold','living_host','Source-specific blood/plasma, living host and renewal conditions; no edible meat substitution. Prior R29 protected donor mechanism is not a credit for these species.',dict(conditional_kg_y_at_0_001_to_0_1_kg_day=[n*.365,n*36.5]))
 elif res=='RES:magical_dependency' and sid=='V5004':
  annual=.293*200**.75*1.8*365
  setm('capacity_hold','diet_reference','MM p23: meat diet permits survival, magic preferred; alternative meat-only scenario, no point conversion.',dict(mass_kg=200,activity=1.8,thermal_factor=1,energy_MJ_y=annual,energy_range_MJ_y=[annual*.25**.75*.5,annual*4**.75*2.5],diet_energy_shares=dict(zip(['meat','fish','crop','forage','insect'],MEAT)),edible_MJ_kg=[6,5,14,7,5],basis='provisional allometric class; meat alternative only'))
  budget[reg].append(m)
 elif res=='RES:magical_dependency' or res=='RES:psionic_point':
  if sid=='V6A005':setm('capacity_hold','bounded_heat','MM p255 heat, patch extent and heat conversion unknown; reference external heat flux 0.05–0.15 W/m², excludes self-generated heat.',dict(per_m2_GJ_y=[.05*31536000/1e9,.15*31536000/1e9]))
  else:setm('held','magic_or_mental','Canon-specific memory/mental/emotional/magic/life nourishment; no game point-to-calorie assumption or unlimited supply. Gauth meat alternative allowed, no dual credit.')
 elif res=='RES:brain_victim_equivalent':setm('owner_hold','owner_aggregate','Unknown tadpole count/intake; literal biological exception, no invented replacement.')
 elif res in ['RES:unknown_food','RES:aquatic_diet_unresolved','RES:ag_diet_unresolved','RES:forest_diet_unresolved','RES:humanoid_flesh']:
  if sid in ['S0338','S0403','S0488','S0489','S0490','S0316','S0388'] or p.get('census_unit')=='egg':
   setm('nonadditive','no_independent_ordinary_meal','Nil/nonfeeding, stone or egg phase; incubation, creation, binding or native access held separately.')
  elif sid in ['C0028','C0029','C0030'] or sid in ['V7A013','V7A014','V7A015','V7A016','V7A017']:setm('held','host_or_detritus','Lamprey host/blood or sea-urchin detritus composition requires native basin and intake; no generic fish substitution.')
  else:
   cfg=named.get(pid,aq.get(sid,land.get(sid)))
   if cfg is None and res=='RES:humanoid_flesh' and 'minotaur' in pid:cfg=land['S0321']
   if cfg and not reg.startswith('plane:') and reg!='wildspace':
    mass,f,diet=cfg
    # 70 kcal/kg^.75 basal comparator, 1.8 activity multiplier, thermal factor;
    # 1/4–4x mass and 0.5–2.5x activity sensitivity (combined, not confidence interval).
    annual=n*.293*mass**.75*1.8*f*365
    ref=dict(mass_kg=mass,activity=1.8,thermal_factor=f,energy_MJ_y=annual,energy_range_MJ_y=[annual*.25**.75*.5,annual*4**.75*2.5],diet_energy_shares=dict(zip(['meat','fish','crop','forage','insect'],diet)),edible_MJ_kg=[6,5,14,7,5],basis='explicit provisional allometric class; age distribution and exact dose unresolved')
    if sid=='V32A001':ref['delivery_hold']='MM p69 frozen food; freezing and seasonal access beyond general farm output.'
    if any(x in known_other[pid] for x in ('RES:animal_edible','RES:fish_edible','RES:forage_dry','RES:crop_dry','RES:managed_animal_edible')):
     setm('overlap_hold','diet_reference','Total diet comparator only; overlapping prior food rows must reconcile before incremental debit.',ref)
    else:
     setm('capacity_hold','diet_reference','Source-compatible reference alternative, not new canonical rate. Native prey, permitted food composition and actual access remain held.',ref)
     budget[reg].append(m)
   else:setm('held','native_or_unresolved_diet','Source diet/identity, native-plane food or phase unresolved; no terrestrial food or duplicate credit inferred.')
 # Link exact catalogue evidence where available; historic original records
 # remain the primary lineage even if scope lacks a creature profile.
 m['provenance']={'source_id':'MM2E_1994','printed_page':P.get(sid,{}).get('printed_page'),'historical_ids':[r['id'] for r in rs],'evidence_class':'source requirement as stated in reason; numeric reference is model axiom unless explicitly identified as prior evidence'}
 series.append(m)
# Fixed disjoint district envelopes. Keep actual placement and dietary access
# held. Solve input quantities first; not testing arbitrary tiny habitat.
def model(reg,ms):
 ext=[dict(other_crop=0.,other_meat=0.,other_forage=0.,other_water=0.) for _ in DAYS]
 req={k:[0.]*4 for k in ['meat','fish','crop','forage','insect']}
 for m in ms:
  r=m['reference']
  for i,k in enumerate(['meat','fish','crop','forage','insect']):
   v=r['diet_energy_shares'][k]
   for q,d in enumerate(DAYS):req[k][q]+=r['energy_MJ_y']*v/r['edible_MJ_kg'][i]*d/365
 gross=[sum(req[k][q] for k in req)/.9 for q in range(4)]
 # Managed animal products, crop and browse fallback; fish nursery separately
 # funded, protein from exclusive insects, water exchange capacity as a separate
 # watershed bound (not counted as drinking water).
 f=fishery([v/.9 for v in req['fish']]) if sum(req['fish']) else None
 # Fish feed is dry-equivalent. Insect edible output is wet (25% dry).
 # Direct insect meals are separate withdrawals from the same protected stock.
 insect_req=[(f['feed_kg_q'][q] if f else 0)+req['insect'][q]/.9 for q in range(4)]
 insect=renewal('insect',insect_req,.85) if sum(insect_req) else None
 tasks=[];cart=[]
 for q,d in enumerate(DAYS):
  e=ext[q];e['other_meat']=req['meat'][q]/.9;e['other_crop']=req['crop'][q]/.9;e['other_forage']=req['forage'][q]/.9
  extra=0
  if f:
   e['other_crop']+=.75*f['feed_kg_q'][q]
   extra+=f['feed_kg_q'][q]/80+f['live_kg_q'][q]/40+(f['nitrogen_kg_q'][q]+f['phosphorus_kg_q'][q])/20
   gross[q]+=f['live_kg_q'][q]+f['feed_kg_q'][q]
  if insect:
   e['other_crop']+=insect['feed_kg_q'][q];e['other_water']+=insect['drink_l_q'][q]
   extra+=insect['charged_peak_kg']*d/1000+insect['live_kg_q'][q]/20
   gross[q]+=insect['feed_kg_q'][q]
  # local producer to gateway, 20 km one-way at 20 km/day. Actual native access held.
  c=math.ceil(gross[q]/180)*2;cart.append(c)
  e['other_forage']+=8*c;e['other_water']+=40*c
  tasks.append(c+gross[q]/80+extra)
 factor=.65 if reg in ['cold_land','desert','mountain'] else .8
 z=candidate('R31:'+reg,ext,tasks,cart,1e9,factor)
 m=dict(id='R31:producer:'+reg,region=reg,series_ids=[m['id'] for m in ms],required_kg_q=req,external=ext,route_cart_days_q=cart,support=z,fish=f,insect=insect,reference_factor=factor,status='capacity_hold',area_km2=None)
 if z.get('result',{}).get('success'):
  # Separate nursery, watershed (0.2 m/yr effective discharge) or finite
  # tidal exchange, and treatment area (1000 kg waste nutrients/km²/y).
  water_area=max(f['water_m3_q'][q]/((2e6*DAYS[q]) if reg=='ocean' else (100000*DAYS[q]/365)) for q in range(4)) if f else 0
  waste_area=max((f['nitrogen_kg_q'][q]+f['phosphorus_kg_q'][q])/(1000*DAYS[q]/365) for q in range(4)) if f else 0
  m.update(status='conditional_capacity',components_km2=dict(support=z['exclusive_area_km2'],nursery=f['nursery_km2'] if f else 0,water_catchment=water_area,waste_treatment=waste_area,insects=insect['range_km2'] if insect else 0,brood_floor=insect['charged_peak_kg']*.5/1e6 if insect else 0))
  m['area_km2']=sum(m['components_km2'].values())
  for row in ms:row.update(status='new_conditional',reason=row['reason']+' Incremental district capacity comparator; recipient placement, diet and access not certified.',producer_id=m['id'])
 else:m['binding']='Shared traditional LP could not fund the joint budget within its bounded search; required edible kg and service days explicit.'
 return m
# Unassigned aquatic/land and wildspace placements require R32; still solve
# regional reference capacities but do not give them actual parcels.
models=[]
for reg,ms in sorted(budget.items()):
 print('capacity',reg,len(ms),flush=True)
 models.append(model(reg,ms))
# Source-compatible nonhuman host/carrion branches. These are independent
# protected animal cohorts, never the encounter population or another model's
# carcass coproduct. The biology/rate and receiving habitat remain conditional.
animal_models=[]
for m in series:
 if m['profile'] not in ['V10A001','S0169','S0171','S0494'] or m['mechanism'] not in ['living_host','carrion_eligibility']:continue
 blood=m['profile']=='V10A001';n=m['quantity']
 total=n*365*(.03/7 if blood else 1)
 qkg=[total*d/365 for d in DAYS]
 eff=.04*.85 if blood else .65*.85
 p=renewal('donor' if blood else 'ungulate',qkg,eff)
 ext=[];tasks=[];cart=[]
 for q,d in enumerate(DAYS):
  feed=p['feed_kg_q'][q];live=p['live_kg_q'][q];c=2*math.ceil((live+.1*feed)/180);cart.append(c)
  ext.append(dict(other_crop=feed*p['crop_share'],other_forage=feed*(1-p['crop_share'])+8*c,other_meat=0.,other_water=p['drink_l_q'][q]+40*c+2*live))
  tasks.append(c+p['charged_peak_kg']*d/400+max(live/40,p['capture_count_q'][q]/4)+live/40)
 z=candidate('R31:animal:'+m['profile'],ext,tasks,cart,1e9,.8)
 a=dict(id='R31:animal:'+m['profile'],series_id=m['id'],region=m['region'],kind='nonhuman_blood' if blood else 'animal_carrion',source='MM p332: large mammals permitted, full meal dormancy up to seven days' if blood else 'MM pp131,373: corpse/carrion; animal-corpse compatibility conditional',annual_kg=total,sensitivity_kg_y=[total/3,total*(10/3)] if blood else [total*.5,total*2],required_kg_q=qkg,protected=p,external=ext,route_cart_days_q=cart,support=z,status='capacity_hold',area_km2=None)
 if z.get('result',{}).get('success'):
  a['components_km2']=dict(support=z['exclusive_area_km2'],protected_range=p['range_km2'],refuge=p['charged_peak_kg']*.5/1e6,residue_treatment=sum(p['live_kg_q'])/1e6)
  a.update(status='conditional_capacity',area_km2=sum(a['components_km2'].values()))
  m.update(status='new_conditional',mechanism='nonhuman_blood_reference' if blood else 'carrion_reference',producer_id=a['id'],reason=a['source']+'; source-compatible reference, actual diet dose/native access and renewal held; no residue credit.',reference=dict(annual_kg=total,sensitivity_kg_y=a['sensitivity_kg_y']))
 animal_models.append(a)
# Quantify construct replacement as a scenario, separate from original
# manufacture; source gp charges are game-economic units, not kg or physical
# labour. R29 certificates and identity conditions preserved. No infinite magic.
construct=[]
for r in csv.DictReader(open('data/construct_production.csv')):
 profile_id=r['record_id'];pools=sorted({p for x in K['source_special_route_index'] if x['profile']==profile_id for p in x['pools']})
 ns=[pop[p]['quantity'] for p in pools if p in pop]
 if not ns:continue
 n=sum(ns);parts=r['construction_time'].split();months=float(parts[0])/(30 if 'day' in parts[1] else 1)
 gp=float(r['cost_gp'])
 construct.append(dict(profile=profile_id,pools=pools,opening_quantity=n,source_printed_page=r['printed_page'],creator=r['creator'],opening_cost_gp=n*gp,opening_creator_months=n*months,conditional_replacement_fractions=[0,.01,.05],conditional_gp_y=[0,n*.01*gp,n*.05*gp],conditional_creator_months_y=[0,n*.01*months,n*.05*months],status='opening source requirement retained; actual damage, repair rate, finite magical/craft input and material eligibility held'))
# Native extensive fish-food alternative: analytical feed energy screen
# only. It must not be added to the same managed nursery branch.
native_fish=[]
for m in models:
 if not m['fish']:continue
 feed=sum(m['fish']['feed_kg_q'])
 # 25% dry animal-protein feed through 10% transfer; 75% direct primary input;
 # 10–100 t dry net producer/km²/y assumed after producer respiration.
 primary=feed*(.75+.25/.10)
 native_fish.append(dict(replaces=m['id'],fish_feed_dry_kg_y=feed,net_primary_production_kg_y=primary,conditional_productive_area_km2=[primary/100000,primary/10000],status='analytical alternative only; nutrients, local seasonal feeding and competing consumers not certified; not additive to managed producer district'))
# Brain-mole finite abstract weekly service: distinct from R29 thought eater.
# Efficacy of renewable PSP and source compatibility of no-harm service is
# unproven; no credit. Arithmetic capacity, separate own economic cost.
n=144;dose=5;providers=30;days_active=.8
psi_ext=[dict(other_crop=0.,other_meat=0.,other_forage=0.,other_water=0.) for d in DAYS]
# Model explicit provider residents within already paid cohort, not free agents.
# Reserve 30 adults as trained specialists: 30 * 0.8 * days paid worker-days.
psi_tasks=[providers*days_active*d for d in DAYS]
psi_support=candidate('R31:brain_mole',psi_ext,psi_tasks,[0]*4,1e9,.8)
psi=dict(population=144,interval_days=7,providers=providers,point_dose_range=[1,5,10],points_per_active_provider_day=10,active_provider_day_fraction=days_active,peak_events_day=math.ceil(n/7),sessions_day=24,reference_points_y=n*365/7*dose,capacity_points_y=providers*days_active*365*10,service_days_q=psi_tasks,support=psi_support,status='conditional capacity only; source efficacy, identity and local psionic compatibility held')
# Yellow musk: independent solar comparison cannot establish cognition intake.
yellow=K['yellow_musk']|dict(vines=1,flowers=12,opening_converted_hosts=6,continuous_host_slots=6,source_months_approx=2,conditional_annual_transition_events=36,solar_canopy_m2=37.161216,solar_incident_GJ_m2_y=[3,5],solar_efficiency=[.005,.02],solar_net_GJ_y=[37.161216*3*.005,37.161216*5*.02],solar_break_even_fraction=[K['yellow_musk']['ordinary_proxy_MJ']/1000/(37.161216*5),K['yellow_musk']['ordinary_proxy_MJ']/1000/(37.161216*3)],status='held: no conversion from cognition to calories, no eligible host certificate or stationary vine replacement; no removal from ordinary ledger')
owner=K['owner']|dict(accepted_opening_human_stock=16400000,juvenile_humans=14400000,adult_humans=2000000,demographic_credit=0,owner_decision='Opening exceptional age structure accepted; stationary demographic flow not demonstrated. Preserve exclusive raw humanoid flesh requirement and separate brain-equivalent count. No demographic exits credited. Owner may retain literal unmet dependency or explicitly authorize a bounded fictional alternative; no biological exception expanded.')
# Route register remains separately indexed, including already scoped construct
# production (one-time opening), phase/access, and unknown recurring repairs.
routes=[dict(r,record_index=i,status_R31='prior_opening_witness_recurring_hold' if 'construct' in r['mechanism'] else ('prior_local_phase_witness_access_hold' if r['status']=='local_phase_witness_selected_conditional' else 'retain_dependency_hold'),new_certified_credit=0) for i,r in enumerate(K['source_special_route_index'])]
counts=C.Counter(m['status'] for m in series);mechanisms=C.Counter(m['mechanism'] for m in series)
a=sum(m['area_km2'] or 0 for m in models+animal_models);people=sum(m['support'].get('cohort',{}).get('adults',0)+m['support'].get('cohort',{}).get('children',0) for m in models+animal_models if m['status']=='conditional_capacity')
if psi_support.get('result',{}).get('success'):
 a+=psi_support['exclusive_area_km2'];people+=psi_support['cohort']['adults']+psi_support['cohort']['children']
manifest=dict(version='V121m',parent='V121l',active='V120h',parent_commit='9ca4e2a9c5b6b71afd21c0ef97bb08f585ab87cd',source_sha256=K['source_sha256'],surface_km2=L['surface_km2'],radius_km=L['radius_km'],gravity_g=1,series_count=len(series),row_count=2080,inherited_unknown_rows=1856,series_status_counts=dict(counts),record_status_counts={k:v*8 for k,v in counts.items()},mechanism_counts=dict(mechanisms),producer_model_count=len(models),conditional_producer_models=sum(m['status']=='conditional_capacity' for m in models),conditional_additional_area_km2=a,conditional_additional_residents=people,conditional_animal_models=sum(m['status']=='conditional_capacity' for m in animal_models),construct_scenario_count=len(construct),ordinary_remaining_MJ=K['ordinary_remaining_MJ'],certified_new_credit=0,global_feasible=False,physical_global_verified=False,held_transfer_count=len(L['prior_transfer_holds']),held_access_count=len(L['base_demand_access_holds']),held_placement_count=len(L['relocated_gateway_pools']),input_sha256={n:sha(R/n) for n in ['v121k_integrated_detail.json.gz','v121l_geographic_detail.json.gz','v120t_resource_closure_ledger.json.gz']})
detail=manifest|dict(series=series,models=models,animal_models=animal_models,construct_replacement=construct,native_fish_alternatives=native_fish,brain_mole=psi,yellow_musk=yellow,owner=owner,source_routes=routes,source_reviews=K['source_special_review_index'],unchanged_prior_special_mechanisms=K['special_mechanisms'],physical_holds={k:L[k] for k in ['prior_transfer_holds','base_demand_access_holds','relocated_gateway_pools']},ordinary_rows=K['ordinary_rows'])
packed('v121m_specialized_detail.json.gz',detail);manifest['detail_sha256']=sha(R/'v121m_specialized_detail.json.gz');save('v121m_specialized_candidate.json',manifest);print(json.dumps(manifest,indent=2))
