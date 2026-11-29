# Next run

## Primary task: V39
Continue systematic ecological prose review beginning at **printed p. 204 (Insect)** in MM2E_1994, corresponding to PDF page 207. Aim for a coherent block (roughly 20 printed pages), extending to finish the last entry when appropriate.

- Check that the source PDF is available and matches the registered edition. Inspect the appropriate original pages, not just past summaries.
- Match full and compact profiles to stable record IDs in data/full_profiles.csv and data/compact_profiles.csv. Record every actually reviewed profile in research/prose_review.csv and update its row in data/population_units.csv.
- Append source-grounded demographic, habitat, territorial, reproductive and community evidence to data/demographic_evidence.csv. Record source facts vs inferred rules and text vs image verification. Avoid double-counting previously captured observations.
- Reconcile missing/prose-only forms and source contradictions; preserve uncertainty in research/profile_flags/ and research/source_issues/. Do not automatically count variants as species.
- Recalculate actual counts, run validation, update state and next run, commit and verify.

## If source PDF unavailable
Do not advance the sequential coverage checkpoint. Reconcile legacy evidence and historical flags/verification logs from the owner's archived audit packages, document duplicates and unresolved source issues, or improve validation/export tooling. Do not assume access to a private source from an automation environment.

## After sequential review
Finish catalogue completeness and population-unit reconciliation, deduplicate evidence including the 27 legacy observations, normalize habitats, define encounter-to-density calibration and then develop carrying capacity, food webs, spatial generation and dynamic simulation.
