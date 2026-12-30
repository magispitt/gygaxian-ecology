# V121d — M3-R22 demand calibration and constructive capacity solver

Parent ad351ae22ccca6321f3300c2b6cc634917b87fb8 (V121c). Separate conditional
candidate, not a change to V119w, V120h, Option A, owner stipulations,
approved conventions/exceptions, historical artifacts, 26M km², or 1 g.
Prioritize verisimilitude, playability, compactness.

## Acceptance and coverage

1. Exact 2,554 original ordinary residual IDs: 2,177 initially positive
   across 255 profiles. Keep old resource and amount, retyped energy,
   calibrated energy, source fields, pool/region/plane/season, compatibility,
   finite capacity bounds, credits, remaining and reason separately. No
   double count of historical or mutually exclusive demands.
2. Source-backed diet correction and bounded physiology precede production.
   Calibrate full inherited ration minus preserved prior supply, not
   residual as if full ration. Independently check unchanged parents.
3. Solve area, renewable prey and herd stock, seasonal food, hay, water,
   worker days and local access jointly; self-support added providers.
   Reject unavailable local parcels, insufficient paid time or unsupported
   mechanism. Record necessary comparators for every positive row even
   when not eligible for credit.
4. Replay scope and each independent support economy for eight quarters
   using GE-RESOURCE-1, independent Python conservation, identity, geometry
   and negative fixtures. **Accounting pass; global ordinary feasibility
   fails.** The native scheduler reserves compatible parcels in descending
   residual-energy order; it is a constructive heuristic, not a global
   optimum. Only evidence-eligible native/managed and stone-giant-trade
   channels are constructed. Many source/physical gaps still need
   mechanisms; no implicit supply or infinite magic.

`v121d_capacity_detail.json.gz` indexes the 2,554 rows; aggregates use
MJ, never sums of unlike food masses. 2,200 hold references, 17,353
nonordinary/unknown demand records (separate V120h/V120t, two-year
snapshots), and 416 physical/access references. These are **records,
not distinct newly unmet obligations or additive quantities**. Each
parent SHA, prior record ID, and snapshot/ordinal/hash is retained.
The original V121c specialized owner dependency is unmodified, including
literal replacement exception, zero eligible events, unknown tadpoles.
No new captive-human mechanisms or demographic-loss credit.

## Demand calibration

MM2E TSR2140 1994 third printing, verified SHA256
3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977.
Fresh extracted-prose review, not new page-image statistical transcription;
historical image checks retained. Printed p15 ordinary bats mouse-like,
large bats specifically carnivorous in prose despite omnivore table; p36
great cats carnivorous; p133 cyclopskin takes varied flesh/plants and
keeps goat/sheep herds, cyclops giant sheep; p145 stone giants only fresh
food, keep giant goats and trade for herd animals; p178 griffons prefer
horse-kind prey; p5 aarakocra hunt in mountainous territories. Retype
only named credible mismatches, preserve historical fields. No fish-only
assumption for terrestrial giants. Do not substitute generic prey for
specific host, blood, magic or live-specialty requirements. Other checked
prose pp34,57,153–155,215–216,259,264–265,290,298,300,352,363–364: see
source review and R21; no universal diet or metabolic rate inferred.

