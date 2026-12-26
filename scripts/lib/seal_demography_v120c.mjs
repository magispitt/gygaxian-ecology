// Conditional stationary age-stage model; no harvest from a declining opening stock.
const sum=a=>a.reduce((s,v)=>s+v,0);
const dot=(a,b)=>sum(a.map((v,i)=>v*b[i]));
export const baselineVital={fec:.631,juvenile:.79,adult:.92,adult_ration:4.5,edible:.65,mass:[25,40,55,70,90],milk_days:28,lactation_extra:1};
export function sealPlan(mammal,vitals=baselineVital,selection='uniform'){
 const v=vitals, s=[v.juvenile,v.juvenile,v.juvenile,v.juvenile,v.adult], b=v.fec*.5, m=v.mass;
 const candidate=k=>[b*k,b*k*k*s[0],b*k**3*s[0]*s[1],b*k**4*s[0]*s[1]*s[2],1];
 const pre=n=>[b,n[0]*s[0],n[1]*s[1],n[2]*s[2],n[3]*s[3]+s[4]];
 const replacement=b*s.slice(0,4).reduce((a,x)=>a*x,1)/(1-v.adult);
 if(replacement<=1 || mammal<=0)return null;
 let n, k=1;
 if(selection==='uniform'){
  let low=0,high=1;
  for(let i=0;i<80;i++){k=(low+high)/2;if(k*pre(candidate(k))[4]>1)high=k;else low=k;}
  n=candidate(k);
 }else if(selection==='adult_only')n=candidate(1);
 else throw Error('unknown predation selectivity');
 const removals=pre(n).map((x,i)=>Math.max(0,x-n[i]));
 const edible=dot(removals,m)*v.edible, adults=mammal/edible, stocks=n.map(x=>x*adults);
 // Adult rate is a sensitivity parameter, not the published all-age mean. Nursing
 // is included as maternal extra food and deducted from pup direct fish days.
 const fishPerStage=m.map((x,i)=>v.adult_ration*(x/m[4])**.75*365*(i===0?(365-v.milk_days)/365:1));
 fishPerStage[4]+=b*v.milk_days*v.adult_ration*v.lactation_extra;
 return {id:'SUPPORT:marine_shelf:harbour_seal_analogue',h:'marine_shelf',age_model:true,n:sum(stocks),adults,mass:dot(stocks,m),fish:dot(stocks,fishPerStage),fish_per_stage_kg_year:fishPerStage,age_stocks:stocks.map((n,i)=>({stage:i<4?'age_'+i:'adult',n,mass_kg:m[i]})),harvest_live:mammal/v.edible,edible_per_adult:edible,annual_removals:removals.map(x=>x*adults),replacement_before_predation:replacement,vitals:v,selection};
}
// Fractional stage transitions: spread annual cohorts over the quarter. This is
// an optimistic asynchronous-pupping timing assumption, not a local seal calendar.
// Stress bracket: poor feeding scales survival of the advancing fraction and
// births; no positive harvest unless full allocated food and all stages maintain target.
export function sealQuarter(plan,current,feed,frac,wantedEdible){
 const {vitals:v,age_stocks:stock}=plan, m=v.mass, target=stock.map(x=>x.n), s=[v.juvenile,v.juvenile,v.juvenile,v.juvenile,v.adult], b=v.fec*.5;
 const next=current.map(n=>n*(1-frac)), births=current[4]*b*frac*feed;
 next[0]+=births;
 let production=births*m[0], natural=0, stress=0;
 for(let i=0;i<5;i++){
  const advance=current[i]*frac, surv=advance*s[i]*feed, j=Math.min(i+1,4);
  natural+=advance*(1-s[i])*m[i];stress+=advance*s[i]*(1-feed)*m[i];
  production+=surv*(m[j]-m[i]);next[j]+=surv;
 }
 const eligible=feed>=1-1e-10&&next.every((n,i)=>n>=target[i]-1e-7*Math.max(1,target[i]));
 const capacity=next.map((n,i)=>eligible?Math.max(0,n-target[i]):0);
 const capMass=dot(capacity,m); const limit=capMass?Math.min(1,wantedEdible/v.edible/capMass):0;
 const removed=capacity.map(n=>n*limit), closing=next.map((n,i)=>Math.max(0,n-removed[i]));
 return {opening:current,births,production,natural,stress,removed,harvest_live:dot(removed,m),closing,closing_kg:dot(closing,m)};
}
