# Operating instructions

This repository is the working source of truth for Gygaxian Ecology. Read PROJECT_STATE.json, NEXT_RUN.md, docs/METHODOLOGY.md and the relevant files before acting. Inspect recent commits before editing. The project owner is the final authority.

## Confirmed minimum-world objective
Follow docs/MINIMUM_WORLD_OBJECTIVE.md. Minimize the physical Prime Material world containing all applicable catalogue presence/population obligations, with separately accounted necessary extraplanar environments and connections. Prioritize census, habitat and spatial constraints before expanding generic simulation. No global totals from summing profiles.

## Research rules
- Primary source: AD&D 2e Monstrous Manual, TSR 2140, third printing, 1994. Verify edition and checksum where possible. Printed page p = PDF page p+3 (1-indexed). Other editions are separate comparative evidence.
- Use original page images for statistical transcription; extracted text is corroboration, not image verification. For ecological prose, label extracted-text review separately from direct visual confirmation. Never claim a source check you did not perform.
- Preserve printed values, contradictions, ambiguous dice expressions and uncertain in-world statements. Record interpretation separately. Do not invent missing values or remove uncertainty.
- Statistical records are not species. Separate life stages, sexes, castes, breeds, transformations, summoned manifestations, manufactured beings, occupational profiles, aggregates, unique entities and genuine breeding populations. Social association is not evidence of reproductive identity.
- Rarity measures encounter likelihood, not global population share. Number appearing is encounter size, not census, density or lair population. Distinguish natal output, hatching, recruitment and mortality; note denominators, conditions, units, geography and time.
- Do not copy original copyrighted rulebooks, scans, substantial verbatim prose or illustrations into Git. Keep source references and concise factual paraphrases. Store files externally; source access must be authorized. If source unavailable, do not fake progress: work on reproducible validation, deduplication, completeness reconciliation of existing evidence or explicitly scoped modelling assumptions.
- Keep stable record IDs; never silently drop or merge profiles. Record before/after values and evidence for corrections. Preserve older audit logs rather than overwriting them.
- Keep campaign-specific material and unrelated game systems outside this repository.

## Execution loop
1. Read NEXT_RUN.md and state; select the first unfinished actionable task.
2. Inspect only necessary source files; produce concrete source-grounded or tested work.
3. Update canonical CSVs and evidence provenance, run scripts/validate_catalogue.py and relevant tests. Do not equate passing structural checks with source accuracy.
4. Update PROJECT_STATE.json and NEXT_RUN.md to reflect actual completed work, unresolved issues and next checkpoint.
5. Commit coherent changes; verify resulting SHA. Avoid needless history duplication or binary workbooks in Git. Report blockers and decisions transparently.
6. Do not schedule or promise autonomous background work without explicit user authorization.

## V119 area-first execution priority (user approved 2026-12-02)
Produce an integrated numerical world estimate now; use clearly tagged provisional assumptions for unknown inputs rather than indefinitely deferring integration. Report area, surface components, equivalent radius, stock/placement coverage, binding constraints, sensitivity and change each iteration where available. Initial accommodation precedes sustainable world and optimization. Prioritize uncertainties by material effect on area; defer low-impact identity/phase details. A conditional reservation screen is not a proven feasible bound, and planning-slot sums must never be described as distinct population. Preserve all source obligations and historical research; no silent assumptions or canonical edits.


## V119f encounter-support objective (user confirmed 2026-12-04)
Follow the amendment in docs/MINIMUM_WORLD_OBJECTIVE.md. Require disjoint groups for every attainable encounter size, not every possible settlement size; retain maximum applicable demographic obligations. Explicitly allocate encounter memberships before summing increments. Recompute food/area and atlas; historical V119e is not a feasible bound under the revised objective.


## Permanent Option A (user reconfirmed 2026-12-04)
Retain every attainable Number Appearing group-size requirement plus maximum applicable demographic/settlement requirements permanently unless the user explicitly reverses the decision. High-impact ecological assumptions must be audited against primary prose, with source-backed requirements distinguished from physiological analogues and provisional supply rates.

## V119o scoped interpretation register
For new encounter and resource work read `data/scoped_requirements_v119o.json` before reusing V119f outputs. Raw fields and historical compiler outputs remain unchanged; scoped rat/wolf interpretations, resource corrections and conditional rank/attendant obligations are active for new work. Run `scripts/validate_scoped_requirements_v119o.mjs` alongside structural validation when runtime permits. No automatic identity/area credit.

## V119p integrated conditional compiler
Use `scripts/compile_integrated_world_v119p.mjs` and its output as the reproducible area-bridge/scenario layer for new work. Do not reapply prior corrections, add mutually exclusive alternatives or treat the residual land aggregate as an actual atlas. Preserve Option A and all outstanding source/plane constraints. No automatic feasible bound or census.

## M0 recovered baseline (2026-12-24)

