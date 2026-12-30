#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
export OPENBLAS_NUM_THREADS=1
bash scripts/verify_terrestrial_resources_v121g.sh "$PDF"
python scripts/validate_catalogue.py
python scripts/compile_subterranean_resources_v121h.py
node scripts/replay_subterranean_resources_v121h.mjs
python scripts/validate_subterranean_resources_v121h.py "$PDF"
git diff --exit-code -- research/reconciliation/v121h_subterranean_candidate.json research/reconciliation/v121h_subterranean_detail.json.gz research/reconciliation/v121h_subterranean_replay.json
