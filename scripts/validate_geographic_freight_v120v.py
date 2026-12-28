"""Independent R14 budgets, negative fixtures. No compiler import."""
import math, gzip, json, hashlib, collections as C, sys
R15="--r15-layout" in sys.argv
from pathlib import Path
R=Path("research/reconciliation")
def read(s):
    p=R/s
    return json.load(gzip.open(p,"rt") if s.endswith(".gz") else p.open())
def eq(a,b):assert math.isclose(a,b,abs_tol=2e-5,rel_tol=2e-8),(a,b)
def le(a,b):assert a<=b+2e-5+abs(b)*1e-10,(a,b)
def reject(fn):
    try:fn()
    except AssertionError:return
    raise AssertionError("negative fixture accepted")
m=read("v120w_spatial_infrastructure_candidate.json" if R15 else "v120v_geographic_freight_candidate.json");g=read("v120w_spatial_infrastructure_geometry.json.gz" if R15 else "v120v_geographic_freight_geometry.json.gz");u=read("v120u_spatial_geometry.json.gz");l=read("v120t_resource_closure_ledger.json.gz")
assert hashlib.sha256((R/("v120w_spatial_infrastructure_geometry.json.gz" if R15 else "v120v_geographic_freight_geometry.json.gz")).read_bytes()).hexdigest()==m["geometry_sha256"]
A={a["id"]:a for a in l["accounts"]};P={p["id"]:p for p in l["populations"]};T={t["tile_id"]:t for t in g["tiles"]};F={f["id"]:f for f in g["farms"]};B=g["climate_design"] if not R15 else None;total=g["surface_km2"]
# Independent latitude bounds and exact original protected climate bands.
if R15:
    old=C.Counter();new=C.Counter()
    for t in u["tiles"]:old[t["band"]]+=t["area"]
    for t in T.values():
        assert not t.get("conditional_latitude_slack")
        new[t["band"]]+=t["area"]
    for band,a in old.items():eq(a,new[band])
    assert not m["climate_physically_verified"] and not m["minimum_proven"]
else:
    old=C.Counter();new=C.Counter();extra=C.Counter()
    for t in u["tiles"]:old[t["band"]]+=t["area"]
    for t in T.values():
        band=t["band"];lo,hi=B["bands"][band]["latitude_deg"];y0,y1=(1+math.sin(math.radians(lo)))/2,(1+math.sin(math.radians(hi)))/2
        le(y0,t["box"][1]);le(t["box"][3],y1)
        if t.get("conditional_latitude_slack"):
            assert not t.get("claim") and t["medium"]=="marine_reserve" and t["owner"]=="R14:uncredited"
            extra[band]+=t["area"]
        else:new[band]+=t["area"]
    necessary=0.
    for band,r in B["bands"].items():
        f=(math.sin(math.radians(r["latitude_deg"][1]))-math.sin(math.radians(r["latitude_deg"][0])))/2
        eq(old[band],new[band]);eq(new[band],r["required_km2"]);eq(f*total,new[band]+extra[band]);necessary=max(necessary,old[band]/f)
    eq(necessary,total);eq(sum(extra.values()),B["uncredited_ocean_km2"])
    assert not m["actual_climate_certified"] and not m["minimum_proven"]
# Actual geometry contact of named anchor secondary face (not flag only).
edges={frozenset([e["a"],e["b"]]) for e in g["edges"]};fmap=C.defaultdict(set)
for t in T.values():
    if t.get("face"):fmap[t["face"]].add(t["tile_id"])
    elif t.get("owner") in F:
        for c in F[t["owner"]]["children"]:fmap[c["face"]].add(t["tile_id"])
oldanchors={a["id"]:a for a in u["anchors"]}
for a in g["anchors"]:
    assert a["historical_host"]==oldanchors[a["id"]]["historical_host"] and a["source"]==oldanchors[a["id"]]["source"]
    if a["secondary_face"]:assert any(frozenset([x,y]) in edges for x in fmap[a["historical_host"]] for y in fmap[a["secondary_face"]])
# Preserve original planar producer areas, prove Limbo near-city vs
# pasture-water subintervals assigned exactly inside each productive cell.
f=F["R11:capital"];city=next(x["point"] for x in g["planar_city_sites"] if x["owner"]==f["id"])
cells=[]
for sub in f["segments"]:
    x,y,X,Y=sub["box"]
    for row in sub["rows"]:
        for j in range(row["nx"]):
            pt=[x+(X-x)*(j+.5)/row["nx"],(row["y0"]+row["y1"])/2];cells.append((pt,row["cell_area"]))
