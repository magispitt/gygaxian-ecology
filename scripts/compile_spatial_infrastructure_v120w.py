"""M3-R15: small-sphere thermal/moisture and site-specific infrastructure screens.
All V120t flows and census remain intact; additional budgets are candidate only.
"""
import sys,math,json,gzip,hashlib,collections as C,heapq
import numpy as np
R17="--r17-layout" in sys.argv
R16="--r16-layout" in sys.argv or R17
if not R16:sys.argv.append("--r15-layout")
import compile_geographic_freight_v120v as r
from climate_envelope_v120w import PARAMS,screen,overlap,climate,N
v=r.v;R=v.R;L=r.L;A=r.A;P=r.P;G=v.geometry
def close(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-5),(a,b)
def annual(seq):return sum(seq)/2
# Explicit source-tagged geography constraints for largest producers, not
# an exhaustive reinterpretation of all source profiles. Preserve whole
# clause IDs, including alternative words and partial evidence.
source_g=v.G;idx={x["id"]:x for x in source_g["source_habitat_clause_index"]}
source_rows=[]
for row in source_g["profile_clause_screen"]:
    clause=idx.get(row["habitat_id"],{})
    if '"climate"' not in json.dumps(clause.get("expression")):continue
    source_rows.append(dict(profile_id=row["profile_id"],habitat_id=row["habitat_id"],page=row["source_page"],anchor=row["historical_anchor"],result=row["result"],expression=clause["expression"],verification=row["source_field_status"]))
area_by=C.Counter();source_drivers=[]
for t in v.tiles:area_by[t["band"]]+=t["area"]
for face,profile,kind in [("gibberling_forest","V6A001","temperate forest or underground"),("wemic_range","S0470","temperate plain"),("mold_wood","S0324","tropical or subtropical moist forest/cave")]:
    source_drivers.append(dict(face=face,profile=profile,kind=kind,conditional_production_area_km2=sum(t["area"] for t in v.tiles if t.get("face")==face),area_is_source_fact=False,source=next(x for x in source_rows if x["profile_id"]==profile)))
# Screen all bounded parameter branches then select the best temperature
# result only (not a chosen owner/convention). No mixed climate branches.
if R16:
    pset=[PARAMS[0],dict(id="maritime_seasonal",tilt=18,ecc=.0167,A=205,D=.9),dict(id="maritime_mild",tilt=12,ecc=.0167,A=203,D=1.1)]
else:pset=PARAMS
if R17:pset=[{**pset[-1],"id":"maritime_R17","r17_reservoir":True}]
climates=[screen(v.tiles,v.farms,p) for p in pset]
best=min(climates,key=lambda z:sum(t["thermal_gap_km2"] for t in z["tiles"] if not v.tmap[t["tile"]].get("conditional_latitude_slack"))) if R16 else min(climates,key=lambda z:z["mismatch_km2"]);btiles={t["tile"]:t for t in best["tiles"]}
# Distinguish source-driver mismatch, whole analog labels, and producer
# calendar; crop suitability is not the same as an actual climate label.
for z in climates:
    sums=C.Counter()
    for x in z["tiles"]:sums[x["kind"]]+=x["thermal_gap_km2"]
    z["mismatch_by_label_km2"]=dict(sums)
    z["crop_calendar_gap_km2"]=sum(x["area_km2"]-x["calendar_fit_km2"] for x in z["tiles"] if x["calendar_fit_km2"] is not None)
    z["source_driver_gaps_km2"]={a["face"]:sum(x["thermal_gap_km2"] for x in z["tiles"] if v.tmap[x["tile"]].get("face")==a["face"]) for a in source_drivers}
