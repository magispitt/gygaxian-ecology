#!/usr/bin/env python3
"""Read-only V119p.1 baseline and historical regression runner (not feasibility)."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
REC = ROOT / "research/reconciliation"
# Library modules are exercised by their callers, not counted as test entrypoints.
LIBRARIES = {
    "assert_interval_parity.mjs",
    "population_core_v64_frozen.mjs",
    "integrated_core_v86_frozen.mjs",
}
ACTIVE = {
    "validate_minimum_census_v96.mjs",
    "compile_world_screen_v119a.mjs",
    "compile_world_food_v119b.mjs",
    "compile_wemic_prey_v119c.mjs",
    "compile_shared_prey_v119d.mjs",
    "compile_world_atlas_v119e.mjs",
    "compile_encounter_world_v119f.mjs",
    "compile_ecological_audit_v119g.mjs",
    "v119k_forest_model.mjs",
    "v119m_spatial_forest.mjs",
    "validate_scoped_requirements_v119o.mjs",
    "compile_integrated_world_v119p.mjs",
    "compile_regional_bridge_v119p.mjs",
    "compile_regional_atlas_v119q.mjs",
    "compile_geographic_constraints_v119r.mjs",
    "compile_capacity_ledgers_v119s.mjs",
    "compile_encounter_register_v119t.mjs",
    "compile_settlement_census_v119u.mjs",
    "compile_population_identity_v119v.mjs",
    "compile_mandatory_census_v119w.mjs",
    "test_resource_ledger.mjs",
    "test_gibberling_prey_v119x.mjs",
    "compile_gibberling_ecology_v119x.mjs",
    "test_aquatic_v119y.mjs",
    "compile_aquatic_ecology_v119y.mjs",
    "test_forest_ecology_v119z.mjs",
    "compile_forest_ecology_v119z.mjs",
    "test_agriculture_v120a.mjs",
    "compile_agriculture_v120a.mjs",
    "test_global_resource_v120b.mjs",
    "compile_global_resource_v120b.mjs",
}
# Some old compiler entrypoints print the complete artifact while Git stores
# their output in several files. Compare the original partitions, not totals alone.
ARTIFACTS = {
    "compile_world_screen_v119a": ("v119a_world_screen_summary", {
        "roster": "v119a_world_roster", "claims": "v119a_claim_dispositions"}),
    "compile_world_food_v119b": ("v119b_world_food_summary", {
        "assigned": "v119b_nutrition_assignments"}),
    "compile_wemic_prey_v119c": ("v119c_wemic_prey", {}),
    "compile_shared_prey_v119d": ("v119d_shared_prey", {}),
    "compile_world_atlas_v119e": ("v119e_world_atlas", {
        "assignments": "v119e_profile_placements", "claims": "v119e_claim_placements",
        "prides": "v119e_wemic_prides"}),
    "compile_encounter_world_v119f": ("v119f_encounter_world", {
        "rows": "v119f_encounter_groups"}),
    "compile_ecological_audit_v119g": ("v119g_ecological_audit", {}),
}


def read(name):
    return json.loads((REC / (name + ".json")).read_text(encoding="utf-8"))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def compare(actual, filename):
    require(actual == read(filename), f"Committed artifact discrepancy: {filename}.json")


def check_artifacts(script, output):
    key = script.removesuffix(".mjs")
    if key not in ARTIFACTS:
        return
    summary, partitions = ARTIFACTS[key]
    actual = json.loads(output)
    for field, filename in partitions.items():
        compare(actual.pop(field), filename)
    if key == "compile_world_food_v119b":
        ref = [s for s in actual["scenarios"] if s["name"] == "reference"]
        require(len(ref) == 1, "Expected one reference food scenario")
        for scenario in actual["scenarios"]:
            detail = scenario.pop("detail")
            if scenario is ref[0]:
                compare(detail, "v119b_reference_food_detail")
            else:
                require(detail == [], "Unexpected non-reference detail")
    compare(actual, summary)


def source_checksum(path):
    with (ROOT / "research/source_registry.csv").open(newline="", encoding="utf-8") as f:
        source = next(r for r in csv.DictReader(f) if r["source_id"] == "MM2E_1994")
    with path.open("rb") as stream:
        actual = hashlib.file_digest(stream, "sha256").hexdigest()
    require(actual == source["sha256"], "Primary PDF SHA-256 differs from source registry")
    print(f"PASS primary PDF checksum: {actual} (no image/transcription recheck)")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--active-only", action="store_true", help="Run only the current active dependency regression subset")
    parser.add_argument("--m3", action="store_true", help="Full M3 gate: historical suite plus every focused follow-up and V120h independent validation")
    parser.add_argument("--source-pdf", type=Path, help="Optional externally supplied primary PDF; checksum only")
    args = parser.parse_args()
    if args.m3 and args.active_only:
        parser.error("--m3 requires the full historical suite")
    print(f"Python {sys.version.split()[0]}; {subprocess.check_output(['node', '--version'], text=True).strip()}", flush=True)
    failures = []
    if args.source_pdf is not None:
        try:
            source_checksum(args.source_pdf.resolve())
        except (OSError, ValueError) as exc:
            failures.append(str(exc))
    else:
        print("Primary PDF checksum not requested; no source inspection claimed.")

    available = {p.name for p in (ROOT / "scripts").glob("*.mjs")} - LIBRARIES
    require(ACTIVE <= available, f"Missing active scripts: {ACTIVE - available}")
    scripts = sorted(ACTIVE if args.active_only else available)
    commands = [("validate_catalogue.py", [sys.executable, "scripts/validate_catalogue.py"]),
                ("validate_gibberling_v119x.py", [sys.executable, "scripts/validate_gibberling_v119x.py"]),
                ("validate_aquatic_v119y.py", [sys.executable, "scripts/validate_aquatic_v119y.py"]),
                ("validate_forest_ecology_v119z.py", [sys.executable, "scripts/validate_forest_ecology_v119z.py"]),
                ("validate_agriculture_v120a.py", [sys.executable, "scripts/validate_agriculture_v120a.py"]),
                ("validate_global_resource_v120b.py", [sys.executable, "scripts/validate_global_resource_v120b.py"])]
    commands += [(s, ["node", "scripts/" + s]) for s in scripts]
    if args.m3:
        # Default Node suite already replays local C/E/F/G/H compilers and
        # fixtures; D is an explicit branch of V119z. Global branches are flags.
        pdf = ["--source-pdf", str(args.source_pdf.resolve())] if args.source_pdf else []
        for flag in ("--marine-v120c", "--forest-v120d", "--owner-v120e", "--free-v120f", "--prey-v120g"):
            commands += [(f"compile_global_resource_v120b.mjs {flag}", ["node", "scripts/compile_global_resource_v120b.mjs", flag]),
                         (f"validate_global_resource_v120b.py {flag}", [sys.executable, "scripts/validate_global_resource_v120b.py", flag])]
        commands += [("compile_forest_ecology_v119z.mjs --forest-v120d", ["node", "scripts/compile_forest_ecology_v119z.mjs", "--forest-v120d"]),
                     ("validate_forest_ecology_v119z.py --forest-v120d", [sys.executable, "scripts/validate_forest_ecology_v119z.py", "--forest-v120d", *pdf])]
        for name in ("validate_marine_trophic_v120c.py", "validate_owner_economy_v120e.py", "validate_free_agriculture_v120f.py", "validate_terrestrial_prey_v120g.py", "validate_special_dependencies_v120h.py"):
            commands.append((name, [sys.executable, "scripts/"+name, *pdf]))
    passed = 0
    artifact_groups = 0
    for name, command in commands:
        try:
            result = subprocess.run(command, cwd=ROOT, text=True, capture_output=True, timeout=120)
            if result.returncode:
                raise ValueError(f"exit {result.returncode}\n{result.stderr[-4000:]}\n{result.stdout[-1000:]}")
            check_artifacts(name, result.stdout)
            artifact_groups += name.removesuffix(".mjs") in ARTIFACTS
            passed += 1
            print(f"PASS {name}", flush=True)
        except (ValueError, OSError, subprocess.TimeoutExpired) as exc:
            msg = f"{name}: {exc}"
            failures.append(msg)
            print(f"FAIL {msg}", flush=True)

    # Results stay deliberately tagged conditional. Do not turn regression
    # success (including reproducible failures of a feasibility test) into a world pass.
    try:
        state = json.loads((ROOT / "PROJECT_STATE.json").read_text(encoding="utf-8"))
        amendment = state["objective_amendment"]
        require(amendment["permanent"] is True and
                amendment["mode"] == "every_attainable_encounter_size_plus_maximum_demographic_obligations",
                "Permanent Option A missing")
        p, r, m = map(read, ("v119p_integrated_world", "v119p_regional_bridge", "v119m_spatial_forest"))
        ref = next(x for x in p["scenarios"] if x["name"] == "explicit_elf_ranks")
        regional = next(x for x in r["scenarios"] if x["name"] == "V119p_explicit_elf_ranks")
        require(ref["area_sq_mi"] == state["v119p_integrated"]["reference_area_sq_mi"],
                "V119p reference differs from state")
        require(p["validation"]["physical_placement_verified"] == r["validation"]["physical_placement_verified"] == 0
                and p["validation"]["global_census"] is None and r["validation"]["global_census"] is None,
                "Unexpected placement or census claim")
        require(all(x["feasibility"] == "not_demonstrated" for x in p["scenarios"]), "Unexpected feasibility claim")
        failed_forest = sum(not x["passes_all_group_quarters"] for x in m["world_scenarios"])
        print(f"Conditional reference: {ref['area_sq_mi']:,.9f} sq mi; "
              f"regional reserve: {regional['regions']['marine_unassigned_reserve']:,.6f} sq mi")
        print(f"Historical forest feasibility: {failed_forest}/{len(m['world_scenarios'])} scenarios failed; "
              "physical placements verified: 0; complete finite global census: unknown.")
        x = read("v119x_gibberling_ecology")
        require(not x["area_credit_authorized"] and not x["resource_credit_authorized"]
                and x["physical_placement_verified"] == 0, "Unexpected V119x ecological credit")
        print(f"V119x conditional gibberling feasibility: {x['result']['scenarios']-x['result']['conditional_passes']}/{x['result']['scenarios']} failed; no verified feasible forest.")
        y = read("v119y_aquatic_ecology")
        require(not y["area_credit_authorized"] and not y["resource_credit_authorized"]
                and not y["physical_placement_verified"] and not y["global_census_changed"],
                "Unexpected V119y ecology credit")
        require(all(not s["conditional_pass"] for s in y["scenario_results"]),
                "V119y historical aquatic failure status changed")
        print(f"V119y aquatic feasibility: {len(y['scenario_results'])}/{len(y['scenario_results'])} failed; no verified feasible aquatic accommodation.")
        z = read("v119z_forest_ecology")
        require(not z["area_credit_authorized"] and not z["resource_credit_authorized"]
                and not z["physical_placement_verified"] and not z["global_census_changed"],
                "Unexpected V119z ecology credit")
        require(all(not s["conditional_pass"] for s in z["scenarios"]),
                "V119z forest/warm-land failure status changed")
        print(f"V119z forest/warm-land feasibility: {len(z['scenarios'])}/{len(z['scenarios'])} failed; no verified feasible accommodation.")
        ag = read("v120a_agriculture")
        require(not ag["area_credit_authorized"] and not ag["resource_credit_authorized"]
                and not ag["physical_placement_verified"] and not ag["global_census_changed"],
                "Unexpected V120a ecology credit")
        require(len(ag["scenarios"]) == 13 and all(not x["conditional_pass"] for x in ag["scenarios"]),
                "V120a conditional failure status changed")
        print(f"V120a grassland/agriculture feasibility: {len(ag['scenarios'])}/{len(ag['scenarios'])} failed; no verified feasible accommodation.")
        global_ledger = read("v120b_global_resource")
        require(not any(global_ledger[k] for k in ("feasible", "physical_placement_verified", "global_census_changed", "area_credit_authorized", "resource_credit_authorized")), "Unexpected V120b credit or feasibility")
        require(global_ledger["coverage"]["mandatory_pools"] == 1173 and global_ledger["coverage"]["profiles"] == 693 and global_ledger["excluded"]["prior_failures"] == {"V119m":10,"V119x":7,"V119y":12,"V119z":10,"V120a":13}, "V120b census coverage or historical result discrepancy")
        print("V120b integrated global finite-demand gate FAILED (expected measured result); no ecological/physical feasibility.")
        if args.m3:
            h = read("v120h_global_resource")
            require(h["coverage"]["mandatory_pools"] == 1173 and h["coverage"]["profiles"] == 693, "V120h census discrepancy")
            require(h["excluded"]["prior_failures"] == {"V119m":10,"V119x":7,"V119y":12,"V119z":10,"V120a":13,"V120c":4,"V120d":4,"V120e":4,"V120f":4,"V120g":4}, "Historical feasibility failure preservation")
            require(not any(h[k] for k in ("feasible", "physical_placement_verified", "global_census_changed", "area_credit_authorized", "resource_credit_authorized")), "Unexpected V120h credit or feasibility")
            require(not h["validation"]["all_finite_demands_met"], "Unexpected global finite-demand pass")
            print("M3 V120h resource feasibility FAILED; physical accommodation NOT VERIFIED; 72 historical failed screens retained; no new area.")
    except (ValueError, OSError, KeyError, StopIteration) as exc:
        failures.append(f"Baseline status: {exc}")
    print(f"Executed {len(commands)} entrypoints: {passed} passed, {len(commands)-passed} failed; "
          f"{artifact_groups}/{len(ARTIFACTS)} historical artifact groups exactly reproduced.")
    if failures:
        print("BASELINE REGRESSION FAILED:", *failures, sep="\n", file=sys.stderr)
        return 1
    print("BASELINE REGRESSION PASSED — not a source-fidelity, accommodation, sustainability or minimum-area certificate.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
