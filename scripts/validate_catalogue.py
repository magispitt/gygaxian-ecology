#!/usr/bin/env python3
"""Structural validation only; this does not validate fidelity to printed sources."""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def read(rel):
    with (ROOT / rel).open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        assert reader.fieldnames and len(set(reader.fieldnames)) == len(reader.fieldnames), rel
        rows = list(reader)
        assert all(None not in r and all(v is not None for v in r.values()) for r in rows), rel
        return rows

def unique(rows, key):
    ids = [r[key] for r in rows]
    assert all(ids) and len(set(ids)) == len(ids), f"Blank or duplicate {key}"
    return set(ids)

def main():
    state = json.loads((ROOT / "PROJECT_STATE.json").read_text(encoding="utf-8"))
    c = state["catalogue"]
    full = read("data/full_profiles.csv")
    compact = read("data/compact_profiles.csv")
    units = read("data/population_units.csv")
    reviews = read("research/prose_review.csv")
    evidence = read("data/demographic_evidence.csv")
    full_ids, compact_ids = unique(full, "stat_id"), unique(compact, "compact_id")
    assert not full_ids & compact_ids, "ID collision across catalogue schemas"
    ids = full_ids | compact_ids
    assert unique(units, "record_id") == ids, "Population coverage mismatch"
    assert unique(reviews, "record_id") <= ids, "Review references missing profile"
    checks = {
        "full_profiles": len(full), "compact_profiles": len(compact),
        "total_profiles": len(ids), "population_classifications": len(units),
        "reviewed_profiles": len(reviews), "remaining_reviews": len(ids)-len(reviews),
        "demographic_evidence_rows": len(evidence),
        "legacy_population_rows": len(read("research/legacy_populations.csv")),
        "legacy_territory_rows": len(read("research/legacy_territory.csv")),
        "construct_production_rows": len(read("data/construct_production.csv")),
        "dragon_age_stages": len(read("data/dragon_age_stages.csv")),
    }
    for key, actual in checks.items():
        assert actual == c[key], f"{key}: expected {c[key]}, got {actual}"
    assert unique(read("data/construct_production.csv"), "record_id") <= ids
    assert state["next_printed_page"] == state["reviewed_printed_page_range"][1] + 1
    print(json.dumps(checks, indent=2))
    print("Structural validation passed. Source fidelity, taxonomy and evidence duplication are not established by this check.")

if __name__ == "__main__":
    main()