Use `python scripts/verify_baseline_v119p.py` for the consolidated Python
and Node regression gate; `--active-only` is a targeted dependency replay.
See `docs/BASELINE_V119P1.md` and the current `m0_verification` and
`active_baseline` state keys. V119p.1 is the active conditional regional
bridge, not a physical world. V119g remains the historical canonical base.
Keep historical flags and outputs frozen; no new feasible bound implied.

## V119q regional accounting atlas (M1 Prompt 2)

Use `research/reconciliation/v119q_regional_atlas.json`, reproduced by
`node scripts/compile_regional_atlas_v119q.mjs`, for the regional area
ledger and historical anchor index. See `docs/REGIONAL_ATLAS_V119Q.md`.
The V119q schematic rectangles are equal-area diagram units only, not
geographic terrain or site coordinates. Retain the separate unassigned
marine reserve, occupied territory unknown, and previous feasibility holds.

## V119r geographic constraints (M1 Prompt 3)

Use `research/reconciliation/v119r_geographic_constraints.json`, reproduced by
`node scripts/compile_geographic_constraints_v119r.mjs`, with
`docs/GEOGRAPHIC_CONSTRAINTS_V119R.md`. This is a constructive horizontal
area-conserving graph, not natural or spherical geography. Preserve the 65
historical IDs, V119q ledger and reserve, unknowns and explicit S0392
compatibility conflict; none of the placement or access capacities is verified.
No physical feasibility, new census or ecological credit follows from these tests.

## V119s capacity ledgers (M1 Prompt 4)

Use `research/reconciliation/v119s_capacity_ledgers.json` and its five
linked surface/subsurface/aquatic/aerial/planar ledgers, source-coverage
and legacy-scenario registers. Reproduce with
`node scripts/compile_capacity_ledgers_v119s.mjs`; see
`docs/CAPACITY_LEDGERS_V119S.md`. Known habitat-type representation is
conditional, not physical capacity or universal habitat specificity. Keep
numeric V105–V109 engineering examples separate from actual dimensions.
No new area charge, measured volume, planet closure, planar portal or
independent stock is implied; cold freshwater is unallocated and the S0392
conflict remains. Keep the previous V119m forest feasibility failure.

## V119t encounter obligation register (M2 Prompt 5)

For subsequent census work use the one logical
`research/reconciliation/v119t_encounter_register.json` manifest and its
four hash-linked partitions. Reproduce with
`node scripts/compile_encounter_register_v119t.mjs`; see
`docs/ENCOUNTER_REGISTER_V119T.md` and `data/encounter_source_audit_v119t.json`.
Retain all V113 claims, identity/scope links, V119o rank/associated/rat/wolf
rules and historical V119f conditional credits as references, not additive
census. Separate active finite individual groups, alternative readings,
unbounded/presence obligations, settlements, collective bodies, insects per
swarm, patches and host-controlled capacities. Do not turn uncertain source
scope into an invented finite solution or apply new area credit. V119s
geography unchanged; no member identities or physical capacity asserted.

## V119u settlement census and membership (M2 Prompt 6)

Use `research/reconciliation/v119u_settlement_census.json` and its four
hash-linked membership case partitions alongside V119t. Reproduce with
`node scripts/compile_settlement_census_v119u.mjs`; see
`docs/SETTLEMENT_CENSUS_V119U.md` and
`data/settlement_source_review_v119u.json`. Explicit intervals are local
to case and phase; group_layout_ref repeats a layout only, not identities.
Do not combine mutually exclusive local cases, mistake a title/role for
a distinct person, or grant global stock/area credit. All 44 numeric
own-settlement references have local certificates; four unquantified
contexts and 74 claims of all types without case remain. Keep V119t
unbounded/conditional supports and unresolved site/age/sex/plane/phase
compatibility. V119p.1 inherited area and fixed user decisions unchanged.

## V119v biological identities and dependent creatures (M2 Prompt 7)

Use `research/reconciliation/v119v_identity_ledger.json` (hash-linked
profile/variant/claim/settlement/case/edge/hold/production partitions)
alongside V119t and V119u. Reproduce with
`node scripts/compile_population_identity_v119v.mjs`; see
`docs/POPULATION_IDENTITIES_V119V.md`. 50 local conditional cases (30
V118 phase extensions, seven relationship/settlement branches, 13 construct
cases), 62 catalogue profiles covered; 51/112 V118 dependent routes have
a case, 61 held. Original 693 profiles, 137 variants, 220 REL IDs, 271
claims and 162 V119u cases preserved. No cross-case allocation or population
credit. Always use case/pool/half-open interval plus phase, and explicit group
parent for compatible nested occupational branches only; alternatives never
additive. Historical precursor and production/event requirements are not
current residents. Use 99 conditional standard construct slots rather than
the V118a maximum-only 27; actual qualified creators, inventory and
material availability unresolved. Owner human/illithid/grimlock decisions
and V119p.1 geography unchanged. Do not proceed to the global census until
the owner gives the next prompt.


