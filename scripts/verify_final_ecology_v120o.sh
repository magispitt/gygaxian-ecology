#!/usr/bin/env bash
# Full historical/M3 gate plus exact R1–R6 analytical/independent Python
# checks (the historical runner auto-discovers all Node entrypoints).
# Accounting success is not an ecological or physical accommodation pass.
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
export OPENBLAS_NUM_THREADS=1
python scripts/verify_baseline_v119p.py --m3 --source-pdf "$PDF"
bash scripts/verify_integrated_candidate_v120n.sh "$PDF"
python scripts/validate_final_ecology_v120o.py
