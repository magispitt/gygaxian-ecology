"""Independent R12 audit of immutable identities, exact changed-row crosswalk,
seasonal stock conservation, finite expiry reuse, conditional support costs."""
import collections, gzip, hashlib, json, math, sys
from pathlib import Path
R=Path("research/reconciliation")
def read(p):return json.load(gzip.open(p,"rt") if str(p).endswith(".gz") else open(p))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def near(a,b):assert abs(a-b)<=1e-5+1e-8*max(1,abs(a),abs(b)),(a,b)
m=read(R/"v120t_resource_closure.json");p=read(m["plan"]["path"]);l=read(m["ledger"]["path"]);base=read(R/"v120s_constructive_candidate_ledger.json.gz");delta=read(m["delta"]["path"])
for x in [m["plan"],m["ledger"],m["delta"],m["residual_index"]]:assert sha(x["path"])==x["sha256"]
for path,h in p["inputs"].items():assert sha(path)==h,path
if len(sys.argv)>1:assert sha(sys.argv[1])==read(R/"v119w_mandatory_census.json")["source_sha256"]
idx=lambda rows:{x["id"]:x for x in rows}
pop=idx(l["populations"]);oldpop=idx(base["populations"]);assert all(pop[i]==v for i,v in oldpop.items())
assert sum(bool(v.get("census_interval")) for v in pop.values())==1848
assert len({v["census_interval"]["pool_id"] for v in pop.values() if v.get("census_interval")})==1173
for k in ("accounts","access","sources","holds","dependencies","parameters","resources"):
    a=idx(l[k]);assert all(a[x["id"]]==x for x in base[k]),k
for k in ("faces","claims","workers"):
    a=idx(l["ownership"][k]);assert all(a[x["id"]]==x for x in base["ownership"][k]),k
dd={(x["period"],x["prior"]["id"]):x for x in delta["demands"]};sd={(x["period"],x["prior"]["id"]):x for x in delta["stocks"]}
assert len(dd)==len(delta["demands"]) and len(sd)==len(delta["stocks"])
accounts=idx(l["accounts"]);routes=idx(l["access"]);resources=idx(l["resources"]);prev={};opening={};inventory=[];changes=set();stock_changes=set()
for o,b in zip(l["periods"],base["periods"]):
    ds=idx(o["demands"]);ss=idx(o["stocks"]);assert len(ds)==len(o["demands"]) and len(ss)==len(accounts)
    for d in b["demands"]:
        k=(o["id"],d["id"]);x=dd.get(k)
        if x:
            changes.add(k);assert x["prior"]==d and x["after"]==[ds[i] for i in x["replacement_ids"]]
            assert d["required"] is not None and not pop[d["population_id"]].get("reference_only")
            assert all(y["population_id"]==d["population_id"] for y in x["after"])
            if d["satisfied"]>0:assert d["id"] in x["replacement_ids"] and ds[d["id"]]["satisfied"]>=d["satisfied"]
        else:assert ds[d["id"]]==d,k
    for s in b["stocks"]:
        k=(o["id"],s["id"]);x=sd.get(k);n=ss[s["id"]]
        if x:
            stock_changes.add(k);assert x["prior"]==s and x["after"]==n
            assert all(n[key]==s[key] for key in s if key!="losses"),k
        else:assert n==s,k
    for k in ("allocations","transfers","conversions"):
        a=idx(o[k]);assert all(a[x["id"]]==x for x in b[k]),k
    net={i:s["opening"]+s["production"]-sum(x["amount"] for x in s["losses"]) for i,s in ss.items()}
    used=collections.defaultdict(float);fill=collections.defaultdict(float)
    for a in o["allocations"]:
        net[a["account_id"]]-=a["amount"];fill[a["demand_id"]]+=a["amount"];used[a["access_id"]]+=a["amount"]
        assert accounts[a["account_id"]]["resource_id"]==ds[a["demand_id"]]["resource_id"]
        if a["id"].startswith("R12:"):assert not pop.get(accounts[a["account_id"]]["population_id"],{}).get("census_interval"),a["id"]
    for a in o["transfers"]:
        net[a["from"]]-=a["amount"];net[a["to"]]+=a["amount"];used[a["access_id"]]+=a["amount"]
    for a in o["conversions"]:
        net[a["from"]]-=a["input"];net[a["to"]]+=a["output"];near(a["output"],a["input"]*a["yield"])
        if a["id"].startswith("R12:"):assert not pop.get(accounts[a["from"]]["population_id"],{}).get("census_interval"),a["id"]
    for i,n in used.items():
        cap=routes[i]["capacity_per_period"]
        if cap is not None:assert n<=cap+1e-5+1e-8*cap
    for i,s in ss.items():
        near(net[i],s["closing"])
        if i in prev:near(s["opening"],prev[i])
        else:opening[i]=s["opening"]
        prev[i]=s["closing"]
        if o["ordinal"]%4==3:near(s["closing"],opening[i])
    for i,d in ds.items():
        near(fill[i],d["satisfied"])
        if d["required"] is None:assert d["unmet"] is None
        else:near(fill[i]+d["unmet"],d["required"])
        if o["ordinal"]>=4 and (d["unmet"] is None or d["unmet"]>1e-8*max(1,d["required"])):
            x=pop[d["population_id"]];cl="mandatory" if x.get("census_interval") else "historical_reference_support" if x.get("reference_only") else "selected_support"
            inventory.append(dict(period=o["id"],id=i,population=d["population_id"],resource=d["resource_id"],klass=cl,scope=d["scope"],unmet=d["unmet"]))
    # Only actual unused current-quarter forage/time and accessible fish
    # expiry changes from prior accounts; exact old harvest stays intact.
    loss=lambda rows,reason:sum(x["amount"] for x in rows if x["reason"]==reason)
    consumed=collections.defaultdict(float)
    for t in p["transfers"]:
        if t["period"]!=o["id"]:continue
        near(t["delivered_kg"],.95*t["raw_kg"]);near(t["work_days"],t["raw_kg"]*(1/900+1/360))
        consumed[t["forage_account"],"unused forage expires"]+=t["raw_kg"]
        consumed[t["work_account"],"unused seasonal worker-days"]+=t["work_days"]
    fk=sum(x["kg"] for x in p["fish_surplus"] if x["period"]==o["id"])
    consumed["R9:fish:temperate_freshwater:f","unharvested new surplus density turnover; not food"]+=fk/.65
    for (i,reason),n in consumed.items():near(loss(idx(b["stocks"])[i]["losses"],reason)-loss(ss[i]["losses"],reason),n)
    for z in p["scopes"]:
        if z["status"]!="conditional_LP":continue
        q=o["ordinal"]%4;scope="R12:"+z["id"];co=z["cohort"]
        w=next(x for x in l["ownership"]["workers"] if x["owner"]==scope)
        a=next(x for x in accounts.values() if x["worker_claim_id"]==w["id"])
        near(ss[a["id"]]["production"],co["workers"]*co["replay_days"][q]+co["housing_days"][q])
        assert ss[a["id"]]["production"]<=co["gross"][q]+1e-5
        # Each synthetic destination mass delivered exactly once in its new scope.
        expected=collections.defaultdict(float)
        for x in z["synthetic"][q]:
            r=x["resource_id"] if x["resource_id"]!="RES:crop_dry" else "RES:V120l_crop:cereal"
            expected[x["population_id"],r]+=x["required"]
        actual=collections.defaultdict(float)
        for f in o["allocations"]:
            if accounts[f["account_id"]]["scope"]!=scope:continue
            d=ds[f["demand_id"]];key=(d["population_id"],d["resource_id"])
            if key in expected:actual[key]+=f["amount"]
        assert actual.keys()==expected.keys()
        for k,v in expected.items():near(actual[k],v)
