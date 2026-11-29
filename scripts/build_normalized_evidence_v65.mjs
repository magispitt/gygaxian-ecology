// V65 active evidence view. Run node scripts/build_normalized_evidence_v65.mjs [--export]
import fs from 'node:fs';
function parse(s){s=s.replace(/^\uFEFF/,"");let rows=[],r=[],v="",q=false;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='"'&&s[i+1]==='"'){v+='"';i++;}else if(c==='"')q=false;else v+=c;}else if(c==='"'&&!v)q=true;else if(c===','){r.push(v);v="";}else if(c==='\n'){r.push(v.replace(/\r$/,""));rows.push(r);r=[];v="";}else v+=c;}if(q)throw Error("unclosed quote");if(r.length||v){r.push(v);rows.push(r);}const h=rows.shift();if(new Set(h).size!==h.length)throw Error("duplicate column");return rows.map(r=>{if(r.length!==h.length)throw Error("width mismatch");return Object.fromEntries(h.map((k,i)=>[k,r[i]]));});}
function integrate(old,raw,index,supplement,issues){
 const ok=(v,m)=>{if(!v)throw Error(m)};
 const ids=new Set(index.map(x=>x.observation_id)),issueIds=new Set(issues.map(x=>x.issue_id));
 ok(ids.size===index.length&&raw.length===index.length,"raw/index coverage");
 const rows=new Set();
 for(const i of index){const n=Number(i.source_data_row);ok(Number.isInteger(n)&&n>=1&&n<=raw.length&&!rows.has(n),"invalid index row");rows.add(n);for(const k of ["creature","printed_page","measure","published_value","dataset"])ok(raw[n-1][k]===i[k],"index field mismatch "+i.observation_id);}
 const seenGroups=new Set(),seenObs=new Set(),seenLegacy=new Set();
 for(const g of old.groups){ok(g.length===5&&!seenGroups.has(g[0]),"duplicate group");seenGroups.add(g[0]);for(const id of g[1]){ok(ids.has(id)&&!seenObs.has(id),"bad group member");seenObs.add(id);}for(const id of g[2]){ok(!seenLegacy.has(id),"duplicate legacy membership");seenLegacy.add(id);}}
 ok(seenObs.size===ids.size&&seenLegacy.size===27,"incomplete historical membership");
 const additions=[],newIndex=[],groups=old.groups.map(g=>g.map(x=>Array.isArray(x)?[...x]:x)),links=[];
 const keys=new Set(raw.map(r=>JSON.stringify([r.creature,r.printed_page,r.measure,r.published_value])));
 for(const s of supplement){
  ok(/^V64-E\d{3}$/.test(s.id)&&!ids.has(s.id)&&!seenGroups.has(s.id),"duplicate/invalid supplementary ID");ok(issueIds.has(s.source_issue)&&Number.isInteger(s.printed_page)&&s.printed_page>0&&s.evidence==="Original page image; checksum matched"&&s.qualification&&s.measure&&s.published_value,"invalid provenance");if(s.related_observation)ok(ids.has(s.related_observation)&&seenGroups.has(s.related_observation),"bad related observation");
  const r={creature:s.creature,printed_page:String(s.printed_page),measure:s.measure,published_value:s.published_value,evidence:s.evidence,qualification:s.qualification,interpretation:s.id==="V64-E001"?"Soft group-size constraint; no distribution inferred":"Age conditional on adoption encounter; not natal output or sexual maturity",dataset:"V64 supplementary evidence"};
  const key=JSON.stringify([r.creature,r.printed_page,r.measure,r.published_value]);ok(!keys.has(key),"exact duplicate addition");keys.add(key);ids.add(s.id);seenGroups.add(s.id);
  additions.push(r);newIndex.push({observation_id:s.id,source_data_row:String(raw.length+additions.length),creature:r.creature,printed_page:r.printed_page,measure:r.measure,published_value:r.published_value,dataset:r.dataset,normalized_disposition:"retain_pending_further_review",preferred_observation_id:""});
  groups.push([s.id,[s.id],[],[],null]);links.push({observation_id:s.id,source_file:"research/reconciliation/supplementary_evidence_v64.json",source_issue:s.source_issue,related_observation:s.related_observation||null,relationship:s.related_observation?"conditional_context_not_duplicate":null});
 }
 return {raw:[...raw,...additions],index:[...index,...newIndex],groups,links,additions,newIndex};
}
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

const read=p=>fs.readFileSync(p,'utf8'),csv=p=>parse(read(p)),json=p=>JSON.parse(read(p)),d='research/reconciliation/';
const raw=csv('data/demographic_evidence.csv'),ix=csv(d+'observation_index_v55.csv'),old=json(d+'normalized_evidence_membership_v61.json'),sup=json(d+'supplementary_evidence_v64.json').observations,issues=csv(d+'source_issue_register_v55.csv');
const result=integrate(old,raw,ix,sup,issues),dups=[...csv(d+'evidence_duplicates_v55.csv'),...json(d+'evidence_duplicate_links_v60.json').links],pop=csv('research/legacy_populations.csv'),territory=csv('research/legacy_territory.csv'),legacy=csv(d+'legacy_evidence_links_v55.csv');
const canonical=build(result.raw,result.index,dups,pop,territory,legacy);const normalized=canonical.map(g=>[g.group_id,g.observation_ids,g.legacy_ids,g.duplicate_link_ids,g.related_group_id||null]);const order=a=>[...a].sort((x,y)=>x[0].localeCompare(y[0]));if(JSON.stringify(order(normalized))!==JSON.stringify(order(result.groups))||JSON.stringify(result.groups)!==JSON.stringify(json(d+'normalized_evidence_membership_v65.json').groups)||JSON.stringify(result.newIndex)!==JSON.stringify(csv(d+'observation_index_additions_v65.csv'))||JSON.stringify(result.links)!==JSON.stringify(json(d+'evidence_provenance_v65.json').links))throw Error('Active view parity');
const tests=[];function reject(name,fn){let passed=false;try{fn()}catch{passed=true;}if(!passed)throw Error("expected rejection "+name);tests.push(name);}
reject("duplicate supplementary ID",()=>integrate(old,raw,ix,[...sup,sup[0]],issues));reject("unknown issue",()=>integrate(old,raw,ix,[{...sup[0],source_issue:"missing"}],issues));reject("unknown context",()=>integrate(old,raw,ix,[{...sup[1],related_observation:"missing"}],issues));reject("duplicate observation content",()=>integrate(old,raw,ix,[sup[0],{...sup[0],id:"V64-E003"}],issues));reject("misaligned historical index",()=>integrate(old,raw,[{...ix[0],measure:"wrong"},...ix.slice(1)],sup,issues));reject("missing historical group",()=>integrate({...old,groups:old.groups.slice(1)},raw,ix,sup,issues));
if(process.argv.includes('--export'))console.log(JSON.stringify({scope:'Evidence only',groups:hydrate(canonical,result.raw,result.index,pop,territory,dups,legacy),supplementary_provenance:result.links},null,2));else console.log({raw:result.raw.length,groups:canonical.length,rejections:tests});
