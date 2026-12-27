"""R3 constraint solver: per-km² cohort schedules and small finite-age plant LP.
No global credits or spatial simulation; default verifies checked-in manifest.
"""
import argparse, gzip, hashlib, json, math
from pathlib import Path
import numpy as np
from scipy.optimize import linprog
R=Path(__file__).resolve().parents[1]; D="research/reconciliation/"; OUT=D+"v120k_terrestrial_candidate.json"
DAYS=[91,91,91,92]; FS=[.3,.2,.2,.3]; WS=[.2,.3,.3,.2]; GS=[.1,.35,.35,.2]; GA=[.55,.85,.85,.65]
F="surface:face:gibberling_forest"; W="surface:face:wemic_range:tribe"; U="conditional:free_wild"
def read(p):
    b=(R/p).read_bytes();return json.loads(gzip.decompress(b) if p.endswith(".gz") else b)
def sha(p):return hashlib.sha256((R/p).read_bytes()).hexdigest()
def dot(x,y):return sum(a*b for a,b in zip(x,y))
def close(a,b):return math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-5)
def source(name):return D+name+".json"
K=read(source("v119k_species_forest")); V=read(source("v120d_forest_trophic")); G=read(source("v120g_terrestrial_prey")); P=read(source("v119c_wemic_prey"))
FP=V["scenarios"][-1]; WP=next(s for s in G["scenarios"] if s["id"]=="productive_cap_safe")
FL=read(FP["ledger"]); WL=read(WP["ledger"])
FOREST_AREA=V["reference_areas_km2"]["gibberling_forest"]; FPOP=[p for p in FL["populations"] if p.get("habitat_id")==F and p.get("census_interval")]
N=sum(x["quantity"] for x in FPOP); RATION=V["energyAudit"]["inherited_proxy_daily_kg"]; FT=FP["config"]["trophic"]
WPOP=[p for p in WL["populations"] if p["id"].split("/")[-1].startswith("pride") and p["habitat_id"].startswith(W)]
AREAS={h["id"]:h["area_km2"] for h in WL["habitats"] if h["id"].startswith(W) or h["id"]==U}
POL={s["name"]:s["policy"] for s in P["scenarios"]}
assert N==79420 and len(FPOP)==361 and len(WPOP)==240

def stages(target,mass,survival,recruits):
    """Annual cohort pulse, counts per km², no animal from mandatory pools."""
    pre=[recruits]+[0]*(len(target)-1);natural=0;growth=0
    for j,(n,m,s) in enumerate(zip(target,mass,survival)):
        nxt=min(j+1,len(target)-1);pre[nxt]+=n*s;natural+=n*(1-s)*m;growth+=n*s*(mass[nxt]-m)
    assert close(dot(target,mass)+recruits*mass[0]+growth-natural,dot(pre,mass))
    return pre,natural,recruits*mass[0]+growth

def phase(opening,pre,target,masses,prod,natural,scheduled,competition,other,focal):
    """Stage-specific removal budget; focal fraction of scheduled surplus.
    Compensatory feedback removes only remaining scheduled excess. No
    exported biomass, consumption credit, mandatory individual or extra births.
    """
    rest=[max(0,x-c-o-f) for x,c,o,f in zip(scheduled,competition,other,focal)]
    available=[p-c-o-f for p,c,o,f in zip(pre,competition,other,focal)]
    ending=[a-r for a,r in zip(available,rest)]
    assert all(x>=y-1e-7 for x,y in zip(ending,target))
    assert all(x>=-1e-7 for x in rest)
    rate=[r/a if a else 0 for r,a in zip(rest,available)]
    assert close(dot(opening,masses)+prod-natural-dot(competition,masses)-dot(other,masses)-dot(focal,masses)-dot(rest,masses),dot(ending,masses))
    return dict(opening=opening,pre=pre,closing=ending,target=target,mass=masses,production=prod,natural=natural,
                competition=competition,other=other,focal=focal,density_loss=rest,
                density_loss_fraction=rate,peak_kg=max(dot(opening,masses),dot(pre,masses)))

