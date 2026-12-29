"""M3-R16 separate conditional world. Reuse R13–15 spatial/transport and R4 LP.
The overlay does not replace V120t or V120h. Explicitly separate successful
mass/time screens from terrain, technology, climate and source holds."""
import sys,math,collections as C,json,gzip,hashlib
import numpy as np
R17="--r17-layout" in sys.argv
sys.argv.append("--r16-layout")
import compile_spatial_infrastructure_v120w as w
from physical_supply_v120x import candidate,materials,STAGE,WOOD_YIELD
from climate_envelope_v120w import X,overlap,bounds,climate
from compile_agriculture_candidate_v120l import DAYS
v=w.v;r=w.r;L=w.L;R=w.R;A=w.A;P=w.P;T=v.tmap;F=v.farmmap;Q=L["periods"]
annual=lambda xs:sum(xs)/2
def pack(obj):return gzip.compress(json.dumps(obj,sort_keys=True,separators=(",",":"),allow_nan=False,default=lambda x:x.item() if isinstance(x,np.generic) else x).encode(),mtime=0)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def close(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-4),(a,b)
annex={t["owner"].removeprefix("R16:annex:"):t for t in v.tiles if t.get("owner","").startswith("R16:annex:")}
distributed={}
if R17:
    for f in v.farms:
        child=next((c for c in f["children"] if c["purpose"]=="R17:distributed support reserve"),None)
        if child:
            distributed[f["id"]]=child
            annex[f["id"]]={**T[f["tile_id"]],"area":child["area"]}
# R16 geometry has an actual area-preserving annex and freshwater extension;
# no productive capacity in the other ocean. Retain V120v,w as alternatives.
selected=w.best
thermal={x["tile"]:x for x in selected["tiles"]};Z=np.array(selected["monthly_zonal_temperature_C"])
local_calendar=[]
for t in v.tiles:
    z=thermal[t["tile_id"]];kind=t.get("kind")
    if kind!="mosaic" and not t.get("owner","").startswith("R16:annex:"):continue
    ix=overlap(t)>1e-12;temp=Z[:,ix]-.0065*z["elevation_m"]
    south=t["band"].endswith("S")
    local=np.roll(temp,-6,axis=0) if south else temp
    ok=(np.sum(local[3:9]>=10,axis=0)>=4)&(local[3:9].max(axis=0)<=32)
    fit=float(np.dot(overlap(t)[ix],ok))*t["area"]
    local_calendar.append(dict(tile=t["tile_id"],scope=t["owner"],hemisphere="south" if south else "north",phase_offset_quarters=2 if south else 0,area_km2=t["area"],calendar_gap_km2=max(0,t["area"]-fit),fit_km2=fit,min_C=z["minimum_month_C"],max_C=z["maximum_month_C"]))
# A local calendar phase shift is admissible only for local flows. No
# cross-hemisphere food transfers through the known land graph.
phase_routes=[]
for a in v.crossrows:
    if not a["source_tiles"] or not a["target_tiles"]:continue
    b={T[x]["band"][-1] for x in a["source_tiles"] if T[x]["band"]!="tropic"}
    c={T[x]["band"][-1] for x in a["target_tiles"] if T[x]["band"]!="tropic"}
    phase_routes.append(dict(source=a["source"],target=a["target"],resource=a["resource"],source_hemispheres=sorted(b),target_hemispheres=sorted(c),two_hemisphere_marine_replay_held=a["resource"]=="RES:squid_live",season_compatible=a["resource"]=="RES:squid_live" or len(b|c)<=1))
# Larger oceans now provide a plausible net moisture mass/energy envelope.
# Phase rainfall by hemisphere before global net transport; no rain generated
# by the EBM. Reserve ocean gets no prey/plankton/other credit.
rain=w.rain[2];run=np.zeros(4);ET=np.zeros(4)
for a in rain["rows"]:
    t=T[a["tile"]];shift=2 if t["band"].endswith("S") else 0
    run+=np.roll(a["quarter_runoff_m3"],shift)
    ET+=np.roll(np.array(a["quarter_ET_mm"])*a["area_km2"]*1000,shift)
