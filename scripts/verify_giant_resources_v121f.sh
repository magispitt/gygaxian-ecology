#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
export OPENBLAS_NUM_THREADS=1
bash scripts/verify_physiology_v121e.sh "$PDF"
python scripts/compile_giant_resources_v121f.py
node scripts/replay_giant_resources_v121f.mjs
python scripts/validate_giant_resources_v121f.py "$PDF"
git diff --exit-code -- research/reconciliation/v121f_giant_candidate.json research/reconciliation/v121f_giant_detail.json.gz research/reconciliation/v121f_giant_replay.json
