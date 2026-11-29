# Gygaxian Ecology

Source-grounded fantasy ecology, demographic reconstruction, and persistent hexcrawl world generation.

A private, independent research and software project. The primary source is AD&D 2e *Monstrous Manual*, TSR 2140, third printing (1994). AD&D 1e and B/X are comparative sources only. Do not mix this research with other campaigns.

## Start here

Read [AGENTS.md](AGENTS.md), [PROJECT_STATE.json](PROJECT_STATE.json), and [NEXT_RUN.md](NEXT_RUN.md). Follow [methodology](docs/METHODOLOGY.md) and the [source registry](research/source_registry.csv).

V47 active baseline: 684 existing statistical profiles (558 full, 126 compact), 655 systematic prose reviews, 840 demographic observations. Continuous review of existing catalogue extends through printed p. 354; original-image verification is recorded separately. Four missing full profiles (Remorhaz and three scorpions) remain confirmed and queued for completeness reconciliation. V38 remains the migration baseline. The old inherited verification queue is closed, but completeness, biological taxonomy and deduplication remain unfinished.

## Layout

- `data/`: current catalogue, population classifications, demographic evidence, age stages, construct production.
- `research/`: source-linked reviews, source issues, legacy crosswalk and verification evidence.
- `scripts/`: reproducible validation and workbook export.
- `docs/`: methodology and roadmap.

Run `python scripts/validate_catalogue.py` from the repository root. For a working Excel export, install artifact_tool in a supported environment and run `python scripts/export_workbook.py`. Git-tracked CSVs are authoritative; Excel is a generated view.

Original rulebook PDFs, source scans and historical audit ZIPs are retained separately, not committed. Never reconstruct missing evidence from conversational memory. No distinct-species count or population-density estimate is established.
