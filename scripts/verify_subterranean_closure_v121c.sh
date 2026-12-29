#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
bash scripts/verify_prey_closure_v121b.sh "$PDF"
node scripts/test_owner_economy_v120e.mjs
python scripts/validate_catalogue.py
python scripts/compile_subterranean_closure_v121c.py
node scripts/replay_subterranean_closure_v121c.mjs
python scripts/validate_subterranean_closure_v121c.py "$PDF"
git diff --exit-code -- research/reconciliation/v121c_subterranean_candidate.json research/reconciliation/v121c_subterranean_detail.json.gz research/reconciliation/v121c_subterranean_replay.json