## V119w mandatory census (M2 Prompt 8)

Use `research/reconciliation/v119w_mandatory_census.json` and its
hash-linked partitions, with [docs/MANDATORY_CENSUS_V119W.md](docs/MANDATORY_CENSUS_V119W.md).
Reproduce `node scripts/compile_mandatory_census_v119w.mjs` and the full
`python scripts/verify_baseline_v119p.py` gate. V119t/u/v remain evidence;
do not sum their local certificates. Global pool ID/half-open range,
explicit role parents and phase restrictions govern memberships.
Preserve permanent Option A and all unresolved obligations; conditional
reference allocations are not verified placement, a complete finite
global census, or a feasibility certificate. Apply alternative patches
to separate reference copies only. Keep living, nonliving, swarm,
temporary, egg, historical and collective units distinct. Preserve the
exact owner human/illithid/grimlock stocks and the recorded adult-share
discrepancy; no automatic demographic revision. Support ledger separates
mandatory dependents and historical production from deferred M3 ecology.
No resource/area credits; retain all historical failures and the
unchanged V119p.1 area reference. Stop before M3 pending owner direction.


## V119x ecological feasibility — common M3 resource ledger (Prompt 9)

Follow [docs/RESOURCE_LEDGER_SCHEMA.md](docs/RESOURCE_LEDGER_SCHEMA.md) and
[docs/GIBBERLING_ECOLOGY_V119X.md](docs/GIBBERLING_ECOLOGY_V119X.md).
Use GE-RESOURCE-1 (validator `scripts/lib/resource_ledger.mjs`) and
test fixture for Prompts 9–13. Use stable V119w membership, resources,
accounts, habitat/region IDs, unique stock keys, compatible units,
seasonal conservation and explicit route/dependency/provenance/uncertainty.
Physical kg, edible kg and opportunity kg are distinct: only physical
converted edible stock satisfies demand. Never sum exclusive alternatives
or grant duplicate prey or area credit. Unknown remains unresolved;
cross-ecosystem ownership/transfer reconciliation and full M3 gate
deferred to end of milestone. Use V119x manifest and hash-linked
scenario ledgers; `node scripts/compile_gibberling_ecology_v119x.mjs`,
`python scripts/validate_gibberling_v119x.py`. Historic V119m default
kernel behavior exactly reproduced; preserve outputs. V119x 7/7
conditional feasibility failures and V119m 10/10 failures remain.
No change to V119w opening census or V119p.1 geography. Prompt 9 complete
as infeasibility diagnosis; stop before owner authorizes Prompt 10.

## V119y marine and freshwater feasibility (M3 Prompt 10)

Use [docs/AQUATIC_ECOLOGY_V119Y.md](docs/AQUATIC_ECOLOGY_V119Y.md) and the
hash-linked V119y manifest/12 gzip GE-RESOURCE-1 ledgers. Replay
`node scripts/test_aquatic_v119y.mjs`,
`node scripts/compile_aquatic_ecology_v119y.mjs` (read-only exact comparison),
`python scripts/validate_aquatic_v119y.py`. Keep aquatic food types and
prey biomass separate from individual census numbers; reconcile edible
subtypes and cross-ecosystem stock identities only at full M3 integration.
V119w whale alternatives exclusive; no resource/area or census credit.
All 12 conditional aquatic tests fail; retain V119x and V119m forest failures.
Cold freshwater unallocated, S0392 incompatible, marine reserve untouched,
deep oxygen/food routes unverified. Prompt 10 complete as diagnosis; await
owner's Prompt 11. Do not run full M3 gate until end of milestone.

## V119z mold men and forest/warm-land ecology (M3 Prompt 11)

Use [docs/FOREST_ECOLOGY_V119Z.md](docs/FOREST_ECOLOGY_V119Z.md) and the
hash-linked V119z manifest and ten GE-RESOURCE-1 gzip scenario ledgers.
Replay `node scripts/test_forest_ecology_v119z.mjs`,
`node scripts/compile_forest_ecology_v119z.mjs` (read-only exact replay)
and `python scripts/validate_forest_ecology_v119z.py`. Extensions of
V119m/V119x share direct prey quota, forage and local natural-carrion
conversion; do not count V119z gibberling stocks in addition to V119x.
Mold men carnivorous, substrate and host production unknown; four mold
and two thorny membership cases remain exclusive; no M2 revision.
No verified ecological or physical placement, no resource/area credit.
All ten V119z, seven V119x, ten V119m and twelve V119y failures retained.
Prompt 11 complete as infeasibility diagnosis; await owner's Prompt 12,
full M3 gate deferred.

## V120a grassland and free-settlement agriculture (M3 Prompt 12)

