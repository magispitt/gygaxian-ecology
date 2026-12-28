#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
# Preserve and reproduce R14/R13 and earlier targeted Python/Node resource
# accounting, provenance, exact inputs, and their negative fixtures.
bash scripts/verify_geographic_freight_v120v.sh "$PDF"
python scripts/compile_spatial_infrastructure_v120w.py
python scripts/validate_spatial_candidate_v120u.py --r15-layout
python scripts/validate_geographic_freight_v120v.py --r15-layout
python scripts/validate_spatial_infrastructure_v120w.py
