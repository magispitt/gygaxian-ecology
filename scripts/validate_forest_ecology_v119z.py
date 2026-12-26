"""Independent validation of V119z conservation, census scope and held routes."""
from pathlib import Path
import collections
import gzip
import hashlib
import json
import math

ROOT = Path(__file__).resolve().parents[1]
REC = "research/reconciliation/"
def read(path):
    return json.loads((ROOT / path).read_text())
def sha(path):
    return hashlib.sha256((ROOT / path).read_bytes()).hexdigest()
def close(a,b):
    assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-5),(a,b)
def index(rows):
    result={r["id"]:r for r in rows}
    assert len(result)==len(rows)
    return result
def scope(p):
    return p["region"] in ("forest","warm_land") or p["id"]=="ENCOUNTER/V6A001:encounter"
m=read(REC+"v119z_forest_ecology.json")
w=read(REC+"v119w_mandatory_census.json")
for i in m["inputs"]:
    assert sha(i["path"])==i["sha256"],i["path"]
for flag in ["physical_placement_verified","global_census_changed","resource_credit_authorized","area_credit_authorized"]:
    assert m[flag] is False
assert m["prior_forest_failure_preserved"] and m["prior_aquatic_failure_preserved"] and m["stop_before_prompt_12"]
assert len(m["scenarios"])==10
base=index([p for part in w["parts"] if part.get("pools") for p in read(part["path"])["pools"]])
ref={p["pool_id"]:p for p in m["reference_register"]}
assert set(ref)=={k for k,p in base.items() if scope(p)}
assert len(ref)==84 and sum(p["n"] for p in ref.values())==109397
for p in ref.values():
    b=base[p["pool_id"]]
    assert (p["n"],p["original_site"],p["original_region"])==(b["n"],b["site"],b["region"])
cases=read(REC+"v119u_membership_cases_4.json")["cases"]
cases=[c for c in cases if c["family"] in ("mold_scope","thorny")]
for c in m["mold_scope_cases"]:
    case=next(x for x in cases if x["id"]==c["case_id"])
    assert sum(p["n"] for p in case["pools"])==c["n"]==sum(c["hd_counts"])
