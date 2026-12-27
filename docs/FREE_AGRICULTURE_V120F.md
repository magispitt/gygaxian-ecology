# V120f — M3 Prompt 13D: free-settlement agriculture and pastoralism

**Status (2026-12-26): accounting and reproduction PASS; four of four ecological
screens FAIL.** This is a bounded diagnostic, not sustainable accommodation.
No changes to V119w, Option A, mandatory herds, settlement alternatives, owner
stipulations, other ecosystems, or world area. Previous 64 failed screens retain
their original artifacts (V119m 10, V119x 7, V119y 12, V119z 10, V120a 13,
V120c 4, V120d 4, V120e 4). Stop before 13E/M4; full M3 re-gate deferred.

## Acceptance criteria

- Reproduce V120a's 13 failed scenarios and V120e active reference; derive
  the prior worker and harvest bounds, rather than replace their history.
- Conditional off-duty worker subsets of existing census pools, service
  budgets and occupation-specific eligibility; no owner workers, captives,
  children as certified workers, overlapping encounter groups or extra people.
- One stock ledger for seed, crop, grass/hay, age-structured support cattle,
  effort, water, food and transport; preserve other historical flows exactly.
- Four bounded alternatives; demonstrate mass/time, energy, route and land
  conservation and actual deficit, including seasonal access and replacement.
- Reproduce artifacts byte-for-byte; independent Python quantity, claim and
  isolation checks; global ownership and GE-RESOURCE-1 validation.

## Evidence and workforce

Authorized MM2e TSR2140 (1994 third printing), pp196–199, PDF pages 199–202,
SHA-256 `3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977`
matched. Fresh **text-layer extraction**, not new page-image review. Table
and membership evidence remain V119t–w. The source distinguishes:
peasants/serfs farming, herding and simple trades (serfs subject to lord);
middle-class travellers conducting personal business; merchant caravans
containing 10% drovers as well as merchants and guards; fishermen/ferrymen
working on or by water; nonmerchant sailors in naval service; soldiers
on defence duties; pilgrims travelling with leaders and escorts; tribespeople
with village and separate leader/dependant obligations. These characterize
encounter roles, duties and/or social position, **not** a universal prohibition
on off-duty seasonal agricultural work. Nor do they certify spare time,
adult ages, tools, local access, civilian status or a second occupation.
V119w groups remain disjoint; no added tribal women, captives, guards or
associated beasts. Maritime personnel, pilgrims, active soldiers, guards,
and owner-region populations receive no new labour assignment.

| Pool (existing identity) | V120a reference | Bounded V120f | Time allowance by quarter |
|---|---:|---:|---|
| Peasant/serf 5,050, V6A020 | 3,535 | 4,292 (85%) | 50/55/25/45 days |
| Middle class 819, V6A019 | 0 | 204 (25%) | 10/12/12/10 |
| Tribespeople 5,005, V6A030 | 0 | 1,001 (20%) | 8/12/12/8 |
| Merchant caravan 4,620, V6A018 | 0 | 462 (drover 10% ceiling) | 10/10/10/10, freight only |
| Total | 3,535 | 5,959 | 818,596 worker-days/year |

The IDs and exact half-open conditional intervals are in the scenario
manifests. Eligibility is **not** an established adult or worker
certificate: V119w ages often unspecified, so these are candidate subsets
contingent on adult fitness, duties, consent/tenure and actual access.
The 462 interval is a conditional drover-role allocation within the existing
merchant group, not proof that its first 462 people are drovers.
General and freight-only budgets cannot be independently spent; preserve
and debit old wild-food haul days first. General workers may perform freight
and farm tasks; drovers cannot produce crop/hay or herd. Nonfarm obligations
reserved by the short work windows; not quantified into a separate economy.
The 90% favourable peasant variant has 6,212 candidates, not 6,212 fully
dedicated harvest workers (1,044,671 total workdays). No separate
allocation of existing livestock as traction. Potential other settlements'
farm capacity remains unresolved, not presumed unavailable in reality.

## Analytical bounds, before simulation

Reuse [V120e historical agricultural research](OWNER_ECONOMY_V120E.md):
Broadberry table 4 gross 6.32–9.79 hl/ha (474–734 kg/ha at assumed
75 kg/hl) and seed 131–157 kg/ha; Pretty documents wide variability; Stone
supports seasonal task-specific work, not any specific numerical rate.
The 750 gross / 120 seed kg/ha reference, 500–1,100 sensitivity,
18/24 spring/harvest days/ha, 25-day harvest window, 12/16 days/ha and
40-day favourable technology/window are provisional. The latter requires
actual tools, traction/feed and infrastructure not certified here.
14 MJ/kg dry crop, 6 MJ/kg edible wet animal food, forage dry.
Actual nutrition/micronutrients, human labour energy expenditure,
species physiology and climate/soil suitability remain held. Preserve the
historical per-population energy proxy and the entire wild/forage portion;
only the exclusive human plant-forward variant converts 75% of managed
animal-food energy into crop energy (no general carnivore substitution).
No real-world dietary recommendation.

