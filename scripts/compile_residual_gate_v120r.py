"""R10 residual decision gate: targeted source classification, existing R4 LP,
and conservative periodic local surplus reconciliation. No active adoption."""
import collections as C, csv, gzip, hashlib, json, math, sys
from pathlib import Path
from compile_agriculture_candidate_v120l import read, solve, DAYS, config, CROP
R=Path("research/reconciliation")
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def close(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-5),(a,b)
def total(xs):return sum(xs)
def packed(x):return gzip.compress(json.dumps(x,separators=(",",":"),ensure_ascii=False,allow_nan=False).encode(),compresslevel=9,mtime=0)
def emit(p,b):
    if "--write" in sys.argv:Path(p).write_bytes(b)
    else:assert Path(p).read_bytes()==b,"nonreproducible "+str(p)
def jsonbytes(x):return (json.dumps(x,indent=2,ensure_ascii=False,allow_nan=False)+"\n").encode()
def index(xs):return {x["id"]:x for x in xs}
def residual(p,hab,resource):
    return [x for x in p["demands"] if x["habitat_id"]==hab and x["resource_id"]==resource and x["unmet"] is not None and x["unmet"]>1e-7]
def loss(s,label):return sum(x["amount"] for x in s["losses"] if x["reason"]==label)
def debit_loss(s,label,n):
    assert n>=0 and n<=loss(s,label)+1e-6
    for v in s["losses"]:
        if v["reason"]==label:
            take=min(v["amount"],n);v["amount"]-=take;n-=take
    close(n,0)
    s["losses"]=[x for x in s["losses"] if x["amount"]>1e-9]
def assessment(l):
    result={}
    for p in l["periods"][4:]:
        for d in p["demands"]:
            a=result.setdefault(d["resource_id"],dict(closed=0,held=0,unknown=0,required=0,satisfied=0,unmet=0))
            if d["required"] is None:a["unknown"]+=1;continue
            for k in ("required","satisfied","unmet"):a[k]+=d[k]
            a["closed" if d["unmet"]<=1e-6*max(1,d["required"]) else "held"]+=1
    return result
def counts(a):return {k:sum(x[k] for x in a.values()) for k in ("closed","held","unknown")}
def lp_result(r):
    if not r["success"]:return {k:r[k] for k in ("success","status","message")}
    return dict(success=True,land=r["land"],herd=r["herd"],stage=r["stage"],work_factor=r["work_factor"],quarter_days=[x["general_days"] for x in r["quarters"]],quarter_hay=[x["hay"] for x in r["quarters"]],quarter_meat_bank=[x["meat"] for x in r["quarters"]],quarter_dairy_bank=[x["dairy"] for x in r["quarters"]],crop_ha=r["crop_ha"],max_equality_residual_scaled=r["max_equality_residual_scaled"])
