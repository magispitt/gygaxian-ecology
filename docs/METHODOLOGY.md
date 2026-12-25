# Methodology and source hierarchy

The 1994 third printing of the AD&D 2e Monstrous Manual is primary. Use the source registry and printed page references; the 1e Monster Manual and B/X rules are separate comparisons. Do not import setting-specific exceptions into a generic model without explicitly tagging them.

## Evidence
Preserve raw printed table fields and status independently of normalized interpretations. Image checks, text-only corroboration, prose statements, in-world hypotheses, and modelling assumptions are different evidence levels. Source contradictions are open issues, not opportunities to silently repair the source.

The full and compact profile tables are separate schemas joined through unique record IDs in population_units. The latter is the active classification view; taxonomy columns in the full-profile table are inherited and may be stale. Prose review is cumulative and only marks the records actually reviewed. Demographic register rows are observations, not necessarily distinct facts or complete measurements. Legacy evidence remains distinct pending deduplication. Do not treat statistical profile counts as species counts. The current denominator is maintained in PROJECT_STATE.json.

## Encounter and population
The published common/uncommon/rare/very rare 65/20/11/4 percentages concern encounters. Any conversion to density requires calibrated habitat suitability, detection, spatial scale, group size and encounter effort. Never assume direct proportionality. Distinguish encounters, families, colonies, territories and settlements; specify denominators for age/sex ratios. A range is not necessarily uniform, and a territory is not necessarily exclusive. Record dependencies and resource constraints separately. Use reproduction, transformation, summoning, manufacture or migration models as appropriate; distinguish hatchlings from surviving recruits.

## Migration
The canonical baseline uses V32 full profiles, V5 compact profiles, V38 population units, V38 prose review and demographic register, V37 construct production, and V32 dragon age stages. These reproduce the V38 workbook's active datasets. Current CSV contents are unchanged except UTF-8 BOM removal and LF line endings. Historical source images and workbooks remain in the owner's local audit archives. Some historical audit logs remain to be migrated. The closure of the V14 inherited queue at V28 is a historical claim, not independently re-audited by this migration.

## Roadmap (V90 user-confirmed refocus)
See docs/MINIMUM_WORLD_OBJECTIVE.md. Census and identity scope first, then native planes/habitats, spatial and resource constraints, minimum area bounds, optimization and geography, then persistence testing. Previous V64–V89 tools remain available.

## Current execution baseline (M0, 2026-12-24)

The V119f permanent Option A amendment supersedes maximum-only encounter
fallbacks in earlier versioned studies. Use V119o scoped interpretations
and the V119p/V119p.1 scenario and regional bridges, retaining V119g as
the historical canonical base. See [baseline report](BASELINE_V119P1.md).
Run `python scripts/verify_baseline_v119p.py` for reproducibility; no
structural or arithmetic test constitutes source accuracy, placement,
ecological feasibility or a global census.
