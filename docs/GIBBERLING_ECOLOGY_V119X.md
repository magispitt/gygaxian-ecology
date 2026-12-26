# V119x — M3 Prompt 9: gibberling ecological feasibility

**Status: conditional infeasibility diagnosis, not a passing forest.**
The V119w opening census and V119p.1 area remain unchanged; no ecological
support population, shared resource or area credit is granted. Read
[GE-RESOURCE-1](RESOURCE_LEDGER_SCHEMA.md) and
`research/reconciliation/v119x_gibberling_ecology.json` (hash-linked
seven mutually exclusive scenario files, inputs and source IDs). Stop
before Prompt 10; the full M3 integration/regression gate is deferred.

## Acceptance

1. Common resource schema, units, stable IDs, provenance/uncertainty,
   dependencies, access, stocks, transfers, conversions, demand and
   conservation, with an actual deterministic fixture and negative tests
   **before** full-census modelling. Completed.
2. Verify the V119w pool and all 361 Option A membership certificates
   (40 to 400, 79,420 individuals, no overlap), the unchanged inherited
   reference area and source obligations. All 13 V119w alternatives
   retained; none changes this profile. No census or geography rewrite.
3. Reproduce V119k species model and all ten historical V119m spatial
   results exactly, preserve historical failure. Completed.
4. Reuse the V119m kernel, add dynamic per-patch prey recruitment,
   survival, growth, loss, actual harvest, depletion, competition and
   fragmented access; test at small scale, diagnose reference failure
   before limited alternatives; ledger all periods, all herds and
   separate resources with no double credit. Completed.
5. Either verify a conditional passing candidate or specify quantitative
   necessary changes and limitations. Seven new screens failed; diagnosis
   below, no ecological proof even if a conditional test were to pass.
6. Targeted Python and Node tests; report actual failures, handoff,
   coherent commit and verified SHA. No full M3 gate for this prompt.

## Provenance and assumptions

Authorized AD&D 2e Monstrous Manual third printing (1994), TSR 2140,
p149 (PDF p152), matching registry SHA256
`3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977`.
Fresh **extracted prose** review only, not fresh original image
inspection. Inherited V19 statistical image evidence retained. Carnivorous,
apparently indiscriminate feeding, including fallen herd members; randomly
moving, predominantly nocturnal herds, dense forest and subterranean
passages, daytime burrowing, bright-light/fire exclusion. Procreation
explicitly unknown. No ordinary natal rate, cannibalistic replenishment,
human/catalogue prey, underground food or food import assumed. Existing
unknown source obligations remain; keeping the mandatory herds alive in
the simulation despite deficits is a feasibility test, not a survival
prediction. No reproduction or starvation feedback for gibberlings.

