#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
# Scoped R10 predecessor gate, direct R4 historical replay, R11 exact replay.
bash scripts/verify_residual_gate_v120r.sh "$PDF"
node scripts/compile_agriculture_candidate_v120l.mjs
python scripts/compile_constructive_feasibility_v120s.py
node scripts/compile_constructive_ledger_v120s.mjs
python scripts/validate_constructive_feasibility_v120s.py
node scripts/test_constructive_feasibility_v120s.mjs
