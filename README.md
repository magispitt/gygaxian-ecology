# Gygaxian Ecology

Source-grounded fantasy ecology, demographic reconstruction, and persistent hexcrawl world generation.

A private, independent research and software project. The primary source is AD&D 2e *Monstrous Manual*, TSR 2140, third printing (1994). AD&D 1e and B/X are comparative sources only. Do not mix this research with other campaigns.

## Start here

Read [AGENTS.md](AGENTS.md), [PROJECT_STATE.json](PROJECT_STATE.json), and [NEXT_RUN.md](NEXT_RUN.md). Follow [methodology](docs/METHODOLOGY.md) and the [source registry](research/source_registry.csv).

V55 active baseline: 693 catalogue records, all prose-reviewed; 884 raw demographic observations. Main-table completeness audit complete. Initial reconciliation: 319 historical flag/issue rows indexed, 108 candidate entries/groups, 83 relationship edges, 27 legacy links and two internal duplicate pairs marked. Canonical tables unchanged; further candidate adjudication, semantic deduplication and formal ontology remain open.

## Layout

- `data/`: current catalogue, population classifications, demographic evidence, age stages, construct production.
- `research/`: source-linked reviews, source issues, legacy crosswalk and verification evidence.
- `scripts/`: reproducible validation and workbook export.
- `docs/`: methodology and roadmap.

Run `python scripts/validate_catalogue.py` from the repository root. For a working Excel export, install artifact_tool in a supported environment and run `python scripts/export_workbook.py`. Git-tracked CSVs are authoritative; Excel is a generated view.

Original rulebook PDFs, source scans and historical audit ZIPs are retained separately, not committed. Never reconstruct missing evidence from conversational memory. No distinct-species count or population-density estimate is established.