def forest_basis(shock=1,competition_factor=1):
    # Reuse V120d favourable scale, survival and effective birth rates.
    res=[]
    for name,t,m,s,r in K["inputs"]["ungulates"]:
        t=[n*FP["config"]["ungScale"] for n in t]; pre,natural,prod=stages(t,m,s,t[-1]*.5*r*shock)
        diff=[a-b for a,b in zip(pre,t)]
        if min(diff)<-1e-9:return None,name+" stage fails replacement"
        focus=.7*.35*FP["config"]["shareFactor"];comp=.7*(1-.35*FP["config"]["shareFactor"])*competition_factor
        if focus+comp>.7:focus=max(0,.7-comp)
        rows=[];opening=t.copy();cur=pre.copy()
        for q,z in enumerate(FS):
            sched=[a*z for a in diff]
            rows.append(dict(opening=opening,pre=cur,target=t,mass=m,production=prod if q==0 else 0,natural=natural if q==0 else 0,
                             scheduled=sched,comp=[a*comp for a in sched],other=[a*.3 for a in sched],cap=[a*focus for a in sched]))
            opening=[a-b for a,b in zip(cur,sched)];cur=opening.copy()
        res.append(dict(name=name,edible=.65,rows=rows))
    for name,t,s,r,m in K["inputs"]["rodents"]:
        t=[n*FP["config"]["rodScale"] for n in t];r=[n*FP["config"]["rodScale"]*shock for n in r]
        focus=.8*.1*FP["config"]["shareFactor"];comp=.8*(1-.1*FP["config"]["shareFactor"])*competition_factor
        if focus+comp>.8:focus=max(0,.8-comp)
        rows=[]
        for q in range(4):
            pre=t[q]*s[q]+r[q];surplus=pre-t[(q+1)%4]
            if surplus<-1e-9:return None,name+" seasonal replacement failure"
            rows.append(dict(opening=[t[q]],pre=[pre],target=[t[(q+1)%4]],mass=[m],production=r[q]*m,natural=t[q]*(1-s[q])*m,
                scheduled=[surplus],comp=[surplus*comp],other=[surplus*.2],cap=[surplus*focus]))
        res.append(dict(name=name,edible=.8,rows=rows))
    return res,None

def plant_lane(need,season,access,survival,cap_fraction,ages,gross_fixed=None):
    """Minimize gross annual production. LP tracks fresh/one-/two-quarter
    remaining eligible dry material and feed separately. No unlimited bank.
    Browse ages=0; mast ages=2. Discard is explicit, never harvested twice."""
    # annual gross and four periods of bank-open (each age bucket) + use age0..ages
    keys=[("gross",)]+[("bank",q,a) for q in range(4) for a in range(ages)]+[("use",q,a) for q in range(4) for a in range(ages+1)]
    ix={k:i for i,k in enumerate(keys)};n=len(keys)
    def vec(d):
        x=np.zeros(n)
        for k,v in d.items():x[ix[k]]=v
        return x
    A=[];b=[];E=[];e=[]
    def le(d,v=0):A.append(vec(d));b.append(v)
    def eq(d,v):E.append(vec(d));e.append(v)
    for q in range(4):
        nxt=(q+1)%4
        eq({("use",q,a):1 for a in range(ages+1)},need[q])
        le({("use",q,0):1,("gross",):-season[q]*access[q],**({("bank",nxt,0):1} if ages else {})})
        for a in range(ages):
            le({("use",q,a+1):1,("bank",q,a):-survival,**({("bank",nxt,a+1):1} if a+1<ages else {})})
        if ages:le({**{("bank",q,a):1 for a in range(ages)},("gross",):-cap_fraction})
    if gross_fixed is not None:eq({("gross",):1},gross_fixed)
    obj=vec({("gross",):1,**{("bank",q,a):1e-5 for q in range(4) for a in range(ages)}})
    result=linprog(obj,A_ub=A,b_ub=b,A_eq=E,b_eq=e,bounds=(0,None),method="highs")
    if not result.success:return None
    x={k:max(0,float(result.x[i])) for k,i in ix.items()};gross=x[("gross",)];ph=[]
    for q in range(4):
        opening=[x["bank",q,a] for a in range(ages)];closing=[x["bank",(q+1)%4,a] for a in range(ages)];use=[x["use",q,a] for a in range(ages+1)]
        prod=gross*season[q];eligible=prod*access[q];carry=sum(opening)*survival
        expiry=max(0,eligible+carry-sum(use)-sum(closing))
        ph.append(dict(opening=opening,closing=closing,use=use,gross=prod,eligible=eligible,inaccessible=prod-eligible,storage_loss=sum(opening)*(1-survival),expiry=expiry,need=need[q]))
    return dict(gross=gross,survival=survival,bank_fraction=cap_fraction,ages=ages,phases=ph)

