# Reconciliation layer (V55)

This layer is derived research, not a new source edition or species census. The canonical profile and demographic CSVs remain unchanged.

## Files
- source_issue_register_v55.csv: every data row from the fourteen V35–V48 source issue logs, with stable issue IDs, original source path/row and historic resolution. A historic resolution may have been superseded. Do not treat all rows as open problems.
- historical_flag_register_v55.csv: every data row from thirteen selected historical index, relationship, completeness and profile-flag files. The original fields are retained as JSON. This is not an exhaustive inventory of every historical verification/identity file.
- variant_candidates_v55.csv: manually consolidated candidate names and scoped groups; parent IDs denote related/contextual profiles, not necessarily ancestry. Empty parent links are unresolved. A text-corroborated candidate means a name or pertinent relationship was located in extracted primary text, not complete statistical or taxonomic adjudication. Existing-catalogue treatment is a counting policy, not proof of shared biological identity. Do not count candidate rows as species or automatically append them to statistical profiles. Check unresolved groups and other prose reviews for omissions.
- profile_relationships_v55.csv: initial directed edges grounded in existing prose review rows. GROUP:HUMAN is a provisional group identifier, not an extra statistical profile. Template membership and occupational groups must not be counted additively. Reproductive dependencies are not equivalent to same-species claims. Distinguish source statement, hypothesis and modelling interpretation.
- observation_index_v55.csv: OBS IDs assigned in existing demographic CSV order, frozen to V55. The source_data_row is a 1-based data row, excluding header. Preserve existing IDs; when appending, assign new IDs rather than regenerate by sorted order. For corrections retain original locator and versioned change evidence. Index contains all 884 raw rows.
- evidence_duplicates_v55.csv: two clear Crabman duplicate pairs, with later more qualified row preferred; raw observations retained. Not an exhaustive semantic duplicate audit.
- legacy_evidence_links_v55.csv: each of the 27 legacy IDs linked to a related current OBS ID. Equivalent and contained rows do not create independent observations; context rows retain descriptive basis without adding a census. P009 remains a separate primary table claim (printed p264, 20–200 in lair), not equivalent to the p265 circle and king structure. Never silently equate the two or infer exact census.

## Verification
V55 independently recomputed the registered source checksum. Selected extracted text was re-read; no new image verification. Original evidence levels and historical logs retained. Candidate names and provisional parent associations require additional review, especially ambiguous spellings and grouped entries. No statistical values or canonical IDs changed. The normalized view suppresses two marked duplicate observations only; further duplicates may remain. Legacy source records remain intact.

## Next
Adjudicate candidates and resolve source issues against the original source; complete semantic duplicate review and define typed population identities, transition relations and controlled observation units before estimating density.

## V56 extension
variant_candidates_v56.csv retains V55 columns and appends a source-adjudication overlay; original IDs and labels preserved. The checked page field records the actual source locator. Source-supported operational relationship is not a biological species determination. The eight unresolved and three pending candidates remain open; grouped leads may need expansion even after child entries are added. Source issue dispositions are a historical triage, not 144 fresh source checks. duplicate_screen_v56.csv records all collision groups using normalized creature/page/measure or creature/page/value keys; only the two earlier Crabman duplicate pairs are established. More semantic duplicates may remain. No raw observations suppressed beyond V55.
