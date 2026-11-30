// V98 source-linked conditional geometric subset. Run with node; no canonical data mutation.
export const constraints = {
  "version": "V98",
  "base": "V97",
  "source": {
    "id": "MM2E_1994",
    "sha256": "3fdd6ccddf4a6fb0b96bf2f9466953cb11f26a154afd7e6de988ea3e266e5977",
    "pdf_pages": 391,
    "hash_matched": true,
    "image_review_printed_pages": [
      5,
      20,
      284,
      353,
      366
    ],
    "extracted_prose_review_printed_pages": [
      156,
      161,
      306,
      307
    ]
  },
  "status": "conditional subset constraints; not physical or ecological feasibility",
  "global_census": null,
  "prime_area": null,
  "spatial_reviews": [
    {
      "profile": "S0001",
      "refs": [
        "CEN-0001",
        "OBS-00079",
        "OBS-00080"
      ],
      "page": 5,
      "encounter": "1-10",
      "initial_count": 30,
      "unit": "one tribe",
      "reference_area": 10000,
      "habitat": "tropical or temperate mountains; communal nest",
      "relation": "marked hunting territory; other tribes rarely interact; no cross-species exclusion or universal area minimum established"
    },
    {
      "profile": "S0031",
      "refs": [
        "OBS-00046",
        "OBS-00047",
        "OBS-00048",
        "OBS-00049"
      ],
      "page": 20,
      "encounter": "1-2",
      "initial_count": 2,
      "unit": "individuals; solitary apart from breeding",
      "reference_area": 400,
      "habitat": "land; cliff cave common",
      "relation": "explicit exclusion of dragons at local geographic scale; no quantified separation buffer; same-species territory overlap not quantified",
      "young": "1–4 eggs per clutch; female guards eight months; young disperse after hatching; not six permanent adult residents"
    },
    {
      "profile": "S0358",
      "refs": [
        "OBS-00675",
        "OBS-00676",
        "OBS-00677",
        "P011"
      ],
      "page": 284,
      "encounter": "1 (2-8)",
      "initial_count": 8,
      "unit": "conditional two adults and six live young",
      "reference_area": 2,
      "habitat": "temperate tangled forest, caves or hollow stumps; subterranean also reported; subarctic possible",
      "relation": "strong defense against intruders; choose separate core; no established landscape-wide absolute absence of other species",
      "alternative": "pair plus six eggs instead of six live young; 25% lair offspring presence, conditional 20% eggs/80% young; no additive simultaneous maximum"
    },
    {
      "profile": "S0468",
      "refs": [
        "OBS-00836",
        "OBS-00837",
        "OBS-00838",
        "P012"
      ],
      "page": 353,
      "encounter": "1-6",
      "initial_count": 6,
      "unit": "individuals; number of families unresolved",
      "reference_area": 400,
      "habitat": "temperate woodland away from human habitation; open dell",
      "relation": "same-species exclusion from protected forest unless very large; benign hunters can enter; family territory 20x20 miles; no full cross-species exclusion"
    },
    {
      "profile": "S0483",
      "refs": [
        "OBS-00867",
        "OBS-00868"
      ],
      "page": 366,
      "encounter": "1-6",
      "initial_count": 6,
      "unit": "individuals; solitary except mate and young, group hunt possible",
      "reference_width": 25,
      "habitat": "mountainside caves overlooking forest/jungle/sometimes plains; temperate mountain forest table",
      "relation": "territory width, not area; use square only as explicit witness geometry; young contest territory; older disputes not necessarily combat; association with evil dragons possible",
      "resource": "one man-sized to large prey equivalent per adult per day; no mass conversion without assumptions"
    }
  ],
  "site_reviews": [
    {
      "profile": "S0199",
      "refs": [
        "CEN-0118",
        "CEN-0168"
      ],
      "page": 161,
      "decision": "named largest settlement and other colonies are explicitly distinct in prose; preserve literal Krynn site vs generic analogue as unresolved policy",
      "scenarios": [
        {
          "id": "named_only",
          "count": 59000,
          "qualifier": "approximate reported named population; ordinary-colony obligation not met independently"
        },
        {
          "id": "named_plus_other",
          "count": 59400,
          "qualifier": "59000 plus separate illustrative 400-member ordinary colony; 400 is a soft seldom-exceeded reference not hard maximum"
        }
      ],
      "habitat": "secluded mountain tunnel networks",
      "plane": "Prime context; no independent native origin inference"
    },
    {
      "profile": "S0192",
      "refs": [
        "CEN-0003",
        "CEN-0004",
        "CEN-0005",
        "CEN-0032",
        "CEN-0231",
        "CEN-0270"
      ],
      "page": 156,
      "decision": "capital is an example of a Limbo city, so generic city reference need not be added; native fortress distinction unresolved; Prime fortress necessarily separate from Limbo population; mobile expedition membership not an additional population",
      "scenarios": [
        {
          "id": "capital_city_shared",
          "limbo": 2000000,
          "prime": 500,
          "qualifier": "reported approximate figures; separate typical native fortress not imposed"
        },
        {
          "id": "separate_native_fortress",
          "limbo": 2003000,
          "prime": 500,
          "qualifier": "conditional distinct native fortress at approximate 3000; one Prime fortress only, prose plural remains unsatisfied if literal multiple sites required"
        }
      ],
      "habitat": "Prime fortress on dusty plains; biological wasteland many miles around, no radius supplied",
      "plane": "Limbo residence and Prime outposts separately"
    },
    {
      "profile": "S0392",
      "refs": [
        "CEN-0017",
        "CEN-0018",
        "CEN-0184",
        "CEN-0185",
        "CEN-0186",
        "CEN-0187",
        "CEN-0188",
        "CEN-0189",
        "CEN-0190",
        "CEN-0264",
        "CEN-0265",
        "CEN-0266",
        "CEN-0267",
        "CEN-0269"
      ],
      "pages": [
        306,
        307
      ],
      "decision": "reported capital 5000 excluding >=1000 retinue; nine distinct administrative provinces, one prince each; role memberships not independent residents; maximal prince-lair sex/stage roster not guaranteed at all nine sites simultaneously",
      "habitat": "temperate salt water table; warm coastal waters prose; depth 100–1500 ft; most lairs 22–40 miles offshore, range up to 50 miles; deep canyon capital reported near depth limit; freshwater incompatible; no ocean area derived from range",
      "scenarios": [
        {
          "id": "capital_reference",
          "count": 6000,
          "qualifier": "reported lower reference not finite maximum; excludes separately allocated sites"
        },
        {
          "id": "nine_maximal_prince_rosters",
          "sites": 9,
          "normal_males_per_site": 160,
          "females_per_site": 240,
          "hatchlings_per_site": 80,
          "eggs_per_site": 160,
          "sharks_per_site": 24,
          "qualifier": "assume 80 normal band members are males for this scenario and apply explicit doubling; exclude/add office holders only after membership allocation; all nine sites assumed distinct and maximal; not published simultaneous census"
        }
      ]
    }
  ],
  "model": {
    "assumptions": [
      "Flat 100-by-100-mile abstract land patch, temperate mountainous mosaic; designated forest cores have appropriate vegetation and caves/dells where required.",
      "Approximate hunting/territorial values treated as design references, not source hard lower bounds.",
      "Aarakocra hunting envelope may span other species' ranges; nesting and actual hunt paths unspecified; owl defense and trophic conflict remain unsolved.",
      "Three unicorn adult pairs in separately assigned woodland territories (distinct forest cores, or a sufficiently large forest) and three wyvern adult pairs are scenario compositions, not claims of published age/sex distribution.",
      "All eight owlbears are one mated pair with six young in a conditional lair scenario; eggs alternative is not added.",
      "All territorial rectangles apart from encompassing hunting range disjoint; no dragon placed in the behir zones; unknown dragon geography remains unresolved.",
      "No physical planet shape, relief, usable area, prey productivity, demographic persistence or full catalogue placement asserted."
    ],
    "rectangles": [
      {
        "id": "A",
        "profile": "S0001",
        "box": [
          0,
          0,
          100,
          100
        ],
        "individuals": 30,
        "habitat": [
          "temperate",
          "mountain"
        ],
        "role": "hunting_envelope"
      },
      {
        "id": "B0",
        "profile": "S0031",
        "box": [
          0,
          30,
          20,
          50
        ],
        "individuals": 1,
        "habitat": [
          "temperate",
          "land",
          "cliff_cave"
        ],
        "role": "territory"
      },
      {
        "id": "B1",
        "profile": "S0031",
        "box": [
          20,
          30,
          40,
          50
        ],
        "individuals": 1,
        "habitat": [
          "temperate",
          "land",
          "cliff_cave"
        ],
        "role": "territory"
      },
      {
        "id": "U0",
        "profile": "S0468",
        "box": [
          0,
          0,
          20,
          20
        ],
        "individuals": 2,
        "habitat": [
          "temperate",
          "forest",
          "dell",
          "remote"
        ],
        "role": "family_territory"
      },
      {
        "id": "U1",
        "profile": "S0468",
        "box": [
          20,
          0,
          40,
          20
        ],
        "individuals": 2,
        "habitat": [
          "temperate",
          "forest",
          "dell",
          "remote"
        ],
        "role": "family_territory"
      },
      {
        "id": "U2",
        "profile": "S0468",
        "box": [
          40,
          0,
          60,
          20
        ],
        "individuals": 2,
        "habitat": [
          "temperate",
          "forest",
          "dell",
          "remote"
        ],
        "role": "family_territory"
      },
      {
        "id": "W0",
        "profile": "S0483",
        "box": [
          0,
          60,
          25,
          85
        ],
        "individuals": 2,
        "habitat": [
          "temperate",
          "mountain",
          "forest",
          "cave"
        ],
        "role": "hypothetical_square_territory"
      },
      {
        "id": "W1",
        "profile": "S0483",
        "box": [
          25,
          60,
          50,
          85
        ],
        "individuals": 2,
        "habitat": [
          "temperate",
          "mountain",
          "forest",
          "cave"
        ],
        "role": "hypothetical_square_territory"
      },
      {
        "id": "W2",
        "profile": "S0483",
        "box": [
          50,
          60,
          75,
          85
        ],
        "individuals": 2,
        "habitat": [
          "temperate",
          "mountain",
          "forest",
          "cave"
        ],
        "role": "hypothetical_square_territory"
      },
      {
        "id": "O",
        "profile": "S0358",
        "box": [
          60,
          0,
          62,
          1
        ],
        "individuals": 8,
        "habitat": [
          "temperate",
          "forest",
          "cave_or_stump"
        ],
        "role": "pair_core"
      }
    ],
    "lower_bound_square_miles": 10000,
    "witness_footprint_square_miles": 10000,
    "qualification": "equal bounds for abstract rectangular geometry only under stated habitat-envelope overlap assumptions; not physically feasible or source-mandated global bound"
  }
};
export function validate(d){
  const a=d.model.rectangles, area=b=>(b[2]-b[0])*(b[3]-b[1]), overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
  const totals={};for(const r of a)totals[r.profile]=(totals[r.profile]??0)+r.individuals;
  const checks={unique_ids:new Set(a.map(r=>r.id)).size===a.length,positive_rectangles:a.every(r=>area(r.box)>0),inside_envelope:a.slice(1).every(r=>overlap(r.box,a[0].box)===area(r.box)),nonenvelope_nonoverlap:a.slice(1).every((r,i)=>a.slice(i+2).every(s=>overlap(r.box,s.box)===0)),aarakocra_area:area(a[0].box)===10000,behir_area:a.filter(r=>r.id[0]==="B").every(r=>area(r.box)===400),unicorn_area:a.filter(r=>r.id[0]==="U").every(r=>area(r.box)===400),wyvern_width:a.filter(r=>r.id[0]==="W").every(r=>r.box[2]-r.box[0]===25&&r.box[3]-r.box[1]===25),owlbear_area:area(a.find(r=>r.id==="O").box)===2,population_targets:d.spatial_reviews.every(r=>totals[r.profile]===r.initial_count),no_global_total:d.global_census===null&&d.prime_area===null,site_policy_not_fixed:d.site_reviews.every(r=>r.scenarios.length===2),source_review_distinct:d.source.image_review_printed_pages.length===5};
  if(Object.values(checks).some(x=>!x))throw Error(JSON.stringify(checks));
  const provincial=d.site_reviews[2].scenarios[1], per=provincial.normal_males_per_site+provincial.females_per_site+provincial.hatchlings_per_site;
  return {checks,totals,nonenvelope_area_square_miles:a.slice(1).reduce((s,r)=>s+area(r.box),0),provincial_reference:{live_stock:provincial.sites*per,eggs:provincial.sites*provincial.eggs_per_site,associated_sharks:provincial.sites*provincial.sharks_per_site,capital_plus_distinct_provincial_roster:6000+provincial.sites*per},wyvern_daily_prey_equivalents:totals.S0483};
}
export const result=validate(constraints);
console.log(JSON.stringify(result,null,2));
