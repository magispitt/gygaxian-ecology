# V120t — R12 outstanding resource requirements

**Status:** Separate conditional candidate; no active V120h or V119w change,
no permanent parameters, no surface credit to active world, no M4. Approved
V120s conventions preserved. R12 numerical resource witness is **not** a
globally feasible upper bound. 20% adverse-shock cases remain sensitivity,
not an additional acceptance criterion for the minimum sustainable world.

## Acceptance and reproducibility

* Reconcile each annual residual row, keep historical reference-only stock
  separate, preserve unknowns and mandatory identity intervals, keep all
  old flows unless a reversible delta identifies the exact replaced demand
  or expiry. Source checksum matches the authorized 1994 MM (V119w hash).
* Reuse R4 LP and seasonal replay, R6 household model, R11 housing/wood
  costs, R9 aquatic model and R2 phase verifier. External hay is a new
  optional debit to conserved hay, labour and freight; prior no-external-
  hay direct replay must reproduce. No fresh historical sweep.
* Independently reconcile seasonal production/stock/transfer balances,
  routes, area, support cohorts and exact prior obligations. Negative tests
  reject duplicate area/time, expiry double credit, excess access, depleted
  core, changed identities and unknown supply fabrications.
* Run `bash scripts/verify_resource_closure_v120t.sh /authorized/MM.pdf`.
  No full historical gate: unresolved numerical and physical cases remain.

Artifacts: `research/reconciliation/v120t_resource_closure.json` manifest;
`v120t_resource_closure_plan.json.gz` (source-screened alternatives, exact
prior residual index, LP parameters/results and bounded specialized
mechanisms); `v120t_resource_closure_ledger.json.gz` (separate GE-RESOURCE-1);
`v120t_resource_closure_delta.json.gz` (prior and replacement rows, exact
expiry debit); `v120t_resource_closure_residual.json.gz` (current individual
unmet/unknown annual rows). Reversible alternatives, not authoritative
dietary revision of V119w or an approval of producer populations.

## Reconciliation, annual tonnes (distinct units; do not sum columns)

| Mandatory proxy | V120s unmet | V120t unmet | Difference |
|---|---:|---:|---:|
| Dry forage | 114,412.186 | 4,035.605 | 110,376.581 |
| Ordinary animal edible wet | 46,985.142 | 9,761.406 | 37,223.736 |
| Dry crops | 5,069.529 | 379.047 | 4,690.482 |
| Managed animal edible wet | 1,676.834 | 0 | 1,676.834 |
| Fish edible wet | 960.985 | 670.352 | 290.633 |
| Specialized humanoid-flesh proxy | 30,279.792 | 30,279.792 | 0 |

These are **modelled proxy requirements** not universally source-established
rations; reduced unmet amounts include replacement of incompatible proxies,
not only extra physical production. In particular:

* 37,492.921 t dry/year forage proxy replaced mass-for-mass by cereal for
  source seed/grain or omnivory cases; 63,733.269 t/year newly produced hay
  supplied to selected grazers, and 9,150.392 t/year from prior accessible
  expiry. The latter costs 37,457.747 previously unused worker-days/year
  with 900 kg/day cutting, 360 kg/day hauling, and 5% handling loss. Actual
  routes, storage arrival times and seasonal sites remain conditional.
* Ordinary/giant rats (5,050 and 1,265, MM p300) are small omnivorous
  creatures, not generic large predators. The 19,398.538 t/year inherited
  animal-food proxy is replaced with 166.075 t dry cereal and 92.272 t
  managed edible wet matter/year, plus 184,507.5 litres of drinking-water
  comparator. Conditional 0.5/4 kg body mass, 0.04/0.20 kg dry and
  0.02/0.12 kg wet daily, not published ration or evidence of exact
  metabolism. Preserve original proxy and nonexclusive alternative in delta.
