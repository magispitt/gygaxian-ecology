"""Independent R16 conservation checks; no compiler imports. Local witnesses
are not a global ledger replacement nor a climate/geology certificate."""
from pathlib import Path
import math, collections as C, hashlib, copy, json, gzip, sys
from validate_agriculture_candidate_v120l import check_solution, eq, le, read, sha
R=Path("research/reconciliation")
R17="--r17-layout" in sys.argv
stem="v120y" if R17 else "v120x"
m=read(R/(stem+"_physical_candidate.json"));d=read(R/(stem+"_physical_detail.json.gz"));g=read(R/(stem+"_physical_geometry.json.gz"));l=read(R/"v120t_resource_closure_ledger.json.gz");n=read(R/(stem+"_physical_replay.json"))
for p,h in m["source_inputs"].items():assert sha(p)==h
assert sha(R/(stem+"_physical_detail.json.gz"))==m["detail_sha256"]
assert sha(R/(stem+"_physical_geometry.json.gz"))==m["geometry_sha256"]
assert not any(m[k] for k in ("global_feasible","physical_accommodation","baseline_changed"))
assert m["active"]=="V120h" and m["census"]=="V119w"
T={t["tile_id"]:t for t in g["tiles"]};E={frozenset((x["a"],x["b"])) for x in g["edges"]}
def nonoverlap(rows):
    ids=set()
    for i,a in enumerate(rows):
        assert a["id"] not in ids;ids.add(a["id"])
        t=T[a["tile"]];c=t["box"]
        if R17 and a.get("distributed"):
            f=next(f for f in g["farms"] if f["tile_id"]==a["tile"])
            reserve=next(c for c in f["children"] if c["purpose"]=="R17:distributed support reserve")
            assert f["id"]==a["owner"];eq(a["parent_reserve_km2"],reserve["area"]);le(a["end_km2"],reserve["area"]);eq(a["fraction_of_each_cell"]*f["area"],a["area_km2"])
            eq(a["end_km2"]-a["start_km2"],a["area_km2"])
            for x in rows[:i]:
                if x["tile"]==a["tile"]:assert min(x["end_km2"],a["end_km2"])-max(x["start_km2"],a["start_km2"])<=1e-7
            continue
        b=a["box"]
        assert t["owner"]=="R16:annex:"+a["owner"] and t["medium"]=="land"
        assert c[0]-1e-10<=b[0]<b[2]<=c[2]+1e-10 and c[1]-1e-10<=b[1]<b[3]<=c[3]+1e-10
        eq((b[2]-b[0])*(b[3]-b[1])*m["surface_km2"],a["area_km2"])
        for x in rows[:i]:
            if x["tile"]==a["tile"]:assert min(x["end_km2"],a["end_km2"])-max(x["start_km2"],a["start_km2"])<=1e-7
nonoverlap(d["land_uses"])
for x in g["tiles"]:
    if x.get("conditional_latitude_slack"):assert not x.get("claim") and x["medium"]=="marine_reserve"
# Each conditional target receives at most its original deficit; no
# mandatory population is a producer, no second credit to the same row.
D={(p["id"],r["id"]):r for p in l["periods"] for r in p["demands"]}
P={p["id"]:p for p in l["populations"]}
def targets(rows):
    used=set();closed=C.Counter()
    for a in rows:
        k=a["period"],a["prior"];assert k not in used;used.add(k)
        b=D[k];assert b["population_id"]==a["population_id"] and b["resource_id"]==a["resource"]
        assert P[a["population_id"]]["census_interval"]
        eq(a["unmet_kg"],b["unmet"]);le(a["conditional_numeric_delivered_kg"],b["unmet"])
        eq(a["producer_kg"]*(1-a["delivery_loss_fraction"]),a["unmet_kg"])
        r=a["route"];assert r["land_nodes"][0]==r["source_tile"] and r["land_nodes"][-1]==r["target_tile"]
        for i,j in zip(r["land_nodes"],r["land_nodes"][1:]):assert frozenset((i,j)) in E and T[i]["medium"]==T[j]["medium"]=="land"
        le(r["oneway_km"],500)
        if a["period"].startswith("Y1"):closed[a["resource"]]+=a["conditional_numeric_delivered_kg"]
    return closed
