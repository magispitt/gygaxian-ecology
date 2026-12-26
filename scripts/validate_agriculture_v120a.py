"""Independent V120a replay-artifact gate: census, land, service, living stocks, food."""
from pathlib import Path
import collections, gzip, hashlib, json, math

ROOT=Path(__file__).resolve().parents[1]
REC="research/reconciliation/"
def read(path):
    return json.loads((ROOT/path).read_text())
def sha(path):
    return hashlib.sha256((ROOT/path).read_bytes()).hexdigest()
def exact(rows):
    out={x["id"]:x for x in rows}
    assert len(out)==len(rows)
    return out
def close(a,b,scale=0):
    assert abs(a-b)<=max(1e-5,1e-9*max(abs(a),abs(b),scale)),(a,b,scale)
m=read(REC+"v120a_agriculture.json")
w=read(REC+"v119w_mandatory_census.json")
z=read(REC+"v119z_forest_ecology.json")
y=read(REC+"v119y_aquatic_ecology.json")
prior={p["pool_id"] for p in z["reference_register"]}|{p["id"] for p in y["reference_diet_register"]}
extra=set("S0121 S0122 S0123 S0124 S0197 S0198 S0199 S0200 S0233 S0234 S0235 S0202 S0244 S0277 S0355 S0195 S0325".split())
def candidate(p):
    return p["region"] in ("temperate_land","wemic_steppe") or p["profile"] in extra or p["taxon"]=="GROUP:HUMAN" and not p["id"].startswith("OWNER/")
def scope(p):
    return candidate(p) and p["id"] not in prior and not p["id"].startswith("OWNER/")
base=exact([p for part in w["parts"] if part.get("pools") for p in read(part["path"])["pools"]])
assert set(x["id"] for x in m["reference_register"])=={k for k,v in base.items() if scope(v)}
assert set(x["id"] for x in m["excluded_prior_candidates"])=={k for k,v in base.items() if candidate(v) and k in prior}
assert m["owner"]==w["owner"] and m["all_alternatives"]==[s["id"] for s in w["scenarios"]]
assert m["source_sha256"]==w["source_sha256"]
assert all(not m[k] for k in ("physical_placement_verified","resource_credit_authorized","area_credit_authorized","global_census_changed"))
assert m["prior_forest_aquatic_failures_preserved"] and m["stop_before_prompt_13"]
assert len(m["scenarios"])==13
for p in m["inputs"]: assert sha(p["path"])==p["sha256"],p["path"]
faces=exact(read(REC+"v119r_geographic_constraints.json")["faces"])
ref=exact(m["reference_register"])
assert len(ref)==462 and sum(v["n"] for v in ref.values() if v["stock_class"]=="living_individual")==476375
for k,v in ref.items():
    p=base[k]
    assert (v["n"],v["unit"],v["original_site"],v["original_region"])==(p["n"],p["unit"],p["site"],p["region"])