# Rainfall and mass screen. All effective crop rain is charged separate
# from raw runoff, fallow and forestry; no water/area awarded. FAO lower
# and upper seasonal ET ranges, one harvest existing rotations. Pasture
# and forest rain are explicit scenarios, NOT empirically calibrated.
SEASON=[.15,.35,.30,.20];ET_MIN={"crop:cereal":450,"crop:pulse":300,"crop:oilseed":600};ET_HIGH={"crop:cereal":650,"crop:pulse":500,"crop:oilseed":1000}
# Rain schedule must support the crop during its assumed growing period:
# cereal/oil Q2,Q3; pulse Q2,Q3,Q4. Rotational parcels already include
# 1.5x planted area, retained here: fallow assigned lower ET proxy.
def rain_screen(et,runoff):
    rows=[];ocean=np.zeros(N);land=np.zeros(N);farm_by={f["tile_id"]:f for f in v.farms if not f["plane"]}
    for t in v.tiles:
        a=t["area"];medium=t["medium"];kind=climate(t);w=overlap(t)
        if medium!="land":
            # Surface water precipitation/evap assumed in independent
            # scenario, freshwater runoff demand conservatively excluded.
            if medium!="freshwater":ocean+=w*a
            continue
        er=0.;rain=np.zeros(4);evap=np.zeros(4)
        if t["tile_id"] in farm_by:
            f=farm_by[t["tile_id"]]
            for c in f["children"]:
                p=c["purpose"];ar=c["area"]
                if p in et:
                    wanted=et[p];grow=.85 if p=="crop:pulse" else .65
                    et_annual=wanted/grow/1.5+(1-1/1.5)*250
                elif p=="pasture":et_annual=500
                elif p=="timber":et_annual=650
                elif p=="water":et_annual=400
                else:et_annual=250
                er+=ar*et_annual/a
            # Road surfaces get 100mm evaporation proxy, not crop water.
            er+=f["road_area"]*100/a
        else:
            face=t.get("face","")
            er=120 if "desert" in face else 750 if face=="mold_wood" else 650 if "forest" in face or "wood" in face else 500 if kind=="temperate" else 200 if kind=="cold" else 80 if kind=="polar" else 500
        rain=np.asarray(SEASON)*er/(1-runoff);evap=np.asarray(SEASON)*er
        land+=w*a
        rows.append(dict(tile=t["tile_id"],area_km2=a,quarter_ET_mm=evap.tolist(),quarter_precip_mm=rain.tolist(),quarter_runoff_m3=[float((x-y)*a*1000) for x,y in zip(rain,evap)]))
    coast=sum(e["length_km"] for e in v.edges if e["interface"]=="coast") if v.edges and "interface" in v.edges[0] else sum(e["length_km"] for e in v.edges if v.tmap[e["a"]]["medium"] in ("marine","marine_reserve") and v.tmap[e["b"]]["medium"]=="land" or v.tmap[e["b"]]["medium"] in ("marine","marine_reserve") and v.tmap[e["a"]]["medium"]=="land")
    oa=float(ocean.sum());run=np.sum([x["quarter_runoff_m3"] for x in rows],axis=0);ev=np.sum([np.array(x["quarter_ET_mm"])*x["area_km2"]*1000 for x in rows],axis=0)
    Q=np.array(best["monthly_zonal_insolation_W_m2"])
    # Solar-only upper comparator (not universal cap: advected heat may
    # supply some evaporation). No sensible/longwave budget assumed free.
    ocean_ASR=[float((.7*Q[i*3:(i+1)*3].mean(axis=0)*ocean).sum()/oa) for i in range(4)]
    latent=2.45e6;days=[91,91,91,92];net_mm=run/oa/1000
    return dict(runoff_fraction=runoff,ET_case="lower" if et is ET_MIN else "upper",rows=rows,land_ET_m3_by_quarter=ev.tolist(),land_runoff_m3_by_quarter=run.tolist(),ocean_area_km2=oa,ocean_net_export_required_mm_by_quarter=net_mm.tolist(),ocean_net_export_required_mm_year=float(net_mm.sum()),ocean_net_export_latent_W_m2_by_quarter=[float(mm*latent/(d*86400)) for mm,d in zip(net_mm,days)],ocean_ASR_W_m2_by_quarter=ocean_ASR,coast_km=coast,mean_net_vapour_flux_kg_s_per_coast_km=float(run.sum()*1000/(365*86400*coast)),climate_hydrology_verified=False)
rain=[rain_screen(et,q) for et in (ET_MIN,ET_HIGH) for q in (.05,.15,.30)]
for z in rain:
    water_caps=[]
    for f in v.farms:
        if f["plane"]:continue
        wa=sum(c["area"] for c in f["children"] if c["purpose"]=="water")
        for q,p in enumerate(L["periods"]):
            # Explicit catchment lane has ET 400 mm/y from this screen;
            # retain only its runoff, not each crop/forest cell's runoff.
            cap=wa*400*SEASON[q%4]*z["runoff_fraction"]/(1-z["runoff_fraction"])*1e6
            required=sum(t["production"] for t in p["stocks"] if A[t["id"]]["scope"]==f["id"] and A[t["id"]]["resource_id"]=="RES:V120l_raw_water")
            water_caps.append(dict(scope=f["id"],period=p["id"],reserved_catchment_km2=wa,conditional_raw_runoff_l=cap,inherited_raw_production_l=required,gap_l=max(0,required-cap)))
    z["catchment_comparison"]=water_caps
    z["catchment_raw_gap_l_y"]=annual(x["gap_l"] for x in water_caps)

# Optimized low-maintenance network: explicitly one full-length row
# spine per farm row and vertical spines to each fixed contact (at
# existing x), plus field paths retained at reduced maintenance rate.
# No uncredited land release; full grid branch retained.
def network(f):
    if f["plane"]:return None
    b=f["box"];widths=[v.size([b[0],x["y0"],b[2],x["y1"]])[0] for x in f["rows"]]
    h=v.size(b)[1];xs={round(v.center(b)[0],12)}
    for q in range(4):
        _,fixed=r.loads(q,f)
        for pid,lane in fixed:
            c=r.contact(f,pid)
            if c:xs.add(round(c[0][0],12))
    # Forage pickups require each actual boundary contact.
    for q in range(4):
        for a in r.foragemap.get((f["id"],L["periods"][q]["id"]),{}).get("groups",[]):
            if not a["blocked"]:xs.add(round(a["target_point"][0],12))
    # Each line spans meridional height, not only a shortened local line.
    main=sum(widths)+len(xs)*h
    old=f["track_length_upper_km"];main=min(main,old);field=old-main
    return dict(method="row centres plus continuous meridians at each fixed/forage contact; retained field paths",main_km=main,field_km=field,original_track_km=old,spines_x=sorted(xs),main_maintenance_days_y=main*10,field_maintenance_days_y=field*2,opening_build_days=100*main+20*field,conditional_field_path_rate=True)
