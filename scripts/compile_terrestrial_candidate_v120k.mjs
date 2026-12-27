// R3 only. Replay analytically viable local hypotheses with existing GE-RESOURCE-1.
// No integration, agricultural debit, placement or active-world credit.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {Ledger,R} from './lib/agriculture_v120a.mjs';
import {idealPrey,mixPrey} from './lib/forest_trophic_v120d.mjs';
import {stageScreen,prideAccess} from './lib/terrestrial_prey_v120g.mjs';
import {validateResourceLedger} from './lib/resource_ledger.mjs';
import {sum,dot,near,verifyCohort,verifyPlant,refugeLoop,checkHunt} from './lib/terrestrial_cycle_v120k.mjs';
const rec='research/reconciliation/', read=p=>JSON.parse(p.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(p)):fs.readFileSync(p)), sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),write=process.argv.includes('--write');
const planPath=rec+'v120k_terrestrial_candidate.json',p=read(planPath),d=read(rec+'v120d_forest_trophic.json'),g=read(rec+'v120g_terrestrial_prey.json'),k=read(rec+'v119k_species_forest.json'),pol=read(rec+'v119c_wemic_prey.json');
for(const r of p.inputs)assert.equal(sha(r.path),r.sha256,r.path);
const fp=d.scenarios.find(x=>x.id==='favourable_mosaic'),wp=g.scenarios.find(x=>x.id==='productive_cap_safe');
const fl=read(fp.ledger),wl=read(wp.ledger),F='surface:face:gibberling_forest',U='conditional:free_wild',DAYS=[91,91,91,92],GS=[.1,.35,.35,.2],GA=[.55,.85,.85,.65],WS=[.2,.3,.3,.2];
const sources=[...new Map([...fl.sources,...wl.sources].map(x=>[x.id,x])).values(),
 {id:'R3',ref:'docs/TERRESTRIAL_CANDIDATE_V120K.md; '+planPath,evidence:'Conditional finite age bank, staged prey replacement, supplemental density survival condition and local parcel certificates only; no production or area authorization'}];