Use [docs/AGRICULTURE_V120A.md](docs/AGRICULTURE_V120A.md), the V120a
manifest and 13 GE-RESOURCE-1 gzip ledgers (model diagnostics embedded).
Replay `node scripts/test_agriculture_v120a.mjs`,
`node scripts/compile_agriculture_v120a.mjs`, and
`python scripts/validate_agriculture_v120a.py`. Preserve V119w IDs,
588 protected mandatory prey, 240 wemic pride pools, human-region
444,632 mi² ring-fence and exclusive M2 branches. Separate live
biomass, dry forage/crop, wet meat, opening grain and `worker_day`
service (worker subsets from existing pools); no duplicated land,
labour, prey or prior ecosystem supply. All 13 screens fail; productive
wemic conditionally meets food but breaches historical biomass cap.
No census/area/resource/physical credits. V119m/x/y/z failures retained.
Stop before Prompt 13; full M3 regression and integration deferred.

## V120b global ecological integration (M3 Prompt 13)

Use [docs/GLOBAL_RESOURCE_V120B.md](docs/GLOBAL_RESOURCE_V120B.md) and
`research/reconciliation/v120b_global_resource.json` with linked full
GE-RESOURCE-1 ledger and census/support audit. Replay
`node scripts/test_global_resource_v120b.mjs`,
`node scripts/compile_global_resource_v120b.mjs`,
`python scripts/validate_global_resource_v120b.py` and full
`python scripts/verify_baseline_v119p.py` gate. V119w immutable,
V119y/z/V120a references selected; V119x historical, never double-add
prey stocks or mutually exclusive scenarios. Canonical face interval,
physical lot, production channel and worker membership ownership required.
Unknown demand stays unresolved; no global/ecological/physical feasibility
or new credits. M3 ecological finite-demand gate FAILED. Preserve
all previous failed screens, owner decisions and geological holds.
Ranked focused feasibility follow-ups in the manifest and handoff. Do
not start M4 without owner authorization.

## V120c marine trophic-chain follow-up (M3 Prompt 13A)

Use [docs/MARINE_TROPHIC_V120C.md](docs/MARINE_TROPHIC_V120C.md) and
`research/reconciliation/v120c_marine_trophic.json`, plus active
`v120c_global_resource.json` and linked ledger/audit. Run the targeted commands
in the report. Historic V119y and V120b read-only replay remain byte-exact.
Use `node scripts/compile_global_resource_v120b.mjs --marine-v120c` and
`python scripts/validate_global_resource_v120b.py --marine-v120c` for latest
global conservation. V119y role owns the one revised aquatic reference;
no additive historical or alternative stocks. Selected 1% mixed diet is
provisional diagnostics only, not owner policy or confirmed source minimum.
All four aquatic screens FAILED; retain 52 earlier failed screens, unchanged
V119w, unrelated flows and outstanding physical constraints. Full M3 re-gate
deferred; stop before Prompt 13B and M4 pending owner authorization.

## V120d forest trophic/accessibility follow-up (M3 Prompt 13B)

Use [docs/FOREST_TROPHIC_V120D.md](docs/FOREST_TROPHIC_V120D.md), the
`research/reconciliation/v120d_forest_trophic.json` manifest and active
`v120d_global_resource.json`. Run targeted reproducibility commands in
the report. Opt-in `node scripts/compile_forest_ecology_v119z.mjs --forest-v120d`
and `node scripts/compile_global_resource_v120b.mjs --forest-v120d`;
independent Python validators with matching `--forest-v120d`
(and authorized source PDF for forest). Historical defaults remain
unchanged. Only the forest role is replaced; V120c marine preserved.
79,420 gibberlings, 361 disjoint herds, V119w and existing regional
reservations fixed. Four revised forest screens FAILED; no new resource
or area credit. Preserve all 56 prior failed screens and the new four.
Do not treat strict replacement, capture caps, dietary lanes or provisional
density choice as source/owner facts. Full M3 re-gate deferred; stop
before 13C/M4.

## V120e stipulated human-region economy (M3 Prompt 13C)

Use [docs/OWNER_ECONOMY_V120E.md](docs/OWNER_ECONOMY_V120E.md),
`research/reconciliation/v120e_owner_economy.json` and active
`v120e_global_resource.json` with linked GE-RESOURCE-1 ledger/audit.
Replay `node scripts/compile_owner_economy_v120e.mjs` and
`node scripts/compile_global_resource_v120b.mjs --owner-v120e`,
`python scripts/validate_owner_economy_v120e.py --source-pdf /authorized/MM.pdf`
and `python scripts/validate_global_resource_v120b.py --owner-v120e`;
targeted commands in report. Fixed V119w 16.4M humans, 59,730 grimlocks,
2,000 illithids, one elder brain, unknown tadpoles; 12.195% adult share
conflicts with historical 10%. Preserve exclusive captive alternative.
No demographic event or mandatory identity is eligible food stock.
Adult-only distinct worker intervals and conditional land subdivision
inside ring-fence; no production/area/population credit. Four failed
owner scenarios, preserve 60 prior failures and all nonowner flows.
Full M3 re-gate deferred; stop before 13D/M4.

