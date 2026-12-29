#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
printf '%s  %s\n' 3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977 "$PDF" | sha256sum --check
# Direct parent and relevant active closure/provenance regressions, not full M3.
python scripts/validate_resource_closure_v120t.py "$PDF"
node scripts/test_resource_closure_v120t.mjs
python scripts/compile_physical_feasibility_v120x.py
node scripts/replay_physical_feasibility_v120x.mjs
python scripts/validate_spatial_candidate_v120u.py --r16-layout
python scripts/validate_physical_feasibility_v120x.py
python scripts/compile_physical_feasibility_v120x.py --r17-layout
node scripts/replay_physical_feasibility_v120x.mjs --r17-layout
python scripts/validate_spatial_candidate_v120u.py --r17-layout
python scripts/validate_physical_feasibility_v120x.py --r17-layout
