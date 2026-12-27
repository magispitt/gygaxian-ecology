"""Independent R5 verification: original IDs, native units, no active edits,
analytical constraints, synthetic conserved flow; no ecological pass implied."""
import argparse
import gzip
import hashlib
import json
import math
import re
import subprocess
from pathlib import Path

R = Path("research/reconciliation")
def load(p):
    p = Path(p)
    b = p.read_bytes()
    return json.loads(gzip.decompress(b) if p.suffix == ".gz" else b)
def read(n): return load(R / (n + ".json"))
def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def eq(a,b): assert math.isclose(a,b,rel_tol=1e-10,abs_tol=1e-5),(a,b)
def idx(rows, field="id"):
    d={r[field]:r for r in rows}; assert len(d)==len(rows); return d

ap=argparse.ArgumentParser()
ap.add_argument("--source-pdf",required=True)
args=ap.parse_args()
m=read("v120m_special_dependency_candidates")
w=read("v119w_mandatory_census")
h=read("v120h_global_resource")
b=read("v120h_special_dependencies")["bounds"]
y=read("v119y_aquatic_ecology")
j=read("v120j_marine_candidate")
k=read("v120k_terrestrial_candidate")
l=read("v120l_agriculture_candidate")
review=load(m["source_review"])
assert sha(args.source_pdf)==m["source_sha256"]==w["source_sha256"]==review["sha256"]
for f in m["inputs"]: assert sha(f["path"])==f["sha256"],f
for f in [h["ledger"],h["audit"]]: assert sha(f["path"])==f["sha256"]
source=idx(review["evidence"])
pages=sorted(set(p for r in source.values() for p in r["printed_pages"]))
assert pages==m["coverage"]["reviewed_image_pages"] and len(pages)==18
assert all(r["status"]=="original_page_image_checked" for r in source.values())
# Text-layer corroboration (not a substitute for manual page-image review).
checks={155:["innate power to plane shift"],156:["3,000 githzerai","2,000,000 githzerai"],
        251:["125 years","one tadpole twice"],307:["100 to 1,500 feet"],341:["per spell level"]}
for p,terms in checks.items():
    text=subprocess.check_output(["pdftotext","-f",str(p+3),"-l",str(p+3),args.source_pdf,"-"],text=True)
    text=re.sub(r"\s+"," ",text.lower())
    for t in terms: assert t in text,(p,t)
# No changes to mandatory pools, active ledger, or named alternative branches.
pools=idx([p for f in w["parts"] if f.get("pools") for p in load(f["path"])["pools"]])
a=load(h["audit"]["path"]); g=load(h["ledger"]["path"])
pc=idx(a["census_pools"],"pool_id");pop=idx(g["populations"]);res=idx(g["resources"]);deps=idx(g["dependencies"])
assert len(pools)==len(pc)==1173 and set(pc)==set(pools)
assert w["owner"]==h["owner"]==m["owner"] and m["retained_alternatives"]==w["scenarios"]
assert m["area_reference"]==h["area_reference"] and m["prior_failures"]==h["excluded"]["prior_failures"]
assert sum(m["prior_failures"].values())==72 and len(a["historical_phases"])==87
assert m["all_inherited_unresolved_count"]==len(a["inherited_obligations"])
assert m["all_inherited_hold_ids"]==[x["id"] for x in g["holds"]]
assert m["focused_inherited_obligations"]==[x for x in a["inherited_obligations"] if any(y in e["profiles"] for y in x.get("refs",[]) for e in source.values())]
assert not any(m[x] for x in ["global_ecological_feasibility","physical_accommodation_verified","global_census_changed","resource_credit_authorized","area_credit_authorized","active_ledger_changed","actual_special_ecological_replay"])
assert w["owner"]["enslaved_human"]["exact_total"]==16400000 and w["owner"]["grimlock"]["total"]==59730
assert w["owner"]["illithid"]["adult"]==2000 and w["owner"]["illithid"]["elder_brain"]==1 and w["owner"]["illithid"]["tadpoles"] is None
assessment=idx([d for q in g["periods"] if q["ordinal"]>=4 for d in q["demands"]])
# Validate every scoped demand/dependency reference against the actual active GE ledger.
registers=[]
for group in ["aquatic","planar","underground","demography","fungi","magic","lifecycle"]:
    for r in m[group].values():
        if isinstance(r,dict) and "assessment_demand_ids" in r: registers.append(r)
