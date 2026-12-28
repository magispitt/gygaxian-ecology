#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
python scripts/compile_spatial_candidate_v120u.py
python scripts/validate_spatial_candidate_v120u.py
# Existing GE-RESOURCE-1 and source validators; no global historical rerun.
node scripts/compile_resource_closure_ledger_v120t.mjs
python scripts/validate_resource_closure_v120t.py "$PDF"
node scripts/test_resource_closure_v120t.mjs
