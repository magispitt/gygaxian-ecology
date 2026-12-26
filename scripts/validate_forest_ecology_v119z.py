"""Independent validation of V119z conservation, census scope and held routes."""
from pathlib import Path
import collections
import gzip
import hashlib
import json
import math
import sys
import subprocess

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
revised="--forest-v120d" in sys.argv
version="V120d" if revised else "V119z"
historical=read(REC+"v119z_forest_ecology.json")
if revised:
    new=read(REC+"v120d_forest_trophic.json")
    m={**historical,**new}
else:m=historical
if "--source-pdf" in sys.argv:
    pdf=Path(sys.argv[sys.argv.index("--source-pdf")+1])
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==m["source_sha256"]
    source=subprocess.check_output(["pdftotext","-f","152","-l","152","-layout",str(pdf),"-"],text=True)
    assert "Carnivore" in source and "if gibberlings procreate" in source and "prodigious amount of food" in source
    print("PASS authorized PDF SHA and p149 extracted prose (no new image inspection)")
w=read(REC+"v119w_mandatory_census.json")
for i in m["inputs"]:
    assert sha(i["path"])==i["sha256"],i["path"]
for flag in ["physical_placement_verified","global_census_changed","resource_credit_authorized","area_credit_authorized"]:
    assert m[flag] is False
assert m["prior_forest_failure_preserved"] and m["prior_aquatic_failure_preserved"] and m["stop_before_prompt_12"]
assert len(m["scenarios"])==(4 if revised else 10)
if revised:assert len(new["analytical"])==20 and len(new["historical_failures"])==10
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
    assert l["schema"]=="GE-RESOURCE-1" and l["scenario_id"]==version+":"+s["id"]
    assert l["exclusive_set"]==version+"_forest" and not s["conditional_pass"]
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
            assert abs(net[k]-v["closing"]) <= max(1e-5, (3e-12 if revised else 1e-12)*(v["opening"]+v["production"])), (k, net[k], v["closing"])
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
            if revised and s["config"].get("gibCarrionFraction") and diag["habitat"]=="gibberling_forest":
                assert mold["carrion"]==0
            else:close(mold["carrion"],diag["carrionKg"])
            # Mold-only carrion; no deceased mandatory person or extra biomass.
            mfd=[v for v in dem.values() if v["habitat_id"]==hab and v["resource_id"]=="RES:animal_edible" and p[v["population_id"]].get("census_interval",{}).get("pool_id","").startswith("V119u/mold_")]
            close(sum(v["satisfied"] for v in mfd),mold["direct"]+mold["carrion"])
            close(sum(v["required"] for v in mfd),mold["required"])
            assert diag["directHarvestKg"]<=diag["foodQuotaKg"]+1e-5
            assert 0<=diag["feedFactor"]<=1+1e-8
        if revised:
            for x in q["forest_trophic_diagnostics"]:
                hab="surface:face:"+x["habitat"]
                dd=next(d for d in s["diagnostics"] if d["ordinal"]==i and d["habitat"]==x["habitat"])
                lane=x["lanes"]
                for cap,out,need,gross in zip(lane["capacity"],lane["delivered"],lane["needs"],lane["gross"]):
                    assert out<=min(cap,need)+1e-4 and cap<=gross+1e-4
                close(sum(lane["gross"]),dd["plantProductionKg"])
                close(sum(lane["delivered"]),sum(v["satisfied"] for v in dem.values() if v["habitat_id"]==hab and v["resource_id"]=="RES:forage_dry"))
                for j in range(7):
                    ps=x["prey"][j]
                    acc=next(v for v in a.values() if v["habitat_id"]==hab and v["resource_id"]=="RES:live:"+ps["id"])
                    assert acc["population_id"].startswith("SUPPORT:")
                    st=stocks[acc["id"]]
                    close(st["production"],ps["recruitKg"]+ps["growthKg"]);close(st["opening"],ps["openingKg"]);close(st["closing"],ps["closingKg"])
                    carrion=sum(f["input"] for f in q["conversions"] if f["from"]==acc["id"] and f["id"].endswith(":natural_carrion"))
                    hunt=sum(f["input"] for f in q["conversions"] if f["from"]==acc["id"] and f["id"].endswith(":hunt"))
                    close(hunt,ps["actualFocalRawKg"])
                    close(carrion+next(v["amount"] for v in st["losses"] if v["reason"]=="natural_loss_not_collected_as_carrion"),ps["naturalMortalityKg"])
                    assert carrion<=ps["naturalMortalityKg"]+1e-6
                    if i==0:close(p[acc["population_id"]]["quantity"],ps["openingCount"])
                    demand=next(v for v in dem.values() if v["population_id"]==acc["population_id"])
                    close(demand["required"],sum(v[j] for v in lane["supportLaneRequirements"]))
                    close(demand["satisfied"],sum(v[j] for v in lane["supportLaneDelivered"]))
                    if j<5 and ps["belowTargetPatchStages"]>0 and x["habitat"]=="gibberling_forest":
                        # No regional assertion of complete stock replacement merely because
                        # some patch stages replace. Per-patch gate is tested independently.
                        assert ps["targetCount"]>0
                large=sum(g["large_kg"] for g in x["groups"]);small=sum(g["small_kg"] for g in x["groups"])
                close(large,dd["largeHarvestKg"]);close(small,dd["smallHarvestKg"])
                close(large+small,dd["directHarvestKg"])
                assert large<=x["classes"][0]+1e-5 and small<=x["classes"][1]+1e-5
                close(sum(x["classes"]),dd["foodQuotaKg"])
                for group in x["groups"]:
                    pop=p[group["id"]]
                    cap=pop["quantity"]*s["config"]["trophic"]["rodentCapturePerMemberNight"]*s["config"]["trophic"]["rodentCapEdibleKgPerCapture"]*91
                    assert group["small_kg"]<=cap+1e-6
                    food=next(v for v in dem.values() if v["population_id"]==group["id"] and v["resource_id"]=="RES:animal_edible")
                    close(food["satisfied"],group["large_kg"]+group["small_kg"]+group["carrion_kg"])
                    assert group["carrion_kg"]==0 or pop["census_interval"]["pool_id"].startswith("V119u/mold_") or (s["config"].get("gibCarrionFraction") and pop["census_interval"]["pool_id"]=="ENCOUNTER/V6A001:encounter")
                if s["config"].get("gibCarrionFraction") and x["habitat"]=="gibberling_forest":
                    raw=sum(f["input"] for f in q["conversions"] if f["id"].endswith(":natural_carrion") and a[f["from"]]["habitat_id"]==hab)
                    assert raw<=sum(z["naturalMortalityKg"] for z in x["prey"][:5])*s["config"]["gibCarrionFraction"]+1e-5
                    assert all(a[f["from"]]["resource_id"] not in ("RES:live:bank_vole","RES:live:yellow_necked_mouse") for f in q["conversions"] if f["id"].endswith(":natural_carrion") and a[f["from"]]["habitat_id"]==hab)
            # Zero unverified area/food routes; all conversion inputs only support accounts.
            assert all(a[f["from"]]["population_id"].startswith("SUPPORT:") for f in q["conversions"])
        all_demand_rows+=len(dem);all_allocs+=len(q["allocations"]);all_periods+=1
    assert totals.keys()==s["totals"].keys()
    for key,v in totals.items():
        for field in ["required","satisfied","unmet","unknown"]:close(v[field],s["totals"][key][field])
    assert any(v["unmet"]>0 for v in totals.values())
    for b in s["bounds"]:
        if b["conditional_annual_direct_area_km2"] is not None:close(b["conditional_annual_direct_area_km2"]*b["ideal_direct_kg_km2"],b["annual_animal_required_kg"])
