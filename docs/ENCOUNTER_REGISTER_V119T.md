# V119t — Active encounter obligation register (M2 Prompt 5, 2026-12-24)

## Authority and boundary

`research/reconciliation/v119t_encounter_register.json` is the authoritative
**obligation index**, with four hash-linked profile partitions (one logical
register, 693 unique profiles). Run
`node scripts/compile_encounter_register_v119t.mjs` to regenerate in memory and
compare all five files exactly; `--write` explicitly regenerates them.
This is not a census, identity assignment, ecological recalculation or
membership witness. The permanent Option A objective remains unchanged:
one distinct simultaneously existing group per attainable size within a
compatible encounter scope, **plus maximum applicable demographic and
settlement obligations**, with explicit reconciliation of overlapping
membership. No automatic credit, subtraction or summation across profiles,
scopes, roles, settlements, life stages, forms or planes.

The compiler joins V113 profile/claim ledgers (all 271 claim IDs, including
shared links, scopes, alternative/identity/variant relations by hashed ledger
reference), the V78 original encounter field and provenance, historical V119f
groups and conditional credits, V119o scoped encounter/rank/associated
obligations, and the new `data/encounter_source_audit_v119t.json`.
No earlier output, identifier or canonical catalogue transcription was
changed. V113 maximum-only encounter fallback remains historical, not active
Option A. V119o rat/wolf scopes supersede V119f without duplicating profiles;
rank and attendant links remain unresolved allocation obligations. Claims
and V119o resource corrections/holds are not re-priced here.

Each ordered finite scope represents one group of each listed size. Group
ID is scope ID plus colon plus size; for individual scopes, abstract
disjoint member slots are the contiguous one-based intervals obtained by
prefix summation. Scope IDs do not assert physical individual identities.
Conditional scopes hold qualified unions or mutually exclusive readings,
not automatically additive requirements; all candidates are retained for
reconciliation. A conditional large interpretation for duergar or mold men
could instead be a maximum settlement obligation. No conditional group
budget is deducted from the previous geographical reference.

## Source review

Authorized MM2E_1994 third printing, 391 PDF pages; printed page p is PDF
page p+3 (one-based). SHA-256 matched the source registry:
`3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977`.
Fresh visual checks of the Number Appearing cells for all 24 V119f-held
profiles on printed pp57, 96, 131, 152, 194, 202, 206, 236, 245, 255, 256,
274, 291, 300, 362, 364; associated extracts reviewed as recorded in the
audit. Additional targeted extracted text review (22 profiles) and generic
dragon prose p63 for 21 inherited individual tables; these are not new
individual table image checks. Other source fields and prose provenance are
inherited. No claim of full fresh primary-page verification.

| Held profile or set | Active interpretation / unresolved question |
|---|---|
| S0087 war dog | Variable count; no finite maximum. |
| S0124 duergar | 2–9 small encounter sizes (44 slots); 201–300 larger range (25,050 slots if encounters), potentially settlement size max 300. Prose addresses outside-lair bands; exact mapping/leader inclusion unresolved. |
| S0170 lacedon | Malformed printed count; 2–24 (2d12) vs 1–6 retained as possible readings, no resolved finite support. |
| S0190 gith pirate | 20–40 finite portion (630 slots); variable crew, no closed finite maximum. |
| S0253 riding horse | Printed 5–50 vs 5d6 (5–30); neither reading silently chosen. |
| S0261–S0266 mephits | Solitary organization/presence candidate one; prose missions and gate-ins do not specify complete initial encounter support. |
| S0267 velvet ants | 100 swarm sizes; member support 1,000 to 100,000 in increments of 1,000; 5,050,000 abstract swarm-member slots. |
| S0268 grasshopper and locust | 100 swarm sizes per form: 10,000–1,000,000 step 10,000 and 20,000–2,000,000 step 20,000 respectively. Member slots 50,500,000 and 101,000,000, **not additive biological populations**; shared profile and form relation retained. |
| S0304 foxwoman | One adult; 2–5 charmed humanoid companions and conditional daughter kept as associated/age-dependent scope, not extra adult group sizes. |
| S0311 manscorpion | Eight or more; no finite maximum. V113 city max 400 and squad/swarm/royal references retained, not a cap on encounter support. |
| V6A005–V6A007 molds | One patch each, not one biological individual. |
| S0324 mold man | 6–24 small range (285 slots); 30–300 larger range (44,715 if encounters), candidate settlement max 300; both readings retained. Neither size-to-tribe mapping nor chiefs/guards membership proved. |
| S0344 ogrillon | Sizes 1–4 and 5–30 retained in conditional union; parenthetical scope not specified by prose. |
| S0371 yellow musk zombie | One controlled zombie per two flowers, max six per creeper (CEN-0251); no independent encounter enumeration. V78 erroneous adjacent AC value retained as historical raw only. |
| V7A011 rats | Giant-specific 5–50 (1,265 slots), ordinary aggregate 1–100 (5,050), total 6,315 scoped slots. |
| S0478 wolf | Lone and pack qualified support 1–12, 78 slots. |
| V49A007 bookworm | 1–2 and 10–40 conditional union, no evidence that larger range is settlement. |

