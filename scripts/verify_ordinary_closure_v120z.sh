#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
printf '%s  %s\n' 3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977 "$PDF" | sha256sum --check
# Relevant parent geometry, resource closure and seasonal replays, not M3-wide historical rerun.
python scripts/validate_resource_closure_v120t.py "$PDF"
node scripts/test_resource_closure_v120t.mjs
python scripts/validate_spatial_candidate_v120u.py --r17-layout
python scripts/validate_physical_feasibility_v120x.py --r17-layout
node scripts/replay_physical_feasibility_v120x.mjs --r17-layout
python scripts/compile_ordinary_closure_v120z.py
node scripts/replay_physical_feasibility_v120x.mjs --r18-ordinary
node scripts/replay_ordinary_fish_v120z.mjs
python scripts/validate_ordinary_closure_v120z.py
git diff --exit-code -- research/reconciliation/v120z_ordinary_candidate.json research/reconciliation/v120z_ordinary_detail.json.gz research/reconciliation/v120z_ordinary_replay.json research/reconciliation/v120z_fish_replay.json