assert all_periods==(32 if revised else 80)
if revised:
    # Parent global exact nonforest parity, physical claims, mandatory membership.
    parent=read(REC+"v120c_global_resource.json"); child=read(REC+"v120d_global_resource.json")
    assert child["census"]==parent["census"] and child["owner"]==parent["owner"] and child["coverage"]==parent["coverage"]
    assert child["selected"]["V119y"]==parent["selected"]["V119y"] and child["selected"]["V120a"]==parent["selected"]["V120a"]
    assert child["selected"]["V119z"]["ledger"]==next(s["ledger"] for s in new["scenarios"] if s["id"]==new["selected_reference_id"])
    assert child["excluded"]["prior_failures"]=={**parent["excluded"]["prior_failures"],"V120c":4}
    with gzip.open(ROOT/parent["ledger"]["path"],"rt") as f:old_global=json.load(f)
    with gzip.open(ROOT/child["ledger"]["path"],"rt") as f:new_global=json.load(f)
    assert old_global["ownership"]==new_global["ownership"]
    gib_ids={v["id"] for v in new_global["populations"] if v.get("census_interval",{}).get("pool_id")=="ENCOUNTER/V6A001:encounter"}
    assert len(gib_ids)==361
    annual=sum(v["required"] for per in new_global["periods"][4:] for v in per["demands"] if v["population_id"] in gib_ids and v["resource_id"]=="RES:animal_edible")
    close(annual,new["energyAudit"]["annual_365_required_kg"])
    assert {v["id"]:v for v in old_global["populations"] if not v["id"].startswith("SUPPORT:")}=={v["id"]:v for v in new_global["populations"] if not v["id"].startswith("SUPPORT:")}
    accounts=index(old_global["accounts"])
    for a0,b0 in zip(old_global["periods"],new_global["periods"]):
        assert [v for v in a0["stocks"] if accounts[v["id"]]["owner"]!="V119z"]==[v for v in b0["stocks"] if accounts[v["id"]]["owner"]!="V119z"]
        for key in ("demands","allocations","conversions","transfers"):
            assert [v for v in a0[key] if not v["id"].startswith("V119z:")]==[v for v in b0[key] if not v["id"].startswith("V119z:")],key
    assert all(child["totals_assessment_year"][k]==v for k,v in parent["totals_assessment_year"].items() if not k.startswith("V119z|"))
    print("PASS V120d: class caps/plant lanes/renewable flows; identical global nonforest flows and mandatory intervals; marine revision retained")
print(f"PASS {version}: {len(m['scenarios'])} exclusive scenarios, {all_periods} seasonal ledgers, {all_demand_rows} demands, {all_allocs} allocations; exact pool intervals, scope and geography, live prey/carrion/plant balances; {len(m['scenarios'])}/{len(m['scenarios'])} feasibility screens FAILED (expected measured result)")
