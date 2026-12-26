"""Independent M3 Prompt 10 checks; no claim of ecological feasibility."""
import collections
import gzip
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REC = ROOT / "research/reconciliation"
def read(path):
    return json.loads((ROOT / path).read_text())
def sha(path):
    return hashlib.sha256((ROOT / path).read_bytes()).hexdigest()
def near(a, b):
    assert math.isclose(a, b, rel_tol=1e-8, abs_tol=1e-5), (a,b)
def ix(items):
    result = {x["id"]: x for x in items}
    assert len(result) == len(items)
    return result

d = read("research/reconciliation/v119y_aquatic_ecology.json")
w = read("research/reconciliation/v119w_mandatory_census.json")
for p in d["inputs"]:
    assert sha(p["path"]) == p["sha256"], p["path"]
for key in ["physical_placement_verified", "resource_credit_authorized", "area_credit_authorized", "global_census_changed"]:
    assert d[key] is False
assert d["prior_forest_diagnosis_preserved"] is True
pools = ix([x for p in w["parts"] if "pools" in p for x in read(p["path"])["pools"]])
alt = pools.copy()
for op in read("research/reconciliation/v119w_alternative_whales_two_oceans_distinct_pools_1.json")["operations"]:
    if op["op"] == "remove":
        del alt[op["id"]]
    else:
        alt[op["id"]] = op["value"]
ref = ix(d["reference_diet_register"])
assert all(p["n"] == pools[k]["n"] and p["region"] == pools[k]["region"] and p["site"] == pools[k]["site"] for k,p in ref.items())
assert {k for k,p in pools.items() if p["region"] in ["ocean","cold_ocean","freshwater","UNASSIGNED_HABITAT_CONFLICT"]} <= ref.keys()
alt_ref = ref.copy()
for k in d["whale_alternative_diet_changes"]["remove_ids"]:
    del alt_ref[k]
alt_ref.update(ix(d["whale_alternative_diet_changes"]["upserts"]))
assert sum(p["n"] for p in ref.values() if p["stock_class"]=="living_individual") == 74370
assert sum(p["n"] for p in alt_ref.values() if p["stock_class"]=="living_individual") == 74814
for registry in [ref,alt_ref]:
    common = next(p for p in registry.values() if p["profile"]=="S0471")
    members = [i for s in common["diet_subgroups"] for i in range(s["start"],s["start"]+s["n"])]
    assert sorted(members) == list(range(common["n"]))
    assert sum(s["n"] for s in common["diet_subgroups"] if s["type"]=="sperm_analogue")==8
