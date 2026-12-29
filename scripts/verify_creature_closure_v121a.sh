#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
printf '%s  %s\n' 3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977 "$PDF" | sha256sum --check
# Targeted predecessor replays and shared conservation regression; no full historical M3 gate.
python scripts/validate_ordinary_closure_v120z.py
node scripts/replay_ordinary_fish_v120z.mjs
node scripts/replay_physical_feasibility_v120x.mjs --r18-ordinary
python scripts/validate_spatial_candidate_v120u.py --r17-layout
node scripts/test_resource_closure_v120t.mjs
python scripts/compile_creature_closure_v121a.py
node scripts/replay_creature_closure_v121a.mjs
python scripts/validate_creature_closure_v121a.py "$PDF"
git diff --exit-code -- research/reconciliation/v121a_creature_candidate.json research/reconciliation/v121a_creature_detail.json.gz research/reconciliation/v121a_creature_replay.json
