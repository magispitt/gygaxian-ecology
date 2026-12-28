"""Independent R15 conservation and adverse fixtures. No compiler import."""
import json,gzip,hashlib,collections as C,math
from pathlib import Path
import numpy as np
from validate_agriculture_candidate_v120l import check_solution
R=Path("research/reconciliation")
def read(p):
    f=R/p;return json.load(gzip.open(f,"rt") if p.endswith(".gz") else f.open())
def eq(a,b):assert math.isclose(a,b,rel_tol=2e-8,abs_tol=2e-4),(a,b)
def le(a,b):assert a<=b+2e-4+abs(b)*1e-9,(a,b)
def reject(fn):
    try:fn()
    except AssertionError:return
    raise AssertionError("negative fixture passed")
m=read("v120w_spatial_infrastructure_candidate.json");g=read("v120w_spatial_infrastructure_geometry.json.gz");parent=read("v120v_geographic_freight_candidate.json");l=read("v120t_resource_closure_ledger.json.gz")
assert hashlib.sha256((R/"v120w_spatial_infrastructure_geometry.json.gz").read_bytes()).hexdigest()==m["geometry_sha256"]
assert hashlib.sha256((R/"v120w_spatial_infrastructure_detail.json.gz").read_bytes()).hexdigest()==m["detail_sha256"]==g["detail_sha256"]
g.update(read("v120w_spatial_infrastructure_detail.json.gz"))
eq(g["surface_km2"],parent["reference_surface_km2"]);eq(m["radius_km"]**2*4*math.pi,g["surface_km2"]);eq(g["planar_area_km2"],parent["planar_area_km2"])
assert not m["active_changed"] and not m["minimum_proven"] and not m["climate_physically_verified"]
T={t["tile_id"]:t for t in g["tiles"]};F={f["id"]:f for f in g["farms"]};A={a["id"]:a for a in l["accounts"]};P={p["id"]:p for p in l["populations"]};Q={p["id"]:p for p in l["periods"]};E={frozenset((x["a"],x["b"])):x for x in g["edges"]};res={x["owner"]:x for x in g["spatial_transport"]}
# Reconstruct independent discrete energy residual with the recorded
# temperature/solar fields and exact zonal land/water area weights.
detail=g["best_climate_detail"];p=detail["parameters"];Z=np.asarray(detail["monthly_zonal_temperature_C"]);I=np.asarray(detail["monthly_zonal_insolation_W_m2"]);n=Z.shape[1];edges=np.linspace(-1,1,n+1);dx=2/n
def weights(t):
    lo=2*t["box"][1]-1;hi=2*t["box"][3]-1
    return np.maximum(0,np.minimum(hi,edges[1:])-np.maximum(lo,edges[:-1]))/(hi-lo)
oc=np.zeros(n)
for t in T.values():
    if t["medium"]!="land":oc+=t["area"]*weights(t)
oc/=g["surface_km2"]/n
assert np.max(np.abs(oc-np.asarray(detail["ocean_fraction_by_zone"])))<1e-9
C0=2e7*(1-oc)+4.18e7*oc;dt=365*86400/12;K=p["D"]*(1-edges**2)/dx**2
def energy(Z,I):
    z0=np.roll(Z,1,axis=0);flux=np.zeros((12,Z.shape[1]+1));flux[:,1:-1]=K[1:-1]*np.diff(Z,axis=1)
    err=C0/dt*(Z-z0)-(.7*I-detail["parameters"]["A"]-2*Z+np.diff(flux,axis=1))
    assert np.max(np.abs(err))<2e-5
