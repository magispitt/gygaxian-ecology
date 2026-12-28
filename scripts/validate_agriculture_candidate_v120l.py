#!/usr/bin/env python3
"""Independent R4 checks of seasonal equations, source/identity, and GE flows.
No use of SciPy solver or compiler code; verifies feasible witnesses, not optimality."""
import argparse, copy, gzip, hashlib, json, math, subprocess
from pathlib import Path
from collections import defaultdict
R=Path("research/reconciliation")
def read(p):
 p=Path(p);return json.loads(gzip.decompress(p.read_bytes()) if p.suffix==".gz" else p.read_bytes())
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def eq(a,b):assert math.isclose(a,b,rel_tol=2e-8,abs_tol=2e-4),(a,b)
def le(a,b):assert a<=b+2e-4+2e-8*max(abs(a),abs(b)),(a,b)
C=[("cereal",14,2,3),("pulse",14,3,1),("oilseed",24,2,1)]
def check_claims(rows,pools):
 seen=defaultdict(list)
 for p in rows:
  n=pools[p["pool"]];assert n["stage"]!="juvenile";assert p["start"]>=0 and p["workers"]>=0
  le(p["start"]+p["workers"],n["n"]);assert p["role"] in ("general","husbandry","freight")
  assert len(p["days"])==4 and all(0<=x<=d for x,d in zip(p["days"],[91,91,91,92]))
  end=p["start"]+p["workers"]
  for a,b in seen[p["pool"]]:assert end<=a or b<=p["start"],"duplicate workers"
  seen[p["pool"]].append((p["start"],end))

def check_solution(s,demand,w,c,caps=None):
 if not s["success"]:return
 land=s["land"];ha=s["crop_ha"];N=s["herd"];T=s["work_factor"]
 eq(land["crop"],1.5*sum(ha.values())/100);eq(land["total"],land["crop"]+land["pasture"]+land["water"]);le(N,land["pasture"]*c["density"])
 if caps:
  for k,v in caps.items():
   if v is not None:le(land[k],v)
 a=.8*c["adult_survival"]+.2*c["maturation"];y=.4*c["recruit"]
 if N>1e-4:le(.8,a);le(.2,y)
 grossmeat=N*(max(0,a-.8)*300+max(0,y-.2)*100)*c["edible"];netmilk=N*.4*c["recruit"]*c["milk"]
 eq(N*s["stage"]["edible_kg_head"],grossmeat);eq(N*s["stage"]["net_milk_l_head"],netmilk)
 qrs=s["quarters"];animal_human=0;dairy_energy=0
 for q,x in enumerate(qrs):
  p=qrs[(q-1)%4];d=demand[q];days=[91,91,91,92][q];assert x["days"]==days
  cropwork=team=dispatch=reap=0
  for i,(n,mj,hq,pq) in enumerate(C):
   z=x["crops"][n];old=p["crops"][n];area=ha[n]
   need=d.get("human_crop",0)*14*c["energy_fractions"][i]/mj+(d.get("other_crop",0) if i==0 else 0)
   eq(need,x["need_crop_kg"][n]);out=need/(1-c["field_loss"]);dispatch+=out
   eq(z["raw"],old["raw"]*(1-c["raw_loss"])+(area*c["yields"][i] if q==hq else 0)-z["process"])
   seed=area*c["seed"][i] if q==pq else 0
   le(seed,old["seed"]*(1-c["seed_loss"]));le(z["seedadd"],z["process"])
   eq(z["seed"],old["seed"]*(1-c["seed_loss"])+z["seedadd"]-seed)
   eq(z["food"],old["food"]*(1-c["food_loss"])+z["process"]-z["seedadd"]-out)
   le(z["raw"]+z["seed"]+z["food"],area*c["yields"][i]*c["storage_fraction"])
   assert all(v>=-1e-6 for v in z.values())
   cropwork+=(area*c["prep"] if q==pq else 0)+(area*c["reap"][i] if q==hq else 0)+(area*c["weed"] if q==(pq+1)%4 else 0)+z["process"]/c["thresh"]
   if q==pq:team+=area*c["passes"]/c["team_ha_day"]
   if q==hq:reap+=area*c["reap"][i]
  le(team,N*c["draft_share"]*.5*c["team_days"][q]);le(reap,T*w["reap_window"][q])
  meat=grossmeat if q==1 else 0;milk=netmilk*.5 if q in (1,2) else 0
  human=d.get("human_meat",0)*6;other=d.get("other_meat",0);animal_human+=human;dairy_energy+=x["human_dairy"]*18.8
  eq(x["human_meat"]*6+x["human_dairy"]*18.8,human)
  msend=(x["human_meat"]+other)/(1-c["field_loss"]);dsend=x["human_dairy"]/(1-c["field_loss"]);dispatch+=msend+dsend
  eq(x["meat"],p["meat"]*(1-c["meat_store_loss"])+meat-msend-x["meat_expiry"])
  eq(x["dairy"],p["dairy"]*(1-c["dairy_store_loss"])+milk*.1-dsend-x["dairy_expiry"])
  le(x["meat"],grossmeat);le(x["dairy"],netmilk*.1)
  feed=N*(300*a+100*y if q==1 else 260)*.022*days+milk+team*2*1.32
  fresh=land["pasture"]*c["forage_yield"]*[.1,.35,.35,.2][q]*[.55,.85,.85,.65][q]
  le(x["hay_feed"],p["hay"]*(1-c["hay_loss"]));le(x["hay_feed"],feed)
  external=d.get("other_forage",0)/(1-c["field_loss"]);dispatch+=external
  eq(x["hay"],p["hay"]*(1-c["hay_loss"])+x["hay_cut"]-x["hay_feed"]-external)
  le(feed-x["hay_feed"]+x["hay_cut"],fresh);le(x["hay"],land["pasture"]*c["forage_yield"]*.30)
  rawwater=(d.get("human_water",0)+d.get("other_water",0)+N*c["water_l_head_day"]*days)/.9
  le(rawwater,land["water"]*c["capture"]*1e6*[.15,.35,.30,.20][q])
  aw=N*days/c["care"]+x["hay_cut"]/c["hay_rate"]+milk/c["milk_work"]+meat/c["meat_work"]+rawwater/c["water_rate"]
  freight=dispatch/c["haul"]
  eq(x["crop_days"],cropwork);eq(x["animal_water_days"],aw);eq(x["freight_days"],freight)
  h=x["restricted_husbandry_used"];f=x["restricted_freight_used"]
  le(h,T*w["husbandry"][q]);le(f,T*w["freight"][q]);le(f,freight);le(h+f,aw+freight)
  eq(x["general_days"],cropwork+aw+freight-h-f);le(x["general_days"],T*w["general"][q])
 if c["milk"]:le(c["dairy_fraction_min"]*animal_human,dairy_energy)
 else:eq(dairy_energy,0)

