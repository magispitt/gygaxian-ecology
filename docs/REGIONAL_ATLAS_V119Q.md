# V119q — provisional regional atlas (M1, Prompt 2)

**Status:** completed numerical and visual accounting atlas. No change to the
V119p.1 conditional surface estimate, ecological assumptions, census
obligations or original data. Not a feasible physical world or minimum-area
bound. Parent main: `1817a91346a90d26d3b0de81417e4de13061bd4b`.

![V119q equal-area accounting atlas](../research/reconciliation/v119q_regional_atlas.svg)

- [Numerical atlas and trace register](../research/reconciliation/v119q_regional_atlas.json)
- [Vector visual atlas](../research/reconciliation/v119q_regional_atlas.svg)
- [Compiler and validation](../scripts/compile_regional_atlas_v119q.mjs)

## What changed

The V119f rectangle arrangement, anchor coordinates and 240 pride locations
are retired as the active visualization. They remain in their historical files.
V119q uses the reconciled V119p.1 budget instead. The former V119f total of
953,709.087 mi² was an earlier conditional screen; the V119q diagram totals
2,052,523.656 mi², the same reference as V119p.1 (+115.215% versus V119f,
**0% change from V119p.1**). The change is inherited from the intervening
audits, not a new area increment.

The deterministic two-dimensional rectangle partition uses area-equivalent
diagram miles, with a 2:1 outer frame. Each region and its depicted
sub-reservations conserve area and do not overlap. The layout is a **diagram
of accounting parcels**, not a proposed distribution of latitudes, coastlines,
heights, distances between sites, transport routes or habitable land. Its
positions and aspect ratio are presentation decisions, not source evidence.
No old coordinate is copied into a new site or interpreted as an actual
geographic location. A region label is a budget category, not habitat proof.

## Numerical regional ledger

| Region | Historical V119f (mi²) | V119q reference (mi²) | Share of surface |
|---|---:|---:|---:|
| Forest | 19,004.046 | 922,874.501 | 44.963% |
| Temperate land | 87,619.757 | 513,495.081 | 25.018% |
| Warm land | 75,830.038 | 273,004.259 | 13.301% |
| Wemic steppe | 146,176.288 | 146,176.288 | 7.122% |
| Mountains | 406,796.278 | 59,088.336 | 2.879% |
| Wetland | 15,865.658 | 15,867.117 | 0.773% |
| Desert | 13,294.113 | 13,294.113 | 0.648% |
| Cold land | 134,369.232 | 10,765.266 | 0.524% |
| Legacy core | 12,429.511 | 12,429.511 | 0.606% |
| Ocean (warm/general proxy) | 41,375.357 | 82,911.320 | 4.039% |
| Cold ocean | 373.652 | 651.687 | 0.032% |
| Unassigned marine reserve | 0.000 | 1,391.021 | 0.068% |
| Freshwater | 575.157 | 575.157 | 0.028% |

| **Total** | **953,709.087** | **2,052,523.656** | **100%** |

Medium totals: land 1,966,994.471486 mi²; marine 84,954.028362 mi²;
freshwater 575.156614 mi². Equivalent spherical radius 404.146809 mi.
Rounding delta versus the integrated estimate is 4.656612873077393e-10
mi². Exact stored values remain in JSON. The provisional V119o comparator
(2,050,879.248 mi²) and balanced-camps alternative (2,054,287.723 mi²)
are traceable by region but neither is added to the active reference.
Other V119p sensitivities are retained in their original source artifact.

## Residual and production parcels

| Component of land | mi² |
|---|---:|
| Gibberling food reservation | 900,280.664841 |
| Mold-man food reservation | 269,075.328180 |
| Explicit elf-rank support | 1,644.408381 |
| Other land (V119p integrated residual) | 795,994.070084 |
| **Land total** | **1,966,994.471486** |

