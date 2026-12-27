# GE-RESOURCE-1 — common M3 resource ledger (Prompts 9–13)

Version introduced in V119x. The schema is validated by
`scripts/lib/resource_ledger.mjs` (no packages); run
`node scripts/test_resource_ledger.mjs` before using it. It is a conditional
accounting contract, not a proof of the physical habitat or its productivity.

## Identity and scope

One ledger contains one `scenario_id`, an `exclusive_set` identifying
mutually exclusive variants, and a `census_ref` to the V119w opening
mandatory census (or an explicitly selected V119w alternative). Never
sum alternatives. Preserve all unresolved claims and the owner decisions.
Use existing V119w pool IDs and group ID = scope:size, with explicit
half-open membership intervals; do not add group totals to their parent
pool. New model-specific support-population IDs use `SUPPORT:<region>:<taxon>`
and identify conditional new stocks, not independent catalogue species
or automatic additions to the census.

Stable ID registries:

| Registry | Required fields in addition to id/provenance |
| --- | --- |
| regions | Existing V119q/V119r region ID, or explicit new conditional ID |
| habitats | region_id, area_km2 (null if unknown), optional site/layer/placement data |
| populations | role, quantity, unit, habitat_id (null if unknown); membership reference where applicable |
| resources | unit, kind (physical, opportunity, service) |
| accounts | resource_id, habitat_id, population_id (optional/null), unique stock_key |
| access | from_habitat, to_habitat, resource_id, status, capacity_per_period |
| parameters | unit, status, lower, value, upper (null = unknown; no fictitious finite bound) |
| dependencies | population_id/resource_id or null, status, note |
| holds | status, note, stable identified obligation where relevant |
| sources | ref and evidence classification; source/provenance IDs mandatory for all registries except sources themselves |

Stable IDs for resource types should be reused across ecosystems; e.g.
`RES:animal_edible` is kg edible wet mass, **not** live animal mass.
Accounts are unique physical stock lots or distinct nonphysical accounting
units. Same stock key cannot occur twice in one scenario; when joining
ledgers in M3, require a single global owner/account for a physical lot,
cross-ledger transfer/conversion reconciliation and unique production
event IDs. An ecosystem-local pool is not a licence to claim the same
animals elsewhere. The current validator checks within a ledger; the
cross-prompt merge and full M3 gate are deliberately deferred.

## Units and balances

Explicit supported units: kg_live_wet, kg_edible_wet, kg_dry,
kg_edible_opportunity, MJ, individual, m3, km2, gp, creator_day, worker_day, litre,
unit. Record physical quantities, time, unit basis and regional scale;
do not sum unlike units or interpret opportunities as stored food.
Each ordered, contiguous period has id, ordinal, season and days.
For each account it records opening, production, production_ref,
losses (each amount/reason), closing and provenance; previous closing
must equal next opening. Unknown quantity stays null in registry/hold;
only quantified accounts have numeric stock rows. Missing physical
production is not assumed zero or infinitely available.

Per period, all unique stock rows, transfers, conversions, demands and
allocations reconcile:

    closing = opening + production + inbound transfers + conversion outputs
              - outbound transfers - conversion inputs - explicit losses
              - allocations

A transfer moves the same resource through an authorized access
edge. Its amount is debited once and credited once. A conversion
requires co-location, a declared input/output unit basis and yield;
wet mass is not created, e.g. 20 kg_live_wet -> 13 kg_edible_wet
with 0.65 edible fraction, and 7 kg inedible material not food.
Production is a declared event recorded once per period (a conversion
output is not also production). A second demand cannot consume the same
kg without another stock debit. Opportunity stocks may not be converted
to physical food or used as a physical demand allocation. Do not count
loss/opportunity expiry as food or prey mortality without explicit
evidence. Floating residuals are tested relative to ledger throughput
and reported.

Demand row: id, population_id, habitat_id, resource_id, required,
satisfied, unmet and provenance. Unknown demand (required/null, unmet/null)
cannot be certified. Allocations name the account, demand, route and
quantity; demand = satisfied + unmet. Positive unmet remains visible.
No artificial demographic reduction to make demand balance.

## Access, seasonality and uncertainty

