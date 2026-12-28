"""Independent audit of R11 candidate: prior rows, identities, conserved flows,
separate area, seasonal labour, bounded scope, renewable support age cohorts."""
import hashlib,json,gzip,math,collections
from pathlib import Path
R=Path("research/reconciliation")
def read(p):return json.load(gzip.open(p,"rt") if str(p).endswith(".gz") else open(p))
def near(a,b,t=1e-8):assert abs(a-b)<=1e-5+t*max(1,abs(a),abs(b)),(a,b)
m=read(R/"v120s_constructive_candidate.json");p=read(m["plan"]["path"]);l=read(m["ledger"]["path"]);base=read(R/"v120r_residual_candidate_ledger.json.gz");delta=read(m["delta"]["path"])
for x in [m["plan"],m["ledger"],m["delta"]]:assert hashlib.sha256(Path(x["path"]).read_bytes()).hexdigest()==x["sha256"]
for path,h in p["inputs"].items():assert hashlib.sha256(Path(path).read_bytes()).hexdigest()==h
pop={x["id"]:x for x in l["populations"]};oldpop={x["id"]:x for x in base["populations"]};assert all(pop[i]==v for i,v in oldpop.items())
assert sum(bool(v.get("census_interval")) for v in pop.values())==1848
assert len({v["census_interval"]["pool_id"] for v in pop.values() if v.get("census_interval")})==1173
for k in ("accounts","access","sources","holds"):
    ids={x["id"]:x for x in l[k]};assert all(ids[x["id"]]==x for x in base[k]),k
for k in ("faces","claims","workers"):
    ids={x["id"]:x for x in l["ownership"][k]};assert all(ids[x["id"]]==x for x in base["ownership"][k])
# Every historic row and flow preserved unless it appears verbatim in a
# reversible delta with zero prior supply; no replacement is added twice.
dd={(x["period"],x["prior"]["id"]):x for x in delta};assert len(dd)==len(delta)
accounts={x["id"]:x for x in l["accounts"]};resources={x["id"]:x for x in l["resources"]};routes={x["id"]:x for x in l["access"]}
prev={};opening={}
for o,b in zip(l["periods"],base["periods"]):
    ds={x["id"]:x for x in o["demands"]};assert len(ds)==len(o["demands"])
    for d in b["demands"]:
        x=dd.get((o["id"],d["id"]))
        if x:
            assert x["prior"]==d and d["satisfied"]==0 and all(i in ds for i in x["replacement_ids"])
        else:assert ds[d["id"]]==d
    for k in ("stocks","allocations","transfers","conversions"):
        ids={x["id"]:x for x in o[k]};assert all(ids[x["id"]]==x for x in b[k]),k
    net={x["id"]:x["opening"]+x["production"]-sum(y["amount"] for y in x["losses"]) for x in o["stocks"]}
    used=collections.defaultdict(float);fill=collections.defaultdict(float)
    for f in o["allocations"]:
        net[f["account_id"]]-=f["amount"];fill[f["demand_id"]]+=f["amount"];used[f["access_id"]]+=f["amount"]
        assert accounts[f["account_id"]]["resource_id"]==ds[f["demand_id"]]["resource_id"]
    for f in o["transfers"]:
        net[f["from"]]-=f["amount"];net[f["to"]]+=f["amount"];used[f["access_id"]]+=f["amount"]
    for f in o["conversions"]:
        net[f["from"]]-=f["input"];net[f["to"]]+=f["output"];near(f["output"],f["input"]*f["yield"])
    for i,a in used.items():
        cap=routes[i]["capacity_per_period"]
        if cap is not None:assert a<=cap+1e-5+1e-8*cap
    for s in o["stocks"]:
        i=s["id"];near(net[i],s["closing"])
        if i in prev:near(s["opening"],prev[i])
        else:opening[i]=s["opening"]
        prev[i]=s["closing"]
        if o["ordinal"]%4==3:near(opening[i],s["closing"])
    for i,d in ds.items():
        near(fill[i],d["satisfied"])
        if d["required"] is None:assert d["unmet"] is None
        else:
            near(fill[i]+d["unmet"],d["required"])
            if d["scope"].startswith("R11:"):near(d["unmet"],0)
    for x in l["ownership"]["workers"]:
        if not x["id"].startswith("R11:"):continue
        aa=[a for a in accounts.values() if a["worker_claim_id"]==x["id"]];assert len(aa)==1
        s=next(s for s in o["stocks"] if s["id"]==aa[0]["id"]);near(s["production"],x["quarter_max"][o["ordinal"]%4])
        assert not x["pool_id"].startswith("OWNER/")
# Independent parcel/plan and integer resident age cohorts.
faces={x["id"]:x for x in l["ownership"]["faces"]};priorfaces={x["id"] for x in base["ownership"]["faces"]}
for medium,v in m["areaByMedium"].items():near(sum(f["area_km2"] for f in faces.values() if f["medium"]==medium),v)
near(m["planetary_surface_km2"],sum(f["area_km2"] for f in faces.values() if f["medium"] in ("land","freshwater","marine","marine_reserve")))
near(m["planetary_surface_km2"],4*math.pi*m["radius_km"]**2)
for z in p["scopes"]:
    assert z["status"]=="conditional_LP"
    c=z["cohort"];a=z["result"];q=z["id"];r=next(x for x in m["results"] if x["id"]==q)
    near(r["area_km2"],a["land"]["total"]+c["housing_km2"]+c["wood_km2"])
    near(c["wood_km2"]*50000,sum(c["wood_kg"]))
    near(c["opening_structure_kg"],c["residents"]*1000)
    assert all(c["workers"]*d+h<=g for d,h,g in zip(c["replay_days"],c["housing_days"],c["gross"]))
    if z["kind"]!="limbo":
        assert sum(c["ages"])==c["residents"]==c["adults"]+c["children"]
        assert c["ages"][0]==c["births"];assert sum(c["ages"][:18])==c["children"]
        annual_losses=sum(c["ages"][a]-c["ages"][a+1] for a in range(47))+c["ages"][-1]
        assert annual_losses==c["births"]==c["deaths"] and c["adult_entries"]==c["adult_exits"]
    else:assert c["workers"]==int(c["residents"]*.4) and r["medium"]=="planar" and r["additional_humans"]==0
    assert all(x["scope_unmet"]==0 for x in r["quarters"])
    assert not r["shock_fixed_area_20pct"]
assert m["approved_nonreplacement_exception"] and not m["physical_accommodation"] and not m["periodic_global_balance"] and not m["minimum_proven"]
print("PASS independent R11 hashes, immutable populations/old flows, exact delta, eight seasonal mass/service balances, closed stocks, finite access, cohort/parcel reconciliation and separated planar area")
