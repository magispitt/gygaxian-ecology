#!/usr/bin/env bash
# R9 scoped regression: R8 immutable conventions and exact R7 candidate,
# deterministic R2 fixture, R9 reproduction and independent reconciliation.
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
bash scripts/verify_demographic_conventions_v120p.sh "$PDF"
node scripts/test_marine_cycle_v120j.mjs
node scripts/compile_missing_supplies_v120q.mjs
python scripts/validate_missing_supplies_v120q.py