def forest_food(basis,area,access,large_cap=.08):
    # 92 equal refuge patches per herd, 91/92 distinct cells visited in
    # each q; no catch from missed cell. Each visit can only take one
    # local share of the protected focal quota, not all regional prey.
    ap=area/N;quarters=[];mins=[]
    for q,d in enumerate(DAYS):
        large=sum(dot(x["rows"][q]["cap"],x["rows"][q]["mass"])*x["edible"] for x in basis[:5])
        small=sum(dot(x["rows"][q]["cap"],x["rows"][q]["mass"])*x["edible"] for x in basis[5:])
        large_n=sum(sum(x["rows"][q]["cap"]) for x in basis[:5]);small_n=sum(sum(x["rows"][q]["cap"]) for x in basis[5:])
        # Per member per night. Actual count ceiling rather than 120 kg equivalents.
        big_eff=min(large*ap/92*access,large_cap*large/large_n if large_n else 0)
        small_eff=min(small*ap/92*access,30*.016)
        need=RATION
        big=min(need,big_eff);sm=min(max(0,need-big),small_eff)
        # Inverse area under both capture caps and effective access. Check joint limits.
        def supply(a):return min(large*a/92*access,large_cap*large/large_n if large_n else 0)+min(small*a/92*access,30*.016)
        lo,hi=0,ap*100
        if supply(hi)<need-1e-10:amin=None
        else:
            for _ in range(70):
                mid=(lo+hi)/2
                if supply(mid)>=need:hi=mid
                else:lo=mid
            amin=hi*N
        mins.append(amin)
        quarters.append(dict(q=q,days=d,large_quota_edible_kg_km2=large,small_quota_edible_kg_km2=small,
            large_quota_count_km2=large_n,small_quota_count_km2=small_n,large_per_member_day=big,small_per_member_day=sm,
            deficit_per_member_day=max(0,need-big-sm),large_capture_count_per_member_day=big*large_n/large if large else 0,
            small_capture_count_per_member_day=sm*small_n/small if small else 0,minimum_area_km2=amin,
            accessed_fraction_of_total_quota=d/92*access))
    return quarters,None if any(v is None for v in mins) else max(mins)

def forest_cycle(basis,area,food):
    result=[]; browse=[0]*4;mast=[0]*4
    for i,x in enumerate(basis):
        qs=[]
        for q,z in enumerate(x["rows"]):
            f=food[q];cls="large" if i<5 else "small"
            amount=f[cls+"_per_member_day"]*DAYS[q]*N/area
            fraction=amount/f[cls+"_quota_edible_kg_km2"]
            focal=[a*fraction for a in z["cap"]]
            row=phase(z["opening"],z["pre"],z["target"],z["mass"],z["production"],z["natural"],z["scheduled"],z["comp"],z["other"],focal)
            # All peak live biomass charged for the entire season. Additional
            # live surplus cannot magically feed on carcass or underground food.
            dry=row["peak_kg"]*DAYS[q]*(FT["ungulateDryRate"][q] if i<5 else FT["rodentEnergyKcalPerGramDay"]*4.184/FT["rodentEffectiveMJPerDryKg"])
            row["dry_kg"]=dry;row["mast_kg"]=dry*FT["mastShares"][i];row["browse_kg"]=dry-row["mast_kg"]
            browse[q]+=row["browse_kg"];mast[q]+=row["mast_kg"];qs.append(row)
        result.append(dict(name=x["name"],edible=x["edible"],quarters=qs))
    return result,browse,mast

