// Run node scripts/build_habitat_inventory_v70.mjs [--export] from repository root.
import fs from 'node:fs';
function parse(s){s=s.replace(/^\uFEFF/,"");let rows=[],r=[],v="",q=false;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='"'&&s[i+1]==='"'){v+='"';i++;}else if(c==='"')q=false;else v+=c;}else if(c==='"'&&!v)q=true;else if(c===','){r.push(v);v="";}else if(c==='\n'){r.push(v.replace(/\r$/,""));rows.push(r);r=[];v="";}else v+=c;}if(q)throw Error("unclosed quote");if(r.length||v){r.push(v);rows.push(r);}const h=rows.shift();if(new Set(h).size!==h.length)throw Error("duplicate header");return rows.map(r=>{if(r.length!==h.length)throw Error("width");return Object.fromEntries(h.map((k,i)=>[k,r[i]]));});}
function classify(raw){
 const s=raw.toLowerCase().replace(/sub-tropical/g,"subtropical");
 const tags=(rules,text=s)=>rules.filter(([k,re])=>re.test(text)).map(([k])=>k);
 const climate=tags([["arctic",/\barctic\b/],["subarctic",/\bsubarctic\b/],["temperate",/\btemperate\b/],["subtropical",/\bsubtropical\b/],["tropical",/\btropical\b/],["warm",/\bwarm\b/],["hot",/\bhot\b/],["cold",/\bcold\b/],["arid",/\barid\b/],["dry",/\bdry\b/],["damp_or_wet",/\b(damp|wet|moist)\b/]]);
 const terrain=tags([["forest",/\b(forests?|woodlands?|woods|wooded|groves?|treetops|sylvan|glens|oaks)\b/],["jungle",/\bjungles?\b/],["mountain",/\b(mountains?|mountainous|altitudes)\b/],["hill",/\bhills?\b/],["plain",/\bplains?\b/],["grassland",/\b(grasslands?|meadows?)\b/],["tundra",/\btundra\b/],["desert",/\bdeserts?\b/],["wetland",/\b(swamps?|marsh(?:es)?|bogs?|boggy|wetlands?)\b/],["underground",/\b(subterranean|underground|below ground|caves?|caverns?|dungeons?)\b/],["coast",/\b(coast(?:al|s)?|seacoasts?|sea shores?|seashores?)\b/],["freshwater",/\b(fresh\s?water|lakes?|rivers?|pools?)\b/],["marine",/\b(salt\s?water|marine|oceans?|seas?|sea bed|coral reefs?)\b/],["reef",/\breefs?\b/],["water_unspecified",/\b(aquatic|waters?)\b/],["air",/\b(air|sky|clouds?|cloud islands)\b/],["land",/\b(land|lands|terrain)\b/],["settlement",/\b(urban|cities|city|inhabited|human areas|rural|pastoral)\b/],["ruin_or_structure",/\b(ruins?|tombs?|graves?|labyrinths?|chambers?|books|refuse)\b/],["island",/\bislands?\b/],["volcanic",/\bvolcanoes?\b/],["wilderness",/\b(wilderness|remote|unpopulated)\b/],["open_region",/\bopen region\b/],["wasteland",/\b(wasteland|broken terrain)\b/],["tableland",/\btablelands?\b/],["oasis",/\boases?\b/],["sandy",/\bsandy\b/],["dark",/\b(dark|dimly lit)\b/]]);
 const planes=tags([["astral",/\bastral\b/],["prime",/\bprime\b/],["ethereal",/\bethereal\b/],["shadow",/\bshadow\b/],["abyss",/\babyss\b/],["nine_hells",/\bnine hells\b/],["limbo",/\blimbo\b/],["elysium",/\belysium\b/],["olympus",/\bolympus\b/],["lower_planes",/\blower planes\b/],["wildspace",/\b(wildspace|space)\b/]]);
 // Lexical mentions only. Exclusions cannot become positive tags.
 const exclusions=tags([["arctic",/\b(?:non[- ]arctic|except arctic)\b/],["tropical",/\bnon[- ]tropical\b/],["mountain",/\bnon[- ]mountainous\b/],["desert",/\bnon[- ]desert\b/]]);
 const c=climate.filter(x=>!exclusions.includes(x)),t=terrain.filter(x=>!exclusions.includes(x));
 const qualifiers=tags([["preference",/\bprefer(?:s|red)?\b/],["rare_occurrence",/\brarely\b/],["visits",/\bvisits\b/],["climate_range",/\b(?:arctic|subarctic|temperate|subtropical|tropical|cold|warm)\s+to\s+(?:arctic|subarctic|temperate|subtropical|tropical|cold|warm)\b/],["alternative_or_conjunction",/\b(?:or|and)\b|[,/&]/],["open_ended_any",/\bany\b/],["depth",/\b(?:deep|depths|shallow)\b/],["context_or_reference",/\b(?:special|see below|varies|various|context-dependent)\b/],["setting_wording",/\boriental\b/],["parenthetical",/\(/]]);
 let status;
 if(!raw.trim())status="missing_not_supplied";
 else if(/^(?:any|any\/any)$/.test(s))status="broad_any_unresolved_domain";
 else if(/^(?:context-dependent|various|varies by species \(aggregate heading\)|special(?: \(see below\))?|see below)$/.test(s))status="context_unresolved";
 else if(c.length+t.length+planes.length+exclusions.length===0)status="unmapped_literal";
 else status="lexical_mentions_only";
 const unparsed=raw.trim()&&status==="unmapped_literal"?[raw]:[];
 return {status,climate_mentions:c,terrain_mentions:t,plane_mentions:planes,explicit_exclusion_mentions:exclusions,qualifier_flags:qualifiers,unmapped_literals:unparsed,eligibility:"not_evaluated"};
}
function inventory(full,compact,pop){
 const ok=(v,m)=>{if(!v)throw Error(m)},ids=new Map(pop.map(r=>[r.record_id,r])),seen=new Set(),by=new Map();
 const records=[...full.map(r=>({id:r.stat_id,name:r.name,page:r.printed_page,source:"data/full_profiles.csv",field:"habitat_value",raw:r.habitat_value,source_status:r.habitat_status})),...compact.map(r=>({id:r.compact_id,name:r.creature_or_variant,page:r.printed_page,source:"data/compact_profiles.csv",field:"climate_terrain",raw:r.climate_terrain,source_status:r.verification}))];
 ok(ids.size===pop.length&&records.length===pop.length,"population coverage");
 for(const r of records){ok(r.id&&!seen.has(r.id)&&ids.has(r.id)&&typeof r.raw==="string","profile join");seen.add(r.id);if(!by.has(r.raw))by.set(r.raw,[]);by.get(r.raw).push(r.id);}
 const dictionary=[...by.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([raw,members],i)=>({id:"HAB-"+String(i+1).padStart(4,"0"),raw,profile_count:members.length,profile_ids:members,...classify(raw)}));
 const refs=new Map(dictionary.map(x=>[x.raw,x.id]));
 const crosswalk=records.map(r=>({...r,habitat_id:refs.get(r.raw),operational_class:ids.get(r.id).operational_class,scope:"catalogue field only; not fresh source verification"}));
 ok(dictionary.reduce((n,r)=>n+r.profile_count,0)===records.length,"count mismatch");ok(crosswalk.every(r=>dictionary.find(x=>x.id===r.habitat_id).raw===r.raw),"roundtrip");
 return {dictionary,crosswalk};
}
const csv=p=>parse(fs.readFileSync(p,'utf8')),json=p=>JSON.parse(fs.readFileSync(p,'utf8'));const v=inventory(csv('data/full_profiles.csv'),csv('data/compact_profiles.csv'),csv('data/population_units.csv'));const saved=json('research/reconciliation/habitat_inventory_v70.json');if(JSON.stringify(v.dictionary)!==JSON.stringify(saved.dictionary)||JSON.stringify(v.crosswalk)!==JSON.stringify(saved.crosswalk))throw Error('inventory parity');if(process.argv.includes('--export'))console.log(JSON.stringify(v,null,2));else console.log({profiles:v.crosswalk.length,raw_values:v.dictionary.length});