assert {c["n"] for c in m["mold_scope_cases"]}=={300,345,45000,49536}
assert {p["profile"] for p in m["external_fungal_associates"]}=={"S0153","V6A006","S0330"}
faces=index(read(REC+"v119r_geographic_constraints.json")["faces"])
all_demand_rows=all_allocs=all_periods=0
for s in m["scenarios"]:
    path=s["ledger"]
    assert sha(path)==s["sha256"]
    with gzip.open(ROOT/path,"rt") as f:
        l=json.load(f)
    assert l["schema"]=="GE-RESOURCE-1" and l["scenario_id"]=="V119z:"+s["id"]
    assert l["exclusive_set"]=="V119z_forest" and not s["conditional_pass"]
    original=base.copy()
    alt=s["config"].get("alt")
    if alt:
        for op in read(m["v119w_alternative_deltas"][alt]["patch"])["operations"]:
            if op["op"]=="remove": del original[op["id"]]
            else: original[op["id"]]=op["value"]
    expected={k:v for k,v in original.items() if scope(v)}
    p=index(l["populations"]);a=index(l["accounts"]);h=index(l["habitats"]);res=index(l["resources"]);routes=index(l["access"])
    intervals=collections.defaultdict(list)
    for v in p.values():
        if v["id"].startswith("SUPPORT:"):
            assert "census_interval" not in v
            assert v["role"].startswith(("additional_","conditional_"))
            continue
        i=v["census_interval"];b=expected[i["pool_id"]]
        assert v["quantity"]==i["n"] and v["original_site"]==b["site"]
        intervals[i["pool_id"]].append((i["start"],i["n"]))
        assert v["original_region"]==b["region"]
    assert intervals.keys()==expected.keys()
    for k,spans in intervals.items():
        end=0
        for start,n in sorted(spans):
            assert start==end and n>0,(k,start,end,n)
            end+=n
        assert end==expected[k]["n"],k
    assert s["scope_pools"]==len(expected) and s["scope_living"]==sum(v["n"] for v in expected.values())
    gib=sorted(intervals["ENCOUNTER/V6A001:encounter"])
    assert [n for _,n in gib]==list(range(40,401))
    for c in cases:
        for g in c.get("groups",[]):
            for slot in g["slots"]:
                pool=c["id"]+"/"+slot["pool"]
                if pool in expected:
                    assert (slot["start"],slot["n"]) in intervals[pool],(c["id"],g["id"])
    assert len({v["stock_key"] for v in a.values()})==len(a)
    for key,v in h.items():
        if key.startswith("surface:face:"):
            close(v["area_km2"],faces[key.split(":")[-1]]["area_sq_mi"]*2.589988110336)
        else:
            assert v["area_km2"] is None
    for c in s["compartments"]:
        close(c["wild_area_km2"],c["area_km2"]*(1-c["crop_fraction"]))
        assert c["crop_fraction"]>=0 and c["crop_fraction"]<1
        close(c["area_km2"],m["reference_areas_km2"][c["id"]])
    assert not any(v["habitat_id"]=="conditional:forest_unassigned" for v in a.values())
    old={};flows=set();totals=collections.defaultdict(collections.Counter)
    for i,q in enumerate(l["periods"]):
        assert q["ordinal"]==i and q["days"]==91
        stocks=index(q["stocks"]);dem=index(q["demands"])
        assert stocks.keys()==a.keys()
        net={};filled=collections.Counter()
        for k,v in stocks.items():
            if old: close(v["opening"],old[k])
            assert v["production"]>=0
            net[k]=v["opening"]+v["production"]-sum(x["amount"] for x in v["losses"])
        assert not q["transfers"],"No verified forest/warm-land or underground transfer"
        converted=collections.Counter()
        for f in q["conversions"]:
            assert f["id"] not in flows;flows.add(f["id"])
            fr,to=a[f["from"]],a[f["to"]]
            assert fr["habitat_id"]==to["habitat_id"]
            assert res[fr["resource_id"]]["unit"]=="kg_live_wet" and to["resource_id"]=="RES:animal_edible"
            close(f["output"],f["input"]*f["yield"])
            assert 0<f["yield"]<=1
            net[f["from"]]-=f["input"];net[f["to"]]+=f["output"]
            converted[(fr["habitat_id"],"carrion" if f["id"].endswith(":natural_carrion") else "hunt")]+=f["output"]
        for f in q["allocations"]:
            assert f["id"] not in flows;flows.add(f["id"])
            acc=a[f["account_id"]];v=dem[f["demand_id"]];route=routes[f["access_id"]]
            assert route["status"] in ("verified","provisional")
            assert acc["habitat_id"]==route["from_habitat"]==route["to_habitat"]==v["habitat_id"]
            assert acc["resource_id"]==v["resource_id"]==route["resource_id"]
            assert v["required"] is not None and f["amount"]>0
            net[f["account_id"]]-=f["amount"];filled[v["id"]]+=f["amount"]
        for k,v in stocks.items():
            assert abs(net[k]-v["closing"]) <= max(1e-5, 1e-12*(v["opening"]+v["production"])), (k, net[k], v["closing"])
            assert v["closing"]>=0
        old={k:v["closing"] for k,v in stocks.items()}
        for k,v in dem.items():
            assert p[v["population_id"]]["habitat_id"]==v["habitat_id"]
            close(filled[k],v["satisfied"])
            if v["habitat_id"]=="conditional:forest_unassigned":assert v["satisfied"]==0
            b=totals["|".join((str(i//4),v["habitat_id"],v["resource_id"],"support" if v["population_id"].startswith("SUPPORT:") else "mandatory"))]
            if v["required"] is None:
                assert v["unmet"] is None and v["satisfied"]==0
                b["unknown"]+=1
            else:
                close(v["required"],v["satisfied"]+v["unmet"])
                for field in ["required","satisfied","unmet"]:b[field]+=v[field]
        for diag in (d for d in s["diagnostics"] if d["ordinal"]==i):
            hab="surface:face:"+diag["habitat"]
            close(converted[hab,"hunt"],diag["directHarvestKg"])
            close(converted[hab,"carrion"],diag["carrionKg"])
            mold=diag["moldHuntSummary"]
            close(mold["carrion"],diag["carrionKg"])
            # Mold-only carrion; no deceased mandatory person or extra biomass.
            mfd=[v for v in dem.values() if v["habitat_id"]==hab and v["resource_id"]=="RES:animal_edible" and p[v["population_id"]].get("census_interval",{}).get("pool_id","").startswith("V119u/mold_")]
            close(sum(v["satisfied"] for v in mfd),mold["direct"]+mold["carrion"])
            close(sum(v["required"] for v in mfd),mold["required"])
            assert diag["directHarvestKg"]<=diag["foodQuotaKg"]+1e-5
            assert 0<=diag["feedFactor"]<=1+1e-8
        all_demand_rows+=len(dem);all_allocs+=len(q["allocations"]);all_periods+=1
    assert totals.keys()==s["totals"].keys()
    for key,v in totals.items():
        for field in ["required","satisfied","unmet","unknown"]:close(v[field],s["totals"][key][field])
    assert any(v["unmet"]>0 for v in totals.values())
    for b in s["bounds"]:
        if b["conditional_annual_direct_area_km2"] is not None:close(b["conditional_annual_direct_area_km2"]*b["ideal_direct_kg_km2"],b["annual_animal_required_kg"])
assert all_periods==80
print(f"PASS V119z: 10 exclusive scenarios, {all_periods} seasonal ledgers, {all_demand_rows} demands, {all_allocs} allocations; exact pool intervals, scope and geography, live prey/carrion/plant balances; 10/10 feasibility screens FAILED (expected measured result)")