assert changes==dd.keys() and stock_changes==sd.keys()
assert inventory==read(m["residual_index"]["path"])
# Independent area, population, and annual residual reconciliation.
faces=idx(l["ownership"]["faces"]);priorfaces=idx(base["ownership"]["faces"])
for medium,v in m["areaByMedium"].items():near(sum(x["area_km2"] for x in faces.values() if x["medium"]==medium),v)
near(m["planetary_surface_km2"],sum(x["area_km2"] for x in faces.values() if x["medium"] in ("marine","land","freshwater","marine_reserve")))
near(m["radius_km"],math.sqrt(m["planetary_surface_km2"]/(4*math.pi)))
near(sum(x["additional_humans"] for x in m["results"]),sum(x["quantity"] for i,x in pop.items() if i.startswith("SUPPORT:V120t:")))
assert all(x["quantity"]==int(x["quantity"]) for i,x in pop.items() if i.startswith("SUPPORT:V120t:"))
near(sum(x["additional_cattle"] for x in m["results"]),sum(x["quantity"] for i,x in pop.items() if i.startswith("SUPPORT:V120l:R12_")))
agg=collections.defaultdict(lambda:[0,0,0])
for x in inventory:
    a=agg[x["resource"]+"|"+x["klass"]]
    if x["unmet"] is None:a[2]+=1
    else:a[0]+=x["unmet"];a[1]+=1
assert agg.keys()==m["residual_by_resource_identity"].keys()
for k,(n,f,u) in agg.items():
    v=m["residual_by_resource_identity"][k];near(n,v["finite_unmet"]);assert (f,u)==(v["finite_rows"],v["unknown_rows"])
# Conditional finite specialized event schedules: cyclic interval coverage,
# not credited supply or a substitute for unknown mass/compatible donors.
wind=p["special"]["homewind"];days=wind["conditional_event_days"];assert len(days)==wind["cycle_events"]==30
assert max(b-a for a,b in zip(days,days[1:]+[730]))<=wind["source_max_gap_days"]
rock=p["special"]["galeb_duhr"];days=rock["conditional_days_per_individual"]
assert len(days)*rock["population"]==rock["conditional_two_year_meals"]==100
assert max(b-a for a,b in zip(days,days[1:]+[730]))<=90 and rock["meal_mass_kg"] is None
psp=p["special"]["thought_eater"];assert psp["required_PSP_per_day"]*365==psp["required_PSP_per_year"]
assert all(x["donors"]==math.ceil(432/x["PSP_per_day"]) for x in psp["surplus_donor_thresholds"])
assert not m["physical_accommodation"] and not m["periodic_global_balance"] and not m["minimum_proven"]
print("PASS independent R12 exact prior identity/flow reconciliation, seasonal mass/time, expiry debits, support costs, residual index and area; global ecology FAIL")
