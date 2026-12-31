#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
export OPENBLAS_NUM_THREADS=1
bash scripts/verify_ordinary_resources_v121j.sh "$PDF"
python scripts/compile_integrated_feasibility_v121k.py "$PDF"
node scripts/replay_integrated_feasibility_v121k.mjs
python scripts/validate_integrated_feasibility_v121k.py "$PDF"
git diff --exit-code -- research/reconciliation/v121k_integrated_candidate.json research/reconciliation/v121k_integrated_detail.json.gz research/reconciliation/v121k_integrated_replay.json research/reconciliation/v121k_integrated_map.svg
