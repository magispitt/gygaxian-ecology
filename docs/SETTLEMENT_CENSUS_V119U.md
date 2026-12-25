# V119u — Provisional settlement census and membership certificates

M2 Prompt 6, 2026-12-24. Permanent Option A unchanged. The active
`research/reconciliation/v119u_settlement_census.json` is a claim index and
scope-local provisional census with four hash-linked membership case
partitions. Use `node scripts/compile_settlement_census_v119u.mjs` for
exact reproduction and `--write` only to regenerate artifacts. The V119t
encounter register remains authoritative for group support. The V113
271 claims, V116a existing case-local identities, supplemental V111/V112
certificates, V119o ranks/attendants, V105 whale alternatives, and
V119p conditional sensitivities remain intact and are linked by hashes.

## Meaning of a certificate

Each case has unique local pools and zero-based half-open member intervals.
A member's provisional identity is **case ID + pool ID + slot index**.
An encounter group keeps its V119t scope ID and size. Whole groups
must be disjoint within the same case and snapshot; roles explicitly
nested in the same members do not add population. Extra roles use
distinct pools. Group rank blocks carry exact interval membership; a
`group_layout_ref` repeats a structurally identical layout in the
receiving case's own namespace, not physical cross-case identity.
Exclusive role sets and repeated claim instances are interval-checked.
The geometry, actual age eligibility, route, availability and food
capacity are not verified. Local identity candidates are not credited
against the global V119p.1 allowance. Alternative cases (including
nested/disjoint demographic readings and alternative guards) **must not
be summed**. A lower union is a conditional counting witness, never
proof of a smaller feasible world.

The historical references are reused, not multiplied: 79 normalized
V116a cases plus 20 relevant pre-existing V111/V112 cases. The latter
cover previously absent numerical settlement or demographic references.
The 63 new membership cases include 35 explicit conditional whole-group
overlays of inherited settlement cases (25 distinct profiles; 21 overlays
fully cover at least one finite profile scope) and 28 priority/local
cases. The 35 overlays preserve unallocated encounter sizes explicitly;
the deterministic largest-first pool fill is a constructive witness,
not a minimum/optimal packing proof or a decision that every resident
can go on an expedition. Eligible pool selection is a case-specific
human-readable policy, not a same-name join. Retain prior unresolved age,
leader, sex-ratio, alternative guard and dependent obligations.

| Coverage | Count |
|---|---:|
| Catalogue profiles referenced | 693 |
| V113 claims retained | 271 |
| Own-settlement claims | 48 |
| Numeric own-settlement references with a local certificate | 44 / 44 |
| Unquantified own-settlement contexts | 4 |
| Inherited case references | 99 |
| New provisional membership cases | 63 |
| Claims linked to new membership cases | 93 |
| Claims linked to inherited cases | 194 |
| Claims without a local certificate (all types) | 74 |

The 44 numerical settlement references include 17 finite maxima,
17 conditional derivations, two open lower bounds, four approximate
reports, two soft references, one reported count, and one reported upper
reference. They are not 44 proven distinct settlements or 44 maxima.
The unquantified settlements are the rakshasa outer-planar community
CEN-0063, the dao Great Dismal Delve CEN-0101, the dao Prime deep-cave
residences CEN-0102, and the efreet City of Brass CEN-0103. The 74
uncertified claims include other groups, dependent and associated
creatures, nonstock references and the four unquantified settlements.
No arbitrary finite stock assigned to these.

Example local group memberships: 35 githyanki slots in Prime lower ranks
(not Astral residents), 4,620 orc slots in the city candidate (without
counting fort/mining populations twice), 10 illithid slots in the city
resident pool, 78 myconid slots in compatible circle candidates, 294
goblin base warrior slots, 299 kuo-toa ordinary male slots, 21 verbeeg
wandering slots in a lair-male candidate. Merman's 600 male pool covers
only 597 of 19,910 ordinary encounter slots under the chosen packing;
hobgoblin's 200 ordinary warrior pool covers 200 of 209. The rest remain
obligations, not zero. Source p209 supports a new 100-resident typical
ixitxachitl example with 200 distinct associated humanoid positions and
an internal strongest-leader role; 68 ordinary encounter slots fit
conditionally. The associated humanoid species is not selected, and
rumored larger cities remain unquantified.

