# M0 — recovered V119p.1 baseline (2026-12-24)

**Status:** reproducible conditional accounting, not a feasible world. This is the
baseline-recovery checkpoint, not a new ecological version or the M1 atlas.
Recovered from main at `9cac7dd12d50213fbd7fe5d2968a4c67f13155e2`.
The legacy canonical catalogue/model baseline field remains V119g; the **active
world-estimate layer** is V119p.1, using V119o scoped requirements and V119p
scenario integration. No canonical data, evidence, fixture or historical
research output has been rewritten during M0.

## Run from a clone

Requires Python 3.11+ (standard library) and modern Node.js (tested Python
3.12.16, Node 24.24.0). No package installation, original source file,
spreadsheet software or network is needed for regression.

```sh
python scripts/verify_baseline_v119p.py
```

The default runs the Python catalogue validator and every Node test/compiler
entrypoint in `scripts/` (excluding the reusable interval helper and the two
frozen core modules, which are exercised by callers). It runs existing
embedded assertions and checks V119a–g output against the complete matching
committed artifact partitions. The V119k, V119m, V119p and V119p.1 scripts
compare their own compiled results to the committed data exactly. A test
failure, missing input or mismatch returns nonzero; exit zero is regression
success only, not ecological feasibility. For a faster targeted run:

```sh
python scripts/verify_baseline_v119p.py --active-only
```

For optional source identity verification, append `--source-pdf /path/to/MM2E.pdf`.
The externally supplied primary PDF matched the source registry SHA-256
`3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977`
in M0. This does **not** establish fresh visual or transcription verification.
The workbook exporter remains optional and depends on `artifact_tool`;
that package was absent in the recovered runtime. No workbook export was tested.

M0 executed **87/87 entrypoints successfully** (86 Node, one Python), including
the embedded V99 import of V98, and **14/14** for the active-only subset. Seven
V119a–g artifact groups exactly reproduced, as did the V119k and V119m checked
outputs. Integrated V119p (24 arithmetic assertions) and regional V119p.1
(21 arithmetic assertions) both returned exact committed-output parity.
The Python catalogue structural and V119o scoped validators both passed.

## Active layers and how to reuse them

| Layer | Role / limitation |
|---|---|
| Canonical CSVs and population classifications | Stable 693 profile IDs (567 full + 126 compact); 884 original observations; no distinct-species census. V96 correction is authoritative for S0371. |
| V90–V118 | Historical claim, census, geometry, stock and identity/phase work; partial witnesses, not global census or universal capacity certificates. |
| V119a–e | Original area/roster, food, wemic prey and atlas compilers; historical pre-Option-A output, not a current feasible bound. |
| V119f | Historical Option A encounter expansion and conditional credits. Reproduce its 11,133 group, 868,202 raw-slot screen; not census. Apply newer scoped interpretations before new use. |
| V119g | Canonical ecological audit baseline and arithmetic starting point, not the current world estimate. |
| V119h–n | Sequential conditional adjustments: fixed-region area (carried, not recalculated), rat/sprite, forest and mold, seasonal and species-level food, marine scenarios. V119k and V119m are executable; some other audit layers are committed input artifacts without standalone generating scripts. Exact downstream reproduction does not independently recreate all earlier source calculations. |
| V119o | Active `data/scoped_requirements_v119o.json`; correct encounter scopes and regional resource accounting. Its validator checks arithmetic/scope; not an image audit. |
| V119p | Integrated scenario compiler. Replaces old resource charges once; do not add mutually exclusive cases or reapply earlier corrections. |
| V119p.1 | Regional accounting bridge; 65 historical anchors, not verified present-day sites. Includes unassigned marine reserve, not placed habitat. |

V119f is superseded in **scope interpretation**, not deleted. V78 and V90
are frozen derivatives predating the V96 correction; V78 regression now
applies that documented correction to an in-memory expected view only.
Historical `validation` flags in old JSON artifacts describe the originating
runs (often connector-only), not M0; preserving them enables exact comparison.
Live verification is recorded in PROJECT_STATE.json under `m0_verification`.