mm=run/rain["ocean_area_km2"]/1000
moisture=dict(runoff_fraction=.30,net_runoff_m3_by_global_quarter=run.tolist(),land_ET_m3_by_global_quarter=ET.tolist(),ocean_area_km2=rain["ocean_area_km2"],net_export_mm_by_quarter=mm.tolist(),annual_net_export_mm=float(mm.sum()),net_latent_W_m2_by_quarter=(mm*2.45e6/(np.array(DAYS)*86400)).tolist(),ocean_absorbed_solar_W_m2_by_quarter=rain["ocean_ASR_W_m2_by_quarter"],rainfall_and_soil_productivity_verified=False)
# Source-screened ordinary food only. Do not treat all H:held carnivore or
# herbivore proxies as factual (cats with forage, myconids, hosts, etc.).
# Page-based text corroboration; all previous evidence and demands preserved.
source_rules={
 ("S0141","RES:animal_edible"):("RES:managed_animal_edible","R12:other_forest",108,"Omnivore; hunting ordinary food; conditional managed-meat exchange, hunting behaviour not satisfied."),
 ("S0340","RES:animal_edible"):("RES:managed_animal_edible","R12:wetland",272,"Broad diet, raids/scavenging; conditional nonexclusive animal-food availability, behaviour held."),
 ("V7A006","RES:animal_edible"):("RES:managed_animal_edible","R12:mountain",147,"Broad diet with flesh preference."),
 ("V7A006","RES:crop_dry"):("RES:crop_dry","R12:mountain",147,"Broad diet; retain dry crop proxy."),
 ("S0173","RES:fish_edible"):("RES:managed_animal_edible","R12:mountain",133,"Can subsist on varied animal or plant food; wet mass comparator, no strict fish-only source requirement."),
 ("S0359","RES:forage_dry"):("RES:forage_dry","R12:other_forest",285,"Feeds on grass and other plants; conditional mixed conserved forage.")
}
if R17:
    source_rules["S0311","RES:animal_edible"]=("RES:managed_animal_edible","R12:desert",245,"Manscorpions accept practically any meat, including carrion. Managed renewable meat is compatible; tunnel-side receipt remains held.")
for prof in ("S0076","S0080","S0082","S0083"):source_rules[prof,"RES:forage_dry"]=("RES:forage_dry","R12:wetland",54 if prof=="S0080" else 55,"Herbivorous dinosaur; mixed plant forage proxy, not evidence of actual cultivated grass diet.")
pool={x["id"]:x for a in v.read("v119w_mandatory_census.json")["parts"] if a.get("pools") for x in json.load(open(a["path"]))["pools"]}
# For each positive obligation, actual land route with conservative path
# length from source annex centre via contacts to recipient point. No
# aquatic crossing or teleportation; aggregate loads by endpoint/resource.
def route(scope,tid,point):
    a=annex[scope];p=v.landpath(a["tile_id"],tid)
    if p is None:return None
    if R17 and (e:=v.direct(a["tile_id"],tid)):
        # Producer to the common edge, then destination. No artificial
        # round trip through the recipient's tile centre. The full producer
        # corner bound remains charged, plus within-cell collection.
        mid=e["mid_a"] if e["a"]==a["tile_id"] else e["mid_b"]
        dst=e["mid_b"] if e["a"]==a["tile_id"] else e["mid_a"]
        b=a["box"]
        internal=max(v.path([x,y],mid) for x in (b[0],b[2]) for y in (b[1],b[3]))+7.
        rec=v.path(dst,point)
        return dict(source_tile=a["tile_id"],target_tile=tid,source_point=mid,target_point=point,land_nodes=p[0],oneway_km=internal+rec,contact_route_km=0.,source_internal_km_bound=internal,recipient_internal_km=rec,local_border=True)
    # Entire annex corner-bound covers producer-to-collection transport;
    # crop LP also pays local 360kg/day, so extra route not undercharged.
    internal=sum(v.size(a["box"]))
    d=p[1]+v.path(v.at(tid),point)+internal
    return dict(source_tile=a["tile_id"],target_tile=tid,source_point=v.at(a["tile_id"]),target_point=point,land_nodes=p[0],oneway_km=d,contact_route_km=p[1],source_internal_km_bound=internal,recipient_internal_km=v.path(v.at(tid),point))
targets=C.defaultdict(list);food_hold=[];food_routes={}
for i,o in enumerate(Q):
    for d in o["demands"]:
        p=P[d["population_id"]];c=p.get("census_interval");pr=pool[c["pool_id"]]["profile"] if c else None
        rule=source_rules.get((pr,d["resource_id"]))
        if not rule or d["unmet"] is None or d["unmet"]<=1e-6 or d["scope"]!="H:held":continue
        rr,s,page,why=rule;pos=v.place[d["population_id"]]
        k=(s,pos["tile"],tuple(pos["point"]) if pos["point"] else None)
        if k not in food_routes:food_routes[k]=route(s,pos["tile"],pos["point"]) if pos["tile"] and pos["point"] else None
        rt=food_routes[k]
        if not rt or rt["oneway_km"]>500 or T[rt["target_tile"]]["band"][-1]!=T[rt["source_tile"]]["band"][-1]:
            food_hold.append(dict(period=o["id"],prior=d["id"],profile=pr,resource=d["resource_id"],kg=d["unmet"],reason="no bounded same-season land delivery comparator",route=rt));continue
        targets[s].append(dict(period=o["id"],prior=d["id"],population_id=d["population_id"],profile=pr,resource=d["resource_id"],replacement_resource=rr,unmet_kg=d["unmet"],source_page=page,evidence=why,source_verified="prior catalogue and targeted PDF extracted prose; not new page-image verification",producer_kg=d["unmet"]/.90,delivery_loss_fraction=.10,route=rt))
