"""R17-only deterministic spatial resource witnesses. No change to active ledger."""
import collections as C
import heapq
import math

def freshwater(v,lake,basin,fish):
    """Compute actual within-basin routes and finite collection/time bounds.
    No free boatmen, boat capital or assumed willingness to accept deliveries."""
    start=lake["tile_id"];allowed=set(basin["tiles"])
    dist={start:0.};prev={};todo=[(0.,start)]
    while todo:
        d,u=heapq.heappop(todo)
        if d!=dist[u]:continue
        for t,e,rev in v.graph[u]:
            if t not in allowed:continue
            a,b=(e["mid_b"],e["mid_a"]) if rev else (e["mid_a"],e["mid_b"])
            z=d+v.path(v.at(u),a)+v.path(b,v.at(t))
            if z<dist.get(t,math.inf):
                dist[t]=z;prev[t]=u;heapq.heappush(todo,(z,t))
    rows=[]
    for q,x in enumerate(fish):
        for pid,kg in sorted(x["conditional_replacement_by_recipient_kg"].items()):
            p=v.place[pid];tid=p["tile"]
            if not kg:continue
            if tid not in dist:
                rows.append(dict(period=x["period"],population_id=pid,kg=kg,nodes=[],connected=False,oneway_km=None,boat_days=None,access_certified=False));continue
            path=[tid]
            while path[-1]!=start:path.append(prev[path[-1]])
            # Extra travel from the centre of the new column to a harvest
            # site is bounded by both half dimensions, not free collection.
            d=dist[tid]+v.path(v.at(tid),p["point"])+sum(v.size(lake["box"]))/2
            if (e:=v.direct(start,tid)):
                # Direct shoreline crossing avoids a fictitious excursion
                # to a large receiving lake's centre.
                a,b=(e["mid_a"],e["mid_b"]) if e["a"]==start else (e["mid_b"],e["mid_a"])
                box=lake["box"]
                direct=max(v.path([x,y],a) for x in (box[0],box[2]) for y in (box[1],box[3]))+v.path(b,p["point"])
                if direct<d:d=direct;path=[tid,start]
            # rowing/canoe comparator in sheltered waters; charge both legs,
            # one hour loading; 300kg, 4 km/h, two adult crew; 10% delivery loss
            # bound is reported separately, not taken out of principal harvest.
            trips=math.ceil(kg/.9/300);days=trips*math.ceil((1+2*d/4)/8)
            rows.append(dict(period=x["period"],population_id=pid,kg=kg,nodes=path[::-1],connected=True,oneway_km=d,boat_trips=trips,boat_days=days,crew_days=2*days,trip_days=math.ceil((1+2*d/4)/8),delivery_loss_kg=kg/.9-kg,access_certified=False))
    return rows

def lake_hydrology(v,lake,basin):
    # Dedicated incremental pond/lake water balance; assumed 300mm/y net
    # lake evaporation above direct rainfall, conservative 30% land runoff.
    # Locate one separate runoff lane within an already reserved, adjacent
    # natural wetland. This is a watershed *designation*, not consumptive
    # surface occupancy, crop yield or new fisheries credit.
    neighbors=set()
    for tid in basin["tiles"]:
        for t,e,_ in v.graph[tid]:
            a=v.tmap[t]
            if a["medium"]=="land" and a.get("owner")=="H:reserved" and "wetland" in a.get("face",""):
                neighbors.add(t)
    need=lake["area"]*300*1000
    runoff_mm=500*.30/.70
    ar=need/(runoff_mm*1000)
    donor=next((v.tmap[t] for t in sorted(neighbors) if v.tmap[t]["area"]>=ar),None)
    seasons=[.15,.35,.30,.20]
    return dict(incremental_lake_km2=lake["area"],net_evaporation_mm_y=300,
        catchment_ET_mm_y=500,runoff_fraction=.30,catchment_area_km2=ar,
        receiving_basin=basin["id"],adjacent_natural_catchment_tile=donor["tile_id"] if donor else None,
        runoff_m3_by_q=[need*f for f in seasons] if donor else [0.]*4,
        required_m3_by_q=[need*f for f in seasons],conditional_balance=donor is not None,
        outstanding="Boundary, slope and distribution of runoff to this specific lake, seasonal ice, water quality and original basin water balance remain holds. Natural runoff is not additional food production.")

def residual_index(periods,pops,targets,profile):
    """Keep each finite mandatory ordinary row visible; no overlap by local case."""
    credits={(a["period"],a["prior"]):a["conditional_numeric_delivered_kg"] for rows in targets.values() for a in rows}
    records=[]
    for p in periods[4:]:
        for d in p["demands"]:
            c=pops[d["population_id"]].get("census_interval")
            if not c or d["resource_id"] not in ("RES:forage_dry","RES:animal_edible","RES:crop_dry","RES:fish_edible"):continue
            orig=d["unmet"];n=credits.get((p["id"],d["id"]),0.)
            if orig is not None and orig-n<=1e-6:continue
            pr=profile[c["pool_id"]]["profile"]
            reason="local producer, diet, and access not yet adjudicated"
            if (pr,d["resource_id"]) in {("S0089","RES:forage_dry"),("S0227","RES:fish_edible"),("S0330","RES:forage_dry")}:
                reason="inherited generic diet proxy incompatible or unsubstantiated; revise mechanism, not simply add production"
            if pr in ("S0191","S0192"):
                reason="separate planar/native resource budget and identity/location reconciliation"
            if pr in ("S0226","S0279","S0224","S0385","V7A012","V7A019"):
                reason="underground access and source-compatible food mechanism held"
            if pr=="S0042":reason="source fish/hunting; independent local prey and renewable capture required"
            records.append(dict(period=p["id"],id=d["id"],population_id=d["population_id"],profile=pr,resource=d["resource_id"],opening_deficit_kg=orig,conditional_credit_kg=n,remaining_kg=None if orig is None else max(0,orig-n),reason=reason))
    return records
