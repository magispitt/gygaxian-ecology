"""R14: opt-in reuse of R13 geometry, bounded freight and basin certificates.
No changes to V120t resource ledger, V119w or active world. All physical
capacity tests are conditional; unfunded capital and climate physics held.
"""
import sys, math, json, gzip, hashlib, collections as C
from pathlib import Path
import numpy as np
R15="--r15-layout" in sys.argv or "--r16-layout" in sys.argv
if not R15:sys.argv.append("--r14-layout")
import compile_spatial_candidate_v120u as v
R=v.R; L=v.L; A=v.A; P=v.P
def close(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-6),(a,b)
def key(t):return (t[0][0],t[0][1])
# Each fixed destination gets the actual source contact, followed by the
# already constructed land path. No invented route over an unallocated
# ocean, through a planar portal, or across a corner.
def contact(f,pid):
    h=v.fixed_hubs[pid];t=h["tile"];r=v.route_cache.get((f["id"],pid))
    if not r:return None
    if f["plane"]:return h["point"],0.
    if t==f["tile_id"]:return h["point"],1. if h.get("underground") else 0.
    e=v.direct(f["tile_id"],t)
    if e:
        pt=h["point"];u=max(e["lo"],min(e["hi"],pt[1] if e["axis"]=="meridian" else pt[0]))
        a=e["fixed"] if e["a"]==f["tile_id"] else e["other_fixed"];b=e["other_fixed"] if e["a"]==f["tile_id"] else e["fixed"]
        aa=[a,u] if e["axis"]=="meridian" else [u,a];bb=[b,u] if e["axis"]=="meridian" else [u,b]
        return aa,v.path(bb,pt)+(1 if h.get("underground") else 0)
    return v.center(f["box"]),r[3]
# Physical crop lanes nearest central Limbo capital, ring around exact
# housing parcel. Every claim occupies a distinct cell subinterval.
# This changes only spatial distribution, not yield, workforce or stock.
capital=v.farmmap["R11:capital"];city=v.fixed_sites["R11:capital"]["point"]
cap_cells=sorted(v.cell_iter(capital),key=lambda p:(v.path(p[0],city,True),*key(p)))
road_fraction=capital["road_area"]/capital["area"]
cap_lanes={};segments=[];cell_allocation=[];j=0;used=0.
water=next(c for c in capital["children"] if c["purpose"]=="water")
pasture=next(c for c in capital["children"] if c["purpose"]=="pasture")
city_water=[]
for p in L["periods"]:
    ds={d["id"]:d for d in p["demands"]}
    delivered=sum(x["amount"] for x in p["allocations"] if A[x["account_id"]]["scope"]=="R11:capital" and A[x["account_id"]]["resource_id"]=="RES:potable_water" and ds[x["demand_id"]]["population_id"]=="V119u/overlay/V114/githzerai_nested/capital")
    gross=sum(x["production"] for x in p["stocks"] if A[x["id"]]["scope"]=="R11:capital" and A[x["id"]]["resource_id"]=="RES:V120l_raw_water")
    city_water.append(dict(period=p["id"],litre=delivered,raw_litre=delivered/.9,gross_raw_litre=gross))
city_water_share=max(q["raw_litre"]/q["gross_raw_litre"] for q in city_water)
city_water_area=water["area"]*city_water_share
# Put city catchment adjacent to city FIRST. Place remaining catchment
# proportional to pasture cell subareas (not in a distant water strip).
# No new recharge or pipe/head credit.
def allocate(lanes):
    global j,used
    area=sum(a for _,_,a in lanes);rem=area
    temp={name:[] for name,_,_ in lanes}
    while rem>1e-6 and j<len(cap_cells):
        pt,ar=cap_cells[j];cap=ar*(1-road_fraction);n=min(rem,cap-used)
        if n>0:
            off=used
            for name,c,a in lanes:
                z=n*a/area
                if z>0:temp[name].append((j,z));cell_allocation.append([j,name,off,z]);off+=z
            rem-=n;used+=n
        if cap-used<1e-9:j+=1;used=0.
    for name,c,a in lanes:
        rows=temp[name];close(sum(n for _,n in rows),a);cap_lanes[name]=rows
        segments.append(dict(claim=c["claim"],purpose=name,area_km2=a,mean_distance_km=sum(v.path(cap_cells[i][0],city,True)*n for i,n in rows)/a,max_distance_km=max(v.path(cap_cells[i][0],city,True) for i,n in rows)))
allocate([("water:city",water,city_water_area)])
for c in sorted(capital["children"],key=lambda c:(c["purpose"],c["claim"])):
    if c["purpose"].startswith("crop:"):allocate([(c["purpose"],c,c["area"])])
allocate([("pasture",pasture,pasture["area"]),("water:pasture",water,water["area"]-city_water_area)])
for c in capital["children"]:
    if c["purpose"] not in ("water","pasture") and not c["purpose"].startswith("crop:"):allocate([(c["purpose"],c,c["area"])])