const L=new Ledger('V120k:conditional-terrestrial','V120k:exclusive-local-candidates',rec+'v119w_mandatory_census.json',sources);L.prov=['MODEL','R3'];
L.l.resources=[...new Map([...L.l.resources,...fl.resources,...wl.resources].map(r=>[r.id,r])).values()];
const lanes=['RES:forage_dry:browse','RES:forage_dry:mast'];for(const id of lanes)L.l.resources.push({id,unit:'kg_dry',kind:'physical',provenance:L.prov});
const holds=new Map([...fl.holds,...wl.holds].map(x=>[x.id,x]));L.l.holds=[...holds.values()];
for(const [id,note] of Object.entries({
 forest:'Gibberling primary source reproduction unknown. Required mixed prey nutritional density, seed bank age survival, active night capture width and actual random nocturnal movement, daylight refuge and subterranean passage unverified.',
 prey:'Stationary age-specific survival feedback is conditional. Extra loss is neither unexplained removal credited as food nor a verified functional response; actual density regulation, recruitment and carrying capacity unresolved.',
 placement:'Forest and grassland accounting parcels not surveyed. No claim on other forest, warm, water, agricultural or mandatory wildlife producers. Free-wild producer enlargement conditional; remote new producer sites not allocated.',
 scope:'Other forest/warm demands, managed food/crops/water, freight and regional wild imports remain held. Only gibberling, wemic and free-wild focal prey and grazer forage replayed; unknowns not implicitly zero.',
}))L.l.holds.push({id:'V120k:'+id,status:'unresolved',note,provenance:L.prov});
function hab(id,area,old){
 const h=old.habitats.find(h=>h.id===id);assert(h);
 L.habitat(id,h.region_id,area,{physical_placement_verified:false,prior_area_km2:h.area_km2});
}
function pop(old,id,quantity){
 const q=old.populations.find(x=>x.id===id);assert(q);
 assert(!L.l.populations.some(x=>x.id===id));
 L.l.populations.push({...q,quantity:quantity??q.quantity,provenance:[...new Set([...q.provenance,'R3'])]});
}
function account(old,id,opening,owner){
 const a=old.accounts.find(x=>x.id===id);assert(a);
 L.addAccount(id,a.habitat_id,a.resource_id,opening,owner??a.population_id);
 L.l.accounts.at(-1).stock_key=a.stock_key; // inherited physical stock, exclusive candidate
}
const forest=p.forest,area=forest.area_km2,fr=fp.config.trophic,ideal=idealPrey(mixPrey(k,fp.config.ungScale,fp.config.rodScale),fp.config.shareFactor);
assert.equal(forest.group_count,361);near(sum(forest.groups.map(x=>x.area_km2)),area);
hab(F,area,fl);
const mapF=new Map(fl.populations.map(x=>[x.id,x]));
forest.groups.forEach(x=>{const op=mapF.get(x.id);assert.deepEqual(x.interval,op.census_interval);assert.equal(x.n,op.quantity);pop(fl,x.id);});
const forestSpecs=forest.cohorts.map((c,i)=>{
 const id=c.name.toLowerCase().replaceAll(' ','_').replaceAll('-','_'),support='SUPPORT:forest:'+id,acc='STOCK:forest:'+id;
 assert.equal(c.name,ideal[i].name);pop(fl,support,sum(c.quarters[0].opening)*area);
 account(fl,acc,dot(c.quarters[0].opening,c.quarters[0].mass)*area,support);
 // Existing ideal benchmark independent of Python's quota equations.
 c.quarters.forEach((r,q)=>{
  const raw=ideal[i].quarter_edible_quota_kg[q];
  const total=dot(r.focal,r.mass)*c.edible;
  assert.ok(total<=raw+1e-7,'focal quota bounded by V120d ideal');
  near(r.dry_kg,r.peak_kg*DAYS[q]*(i<5?fr.ungulateDryRate[q]:fr.rodentEnergyKcalPerGramDay*4.184/fr.rodentEffectiveMJPerDryKg));
  near(r.mast_kg,r.dry_kg*fr.mastShares[i]);near(r.mast_kg+r.browse_kg,r.dry_kg);
 });
 return {c,support,acc,state:c.quarters[0].opening.slice()};
});
account(fl,'STOCK:forest:edible',0);
const plantAccounts=lanes.map((r,i)=>{const a='STOCK:forest:forage:'+['browse','mast'][i];L.addAccount(a,F,r,sum(forest.plant_lanes[i].phases[0].opening)*area);return a;});
let banks=forest.plant_lanes.map(l=>l.phases[0].opening.slice());
const loop=refugeLoop();
// Stable forest allocations by group, no transfer or pooled unused local quota.
function localRoute(h,r,id,cap){const key='ACCESS:V120k:'+id+':'+r;if(!L.routes.has(key)){const a={id:key,from_habitat:h,to_habitat:h,resource_id:r,status:'provisional',capacity_per_period:cap,provenance:L.prov};L.routes.set(key,a);L.l.access.push(a);}return key;}
// One fixed route cap per group across seasons, plus stricter season-specific
// check via parcel/visit witness below. No claim of actual route capacity.
const forestRoutes=new Map(forest.groups.map(x=>[x.id,localRoute(F,R.wild,x.id,x.n*92*d.energyAudit.inherited_proxy_daily_kg)]));
const grassSpecs=[...p.wemic.tribes.map(t=>({...t,area:t.area_km2,policy:'productive',density:p.wemic.density,forage:p.wemic.forage,cap:p.wemic.cap,access:p.wemic.access})),
 {...p.regional.free_wild,area:p.regional.free_wild.conditional_area_km2,policy:'reference',prides:[]}];
