#!/usr/bin/env bash
# R8 convention-only gate; no broad or large ecological reruns.
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
python scripts/validate_catalogue.py
node scripts/test_resource_ledger.mjs
node scripts/test_integrated_candidate_v120n.mjs
node scripts/compile_final_ecology_v120o.mjs
python scripts/validate_final_ecology_v120o.py
python scripts/validate_demographic_conventions_v120p.py --source-pdf "$PDF"