def finish(f,rows,net):
    # Same R14 peak-fleet recurrence and worker-account caps; all seasons
    # charged even if carts are idle.
    hc=max(x["handcarts"] for x in rows);dc=max(x["draft_carts"] for x in rows)
    dep=max((t.get("depot_count",0) for x in rows for t in x["routes"]),default=0)
    for q in rows:
        maintain=hc*.5+dc+dep*.5;q["operating_days"]+=maintain-q["cart_maintenance_days"];q["cart_maintenance_days"]=maintain
        q["operating_gap_days"]=max(0,q["operating_days"]-q["available_operating_days"])
        pool=q["general_unused_days"]+q["general_booked_days"]+q["forage_booked_days"]
        q["general_road_slack"]=max(0,pool-max(0,q["operating_days"]-max(0,q["available_operating_days"]-pool)))
    years=[]
    for y in range(2):
        need=net["main_maintenance_days_y"]+net["field_maintenance_days_y"];rem=need
        for q in rows[y*4:y*4+4]:
            n=min(rem,q["general_road_slack"]);q["road_maintenance_allocated_days"]=n;rem-=n
        years.append(dict(year=y,road_required_days=need,road_unfunded_days=rem,operating_gap_days=sum(q["operating_gap_days"] for q in rows[y*4:y*4+4]),blocked_payload_kg=sum(q["blocked_payload_kg"] for q in rows[y*4:y*4+4])))
    wood=hc*30+dc*100;metal=hc*3+dc*10
    return dict(owner=f["id"],plane=f["plane"],quarters=rows,years=years,road_network=net,peak_handcart_fleet=hc,peak_draft_fleet=dc,peak_depots=dep,opening_wood_kg=wood,opening_metal_kg=metal,annual_wood_kg=wood/10,annual_metal_kg=metal/10,opening_build_days=net["opening_build_days"]+10*dep,opening_depot_m2=5*dep,physical_status="conditional track/spine/field route; grade and maintenance rate not verified")
# Re-evaluate R14 exact selected branch on R15 geometry (full grid).
# A single network chosen over two years, never alternate geometry
# independently every season. No depot shortcut on reduced grid.
import copy
results=[]
for f,old in [(f,next(x for x in r.freight if x["owner"]==f["id"])) for f in v.farms]:
    full=dict(method="R14 full grid",main_km=old["road_km"],field_km=0,original_track_km=old["road_km"],spines_x=[],main_maintenance_days_y=old["road_km"]*10,field_maintenance_days_y=0,opening_build_days=old["road_km"]*100)
    baseline=finish(f,copy.deepcopy(old["quarters"]),full)
    alts=[baseline];net=network(f)
    if net:
        # Bounded direct variants, no free depot pickup, preserve exact
        # finite draft/feed/water caps and recipient quantities.
        rows=[]
        for q in range(8):
            c=[r.scenario(f,q,False,False),r.scenario(f,q,False,True)]
            rows.append(min(c,key=lambda x:(x["operating_gap_days"],x["blocked_payload_kg"],x["operating_days"])))
        alts.append(finish(f,rows,net))
    selected=min(alts,key=lambda x:(sum(y["blocked_payload_kg"] for y in x["years"]),sum(y["road_unfunded_days"]+y["operating_gap_days"] for y in x["years"]),sum(q["operating_days"] for q in x["quarters"])+sum(y["road_required_days"] for y in x["years"])))
    selected["other_branches"]=[dict(method=x["road_network"]["method"],years=x["years"],opening_build_days=x["opening_build_days"],opening_wood_kg=x["opening_wood_kg"]) for x in alts if x is not selected]
    results.append(selected)
# Adjacent seasonal crews: only near-boundary local handling/road work,
# not long-haul drivers. Existing worker accounts and their own food
# and water allocation stay with those workers. No additional rations,
# camps, workers or freight credits. Walking replaces work, not leisure.
resmap={f["owner"]:f for f in results}
pairs=[]
for a in results:
    if a["plane"] or a["owner"]=="R4:owner":continue
    for b in results:
        if a is b or b["plane"] or b["owner"]=="R4:owner":continue
        if not any(y["operating_gap_days"]+y["road_unfunded_days"]>1e-6 for y in b["years"]):continue
        fa,fb=[v.farmmap[x["owner"]] for x in (a,b)]
        e=v.direct(fa["tile_id"],fb["tile_id"])
        if e and e["interface"]=="land":pairs.append((a["owner"],b["owner"],e))
cells={s:list(v.cell_iter(v.farmmap[s])) for s in {n for a,b,e in pairs for n in (a,b)}}
def to_edge(pt,e,from_tile):
    f=e["fixed"] if e["a"]==from_tile else e["other_fixed"]
    j=1 if e["axis"]=="meridian" else 0;u=max(e["lo"],min(e["hi"],pt[j]))
    return [f,u] if j==1 else [u,f]
def routes_for(a,b,e):
    ca,cb=cells[a],cells[b];ta=v.farmmap[a]["tile_id"];tb=v.farmmap[b]["tile_id"]
    # Centre-to-centre + 2 km minor approach at each end (conservative
    # against direct distance). Across actual shared edge, no crossing
    # unrelated regions. One 8h interval, walking at 4 km/h, return.
    aa=[(i,v.path(p,to_edge(p,e,ta)),p) for i,(p,_) in enumerate(ca)]
    bb=[(j,v.path(p,to_edge(p,e,tb)),p) for j,(p,_) in enumerate(cb)]
    out=[]
    for i,da,p in aa:
        if da>12:continue
        ep=to_edge(p,e,ta)
        for j,db,z in bb:
            if da+db>12:continue
            eqp=to_edge(z,e,tb);d=da+v.path(ep,eqp)+db+4
            if d>=16:continue
            rate=1-d/16
            out.append((d,i,j,rate))
    return sorted(out)