# Full fleet and distinct task budgets in R16 layout. Base demand and
# baseline employment stay in their own scopes; annual capital batches
# can be prepared in off-season and stored, rather than requiring same-quarter
# manufacture of every replacement. Construction 25y is conditional, not history.
caps={c["scope"]:c for c in w.capital}
resmap=w.resmap
capital=[];scope_extra=C.defaultdict(lambda:[0.]*4)
external=C.defaultdict(lambda:[{} for _ in range(4)])
outbound=C.defaultdict(lambda:[0.]*4)
route_rows=[]
for s,rows in targets.items():
    by=C.defaultdict(float)
    for x in rows:
        i=int(x["period"][1])*4+int(x["period"][-1])-1
        k={"RES:managed_animal_edible":"other_meat","RES:crop_dry":"other_crop","RES:forage_dry":"other_forage"}[x["replacement_resource"]]
        if i>=4:external[s][i%4][k]=external[s][i%4].get(k,0)+x["producer_kg"]
        by[i,x["route"]["target_tile"],tuple(x["route"]["target_point"]),x["replacement_resource"],x["route"]["oneway_km"]]+=x["producer_kg"]
    for (i,t,pt,res,d),n in sorted(by.items()):
        cart=r.trip_cost(np.array([n]),np.array([d]),"hand")
        route_rows.append(dict(scope=s,period=Q[i]["id"],target_tile=t,point=pt,resource=res,kg=n,distance_km=d,cart=cart))
        if i>=4:outbound[s][i%4]+=cart["operating_days"]
# Mechanical backup conservatively runs continuously, without relying on
# favourable thermal stack pressure. 60W sustained net mechanical/person,
# 8h shifts; 25% gross metabolic efficiency, charge extra beyond 2.5MJ
# inherited per work-day. Keep literal illithid/elder brain life cycle held.
vent=[]
for c in w.caves:
    candidates=[(v.landpath(a["tile_id"],c["host_tile"]),s) for s,a in annex.items() if s!="R4:owner" and T[a["tile_id"]]["band"].endswith("N")]
    choices=[(p[1]+v.path(v.at(c["host_tile"]),c["point"]),s,p[0]) for p,s in candidates if p]
    dk,s,nodes=min(choices)
    kw=c["mechanical_power_W_at_50Pa_50pct"];ops=math.ceil(kw/60)
    daily=ops*3;days=[daily*d for d in DAYS]
    extra=[x*(60*8*3600/.25/1e6-2.5)/14 for x in days]
    for q in range(4):
        scope_extra[s][q]+=days[q]
        external[s][q]["human_crop"]=external[s][q].get("human_crop",0)+extra[q]
    vent.append(dict(cave=c["id"],scope=s,route_nodes=nodes,oneway_km=dk,airflow_m3_s=c["required_m3_s"],power_W=kw,operators_per_shift=ops,shifts_per_day=3,quarter_worker_days=days,extra_crop_equivalent_kg=extra,source_pressure_Pa=50,fan_efficiency=.5,operator_net_W=60,required_materials_and_site_airflow_held=True))
