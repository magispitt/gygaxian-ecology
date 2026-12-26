// Opt-in V120d: diet-eligible fractions of a single dry plant production pool.
// Every quantity is conditional; never added to mandatory wildlife.
const sum=a=>a.reduce((s,x)=>s+x,0);
export const Q=91, edibleLarge=.65, edibleSmall=.8;
export const forest13B={
 ungulateDryRate:[.017,.025,.030,.025], // provisional seasonal rates; live mass -> dry/day
 rodentEnergyKcalPerGramDay:.75, rodentEffectiveMJPerDryKg:10,
 mastShares:[.10,.55,.10,.10,.10,.40,.80],mandatoryMastShare:.10,
 browseSeason:[.20,.30,.30,.20],mastSeason:[.10,.10,.20,.60],mastProductionShare:.20,
 browseAccess:[.55,.85,.85,.65],mastAccess:[.40,.70,.80,.75],
 rodentCapturePerMemberNight:15,rodentCapEdibleKgPerCapture:.016
};
export function mixPrey(k,ung,rod){
 const x=structuredClone(k);
 for(const u of x.inputs.ungulates)u[1]=u[1].map(n=>n*ung);
 for(const r of x.inputs.rodents){r[1]=r[1].map(n=>n*rod);r[3]=r[3].map(n=>n*rod);}
 return x;
}
export function dryRations(biomass,q,b=forest13B){
 const rate=b.rodentEnergyKcalPerGramDay*4.184/b.rodentEffectiveMJPerDryKg; // kcal/g = 4.184 MJ/kg
 return biomass.map((v,i)=>v*Q*(i<5?b.ungulateDryRate[q]:rate));
}
// Both lanes are exclusive shares of one production quantity. No duplicate
// credited mast or browse. Class-specific demand cannot use the other's surplus.
export function allocateForestPlants(supportReq,mandatoryReq,annualProd,q,b=forest13B,shock=1){
 const req=[...supportReq,...mandatoryReq],share=[...b.mastShares,...mandatoryReq.map(()=>b.mandatoryMastShare)];
 const mast=req.map((v,i)=>v*share[i]),browse=req.map((v,i)=>v-mast[i]);
 const gross=[annualProd*(1-b.mastProductionShare)*b.browseSeason[q]*shock,annualProd*b.mastProductionShare*b.mastSeason[q]*shock];
 const capacity=[gross[0]*b.browseAccess[q],gross[1]*b.mastAccess[q]];
 const needs=[browse,mast];const allocated=needs.map((a,i)=>{const total=sum(a);return a.map(v=>v*(total?Math.min(1,capacity[i]/total):0));});
 const fed=req.map((_,i)=>allocated[0][i]+allocated[1][i]);
 // Recruitment limited by the least-fed required diet lane, not other taxa's food.
 const feedFactors=supportReq.map((v,i)=>Math.min(1,...needs.map((a,j)=>a[i]?allocated[j][i]/a[i]:1)));
 return {fed,feedFactors,gross,capacity,needs:needs.map(sum),delivered:allocated.map(sum),supportLaneRequirements:needs.map(a=>a.slice(0,7)),supportLaneDelivered:allocated.map(a=>a.slice(0,7)),mandatoryLaneRequirements:needs.map(a=>a.slice(7)),mandatoryLaneDelivered:allocated.map(a=>a.slice(7))};
}
export function targetBiomass(k,q){
 return [...k.inputs.ungulates.map(([,targets,mass])=>sum(targets.map((n,i)=>n*mass[i]))),...k.inputs.rodents.map(([,t,,,m])=>t[q]*m)];
}
// Fixed target, full food one-year stage screen. This ideal quota ignores
// encounter/access loss; no harvest credited if a taxon's target does not replace.
export function idealPrey(k,shareFactor=1){
 const species=[];
 const seasonSplit=[.3,.2,.2,.3];
 for(const [name,t,m,s,r] of k.inputs.ungulates){
  const pre=t.map(()=>0);pre[0]=t.at(-1)*.5*r;let natural=0,growth=0;
  for(let i=0;i<t.length;i++){let surv=t[i]*s[i];pre[Math.min(i+1,t.length-1)]+=surv;growth+=surv*(m[Math.min(i+1,m.length-1)]-m[i]);natural+=(t[i]-surv)*m[i];}
  const surplus=sum(pre.map((n,i)=>Math.max(0,n-t[i])*m[i])),replace=pre.every((n,i)=>n+1e-10>=t[i]);
  const quota=replace?surplus*.7*.35*shareFactor*edibleLarge:0;
  species.push({name,class:'large',opening_count:sum(t),opening_kg:sum(t.map((n,i)=>n*m[i])),birth_kg:pre[0]*m[0],growth_kg:growth,natural_kg:natural,raw_surplus_kg:surplus,protected_predator_raw_kg:surplus*.7*(1-.35*shareFactor),replacement_possible:replace,quarter_edible_quota_kg:seasonSplit.map(v=>v*quota)});
 }
 for(const [name,t,s,r,m] of k.inputs.rodents){
  const pre=t.map((n,q)=>n*s[q]+r[q]),surplus=pre.map((n,q)=>Math.max(0,n-t[(q+1)%4])*m);
  species.push({name,class:'small',opening_count:t[0],opening_kg:t[0]*m,birth_kg:sum(r)*m,growth_kg:0,natural_kg:sum(t.map((n,q)=>n*(1-s[q])*m)),raw_surplus_kg:sum(surplus),protected_predator_raw_kg:sum(surplus)*.8*(1-.1*shareFactor),replacement_possible:pre.every((n,q)=>n+1e-10>=t[(q+1)%4]),quarter_edible_quota_kg:surplus.map(v=>v*.8*.1*shareFactor*edibleSmall)});
 }
 return species;
}
