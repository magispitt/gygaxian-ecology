# Gygaxian Ecology

Source-grounded fantasy ecology, demographic reconstruction, and persistent hexcrawl world generation.

A private, independent research and software project. The primary source is AD&D 2e *Monstrous Manual*, TSR 2140, third printing (1994). AD&D 1e and B/X are comparative sources only. Do not mix this research with other campaigns.

## Start here

Read [AGENTS.md](AGENTS.md), [PROJECT_STATE.json](PROJECT_STATE.json), and [NEXT_RUN.md](NEXT_RUN.md). Follow the [minimum-world objective](docs/MINIMUM_WORLD_OBJECTIVE.md), [methodology](docs/METHODOLOGY.md), and [source registry](research/source_registry.csv).

**Active ecological screen: V119x** — [M3 Prompt 9 gibberling report](docs/GIBBERLING_ECOLOGY_V119X.md) and [shared M3 resource ledger schema](docs/RESOURCE_LEDGER_SCHEMA.md). Exact V119w census and forest reservation tested conditionally; all seven new and ten historical screens failed. No new census/area/resource credit or verified placement.

**Active provisional mandatory census: V119w** — [M2 Prompt 8 report](docs/MANDATORY_CENSUS_V119W.md). Explicit globally disjoint allocations, source indexes, separate typed stocks, thirteen alternative scenarios and deferred support ledger. Unknown exact global total, unresolved obligations and no demonstrated ecological feasibility.

**Active biological identity ledger: V119v** — [M2 Prompt 7 report](docs/POPULATION_IDENTITIES_V119V.md). All original obligations and stable IDs retained; 50 local phase, relationship/settlement and construct identity cases, explicit dependency links and unresolved-case register. Not a global census or credit.

**Active settlement membership: V119u** — [M2 Prompt 6 report](docs/SETTLEMENT_CENSUS_V119U.md). All 44 numerical own-settlement references have case-local certificates; 63 new conditional membership cases (including 35 inherited-case overlays), four unquantified settlement contexts. Alternative cases are not additive; no global census, credit or recalculated area.

**Active encounter register: V119t** — [M2 Prompt 5 report](docs/ENCOUNTER_REGISTER_V119T.md). All 693 profiles and 271 V113 claims indexed; source review resolves typed obligations where possible and retains incomplete/conditional readings. No census or recalculated area.

**Active geography: V119s**, extending the V119r horizontal graph, V119q regional accounting atlas and V119p.1 reference with separate surface, subsurface, aquatic, aerial and planar capacity ledgers. Known habitat-type representation is conditional; actual depths, volumes, physical placement and access remain unverified. The V119g canonical baseline remains the historical base of a sequential conditional accounting bridge. The active reference is 2,052,523.656462338 sq mi, not a proven feasible world or minimum. The V119o scoped requirements and permanent Option A (disjoint group for each attainable encounter size plus maximum applicable settlement/demographic obligations) govern new work.

693 catalogue profiles (567 full, 126 compact), 693 prose-reviewed, 884 original demographic observations; main-table profile/page audit complete, not independent confirmation of all source values or biological identities. Provisional V119w global allocation, but no complete finite census or physical placement certificate. See [V119s capacity ledgers](docs/CAPACITY_LEDGERS_V119S.md) for the 3D/planar checkpoint, [V119r geographic constraints](docs/GEOGRAPHIC_CONSTRAINTS_V119R.md) for the provisional graph and its unresolved compatibility screen, [V119q regional atlas](docs/REGIONAL_ATLAS_V119Q.md) for the numerical and visual atlas and [M0 baseline report](docs/BASELINE_V119P1.md) for historical validation.

## Validate

From the repo root (Python 3.11+ and modern Node, no external packages):

```sh
python scripts/verify_baseline_v119p.py
```

Run `node scripts/test_resource_ledger.mjs`, `node scripts/test_gibberling_prey_v119x.mjs`, `node scripts/compile_gibberling_ecology_v119x.mjs` and `python scripts/validate_gibberling_v119x.py` for Prompt 9 targeted validation; full M3 gate at the end of M3. Run `node scripts/compile_mandatory_census_v119w.mjs` for the census and scenario parity, `node scripts/compile_population_identity_v119v.mjs` for the identity ledger and dependency graph, `node scripts/compile_settlement_census_v119u.mjs` for the settlement manifest and cases, `node scripts/compile_encounter_register_v119t.mjs` for the current encounter register and `node scripts/compile_capacity_ledgers_v119s.mjs` for exact ledger/manifest parity, `node scripts/compile_geographic_constraints_v119r.mjs` for exact current graph JSON/SVG parity and `node scripts/compile_regional_atlas_v119q.mjs` for the inherited area ledger. Use `--active-only` for the targeted current dependency regression set; optionally add `--source-pdf PATH` to check the authorized external PDF checksum. This runs the existing Python and Node validators and compares versioned outputs; regression success does not establish ecological feasibility. The V119m spatial food feasibility cases remain failed.

For the standalone catalogue structural check, run `python scripts/validate_catalogue.py`. For an optional working Excel export, install artifact_tool in a supported environment and run `python scripts/export_workbook.py`. Git-tracked data are authoritative; Excel is a generated view and not required by the baseline gate.

## Layout

- `data/`: current catalogue, population classifications, demographic evidence, age stages, construct production, active scoped requirements.
- `research/`: source-linked reviews, historical evidence, versioned research and conditional model outputs.
- `scripts/`: compilers, validators, regression runner and optional workbook export.
- `docs/`: methodology, baseline and versioned research documentation.

Original rulebook PDFs, source scans and historical audit ZIPs are retained separately, not committed. Never reconstruct missing evidence from conversational memory.