def solve_forest():
    basis,err=forest_basis();assert not err
    food,amin=forest_food(basis,FOREST_AREA,.65)
    assert all(x["deficit_per_member_day"]<1e-8 for x in food),(food,amin)
    cyc,b,m=forest_cycle(basis,FOREST_AREA,food)
    def plants(ms=.75,cap=.25,ages=2,bs=0,bc=0,ba=0,fixed=None):
        return [plant_lane(b,FT["browseSeason"],FT["browseAccess"],bs,bc,ba,None if fixed is None else fixed[0]),
                plant_lane(m,FT["mastSeason"],FT["mastAccess"],ms,cap,ages,None if fixed is None else fixed[1])]
    ideal=plants(ms=1,cap=1,ages=2,bs=1,bc=1,ba=2)
    no=plants(ages=0,cap=0); selected=plants()
    assert all(selected)
    required=sum(x["gross"] for x in selected)
    fixed=plants(fixed=[24000,6000]);fixed_minmax=max(selected[0]["gross"]/.8,selected[1]["gross"]/.2)
    # Threshold at free split, 5% production slack in both lanes, same stock
    # density; this is a conditional productivity requirement, never a credit.
    yield_plan=[x["gross"]*1.05 for x in selected];bank=plants(fixed=yield_plan);assert all(bank)
    scenarios=[]
    for label,shock,af,comp in [("reference",1,.65,1),("access_50pct",1,.5,1),("access_60pct",1,.6,1),("higher_access_80pct",1,.8,1),
                                 ("recruitment_90pct",.9,.65,1),("recruitment_75pct",.75,.65,1),("competitors_plus_25pct",1,.65,1.25)]:
        b0,msg=forest_basis(shock,comp)
        if b0 is None:scenarios.append(dict(id=label,status=msg,minimum_area_km2=None));continue
        f,a=forest_food(b0,FOREST_AREA,af)
        scenarios.append(dict(id=label,minimum_area_km2=a,deficit_kg_at_reservation=sum(x["deficit_per_member_day"]*x["days"]*N for x in f)))
    storage=[]
    for label,ms,cap,ages,bs,bc,ba in [("no_storage",0,0,0,0,0,0),("mast_50pct_survival",.5,.25,2,0,0,0),("mast_75pct",.75,.25,2,0,0,0),
                                        ("mast_90pct",.9,.25,2,0,0,0),("mast_small_bank",.75,.1,2,0,0,0),("conditional_browse_carry",.75,.25,2,.5,.1,1)]:
        lanes=plants(ms,cap,ages,bs,bc,ba);storage.append(dict(id=label,minimum_gross_kg_km2=sum(x["gross"] for x in lanes)))
    groups=[dict(id=p["id"],n=p["quantity"],interval=p["census_interval"],area_km2=FOREST_AREA*p["quantity"]/N,
                 cells=92,cell_area_km2=FOREST_AREA*p["quantity"]/N/92,step_km=math.sqrt(FOREST_AREA*p["quantity"]/N/92)) for p in FPOP]
    for g in groups:
        assert g["step_km"]<20
        g["search_width_if_uniform_km"]=.65*g["cell_area_km2"]/(20-g["step_km"])
        g["refuge_minimum_individual_slots"]=g["n"]
    # Missed parcel receives zero focal hunt; every other scheduled removal
    # closes its local stage target through the same density survival rule.
    local_max=0
    for i,c in enumerate(cyc):
        for q,r in enumerate(c["quarters"]):
            z=basis[i]["rows"][q]
            for local in ([0,92/DAYS[q]] if DAYS[q]<92 else [1]):
                local_focal=[k*local for k in r["focal"]]
                assert all(a<=b*.65+1e-8 for a,b in zip(local_focal,z["cap"]))
                localrow=phase(z["opening"],z["pre"],z["target"],z["mass"],z["production"],z["natural"],z["scheduled"],z["comp"],z["other"],local_focal)
                local_max=max(local_max,*localrow["density_loss_fraction"])
    return dict(area_km2=FOREST_AREA,minimum_area_for_food_at_assumptions_km2=amin,access=.65,large_capture_cap=.08,small_capture_cap=30,group_count=len(groups),groups=groups,
                food=food,cohorts=cyc,plant_lanes=bank,minimum_production_kg_km2=required,minimum_at_fixed_mast20_kg_km2=fixed_minmax,
                selected_production_kg_km2=sum(yield_plan),selected_mast_fraction=yield_plan[1]/sum(yield_plan),
                inherited_fixed_lanes_feasible=all(fixed),inherited_30k_free_split_feasible=required<=30000,
                no_carry_min_kg_km2=sum(x["gross"] for x in no),lossless_two_quarter_min_kg_km2=sum(x["gross"]for x in ideal),
                storage_sensitivity=storage,prey_sensitivity=scenarios,
                max_local_extra_density_loss_fraction=local_max,
                max_required_extra_density_loss_fraction=max(v for c in cyc for r in c["quarters"] for v in r["density_loss_fraction"]),
                other_faces_held=read(source("v120i_feasibility_envelope"))["forest"]["other_faces"])