The inherited residual consists of seven other land budgets (771,115.711543
mi²), the remaining forest budget excluding the separately named sprite and
elf-rank charges (19,004.045618 mi²), the sprite woodland proxy
(1,945.382164 mi²), and the remaining warm-land budget (3,928.930760 mi²).
These are booked reservations, not extra land, vacant habitat or independently
calibrated territory. V119h's agreed fixed-region adjustment remains inside
the temperate-land ledger; no separate footprint, demographic, agricultural
or transport recalculation is performed. The legacy core reservation stays
separate, without claiming that known old territorial envelopes fit.

| Water component | mi² |
|---|---:|
| Warm/general marine production proxy | 82,911.320041 |
| Cold marine production proxy | 651.687453 |
| Unassigned marine reserve | 1,391.020869 |
| **Marine total** | **84,954.028362** |
| Freshwater (separate) | 575.156614 |

Unassigned marine capacity is drawn as a separately hatched accounting parcel,
with no historical site assigned and no production or habitat credit.
Marine depth, coastal/deep access, salinity, circulation and actual water
volume remain unresolved.

Every regional row records the V119f budget, V119g reference-area base,
V119p.1 adjustment IDs and values, V119o comparator, V119p increment and
balanced-camp alternative. The compiler audits the arithmetic chain without
changing or reapplying model adjustments. Each input is cited by repository
path and SHA-256. No new page-image review or source transcription is claimed.

## Anchor and capacity register

| Historical requirements retained | Count |
|---|---:|
| Microhabitat templates | 42 |
| Named site anchors (including source-associated settlement and prey anchors) | 23 |
| Total anchors | 65 |
| Surface / water-or-shore / subsurface / air | 29 / 16 / 19 / 1 |
| Required nonplanetary context placeholders | 18 |
| Historical profile / effective claim references | 693 / 271 |
| Historical encounter-profile references | 693 |
| Historic wemic pride IDs | 240 |
| Historical conditional flow references | 4 |

Site IDs, original template literals, old region and layer labels and original
notes are retained as historical requirements. A historic region is a
candidate parent-label hint only: for example, the old wetland-west anchor
points to the current wetland budget without retaining invented geometry.
Old notes may reflect superseded assumptions; they are not reaffirmed as
current census. Original links to profile, claim and encounter IDs remain
indexed by site, including unrouted profiles and plane links. V119o's scope
registry and permanent Option A remain authoritative for subsequent membership
work; there is no new use of historical slot counts as global population.
Wemic pride IDs are preserved by tribe with old geometric requirements linked
via their original artifact; their coordinates are retired.

Each anchor has null current coordinates and null occupied territorial area.
Subsurface, aquatic-depth, aerial and extraplanar capacity remain separately
unquantified. Actual placement and resource access verified: **0**.
Verified inhabited territory: unknown (not zero). Global census: unknown.
Historical flow quantities are retained as references, not routed or renewed.

## Reproduce and validate

```sh
node scripts/compile_regional_atlas_v119q.mjs
python scripts/verify_baseline_v119p.py
```

The first command recompiles the numerical atlas and visual in memory and
checks exact JSON/SVG parity. Explicit `--write` regenerates only the V119q
artifacts. The full consolidated suite discovers the atlas compiler: 88/88 entrypoints passed,
including the Python catalogue validator, Node V119o scoped validator, all
seven historical artifact groups and the new V119q atlas parity check.

- 461 arithmetic, geometry and reference checks; 7 negative regressions
  reject missing reserve, changed region, lost anchor, dangling references,
  spurious feasibility promotion, hidden forest failure and overlapping boxes.
- The SVG is valid XML, rendered using librsvg and visually inspected for labels.
- Historical baseline tests and source files remain unchanged.
- All **10/10 prior V119m spatial-food feasibility cases failed**; the exact
  V119p.1 reference reservation has not itself been physically tested.
- No ecological feasibility, actual geography, site capacity, identity,
  sustainable population, optimization or source-fidelity pass is claimed.

## Next checkpoint

M1 Prompt 3: geographic constraints and connectivity. Use this atlas as the
accounting starting point, not physical placements. Audit climate, elevation,
adjacency, coasts/islands/waterways, territory exclusions and resource access;
develop a provisional constraint graph/arrangement. Defer detailed 3D/planar
capacity to Prompt 4, census and ecological refinements to later milestones.