Use common conditional vertebrate gross-energy screen
`MJ/head/day = 0.293 * mass_kg^0.75 * factor`. This is an illustrative
allometry and uncertainty/assimilation margin, not a measured fantasy FMR.
Mammal/ectotherm comparison: Nagy (2005) doi:10.1242/jeb.01553 and
Nagy, Girard & Brown (1999) doi:10.1146/annurev.nutr.19.1.247; actual
small bat energetics (California OEHHA
https://ecotox.oehha.ca.gov/species/mammals/bats-chiroptera?page=1).
Use upper 0.1kg mouse-like common bat with factor 3 (0.1563 MJ/head/day)
and small-dog-sized osquip 15kg, factor 3 (6.700 MJ/head/day), deliberately
generous reference assumptions. Apply only these two conventional
size-analogue reductions, keep previous supply reserved (no reselling
or duplicate surplus). Both still have deficits. 0.562382 and 0.748121
TJ/year reductions respectively. No demand deletion to force a pass.
Other classes retain full original ration with lower/upper alternatives
because fantasy thermal physiology, activity, flight, stage/body mass
or food chemistry uncertain. Material upward alternatives:
- Stone giant 9,000lb source mass, mammal-like 224–449 MJ/head/day
  versus inherited 34.4; high comparator +12.103 TJ/y.
- Griffon mass 450–650kg flight analogue 42.9–150.9 MJ/day vs 13.6;
  high +3.859 TJ/y. Needs independent compatible large prey.
- Purple worm source large cylindrical body (p364), 3,500–50,000kg
  provisional range, ectotherm low ~16.7 to endotherm high ~2,939 MJ/day
  vs inherited 27.4. Extreme upper +106.279 TJ/y, not an adopted rate.
  Body geometry/density/stages and feeding strategy are decision-critical.
- Piercer fasting/storage and larvae fungi are explicit, but no numeric
  stage-specific annual demand proven; do not remove it. Umber hulk
  large burrowing consumer remains held. Bullywug/kuo-toa amphibious
  thermal physiology uncertain; no unsupported reduction.

## Solver and compatibility

Reference initial energy 50.525349 TJ/year residual. Resource retyping
conserves exactly 50.525349 TJ; 1.310503 TJ/year provisional size-based
demand correction; 0.633540 TJ/year new conditional production/delivery.
Combined reduction 3.84766% (2.59 percentage points demand, 1.25 new
production). **Not a percent of overall world feasibility.**

| Resource | V121c t/y | Retyped t/y | Calibrated t/y | New delivery t/y | R22 t/y |
|---|---:|---:|---:|---:|---:|
| Animal edible | 5702.369 | 6385.166 | 6237.046 | 104.704 | 6132.342 |
| Dry forage | 1403.900 | 1156.575 | 1096.320 | 0.759 | 1095.561 |
| Dry crops | 253.906 | 253.906 | 253.906 | 0 | 253.906 |
| Fish edible | 585.830 | 112.727 | 112.727 | 0 | 112.727 |

Fish decrease is diet retyping, not new fisheries. Animal requirement
increases because prior forage/fish proxies were inappropriate, not
because new mandatory creatures are added. 2,172 positive rows,
254 profiles after supply. Five rows close conditionally.

The native LP chooses area A and four delivered masses d_q with
d_q <= A * seasonal net yield, d_q <= remaining demand, d_q *
capture-time + travel <= prior-unspent eligible time, and fresh/standing
forage and runoff bounds. Stage basis reuses V120k stages/phase, with
conservative R19-style competing prey, edible fraction and handling
losses; quarter-renewing small prey or four staggered annual ungulate
cohorts, not four annual birth pulses to the same stock. Explicit
biome-dependent density, dry-matter rates, season factors, water and
forage competition. FAO rangeland dry matter/seasonal accessibility
comparator https://www.fao.org/4/R7488E/r7488e04.htm. Provisional
yields, not empirical fantasy data. Existing H:reserved land only,
geometric subtraction of every previous explicit footprint; max
10/30 km direct access, actual route boxes and recipient intervals.
Four native modules, ~1,018.370 km²; ~5,805 opening wild head-equivalents
not integer census. No re-use of historical feed, harvest or time.
One small cyclops herd ~3.471 km², ~7.025 opening head-equivalents.
Pastoral LP jointly solves opening adult herd, pasture, seasonal
grazing, hay harvest, periodic 5% storage loss/80% curing, material,
labour and fresh animal yield. Dedicated corral/hay space excluded
from productive pasture. Cyclopskin ordinary-goat comparator's
marginal net meat can be negative after herding-energy charge; no
invented finite herd maximum or free labour.

**Constructive capacity expansion rather than fixed footprint:** local
stone-giant trade solves for the required new independent herd, optimum
seasonal hay/area and self-supporting producer population. Full
uncapped initial pasture lower requirement 2,041 km², before community
resources and access. Three mutually compatible adjacent producer
districts in tile:0482 / 0483 use ~1,529.099 km²; 2,364 additional
conditional humans (1,275 adults, 1,089 children), ~5,177 giant-goat
opening head-equivalents and ~1,096 support cattle-equivalents. Four
staggered breeding cohorts, protected stage replacement and losses,
live transportation (<=68.405 km), finite route feed and water with
180kg cart loads, round-trip time and handlers, local slaughter to
respect fresh-only source requirement. Stone-giant trade source p145;
conditional compatible trading institutions, not guaranteed source
behaviour. No existing giant labour required. Reuse R16/R18
`physical_supply_v120x.candidate` and R4 cyclic LP for all producer
food, water, labour, houses, material and cart renewal, age cohort
replacement, crop/seed/hay stocks, land and own livestock. Additional
pastoral pen/stone opening and annual material time charged. Existing
conditional parcels disjoint with both human support and animal
pasture. Deliver 98.428 t/y animal equivalent, leaving 50.781 t/y
for stone giants of corrected 149.208 t/y. Planet unchanged;
~2,551 km² total additional existing-reserve claim, not actual verified
global accommodation. Declared local topography/route and renewable
production conditional setting witnesses; no empirical observation
of fictional terrain required, but unmodelled interfaces held.

## Binding residuals and decisions

- Bullywug 975.354 t/y. At old 5.2 kg/day edible productivity, Q1 needs
  87,826 extra days vs 15,903 available: 28.72 kg/day threshold.
  Q2/Q3/Q4 essentially no remaining native days; respective 9,369/494/
  89,878 additional days at old rate. Canonical depletion, migration
  and protected refugia must be modelled; area alone cannot solve.
- Astral githyanki crop 211.374 t/y plus animal-food residuals. Chamber
  illumination at 2% dry biomass conversion and 10% loss implies
  ~234.86 TJ/year or 7.45 MW mean input just for this crop! Conditional
  conversion comparator, not canonical magical power or sufficient
  water, nutrients, labour, thermal disposal and renewal. Separate
  Astral, Limbo and other plane budgets; no planetary land credit.
- Death dog 352.648 t/y and other warm-land predators: regional unused
  permitted prey, access and additional labour/compatible feeding.
  Most currently assigned reserve tiles already occupied by earlier
  witnesses; alternative adjacent range must keep original obligations.
- Kuo-toa 321.798t, quaggoth 192.289t, osquip calibrated ~67.602t animal,
  myconid and deep-cave predators: finite R21 substrate, oxygen,
  ventilation, harvest and routes; no automatic darkness production.
- Source-dependent slime, plant predator, histachii, muckdweller,
  flying predators etc. Need physiology, diet-specific producer and
  local access rather than arbitrarily assigned game. Row-level
  necessary comparable live-stock, water/area and freight bounds are
  explicitly noncrediting and not nutritional guarantees.
- Stone-giant remaining 50.781t/y due local parcel/worker support
  capacity. Cyclopskin 115.3t remains: very limited compatible area
  and seasonal labour; own herds source permits, external settlement
  trade not assumed. Joint producer redesign necessary.
- Ordinary nutrition residuals not complete: unknown assimilation,
  stages, specialized species, actual freshwater/surface/underground
  and extraplanar access plus infrastructure. Literal nonreplacement
  exception retained. Do not treat unquantified demand as zero.

## Verification / next

Run `bash scripts/verify_capacity_solver_v121d.sh /authorized/MM.pdf`.
Targeted independent Python source/parent conservation, exact row index,
old/new work, geometry and two-year stage checks, Node shared
GE-RESOURCE-1 including all 2,554 ordinary demands and all three
producer economies, six independent negative fixtures. Not full
historical suite or global M3 gate. State and previous handoffs retained.
R22 is a substantial methodological change but an incomplete production
solution. Continue only by owner direction. Recommended next pass:
solve regional alternative pasture/prey placement and labour deployment
jointly, and calibrate the high-impact fantasy physiology branches;
separate Astral/Limbo, specialized dependency, physical integration,
then M3 gate. Stop before M4 or optimization.