def wemic_basis(policy,density,shock=1):
    p=POL[policy];out=[]
    for name,ma,my in [("buffalo",400,140),("antelope",80,30)]:
        t=[density/2*p["youngFraction"],density/2*(1-p["youngFraction"])]
        m=[my,ma];pre,nat,prod=stages(t,m,[p["youngMaturationSurvival"],p["adultSurvival"]],t[1]*p["femaleFraction"]*p["recruitsPerFemale"]*shock)
        diff=[a-b for a,b in zip(pre,t)]
        if min(diff)<-1e-8:return None
        out.append(dict(name=name,target=t,mass=m,pre=pre,natural=nat,production=prod,diff=diff,edible=p["edibleFraction"],focus=p["wemicShare"]))
    return out

def grazer_cycle(basis,needs,area,access,prides=False,tribe=0,competition_factor=1):
    # Scheduled seasonal share and bounded density-dependent survival feedback.
    # For prides all 30 equal non-overlapping producer shares; no borrowed quota.
    total=sum(dot(s["diff"],s["mass"])*s["edible"]*max(0,1-(1-s["focus"])*competition_factor) for s in basis)
    out=[];food=[]
    for q,d in enumerate(DAYS):
        if prides:
            caps=[total*area*WS[q]/30*min(1,access[q]*(.8+.4*tribe/7)*(.75+.25*i/29)) for i in range(30)]
        else:caps=[total*area*WS[q]*access[q]]
        a=[min(n,c) for n,c in zip(needs[q],caps)];food.append(dict(required=needs[q],capacity=caps,delivered=a))
    for b in basis:
        cur=b["pre"].copy();op=b["target"].copy();rows=[]
        focus=max(0,1-(1-b["focus"])*competition_factor)
        for q,d in enumerate(DAYS):
            scheduled=[x*WS[q] for x in b["diff"]]
            frac=sum(food[q]["delivered"])/(total*area*WS[q]) if total else 0
            focal=[x*focus*frac for x in scheduled];comp=[x*(1-focus) for x in scheduled]
            z=phase(op,cur,b["target"],b["mass"],b["production"] if q==0 else 0,b["natural"] if q==0 else 0,scheduled,comp,[0,0],focal)
            z["dry_kg"]=z["peak_kg"]*.02*d;rows.append(z)
            cur=z["closing"];op=cur
        out.append(dict(name=b["name"],edible=b["edible"],quarters=rows))
    return out,food,total

def demand_rows(h,q,r):
    return [d for d in WL["periods"][4+q]["demands"] if d["habitat_id"]==h and d["resource_id"]==r and not d["population_id"].startswith("SUPPORT:")]

