"""Independent R2 numerical/identity/conservation audit of checked-in artifacts."""
import argparse
import gzip
import hashlib
import json
import math
import subprocess
from pathlib import Path
R=Path(__file__).resolve().parents[1];D="research/reconciliation/"
def sha(p):return hashlib.sha256((R/p).read_bytes()).hexdigest()
def read(p):
    b=(R/p).read_bytes()
    return json.loads(gzip.decompress(b) if p.endswith(".gz") else b)
def close(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-5),(a,b)
def ind(rows):return {x["id"]:x for x in rows}
p=read(D+"v120j_marine_candidate.json");r=read(D+"v120j_marine_candidate_replay.json")
for x in p["inputs"]+[r["plan"],r["ledger"],r["active_global_ledger"],r["active_global_audit"]]:assert sha(x["path"])==x["sha256"]
l=read(r["ledger"]["path"]);old=read(p["historical_candidate_ledger"]);g=read(D+"v120h_global_resource.json")
assert g["ledger"]==r["active_global_ledger"] and g["audit"]==r["active_global_audit"]
assert l["census_ref"]==old["census_ref"]
mand=lambda x:{k:(v["quantity"],v["membership_ref"],v["original_site"]) for k,v in ind(x["populations"]).items() if not k.startswith("SUPPORT:") and v["habitat_id"] in ("marine_shelf","marine_deep")}
assert mand(l)==mand(old) and len(mand(l))==59
assert {k:v[0] for k,v in mand(l).items() if "killer_whale_pods" in k}=={"V119u/killer_whale_pods/adults":810,"V119u/killer_whale_pods/calves":72}
assert set(ind(old["holds"]))<=set(ind(l["holds"]))
assert not any(x in mand(l) for x in p["whale_alternative"]["remove_ids"] if "distinct_contexts" in x)
assert not set(x["id"] for x in p["whale_alternative"]["upserts"])&set(mand(l))
assert p["reference_area_km2"]<p["annual_relaxation"]["total_km2"]<p["selected"]["total_km2"]
assert p["annual_reservation_contradiction"]["annual_deficit_kg"]>2.29e6
assert all(a["reservation"]["status"]!="analytical periodic inequalities pass" for a in p["alternatives"]+p["diet_sensitivity"])
areas=p["selected"]["areas_km2"];close(sum(areas),p["selected"]["total_km2"])
for h,a in zip(l["habitats"],areas):
    close(h["area_km2"],a)
    for k,d in [("total_volume_m3","depth_m"),("usable_volume_m3","oxygenated_depth_m"),("productive_volume_m3","productive_depth_m")]:close(h[k],a*1e6*h[d])