Historical local-temperate V120a crop target **31,600 tonnes**
(31.600 million kg): 50,158 cropped ha before losses × 24 / 25 =
**48,152 fully dedicated harvest workers**, vs 3,535 candidates.
Planned rotational/buffer work request 96,304 workers at 60% harvest allocation.
Historic 6,992,963 task worker-days requested, 350,855 used, deficit
6,642,108 (exact V120e parent 6,642,108.0423); unused days in other
seasons did not reach harvest. Reproduced, not a new claim of feasibility.

New full scope includes mountain/cold requirements that V120a local bound
excluded; never implies their terrain is farmable. V119w demand unchanged
except explicit 365th day and exclusive plant-forward energy conversion:
63,466 t dry crop + 31,511 t managed wet food (~1.078 PJ of these
two components alone). The unchanged wild/forage flows are separate.
Before storage/freight losses, 100,739 cropped ha, 1,511 km² rotational
at 750 gross /120 seed; 96,710 wholly dedicated 25-day harvest workers.
With three seasonal grain losses and 5% freight, proxy 117,445 cropped ha,
1,762 km² rotational and 112,747 harvest workers, compared with only
902.85 km² inherited crop parcel. This all-import proxy is conservative
relative to actual local consumption, not an optimization; mountain/cold
losses exceed generic 5% and are separately charged in actual flows.
Even 500/750/1,100 yield preloss rotational bounds 2,505/1,511/971 km²;
favourable loss-adjusted 1,122 km² and 29,917 workers at 40 days.
The selected actual arable plan only ~3,298 cropped ha owing to seasonal
work; do not fill arbitrary areas with production.

Inherited cattle analogue 300/100 kg adults/young, 20% young, adult
survival .94, maturation .85, .7 recruits per opening adult female,
50% female, 60% edible yield. Model 26.76 kg/head/year ideal renewable
harvest at full stage replacement, not live body weight or guaranteed
productivity. Full reference managed demand therefore requires 1.178M
supporting cattle, 117,753 km² ideal pasture at 10 head/km² versus
62,324 km² after subdividing existing 62,424 km² pasture into 100 km²
conditional water catchment and remainder. 2.458 billion kg dry forage
and 17.192 billion L cattle water/yr at 2.2% of live mass/day and
40 L/head/day, 20–60 L sensitivity. Ideal livestock daily care per 50 head,
annual requirement >8.59M worker-days, before hay, processing, cropping.
No mandatory herd is slaughtered or assigned workload. The selected
support herd is a *smaller, staffable sensitivity*, not a revised mandatory
identity or proof of sufficient meat. 60,000 kg dry gross forage/km² per
year and seasonal access fractions .55/.85/.85/.65 inherited; separate
actual fed mass, inaccessible turnover, hay making and spoilage.

One annual harvest requires roughly 50,123 t postharvest dry carry
(including three quarters of losses; ignores remote-specific losses and
seed which is separately isolated), over the provisional 47,599 t store
ceiling. No opening edible grain counted; conditional opening seed sized
to work-limited area with quarterly losses and replenishment before food.
No opening hay; unused accessible fresh grass only becomes hay through
paid cutting/storage work; previously stored hay not recut. Perishable
meat has no carry. 100 km² from the same farm parcel used for effective
20 mm/yr capture (2 billion L raw potential, not observed rainfall),
quarterly accessibility, 90% treatment yield, 2,000 or 4,000 L raw
handled/worker-day; 3 L/adult-equivalent and 10 L/person-day domestic
screen (same provisional V120e water analogue). Cattle water competes
with local people. No measured water or irrigated supply; outside farm
water left unmet. Conditional irrigation deficits 100/300/500 mm are
separately shown as necessary volume, not charged as proven need.

Full agricultural freight at reference rates 120 kg/worker-day on local
routes, 42 mountain/cold, 5%/12% loss: **1.632M worker-days** minimum
before farming, not independent labour supply. All food classes share
one route throughput per destination each quarter. At 3,000 t/q urban,
500 t/q mountain/cold *dispatched* ceilings, annual delivered ceilings
11,400 t and 1,760 t respectively, vs urban 42,239 t, mountain 27,841 t,
cold 16,517 t requirements. Thus respective route-only gaps 30,839,
26,081 and 14,757 t even with unlimited source food. Capacities are
provisional test conditions, not measured roads/settlement coordinates.
No independent mountain/cold production is invented. Historical wild-food
route flows and required/satisfied labour retained.

## Bounded test results (assessment year, 365 days for revised food/water)

| Scenario | Conditional workers | Gross grain, t | Crop delivered | Managed delivered | Water delivered | Cattle stage targets at each assessment close |
|---|---:|---:|---:|---:|---:|---|
| Historical workforce/full support herd | 3,535 | 932 | 0.95% | 0% | 2.62% | fail |
| Bounded seasonal (selected) | 5,959 | 1,906 | 2.20% | 1.13% | 11.29% | yes, conditional |
| Improved technology/window | 6,212 | 8,770 | 10.55% | 1.46% | 14.89% | yes, conditional |
| Plant-forward | 6,212 | 8,770 | 10.62% | 1.07% | 9.91% | yes, conditional |

