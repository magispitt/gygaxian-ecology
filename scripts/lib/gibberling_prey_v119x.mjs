// Conditional patch-level prey model. V119k inputs and survival/recruitment
// equations reused; new seasonal removal and density cap explicitly provisional.
import assert from 'node:assert/strict';
const sum=a=>a.reduce((s,v)=>s+v,0);
const close=(a,b)=>Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b));
const UQ=[.3,.2,.2,.3];
export const preyIds=['red_deer','wild_boar','roe_deer','european_bison','moose','bank_vole','yellow_necked_mouse'];
export function makePreyEngine(k,config){
 let active,cell,cells,component,components,herdComponents,initialPatches,period;
 const specs=[
  ...k.inputs.ungulates.map(([name,t,m,s,r],i)=>({id:preyIds[i],name,t,m,s,r,ung:true,edible:.65,share:.35*(config.shareFactor??1),pred:.7})),
  ...k.inputs.rodents.map(([name,t,s,r,m],i)=>({id:preyIds[i+5],name,t,m:[m],s,r,ung:false,edible:.8,share:.1*(config.shareFactor??1),pred:.8}))
 ];
 const capMultiple=config.retentionCap??1.1;
 const states=specs.map(sp=>({...sp,cohorts:sp.ung?sp.t.length:1}));
 assert.ok(capMultiple>=1&&states.every(s=>s.share>=0&&s.share<=1));
 let maxLocalResidual=0,maxRegionalResidual=0;
 function check(a,b,regional=false){const r=Math.abs(a-b);if(regional)maxRegionalResidual=Math.max(maxRegionalResidual,r);else maxLocalResidual=Math.max(maxLocalResidual,r);assert.ok(close(a,b),'prey biomass residual '+r);}
 const mass=(s,p)=>{let v=0;for(let j=0;j<s.cohorts;j++)v+=s.counts[p*s.cohorts+j]*s.m[j];return v;};
 function init(x){({active,cell}=x);cells=active.length;
  for(const s of states){s.counts=new Float64Array(cells*s.cohorts);s.annualSurplus=new Float64Array(s.counts.length);s.focal=new Float64Array(s.counts.length);s.rawAtHarvest=new Float64Array(cells);
   for(let p=0;p<cells;p++)if(active[p])for(let j=0;j<s.cohorts;j++)s.counts[p*s.cohorts+j]=s.t[j]*cell;
  }
 }
 function positions({pos,next,sizes}){component=new Int32Array(cells);component.fill(-1);components=[];for(let p=0;p<cells;p++)if(active[p]&&component[p]<0){const cid=components.length,queue=[p];component[p]=cid;for(let j=0;j<queue.length;j++){const u=queue[j];for(let d=0;d<4;d++){const v=next[u*4+d];if(active[v]&&component[v]<0){component[v]=cid;queue.push(v);}}}components.push({id:cid,patches:queue.length,people:0,herds:0});}
  initialPatches=Array.from(pos);herdComponents=Array.from(pos,(p,i)=>{const c=components[component[p]];c.people+=sizes[i];c.herds++;return c.id;});
 }
 function begin({year,quarter:q,feedFactor=1,feedFactors=null}){
  assert.ok(feedFactor>=0&&feedFactor<=1);const recruitment=((config.shockYears??[]).includes(year)?.75:1)*feedFactor;
  const quotas=new Float64Array(cells),quotasByClass=config.separatePreyClasses?[new Float64Array(cells),new Float64Array(cells)]:null,summaries=[],naturalByPatch=config.captureNatural?states.map(()=>new Float64Array(cells)):null;
  for(const s of states){
   const A={id:s.id,name:s.name,openingKg:0,productionKg:0,recruitKg:0,growthKg:0,recruits:0,naturalMortalityKg:0,otherPredatorKg:0,otherMortalityKg:0,potentialFocalRawKg:0,actualFocalRawKg:0,actualEdibleKg:0,densityTurnoverKg:0,closingKg:0,closingCount:0,openingCount:0,targetCount:0,belowTargetPatchStages:0};
   summaries.push(A);s.focal.fill(0);
   const effectiveRecruitment=feedFactors?((config.shockYears??[]).includes(year)?.75:1)*feedFactors[summaries.length-1]:recruitment;
   for(let p=0;p<cells;p++)if(active[p]){
    const i=p*s.cohorts,opening=mass(s,p);A.openingKg+=opening;
    let openingCount=0;for(let j=0;j<s.cohorts;j++)openingCount+=s.counts[i+j];A.openingCount+=openingCount;
    let birth=0,growth=0,natural=0;
    if(s.ung&&q===0){
     const cur=Array.from(s.counts.subarray(i,i+s.cohorts)),ratio=sum(cur)/(sum(s.t)*cell),fb=Math.max(0,Math.min(1.5,1+.5*(1-ratio)));
     birth=cur.at(-1)*.5*s.r*effectiveRecruitment*fb;
     const pre=new Array(s.cohorts).fill(0);pre[0]=birth;
     for(let j=0;j<s.cohorts;j++){const surv=cur[j]*s.s[j],dest=Math.min(j+1,s.cohorts-1);pre[dest]+=surv;growth+=surv*(s.m[dest]-s.m[j]);natural+=(cur[j]-surv)*s.m[j];}
     for(let j=0;j<s.cohorts;j++){s.counts[i+j]=pre[j];s.annualSurplus[i+j]=Math.max(0,pre[j]-s.t[j]*cell);}
    }else if(!s.ung){
     const cur=s.counts[i],ratio=cur/(s.t[q]*cell),fb=Math.max(0,Math.min(1.8,1+.8*(1-ratio)));
     birth=s.r[q]*cell*effectiveRecruitment*ratio*fb;const surv=cur*s.s[q];natural=(cur-surv)*s.m[0];s.counts[i]=surv+birth;
    }
    const recruitKg=birth*s.m[0],production=recruitKg+growth;A.recruits+=birth;A.recruitKg+=recruitKg;A.growthKg+=growth;A.productionKg+=production;A.naturalMortalityKg+=natural;if(naturalByPatch)naturalByPatch[summaries.length-1][p]=natural;
    let compKg=0,otherKg=0;
    const replacementOK=!config.strictReplacement||!s.ung||s.counts.subarray(i,i+s.cohorts).every((n,j)=>n+1e-8>=s.t[j]*cell);
    for(let j=0;j<s.cohorts;j++){
     const target=s.ung?s.t[j]*cell:s.t[(q+1)%4]*cell,surplus=Math.max(0,s.counts[i+j]-target);
     const plan=s.ung?Math.min(surplus,s.annualSurplus[i+j]*UQ[q]):surplus;
     const comp=plan*s.pred*(1-s.share),other=plan*(1-s.pred),focal=replacementOK?plan*s.pred*s.share:0;
     s.counts[i+j]-=comp+other;s.focal[i+j]=focal;compKg+=comp*s.m[j];otherKg+=other*s.m[j];A.potentialFocalRawKg+=focal*s.m[j];quotas[p]+=focal*s.m[j]*s.edible;if(quotasByClass)quotasByClass[s.ung?0:1][p]+=focal*s.m[j]*s.edible;
    }
    A.otherPredatorKg+=compKg;A.otherMortalityKg+=otherKg;s.rawAtHarvest[p]=mass(s,p);check(opening+production-natural-compKg-otherKg,s.rawAtHarvest[p]);
   }
  }
  const componentQuota=new Float64Array(components.length);for(let p=0;p<cells;p++)if(active[p])componentQuota[component[p]]+=quotas[p];
  period={quotas,quotasByClass,summaries,componentQuota,recruitment};return {quotas,...(quotasByClass?{quotasByClass}:{}),...(naturalByPatch?{naturalByPatch}:{})};
 }
 function end({harvest,harvestByClass=null,year,quarter:q}){
  const {quotas,quotasByClass,summaries,componentQuota,recruitment}=period;
  for(let p=0;p<cells;p++)if(active[p]){
   const fraction=quotas[p]?harvest[p]/quotas[p]:0;assert.ok(fraction>=0&&fraction<=1+1e-8,'patch quota exceeded');
   let localEdible=0;
   for(let z=0;z<states.length;z++){
    const s=states[z],A=summaries[z],i=p*s.cohorts;let raw=0,turn=0;
    for(let j=0;j<s.cohorts;j++){
     const lane=s.ung?0:1, classFraction=quotasByClass?(quotasByClass[lane][p]?harvestByClass[lane][p]/quotasByClass[lane][p]:0):fraction;assert.ok(classFraction>=0&&classFraction<=1+1e-8);
     const removal=s.focal[i+j]*Math.min(1,classFraction);s.counts[i+j]-=removal;raw+=removal*s.m[j];
     const target=(s.ung?s.t[j]:s.t[(q+1)%4])*cell;
     // Unharvested surplus can remain live, up to an explicit density cap.
     // Excess turnover/emigration does NOT become food or count as a kill.
     if(!s.ung||q===3){const excess=Math.max(0,s.counts[i+j]-capMultiple*target);s.counts[i+j]-=excess;turn+=excess*s.m[j];}
     assert.ok(s.counts[i+j]>=-1e-8);A.closingCount+=s.counts[i+j];A.targetCount+=target;if(s.counts[i+j]<target-1e-7)A.belowTargetPatchStages++;
    }
    const closing=mass(s,p);check(s.rawAtHarvest[p]-raw-turn,closing);A.actualFocalRawKg+=raw;A.actualEdibleKg+=raw*s.edible;localEdible+=raw*s.edible;A.densityTurnoverKg+=turn;A.closingKg+=closing;
   }check(localEdible,harvest[p]);
  }
  const componentHarvest=new Float64Array(components.length);for(let p=0;p<cells;p++)if(active[p])componentHarvest[component[p]]+=harvest[p];
  for(const a of summaries)check(a.openingKg+a.productionKg-a.naturalMortalityKg-a.otherPredatorKg-a.otherMortalityKg-a.actualFocalRawKg-a.densityTurnoverKg,a.closingKg,true);
  return {recruitmentFactor:recruitment,prey:summaries,componentCount:components.length,inhabitedComponents:components.filter(c=>c.people).map(c=>({...c,opportunityKg:componentQuota[c.id],harvestKg:componentHarvest[c.id]})),uninhabitedComponentOpportunityKg:components.filter(c=>!c.people).reduce((v,c)=>v+componentQuota[c.id],0),maximumLocalBalanceResidualKg:maxLocalResidual,maximumRegionalBalanceResidualKg:maxRegionalResidual,...(year===0&&q===0?{initialGroupPatches:initialPatches,groupComponents:herdComponents}:{})};
 }
 return {init,positions,begin,end};
}
