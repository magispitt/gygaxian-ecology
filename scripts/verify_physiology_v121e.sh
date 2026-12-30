#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
python scripts/validate_catalogue.py
python scripts/compile_capacity_solver_v121d.py
node scripts/replay_capacity_solver_v121d.mjs
python scripts/validate_capacity_solver_v121d.py "$PDF"
python scripts/compile_physiology_v121e.py
node scripts/replay_physiology_v121e.mjs
python scripts/validate_physiology_v121e.py "$PDF"
git diff --exit-code -- research/reconciliation/v121e_physiology_candidate.json research/reconciliation/v121e_physiology_detail.json.gz research/reconciliation/v121e_physiology_replay.json