# Actual new main-basin water column supplies ONLY the geographically
# inaccessible prior allocation; isolated quota is NOT additionally consumed.
# Reuse R12 plankton/recruitment/competition/renewal comparator.
lake=next(t for t in v.tiles if t.get("habitat")=="R16:main_lake_extension")
basin=next(b for b in r.basins if lake["tile_id"] in b["tiles"])
other=[b for b in r.basins if "freshwater_temperate" in b["habitat_area_km2"] and b!=basin]
fish=[]
for i,p in enumerate(Q):
    f=next(x for x in r.fish_rows if x["period"]==p["id"] and x["basin"]==basin["id"])
    displaced=sum(x["unassigned_edible_kg"] for x in r.fish_rows if x["period"]==p["id"] and x["basin"] in {b["id"] for b in other})
    ar=lake["area"];season=[.15,.35,.30,.20][i%4];access=[.30,.65,.80,.50][i%4];core=ar*1000
    plankton=ar*10000*season;recruit=min(plankton*.8*.06,ar*600*season)
    mort=recruit*.20;competition=recruit*.40;net=recruit-mort-competition;harvest=min(f["local_gap_kg"]/.65,net*access)
    delivered=harvest*.65;expiry=net-harvest
    recipient_share={k:delivered*n/sum(f["recipients"].values()) for k,n in f["recipients"].items()}
    phase=dict(opening_kg=core,closing_kg=core,plankton_kg=plankton,recruit_kg=recruit,natural_mortality_kg=mort,competing_predator_kg=competition,available_kg=net,accessible_kg=net*access,harvest_live_kg=harvest,expiry_kg=expiry,peak_kg=core+recruit,oxygenated_capacity_kg=lake["oxygenated_volume_m3"]*.0001)
    close(core+recruit-mort-competition-harvest-expiry,core)
    fish.append(dict(period=p["id"],basin=f["basin"],prior_local_gap_kg=f["local_gap_kg"],isolated_unassigned_quota_not_consumed_kg=displaced,replacement_delivered_kg=delivered,remaining_access_gap_kg=max(0,f["local_gap_kg"]-delivered),phase=phase,recipients=f["recipients"],conditional_replacement_by_recipient_kg=recipient_share,actual_prey_capture_held=True))
# City spring recharge via 30% runoff; separate storage + finite pipe.
sp=w.spring[2];raw=np.array(sp["raw_l_by_quarter"]);need=np.array(sp["required_raw_l_by_quarter"]);head=10.;flow=max(need/1000/(np.array(DAYS)*86400));length=sp["oneway_route_km"]*1000
diam=(8*.03*length*flow**2/(math.pi**2*9.81*head))**.2
wall=math.pi*((diam/2+.02)**2-(diam/2)**2)*length
# gravity clay/stone comparator; 1m^3/day earth excavation/install, 80kg/day fired
# ceramic manufacture; kiln dry wood .5kg/kg (input held empirical proxy).
pipe_kg=wall*2000;pipe_days=pipe_kg/80+length/20
spring_cap=dict(scope="R11:city",route_km=length/1000,annual_delivery_l=sum(need)*.9,raw_l_by_q=raw.tolist(),raw_needed_l_by_q=need.tolist(),water_balance_pass=bool(np.all(raw>=need)),pipe_diameter_m=diam,wall_m3=wall,opening_ceramic_kg=pipe_kg,opening_labor_days=pipe_days,opening_wood_kg=pipe_kg*.5,annual_renewal_labor_days=pipe_days/25,annual_renewal_wood_kg=pipe_kg*.5/25,minimum_head_m=head,actual_elevation_pipe_and_clay_held=True)
# Per-scope existing eligible labour. Use all available slack after actual
# freight, roads and commuter service. Allocate recurring+staging annually
# into seasons; replacement parts have opening reserve and are batch stored.
for s,c in caps.items():
    f=resmap[s];extra=spring_cap if s=="R11:city" else None
    ow=c["opening_cart_wood_kg"]+(extra["opening_wood_kg"] if extra else 0)
    rw=c["annual_cart_wood_kg"]+(extra["annual_renewal_wood_kg"] if extra else 0)
    mat=materials(ow,c["opening_cart_metal_kg"],rw,c["annual_cart_metal_kg"])
    recurring=c["annual_workshop_replacement_days"]+mat["annual_material_days"]+(extra["annual_renewal_labor_days"] if extra else 0)
    opening=c["opening_road_depot_work_days"]/STAGE+c["opening_cart_workshop_days"]/10+(extra["opening_labor_days"]/STAGE if extra else 0)
    # materials() includes late build and maintenance throughput; no
    # claim it is zero earlier, conservative annual processing budget.
    total=recurring+opening
    yearrows=[]
    for y in range(2):
        remain=total;rows=[]
        for q in range(y*4,y*4+4):
            cap=next(x["available_days"] for x in w.capital_service if x["scope"]==s and x["period"]==Q[q]["id"])
            n=min(cap,remain);remain-=n
            rows.append(dict(period=Q[q]["id"],residual_existing_unique_days=cap,assigned_batch_manufacture_and_stage_days=n))
        # Service days assigned to new support at uniform quarterly rate
        # of any annually unprovided work; seasonal no duplicated old time.
        yearrows.append(dict(year=y,rows=rows,annual_needed_days=total,remaining_days=remain))
    stage_records=[];built=0.;fleet_fraction=0.
    for year in range(1,STAGE+1):
        roads=c["opening_road_depot_work_days"]/STAGE
        batch=0.1 if year>STAGE-10 else 0.
        built+=roads;fleet_fraction+=batch
        stage_records.append(dict(year=year,road_depot_work_days=roads,road_depot_cumulative_days=built,opening_fleet_fraction_built=batch,opening_fleet_fraction_cumulative=fleet_fraction,annual_recurring_days=recurring,opening_shop_days=c["opening_cart_workshop_days"]*batch,opening_iron_kg=c["opening_cart_metal_kg"]*batch,opening_wood_kg=ow*batch,held="opening materials, tools and households must exist before construction; inventory staging arithmetic only"))
    reserve=mat["woodland_km2"]+mat["ore_lot_km2"]
    capital.append(dict(scope=s,plane=c["plane"],material=mat,existing_capital=c,annual_recurring_material_and_shop_days=recurring,late_stage_annual_opening_days=opening,stage_years=STAGE,stage_records=stage_records,years=yearrows,extra_plant_area_km2=reserve,material_placement_held=True,opening_batch_iron_kg=c["opening_cart_metal_kg"],opening_batch_wood_kg=ow,opening_road_work_days=c["opening_road_depot_work_days"]))