assert next(p for p in ref.values() if p["profile"]=="C0036")["h"]=="cold_freshwater_unallocated"
assert all(p["h"]=="S0392_conflict" for p in ref.values() if p["profile"]=="S0392")
rows=periods=allocs=transfers=0
for r in d["scenario_results"]:
    assert sha(r["ledger"])==r["sha256"]
    with gzip.open(ROOT / r["ledger"], "rt") as f:
        l=json.load(f)
    assert l["schema"]=="GE-RESOURCE-1" and l["scenario_id"]==r["id"]
    assert l["exclusive_set"]=="V119y-aquatic" and not r["conditional_pass"]
    p=ix(l["populations"]);a=ix(l["accounts"]);h=ix(l["habitats"]);res=ix(l["resources"]);routes=ix(l["access"])
    expected=alt_ref if r["id"]=="whales_two_oceans_distinct" else ref
    base=alt if r["id"]=="whales_two_oceans_distinct" else pools
    mandatory={k:v for k,v in p.items() if not k.startswith("SUPPORT:")}
    assert set(mandatory)==set(expected)
    for k,v in mandatory.items():
        assert v["quantity"]==base[k]["n"] and v["census_unit"]==base[k]["unit"]
        assert v["original_region"]==base[k]["region"] and v["original_site"]==base[k]["site"]
        if base[k]["stock_class"]=="living_individual": assert v["unit"]=="individual"
    assert len({v["stock_key"] for v in a.values()})==len(a)
    for habitat in h.values():
        if habitat["productive"]:
            assert 0<=habitat["productive_volume_m3"]<=habitat["usable_volume_m3"]<=habitat["total_volume_m3"]
            near(habitat["area_km2"]*1e6*habitat["depth_m"],habitat["total_volume_m3"])
            near(habitat["area_km2"]*1e6*habitat["oxygenated_depth_m"],habitat["usable_volume_m3"])
    assert h["cold_freshwater_unallocated"]["area_km2"] is None and h["S0392_conflict"]["area_km2"] is None
    assert h["marine_reserve"]["area_km2"]==d["inherited_area_km2"]["marine_unassigned_reserve"]
    assert not any(v["habitat_id"] in ["marine_reserve","S0392_conflict","cold_freshwater_unallocated","unassigned_aquatic"] for v in a.values())
    for region in ["ocean","cold_ocean","freshwater"]:
        near(sum(h["area_km2"] for h in l["habitats"] if h["region_id"]==region and h["productive"]),d["inherited_area_km2"][region]*r["parameters"]["area"])
    if r["seal"]:
        s=r["seal"];near(sum(z["n"] for z in s["age_stocks"]),s["n"])
        near(sum(z["n"]*z["mass_kg"] for z in s["age_stocks"]),s["mass"])
        near(s["gross_renewal"]-s["natural_loss"],s["harvest_live"])
        near(s["n"]*3.6*365,s["fish"])
        assert s["id"] not in base
    closing={}; seen=set(); totals=collections.defaultdict(lambda:collections.Counter())
    for i,q in enumerate(l["periods"]):
        assert q["ordinal"]==i
        stocks=ix(q["stocks"]);dem=ix(q["demands"]);net={};fill=collections.Counter();used=collections.Counter()
        assert stocks.keys()==a.keys()
        for k,s in stocks.items():
            if closing:near(s["opening"],closing[k])
            net[k]=s["opening"]+s["production"]-sum(x["amount"] for x in s["losses"])
        for f in [*q["conversions"],*q["transfers"],*q["allocations"]]:
            assert f["id"] not in seen;seen.add(f["id"])
        for f in q["conversions"]:
            assert a[f["from"]]["habitat_id"]==a[f["to"]]["habitat_id"]
            assert 0<=f["yield"]<=1
            near(f["output"],f["input"]*f["yield"])
            net[f["from"]]-=f["input"];net[f["to"]]+=f["output"]
        for f in q["transfers"]:
            fr,to=a[f["from"]],a[f["to"]];route=routes[f["access_id"]]
            assert fr["resource_id"]==to["resource_id"]==route["resource_id"]
            assert fr["habitat_id"]==route["from_habitat"] and to["habitat_id"]==route["to_habitat"]
            used[route["id"]]+=f["amount"]
            net[f["from"]]-=f["amount"];net[f["to"]]+=f["amount"]
        for f in q["allocations"]:
            s=a[f["account_id"]];v=dem[f["demand_id"]];route=routes[f["access_id"]]
            assert s["resource_id"]==v["resource_id"]==route["resource_id"]
            assert s["habitat_id"]==route["from_habitat"] and v["habitat_id"]==route["to_habitat"]
            assert v["required"] is not None
            net[f["account_id"]]-=f["amount"];fill[v["id"]]+=f["amount"];used[route["id"]]+=f["amount"]
        for k,v in used.items():
            assert routes[k]["status"] in ["provisional","verified"]
            cap=routes[k]["capacity_per_period"]
            assert cap is None or v<=cap+1e-5
        for k,s in stocks.items():
            near(net[k],s["closing"]);assert s["closing"]>=0
        closing={k:v["closing"] for k,v in stocks.items()}
        for k,v in dem.items():
            assert v["population_id"] in p and p[v["population_id"]]["habitat_id"]==v["habitat_id"]
            near(fill[k],v["satisfied"])
            b=totals[f'{i//4+1}|{v["habitat_id"]}|{v["resource_id"]}']
            if v["required"] is None:
                assert v["unmet"] is None and not fill[k]
                b["unknown_rows"]+=1
            else:
                near(v["required"],v["satisfied"]+v["unmet"])
                for field in ["required","satisfied","unmet"]:b[field]+=v[field]
        rows+=len(dem);periods+=1;allocs+=len(q["allocations"]);transfers+=len(q["transfers"])
    assert totals.keys()==r["by_year_habitat_resource"].keys()
    for k,b in totals.items():
        for field in ["required","satisfied","unmet","unknown_rows"]:near(b[field],r["by_year_habitat_resource"][k][field])
    assert any(b["unmet"]>0 for b in totals.values())
    for b in r["production_bounds"]:
        for k,v in b["necessary_area_km2_by_food"].items():
            if v is not None and b["optimistic_yield_kg_km2"][k]>0:near(v*b["optimistic_yield_kg_km2"][k],b["required_kg"][k])
    assert all(b["allocated_area_km2"] is None for b in r["held_bounds"])
assert len(d["scenario_results"])==12
assert d["scenario_results"][0]["seal"]["n"]>1.8e6
assert next(r for r in d["scenario_results"] if r["id"]=="low_seal_survival")["seal_stationary_failed"]
print(f"PASS V119y: 12 exclusive scenarios, {periods} seasonal ledgers, {rows} demands, {allocs} allocations, {transfers} migration transfers; exact census membership, conservation, source hashes, physical volume and holds; 12/12 feasibility screens FAILED (expected measured result)")
