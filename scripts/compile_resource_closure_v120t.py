"""R12 source-constrained residual classification and bounded LPs.
Reuse R4/R6/R11, preserve all mandatory identities and reference-only branches."""
import csv,gzip,json,math,hashlib,sys,collections
from pathlib import Path
from compile_constructive_feasibility_v120s import housing,work,tech,empty
from compile_integrated_candidate_v120n import augmented
from compile_agriculture_candidate_v120l import solve,DAYS
R=Path("research/reconciliation")
BASE=R/"v120s_constructive_candidate_ledger.json.gz"
W=R/"v119w_mandatory_census.json"
Q=R/"v120q_missing_supplies.json"
S=R/"v120s_constructive_candidate.json"
def read(p):
    return json.load(gzip.open(p,"rt") if str(p).endswith(".gz") else open(p))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
l=read(BASE);w=read(W);pops={p["id"]:p for p in l["populations"]}
canon={p["id"]:p for z in w["parts"] if z.get("pools") for p in read(z["path"])["pools"]}
profiles={p["id"]:canon[p["census_interval"]["pool_id"]]["profile"] for p in pops.values() if p.get("census_interval")}
table={x["stat_id"]:(x["name"],x["diet_value"],x["printed_page"]) for x in csv.DictReader(open("data/full_profiles.csv"))}
table.update({x["compact_id"]:(x["creature_or_variant"],x["diet"],x["printed_page"]) for x in csv.DictReader(open("data/compact_profiles.csv"))})
ac={x["id"]:x for x in l["accounts"]}
F="RES:forage_dry";C="RES:crop_dry";A="RES:animal_edible";M="RES:managed_animal_edible";I="RES:fish_edible";WATER="RES:potable_water"
ordinary={F,C,A,M,I}
# Explicit audited grazing group: printed p243 grass/grain/shrubs;
# p107 elephants/mammoth/mastodon; p194 horse family. No mandatory herd harvest.
graze={"C0098":20,"C0099":40,"C0100":40,"C0101":8,"C0102":5,"S0137":100,"S0138":100,"S0139":100,"S0250":30,"S0251":20,"S0252":30,"S0253":30,"S0254":25}
mixed={"S0278":2,"S0429":1} # source omnivory and size; same inherited dry mass, not lower ration
insect={"S0268":.002} # seeds/grain, fresh moisture conditional; no desert habitat credit
rat={"ENCOUNTER/V7A011:ordinary":(.04,.02,.05),"ENCOUNTER/V7A011:giant":(.20,.12,.20)}
# Verified source confirms nonexclusive flesh (gith prefers humanoids, trog
# raids for food; meat proxy compatible alternative, behavioural/hunting holds).
meat={"S0278","S0429","S0189","S0457"}
# For direct aquatic foragers only, not all historical fish proxies.
freshfish={"S0149","S0150","S0333","S0460","S0467"}
coldfish={"S0475"}
# Prior ordinary crop+managed proxies retained in dry/wet mass for these
# table-omnivores; no forest hunt substitution (elf still has separate wild demand).
crop={"S0141","S0143","S0175","S0177","S0178","S0180","S0181","S0182","S0184","S0058","S0201","S0343"}
assert all("omnivor" in table[k][1].lower() for k in crop)
def eligible(d):
    return d["required"] is not None and d["unmet"]>1e-8*max(1,d["required"]) and d["population_id"] in profiles and d["scope"]=="H:held" and d["satisfied"]==0
def profile(d):return profiles[d["population_id"]]
def classify(d):
    p=profile(d);h=d["habitat_id"];r=d["resource_id"];pid=d["population_id"]
    if h.startswith("uncredited:plane:"):return None
    if r==F and p in graze:return "forage"
    if r==F and p in mixed|insect:return "plant_proxy"
    if r==A and pid in rat:return "rat_size_and_omnivory"
    if r==A and p in meat:return "conditional_flesh"
    if r in (C,M) and p in crop:return "ordinary_existing_proxy"
    if r==I and p in freshfish:return "freshwater_fish"
    if r==I and p in coldfish:return "cold_marine_fish"
    if r==A and p=="S0042":return "bullywug_fish_surplus_only"
    return None