def solve_grass():
    area=AREAS[W+"0"];b=wemic_basis("productive",11.2);assert b
    tribes=[]
    for i in range(8):
        h=W+str(i);ap=AREAS[h];ps=sorted([p for p in WPOP if p["habitat_id"]==h],key=lambda p:int(p["id"].split("pride")[-1]))
        needs=[[46*7.5*d]*30 for d in DAYS];cyc,food,total=grazer_cycle(b,needs,ap,[.85,.9,.9,.85],True,i)
        mandated=[sum(d["required"] for d in demand_rows(h,q,"RES:forage_dry") if d["required"] is not None) for q in range(4)]
        forage=[sum(x["quarters"][q]["dry_kg"] for x in cyc)*ap+mandated[q] for q in range(4)]
        peak=max(sum(x["quarters"][q]["peak_kg"] for x in cyc)+(141120/ap if i==0 else 0) for q in range(4))
        min_gross=max(f/(ap*s*a) for f,s,a in zip(forage,GS,GA))
        assert all(close(a,n) for q in food for a,n in zip(q["delivered"],q["required"]))
        assert peak<=3000 and min_gross<=100000,(i,peak,min_gross)
        local_max=0
        for j in range(30):
            local,_,_=grazer_cycle(b,[[n[j]] for n in needs],ap/30,[min(1,a*(.8+.4*i/7)*(.75+.25*j/29)) for a in [.85,.9,.9,.85]])
            local_max=max(local_max,*(v for x in local for z in x["quarters"] for v in z["density_loss_fraction"]))
        tribes.append(dict(habitat=h,area_km2=ap,prides=[p["id"] for p in ps],cohorts=cyc,food=food,mandatory_forage_kg=mandated,
                           forage_required_kg=forage,max_local_extra_density_loss_fraction=local_max,minimum_gross_kg_km2=min_gross,peak_kg_km2=peak,known_mandatory_biomass_kg=141120 if i==0 else 0))
    sens=[]
    for label,shock,acc,comp,prod in [("reference",1,[.85,.9,.9,.85],1,100000),("recruitment_90pct",.9,[.85,.9,.9,.85],1,100000),("recruitment_75pct",.75,[.85,.9,.9,.85],1,100000),
       ("migration_disruption",1,[.3,.9,.9,.45],1,100000),("competition_plus25pct",1,[.85,.9,.9,.85],1.25,100000),("forage_75pct",1,[.85,.9,.9,.85],1,75000)]:
        bs=wemic_basis("productive",11.2,shock)
        if bs is None:sens.append(dict(id=label,status="stage replacement fails independent of area"));continue
        minimum=0;deficit=0;forage_gap=0
        for i,t in enumerate(tribes):
            c,f,total=grazer_cycle(bs,[[46*7.5*d]*30 for d in DAYS],t["area_km2"],acc,True,i,comp)
            for q,row in enumerate(f):
                deficit+=sum(n-a for n,a in zip(row["required"],row["delivered"]))
                minimum=max(minimum, max(n/cap*t["area_km2"] for n,cap in zip(row["required"],row["capacity"])))
                forage_gap+=max(0,sum(x["quarters"][q]["dry_kg"] for x in c)*t["area_km2"]+t["mandatory_forage_kg"][q]-prod*t["area_km2"]*GS[q]*GA[q])
        sens.append(dict(id=label,food_deficit_kg=deficit,dry_forage_gap_kg=forage_gap,equal_tribal_area_required_total_km2=minimum*8))
    # Regional food: independently scoped parcels at reference density,
    # no credit from wemic range or agriculture. Only free_wild producer
    # exists; other regions remain ideal local lower bounds, not new claims.
    b=wemic_basis("reference",3);access=[.65,.85,.85,.65];reg=[]
    for old in G["regional_bounds"]:
        h=old["habitat"];need=[sum(d["required"] for d in demand_rows(h,q,"RES:animal_edible") if d["required"] is not None) for q in range(4)]
        _,_,total=grazer_cycle(b,[[x] for x in need],1,access)
        amin=max(n/(total*WS[q]*access[q]) for q,n in enumerate(need))
        reg.append(dict(**old,quarter_need_kg=need,seasonal_local_min_km2=amin,reference_reserved_producer_km2=AREAS.get(h),
                        conditional_local_producer_only=True,authorized_area_credit=False))
    free=next(x for x in reg if x["habitat"]==U);old_area=AREAS[U];ap=free["seasonal_local_min_km2"]
    c,f,_=grazer_cycle(b,[[x] for x in free["quarter_need_kg"]],ap,access)
    _,old_food,_=grazer_cycle(b,[[x] for x in free["quarter_need_kg"]],old_area,access)
    md=[sum(d["required"] for d in demand_rows(U,q,"RES:forage_dry") if d["required"] is not None) for q in range(4)]
    forage=[sum(x["quarters"][q]["dry_kg"] for x in c)*ap+md[q] for q in range(4)]
    assert all(n<=ap*40000*s*a for n,s,a in zip(forage,GS,GA))
    reference_density_area=ap;required_head=ap*3
    # Same total headcount and prey renewal, independent producer with area
    # determined jointly by seasonal edible forage and standing biomass.
    joint_area=max(max(n/(40000*s*a) for n,s,a in zip(forage,GS,GA)),
        max(sum(x["quarters"][q]["peak_kg"] for x in c)*ap/3000 for q in range(4)))
    fixed_density_needed=required_head/old_area
    fixed_productivity_needed=max(n/(old_area*s*a) for n,s,a in zip(forage,GS,GA))
    density=required_head/joint_area
    c,f,_=grazer_cycle(wemic_basis("reference",density),[[x] for x in free["quarter_need_kg"]],joint_area,access)
    forage=[sum(x["quarters"][q]["dry_kg"] for x in c)*joint_area+md[q] for q in range(4)]
    assert all(n<=joint_area*40000*s*a+1e-4 for n,s,a in zip(forage,GS,GA))
    regulation=sum(dot(z["density_loss"],z["mass"])*t["area_km2"] for t in tribes for sp in t["cohorts"] for z in sp["quarters"])
    return dict(wemic=dict(tribes=tribes,area_km2=sum(t["area_km2"] for t in tribes),density=11.2,forage=100000,cap=4500,
                          stricter_cap_3000_pass=True,access=[.85,.9,.9,.85],sensitivity=sens,
                          density_feedback=dict(annual_extra_loss_live_kg=regulation,first_cycle_residual_no_feedback_kg=regulation,
                              first_cycle_residual_half_feedback_kg=regulation*.5,max_local_seasonal_stage_fraction=max(t["max_local_extra_density_loss_fraction"] for t in tribes),
                              status="conditional stage-specific compensatory survival; no mortality food or destination credit")),
                regional=dict(bounds=reg,free_wild=dict(habitat=U,reference_area_km2=old_area,conditional_area_km2=joint_area,density=density,reference_density_area_km2=reference_density_area,
                             fixed_area_density_needed=fixed_density_needed,fixed_area_productivity_needed_kg_km2=fixed_productivity_needed,
                             forage=40000,cap=3000,access=access,
                             cohorts=c,food=f,mandatory_forage_kg=md,forage_required_kg=forage,reference_deficit_kg=sum(x["required"][0]-x["delivered"][0] for x in old_food)),
                             combined_freight_days= sum(x["freight_days_if_imported"] or 0 for x in reg),remote_regions_replayed=False))