V119i's illustrative 45 kg adult-equivalent mass, 1.25 activity factor
and 15.6825 MJ/day are retained, 75,768,123.79 kg edible animal food/year,
or 2.620929 kg/individual/day over V119m's 364-day model year. Intake
±25% is a sensitivity bracket, not a measured confidence interval.
V119k's red deer, wild boar, roe deer, European bison, moose, bank vole
and yellow-necked mouse population analogues are retained: stage
survival, female recruitment, mass, rodent seasonal target/recruitment,
30/20/20/30% ungulate predation schedule, 70/80% predation share,
65/80% edible and 35/10% focal predator share. None is fitted gibberling
biology. Prior source references are in V119k. Fresh search retrieval
of [forest herbivore spatial heterogeneity](https://elifesciences.org/articles/44937)
and [Białowieża wolf kill rates/species selection](https://ibs.bialowieza.pl/g2/pdf/1356.pdf)
supports distinguishing heterogeneous, species-specific prey supply and
competing predation; neither supplies gibberling physiology, catch success
or local forest vital rates. No new measured analogue parameters inferred.

The exact V119w mandatory pool `ENCOUNTER/V6A001:encounter` is assigned
provisionally to the `surface:anchor:temperate_mountains` census site,
whose historical host face is mountain_north. Food reservation is
`surface:face:gibberling_forest` in forest region, a separate face.
This simulation **conditionally places the herds inside the food parcel
for the test**, with no actual transfer, access, cave volume, burrow
capacity or census reassignment. No actual forest anchor route verified.
The V119w unresolved partitions (1,268 overlapping index records globally)
and 13 alternative scenarios remain hash-linked; no overlay to the other
profiles and owner human/illithid/grimlock stocks.

## Historical diagnosis (V119j–m)

V119j's reference annual-only area 665,247 mi² becomes 831,559 mi²
under no seasonal carryover; V119k species-stage reference annual-only
713,396, seasonal 900,281 mi². V119l's accessibility screen adds area
in inverse proportion to accessible fraction. V119m's rounded grid
had exactly the same 361 herds and 75.77M kg demand, but all screens
failed (actual exact replay; results are historical, not overwritten).

| V119m screen | Normal yearly food fraction | Worst assessed herd-quarter | Pass |
| --- | ---: | ---: | --- |
| baseline narrow | 45.75% | 16.03% | no |
| baseline wide | 65.73% | 21.44% | no |
| expanded wide | 74.54% | 27.76% | no |
| fast wide | 87.85% | 44.55% | no |
| fast wide repeat | 87.54% | 38.06% | no |
| fast fragmented | 59.73% | 2.58% | no |
| fast short window | 56.97% | 24.04% | no |
| fast long window | 95.44% | 53.91% | no |
| expanded shock | 87.18% | 22.87% | no |
| large shock | 91.75% | 25.59% | no |

V119m local-bound reproduction: a narrow two-step search, 30-day
opportunity window and normal weakest quarter can access at most 3
fully stocked 100 km² patches/day (803.44 kg), making 94 herds inherently
too large for even this optimistic daily ceiling; in worst shock 235
herds exceed it. Under fast wide 7-day window in shock 181 herds exceed
the optimistic ceiling. Historical blocked-mask component result has
171 components; 132-member herd in one patch had only 2.58% of its spring
demand in potential supply, 71-member herd in 11 patches 52.77%.
Random walk, local depletion, expired edible opportunity, unequal group
needs and disconnected habitat, rather than annual production alone,
drive failure. These are conditional model bounds, not actual geographic
fragmentation or published mobility.

## New V119x coupled seasonal prey/access model

Reuse historical deterministic xorshift random grid movement and shared
patch opportunity buffer, adapted with explicit census sizes, exact
inherited area (153x153 slightly resized ~100 km² patches, finite
non-wrapping square) and per-patch biological renewal. Two or four
cardinal attempted steps/night, plus adjacent patches, random order,
same daily shared quota; all groups remain fixed. No assumed
directed foraging or perfect real detection: **accessed quota is
optimistically captured at 100%**, so real chase/injury/refuge costs
are not modelled. Random blocked patches represent habitat fragmentation,
not calibrated climate or real topology.

V119k survival and recruitment projections are evaluated locally:
ungulates transition annual cohorts at the winter boundary, with
growth/birth mass separated from natural mortality and seasonal
surplus split 30/20/20/30%; rodents update quarterly with the inherited
density feedback and recruitment factor. This is a timing simplification
for ungulates, not measured seasonal reproductive physiology.
Surplus ahead of next target is partitioned into protected competing
predator removals, other mortality and focal quota. Actual capture
converts raw live mass to edible mass using inherited fractions,
proportionally across available species/cohorts (uncalibrated prey
selection). Unused animals are not automatically killed: unharvested
live surplus can remain up to 1.1x target and flows into subsequent
cohort transition; excess density turnover/emigration has no food
credit. No immigration. No drawing down target stock solely to feed
gibberlings; natural recruitment stress may reduce stock below target.
Opportunity expiration is **not** death or stored carrion. Seasonal
biomass conservation is checked per patch and region; one raw prey mass
debit and one edible allocation per harvest. The nonphysical quota
account cannot satisfy physical consumption.

Quarterly expected analogue counts are continuous model quantities;
at reference end of first assessed year approximately 33.7M ungulates
and 10.42B rodents. These are not literal integer demographics,
reconciled catalogue identities, or added global census. The V119k
forage proxy (2% ungulate, 10% rodent mass/day dry forage, midpoint
season biomass) is 12,510 kg dry/km²/364-day year on active reference
patches vs assumed ceiling 15,000; seasonal forage production and capacity
remain unknown, with explicit dependency. No other predator receives a
catalogue/area allocation of protected prey. No simulation of real
prey movement between patches, vegetation/mast, weather correlation,
gibberling mortality, underground route or reproduction. The bounded
model is more detailed than V119m but far from ecological proof.

## Results — seven independently assessed alternatives

One warmup model year followed by one assessed year, except the two
consecutive 25% recruitment shocks (two assessed years). Never sum
scenarios. All counts preserved. First reference run diagnosed systemic
access failure before these limited alternatives; no long expensive
search after failure.

| Scenario | Forest factor | Annual fed (first assessed year) | Worst herd-quarter | Worst quarter quota/demand | Pass |
| --- | ---: | ---: | ---: | ---: | --- |
| Reference: two steps, wide, 30d, all active | 1 | 62.83% | 23.02% | 113.28% | no |
| Faster four steps | 1 | 74.00% | 26.59% | 111.19% | no |
| Faster, 25% blocked | 1 | 49.37% | 1.25% | 84.75% | no |
| Faster, two consecutive recruitment shocks | 1 | 63.59% | 11.81% | 78.60% | no |
| Faster, half focal predator share | 1 | 43.36% | 12.89% | 52.07% | no |
| Faster, 25% lower assumed intake | 1 | 84.57% | 39.05% | 150.64% | no |
| Faster, double area | 2 | 84.19% | 46.06% | 233.75% | no |

Recruitment shock worst assessed **year** = 61.28%; fragmented scenario
97 components, with 18 occupied-component/season production deficits.
An isolated 271-member group could only access 1.80% of its first
assessed winter quota requirement even at perfect capture. The baseline
worst herd is size 328 (spring), only 23.02% fed, and only 40.92% of
herd-days fully fed in the weakest quarter. Even doubling area retains
large group shortfalls. Half focal share isolates competition:
49.68M kg annual quota <75.77M kg demand, even before movement.

## Quantified necessary changes, not sufficient bounds

Reference exact area 900,280.664841 mi² (2,331,716.217904 km²) remains
a reservation. The first assessed reference year has:

| Quarter | Required kg | Potential kg | Harvested kg | Necessary capture at frozen quota | Actual capture |
| --- | ---: | ---: | ---: | ---: | ---: |
| Winter | 18,942,031 | 30,680,041 | 12,984,426 | 61.74% | 42.32% |
| Spring | 18,942,031 | 21,457,420 | 10,269,317 | 88.28% | 47.86% |
| Summer | 18,942,031 | 25,060,460 | 11,479,221 | 75.59% | 45.81% |
| Autumn | 18,942,031 | 30,590,509 | 12,873,557 | 61.92% | 42.08% |
| **Annual** | **75,768,124** | **107,788,429** | **47,606,521** | **70.29%** | **44.17%** |

At fixed actual harvest, at least **28,161,603 kg/year** additional
accessible edible food is necessary (and distributed to the correct
herds/seasons); realized harvest needs +59.16%, annual captured share
+26.13 percentage points, spring +40.42 points. The worst herd needs
4.34x its realized spring food. These are frozen-output necessary
thresholds, not independent changes or a formula predicting success.
Alternatively changing actual route connectivity/patch survival, capture
frequency and renewable prey production must satisfy every seasonal and
daily herd constraint. Do not assume targeted movement contrary to
source or invent food imports; a change in route behavior/source
interpretation requires appropriate evidence or owner direction.

Under V119k fixed yield, before movement, area lower screens:

| Accessible fraction | Annual-only forest mi² | Normal seasonal forest mi² | Worst shock seasonal forest mi² |
| --- | ---: | ---: | ---: |
| 100% | 713,396 | 900,281 | 1,663,109 |
| 90% | 792,662 | 1,000,312 | 1,847,899 |
| 75% | 951,194 | 1,200,374 | 2,217,478 |
| 50% | 1,426,792 | 1,800,561 | 3,326,218 |

Normal V119k total annual opportunity 95.62M kg but weakest
quarter exactly 18.94M. Worst historical shock min quarter only
10.25M kg at reference; perfect access requires at least 1.8473x
forest area (+762,828 mi²) or equivalent change to sustainable seasonal
yield, holding all other assumptions fixed. This is a necessary
conditional production bound only; even the historical 4x shock
screen failed distribution, and the new 2x screen failed. New
shock scenario's own worst seasonal quota needs at least 1.2723x;
fragmented 1.1800x, competition 1.9206x, **before distribution**, and
component-specific deficits persist. No new minimum area estimate.

V119p.1 reference unchanged: 2,052,523.6564623385 mi² surface
(land 1,966,994.471486, marine 84,954.028362, freshwater 575.156614;
marine reserve 1,391.020869 mi²), equivalent radius 404.15 mi. Replacing
only forest with double area *would* give 2,952,804.321303529 mi²,
but that scenario failed and is not adopted. No other M3 resource
demand, no census reduction or resource/area credit.

## Reproduction and limitations

Run from repo root:

```sh
python scripts/validate_catalogue.py
node scripts/test_resource_ledger.mjs
node scripts/test_gibberling_prey_v119x.mjs
node scripts/v119k_forest_model.mjs
node scripts/v119m_spatial_forest.mjs
node scripts/validate_scoped_requirements_v119o.mjs
node scripts/compile_mandatory_census_v119w.mjs
node scripts/compile_gibberling_ecology_v119x.mjs
python scripts/validate_gibberling_v119x.py
```

The normal compiler performs exact artifact comparison, `--write`
regenerates intentionally; `--only reference` isolates one scenario.
Independent Python test verifies 7 scenarios, 60 seasonal ledgers and
21,660 herd-period allocations incl warmup, with residuals below
0.003 kg at regional arithmetic scale; patch residuals below 0.000001
kg. Historical 10/10 exact reproducibility is a passing test, historical
10/10 feasibility failures and new 7/7 feasibility failures are actual
negative model results. Shared ledger tests and fixture are synthetic
reproducibility checks, not empirical confirmation. Full M3 integration
and regression reserved for end of milestone; Prompt 10 not begun.