# Use only already uncredited local seasonal surplus, never ringfenced
# human-region output, and explicitly debit labour and handling loss.
transfers=[];transferred={}
for q,o in enumerate(l["periods"]):
    for scope,target in [("R11:wetland_settlements","uncredited:wetland"),("R11:cold_settlements","uncredited:cold_land"),("R11:city","uncredited:mountain")]:
        forage=[(s,v) for s in o["stocks"] if ac[s["id"]]["scope"]==scope and ac[s["id"]]["resource_id"]==F for v in s["losses"] if v["reason"]=="unused forage expires"]
        workers=[(s,v) for s in o["stocks"] if ac[s["id"]]["scope"]==scope and ac[s["id"]]["resource_id"]=="RES:ag_worker_day" for v in s["losses"] if v["reason"]=="unused seasonal worker-days"]
        if not forage or not workers:continue
        assert len(forage)==len(workers)==1
        fs,fl=forage[0];ws,wl=workers[0]
        kg=min(fl["amount"],wl["amount"]/(1/900+1/360))
        for d in o["demands"]:
            if kg<1e-5:break
            if d["habitat_id"]!=target or not eligible(d) or classify(d)!="forage":continue
            n=min(d["unmet"],.95*kg)
            if n<1e-5:continue
            raw=n/.95;days=raw*(1/900+1/360);kg-=raw
            transfers.append(dict(period=o["id"],demand_id=d["id"],scope=scope,raw_kg=raw,delivered_kg=n,work_days=days,forage_account=fs["id"],work_account=ws["id"]))
            transferred[o["id"],d["id"]]=n
# Select direct local freshwater fish first; bullywug existing broad proxy
# receives only leftover already-accessible freshwater quota, not arbitrary
# all-fish diet, and no extra area to force that substitution.
fish=[];fish_surplus=[]
prior=next(x for x in read(Q)["fish"] if x["id"]=="temperate_freshwater")
for i,o in enumerate(l["periods"]):
    ph=prior["phases"][i]["phase"]
    cap=max(0,(ph["available_live_kg"]*prior["access"][i%4]-ph["harvest_live_kg"])*prior["edible"])
    for kind in ("freshwater_fish","bullywug_fish_surplus_only"):
        # Direct natural feeding only, no fishery exports/processing.
        for d in o["demands"]:
            if not eligible(d) or classify(d)!=kind:continue
            n=min(d["unmet"],cap)
            if n<1e-5:continue
            fish_surplus.append(dict(period=o["id"],prior=d,kg=n,kind=kind))
            cap-=n
            transferred[o["id"],d["id"]]=n
    for d in o["demands"]:
        if not eligible(d):continue
        k=classify(d)
        # Narwhal is partly served historical R7:H-local; retain old allocated
        # rows; source-verified separate held rows may be included below.
        if k in ("freshwater_fish","cold_marine_fish"):
            n=d["unmet"]-transferred.get((o["id"],d["id"]),0)
            if n>1e-5:fish.append(dict(period=o["id"],prior=d,kg=n,kind=k))
    for d in o["demands"]:
        if d["resource_id"]==I and d["scope"]=="R7:H-local" and profiles.get(d["population_id"]) in coldfish and d["unmet"]>1e-6:
            fish.append(dict(period=o["id"],prior=d,kg=d["unmet"],kind="cold_marine_fish"))
# LP plans: one local numerical envelope per existing bookkeeping habitat.
# No verified source-compatible field location; no geometry optimization.
targets=collections.defaultdict(lambda:[[] for _ in DAYS])
for q,o in enumerate(l["periods"][4:]):
    for d in o["demands"]:
        if not eligible(d):continue
        k=classify(d)
        if k not in ("forage","plant_proxy","rat_size_and_omnivory","conditional_flesh","ordinary_existing_proxy"):continue
        h=d["habitat_id"];pid=d["population_id"];p=profile(d);n=d["unmet"]-transferred.get((o["id"],d["id"]),0)
        if n<=1e-5:continue
        if k=="rat_size_and_omnivory":
            dry,wet,water=rat[pid];N=pops[pid]["quantity"];parts={C:N*dry*DAYS[q],M:N*wet*DAYS[q],WATER:N*water*DAYS[q]}
        elif k=="forage":parts={F:n,WATER:pops[pid]["quantity"]*graze[p]*DAYS[q]}
        elif k=="plant_proxy":parts={C:n,WATER:pops[pid]["quantity"]*(mixed|insect)[p]*DAYS[q]}
        elif k=="conditional_flesh":parts={M:n}
        else:parts={d["resource_id"]:n}
        targets[h][q].append(dict(prior=d,kind=k,parts=parts))
