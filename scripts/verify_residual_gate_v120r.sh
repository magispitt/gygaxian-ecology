#!/usr/bin/env bash
set -euo pipefail
PDF=$(realpath "${1:?pass authorized MM PDF}")
bash scripts/verify_missing_supplies_v120q.sh "$PDF"
python scripts/compile_residual_gate_v120r.py
python scripts/validate_residual_gate_v120r.py
node scripts/test_residual_gate_v120r.mjs
