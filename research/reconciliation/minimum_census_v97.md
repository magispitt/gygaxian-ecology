# V97 effective minimum-world constraint compilation

{
  "effective_claims": 270,
  "applied_patches": 37,
  "scope_relationships": 36,
  "alternative_groups": 8,
  "profile_constraints": 693,
  "evidence_constraints": 884,
  "variant_obligations": 137,
  "typed_relationship_obligations": 220,
  "spatial_evidence_groups": 248,
  "spatial_pairs": 12,
  "claim_types": {
    "local_group_or_presence": 58,
    "settlement_or_resident_stock": 47,
    "demographic_or_subgroup": 27,
    "life_stage_stock": 24,
    "associated_stock": 59,
    "social_or_site_unit": 10,
    "unique_entity": 1,
    "temporary_or_encounter_stock": 14,
    "role_or_caste_membership": 20,
    "composite_entity": 1,
    "capacity_structure_or_ratio": 9
  },
  "placement_status": {
    "table_habitat_candidate_native_unresolved": 423,
    "habitat_or_plane_unresolved": 220,
    "provisional_explicit_context": 50
  },
  "unresolved_numeric_claims": 14,
  "area_reference_scenarios": 3,
  "assertions_passed": 24,
  "global_census": null,
  "prime_area": null,
  "scope": "Deterministic compilation of historical data, with explicit provisional scope links and reference geometry. No new source checks, no full placement or census allocation."
}

All V90–V96 claim additions and patches are compiled in version order with immutable before/after histories. Link-only patches append evidence without replacing original scope notes. V96 canonical S0371 correction is applied to frozen derivative profile view. Distinct role, stage, group, capacity, structural and associated-stock constraints do not become additive census. Explicit relations and alternatives are provisional constraints, not proof of physical identity or disjoint sites. Habitat clauses and plane rows joined for all profiles; eligibility remains unauthorized. All historical spatial representations retained by evidence ID (not summed as independent areas). V97's three area scenarios assume the approximate 10,000 mi² aarakocra hunting reference and two 400 mi² territory references; total overlap and disjointness are arithmetic scenarios only, not verified lower/upper bounds for a viable world. Equivalent sphere radii are geometric translations, not realistic planet radii. No new primary-source verification or source PDF committed. Compiler executed in connector JS; standalone Node and Python not run. No global population or minimum area inferred.

Follow-up: lossless component files added for connector access. Reconstructed component object equals deterministic compiled output. Combined blob confirmed in Git tree; connector cannot read whole file directly. Standalone comparison script provided.
