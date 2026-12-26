# V120c — M3 Prompt 13A: marine trophic chain, 2026-12-26

**Accounting gate passed; aquatic feasibility failed.** No M2 changes, new
area/production credit, physical placement certificate, or independent Twin
Peaks material. Do not start Prompt 13B or M4. Full M3 re-gate deferred.

## Acceptance criteria and evidence

1. Match the authorized primary PDF SHA and review the whale prose; identify
   requirements vs assumptions without changing V119w, including 810 killer
   whale adults and 72 calves in their existing pools.
2. Reproduce V119y and V120b unchanged; analytical mass balance precedes four
   two-year (eight-quarter) seasonal runs on unchanged areas. Verify age,
   biomass, renewable harvest, depletion, access and stock/flow conservation
   using the existing aquatic GE-RESOURCE-1 kernel. No opening-stock harvest.
3. Select exactly one mutually exclusive diagnostic branch for an updated
   global reference, with original stable IDs, source links, all census
   obligations and unrelated ecosystem flows preserved. Quantify remaining
   failure and stop before the next prompt.

MM2e TSR2140 (1994), PDF SHA256
`3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977`,
printed pp358–359 / PDF pp361–362: extracted prose reviewed; no new visual
page-image check. Printed p359 explicitly describes fish **and** warm-blooded
prey, including predation on other whales. It does not specify seals, a prey
species allocation, or a dietary percentage. The 10% mammalian energy share,
all supplied by seals, was historical provisional modeling, not an owner
decision. Fish-only is a zero-mammal lower diagnostic, not satisfaction of
the source diet; 1% mammal is a positive mixed sensitivity, not a measured
fraction or minimum source requirement. Do not count existing whales or
S0395 sea lions as available prey.

Modern analogues, not fantasy-world facts:

- [NOAA killer whale](https://www.fisheries.noaa.gov/species/killer-whale):
  resident fish diets, transient mammal/squid diets, Northeast Atlantic mixed
  herring and seal diets. Population specializations need not be identical.
- [Noren 2011](https://doi.org/10.1111/j.1748-7692.2010.00386.x): estimated
  prey energy 41,376–269,458 kcal/day across observed age/sex spectrum
  (~173–1,127 MJ/day). Inherited adult 93.1 kg/day at 5 MJ/kg = 465.5 MJ/day;
  calf factor .5 (846 adult-equivalents), sensitivity 60–150 kg/day (300–750
  MJ/day adult). These are provisional, not a fitted age/sex distribution;
  lactating females and calf milk costs remain unresolved.
- [Harbour seal DEB, Scottish Government](https://www.gov.scot/publications/developing-marine-mammal-dynamic-energy-budget-models-potential-integration-ipcod-framework/pages/7/):
  juvenile/adult annual survival pairs .79/.92 and .86/.96. Historical
  .75/.87 low branch cannot replace itself at fecundity .631.
- [Harbour seal population study](https://pmc.ncbi.nlm.nih.gov/articles/PMC12552807/):
  adult-female fecundity .631 (95% CI .574–.685) for one study population.
  [COSEWIC](https://www.canada.ca/en/environment-climate-change/services/species-risk-public-registry/cosewic-assessments-status-reports/harbour-seal/chapter-6.html):
  females typically mature near four years, fertility varies by age, local
  pupping season roughly one–two months. Combining rates from differing
  populations is a sensitivity, not an empirical local parameter set.
- [ICES 2022](https://academic.oup.com/icesjms/article/79/5/1583/6594656):
  inherited modeled regional 3.6 kg/head/day mean; [ICES 2002](https://academic.oup.com/icesjms/article-pdf/59/1/29/7545628/59-1-29.pdf):
  modeled juvenile/adult female 3.4–5.7 kg/day at specific prey energy.
  Stage mass/ration relation and nursing supplement are provisional; local
  diet energy, temperature, sex, seasonal body-condition cycling and pup
  ration are not measured. The 90 kg adult, 25/40/55/70 kg younger masses
  and 65% edible live biomass are inherited assumptions.
- [Houde & Rutherford 1993 table 3](https://www.waterboards.ca.gov/waterrights/water_issues/programs/bay_deltaflow/docs/exhibits/swrcb/swrcb_houde1993.pdf):
  broad shelf fish production about 15.48 g wet/m²/yr (15,480 kg/km²/yr),
  not harvest or a local universal rate. The inherited model's 1,536
  gross fish kg/km²/yr and upper 2,460 cap are conditional planning
  rates, not observations. Doubling flux and improved access are tested
  as a bounded favourable sensitivity, not assigned resources. [NOAA](https://oceanservice.noaa.gov/facts/light_travel.html)
  photic layer typically upper 200 m; local oxygenated depth independent.

## Mass balance and age identity

Total 846 adult-equivalents consume about 28,748 t/year fish-equivalent
(143.74 TJ/year) at 5 MJ/kg; 6 MJ/kg mammal edible (both inherited proxies).
At 10% mammal about 2,396 t/yr edible mammal; at 1%, 239.57 t/yr.
A closed support seal population with ages 0,1,2,3,4+ is separate from
catalogue populations. Per adult unit, births = 0.5 fecundity; previous
stage annual survival advances ages and adult survivors remain adults.
Pre-predation recruitment/annual adult mortality = 1.536 at reference;
no finite stationary harvest if <=1. Solve unique uniform predation
fraction to hold each stage stationary, matching V119n's adult yield
2.423 kg edible/adult/year. Adult-selective surplus is a separate
conditional comparison; not presumed orca hunting behaviour. No killing
existing mandatory whales or catalogue sea lions.

Reference adult direct fish ration 4.5 kg/day scaled by (stage mass/90)^.75,
age-0 28 milk days deducted and maternal extra ration charged (28 days
times one adult ration per pup; not calibrated lactation energetics).
Average 3.628 kg/day across model stages, near old 3.6 mean. Reference
1% seal support: 183,946 individuals, 98,859 adults, ~12,525 t live opening
stock and 243,560 t annual fish intake; 10% requires ten times these.
Actual harvest only if all stage stocks at least target and fish demand
fully fed. For each quarter, fraction days/365 advances including natural
mortality, births, growth, and harvest limited to actual stage surplus.
Unfed fraction scales advancing survival and births in an explicitly
uncalibrated stress bracket; do not interpret the decline as predicted
real mortality. Fractional staggered cohort replacement is optimistic
for seasonal breeders; true synchronized pupping/haul-out capacity and
food reserve or alternative prey access still need testing. Required
ration remains based on target opening stocks even after decline so
starvation cannot turn a failing budget into a pass. No independent
production credit for historical seal fish cost; one common fish stock.

For 44 analytical branches (four dietary shares × eleven cases):
reference adult-only harvest produces ~183,068 seals, 240,938 t fish at
1%; high survival uniform produces 63,530 seals, 84,581 t fish; low
survival has no positive surplus. Vary adult ration 3.6–5.4 kg/day:
194,848–292,272 t fish. Orca 60–150 kg/day: 118,547–296,368 seals,
156,966–392,416 t fish. Distinct whale context M2 alternative is separately
evaluated (positive 1% reference ideal fixed partition ~2.780M km²);
never added to reference. Analytic no-surplus cases retain unknown capacity.

## Four bounded seasonal tests, unchanged 214,739 km² warm water

| Branch (exclusive) | Opening seals | Seal fish t/yr | Ideal warm fixed 70:30 shelf/deep km² | Perfect-pooling annual lower bound km² | Gate |
|---|---:|---:|---:|---:|---|
| V119y historical (unchanged) | 1,839,459 | 2,417,050 | 8,885,986 | not evaluated | fail |
| 10% mixed, new stage feeding | 1,839,459 | 2,435,597 | 8,952,332 | 7,393,764 | fail |
| 1% mixed diagnostic reference | 183,946 | 243,560 | 1,292,791 | 943,886 | fail |
| Fish-only diagnostic | 0 | 0 | 1,292,791 | 236,261 | fail |
| 1% favourable | 58,592 | 60,735 | 215,465 | 143,406 | fail |

Reference 10% actually worsens slightly after age-rate audit. The much lower
1% branch is an assumption, not ecological discovery or owner decision.
The favourable branch also combines .86/.96 survival, .685 fecundity,
adult selective harvest, 3.6 adult kg/day, doubled warm plankton flux,
deep factor 1, protected competitor .15 instead of .35, doubled access
capped at 1. Native cold/freshwater routines and rates unchanged.
All ideal bounds ignore seasonal density/capture bottlenecks and spatial
connectivity; the pooled value even allows perfect sharing, unlike actual
migration. No added area authorized; no claim 215,465 km² would suffice.

V119y shared plankton flux allocated once (20% direct, 80% fish/squid
split), cap recruitment, remove 25% natural loss and competing predation,
conserve directional seasonal migration (5% smaller stock cap, 20% source
quota, stock floor/ceiling), convert live biomass to edible .65 fish/.85
squid, proportionally allocate once. Stock ceiling/floor limit net harvest;
access and production timing prevent annual gross yield from being
guaranteed food. Both plankton and fish/squid inputs use wet-mass units;
conversion efficiencies are provisional, not measured local trophic rates.

At inherited area (150,318 shelf + 64,422 deep km²), shelf opening
~420,889 t fish and 75,159 t squid, deep ~180,381 t fish and 32,211 t squid.
To hold assumed density targets at given volume density caps needs
oxygenated depth at least 28 m fish / 25 m squid. Reference shelf depth
100 m, oxygenated 80 m, productive 50 m; deep total 1,000 m, oxygenated
200 m, productive 50 m. Reference oxygenated shelf/deep volumes
12.025/12.884 trillion m³; productive 7.516/3.221 trillion m³. Deep total
depth provides no independent photosynthetic flux. Restricted .25 oxygen
analytic test increases ideal 1% fixed area to 5.171M km², pooling bound
3.776M. No measured bathymetry/productive depth/haul-outs; these are
conditional, not physical verification.

## Binding failures and minimum further work

Assessment year 2, 1% mixed reference: 69,633 t mandatory shelf fish, 60,947
t unmet (12.47% met); 243,560 t seal fish, 213,177 t unmet (12.47% met);
240 t mammalian prey unmet (zero renewable harvest); 7,215 t deep fish,
2,254 t unmet; 28,131 t deep squid, 25,014 t unmet (11.08% met).
Shelf needs at least 2,084 kg edible fish/km²/yr vs 399 ideal renewable
(reference ratio 5.22); deep needs 437 kg squid/km²/yr vs 72.53 (6.02).
Even fish-only leaves 30,851 t shelf fish and 25,014 t deep squid deficits.
The giant-whale 150 ft assumption (and its 100/400 ft historical
alternatives) strongly determines deep squid; do NOT alter M2 count.
Reference local no-transfer seasonal ideal bounds shelf fish 2.172M km²,
deep squid 1.842M km² before density depletion; not additive or sufficient.

Favourable branch: annual ideal local shelf fish requirement 867 vs
959 kg edible/km² capacity; deep squid requirement 436.67 vs 435.20
(~95 t/yr ideal deficit even before access). Actual fish deficit 10,923
t (5,834 mandatory + 5,089 seal), worst winter ~9,016 t; deep squid
16,870 t below demand (40.03% met), worst autumn ~5,350 t; all 239.57 t
seal edible demand unmet. Without transfer/storage, conditional seasonal
ideal shelf fish area 225,855 km² and deep squid 153,482, vs existing
150,318 /64,422. A necessary but insufficient change at existing areas:
deliver 10,923 t additional accessible edible fish in deficient
quarters and 16,870 t accessible squid across the four quarters,
and achieve positive seal replacement every quarter sufficient for
240 t edible annual yield; these gaps are **not** extra harvest credits.
Full annual food or arbitrary area increases do not solve seasonal access
or restore depleted stage cohorts. No expensive simulations beyond the
four bounded runs.

Owner decisions / smallest next targeted work:
1. Approve a *diet hypothesis* (fish-dominant mixed, historical 10%,
   or another warm-blooded prey combination) and explicit giant whale
   diet/body-size/active fractions within source constraints. Neither
   1% nor adult-selective harvesting is settled.
2. Calibrate prey size classes, annual local fish/squid recruitment and
   losses, seasonally reachable shelf/deep patches and cold waters;
   ascertain whether mobile predators may use different parcels or
   stored prey. Test one seasonal balance with observed or bounded
   prey phenology, realistic fish/squid biomass turnover and genuine
   harvest-to-consumption route. No duplicate seal/whale prey credit.
3. Establish warm/cold compatible seal analogue habitat, breeding shore
   area/haul-out access, age/sex survival and prey energy. If replacing
   seals with other warm-blooded taxa, require an independently justified
   support-population renewable surplus; do not consume M2 mandatory stocks.
4. All prior aquatic unresolved constraints remain: cold freshwater no
   footprint, S0392 conflict, whale alternatives, marine reserve no credit,
   local oxygenated volume, reef/island/cave etc. Unknown diet and geography
   not zeroed; even fully fed warm branch would not pass global ecology.

## Integration and verification

Selected 1% mixed diagnostic is an explicit provisional testing assumption;
V120b original selection and all V119y runs intact. Use the existing
global compiler with `--marine-v120c` to replace precisely V119y role
(not append it), stable owner namespaces/physical lots retained.
1,173 mandatory pools, 693 profiles, 1,268 inherited obligation records,
70 support records, 38 exclusive face claims, 172 physical lots,
374 unique production events, 25,939 demands, 13,107 allocations,
572 conversions, 28 transfers. No changes to nonaquatic flows including
V119z/V120a/V120b-audit. Cold/freshwater footprint and inputs unchanged.
New reference's support-seal opening population is smaller, but still
conditional (not required minimum); alternative support stocks not added.
Historical 52 failed screens retained plus four failed V120c screens.
Global conservation accounting passes; global ecological gate failed.

Targeted read-only reproducibility:
```sh
node scripts/test_seal_v120c.mjs
node scripts/test_aquatic_v119y.mjs
node scripts/test_global_resource_v120b.mjs
node scripts/compile_aquatic_ecology_v119y.mjs
python scripts/validate_aquatic_v119y.py
node scripts/compile_global_resource_v120b.mjs
python scripts/validate_global_resource_v120b.py
node scripts/compile_marine_trophic_v120c.mjs
python scripts/validate_marine_trophic_v120c.py --source-pdf /path/to/authorized/MM.pdf
node scripts/compile_global_resource_v120b.mjs --marine-v120c
python scripts/validate_global_resource_v120b.py --marine-v120c
```
Note the full M3 gate remains intentionally deferred; no 13B/M4.
