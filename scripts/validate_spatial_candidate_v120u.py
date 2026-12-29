"""Independent V120u geometric and freight checks; no compiler import."""
from pathlib import Path
import collections as C, gzip, hashlib, json, math, sys
R17="--r17-layout" in sys.argv
R16="--r16-layout" in sys.argv or R17
R15="--r15-layout" in sys.argv
R14="--r14-layout" in sys.argv
R=Path("research/reconciliation")
def read(n):
    p=R/n
    with (gzip.open(p,"rt") if str(p).endswith(".gz") else p.open()) as f:return json.load(f)
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def eq(a,b,rel=2e-8):assert math.isclose(a,b,rel_tol=rel,abs_tol=1e-6),(a,b)
m=read("v120y_physical_candidate.json" if R17 else "v120x_physical_candidate.json" if R16 else "v120w_spatial_infrastructure_candidate.json" if R15 else "v120v_geographic_freight_candidate.json" if R14 else "v120u_spatial_candidate.json");g=read("v120y_physical_geometry.json.gz" if R17 else "v120x_physical_geometry.json.gz" if R16 else "v120w_spatial_infrastructure_geometry.json.gz" if R15 else "v120v_geographic_freight_geometry.json.gz" if R14 else "v120u_spatial_geometry.json.gz");l=read("v120t_resource_closure_ledger.json.gz")
assert digest(R/("v120y_physical_geometry.json.gz" if R17 else "v120x_physical_geometry.json.gz" if R16 else "v120w_spatial_infrastructure_geometry.json.gz" if R15 else "v120v_geographic_freight_geometry.json.gz" if R14 else "v120u_spatial_geometry.json.gz"))==m["geometry_sha256"]
for name,h in g["source_hashes"].items():assert digest(R/name)==h,name
total=g["surface_km2"];radius=g["radius_km"];eq(total,4*math.pi*radius**2)
tiles={x["tile_id"]:x for x in g["tiles"]};assert len(tiles)==len(g["tiles"])
def area(b,planet=True):return (b[2]-b[0])*(b[3]-b[1])*(total if planet else 1)
def contain(a,b):return all(x>=y-1e-9 for x,y in zip(a[:2],b[:2])) and all(x<=y+1e-9 for x,y in zip(a[2:],b[2:]))
def nonoverlap(boxes):
    for i,a in enumerate(boxes):
        assert a[0]<a[2] and a[1]<a[3]
        for b in boxes[i+1:]:
            assert min(a[2],b[2])-max(a[0],b[0])<=1e-10 or min(a[3],b[3])-max(a[1],b[1])<=1e-10,(a,b)
def intervals(parts,start,end):
    for a,b in sorted(parts):
        eq(a,start);assert b>a;start=b
    eq(start,end)
def dist(a,b,plane=False):
    if plane:return abs(a[0]-b[0])+abs(a[1]-b[1])
    la,lb=[math.asin(max(-1,min(1,p[1]*2-1))) for p in (a,b)]
    return radius*(abs(la-lb)+math.tau*abs(a[0]-b[0])*max(math.cos(la),math.cos(lb)))
def workgap(need,booked,slack):assert min(need,booked,slack)>=0;return max(0,need-booked-slack)
def reject(f):
    try:f()
    except AssertionError:return
    raise AssertionError("negative fixture accepted")
nonoverlap([t["box"] for t in tiles.values()])
for t in tiles.values():
    assert contain(t["box"],[0,0,1,1]);eq(area(t["box"]),t["area"])
eq(sum(t["area"] for t in tiles.values()),total)
parts=C.defaultdict(list)
def fragment(c):parts[c["claim"]].append((c["offset"],c["offset"]+c["area"]))
for t in tiles.values():
    if "claim" in t:fragment(t)
farm={f["id"]:f for f in g["farms"]}
for f in farm.values():
    sub=f.get("segments",[f])
    eq(f["area"],sum(area(x["box"],not f["plane"]) for x in sub))
    eq(sum(c["area"] for c in f["children"])+f["road_area"],f["area"])
    eq(1-(1-f["track_fraction"])**2,f["road_area"]/f["area"])
    assert sum(r["nx"] for x in sub for r in x["rows"])==f["cells"]
    eq(sum(r["nx"]*r["cell_area"] for x in sub for r in x["rows"]),f["area"])
    for c in f["children"]:
        if R17 and c.get("purpose")=="R17:distributed support reserve":
            assert not c.get("claim") and c["face"]=="R16:annex:"+f["id"]
        else:fragment(c)
    if not f["plane"]:eq(tiles[f["tile_id"]]["area"],f["area"])