const oldPop=new Map(wl.populations.map(x=>[x.id,x]));
for(const t of grassSpecs){
 const h=t.habitat;hab(h,t.area,wl);
 // All local mandatory identities preserved, no conversion accessible from them.
 for(const q of wl.populations.filter(x=>x.habitat_id===h&&!x.id.startsWith('SUPPORT:')))pop(wl,q.id);
 const benchmark=stageScreen(t.density,pol.scenarios.find(x=>x.name===t.policy).policy);
 t.specs=t.cohorts.map((c,i)=>{
   const a=wl.accounts.find(x=>x.habitat_id===h&&x.resource_id===(i?R.liveAnt:R.liveBuff));
   const r=c.quarters[0];near(dot(r.opening,r.mass),benchmark.rows[i].opening);
   near(dot(r.pre,r.mass),benchmark.rows[i].peak);
   near(r.production,benchmark.rows[i].event.production);near(r.natural,benchmark.rows[i].event.natural);
   pop(wl,a.population_id,sum(r.opening)*t.area);account(wl,a.id,dot(r.opening,r.mass)*t.area,a.population_id);
   return {c,support:a.population_id,acc:a.id,state:r.opening.slice()};
 });
 for(const r of [R.wild,R.forage])account(wl,h+'/'+r,0);
 for(const id of t.prides)localRoute(h,R.wild,id,46*7.5*92);
}
// Other regional wild-food demands remain individually open. Use original
// habitats but no area or production credit, no transfers or agricultural labour.
const remote=p.regional.bounds.filter(x=>x.habitat!==U).map(x=>x.habitat);
for(const h of remote){
 const old=wl.habitats.find(x=>x.id===h);L.habitat(h,old.region_id,null,{physical_placement_verified:false,prior_area_km2:old.area_km2});
 for(const x of wl.populations.filter(x=>x.habitat_id===h&&!x.id.startsWith('SUPPORT:')&&wl.periods[4].demands.some(y=>y.population_id===x.id&&y.resource_id===R.wild)))pop(wl,x.id);
}
const prior=row=>row.id.split(':').at(-1);
function applyPhase(s,q,A){
 const r=s.c.quarters[q];
 s.state=verifyCohort(r,s.state);
 near(L.stock(s.acc),dot(r.opening,r.mass)*A,'live opening');
 L.produce(s.acc,r.production*A);L.loss(s.acc,r.natural*A,'pre-additional-removal natural mortality');
 L.loss(s.acc,dot(r.competition,r.mass)*A,'protected competing predators');
 L.loss(s.acc,dot(r.other,r.mass)*A,'inherited additional nonfocal loss');
 L.loss(s.acc,dot(r.density_loss,r.mass)*A,'conditional density-dependent survival feedback; no food/export credit');
 return r;
}
function finishPhase(s,r,A,m){
 L.convert(s.acc,m,dot(r.focal,r.mass)*A,s.c.edible);
 near(L.stock(s.acc),dot(r.closing,r.mass)*A,'live closing');
}
const summaries=[],outside=[];
for(let t=0;t<8;t++){
 const q=t%4,days=DAYS[q];L.begin(t);L.p.days=days;
 // Forest: production splits and finite-age bank. Nutrition funded first;
 // biological pulse is cyclic (previous cycle also fed), no external bank.
 for(let i=0;i<2;i++){
  const lane=forest.plant_lanes[i],r=lane.phases[q],a=plantAccounts[i];
  banks[i]=verifyPlant(lane,q,banks[i]);
  near(L.stock(a),sum(r.opening)*area);L.produce(a,r.gross*area);
  L.loss(a,r.inaccessible*area,'seasonal inaccessible dry plant material');
  L.loss(a,r.storage_loss*area,'finite age storage mortality/spoilage');
  L.loss(a,r.expiry*area,'unused/expired dry material, no carry credit');
  for(const s of forestSpecs){
   const kg=s.c.quarters[q][i?'mast_kg':'browse_kg']*area,dem=L.demand(i?'mast':'browse',s.support,F,lanes[i],kg);
   L.allocate(a,dem,kg,L.route(F,F,lanes[i]));
  }
  near(L.stock(a),sum(r.closing)*area);
 }
 for(const s of forestSpecs){const r=applyPhase(s,q,area);finishPhase(s,r,area,'STOCK:forest:edible');}
 const ff=forest.food[q];let delivered=0;
 const start=sum(DAYS.slice(0,q))+Math.floor(t/4)*365;
 const visited=Array.from({length:days},(_,j)=>(start+j)%92);
 assert.equal(new Set(visited).size,days,'each seasonal patch visited at most once');
 for(let j=0;j<visited.length;j++){const [a,b]=loop[visited[j]], [c,e]=loop[(visited[j]+1)%92];assert.equal(Math.abs(a-c)+Math.abs(b-e),1);}

 for(const x of forest.groups){
  const n=checkHunt({group:x,food:ff,access:forest.access,days,largeCap:forest.large_capture_cap,smallCap:forest.small_capture_cap,ration:d.energyAudit.inherited_proxy_daily_kg});
  const dem=L.demand('animal',x.id,F,R.wild,n);L.allocate('STOCK:forest:edible',dem,n,forestRoutes.get(x.id));delivered+=n;
 }
 near(L.stock('STOCK:forest:edible'),0,'no carry of edible meat');
 // Grassland local forage, followed by protected quotas and focal offtake.
 let wDelivered=0,freeDelivered=0,peak=0;
 for(const t0 of grassSpecs){
  const h=t0.habitat,A=t0.area,c=t0.cohorts,grass=h+'/'+R.forage,meat=h+'/'+R.wild;
  const food=t0.food[q],pds=wl.periods[4+q].demands.filter(x=>x.habitat_id===h&&!x.population_id.startsWith('SUPPORT:'));
  const gross=A*t0.forage*GS[q],avail=gross*GA[q];L.produce(grass,gross);L.loss(grass,gross-avail,'inaccessible seasonal grass');
  for(const s of t0.specs){const r=s.c.quarters[q],kg=r.dry_kg*A;const dem=L.demand('forage',s.support,h,R.forage,kg);L.allocate(grass,dem,kg,L.route(h,h,R.forage));}
  for(const d0 of pds.filter(x=>x.resource_id===R.forage&&x.required!==null)){
    const dem=L.demand(prior(d0),d0.population_id,h,R.forage,d0.required);L.allocate(grass,dem,d0.required,L.route(h,h,R.forage));
  }
  L.loss(grass,L.stock(grass),'unconsumed dry grass turnover; no bank');
  for(const s of t0.specs){const r=applyPhase(s,q,A);finishPhase(s,r,A,meat);}
  const peakKg=sum(c.map(x=>x.quarters[q].peak_kg))+(t0.known_mandatory_biomass_kg||0)/A;
  assert.ok(peakKg<=t0.cap+1e-7,'historical biomass cap');if(h!==U)peak=Math.max(peak,peakKg);
  if(h===U){
    const ds=pds.filter(x=>x.resource_id===R.wild&&x.required!==null);
    near(sum(ds.map(x=>x.required)),food.required[0]);near(food.required[0],food.delivered[0]);
    for(const d0 of ds){const dem=L.demand(prior(d0),d0.population_id,h,R.wild,d0.required);L.allocate(meat,dem,d0.required,L.route(h,h,R.wild));freeDelivered+=d0.required;}
  }else{
    const totalAnnual=sum(c.map(x=>sum(x.quarters.map(r=>dot(r.focal,r.mass)+dot(r.density_loss,r.mass)))*x.edible))*A; // all focal lane, including unused excess (no credit)
    const i=Number(h.split('tribe').at(-1));
    t0.prides.forEach((id,j)=>{
      const cap=totalAnnual*WS[q]/30*prideAccess(i,j,t0.access[q]);near(cap,food.capacity[j]);
      const need=46*7.5*days;near(need,food.delivered[j]);assert.ok(need<=cap+1e-6,'pride local accessible surplus');
      const dem=L.demand('wild',id,h,R.wild,need);L.allocate(meat,dem,need,localRoute(h,R.wild,id,46*7.5*92));wDelivered+=need;
    });
  }
  near(L.stock(meat),0,'no free export or perishable store');
  for(const d0 of pds.filter(x=>x.required===null||![R.wild,R.forage].includes(x.resource_id))){
    L.demand(prior(d0),d0.population_id,h,d0.resource_id,d0.required);
    outside.push({period:L.p.id,habitat:h,population_id:d0.population_id,resource_id:d0.resource_id,required:d0.required,reason:'unresolved diet or non-R3 agriculture requirement'});
  }
 }
 for(const h of remote){
  const ds=wl.periods[4+q].demands.filter(x=>x.habitat_id===h&&x.resource_id===R.wild);
  for(const r of ds){L.demand(prior(r),r.population_id,h,R.wild,r.required);outside.push({period:L.p.id,habitat:h,population_id:r.population_id,resource_id:r.resource_id,required:r.required,reason:'independent local producer or freight not verified'});}
 }
 const ds=L.p.demands.filter(x=>x.required!==null&&([R.wild,R.forage,...lanes].includes(x.resource_id))&&!remote.includes(x.habitat_id));
 assert(ds.every(x=>x.unmet<1e-6+1e-9*x.required),'scoped quantified prey/forage closure');
 summaries.push({period:L.p.id,known_target_rows:ds.length,known_target_unmet:sum(ds.map(x=>x.unmet)),forest_fed_kg:delivered,wemic_fed_kg:wDelivered,free_wild_fed_kg:freeDelivered,peak_wemic_kg_km2:peak,visited_cells_per_herd:days,first_loop_index:start%92,visited_cell_indices:visited});
 L.end();
}
for(const s of [...forestSpecs,...grassSpecs.flatMap(t=>t.specs)])s.state.forEach((n,i)=>near(n,s.c.quarters[0].opening[i],'two-cycle stage closure'));
for(const a of L.l.accounts){const rows=L.l.periods.map(t=>t.stocks.find(r=>r.id===a.id));near(rows[0].opening,rows[3].closing,'cycle1 stock');near(rows[0].opening,rows[7].closing,'cycle2 stock');}
const validation=validateResourceLedger(L.l);assert(!validation.all_finite_demands_met,'regional/unresolved requirements retained');
const out=rec+'v120k_terrestrial_candidate_ledger.json.gz',gz=zlib.gzipSync(JSON.stringify(L.l),{level:9,mtime:0});
if(write)fs.writeFileSync(out,gz);else assert(gz.equals(fs.readFileSync(out)),'exact R3 ledger replay');
const report={version:'V120k',scope:'conditional local prey and forage; remote demands open',plan:{path:planPath,sha256:sha(planPath)},ledger:{path:out,sha256:sha(out)},validation,summaries,refuge_loop:loop,
 outside_target_rows:outside.length,outside_reason_counts:Object.fromEntries([...new Set(outside.map(x=>x.reason))].map(k=>[k,outside.filter(x=>x.reason===k).length])),
 unresolved_diet_rows:outside.filter(x=>x.required===null).length,remote_wild_food_deficit_kg:sum(outside.filter(x=>remote.includes(x.habitat)).map(x=>x.required||0))/2,
 other_scoped_requirements_held:true,unknown_requirements_not_zero:true,global_ecological_feasibility:false,physical_accommodation_verified:false,resource_credit_authorized:false,area_credit_authorized:false};
const rp=rec+'v120k_terrestrial_candidate_replay.json',bytes=JSON.stringify(report,null,2)+'\n';if(write)fs.writeFileSync(rp,bytes);else assert.equal(bytes,fs.readFileSync(rp,'utf8'),'exact R3 report replay');
console.log('PASS R3 two-cycle local prey/forage; 361 gibberling herds, 240 prides, free-wild local; remote wild food and unknown requirements remain unmet/held');
