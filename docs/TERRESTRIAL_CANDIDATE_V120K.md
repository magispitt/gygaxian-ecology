# V120k — M3-R3 conditional terrestrial prey candidates

## Decision and acceptance

Scoped accounting and independent replay PASS; **global ecology FAILS;
physical accommodation is UNVERIFIED**. Tested V120d/V120g/R1 branches
without changing V119w, the V120h active ledger, V120j marine candidate,
owner stipulations, permanent Option A or any historical failure. R3
requires seasonal access, finite forage, stage renewal, group identity,
and conserved stock over two years; the three local candidate branches
satisfy these *under the explicit parameters below*. No area, resource,
or owner-policy credit. This is not an adopted world arrangement.

| Producer | Existing reservation (km²) | Conditional result |
|---|---:|---|
| Gibberling forest | 2,331,716 | Existing production fails; bounded favourable mix fits this area only with revised seasonal plant supply and strong local access |
| Wemic grassland | 378,595 | Productive V120g branch closes with explicit conditional density regulation |
| Free-wild producer | 115,028 | Existing forage/area combination fails; conditional minimum 141,074 km² |
| Other regional wild food | No verified local producers/routes | 32,396 t/year unresolved; no borrowed supply |

The manifest is `research/reconciliation/v120k_terrestrial_candidate.json`
and the GE-RESOURCE-1 output and eight-quarter witness are
`v120k_terrestrial_candidate_ledger.json.gz` and
`v120k_terrestrial_candidate_replay.json` in the same directory.
Inputs are hash-linked; all historical branches remain separate.

## Evidence and assumptions

* Authorized AD&D 2e Monstrous Manual (1994 third printing), verified
  SHA-256 in manifest: printed pp. 149, 243, 357 (PDF pp. 152, 246, 360).
  Fresh text extraction, not fresh image adjudication. Gibberlings are
  voracious carnivores, move in groups at night and shelter by day,
  inhabit subterranean areas; reproduction remains unknown. Wemic
  carnivory, prides, hunting, territories, 1–3 cubs after ten months and
  three-year maturity are source facts; herd animals eat plants and
  migrate. No source fixes numerical food/energy, speed, prey sizes,
  support prey fertility or capture efficiency.
* Use V120d favourable mosaic deer/rodent cohorts and V120g productive
  ungulate cohort branch, not their failed reference alternatives.
  Their body masses, stage transitions, edible yields, competition and
  rations are analogue-based provisional parameters. No lower predator
  ration, additional fertility or reduced protected stock to make
  this replay pass. See prior reports for live mass and diet evidence.