for p in g["planar_city_sites"]:
    orig=next(c for c in l["ownership"]["claims"] if c["id"]==p["claim"])
    fragment(dict(claim=p["claim"],offset=orig["start"],area=p["area"]));eq(area(p["box"],False),p["area"])
nonoverlap([sub["box"] for f in farm.values() if f["plane"] for sub in f.get("segments",[f])]+[x["box"] for x in g["planar_city_sites"]])
for c in g["shaft_claims"]:parts[c["id"]].append((c["start"],c["end"]))
assert set(parts)=={x["id"] for x in l["ownership"]["claims"]}
for c in l["ownership"]["claims"]:intervals(parts[c["id"]],c["start"],c["end"])
eq(sum(f["road_area"] for f in farm.values() if not f["plane"]),g["additional_road_km2"])
eq(sum(f["area"] for f in farm.values() if f["plane"])+sum(p["area"] for p in g["planar_city_sites"]),g["planar_area_km2"])
# Independent group intervals and exact equal-area cell loop.
k=read("v120k_terrestrial_candidate.json");herds={h["id"]:h for h in k["forest"]["groups"]}
assert set(herds)=={h["id"] for h in g["herds"]};eq(sum(x["area"] for x in g["herds"]),k["forest"]["area_km2"])
for h in g["herds"]:
    ref=herds[h["id"]];assert h["interval"]==ref["interval"] and h["n"]==ref["n"]
    eq(h["area"],ref["area_km2"]);assert len(h["centres"])==92 and sorted(h["loop"])==list(range(92))
    assert all(contain([*p,*p],h["box"]) for p in h["centres"])
    maxleg=max(dist(h["centres"][a],h["centres"][b]) for a,b in zip(h["loop"],h["loop"][1:]+h["loop"][:1]))
    eq(maxleg,h["max_leg_km"]);assert h["movement_screen"]==(maxleg<=20)
    eq(h["refuge_floor_m2"],2*h["n"])
assert {p["id"] for p in g["prides"]}=={p for t in k["wemic"]["tribes"] for p in t["prides"]}
nonoverlap([p["box"] for p in g["prides"]]);eq(sum(p["area"] for p in g["prides"]),k["wemic"]["area_km2"])
p0={x["id"]:x for x in l["populations"]};p1={x["id"]:x for x in g["placements"]};assert len(p1)==len(g["placements"]) and set(p0)==set(p1)
def identity(a,b):assert all(a.get(k)==b.get(k) for k in ("id","census_interval","quantity","role","habitat_id"))
for pid,p in p1.items():
    identity(p,p0[pid])
    if p["tile"] is not None:
        assert p["tile"] in tiles and p["point"] is not None and contain([*p["point"],*p["point"]],tiles[p["tile"]]["box"])
assert {a["id"] for a in g["anchors"]}=={a["id"] for a in read("v119r_geographic_constraints.json")["historical_anchors"]}
# Reconstruct graph contacts independently; verify positive interfaces,
# including the longitude seam and absence of synthetic diagonal routes.
graph=C.defaultdict(set)
for e in g["edges"]:
    a,b=tiles[e["a"]]["box"],tiles[e["b"]]["box"]
    dx=min(a[2],b[2])-max(a[0],b[0]);dy=min(a[3],b[3])-max(a[1],b[1])
    seam=(abs(a[0])<1e-9 and abs(b[2]-1)<1e-9) or (abs(b[0])<1e-9 and abs(a[2]-1)<1e-9)
    assert (dy>0 and (abs(dx)<1e-9 or seam)) or (dx>0 and abs(dy)<1e-9)
    assert e["length_km"]>0
    graph[e["a"]].add(e["b"]);graph[e["b"]].add(e["a"])
