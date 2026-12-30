#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
python scripts/validate_catalogue.py
node scripts/replay_subterranean_closure_v121c.mjs
python scripts/validate_subterranean_closure_v121c.py "$PDF"
python scripts/compile_capacity_solver_v121d.py
node scripts/replay_capacity_solver_v121d.mjs
python scripts/validate_capacity_solver_v121d.py "$PDF"
git diff --exit-code -- research/reconciliation/v121d_capacity_candidate.json research/reconciliation/v121d_capacity_detail.json.gz research/reconciliation/v121d_capacity_replay.json
