import assert from 'node:assert/strict';
import {verifyPhase} from './lib/marine_cycle_v120j.mjs';
const phase={core_kg:100,bank_open_kg:10,bank_close_kg:10,gross_kg:40,competition_kg:6,background_loss_kg:10,
 core_replacement_kg:8,migration_net_kg:0,harvest_live_kg:16,expiry_kg:3,opening_kg:110,closing_kg:110,
 carry_loss_kg:5,carry_consumed_kg:5,prior_bank_expiry_kg:0,available_live_kg:29,accessible_live_kg:29,
 peak_bound_kg:120,capacity_kg:125,bank_cap_kg:20};
verifyPhase(phase,1,.5);
for(const change of [{core_replacement_kg:11},{available_live_kg:35},{bank_close_kg:30},
 {capacity_kg:110},{expiry_kg:0},{migration_net_kg:5}]){
 assert.throws(()=>verifyPhase({...phase,...change},1,.5));
}
assert.throws(()=>verifyPhase(phase,.5,.5));
console.log('PASS finite periodic phase fixture and seven invalid core/access/bank/stock/route mutations');
