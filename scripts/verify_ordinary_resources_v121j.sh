#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
export OPENBLAS_NUM_THREADS=1
python scripts/validate_catalogue.py
python scripts/compile_specialized_resources_v121i.py
node scripts/replay_specialized_resources_v121i.mjs
python scripts/validate_specialized_resources_v121i.py "$PDF"
python scripts/compile_ordinary_resources_v121j.py
node scripts/replay_ordinary_resources_v121j.mjs
python scripts/validate_ordinary_resources_v121j.py "$PDF"
git diff --exit-code -- research/reconciliation/v121j_ordinary_candidate.json research/reconciliation/v121j_ordinary_detail.json.gz research/reconciliation/v121j_ordinary_replay.json
