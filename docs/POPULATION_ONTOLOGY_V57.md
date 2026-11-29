# Population ontology groundwork (V57)

This is a derived, non-executable relationship register, not a biological species list. All 83 V55 relationships and all 131 V56 candidate rows are represented once; no canonical statistical profile or demographic observation is modified. The source PDF was not accessible for a new verification in this run. Existing evidence labels and source locators are retained verbatim. The semantic labels are modelling design decisions, not new source claims.

## Layers
- **Statistical profile:** stable catalogue record ID, never a population counter by default.
- **Candidate:** stable VAR ID; evidence about a form or relationship, not a new individual or independently breeding population.
- **Population identity:** future explicit, mutually exclusive stocks of individuals, by region, lifecycle state and time. Not yet instantiated. Shared-population or identity-state evidence does not itself authorize a merge.
- **Encounter category/reference:** non-additive descriptor, template, aggregate, occupation or related statistical reference. Do not sum these as census stocks.
- **Evidence link:** original REL/VAR ID, source ledger path, printed pages, recorded verification status and counting note. Multiple targets mean related references only; no automatic direction or parentage. GROUP:HUMAN is a symbolic group, not a stock. An absent endpoint remains unbound.

## Semantic categories
- reference_only: 50 evidence rows
- nonadditive_category: 32 evidence rows
- identity_state: 22 evidence rows
- identity_unresolved: 66 evidence rows
- reproductive_relation: 12 evidence rows
- shared_population: 7 evidence rows
- production_dependency: 1 evidence rows
- association: 2 evidence rows
- unresolved: 15 evidence rows
- individual_reference: 7 evidence rows

All relationships are explicitly blocked from execution until a separate typed rule establishes direction, disjoint stock endpoints, applicable conditions, evidence, and units. Rumours and unresolved/pending candidates remain unresolved. Reproductive relationships describe possible dependency or offspring identity, not rates. Association and production dependency do not establish reproductive identity. A terminal stage may combine transfer, reproduction and death as separate events; do not infer any rate from this registry.

## Count ledger prototype
For a specified disjoint stock partition, a transfer subtracts and adds the same count (e.g. maturation or conversion if the source supports identity conservation). Birth/manufacture/immigration add; death/emigration subtract. Explicit evidence references are mandatory in event records, but the prototype does not yet validate the evidence's authority or authorize real catalogue-linked events. Counts are nonnegative safe integers. No negative stock, unknown endpoint, self-transfer, missing evidence identifier, or implicit transfer through a birth is accepted. The prototype is intentionally unconnected to actual creature rates and cannot infer population sizes. Spiritual transfer, hosts, summoned manifestations and multi-entity events require further identity/occupancy accounting before simulation.

## Validation
`node scripts/validate_ontology.mjs` regenerates the relationship registry from the V55/V56 ledgers, checks IDs, source provenance, references and exact registry parity, and runs 13 synthetic conservation/rejection assertions. Node is only needed for this standalone prototype. Existing Python catalogue validation is unchanged. At development time the same parser, builder and test functions ran in a JavaScript isolate against the repository's exact input CSVs; the standalone Node wrapper and Python catalogue validator have not been executed in this run.