* Source-supported omnivory (e.g. urd p214, sprite p328) and nonexclusive
  flesh (gith p151, troglodyte p348) allow conditional managed flesh
  instead of the unrestricted prey proxy. Hunting, prey preferences,
  safe compatible supply and phenotype/size-specific nutrition remain
  holds. Elf hunting is not removed. Existing ordinary crop/managed
  food masses for source-table omnivores retained. Grass/grain/shrub
  sources (p243), elephants (p107), horses (p194) support bounded
  grazing food, not harvesting protected livestock. Water analogues
  added for new selected feed targets with no previous quantified water.
  Locusts/grasshoppers p206 prefer grain/seeds in lush warm habitat.
  Desert accounting scope is **not** a permitted placement; suitable
  warm plants and seasonal insect development must be certified geographically.
* Existing R9 freshwater accessible surplus 1,594.958 t/year (197.757 t
  direct fish rows; 1,397.201 t applied to a portion of bullywug wet-food
  proxy, primary p34 fish/game). Fish alternative is only the quantity
  actually available; remaining bullywug food is held. Additional direct
  freshwater/cold marine wet fish 65.678/27.197 t/year; protected recruitment,
  mortality and competition retained. No generic terrestrial fish diet
  or fishing/export credit. Old R9 allocation and productive faces
  preserved; surplus harvested once before expiry. Source habitat/feeding
  mode and spatial access to each producer remain provisional.

An inherited reference-only forage obligation of 8,607,300 t/year (140
annual rows) still exists in the ledger, **not additive** to selected prey
branches. Selected support has no finite unmet rows but 72 annual unknown
housing-material rows. Mandatory residual index has 3,873 finite unmet and
936 unknown rows; rows are accounting entries, not a denominator for
overall feasibility. Exact unknowns retained.

## Conditional producer results (two identical seasonal cycles)

| Bookkeeping locality | New support humans | New support cattle head-equivalents | Exclusive land km² |
|---|---:|---:|---:|
| Other forest | 21,247 | 106,617.1 | 11,295.444 |
| Cold land | 49,949 | 259,898.5 | 27,811.634 |
| Desert label, warm field required where indicated | 15,544 | 19,946.3 | 2,595.453 |
| Mountain | 168,062 | 793,608.0 | 85,704.160 |
| Wetland | 4,646 | 2,175.4 | 2,167.165 |
| Total | 259,448 | 1,182,245.2 | 129,573.857 |

New resident age cohorts are integer; support cattle stage quantities are
head-equivalents, not yet integerized individual assignments. Adult work
intervals nonoverlapping; no captive or child labour, no borrowing other
region workers. With R6/R11 groups the candidate contains 724,060 additional
conditional support humans. For every new producer, crop land includes
rotation, and pasture, water catchment, housing and timber are separate
parcels. LP includes harvest window, pulse, cereal, oilseed, seed/raw/food
banks, hay and storage loss, traction, own food, water, wood, building
repair, labour, and livestock stage replacement; no opening stock treated
as inexhaustible annual harvest. External hay charged to conserved hay
bank and harvesting/transport labour. Regional yield alternatives reuse
R11 rates, with 80% crop/forage rates in cold/mountain/dry scopes:
1,100/700/450 kg per planted ha cereal/pulse/oilseed (880/560/360 reduced),
60,000 kg dry forage/km²/year (48,000 reduced); 5% movement loss;
360 kg freight per worker-day. These are scenario analogues not verified
historical regional yields, nor proof of local cart, winter storage,
nutrition, actual eligible breeding populations, housing or opening capital.
Feasible support birth-cohort threshold bracketed analytically,
then 15% workforce margin replayed; not a minimum area optimization.

Fish column | Added area (km²) | Oxygenated depth (m) | Productive depth (m)
---|---:|---:|---:
Temperate freshwater | 11,694.900 | 15 | 10
Cold marine | 2,075.503 | 80 | 50

Area is determined by worst-quarter **accessible harvest**, not total
water: `A >= max_q(D_q/[min(0.8 Z * 0.06, cap) * s_q * 0.40 * a_q * 0.65])`.
Z=10,000/20,000 kg plankton/km²/year, gross recruitment cap 600/1230,
35% competing consumers and 25% core replacement, 65% edible conversion,
seasonal shares 15/35/30/20%; access .30/.65/.80/.50 or .35/.65/.70/.45.
Two no-carry cycles via R2 phase verifier (13 within-quarter pulses);
core density 1,000/1,400 kg live/km², oxygenated peak cap 0.0001 kg/m³.
Productive volumes 116.949 and 103.775 billion m³ respectively; depths/
seasonal accessibility and stage composition are not site evidence.
Half access/productivity implies twice this no-carry necessary area.

