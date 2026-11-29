# V59 active ontology and initial issue audit

The active registry has 220 evidence records (83 V55 edges, 137 candidates). All remain non-executable. V57 remains frozen. Enumerated groups are non-additive even if their old relation name was unresolved; three new werewolf candidates retain explicit parent links. Overlay provenance and prior status are preserved. The 693 statistical profiles and 884 raw demographic observations are unchanged.

Three issues directly rechecked from checksum-matched source images (printed 131, 146, 158): malformed lacedon encounter expression; missing storm giant probability mass; gnoll juvenile denominator and leadership ambiguity. See source_issue_checks_v59.json. No invented fixes. Other issues remain as previously recorded.

Semantic duplicate screen: 23 candidate pairs from all 884 observation-index rows, excluding the two known duplicate pairs. Same token-sorted creature name, at least one printed-page token within one page, and matching coarse measure family or ordered numeric tokens. Page tokens are endpoints, not expanded ranges; numeric tokens ignore units and qualifiers, so this is deliberately a screening heuristic, not deduplication. No automatic suppression. Broader alias crosswalk remains pending.

Validation: projection and screen executed directly on pinned repository inputs in JS isolate, seven malformed-overlay tests passed, checked state counts and issue/observation IDs. Standalone Node wrapper and Python catalogue validator not executed here; source checks are independent of structural tests. No PDF committed.
