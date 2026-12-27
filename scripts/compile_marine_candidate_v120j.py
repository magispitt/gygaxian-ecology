"""R2: small linear analytical feasibility envelope, no ecosystem search.
Units in LP: 1000 km² and tonnes (kg/km² times 1000 km² = tonnes).
GE-RESOURCE-1 replay is separate and uses the existing aquatic engine.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import numpy as np
from scipy.optimize import linprog

ROOT=Path(__file__).resolve().parents[1]
D="research/reconciliation/"
FILES=[D+x for x in ("v119w_mandatory_census.json","v119y_aquatic_ecology.json",
                     "v120c_marine_trophic.json","v120h_global_resource.json",
                     "v120i_feasibility_envelope.json")]
OUT=D+"v120j_marine_candidate.json"
DAYS=[91,91,91,92]
FLUX=[.15,.35,.30,.20]
H=["marine_shelf","marine_deep"]
K=["f","s"]
PAIRS=[(h,k) for h in range(2) for k in range(2)]
def read(p): return json.loads((ROOT/p).read_bytes())
def sha(p): return hashlib.sha256((ROOT/p).read_bytes()).hexdigest()
def near(a,b): return math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-6)
def dot(a,b): return sum(x*y for x,y in zip(a,b))

def seal_cycle(seal):
    """Single spring annual stage pulse; full season ration on preharvest census.
    The existing age model supplies annual targets/recruitment; no new identity.
    """
    m=seal["vitals"]["mass"]; v=seal["vitals"]
    target=[x["n"] for x in seal["age_stocks"]]
    demand=[seal["harvest_live"]*v["edible"]*d/365 for d in DAYS]
    removals=[x/(m[-1]*v["edible"]) for x in demand]
    state=target.copy();state[-1]+=removals[0]
    first=state.copy();out=[]
    for q,day in enumerate(DAYS):
        opening=state.copy(); births=0;natural=0;production=0
        if q==1:
            assert all(near(a,b) for a,b in zip(state,target))
            births=state[-1]*v["fec"]/2
            survival=[v["juvenile"]]*4+[v["adult"]]
            survivors=[n*s for n,s in zip(state,survival)]
            natural=dot([n-s for n,s in zip(state,survivors)],m)
            production=births*m[0]+sum(s*(m[min(i+1,4)]-m[i]) for i,s in enumerate(survivors))
            state=[births,*survivors[:3],sum(survivors[3:])]
        # Charge the preharvest headcount for the full quarter, not just target adults.
        feeding=state.copy()
        rate=[v["adult_ration"]*(x/m[-1])**.75 for x in m]
        fish=dot(feeding,rate)*day
        if q==1:
            fish+=births*v["milk_days"]*(rate[-1]*v["lactation_extra"]-rate[0])
        state[-1]-=removals[q]
        assert all(x>=y-1e-6 for x,y in zip(state,target))
        assert near(dot(opening,m)+production-natural-removals[q]*m[-1],dot(state,m))
        out.append(dict(opening=opening,feeding_stages=feeding,closing=state.copy(),
                        births=births,production_kg=production,natural_loss_kg=natural,
                        harvested_live_kg=removals[q]*m[-1],mammal_edible_kg=demand[q],fish_kg=fish))
    assert all(near(a,b) for a,b in zip(first,state))
    return out

def solve(habitats,demand,config,area=None,partition=None,annual_only=False):
    """Annual necessary check then exact periodic quarterly inequalities.
    Variables: two disjoint areas, four reserves per resource compartment,
    two offshore squid transfers (Q1 winter and Q4 autumn). No deficits or
    opening-stock mining variables. Stock core is a rotating protected cohort;
    edible output is only current surplus and at most one-quarter old surplus.
    Production and turnover streamed, with conservative individual pulse peak.
    """
    keys=[("area",h) for h in range(2)]+[("bank",h,k,q) for h,k in PAIRS for q in range(4)]+[("move",q) for q in (0,3)]
    ix={k:i for i,k in enumerate(keys)}; n=len(keys)
    def vec(terms):
        a=np.zeros(n)
        for key,value in terms.items():a[ix[key]]=value
        return a
    A=[];b=[]
    def le(terms,rhs=0): A.append(vec(terms));b.append(rhs)
    traits={}
    for h,k in PAIRS:
        hab=habitats[h];fish=k==0
        cap=hab["fish_biomass_kg_km2" if fish else "squid_biomass_kg_km2"]
        density=.0001 if fish else .00002
        cap=min(cap,hab["oxygenated_depth_m"]*1e6*density)
        core=config["fish_core" if fish else "squid_core"]
        renewal=config["fish_turnover" if fish else "squid_turnover"]
        survival=config["fish_carry" if fish else "squid_carry"]
        gross=min(hab["plankton_kg_km2"]*config["productivity_factor"]*.8*(hab["fish_share"] if fish else 1-hab["fish_share"])*(.06 if fish else config["squid_efficiency"]),hab["fish_recruit_cap" if fish else "squid_recruit_cap"])
        if core>cap:return {"status":"analytical core exceeds oxygenated capacity"}
        rows=[]
        for q,f in enumerate(FLUX):
            g=gross*f; comp=g*config["competition"]
            core_loss=core*renewal/4
            mort=max(.25*g,core_loss)  # core replacement INCLUDED in historical background loss, not added twice
            net=g-comp-mort
            rows.append(dict(gross=g,competition=comp,mortality=mort,core_replacement=core_loss,net=net))
        if min(r["net"] for r in rows)<0:
            return {"status":"analytical core turnover/competition exceeds quarterly production",
                    "habitat":H[h],"resource":K[k],"core_kg_km2":core,"rows":rows}
        traits[h,k]=(cap,core,survival,rows)
    # The prior R1 partition window is a diagnostic, not imposed in the free partition minimum.
    if area is not None:
        le({("area",0):1,("area",1):1},area/1000);le({("area",0):-1,("area",1):-1},-area/1000)
    if partition:
        lo,hi=partition
        le({("area",0):lo-1,("area",1):lo});le({("area",0):1-hi,("area",1):-hi})
    # Direct plankton share independent of prey conversions.
    for h in range(2):
        for q,f in enumerate(FLUX):
            z=habitats[h]["plankton_kg_km2"]*config["productivity_factor"]*.2*f*habitats[h]["access"][q]
            le({("area",h):-z},-demand[h]["Z"][q]/1000)
    for h,k in ([] if annual_only else PAIRS):
        cap,core,s,rows=traits[h,k]
        for q,r in enumerate(rows):
            ar=("area",h);bank=("bank",h,k,q);nxt=("bank",h,k,(q+1)%4)
            net=r["net"]; need=demand[h]["FS"[k]][q]/([.65,.85][k]*1000)
            acc=habitats[h]["access"][q]
            # Old bank survivors may be harvested once, never rolled into the next bank.
            move={("move",q):1 if h==0 else -1} if k==1 and q in (0,3) else {}
            le({bank:-s,nxt:1,ar:-net,**move},-need)
            le({bank:-s,ar:-net,**move},-need/acc)
            le({nxt:1,ar:-net,**move}) # next bank solely newly recruited biomass
            le({bank:1,ar:-.2*cap})
            # Bound absolute live peak using 13 weekly pulses within a quarter.
            # Gross/13 and incoming/13 above max(endpoints) is conservative;
            # outgoing is not used as a peak discount.
            incoming={("move",q):1/13} if k==1 and h==1 and q in (0,3) else {}
            for endpoint in (bank,nxt):
                le({endpoint:1,ar:core+r["gross"]/13-1.25*cap,**incoming})
    for q in (0,3):
        move=("move",q)
        for h in range(2):
            cap=traits[h,1][0];le({move:1,("area",h):-cap*config["migration"]})
        le({move:1,("area",0):-max(0,traits[0,1][3][q]["net"])*.2})
    # Integrated annual lower bound with no losses from carry, but turnover and
    # competition retained. Migration is internal and bounded by the same route.
    for h,k in PAIRS:
        cap,core,s,rows=traits[h,k]
        req=sum(demand[h]["FS"[k]])/([.65,.85][k]*1000)
        terms={("area",h):-sum(r["net"] for r in rows)}
        if k==1:terms.update({("move",q):1 if h==0 else -1 for q in (0,3)})
        le(terms,-req)
    obj=vec({("area",0):1,("area",1):1})
    # Fixed-area feasibility uses a secondary objective to minimize bank and
    # transfers, never to increase accessible production by cycling stocks.
    if area is not None:obj=vec({key:1 if key[0]=="bank" else 2 if key[0]=="move" else 0 for key in keys})
    result=linprog(obj,A_ub=A,b_ub=b,bounds=(0,None),method="highs")
    if not result.success:
        assert result.status==2, result.message
        return {"status":"annual relaxation infeasible" if annual_only else "linear seasonal inequalities infeasible"}
    x={key:max(0,result.x[i]) for key,i in ix.items()}
    areas=[x["area",h]*1000 for h in range(2)]
    if annual_only:
        return dict(status="annual relaxation passes",areas_km2=areas,total_km2=sum(areas),shelf_fraction=areas[0]/sum(areas))
    phases={}
    for h,k in PAIRS:
        cap,core,s,rows=traits[h,k];a=areas[h]
        cycle=[]
        for q,r in enumerate(rows):
            B=x["bank",h,k,q]*1000;N=x["bank",h,k,(q+1)%4]*1000
            T=x["move",q]*1000*(1 if h==1 else -1) if k==1 and q in (0,3) else 0
            Hrv=demand[h]["FS"[k]][q]/[.65,.85][k]
            G=r["gross"]*a;C=r["competition"]*a;M=r["mortality"]*a
            fresh=G-C-M+T
            avail=B*s+fresh
            discard=max(0,avail-Hrv-N)
            aged_used=min(Hrv,B*s)
            peak=core*a+max(B,N)+(G+max(0,T))/13
            cycle.append(dict(opening_kg=core*a+B,closing_kg=core*a+N,bank_open_kg=B,bank_close_kg=N,
                gross_kg=G,competition_kg=C,background_loss_kg=M,core_replacement_kg=r["core_replacement"]*a,
                carry_loss_kg=B*(1-s),carry_consumed_kg=aged_used,prior_bank_expiry_kg=B*s-aged_used,
                migration_net_kg=T,harvest_live_kg=Hrv,available_live_kg=avail,accessible_live_kg=avail*habitats[h]["access"][q],
                expiry_kg=discard,peak_bound_kg=peak,capacity_kg=1.25*cap*a,core_kg=core*a,bank_cap_kg=.2*cap*a))
            assert avail*habitats[h]["access"][q]+1e-4>=Hrv
            assert near(core*a+B+G+T-C-M-B*(1-s)-Hrv-discard,core*a+N)
            assert peak<=1.25*cap*a+1e-4
            assert N<=fresh+1e-4 and aged_used+B*s-aged_used<=B+1e-4
        phases[habitats[h]["id"]+"/"+K[k]]=cycle
    return dict(status="analytical periodic inequalities pass",areas_km2=areas,total_km2=sum(areas),
                shelf_fraction=areas[0]/sum(areas),phases=phases,
                migration_kg=[x.get(("move",q),0)*1000 for q in range(4)])

def build():
    w,y,c,h,i=map(read,FILES)
    fav=next(s for s in c["scenario_results"] if s["id"]=="mixed_1pct_favourable")
    hs=fav["habitats"][:2];seal=fav["seal"];sc=seal_cycle(seal)
    consumers=[p for p in y["reference_diet_register"] if p["h"] in H]
    def demand_for(people,share=.01,adult_ration=3.6):
        # Scale existing sealPlan (linear in mammal mass) without changing vital
        # rates or membership; ration sensitivity changes maintenance only.
        warm=[{} for _ in H]
        for hi,hab in enumerate(H):
            for r in ("F","S","Z","M"):
                annual=sum((a["diet"].get(r) or 0) if a["profile"]!="S0474" else
                    (a["n"]*(.5 if a["id"].endswith("/calves") else 1)*93.1*365*
                     (1-share if r=="F" else share*5/6 if r=="M" else 0))
                    for a in people if a["h"]==hab)
                warm[hi][r]=[annual*d/365+(sc[q]["fish_kg"]*share/.01*adult_ration/3.6 if hi==0 and r=="F" else 0) for q,d in enumerate(DAYS)]
        return warm
    warm=demand_for(consumers)
    assert near(sum(warm[0]["M"]),sum(p["mammal_edible_kg"] for p in sc))
    cfg=dict(fish_core=2520,squid_core=150,fish_turnover=.25,squid_turnover=2,
             fish_carry=.85,squid_carry=.5,competition=.15,productivity_factor=1,migration=.05,squid_efficiency=1/15)
    reservation=sum(x["area_km2"] for x in hs)
    # A small set of distinct analytical alternatives, not simulations.
    options=[
      ("inherited_core",{**cfg,"squid_core":450}),
      ("lower_squid_core_no_route",{**cfg,"migration":0}),
      ("lower_squid_core_bounded_route",cfg),
      ("higher_carry",{**cfg,"fish_carry":.95,"squid_carry":.75}),
      ("lower_carry",{**cfg,"fish_carry":.7,"squid_carry":.25}),
      ("more_competition",{**cfg,"competition":.25}),
      ("lower_productivity",{**cfg,"productivity_factor":.75}),
      ("squid_core_200",{**cfg,"squid_core":200}),
      ("two_step_squid_efficiency",{**cfg,"squid_efficiency":.06*.33}),
    ]
    out=[]
    for name,conf in options:
        minimum=solve(hs,warm,conf)
        fixed=solve(hs,warm,conf,reservation,(.6327918,.6989859))
        summary=lambda r:{k:v for k,v in r.items() if k!="phases"}
        out.append(dict(id=name,parameters=conf,minimum=summary(minimum),reservation=summary(fixed)))
    # Diet and membership alternatives alter only known consumption. The
    # latter leaves a separate unresolved other-whale pool (not added to this branch).
    alt=y["whale_alternative_diet_changes"]
    distinct=[a for a in consumers if a["id"] not in alt["remove_ids"]]+[a for a in alt["upserts"] if a["h"] in H]
    diet_sensitivity=[]
    for name,people,share,ration in [
        ("positive_half_percent",consumers,.005,3.6),
        ("positive_two_percent",consumers,.02,3.6),
        ("higher_seal_adult_ration",consumers,.01,4.5),
        ("distinct_whale_contexts",distinct,.01,3.6),
    ]:
        demand=demand_for(people,share,ration)
        result=solve(hs,demand,cfg)
        diet_sensitivity.append(dict(id=name,mammal_share=share,adult_seal_ration=ration,
            annual_seal_fish_kg=sum(q["fish_kg"] for q in sc)*share/.01*ration/3.6,
            required_kg=[{k:sum(v) for k,v in a.items()} for a in demand],
            minimum=summary(result),reservation=summary(solve(hs,demand,cfg,reservation,(.6327918,.6989859)))))
    annual_min=solve(hs,warm,cfg,annual_only=True)
    annual_fixed=solve(hs,warm,cfg,reservation,(.6327918,.6989859),annual_only=True)
    # Independent contradiction at the fixed reservation: shelf fish minimum
    # is binding; adding shelf area reduces deep output more quickly than
    # it can increase the bounded donor squid quota.
    sh_need=sum(warm[0]["F"])/.65
    fish_net=sum(max(0,2460*f*(1-cfg["competition"])-max(2460*f*.25,cfg["fish_core"]*cfg["fish_turnover"]/4)) for f in FLUX)
    squid_gross=hs[0]["plankton_kg_km2"]*.8*(1-hs[0]["fish_share"])/15
    squid_net=[squid_gross*f*(1-cfg["competition"])-max(squid_gross*f*.25,cfg["squid_core"]*cfg["squid_turnover"]/4) for f in FLUX]
    min_sh=sh_need/fish_net;left=reservation-min_sh
    donor_slope=.2*(squid_net[0]+squid_net[3])
    assert sum(squid_net)>donor_slope
    moves=[min(.2*squid_net[q]*min_sh,cfg["migration"]*500*min(min_sh,left)) for q in (0,3)]
    max_deep=(left*sum(squid_net)+sum(moves))*.85
    contradiction=dict(minimum_shelf_km2=min_sh,maximum_deep_km2=left,maximum_deep_squid_kg=max_deep,
        deep_squid_required_kg=sum(warm[1]["S"]),annual_deficit_kg=sum(warm[1]["S"])-max_deep,
        shelf_fish_net_live_kg_km2=fish_net,deep_squid_net_live_kg_km2=sum(squid_net),
        maximum_donor_increment_kg_per_additional_shelf_km2=donor_slope,maximum_migration_kg=moves)
    assert contradiction["annual_deficit_kg"]>0
    min_prior_split=solve(hs,warm,cfg,partition=(.6327918,.6989859))
    selected=solve(hs,warm,cfg,reservation,(.6327918,.6989859))
    selected_id="lower_squid_core_bounded_route"
    if "phases" not in selected:
        selected=solve(hs,warm,cfg)
    # Replay only a mathematically viable solution; minimum is a conditional bound.
    assert "phases" in selected, selected
    return dict(version="V120j",scope="M3-R2 conditional warm water only",inputs=[{"path":p,"sha256":sha(p)} for p in FILES],
      primary_source_sha256=c["primary_source_sha256"],reference_area_km2=reservation,reference_partition_window=[.6327918,.6989859],
      whale_alternative=y["whale_alternative_diet_changes"],other_census_alternatives=y["other_census_alternatives"],
      historical_candidate=fav["id"],historical_candidate_ledger=fav["ledger"],historical_candidate_sha256=fav["sha256"],
      selected_id=selected_id,selected_parameters=cfg,selected=selected,alternatives=out,diet_sensitivity=diet_sensitivity,
      annual_relaxation=annual_min,annual_relaxation_inherited=annual_fixed,annual_reservation_contradiction=contradiction,minimum_prior_partition=summary(min_prior_split),
      annual_seal_plan=seal,seal_cycle=sc,demands_kg=warm,
      unknown_warm_demands=[p["id"] for p in consumers if any(v is None for v in p["diet"].values())],
      candidate_only=True,owner_decision=False,area_credit_authorized=False,resource_credit_authorized=False,
      active_ledger_unchanged=True,global_ecology_pass=False,physical_accommodation_verified=False)
def main():
    p=argparse.ArgumentParser();p.add_argument("--write",action="store_true");args=p.parse_args()
    d=build()
    if args.write:(ROOT/OUT).write_text(json.dumps(d,indent=2)+"\n")
    else:
        # Solver replay tolerances allow harmless last-bit changes across HiGHS versions.
        def check(a,b):
            if isinstance(a,float):assert near(a,b),(a,b)
            elif isinstance(a,dict):
                assert a.keys()==b.keys()
                for k in a:check(a[k],b[k])
            elif isinstance(a,list):
                assert len(a)==len(b)
                for x,y in zip(a,b):check(x,y)
            else:assert a==b,(a,b)
        check(d,read(OUT))
    for r in d["alternatives"]+d["diet_sensitivity"]:print(r["id"],r["minimum"].get("total_km2",r["minimum"]["status"]),r["reservation"]["status"])
    print("Selected",d["selected"]["total_km2"],"km², conditional analytical inequalities PASS")
if __name__=="__main__":main()
