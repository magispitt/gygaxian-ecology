#!/usr/bin/env python3
"""M3-R4 seasonal necessary conditions and conditional periodic witnesses.
Uses V119w identity pools and V120e/f/i/k accounts; no active replacement.
LP quantities are scaled uniformly for numeric conditioning."""
import argparse, collections, gzip, hashlib, json, math
from pathlib import Path
import numpy as np
from scipy.optimize import linprog

R=Path("research/reconciliation")
def read(p):
    p=Path(p)
    return json.loads(gzip.decompress(p.read_bytes()) if p.suffix==".gz" else p.read_bytes())
def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def close(a,b): assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-5),(a,b)
DAYS=[91,91,91,92]
CROP=[("cereal",14,.10,.025,2,3),("pulse",14,.22,.02,3,1),("oilseed",24,.20,.40,2,1)]
# dry edible kg/MJ; crop composition is a coarse simulation screen, not dietary advice.
# LP expressions use sparse dictionaries; quantities normalized by scale.
class E(dict):
    def __add__(self,o):
        out=E(self)
        for k,v in o.items(): out[k]=out.get(k,0)+v
        return out
    def __mul__(self,n):return E({k:v*n for k,v in self.items()})
    __rmul__=__mul__
    def __sub__(self,o):return self+o*(-1)
def esum(xs):
    a=E()
    for x in xs:a=a+x
    return a
class LP:
    def __init__(self):self.names=[];self.bounds=[];self.ub=[];self.eq=[]
    def v(self,n,b=(0,None)):
        assert n not in self.names;nidx=len(self.names);self.names.append(n);self.bounds.append(b);return E({nidx:1})
    def le(self,a,b,label):self.ub.append((a,b,label))
    def eqv(self,a,b,label):self.eq.append((a,b,label))
    def solve(self,c):
        def vec(x):
            r=np.zeros(len(self.names))
            for k,v in x.items():r[k]=v
            return r
        def mat(l):return np.array([vec(a) for a,b,k in l])
        r=linprog(vec(c),A_ub=mat(self.ub),b_ub=[b for a,b,k in self.ub],A_eq=mat(self.eq),b_eq=[b for a,b,k in self.eq],bounds=self.bounds,method="highs")
        if not r.success:return {"success":False,"status":int(r.status),"message":r.message}
        return {"success":True,"values":dict(zip(self.names,np.maximum(0,r.x).tolist())),"max_equality_residual_scaled":float(max(map(abs,r.eqlin.residual),default=0)),"max_inequality_violation_scaled":float(max(0,-min(r.ineqlin.residual,default=0)))}
def load():
    W=read(R/"v119w_mandatory_census.json");E0=read(R/"v120e_owner_economy.json");F=read(R/"v120f_free_agriculture.json");I=read(R/"v120i_feasibility_envelope.json");K=read(R/"v120k_terrestrial_candidate.json")
    pools={x["id"]:x for p in W["parts"] if p.get("pools") for x in read(p["path"])["pools"]}
    assert W["owner"]["enslaved_human"]["exact_total"]==16_400_000
    return W,E0,F,I,K,pools

