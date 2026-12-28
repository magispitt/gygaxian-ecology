#!/usr/bin/env python3
"""R8: immutable candidate/owner census checks, source checksum and convention gates.
No numerical human transition schedule or new resource/area credit.
"""
import argparse
import copy
import hashlib
import json
import math
import subprocess
from pathlib import Path

from validate_integrated_candidate_v120n import read

R = Path("research/reconciliation")
PARENT = "13ea94628e1655853438e62a1a76c42a2fd60c03"
REGISTER = R / "v120p_demographic_conventions.json"
COUNTS = (14_400_000, 1_000_000, 1_000_000, 16_400_000)
FLAGS = ("active_ledger_changed", "global_census_changed", "area_credit_authorized",
         "resource_credit_authorized", "permanent_new_candidate_adoptions", "r9_started", "m4_started")


def digest(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def scenario_gate(m, w, n, o):
    assert m["parent"] == PARENT
    assert (m["active_ecology"], m["mandatory_census"], m["conditional_assessment"]) == ("V120h", "V119w", "V120o")
    assert all(m[k] is False for k in FLAGS)
    assert m["owner_decision"]["prior_owner_record"] == w["owner"] == n["owner"] == o["owner"]
    h = m["human_opening"]
    assert tuple(h[k] for k in ("juveniles", "adult_females", "adult_males", "total")) == COUNTS
    assert h["total"] == h["juveniles"] + h["adult_females"] + h["adult_males"]
    assert math.isclose(h["adult_fraction"], (h["adult_females"] + h["adult_males"]) / h["total"])
    assert h["historical_adult_fraction"] == w["owner"]["enslaved_human"]["stipulated_adult_fraction"] == 0.1
    assert h["historical_maturation_years"] == w["owner"]["enslaved_human"]["maturation_years"] == 18
    assert h["adult_fraction"] != h["historical_adult_fraction"]
    assert h["reference_city_captive_subset"] + h["reference_other_adult_males"] == h["adult_males"]
    assert h["alternative"] in {a["id"] for a in n["retained_alternatives"]}
    assert h["transition_quantities"] is None and h["eligible_resource_credit_from_population_changes"] == 0
    assert h["opening_arithmetic_pass"] and not h["demographic_stationarity_verified"]
    assert not h["uniform_ordinary_society_model_required"] and not h["physical_accommodation_verified"]
    b = m["illithid"]
    assert (b["adult"], b["elder_brain"], b["tadpoles"]) == (2000, 1, None)
    assert w["owner"]["grimlock"]["total"] == 59_730 and w["owner"]["illithid"]["tadpoles"] is None
    f = b["source_facts"]
    assert (f["adult_life_span_total_years_approx"], f["tadpole_years"], f["lifetime_tadpole_ceiling"]) == (125, 10, 2)
    assert f["most_tadpoles_die"] and f["direct_tadpole_to_adult"]
    assert not f["separate_transformation_host_required_by_page"]
    assert f["city_adult_range"] == [200, 2000]
    assert f["minimum_captive_association_per_adult"] == 2
    assert b["adult"] * f["minimum_captive_association_per_adult"] == h["reference_city_captive_subset"]
    assert b["survival_to_adult"] is None and b["survival_upper_bound_exclusive"] == 0.5
    assert b["replacement_factor_upper_bound_exclusive"] == f["lifetime_tadpole_ceiling"] * b["survival_upper_bound_exclusive"] == 1
    assert b["closed_literal_indefinite_persistence"] is False
    assert b["new_reproduction_mechanism"] is None and b["finite_horizon_demographic_projection"] is None
    assert b["source_supported_external_renewal_certified"] is False and b["physical_accommodation_verified"] is False
    assert m["gates"] == {
        "opening_census_arithmetic": "PASS", "opening_physical_accommodation": "UNVERIFIED",
        "periodic_global_resource_balance": "FAIL", "indefinite_closed_illithid_persistence": "FAIL_LITERAL_SOURCE",
        "human_stationary_demography": "UNVERIFIED_NOT_REQUIRED_FOR_OPENING",
        "global_ecological_feasibility": "FAIL", "minimum_world_optimization": "NOT_STARTED",
    }
    c = m["conditional_candidates"]
    assert len(c) == 4 and len({x["id"] for x in c}) == 4
    assert all(x["status"] == "authorized_for_conditional_testing_only" and x["approval_to_adopt"] is False for x in c)
    cohorts = [x["cohort"] for x in n["local_agriculture"]]
    assert (c[0]["adults"], c[0]["juveniles"], c[0]["workers"], c[0]["sites"]) == (
        sum(x["adults"] for x in cohorts), sum(x["children"] for x in cohorts),
        sum(x["workers"] for x in cohorts), len(cohorts)) == (83_135, 70_068, 66_506, 6)
    assert c[0]["individuals"] == c[0]["adults"] + c[0]["juveniles"] == 153_203
    marine, terrestrial = read(c[2]["manifest"]), read(c[3]["manifest"])
    assert c[2]["selected_id"] == marine["selected_id"]
    assert c[2]["warm_area_km2"] == marine["selected"]["total_km2"]
    assert c[3]["forest_area_km2"] == terrestrial["forest"]["area_km2"]
    assert c[3]["wemic_area_km2"] == terrestrial["wemic"]["area_km2"]
    assert m["bounded_mechanism_policy"]["all_new_supply_credit"] == 0
    assert len(m["r9_prerequisites"]) == 5
    assert len({c["id"] for c in m["conventions"]}) == 8
    assert {c["id"] for c in m["conventions"] if c["status"] == "resolved"} == {"C1", "C2", "C3", "C4"}
    assert {c["id"] for c in m["conventions"] if c["status"] == "unresolved"} == {"C5", "C6", "C7", "C8"}
    s = m["inherited_summary"]
    assert s["mandatory_pools"] == o["validation"]["mandatory_pools"] == 1173
    assert s["mandatory_identity_rows"] == o["validation"]["mandatory_identity_rows"] == 1848
    assert s["catalogue_profiles"] == w["coverage"]["catalogue_profiles"] == 693
    assert s["annual_assessment"] == o["known_unknown_assessment_counts"]
    assert s["historical_failed_screens"] == o["historical_failed_screens_preserved"] == sum(n["prior_failures"].values()) == 72
    assert s["holds"] == o["original_holds_retained"] == 515
    assert s["unresolved"] == o["original_unresolved_retained"] == 1268
    assert s["candidate_area_km2"] == o["area"]["conditional_total_km2"]
    assert s["radius_km"] == o["area"]["equivalent_sphere_radius_km"]
    assert o["global_ecological_feasibility"] is False and o["physical_accommodation_verified"] is False


def abstract_balance(initial, entry, transfer, outflow, closing):
    """Generic two-stage conservation fixture, not applied to any actual population."""
    vals = (*initial, *entry, transfer, *outflow, *closing)
    assert all(type(x) is int and x >= 0 for x in vals)
    assert closing == (initial[0] + entry[0] - transfer - outflow[0],
                       initial[1] + entry[1] + transfer - outflow[1])
    assert sum(closing) == sum(initial) + sum(entry) - sum(outflow)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source-pdf", required=True, type=Path)
    args = ap.parse_args()
    m = read(REGISTER)
    w, n, o = (read(R / (p + ".json")) for p in ("v119w_mandatory_census", "v120n_integrated_candidate", "v120o_ecological_assessment"))
    for p, checksum in m["inputs"].items():
        assert digest(p) == checksum
        assert subprocess.check_output(["git", "show", f"{PARENT}:{p}"]) == Path(p).read_bytes(), p
    assert digest(args.source_pdf) == m["illithid"]["source_sha256"] == w["source_sha256"]
    assert (m["illithid"]["printed_page"], m["illithid"]["pdf_page"]) == (251, 254)
    txt = subprocess.check_output(["pdftotext", "-f", "254", "-l", "254", "-layout", str(args.source_pdf), "-"], text=True)
    assert "which most do" in txt and "can produce one tadpole twice in its life" in txt
    assert "live about 125 years" in txt
    scenario_gate(m, w, n, o)
    # Read actual R7 identity allocation, not just the owner summary.
    ledger = read(o["ledger"]["path"])
    qty = {p["id"]: p["quantity"] for p in ledger["populations"]}
    expected = {
        "OWNER/human/juveniles": 14_400_000, "OWNER/human/adult_females": 1_000_000,
        "OWNER/human/adult_males_other": 996_000, "OWNER/human/city_captives": 4_000,
        "OWNER/illithid/adult": 2_000, "OWNER/illithid/elderbrain": 1,
        "OWNER/grimlock/adult_male": 19_910, "OWNER/grimlock/adult_female": 19_910,
        "OWNER/grimlock/juvenile": 19_910,
    }
    assert {k: v for k, v in qty.items() if k.startswith("OWNER/")} == expected
    abstract_balance((8, 3), (2, 1), 3, (1, 1), (6, 6))
    rejected = 0
    # Small adversarial fixtures: these are accounting/semantic defects, not new scenarios.
    for alter in (
        lambda x: x["human_opening"].update(adult_males=640_000),
        lambda x: x["human_opening"].update(demographic_stationarity_verified=True),
        lambda x: x["human_opening"].update(eligible_resource_credit_from_population_changes=1),
        lambda x: x["illithid"].update(tadpoles=0),
        lambda x: x["illithid"].update(closed_literal_indefinite_persistence=True),
        lambda x: x["conditional_candidates"][0].update(approval_to_adopt=True),
        lambda x: x["gates"].update(periodic_global_resource_balance="PASS"),
        lambda x: x.update(resource_credit_authorized=True),
    ):
        bad = copy.deepcopy(m)
        alter(bad)
        try:
            scenario_gate(bad, w, n, o)
        except AssertionError:
            rejected += 1
        else:
            raise AssertionError("invalid convention accepted")
    try:
        abstract_balance((8, 3), (2, 1), 3, (1, 1), (6, 7))
    except AssertionError:
        rejected += 1
    else:
        raise AssertionError("nonconserved fixture accepted")
    print(f"PASS R8: {len(m['inputs'])} byte-identical inherited inputs vs V120o, authorized MM p251 checksum/text corroboration, nine owner pools, four reversible candidates, {rejected} negative fixtures; opening arithmetic PASS; physical UNVERIFIED; global ecology FAIL; closed illithid persistence FAIL")


if __name__ == "__main__":
    main()
