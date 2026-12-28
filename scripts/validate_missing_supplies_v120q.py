"""Independent R9 checks: exact inherited rows, unique credit, seasonal renewal."""
import collections as C
import hashlib
import math
from pathlib import Path
from validate_integrated_candidate_v120n import read, near, R

def indexed(xs):
    d={x["id"]:x for x in xs}
    assert len(d)==len(xs)
    return d

def duplicate(old, retained, period):
    assert period=="Y1Q4" and old["satisfied"]==0 and old["required"] is not None
    assert old["origin_id"].split(":held:")[1]==retained["origin_id"]
    assert retained["scope"]=="R3"
    for k in ("population_id","resource_id","habitat_id"):
        assert old[k]==retained[k]
    near(old["required"],retained["required"]*91/92)

def stock_check(opening,production,losses,netout,closing):
    assert min(opening,production,losses,closing)>=0
    near(opening+production-losses-netout,closing)

def main():
    m=read(R/"v120q_missing_supplies.json");o=read(R/"v120o_ecological_assessment.json")
    b=read(o["ledger"]["path"]);l=read(m["ledger"]["path"]);delta=read(m["delta"]["path"])
    for p,h in m["inputs"].items():assert hashlib.sha256(Path(p).read_bytes()).hexdigest()==h
    for k in ("ledger","delta"):assert hashlib.sha256(Path(m[k]["path"]).read_bytes()).hexdigest()==m[k]["sha256"]
    assert not any(m[k] for k in ("global_ecological_feasibility","physical_accommodation_verified","active_ledger_changed","global_census_changed","area_credit_authorized","resource_credit_authorized"))
    assert m["historical_failed_screens_preserved"]==72
    for k in ("resources","dependencies"):
        assert b[k]==l[k]
    for k in ("sources","holds","populations","accounts","access"):
        assert b[k]==l[k][:len(b[k])]
    assert l["holds"][len(b["holds"]):]==delta["new_holds"]
    assert b["ownership"]["workers"]==l["ownership"]["workers"]
    pop=indexed(l["populations"]);prior=indexed(b["populations"])
    new=[x for x in pop.values() if x["id"] not in prior]
    assert new==m["conditional_support"] and all(x["unit"]=="kg_live_wet" and not x.get("census_interval") for x in new)
    assert sum(x["quantity"] for x in pop.values() if x["id"].startswith("OWNER/human/") and x.get("census_interval"))==16400000
    assert pop["OWNER/illithid/adult"]["quantity"]==2000
    assert pop["OWNER/illithid/elderbrain"]["quantity"]==1
    face=indexed(l["ownership"]["faces"]);claim=indexed(l["ownership"]["claims"]);groups=C.defaultdict(list)
    for c in claim.values():groups[c["face_id"]].append(c)
    for fid,f in face.items():
        end=0
        for c in sorted(groups[fid],key=lambda c:c["start"]):
            near(end,c["start"]);assert c["end"]>end;end=c["end"]
        near(end,f["area_km2"])
    for f in b["ownership"]["faces"]:assert face[f["id"]]==f
    added=[f for f in face.values() if f["id"] not in indexed(b["ownership"]["faces"])]
    surface=sum(f["area_km2"] for f in added if f["medium"] in ("land","marine","freshwater"))
    near(surface,m["area"]["added_surface_km2"])
    near(o["area"]["conditional_total_km2"]+surface,m["area"]["total_surface_km2"])
    near(math.sqrt(m["area"]["total_surface_km2"]/(4*math.pi)),m["area"]["radius_km"])
    near(sum(f["area_km2"] for f in added if f["medium"]=="subsurface_cross_section")*1e6,sum(x["inlet_m2"]+x["outlet_m2"] for x in m["air"]))
    acc=indexed(l["accounts"]);routes=indexed(l["access"])
    assert len({a["physical_lot"] for a in acc.values()})==len(acc)
    du={(x["period"],x["superseded"]["id"]):x for x in delta["superseded_calendar_duplicates"]}
    flows={(x["period"],x["demand_id"]):x for x in delta["conditional_allocations"]}
    assert len(du)==260 and len(flows)==len(delta["conditional_allocations"])
    old_acc=indexed(b["accounts"]);last={};annual_open={};actual=C.Counter();seen_du=set();seen_flow=set()
    for old,p in zip(b["periods"],l["periods"]):
        pid=p["id"];assert pid==old["id"] and p["days"]==old["days"]
        d0=indexed(old["demands"]);d1=indexed(p["demands"])
        for did,d in d0.items():
            key=(pid,did)
            if key in du:
                z=du[key];assert z["superseded"]==d and did not in d1
                duplicate(d,d1[z["retained_id"]],pid)
                assert not any(a["demand_id"]==did for a in old["allocations"])
                seen_du.add(key);continue
            if key in flows:
                f=flows[key];n=d1[did];assert d["required"] is not None and d["unmet"]>0
                near(d["unmet"],f["amount"]);near(n["satisfied"],d["satisfied"]+f["amount"]);assert n["unmet"]==0
                for k in ("population_id","resource_id","habitat_id","required","origin_id"):assert d[k]==n[k]
                assert n["prior_scope"]==d["scope"] and n["provenance"]==d["provenance"]+["R9"]
                seen_flow.add(key)
            else:assert d1[did]==d
        assert set(d1)==set(d0)-{did for period,did in du if period==pid}
        for k in ("allocations","conversions","transfers","stocks"):
            assert old[k]==p[k][:len(old[k])]
        stocks=indexed(p["stocks"]);assert stocks.keys()==acc.keys()
        net=C.defaultdict(float);filled=C.defaultdict(float);traffic=C.defaultdict(float);events=set()
        for aid,s in stocks.items():
            if aid in last:near(s["opening"],last[aid])
            else:annual_open[aid]=s["opening"]
            if s["production"]>0:
                channel=acc[aid]["production_channel"];assert channel and channel not in events;events.add(channel)
        for t in p["transfers"]:net[t["from"]]+=t["amount"];net[t["to"]]-=t["amount"]
        for t in p["conversions"]:
            near(t["output"],t["input"]*t["yield"]);net[t["from"]]+=t["input"];net[t["to"]]-=t["output"]
        for a in p["allocations"]:
            net[a["account_id"]]+=a["amount"];filled[a["demand_id"]]+=a["amount"]
            if a["id"].startswith("R9:"):
                f=flows[pid,a["demand_id"]];near(f["amount"],a["amount"]);assert f["account_id"]==a["account_id"] and a["account_id"] not in old_acc
                r=routes[a["access_id"]];assert r["from_habitat"]==acc[a["account_id"]]["habitat_id"] and r["to_habitat"]==d1[a["demand_id"]]["habitat_id"] and r["resource_id"]==d1[a["demand_id"]]["resource_id"]
                traffic[a["access_id"]]+=a["amount"]
        for rid,v in traffic.items():assert v<=routes[rid]["capacity_per_period"]+1e-5
        for did,d in d1.items():
            near(filled[did],d["satisfied"])
            if d["required"] is None:assert filled[did]==0 and d["unmet"] is None;status="unknown"
            else:
                near(d["required"],d["satisfied"]+d["unmet"])
                status="closed" if d["unmet"]<=1e-6*max(1,d["required"]) else "held"
            if p["ordinal"]>=4:actual[status]+=1
        for aid,s in stocks.items():
            stock_check(s["opening"],s["production"],sum(x["amount"] for x in s["losses"]),net[aid],s["closing"]);last[aid]=s["closing"]
            if p["ordinal"]%4==3:near(s["closing"],annual_open[aid])
    assert seen_du==set(du) and seen_flow==set(flows)
    assert dict(actual)==m["new_assessment"]
    for f in m["fish"]:
        assert len(f["phases"])==8
        near(f["selected_area_km2"],max(f["prior_reservation_km2"],f["necessary_no_carry_area_km2"]))
        for q,row in enumerate(f["phases"]):
            p=row["phase"];near(p["opening_kg"],p["closing_kg"])
            near(p["background_loss_kg"],p["core_replacement_kg"])
            near(p["gross_kg"],p["competition_kg"]+p["background_loss_kg"]+p["harvest_live_kg"]+p["expiry_kg"])
            near(p["harvest_live_kg"]*f["edible"],row["required_kg"])
            assert p["harvest_live_kg"]<=p["accessible_live_kg"]+1e-5
            assert p["peak_bound_kg"]<=p["capacity_kg"]
            assert p["gross_kg"]/f["eff"]<=row["plankton_kg"]*.8+1e-5
    for row in m["water"]["phases"]:
        assert row["raw_input_l"]<=row["raw_l"]+1e-5
        near(row["raw_input_l"]*m["water"]["recovery"],row["credited_l"])
    for a in m["air"]:
        near(a["flow_m3_s"],a["velocity_m_s"]*a["inlet_m2"]);near(a["inlet_m2"],a["outlet_m2"])
    # Reject fabricated calendar supersession and depletion of renewable stock.
    d=next(iter(du.values()));r=indexed(l["periods"][-1]["demands"])[d["retained_id"]]
    bad=dict(d["superseded"],satisfied=1)
    for check in (lambda:duplicate(bad,r,"Y1Q4"),lambda:duplicate(d["superseded"],r,"Y0Q4"),lambda:stock_check(10,2,1,4,10)):
        try:check()
        except AssertionError:pass
        else:raise AssertionError("invalid R9 fixture passed")
    print(f"PASS independent R9: {len(du)} exact supersessions; {len(flows)} new residual allocations across 8 seasons; {len(new)} biomass proxies; {surface:,.3f} km² additional surface; all stocks close; 3 negative fixtures rejected")
if __name__=="__main__":main()