crossways={(a,b):routes_for(a,b,e) for a,b,e in pairs}
commutes=[];residual=[]
for y in range(2):
    remaining_road={s:f["years"][y]["road_unfunded_days"] for s,f in resmap.items()}
    road_cells={(s,j):f["years"][y]["road_required_days"]*ar/v.farmmap[s]["area"] for s,f in resmap.items() if s in cells and not f["plane"] for j,(_,ar) in enumerate(cells[s])}
    for q in range(y*4,y*4+4):
        op={s:f["quarters"][q]["operating_gap_days"] for s,f in resmap.items()}
        local={(s,j):f["quarters"][q]["local_days"]*ar/v.farmmap[s]["area"] for s,f in resmap.items() if s in cells for j,(_,ar) in enumerate(cells[s])}
        # Only a single identifiable general adult support account per
        # donor (other eligibility not assumed); restrict to true unused
        # days AFTER the donor's own operating/roads, not released book days.
        donor={}
        for s,f in resmap.items():
            if s not in cells:continue
            z=f["quarters"][q];acc=[x for x in z["worker_accounts"] if "general" in x["eligible"] and A[x["account"]]["population_id"].startswith("SUPPORT:") and A[x["account"]]["population_id"].endswith(":adult")]
            if len(acc)!=1 or z["operating_gap_days"]>1e-6 or f["years"][y]["road_unfunded_days"]>1e-6:continue
            unused=min(acc[0]["unused_days"],max(0,z["general_road_slack"]-z["road_maintenance_allocated_days"]))
            if unused>0:donor[s]=dict(account=acc[0]["account"],available=unused,by_cell=[unused*ar/v.farmmap[s]["area"] for _,ar in cells[s]])
        for a,b,e in sorted(pairs,key=lambda p:(-op[p[1]],-remaining_road[p[1]],p[0],p[1])):
            if a not in donor or op[b]+remaining_road[b]<=1e-6:continue
            d=donor[a]
            for dist,i,j,rate in crossways[a,b]:
                if d["by_cell"][i]<=1e-8:continue
                # Local handling can be substituted for existing local
                # worker's cart duties, never a multi-day driver trip.
                for task,need,cap in (("local_handling",op,local),("road",remaining_road,road_cells)):
                    n=min(need[b],cap[b,j],d["by_cell"][i]*rate)
                    if n<=1e-7:continue
                    used=n/rate;d["by_cell"][i]-=used;need[b]-=n;cap[b,j]-=n
                    commutes.append(dict(period=L["periods"][q]["id"],source=a,target=b,worker_account=d["account"],source_cell=i,target_cell=j,source_point=cells[a][i][0],target_point=cells[b][j][0],distance_oneway_km=dist,worker_days=used,service_days=n,task=task))
        for s in resmap:residual.append(dict(scope=s,period=L["periods"][q]["id"],operating_gap_days=op[s],road_remaining_year_days=remaining_road[s] if q%4==3 else None))
# Opening and replacement infrastructure. Count every scope, no monetary
# conversion or opening capital magically sourced. Existing timber
# conversion all committed to fuel/repair; stock renewal debited once.
capital=[]
for f in results:
    a=f["owner"];wood_unused=[];metal_unused=[]
    for q,p in enumerate(L["periods"]):
        wood_unused.append(sum(x["amount"] for t in p["stocks"] if A[t["id"]]["scope"]==a and A[t["id"]]["resource_id"]=="RES:R11_timber_dry" for x in t["losses"] if "unused" in x["reason"] or "expires" in x["reason"]))
        metal_unused.append(sum(x["amount"] for t in p["stocks"] if A[t["id"]]["scope"]==a and "metal" in A[t["id"]]["resource_id"] for x in t["losses"] if "unused" in x["reason"] or "expires" in x["reason"]))
    # Existing timber 50t/km²/year and 150kg/worker-day harvest/haul (R11).
    # Workshop labour analogue 15 days/handcart, 40/draft, no free metal
    # forging/charcoal; separate construction from road labour.
    workshop=f["peak_handcart_fleet"]*15+f["peak_draft_fleet"]*40
    timber_area=f["annual_wood_kg"]/50000
    capital.append(dict(scope=a,plane=f["plane"],opening_cart_wood_kg=f["opening_wood_kg"],opening_cart_metal_kg=f["opening_metal_kg"],opening_road_depot_work_days=f["opening_build_days"],opening_cart_workshop_days=workshop,annual_cart_wood_kg=f["annual_wood_kg"],annual_cart_metal_kg=f["annual_metal_kg"],annual_workshop_replacement_days=workshop/10,annual_wood_harvest_days=f["annual_wood_kg"]/150,annual_timber_km2_if_new=timber_area,unused_existing_wood_kg_y=annual(wood_unused),unused_existing_metal_kg_y=annual(metal_unused),opening_wood_rotation_years=50,metal_recycling_90pct_virgin_kg_y=f["annual_metal_kg"]*.1,opening_and_renewal_materials_funded=False,road_grading_and_tools_held=True))
# Freshwater: compute actual land-contact transport route from isolated
# mountain lake to main lake. No free hydrological connection or fish.
tile=v.tmap;graph=C.defaultdict(list)
for e in v.edges:
    a,b=e["a"],e["b"]
    if tile[a]["medium"]==tile[b]["medium"]=="land":
        # Walk via actual midpoint of shared interface, never diagonal
        # across intervening medium.
        d=v.path(v.center(tile[a]["box"]),e["mid_a"])+v.path(e["mid_b"],v.center(tile[b]["box"]))
        graph[a].append((b,d,e));graph[b].append((a,d,e))
# actual shore access at lake centre -> shared interface, then land graph.
temp=[b for b in r.basins if "freshwater_temperate" in b["habitat_area_km2"]];temp.sort(key=lambda b:b["habitat_area_km2"]["freshwater_temperate"])
small,large=temp[0],temp[-1]
def shore(b):
    out=[]
    for e in v.edges:
        a,z=e["a"],e["b"]
        if a in b["tiles"] and tile[z]["medium"]=="land":out.append((z,v.path(v.center(tile[z]["box"]),e["mid_b"]),a,e["mid_b"]))
        elif z in b["tiles"] and tile[a]["medium"]=="land":out.append((a,v.path(v.center(tile[a]["box"]),e["mid_a"]),z,e["mid_a"]))
    return out