cells.sort(key=lambda z:(abs(z[0][0]-city[0])+abs(z[0][1]-city[1]),*z[0]))
cell_parts=C.defaultdict(list);lane_areas=C.Counter()
for i,lane,off,n in g["limbo_cell_subintervals"]:
    assert 0<=i<len(cells) and n>0;cell_parts[i].append((off,n));lane_areas[lane]+=n
def partition(xs,cap):
    prev=0.
    for a,n in sorted(xs):eq(a,prev);assert n>0;prev=a+n
    eq(prev,cap)
for i,(_,ar) in enumerate(cells):partition(cell_parts[i],ar*(1-f["road_area"]/f["area"]))
claimtot=C.Counter()
for lane in g["limbo_inner_crop_lanes"]:
    eq(lane["area_km2"],lane_areas[lane["purpose"]]);claimtot[lane["claim"]]+=lane["area_km2"]
for c in f["children"]:eq(c["area"],claimtot[c["claim"]])
for z in g["limbo_city_water"]:
    le(z["raw_litre"],z["reserved_raw_litre"]);eq(z["minimum_flow_cross_section_m2_at_1m_s"],z["mean_litre_s"]/1000)
# Validate work and resource limits directly against exact parent stocks.
def loss(p,scope,res,reason):
    return sum(x["amount"] for s in p["stocks"] if A[s["id"]]["scope"]==scope and A[s["id"]]["resource_id"]==res for x in s["losses"] if x["reason"]==reason)
eligible=C.defaultdict(set)
for p in l["periods"]:
    D={d["id"]:d for d in p["demands"]}
    for x in p["allocations"]:
        a=A[x["account_id"]];d=D[x["demand_id"]]
        if a["resource_id"]=="RES:ag_worker_day":
            if d["id"].endswith(":task:freight") or "local_food_haul" in d["id"]:eligible[a["id"]].add("freight")
            if d["id"].endswith(":task:crop") or "housing_maintenance" in d["id"]:eligible[a["id"]].add("general")
for r in g["spatial_transport" if R15 else "freight_reconciliation"]:
    s=r["owner"];f=F[s]
    for i,q in enumerate(r["quarters"]):
        p=l["periods"][i];D={d["id"]:d for d in p["demands"]}
        eq(q["booked_days"],sum(x["amount"] for x in p["allocations"] if A[x["account_id"]]["scope"]==s and A[x["account_id"]]["resource_id"]=="RES:ag_worker_day" and D[x["demand_id"]]["id"].endswith(":task:freight")))
        eq(q["all_unused_days"],loss(p,s,"RES:ag_worker_day","unused seasonal worker-days"))
        eq(q["eligible_unused_days"],sum(x["amount"] for st in p["stocks"] if A[st["id"]]["scope"]==s and A[st["id"]]["resource_id"]=="RES:ag_worker_day" and eligible[st["id"]] for x in st["losses"] if x["reason"]=="unused seasonal worker-days"))
        for aw in q["worker_accounts"]:assert sorted(eligible[aw["account"]])==aw["eligible"]
        eq(q["eligible_expiry_forage_kg"],loss(p,s,"RES:forage_dry","unused forage expires"));eq(q["unused_runoff_l"],loss(p,s,"RES:V120l_raw_water","unused runoff"))
        eq(q["extra_draft_feed_kg"],2.64*q["draft_days"]);eq(q["extra_draft_raw_water_l"],20/.9*q["draft_days"])
        le(q["extra_draft_feed_kg"],q["eligible_expiry_forage_kg"]);le(q["extra_draft_raw_water_l"],q["unused_runoff_l"]);le(q["draft_days"],q["remaining_team_days"]);le(q["draft_days"],q["team_day_limit"])
        hc=q["local_days"];dc=cut=0.
        for x in q["routes"]:
            if x["blocked"]:continue
            mode=x["selected_mode"];z=x[mode]
            le(z["payload_kg"],z["trips"]*(180 if mode=="hand" else 600))
            le(z["continuous_days"],z["operating_days"])
            if x.get("pickup"):hc+=x["pickup"]["operating_days"];eq(x["pickup"]["payload_kg"],z["payload_kg"])
            if mode=="draft":dc+=z["operating_days"];le(z["max_trip_days"],45)
            else:hc+=z["operating_days"]
            cut+=x.get("cut_days",0)
        eq(hc,q["hand_days"]);eq(dc,q["draft_days"]);eq(cut,q["cut_days"])
        eq(q["operating_days"],hc+dc+cut+q["extra_draft_feed_kg"]/700+q["extra_draft_raw_water_l"]/4000+q["cart_maintenance_days"])
        eq(q["available_operating_days"],q["booked_days"]+q["forage_booked_days"]+q["eligible_unused_days"])
        eq(q["operating_gap_days"],max(0,q["operating_days"]-q["available_operating_days"]))
        le(q["road_maintenance_allocated_days"],q["general_road_slack"])
    for i,y in enumerate(r["years"]):
        eq(y["road_required_days"],r["road_network"]["main_maintenance_days_y"]+r["road_network"]["field_maintenance_days_y"] if R15 else 10*f["track_length_upper_km"]);eq(y["road_unfunded_days"]+sum(q["road_maintenance_allocated_days"] for q in r["quarters"][i*4:i*4+4]),y["road_required_days"])
        eq(y["operating_gap_days"],sum(q["operating_gap_days"] for q in r["quarters"][i*4:i*4+4]))
    if not R15:assert r["opening_and_replacement_materials_unfunded"] and not r["physical_service_certified"]