### Active V120f free-settlement agriculture handoff (M3 Prompt 13D)
Use `docs/FREE_AGRICULTURE_V120F.md`, `research/reconciliation/v120f_free_agriculture.json`,
and `v120f_global_resource.json`. All four new ecological screens failed;
targeted accounting/reproduction passed. Preserve V119w, permanent
Option A, V120a historical/wild/wemic flows, V120c marine, V120d forest,
V120e owner, and all 64 prior failures. No area increase, no certified
new workers or production. Exact conditional distinct worker intervals,
drovers freight-only, no owner/captive borrowing. Crop/pasture and
conditional water catchment share the existing farm footprint, and
seasonal fuel/infrastructure/access remain held. Reproduce with
`node scripts/compile_free_agriculture_v120f.mjs`,
`python scripts/validate_free_agriculture_v120f.py --source-pdf /authorized/MM.pdf`,
`node scripts/compile_global_resource_v120b.mjs --free-v120f`,
`python scripts/validate_global_resource_v120b.py --free-v120f`.
See report for targeted historical replay commands. Do not begin
Prompt 13E or M4 until authorized; full M3 re-gate deferred.

### Active V120g terrestrial prey handoff (M3 Prompt 13E)
Use `docs/TERRESTRIAL_PREY_V120G.md`, `research/reconciliation/v120g_terrestrial_prey.json`,
and `v120g_global_resource.json`. Preserve V119w, Option A, 12,480
wemics / 240 disjoint prides, exclusive alternatives, existing land,
mandatory prey eligibility exclusions, and exact V120f agriculture,
V120e owner, V120d forest, V120c marine/unrelated flows. No new credit.
Four combined screens FAILED; productive branch conditionally feeds
every pride under the historical biomass screen for one assessment
year but does not close stage-specific target or certify actual forage,
water and seasonal access. Retain strict and partial quota diagnostics,
all 68 prior failures, and four new failures. Reproduce with
`node scripts/compile_terrestrial_prey_v120g.mjs`,
`python scripts/validate_terrestrial_prey_v120g.py --source-pdf /authorized/MM.pdf`,
`node scripts/compile_global_resource_v120b.mjs --prey-v120g`,
`python scripts/validate_global_resource_v120b.py --prey-v120g`.
Full M3 re-gate deferred; stop before 13F/M4 until authorized.

### Active V120h remaining dependencies and M3 re-gate (Prompt 13F)
Use `docs/SPECIAL_DEPENDENCIES_V120H.md`, ranked
`docs/M3_OWNER_DECISIONS_V120H.md`, `data/special_dependencies_v120h.json`,
`research/reconciliation/v120h_special_dependencies.json` and active
`v120h_global_resource.json`. Exact V120g stock/transaction and
ownership rows; append-only dependency and unmet cadence/air screens.
No host, producer, transfer, resource/area or mandatory population
credit; no recurring charge of preopening construct schedule.
88 special profiles, 112 routes, 87 historical phase rows, 72 earlier
failed screens retained. Full accounting regression PASS 138/138 and
historical reproduction 7/7; ecological feasibility FAILED and
physical accommodation NOT VERIFIED. Run
`python scripts/verify_baseline_v119p.py --m3 --source-pdf /authorized/MM.pdf`
to reproduce full gate, including C–G focused branches and V120h.
Owner register is recommendations only; stop before M4 until explicitly
authorized.

### V120i M3-R1 analytical overlay (active ecology V120h unchanged)

Read `docs/M3_ANALYTICAL_FEASIBILITY_V120I.md` and
`research/reconciliation/v120i_feasibility_envelope.json`. R1 models
necessary production/seasonal/access/identity-dependent bounds only:
`node scripts/test_feasibility_envelope_v120i.mjs`,
`node scripts/compile_feasibility_envelope_v120i.mjs` (exact replay),
`python scripts/validate_feasibility_envelope_v120i.py`.
No new population, resource, labour or area credit; do not optimize
incompatible mutually exclusive branches or treat necessary bounds as
feasible geography. Await owner-authorized R2 or decisions; no automatic
subsequent milestone.

### V120j M3-R2 conditional warm marine candidate (active V120h unchanged)

Read `docs/MARINE_CANDIDATE_V120J.md` and the hash-linked
`research/reconciliation/v120j_marine_candidate*.json*` reports.
Use `python scripts/compile_marine_candidate_v120j.py` (NumPy/SciPy),
`node scripts/test_marine_cycle_v120j.mjs`,
`node scripts/compile_marine_candidate_v120j.mjs`,
and `python scripts/validate_marine_candidate_v120j.py`.
Scoped seasonal witness closes all known warm demand only in a larger
conditional branch; inherited reservation fails even annual relaxation.
Do not credit the reduced squid core, route, owner-unapproved diet share,
new area, or physical accommodation. Preserve V120h and historical
failures; await explicitly authorized next work.

