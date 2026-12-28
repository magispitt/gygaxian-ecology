#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
# R13 exact reproduction and prior targeted Python/Node accounting.
bash scripts/verify_spatial_candidate_v120u.sh "$PDF"
python scripts/compile_geographic_freight_v120v.py
python scripts/validate_spatial_candidate_v120u.py --r14-layout
python scripts/validate_geographic_freight_v120v.py