assert j==len(cap_cells) or j==len(cap_cells)-1 and abs(cap_cells[j][1]*(1-road_fraction)-used)<1e-6,(j,len(cap_cells),used)
for q in city_water:
    q["reserved_raw_litre"]=q["gross_raw_litre"]*city_water_share
    q["mean_litre_s"]=q["litre"]/(next(p["days"] for p in L["periods"] if p["id"]==q["period"])*86400)
    q["minimum_flow_cross_section_m2_at_1m_s"]=q["mean_litre_s"]/1000
    q["raw_catchment_pass"]=q["reserved_raw_litre"]>=q["raw_litre"]-1e-5
    q["actual_conduit_pressure_and_recharge_held"]=True
# Physical load extraction, including exact energy conversion mass,
# same rules as R13. No kg awarded to the underlying energy twice.
def loads(q,f):
    p=L["periods"][q];ds={d["id"]:d for d in p["demands"]};energy=C.Counter();wet=C.Counter()
    for c in p["conversions"]:
        a,b=A[c["from"]],A[c["to"]]
        if a["scope"]==f["id"] and b["resource_id"]=="RES:V120l_human_animal_energy":
            energy[b["id"]]+=c["output"];wet[b["id"]]+=c["input"]
    local=0.;fixed=C.Counter()
    for a0 in p["allocations"]:
        a=A[a0["account_id"]];d=ds[a0["demand_id"]];r=d["resource_id"]
        if a["scope"]!=f["id"]:continue
        if r.startswith("RES:V120l_crop:"):kg=a0["amount"];lane="crop:"+r.split(":")[-1]
        elif r=="RES:managed_animal_edible":kg=a0["amount"];lane="pasture"
        elif r=="RES:V120l_human_animal_energy" and energy[a["id"]]>0:kg=a0["amount"]*wet[a["id"]]/energy[a["id"]];lane="pasture"
        elif r=="RES:forage_dry" and d["population_id"] in P and P[d["population_id"]].get("census_interval") and d["scope"]==f["id"]:kg=a0["amount"];lane="pasture"
        else:continue
        if d["population_id"] in v.fixed_hubs:fixed[d["population_id"],lane]+=kg
        else:local+=kg
    return local,fixed
# Full return trips for each positive production cell. For a long trip,
# round up to complete working days including layovers; shorter trips use
# only complete daily trips. Aggregate physical quantities can be partial
# last vehicle load. No backhaul credit. Final supply assumed at hub; grade,
# rest lodging, drainage, weather and final settlement distribution held.
MODES={"hand":dict(payload=180,speed=2.5,animals=0,wood=30,metal=3,life=10,maint=2),
       "draft":dict(payload=600,speed=3.,animals=2,wood=100,metal=10,life=10,maint=4)}
# Full-day route capacity upper bound for this constructed packing; actual
# minimum may be lower by clustering small loads into shared depots.
def trip_cost(kg,dist,mode):
    p=MODES[mode];kg=np.asarray(kg);dist=np.asarray(dist);hours=1+2*dist/p["speed"]
    trips=np.ceil(np.maximum(0,kg)/p["payload"]-1e-12).clip(min=0)
    trip_days=np.where(hours<=8,1/np.maximum(1,np.floor(8/hours)),np.ceil(hours/8))
    return dict(trips=int(trips.sum()),operating_days=round(float((trips*trip_days).sum()),9),
                continuous_days=float((kg/p["payload"]*hours/8).sum()),max_trip_days=int(max(1,np.ceil(hours[kg>0].max()/8))) if np.any(kg>0) else 0,payload_kg=float(kg.sum()))
route_dists={}
def route_distribution(f,pid,lane,inner):
    k=(f["id"],pid,lane,inner)
    if k in route_dists:return route_dists[k]
    target=contact(f,pid)
    if target is None:return None
    point,extra=target;connector=2*f["max_collection_km"] # explicit track junction allowance
    if f["id"]=="R11:capital" and inner:
        rows=cap_lanes[lane];areas=np.array([a for _,a in rows]);dist=np.array([v.path(cap_cells[i][0],point,True)+extra+connector for i,_ in rows])
    else:
        cells=list(v.cell_iter(f));areas=np.array([a for _,a in cells]);dist=np.array([v.path(pt,point,f["plane"])+extra+connector for pt,_ in cells])
    route_dists[k]=(areas/areas.sum(),dist)
    return route_dists[k]
