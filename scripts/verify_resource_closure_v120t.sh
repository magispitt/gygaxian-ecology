#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
# Only targeted relevant historical reproduction. Full historical gate deferred.
node scripts/compile_agriculture_candidate_v120l.mjs
python scripts/compile_constructive_feasibility_v120s.py
node scripts/compile_constructive_ledger_v120s.mjs
python scripts/validate_constructive_feasibility_v120s.py
python scripts/compile_resource_closure_v120t.py
node scripts/compile_resource_closure_ledger_v120t.mjs
python scripts/validate_resource_closure_v120t.py "$PDF"
node scripts/test_resource_closure_v120t.mjs