assert len(registers)==20, len(registers)
for r in registers:
    ids=r["pool_ids"]; assert len(ids)==len(set(ids)) and all(i in pools for i in ids)
    assert r["nonadditive_reference_view"] and not r["credit_authorized"] and r["actual_new_certified_supply"]==0 and r["unknown_supply"] is None
    assert set(r["source_ids"])<=set(source)
    assert set(r["population_ids"])=={i for p in ids for i in pc[p]["population_ids"]}
    assert set(r["parent_dependency_ids"])=={i for p in ids for i in pc[p]["dependencies"]}
    assert all(i in deps for i in r["parent_dependency_ids"])
    units={x["resource_id"]:x["unit"] for x in r["resource_units"]}
    assert all(res[i]["unit"]==u for i,u in units.items())
    assert set(r["assessment_demand_ids"])=={i for i,d in assessment.items() if d["population_id"] in r["population_ids"] and d["resource_id"] in units}
    for i,t in units.items():
        rows=[assessment[x] for x in r["assessment_demand_ids"] if assessment[x]["resource_id"]==i]
        z=r["assessment_demand_subtotals"][i]; u=sum(d["required"] is None for d in rows)
        assert z["unknown_rows"]==u
        for key,field in [("known_required","required"),("known_satisfied","satisfied"),("known_unmet","unmet")]:
            eq(z[key],math.fsum(d[field] or 0 for d in rows))
        if u or not rows: assert z["total_required"] is None
        else: eq(z["total_required"],math.fsum(d["required"] for d in rows))
    for x in r["locations"]:
        p=pools[x["pool_id"]]
        assert all(x[v]==p[v] for v in ["region","plane","site"])
        assert set(x["habitat_ids"])=={pop[i]["habitat_id"] for i in pc[x["pool_id"]]["population_ids"]}
# Aquatic: known held flows only, stock classes and local seasonal constraints.
ref=next(x for x in y["scenario_results"] if x["id"]=="reference")
for field,hab,d_oxy,d_prod in [("cold","cold_freshwater_unallocated",15,10),("sahuagin","S0392_conflict",80,50)]:
    q=m["aquatic"][field]; rows=[r for r in y["reference_diet_register"] if r["h"]==hab]
    assert set(q["pool_ids"])=={x["id"] for x in rows} and q["allocated_km2"] is None
    D=math.fsum(x["diet"].get("F",0) for x in rows); eq(q["known_annual_fish_kg"],D)
    base=next(x for x in ref["held_bounds"] if x["habitat"]==hab)["comparison_yield_kg_km2"]
    for z,f in zip(q["seasonal_comparators"],[.5,1,2]):
        yield_=base*f; area=D/yield_
        eq(z["yield_kg_km2_year"],yield_);eq(z["annual_ideal_km2"],area);eq(z["annual_at_half_access_km2"],2*area)
        worst=max(D*days/365/(yield_*share) for days,share in zip([91,91,91,92],[.1,.2,.4,.3]))
        eq(z["no_carry_full_access_km2"],worst);eq(z["no_carry_half_access_km2"],2*worst)
        eq(z["illustrative_oxygenated_volume_m3"],area*1e6*d_oxy);eq(z["illustrative_productive_volume_m3"],area*1e6*d_prod)