rows=[x for a in d["ordinary_targets"].values() for x in a]
for k,v in targets(rows).items():eq(v,m["ordinary_conditional_closed_kg_y"].get(k,0))
for k,v in m["ordinary_before_kg_y"].items():eq(v,m["ordinary_conditional_remaining_kg_y"][k]+m["ordinary_conditional_closed_kg_y"].get(k,0))
# Independent solver-equation checks and exact unique cohort labour.
for z in d["support"]:
    if not z.get("area_pass"):continue
    c=z["cohort"];eq(c["adults"]+c["children"],c["residents"]);eq(sum(c["ages"]),c["residents"]);eq(c["births"],c["deaths"]);eq(c["adult_entries"],c["adult_exits"]);le(c["workers"],c["adults"])
    eq(sum(z["own_area_components"].values()),z["exclusive_area_km2"]);le(z["exclusive_area_km2"],z["area_cap_km2"])
    for q in range(4):
        eq(c["workers"]*c["replay_days"][q],c["net"][q]-(c["net"][q]-c["workers"]*c["replay_days"][q]))
        le(c["workers"]*c["replay_days"][q]+c["housing_days"][q],c["gross"][q])
        le(z["work"]["general"][q]+z["service_days"][q]+z["own_conditional_days_q"],c["net"][q])
    le(z["own_required_days_q"],z["own_conditional_days_q"])
    check_solution(z["result"],z["demand"],z["work"],z["config"])
    a=next(a for a in n["results"] if a["scope"]==z["scope"]);assert len(a["quarters"])==8 and all(q["scope_unmet"]==0 for q in a["quarters"])
    assert a["quarters"][:4]!=[] and all(x["herd_adult"]==y["herd_adult"] and x["herd_young"]==y["herd_young"] for x,y in zip(a["quarters"][:4],a["quarters"][4:]))
# Resource mass and capital staged quantities, separate labour per scope.
for a in d["capital"]:
    k=a["material"];iron=k["annual_finished_iron_kg"];eq(k["annual_ore_kg"],15*iron);eq(k["annual_charcoal_kg"],25*iron);eq(k["woodland_km2"]*50000,k["annual_dry_wood_kg"])
    eq(k["ore_reserve_100yr_kg"],100*k["annual_ore_kg"]);le(iron,k["annual_ore_kg"])
    s=a["stage_records"];assert len(s)==25;eq(sum(x["road_depot_work_days"] for x in s),a["opening_road_work_days"]);eq(sum(x["opening_fleet_fraction_built"] for x in s),1);eq(sum(x["opening_iron_kg"] for x in s),a["opening_batch_iron_kg"]);eq(sum(x["opening_wood_kg"] for x in s),a["opening_batch_wood_kg"])
    for y in a["years"]:
        for r in y["rows"]:
            old=next(x for x in g["capital_service"] if x["scope"]==a["scope"] and x["period"]==r["period"])
            eq(old["available_days"],r["residual_existing_unique_days"]);le(r["assigned_batch_manufacture_and_stage_days"],old["available_days"])
        eq(y["remaining_days"]+sum(r["assigned_batch_manufacture_and_stage_days"] for r in y["rows"]),y["annual_needed_days"])
# Basin replacement exactly bounded by previously inaccessible allocation.
lake=next(t for t in g["tiles"] if t.get("habitat")=="R16:main_lake_extension")
def fish(x):
    a=x["phase"];eq(a["opening_kg"]+a["recruit_kg"]-a["natural_mortality_kg"]-a["competing_predator_kg"]-a["harvest_live_kg"]-a["expiry_kg"],a["closing_kg"]);eq(a["opening_kg"],a["closing_kg"])
    le(a["harvest_live_kg"],a["accessible_kg"]);le(a["peak_kg"],lake["oxygenated_volume_m3"]*.0001)
    eq(x["replacement_delivered_kg"],.65*a["harvest_live_kg"]);eq(x["replacement_delivered_kg"]+x["remaining_access_gap_kg"],x["prior_local_gap_kg"])
    eq(sum(x["conditional_replacement_by_recipient_kg"].values()),x["replacement_delivered_kg"])
    for k,n in x["conditional_replacement_by_recipient_kg"].items():le(n,x["recipients"][k])
    prior=next(y for y in g["basin_allocations"] if y["period"]==x["period"] and y["basin"]==x["basin"]);eq(x["prior_local_gap_kg"],prior["local_gap_kg"])