cfg=p["selected_parameters"];seal=p["annual_seal_plan"];v=seal["vitals"];m=v["mass"]
for t,per in enumerate(l["periods"]):
    q=t%4;rows=ind(per["stocks"]);ds=ind(per["demands"])
    # Verify resource balances independently, including all flows and duplicate
    # debits; the Node schema validator additionally checks access/provenance.
    net={k:s["opening"]+s["production"]-sum(x["amount"] for x in s["losses"]) for k,s in rows.items()}
    for flow in per["transfers"]:net[flow["from"]]-=flow["amount"];net[flow["to"]]+=flow["amount"]
    for flow in per["conversions"]:net[flow["from"]]-=flow["input"];net[flow["to"]]+=flow["output"]
    alloc={}
    for flow in per["allocations"]:
        net[flow["account_id"]]-=flow["amount"]
        alloc[flow["demand_id"]]=alloc.get(flow["demand_id"],0)+flow["amount"]
    for k,s in rows.items():close(net[k],s["closing"])
    for k,d in ds.items():
        close(alloc.get(k,0),d["satisfied"])
        if d["required"] is None:assert d["unmet"] is None and d["satisfied"]==0
        else:close(d["required"],d["satisfied"]);close(d["unmet"],0)
    assert sum(d["required"] is None for d in ds.values())==13
    for key,cycle in p["selected"]["phases"].items():
        z=cycle[q];s=rows[key]
        close(z["opening_kg"],s["opening"]);close(z["closing_kg"],s["closing"])
        close(z["closing_kg"],cycle[(q+1)%4]["opening_kg"])
        close(z["gross_kg"],sum(f["output"] for f in per["conversions"] if f["to"]==key))
        close(z["harvest_live_kg"],sum(f["input"] for f in per["conversions"] if f["from"]==key))
        close(z["migration_net_kg"],sum(f["amount"]*((f["to"]==key)-(f["from"]==key)) for f in per["transfers"]))
        close(sum(x["amount"] for x in s["losses"]),sum(z[k] for k in ("competition_kg","background_loss_kg","carry_loss_kg","expiry_kg")))
        # Core comprises equal rotating age-biomass classes. Every q exactly
        # one class is renewed; explicit losses exceed that amount as necessary.
        age_classes=16 if key.endswith("/f") else 2
        close(z["core_kg"]/age_classes,z["core_replacement_kg"])
        assert z["core_replacement_kg"]<=z["background_loss_kg"]
        assert z["harvest_live_kg"]<=z["accessible_live_kg"]+1e-5
        assert z["bank_close_kg"]<=z["gross_kg"]-z["competition_kg"]-z["background_loss_kg"]+z["migration_net_kg"]+1e-5
        assert z["peak_bound_kg"]<=z["capacity_kg"]+1e-5
    # Seal annual spring stage transition independently reconciled.
    z=p["seal_cycle"][q];diag=r["seal_diagnostics"][t]["age_transition"]
    for a,b in zip(z["closing"],diag["closing"]):close(a,b)
    close(diag["births"],z["births"]);close(diag["natural"],z["natural_loss_kg"]);close(diag["production"],z["production_kg"])
    close(diag["harvest_live"],z["harvested_live_kg"]);close(diag["stress"],0)
    close(next(d["required"] for d in ds.values() if d["population_id"]==seal["id"]),z["fish_kg"])
    close(sum(x*n for x,n in zip(m,z["opening"])),rows["marine_shelf/m"]["opening"])
    close(sum(x*n for x,n in zip(m,z["closing"])),rows["marine_shelf/m"]["closing"])
    expected=z["opening"].copy()
    if q==1:
        expected=[expected[4]*v["fec"]/2,*(n*v["juvenile"] for n in expected[:3]),expected[3]*v["juvenile"]+expected[4]*v["adult"]]
    expected[-1]-=z["harvested_live_kg"]/m[-1]
    for a,b in zip(expected,z["closing"]):close(a,b)
# Verify repeated opening, no accumulated or retired opening-inventory subsidy.
for a in l["accounts"]:
    k=a["id"];rows=[ind(per["stocks"])[k] for per in l["periods"]]
    for i in range(1,8):close(rows[i-1]["closing"],rows[i]["opening"])
    close(rows[0]["opening"],rows[3]["closing"]);close(rows[0]["opening"],rows[7]["closing"])
assert not r["validation"]["all_finite_demands_met"] # unknowns remain; no full pass
assert all(x["unmet_demands"]==0 and x["unknown_demands"]==13 for x in r["validation"]["periods"])
for x in (p,r):assert not x["resource_credit_authorized"] and not x["area_credit_authorized"] and not x["physical_accommodation_verified"]
state=read("PROJECT_STATE.json")
assert state["v120h_special_dependencies"]["historical_failed_screens"]=={"V119m":10,"V119x":7,"V119y":12,"V119z":10,"V120a":13,"V120c":4,"V120d":4,"V120e":4,"V120f":4,"V120g":4}
ap=argparse.ArgumentParser();ap.add_argument("--source-pdf");args=ap.parse_args()
if args.source_pdf:
    pdf=Path(args.source_pdf);assert hashlib.sha256(pdf.read_bytes()).hexdigest()==p["primary_source_sha256"]
    t=subprocess.check_output(["pdftotext","-f","362","-l","362","-layout",str(pdf),"-"],text=True)
    assert "diet consists of both fish and warm-blooded" in t
    print("PASS MM2e authorized checksum and printed p359 extracted-text verification")
print("PASS independent R2 identity, annual/quarter bounds, age-biomass replacement, two-year conservation and historical invariants")
