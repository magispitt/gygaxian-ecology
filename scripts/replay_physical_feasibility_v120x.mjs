// Separate local R16 witnesses. Recipient proxy at collection endpoint; physical
// delivery is separately bounded, never a relocation of mandatory identities.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {run} from './compile_agriculture_candidate_v120l.mjs';
const root='research/reconciliation/', read=p=>JSON.parse(p.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(p)):fs.readFileSync(p));
const R18=process.argv.includes('--r18-ordinary'), R17=process.argv.includes('--r17-layout'), version=R18?'V120z':R17?'V120y':'V120x', stem=version.toLowerCase();
const plan=root+stem+(R18?'_ordinary_detail.json.gz':'_physical_detail.json.gz'), D=read(plan), base=read(root+'v120t_resource_closure_ledger.json.gz'), W=read(root+'v119w_mandatory_census.json');
const canon=new Map(W.parts.filter(x=>x.pools).flatMap(x=>read(x.path).pools.map(p=>[p.id,p])));
const near=(a,b)=>assert.ok(Math.abs(a-b)<=1e-4+1e-8*Math.max(a,b),[a,b]);
const results=[],seen=new Set();
const previousCredits=new Map(R18?Object.values(read(root+'v120y_physical_detail.json.gz').ordinary_targets).flat().map(x=>[x.period+'|'+x.prior,x.conditional_numeric_delivered_kg]):[]);
for(const z of D.support){
 if(!z.area_pass)continue;
 const scope=z.scope,hab='R16:annex:'+scope,c=z.cohort,cs=new Map(canon),rows=D.ordinary_targets[scope]??[],targetIds=new Set(rows.map(x=>x.population_id));
 const parent={resources:base.resources,populations:base.populations.filter(p=>targetIds.has(p.id)).map(p=>({...p,habitat_id:hab})),periods:base.periods.map(()=>({demands:[]}))};
 for(const p of parent.populations){assert(p.census_interval);const orig=canon.get(p.census_interval.pool_id);assert(orig);cs.set(p.id,{...orig,n:p.quantity});}
 for(const x of rows){
  const i=base.periods.findIndex(p=>p.id===x.period),key=x.period+'|'+x.prior;assert(!seen.has(key));seen.add(key);
  const original=base.periods[i].demands.find(d=>d.id===x.prior);assert(original);assert.equal(original.population_id,x.population_id);if(R18){const before=previousCredits.get(key)??0;near(before,x.prior_credit_kg);assert(original.unmet-before+1e-5>=x.unmet_kg);}else near(original.unmet,x.unmet_kg);near(x.producer_kg*.9,x.unmet_kg);
  parent.periods[i].demands.push({id:x.prior,population_id:x.population_id,habitat_id:hab,resource_id:x.replacement_resource,required:x.producer_kg});
 }
 // Required replay input shape: the reference period repeats exactly.
 for(let q=0;q<4;q++){
  const key=p=>JSON.stringify(p.demands.map(d=>[d.population_id,d.resource_id,d.required]).sort());
  assert.equal(key(parent.periods[q]),key(parent.periods[4+q]),'periodic target vector');
 }
 const supportIds=[],adultId='SUPPORT:'+version+':'+scope+':adult';
 for(const [stage,n] of [['adult',c.adults],['child',c.children]]){
  const id='SUPPORT:'+version+':'+scope+':'+stage;supportIds.push(id);cs.set(id,{id,n,taxon:'GROUP:HUMAN',stage:stage==='adult'?'adult':'juvenile'});
  parent.populations.push({id,quantity:n,habitat_id:hab,role:'conditional_additional_support',original_unit:'individual'});
  for(let q=0;q<4;q++)for(const [r,k] of [['RES:crop_dry','crop'],['RES:managed_animal_edible','meat'],['RES:potable_water','water']]){
   let n=z.support_demand[q][stage+'_'+k];
   if(stage==='adult'&&k==='crop')n+=(z.demand[q].human_crop??0)-z.support_demand[q].adult_crop-z.support_demand[q].child_crop;
   parent.periods[q+4].demands.push({id:id+':'+q+':'+k,population_id:id,habitat_id:hab,resource_id:r,required:n});
  }
 }
 const providers=[{pool:adultId,start:0,workers:c.workers,role:'general',days:c.replay_days,habitat:hab}];
 const ext={supportIds,census:cs,adultId,cohort:c,planPath:plan,externalForage:true,massDietIds:[...targetIds],extraServiceDays:z.service_days.map(n=>n+z.own_conditional_days_q)};
 const r=run((R18?'R18_':R17?'R17_':'R16_')+scope,z,z.result,hab,providers,parent,false,ext);
 assert(r.quarters.every(q=>q.scope_unmet===0));assert.equal(r.quarters.length,8);
 results.push({scope,validation:r.validation,quarters:r.quarters,ledger_sha256:crypto.createHash('sha256').update(JSON.stringify(r.ledger)).digest('hex')});
 console.log('PASS GE-RESOURCE-1 eight quarters',scope);
}
const out={version,physical_verified:false,results};
const path=root+stem+(R18?'_ordinary_replay.json':'_physical_replay.json'),txt=JSON.stringify(out,null,2)+'\n';
if(process.argv.includes('--write'))fs.writeFileSync(path,txt);else assert.equal(fs.readFileSync(path,'utf8'),txt);