# Conditional support crews: in addition to existing deficits, reserve
# explicit food exports, full opening staging and recurring capital.
# Each distinct cohort has its own LP stock cycle, household wood/water,
# capital wood/ore, cart and tool materials. Add actual finite trip time
# for food and conservative service-crew deployment; if access not
# certified, do not credit it as closure.
support=[];crew_routes=[];capital_by={x["scope"]:x for x in capital}
for s,f in resmap.items():
    if f["plane"] or s=="R4:owner" or s not in annex:continue
    op=[next(x["operating_gap_days"] for x in w.residual if x["scope"]==s and x["period"]==Q[i]["id"]) for i in range(8)]
    road=[next(x["road_remaining_year_days"] for x in w.residual if x["scope"]==s and x["period"]==Q[i]["id"]) for i in [3,7]]
    cp=max(x["remaining_days"] for x in capital_by[s]["years"])
    task=[max(op[q],op[q+4])+max(road)/4+cp/4+scope_extra[s][q] for q in range(4)]
    if max(task)+sum(outbound[s])+sum(sum(x.values()) for x in external[s])<=1e-5:continue
    a=annex[s];base=F[s];e=v.direct(a["tile_id"],base["tile_id"])
    # Bound route to every existing mosaic cell, not just shared border.
    # If crews cannot return inside one working quarter, hold access.
    if R17 and s in distributed:
        d=2*base["max_collection_km"]
    elif e:
        d=v.path(v.center(a["box"]),e["mid_a"] if e["a"]==a["tile_id"] else e["mid_b"])+sum(v.size(base["box"]))
    else:d=math.inf
    round_days=math.ceil(2*d/24) if math.isfinite(d) else None
    # 24 actual on-site service days with finite outbound/return travel.
    # Large far-end routes may fail even where aggregate day budget passes.
    travel=[math.ceil(x/24)*round_days if round_days is not None and round_days+24<=50 else 0 for x in task]
    if R17 and s in distributed:
        # Local daily return: 8-hour working day, 4km/h walking;
        # compensate for lost on-site time, do not take it from farming.
        walking_hours=2*d/4
        travel=[x*walking_hours/(8-walking_hours) for x in task]
    # Portable rations/water already included in same households' demand.
    # Charge 14 kg/person-day (13L water, 1kg food), 24 service days plus
    # travel. All onsite supplies carted rather than assuming unused water.
    ration_cart=[]
    for q,x in enumerate(task):
        n=math.ceil(x/24)
        kg=n*(24+(round_days or 0))*14 if travel[q] or x==0 else 0
        z=r.trip_cost(np.array([kg]),np.array([d if math.isfinite(d) else 0]),"hand")
        ration_cart.append(0. if R17 and s in distributed else z["operating_days"])
    service=[task[q]+travel[q]+ration_cart[q]+outbound[s][q] for q in range(4)]
    # If this explicit far-route scenario exceeds plausible LP bounds,
    # retain a distinct aggregate-only scenario, NOT a physical credit.
    cap=a["area"]-capital_by[s]["extra_plant_area_km2"]
    factor=.8 if ("cold" in s or "mountain" in s or (R17 and s=="R12:desert")) else 1.
    z=candidate(s,external[s],service,[ration_cart[q]+outbound[s][q] for q in range(4)],cap,factor)
    deployed=z.get("area_pass",False) and round_days is not None and round_days+24<=50
    if R17 and not any(task):
        deployed=z.get("area_pass",False)
    if R17 and s in distributed:
        # Local dense settlement wards. These are delivered role-days, not
        # an assignment of each worker to a distant fixed operation.
        deployed=z.get("area_pass",False) and 2*d/4<8
    if deployed and not (R17 and s in distributed):
        c=z["cohort"]
        deployed=all(math.ceil(task[q]/24)<=c["workers"] and (not task[q] or round_days+24<=c["replay_days"][q]) for q in range(4))
    if not deployed and (not z.get("area_pass",False) or service!=[task[q]+outbound[s][q] for q in range(4)]):
        # One bounded analytical fallback: aggregated time and food delivery
        # only (no commute/onsite service claim).
        alt=candidate(s,external[s],[task[q]+outbound[s][q] for q in range(4)],outbound[s],cap,factor)
        if alt.get("area_pass",False):z=alt
    crew_routes.append(dict(scope=s,annex_tile=a["tile_id"],recipient_mosaic=base["tile_id"],oneway_far_bound_km=d if math.isfinite(d) else None,round_walk_days=round_days,deployment_workers=[math.ceil(x/24) for x in task],service_task_days=task,trip_worker_days=travel,camp_ration_cart_days=ration_cart,food_cart_days=outbound[s],finite_far_service_arithmetic_pass=bool(deployed),physical_camp_and_road_held=True))
    if R17 and s in distributed:
        crew_routes[-1].update(distributed_cells=base["cells"],reserve_fraction=a["area"]/base["area"],maximum_daily_walk_km=2*d,local_work_hours=8-2*d/4,renewal_and_local_crew_reserve_only=True,fixed_ventilation_placement_held=bool(scope_extra[s][0]))
    z["scope"]=s;z["annex_tile"]=a["tile_id"];z["actual_deployment_bound_pass"]=bool(deployed)
    z["mandatory_target_ids"]=sorted({x["population_id"] for x in targets[s]})
    support.append(z)
    print("R16 scope",s,z.get("status"),round(z.get("exclusive_area_km2",0)),z.get("cohort",{}).get("residents",0),deployed,flush=True)