def providers(F,pools,l):
    # Local role/location from existing V120f ledger; never allocate a city/tribe worker to distant farm.
    pm={p["id"]:p for p in l["populations"]}
    old=F["scenarios"][2]["labourProviders"]
    result=[dict(pool=p["pool"],start=p["start"],workers=p["workers"],role=p["role"],days=p["days"],habitat=pm[p["pool"]]["habitat_id"],eligibility=p["note"],source="V120f") for p in old]
    # Only conditional fractions of existing adult-capable pools. Regular dwarf/Tinker/orc
    # encounter/settlement pools have unspecified ages: not certified adult identities.
    extras=[
      ("V119u/S0121_nested_balanced/ordinary",.30,[15,25,30,20],"MM pp94–96; skilled mining, craft and military roles; seasonal participation conditional"),
      ("V119u/S0122_nested_balanced/ordinary",.30,[15,25,30,20],"MM pp94–96; mountain/cold producer not established"),
      ("V114/tinker_gnome_nested/named",.10,[8,12,12,8],"MM pp160–161 engineering guilds, no guaranteed agricultural work"),
      ("V119u/overlay/V115b/orc_distinct_sites/city",.25,[20,30,30,20],"MM pp281–282 carnivorous, mining/weapon work; conditional livestock husbandry only"),
      ("V119u/overlay/V111/rock_gnome_badgers/adults",.30,[15,25,30,20],"MM pp159–160 adult stock explicitly distinguished; conditional work"),
      ("V119u/overlay/V106/goblin_nested_worg_guards/females",.20,[8,15,15,8],"adult females; conditional local husbandry/time after other roles"),
      ("V119u/overlay/V106/hobgoblin_base_and_offices/females",.20,[8,15,15,8],"adult females; conditional local husbandry/time after other roles"),
      ("V119u/overlay/V106/kobold_boar/females",.20,[8,15,15,8],"adult females; conditional compatible husbandry"),
    ]
    # Orc workers remain husbandry/water/freight only; no credit to crop-growing or other regions.
    for id,frac,days,note in extras:
        p=pools[id]; assert p["stage"]!="juvenile"
        result.append(dict(pool=id,start=0,workers=math.floor(p["n"]*frac),role="husbandry" if p["taxon"] in ("S0354","S0202","S0244","S0277") else "general",days=days,habitat=pm[id]["habitat_id"],eligibility=note,source="conditional_R4"))
    assert len({p["pool"] for p in result})==len(result)
    for p in result:assert p["workers"]<=pools[p["pool"]]["n"] and not p["pool"].startswith("OWNER/") and pools[p["pool"]]["stage"]!="juvenile"
    return result

def get_demands(l,pools,hab=None):
    """Use each exact V120f demand row once. Human diet substitutions only from V120f branch.
    Wild and independent forage flows stay held, not producer credits."""
    out=[]
    for p in l["periods"][4:8]:
        q=collections.defaultdict(float)
        for d in p["demands"]:
            h=d["habitat_id"];id=d["population_id"];r=d["resource_id"]
            if h.startswith("surface:face:wemic") or id.startswith("SUPPORT:") or (hab is not None and h!=hab):continue
            if d["required"] is None:continue
            if r not in ("RES:crop_dry","RES:managed_animal_edible","RES:potable_water"):continue
            human=pools.get(id,{}).get("taxon")=="GROUP:HUMAN"
            k=("human_" if human else "other_")+("crop" if r=="RES:crop_dry" else "meat" if r=="RES:managed_animal_edible" else "water")
            q[k]+=d["required"]
        out.append(dict(q))
    return out
def owner_demands(share,local=True):
    # fixed opening counts; city-captive nested alternative has separate access hold.
    adults=1_996_000 if local else 4000
    juveniles=14_400_000 if local else 0
    eq=adults+.5*juveniles
    return [dict(human_crop=eq*10*share*d/14,human_meat=eq*10*(1-share)*d/6,human_water=(3*eq+10*(adults+juveniles))*d) for d in DAYS]

def config(name,**kw):
    # Default favourable but not adopted: cereals at V120e higher gross; pulse and
    # oilseed gross analogues bounded independently, one annual crop per parcel.
    return dict(id=name,yields=[1100,700,450],seed=[120,150,65],prep=12,reap=[12,12,12],thresh=100,weed=4,
                team_ha_day=.30,team_days=[0,45,0,45],draft_share=.35,passes=2.5,
                food_loss=.025,raw_loss=.02,seed_loss=.025,field_loss=.05,
                milk=450,dairy_fraction_min=.30,meat_store_loss=.25,dairy_store_loss=.08,
                recruit=.70,adult_survival=.94,maturation=.85,edible=.60,forage_yield=90000,
                density=10,hay_loss=.06,hay_rate=700,care=60,water_rate=4000,capture=35,
                water_l_head_day=40,haul=240,milk_work=80,meat_work=80,
                energy_fractions=[.65,.15,.20],storage_fraction=.85,**{})|kw

