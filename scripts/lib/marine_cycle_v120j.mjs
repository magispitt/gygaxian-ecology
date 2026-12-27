// Independent physical witness for the optional V119y aquatic replay.
// Not a second resource ledger: check finite live stock and turnover before
// the existing GE-RESOURCE-1 engine records production, transfers & allocations.
import assert from 'node:assert/strict';
export const near=(a,b,label='balance')=>assert.ok(Math.abs(a-b)<=1e-5+1e-9*Math.max(Math.abs(a),Math.abs(b)),label+': '+a+' != '+b);
const nonneg=(x,label)=>assert.ok(Number.isFinite(x)&&x>=-1e-5,label);
export function verifyPhase(p,access,carry,steps=13){
 for(const [k,v] of Object.entries(p))if(k!=='migration_net_kg')nonneg(v,k);
 const {core_kg:core,bank_open_kg:B,bank_close_kg:N,gross_kg:G,competition_kg:C,
   background_loss_kg:M,core_replacement_kg:R,migration_net_kg:T,harvest_live_kg:H,expiry_kg:E}=p;
 assert.ok(R<=M+1e-5,'core renewal debit');
 assert.ok(B<=p.bank_cap_kg+1e-5&&N<=p.bank_cap_kg+1e-5,'finite bank');
 near(p.opening_kg,core+B);near(p.closing_kg,core+N);
 near(p.carry_loss_kg,B*(1-carry),'prior surplus mortality');
 const net=G-C-M+T;nonneg(net,'fresh renewable surplus');
 assert.ok(N<=net+1e-5,'no two-quarter-old carry');
 near(p.available_live_kg,B*carry+net);
 near(p.accessible_live_kg,p.available_live_kg*access);
 assert.ok(H<=p.accessible_live_kg+1e-5,'quarter access');
 near(p.prior_bank_expiry_kg,B*carry-Math.min(H,B*carry),'old bank expiry diagnostic');
 near(p.carry_consumed_kg,Math.min(H,B*carry));
 assert.ok(E>=p.prior_bank_expiry_kg-1e-5,'old surplus not retained');
 near(B*carry+net-H-E,N);
 // Stream recruitment, core mortality and equal replacement, competition,
 // transfers, harvest and expiry in 13 equal pulses. This is an explicit
 // favourable timing assumption; aggregate quarter access is charged only ONCE.
 // Carry from one prior quarter expires, even if not needed for focal feeding.
 // The old portion is used first for harvest, then for expiry as necessary.
 let old=B*carry,fresh=0,oldFed=0,oldExpired=0,peak=core+B,min=core+B;
 for(let j=0;j<steps;j++){
   fresh+=(G+Math.max(0,T))/steps;
   peak=Math.max(peak,core+old+fresh);
   // Core mortality and replacement: remove R/steps from old protected
   // stages, restore from this pulse; remaining historical background loss
   // and competition remove only the net newly produced biomass.
   assert.ok(fresh>=(C+M+Math.max(0,-T))/steps-1e-5,'fresh production covers turnover and migration');
   fresh-=(C+M+Math.max(0,-T))/steps;
   const fromOld=Math.min(old,H/steps);old-=fromOld;fresh-=H/steps-fromOld;oldFed+=fromOld;
   // If old biomass cannot all be fed, its known residual expires in equal
   // pulses. Otherwise reserve old stock for the remaining harvest, rather
   // than silently expiring it and crediting it again.
   const oldWaste=p.prior_bank_expiry_kg/steps;
   old-=oldWaste;oldExpired+=oldWaste;fresh-=E/steps-oldWaste;
   nonneg(old,'age-eligible opening reserve');nonneg(fresh,'within-quarter stock cannot go negative');
   min=Math.min(min,core+old+fresh);
 }
 near(old,0,'old bank expired');near(oldFed,p.carry_consumed_kg);near(oldExpired,p.prior_bank_expiry_kg);near(fresh,N,'new bank closure');
 assert.ok(peak<=p.peak_bound_kg+1e-5&&p.peak_bound_kg<=p.capacity_kg+1e-5,'live peak capacity');
 assert.ok(min>=core-1e-5,'protected core never harvested');
 return {peak_kg:peak,min_kg:min,old_bank_end_kg:old,new_bank_end_kg:fresh,
         core_replacement_kg:R,minimum_access_fraction:p.available_live_kg?H/p.available_live_kg:0};
}