# Nonoverlapping explicit annex land partition within each tile; surplus
# remains uncredited. Separate Limbo material footprint; no Prime pooling.
land_uses=[];supmap={z["scope"]:z for z in support}
for s,a in annex.items():
    off=0.;c=capital_by[s]
    comps={"base_capital_woodland":c["material"]["woodland_km2"],"base_capital_ore_lot":c["material"]["ore_lot_km2"]}
    z=supmap.get(s,{})
    if z.get("area_pass"):comps.update({"support_"+k:n for k,n in z["own_area_components"].items()})
    if sum(comps.values())>a["area"]+1e-5:continue
    for k,n in comps.items():
        if n<=1e-9:continue
        if R17 and s in distributed:
            # Per-cell exclusive fractional lanes, NOT a second tile claim.
            land_uses.append(dict(id="R17:"+s+":"+k,owner=s,tile=a["tile_id"],purpose=k,start_km2=off,end_km2=off+n,area_km2=n,conditional=True,distributed=True,parent_reserve_km2=a["area"],fraction_of_each_cell=n/F[s]["area"]));off+=n;continue
        b=a["box"];lo=b[0]+(b[2]-b[0])*off/a["area"];hi=b[0]+(b[2]-b[0])*(off+n)/a["area"]
        land_uses.append(dict(id="R16:"+s+":"+k,owner=s,tile=a["tile_id"],purpose=k,start_km2=off,end_km2=off+n,box=[lo,b[1],hi,b[3]],area_km2=n,conditional=True));off+=n
# Distinguish scoped numerical ordinary demand closure from actual ecology.
# Credit the overlay only for full local LP, annex fit and finite cargo route.
# Source compatibility, real terrain and material/skills remain conditional.
passed={z["scope"] for z in support if z.get("area_pass") and (not R17 or z.get("actual_deployment_bound_pass"))}
for s,rows in targets.items():
    for x in rows:x["conditional_numeric_delivered_kg"]=x["unmet_kg"] if s in passed else 0.
        # Actual demand remains unchanged in V120t; crosswalk a separate candidate.
resid=C.Counter();closed=C.Counter()
for i,p in enumerate(Q[4:],4):
    for d in p["demands"]:
        if P[d["population_id"]].get("census_interval") and d["unmet"] is not None and d["resource_id"] in ("RES:forage_dry","RES:animal_edible","RES:crop_dry","RES:fish_edible"):
            resid[d["resource_id"]]+=d["unmet"]
for s,rows in targets.items():
    for x in rows:
        if x["period"].startswith("Y1"):closed[x["resource"]]+=x["conditional_numeric_delivered_kg"]