s=m["aquatic"]["sahuagin"]
assert [s["living"],s["associated_sharks"],s["eggs"]]==[13629,224,1520]
for v,e in zip(s["source_depth_m"],[30.48,457.2]):eq(v,e)
eq(s["source_max_lair_range_km"],80.4672)
# Planes, air and water (different dimensions, never added to Prime area).
p=m["planar"]["limbo"];assert p["n"]==2003000 and m["planar"]["prime"]["n"]==500
assert all(pools[x]["plane"]=="Limbo" for x in p["pool_ids"]) and all(pools[x]["plane"]=="Prime Material (candidate)" for x in m["planar"]["prime"]["pool_ids"])
for row,water in zip(p["all_import_ideal"],p["water_litre_year"]):
    eq(row["dry_kg_day"]*365,p["annual_dry_kg"]);eq(row["wet_kg_day"]*365,p["annual_wet_kg"]);eq(row["water_litre_day"],water["litre"]/365)
    for t in row["food_payload_crossings_per_day"]:assert t["minimum"]==math.ceil((row["dry_kg_day"]+row["wet_kg_day"])/t["hypothetical_kg_per_crossing"])
for row in p["native_production"]:eq(row["planar_crop_only_km2"]*row["hypothetical_net_dry_kg_per_planar_km2"],p["annual_dry_kg"])
u=m["underground"]["human_air_water"];assert u["n"]==9005
for x in u["air_comparators"]:
    v=9005*.005/1000/(x["delta_ppm"]/1e6)
    eq(x["flow_m3_s"],v);eq(x["annual_m3"],v*365*86400)
    for t in x["passage_m2_at_illustrative_speed_m_s"]:eq(t["speed"]*t["net_cross_section_m2"],v)
eq(u["continuous_water_l_s"],42728725/365/86400)
for z in u["water_catchment_km2"]:eq(z["area_km2"]*z["net_recoverable_m_year"]*1e9,42728725)
assert set(m["underground"]["grimlock_sites"]["pool_ids"]).isdisjoint(m["underground"]["existing"]["pool_ids"])
eq(m["underground"]["grimlock_sites"]["conditional_adult_like_air_if_all_full_time"]["flow_m3_s"],59730*.005)
# Biological life/renewal: strict replacement impossibility under literal rates.
i=m["demography"]["illithid"];assert i["tadpoles"] is None and i["additional_host_requirement_not_stated"]
eq(i["required_adult_entries_year"],2000/115)
for x in i["sensitivity"]:
    eq(x["lifetime_replacement"],2*x["s"]);eq(x["annual_adult_gap"],max(0,2000/115*(1-2*x["s"])))
    assert x["literal_most_die_compatible"]==(x["s"]<.5)
    if x["literal_most_die_compatible"]:assert x["annual_adult_gap"]>0