def solve(demand,work,c,cap,scale,objective="area",force_work=None):
    """Cyclic LP. land caps: rotational km², pasture km², catchment km², total.
    Work budgets by q separate general, husbandry-only, freight-only. Extra
    husbandry workers cannot till. Physical food processing and stocks explicit."""
    lp=LP();v=lp.v;le=lp.le;eq=lp.eqv
    A=[v("ha:"+x[0]) for x in CROP];N=v("herd");P=v("pasture_km2");W=v("catchment_km2")
    rot=esum(A)*.015;area=rot+P+W
    T=v("work_factor",(0,force_work))
    for label,x in zip(("crop","pasture","water","total"),(rot,P,W,area)):
        if cap.get(label) is not None:le(x,cap[label]/scale,"area:"+label)
    le(N-P*c["density"],0,"herd density")
    # Same inherited age-structured support analogue, no mandatory livestock use.
    a=.8*c["adult_survival"]+.2*c["maturation"];y=.8*.5*c["recruit"]
    if a<.8-1e-12 or y<.2-1e-12:le(N,0,"stage replacement impossible")
    raw_per=max(0,a-.8)*300+max(0,y-.2)*100
    edible=raw_per*c["edible"]
    # Net milk after suckling, annual cohort pregnancy fraction, not every cow.
    milk_per=.8*.5*c["recruit"]*c["milk"] if c["milk"] else 0
    # Stored milk product: combined cheese/butter 0.1kg per litre, ~18.8MJ/kg.
    # No separate whey, fresh milk, or butter credit.
    dairy_per=milk_per*.1
    raw,seed,food,process,seedadd=[],[],[],[],[]
    for i,(name,*_) in enumerate(CROP):
        raw.append([v(f"raw:{name}:{q}") for q in range(4)])
        seed.append([v(f"seed:{name}:{q}") for q in range(4)])
        food.append([v(f"food:{name}:{q}") for q in range(4)])
        process.append([v(f"process:{name}:{q}") for q in range(4)])
        seedadd.append([v(f"seedadd:{name}:{q}") for q in range(4)])
    meat=[v(f"meat:{q}") for q in range(4)]
    dairy=[v(f"dairy:{q}") for q in range(4)]
    m_use=[v(f"human_meat:{q}") for q in range(4)]
    d_use=[v(f"human_dairy:{q}") for q in range(4)]
    m_dump=[v(f"meat_expiry:{q}") for q in range(4)]
    d_dump=[v(f"dairy_expiry:{q}") for q in range(4)]
    hay=[v(f"hay:{q}") for q in range(4)]
    h_cut=[v(f"hay_cut:{q}") for q in range(4)]
    h_feed=[v(f"hay_feed:{q}") for q in range(4)]
    general_work=[];general_crop=[];other_task=[];freights=[];husb=[];q_food=[]
    for q,days in enumerate(DAYS):
        prev=(q-1)%4;d=demand[q]
        need=[(d.get("human_crop",0)*14*c["energy_fractions"][i]/x[1]+(d.get("other_crop",0) if i==0 else 0))/scale for i,x in enumerate(CROP)]
        q_food.append(need)
        sow=E();reap=E();team=E();weed=E();thresh=E()
        for i,(name,mj,protein,fat,harvestq,plantq) in enumerate(CROP):
            ar=A[i];gross=ar*c["yields"][i] if q==harvestq else E()
            sow_seed=ar*c["seed"][i] if q==plantq else E()
            eq(raw[i][q]-raw[i][prev]*(1-c["raw_loss"])-gross+process[i][q],0,f"raw {name} q{q}")
            eq(seed[i][q]-seed[i][prev]*(1-c["seed_loss"])-seedadd[i][q]+sow_seed,0,f"seed {name} q{q}")
            le(sow_seed-seed[i][prev]*(1-c["seed_loss"]),0,"seed opening only")
            eq(food[i][q]-food[i][prev]*(1-c["food_loss"])-process[i][q]+seedadd[i][q],-need[i]/(1-c["field_loss"]),f"food {name} q{q}")
            le(seedadd[i][q]-process[i][q],0,"seed from processed output")
            le(raw[i][q]+seed[i][q]+food[i][q]-ar*c["yields"][i]*c["storage_fraction"],0,"finite dry store")
            if q==plantq:
                sow+=ar*c["prep"];team+=ar*(c["passes"]/c["team_ha_day"])
            if q==harvestq:reap+=ar*c["reap"][i]
            if q==(plantq+1)%4:weed+=ar*c["weed"]
            thresh+=process[i][q]*(1/c["thresh"])
        le(team-N*(c["draft_share"]*.5*c["team_days"][q]),0,"draft teams")
        le(reap-T*(work["reap_window"][q]/scale),0,"25-day reaping window")
        # Milk and meat from the same annual stage-replaced herd.
        milk=N*(milk_per*.5 if q in (1,2) else 0)
        mg=N*(edible if q==1 else 0)
        human=6*d.get("human_meat",0)/scale;other=d.get("other_meat",0)/scale
        eq(m_use[q]*6+d_use[q]*18.8,human,"human animal energy")
        eq(meat[q]-meat[prev]*(1-c["meat_store_loss"])-mg+(m_use[q])*(1/(1-c["field_loss"]))+m_dump[q], -other/(1-c["field_loss"]),"meat")
        eq(dairy[q]-dairy[prev]*(1-c["dairy_store_loss"])-milk*.1+(d_use[q])*(1/(1-c["field_loss"]))+d_dump[q],0,"dairy")
        le(meat[q]-N*edible,0,"finite meat preservation");le(dairy[q]-N*dairy_per,0,"finite dairy preservation")
        # Charge full peak preharvest cohort throughout spring; additional
        # feed for net saleable milk and ox work (not credited as calories).
        peak=300*a+100*y if q==1 else 260
        feed=N*(peak*.022*days)+milk+team*2*1.32
        accessible=P*c["forage_yield"]*[.1,.35,.35,.2][q]*[.55,.85,.85,.65][q]
        external_forage=d.get("other_forage",0)/scale/(1-c["field_loss"])
        eq(hay[q]-hay[prev]*(1-c["hay_loss"])-h_cut[q]+h_feed[q],-external_forage,"hay bank")
        le(h_feed[q]-hay[prev]*(1-c["hay_loss"]),0,"hay from prior stock")
        le(h_feed[q]-feed,0,"no excess hay feeding")
        le(feed-h_feed[q]+h_cut[q]-accessible,0,"fresh pasture")
        le(hay[q]-P*c["forage_yield"]*.30,0,"finite hay bank")
        water=(d.get("human_water",0)+d.get("other_water",0))/scale
        rawwater=N*(c["water_l_head_day"]*days/.9)
        rawconstant=water/.9
        le(rawwater-W*(c["capture"]*1e6*[.15,.35,.30,.20][q]),-rawconstant,"local water capture")
        cropwork=sow+reap+weed+thresh
        # one shared labour budget; local haul rate is a finite service proxy.
        fwork=(m_use[q]+d_use[q])*(1/(c["haul"]*(1-c["field_loss"])))
        fconstant=(sum(need)+other)/(c["haul"]*(1-c["field_loss"]))+external_forage/c["haul"]
        animalwork=N*(days/c["care"])+h_cut[q]*(1/c["hay_rate"])+milk*(1/c["milk_work"])+mg*(1/c["meat_work"])
        waterwork=rawwater*(1/c["water_rate"]);waterconstant=rawconstant/c["water_rate"]
        # split restricted workforce by max noncrop and freight activity, not reassigned crop.
        hu=v(f"restricted_husbandry:{q}");fr=v(f"restricted_freight:{q}")
        le(hu-T*(work["husbandry"][q]/scale),0,"husbandry capacity")
        le(hu+fr-animalwork-waterwork-fwork,waterconstant+fconstant,"restricted shared eligibility")
        le(fr-T*(work["freight"][q]/scale),0,"freight capacity")
        le(fr-fwork,fconstant,"freight eligibility")
        total=cropwork+animalwork+waterwork+fwork
        le(total-hu-fr-T*(work["general"][q]/scale),-fconstant-waterconstant,"season worker-days")
        general_work.append((total-hu-fr,fconstant+waterconstant));general_crop.append((cropwork,0));other_task.append((animalwork+waterwork,waterconstant));freights.append((fwork,fconstant));husb.append((animalwork,0))
    if c["milk"]:
        le(esum(d_use)*(-18.8),-sum(x.get("human_meat",0)*6 for x in demand)*c["dairy_fraction_min"]/scale,"positive dairy branch")
    else:eq(esum(d_use),0,"no dairy")
    obj=(area if objective=="area" else T+area*1e-10)
    res=lp.solve(obj)
    if not res["success"]:return res
    x=res.pop("values")
    def ev(a):return sum(x[lp.names[k]]*v for k,v in a.items())*scale
    val=lambda k:x[k]*scale
    res.update(work_factor=x["work_factor"],crop_ha={n:val("ha:"+n) for n,*_ in CROP},herd=val("herd"),land={"crop":ev(rot),"pasture":ev(P),"water":ev(W),"total":ev(area)},stage={"target_adult":.8,"target_young":.2,"post_adult":a,"post_young":y,"edible_kg_head":edible,"net_milk_l_head":milk_per},quarters=[])
    for q,d in enumerate(demand):
        rows={"q":q,"days":DAYS[q],"general_days":ev(general_work[q][0])+general_work[q][1]*scale,"crop_days":ev(general_crop[q][0]),"animal_water_days":ev(other_task[q][0])+other_task[q][1]*scale,"freight_days":ev(freights[q][0])+freights[q][1]*scale,"restricted_husbandry_used":val(f"restricted_husbandry:{q}"),"restricted_freight_used":val(f"restricted_freight:{q}"),"need_crop_kg":dict(zip([n for n,*_ in CROP],(s*scale for s in q_food[q]))),"demand":d}
        for name in ("meat","dairy","human_meat","human_dairy","meat_expiry","dairy_expiry","hay","hay_cut","hay_feed"):rows[name]=val(f"{name}:{q}")
        # Composition proxy: kcal/food identity/micronutrients not established.
        human_crops=[d.get("human_crop",0)*14*c["energy_fractions"][i]/x[1] for i,x in enumerate(CROP)]
        energy=sum(human_crops[i]*x[1] for i,x in enumerate(CROP))+rows["human_meat"]*6+rows["human_dairy"]*18.8
        fat=sum(human_crops[i]*x[3] for i,x in enumerate(CROP))+rows["human_meat"]*.10+rows["human_dairy"]*.40
        protein=sum(human_crops[i]*x[2] for i,x in enumerate(CROP))+rows["human_meat"]*.18+rows["human_dairy"]*.19
        rows["human_nutrition_proxy"]={"energy_MJ":energy,"fat_energy_fraction":fat*37/energy if energy else None,"protein_energy_fraction":protein*17/energy if energy else None,"micronutrient_adequacy":None}
        rows["crops"]={n:{k:val(f"{k}:{n}:{q}") for k in ("raw","seed","food","process","seedadd")} for n,*_ in CROP}
        res["quarters"].append(rows)
    return res

