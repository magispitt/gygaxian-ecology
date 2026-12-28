#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
bash scripts/verify_spatial_infrastructure_v120w.sh "$PDF"
python scripts/compile_physical_feasibility_v120x.py
python scripts/validate_spatial_candidate_v120u.py --r16-layout
node scripts/replay_physical_feasibility_v120x.mjs
python scripts/validate_physical_feasibility_v120x.py
