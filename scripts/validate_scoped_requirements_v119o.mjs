import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const a=read('data/scoped_requirements_v119o.json'),g=read('research/reconciliation/v119f_encounter_groups.json'),p=read('research/reconciliation/v119o_scope_integration.json');
const sum=x=>x.reduce((s,v)=>s+v,0);
for(const r of a.encounter_scopes){assert.equal(g.find(x=>x.profile===r.profile).raw,r.raw);assert.equal(sum(r.sizes),r.slots);assert.equal(r.groups.length,r.sizes.length);r.groups.forEach((x,i)=>{assert.equal(x.size,r.sizes[i]);assert.equal(x.member_end-x.member_start+1,x.size);assert.equal(x.member_start,i?r.groups[i-1].member_end+1:1);});}
assert.deepEqual(a.encounter_scopes.map(x=>x.slots),[1265,5050,78]);
const d=a.rank_obligations.dwarf,e=a.rank_obligations.elf;
assert.equal(sum(d.groups.map(x=>x.leaders+x.chief_lieutenant+x.fighter_priest+x.senior)),2898);
assert.equal(sum(e.groups.map(x=>x.fighters+x.mages+x.additional100+x.additionalOver160)),1959);
assert.equal(e.disjoint_membership.at(-1).member_end,21869);
e.disjoint_membership.forEach((x,i)=>assert.equal(x.member_start,i?e.disjoint_membership[i-1].member_end+1:1));
assert.equal(sum(a.associated_obligations.thorny.subgroupExample.flat()),80);
const b=p.area_bridge;assert.ok(Math.abs(b.corrected_conditional_area_sq_mi-b.land_sq_mi-b.marine_sq_mi-b.freshwater_sq_mi)<1e-6);
console.log('Scoped interpretation checks passed; not a source-image or physical validation.');