def check_ledger(l,pools):
 accounts={a["id"]:a for a in l["accounts"]};pop={p["id"]:p for p in l["populations"]};resources={r["id"]:r for r in l["resources"]}
 assert len(set(a["stock_key"] for a in accounts.values()))==len(accounts)
 for p in pop.values():
  if not p["id"].startswith("SUPPORT:"):
   n=pools[p["id"]];i=p["census_interval"]
   assert i["pool_id"]==p["id"] and i["start"]>=0;le(i["start"]+i["n"],n["n"])
 ids=set();opening=None;previous=None
 for i,p in enumerate(l["periods"]):
  assert p["ordinal"]==i and p["days"]==[91,91,91,92][i%4]
  stock={x["id"]:x for x in p["stocks"]};assert stock.keys()==accounts.keys()
  net={k:v["opening"]+v["production"]-sum(x["amount"] for x in v["losses"]) for k,v in stock.items()}
  if opening is None:opening={k:v["opening"] for k,v in stock.items()}
  if previous:
   for k,v in stock.items():eq(v["opening"],previous[k])
  ds={d["id"]:d for d in p["demands"]};alloc=defaultdict(float)
  for x in p["transfers"]:
   assert x["id"] not in ids;ids.add(x["id"])
   assert accounts[x["from"]]["habitat_id"]==accounts[x["to"]]["habitat_id"]
   assert accounts[x["from"]]["resource_id"]==accounts[x["to"]]["resource_id"]
   net[x["from"]]-=x["amount"];net[x["to"]]+=x["amount"]
  for x in p["conversions"]:
   assert x["id"] not in ids;ids.add(x["id"])
   assert accounts[x["from"]]["habitat_id"]==accounts[x["to"]]["habitat_id"]
   eq(x["input"]*x["yield"],x["output"])
   if accounts[x["from"]]["resource_id"]=="RES:live:cattle_analogue":assert accounts[x["from"]]["population_id"].startswith("SUPPORT:")
   net[x["from"]]-=x["input"];net[x["to"]]+=x["output"]
  for x in p["allocations"]:
   assert x["id"] not in ids;ids.add(x["id"]);d=ds[x["demand_id"]];a=accounts[x["account_id"]]
   assert d["required"] is not None and a["resource_id"]==d["resource_id"] and a["habitat_id"]==d["habitat_id"]
   assert pop[d["population_id"]]["habitat_id"]==d["habitat_id"]
   alloc[d["id"]]+=x["amount"];net[a["id"]]-=x["amount"]
  for k,v in stock.items():eq(v["closing"],net[k]);assert v["closing"]>=0
  for k,d in ds.items():
   eq(d["satisfied"],alloc[k])
   if d["required"] is None:assert d["unmet"] is None
   else:eq(d["required"],d["satisfied"]+d["unmet"])
   if ":held:" in k or d["population_id"]=="OWNER/human/city_captives":eq(d["satisfied"],0)
   else:
    assert d["required"] is not None;eq(d["required"],d["satisfied"])
  previous={k:v["closing"] for k,v in stock.items()}
  if i%4==3:
   for k,v in previous.items():eq(v,opening[k])

