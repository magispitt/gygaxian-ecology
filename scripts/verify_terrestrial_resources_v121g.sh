#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
export OPENBLAS_NUM_THREADS=1
bash scripts/verify_giant_resources_v121f.sh "$PDF"
python scripts/compile_terrestrial_resources_v121g.py
node scripts/replay_terrestrial_resources_v121g.mjs
python scripts/validate_terrestrial_resources_v121g.py "$PDF"
git diff --exit-code -- research/reconciliation/v121g_terrestrial_candidate.json research/reconciliation/v121g_terrestrial_detail.json.gz research/reconciliation/v121g_terrestrial_replay.json
