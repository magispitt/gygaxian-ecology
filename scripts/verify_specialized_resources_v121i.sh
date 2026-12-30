#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
export OPENBLAS_NUM_THREADS=1
python scripts/validate_catalogue.py
python scripts/compile_subterranean_resources_v121h.py
node scripts/replay_subterranean_resources_v121h.mjs
python scripts/validate_subterranean_resources_v121h.py "$PDF"
python scripts/compile_specialized_resources_v121i.py
node scripts/replay_specialized_resources_v121i.mjs
python scripts/validate_specialized_resources_v121i.py "$PDF"
git diff --exit-code -- research/reconciliation/v121i_specialized_candidate.json research/reconciliation/v121i_specialized_detail.json.gz research/reconciliation/v121i_specialized_replay.json