# The new lake addresses access to existing obligations, NOT these deficits.
# Refuge works bounds: existing 361 loops remain intact, no free voids.
refuges=dict(count=sum(x["count"] for x in w.refuge),volume_m3=sum(x["volume_m3"] for x in w.refuge),access_movement_pass=sum(x["movement_with_access_pass"] for x in w.refuge),minimum_excavation_days_at_1m3_worker_day=sum(x["volume_m3"] for x in w.refuge),opening_access_geology_and_ventilation_held=True)
limbo_add=sum(c["extra_plant_area_km2"] for c in capital if c["plane"])
obj=dict(version="V120x",parent="V120w",active="V120h",census="V119w",source_inputs={str(p):sha(p) for p in [R/"v120w_spatial_infrastructure_candidate.json",R/"v120w_spatial_infrastructure_detail.json.gz",R/"v120v_geographic_freight_candidate.json",R/"v120t_resource_closure_ledger.json.gz",R/"v119w_mandatory_census.json"]},surface_km2=v.total,radius_km=v.rad,uncredited_ocean_km2=v.climate_design["uncredited_ocean_km2"],annex_land_km2=sum(a["area"] for a in annex.values()),additional_freshwater_km2=lake["area"],planar_reference_km2=v.geometry["planar_area_km2"],planar_capital_extra_km2=limbo_add,
 climate=dict(selected=selected["parameters"],alternatives=[dict(parameters=z["parameters"],occupied_thermal_gap_km2=sum(x["thermal_gap_km2"] for x in z["tiles"] if not T[x["tile"]].get("conditional_latitude_slack") and not T[x["tile"]].get("owner","").startswith("R16:annex:"))) for z in w.climates],local_calendar=local_calendar,phase_routes=phase_routes,moisture=moisture,actual_climate_verified=False),capital=capital,support=support,crew_routes=crew_routes,ordinary_targets=dict(targets),ordinary_routes=route_rows,ordinary_held_routes=food_hold,ordinary_before_kg_y=dict(resid),ordinary_conditional_closed_kg_y=dict(closed),ordinary_conditional_remaining_kg_y={k:n-closed[k] for k,n in resid.items()},land_uses=land_uses,fish_access=fish,spring=spring_cap,ventilation=vent,refuges=refuges,inherited_holds="All original V120t residual rows, specialized/planar/source/identity/renewal holds remain authoritative; conditional crosswalk only.",physical_accommodation=False,global_feasible=False,baseline_changed=False)
# Canonical geometry + scoped overlays. R15 import already assembled the
# reusable, exact selected spatial transport and candidate geometry.
geo=v.geometry
geo.update(version="V120x",parent="V120w",new_land_reserve_km2=obj["annex_land_km2"],new_freshwater_km2=lake["area"],land_uses=land_uses)
# Avoid duplicating large dependent detail partitions; R16 geometry contains
# R16 route results and existing original claims. Selected numerical climate
# with actual cell weights separately stored for independent validation.
geo["best_climate_detail"]=selected;geo["post_commute_residual"]=w.residual;geo["commuter_certificates"]=w.commutes;geo["capital_service"]=w.capital_service
geo.pop("detail",None);geo.pop("detail_sha256",None)
if R17:
    obj.update(version="V120y",parent="V120x",cosmological_axioms={"surface_gravity_m_s2":9.80665,"day_hours":24,"year_days":365,"mean_surface_pressure_Pa":101325,"atmosphere":"Earth-like nitrogen oxygen, water cycle; gravity and atmosphere retention are fantasy axioms, no density/geology inference"},source_inputs={**obj["source_inputs"],str(R/"v120x_physical_candidate.json"):sha(R/"v120x_physical_candidate.json"),str(R/"v120x_physical_detail.json.gz"):sha(R/"v120x_physical_detail.json.gz"),str(R/"v120x_physical_geometry.json.gz"):sha(R/"v120x_physical_geometry.json.gz")})
    from regional_closure_v120y import freshwater,lake_hydrology,residual_index
    obj["freshwater_route_witnesses"]=freshwater(v,lake,basin,fish)
    obj["incremental_freshwater_hydrology"]=lake_hydrology(v,lake,basin)
    obj["freshwater_transport_loss_bound"]=[dict(period=x["period"],required_edible_kg=x["prior_local_gap_kg"],max_delivered_kg=x["phase"]["accessible_kg"]*.65*.9,minimum_deficit_kg=max(0,x["prior_local_gap_kg"]-x["phase"]["accessible_kg"]*.65*.9),conditional_minimum_area_km2=lake["area"]*x["prior_local_gap_kg"]/(x["phase"]["accessible_kg"]*.65*.9)) for x in fish]
    obj["ordinary_residual_index"]=residual_index(Q,P,targets,pool)
    # Extra support-water runoff: separate reserved LP catchment lanes. The
    # solver draws no more than 8000 L/day/km², compare with 400mm/y ET,
    # 30% net runoff over the same local seasonal calendar.
    obj["support_water_bounds"]=[dict(scope=z["scope"],catchment_km2=z["result"]["land"]["water"],annual_required_capacity_l=z["result"]["land"]["water"]*z["config"]["water_rate"]*365,raw_runoff_l_by_q=[z["result"]["land"]["water"]*400*.3/.7*1e6*f for f in (.15,.35,.30,.20)]) for z in support if z.get("area_pass")]
    geo.update(version="V120y",parent="V120x")
