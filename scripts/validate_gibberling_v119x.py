#!/usr/bin/env python3
"""Independent, read-only V119x artifact/identity/resource check (not feasibility)."""
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REC = ROOT / "research/reconciliation"

def read(path):
    return json.loads((ROOT / path).read_text())
def digest(path):
    return hashlib.sha256((ROOT / path).read_bytes()).hexdigest()
def eq(a, b):
    assert math.isclose(a, b, rel_tol=1e-9, abs_tol=0.005), (a, b)

m = read("research/reconciliation/v119x_gibberling_ecology.json")
w = read(m["common"]["census_ref"])
assert m["version"] == "V119x" and m["common"]["schema"] == "GE-RESOURCE-1"
assert not m["area_credit_authorized"] and not m["resource_credit_authorized"]
assert not m["additional_ecological_support_census_credit"]
assert m["physical_placement_verified"] == 0
for path, sha in m["inputs"].items():
    assert digest(path) == sha, path
members = m["members"]
assert [row["n"] for row in members] == list(range(40, 401))
start = 0
for row in members:
    assert row["start"] == start and row["id"] == f"V6A001:encounter:{row['n']}"
    assert row["pool_id"] == m["census"]["pool"]["id"]
    start += row["n"]
assert start == m["census"]["pool"]["n"] == 79420
assert len(m["census"]["alternative_scenarios"]) == len(w["scenarios"]) == 13
assert m["census"]["no_census_adjustment"]
assert m["census"]["unresolved_indexes"] == [p for p in w["parts"] if "v119w_unresolved_" in p["path"]]
assert m["reference"]["world_sq_mi"] == w["owner"]["area_reference_sq_mi"]
assert not m["reference"]["access_verified"]
old = read("research/reconciliation/v119m_spatial_forest.json")
assert m["historical"]["failures"] == len(old["world_scenarios"]) == 10
assert all(not r["passes_all_group_quarters"] for r in old["world_scenarios"])
assert all(not r["pass"] for r in m["historical"]["screens"])

daily = m["demand"]["daily_kg_per_individual"]
ids = set()
period_count = 0
allocation_count = 0
max_residual = 0.0
for ref in m["scenario_files"]:
    assert digest(ref["path"]) == ref["sha256"]
    s = read(ref["path"])
    cfg = s["scenario_config"]
    assert s["summary"] == ref["summary"] and cfg["id"] not in ids
    ids.add(cfg["id"])
    assert s["scenario_id"] == "V119x:" + cfg["id"]
    assert [p["group_id"] for p in s["group_placements"]] == [p["id"] for p in members]
    assert len({p["initial_patch"] for p in s["group_placements"]}) == len(members)
    eq(s["summary"]["area_sq_mi"], m["reference"]["forest_sq_mi"] * cfg["areaFactor"])
    assert not s["summary"]["physical_feasibility_verified"]
    current = {}
    post = []
    for index, p in enumerate(s["periods"]):
        period_count += 1
        assert p["ordinal"] == index and p["days"] == 91
        rows = {r["id"]: r for r in p["stocks"]}
        assert len(rows) == 9 == len(p["stocks"])
        net = {}
        for rid, row in rows.items():
            if index:
                eq(row["opening"], current[rid])
            assert min(row["opening"], row["production"], row["closing"]) >= 0
            net[rid] = row["opening"] + row["production"] - sum(x["amount"] for x in row["losses"])
        for x in p["conversions"]:
            assert x["from"].startswith("STOCK:forest:") and x["from"] != "STOCK:forest:quota"
            assert x["to"] == "STOCK:forest:edible"
            assert x["yield"] in (0.65, 0.8)
            eq(x["output"], x["input"] * x["yield"])
            net[x["from"]] -= x["input"]
            net[x["to"]] += x["output"]
        assert not p["transfers"]
        fed = p["group_fed_kg"]
        assert len(fed) == len(members)
        required = [h["n"] * daily * cfg["demandFactor"] * 91 for h in members]
        for f, r in zip(fed, required):
            assert 0 <= f <= r + 1e-5
        allocation_count += len(fed)
        actual = math.fsum(fed)
        net["STOCK:forest:edible"] -= actual
        q = p["diagnostics"]
        eq(actual, q["harvestKg"])
        eq(math.fsum(required), q["requiredKg"])
        eq(q["supplyKg"], q["harvestKg"] + q["expiredOpportunityKg"])
        eq(q["minimumGroupFraction"], min(f/r for f, r in zip(fed, required)))
        assert q["forage_production_kg"] is None
        assert not q["forage_capacity_verified"]
        for rid, row in rows.items():
            eq(net[rid], row["closing"])
            max_residual = max(max_residual, abs(net[rid] - row["closing"]))
            current[rid] = row["closing"]
        if index >= 4:
            post.append(q)
    assert len(post) == cfg["years"]*4
    eq(s["summary"]["worst_group_quarter"], min(q["minimumGroupFraction"] for q in post))
    eq(s["summary"]["first_postwarmup_annual_harvest_kg"], math.fsum(q["harvestKg"] for q in post[:4]))
    assert s["summary"]["all_group_quarters_met"] == all(q["minimumGroupFraction"] >= 1-1e-8 for q in post)
    assert not s["summary"]["all_group_quarters_met"]
assert len(ids) == 7
assert m["result"]["conditional_passes"] == 0
print(f"V119x independent validation passed: {len(ids)} separate scenarios, {period_count} seasonal ledgers, {allocation_count} herd-period allocations, max regional accounting residual {max_residual:.8f} kg; seven conditional feasibility failures retained.")