for t in tiles.values():
    if t.get("depth_m") is not None:
        eq(t["volume_m3"],t["area"]*1e6*t["depth_m"])
        if t["oxygenated_depth_m"] is not None:
            assert 0<=t["oxygenated_depth_m"]<=t["depth_m"]
            eq(t["oxygenated_volume_m3"],t["area"]*1e6*t["oxygenated_depth_m"])
        if t["productive_depth_m"] is not None:
            assert 0<=t["productive_depth_m"]<=t["depth_m"]
            eq(t["productive_volume_m3"],t["area"]*1e6*t["productive_depth_m"])
for x in g["marine_checks"]:
    eq(x["required_area_km2"],x["mapped_area_km2"])
    assert x["productive_50m_screen"] and all(z["volume_screen"] for z in x["density_screens"])
    assert not x["actual_nursery_and_feeding_access_verified"]
for c in g["cave"]:
    eq(c["volume_m3"],c["floor_m2"]*c["height_m"]);eq(c["airflow_m3_s"],c["inlet_m2"]*c["inlet_velocity_m_s"])
    eq(area(c["footprint"])*1e6,c["floor_m2"],1e-6)
    assert contain(c["footprint"],tiles[c["host_tile"]]["box"])
# Cross-habitat flow and actual unused labour verification.
A={x["id"]:x for x in l["accounts"]};acs={a["id"]:a for a in l["access"]}
cross=C.defaultdict(lambda:[0.]*8)
for i,per in enumerate(l["periods"]):
    ds={d["id"]:d for d in per["demands"]};acc_use=C.Counter()
    for tr in per["allocations"]+per["transfers"]:
        src=A[tr["account_id"]] if "account_id" in tr else A[tr["from"]]
        dst=ds[tr["demand_id"]] if "demand_id" in tr else A[tr["to"]]
        if src["habitat_id"]!=dst["habitat_id"] and tr["amount"]>0:
            cross[src["habitat_id"],dst["habitat_id"],src["resource_id"]][i]+=tr["amount"];acc_use[tr["access_id"]]+=tr["amount"]
    for aid,q in acc_use.items():
        if acs[aid]["capacity_per_period"] is not None:assert q<=acs[aid]["capacity_per_period"]+1e-5
for r in g["cross_habitat_routes"]:
    want=cross.pop((r["source"],r["target"],r["resource"]))
    for a,b in zip(r["amounts"],want):eq(a,b)
assert not cross
for r in g["farm_freight"]:
    f=farm[r["owner"]]
    for i,q in enumerate(r["quarters"]):
        p=l["periods"][i];slack=sum(x["amount"] for s in p["stocks"] if A[s["id"]]["scope"]==r["owner"] and A[s["id"]]["resource_id"]=="RES:ag_worker_day" for x in s["losses"] if x["reason"]=="unused seasonal worker-days")
        eq(q["unused_worker_days"],slack)
        eq(q["road_maintenance_days"],10*f["track_length_upper_km"]/4)
        eq(q["total_service_days"],max(q["booked_freight_days"],q["local_cart_days"])+q["fixed_extra_days"]+q["road_maintenance_days"]+q["cart_maintenance_days"])
        eq(q["labour_gap"],workgap(q["total_service_days"],q["booked_freight_days"],slack))
# Explicitly reject duplicate area and interval, changed identities and
# excessive local use of the same finite labour/resource capacity.
reject(lambda:nonoverlap([[0,0,1,1],[.5,.5,1,1]]))
reject(lambda:intervals([(0,.6),(.5,1)],0,1))
reject(lambda:intervals([(0,.4),(.5,1)],0,1))
reject(lambda:identity(next(iter(p0.values())),{**next(iter(p0.values())),"quantity":-1}))
def finite_budget(uses,cap):assert sum(uses)<=cap
reject(lambda:finite_budget([6,5],10))
reject(lambda:finite_budget([4,4],7))
assert workgap(12,4,5)==3
print(("V120y reused geometry" if R17 else "V120x reused geometry" if R16 else "V120w reused geometry" if R15 else "V120v reused geometry" if R14 else "V120u independent")+" PASS: exclusive claims, spherical/planar geometry, herd/pride identity, adjacency, volume, cross flows and labour; six negative fixtures PASS. Physical feasibility NOT certified.")
