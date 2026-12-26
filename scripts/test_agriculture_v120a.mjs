import assert from 'node:assert/strict';
import {Ledger,R,makeHerd,renew,mass,quota,harvest,cropPlan,accessibleTransport} from './lib/agriculture_v120a.mjs';
const p={ma:300,my:100,youngFraction:.25,adultSurvival:.94,youngMaturationSurvival:.9,femaleFraction:.5,recruitsPerFemale:.9};
function fixture(){
 const h=makeHerd(100,p),open=mass(h),x=renew(h);assert(Math.abs(mass(h)-open-x.production+x.natural)<1e-7);
 const q=quota(h);assert(q>0);assert(Math.abs(harvest(h,q/2)-q/2)<1e-8);assert(Math.abs(quota(h)-q/2)<1e-8);
 const bad=makeHerd(100,p);renew(bad,.1);assert.equal(quota(bad),0);
 assert.equal(cropPlan({areaHa:100,seedKg:200,labourDays:40,seedRate:10,daysPerHa:4}),10);
 assert.equal(accessibleTransport({stock:100,required:100,workerDays:2,kgPerDay:20,cap:30,loss:.1}),30);
 const l=new Ledger('fixture','fixture','synthetic',[{id:'MODEL',ref:'deterministic exercise',evidence:'synthetic'}]);l.habitat('farm','x',1);l.habitat('town','x',null);l.pop('farmer','farm',1,'fixture');l.pop('town','town',1,'fixture');
 l.addAccount('grain','farm',R.crop,20);l.addAccount('townpile','town',R.crop);l.addAccount('labour','farm',R.labor);
 l.begin(0);l.produce('grain',100);l.produce('labour',10);l.loss('grain',10,'seed');const d=l.demand('work','farmer','farm',R.labor,5);l.shared('labour',[d]);const cap=l.route('farm','town',R.crop,50);l.transfer('grain','townpile',50,cap);l.loss('townpile',5,'transport');const a=l.demand('food','farmer','farm',R.crop,100),b=l.demand('food','town','town',R.crop,50);l.shared('grain',[a]);l.shared('townpile',[b]);assert.equal(b.unmet,5);l.loss('labour',l.stock('labour'),'unused time');l.end();l.begin(1);l.produce('grain',20);l.loss('grain',2,'storage');l.end();l.validate();return l.l;
}
assert.deepEqual(fixture(),fixture());console.log('PASS V120a fixture: shared stock, seed, labour and harvest limit, transport loss/cap, seasonal carry, stage replacement and deterministic replay');
