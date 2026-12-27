"""Independent R6 checks: immutable intervals, exclusive acreage, flows and cohort renewal."""
import collections as C, gzip, hashlib, json, math
from pathlib import Path
R=Path("research/reconciliation")
def read(p):
    p=Path(p)
    return json.loads(gzip.decompress(p.read_bytes()) if p.suffix==".gz" else p.read_bytes())
def near(a,b):
    assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-5),(a,b)
def cohort_check(c):
    ages=c["ages"];b=c["births"]
    assert len(ages)==48 and ages[0]==b
    assert ages==[math.floor(b*.98**min(a,18)*.99**max(a-18,0)) for a in range(48)]
    assert sum(ages[:18])==c["children"] and sum(ages[18:])==c["adults"]
    annual_exits=sum(ages[i]-ages[i+1] for i in range(47))+ages[-1]
    assert annual_exits==c["deaths"]==b
    assert c["adult_entries"]==c["adult_exits"]==ages[18]
    assert c["workers"]<=c["adults"] and c["workers"]==math.floor(.8*c["adults"])
    for q in range(4):
        assert c["replay_net"][q]+c["housing_days"][q]<=c["gross"][q]
    near(c["housing_km2"],sum(ages)*30/1e6)
def main():
    h=read(R/"v120h_global_ledger.json.gz");r=read(R/"v120n_integrated_candidate.json");a=read(R/"v120n_candidate_agriculture.json");l=read(r["ledger"]["path"]);x=read(r["crosswalk"]["path"])
    for p,d in r["inputs"].items():assert hashlib.sha256(Path(p).read_bytes()).hexdigest()==d
    for k in ("ledger","crosswalk"):assert hashlib.sha256(Path(r[k]["path"]).read_bytes()).hexdigest()==r[k]["sha256"]
    assert not any(r[k] for k in ("global_ecological_feasibility","physical_accommodation_verified","active_ledger_changed","resource_credit_authorized","area_credit_authorized"))
    H={p["id"]:p for p in h["populations"] if p.get("census_interval")};P={p["id"]:p for p in l["populations"] if p.get("census_interval")}
    assert H.keys()==P.keys()
    by_pool=C.defaultdict(list)
    for id,p in P.items():
        assert p["census_interval"]==H[id]["census_interval"] and p["quantity"]==H[id]["quantity"] and p["habitat_id"]==H[id]["habitat_id"]
        c=p["census_interval"];by_pool[c["pool_id"]].append((c["start"],c["start"]+c["n"],c["pool_n"]))
    for v in by_pool.values():
        v.sort();end=0
        for i,j,n in v:assert i==end;end=j
        assert end==v[0][2]
    assert len(by_pool)==1173
    assert sum(p["quantity"] for p in P.values() if p["id"].startswith("OWNER/human/"))==16400000
    assert sum(p["quantity"] for p in P.values() if p["id"].startswith("OWNER/grimlock/"))==59730
    assert P["OWNER/illithid/adult"]["quantity"]==2000 and P["OWNER/illithid/elderbrain"]["quantity"]==1
    o=l["ownership"];faces={f["id"]:f for f in o["faces"]};groups=C.defaultdict(list)
    for c in o["claims"]:groups[c["face_id"]].append(c)
    for id,f in faces.items():
        end=0
        for c in sorted(groups[id],key=lambda c:c["start"]):near(end,c["start"]);end=c["end"]
        near(end,f["area_km2"])
    for f in h["ownership"]["faces"]:near(f["area_km2"],faces[f["id"]]["area_km2"])
    area=sum(f["area_km2"] for f in faces.values());near(area,r["area"]["conditional_total_km2"]);near(math.sqrt(area/(4*math.pi)),r["area"]["equivalent_sphere_radius_km"])
    worker={w["id"]:w for w in o["workers"]};account={s["id"]:s for s in l["accounts"]}
    assert len(worker)==len({w["pool_id"] for w in worker.values()})
    for w in worker.values():assert w["end"]<=w["pool_n"] and w["end"]>w["start"]
    assert len({s["physical_lot"] for s in account.values()})==len(account)
    # Independent stock residual and access totals, not calling Node validator.
    last={};annual_open={};known=unknown=0;rows_by_id={}
    for p in l["periods"]:
        ds={d["id"]:d for d in p["demands"]};rows_by_id[p["id"]]=ds
        assert len(ds)==len(p["demands"])
        s={x["id"]:x for x in p["stocks"]};assert s.keys()==account.keys()
        net={id:x["opening"]+x["production"]-sum(y["amount"] for y in x["losses"]) for id,x in s.items()}
        filled=C.defaultdict(float);events=set()
        for id,z in s.items():
            if id in last:near(last[id],z["opening"])
            else:annual_open[id]=z["opening"]
            if z["production"]>0:
                ac=account[id];assert ac["production_channel"] and ac["production_channel"] not in events;events.add(ac["production_channel"])
                if ac["worker_claim_id"]:assert z["production"]<=worker[ac["worker_claim_id"]]["quarter_max"][p["ordinal"]%4]+1e-5
        for t in p["transfers"]:net[t["from"]]-=t["amount"];net[t["to"]]+=t["amount"]
        for c in p["conversions"]:near(c["output"],c["input"]*c["yield"]);net[c["from"]]-=c["input"];net[c["to"]]+=c["output"]
        for al in p["allocations"]:net[al["account_id"]]-=al["amount"];filled[al["demand_id"]]+=al["amount"]
        for id,d in ds.items():
            near(d["satisfied"],filled[id])
            if d["required"] is None:assert filled[id]==0 and d["unmet"] is None;unknown+=1
            else:near(d["required"],d["satisfied"]+d["unmet"]);known+=1
        for id,z in s.items():near(net[id],z["closing"]);last[id]=z["closing"]
        if p["ordinal"]%4==3:
            for id,z in s.items():near(annual_open[id],z["closing"])
    # Complete assessment reference crosswalk with live mapped IDs or explicit history.
    cx=C.Counter((z["period"],z["baseline_id"]) for z in x["reconciliation"])
    for p in l["periods"]:
        b=h["periods"][4+p["ordinal"]%4]
        for d in b["demands"]:assert cx[p["id"],d["id"]]==1
    for z in x["reconciliation"]:
        assert all(k in rows_by_id[z["period"]] for k in z["candidate_ids"]),(z["status"],z["baseline_id"])
        if z["status"] in ("held","contingent_support_held"):
            d=rows_by_id[z["period"]][z["candidate_ids"][0]];assert d["required"]==z["required"] and d["satisfied"]==0
    for z in x["duplicate_held_rows_reconciled"]:
        assert all(k in rows_by_id[z["period"]] for k in z["replaced_by"])
    assert a["unique_role_days"]==6084259 and a["reap_subset"]==4797586
    for z in a["local"]:
        c=z["cohort"];cohort_check(c)
        assert z["result"]["success"] and z["result"]["work_factor"]<=1+1e-8
        for q,d in enumerate(z["result"]["quarters"]):
            assert d["general_days"]<=z["work"]["general"][q]+1e-5
            assert d["restricted_husbandry_used"]==0 and d["restricted_freight_used"]==0
        # Negative cohort fixture: an unaccounted additional adult entry cannot pass.
        bad=dict(c,adult_entries=c["adult_entries"]+1)
        try:cohort_check(bad)
        except AssertionError:pass
        else:raise AssertionError("invalid replacement accepted")
    print(f"PASS independent R6: {len(P)} identity intervals / {len(by_pool)} pools; {len(cx)} baseline assessment crosswalk rows, {known} finite + {unknown} unknown demand rows, eight conserved seasons, exclusive {area:,.3f} km² conditional footprint; cohort negative fixture PASS")
if __name__=="__main__":main()