### V120k M3-R3 conditional terrestrial candidates (active V120h unchanged)

Read `docs/TERRESTRIAL_CANDIDATE_V120K.md` and hash-linked
`research/reconciliation/v120k_terrestrial_candidate*.json*`.
Use `python scripts/compile_terrestrial_candidate_v120k.py` (NumPy/SciPy),
`node scripts/test_terrestrial_cycle_v120k.mjs`,
`node scripts/compile_terrestrial_candidate_v120k.mjs`,
and `python scripts/validate_terrestrial_candidate_v120k.py`.
Local periodic witnesses are conditional only: forest improved plant
production/strong access, wemic required density feedback, larger
free-wild producer. No new owner decisions, physical geography,
resource/area credit, global replacement or mandatory-stock consumption.
Preserve V120h, V120j, historical failures and unresolved remote wild
food, unknown diets and agriculture overlap. Full gate deferred to R7;
await owner-authorized R4 or decisions; do not begin M4.

### V120l M3-R4 conditional agricultural candidates (active V120h unchanged)

Read `docs/AGRICULTURE_CANDIDATE_V120L.md` and
`research/reconciliation/v120l_agriculture_candidate*.json`.
Use `python scripts/compile_agriculture_candidate_v120l.py` (NumPy/SciPy),
`node scripts/compile_agriculture_candidate_v120l.mjs`, and
`python scripts/validate_agriculture_candidate_v120l.py`.
The two passing witnesses concern known owner **surface** and
free-farm local requirements, not entire economies. Do not adopt
conditional diet, faster traditional tools, labour, livestock,
internal producer parcels or routes; city and specialty holds,
free regional care/water/meat/work gaps and R3 wild-food bounds remain.
No global ledger/census/area change; no mandatory stock or demographic
exits as resource. Preserve V120h/j/k and 72 historical failed screens.
Full M3 gate deferred R7; await authorized R5; stop before M4.

### V120m M3-R5 specialized dependency overlay (active V120h unchanged)

Read `docs/SPECIAL_DEPENDENCY_CANDIDATES_V120M.md`,
`data/special_dependencies_v120m.json` and
`research/reconciliation/v120m_special_dependency_candidates.json`.
Run `bash scripts/verify_special_dependency_candidates_v120m.sh /authorized/MM.pdf`.
Original page images constrain cold freshwater, S0392 warm temperate
saline geometry, Limbo innate travel, literal illithid renewal,
myconid distinct king and source-specific magical/material mechanisms.
Do not resolve biological identity, actual provider/route or area
from source interpretation alone. Retain all inherited obligations,
unknowns, 72 historical failures and R2–R4 conditional witnesses.
Free actual role-days 6,084,259; historical available_all_days
includes nested harvest-window subset; use overlay reconciliation,
not a new worker credit. Six-lane R6 register is preparatory only.
No new active flows, area, owner decisions or actual ecology replay;
accounting PASS, global ecology FAIL, accommodation UNVERIFIED.
Full gate deferred R7; await authorized R6; no M4.

### V120n M3-R6 separate integrated conditional partial candidate

Read `docs/INTEGRATED_CANDIDATE_V120N.md` and hash-linked
`research/reconciliation/v120n_integrated_candidate*.json*`.
Replay scoped with `bash scripts/verify_integrated_candidate_v120n.sh /authorized/MM.pdf`.
Do not adopt the 153,203 extra support humans, technology, diet, productivity,
or new numerical area/volumes as owner decisions. R6 retains all mandatory
identities and active V120h, with nonoverlapping conditional producer parcels,
eight conserved quarters for known local needs, original assessment crosswalk
and no double credit. Unselected reference production held; cold/S0392
analytical reserves provide no fish supply. Global ecological feasibility
FAIL, physical accommodation UNVERIFIED. Keep all R5 source and demographic
holds, prior failures, no Twin Peaks. Full M3/historical gate reserved for
explicitly authorized R7; no M4.

### V120o M3-R7 final separate ecological assessment

Read `docs/FINAL_ECOLOGICAL_ASSESSMENT_V120O.md`, including owner-decision
register and next prerequisites. Reproduce via
`bash scripts/verify_final_ecology_v120o.sh /authorized/MM.pdf`.
Maintain permanent Option A, V119w, active V120h, V120n original candidate,
all original source/identity/area/alternative evidence and historical failures.
V120o is only a separate corrected assessment, not an adopted ledger.
905 omitted calendar rows/year restored, two compatible local historical
periodic aquatic networks reconciled without new area. Do not import other
unverified historic stocks, equate unknown demand with zero, or grant
additional area credits. Full historical/independent accounting PASS;
global ecology FAIL; physical accommodation UNVERIFIED. Await owner choices
and focused follow-up prerequisites; no M4 optimization.

### V120p M3-R8 demographic conventions (active V120h unchanged)