## Specialized mechanisms: native units only

* Aerial servant, one native Elemental Air identity: MM p101 requires
  home-plane wind at least monthly. Conditional finite 25-day event
  schedule over 730 days (30 events, cyclic gap <=25 days), no imported
  Prime wind or planetary area. Wind occurrence/strength/volume and access
  not certified; no event ledger credit until those conditions are met.
* Galeb duhr p122 ten individuals: 40–60 meals/year; 73-day schedule gives
  100 meals over a 730-day horizon (within 2–3 month source cadence).
  Opening compatible rock mass must be at least 100 times unknown
  mass per meal for that horizon. No geological renewal inferred. Source
  p367 depleted xorn pockets become inhabited, not renewed ore; xaren
  enchanted metal throughput and mineral rates remain unknown.
* Thought-eater p341: six, 432 PSP/day, 157,680/year; at 5 PSP per absorbed
  spell level, comparator 86.4 spell levels/day, not universal magical
  production. At net recoverable 1/5/10/20 PSP/day, distinct compatible
  donors >=432/87/44/22 respectively. No verified donor intervals,
  recoverable surplus, route or consent/compatibility certificate. Brain
  moles, mists, gauth, mudmen, constructs and fungal feedstock retain V120h/m
  requirements in their native units; no ordinary-food substitutions
  without rate and source equivalence. No mandatory individual is food,
  host or renewable donor by default; no demographic attrition credit.
* Literal illithid renewal exception under approved conventions is
  not a supply mechanism; exact opening census and humanoid flesh/brain
  requirements still held, no biological invention. Separate owner-region
  budgets unchanged.

## World comparison and next constraints

V120s 5,895,950.764 → V120t **6,039,295.024 km²**, +143,344.260 km²
(+2.431%), equivalent radius 693.247 km, separate Limbo 459,767.337 km².
Surface composition land 5,572,234.522; marine 420,788.640;
marine reserve 3,602.728; freshwater 42,669.135 km². Separate existing
subsurface cross-section 0.0001801 km² (not usable volume); all other
planar/subsurface unknowns remain, not zero. New surface is conditional
production footprint, not geometric accommodation, minimum, or feasible
upper bound.

**Remaining blockers, in order of dependency:**

1. Diet/source/identity (not just freight): specialized humanoid-flesh and
   brain proxy, unknown renewal/resource mechanisms, remaining ordinary
   diets such as elves (~1,669 t wet), bullywugs (~1,237), manscorpions
   (~555), ogres (~471), kuo-toa (~403); dry forage proxies for jermlaine
   (~588), tasloi (~578), death dogs (~461) and others are unadjudicated,
   not all literal herbivory. Mixed Githyanki/Githzerai residuals on
   other planes and giant terrestrial fish proxies remain source/location
   questions. Myconid dry substrate and fungal ecology not solved with
   generic feed. For 936 mandatory unknown rows, obtain quantities and
   compatible production/identities or explicitly hold.
2. Geography/freight: all numerical producers already in V120s/t,
   including newly charged 9,150 t/year forage transfers, 129,574 km²
   separate land, 13,770 km² water columns, local carts/Limbo, source warm
   temperate sahuagin, cold freshwater, hippocampus, cave water/air and
   other constraints. Need exclusive feasible parcels and local access,
   road/water routes, seasonal throughput and water/climate/soil
   compatibility, not more arbitrary area. Account for protected
   mandatory animal renewal, integer support stages, household housing,
   wildlife compatibility and underground access while placing.
3. No final M3 pass yet. No historical re-gate or M4 until actual
   outstanding resource and physical constraints are reconciled; literal
   source-impossible renewal exceptions are separately approved and not
   a claim of indefinite persistence. Do not invent mandatory resilience
   to a 20% shock. Candidate parameters/areas remain reversible.

**Verdicts:** Accounting PASS; local conditional periodic balances PASS
(5 agricultural and 2 additional/reused aquatic scopes); global periodic
resource feasibility FAIL, opening physical accommodation UNVERIFIED;
literal illithid closed persistence excepted only as explicitly approved.