starts,ends=shore(small),shore(large);target={x[0]:x for x in sorted(ends,key=lambda t:-t[1])};dist={};par={};pq=[]
for node,d,water,pt in starts:
    if d<dist.get(node,math.inf):dist[node]=d;par[node]=(None,water,pt);heapq.heappush(pq,(d,node))
bestpath=None
while pq:
    d,a=heapq.heappop(pq)
    if d!=dist[a]:continue
    if a in target:
        full=d+target[a][1]
        if bestpath is None or full<bestpath[0]:bestpath=(full,a)
    if bestpath and d>=bestpath[0]:break
    for b,z,e in graph[a]:
        if d+z<dist.get(b,math.inf):dist[b]=d+z;par[b]=(a,e["mid_a"],e["mid_b"]);heapq.heappush(pq,(d+z,b))
fish_transfer=[]
if bestpath:
    dk,node=bestpath;nodes=[node]
    while par[nodes[-1]][0] is not None:nodes.append(par[nodes[-1]][0])
    nodes.reverse()
    for q,p in enumerate(L["periods"]):
        take=next(z for z in r.fish_rows if z["period"]==p["id"] and z["basin"]==small["id"])["unassigned_edible_kg"]
        gap=next(z for z in r.fish_rows if z["period"]==p["id"] and z["basin"]==large["id"])["local_gap_kg"]
        # R14 5% delivery loss; consume ONLY existing isolated quota.
        raw=min(take,gap/.95);deliv=.95*raw
        h=r.trip_cost(np.array([raw]),np.array([dk]),"hand")
        fish_transfer.append(dict(period=p["id"],from_basin=small["id"],to_basin=large["id"],land_nodes=nodes,oneway_km=dk,raw_available_kg=take,raw_sent_kg=raw,delivered_kg=deliv,remaining_gap_kg=max(0,gap-deliv),handcart=h,actual_fish_catch_curing_final_distribution_and_workers_held=True))
# Source-compatible freshwater route is a conditional lower path budget:
# no stock debited or person credited, actual fishery/catch/to-shore and
# final recipient handling not yet demonstrated.
# Local pipeline lower bounds and stack flow sensitivity.
water=[]
for w in r.water_routes:
    if w["mean_route_km"] is None:continue
    flow=w["m3_s"];dia=math.sqrt(4*flow/math.pi) if flow else 0.
    # Darcy-Weisbach f=.03, 1m/s and longest route; no arbitrary gravity.
    H=.03*(w["max_route_km"]*1000/max(dia,1e-9))/(2*9.81) if flow>0 else 0.
    # Alternative diameter sized to finite 10m gravity head. Wall
    # thickness 2cm ceramic comparator (not pressure design).
    Lm=w["max_route_km"]*1000
    d10=(8*.03*Lm*flow**2/(math.pi**2*9.81*10))**.2 if flow>0 and Lm>0 else dia
    vol=math.pi*((d10/2+.02)**2-(d10/2)**2)*Lm
    water.append({**w,"pipe_diameter_m_at_1m_s":dia,"friction_head_m":H,"pump_power_W_at_50pct_if_no_head":flow*1000*9.81*H/.5,"pipe_diameter_m_at_10m_head":d10,"pipe_wall_volume_m3_at_2cm":vol,"pipe_material_and_actual_head_held":True})
# R9 explicit city gravity spring site; route from source to cave
# through the actual common positive edge. Annual runoff proxy and
# seasonal storage are separate from a perpetual discharge assertion.
sp=next(t for t in v.tiles if t.get("face")=="R9:city_spring_catchment");ct=next(c for c in v.cave if c["id"]=="city")
ed=v.direct(sp["tile_id"],ct["host_tile"]);assert ed
slen=v.path(v.center(sp["box"]),ed["mid_a"] if ed["a"]==sp["tile_id"] else ed["mid_b"])+v.path(ed["mid_b"] if ed["a"]==sp["tile_id"] else ed["mid_a"],ct["point"])+ct["ramp_length_km"]
flow_rows=next(x["periods"] for x in r.routes if x["source"]=="R9:city_gravity_spring")[:4]
spring=[]
for z in rain[:3]:
    row=next(x for x in z["rows"] if x["tile"]==sp["tile_id"]);raw=np.array(row["quarter_runoff_m3"])*1000
    need=np.array([x["amount"] for x in flow_rows])/.9;delta=raw-need;annual_gap=max(0,-sum(delta))
    # Lossless *lower* storage bound: worst cyclic consecutive net
    # deficit; if annual negative no capacity alone can close.
    storage=max([0]+[-sum(delta[(i+k)%4] for k in range(j)) for i in range(4) for j in range(1,5)])
    spring.append(dict(runoff_fraction=z["runoff_fraction"],source_tile=sp["tile_id"],recipient_tile=ct["host_tile"],oneway_route_km=slen,catchment_km2=sp["area"],raw_l_by_quarter=raw.tolist(),required_raw_l_by_quarter=need.tolist(),annual_raw_gap_l=float(annual_gap),lossless_min_storage_l_if_annual_pass=float(storage) if annual_gap<1e-6 else None,inherited_transfer_l_year=sum(x["amount"] for x in flow_rows),physical_discharge_and_storage_held=True))
