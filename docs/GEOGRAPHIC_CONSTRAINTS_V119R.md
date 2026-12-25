# V119r — geographic constraints and connectivity (M1 Prompt 3)

**Checkpoint, 2026-12-24.** Constructive, reversible **horizontal** geometry
over the V119q ledger; not a verified physical world. All geographic positions,
band dimensions, local terrain, altitude classes and allocation splits below are
new provisional modelling choices, not source facts, an owner decision or a
planetary projection. Permanent Option A and the V119o scope register are unchanged.
The input reference remains conditional; no acreage, population or production
credit is added, and no Twin Peaks material is used.

## Reproduce

```sh
node scripts/compile_geographic_constraints_v119r.mjs
python scripts/verify_baseline_v119p.py
```

The [machine-readable graph](../research/reconciliation/v119r_geographic_constraints.json)
and [area-equivalent visual](../research/reconciliation/v119r_geographic_constraints.svg)
are deterministic outputs. To regenerate them deliberately use the Node command
with `--write`; default mode tests exact JSON/SVG parity. The compiler uses the
existing V72 three-valued clause evaluator, not a second interpretation engine.
No canonical catalogue, source data, historic arrangement or V119q budget is edited.
The graph records the paths and SHA-256 digests of all eleven governing input
artifacts, including the V108 geography policy and V117b prose review. Source
page-image versus extracted-text verification marks are inherited, not freshly
reverified. Original source is MM2E_1994. Source provenance and decisions remain in
their original files.

## Surface arrangement

Coordinates are Cartesian miles on a schematic plane, with north toward smaller
y; band heights 60/60/1000/180/220 miles and variable widths are arbitrary. The
mainland touches a zero-x coastline, ocean lies east, and a tropical island lies
inside the ocean. This unusual shape (including thin strips and abrupt band
transitions) is a **topological witness**, not a plausible coastline, distances
on a 404-mile-radius sphere, physical circulation, latitude model or a claim that
this plane can be wrapped onto a globe. A later spatial-realization pass must
reconsider shape and scale; Prompt 3 does not solve it.

| Candidate climatic band | Land mi² | Marine mi² | Freshwater mi² |
|---|---:|---:|---:|
| Arctic | 5,920.897 | 391.012 | 0 |
| Subarctic | 4,844.370 | 260.675 | 0 |
| Temperate | 1,669,930.833 | 31,506.302 | 471.628 |
| Subtropical | 9,776.468 | 20,727.830 | 0 |
| Tropical | 276,521.904 | 30,677.188 | 103.528 |
| Unassigned marine reserve | 0 | 1,391.021 | 0 |
| Total (unrounded ledger) | 1,966,994.471 | 84,954.028 | 575.157 |

2,051,132.636 mi² represented in faces plus 1,391.021 unassigned marine mi²
equals the unchanged 2,052,523.656 mi² reference. Neither represented area nor
reserve establishes any actual occupied territory. The reserve has no coordinates
or graph adjacency, no assigned climate, depth or capacity. No overlap credit.
The 922,874.501-mi² forest allocation retains **all four** V119q subparcels; the
mold production resource in warm land retains its 269,075.328 mi². The residual
warm land is split into volcanic hill, tropical plain, shoreline and a 1,000-mi²
island; the island is *charged to warm land already accounted*, not extra land.
Legacy core contains one 10,000-mi² hunting reference, conditional desolate
buffers of 400 and 1,200 mi², and remaining legacy land. No forest/prey or
productive area is reallocated from these buffers. These areas are not general
species territorial constants.

There are 46 planar faces, 104 undirected shared-positive-length edges,
including 22 coast, 18 fresh/land shoreline and two fresh/salt river-mouth edges.
The medium-specific connectivity check finds one 32-face mainland and one
island; one connected eight-face assigned marine body; and three freshwater
systems (mountain lake and two lake–outlet systems). No faces overlap and all thirteen V119q region totals reconcile (reserve handled
separately); all five bands reconcile. The mountain lake is enclosed by four
land faces; tropical island by four marine faces. Freshwater is separately
charged, including an enclosed mountain lake and two lake–river–sea chains.
They are candidate waterways, not validated flow direction, salinity, gradients,
depth or navigability. Elevations are categorical (lowlands, high relief,
volcanic upland, etc.); actual altitude/depth is null. Terrain feature and
condition flags encode proposals, not verified physical measurements.

## Source constraints and anchors

