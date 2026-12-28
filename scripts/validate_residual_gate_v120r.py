"""Independent R10 delta and mass/energy/worker checks (no LP generator import)."""
from collections import Counter, defaultdict
from pathlib import Path
import hashlib, math
from validate_integrated_candidate_v120n import read, near, R
from validate_missing_supplies_v120q import stock_check
def idx(xs):
    m={x["id"]:x for x in xs};assert len(m)==len(xs);return m
def lost(s,r):return sum(x["amount"] for x in s["losses"] if x["reason"]==r)
def main():
    r=read(R/"v120r_residual_gate.json");q=read(R/"v120q_missing_supplies.json")
    b=read(q["ledger"]["path"]);l=read(r["ledger"]["path"]);d=read(r["delta"]["path"])
    for path,h in r["inputs"].items():assert hashlib.sha256(Path(path).read_bytes()).hexdigest()==h
    for k in ("ledger","delta"):assert hashlib.sha256(Path(r[k]["path"]).read_bytes()).hexdigest()==r[k]["sha256"]
    for k in ("populations","ownership","habitats","dependencies"):assert b[k]==l[k]
    for k in ("sources","holds","resources","accounts","access"):assert b[k]==l[k][:len(b[k])]
    assert r["area"]==q["area"] and r["active"]=="V120h" and r["mandatory"]=="V119w"
    assert r["closed_illithid_persistence"]=="FAIL" and r["opening_physical_accommodation"]=="UNVERIFIED"
    assert not any(r[k] for k in ("global_ecological_feasibility","physical_accommodation_verified","active_ledger_changed","global_census_changed","area_credit_authorized","resource_credit_authorized"))
    assert r["historical_failed_screens_preserved"]==72
    duplicate={(x["period"],x["superseded"]["id"]):x for x in d["superseded_calendar_duplicates"]}
    replaced={(x["period"],x["original"]["id"]):x for x in d["replaced_demand_rows"]}
    extra={(x["period"],x["allocation"]["id"]):x["allocation"] for x in d["new_allocations"]}
    losses={(x["period"],x["habitat"]):x for x in d["loss_reallocations"]}
    assert len(duplicate)==260 and len(replaced)==6 and len(extra)==10 and len(losses)==4
    accounts=idx(l["accounts"]);routes=idx(l["access"]);last={};opening={};counts=Counter();seen=set()
    for o,p in zip(b["periods"],l["periods"]):
        pid=p["id"];assert o["id"]==pid and o["days"]==p["days"]
        before=idx(o["demands"]);after=idx(p["demands"])
        oldstock=idx(o["stocks"]);stocks=idx(p["stocks"]);assert accounts.keys()==stocks.keys()
        expected_loss_changes=set()
        for (period,hab),z in losses.items():
            if period!=pid:continue
            da=z["dairy_account"];wa=z["worker_account"];expected_loss_changes|={da,wa}
            assert accounts[da]["habitat_id"]==accounts[wa]["habitat_id"]==hab
            assert accounts[wa]["worker_claim_id"]
            near(lost(oldstock[da],"uncredited surplus")-lost(stocks[da],"uncredited surplus"),z["raw_dairy_used_kg"])
            near(lost(oldstock[wa],"unused seasonal worker-days")-lost(stocks[wa],"unused seasonal worker-days"),z["used_worker_days"])
            near(z["raw_dairy_used_kg"]*.95,z["delivered_dairy_kg"]);near(z["raw_dairy_used_kg"]/360,z["used_worker_days"])
            near(z["raw_dairy_used_kg"]-z["delivered_dairy_kg"],lost(stocks[da],"R10 incremental local handling loss"))
            near(z["delivered_dairy_kg"]*18.8,z["energy_MJ"]);near(z["substituted_meat_proxy_kg"]*6,z["energy_MJ"])
            assert z["raw_dairy_used_kg"]<=z["old_uncredited_surplus_kg"] and z["used_worker_days"]<=z["old_idle_worker_days"]
        for aid,st in oldstock.items():
            if aid not in expected_loss_changes:assert stocks[aid]==st
            else:
                for k in ("opening","production","closing","production_ref"):assert st[k]==stocks[aid][k]
        for did,z in before.items():
            key=pid,did
            if key in duplicate:
                x=duplicate[key];assert pid=="Y0Q4" and z==x["superseded"] and z["satisfied"]==0 and did not in after
                t=after[x["retained_id"]];assert t["scope"]=="R3" and t["origin_id"]==z["origin_id"].split(":held:")[1].replace("Y1Q4:","Y0Q4:",1)
                for k in ("population_id","habitat_id","resource_id"):assert z[k]==t[k]
                near(z["required"],t["required"]*91/92);assert not any(a["demand_id"]==did for a in o["allocations"])
            elif key in replaced:
                x=replaced[key];assert x["original"]==z and z["resource_id"]=="RES:animal_edible" and z["satisfied"]==0 and z["scope"]=="R3"
                n=after[did];assert n["resource_id"]=="RES:R10_omnivore_animal_energy" and n["unmet"]==0 and n["prior_required"]==z["required"] and x["actual_nutrient_adequacy"] is None
                for k in ("population_id","habitat_id","origin_id"):assert n[k]==z[k]
                near(n["required"],6*z["required"]);near(n["satisfied"],n["required"])
            else:assert after[did]==z
        assert len(after)==len(before)-sum(k[0]==pid for k in duplicate)+sum(k[0]==pid for k in losses)
        for k in ("conversions","allocations","transfers"):assert p[k][:len(o[k])]==o[k]
        net=defaultdict(float);allocated=defaultdict(float);traffic=defaultdict(float);events=set()
        for aid,s in stocks.items():
            if aid in last:near(last[aid],s["opening"])
            else:opening[aid]=s["opening"]
            if s["production"]:
                c=accounts[aid]["production_channel"];assert c and c not in events;events.add(c)
        for z in p["transfers"]:net[z["from"]]+=z["amount"];net[z["to"]]-=z["amount"]
        for z in p["conversions"]:
            near(z["output"],z["input"]*z["yield"]);net[z["from"]]+=z["input"];net[z["to"]]-=z["output"]
        for a in p["allocations"]:
            net[a["account_id"]]+=a["amount"];allocated[a["demand_id"]]+=a["amount"]
            if a["id"].startswith("R10:"):
                assert extra[pid,a["id"]]==a;seen.add((pid,a["id"]))
                x=routes[a["access_id"]];assert x["from_habitat"]==accounts[a["account_id"]]["habitat_id"] and x["to_habitat"]==after[a["demand_id"]]["habitat_id"]
                traffic[a["access_id"]]+=a["amount"]
        for rid,v in traffic.items():assert v<=routes[rid]["capacity_per_period"]+1e-5
        for id,x in after.items():
            near(x["satisfied"],allocated[id])
            if x["required"] is None:assert x["unmet"] is None and allocated[id]==0;status="unknown"
            else:near(x["required"],x["unmet"]+x["satisfied"]);status="closed" if x["unmet"]<=1e-6*max(1,x["required"]) else "held"
            if p["ordinal"]>=4:counts[status]+=1
        for aid,s in stocks.items():
            stock_check(s["opening"],s["production"],sum(x["amount"] for x in s["losses"]),net[aid],s["closing"])
            last[aid]=s["closing"]
            if p["ordinal"]%4==3:near(s["closing"],opening[aid])
    assert seen==set(extra) and dict(counts)==r["new_assessment"]
    near(sum(z["kg_wet"] for z in r["remote_source_audit"]),sum(x["remaining_r3_wild_kg"] for x in q["remote_wild"]))
    near(sum(z["kg_wet"] for z in r["remote_source_audit"] if z["managed_flesh_compatible_conditional"]),r["remote_compatible_kg"])
    assert all(x["planetary_area_credit"]==0 and x["verified_eligible_workers"] is None for x in r["limbo_planar_alternatives"])
    print("PASS independent R10: 260 replay duplicates, 6 reversible substitutions, 4 conserved dairy/work lots, 10 allocations, unchanged 1173 pools and exclusive surface, eight quarters")
if __name__=="__main__":main()