def producer(h,rows):
    key=h.split(":")[-1]
    syn=[];d0=[]
    for q,items in enumerate(rows):
        g=collections.defaultdict(float)
        for x in items:
            for r,n in x["parts"].items():g[x["prior"]["population_id"],r]+=n
        syn.append([dict(population_id=pid,resource_id=r,required=n) for (pid,r),n in g.items()])
        d0.append({key:sum(n for (pid,r),n in g.items() if r==res) for key,res in [("other_crop",C),("other_meat",M),("other_forage",F),("other_water",WATER)]})
    local={"demand":d0,"work":empty}
    climate=.8 if "cold" in h or "mountain" in h or "desert" in h else 1
    cfg=tech|dict(id="R12:"+key,yields=[x*climate for x in tech["yields"]],forage_yield=tech["forage_yield"]*climate)
    fuel=3 if "cold" in h or "mountain" in h else 2
    def check(b):
        c0,_,d,s=augmented(local,b,False)
        c=housing(c0,c0["adults"]+c0["children"],fuel);wk=work(c)
        res=solve(d,wk,cfg,{},1e3,force_work=1)
        return res,c,wk,d,s
    lo,hi=0,16
    while hi<=65536 and not check(hi)[0]["success"]:lo,hi=hi,hi*2
    if hi>65536:return dict(id=key,habitat=h,status="held",reason="finite birth bracket exhausted",target=rows)
    while hi-lo>1:
        b=(hi+lo)//2
        if check(b)[0]["success"]:hi=b
        else:lo=b
    births=math.ceil(hi*1.15)
    res,c,wk,d,s=check(births)
    if not res["success"]:return dict(id=key,habitat=h,status="held",reason=res,target=rows)
    print(key,c["residents"],round(res["land"]["total"]),round(res["herd"]),flush=True)
    return dict(id=key,habitat=h,status="conditional_LP",target=rows,synthetic=syn,config=cfg,cohort=c,work=wk,demand=d,support_demand=s,result=res,births=births)
def residual_inventory():
    # Every annual assessment row indexed; reference-only demand NOT additive.
    out=collections.defaultdict(lambda:dict(finite=0,finite_rows=0,unknown_rows=0))
    detail=[]
    for o in l["periods"][4:]:
        for d in o["demands"]:
            if d["unmet"] is not None and d["unmet"]<=1e-8*max(1,d["required"]):continue
            p=pops[d["population_id"]]
            cl="mandatory" if p.get("census_interval") else "historical_reference_support" if p.get("reference_only") else "selected_support"
            a=out[(d["resource_id"],cl)]
            if d["unmet"] is None:a["unknown_rows"]+=1
            else:a["finite"]+=d["unmet"];a["finite_rows"]+=1
            disposition=classify(d) if p.get("census_interval") and eligible(d) else None
            detail.append(dict(period=o["id"],id=d["id"],population=d["population_id"],profile=profiles.get(d["population_id"]),resource=d["resource_id"],scope=d["scope"],class_=cl,unmet=d["unmet"],disposition=disposition or ("nonadditive_reference" if cl=="historical_reference_support" else "unknown_quantity" if d["unmet"] is None else "held_unadjudicated")))
    return {"|".join(k):v for k,v in out.items()},detail