Status verified/provisional/unresolved/excluded is separate from numeric
quantity. Only verified/provisional routes permit allocation; provisional
is a modelling assumption and does not verify actual physical access.
capacity_per_period null means not calibrated (not unlimited proven
capacity); a provisional model may demonstrate a conditional allocation
using explicitly documented local constraints. Numeric capacities bind
all allocations/transfers sharing that edge in a period. Access between
ecological compartments, sites, vertical layers and planes must not be
created by shared region names. Record dependencies and uncertainty
intervals/ranges with evidence; unknown remains null. A provisional range
is not a confidence interval. No source-indicated population or capacity
may be removed or invented.

## V119x use and extension

The fixture is synthetic: two periods, three accounts, a live-to-edible
conversion, a transfer and constrained consumption, plus 14 rejected
bad cases (duplicate stock, double harvest, negative/broken balance,
season discontinuity, unavailable/over-capacity route, invalid unit or
yield, unknown demand, invalid range, missing production reference).
The gibberling four-patch fixture tests deterministic local stock dynamics,
overload, recruitment shock and depletion before scaling up.

The V119x manifest provides a common registry and explicit ordered member
records; each scenario file records its own habitats, parameters,
group-to-initial-patch and component witness, seasonal stocks, conversions,
transfers and `group_fed_kg` indexed by ordered manifest members. The
compiler's `expandPeriod` reconstructs every demand and allocation using
members and recorded daily demand factor; the full logical ledger is
validated, not merely the compressed vectors. Each scenario stands
alone. Python independently verifies file hashes, disjoint IDs, group
requirements, conservation, continuity and feasibility flags. The
fixture and reference demonstrate use of the schema; unknown real
forage production, geographical access and unresolved catalogue prey
identity remain explicit, without granting credits.

For later prompts use this shared format and register new necessary
resources/units with explicit conversion rules; retain all prior ledgers
and tests. At the end of M3 reconcile competing uses across ledgers,
time periods, habitat and scenario selections, prove source/identity
compatibility, run the full regression gate, and do not treat a passing
structural ledger as verified ecological persistence.


## V120a seasonal work service (Prompt 12)

`worker_day` is a noncarryable service unit, distinct from construct
`creator_day`. V120a uses one conditional seasonal stock from explicit
disjoint census-pool worker subsets. Cropping, husbandry and food transport
allocate against it once; unused time expires. Opening food/seed stocks
and actual harvest production remain separate. Do not create a second
worker service for the same person-period or add historical human-region
land/reserve into free agriculture. See [AGRICULTURE_V120A.md](AGRICULTURE_V120A.md).

## V120b global integration (Prompt 13)

The local accounting contract remains unchanged. Global extension
`scripts/lib/global_resource_v120b.mjs` validates canonical inherited face
interval claims, account physical_lot/lot_lane, parcel_ids, production_channel
and global event key period|channel; worker claims are disjoint census
intervals. `node scripts/test_global_resource_v120b.mjs` includes two locally
valid overlapping pasture ledgers rejected globally and one conserved transfer.
V119z supersedes V119x production, with all historical ledgers unchanged.
See [GLOBAL_RESOURCE_V120B.md](GLOBAL_RESOURCE_V120B.md) for the integrated
reference, conservative calendar alignment, and remaining unmet obligations.
No cross-domain credit or proof of physical/sustainable capacity.

## V120h unusual dependencies and full M3 re-gate

`compile_special_dependencies_v120h.mjs` overlays unmet requirements
and explicit dependency links on precise V120g stocks/flows, without a
new accounting system. New service IDs separate feeding-event cadence,
home-plane wind and rock meal events, blood game-points, air throughput,
host events, planar access, emotion/memory and light. A service event
does not imply a new physical stock or a donor identity. No PSP/blood
game point/spell-to-mass equivalence; water elemental shell is capacity
rather than time-additive draw. Alternative diets or dimensional
sensitivities are diagnostic, not added production or demands. Historical
construct manufacture and host events not annual debit or current stock.
`verify_baseline_v119p.py --m3` replays all historical and focused branches,
independent validators and current overlay. Passing accounting tests is
not verified resource sufficiency or physical accommodation.
