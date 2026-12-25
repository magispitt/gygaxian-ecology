// V78. Run node scripts/encounter_fields_v78.mjs at repository root.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {assertIntervalParity} from './assert_interval_parity.mjs';
function parse(s){s=s.replace(/^\uFEFF/,"");let rows=[],r=[],v="",q=false;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='"'&&s[i+1]==='"'){v+='"';i++;}else if(c==='"')q=false;else v+=c;}else if(c==='"'&&!v)q=true;else if(c===','){r.push(v);v="";}else if(c==='\n'){r.push(v.replace(/\r$/,""));rows.push(r);r=[];v="";}else v+=c;}if(q)throw Error("unclosed quote");if(r.length||v){r.push(v);rows.push(r);}const h=rows.shift();if(new Set(h).size!==h.length)throw Error("duplicate header");return rows.map(r=>{if(r.length!==h.length)throw Error("width");return Object.fromEntries(h.map((k,i)=>[k,r[i]]));});}
function frequency(raw,scope){
 const v=raw.trim().toLowerCase(),map={"common":.65,"uncommon":.20,"rare":.11,"very rare":.04};
 if(!v)return {status:"missing",category:null,printed_reference:null};
 if(Object.hasOwn(map,v))return {status:scope.startsWith("Shared")?"shared_heading":"simple_label",category:v,printed_reference:map[v]};
 if(v==="unique")return {status:"unique_not_probability",category:null,printed_reference:null};
 if(v.startsWith("n/a"))return {status:"not_applicable",category:null,printed_reference:null};
 if(v==="see below")return {status:"context_reference",category:null,printed_reference:null};
 return {status:"qualified_or_alternative",category:null,printed_reference:null};
}
function dice(s){
 const m=s.toLowerCase().replace(/\s/g,"").replace(/×/g,"x").match(/^(\d+)d(\d+)(?:x(\d+)|([+-])(\d+))?$/);
 if(!m)return null;
 const n=+m[1],sides=+m[2],multiplier=m[3]?+m[3]:1,offset=m[4]?(m[4]==="-"?-1:1)*+m[5]:0;
 if(![n,sides,multiplier,offset].every(Number.isSafeInteger)||n<1||n>100||sides<2||sides>1000||multiplier<1||multiplier>1000)return null;
 const minimum=n*multiplier+offset,maximum=n*sides*multiplier+offset,mean=n*(sides+1)/2*multiplier+offset;
 if(minimum<0)return null;
 return {n,sides,multiplier,offset,minimum,maximum,mean};
}
function size(raw){
 const s=raw.trim().replace(/[–—]/g,"-"),v=s.toLowerCase();
 const ret=(status,minimum=null,maximum=null,distribution=null,expected=null,unit="individuals")=>({status,minimum,maximum,distribution,expected,unit});
 if(!v)return ret("missing",null,null,null,null,"unspecified");
 if(v.startsWith("n/a")||v.startsWith("not provided"))return ret("not_applicable",null,null,null,null,"unspecified");
 if(v==="see below"||v==="variable")return ret("context_reference",null,null,null,null,"unspecified");
 if(v==="1 patch")return ret("nonindividual_count",1,1,null,null,"patches");
 if(/^\d+$/.test(v)){const n=+v;return ret("point",n,n,null,n);}
 const d=dice(v);if(d)return ret("printed_dice",d.minimum,d.maximum,d,d.mean);
 const r=v.match(/^(\d+)\s*-\s*(\d+)$/);
 if(r){const a=+r[1],b=+r[2];return a<=b?ret("range_unspecified_distribution",a,b):ret("malformed");}
 const pair=v.match(/^(\d+)\s*-\s*(\d+)\s*\(([^()]+)\)$/);
 if(pair){const d=dice(pair[3]);if(d){const a=+pair[1],b=+pair[2];return a===d.minimum&&b===d.maximum?ret("range_with_consistent_dice",a,b,d,d.mean):ret("contradictory_range_dice");}}
 if(v==="2-24(2d12)1-6")return ret("malformed");
 if(/^\d+ or more$/.test(v))return ret("one_sided_bound",parseInt(v));
 return ret("qualified_or_alternative",null,null,null,null,"unspecified");
}
function inventory(full,compact,pop){
 const ok=(v,m)=>{if(!v)throw Error(m)},p=new Map(pop.map(r=>[r.record_id,r])),seen=new Set(),rows=[];
 const records=[...full.map(r=>({id:r.stat_id,name:r.name,page:r.printed_page,source:"data/full_profiles.csv",frequency_raw:r.frequency_value,frequency_scope:"full catalogue field; consult source for scope",frequency_provenance:r.frequency_status,size_raw:r.encounter_size_value,size_provenance:r.encounter_size_status})),...compact.map(r=>({id:r.compact_id,name:r.creature_or_variant,page:r.printed_page,source:"data/compact_profiles.csv",frequency_raw:r.frequency,frequency_scope:r.frequency_scope,frequency_provenance:r.frequency_source,size_raw:r.num_appearing,size_provenance:r.number_appearing_source}))];
 ok(p.size===pop.length&&records.length===pop.length,"coverage");
 for(const r of records){ok(p.has(r.id)&&!seen.has(r.id)&&typeof r.frequency_raw==="string"&&typeof r.size_raw==="string","profile join");seen.add(r.id);rows.push({...r,operational_class:p.get(r.id).operational_class,frequency:frequency(r.frequency_raw,r.frequency_scope),size:size(r.size_raw),scope:"catalogue field; wilderness encounter default per printed p3; source-specific exceptions may apply",resident_group_size:null,regional_density:null,authority:"evidence_only_not_executable"});}
 const count=(field)=>{const c={};for(const r of rows)c[r[field].status]=(c[r[field].status]||0)+1;return c;};
 return {rows,frequency_status_counts:count("frequency"),size_status_counts:count("size"),frequency_raw_values:new Set(rows.map(r=>r.frequency_raw)).size,size_raw_values:new Set(rows.map(r=>r.size_raw)).size};
}
function poissonCDF(k,lambda){
 if(!Number.isSafeInteger(k)||k<0||k>1000||typeof lambda!=="number"||!Number.isFinite(lambda)||lambda<0)throw Error("unsupported Poisson input");
 if(lambda===0)return 1;
 let logTerm=-lambda,max=logTerm,sum=1;for(let i=1;i<=k;i++){logTerm+=Math.log(lambda)-Math.log(i);if(logTerm>max){sum=sum*Math.exp(max-logTerm)+1;max=logTerm;}else sum+=Math.exp(logTerm-max);}
 return Math.min(1,Math.exp(max+Math.log(sum)));
}
function poissonInterval(k,exposure,confidence=.95){
 if(!Number.isSafeInteger(k)||k<0||k>1000||typeof exposure!=="number"||!Number.isFinite(exposure)||exposure<=0||!Number.isFinite(confidence)||confidence<=0||confidence>=1)throw Error("unsupported interval input");
 const alpha=(1-confidence)/2;
 if(alpha===0||1-alpha===1)throw Error("confidence exceeds numerical resolution");
 function invert(j,target){let lo=0,hi=Math.max(1,j+1);while(poissonCDF(j,hi)>target){hi*=2;if(!Number.isFinite(hi))throw Error("bracket overflow");}for(let i=0;i<100;i++){let mid=(lo+hi)/2;if(poissonCDF(j,mid)>target)lo=mid;else hi=mid;}return (lo+hi)/2;}
 const lower=k===0?0:invert(k-1,1-alpha),upper=invert(k,alpha);
 const bounds=[lower/exposure,upper/exposure];if(!bounds.every(Number.isFinite))throw Error("interval overflow");
 return {scope:"synthetic_only",method:"equal-tailed exact Poisson count interval (Garwood)",confidence,count:k,effective_effort_sqmi:exposure,group_density_mle:k/exposure,group_density_interval:bounds,assumes_known_exposure:true,includes_detection_uncertainty:false,placement:"not_authorized"};
}
const d='research/reconciliation/',csv=p=>parse(fs.readFileSync(p,'utf8')),json=p=>JSON.parse(fs.readFileSync(d+p,'utf8'));const actual=inventory(csv('data/full_profiles.csv'),csv('data/compact_profiles.csv'),csv('data/population_units.csv'));const saved=json('encounter_field_inventory_v78.json');// Keep the original V78 fixture frozen; V96 explicitly directs applying this
// source correction to downstream historical derivatives.
const expected=structuredClone(saved.inventory);
const corrections=json('minimum_census_v96_overlay.json').canonical_corrections;
const correction=corrections.find(r=>r.profile_id==="S0371"&&r.field==="encounter_size_value");
assert.ok(correction?.frozen_derivative_records.includes("V78 encounter inventory"));
const row=expected.rows.find(r=>r.id===correction.profile_id);
assert.equal(row.size_raw,correction.before);
assert.equal(row.size_provenance,correction.before_status);
row.size_raw=correction.after;
row.size_provenance=correction.after_status;
assert.deepEqual(size(correction.after),row.size,"V96 correction does not change V78 size classification");
assert.deepEqual(actual,expected,"inventory parity after documented V96 correction");
const fixtures=json('encounter_interval_fixtures_v78.json');for(const x of fixtures.cases)assertIntervalParity(poissonInterval(x.count,x.exposure,x.confidence),x.expected,'group_density_interval');console.log({profiles:actual.rows.length,frequency:actual.frequency_status_counts,size:actual.size_status_counts});