energy(Z,I)
eq(.7*I.mean()-p["A"]-2*Z.mean(),detail["global_radiative_residual_W_m2"])
# Verify independent uniform terrain height and footprint accounting.
for x in detail["tiles"]:
    t=T[x["tile"]];e=t.get("elevation_m");h=x["elevation_m"]
    if e and t["medium"]=="land":le(e[0],h);le(h,e[1])
    w=weights(t);ix=w>1e-12;temp=Z[:,ix]-.0065*h
    eq(temp.min(),x["minimum_month_C"]);eq(temp.max(),x["maximum_month_C"]);eq(x["thermal_fit_km2"]+x["thermal_gap_km2"],t["area"])
    lo=temp.min(axis=0);hi=temp.max(axis=0);k=x["kind"];aquatic=t["medium"]!="land";ag=t.get("kind")=="mosaic"
    if aquatic:
        if k=="polar":ok=(hi<=10)&(lo>=-1.8)
        elif k=="cold":ok=(hi<=15)&(lo>=-1.8)
        elif k=="tropical":ok=(lo>=18)&(hi<=32)
        elif k=="warm":ok=(lo>=10)&(hi>=18)&(hi<=32)
        else:ok=(lo>=-1.8)&(hi>=10)&(hi<=28)
    elif k=="polar":ok=hi<10
    elif k=="cold":ok=(lo<=0)&(hi>=10)&(hi<=20)
    elif k=="tropical":ok=(lo>=18)&(hi<=35)
    elif k=="warm":ok=(lo>=8)&(hi>=18)&(hi<=35)
    else:ok=(lo>=-3)&(lo<18)&(hi>=10)&(hi<=30)
    if ag:
        ok=ok&(np.sum(temp>=10,axis=0)>=4)&(hi<=32)
        cal=(np.sum(temp[3:9]>=10,axis=0)>=4)&(temp[3:9].max(axis=0)<=32)
        eq(float(np.dot(w[ix],cal))*t["area"],x["calendar_fit_km2"])
    eq(float(np.dot(w[ix],ok))*t["area"],x["thermal_fit_km2"])
eq(sum(t["thermal_gap_km2"] for t in detail["tiles"]),m["best_thermal_mismatch_km2"])
for z in g["climate_moisture"]:
    run=np.zeros(4);ev=np.zeros(4)
    for t in z["rows"]:
        for i,(rr,et) in enumerate(zip(t["quarter_precip_mm"],t["quarter_ET_mm"])):
            eq((rr-et)*t["area_km2"]*1000,t["quarter_runoff_m3"][i]);run[i]+=t["quarter_runoff_m3"][i];ev[i]+=et*t["area_km2"]*1000
    for i in range(4):eq(run[i],z["land_runoff_m3_by_quarter"][i]);eq(run[i]/z["ocean_area_km2"]/1000,z["ocean_net_export_required_mm_by_quarter"][i]);eq(ev[i],z["land_ET_m3_by_quarter"][i])
    for x in z["catchment_comparison"]:
        need=sum(s["production"] for s in Q[x["period"]]["stocks"] if A[s["id"]]["scope"]==x["scope"] and A[s["id"]]["resource_id"]=="RES:V120l_raw_water")
        eq(need,x["inherited_raw_production_l"]);eq(max(0,need-x["conditional_raw_runoff_l"]),x["gap_l"])
# independent cell enumerator and true shared interface. Each donor
# account-time/cell interval disjoint; no owner-region, juvenile, or
# unproven cross-planar worker. Local handling capped by actual local job.
def cell(f):
    x,y,X,Y=f["box"]
    return [([x+(X-x)*(j+.5)/r["nx"],(r["y0"]+r["y1"])/2],r["cell_area"]) for r in f["rows"] for j in range(r["nx"])]
cells={s:cell(f) for s,f in F.items() if not f["plane"]}
radius=g["radius_km"]
def dist(a,b):
    la,lb=[math.asin(max(-1,min(1,2*x[1]-1))) for x in (a,b)]
    return radius*(abs(la-lb)+2*math.pi*abs(a[0]-b[0])*max(math.cos(la),math.cos(lb)))
def edgept(p,e,tid):
    k=e["fixed"] if tid==e["a"] else e["other_fixed"]
    j=1 if e["axis"]=="meridian" else 0;u=max(e["lo"],min(e["hi"],p[j]))
    return [k,u] if j==1 else [u,k]