def workrows(rows,hab=None):
    out={role:[sum(p["workers"]*p["days"][q] for p in rows if p["role"]==role and (hab is None or p["habitat"]==hab)) for q in range(4)] for role in ("general","husbandry","freight")}
    out["reap_window"]=[sum(p["workers"]*min(25,p["days"][q]) for p in rows if p["role"]=="general" and (hab is None or p["habitat"]==hab)) for q in range(4)]
    return out

def trial(name,demand,work,c,cap,scale,relax_total=None):
    # first fixed reservation and actual labour. If infeasible, compute
    # minimum factor within same space and independent relaxed area envelope.
    a=solve(demand,work,c,cap,scale,force_work=1)
    b=None;z=None
    if not a["success"]:
        b=solve(demand,work,c,cap,scale,objective="work")
        z=solve(demand,work,c,{"total":relax_total},scale,force_work=1)
        if not z["success"]:z={"actual_work_area_solution":z,"minimum_work_relaxed_land":solve(demand,work,c,{"total":relax_total},scale,objective="work")}
    return {"id":name,"config":c,"work":work,"cap":cap,"demand":demand,"fixed":a,"fixed_min_work":b,"repartition_or_larger":z,
            "unrestricted_area_minimum":solve(demand,work,c,{},scale) if not a["success"] else None,
            "unrestricted_land_minimum_work":solve(demand,work,c,{},scale,objective="work") if not a["success"] else None,"no_area_credit":True}