gdat=pack(geo);detail=pack(obj)
manifest={k:obj[k] for k in ("version","parent","active","census","source_inputs","surface_km2","radius_km","uncredited_ocean_km2","annex_land_km2","additional_freshwater_km2","planar_reference_km2","planar_capital_extra_km2","ordinary_before_kg_y","ordinary_conditional_closed_kg_y","ordinary_conditional_remaining_kg_y","physical_accommodation","global_feasible","baseline_changed")}
manifest.update(climate={k:obj["climate"][k] for k in ("selected","alternatives","moisture","actual_climate_verified")},local_calendar_gap_km2=sum(x["calendar_gap_km2"] for x in local_calendar if not x["scope"].startswith("R16:annex:")),source_driver_gaps=selected["source_driver_gaps_km2"],anchor_thermal_failed=[a["id"] for a in w.anchor_thermal if not a["thermal_analogue_pass"]],geometry_checks={k:v.summary[k] for k in ("anchor_count","anchor_secondary_failures","herd_movement_pass","longest_herd_leg_km","prides","connected_ocean_tiles","ocean_tiles","track_width_failures","collection_distance_failures")},prime_gap_before_support_days=w.summary["prime_operating_gap_after_commute"]+w.summary["prime_road_gap_after_commute"],limbo_gap_days=w.summary["limbo_operating_gap"]+w.summary["limbo_road_gap"],fish_access_remaining_kg_y=annual(x["remaining_access_gap_kg"] for x in fish),fish_access_numerical_reopened_kg_y=annual(x["prior_local_gap_kg"] for x in fish),support_summary=[dict(scope=z["scope"],status=z["status"],residents=z.get("cohort",{}).get("residents"),area=z.get("exclusive_area_km2"),actual_deployment_bound_pass=z.get("actual_deployment_bound_pass")) for z in support],capital_summary=[dict(scope=c["scope"],annual_recurring_and_stage_days=c["years"][0]["annual_needed_days"],missing_after_existing_days=c["years"][0]["remaining_days"],material_area_km2=c["extra_plant_area_km2"]) for c in capital],detail_sha256=hashlib.sha256(detail).hexdigest(),geometry_sha256=hashlib.sha256(gdat).hexdigest())
# Map uses the generated actual equal-area chart including annexes and lake.
svg=v.svg().replace("V120u — conditional equal-area spatial arrangement (not a feasible world certificate)","V120x — seasonal maritime world candidate (conditional; not physically certified)")
if R17:
    manifest.update(cosmological_axioms=obj["cosmological_axioms"],occupied_thermal_gap_km2=sum(x["thermal_gap_km2"] for x in selected["tiles"] if not T[x["tile"]].get("conditional_latitude_slack")),distributed_service=[c for c in crew_routes if c.get("distributed_cells")],reopened_forage_kg_y=annual(x["unpicked_kg"] for x in geo["forage_reconciliation"]))
    manifest.update(freshwater_routes_connected=all(x["connected"] for x in obj["freshwater_route_witnesses"]),freshwater_delivery_crew_days_y=annual(x.get("crew_days") or 0 for x in obj["freshwater_route_witnesses"]),freshwater_access_physically_closed=False,freshwater_boat_delivery_annual_minimum_deficit_kg=annual(x["minimum_deficit_kg"] for x in obj["freshwater_transport_loss_bound"]),freshwater_boat_delivery_minimum_area_km2=max(x["conditional_minimum_area_km2"] for x in obj["freshwater_transport_loss_bound"]),incremental_lake_hydrology=obj["incremental_freshwater_hydrology"])
    svg=svg.replace("V120x — seasonal maritime world candidate","V120y — regional maritime world candidate")
for path,data in [(R/"v120x_physical_candidate.json",(json.dumps(manifest,indent=2,sort_keys=True,allow_nan=False,default=lambda x:x.item())+"\n").encode()),(R/"v120x_physical_detail.json.gz",detail),(R/"v120x_physical_geometry.json.gz",gdat),(R/"v120x_physical_candidate.svg",svg.encode())]:
    if R17:path=path.with_name(path.name.replace("v120x","v120y"))
    if "--write" in sys.argv:path.write_bytes(data)
    else:assert path.read_bytes()==data,path
print(json.dumps(manifest,indent=2,default=lambda x:x.item()))
