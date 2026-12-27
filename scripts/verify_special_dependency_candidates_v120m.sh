#!/usr/bin/env bash
# Exact targeted R5 gate; no full historical/M3 suite.
set -euo pipefail
PDF=$(realpath "${1:?pass the authorized MM PDF path}")
run(){ echo ">>> $*"; "$@"; }
run node scripts/test_resource_ledger.mjs
run node scripts/test_global_resource_v120b.mjs
run node scripts/test_special_dependencies_v120h.mjs
run node scripts/compile_special_dependencies_v120h.mjs
run python scripts/validate_special_dependencies_v120h.py --source-pdf "$PDF"
run node scripts/test_feasibility_envelope_v120i.mjs
run node scripts/compile_feasibility_envelope_v120i.mjs
run python scripts/validate_feasibility_envelope_v120i.py
run python scripts/compile_marine_candidate_v120j.py
run node scripts/test_marine_cycle_v120j.mjs
run node scripts/compile_marine_candidate_v120j.mjs
run python scripts/validate_marine_candidate_v120j.py --source-pdf "$PDF"
run python scripts/compile_terrestrial_candidate_v120k.py
run node scripts/test_terrestrial_cycle_v120k.mjs
run node scripts/compile_terrestrial_candidate_v120k.mjs
run python scripts/validate_terrestrial_candidate_v120k.py --source-pdf "$PDF"
run python scripts/compile_agriculture_candidate_v120l.py
run node scripts/compile_agriculture_candidate_v120l.mjs
run python scripts/validate_agriculture_candidate_v120l.py --source-pdf "$PDF"
run python scripts/validate_catalogue.py
run node scripts/compile_special_dependency_candidates_v120m.mjs
run python scripts/validate_special_dependency_candidates_v120m.py --source-pdf "$PDF"