## Fresh source evidence and assumptions

MM2E_1994, authorized 391-page third-printing PDF, source registry
checksum `3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977`.
Fresh **extracted prose** at printed pp95,108–109,209,256,295,358–359
(printed p = one-based PDF p+3); p293 table inherited from V119t/V119o.
Individual printed-statistic images not freshly checked in V119u.
See `data/settlement_source_review_v119u.json`. Historic CEN-0142
cites p257; the fresh settlement pack statement occurs on printed p256,
with thorny description on p295. Retain old evidence ID and page
references, identify this difference in the review. Source p209
corroborates the inherited CEN-0191 enslaved-humanoid reference without
assigning a biological identity. No source prose/scans committed.

### Elf S0141

Source confirms additive encounter leaders; V119o's 181 ordinary
groups (19,910 members) require 1,959 additional role members, total
21,869. The V113 CEN-0174 independent-band reference is about the whole
band, a soft typical 200, not necessarily 200 ordinary warriors. The
size-178 group plus its 22 explicitly distinct leaders is exactly 200;
its own interval witness satisfies that numerical band reference.
It is a separate encounter group from the 200-ordinary plus 25-leader
maximum camp group. Do not reapply the old historical 200 ordinary-slot
credit or re-price leaders. The maximum camp adds 19 separately
identified office holders. The prior V119p alternative camp denominator
examples become explicit identities:

| Camp interpretation | Adult males | Adult females | Children | Camp total | Case-local elf union |
|---|---:|---:|---:|---:|---:|
| Balanced, female fighters already within 244 adult camp positions | 122 | 122 | 61 | 305 | 21,949 |
| All 244 encounter/camp positions male, females and young additional | 244 | 244 | 122 | 610 | 22,254 |

A conditional mounted female unit uses 30 existing camp females (not
30 additional elves), with one-to-one assignment to 30 separate unicorns.
A maximum conditional 12 giant eagles are separate guard positions.
No credit against unicorn/eagle wild groups. These are separate optional
contexts for the high-elf entry, modeled at one maximum camp only, not
every encounter group. No age/sex structure asserted for other bands.
The source's generally small independent bands and larger maximum
military groups remain different scopes.

### Hill and mountain dwarves S0121/S0122 (per profile)

79,420 ordinary encounter members in 361 groups, 2,898 encounter rank
positions each; source does not unambiguously say whether officers add to
the listed ordinary count. Explicit role intervals and home extras
(12 fighters, eight fighter/priests) kept distinct. The previously
coupled V119p rank/sex cases are supplemented with the other two
conditional combinations, not replacements.

| Rank / home denominator | Home males | Females | Children | Home total | Case-local dwarf union |
|---|---:|---:|---:|---:|---:|
| Nested ranks, balanced | 280 | 140 | 70 | 490 | 79,510 |
| Nested ranks, all male ordinary/home officers | 420 | 210 | 105 | 735 | 79,755 |
| Additive ranks, balanced | 292 | 146 | 73 | 511 | 82,411 |
| Additive ranks, all male ordinary/home officers | 438 | 219 | 110 | 767 | 82,667 |

Nested ranks are within eligible encounter group members; additive
ranks have disjoint identities. Balanced interpretation assumes adult
women occupy defended-home encounter positions; this is not evidence
that every wandering army has women. Last row rounds the 109.5 child
ratio upward, as in V119o. Each profile has optional separate
eight-brown-bear and twenty-wolf guard case certificates; only one
alternative per home, no wild encounter identity credit. No assertion
that hill and mountain records share biological stock.

### Mold men, duergar, thornies

Mold man's 6–24 ordinary encounter support requires 285 ordinary members.
Printed 30–300 still does not explicitly name a tribe range.
Two provisional tribe branches at 300: 300 total (293 ordinary, six
subchiefs, one chief, HD3/HD4 guards nested in explicit ordinary
intervals) versus 300 ordinary plus 45 explicit roles = 345 residents.
Both include 30 subchief bodyguards and eight chief bodyguards. Nested
guard duties may conflict with encounter group duties; their role/age/HD
compatibility is conditional. HD rounding in the nested branch is a
model witness, not published exact counts. If the larger range is itself
encounter support, both ranges require 45,000 ordinary-listed slots,
with 756 group subchief roles and 3,780 guards under the inherited
threshold sensitivity; nested case totals 45,000 listed members, additive
case 49,536 before tribe chief/guard scope. No tribe ceiling chosen.
Similarly duergar's 2–9 groups require 44 slots; a candidate 300-resident
settlement covers those under eligibility assumption, whereas both
ranges as encounters require 25,094 slots excluding unresolved ranks.