# R9 two ordinary occupied voids only. Passive stack pressure limit:
# equal inlet/outlets effective area A/sqrt(2), discharge .6. Zero
# or reversed stack needs alternate ventilation, not assumed infinite.
caves=[]
T=np.array(best["monthly_zonal_temperature_C"])
from climate_envelope_v120w import X
for c in v.cave:
    x=2*c["point"][1]-1;air=np.array([np.interp(x,X,m) for m in T]);elev=btiles[c["host_tile"]]["elevation_m"];air=air-.0065*elev
    underground=float(air.mean());Ae=c["inlet_m2"]/math.sqrt(2);Q=c["airflow_m3_s"]
    diff=Q**2*(underground+273.15)/(2*9.81*c["stack_head_m"]*(.6*Ae)**2)
    flow=.6*Ae*np.sqrt(2*9.81*c["stack_head_m"]*abs(air-underground)/(underground+273.15))
    caves.append(dict(id=c["id"],host_tile=c["host_tile"],point=c["point"],volume_m3=c["volume_m3"],required_m3_s=Q,monthly_air_C=air.tolist(),underground_C=underground,required_temperature_difference_C=diff,monthly_stack_m3_s=flow.tolist(),months_below_required=int(sum(flow<Q)),mechanical_power_W_at_50Pa_50pct=Q*50/.5,airflow_actual_held=True))
refuge=[]
for h in v.territories:
    # Shallow 5m cover, conservative 10% grade; round trip 100m.
    # Source shelter presence only; no calibrated geology or excavation.
    dep=5;ramplen=dep/.1/1000;extra=2*ramplen
    refuge.append(dict(id=h["id"],count=len(h["centres"]),area_m2=h["refuge_floor_m2"],volume_m3=h["refuge_volume_m3"]*len(h["centres"]),night_leg_km=h["max_leg_km"],shallow_access_roundtrip_km=extra,remaining_search_km=20-h["max_leg_km"]-extra,movement_with_access_pass=h["max_leg_km"]+extra<=20,airflow_m3_s_per_refuge=h["refuge_air_m3_s"],required_inlet_and_outlet_m2_each=h["refuge_air_m3_s"]/.5,geology_pressure_and_capacity_held=True))
# Conditional recurring craft/wood collection time from same eligible
# general slack, after all own roads and adjacent commitments. Skilled
# specialization not demonstrated. No wood/iron is credited.
capital_map={c["scope"]:c for c in capital};crew_used=C.Counter()
for c in commutes:crew_used[c["source"],c["period"]]+=c["worker_days"]
capital_service=[]
for s,f in resmap.items():
    c=capital_map[s]
    for q,p in enumerate(L["periods"]):
        z=f["quarters"][q];available=max(0,z["general_road_slack"]-z["road_maintenance_allocated_days"]-crew_used[s,p["id"]])
        required=(c["annual_workshop_replacement_days"]+c["annual_wood_harvest_days"])*p["days"]/365
        used=min(required,available)
        capital_service.append(dict(scope=s,period=p["id"],required_conditional_renewal_worker_days=required,available_days=available,assigned_conditional_days=used,gap_days=required-used,remaining_opening_capital_days=max(0,available-used),materials_and_skill_held=True))
# If necessary, reuse R6/R11/R12 demographic and agricultural LP to
# calculate *self-supporting* additional local crews. Each scope's
# deficit is distinct, no transfer across ring-fenced regions, no
# children attributed labour. Existing candidate not altered.
from compile_integrated_candidate_v120n import augmented
from compile_constructive_feasibility_v120s import housing,work,tech,empty
from compile_agriculture_candidate_v120l import solve,DAYS
def support_lp(scope,need,external=None,margin_days=None,branch="R15"):
    climate_factor=.8 if "mountain" in scope or "cold" in scope else 1
    cfg=tech|dict(id=branch+":"+scope,yields=[z*climate_factor for z in tech["yields"]],forage_yield=tech["forage_yield"]*climate_factor)
    fuel=3 if climate_factor==.8 else 2
    def test(b):
        if b<=0:return None
        local={"demand":external if external is not None else [{} for _ in DAYS],"work":empty}
        c0,_,d,s=augmented(local,b,False)
        if c0["workers"]<=0:return None
        c=housing(c0,c0["adults"]+c0["children"],fuel);w0=work(c)
        # Full responsibility for exported work plus own road maintenance.
        # Initial solve determines area, then bound grid and repeat at
        # enlarged margin; no circular area or free own maintenance.
        own=0.;z=None
        for i in range(5):
            w={k:list(x) for k,x in w0.items()}
            for q in range(4):
                w["general"][q]-=need[q]+own+(margin_days[q] if margin_days else 0)
                w["reap_window"][q]=min(w["reap_window"][q],max(0,w["general"][q]))
            if min(w["general"])<0:return None
            z=solve(d,w,cfg,{},1e3,force_work=1)
            if not z["success"]:return None
            ar=z["land"]["total"]+c["wood_km2"]+c["housing_km2"]
            # hypothetical 3.5km cross grid on new parcels; 10 d/km/y,
            # 0.25% additional track land, 10% length margin.
            next_own=ar*1.0025*(2/3.5)*10/4*1.1
            if next_own<=own+1e-5:
                return dict(cohort=c,config=cfg,annual_export_service_days=sum(need),season_export_days=need,own_road_days_per_quarter=own,own_road_required_days_per_quarter=next_own,work=w,demand=d,support_demand=s,result=z,exclusive_area_km2=ar*1.0025,own_road_area_km2=ar*.0025,opening_materials_own_carts_and_placement_held=True)
            own=max(own,next_own*1.05)
        return None
    lo,hi=0,16
    while hi<=65536 and test(hi) is None:lo,hi=hi,hi*2
    if hi>65536:return dict(scope=scope,status="bounded_search_failed",season_export_days=need)
    while hi-lo>1:
        mid=(hi+lo)//2
        if test(mid) is None:lo=mid
        else:hi=mid
    # Reversible 15% cohort margin as in R11; no optimization of world.
    z=test(math.ceil(hi*1.15));assert z
    return dict(scope=scope,conditional_ids={k:"R15:crew:"+scope+":"+k for k in ("adult","juvenile","herd","arable","pasture","water","housing","timber","roads")},status="conditional_local_LP_not_spatially_funded",births=math.ceil(hi*1.15),**z)
