"""Independent R7 audit: exact historical relinking, additive day, mass, access,
identities, area, periodic replacement, no new production or hidden policy.
No source text or speculative ecological rates generated here.
"""
import collections as C
import hashlib
import math
from pathlib import Path
from validate_integrated_candidate_v120n import read, near

R=Path("research/reconciliation")
def idx(rows):
    out={x["id"]:x for x in rows}
    assert len(out)==len(rows)
    return out
def numeric(x):
    assert math.isfinite(x) and x>=0
def plain(x,*fields):return {k:v for k,v in x.items() if k not in fields}
def cal_check(d,base):
    assert d["required"]==base["required"] and d["satisfied"]==0 and d["unmet"]==base["required"]
    assert d["origin_id"]==base["id"] and d["population_id"]==base["population_id"] and d["resource_id"]==base["resource_id"]
def main():
    m=read(R/"v120o_ecological_assessment.json");l=read(m["ledger"]["path"]);delta=read(m["crosswalk_delta"]["path"])
    h=read(R/"v120h_global_ledger.json.gz");n=read(R/"v120n_integrated_candidate_ledger.json.gz");x=read(R/"v120n_integrated_candidate_crosswalk.json.gz")
    for p,d in m["inputs"].items():assert hashlib.sha256(Path(p).read_bytes()).hexdigest()==d
    for k in ("ledger","crosswalk_delta"):assert hashlib.sha256(Path(m[k]["path"]).read_bytes()).hexdigest()==m[k]["sha256"]
    assert not any(m[k] for k in ("global_ecological_feasibility","physical_accommodation_verified","active_ledger_changed","global_census_changed","area_credit_authorized","resource_credit_authorized"))
    H=idx(h["populations"]);N=idx(n["populations"]);P=idx(l["populations"])
    assert N.keys()==P.keys()
    for id,p in P.items():
        if "census_interval" in p:assert p==N[id] and p["census_interval"]==H[id]["census_interval"] and p["quantity"]==H[id]["quantity"]
    assert len({p["census_interval"]["pool_id"] for p in P.values() if "census_interval" in p})==1173
    assert len([p for p in P.values() if "census_interval" in p])==1848
    assert l["ownership"]["faces"]==n["ownership"]["faces"] and l["ownership"]["workers"]==n["ownership"]["workers"]
    C0=idx(n["ownership"]["claims"]);C1=idx(l["ownership"]["claims"])
    assert C0.keys()==C1.keys();assert m["area"]["parcels"]==[{**c,"area_km2":c["end"]-c["start"]} for c in l["ownership"]["claims"]];area=0
    for f in l["ownership"]["faces"]:
        at=0
        for c in sorted((c for c in C1.values() if c["face_id"]==f["id"]),key=lambda x:x["start"]):
            near(c["start"],at);assert c["end"]>c["start"];at=c["end"]
            old=C0[c["id"]]
            if old!=c:
                assert old["owner"]=="H:reserved" and old["purpose"]=="reserved"
                assert c["owner"]=="R7:H-local" and c["habitat_id"] in ("cold_marine","freshwater_tropical")
                assert plain(old,"owner","purpose","provenance")==plain(c,"owner","purpose","provenance")
        near(at,f["area_km2"]);area+=f["area_km2"]
    near(area,m["area"]["conditional_total_km2"]);near(math.sqrt(area/(4*math.pi)),m["area"]["equivalent_sphere_radius_km"])
    A=idx(l["accounts"]);oldA=idx(n["accounts"]);hA=idx(h["accounts"]);new=set(A)-set(oldA)
    assert len(new)==12 and all(A[k]==v for k,v in oldA.items())
    for k in new:
        a=A[k];b=hA[a["origin_id"]]
        assert a["parcel_ids"]==b["parcel_ids"] and a["resource_id"]==b["resource_id"] and a["population_id"]==b["population_id"] and a["scope"]=="R7:H-local"
    assert len({a["physical_lot"] for a in A.values()})==len(A)
    W=idx(l["ownership"]["workers"]);access=idx(l["access"]);res=idx(l["resources"])
    # Every original hold/dependency remains, provenance intact.
    for k in ("holds","dependencies","sources"):
        old=idx(n[k]);now=idx(l[k]);assert all(now[id]==v for id,v in old.items())
    cal={(z["period"],z["candidate_id"]):z for z in delta["calendar_restored"]};restore={(z["period"],z["candidate_id"]):z for z in delta["periodic_historical_restored"]}
    assert len(cal)==1810 and len(restore)==24 and len(delta["assessment_crosswalk_delta"])==len(cal)+len(restore)
    original_CW={(z["period"],z["baseline_id"]):z for z in x["reconciliation"]}
    assert len(original_CW)==25776
    for z in delta["assessment_crosswalk_delta"]:
        assert original_CW[z["period"],z["baseline_id"]]["status"]==z["old_status"]
    last={};opening={};all_ids=set();counts=C.Counter();byres=C.defaultdict(lambda:[0,0,0,0]);flows=0;max_residual=0
    def check_route(a,b,r,id,amount,used):
        t=access[id];assert t["from_habitat"]==a and t["to_habitat"]==b and t["resource_id"]==r and t["status"] in ("verified","provisional")
        used[id]+=amount
        if t["capacity_per_period"] is not None:assert used[id]<=t["capacity_per_period"]+1e-8*max(1,t["capacity_per_period"])
    for p,p0 in zip(l["periods"],n["periods"]):
        q=p["ordinal"];base=h["periods"][4+q%4];assert p["days"]==p0["days"]==base["days"]
        D=idx(p["demands"]);D0=idx(p0["demands"]);DH=idx(base["demands"])
        expected_extra={id for period,id in cal if period==p["id"]}
        assert set(D)-set(D0)==expected_extra and set(D0)<=set(D)
        for id,d in D.items():
            if (p["id"],id) in cal:cal_check(d,DH[cal[p["id"],id]["baseline_id"]])
            elif (p["id"],id) in restore:
                z=restore[p["id"],id];b=DH[z["baseline_id"]];assert d["scope"]=="R7:H-local"
                for k2 in ("population_id","habitat_id","resource_id","required","satisfied","unmet"):assert d[k2]==b[k2]
                assert plain(d,"scope","provenance","satisfied","unmet")==plain(D0[id],"scope","provenance","satisfied","unmet")
            else:assert d==D0[id]
        # Independently confirm all same-resource repeated calendar rows have
        # at least their source amount represented in new overlay.
        for b in DH.values():
            if not b.get("calendar_extra"):continue
            z=original_CW[p["id"],b["id"]]
            if z["status"]!="replaced":continue
            reg=DH[b["id"].removesuffix(":calendar_extra")]
            y=original_CW[p["id"],reg["id"]]
            ids=set(z["candidate_ids"]+y["candidate_ids"])
            added="H|"+p["id"]+"|"+b["id"]
            if added in D:ids.add(added)
            ds=[D[i] for i in ids]
            if ds and all(d["resource_id"]==b["resource_id"] and d["population_id"]==b["population_id"] and d["required"] is not None for d in ds):
                need=b["required"]+reg["required"];actual=sum(d["required"] for d in ds)
                assert actual+1e-5+1e-8*need>=need,(b["id"],need,actual)
        st=idx(p["stocks"]);st0=idx(p0["stocks"]);stH=idx(base["stocks"])
        assert set(st)==set(A) and set(st)-set(st0)==new
        for id,s in st.items():
            if id not in new:assert s==st0[id]
            else:
                b=stH[A[id]["origin_id"]]
                assert plain(s,"id","provenance","production_ref")==plain(b,"id","provenance","production_ref")
        # All new transactions must be exact copies of the older assessment quarter,
        # not invented supply, and each older compatible transaction copied once.
        for typ in ("transfers","conversions","allocations"):
            orig=idx(p0[typ]);act=idx(p[typ]);hb=idx(base[typ])
            assert all(act[id]==v for id,v in orig.items())
            expected=set()
            for id,b in hb.items():
                if typ=="allocations":
                    if "R7|"+b["account_id"] not in new:continue
                elif "R7|"+b["from"] not in new:continue
                expected.add("R7|"+p["id"]+"|"+id)
            assert set(act)-set(orig)==expected
            for id in expected:
                b=hb[id.removeprefix("R7|"+p["id"]+"|")];a=act[id]
                if typ=="allocations":
                    assert a["account_id"]=="R7|"+b["account_id"] and a["demand_id"]=="H|"+p["id"]+"|"+b["demand_id"] and a["access_id"]=="R7|"+b["access_id"]
                    excluded=("id","account_id","demand_id","access_id","provenance")
                else:
                    assert a["from"]=="R7|"+b["from"] and a["to"]=="R7|"+b["to"]
                    if typ=="transfers":assert a["access_id"]=="R7|"+b["access_id"]
                    excluded=("id","from","to","access_id","provenance")
                assert plain(a,*excluded)==plain(b,*excluded)
        net={};through=C.defaultdict(float);provided=C.defaultdict(float);used=C.defaultdict(float);events=set()
        for id,s in st.items():
            for k in ("opening","production","closing"):numeric(s[k])
            if id in last:near(last[id],s["opening"])
            else:opening[id]=s["opening"]
            if s["production"]>0:
                a=A[id];assert a["production_channel"] and a["production_channel"] not in events;events.add(a["production_channel"])
                if a["worker_claim_id"]:assert s["production"]<=W[a["worker_claim_id"]]["quarter_max"][q%4]+1e-5
            losses=sum(v["amount"] for v in s["losses"]);net[id]=s["opening"]+s["production"]-losses;through[id]=s["opening"]+s["production"]+losses
        def move(a,b,f,g):net[a]-=f;net[b]+=g;through[a]+=f;through[b]+=g
        for typ in ("transfers","conversions","allocations"):
            for t in p[typ]:
                assert t["id"] not in all_ids;all_ids.add(t["id"]);flows+=1
                if typ=="transfers":
                    a,b=A[t["from"]],A[t["to"]];numeric(t["amount"]);assert a["resource_id"]==b["resource_id"];check_route(a["habitat_id"],b["habitat_id"],a["resource_id"],t["access_id"],t["amount"],used);move(a["id"],b["id"],t["amount"],t["amount"])
                elif typ=="conversions":
                    a,b=A[t["from"]],A[t["to"]];numeric(t["input"]);numeric(t["output"]);numeric(t["yield"]);near(t["output"],t["input"]*t["yield"])
                    assert a["habitat_id"]==b["habitat_id"] and t["basis"]==res[b["resource_id"]]["unit"]+"/"+res[a["resource_id"]]["unit"];move(a["id"],b["id"],t["input"],t["output"])
                else:
                    a=A[t["account_id"]];d=D[t["demand_id"]];numeric(t["amount"]);assert a["resource_id"]==d["resource_id"] and d["required"] is not None
                    check_route(a["habitat_id"],d["habitat_id"],d["resource_id"],t["access_id"],t["amount"],used);net[a["id"]]-=t["amount"];through[a["id"]]+=t["amount"];provided[d["id"]]+=t["amount"]
        for id,s in st.items():
            rr=abs(net[id]-s["closing"]);max_residual=max(max_residual,rr)
            assert rr<=1e-8+1e-10*max(1,through[id]),(id,rr);last[id]=s["closing"]
            if q%4==3:near(opening[id],s["closing"])
        for id,d in D.items():
            near(d["satisfied"],provided[id])
            if d["required"] is None:assert d["satisfied"]==0 and d["unmet"] is None;status="unknown"
            else:
                numeric(d["required"]);numeric(d["unmet"]);near(d["required"],d["satisfied"]+d["unmet"])
                status="closed" if d["unmet"]<=1e-6*max(1,d["required"]) else "held"
            if q>=4:
                counts[status]+=1
                v=byres[d["resource_id"]]
                if d["required"] is None:v[3]+=1
                else:v[0]+=d["required"];v[1]+=d["satisfied"];v[2]+=d["unmet"]
    for k,v in counts.items():assert m["known_unknown_assessment_counts"][k]==v
    for id,v in byres.items():
        a=m["annual_by_resource"][id]
        for x,y in zip(v,[a["required"],a["satisfied"],a["unmet"],a["unknown"]]):near(x,y)
    # Negative calendar fixture: a collapsed extra day may not be accepted
    # as the original distinct obligation; no source-compatible new capacity.
    z=next(iter(cal.values()));p=l["periods"][int(z["period"][1])*4+int(z["period"][-1])-1];b=idx(h["periods"][4+p["ordinal"]%4]["demands"])[z["baseline_id"]]
    try:cal_check(dict(idx(p["demands"])[z["candidate_id"]],required=0),b)
    except AssertionError:pass
    else:raise AssertionError("missing extra day accepted")
    print(f"PASS independent R7: {len(cal)} calendar rows, {len(restore)} restored historical rows, {flows} exact/conserved transactions, all 1173 pools, {area:,.3f} km², max residual {max_residual:.9g}; eight periodic quarters and omitted-day negative fixture PASS; global ecology FAIL")
if __name__=="__main__":main()