def build():
    inputs=[source(x) for x in ["v119k_species_forest","v119c_wemic_prey","v120d_forest_trophic","v120g_terrestrial_prey","v120i_feasibility_envelope","v119w_mandatory_census","v120h_global_resource","v120j_marine_candidate","v120j_marine_candidate_replay"]]+[FP["ledger"],WP["ledger"]]
    for path in [source("v120h_global_resource"),source("v120j_marine_candidate_replay")]:
        doc=read(path)
        for k in ["ledger","audit"]:
            if k in doc:
                a=doc[k]; assert sha(a["path"])==a["sha256"];inputs.append(a["path"])
    return dict(version="V120k",scope="M3-R3 conditional nonoverlapping producer candidates only",parent="60f401fbda335cf8a2101ef4f156b72338b9598e",
                inputs=[dict(path=p,sha256=sha(p)) for p in inputs],primary_source_sha256=V["source_sha256"],
                forest=solve_forest(),**solve_grass(),active_ecology="V120h",mandatory_census="V119w",marine_candidate="V120j",
                owner_decisions_pending=True,resource_credit_authorized=False,area_credit_authorized=False,physical_accommodation_verified=False,global_ecological_feasibility=False)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--write",action="store_true");a=p.parse_args();x=build()
    if a.write:(R/OUT).write_text(json.dumps(x,indent=2)+"\n")
    else:
        def eq(a,b):
            if isinstance(a,float):assert close(a,b),(a,b)
            elif isinstance(a,dict):assert a.keys()==b.keys();[eq(v,b[k]) for k,v in a.items()]
            elif isinstance(a,list):assert len(a)==len(b);[eq(v,w) for v,w in zip(a,b)]
            else:assert a==b,(a,b)
        eq(x,read(OUT))
    f=x["forest"]; print("Forest min yield",f["minimum_production_kg_km2"],"selected",f["selected_production_kg_km2"],"mast",f["selected_mast_fraction"],"food area",f["minimum_area_for_food_at_assumptions_km2"])
    print("Wemic max peak",max(t["peak_kg_km2"] for t in x["wemic"]["tribes"]),"free wild candidate",x["regional"]["free_wild"]["conditional_area_km2"])