* Jędrzejewski et al. (2002), [Białowieża wolf predation](https://ibs.bialowieza.pl/g2/pdf/1356.pdf):
  mean 0.513 ungulates/pack/day and 4.4 wolves/pack suggest about
  0.116 kills/wolf/day. A comparator, not a gibberling calibration.
  Candidate 0.08 large kills/member/night cap; separate small-prey cap
  30 captures/member/night, 0.016 kg edible per small capture analogue.
* [Rodent seed caching study](https://pure.rug.nl/ws/portalfiles/portal/112115792/Chapter_5.pdf)
  supports considering finite mast carry, not precise storage rates.
  Selected 75% per-quarter retention, two-quarter age expiry, bank
  cap 25% annual gross mast, browse not carried are assumptions.
  Plant production means dry edible browse/mast available before
  season and access losses, not total vegetation productivity.
* [Sinclair et al., wildebeest density dependence](https://pubmed.ncbi.nlm.nih.gov/28310675/)
  and [NASEM on population regulation](https://www.nationalacademies.org/read/10328/chapter/6)
  establish plausibility of density-dependent mortality. They do not
  establish this world's local age-specific survival or carrying
  capacity. The imposed feedback below is a conditional requirement,
  not a calibrated population response. No starvation inference from
  a fully fed cohort, no harvest credit from this extra loss.

## Analytical and deterministic method

For each prey stage and quarter compute opening live stock plus
surviving/recruited/growing animals less natural mortality; preserve
scheduled closing age/sex stock. Cap sustainable harvest by surplus
and stage count, reserve competing predators, then multiply eligible
focal quotas by within-parcel access. For food,
`need <= min(accessible_kg, capture_cap * days * group * edible_yield)`
summed across independently conserved prey classes. Allocate each
group a disjoint parcel; no mandatory encounter animal is consumed.
All surplus not taken by predators is explicitly assigned extra
density-dependent loss: for postharvest stage count N and scheduled
closing stage K, required additional fraction max(0,N-K)/N.
No energy, carrion, dispersal, or destination credit for that loss.
A stage deficit cannot be offset by surplus of another stage.
This is a calibrated stationary-cycle condition; if real survival fails
to respond accordingly, the witness no longer closes.

Charge peak pre-harvest live prey mass for the entire quarter in
forage demand (conservative; no instant removal credit), plus mandatory
grazer requirements where applicable. For each plant lane/time/age,
opening + gross = inaccessible + loss + edible use + expiry + closing.
The small linear program minimizes gross annual browse and mast under
finite storage, age expiry, seasonal availability and exact periodic
closure. Existing-ledger engine and explicit local interval checks
enforce unique production/harvest, no transfers, and periodic stocks.
Two 365-day cycles repeat the deterministic plan, not a stochastic
claim about actual long-run resilience.

## Gibberlings

79,420 in 361 disjoint herds; 45 kg analogue, 2.613748 kg edible/day
(~15.682 MJ/day), 75,768.124 t/year. Favourable mosaic retains the
V120d 1.25 ungulate / 0.65 rodent target multipliers and 1.5 focal
allocation multiplier. At 65% eligible local quota capture, prey-only
minimum area is 2,161,928 km² (spring binding). All herds meet demand
in the replay, but forage and spatial assumptions remain binding.

| Quarter | Large edible kg/member/day | Small edible kg/member/day |
|---|---:|---:|
| Winter | 2.614 | 0 |
| Spring | 2.450 | 0.164 |
| Summer | 2.450 | 0.164 |
| Autumn | 2.614 | 0 |

Large captures 0.0605–0.0646/member/night; small 8.79–8.83 in spring/
summer. The largest 400-member herd needs ~24–26 large and ~3,500
small captures/night in applicable seasons. This is a major hunting
effort assumption, not a source guarantee. A 92-cell, 4×23 closed
adjacency loop per herd visits 91/91/91/92 distinct local cells per
quarter; maximum centre spacing 11.30 km within a 20 km/night
conditional movement budget. With 33,212 hypothetical daytime refuges,
each must hold its full herd. Largest herd 11,744 km² parcel, ~127.65
km²/cell. Capturing 65% of local quota on a night requires a broad
search/access footprint (illustrative uniform strip ~9.54 km wide
after centre travel); actual terrain, nocturnal movement, refuge
availability, prey concealment and access remain unknown. Loop is a
favourable deterministic witness, not mapped territory or a prediction
of random wandering. No cave food/extra area credited.

| Plant condition | Gross dry kg/km²/year required |
|---|---:|
| Inherited 30,000, 20% mast | FAIL |
| Fixed 20% mast, finite storage | 66,389 |
| Free split, no carry | 50,383 |
| Free split, finite mast storage | 39,452 |
| Selected finite-storage candidate (+5% lane margin) | 41,425 |
| Lossless two-quarter carry in both lanes (ideal diagnostic) | 29,121 |
| Mast retention 50% / 90% | 41,765 / 37,905 |
| Smaller mast bank (10% gross) | 42,057 |
| Separate limited hypothetical browse carry | 34,567 |

Selected mast share 33.66%; 27,482.8 browse + 13,941.7 mast dry
kg/km²/year; maximum opening mast bank 2,878.34 kg/km², produced in
preceding cycle. Each quarter explicitly tracks loss and expiry. The
selected production rate (414 kg dry edible material/ha/year) is a
conditional ecological requirement, not measured regional productivity.
At fixed density and plant assumptions, merely adding area cannot
repair the per-km² forage deficit. Different densities would be a
different branch. Minimum 39,452 is for this feeding/stage model,
not a universal minimum. Forest maximum required additional local
quarter-stage loss ~15.82% (rodent; ungulate ~3.27%), uncalibrated.

| Alternative (exclusive) | Annual edible deficit at reservation (t) | Prey-only area bound (km²) |
|---|---:|---:|
| Selected 65% access | 0 | 2,161,928 |
| 60% access | 83.66 | 2,342,089 |
| 50% access | 5,017.91 | 2,810,507 |
| 80% access | 0 | 1,756,567 |
| 10% recruitment reduction | 568.39 | 2,404,053 |
| 25% recruitment reduction | red deer stage replacement fails | no area remedy at fixed stage rates |
| +25% competitors | 10,375.64 | 3,214,525 |

Other forest, mold woods, tropical island and volcanic faces retain
V120i necessary bounds and V120h holds. No credit from them to
gibberlings, nor claim of mold/host/crop feasibility.

## Wemics

12,480 in 240 disjoint prides of 52. Adult-equivalent 46/pride and
7.5 kg/day preserved: 30,222 t edible/year. Existing V120g productive
11.2 head/km², 95% adult survival, 85% maturation, 0.6 recruit/female,
75% edible and 75% focal allocations retained. Eight tribes of 30
prides, each 1,577.48 km² conditional independent parcel; use inherited
seasonal local access fractions and tribe/pride modifiers. No mandatory
buffalo or antelope harvest. Peak known live biomass 2,742.39 kg/km²
(includes 294 buffalo + 294 antelope in applicable tribe) vs 4,500
screen; 3,000 diagnostic also passes known stock, not unknown grazers.
Peak-adjusted forage requirement 90,750.75 dry kg/km²/year vs selected
100,000; two cycles close. Food-only minimum 364,861 km² at equal tribe
areas. Actual migrations and forage/weather not verified.

V120g productive branch's unexplained surplus becomes explicitly
required extra stage mortality 63,028.59 tonnes live/year; maximum
local stage-quarter fraction 4.94%. If feedback absent or half-strength,
first-cycle residual +63,029 or +31,514 t; no stationary closure.
No claim that disease/predation actually delivers these losses; test
density response with real habitat parameters before adoption.

| Alternative (exclusive) | Annual edible deficit (t) |
|---|---:|
| 10% recruitment reduction | 2.52 |
| 25% recruitment reduction | 66.26 |
| Migration disruption | 5,003.84 |
| +25% competition | 7.02 |
| 75% forage productivity | 326,129 t dry forage deficit |

## Regional food

Free-wild 2,510.241 t annual demand; reference 3 support head/km² and
40,000 dry forage kg/km²/year leave 742.652 t annual edible shortfall.
At reference density, minimum seasonal area 243,881 km². Joint density/
area bound at unchanged vital rates is 141,073.948 km² with 5.18624
head/km² (731,644 expected heads). At the existing reservation,
6.36059 head/km² is needed for seasonal food and would require
49,057.42 dry forage kg/km²/year; this is not supplied by 40,000.
Conditional minimum adds 26,046.337 km² (22.64%), with binding winter
forage and no buffer. This larger conditional branch alone is replayed;
no authorization or verified placement.

Other recipients remain explicitly unmet, no long-distance imports,
no forest or wemic quota sharing. Independent seasonal local area
bounds at reference density (not reserved land, not a sum, no proof
of suitable terrain):

| Recipient | Conditional producer km² |
|---|---:|
| Free farm | 37,502 |
| Orc city | 661,946 |
| Mountains | 772,949 |
| Cold settlements | 449,056 |
| Unassigned | 1,143 |
| Urban | 1,196,786 |
| Wetland | 28,039 |

Import alternative would require ~511,521 known worker-days on top of
~1.632M agricultural freight days against ~819k available all-task
days; unassigned path still unknown. Use existing route ceilings,
including competing crop freight; no independent labour/land credit.
Physical overlap with agriculture must be reconciled later; no new
global reservation or producer credit. Do not sum conditional areas.

## Replay and unresolved decisions (impact order)

833 scoped numerical rows/quarter met across eight quarters (6,664);
all 361 herds and 240 prides fed, minimum scoped group-quarter fraction
100%; stage, plant bank and live stock replacement check PASS.
74 other finite rows/quarter remain unmet (67 remote wild, 7
non-R3 crop/managed); 9 unknown diet rows/quarter preserved. 206
indexed holds, no mandatory stock consumed, no transfers; GE
maximum numeric mass residual ~0.000005 kg. This is a local
conditional scope, not full global resource coverage.

1. **Forest harvestable plant production and access** — measure/choose
   lane production and mast retention, prey surveillance and group
   effort; 30k productivity fails, 60% access already yields deficit.
   Retain conditional stronger branch only; never assume actual 65%
   local hunting success or physical refuge network.
2. **Prey stage regulation and resilience** — retain source obligations
   and protected stocks; estimate density-dependent survival, stage
   structure, and loss mechanisms before adopting the stationary
   target. Recruitment shocks and competing predators materially bind.
3. **Regional food routes/land** — establish compatible locality and
   productive habitat/transport allocations, particularly free-wild
   larger conditional area, cities, cold and mountain sites.
   R4 may reconcile competing agriculture resources; no R4 work here.
4. **Wemic seasonal forage/access** — validate movements/corridors,
   total grazers, viable forage and actual support-prey density;
   do not relax the 4,500 cap or grant mandatory stock as food.
5. **Source and owner holds** — unknown gibberling reproduction,
   unusual diets, remaining warm-forest mechanisms and physical
   accommodation still held; R1 and V120h decision register retained.
   No selection of mutually exclusive demographic/food alternatives.

## Reproduction (scoped, from repository root)

Python NumPy/SciPy required. Default compilers reproduce artifacts and
do not rewrite; `--write` explicit regeneration only. Use authorized
PDF path in place of "$PDF".

```sh
python scripts/compile_terrestrial_candidate_v120k.py
node scripts/test_terrestrial_cycle_v120k.mjs
node scripts/compile_terrestrial_candidate_v120k.mjs
python scripts/validate_terrestrial_candidate_v120k.py --source-pdf "$PDF"
node scripts/test_resource_ledger.mjs
node scripts/test_forest_trophic_v120d.mjs
node scripts/test_terrestrial_prey_v120g.mjs
node scripts/test_global_resource_v120b.mjs
node scripts/test_feasibility_envelope_v120i.mjs
node scripts/compile_feasibility_envelope_v120i.mjs
python scripts/validate_feasibility_envelope_v120i.py
node scripts/compile_terrestrial_prey_v120g.mjs
python scripts/validate_terrestrial_prey_v120g.py --source-pdf "$PDF"
python scripts/validate_forest_ecology_v119z.py --forest-v120d --source-pdf "$PDF"
node scripts/compile_forest_ecology_v119z.mjs --forest-v120d
node scripts/test_marine_cycle_v120j.mjs
node scripts/compile_marine_candidate_v120j.mjs
python scripts/validate_marine_candidate_v120j.py --source-pdf "$PDF"
python scripts/validate_catalogue.py
node scripts/validate_scoped_requirements_v119o.mjs
```

Scoped regression passed; historical V120d four failed branches
reproduced, V120g partial renewal and failed ecology retained, V120j
marine witness unchanged. Full M3 historical suite deferred to R7.
Stop after R3; R4/M4 not started.
