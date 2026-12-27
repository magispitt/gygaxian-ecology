"""Independent R1 arithmetic and immutable-parent checks; no model simulation."""
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REC = ROOT / "research/reconciliation"
def read(n):
    return json.loads((REC / (n + ".json")).read_text())
def close(a,b):
    assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-6), (a,b)
X=read("v120i_feasibility_envelope")
assert X["active_ecology"]=="V120h" and not any(X[k] for k in
    ["accounting_credit","global_census_changed","world_area_changed",
     "global_ecological_feasibility","physical_accommodation_verified"])
for p in X["inputs"]:
    assert hashlib.sha256((ROOT / p["path"]).read_bytes()).hexdigest()==p["sha256"],p
W=read("v119w_mandatory_census")
assert X["census_pools"]==W["reference"]["pool_count"]==1173
assert X["agriculture"]["owner_counts"]==W["owner"]
assert W["owner"]["illithid"]["tadpoles"] is None
close(X["world_area_sq_mi"],W["owner"]["area_reference_sq_mi"])
D=read("v120d_forest_trophic"); f=X["forest"]
close(f["annual_365kg"],f["daily_ration_kg"]*79420*365)
close(f["extra_day_kg"],f["daily_ration_kg"]*79420)
for b in f["branches"]:
    ref=next(x for x in D["analytical"] if x["scenario"]==b["id"] and x["habitat"]=="gibberling_forest")
    for q,r in zip(b["quarters"],ref["quarters"]):
        d,L,S,C=[q[k] for k in ["demand_kg","large_renewable_kg","small_renewable_kg","capture_cap_kg"]]
        close(q["minimum_common_access"],max(d/(L+S),max(0,d-C)/L))
        close(q["perfect_access_deficit_kg"],max(0,d-L-min(S,C)))
        close(q["perfect_access_deficit_kg"],r["necessary_extra_kg"])
        for a,z in zip(q["plant_needs_kg"],r["forage_lane_required_kg"]):close(a,z)
    cfg=next(s["config"]["trophic"] for s in D["scenarios"] if s["id"]==b["id"])
    for j,(s,a) in enumerate([("browseSeason","browseAccess"),("mastSeason","mastAccess")]):
        demand=[q["plant_needs_kg"][j] for q in b["quarters"]]
        cap=[i*k*f["area_km2"] for i,k in zip(cfg[s],cfg[a])]
        close(b["no_carry"]["lane_gross_kg_km2"][j],max(d/c for d,c in zip(demand,cap)))
        close(b["lossless_annual_carry"]["lane_gross_kg_km2"][j],sum(demand)/sum(cap))
    close(b["no_carry"]["free_split_gross_kg_km2"],sum(b["no_carry"]["lane_gross_kg_km2"]))
assert f["branches"][0]["required_common_access"]>1
assert f["branches"][3]["required_common_access"]<1
C=read("v120c_marine_trophic")
for b in X["marine"]["branches"]:
    s=next(s for s in C["scenario_results"] if s["id"]==b["id"])
    close(b["ideal_fixed_partition_km2"],s["annual_fixed_partition_km2"])
    close(b["ideal_pooled_fixed_partition_km2"],s["annual_pooled_lower_bound_km2"])
    local=[]
    for h,prior in zip(b["habitats"],s["production_bounds"]):
        for k in "FSZ":
            close(h["demand_kg"][k],prior["required_kg"][k])
            close(h["yield_kg_km2"][k],prior["optimistic_yield_kg_km2"][k])
        a=max(h["demand_kg"][k]/h["yield_kg_km2"][k] for k in "FSZ")
        local.append(a)
        close(h["ideal_local_usable_volume_m3"],a*1e6*h["current_oxygenated_depth_m"])
    close(b["ideal_fixed_partition_km2"],max(local[0]/.7,local[1]/.3))
    close(b["ideal_free_partition_local_km2"],sum(local))
assert all(s["ideal_fixed_partition_km2"] is None and s["support_seal_n"] is None
           for s in X["marine"]["sensitivity"] if s["id"]=="low_seal_replacement" and s["mammal_energy_share"]>0)
fav=X["marine"]["branches"][3]
assert fav["ideal_local_partition_interval_at_reference"]["feasible_ideal"]
assert fav["ideal_local_no_carry_fixed_partition_km2"]>X["marine"]["warm_area_km2"]
for domain in ["owner","free"]:
    for c in X["agriculture"][domain]:
        p,r=c["parameters"],c["reference"]; x=r["crop_energy_share"]
        crop,meat=p["energy"]*x/14,p["energy"]*(1-x)/6
        close(r["crop_kg"],crop);close(r["managed_wet_kg"],meat)
        n=meat/X["agriculture"]["edible_kg_head_year"]
        close(r["ideal_cattle"],n)
        net=(p["gross"]-p["seed"])*p["retention"] if p["seedBeforeLoss"] else p["gross"]*p["retention"]-p["seed"]
        h=min(p["cropLand"]*100/1.5,p["sowBudget"]/p["sowRate"],p["harvestBudget"]/p["harvestRate"])
        close(r["crop"]["maximum_delivered_kg"],h*net)
        close(r["crop"]["required_ha"],crop/net)
        water=p["waterBase"]+n*p["rawHerdWaterPerDay"]*365
        close(r["water"]["minimum_capture_mm"],water/(.9*p["waterArea"]*1e6))
        work=crop/net*(p["sowRate"]+p["harvestRate"])+n*365/p["careRate"]+water/(.9*p["waterRate"])
        close(r["minimum_joint_worker_days_no_freight"],work)
        close(work,sum(z["combined_minimum_worker_days"] for z in r["seasonal_no_carry"]))
        assert not c["diet_interval_all"]["feasible"]
        for l in c["diet_interval_all"]["limits"]:
            if l["b"]:
                close(l["a"]+l["bound"]*l["b"],l["capacity"])
freight=X["agriculture"]["freight"]
close(freight["known_combined_days"],freight["agriculture_days"]+freight["wild_days"])
assert freight["known_combined_days"]>freight["available_all_tasks_days"]
g=read("v120g_terrestrial_prey")
close(X["wemic"]["minimum_reference_winter_yield_multiplier"],max(q["need"]/q["capacity_at_cap_with_access_kg"] for q in g["original_reference_cap_failure"]))
assert X["special"]["unknowns"]["magic_renewable_supply"] is None
assert X["special"]["unknowns"]["host_eligibility"] is None
print("PASS R1 independent Python: input hashes, forest capture/plant lanes, marine local/pooled and failed renewal, crop/labour/water, freight and unchanged census")