# Bounded 4x4 collection-depot alternative for the mountain catchments:
# choose an actual existing grid-centre as transfer depot. Each load
# charged both pickup and onward round trip; no free collection. Depots
# are not an additional area/stock credit; their capital and site costs
# are explicitly held. Variable longitude row counts retain exact areas.
depot_cache={}
def depot_distribution(f,pid):
    k=(f["id"],pid)
    if k in depot_cache:return depot_cache[k]
    target=contact(f,pid)
    if target is None:return None
    pt0,extra=target
    x,y,X,Y=f["box"];groups=C.defaultdict(list)
    for row_i,r in enumerate(f["rows"]):
        cy=(r["y0"]+r["y1"])/2
        for j in range(r["nx"]):
            pt=[x+(X-x)*(j+.5)/r["nx"],cy]
            groups[row_i//4,j//4].append((pt,r["cell_area"]))
    first_w=[];first_d=[];second_w=[];second_d=[]
    for _,members in sorted(groups.items()):
        ar=sum(a for _,a in members);center=[sum(pt[i]*a for pt,a in members)/ar for i in (0,1)]
        depot=min(members,key=lambda t:(v.path(t[0],center),*t[0]))[0]
        for pt,a in members:
            first_w.append(a/f["area"]);first_d.append(v.path(pt,depot)+2*f["max_collection_km"])
        second_w.append(ar/f["area"]);second_d.append(v.path(depot,pt0)+extra+2*f["max_collection_km"])
    out=tuple(np.asarray(x) for x in (first_w,first_d,second_w,second_d))
    close(out[0].sum(),1);close(out[2].sum(),1);depot_cache[k]=out
    return out
# Accessibly expiring stock (not inaccessible forage, storage loss, or
# R12's already debited use). Exact source account restrictions.
elig=C.defaultdict(set)
for p in L["periods"]:
    ds={d["id"]:d for d in p["demands"]}
    for x in p["allocations"]:
        a=A[x["account_id"]];d=ds[x["demand_id"]]
        if a["resource_id"]=="RES:ag_worker_day":
            if d["id"].endswith(":task:freight") or "local_food_haul" in d["id"]:elig[a["id"]].add("freight")
            if d["id"].endswith(":task:crop") or "housing_maintenance" in d["id"]:elig[a["id"]].add("general")
# R12 actual transfer source -> actual group centres on reserved habitat;
# allocate nearest producer-cell capacity sequentially with conservation.
# Raw = already booked R12 use + remaining genuinely accessible expiry.
def losses(q,scope,resource,reason):
    return sum(x["amount"] for s in L["periods"][q]["stocks"] if A[s["id"]]["scope"]==scope and A[s["id"]]["resource_id"]==resource for x in s["losses"] if x["reason"]==reason)
forage=[]
for owner in ["R11:wetland_settlements","R11:cold_settlements"]:
    f=v.farmmap[owner];cells=list(v.cell_iter(f));area=np.array([a for _,a in cells]);pts=[p for p,_ in cells]
    for q,p in enumerate(L["periods"]):
        ds={d["id"]:d for d in p["demands"]}
        trs=[t for t in v.plan["transfers"] if t["scope"]==owner and t["period"]==p["id"]]
        raw=sum(t["raw_kg"] for t in trs);exp=losses(q,owner,"RES:forage_dry","unused forage expires")
        cap=(raw+exp)*area/area.sum();group=C.defaultdict(lambda:[0.,0.,0.])
        for t in trs:
            d=ds[t["demand_id"]];a=group[d["population_id"]];a[0]+=t["raw_kg"];a[1]+=t["delivered_kg"];a[2]+=t["work_days"]
        sub=[];sum_pick=0.
        for pid,(want,delivered,booked) in sorted(group.items()):
            tar=v.place[pid];e=v.direct(f["tile_id"],tar["tile"]) if tar["tile"] else None
            if not e or tar["point"] is None:
                sub.append(dict(population_id=pid,raw_kg=want,delivered_kg=delivered,booked_days=booked,blocked=True));continue
            # actual receiving point lies on common border, no arbitrary
            # extra recipient leg to an unrelated farm centre.
            dist=np.array([v.path(pt,tar["point"])+2*f["max_collection_km"] for pt in pts]);order=np.argsort(dist,kind="stable")
            chosen=np.zeros(len(cap));remaining=want
            for i in order:
                take=min(remaining,cap[i]);cap[i]-=take;chosen[i]=take;remaining-=take
                if remaining<=1e-6:break
            close(remaining,0);sum_pick+=chosen.sum()
            hand=trip_cost(chosen,dist,"hand");draft=trip_cost(chosen,dist,"draft")
            sub.append(dict(population_id=pid,target_tile=tar["tile"],target_point=tar["point"],raw_kg=want,delivered_kg=delivered,booked_days=booked,cut_days=want/900,source_cell_count=int((chosen>0).sum()),weighted_km=float((chosen*dist).sum()/want) if want else 0.,max_km=float(dist[chosen>0].max()) if want else 0.,hand=hand,draft=draft,blocked=False))
        assert sum_pick<=raw+1e-5 and cap.min()>=-1e-6
        forage.append(dict(scope=owner,period=p["id"],actual_raw_kg=raw,remaining_expiry_kg=exp,raw_picked_kg=sum_pick,unpicked_kg=max(0,raw-sum_pick),eligible_source_kg=raw+exp,groups=sub,booked_days=sum(t["work_days"] for t in trs),endpoint_capacity_held=True))
foragemap={(x["scope"],x["period"]):x for x in forage}
# Scope budget and route alternatives. Source workforce already pays
# gross role-day calories, not newly manufactured operators. Restrict
# released labour to the account's demonstrated general/freight role.
# Additional field traction reservation uses ALL crop-rotation land for
# both actual sow seasons, intentionally conservative against overlap.
def budget(f,q):
    p=L["periods"][q];s=f["id"];ds={d["id"]:d for d in p["demands"]}
    book=0.;generalbook=0.;avail=0.;genavail=0.;allunused=0.
    worker_accounts=[]
    for x in p["allocations"]:
        a=A[x["account_id"]];d=ds[x["demand_id"]]
        if a["scope"]==s and a["resource_id"]=="RES:ag_worker_day" and d["id"].endswith(":task:freight"):
            book+=x["amount"]
            if "general" in elig[a["id"]]:generalbook+=x["amount"]
    for stock in p["stocks"]:
        a=A[stock["id"]]
        if a["scope"]!=s or a["resource_id"]!="RES:ag_worker_day":continue
        unused=sum(x["amount"] for x in stock["losses"] if x["reason"]=="unused seasonal worker-days")
        allunused+=unused
        if elig[a["id"]]:
            avail+=unused
            if "general" in elig[a["id"]]:genavail+=unused
        worker_accounts.append(dict(account=a["id"],unused_days=unused,eligible=sorted(elig[a["id"]])))
    stock=next((x for x in p["stocks"] if A[x["id"]]["scope"]==s and A[x["id"]]["resource_id"]=="RES:live:cattle_analogue"),None)
    # support live stock quantity is head-equivalent, use conservative
    # smaller of opening and closing, floor trained pairs, no mandatory stock
    n=min(stock["opening"],stock["closing"]) if stock else 0.
    n=max(0,n);pairs=math.floor(n*.35/2)
    cropha=sum(c["area"] for c in f["children"] if c["purpose"].startswith("crop:"))*100
    reserved=cropha*2.5/.3 if q%4 in (1,3) else 0.
    teamcap=max(0,pairs*45-reserved)
    feed=losses(q,s,"RES:forage_dry","unused forage expires")
    raw_water=losses(q,s,"RES:V120l_raw_water","unused runoff")
    return dict(scope=s,period=p["id"],days=p["days"],booked_days=book,general_booked_days=generalbook,eligible_unused_days=avail,general_unused_days=genavail,all_unused_days=allunused,worker_accounts=worker_accounts,support_head_equiv_min=n,trained_pair_cap=pairs,field_team_days_reserved=reserved,remaining_team_days=teamcap,eligible_expiry_forage_kg=feed,unused_runoff_l=raw_water)
def scenario(f,q,inner,draft_enabled,depots=False):
    p=L["periods"][q];b=budget(f,q);local,load=loads(q,f);old=v.screens[f["id"]]["quarters"][q]
    # Baseline local nonfixed demand uses the same conditional local
    # depot model; this is not a physical final-settlement certificate.
    close(local+sum(load.values()),old["food_payload_kg"])
    local_days=local/.95/v.screens[f["id"]]["local_capacity_kg_day"]
    routes=[]
    if f["id"]!="R11:capital" or not inner:
        combined=C.Counter()
        for (pid,lane),kg in load.items():combined[pid,"mixed"]+=kg
        load=combined
    for (pid,lane),kg in sorted(load.items()):
        if kg<=1e-7:continue
        coeff=route_distribution(f,pid,lane,inner)
        if coeff is None:
            routes.append(dict(population_id=pid,lane=lane,delivered_kg=kg,blocked=True));continue
        weights,dist=coeff;raw=kg/.95
        pickup=None;depot_count=0
        if depots:
            fw,fd,weights,dist=depot_distribution(f,pid);pickup=trip_cost(fw*raw,fd,"hand");depot_count=len(weights)
        routes.append(dict(population_id=pid,lane=lane,delivered_kg=kg,raw_kg=raw,mean_km=float((weights*dist).sum()),max_km=float(dist.max()),hand=trip_cost(weights*raw,dist,"hand"),draft=trip_cost(weights*raw,dist,"draft"),pickup=pickup,depot_count=depot_count,blocked=False))
    fs=foragemap.get((f["id"],p["id"]),{"groups":[],"booked_days":0,"unpicked_kg":0})
    for rr in fs["groups"]:
        routes.append({**rr,"lane":"R12:recovered_forage"})
    # Bounded draft alternative: conditional extra 2.64 kg/team-day
    # (V120l traction), 20 L/team-day drinking supplement with 10% loss;
    # exact eligible unused raw water, 4,000 L/day capture labour and
    # 700 kg/day collection. No winter or stored feed invented.
    feed_per=2.64;raw_water_per=20/.9
    extra_per=feed_per/700+raw_water_per/4000
    teamcap=min(b["remaining_team_days"],b["eligible_expiry_forage_kg"]/feed_per,b["unused_runoff_l"]/raw_water_per)
    teamuse=0.;handuse=local_days;draftuse=0.;cut=0.;blocked_kg=0.
    for r in sorted(routes,key=lambda r:(-(r["hand"]["operating_days"]-r["draft"]["operating_days"]*(1+extra_per))/max(1,r["draft"]["operating_days"]) if not r["blocked"] else 0,r["population_id"],r["lane"])):
        if r["blocked"]:
            blocked_kg+=r.get("delivered_kg",0);r["selected_mode"]="blocked";continue
        h,d=r["hand"],r["draft"];cut+=r.get("cut_days",0)
        if r.get("pickup"):handuse+=r["pickup"]["operating_days"]
        use=draft_enabled and d["max_trip_days"]<=min(45,b["days"]) and d["operating_days"]*(1+extra_per)<h["operating_days"] and teamuse+d["operating_days"]<=teamcap+1e-8
        if use:r["selected_mode"]="draft";teamuse+=d["operating_days"];draftuse+=d["operating_days"]
        else:r["selected_mode"]="hand";handuse+=h["operating_days"]
        if r[r["selected_mode"]]["max_trip_days"]>b["days"]:blocked_kg+=r["delivered_kg"]
    # Peak fleets by seasonal utilization, held as lower fleet bound
    # (nonuniform dates cannot be assumed). Fixed route days contain
    # return and rounded whole trips. Local cart rate proxy separate.
    hc=math.ceil(handuse/b["days"]);dc=math.ceil(draftuse/45)
    upkeep=hc*MODES["hand"]["maint"]/4+dc*MODES["draft"]["maint"]/4+max((r.get("depot_count",0) for r in routes),default=0)*2/4
    operating=handuse+draftuse+cut+teamuse*extra_per+upkeep
    credits=b["booked_days"]+fs["booked_days"];available=credits+b["eligible_unused_days"]
    gap=max(0,operating-available)
    # General maintenance can use only remaining eligible general
    # unused/released book days, not another scope's people.
    gen_pool=b["general_unused_days"]+b["general_booked_days"]+fs["booked_days"]
    non_general=available-gen_pool
    road_slack=max(0,gen_pool-max(0,operating-max(0,non_general)))
    return dict(**b,inner_crop_layout=inner,draft_enabled=draft_enabled,collection_depots=depots,local_payload_kg=local,local_days=local_days,routes=routes,forage_booked_days=fs["booked_days"],hand_days=handuse,draft_days=draftuse,cut_days=cut,extra_draft_feed_kg=teamuse*feed_per,extra_draft_raw_water_l=teamuse*raw_water_per,extra_draft_collection_days=teamuse*extra_per,team_day_limit=teamcap,cart_maintenance_days=upkeep,handcarts=hc,draft_carts=dc,operating_days=operating,available_operating_days=available,operating_gap_days=gap,general_road_slack=road_slack,blocked_payload_kg=blocked_kg)
# Compare only bounded alternatives. Select conditional branch by total
# operating gap then work. No promise that selected fleet is funded.
freight=[]
for f in v.farms:
    rows=[]
    for q in range(8):
        candidates=[scenario(f,q,False,False),scenario(f,q,False,True)]
        if f["id"]=="R11:capital":candidates.extend([scenario(f,q,True,False),scenario(f,q,True,True)])
        if f["id"] in ("R6:mountain_settlements","R11:mountain_settlements"):
            candidates.extend([scenario(f,q,False,False,True),scenario(f,q,False,True,True)])
        # Capital inner spatial lane is the candidate across all seasons,
        # not alternate geometry per quarter. Preserve nonchosen branch.
        allowed=[r for r in candidates if r["inner_crop_layout"]==(f["id"]=="R11:capital")]
        selected=min(allowed,key=lambda r:(r["operating_gap_days"],r["blocked_payload_kg"],r["operating_days"],r["draft_days"]))
        comparisons=[{k:r[k] for k in ("inner_crop_layout","draft_enabled","collection_depots","operating_days","operating_gap_days","draft_days","blocked_payload_kg")} for r in candidates]
        rows.append({**selected,"comparisons":comparisons})
    # Fleet and depot infrastructure persists across seasons: charge
    # maintenance on the peak fleet/depot set even in idle quarters.
    peak_hand=max(q["handcarts"] for q in rows);peak_draft=max(q["draft_carts"] for q in rows)
    peak_depots=max((r.get("depot_count",0) for q in rows for r in q["routes"]),default=0)
    for q in rows:
        maintenance=peak_hand*MODES["hand"]["maint"]/4+peak_draft*MODES["draft"]["maint"]/4+peak_depots*2/4
        q["operating_days"]+=maintenance-q["cart_maintenance_days"];q["cart_maintenance_days"]=maintenance
        q["operating_gap_days"]=max(0,q["operating_days"]-q["available_operating_days"])
        gen_pool=q["general_unused_days"]+q["general_booked_days"]+q["forage_booked_days"]
        q["general_road_slack"]=max(0,gen_pool-max(0,q["operating_days"]-max(0,q["available_operating_days"]-gen_pool)))
    annual_road=f["track_length_upper_km"]*10
    years=[]
    for year in (0,1):
        left=annual_road
        for q in rows[4*year:4*year+4]:
            n=min(left,q["general_road_slack"]);q["road_maintenance_allocated_days"]=n;left-=n
        years.append(dict(year=year,road_required_days=annual_road,road_unfunded_days=left,operating_gap_days=sum(q["operating_gap_days"] for q in rows[4*year:4*year+4]),blocked_payload_kg=sum(q["blocked_payload_kg"] for q in rows[4*year:4*year+4])))
    hc=max(q["handcarts"] for q in rows);dc=max(q["draft_carts"] for q in rows)
    wood=hc*MODES["hand"]["wood"]+dc*MODES["draft"]["wood"];metal=hc*MODES["hand"]["metal"]+dc*MODES["draft"]["metal"]
    depots=max((r.get("depot_count",0) for q in rows for r in q["routes"]),default=0)
    freight.append(dict(owner=f["id"],plane=f["plane"],quarters=rows,peak_collection_depots=depots,unfunded_depot_footprint_km2=depots*5/1e6,unfunded_depot_opening_build_days=depots*10,annual_depot_maintenance_days=depots*2,depot_site_material_storage_and_handling_loss_held=bool(depots),years=years,track_width_pass=f["min_track_width_m"]>=1.5,collection_distance_pass=f["max_collection_km"]<=3.75,road_km=f["track_length_upper_km"],opening_road_build_days=f["track_length_upper_km"]*100,peak_handcart_fleet_lower=hc,peak_draft_cart_fleet_lower=dc,opening_cart_wood_kg=wood,opening_cart_metal_kg=metal,annual_cart_wood_replacement_kg=wood/10,annual_cart_metal_replacement_kg=metal/10,opening_and_replacement_materials_unfunded=True,waterborne_route_eligible=False,waterborne_reason="no certified continuous navigable channel linking producer and fixed receiving site; no Limbo river geometry or port/boat crew budget",physical_service_certified=False))
# Freshwater connected basins: reserve actual stock/harvest shares. No
# source stock moves across disconnected basins. Assign existing located
# identities to their actual basin; no splitting a mandatory group.
basins=[];seen=set();tile_to_basin={}
for t in v.tiles:
    tid=t["tile_id"]
    if t["medium"]!="freshwater" or tid in seen:continue
    ids=v.conn([tid],{"freshwater"});seen.update(ids);bid="basin:"+min(ids)
    for tid in ids:tile_to_basin[tid]=bid
    areas=C.Counter()
    for tid in ids:areas[v.tmap[tid]["habitat"]]+=v.tmap[tid]["area"]
    basins.append(dict(id=bid,tiles=ids,habitat_area_km2=dict(areas)))
ft=[b for b in basins if "freshwater_temperate" in b["habitat_area_km2"]];ftotal=sum(b["habitat_area_km2"]["freshwater_temperate"] for b in ft)
fish_rows=[]
for i,p in enumerate(L["periods"]):
    ds={d["id"]:d for d in p["demands"]};demand=C.Counter();details=C.defaultdict(C.Counter)
    for a0 in p["allocations"]:
        a=A[a0["account_id"]];d=ds[a0["demand_id"]]
        if a["habitat_id"]!="freshwater_temperate" or d["resource_id"]!="RES:fish_edible":continue
        pid=d["population_id"];t=v.place[pid]["tile"];b=tile_to_basin.get(t,"UNPLACED");demand[b]+=a0["amount"];details[b][pid]+=a0["amount"]
    phase=v.M["fishReuse"][i]["phase"];total_edible=phase["harvest_live_kg"]*.65
    close(sum(demand.values()),total_edible)
    for b in ft:
        share=b["habitat_area_km2"]["freshwater_temperate"]/ftotal;bid=b["id"]
        quota=total_edible*share;need=demand.pop(bid,0)
        fish_rows.append(dict(period=p["id"],basin=bid,area_km2=b["habitat_area_km2"]["freshwater_temperate"],share=share,reserved_stock_opening_kg=phase["opening_kg"]*share,reserved_stock_closing_kg=phase["closing_kg"]*share,reserved_accessible_live_kg=phase["accessible_live_kg"]*share,reserved_harvest_live_kg=phase["harvest_live_kg"]*share,reserved_edible_kg=quota,allocated_edible_kg=need,recipients=dict(details[bid]),local_gap_kg=max(0,need-quota),unassigned_edible_kg=max(0,quota-need)))
    if sum(demand.values())>1e-7:fish_rows.append(dict(period=p["id"],basin="UNPLACED_OR_OTHER",allocated_edible_kg=sum(demand.values()),local_gap_kg=sum(demand.values()),recipients={k:dict(details[k]) for k in demand}))
# Fixed-destination water is distinct from dry freight. Use existing
# raw catchment quantities only, a 1m/s hydraulic cross-section comparator,
# and disclose unverified pipe/head/capacity. Limbo city adjacent
# water share, other fixed recipients have explicit route geometry.
water_routes=[]
for q,p in enumerate(L["periods"]):
    ds={d["id"]:d for d in p["demands"]};rows=C.Counter()
    for x in p["allocations"]:
        a=A[x["account_id"]];d=ds[x["demand_id"]]
        if a["resource_id"]=="RES:potable_water" and d["population_id"] in v.fixed_hubs and a["scope"] in v.farmmap:rows[a["scope"],d["population_id"]]+=x["amount"]
    for (scope,pid),n in sorted(rows.items()):
        f=v.farmmap[scope]
        if scope=="R11:capital":
            rr=next(s for s in segments if s["purpose"]=="water:city");d0=rr["mean_distance_km"];mx=rr["max_distance_km"]
        else:
            r=v.route_cache.get((scope,pid));d0=r[0] if r else None;mx=r[1] if r else None
        flow=n/1000/p["days"]/86400
        water_routes.append(dict(scope=scope,population_id=pid,period=p["id"],litre=n,m3_s=flow,conduit_cross_section_m2_at_1m_s=flow,mean_route_km=d0,max_route_km=mx,physical_status="conserved catchment allocation only; actual conduit, head, materials, maintenance and storage held"))
# Every cross-habitat transaction remains indexed by original access ID,
# actual endpoints, period amounts and exact finite access cap comparison.
routes=[];access={a["id"]:a for a in L["access"]}
for row in v.crossrows:
    key=(row["source"],row["target"],row["resource"]);periods=[]
    for q,p in enumerate(L["periods"]):
        ds={d["id"]:d for d in p["demands"]};flows=C.Counter();ends=set()
        for t in p["allocations"]+p["transfers"]:
            a=A[t.get("account_id",t.get("from"))];d=ds[t["demand_id"]] if "demand_id" in t else A[t["to"]]
            if (a["habitat_id"],d["habitat_id"],a["resource_id"])!=key or t["amount"]<=0:continue
            flows[t["access_id"]]+=t["amount"]
            if d.get("population_id"):ends.add(d["population_id"])
        close(sum(flows.values()),row["amounts"][q])
        caps=[dict(access_id=k,amount=x,capacity=access[k]["capacity_per_period"],finite_cap_pass=access[k]["capacity_per_period"] is None or x<=access[k]["capacity_per_period"]+1e-5) for k,x in sorted(flows.items())]
        r=dict(period=p["id"],amount=row["amounts"][q],access=caps,recipient_tiles=sorted({v.place[x]["tile"] for x in ends if x in v.place and v.place[x]["tile"]}),physical_status="held")
        if row["resource"]=="RES:forage_dry":
            scope="R11:wetland_settlements" if "wetland" in row["source"] else "R11:cold_settlements"
            f=foragemap[scope,p["id"]];close(sum(g["delivered_kg"] for g in f["groups"]),r["amount"])
            r.update(physical_status="boundary pickup/delivery comparator; see conserved route labour and held destination territory",raw_kg=f["actual_raw_kg"],unpicked_kg=f["unpicked_kg"])
        elif key[0]=="freshwater_temperate":r.update(physical_status="per-basin reserved stock and recipient allocation; cross-basin deficits not credited",basin_gap_kg=sum(z["local_gap_kg"] for z in fish_rows if z["period"]==p["id"]))
        elif key[2]=="RES:fish_edible":
            srcset=set(row["source_tiles"]);r["recipient_inside_source_tiles"]=all(v.place[x]["tile"] in srcset for x in ends if x in v.place);r["physical_status"]="direct local feeding projection; catch effort, habitat stock, source and recipient occupancy held"
        elif key[2]=="RES:squid_live":r.update(interface_km=row.get("shared_interface_km",0),kg_per_interface_km=r["amount"]/row["shared_interface_km"] if row.get("shared_interface_km") else None,physical_status="aquatic migration interface and inherited access cap; actual movement rate held")
        elif key[2] in ("RES:potable_water","RES:ventilation_air"):
            # Water in L and air in m³, don't convert air to cart tonnes.
            r.update(rate_per_second=r["amount"]/(p["days"]*86400),physical_status="local hydraulic/air flow comparator; physical head, conduit/shaft and recharge held")
        periods.append(r)
    routes.append(dict(source=row["source"],target=row["target"],resource=row["resource"],source_tiles=row["source_tiles"],periods=periods))
geo=v.geometry
geo.update(version="V120v",parent="V120u",climate_design=v.climate_design,source_hashes={**geo["source_hashes"],"v120u_spatial_geometry.json.gz":v.sha(R/"v120u_spatial_geometry.json.gz"),"v120u_spatial_candidate.json":v.sha(R/"v120u_spatial_candidate.json")},limbo_inner_crop_lanes=segments,limbo_cell_subintervals=cell_allocation,limbo_city_water=city_water,limbo_city_water_area_km2=city_water_area,fixed_water_routes=water_routes,limbo_crop_cell_order="sort cells by Manhattan distance to central city then x,y; per cell use 1-road fraction; allocate city catchment first, adjacent crops, paired pasture and water, then remaining claims; explicit nonoverlapping area subintervals; no production on cross",freight_reconciliation=freight,forage_reconciliation=forage,connected_freshwater_basins=basins,basin_allocations=fish_rows,cross_reconciliation=routes)
def annual(x):return sum(x)/2
if not R15:
    summary=dict(version="V120v",parent="V120u",active="V120h",geometry="research/reconciliation/v120v_geographic_freight_geometry.json.gz",reference_surface_km2=v.climate_design["reference_surface_km2"],conditional_climate_surface_km2=v.total,radius_km=v.rad,uncredited_latitude_ocean_km2=v.climate_design["uncredited_ocean_km2"],area_components={**{m:sum(t["area"] for t in v.tiles if t["medium"]==m and not t.get("conditional_latitude_slack")) for m in v.surface_med},"uncredited_latitude_ocean":v.climate_design["uncredited_ocean_km2"]},planar_area_km2=geo["planar_area_km2"],climate=v.climate_design,climate_geometric_pass=v.temp_out<1e-4,actual_climate_certified=False,anchor_secondary_failures=v.summary["anchor_secondary_failures"],herd_movement_pass=v.summary["herd_movement_pass"],longest_leg_km=v.summary["longest_herd_leg_km"],prides=len(v.prides),marine_connected=[len(v.ocean_comp),len(v.ocean_ids)],marine_density_pass=all(all(c["volume_screen"] for c in r["density_screens"]) for r in v.marine_check),sahuagin=v.sahuagin,seal_haulout=v.seal,track_width_failures=[r["owner"] for r in freight if not r["track_width_pass"]],prime_annual_operating_gap=annual(y["operating_gap_days"] for r in freight if not r["plane"] for y in r["years"]),prime_annual_road_gap=annual(y["road_unfunded_days"] for r in freight if not r["plane"] for y in r["years"]),limbo_annual_operating_gap=annual(y["operating_gap_days"] for r in freight if r["plane"] for y in r["years"]),limbo_annual_road_gap=annual(y["road_unfunded_days"] for r in freight if r["plane"] for y in r["years"]),freight_by_scope={r["owner"]:dict(operating_gap_days=annual(y["operating_gap_days"] for y in r["years"]),road_gap_days=annual(y["road_unfunded_days"] for y in r["years"]),draft_days=annual(q["draft_days"] for q in r["quarters"]),added_feed_kg=annual(q["extra_draft_feed_kg"] for q in r["quarters"]),additional_raw_water_l=annual(q["extra_draft_raw_water_l"] for q in r["quarters"]),opening_cart_wood_kg=r["opening_cart_wood_kg"],opening_cart_metal_kg=r["opening_cart_metal_kg"],capital_held=True) for r in freight},freshwater_basin_gap_kg_year=annual(r["local_gap_kg"] for r in fish_rows),cross_routes=len(routes),forward_forage_unpicked_kg_year=annual(r["unpicked_kg"] for r in forage),global_resource_feasibility="FAIL unchanged; geographic access holds reopened",physical_accommodation="UNVERIFIED",minimum_proven=False,source_residual_index=v.M["residual_index"],ordinary_annual_deficits_t=v.summary["ordinary_annual_deficits_t"])
    def map_svg():
        # Reuse actual chart, distinguish uncredited ocean from existing marine
        # reserve, show original candidate parcel boundaries.
        s=v.svg().replace("V120u — conditional equal-area spatial arrangement (not a feasible world certificate)","V120v — latitude-compatible conditional comparator (not a feasible world)")
        # Distinguish the uncredited latitude slack visually.
        s=s.replace("Dark blue: marine reserve","Dark blue: reserve • Pale blue: uncredited latitude ocean")
        return s
    payload=gzip.compress(json.dumps(geo,sort_keys=True,separators=(",",":"),allow_nan=False).encode(),mtime=0)
    summary["geometry_sha256"]=hashlib.sha256(payload).hexdigest()
    data=json.dumps(summary,sort_keys=True,indent=2,allow_nan=False)+"\n"
    for path,contents in [(R/"v120v_geographic_freight_geometry.json.gz",payload),(R/"v120v_geographic_freight_candidate.json",data.encode()),(R/"v120v_geographic_freight_candidate.svg",map_svg().encode())]:
        if "--write" in sys.argv:path.write_bytes(contents)
        else:assert path.read_bytes()==contents,path
    print(json.dumps({k:x for k,x in summary.items() if k not in ("climate","sahuagin","seal_haulout","freight_by_scope")},indent=2))