Additional clear settlement separation: S0019 night hunter (1–12 encounters,
lair maximum 30), S0330 myconid (1–12 encounters, lair maximum 200), V7A006
verbeeg (1–6 wandering encounters; 5–30 lair males, max 72 base residents
under existing claim CEN-0116). This last correction is fresh text-based:
the lair prose explicitly gives male, female and juvenile counts.
Other qualified encounters retain ordinary group/body/age/associated
qualification; four pudding profiles count pudding bodies (not component
cells). The 15 remaining inherited qualified profiles retain the full
historical union as a conditional scope; S0344, V7A007 and V49A007 also
retain conditional unions after source review. Duergar/mold man have
alternative interpretations. No invented upper bound for open requirements.

## Results

| Register quantity | Value |
|---|---:|
| Catalogue profiles, covered | 693 / 693 |
| V113 demographic claims linked | 271 / 271 |
| Held historical fields visually reviewed | 24 / 24 |
| Straightforward finite individual profiles | 608 |
| Finite qualified individual profiles | 36 |
| Finite plus separate settlement profiles | 3 |
| V119o scoped profile rows | 2 |
| Active finite individual encounter groups | 10,529 |
| Active finite individual encounter slots | 795,651 |
| Rows with conditional numeric scopes | 28 |
| Conditional scopes | 30 |
| Swarm group obligations, three form scopes | 300 |
| Mold patches | 3 |
| Pudding body groups / body slots | 16 / 40 |
| Non-independent reference profiles | 3 |
| Rows with explicitly incomplete finite support | 13 |

The active individual figures include the known finite portion of three
partially scoped profiles, but exclude conditional readings, swarm-members,
mold patches, pudding bodies, host-dependent capacities and reference-only
templates. There are 20 qualified-scope-unresolved profiles (two also in
the incomplete-finite list). The 28 conditional rows overlap these
categories; do not sum status counts indiscriminately. Historical V119f
raw totals 11,133 groups and 868,202 slots are retained for comparison,
**not** a subtraction from population, a revised area estimate, or a
resolved minimum. Counts within these registers are abstract obligations;
none are actual allocated persons or confirmed simultaneous physical
placements. No global census or sustainable stock claimed.

## Validation and next boundary

The compiler checks unique exact coverage, raw-field lineage (with the one
known Yellow Musk correction), hashes, exact V119f group counts and sums,
all 271 claim IDs, V119o interval/size parity, the 24 historical hold review
records, typed swarm step and counts, patch/body separation, no finite
support for malformed/contradictory/open counts, explicit settlement
endpoints and generated file parity. It rejects duplicated, unordered,
empty, nonpositive and nonintegral finite support. Default full Python/Node
regression runner remains `python scripts/verify_baseline_v119p.py`.
Every earlier geographical result remains as delivered; V119p.1 reference
2,052,523.656 mi² stays a historical conditional planning budget, not
updated from this encounter register. V119m food feasibility failed 10/10
cases; exact reference untested. Cold freshwater footprint and S0392
Sahuagin conflict, geographic capacity, rank/companion/attendant
membership and all unresolved source scopes remain open. No census,
simultaneous placement, ecology/volume model or subsequent milestone started.

Actual full regression replay: Python 3.12.16, Node v24.24.0; 91/91
entrypoints passed, 7/7 historical artifact groups reproduced exactly,
the V119t manifest and four shards reproduced exactly, and the supplied
PDF checksum matched. This reproduces the existing forest feasibility
failure and does not clear it.
