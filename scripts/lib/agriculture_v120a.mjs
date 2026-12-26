// M3 Prompt 12. Conditional arithmetic; shared ledger and allocation primitives.
import assert from 'node:assert/strict';
import {SCHEMA,validateResourceLedger} from './resource_ledger.mjs';
import {allocateShared,sum,DAYS,Q} from './forest_ecology_v119z.mjs';
export {sum,DAYS,Q,allocateShared};
export const R={crop:'RES:crop_dry',forage:'RES:forage_dry',wild:'RES:animal_edible',managed:'RES:managed_animal_edible',unknown:'RES:ag_diet_unresolved',labor:'RES:ag_worker_day',liveBuff:'RES:live:buffalo',liveAnt:'RES:live:antelope',liveCattle:'RES:live:cattle_analogue'};
const defs=[[R.crop,'kg_dry','physical'],[R.forage,'kg_dry','physical'],[R.wild,'kg_edible_wet','physical'],[R.managed,'kg_edible_wet','physical'],[R.unknown,'kg_edible_wet','physical'],[R.labor,'worker_day','service'],...[R.liveBuff,R.liveAnt,R.liveCattle].map(x=>[x,'kg_live_wet','physical'])];
const eps=1e-9;
export function mass(h){return h.a*h.ma+h.y*h.my;}
export function makeHerd(n,p){return {...p,a:n*(1-p.youngFraction),y:n*p.youngFraction,targetA:n*(1-p.youngFraction),targetY:n*p.youngFraction,quotaA:0,quotaY:0};}
// Surplus is strictly above target stages. No harvest when replacement is lacking.
// Fixed annual pulse at beginning of year, using previous seasonal feed factor.
export function renew(h,feed=1,shock=1){
 assert(feed>=0&&feed<=1&&shock>=0&&shock<=1);
 const before=mass(h),mature=h.y*h.youngMaturationSurvival,adultSurv=h.a*h.adultSurvival;
 const natural=(h.a-adultSurv)*h.ma+(h.y-mature)*h.my;
 const births=adultSurv*h.femaleFraction*h.recruitsPerFemale*feed*shock;
 // V119c recruitment is per opening adult female, not surviving female;
 // use opening adult all along for parity (birth rate includes annual losses).
 const recruits=h.a*h.femaleFraction*h.recruitsPerFemale*feed*shock;
 h.a=adultSurv+mature;h.y=recruits;
 const production=mature*(h.ma-h.my)+recruits*h.my;
 assert(Math.abs(before+production-natural-mass(h))<1e-7*Math.max(1,before));
 h.quotaA=Math.max(0,h.a-h.targetA);h.quotaY=Math.max(0,h.y-h.targetY);
 // Hold all harvest if either life-stage target failed to replace.
 if(h.a<h.targetA-1e-7||h.y<h.targetY-1e-7){h.quotaA=0;h.quotaY=0;}
 return {production,natural,recruits,mature,adultSurv,births_if_survivor_basis:births,opening:before,targetGapA:Math.max(0,h.targetA-h.a),targetGapY:Math.max(0,h.targetY-h.y)};
}
export const quota=h=>h.quotaA*h.ma+h.quotaY*h.my;
export function harvest(h,kg){const q=quota(h);assert(kg>=0&&kg<=q+1e-6*Math.max(1,q));const f=q?Math.min(1,kg/q):0,da=h.quotaA*f,dy=h.quotaY*f;h.a-=da;h.y-=dy;h.quotaA-=da;h.quotaY-=dy;return da*h.ma+dy*h.my;}
export function cropPlan({areaHa,seedKg,labourDays,seedRate,daysPerHa}){return Math.min(areaHa,seedKg/seedRate,labourDays/daysPerHa);}
export function accessibleTransport({stock,required,workerDays,kgPerDay,cap,loss}){
 assert(loss>=0&&loss<1);return Math.max(0,Math.min(stock,required/(1-loss),workerDays*kgPerDay,cap));
}
// Generic GE-RESOURCE-1 assembler; every flow debits a single physical or service stock.
export class Ledger {
 constructor(id,exclusive,census,sources){this.l={schema:SCHEMA,scenario_id:id,exclusive_set:exclusive,census_ref:census,sources,regions:[],habitats:[],populations:[],resources:defs.map(([id,unit,kind])=>({id,unit,kind,provenance:['MODEL']})),accounts:[],access:[],parameters:[],dependencies:[],holds:[],periods:[]};this.accounts=new Map();this.routes=new Map();this.closing=new Map();this.prov=['MODEL'];}
 region(id){if(!this.l.regions.some(x=>x.id===id))this.l.regions.push({id,provenance:this.prov});}
 habitat(id,region,area,extra={}){this.region(region);this.l.habitats.push({id,region_id:region,area_km2:area,provenance:this.prov,...extra});}
 pop(id,hab,n,role,extra={}){this.l.populations.push({id,habitat_id:hab,quantity:n,unit:'individual',role,provenance:this.prov,...extra});}
 addAccount(id,hab,resource,opening=0,owner=null){assert(!this.accounts.has(id));const a={id,habitat_id:hab,resource_id:resource,population_id:owner,stock_key:id,provenance:this.prov};this.accounts.set(id,a);this.closing.set(id,opening);this.l.accounts.push(a);}
 route(from,to,r,cap=null,status='provisional'){const id='ACCESS:'+from+'>'+to+':'+r;if(!this.routes.has(id)){const a={id,from_habitat:from,to_habitat:to,resource_id:r,capacity_per_period:cap,status,provenance:this.prov};this.routes.set(id,a);this.l.access.push(a);}return id;}
 begin(t){this.p={id:'Y'+Math.floor(t/4)+'Q'+(t%4+1),ordinal:t,season:['winter','spring','summer','autumn'][t%4],days:Q,stocks:[],transfers:[],conversions:[],allocations:[],demands:[]};this.rows=new Map();this.serial=0;for(const [id,opening] of this.closing){const r={id,opening,production:0,closing:opening,losses:[],provenance:this.prov};this.rows.set(id,r);this.p.stocks.push(r);}}
 stock(id){return this.rows.get(id).closing;}
 delta(id,n){const r=this.rows.get(id);r.closing+=n;assert(r.closing>=-1e-6*Math.max(1,r.opening,r.production),id+' insufficient stock '+r.closing);if(r.closing<0)r.closing=0;}
 produce(id,n){if(n<=eps)return;const r=this.rows.get(id);r.production+=n;r.production_ref=this.p.id+':produce:'+id;this.delta(id,n);}
 loss(id,n,reason){if(n<=eps)return;assert(n<=this.stock(id)+1e-6*Math.max(1,this.stock(id)));this.rows.get(id).losses.push({amount:n,reason});this.delta(id,-n);}
 flow(prefix){return this.p.id+':'+prefix+':'+this.serial++;}
 transfer(from,to,amount,route){if(amount<=eps)return;this.delta(from,-amount);this.delta(to,amount);this.p.transfers.push({id:this.flow('transfer'),from,to,amount,access_id:route,provenance:this.prov});}
 convert(from,to,input,yieldFactor){if(input<=eps)return;const a=this.accounts.get(from),b=this.accounts.get(to),u=this.l.resources.find(r=>r.id===a.resource_id).unit,v=this.l.resources.find(r=>r.id===b.resource_id).unit;const output=input*yieldFactor;this.delta(from,-input);this.delta(to,output);this.p.conversions.push({id:this.flow('convert'),from,to,input,output,yield:yieldFactor,basis:v+'/'+u,provenance:this.prov});}
 demand(id,pop,hab,r,required){const d={id:this.p.id+':'+pop+':'+id,population_id:pop,habitat_id:hab,resource_id:r,required,satisfied:0,unmet:required,provenance:this.prov};this.p.demands.push(d);return d;}
 allocate(account,d,amount,route){if(amount<=eps)return;assert(d.required!==null&&amount<=d.unmet+1e-6*Math.max(1,d.required));this.delta(account,-amount);d.satisfied+=amount;d.unmet=Math.max(0,d.required-d.satisfied);this.p.allocations.push({id:this.flow('allocate'),account_id:account,demand_id:d.id,amount,access_id:route,provenance:this.prov});}
 shared(account,demands,limit=Infinity){const cap=Math.min(this.stock(account),limit),a=this.accounts.get(account);for(const [i,v] of allocateShared(demands.map(d=>d.unmet),cap).entries())this.allocate(account,demands[i],v,this.route(a.habitat_id,demands[i].habitat_id,a.resource_id));}
 end(){for(const [id,r] of this.rows)this.closing.set(id,r.closing);this.l.periods.push(this.p);}
 validate(){return validateResourceLedger(this.l);}
}