Four thorny packs of maximum 20 are typed social units (CEN-0142),
not four individuals. V119o's explicit subgroup packing uses
distinct group sizes [20], [18,2], [17,3], [16,4] in four 20-member
resident packs, producing a 209-member local union. Whole-pack
interpretation uses the existing size-20 group and three distinct
additional packs, union 269. Both are mutually exclusive. A conditional
hunt-group/pack link identifies one small mold-man encounter group and
resident pack, not all hunting parties or an exact 50% deterministic
assignment. Unquantified shrieker/russet mold associates retained.
No resource credit or revised forest allocation.

### Whale attendance

Every giant has up to eight common-whale attendants in the modeled
maximum branch; every attending leviathan has 20 giant and 100 other
whales. The source's ordinary one-per-ocean reference does not define
the world's ocean count. Retain prior V105 two-basin witness, and
V119p's one-leviathan comparison. A one-leviathan case does not prove a
multi-leviathan mating gathering. Inter-ocean movement not demonstrated.

| Oceans (candidate) | Mode | Leviathans | Giant | Common | Other unassigned | Case-local union |
|---|---|---:|---:|---:|---:|---:|
| 1 | Nested phase reuse | 1 | 20 | 160 | 0 | 181 |
| 1 | Distinct contexts | 1 | 23 | 220 | 100 | 344 |
| 2 | Nested phase reuse | 2 | 40 | 320 | 0 | 362 |
| 2 | Distinct contexts | 2 | 43 | 380 | 200 | 625 |

Nested phase case explicitly allocates each escort, other-whale
attendant subset (chosen common whales), ordinary giant groups, and
ordinary common groups (sizes 1–8 assigned in distinct escorts).
Ordinary and Arctic phases use the same identities only through the
documented temporal candidate. The distinct case instead keeps the three
ordinary giant slots and their 24 attendants, the 36 ordinary common
whale slots, and the unassigned other whales distinct; it still requires
movement of gathering attendees. Source does not establish all giant
attendant maxima coexist, nor that other whales must be common. Hibernation
attendants are unspecified, no extra invented count. The per-parent
maximum sensitivity cannot be interpreted as globally required or
numerically reduced without a scope/phase decision. Killer-whale
V119i example separately assigns 72 calves to nine of 36 pods (810
adults, 882 local slots); probability is not a guarantee of nine
simultaneous calf pods. No marine area credit granted.

## Validation and boundary

Exact input and output hashes, uniqueness, V119t full or explicit
unmatched support, within-case identity, bounds, disjoint encounter
groups, role membership, exact known reference counts, per-parent
attendant and pack counts, independent alternative role/sex ratios,
and model-union parity checked. Five adversarial checks reject overlap,
out-of-bounds, zero length, profile mismatch and duplicated group.
No changed source catalogue, historical source evidence, area or regional
allocations. The existing fixed human/illithid/grimlock decision and
regional reserve are untouched; the historical captive floor and other
local cases do not add to those stipulated stocks.

No credit authorized, no global census, no physical population
placements. V119p.1 area 2,052,523.656 mi² remains unchanged historical
conditional planning budget; V119s capacity is unverified. Prior V119m
forest feasibility failed all 10 tests, exact reference untested.
Cold freshwater footprint, S0392 Sahuagin conflict, and the earlier
V119t ambiguous/open encounter supports remain. This prompt does not
start ecology recomputation, further milestones or settle the
unquantified/alternative cases by fiat.

Actual full replay from workspace: Python 3.12.16 and Node v24.24.0;
92/92 entrypoints passed and 7/7 historical artifact groups reproduced,
including exact V119t and V119u artifact parity. The authorized PDF
checksum matched. The V119u compiler executed 82,056 counted
checks (including the new identity/rank/interval checks; see the manifest
for the machine-readable count). Five negative fixtures exercised. The
forest feasibility failure reproduced, not cleared.
