# Gygaxian Ecology

Source-grounded fantasy ecology, demographic reconstruction, and persistent hexcrawl world generation.

A private, independent research and software project. The primary source is AD&D 2e *Monstrous Manual*, TSR 2140, third printing (1994). AD&D 1e and B/X are comparative sources only. Do not mix this research with other campaigns.

## Start here

Read [AGENTS.md](AGENTS.md), [PROJECT_STATE.json](PROJECT_STATE.json), and [NEXT_RUN.md](NEXT_RUN.md). Follow [methodology](docs/METHODOLOGY.md) and the [source registry](research/source_registry.csv).

V49 active baseline: 693 existing statistical profiles (567 full, 126 compact), all 693 systematically prose reviewed, 884 demographic observations. Nine confirmed missing full profiles added with image-verified ecology fields; 12 existing evidence links documented. Sequential prose review covers printed pp. 5–374. Systematic table completeness audit remains pending; biological taxonomy and deduplication are unfinished. V38 remains the migration baseline.

## Layout

- `data/`: current catalogue, population classifications, demographic evidence, age stages, construct production.
- `research/`: source-linked reviews, source issues, legacy crosswalk and verification evidence.
- `scripts/`: reproducible validation and workbook export.
- `docs/`: methodology and roadmap.

Run `python scripts/validate_catalogue.py` from the repository root. For a working Excel export, install artifact_tool in a supported environment and run `python scripts/export_workbook.py`. Git-tracked CSVs are authoritative; Excel is a generated view.

Original rulebook PDFs, source scans and historical audit ZIPs are retained separately, not committed. Never reconstruct missing evidence from conversational memory. No distinct-species count or population-density estimate is established.