Read `docs/DEMOGRAPHIC_CONVENTIONS_V120P.md`,
`research/reconciliation/v120p_demographic_conventions.json` and
`bash scripts/verify_demographic_conventions_v120p.sh /authorized/MM.pdf`.
Owner clarification: unusual captive-human age structure is intentional;
use exact 16.4M opening count, not ordinary free-human stationary age
requirements. Historical 10% annotation retained (actual 12.195122%).
No inferred outflow, demographic resource credit or new transition rate.
Literal MM p251 illithid closed lifetime replacement <1; source reviewed
visually, no new canon; opening arithmetic not physical accommodation or
indefinite renewal. V119w/V120h/V120n/V120o and historical failures unchanged.
R2/R3/R4/R6 candidates authorized only for reversible testing. All finite
supplies require unique conserved producers, bounded native/trade/magic
and access; all unresolved and unknown requirements held. Final duration/
exception and permanent adoptions require owner decision. Scoped gate only;
stop before authorized R9/M4. No global resource/physical feasibility claim.

### V120q M3-R9 conditional missing supplies (active V120h unchanged)

Use `docs/MISSING_SUPPLIES_V120Q.md`, V120q manifest/ledger/delta, and
`bash scripts/verify_missing_supplies_v120q.sh /authorized/MM.pdf`.
260 exact Y1Q4 held duplicates superseded with explicit provenance, not
production. Separate conditional fish/core replacement, gravity water and
passive air witness; no verified physical geometry, maintenance or species
stage renewal. Additional freshwater footprint conditional only; no
planetary planar credit, no new individual support populations. Limbo,
remote regional wild food, underground food and specialized requirements
remain held, not zero. Preserve V119w, all prior candidate/active artifacts,
owner stipulations, original obligations, unknowns and 72 historical
failures. Periodic global ecology FAIL, physical accommodation UNVERIFIED,
literal closed illithid persistence FAIL. Wait for R10, no M4.

### V120r M3-R10 decision gate (active V120h unchanged)

Use `docs/RESIDUAL_DECISION_GATE_V120R.md`, manifest/ledger/delta and
`bash scripts/verify_residual_gate_v120r.sh /authorized/MM.pdf`.
Source-backed conditional general meat compatibility is not a mandatory
wild-prey requirement; retain source feeding modes and all actual
unresolved amounts. Conditional local unused dairy and pre-budgeted work
converted on reversible animal-energy branch, no new land or workers.
Separate planar LP candidate without native terrain/work/source proof;
never add Limbo acreage to Prime. Global ecology FAIL, opening physical
accommodation UNVERIFIED, literal indefinite closed illithid persistence
FAIL. Preserve V119w/Owner/V120h/prior candidates, exact IDs/provenance
and all 72 historical failures. Resolve owner decisions about acceptance
and conditional modelling before new work; do not automatically create
R11 or begin M4. Full historical gate only after feasible candidate.

### V120s M3-R11 constructive candidate (active V120h unchanged)

Owner approved the four conventions in `data/owner_conventions_v120s.json`
and objective amendment, not permanent candidate rates. Read
`docs/CONSTRUCTIVE_FEASIBILITY_V120S.md`, candidate plan/manifest/ledger/delta.
Nine local eight-quarter crop/animal/water/work replays and separate
aquatic vegetation witness pass accounting. Additional conditional
311,409 self-support humans and 1.794M Prime cattle head-equivalents,
4.121M Limbo cattle separate; actual local freight, terrain, opening
capital, nutrition, integer stages, physical accommodation and specialist
dependencies remain held. V119w/V120h/Option A and all historic failures
unchanged; literal illithid renewal impossibility is now an approved
acceptance exception, never a producer. Full global ecology FAIL;
physical accommodation UNVERIFIED. Run
`bash scripts/verify_constructive_feasibility_v120s.sh /authorized/MM.pdf`.
Do not perform M4 or minimum optimization before a feasible upper bound.

### V120t M3-R12 resource closure (active V120h unchanged)

Use `docs/RESOURCE_CLOSURE_V120T.md` and V120t manifest, compressed plan,
ledger, delta and residual index. Five additional conditional R4/R6/R11
regional producer LPs and eight-quarter replays, finite expiring R11
forage/time reallocation and R9 fish-access quota, two new independent
water columns. Source-compatible RAT/plant/flesh alternatives explicit,
not permanent policy. 259,448 additional support humans and 1.182M
cattle head-equivalents; no change to V119w, owner region, prior candidate
identities, V120h, or historical failures. 6,039,295.024 km² conditional
surface, no physical credit; Limbo remains 459,767.337 km² separate.
Global resource balance FAIL, physical accommodation UNVERIFIED, no
minimum claim. 20% shock remains sensitivity, not a new required gate.
Targeted `bash scripts/verify_resource_closure_v120t.sh /authorized/MM.pdf`.
Do not start M4/optimization; geographic placement and freight of known
conditional witnesses are the next distinct work, with unresolved
source/resource mechanisms explicit. Final historical gate only after
complete M3 acceptance conditions.

