#!/usr/bin/env bash
# Exact scoped R6 gate. Full historical M3 re-gate deliberately deferred R7.
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
export OPENBLAS_NUM_THREADS=1
bash scripts/verify_special_dependency_candidates_v120m.sh "$PDF"
python scripts/compile_integrated_candidate_v120n.py
node scripts/compile_integrated_candidate_v120n.mjs
node scripts/test_integrated_candidate_v120n.mjs
python scripts/validate_integrated_candidate_v120n.py