All four combined feasibility screens FAIL. Selection uses inherited
diet/productivity and conditional bounded work, not the most optimistic
branch or an owner decision. Historical full herd also tests inherited
opening population as support capital; it is not a new addition.

Selected year: crop 1,399 t delivered versus 63,466 t; wet 357 t
delivered vs 31,511 t; water 247.496 ML vs 2,192.858 ML. Task request
6,837,644 days vs 398,809 used and 818,596 available: demand gap 6,438,836
days, availability gap 6,019,048 even if all available days fit tasks.
Not a strictly necessary combined lower bound (requests include
conditional task/transport assumptions); truly ideal harvest/freight
bounds above. Summer consumes all 126,380 worker-days; other-season idle
time cannot compensate. Local farm crop 50.1% and managed meat 88.5%
annually, urban crop 2.34%, mountain 0.62%, cold 0.50%. Multiple
habitat-quarters receive **zero** (including farm winter/spring crop,
mountain winter managed food); no actual settlement coordinates known,
so this is the weakest *modeled settlement cluster*, not verified
individual city access. Selected mountain/cold annual crop delivery
123/59 t, wet 4.10/1.90 t. Remote water zero.

Selected 15,000 opening cattle: target 12,000 adults/3,000 young;
assessment closing 12,089/3,039, **33,269 tonnes** dry forage
demand met; weakest summer composite care/feed/water factor .837 due
to water shortage. Annual pulse only after measured preceding four
quarters, uses weakest feed/care/water factor; current seasonal harvest
scaled by feed/care/water and removes only stage surplus; zero first-year
harvest. 8,397 t assessment-opening hay to 8,734 t closing, seed
416.274 t opening/closing (adequate for next planned sowing after losses),
grain opening/closing effectively zero. This is a conditional stage
replacement over one measured assessment year, not proof of indefinite
renewal, nutritional adequacy, health, or actual pasture/water availability.
Improved and plant-forward smaller herds likewise not enough to feed people.

## Integration and outstanding work

`v120f_free_agriculture.json` indexes four exclusive compressed
GE-RESOURCE-1 ledgers; selected bounded scenario replaces **only** the
affected V120a cultivated free-agriculture accounts/flows (keeps V120a
model-owner prefix/IDs, original unaffected flow IDs, original untouched
wemic, wild support and food flows). Protected existing wild freight is
debited once. V120a's native 91-day quarters remain for exact historical
wemic parity; new crop/managed/forage rows explicitly cover the 92-day
autumn and are not charged the calendar-extra day twice. Water explicitly
uses 365 days. Global active V120f bridge partitions the old farm pasture,
adds no area, no extra worker/pool/production credit. New water rows replace
corresponding previously uncredited audit drinking rows, not stack them.
All source/identity alternatives retain exclusive historical references;
no alternative census combined. Owner, marine, forest and unrelated global
audit flows compare exactly to V120e. Coverage 1,173 mandatory pools,
693 profiles, 1,268 inherited unresolved records, 71 conditional support
rows (cattle support count changes only), 42 claims, 182 lots, 394
production events. 503 model holds, all finite demand gate FAIL.
No verified area or resource credits authorized.

Minimum next decisions/work: obtain source-compatible adult/role/time and
local-access certificates before enlarging worker pool; specify actual
regional food producers and independent habitat capacity (particularly
dwarven, cold and mountain economies), crop/storage/freight/water
infrastructure and labour opportunity costs; evaluate diet and cattle
productivity/traction assumptions, not unexplained new hectares. For full
mixed diet even favourable harvest needs ~29,917 dedicated workers
and 1,122 km² rotating land before remote-specific losses; plant-forward
still requires ~31,783 dedicated workers and 83,238 km² ideal cattle
pasture, both exceeding current tested allocations. No acreage-only fix.
Other unresolved global issues and all historical failures preserved.
Do not begin 13E until directed; full M3 gate not run.

## Reproduce (from repository root)

```sh
node scripts/test_free_agriculture_v120f.mjs
node scripts/test_agriculture_v120a.mjs
node scripts/test_owner_economy_v120e.mjs
node scripts/test_global_resource_v120b.mjs
node scripts/compile_agriculture_v120a.mjs
python scripts/validate_agriculture_v120a.py
node scripts/compile_global_resource_v120b.mjs --owner-v120e
python scripts/validate_global_resource_v120b.py --owner-v120e
node scripts/compile_free_agriculture_v120f.mjs
python scripts/validate_free_agriculture_v120f.py --source-pdf /authorized/MM.pdf
node scripts/compile_global_resource_v120b.mjs --free-v120f
python scripts/validate_global_resource_v120b.py --free-v120f
```

All targeted commands passed, including byte-exact historical V120a and
V120e reproduction, deterministic small fixture before expansion, global
duplicate parcel/harvest/worker/identity negative tests. Source PDF not
committed; optional source path verifies checksum. See manifest for
unrounded calculations; accounting pass is not ecological pass.