The graph retains all 65 historical anchor IDs (42 template anchors, 23 named),
16 V101 context edges, 15 V97 connection requirements, five V97 site obligations,
34 V99 scoped spatial interpretations and 248 V99/V97 spatial evidence-routing
references. The 18 nonplanetary contexts stay separate and uninstantiated. V108
source reviews, settled choices and alternatives are linked; prior geometrical
assumptions are archival, not silently reused as a measured physical world.
The V119q profile/claim/encounter and 240 pride references remain intact upstream.

All 65 anchors have a point or horizontal projection contained in their correct
accounting region; explicit secondary interfaces share a real edge where used.
17 match every inherited template literal, 48 are partial (unknown remoteness,
depth, size of water body, inhabited/urban/pastoral state, etc.), and zero
directly contradict those literals. These are **conditional design checks** only:
36 anchors are water/shore, subsurface or aerial projections with independent
layer-capacity holds. There are zero physically verified sites.

The historical profile screen re-evaluates all 693 V70 crosswalk records against
their historical anchors, using V72 table clauses and three-valued facts.
Results: 344 match, 310 unknown (including unresolved/habitat-free clauses),
35 separate nonplanetary, three unrouted and one explicit no-match.
The no-match is **S0392 Sahuagin (printed page 306, HAB-0216)**: the verified
historical table field is temperate salt water, but the historical
`sahuagin_capital` inherits subtropical `warm_marine`. The compiler records
temperate candidate anchor hints but makes no automatic reassignment: moving
the capital would contradict its inherited climate literals until that
historical binding is adjudicated. This is a failed compatibility test, not
resolved by the zero template conflicts. Three unrouted IDs S0203, S0309, S0310
remain unrouted. The five V72 profile overlays and 46 V117b reviews retain
verification marks but were not adjudicated afresh; a matching table clause
does not prove compatible prose, population capacity or actual physical coexistence.

### Qualified local territory tests

| Historical source-backed reference | Provisional result | Limit |
|---|---|---|
| Aarakocra OBS-00080 / AREA-001 | 10,000 mi² adjacent to mountain-lake host | One reference envelope, no prey access or group multiplication |
| Banshee OBS-00098 | 5-mi circle within 400-mi² legacy buffer | One conditional influence envelope, not all fauna excluded |
| Kobold OBS-00029 / V108 p214 | 10-mi circle around lair projection fits | Clan scope, no underground volume or tribe equivalence |
| Nixie OBS-00779 | 5-mi circle around lake projection fits | Upper range reference only; no viable water/land or tribe proof |
| Yeti OBS-00871 | 15-mi circle around arctic anchor fits | Illustrative family extent, not exclusive territory |
| Githzerai p156 | 1,200-mi² barren block reserved | Many-miles radius not quantified; unresolved |
| Leviathan OBS-00852/00853 | Candidate marine districts and polar corridor | Distinct ocean/basin requirement and gatherings not proven |

Five conditional local footprint tests fit; two unresolved; no simultaneous
global occupancy, ecological or exclusion-radius certificate. The circle checks
measure clearance from the chosen anchor's projection within its face, not
distance over a spherical world.

## Settlement access and holds

All four inherited V119q flow links have horizontal paths: wemic prey to wemic
nation, orc city and Mount Nevermind; temperate land to illithid city.
The last needs a vertical connection. Farm to settlement, mine to fort and
warm-to-arctic marine links are additional **proposal** edges; all three have
horizontal graph paths (mine needs vertical access). Land routing excludes the
two legacy influence buffers. No throughput, cost, direct travel distance,
access permission, actual productivity, vertical passage or supply adequacy
is verified; resource routes physically verified = 0. The extensive source-context
connection requirements remain preserved, not asserted to be implemented.

Prior V119m spatial forest food tests **failed all 10 cases**; the exact
reference is untested. This checkpoint does not supersede that failure.
Other unchanged blockers include whale attendant scope, mold leader/tribe,
elf companions/rank and camp membership, aquatic food, free-settlement
agriculture and transport, and actual occupancy. Preserve the fixed human-region
reservation. Global census remains null. No dynamic simulation, ecological
optimization, new demographic calculation, depth/volumetric proof or planar
capacity was attempted.

Next checkpoint: M1 Prompt 4 (3D and planar capacity). Use this graph as
conditional constraints; retain the physical and compatibility holds,
notably the S0392 collision, rather than counting all 65 anchors as settled.