def main():
    q=read(R/"v120q_missing_supplies.json");l=read(q["ledger"]["path"]);old=read(q["ledger"]["path"])
    W=read(R/"v119w_mandatory_census.json");N=read(R/"v120n_candidate_agriculture.json");A=read(R/"v120l_agriculture_candidate.json");P=read(R/"v120p_demographic_conventions.json")
    source=read("data/residual_diets_v120r.json");assert source["source_sha256"]==W["source_sha256"]
    pools={x["id"]:x for p in W["parts"] if p.get("pools") for x in read(p["path"])["pools"]}
    evidence={id:e for e in source["evidence"] for id in e["profiles"]}
    region={x["habitat"] for x in q["remote_wild"]};pm=index(l["populations"]);am=index(l["accounts"])
    profile=lambda d:pools[pm[d["population_id"]]["census_interval"]["pool_id"]]
    def ev(d):
        z=profile(d);return evidence["GROUP:HUMAN" if z["taxon"]=="GROUP:HUMAN" else z["profile"]]
    compatible=lambda d:ev(d)["class"] not in ("live_prey_access","associated_hunter","unresolved_insect_diet")
    annual=l["periods"][4:]
    def remote(p):return [d for d in p["demands"] if d["scope"]=="R3" and d["resource_id"]=="RES:animal_edible" and d["habitat_id"] in region and d["unmet"] is not None and d["unmet"]>1e-7]
    audit=[];byclass=C.defaultdict(float);byhab=C.defaultdict(float);groups=C.defaultdict(float)
    for p in annual:
        for d in remote(p):
            z=profile(d);e=ev(d);byclass[e["class"]]+=d["unmet"];groups[z["id"]]+=d["unmet"]
            if compatible(d):byhab[d["habitat_id"]]+=d["unmet"]
            audit.append(dict(period=p["id"],id=d["id"],pool=z["id"],profile=z["profile"],habitat=d["habitat_id"],kg_wet=d["unmet"],classification=e["class"],source_pages=e["pages"],managed_flesh_compatible_conditional=compatible(d)))
    close(total(byclass.values()),total(x["remaining_r3_wild_kg"] for x in q["remote_wild"]))
    # Existing R6 local budgets and producer parcels. One alternative replaces
    # the local farm solution if adopted, never adds the old and new work/land.
    local={x["id"]:x for x in N["local"]};a4={x["id"]:x for x in A["free_local"]}
    tech=N["local"][0]["config"];test=[]
    for hab in sorted(region):
        need=[total(d["unmet"] for d in remote(p) if d["habitat_id"]==hab and compatible(d)) for p in annual]
        if hab in local:
            z=local[hab];cfg=z["config"];work=z["work"];dem=z["demand"];cap=z["result"]["land"]
        elif hab in a4 and hab=="conditional:free_farm":
            z=a4[hab];cfg=z["config"];work=z["work"];dem=z["demand"];cap=z["fixed"].get("land",z["cap"])
        else:
            test.append(dict(habitat=hab,eligible_meat_kg=need,status="no existing local farm labour/parcel certificate",independent_cattle_ideal=sum(need)/26.76));continue
        dem=[dict(d,other_meat=d.get("other_meat",0)+need[i]) for i,d in enumerate(dem)]
        fixed=solve(dem,work,cfg,{k:v*(1+1e-8) for k,v in cap.items()},1e3,force_work=1)
        relaxed=solve(dem,work,cfg,{},1e3,force_work=1)
        factor=solve(dem,work,cfg,{},1e3,objective="work")
        test.append(dict(habitat=hab,eligible_meat_kg=need,existing_land=cap,existing_work=work,fixed=lp_result(fixed),relaxed_land=lp_result(relaxed),minimum_work_factor_relaxed_land=lp_result(factor),independent_cattle_ideal=sum(need)/26.76,status="analytical alternative not adopted; no new stage/route/site certified"))
    # Limbo: reuse traditional LP, transfer fixed existing demand only. No
    # resident qualifies automatically as a worker. 40% is sensitivity, not
    # a demographic inference. Explicit crop and livestock requirements.
    L="uncredited:plane:Limbo";limN=q["limbo"]["reference_people"];crop=[total(d["unmet"] for d in residual(p,L,"RES:crop_dry")) for p in annual];wet=[total(d["unmet"] for d in residual(p,L,"RES:animal_edible")) for p in annual]
    lim=[]
    for label,share in [("inherited_meat_and_crop",None),("plant_forward_95pct_energy",.95)]:
        d=[];w0=math.floor(.4*limN)
        # Same 2.5 MJ per gross service-day comparator as R6. Charge it
        # even if some potential days are unused. No free worker calories.
        extra=[w0*x*2.5 for x in (55,65,50,55)]
        for i,days in enumerate(DAYS):
            energy=14*crop[i]+6*wet[i]+extra[i]
            dry_share=(14*crop[i])/(14*crop[i]+6*wet[i]) if share is None else share
            d.append(dict(other_crop=energy*dry_share/14 if share is None else 0,other_meat=energy*(1-dry_share)/6,human_crop=0 if share is None else energy*dry_share/14,other_water=limN*20*days))
        work=dict(general=[w0*x for x in (55,65,50,55)],husbandry=[0]*4,freight=[0]*4,reap_window=[w0*25]*4)
        # Mathematical min service factor only; no actual adult assignment.
        f=solve(d,work,tech,{},1e5,objective="work");trial=solve(d,work,tech,{},1e5,force_work=1)
        lim.append(dict(branch=label,quarter_demands=d,resident_workers_proxy=w0,gross_role_calorie_debit_MJ=extra,minimum_existing_worker_equivalents=w0*f["work_factor"] if f["success"] else None,worker_factor=lp_result(f),fixed_worker_planar=lp_result(trial),daily_food_transport_kg=(sum(x["other_crop"]+x["other_meat"]+sum(x["human_crop"]*14*tech["energy_fractions"][i]/c[1] for i,c in enumerate(CROP)) for x in d)/365),verified_eligible_workers=None,verified_light_soil_recharge=None,planetary_area_credit=0))
    # Supersede replay-cycle Y0 duplicate that escaped R9 because its embedded
    # retained origin says Y1Q4. Preserve exact original and source/day ratio.
    delta={"superseded_calendar_duplicates":[],"replaced_demand_rows":[],"new_allocations":[],"loss_reallocations":[]}
    p=l["periods"][3];r3={x["origin_id"]:x for x in p["demands"] if x["scope"]=="R3"}
    remove=set()
    for d in p["demands"]:
        if not d["scope"].startswith(("R4:farm","R6:")) or ":held:" not in d.get("origin_id",""):continue
        t=r3.get(d["origin_id"].split(":held:")[1].replace("Y1Q4:","Y0Q4:",1))
        if not t:continue
        assert all(d[k]==t[k] for k in ("population_id","habitat_id","resource_id")) and d["satisfied"]==0
        close(d["required"],t["required"]*91/92);assert not any(a["demand_id"]==d["id"] for a in p["allocations"])
        delta["superseded_calendar_duplicates"].append(dict(period=p["id"],superseded=d,retained_id=t["id"],reason="exact R3 origin across replay label; duplicate 91-day copy of 92-day source day demand"));remove.add(d["id"])
    assert len(remove)==260;p["demands"]=[d for d in p["demands"] if d["id"] not in remove]
    # Conditional local dairy branch: only an actual same-site uncredited
    # surplus, not spoilage, and already fed idle support worker-days.
    # Energy-only substitution uses R4 coefficients. Source omnivory and
    # coarse nutrient comparator, not proof of actual dwarf/gnome nutrition.
    dairyRes="RES:V120l_preserved_dairy";energyRes="RES:R10_omnivore_animal_energy";workRes="RES:ag_worker_day"
    l["scenario_id"]="V120r:R10:residual_decision_candidate";l["exclusive_set"]="R10:separate_conditional_not_active"
    l["sources"].append(dict(id="R10",ref="docs/RESIDUAL_DECISION_GATE_V120R.md; data/residual_diets_v120r.json",evidence="Source omnivory plus R4 energy/protein/fat and R6 handling/time rates; conditional local dairy uses only pre-existing uncredited surplus and unallocated work. No new area or population."))
    l["resources"].append(dict(id=energyRes,unit="MJ",kind="physical",provenance=["R10"]))
    chosen={"conditional:cold_settlements":["V119u/S0122_nested_balanced/ordinary"],"conditional:mountain_settlements":["V119u/S0121_nested_balanced/ordinary","V114/tinker_gnome_nested/named"]}
    dairy_results=[]
    for hab,ids in chosen.items():
        da=next(a for a in l["accounts"] if a["habitat_id"]==hab and a["resource_id"]==dairyRes)
        wa=next(a for a in l["accounts"] if a["habitat_id"]==hab and a["resource_id"]==workRes and a["population_id"].startswith("SUPPORT:V120n:"))
        scope=da["scope"];aid="R10:"+hab+":delivered_energy";channel="+".join(sorted(da["parcel_ids"]))+"|"+energyRes
        l["accounts"].append(dict(id=aid,resource_id=energyRes,habitat_id=hab,population_id=None,stock_key=channel+"|main",physical_lot=channel+"|main",lane="main",production_channel=channel,worker_claim_id=None,parcel_ids=da["parcel_ids"],scope=scope,provenance=["R10"]))
        er="R10:"+hab+":food_access";wr="R10:"+hab+":work_access"
        maxima=[0,0]
        for p in l["periods"]:
            ss=index(p["stocks"]);ds=ss[da["id"]];ws=ss[wa["id"]]
            p["stocks"].append(dict(id=aid,opening=0,production=0,closing=0,production_ref=None,losses=[],provenance=["R10"]))
            if p["ordinal"]%4!=0:continue
            rows=[d for d in remote(p) if d["population_id"] in ids and d["habitat_id"]==hab]
            assert len(rows)==len(ids)
            required=sum(d["unmet"] for d in rows);energy=required*6;delivered=energy/18.8;raw=delivered/.95;days=raw/360
            available=loss(ds,"uncredited surplus");idle=loss(ws,"unused seasonal worker-days")
            assert raw<=available and days<=idle and all(d["satisfied"]==0 and ev(d)["class"]=="omnivore" for d in rows)
            debit_loss(ds,"uncredited surplus",raw);debit_loss(ws,"unused seasonal worker-days",days)
            handling=raw-delivered;ds["losses"].append(dict(amount=handling,reason="R10 incremental local handling loss"))
            p["conversions"].append(dict(id="R10:"+p["id"]+":"+hab+":energy_conversion",**{"from":da["id"],"to":aid},input=delivered,output=energy,yield_=18.8,basis="MJ/kg_edible_wet",provenance=["R10"]))
            p["conversions"][-1]["yield"]=p["conversions"][-1].pop("yield_")
            for d in rows:
                oldrow=dict(d);kg=d["unmet"];e=kg*6;dairykg=e/18.8;popid=d["population_id"]
                # Preserve the previously served cereal and meat. Compute
                # transparent whole-proxy macro fractions for this branch.
                cereal=sum(x["satisfied"] for x in p["demands"] if x["population_id"]==popid and x["resource_id"]=="RES:V120l_crop:cereal")
                meat=sum(x["satisfied"] for x in p["demands"] if x["population_id"]==popid and x["resource_id"]=="RES:managed_animal_edible")
                E=14*cereal+6*meat+e;protein=.10*cereal+.18*meat+.19*dairykg;fat=.025*cereal+.10*meat+.40*dairykg
                d.update(resource_id=energyRes,required=e,satisfied=e,unmet=0,scope="R10:conditional_dairy",prior_scope="R3",prior_resource_id=oldrow["resource_id"],prior_required=kg,provenance=d["provenance"]+["R10"])
                delta["replaced_demand_rows"].append(dict(period=p["id"],original=oldrow,retained_id=d["id"],alternative_MJ=e,protein_fraction=protein*17/E,fat_fraction=fat*37/E,whole_proxy_MJ=E,actual_nutrient_adequacy=None))
                al=dict(id="R10:"+p["id"]+":dairy:"+d["id"],account_id=aid,demand_id=d["id"],amount=e,access_id=er,provenance=["R10"])
                p["allocations"].append(al);delta["new_allocations"].append(dict(period=p["id"],allocation=al))
            workid="R10:"+p["id"]+":"+hab+":local_food_haul"
            workd=dict(id=workid,population_id=wa["population_id"],habitat_id=hab,resource_id=workRes,required=days,satisfied=days,unmet=0,scope="R10:conditional_dairy",origin_id=workid,provenance=["R10"])
            p["demands"].append(workd);a=dict(id=workid+":alloc",account_id=wa["id"],demand_id=workid,amount=days,access_id=wr,provenance=["R10"]);p["allocations"].append(a);delta["new_allocations"].append(dict(period=p["id"],allocation=a))
            delta["loss_reallocations"].append(dict(period=p["id"],habitat=hab,dairy_account=da["id"],worker_account=wa["id"],old_uncredited_surplus_kg=available,raw_dairy_used_kg=raw,delivered_dairy_kg=delivered,added_handling_loss_kg=handling,old_idle_worker_days=idle,used_worker_days=days,substituted_meat_proxy_kg=required,energy_MJ=energy))
            if p["ordinal"]>=4:dairy_results.append(delta["loss_reallocations"][-1])
            maxima=[max(maxima[0],energy),max(maxima[1],days)]
        for rid,res,cap in ((er,energyRes,maxima[0]),(wr,workRes,maxima[1])):
            l["access"].append(dict(id=rid,from_habitat=hab,to_habitat=hab,resource_id=res,status="provisional",capacity_per_period=cap,provenance=["R10"]))
        l["holds"].append(dict(id="R10:"+hab+":dairy_nutrition_and_access",status="unresolved",note="Finite same-locality preserved-dairy surplus and existing pre-fed worker capacity only. Actual dietary tolerance/amino acids, cold storage, routes, distribution to settled groups, hygiene and source-independent farm placement unverified. Only animal-energy proxy conditionally replaced; original wild-food mass remains reversible in delta.",provenance=["R10"]))
    # Geometry-only bounds retained, no relocation. Exact inherited exclusive
    # producer areas, ideal annual vs no-carry; illustrative equal-area shapes.
    fish=[]
    for f in q["fish"]:
        D=sum(f["need_kg"]);per=[f["phases"][i]["per_km2_quota_kg"] for i in range(4)]
        annual_access=D/sum(per);perfect=D/(f["gross_fish_kg_km2_year"]*(1-f["competition"]-f["turnover"])*f["edible"])
        area=f["selected_area_km2"];g=dict(id=f["id"],annual_demand_kg=D,area_km2=area,prior_area_km2=f["prior_reservation_km2"],no_carry_km2=f["necessary_no_carry_area_km2"],ideal_annual_access_km2=annual_access,ideal_perfect_access_km2=perfect,conditional_disk_radius_km=math.sqrt(area/math.pi),productive_volume_m3=area*1e6*f["productive_depth_m"],oxygenated_volume_m3=area*1e6*f["oxygenated_depth_m"],actual_site_verified=False)
        if f["id"]=="warm_temperate_sahuagin":
            g.update(typical_lair_band_width_km=64.37-35.41,rectangular_band_length_km=area/(64.37-35.41),whole_travel_strip_length_km=area/80.47,capital_canyon_hold=True,relocation_authorized=False)
        fish.append(g)
    # Residual fish proxy audit: source fact versus nutrient/geometry model.
    # A fish-labelled row is not necessarily a fish-specific source obligation.
    ff={x["stat_id"]:x for x in csv.DictReader(open("data/full_profiles.csv"))}
    fish_source={
      "S0149":("alternative_small_prey",[119],"Frogs hunt insects, fish and small mammals; no fixed fish proportion."),
      "S0150":("alternative_small_prey",[119],"Frog entry; retain prey size, capture and access, no assigned replacement mass."),
      "S0173":("omnivore_meat_preference",[133],"Cyclopskin can eat diverse animal/plant food and prefer meat."),
      "S0174":("omnivore_table",[133],"Cyclops omnivore table; separate source/identity, no mandated fish percentage."),
      "S0186":("fresh_food_livestock",[145],"Image review: stone giants require fresh food; trade for herd animals and keep giant goats for milk/cheese/butter. No old preserved or mandatory stock use."),
      "S0227":("horse_like_prey",[178],"Griffon horse and horse-kin prey preference; generic fish proxy not a verified replacement."),
      "S0242":("wrong_herbivore_proxy",[189],"Image review: hippocampus grazes seaweed/soft vegetation; molluscs/coral fallback, no fish diet assumption. Replace only after plant/substrate rates established."),
      "S0475":("fish_specific",[358],"Narwhal fish diet table; retain cold-marine seasonal prey requirement."),
      "S0435":("aquatic_carnivore",[331],"Giant squid carnivore, actual accessible prey/placement held.")
    }
    fa=C.defaultdict(float)
    for p in l["periods"][4:]:
        for d in p["demands"]:
            if d["resource_id"]!="RES:fish_edible" or d["unmet"] is None or d["unmet"]<1e-6:continue
            pop=pm[d["population_id"]];z=pools.get(pop.get("census_interval",{}).get("pool_id"),{})
            fa[d["habitat_id"],z.get("profile")]+=d["unmet"]
    fish_audit=[]
    for (h,i),v in sorted(fa.items(),key=lambda x:-x[1]):
        x=ff.get(i,{});typ,pages,note=fish_source.get(i,("detail_unresolved",[int(x["printed_page"])] if x.get("printed_page") else [],"Existing table label only; no new dietary or area credit."))
        fish_audit.append(dict(habitat=h,profile=i,name=x.get("name"),table_diet=x.get("diet_value"),wet_fish_proxy_kg=v,classification=typ,pages=pages,note=note,new_credit=0))
    # Remaining source/owner gates have separate meanings; no implicit zero.
    for id,note in [("limbo","Native stable terrain/soil, light, water, sustained crop and animal renewal, work identities and route capacity not established by MM. Separate plane, no planetary surface."),("specialized","No unquantified host, psionic, inorganic, construct or magical supplies credited; mandatory identities protected. Literal closed illithid replacement remains below one; owner must settle acceptance horizon."),("geometry","Warm-temperate S0392 candidate habitat still conflicts with historical subtropical capital. Required shelf/canyon and nursery, freshwater depth, thermal/oxygen conditions, mountain fish routes and cave site capacity remain unverified.")]:
        l["holds"].append(dict(id="R10:"+id,status="unresolved",note=note,provenance=["R10"]))
    rec=assessment(l);files=[R/"v120q_missing_supplies.json",Path(q["ledger"]["path"]),Path(q["delta"]["path"]),R/"v119w_mandatory_census.json",R/"v120n_candidate_agriculture.json",R/"v120l_agriculture_candidate.json",R/"v120p_demographic_conventions.json",R/"v119r_geographic_constraints.json",R/"v119s_aquatic_ledger.json",R/"v119s_planar_ledger.json",Path("data/residual_diets_v120r.json"),Path("data/full_profiles.csv"),Path("data/compact_profiles.csv")]
    files.extend(Path(p["path"]) for p in W["parts"] if p.get("pools") or p.get("profiles"))
    ledger=R/"v120r_residual_candidate_ledger.json.gz";dpath=R/"v120r_residual_candidate_delta.json.gz";out=R/"v120r_residual_gate.json";lb=packed(l);db=packed(delta)
    m=dict(version="V120r",parent="abcdb6ed3de1b4fd7e5883f2ed890f6fd3a1bf80",active="V120h",mandatory="V119w",inputs={str(p):sha(p) for p in files},ledger=dict(path=str(ledger),sha256=hashlib.sha256(lb).hexdigest()),delta=dict(path=str(dpath),sha256=hashlib.sha256(db).hexdigest()),remote_source_audit=audit,remote_wild_by_class=dict(byclass),remote_compatible_kg=sum(byhab.values()),remote_specialized_or_unresolved_kg=sum(byclass.values())-sum(byhab.values()),remote_distinct_pools=len(groups),local_meat_LP_alternatives=test,limbo_planar_alternatives=lim,limbo_trade=dict(source_payload_kg=None,source_roundtrips_day=None,verified_export_supply_kg=0,annual_inherited_food_kg=sum(crop)+sum(wet),water_l_at_20_per_day=limN*20*365,trade_trips_per_day=q["limbo"]["trade_shipments_per_day"]),conditional_dairy=dairy_results,original_assessment=q["new_assessment"],new_assessment=counts(rec),assessment_by_resource=rec,underground_city_analytical=q["city_food_analytical"],geometry_bounds=fish,residual_fish_source_audit=fish_audit,area=q["area"],opening_physical_accommodation="UNVERIFIED",global_periodic_feasibility="FAIL",closed_illithid_persistence="FAIL",all_indefinite_persistence="NOT_ESTABLISHED",active_ledger_changed=False,global_census_changed=False,area_credit_authorized=False,resource_credit_authorized=False,historical_failed_screens_preserved=72,global_ecological_feasibility=False,physical_accommodation_verified=False)
    for path,b in ((ledger,lb),(dpath,db),(out,jsonbytes(m))):emit(path,b)
    print("PASS R10 deterministic source, LP and local surplus proposal",m["remote_compatible_kg"],m["remote_specialized_or_unresolved_kg"],m["new_assessment"],"physical site held")
if __name__=="__main__":main()