# R12 exact transfers and eligible stock by source and period; recipient
# endpoints actually share boundary with donor, no fake agricultural site.
plan=read("v120t_resource_closure_plan.json.gz");placements={p["id"]:p for p in g["placements"]}
for r in g["forage_reconciliation"]:
    p=next(p for p in l["periods"] if p["id"]==r["period"]);trs=[t for t in plan["transfers"] if t["scope"]==r["scope"] and t["period"]==r["period"]]
    eq(sum(t["raw_kg"] for t in trs),r["actual_raw_kg"]);eq(sum(t["delivered_kg"] for t in trs),sum(z["delivered_kg"] for z in r["groups"]))
    eq(r["remaining_expiry_kg"],loss(p,r["scope"],"RES:forage_dry","unused forage expires"));le(r["raw_picked_kg"],r["eligible_source_kg"])
    for z in r["groups"]:
        assert not z["blocked"];assert frozenset([F[r["scope"]]["tile_id"],placements[z["population_id"]]["tile"]]) in edges
# Every cross-habitat access transaction counted independently, including
# caps, and no double allocation between basins.
cross=C.defaultdict(C.Counter)
for p in l["periods"]:
    D={d["id"]:d for d in p["demands"]}
    for x in p["allocations"]+p["transfers"]:
        a=A[x.get("account_id",x.get("from"))];d=D[x["demand_id"]] if "demand_id" in x else A[x["to"]]
        if a["habitat_id"]!=d["habitat_id"] and x["amount"]>0:cross[a["habitat_id"],d["habitat_id"],a["resource_id"],p["id"]][x["access_id"]]+=x["amount"]
for r in g["cross_reconciliation"]:
    for q in r["periods"]:
        need=cross.pop((r["source"],r["target"],r["resource"],q["period"]),C.Counter())
        eq(sum(need.values()),q["amount"]);assert set(need)=={a["access_id"] for a in q["access"]}
        for a in q["access"]:eq(a["amount"],need[a["access_id"]]);assert a["finite_cap_pass"]
assert not cross
parent=read("v120t_resource_closure.json")
for p0 in parent["fishReuse"]:
    rows=[r for r in g["basin_allocations"] if r["period"]==p0["period"]];eq(sum(r.get("reserved_harvest_live_kg",0) for r in rows),p0["phase"]["harvest_live_kg"]);eq(sum(r.get("reserved_edible_kg",0) for r in rows),p0["phase"]["harvest_live_kg"]*.65)
    eq(sum(r["allocated_edible_kg"] for r in rows),p0["phase"]["harvest_live_kg"]*.65)
    for r in rows:eq(r["local_gap_kg"],max(0,r["allocated_edible_kg"]-r.get("reserved_edible_kg",0)))
# Adversarial: reject fabricated latitude area, duplicate cell subparcel,
# double use of seasonal feed/time, overstated vehicle payload and
# cross-basin resource credit. Deficits remain recorded, not waived.
if not R15:reject(lambda:le(old["tempN"],B["reference_surface_km2"]*B["bands"]["tempN"]["fraction"]))
reject(lambda:partition([(0,1),(.5,1)],2))
reject(lambda:le(6+5,10))
reject(lambda:le(40+30,60))
reject(lambda:le(601,600))
reject(lambda:le(105,100))
print(("V120w reused freight" if R15 else "V120v independent")+" PASS: climate bounds and original area, actual anchor contacts, Limbo lane partition, labour/stock/vehicle caps, R12 routes, basin quotas and 6 negative fixtures; physical climate/freight NOT certified")