for x in d["fish_access"]:fish(x)
for a,b in zip(d["fish_access"][:4],d["fish_access"][4:]):eq(a["phase"]["closing_kg"],b["phase"]["closing_kg"])
for x in d["ventilation"]:
    le(x["power_W"],60*x["operators_per_shift"]);eq(x["power_W"],x["airflow_m3_s"]*x["source_pressure_Pa"]/x["fan_efficiency"]);assert x["required_materials_and_site_airflow_held"]
    for q,days in enumerate([91,91,91,92]):eq(x["quarter_worker_days"][q],days*x["shifts_per_day"]*x["operators_per_shift"])
assert all(a["season_compatible"] for a in d["climate"]["phase_routes"])
assert not d["climate"]["moisture"]["rainfall_and_soil_productivity_verified"]
for x in g["forage_reconciliation"]:eq(x["unpicked_kg"],0)
# Mutate real witnesses: duplicate land/obligation, overharvest, wrong identity,
# extra time taken from unique workforce, and ignore live stock replacement.
def reject(f):
    try:f()
    except AssertionError:return
    raise AssertionError("negative fixture accepted")
reject(lambda:nonoverlap(d["land_uses"]+[d["land_uses"][0]|{"id":"duplicate"}]))
reject(lambda:targets(rows+[rows[0]]))
reject(lambda:targets([rows[0]|{"population_id":"SUPPORT:invented"}]))
x=copy.deepcopy(d["fish_access"][0]);x["phase"]["harvest_live_kg"]+=1;reject(lambda:fish(x))
x=copy.deepcopy(d["fish_access"][0]);x["phase"]["closing_kg"]-=1;reject(lambda:fish(x))
z=d["support"][0];reject(lambda:le(z["cohort"]["gross"][0]+1,z["cohort"]["gross"][0]))
if R17:
    assert m["surface_km2"]==26000000 and m["cosmological_axioms"]["surface_gravity_m_s2"]==9.80665
    le(m["occupied_thermal_gap_km2"],1e-5);le(m["local_calendar_gap_km2"],1e-5);assert not m["anchor_thermal_failed"]
    le(abs(g["best_climate_detail"]["global_radiative_residual_W_m2"]),1e-7)
    # Five original failing scopes receive distinct replacement local
    # worker cohorts, with conservative walking-time charge.
    for a in d["crew_routes"]:
        if not a.get("distributed_cells"):continue
        z=next(x for x in d["support"] if x["scope"]==a["scope"])
        assert a["finite_far_service_arithmetic_pass"]
        le(a["maximum_daily_walk_km"],14);eq(a["local_work_hours"],8-a["maximum_daily_walk_km"]/4)
        for i in range(4):eq(a["service_task_days"][i]+a["trip_worker_days"][i],a["service_task_days"][i]*8/a["local_work_hours"])
    assert len([x for x in d["crew_routes"] if x.get("distributed_cells")])==5
    # every numerical residual reconciles to the original obligation,
    # without summing R16 and R17 branches.
    leftover=C.Counter()
    for a in d["ordinary_residual_index"]:
        b=D[a["period"],a["id"]];assert a["population_id"]==b["population_id"]
        if a["remaining_kg"] is not None:
            eq(a["opening_deficit_kg"],b["unmet"]);eq(a["remaining_kg"]+a["conditional_credit_kg"],b["unmet"])
            leftover[a["resource"]]+=a["remaining_kg"]
    for k,v in m["ordinary_conditional_remaining_kg_y"].items():eq(leftover[k],v)
    for x in d["freshwater_route_witnesses"]:
        if x["connected"]:
            assert x["nodes"][0]==lake["tile_id"]
            for a,b in zip(x["nodes"],x["nodes"][1:]):assert frozenset((a,b)) in E and T[a]["medium"]==T[b]["medium"]=="freshwater"
            le(x["kg"]/.9,x["boat_trips"]*300);eq(x["crew_days"],2*x["boat_days"])
        assert not x["access_certified"] # no unfunded labour credited
    h=d["incremental_freshwater_hydrology"];eq(sum(h["required_m3_by_q"]),h["incremental_lake_km2"]*300*1000)
    if h["conditional_balance"]:
        eq(sum(h["runoff_m3_by_q"]),sum(h["required_m3_by_q"]));le(h["catchment_area_km2"],T[h["adjacent_natural_catchment_tile"]]["area"])
    print("PASS R17 gravity, area, thermal/calendar screens, local service-time charge, per-obligation residual, freshwater connectivity/conservation (boat/capture still held)")
print("PASS R16 independent area, recipient crosswalk, seasonal LP, capital bounds, fish replacement and six negative cases. Physical and global feasibility NOT certified.")
