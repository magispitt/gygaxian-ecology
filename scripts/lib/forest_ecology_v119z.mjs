// M3 Prompt 11: reuse V119x biomass and V119m daily shared-quota engines.
// New plant ration and natural-carrion adapter; no second physical prey stock.
import assert from 'node:assert/strict';
import {dryRations,allocateForestPlants,targetBiomass} from './forest_trophic_v120d.mjs';
import {simulate} from '../v119m_spatial_forest.mjs';
import {makePreyEngine,preyIds} from './gibberling_prey_v119x.mjs';
export const sum=a=>a.reduce((s,v)=>s+v,0), DAYS=364, Q=91;
export const edible=z=>z<5?.65:.8;
export const openingBiomass=k=>[...k.inputs.ungulates.map(([,t,m])=>sum(t.map((v,i)=>v*m[i]))),...k.inputs.rodents.map(([,t,,,m])=>t[0]*m)];
// Scale the temperate demographic functional analogue to historical warm biomass,
// not literal warm deer/bison species, nor evidence of their vital rates.
export function scalePrey(k,target){const c=structuredClone(k),factor=target/sum(openingBiomass(k));for(const u of c.inputs.ungulates)u[1]=u[1].map(v=>v*factor);for(const r of c.inputs.rodents){r[1]=r[1].map(v=>v*factor);r[3]=r[3].map(v=>v*factor);}return c;}
export function allocateShared(required,available){const total=sum(required),f=total?Math.min(1,available/total):0;return required.map(v=>v*f);}
export function runForest({id,area,groups,k,cfg,cropFraction=0,forageYield=15000,cropYield=10000,plantSeason=[.10,.35,.35,.20],plantAccess=[.55,.85,.85,.65]}){
 const hunting=groups.filter(g=>g.diet.animal>0),wildArea=area*(1-cropFraction),prey=makePreyEngine(k,{...cfg,captureNatural:true}),history=[];
 assert(hunting.length&&wildArea>0);
 let active,cell,next,home,opened,plants,carrion,previousBiomass=openingBiomass(k),first=true;
 const wrapper={
  init(x){({active,cell}=x);prey.init(x);previousBiomass=previousBiomass.map(v=>v*cell*sum(Array.from(active)));},
  positions(x){next=x.next;home=Array.from(x.pos);prey.positions(x);},
  begin({year,quarter}){
   const q=quarter,activeArea=cell*sum(Array.from(active)),supportReq=cfg.trophic?dryRations(previousBiomass,q,cfg.trophic):previousBiomass.map((v,i)=>v*(i<5?.02:.10)*Q);
   const forageReq=groups.map(g=>(g.diet.forage||0)/4),cropReq=groups.map(g=>(g.diet.crop||0)/4);
   // Gross production is one seasonal dry-mass pool, eligible food only.
   // No carry: unavailable/unharvested plants turn over; not edible to another account.
   const lanes=cfg.trophic?allocateForestPlants(supportReq,forageReq,forageYield*activeArea,q,cfg.trophic,cfg.shockYears?.includes(year)?.75:1):null;
   const forageProd=lanes?sum(lanes.gross):forageYield*activeArea*plantSeason[q]*(cfg.shockYears?.includes(year)?.75:1);
   const cropProd=cropYield*area*cropFraction*plantSeason[q]*(cfg.shockYears?.includes(year)?.75:1);
   const fodder=lanes?lanes.fed:allocateShared([...supportReq,...forageReq],forageProd*plantAccess[q]);
   const crops=allocateShared(cropReq,cropProd*plantAccess[q]),rawFeedFactor=sum(supportReq)?sum(fodder.slice(0,7))/sum(supportReq):1,feedFactor=lanes?Math.min(1,rawFeedFactor):rawFeedFactor;
   plants={supportReq,supportFed:fodder.slice(0,7),forageReq,forageFed:fodder.slice(7),cropReq,cropFed:crops,forageProd,cropProd,feedFactor,activeArea,...(lanes?{lanes,targetRations:dryRations(targetBiomass(k,q).map(v=>v*activeArea),q,cfg.trophic)}:{})};
   opened=prey.begin({year,quarter,feedFactor,...(lanes?{feedFactors:lanes.feedFactors}:{})});return {quotas:opened.quotas,...(opened.quotasByClass?{quotasByClass:opened.quotasByClass}:{})};
  },
  end({harvest,harvestByClass,year,quarter,groupFedKg,positions}){
   const b=prey.end({harvest,harvestByClass,year,quarter}),moldFed=hunting.map(()=>0),naturalRaw=preyIds.map(()=>0),cap=cfg.carrionFraction;
   // Natural deaths are already deducted by the V119x engine. Transfer only
   // collected raw carcasses into edible stock; subtract same mass from natural loss.
   // The per-patch arrays are ephemeral; no reuse by other groups.
   const carrionRaw=opened.naturalByPatch;
   for(let i=0;i<hunting.length;i++){
    const gibCarrion=cfg.gibCarrionFraction>0&&hunting[i].profile==='V6A001';
    if((!hunting[i].mold&&!gibCarrion)||(!cap&&!gibCarrion))continue;
    let wanted=Math.max(0,hunting[i].diet.animal/4-groupFedKg[i]);const start=gibCarrion?positions[i]:home[i],seen=new Set([start]),queue=[[start,0]],radius=gibCarrion?0:cfg.carrionRadius;
    for(let z=0;z<queue.length;z++){const [p,depth]=queue[z];if(depth>=radius)continue;for(let dir=0;dir<4;dir++){const x=next[p*4+dir];if(active[x]&&!seen.has(x)){seen.add(x);queue.push([x,depth+1]);}}}
    for(const [p] of queue){for(let s=0;s<(gibCarrion?5:7)&&wanted>1e-8;s++){
     const rawAvailable=carrionRaw[s][p]; // scale opening availability only once, below
     const raw=Math.min(rawAvailable,wanted/edible(s));if(raw>0){carrionRaw[s][p]-=raw;naturalRaw[s]+=raw;moldFed[i]+=raw*edible(s);wanted-=raw*edible(s);}
    }if(wanted<=1e-8)break;}
   }
   // All natural carcass arrays were multiplied once at begin below via adapter.
   for(let z=0;z<7;z++)assert(naturalRaw[z]<=b.prey[z].naturalMortalityKg+1e-6);
   previousBiomass=b.prey.map(p=>p.closingKg);
   const out={...b,plants,naturalCarrionRawKg:naturalRaw,carrionFedKg:moldFed};
   history.push(out);return out;
  }
 };
 // Apply seasonal accessible fraction ONCE to the shared raw natural-death stock.
 const begin=wrapper.begin;wrapper.begin=x=>{const ret=begin(x);for(const a of opened.naturalByPatch)for(let p=0;p<a.length;p++)a[p]*=(cfg.gibCarrionFraction>0&&id==='gibberling_forest'?cfg.gibCarrionFraction:cfg.carrionFraction);return ret;};
 const demand=sum(hunting.map(g=>g.diet.animal)),input={areaKm2:wildArea,demand,normal:[1,1,1,1],adaptive:[[1,1,1,1]]};
 const result=simulate({name:id,areaFactor:1,seed:cfg.seed,years:1,shock:false,steps:cfg.steps,breadth:cfg.breadth,blocked:cfg.blocked,window:cfg.window},input,{sizes:hunting.map(g=>g.n),groupDailyDemandKg:hunting.map(g=>g.diet.animal/DAYS),homeKeys:hunting.map(g=>g.homeKey||null),allowSharedStarts:cfg.allowSharedStarts??true,exactArea:true,finiteGrid:true,seasonModel:wrapper,...(cfg.trophic?{groupRodentEdibleCapKg:hunting.map(g=>g.n*cfg.trophic.rodentCapturePerMemberNight*cfg.trophic.rodentCapEdibleKgPerCapture)}:{})});
 return {result,groups,hunting,area,wildArea,cropFraction,forageYield,cropYield};
}
