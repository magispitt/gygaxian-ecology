"""R6 scoped analytical agriculture expansion; reuse R4 periodic LP, no active credits."""
import json, math, hashlib
from pathlib import Path
from compile_agriculture_candidate_v120l import solve, workrows, DAYS, load, read
R=Path("research/reconciliation")
OUT=R/"v120n_candidate_agriculture.json"
def digest(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def cohort(b):
    # Independent conditional support humans, not the owner population or V119w.
    # A finite age-specific survivorship comparator, not a published monster rate.
    ages=[math.floor(b*(.98**min(a,18))*(.99**max(a-18,0))) for a in range(48)]
    j,a=sum(ages[:18]),sum(ages[18:]); w=math.floor(a*.8)
    # One service-day per adult per quarter set aside for shelter maintenance.
    gross=[w*x for x in [55,65,50,55]]
    net=[x-a for x in gross]
    if not b:net=[0]*4
    return dict(births=b,ages=ages,children=j,adults=a,workers=w,gross=gross,net=net,
                housing_days=[a]*4,housing_km2=(a+j)*30/1e6,
                deaths=b,adult_entries=ages[18],adult_exits=ages[18],
                births_per_adult_female=b/max(1,a//2))
def augmented(local,b,existing=True):
    c=cohort(b)
    work={k:list(v) for k,v in local["work"].items()}
    # Chosen local witness uses general adults only; restricted tasks are
    # conservatively not credited here (R4 screening still compares all roles).
    if not existing:work={k:[0]*4 for k in work}
    for k in ("husbandry","freight"):work[k]=[0]*4
    demand=[dict(x) for x in local["demand"]]
    support=[]
    for q,days in enumerate(DAYS):
        work["general"][q]+=c["net"][q]
        work["reap_window"][q]+=min(c["net"][q],c["workers"]*25)
        # Extra labour energy also includes shelter work. No wildlife claim.
        ae=c["adults"]+.5*c["children"]
        extra=c["gross"][q]*2.5 + max(0,c["housing_days"][q]-(c["gross"][q]-c["net"][q]))*2.5
        support.append({
            "adult_crop":(c["adults"]*10*days+extra)*.95/14,
            "adult_meat":(c["adults"]*10*days+extra)*.05/6,
            "adult_water":c["adults"]*13*days,
            "child_crop":c["children"]*5*days*.95/14,
            "child_meat":c["children"]*5*days*.05/6,
            "child_water":c["children"]*11.5*days})
        for k in ("crop","meat","water"):demand[q]["human_"+k]=demand[q].get("human_"+k,0)+support[-1]["adult_"+k]+support[-1]["child_"+k]
    return c,work,demand,support
def main():
    l=read(R/"v120l_agriculture_candidate.json");m=read(R/"v120m_special_dependency_candidates.json")
    f=l["free"][-1]; cfg=f["config"]
    assert sum(sum(f["work"][k]) for k in ("general","husbandry","freight"))==6084259
    # Conditional infrastructure/animal-traction sensitivity, not established source rate:
    # shared watering points/gravity delivery, larger herd management units and
    # cart loading. No modern machinery, no magic, no increase in edible/recruitment rate.
    tech=cfg|dict(id="R6_collective_water_cart",care=80,water_rate=8000,haul=360,hay_rate=900,reap=[7,10,10],thresh=150)
    higher=tech|dict(id="R6_high_service_threshold",care=120,water_rate=12000,haul=480)
    tests=[]
    for c in (cfg,tech,higher):
        for cap in (f["cap"],{}):
            x=solve(f["demand"],f["work"],c,cap,1e3,objective="work")
            tests.append(dict(config=c,cap=cap,result={k:x.get(k) for k in ("success","work_factor","land","herd")},pooled_not_local=True))
    local_rows=[]
    for local in l["free_local"]:
        h=local["id"]
        if h=="conditional:free_farm":continue
        # Select one technology across all new local witnesses; no area is credited.
        def check(b,config=tech,cap=None):
            c,w,d,s=augmented(local,b)
            return solve(d,w,config,cap or {},1e3,force_work=1),c,w,d,s
        base=check(0)[0]
        if base["success"]:lo=hi=0
        else:
            # Bounded analytical bracket, then bisection in cohort births;
            # only finite LPs, no new ecology searches. Recheck selected point.
            lo,hi=0,16
            while hi<=32768 and not check(hi)[0]["success"]:lo,hi=hi,hi*2
            if hi>32768:
                local_rows.append(dict(id=h,status="held",reason="no conditional local balance within bracket",base=base));continue
            while hi-lo>1:
                mid=(lo+hi)//2
                if check(mid)[0]["success"]:hi=mid
                else:lo=mid
        # Small finite slack to avoid fragile boundary and allow worker effort shocks.
        selected=math.ceil(hi*1.10) if hi else 0
        x,c,w,d,s=check(selected)
        assert x["success"],(h,selected)
        tight=check(hi)[0]
        # test inherited general labour only at chosen improved rate,
        # and baseline technology with the newly added cohort.
        prior=check(selected,cfg)[0]
        bad=check(selected,tech|{"yields":[.8*y for y in tech["yields"]],"forage_yield":tech["forage_yield"]*.8})[0]
        # Work budgets per provider match replay; net service distributed by
        # using integer seasonal days for support workers (round down).
        if c["workers"]:
            per=[v//c["workers"] for v in c["net"]]
            c["replay_net"]=[c["workers"]*v for v in per]
            c["replay_days"]=per
            w["general"]=[local["work"]["general"][q]+c["replay_net"][q] for q in range(4)]
            w["reap_window"]=[local["work"]["reap_window"][q]+c["workers"]*min(25,per[q]) for q in range(4)]
            x=solve(d,w,tech,{},1e3,force_work=1);assert x["success"],(h,"integer work",selected)
        local_rows.append(dict(id=h,status="conditional_LP",minimum_bracket_births=hi,selected_births=selected,cohort=c,work=w,demand=d,support_demand=s,config=tech,result=x,
          baseline_existing_only=base["success"],unchanged_technology_with_cohort=prior["success"],bad_harvest_with_cohort=bad["success"],
          minimum_bracket_area=tight["land"]["total"],housing_materials_held=True))
    out=dict(version="V120n",active="V120h",policy="LP conditions only until two-cycle replay; conditional support not owner decision",inputs={str(R/x):digest(R/x) for x in ("v120l_agriculture_candidate.json","v120m_special_dependency_candidates.json","v120i_feasibility_envelope.json")},unique_role_days=6084259,reap_subset=4797586,tests=tests,local=local_rows)
    data=json.dumps(out,sort_keys=True,indent=2,allow_nan=False)+"\n"
    import sys
    if "--write" in sys.argv:OUT.write_text(data)
    else:assert OUT.read_text()==data
    for t in tests:print(t["config"]["id"],bool(t["cap"]),t["result"])
    for z in local_rows:print(z["id"],z["status"],z.get("selected_births"),z.get("cohort",{}).get("adults"),z.get("cohort",{}).get("children"),z.get("result",{}).get("land"))
if __name__=="__main__":main()
