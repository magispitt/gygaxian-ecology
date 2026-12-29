#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
# Actual targeted predecessor gate, catalogue, scoped reproduction and independent validators.
bash scripts/verify_creature_closure_v121a.sh "$PDF"
python scripts/validate_catalogue.py
python scripts/compile_prey_closure_v121b.py
node scripts/replay_prey_closure_v121b.mjs
python scripts/validate_prey_closure_v121b.py "$PDF"
git diff --exit-code -- research/reconciliation/v121b_prey_candidate.json research/reconciliation/v121b_prey_detail.json.gz research/reconciliation/v121b_prey_replay.json