def rejects(fn,*args):
 try:fn(*args)
 except AssertionError:return
 raise AssertionError("invalid fixture accepted")

def main():
 p=argparse.ArgumentParser();p.add_argument("--source-pdf");args=p.parse_args()
 m=read(R/"v120l_agriculture_candidate.json");r=read(R/"v120l_agriculture_candidate_replay.json");w=read(R/"v119w_mandatory_census.json")
 assert r["plan"]["sha256"]==sha(r["plan"]["path"])
 for i in m["inputs"]:assert i["sha256"]==sha(i["path"]),i["path"]
 assert m["owner_stipulation"]==w["owner"]
 h=w["owner"]["enslaved_human"];assert (h["juvenile"],h["adult_female"],h["adult_male"],h["exact_total"])==(14400000,1000000,1000000,16400000)
 eq(2000000/16400000,h["recorded_adult_fraction"]);assert h["stipulated_adult_fraction"]==.1
 assert w["owner"]["grimlock"]["total"]==59730 and w["owner"]["illithid"]=={"adult":2000,"elder_brain":1,"tadpoles":None}
 pools={x["id"]:x for p in w["parts"] if p.get("pools") for x in read(p["path"])["pools"]}
 check_claims(m["owner_worker_intervals"],pools);check_claims(m["free_worker_intervals"],pools)
 assert all(x["pool"].startswith("OWNER/human/") and x["pool"] not in ("OWNER/human/juveniles","OWNER/human/city_captives") for x in m["owner_worker_intervals"])
 assert all(not x["pool"].startswith("OWNER/") for x in m["free_worker_intervals"])
 # Independent per-habitat role sums.
 for t in m["free_local"]:
  for role in ("general","freight","husbandry"):
   assert t["work"][role]==[sum(p["workers"]*p["days"][q] for p in m["free_worker_intervals"] if p["role"]==role and p["habitat"]==t["id"]) for q in range(4)]
 count=0
 for t in m["owner"]+m["free"]+m["free_local"]:
  for k in ("fixed","fixed_min_work","repartition_or_larger","unrestricted_area_minimum","unrestricted_land_minimum_work"):
   s=t[k]
   if s is None:continue
   if "minimum_work_relaxed_land" in s:s=s["minimum_work_relaxed_land"]
   if s.get("success"):
    check_solution(s,t["demand"],t["work"],t["config"],t["cap"] if k.startswith("fixed") else None);count+=1
 assert all(not t["fixed"]["success"] for t in m["owner"]+m["free"])
 assert m["owner"][-1]["repartition_or_larger"]["success"]
 assert m["free"][-1]["unrestricted_land_minimum_work"]["work_factor"]>1
 # Inherited wild and specialty remain open, not certified through food or demographics.
 assert m["specialized_requirements"]["certified_eligible_events"]==0
 assert all(x["demand"]["satisfied"]==0 for x in m["specialized_requirements"]["indexed_parent_rows"])
 assert m["wild_hold"]["inherited_free_wild_km2"]>0
 for x in r["replays"]:
  assert sha(x["path"])==x["sha256"];l=read(x["path"]);check_ledger(l,pools)
  assert len(l["periods"])==8 and all(q["scope_unmet"]==0 for q in x["quarters"])
  assert any(q["held_rows"]>0 for q in x["quarters"])
  assert not x["physical_placement_verified"] and not x["resource_credit_authorized"]
 # Small negative fixtures using actual plan, not changing its result.
 t=m["owner"][-1];s=t["repartition_or_larger"];args0=(t["demand"],t["work"],t["config"])
 bad=copy.deepcopy(s);bad["quarters"][0]["crops"]["cereal"]["food"]+=1000;rejects(check_solution,bad,*args0)
 bad=copy.deepcopy(s);bad["quarters"][0]["hay_feed"]+=1e6;rejects(check_solution,bad,*args0)
 bad=copy.deepcopy(s);bad["quarters"][2]["general_days"]+=1e6;rejects(check_solution,bad,*args0)
 badc={**t["config"],"recruit":.2};rejects(check_solution,s,t["demand"],t["work"],badc)
 rejects(check_claims,m["free_worker_intervals"]+[m["free_worker_intervals"][0]],pools)
 if args.source_pdf:
  pdf=args.source_pdf;assert sha(pdf)==m["source_sha256"]
  for first,last,words in [(97,99,["adult males","miners"]),(162,164,["tinker","gnome"]),(284,285,["carnivores","miners"]),(199,202,["peasants","drovers"])]:
   text=subprocess.check_output(["pdftotext","-f",str(first),"-l",str(last),"-layout",pdf,"-"],text=True).lower()
   for word in words:assert word in text,word
  print("PASS MM2e authorized checksum and printed dwarf/gnome/orc/human text-layer evidence")
 print(f"PASS independent R4 {count} feasible LP witnesses, eight-quarter GE conservation, exact identities, five negative mutations, active invariants")
if __name__=="__main__":main()