assert m["demography"]["grimlock"]["eligible_renewable_events"]==0 and m["demography"]["grimlock"]["demographic_supply_credit"]==0
my=m["fungi"]["myconid"];assert my["n"]==200 and my["conditional_distinct_king_delta"]==1 and my["food_mass_target"] is None
assert any(x["id"]==my["unresolved_outside_king_claim"] for x in a["inherited_obligations"])
assert len(my["source_typical_stage_counts"])==5 and sum(my["source_typical_stage_counts"])==200
eq(my["lossless_stationary_stage_entries_year"],40/4);eq(my["conditional_pre4_year_inventory_if_uniform_no_losses"],4*10)
for z in my["conditional_substrate"]:eq(z["proxy_input_kg"]*z["fresh_per_dry"]*z["dry_fraction"],my["proxy_dry_kg"])
assert m["fungi"]["mold"]["n"]==300 and m["fungi"]["mold"]["budding_rate"] is None
t=m["magic"]["thought"];eq(t["demand_PSP_year"],6*3*24*365);eq(t["exclusive_spell_only_ideal_level_equiv_year"],t["demand_PSP_year"]/5)
for x in t["renewable_donor_scenarios"]:assert x["minimum_donors"]==math.ceil(432/x["renewable_surplus_PSP_per_donor_day"])
c=m["lifecycle"]["construct"];assert c["slots"]==sum(x["n"] for x in a["construction"]["types"])==99
assert c["one_time_gp"]==sum(x["standard_batch_cost_gp"] for x in a["construction"]["types"])==8663100
assert c["one_time_creator_days"]==sum(x["serial_creator_days"] for x in a["construction"]["types"])==10501
for x in c["material_source_minima"]:eq(x["kg"],x["lb"]*.45359237*x["n"])
for x in c["replacement_sensitivity"]:eq(x["expected_items"],99*x["f"]);eq(x["gp_standard_schedule"],8663100*x["f"]);eq(x["creator_days"],10501*x["f"])
assert c["verified_spirit_supply"] is None and c["maintenance_rate"] is None
assert m["lifecycle"]["hosts"]["actual_new_eligible_events"]==0
carried=m["carried_unusual_dependencies"]
assert carried["review_profile_ids"]==[x["profile"] for x in a["special_dependency_review"]]
assert carried["support_route_profiles"]==[x["profile"] for x in a["special_dependency_routes"]]
assert len(carried["review_profile_ids"])==88 and len(carried["support_route_profiles"])==112
assert len(carried["unresolved_undead_routes"])==22 and all(not x["eligible_current_host_certificates"] and x["renewable_event_capacity"] is None for x in carried["unresolved_undead_routes"])
# R4 display discrepancy: harvest-window is subset, not additional role days.
r=m["free_work_reconciliation"];workers=l["free_worker_intervals"]
all_days=sum(x["workers"]*sum(x["days"]) for x in workers)
harvest_subset=sum(x["workers"]*sum(min(25,d) for d in x["days"]) for x in workers if x["role"]=="general")
assert (r["role_days"],r["reap_window_subset_days"])==(all_days,harvest_subset)==(6084259,4797586)
assert l["free_ideal_nonhuman_meat_only_floor"]["available_all_days"]==all_days+harvest_subset
eq(r["minimum_gap_days"],l["free_ideal_nonhuman_meat_only_floor"]["total_days"]-all_days)
eq(r["minimum_full_work_factor"],l["free"][-1]["unrestricted_land_minimum_work"]["work_factor"])
assert r["minimum_gap_days"]>0 and r["minimum_full_work_factor"]>3.48
# Retained separate R2–R4 branches, no combined area or resource credits.
rr=idx(m["integration_register"]);assert len(rr)==6 and all(not x["may_credit"] for x in rr.values())
eq(rr["R6:marine"]["conditional_km2"],j["selected"]["total_km2"])
eq(rr["R6:forest"]["conditional_km2"],k["forest"]["area_km2"]);eq(rr["R6:wemic_wild"]["conditional_km2"],k["wemic"]["area_km2"])
eq(rr["R6:owner"]["conditional_km2"],l["owner"][-1]["repartition_or_larger"]["land"]["total"])
# Independent synthetic GE conservation: no use of actual mandatory IDs,
# bounded same-unit transfer, renewal each season, no carry/deduplication trick.
f=m["fixture"]["ledger"]; assert f["schema"]=="GE-RESOURCE-1" and m["fixture"]["synthetic"]
acc=idx(f["accounts"]);assert len({x["stock_key"] for x in acc.values()})==len(acc)
assert set(acc).isdisjoint({x["id"] for x in g["accounts"]})
route=idx(f["access"]); carry=None
for q in f["periods"]:
    stock=idx(q["stocks"]); bal={i:s["opening"]+s["production"]-sum(x["amount"] for x in s["losses"]) for i,s in stock.items()}
    if carry is not None: assert {i:s["opening"] for i,s in stock.items()}==carry
    for t in q["transfers"]:
        edge=route[t["access_id"]]; assert t["amount"]<=edge["capacity_per_period"] and edge["status"]=="provisional"
        assert acc[t["from"]]["resource_id"]==acc[t["to"]]["resource_id"]
        bal[t["from"]]-=t["amount"];bal[t["to"]]+=t["amount"]
    for x in q["allocations"]:bal[x["account_id"]]-=x["amount"]
    for i,z in stock.items():eq(bal[i],z["closing"])
    for d in q["demands"]:eq(sum(x["amount"] for x in q["allocations"] if x["demand_id"]==d["id"]),d["required"]);assert d["unmet"]==0
    carry={i:z["closing"] for i,z in stock.items()}
assert m["fixture"]["negative_count"]==9
print(f"PASS V120m independent source checksum/5 text pages; {len(pages)} manually reviewed image-page refs, {len(registers)} scoped dependency views, 1173 exact pools, analytical bounds, role-days, synthetic conservation; no resource/area credit.")
