#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
export OPENBLAS_NUM_THREADS=1
python scripts/validate_catalogue.py
node scripts/test_resource_ledger.mjs
python scripts/validate_geographic_closure_v121l.py "$PDF"
node scripts/replay_geographic_closure_v121l.mjs
python scripts/validate_specialized_closure_v121m.py "$PDF"
node scripts/replay_specialized_closure_v121m.mjs
python scripts/compile_geographic_accommodation_v121n.py "$PDF"
python scripts/validate_geographic_accommodation_v121n.py "$PDF"
node scripts/replay_geographic_accommodation_v121n.mjs
git diff --exit-code -- research/reconciliation/v121n_geographic_candidate.json research/reconciliation/v121n_geographic_detail.json.gz research/reconciliation/v121n_geographic_map.svg research/reconciliation/v121n_geographic_replay.json