support=[]
for s,f in resmap.items():
    if f["plane"] or s=="R4:owner":continue
    # Select first year; verify exact repetitiveness of all eight-period
    # inputs before using the same LP cycle, no cross-year labour carry.
    op=[next(x["operating_gap_days"] for x in residual if x["scope"]==s and x["period"]==L["periods"][q]["id"]) for q in range(8)]
    rd=[next(x["road_remaining_year_days"] for x in residual if x["scope"]==s and x["period"]==L["periods"][q]["id"]) for q in (3,7)]
    cp=[next(x["gap_days"] for x in capital_service if x["scope"]==s and x["period"]==L["periods"][q]["id"]) for q in range(8)]
    # Take worst of two years; nonnegative obligations distinct.
    need=[max(op[q],op[q+4])+max(rd)/4+max(cp[q],cp[q+4]) for q in range(4)]
    if sum(need)>1e-4:support.append(support_lp(s,need))
# Anchor temperatures at exact projected point with selected tile elevation.
# This is a categorical analogue check, not a second source-clause engine.
from climate_envelope_v120w import bounds
anchor_thermal=[]
for a in v.anchors:
    if a["point"] is None or a["tile"] is None:continue
    latx=2*a["point"][1]-1;t=v.tmap[a["tile"]];height=btiles[a["tile"]]["elevation_m"]
    qtemp=np.array([np.interp(latx,X,m)-.0065*height for m in T])
    kind={"arctic":"polar","subarctic":"cold","temperate":"temperate","subtropical":"warm","tropical":"tropical"}.get(a["historical_climate"])
    if kind is None:continue
    marine=t["medium"]!="land"
    if R17 and marine and kind in ("cold","polar"):
        from climate_envelope_v120w import reservoir_temperature
        qtemp=reservoir_temperature(qtemp[:,None],kind,t["medium"])[:,0]
    ok=bool(bounds(qtemp[:,None],kind,False,marine)[0])
    if a["id"]=="sahuagin_capital":
        # source explicitly warm temperate saltwater, not just original
        # subtropical template. Marine skin temperature still unverified.
        ok=bool(qtemp.min()>=10 and qtemp.max()<=28 and qtemp.max()>=18)
    anchor_thermal.append(dict(id=a["id"],tile=a["tile"],historical_climate=a["historical_climate"],monthly_analogue_C=qtemp.tolist(),thermal_analogue_pass=ok,actual_layer_temperature_held=True))
# Construction staging: annual role-days *after* recurring replacement
# service, no free pre-opening history. 10-year and 25-year wood-area
# comparators include annual replacement and opening stock; new woodland
# must be independent of all previous fuel lots.
for c in capital:
    qs=[x for x in capital_service if x["scope"]==c["scope"]]
    spare=annual(x["remaining_opening_capital_days"] for x in qs);work_need=c["opening_road_depot_work_days"]+c["opening_cart_workshop_days"]
    c.update(annual_existing_general_opening_spare_days=spare,minimum_staging_years_with_existing_spare=work_need/spare if spare>0 else None,
       timber_km2_10yr_staging=(c["opening_cart_wood_kg"]/10+c["annual_cart_wood_kg"])/50000,
       timber_km2_25yr_staging=(c["opening_cart_wood_kg"]/25+c["annual_cart_wood_kg"])/50000,
       actual_preopening_population_and_materials_held=True)
