#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
export OPENBLAS_NUM_THREADS=1
python scripts/compile_specialized_closure_v121m.py "$PDF"
python scripts/validate_specialized_closure_v121m.py "$PDF"
node scripts/replay_specialized_closure_v121m.mjs
node scripts/test_resource_ledger.mjs
node scripts/test_special_dependencies_v120h.mjs
python scripts/validate_catalogue.py
git diff --exit-code -- research/reconciliation/v121m_specialized_candidate.json research/reconciliation/v121m_specialized_detail.json.gz research/reconciliation/v121m_specialized_replay.json
