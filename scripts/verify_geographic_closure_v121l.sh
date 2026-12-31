#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
export OPENBLAS_NUM_THREADS=1
bash scripts/verify_integrated_feasibility_v121k.sh "$PDF"
python scripts/compile_geographic_closure_v121l.py "$PDF"
python scripts/validate_geographic_closure_v121l.py "$PDF"
node scripts/replay_geographic_closure_v121l.mjs
git diff --exit-code -- research/reconciliation/v121l_geographic_candidate.json research/reconciliation/v121l_geographic_detail.json.gz research/reconciliation/v121l_geographic_map.svg research/reconciliation/v121l_geographic_replay.json
