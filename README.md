# Gygaxian Ecology

Source-grounded fantasy ecology, demographic reconstruction, and persistent hexcrawl world generation.

A private, independent research and software project. The primary source is AD&D 2e *Monstrous Manual*, TSR 2140, third printing (1994). AD&D 1e and B/X are comparative sources only. Do not mix this research with other campaigns.

## Start here

Read [AGENTS.md](AGENTS.md), [PROJECT_STATE.json](PROJECT_STATE.json), and [NEXT_RUN.md](NEXT_RUN.md). Follow the [minimum-world objective](docs/MINIMUM_WORLD_OBJECTIVE.md), [methodology](docs/METHODOLOGY.md), and [source registry](research/source_registry.csv).

**Active atlas: V119q**, built in M1 Prompt 2 from the recovered V119p.1 reference. The V119g canonical baseline remains the historical base of a sequential conditional accounting bridge. The active reference is 2,052,523.656462338 sq mi, not a proven feasible world or minimum. The V119o scoped requirements and permanent Option A (disjoint group for each attainable encounter size plus maximum applicable settlement/demographic obligations) govern new work.

693 catalogue profiles (567 full, 126 compact), 693 prose-reviewed, 884 original demographic observations; main-table profile/page audit complete, not independent confirmation of all source values or biological identities. No global census or physical placement certificate. See [V119q regional atlas](docs/REGIONAL_ATLAS_V119Q.md) for the numerical and visual atlas and [M0 baseline report](docs/BASELINE_V119P1.md) for historical validation.

## Validate

From the repo root (Python 3.11+ and modern Node, no external packages):

```sh
python scripts/verify_baseline_v119p.py
```

Run `node scripts/compile_regional_atlas_v119q.mjs` for exact current atlas JSON/SVG parity. Use `--active-only` for the targeted historical V119p regression set; optionally add `--source-pdf PATH` to check the authorized external PDF checksum. This runs the existing Python and Node validators and compares versioned outputs; regression success does not establish ecological feasibility. The V119m spatial food feasibility cases remain failed.

For the standalone catalogue structural check, run `python scripts/validate_catalogue.py`. For an optional working Excel export, install artifact_tool in a supported environment and run `python scripts/export_workbook.py`. Git-tracked data are authoritative; Excel is a generated view and not required by the baseline gate.

## Layout

- `data/`: current catalogue, population classifications, demographic evidence, age stages, construct production, active scoped requirements.
- `research/`: source-linked reviews, historical evidence, versioned research and conditional model outputs.
- `scripts/`: compilers, validators, regression runner and optional workbook export.
- `docs/`: methodology, baseline and versioned research documentation.

Original rulebook PDFs, source scans and historical audit ZIPs are retained separately, not committed. Never reconstruct missing evidence from conversational memory.