# Compact summary, source hashes and explicit holds.
climate_summary=[{k:z[k] for k in ("parameters","mismatch_km2","mismatch_by_label_km2","crop_calendar_gap_km2","source_driver_gaps_km2","annual_mean_temperature_C","global_radiative_residual_W_m2","peak_meridional_integrated_flux_W_m2")} for z in climates]
def sumcapital(key,plane):return sum(c[key] for c in capital if c["plane"]==plane)
def gap_total(plane,key):return annual(y[key] for f in results if f["plane"]==plane for y in f["years"])
def remaining(plane,key):return annual(x[key] for x in residual if resmap[x["scope"]]["plane"]==plane and x[key] is not None)
suc=[x for x in support if x["status"].startswith("conditional")]
summary=dict(version="V120w",parent="V120v",active="V120h",geometry="research/reconciliation/v120w_spatial_infrastructure_geometry.json.gz",reference_surface_km2=v.total,radius_km=v.rad,larger_R14_comparator_unchanged=v.read("v120v_geographic_freight_candidate.json")["conditional_climate_surface_km2"],planar_area_km2=G["planar_area_km2"],climate_scenarios=climate_summary,best_thermal_branch=best["parameters"]["id"],best_thermal_mismatch_km2=best["mismatch_km2"],best_crop_calendar_gap_km2=best["crop_calendar_gap_km2"],climate_physically_verified=False,moisture=[{k:z[k] for k in z if k not in ("rows","catchment_comparison")} for z in rain],source_driver_areas=source_drivers,source_climate_index_count=len(source_rows),anchor_thermal_analogue_failed=[a["id"] for a in anchor_thermal if not a["thermal_analogue_pass"]],original_claim_count=len(v.claims),anchors=len(v.anchors),anchor_secondary_failures=v.summary["anchor_secondary_failures"],herd_movement_pass=v.summary["herd_movement_pass"],prides=len(v.prides),marine_connected=[len(v.ocean_comp),len(v.ocean_ids)],marine_density_pass=all(all(c["volume_screen"] for c in a["density_screens"]) for a in v.marine_check),prime_operating_gap_before_commute=gap_total(False,"operating_gap_days"),prime_road_gap_before_commute=gap_total(False,"road_unfunded_days"),commute_service_days_y=annual(x["service_days"] for x in commutes),commute_worker_days_y=annual(x["worker_days"] for x in commutes),prime_operating_gap_after_commute=remaining(False,"operating_gap_days"),prime_road_gap_after_commute=remaining(False,"road_remaining_year_days"),limbo_operating_gap=remaining(True,"operating_gap_days"),limbo_road_gap=remaining(True,"road_remaining_year_days"),capital_by_plane={str(p):{k:sumcapital(k,p) for k in ("opening_cart_wood_kg","opening_cart_metal_kg","opening_road_depot_work_days","opening_cart_workshop_days","annual_cart_wood_kg","annual_cart_metal_kg","annual_timber_km2_if_new","annual_wood_harvest_days","annual_workshop_replacement_days","metal_recycling_90pct_virgin_kg_y","annual_existing_general_opening_spare_days","timber_km2_10yr_staging","timber_km2_25yr_staging")} for p in (False,True)},recurring_capital_service_gap_prime=annual(x["gap_days"] for x in capital_service if not resmap[x["scope"]]["plane"]),recurring_capital_service_gap_limbo=annual(x["gap_days"] for x in capital_service if resmap[x["scope"]]["plane"]),support_options=[{k:x[k] for k in ("scope","status","season_export_days") if k in x}|({"births":x["births"],"adults":x["cohort"]["adults"],"children":x["cohort"]["children"],"herd":x["result"]["herd"],"area_km2":x["exclusive_area_km2"],"annual_export_service_days":x["annual_export_service_days"]} if x in suc else {}) for x in support],support_conditional_area_km2=sum(x["exclusive_area_km2"] for x in suc),support_conditional_population=sum(x["cohort"]["adults"]+x["cohort"]["children"] for x in suc),support_area_not_placed=True,fish_basin_access_gap_kg_year=r.summary["freshwater_basin_gap_kg_year"] if hasattr(r,"summary") else annual(x["local_gap_kg"] for x in r.fish_rows),fish_transfer_route_km=bestpath[0] if bestpath else None,fish_transfer_conditional_remaining_kg_y=annual(x["remaining_gap_kg"] for x in fish_transfer) if fish_transfer else None,fish_transfer_no_credit=True,fish_transfer_handcart_days_y=annual(x["handcart"]["operating_days"] for x in fish_transfer),city_spring=spring,passive_caves_months_failed={x["id"]:x["months_below_required"] for x in caves},shallow_refuge_movement_pass=sum(x["movement_with_access_pass"] for x in refuge),refuge_volume_m3=sum(x["volume_m3"] for x in refuge),ordinary_annual_deficits_t=v.summary["ordinary_annual_deficits_t"],physical_accommodation="UNVERIFIED",global_resource_feasibility="FAIL unchanged",active_changed=False,minimum_proven=False)
G.pop("freight_reconciliation",None)
G.update(version="V120w",parent="V120v",source_hashes={**G["source_hashes"],"v120v_geographic_freight_candidate.json":v.sha(R/"v120v_geographic_freight_candidate.json"),"v120v_geographic_freight_geometry.json.gz":v.sha(R/"v120v_geographic_freight_geometry.json.gz")},climate_source_index=source_rows,climate_parameter_results=climate_summary,best_climate_detail=best,climate_moisture=rain,anchor_thermal_analogue=anchor_thermal,spatial_transport=results,commuter_certificates=commutes,post_commute_residual=residual,capital_budgets=capital,capital_service=capital_service,support_options=support,fish_spatial_transfer=fish_transfer,local_water_conduit_bounds=water,city_spring=spring,cave_ventilation_bounds=caves,herd_refuge_access=refuge)
detail_keys=("climate_source_index","climate_parameter_results","best_climate_detail","climate_moisture","anchor_thermal_analogue","commuter_certificates","post_commute_residual","capital_budgets","capital_service","support_options","fish_spatial_transfer","local_water_conduit_bounds","city_spring","cave_ventilation_bounds","herd_refuge_access")
detail_payload=gzip.compress(json.dumps({k:G.pop(k) for k in detail_keys},sort_keys=True,separators=(",",":"),allow_nan=False).encode(),mtime=0)
summary["detail"]="research/reconciliation/v120w_spatial_infrastructure_detail.json.gz";summary["detail_sha256"]=hashlib.sha256(detail_payload).hexdigest()
G["detail"]=summary["detail"];G["detail_sha256"]=summary["detail_sha256"]
payload=gzip.compress(json.dumps(G,sort_keys=True,separators=(",",":"),allow_nan=False).encode(),mtime=0);summary["geometry_sha256"]=hashlib.sha256(payload).hexdigest()
svg=v.svg().replace("V120u — conditional equal-area spatial arrangement (not a feasible world certificate)","V120w — retained small-sphere placement; climate and capacity held")
for p,content in ([] if R16 else [(R/"v120w_spatial_infrastructure_geometry.json.gz",payload),(R/"v120w_spatial_infrastructure_detail.json.gz",detail_payload),(R/"v120w_spatial_infrastructure_candidate.json",(json.dumps(summary,sort_keys=True,indent=2,allow_nan=False)+"\n").encode()),(R/"v120w_spatial_infrastructure_candidate.svg",svg.encode())]):
    if "--write" in sys.argv:p.write_bytes(content)
    else:assert p.read_bytes()==content,p
if not R16:print(json.dumps({k:summary[k] for k in ("version","best_thermal_branch","best_thermal_mismatch_km2","best_crop_calendar_gap_km2","prime_operating_gap_after_commute","prime_road_gap_after_commute","commute_service_days_y","support_conditional_population","support_conditional_area_km2","support_options","fish_transfer_conditional_remaining_kg_y","fish_transfer_handcart_days_y","capital_by_plane","geometry_sha256")},indent=2))