def fixture():
    l=LP();x=l.v("opening");y=l.v("closing");w=l.v("work")
    l.eqv(y-x,0,"periodic");l.eqv(x*.9-y+w,10,"loss and demand");l.le(w,12,"work");l.le(x,20,"finite bank")
    r=l.solve(w);assert r["success"];close(r["values"]["work"],10)
    l.le(w,9,"impossible work");assert not l.solve(w)["success"]
def main():
    fixture()
    W,EO,F,I,K,pools=load()
    e=I["agriculture"]["owner"];f=I["agriculture"]["free"]
    ownwork={"general":e[1]["parameters"]["generalQuarterWork"],"husbandry":[0]*4,"freight":[0]*4,"reap_window":[1396800*25]*4}
    ownrows=[dict(pool="OWNER/human/adult_males_other",start=0,workers=796800,role="general",days=[55,65,40,55]),dict(pool="OWNER/human/adult_females",start=0,workers=600000,role="general",days=[55,65,40,55])]
    assert workrows(ownrows)==ownwork
    oc=e[2]["parameters"]
    cap={"crop":oc["cropLand"],"pasture":oc["pastureLand"],"water":oc["waterArea"],"total":oc["region"]}
    basic=config("historical_mixed",yields=[750,500,350],prep=18,reap=[24,24,24],thresh=80,milk=0,energy_fractions=[1,0,0],forage_yield=60000,water_rate=2000,capture=20,haul=120,hay_rate=250,team_ha_day=.20)
    better=config("mixed_diversified_dairy")
    plant=config("plant_forward_dairy")
    fast=plant|{"id":"plant_forward_scythe_flail","reap":[7,10,10],"thresh":150,"energy_fractions":[.63,.15,.22]}
    owner=[]
    for name,share,c,cp,wk in [
       ("historical_mixed",.8,basic,{"crop":e[0]["parameters"]["cropLand"],"pasture":e[0]["parameters"]["pastureLand"],"water":10000,"total":oc["region"]},{"general":e[0]["parameters"]["generalQuarterWork"],"husbandry":[0]*4,"freight":[0]*4,"reap_window":[1097400*25]*4}),
       ("mixed_diversified",.8,better,{"crop":e[1]["parameters"]["cropLand"],"pasture":e[1]["parameters"]["pastureLand"],"water":10000,"total":oc["region"]},ownwork),
       ("plant_forward",.95,plant,cap,ownwork),
       ("plant_forward_scythe_flail",.95,fast,cap,ownwork)]:
        owner.append(trial(name,owner_demands(share),wk,c,cp,1e6,oc["region"]))
    # Material sensitivities use only min-work screen at fixed selected
    # conditional revised ring land (not repeated simulations).
    selected=owner[-1];cand=selected["fixed"] if selected["fixed"]["success"] else selected["repartition_or_larger"]
    sens=[]
    for name,change in [
      ("harvest_minus20",{"yields":[880,560,360]}),("sickle_and_slower_thresh",{"reap":[12,12,12],"thresh":100}),("low_milk",{"milk":300}),("higher_milk",{"milk":600}),("recruitment_minus10",{"recruit":.63}),("water_basic20L",{}),("forage_minus25",{"forage_yield":67500}),("slow_transport",{"haul":120}),("two_operators",{"prep":21}),("high_energy",{}),("worker_energy_25pct_per_service_day",{}),("cattle_water_60",{"water_l_head_day":60}),("low_capture_20mm",{"capture":20})]:
        d=owner_demands(.95)
        if name=="water_basic20L":
            for q,row in enumerate(d):row["human_water"]+=16_396_000*10*DAYS[q]
        if name=="high_energy":
            for row in d:row["human_crop"]*=1.25;row["human_meat"]*=1.25
        if name=="worker_energy_25pct_per_service_day":
            for q,row in enumerate(d):
                extra=ownwork["general"][q]*2.5
                row["human_crop"]+=extra*.95/14;row["human_meat"]+=extra*.05/6
        ss=solve(d,ownwork,fast|change,{"total":oc["region"]},1e6,objective="work")
        sens.append({"id":name,"result":ss})
    # free scenarios: retain source-compatible V120f diet, never convert nonhuman meat.
    ff=F["scenarios"][3];fl=read(ff["ledger"]);mixed=read(F["scenarios"][2]["ledger"])
    prv=providers(F,pools,fl);work=workrows(prv);oldwork=workrows([p for p in prv if p["source"]=="V120f"])
    land=ff["land"];fc={"crop":land["crop"],"pasture":land["pasture"],"water":land["water"],"total":land["crop"]+land["pasture"]+land["water"]}
    fp=config("free_plant_forward",forage_yield=60000,capture=20,care=50)
    fm=fp|{"id":"free_mixed"}
    free=[]
    for n,l,c,wk in [("mixed_old_workforce",mixed,fm,oldwork),("plant_old_workforce",fl,fp,oldwork),("plant_expanded_local_adults",fl,fp,work)]:
        free.append(trial(n,get_demands(l,pools),wk,c,fc,1e3,fc["total"]))
    # Independent locality bounds. No pooled workforce is a certificate:
    # these have no actually reserved local producer parcels except farm.
    habitats=sorted({d["habitat_id"] for p in fl["periods"][4:8] for d in p["demands"] if d["resource_id"] in ("RES:crop_dry","RES:managed_animal_edible","RES:potable_water") and not d["population_id"].startswith("SUPPORT:") and not d["habitat_id"].startswith("surface:face:wemic")})
    free_tech=[]
    for name,change in [("scythe_flail",{"reap":[7,10,10],"thresh":150}),("high_milk",{"milk":600}),("harvest_minus20",{"yields":[880,560,360]}),("better_forage",{"forage_yield":90000}),("recruitment_minus10",{"recruit":.63}),("slow_transport",{"haul":120})]:
        free_tech.append({"id":name,"result":solve(get_demands(fl,pools),work,fp|change,{},1e3,objective="work")})
    local=[]
    for h in habitats:
        d=get_demands(fl,pools,h);wk=workrows(prv,h)
        # Relaxed local production at unknown geography. For free_farm,
        # old arable/pasture/water are upper bounds; no other producer footprint assigned.
        bounds=fc if h=="conditional:free_farm" else {}
        local.append(trial(h,d,wk,fp,bounds,1e3,None))
    # Keep regional wild food physically separate; candidate R3 land stays conditional.
    wild=K["regional"];oldwild=float(land["wild"]);candidatewild=wild["free_wild"]
    inputs=[R/"v119w_mandatory_census.json",R/"v120e_owner_economy.json",R/"v120f_free_agriculture.json",R/"v120i_feasibility_envelope.json",R/"v120k_terrestrial_candidate.json",R/"v120j_marine_candidate.json",R/"v120j_marine_candidate_replay.json",R/"v120k_terrestrial_candidate_replay.json",R/"v120k_terrestrial_candidate_ledger.json.gz",R/"v120h_global_resource.json",R/"v120h_global_ledger.json.gz",R/"v120h_global_audit.json.gz",Path(ff["ledger"]),Path(F["scenarios"][2]["ledger"])]
    owner_parent=read(EO["scenarios"][2]["ledger"])
    specialty=[{"period":p["id"],"demand":d} for p in owner_parent["periods"][4:8] for d in p["demands"] if d["population_id"].startswith(("OWNER/grimlock","OWNER/illithid"))]
    # Direct analytical floor even when every other task is free, all animal food
    # optimistically lossless; no alternative land/freight credits.
    total_other_meat=sum(q.get("other_meat",0) for q in get_demands(fl,pools))
    ideal_n=total_other_meat/26.76
    ideal_care=ideal_n*365/fp["care"]
    ideal_water=(sum(q.get("human_water",0)+q.get("other_water",0) for q in get_demands(fl,pools))+ideal_n*fp["water_l_head_day"]*365)/(.9*fp["water_rate"])
    total_available=sum(sum(w) for w in work.values())
    selected_plan=owner[-1]["repartition_or_larger"]
    harvest_shock={}
    for i,(n,*_) in enumerate(CROP):
        ha=selected_plan["crop_ha"][n];gross=ha*fast["yields"][i];seed=ha*fast["seed"][i]
        need=sum(q["need_crop_kg"][n] for q in selected_plan["quarters"])/(1-fast["field_loss"])
        harvest_shock[n]={"gross_kg":gross,"seed_min_kg":seed,"dispatch_kg":need,"minus20_gross_kg":.8*gross,"minimum_before_storage_deficit_kg":max(0,need+seed-.8*gross)}
    # Import alternative with shared route capacity. Preserve actual R3 wild
    # demand and V120f plant-forward mass proxy, not dairy candidate mass.
    ag_routes={r["h"]:r for r in ff["bounds"]["freight_lower_bounds"]}
    wild_routes={r["habitat"]:r for r in wild["bounds"]}
    transport=[]
    for h in sorted(set(ag_routes)|set(wild_routes)):
        ar=ag_routes.get(h,{});wr=wild_routes.get(h,{})
        ag=ar.get("delivered_kg",0)
        wi=0 if h=="conditional:free_wild" else wr.get("annual_wild_demand_kg",0)
        caps=[x for x in (ar.get("annual_delivered_cap"),wr.get("route_annual_delivered_cap_kg")) if x is not None]
        ceiling=min(caps) if caps else None
        remote=h in ("conditional:mountain_settlements","conditional:cold_settlements")
        rate=84 if remote else 240;loss=.12 if remote else .05
        transport.append({"habitat":h,"agriculture_delivered_kg":ag,"other_wild_delivered_kg":wi,"shared_delivered_cap_kg":ceiling,"minimum_route_gap_kg":max(0,ag+wi-ceiling) if ceiling is not None else None,
          "conditional_worker_days_if_imported":(ag+wi)/((1-loss)*rate) if ceiling is not None else None,"route_verified":False})
    out={"version":"V120l","parent":"92bb374fc6bbdba2f53d7d936e8e4fb58ecbbb6c","scope":"M3-R4 conditional analytical and local periodic candidates; no global change","inputs":[{"path":str(p),"sha256":sha(p)} for p in inputs],"source_sha256":W["source_sha256"],"owner_stipulation":W["owner"],"owner_demography":EO["demography"],"owner_worker_intervals":ownrows,"city_unserved_all_diets":{str(s):owner_demands(s,False) for s in (.8,.95)},"owner":owner,"owner_sensitivity":sens,"free_worker_intervals":prv,"free":free,"free_local":local,"free_sensitivity":free_tech,"wild_hold":{"inherited_free_wild_km2":oldwild,"conditional_free_wild":candidatewild,"remote":wild["bounds"],"freight":I["agriculture"]["freight"],"note":"No R3 stock, prey, route, forest, wemic or farm overlap credited; V120k regional wild requirements unchanged"},
         "conditional_import_alternative":transport,"free_ideal_nonhuman_meat_only_floor":{"other_managed_meat_kg":total_other_meat,"cattle":ideal_n,"care_days":ideal_care,"water_days":ideal_water,"total_days":ideal_care+ideal_water,"available_all_days":total_available},"owner_fixed_area_bad_harvest":harvest_shock,"specialized_requirements":{"indexed_parent_rows":specialty,"certified_eligible_events":EO["certified_eligible_events"],"tadpoles":EO["tadpoles"],"paired":EO["paired"]},"active_ecology":"V120h","global_census_changed":False,"physical_accommodation_verified":False,"global_ecological_feasibility":False,"area_credit_authorized":False,"resource_credit_authorized":False}
    path=R/"v120l_agriculture_candidate.json";raw=json.dumps(out,indent=2,sort_keys=True,allow_nan=False)+"\n"
    if args.write:path.write_text(raw)
    else:assert path.read_text()==raw,"analytical replay differs"
    for r in owner+free+local:
        z=r["fixed"] if r["fixed"]["success"] else r["repartition_or_larger"]
        print(r["id"],"fixed",r["fixed"]["success"],"fixed_min_work",None if r["fixed_min_work"] is None else r["fixed_min_work"].get("work_factor"),"relaxed",z.get("success"),z.get("work_factor"),z.get("land"),z.get("minimum_work_relaxed_land",{}).get("work_factor"))
if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--write",action="store_true");args=parser.parse_args();main()
