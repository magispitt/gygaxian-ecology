"""R11 finite local producer LPs, using R4/R6 solver and demographic comparator."""
import gzip,json,math,hashlib,sys
from pathlib import Path
from compile_integrated_candidate_v120n import augmented,cohort
from compile_agriculture_candidate_v120l import solve,DAYS
R=Path("research/reconciliation")
def read(p):
    return json.load(gzip.open(p,"rt") if str(p).endswith(".gz") else open(p))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
BASE=R/"v120r_residual_candidate_ledger.json.gz"
AUDIT=R/"v120r_residual_gate.json"
TECH=R/"v120n_candidate_agriculture.json"
l=read(BASE);a=read(AUDIT);tech=read(TECH)["local"][0]["config"]
assert abs(sum(tech["energy_fractions"])-1)<1e-8 # check normalization
POP={p["id"]:p for p in l["populations"]}
empty={k:[0]*4 for k in ("general","reap_window","husbandry","freight")}
def housing(c,n,fuel):
    # Conditional ordinary timber economy: dry kg, opening stock is capital.
    # Staggered 50-year rotation, 50t/km²/yr net accessible wood; no old forest claim.
    c=dict(c)
    annual=n*(fuel*365+20)
    wood=[n*(fuel*d+20*d/365) for d in DAYS]
    days=[c["housing_days"][q]+math.ceil(wood[q]/150) for q in range(4)]
    net=[c["gross"][q]-days[q] for q in range(4)]
    c.update(housing_days=days,net=net,replay_days=[v//c["workers"] for v in net],
      housing_km2=n*30/1e6,wood_km2=annual/50000,wood_kg=wood,
      fuel_kg=[n*fuel*d for d in DAYS],repair_kg=[n*20*d/365 for d in DAYS],
      opening_structure_kg=n*1000,wood_rotation_years=50,wood_yield_kg_km2=50000,
      opening_construction_days=math.ceil(n*1000/150)+n*10,
      residents=n,fuel_kg_per_person_day=fuel)
    return c
def work(c):
    return {"general":[c["workers"]*d for d in c["replay_days"]],
      "reap_window":[c["workers"]*min(d,25) for d in c["replay_days"]],
      "husbandry":[0]*4,"freight":[0]*4}
def make_target(h,kind,pool=None):
    audit={(x["period"],x["id"]) for x in a["remote_source_audit"] if x["managed_flesh_compatible_conditional"] and x["habitat"]==h}
    out=[]
    for p in l["periods"][4:]:
        rows=[]
        for d in p["demands"]:
            if d["habitat_id"]!=h or d["satisfied"]!=0 or d["required"] is None or d["required"]<=0:continue
            if kind=="remote" and (p["id"],d["id"]) in audit:rows.append(d)
            elif kind=="limbo" and d["population_id"]==pool and d["resource_id"] in ("RES:crop_dry","RES:animal_edible"):rows.append(d)
            elif kind=="city" and d["population_id"]==pool and (d["resource_id"].startswith("RES:V120l_crop:") or d["resource_id"]=="RES:V120l_human_animal_energy"):rows.append(d)
        out.append(rows)
    return out
def inputs(target,kind,co=None):
    out=[];synthetic=[]
    for q,rows in enumerate(target):
        g={}
        def put(p,r,n):g[(p,r)]=g.get((p,r),0)+n
        if kind=="remote":
            for d in rows:put(d["population_id"],"RES:managed_animal_edible",d["required"])
            x={"other_meat":sum(g.values())}
        elif kind=="city":
            p=rows[0]["population_id"]
            en=sum(d["required"]*(24 if d["resource_id"].endswith("oilseed") else 14) for d in rows if "crop:" in d["resource_id"])
            meat=sum(d["required"] for d in rows if "animal_energy" in d["resource_id"])
            put(p,"RES:crop_dry",en/14);put(p,"RES:managed_animal_edible",meat/6)
            x={"human_crop":en/14,"human_meat":meat/6}
        else:
            p=rows[0]["population_id"];n=POP[p]["quantity"]
            en=sum(d["required"]*(14 if d["resource_id"]=="RES:crop_dry" else 6) for d in rows)+co["gross"][q]*2.5
            # Conservative R10 meat mass (not energy-equivalent dairy) retained.
            put(p,"RES:crop_dry",en*.95/14);put(p,"RES:managed_animal_edible",en*.05/6);put(p,"RES:potable_water",n*20*DAYS[q])
            x={"human_crop":en*.95/14,"other_meat":en*.05/6,"other_water":n*20*DAYS[q]}
        synthetic.append([{"population_id":p,"resource_id":r,"required":n} for (p,r),n in g.items()])
        out.append(x)
    return out,synthetic
def producer(h,kind,pool=None):
    target=make_target(h,kind,pool)
    assert all(target),(h,kind)
    key=h.split(":")[-1] if kind=="remote" else ("city" if kind=="city" else pool.split("/")[-1])
    cfg=tech|dict(id="R11:"+key)
    if kind=="city":cfg=cfg|{"energy_fractions":[.63,.15,.22]}
    fuel=3 if "cold" in h or "mountain" in h else 2
    # Distinct climate-sensitive conditional parcels, not a proof of arable terrain.
    climate=.8 if "cold" in h or "mountain" in h else 1
    cfg=cfg|{"yields":[v*climate for v in cfg["yields"]],"forage_yield":cfg["forage_yield"]*climate}
    if kind=="limbo":
        n=POP[pool]["quantity"]; w=math.floor(n*.4)
        c=housing(dict(workers=w,adults=w,children=0,gross=[w*d for d in [55,65,50,55]],housing_days=[w]*4),n,fuel)
        d,syn=inputs(target,kind,c);w=work(c);s=[]
        res=solve(d,w,cfg,{},1e5,force_work=1)
        births=None
    else:
        d0,syn=inputs(target,kind);local={"demand":d0,"work":empty}
        def check(b):
            c0,_,d,s=augmented(local,b,False)
            c=housing(c0,c0["adults"]+c0["children"],fuel)
            w=work(c)
            res=solve(d,w,cfg,{},1e3,force_work=1)
            return res,c,w,d,s
        lo,hi=0,16
        while hi<=65536 and not check(hi)[0]["success"]:lo,hi=hi,hi*2
        if hi>65536:return dict(id=key,habitat=h,kind=kind,status="held",reason="bounded 65536 birth cohort bracket failed",target=target)
        while hi-lo>1:
            mid=(lo+hi)//2
            if check(mid)[0]["success"]:hi=mid
            else:lo=mid
        births=math.ceil(hi*1.15);res,c,w,d,s=check(births)
    if not res["success"]:return dict(id=key,habitat=h,kind=kind,status="held",result=res,cohort=c,target=target)
    # bounded sensitivity to harvest and pasture shock without added workers:
    bad_cfg=cfg|{"yields":[v*.8 for v in cfg["yields"]],"forage_yield":cfg["forage_yield"]*.8}
    bad=solve(d,w,bad_cfg,{},1e5 if kind=="limbo" else 1e3,force_work=1)
    bad_fixed=solve(d,w,bad_cfg,res["land"],1e5 if kind=="limbo" else 1e3,force_work=1)
    print(key,res["success"],births,c["residents"],round(res["land"]["total"]),round(c["wood_km2"]),round(res["herd"]),flush=True)
    return dict(id=key,habitat=h,kind=kind,pool=pool,status="conditional_LP",target=target,synthetic=syn,config=cfg,cohort=c,work=w,demand=d,support_demand=s,result=res,births=births,shock_20pct=bad["success"],shock_fixed_area_20pct=bad_fixed["success"],shock_area=bad.get("land"))
def main():
    scopes=[producer(h,"remote") for h in sorted({x["habitat"] for x in a["remote_source_audit"] if x["managed_flesh_compatible_conditional"]})]
    scopes.append(producer("uncredited:mountain","city","OWNER/human/city_captives"))
    for k in ("capital","fortress"):scopes.append(producer("uncredited:plane:Limbo","limbo","V119u/overlay/V114/githzerai_nested/"+k))
    obj=dict(version="V120s",inputs={str(p):sha(p) for p in (BASE,AUDIT,TECH)},scopes=scopes,
      convention="Reversible conditional finite producer parcels; no active credit. Opening capital, geometry, nutrition, tools, skilled workers and native planar soils/light/recharge remain held.",
      timber_analogue="50 t dry/km²/y accessed from staggered 50-year rotation; 1t/person opening structure, 2% annual repair, 2 or 3 kg dry fuel/person/day, 150 kg harvested/hauled/day; provisional not primary source")
    path=R/"v120s_constructive_plans.json"
    data=json.dumps(obj,indent=2,sort_keys=True,allow_nan=False)+"\n"
    if "--write" in sys.argv:path.write_text(data)
    else:assert path.read_text()==data
if __name__=="__main__":main()
