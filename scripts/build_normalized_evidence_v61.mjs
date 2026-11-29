// Run from repository root: node scripts/build_normalized_evidence_v61.mjs [--export]
// --export emits hydrated JSON to stdout; default verifies committed membership manifest.
import fs from 'node:fs';
function parse(s){s=s.replace(/^\uFEFF/,"");let rows=[],r=[],v="",q=false;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='"'&&s[i+1]==='"'){v+='"';i++;}else if(c==='"')q=false;else v+=c;}else if(c==='"'&&!v)q=true;else if(c===','){r.push(v);v="";}else if(c==='\n'){r.push(v.replace(/\r$/,""));rows.push(r);r=[];v="";}else v+=c;}if(q)throw Error("unclosed quote");if(r.length||v){r.push(v);rows.push(r);}const h=rows.shift();if(new Set(h).size!==h.length)throw Error("duplicate column");return rows.map(r=>{if(r.length!==h.length)throw Error("width mismatch");return Object.fromEntries(h.map((k,i)=>[k,r[i]]));});}
function build(raw,index,duplicates,pop,territory,legacy){
 const assert=(x,m)=>{if(!x)throw Error(m);};
 const map=(a,k)=>{const m=new Map(a.map(r=>[r[k],r]));assert(m.size===a.length&&a.every(r=>r[k]),"duplicate/blank "+k);return m;};
 const ix=map(index,"observation_id"),p=map(pop,"population_id"),s=map(territory,"spatial_id"),ll=map(legacy,"legacy_id"),links=map(duplicates,"duplicate_id");
 assert(raw.length===index.length&&new Set(index.map(r=>r.source_data_row)).size===raw.length,"row coverage");
 for(const r of index){const n=Number(r.source_data_row);assert(Number.isInteger(n)&&n>0&&n<=raw.length,"bad row index");for(const k of ["creature","printed_page","measure","published_value","dataset"])assert(raw[n-1][k]===r[k],"raw/index mismatch "+r.observation_id+" "+k);}
 for(const l of duplicates){assert(ix.has(l.duplicate_id)&&ix.has(l.preferred_id)&&l.duplicate_id!==l.preferred_id&&l.relationship==="same_source_observation"&&l.basis&&l.action,"invalid duplicate link");}
 function root(id){const seen=new Set();while(links.has(id)){assert(!seen.has(id),"duplicate cycle");seen.add(id);id=links.get(id).preferred_id;}return id;}
 const groups=new Map();
 for(const r of index){const k=root(r.observation_id);if(!groups.has(k))groups.set(k,{group_id:k,preferred:{dataset:"demographic",id:k},observation_ids:[],legacy_ids:[],duplicate_link_ids:[],eligibility:"evidence_only_not_executable"});groups.get(k).observation_ids.push(r.observation_id);if(links.has(r.observation_id))groups.get(k).duplicate_link_ids.push(r.observation_id);}
 assert(ll.size===p.size+s.size&&[...p.keys(),...s.keys()].every(id=>ll.has(id)),"legacy coverage");
 for(const l of legacy){const isPop=l.legacy_dataset==="Early population";assert(isPop||l.legacy_dataset==="Early territory","unknown legacy dataset");const r=(isPop?p:s).get(l.legacy_id);assert(r&&ix.has(l.related_observation_id),"bad legacy ref");assert(r.creature===l.legacy_creature&&r.manual_page===l.legacy_printed_page&&(isPop?r.social_unit:r.relationship)===l.legacy_measure&&(isPop?r.published_population:r.published_measure)===l.legacy_value,"legacy raw mismatch "+l.legacy_id);
 assert(["equivalent","contained","context","distinct_table_claim"].includes(l.relationship)&&l.basis&&l.verification,"bad relationship");const target=root(l.related_observation_id);
 if(l.relationship==="distinct_table_claim"){const id="LEGACY:"+l.legacy_id;groups.set(id,{group_id:id,preferred:{dataset:isPop?"legacy_population":"legacy_territory",id:l.legacy_id},observation_ids:[],legacy_ids:[l.legacy_id],duplicate_link_ids:[],related_group_id:target,eligibility:"evidence_only_not_executable"});}
 else groups.get(target).legacy_ids.push(l.legacy_id);}
 const result=[...groups.values()];assert(result.flatMap(g=>g.observation_ids).length===raw.length&&result.flatMap(g=>g.legacy_ids).length===legacy.length,"membership coverage");
 return result;
}
function hydrate(groups,raw,index,pop,territory,duplicates,legacy){
 const ix=new Map(index.map(r=>[r.observation_id,r])),p=new Map(pop.map(r=>[r.population_id,r])),s=new Map(territory.map(r=>[r.spatial_id,r])),dd=new Map(duplicates.map(r=>[r.duplicate_id,r])),ll=new Map(legacy.map(r=>[r.legacy_id,r]));
 return groups.map(g=>({...g,observations:g.observation_ids.map(id=>({observation_id:id,source_data_row:Number(ix.get(id).source_data_row),...raw[Number(ix.get(id).source_data_row)-1]})),legacy:g.legacy_ids.map(id=>{const r=p.get(id)||s.get(id);const {direct_source_context,...metadata}=r;return {legacy_id:id,record:metadata,link:ll.get(id)};}),duplicate_links:g.duplicate_link_ids.map(id=>dd.get(id))}));
}
const read=p=>fs.readFileSync(p,'utf8');const csv=p=>parse(read(p));const json=p=>JSON.parse(read(p));const d='research/reconciliation/';
const raw=csv('data/demographic_evidence.csv'),ix=csv(d+'observation_index_v55.csv'),dups=[...csv(d+'evidence_duplicates_v55.csv'),...json(d+'evidence_duplicate_links_v60.json').links],pop=csv('research/legacy_populations.csv'),territory=csv('research/legacy_territory.csv'),legacy=csv(d+'legacy_evidence_links_v55.csv');const args=[raw,ix,dups,pop,territory,legacy];const groups=build(...args);const view=hydrate(groups,raw,ix,pop,territory,dups,legacy);const expected=json(d+'normalized_evidence_membership_v61.json').groups;const actual=groups.map(g=>[g.group_id,g.observation_ids,g.legacy_ids,g.duplicate_link_ids,g.related_group_id||null]);if(JSON.stringify(expected)!==JSON.stringify(actual))throw Error('Manifest mismatch');
const assertions=[];function reject(name,a){let ok=false;try{build(...a);}catch{ok=true;}if(!ok)throw Error("expected rejection "+name);assertions.push(name);}
reject("missing raw row",[raw.slice(1),ix,dups,pop,territory,legacy]);
reject("misaligned index",[raw,[{...ix[0],measure:"wrong"},...ix.slice(1)],dups,pop,territory,legacy]);
reject("duplicate link",[raw,ix,[...dups,dups[0]],pop,territory,legacy]);
reject("duplicate cycle",[raw,ix,[...dups,{...dups[0],duplicate_id:dups[0].preferred_id,preferred_id:dups[0].duplicate_id}],pop,territory,legacy]);
reject("missing preferred",[raw,ix,[{...dups[0],preferred_id:"missing"},...dups.slice(1)],pop,territory,legacy]);
reject("missing legacy link",[raw,ix,dups,pop,territory,legacy.slice(1)]);
reject("legacy source mismatch",[raw,ix,dups,pop,territory,[{...legacy[0],legacy_value:"incorrect"},...legacy.slice(1)]]);
reject("unknown legacy link type",[raw,ix,dups,pop,territory,[{...legacy[0],relationship:"unknown"},...legacy.slice(1)]]);
if(process.argv.includes('--export'))console.log(JSON.stringify({scope:'Evidence only; not executable',groups:view},null,2));else console.log(JSON.stringify({groups:groups.length,raw:raw.length,legacy:legacy.length,rejection_tests:assertions},null,2));