def main():
    scopes=[producer(h,rows) for h,rows in sorted(targets.items())]
    invent,detail=residual_inventory()
    # R9 comparator: no carry outside existing identified accessible quota.
    fish_plans=[]
    for kind in ("freshwater_fish","cold_marine_fish"):
        rr=[x for x in fish if x["kind"]==kind]
        if not rr:continue
        cold=kind=="cold_marine_fish";z=20000 if cold else 10000;cap=1230 if cold else 600;core=1400 if cold else 1000
        access=[.35,.65,.7,.45] if cold else [.30,.65,.80,.50];season=[.15,.35,.30,.20]
        gross=min(z*.8*.06,cap);per=[gross*s*.4*a*.65 for s,a in zip(season,access)]
        qs=[sum(x["kg"] for x in rr if x["period"]==o["id"]) for o in l["periods"]]
        area=max(n/per[i%4] for i,n in enumerate(qs))*1.000001
        oxy=80 if cold else 15;depth=100 if cold else 30;productive=50 if cold else 10
        assert core+gross*max(season)/13<=oxy*1e6*.0001
        fish_plans.append(dict(id=kind,rows=rr,area_km2=area,annual_kg=sum(qs[4:]),quarter_need=qs,z_rate=z,cap_recruit=cap,core_per_km2=core,access=access,season=season,depth_m=depth,oxygenated_m=oxy,productive_m=productive,medium="marine" if cold else "freshwater"))
    # Specialized requirements: source-based finite thresholds, not invented credits.
    special={
      "homewind":{"profile":"S0130","source_page":101,"native_population":1,"source_max_gap_days":30,"conditional_event_days":[d for d in range(0,731,25)],"max_gap":25,"period_days":730,"cycle_events":30,"native_site":"uncredited:plane:Elemental Plane of Air","minimum_available_event_interval_days":25,"rule":"Conditional finite native wind occurrence every 25 days; 730-day cyclic schedule meets monthly cadence including cycle boundary. Actual wind occurrence/strength, access and required volume unverified; no ledger supply or planetary area credit."},
      "galeb_duhr":{"source_page":122,"population":10,"minimum_annual_events":40,"upper_cadence_events":60,"meal_mass_kg":None,"renewable_rock_source":None,"conditional_days_per_individual":[d for d in range(0,730,73)],"conditional_two_year_meals":100,"minimum_opening_rock_kg_per_two_years":"100 * unknown compatible kg/meal","rule":"Finite 73-day event schedule (within published 2–3 month interval); even if accessible, 100 meals need finite edible mineral mass. Opening deposit not renewable; no rate or credit."},
      "thought_eater":{"source_page":341,"population":6,"required_PSP_per_day":432,"required_PSP_per_year":157680,"spell_levels_per_day_if_only_cast_spell_energy":86.4,"surplus_donor_thresholds":[{"PSP_per_day":v,"donors":math.ceil(432/v)} for v in [1,5,10,20]],"rule":"Source permits spell/PSP feeding; compatible bounded recoverable noninjurious donor surplus and access not certified; no energy credit."},
      "illithid_grimlock":{"source_pages":[179,251],"rule":"Brain/flesh dependencies remain exact held proxy amounts and unknowns; literal subreplacement exception approved only for persistence; no mandatory body, demographic attrition, or production credit."},
      "xorn_xaren":{"source_page":367,"rule":"Native xorn consume stone/minerals and move between veins; text says emptied pockets become inhabited, not renewed ore. Xaren require enchanted metal. No mass rate, ore renewal or eligible enchantment throughput certified."},
      "other":{"rule":"Preserve V120h/V120m unknown host, magical, blood-game, construct and fungal quantities and nonadditive phase records. Source-compatible mechanism is not quantified production."}
    }
    obj=dict(version="V120t",inputs={str(x):sha(x) for x in [BASE,W,Q,S,Path("data/full_profiles.csv"),Path("data/compact_profiles.csv"),Path("data/owner_conventions_v120s.json")]},residual_inventory=invent,residual_rows=detail,transfers=transfers,fish_surplus=fish_surplus,fish_plans=fish_plans,scopes=scopes,special=special,
       assumptions={"rat_size":"MM p300 ordinary 5–12 inches; giant 2ft, shared omnivory, food stores; conditional 0.04/0.20 kg dry grain + 0.02/0.12 kg wet meat per day, not source metabolic rate. 0.5/4kg body mass analogue. Old proxy retained in delta.",
       "forage":"MM p243 grass/grain/shrubs, p107 and p194 grazing mammal groups; inherited forage quantities, no mandatory livestock consumed. Conditional external harvested/stored forage with cut and haul labour.",
       "plant":"MM pp206,214,328 source seed/grain preference or omnivore, dry mass not changed; cereal branch not source nutrition equivalence. Source-compatible warm lush fields required for insects, not historical desert.",
       "flesh":"MM pp151,214,328,348 nonexclusive flesh or omnivore; conditional managed flesh intake only, hunting/preference/actual access held.",
       "surplus":"Only actually expiring forage and unused local role-days; finite cut 900kg/day, haul 360kg/day, 5% loss; route conditional, no owner ringfence or other producers.",
       "fish":"Reuse R9 protected core/competition/replacement, actual accessible expiry only, direct local predation; no mandatory prey or fishery/import credit."})
    out=R/"v120t_resource_closure_plan.json.gz";data=json.dumps(obj,indent=2,sort_keys=True,allow_nan=False)+"\n"
    if "--write" in sys.argv:out.write_bytes(gzip.compress(data.encode(),mtime=0))
    else:assert gzip.decompress(out.read_bytes()).decode()==data
if __name__=="__main__":main()
