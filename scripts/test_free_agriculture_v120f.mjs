import assert from 'node:assert/strict';
import {TimeBudget,bounds,cattlePolicy,workerDays} from './lib/free_agriculture_v120f.mjs';
import {Ledger,R,makeHerd,renew,quota,accessibleTransport} from './lib/agriculture_v120a.mjs';
const run=()=>{
 const b=new TimeBudget(10,3);assert.equal(b.take(12),10);assert.equal(b.take(2),0);assert.equal(b.take(4,Infinity,true),3);assert.equal(b.remaining,0);
 assert.deepEqual(workerDays([{role:'general',workers:2,days:[4]},{role:'freight',workers:1,days:[3]}],0),{general:8,freight:3});
 const h=makeHerd(100,cattlePolicy);renew(h,.1);assert.equal(quota(h),0);
 const x=bounds(630,26.76,{yield:750,seed:120,storage:0,loss:0,reap:24,days:[50,55,25,45]}, {crop:1});assert.equal(x.net_ha,1);assert.equal(x.dedicated_harvest_workers,.96);
 const L=new Ledger('fixture','fixture','fixture',[{id:'MODEL',ref:'fixture',evidence:'synthetic'}]);L.habitat('f','r',1);L.habitat('m','r',null);L.pop('p','m',1,'fixture');L.addAccount('food','f',R.crop);L.addAccount('dest','m',R.crop);L.begin(0);L.produce('food',100);const n=accessibleTransport({stock:100,required:100,workerDays:2,kgPerDay:20,cap:30,loss:.1});L.transfer('food','dest',n,L.route('f','m',R.crop,30));L.loss('dest',3,'freight');const d=L.demand('food','p','m',R.crop,100);L.shared('dest',[d]);assert.equal(d.satisfied,27);L.end();L.validate();return L.l;
};assert.deepEqual(run(),run());console.log('PASS V120f deterministic time partition, mass, failed herd replacement, freight capacity/loss and ledger fixture');