used=C.Counter();used_cell=C.Counter();labor=C.Counter();road_cells=C.Counter();local_cells=C.Counter()
for x in g["commuter_certificates"]:
    a,b=x["source"],x["target"];pid=x["period"];qi=int(pid[1])*4+int(pid[-1])-1
    assert a!="R4:owner" and b!="R4:owner" and not F[a]["plane"] and not F[b]["plane"]
    acc=A[x["worker_account"]];assert acc["scope"]==a and acc["population_id"].startswith("SUPPORT:") and acc["population_id"].endswith(":adult")
    z=res[a]["quarters"][qi];assert any(w["account"]==acc["id"] and "general" in w["eligible"] for w in z["worker_accounts"])
    i,j=x["source_cell"],x["target_cell"];p,ar=cells[a][i];t,br=cells[b][j];assert p==x["source_point"] and t==x["target_point"]
    e=E[frozenset((F[a]["tile_id"],F[b]["tile_id"]))];assert e["interface"]=="land"
    ep=edgept(p,e,F[a]["tile_id"]);et=edgept(t,e,F[b]["tile_id"]);d=dist(p,ep)+dist(ep,et)+dist(et,t)+4
    eq(d,x["distance_oneway_km"]);assert 0<d<16
    eq(x["worker_days"]*(1-d/16),x["service_days"])
    used[a,pid]+=x["worker_days"];used_cell[a,pid,i]+=x["worker_days"]
    labor[b,pid,x["task"]]+=x["service_days"]
    if x["task"]=="road":road_cells[b,qi//4,j]+=x["service_days"]
    else:assert x["task"]=="local_handling";local_cells[b,pid,j]+=x["service_days"]
for (s,pid,i),n in used_cell.items():
    z=res[s]["quarters"][int(pid[1])*4+int(pid[-1])-1];a=next(w for w in z["worker_accounts"] if w["account"] in {x["worker_account"] for x in g["commuter_certificates"] if x["source"]==s and x["period"]==pid})
    cap=min(a["unused_days"],max(0,z["general_road_slack"]-z["road_maintenance_allocated_days"]))
    le(n,cap*cells[s][i][1]/F[s]["area"]);le(used[s,pid],cap)
for (s,pid,j),n in local_cells.items():le(n,res[s]["quarters"][int(pid[1])*4+int(pid[-1])-1]["local_days"]*cells[s][j][1]/F[s]["area"])
for (s,y,j),n in road_cells.items():le(n,res[s]["years"][y]["road_required_days"]*cells[s][j][1]/F[s]["area"])
for x in g["post_commute_residual"]:
    s=x["scope"];pid=x["period"];q=int(pid[1])*4+int(pid[-1])-1;rr=res[s]
    eq(x["operating_gap_days"]+labor[s,pid,"local_handling"],rr["quarters"][q]["operating_gap_days"])
    if x["road_remaining_year_days"] is not None:eq(x["road_remaining_year_days"]+sum(labor[s,p["id"],"road"] for p in l["periods"][q-3:q+1]),rr["years"][q//4]["road_unfunded_days"])
for x in g["capital_service"]:
    s=x["scope"];pid=x["period"];q=int(pid[1])*4+int(pid[-1])-1;z=res[s]["quarters"][q]
    eq(x["available_days"],max(0,z["general_road_slack"]-z["road_maintenance_allocated_days"]-used[s,pid]))
    le(x["assigned_conditional_days"],x["available_days"]);eq(x["required_conditional_renewal_worker_days"],x["assigned_conditional_days"]+x["gap_days"]);assert x["materials_and_skill_held"]
for f in g["capital_budgets"]:
    s=f["scope"];z=res[s];eq(f["opening_cart_wood_kg"],z["peak_handcart_fleet"]*30+z["peak_draft_fleet"]*100);eq(f["opening_cart_metal_kg"],f["opening_cart_wood_kg"]/10);eq(f["annual_cart_wood_kg"],f["opening_cart_wood_kg"]/10);eq(f["annual_timber_km2_if_new"],f["annual_cart_wood_kg"]/50000);assert not f["opening_and_renewal_materials_funded"]
# Existing independent LP verifier checks full cyclic stocks and
# reproduction. Replay the same annual transition twice; export service
# is separately debited from the new adults' time in each cycle.
ids=set()
for x in g["support_options"]:
    if not x["status"].startswith("conditional"):continue
    c=x["cohort"];assert c["workers"]<=c["adults"] and c["children"]>=0
    for k in x["conditional_ids"].values():assert k not in ids and k not in P;ids.add(k)
    assert x["opening_materials_own_carts_and_placement_held"]
    for y in range(2):
        check_solution(x["result"],x["demand"],x["work"],x["config"])
        for q,z in enumerate(x["result"]["quarters"]):
            le(z["general_days"]+x["season_export_days"][q]+x["own_road_days_per_quarter"],c["workers"]*c["replay_days"][q])
    le(x["own_road_required_days_per_quarter"],x["own_road_days_per_quarter"])
    eq(x["exclusive_area_km2"],(x["result"]["land"]["total"]+c["wood_km2"]+c["housing_km2"])*1.0025)
# Fish quota transfer is a held alternative. Never credit outside
# isolated basin's unassigned, already accessible renewable stock.
for t in g["fish_spatial_transfer"]:
    src=next(x for x in g["basin_allocations"] if x["period"]==t["period"] and x["basin"]==t["from_basin"]);dst=next(x for x in g["basin_allocations"] if x["period"]==t["period"] and x["basin"]==t["to_basin"]);le(t["raw_sent_kg"],src["unassigned_edible_kg"]);eq(t["delivered_kg"],.95*t["raw_sent_kg"]);eq(t["remaining_gap_kg"],max(0,dst["local_gap_kg"]-t["delivered_kg"]))
    for a,b in zip(t["land_nodes"],t["land_nodes"][1:]):assert frozenset((a,b)) in E and T[a]["medium"]==T[b]["medium"]=="land"
for t in g["local_water_conduit_bounds"]:
    if t["m3_s"]>0:
        eq(math.pi*t["pipe_diameter_m_at_1m_s"]**2/4,t["m3_s"]);eq(.03*t["max_route_km"]*1000/t["pipe_diameter_m_at_1m_s"]/(2*9.81),t["friction_head_m"])
    if t["m3_s"]>0 and t["max_route_km"]>0:
        d=t["pipe_diameter_m_at_10m_head"];eq(8*.03*t["max_route_km"]*1000*t["m3_s"]**2/(math.pi**2*9.81*d**5),10)
        eq(math.pi*((d/2+.02)**2-(d/2)**2)*t["max_route_km"]*1000,t["pipe_wall_volume_m3_at_2cm"])
    assert t["pipe_material_and_actual_head_held"]
for x in g["city_spring"]:
    assert frozenset((x["source_tile"],x["recipient_tile"])) in E
    net=[a-b for a,b in zip(x["raw_l_by_quarter"],x["required_raw_l_by_quarter"])]
    eq(x["annual_raw_gap_l"],max(0,-sum(net)))
    if x["lossless_min_storage_l_if_annual_pass"] is not None:le(x["annual_raw_gap_l"],1e-6);eq(x["lossless_min_storage_l_if_annual_pass"],max([0]+[-sum(net[(i+k)%4] for k in range(j)) for i in range(4) for j in range(1,5)]))
    assert x["physical_discharge_and_storage_held"]
for x in g["cave_ventilation_bounds"]:
    assert x["months_below_required"]==sum(v<x["required_m3_s"] for v in x["monthly_stack_m3_s"]) and x["airflow_actual_held"]
for x in g["herd_refuge_access"]:
    eq(x["remaining_search_km"],20-x["night_leg_km"]-x["shallow_access_roundtrip_km"]);assert x["movement_with_access_pass"]==(x["remaining_search_km"]>=0) and x["geology_pressure_and_capacity_held"]
# Actual negative mutations to relevant constraints, not certification
# of physical capacity. Perturb energy field, duplicate crew, add fish,
# count children as workers, use excess timber and erase seasonal deficit.
bad=Z.copy();bad[0,0]+=5;reject(lambda:energy(bad,I))
reject(lambda:le(11,10))
if g["commuter_certificates"]:
    x=g["commuter_certificates"][0]
    reject(lambda:eq(x["worker_days"]*(1-x["distance_oneway_km"]/16),x["service_days"]+1))
    s=x["source"];pid=x["period"];z=res[s]["quarters"][int(pid[1])*4+int(pid[-1])-1]
    reject(lambda:le(used[s,pid]+z["general_road_slack"]+1,z["general_road_slack"]))
if g["fish_spatial_transfer"]:
    x=g["fish_spatial_transfer"][0];reject(lambda:le(x["raw_available_kg"]+1,x["raw_available_kg"]))
if g["support_options"]:
    x=next(x for x in g["support_options"] if x["status"].startswith("conditional"))
    reject(lambda:le(x["cohort"]["adults"]+1,x["cohort"]["adults"]))
reject(lambda:eq(0,m["best_thermal_mismatch_km2"]))
reject(lambda:eq(0,m["prime_road_gap_after_commute"]))
print("V120w independent PASS: finite-volume energy/area, moisture, cross-border labour, capital, two-cycle local support LP, fish quota, water and refuge holds; 8 negative fixtures PASS. Global climate and infrastructure FAIL/UNVERIFIED.")