nr=nd=na=nt=nc=0
for s in m["scenarios"]:
    assert not s["conditional_pass"]
    assert sha(s["ledger"])==s["sha256"]
    with gzip.open(ROOT/s["ledger"],"rt") as f: l=json.load(f)
    assert l["schema"]=="GE-RESOURCE-1" and l["exclusive_set"]=="V120a_agriculture" and l["scenario_id"]=="V120a:"+s["id"]
    p=exact(l["populations"]);h=exact(l["habitats"]);a=exact(l["accounts"]);res=exact(l["resources"]);routes=exact(l["access"])
    assert len({x["stock_key"] for x in a.values()})==len(a)
    actual=base.copy()
    alt=s["config"].get("alt")
    if alt:
        for op in read(m["scope_alternatives"][alt]["patch"])["operations"]:
            if op["op"]=="remove": del actual[op["id"]]
            else: actual[op["id"]]=op["value"]
    expected={k:v for k,v in actual.items() if scope(v)}
    mandatory={k:v for k,v in p.items() if "census_interval" in v}
    assert set(mandatory)==set(expected) and not (set(mandatory)&prior)
    assert not any(k.startswith("OWNER/") for k in mandatory)
    for k,v in mandatory.items():
        b=expected[k]
        assert v["census_interval"]=={"pool_id":k,"start":0,"n":b["n"]}
        assert (v["quantity"],v["original_unit"],v["original_site"],v["original_region"])==(b["n"],b["unit"],b["site"],b["region"])
    assert s["scope_pools"]==len(expected) and s["scope_living"]==sum(v["n"] for v in expected.values() if v["stock_class"]=="living_individual")
    prides=[v for v in mandatory.values() if v["profile"]=="S0470"]
    assert len(prides)==240 and all(v["quantity"]==52 for v in prides)
    assert collections.Counter(v["habitat_id"] for v in prides)=={"surface:face:wemic_range:tribe"+str(i):30 for i in range(8)}
    # Every mandatory buffalo and antelope stays protected; no corresponding live harvest account.
    for k in ("ENCOUNTER/C0100:encounter","ENCOUNTER/C0101:encounter"):
        assert mandatory[k]["quantity"]==294
        assert not any(v["population_id"]==k for v in a.values())
    land=s["land"]
    close(land["face"],faces["temperate_mixed"]["area_sq_mi"]*2.589988110336)
    close(land["human_ringfence"],w["owner"]["human_region_historical_agricultural_reservation_sq_mi"]*2.589988110336)
    close(land["free"],land["crop"]+land["pasture"]+land["wild"])
    close(land["face"],land["free"]+land["human_ringfence"])
    close(sum(v["area_km2"] for k,v in h.items() if k.startswith("surface:face:wemic_range")),land["wemic"])
    close(h["conditional:free_farm"]["area_km2"],land["crop"]+land["pasture"])
    close(h["conditional:free_wild"]["area_km2"],land["wild"])
    assert not any("ringfenced_human" in v["habitat_id"] for v in a.values())
    workers=0;seen=set()
    for x in s["labourProviders"]:
        assert x["pool"] not in seen and x["pool"] in mandatory
        seen.add(x["pool"]);assert x["start"]==0 and 0<=x["workers"]<=x["eligible"]==mandatory[x["pool"]]["quantity"]
        workers+=x["workers"]
    assert workers==s["workers"]
    totals=collections.defaultdict(collections.Counter);old={};flows=set();supportAccounts={v["population_id"]:k for k,v in a.items() if v["population_id"]}
    cfg=s["config"];years=l["model_diagnostics"];assert len(years)==8
    for i,q in enumerate(l["periods"]):
        assert q["ordinal"]==i and q["days"]==91
        d=years[i];stocks=exact(q["stocks"]);dem=exact(q["demands"]);assert stocks.keys()==a.keys()
        net={};use=collections.Counter();fed=collections.Counter();converted=collections.Counter()
        for k,v in stocks.items():
            assert v["production"]>=0 and v["opening"]>=0 and v["closing"]>=0
            if old: close(v["opening"],old[k])
            net[k]=v["opening"]+v["production"]-sum(x["amount"] for x in v["losses"])
        def flow(x):
            assert x["id"] not in flows;flows.add(x["id"])
        def checkroute(x,fr,to,resid,amount):
            r=routes[x["access_id"]]
            assert r["status"] in ("verified","provisional") and (r["from_habitat"],r["to_habitat"],r["resource_id"])==(fr,to,resid)
            use[r["id"]]+=amount
            if r["capacity_per_period"] is not None: assert use[r["id"]]<=r["capacity_per_period"]+1e-5
        for v in q["transfers"]:
            flow(v);fr,to=a[v["from"]],a[v["to"]];assert fr["resource_id"]==to["resource_id"]
            checkroute(v,fr["habitat_id"],to["habitat_id"],fr["resource_id"],v["amount"])
            net[v["from"]]-=v["amount"];net[v["to"]]+=v["amount"]
            if fr["habitat_id"]!=to["habitat_id"]:
                assert cfg["trade"] or to["habitat_id"] not in ("conditional:mountain_settlements","conditional:cold_settlements","conditional:wetland_settlements")
                assert "ringfenced_human" not in fr["habitat_id"]+to["habitat_id"]
        for v in q["conversions"]:
            flow(v);fr,to=a[v["from"]],a[v["to"]]
            assert fr["habitat_id"]==to["habitat_id"] and 0<=v["yield"]<=1
            assert res[fr["resource_id"]]["unit"]=="kg_live_wet"
            assert res[to["resource_id"]]["unit"]=="kg_edible_wet"
            close(v["input"]*v["yield"],v["output"])
            assert fr["population_id"].startswith("SUPPORT:")
            net[v["from"]]-=v["input"];net[v["to"]]+=v["output"];converted[fr["population_id"]]+=v["input"]
        for v in q["allocations"]:
            flow(v);ac,demand=a[v["account_id"]],dem[v["demand_id"]]
            assert ac["resource_id"]==demand["resource_id"] and demand["required"] is not None and v["amount"]>0
            checkroute(v,ac["habitat_id"],demand["habitat_id"],ac["resource_id"],v["amount"])
            net[v["account_id"]]-=v["amount"];fed[v["demand_id"]]+=v["amount"]
        for k,v in stocks.items():close(net[k],v["closing"],v["opening"]+v["production"])
        old={k:v["closing"] for k,v in stocks.items()}
        for k,v in dem.items():
            assert v["habitat_id"]==p[v["population_id"]]["habitat_id"];close(fed[k],v["satisfied"])
            b=totals["|".join((str(i//4),v["habitat_id"],v["resource_id"],"support" if v["population_id"].startswith("SUPPORT:") else "mandatory"))]
            if v["required"] is None:
                assert v["unmet"] is None and v["satisfied"]==0;b["unknown"]+=1
            else:
                close(v["required"],v["satisfied"]+v["unmet"])
                for field in ("required","satisfied","unmet"):b[field]+=v[field]
        # Seasonal service, seed and harvest limit.
        labor=stocks["STOCK:free:labour"]
        close(labor["production"],workers*cfg["days"][i%4]);close(labor["closing"],0)
        close(d["labour_available"],labor["production"])
        laboralloc=sum(v["amount"] for v in q["allocations"] if v["account_id"]=="STOCK:free:labour")
        assert laboralloc<=labor["production"]+1e-5
        close(sum(x["worker_days"] for x in d["transport"]),sum(v["satisfied"] for v in dem.values() if v["resource_id"]=="RES:ag_worker_day" and ":haul:" in v["id"]))
        close(sum(x["dispatched_kg"] for x in d["transport"]),sum(v["amount"] for v in q["transfers"] if a[v["from"]]["habitat_id"]!=a[v["to"]]["habitat_id"]))
        close(sum(x["dispatched_kg"]*cfg["transportLoss"] for x in d["transport"]),sum(x["amount"] for v in stocks.values() for x in v["losses"] if x["reason"]=="transport loss"))
        close(d["cropGrossKg"],stocks["conditional:free_farm/RES:crop_dry"]["production"])
        close(d["cropGrossKg"],d["cropHarvestedHa"]*cfg["cropYield"]*(.6 if cfg["shock"] and i>=4 else 1))
        assert d["cropHarvestedHa"]<=d["cropPlantedHa"]+1e-8 and d["cropPlantedHa"]<=land["crop"]*100*2/3+1e-8
        close(d["seedSownKg"],sum(v["amount"] for v in stocks["STOCK:free:seed"]["losses"] if v["reason"]=="seed sown on cultivated hectares"))
        if i%4==1:close(d["seedSownKg"],d["cropPlantedHa"]*cfg["seedRate"])
        else: assert d["seedSownKg"]==0
        for v in d["herds"]:
            assert v["id"] in supportAccounts
            x=stocks[supportAccounts[v["id"]]]
            close(x["closing"],v["closing_biomass_kg"])
            close(converted[v["id"]],v["harvest_raw_kg"])
            close(sum(k["amount"] for k in x["losses"] if "competing predator" in k["reason"]),v.get("competing_raw_kg",0))
            assert v["harvest_raw_kg"]+v.get("competing_raw_kg",0)<=v["year_quota_raw_kg"]*[.2,.3,.3,.2][i%4]+1e-4
            event=v["opening_stage_event"]
            if i%4==0:
                close(x["production"],event["production"]);close(event["natural"],sum(k["amount"] for k in x["losses"] if k["reason"]=="annual natural mortality"))
                if event["targetGapA"]>1e-7 or event["targetGapY"]>1e-7:assert v["year_quota_raw_kg"]==0
            else: assert x["production"]==0
        nr+=1;nd+=len(dem);na+=len(q["allocations"]);nt+=len(q["transfers"]);nc+=len(q["conversions"])
    assert totals.keys()==s["totals"].keys()
    for k,v in totals.items():
        for f in ("required","satisfied","unmet","unknown"):close(v[f],s["totals"][k][f])
    assert any(v["unmet"]>0 for v in totals.values()) or any(v["unknown"]>0 for v in totals.values())
    b=s["bounds"]; close(b["wemic_required_kg"],sum(x["required"] for d in years[4:] for x in d["wstats"]))
    close(b["wemic_delivered_kg"],sum(x["delivered"] for d in years[4:] for x in d["wstats"]))
    close(b["wemic_potential_kg"],sum(x["potential_direct"] for d in years[4:] for x in d["wstats"]))
    if b["wemic_ideal_area_km2"] is not None:close(b["wemic_ideal_area_km2"]*b["wemic_potential_kg"],land["wemic"]*b["wemic_required_kg"])
assert nr==104
print(f"PASS V120a: 13 exclusive scenarios, {nr} seasonal ledgers, {nd} demands, {na} allocations, {nt} transfers, {nc} conversions; exact census/land, labour, seed, stage and transport reconciliation; 13/13 conditional feasibility failures retained.")