### V120u M3-R13 spatial candidate (active V120h unchanged)

Read `docs/SPATIAL_CANDIDATE_V120U.md` and the V120u manifest,
compressed geometry and chart. This explicitly partitions original
V120t claims on a spherical equal-area chart with separate Limbo and
subsurface geometry, 361 herd loops, 240 pride areas, 22 producer
mosaics and historical anchor/identity projections. Additional track
footprints conditional; opening capital, terrain, climate, city
freight, nursery and cave capacity are not certified. The spatial and
resource failures remain binding; no active world-area or supply credit,
no change to V119w or owner conventions. Use
`bash scripts/verify_spatial_candidate_v120u.sh /authorized/MM.pdf`.
No full gate or M4 until acceptance conditions pass.

### V120v M3-R14 geographic and freight reconciliation (active V120h unchanged)

Read `docs/GEOGRAPHIC_FREIGHT_V120V.md` and the V120v manifest/geometry/map.
Reference 6.042M km² cannot meet broad Earth-like temperate band capacity
(conditional bound 9.724M km²); separate strict 13.806M km² comparator
includes 7.765M km² uncredited ocean, no active footprint change.
Climate geometry and adjacency pass, actual climate and occupancy held.
Limbo recurring freight/road budget numerically closes under conditional
technology, but capital and route physical feasibility held. Prime recurring
operating and road deficits 518,275 and 445,964 worker-days/y respectively.
Basin quota exposes 28.467 t/y additional fish access hold; all V120t
resource residuals, original census/identities, conventions and failures
preserved. Verify `bash scripts/verify_geographic_freight_v120v.sh /authorized/MM.pdf`.
No complete gate or M4 until global acceptance conditions pass.

### V120w M3-R15 climate and spatial infrastructure (active V120h unchanged)

Read `docs/SPATIAL_INFRASTRUCTURE_V120W.md` and its manifest/core geometry/
detail/map. Smaller 6.042M km² conditional geometry retains R14 topology;
strict V120v latitude comparator unchanged. Bounded monthly EBM best
thermal mismatch 361,229 km² (crop calendar 71,689 km² overlapping);
three cold anchor thermal holds; moisture/circulation unverified.
Prime operation 291,662, road 332,138 worker-days/y after finite adjacent
crew accounting; Limbo recurring budget still closes conditionally.
Six self-support cohort LPs 26,763 humans/1,898.779 km² unplaced separate
conditional footprint, not a census or area change. Owner-region capital
service gap remains ring-fenced. Opening material/route/skill holds;
fish land route 123.352 km only conditional (loss leaves 1.423 t/y if
entire quota sent), spring annual raw deficit at 15% runoff, both cave
stack shipments fail six months, refuges geometric only. Preserve all
V120t residuals and literal renewal exceptions. Targeted test
`bash scripts/verify_spatial_infrastructure_v120w.sh /authorized/MM.pdf`.
No globally feasible upper bound, adoption, full gate or M4.

### V120y M3-R17 regional closure (active V120h unchanged)

Read docs/REGIONAL_CLOSURE_V120Y.md and the V120y manifest/detail/geometry/
replay/map. Owner adopts Earth-like gravity; no new implicit owner decisions.
26M km² retained; narrow cold and polar islands pass configured temperature,
local calendar and 65-anchor tests. 361 herds, 240 prides, original claim
intervals and seasonal forage allocation conserved. Five local service
deployment arithmetic screens repaired; separate city/cave remains held.
Eleven replacement local cohort accounting witnesses pass; not physical or
global certification. 7,032t meat, 3,597t forage, 335t crop and 670t fish/y
remain in indexed ordinary residuals, with separate specialized/unknown
requirements. Freshwater mass and connected routes pass, actual capture and
boat supply do not. Run `bash scripts/verify_regional_closure_v120y.sh
/authorized/MM.pdf`. Stop before M4; no full M3 or minimum-world claim.

### V120z M3-R18 ordinary food and local access (active V120h unchanged)

Read docs/ORDINARY_CLOSURE_V120Z.md and the V120z manifest/detail/replays.
Preserve V119w, Option A, exact owner counts, approved conventions and 1 g,
V120y 26M km² geometry and all previous witnesses/failures. Only 121 of
2,554 indexed rows receive new conditional provision; 116 close numerically,
five partial. Six separate support cohorts replay eight seasons. Fish access
28.467t/y numerical replacement for prior extension via existing local
fishery recruitment surplus and fully costed service comparator; no actual
capture/landing certificate, no extra area or ordinary-fish credit. The
remaining ordinary residuals and actual infrastructure/specialized/planar
holds prevent M3 passing. Run `bash scripts/verify_ordinary_closure_v120z.sh
/authorized/MM.pdf`. Do not adopt assumptions, perform full historical gate
solely for a scoped failed candidate, optimize or begin M4.