## Reproduced reference and sensitivity

| V119p scenario | Surface (sq mi) | Status |
|---|---:|---|
| Reproduced V119o | 2,050,879.248 | Comparator |
| Explicit elf ranks (active reference) | 2,052,523.656 | Conditional |
| Balanced camps / whole packs / seasonal owlbear | 2,054,287.723 | Conditional alternative |
| Additive ranks / all-male maximum camps | 2,055,383.082 | Conditional alternative |
| Geometric mold / balanced camps | 1,929,168.577 | Conditional alternative |
| Seal split / balanced camps | 3,935,829.813 | Conditional stress |
| Giant 150 ft / balanced camps | 4,113,379.180 | Conditional stress |
| Combined shock | 6,828,404.686 | Spatial forest failure |

Active reference: land 1,966,994.471486, marine 84,954.028362,
freshwater 575.156614 sq mi. Equivalent spherical radius 404.146809 mi.
Regional sum 2,052,523.6564623385 vs integrated 2,052,523.656462338
sq mi (roundoff only). Marine unassigned capacity 1,391.020869 sq mi.
Not actual planetary cartography, a lower/upper bound, or a census.

## Discrepancies found and repaired

| Entry point | Failure at recovered SHA | M0 repair |
|---|---|---|
| V78 encounter fields | Exact fixture parity failed for S0371 size and verification status (V96 source-corrected value); then Poisson interval parity failed. | Preserve frozen V78 fixture; verify the before-values in V96 overlay, apply only its after-values to expected in memory; ensure same size classification. Compare only synthetic interval endpoints with strict relative tolerance. |
| V80 resource inventory | Doubled `research/reconciliation/` prefix caused ENOENT; once corrected, sensitivity interval parity failed. | Fix path prefix; same interval endpoint parity helper. Diet, overlay and context comparisons remain exact. |
| V84 coupled foodweb | Missing `ev` fixture helper caused ReferenceError after fixture parity. | Construct synthetic events in the format already present in the committed fixture. All 21 embedded cases now run. No engine/model edits. |
| V89 regional screen | Seven Poisson interval endpoints differed by floating-point roundoff (largest absolute difference about 4.1e-15); occupancy/cancellation were exact and 17 behavioral assertions passed when reached. | Tolerate only designated positive interval endpoints (relative 1e-12); every other field exact. |

Only the named synthetic interval endpoints admit numeric tolerance.
Zero, unbounded null, metadata, arrays and other regression outputs are
exact; eight helper acceptance/rejection cases exercise these rules.
No target values or original fixture data were changed.

## Unresolved validation and feasibility limits

- Source fidelity: source identity verified, no new image inspection. Existing
  historical evidence uncertainties and held profiles remain.
- Full independently regenerated derivation of V119i, V119j, V119l,
  V119n and V119o area inputs not available as standalone compilers
  (V119o's scoped validator is executable); downstream V119p/p.1 replay is exact.
- All ten V119m spatial food cases reproduce their **failed** group-quarter
  feasibility outcome, including a forest reservation of 3,615,306.172 sq mi.
  The V119p reference forest parcel itself has no exact spatial feasibility test.
- Marine prey lifecycle, extreme marine scenarios, whale attendant scope,
  mold tribe/leader costs, elven companions and camp/rank memberships unresolved.
- No physical placements verified, global census unknown, placement/access,
  local food and water, depth, underground and planar capacity not certified.
  Unassigned marine reserve and legacy core cannot be silently allocated.
- No new agricultural productivity, transport or fixed-region demographic
  calculations, no new overlap credit, no optimization or persistence claim.

Next: M1 / Prompt 2, the provisional integrated regional atlas (V119q).
Do not advance to it within M0.
