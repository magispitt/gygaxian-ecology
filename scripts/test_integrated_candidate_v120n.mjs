import fs from 'node:fs';import zlib from 'node:zlib';import assert from 'node:assert/strict';
import {validateIntegratedCandidate as validate} from './lib/integrated_candidate_v120n.mjs';
const read=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync('research/reconciliation/'+p)));
const L=read('v120n_integrated_candidate_ledger.json.gz'),H=read('v120h_global_ledger.json.gz');
validate(L,H);
let count=0;
function bad(label,change,match){const l=structuredClone(L);change(l);assert.throws(()=>validate(l,H),match,label);console.log('PASS rejects '+label);count++;}
bad('same pasture by different local owner',l=>{const c=l.ownership.claims.find(x=>x.purpose==='pasture');l.ownership.claims.push({...c,id:'duplicate-pasture',owner:'different-local-model'});},/duplicate physical parcel/);
bad('same worker under separate account',l=>{const w=l.ownership.workers[0];l.ownership.workers.push({...w,id:'duplicate-worker',owner:'another-local-model'});},/duplicate worker/);
bad('duplicate physical stock under different account ID',l=>{const a=l.accounts.find(x=>x.lane==='raw');l.accounts.push({...a,id:'other-local-crop-account'});},/duplicate physical lot/);
bad('duplicate mandatory allocation',l=>{const p=l.populations.find(x=>x.census_interval);l.populations.push({...p,id:'new-local-identity'});},/new mandatory identity/);
bad('production above unique worker-day budget',l=>{const a=l.accounts.find(x=>x.worker_claim_id),s=l.periods[0].stocks.find(x=>x.id===a.id);s.production+=1e9;},/labour budget exceeded/);
bad('unconserved food allocation',l=>{const p=l.periods[0];p.allocations[0].amount+=1e9;},/capacity exceeded|demand allocation mismatch|stock balance|allocation|residual|unmet|!=/);
bad('nonrepeatable closing stock even with loss debit',l=>{const s=l.periods[7].stocks.find(x=>x.closing>10);const n=Math.max(1,s.closing*.0001);s.closing-=n;s.losses.push({amount:n,reason:'unexplained terminal stock depletion'});},/!=/);
console.log('PASS '+count+' R6 negative fixtures plus actual ledger positive');
