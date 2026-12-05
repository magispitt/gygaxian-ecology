// V119k reproducible animal-only forest model. Run: node scripts/v119k_forest_model.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const audit=JSON.parse(readFileSync(new URL('../research/reconciliation/v119k_species_forest.json',import.meta.url),'utf8'));
function run(U,R){
const sum=a=>a.reduce((x,y)=>x+y,0),qU=[.3,.2,.2,.3];
const ung=U.map(([name,t,m,s,r])=>{const a=t.at(-1);let pre=[a*.5*r,...t.slice(0,-1).map((x,i)=>x*s[i])];pre[pre.length-1]+=a*s.at(-1);let surplus=pre.map((x,i)=>x-t[i]);let pred=surplus.map(x=>x*.7);let mass=sum(pred.map((x,i)=>x*m[i]));return{name,t,m,s,r,pre,surplus,pred,mass,stock:sum(t.map((x,i)=>x*m[i])),edible:mass*.65*.35}});
const rod=R.map(([name,t,s,r,m])=>{const surplus=t.map((x,i)=>x*s[i]+r[i]-t[(i+1)%4]);const pred=surplus.map(x=>x*.8);return{name,t,s,r,m,surplus,pred,stock:sum(t)*m/4,edible:pred.map(x=>x*m*.8*.1)}});
const uq=sum(ung.map(x=>x.edible)),rq=[0,1,2,3].map(i=>sum(rod.map(x=>x.edible[i]))),q=qU.map((s,i)=>s*uq+rq[i]),need=Math.min(...q),yieldEff=need*4;
function removals(pre,target,base,other,mode){const loss=Math.min(pre,mode==="fixed"?other:other*Math.min(1,pre/(target||1)));const left=pre-loss;const pred=Math.min(left,mode==="fixed"?base:Math.min(base,Math.max(0,left-target)));return {closing:left-pred,pred,other:loss};}
function sim(mode,shock,years=12){let us=ung.map(p=>p.t.slice()),rs=rod.map(p=>p.t[0]),out=[];for(let y=1;y<=years;y++){const k=shock.includes(y)?.75:1;let ufood=0,rfood=[0,0,0,0],uBio=0;for(let j=0;j<ung.length;j++){const p=ung[j],cur=us[j],ratio=sum(cur)/sum(p.t),adult=cur.at(-1),feedback=Math.max(0,Math.min(1.5,1+.5*(1-ratio)));let pre=[adult*.5*p.r*k*feedback,...cur.slice(0,-1).map((x,i)=>x*p.s[i])];pre[pre.length-1]+=adult*p.s.at(-1);let res=pre.map((x,i)=>removals(x,p.t[i],p.pred[i],p.surplus[i]*.3,mode));us[j]=res.map(x=>x.closing);ufood+=sum(res.map((x,i)=>x.pred*p.m[i]))*.65*.35;uBio+=sum(us[j].map((x,i)=>x*p.m[i]));}
for(let q=0;q<4;q++){for(let j=0;j<rod.length;j++){const p=rod[j],ratio=rs[j]/p.t[q],fb=Math.max(0,Math.min(1.8,1+.8*(1-ratio))),pre=rs[j]*p.s[q]+p.r[q]*k*ratio*fb;const z=removals(pre,p.t[(q+1)%4],p.pred[q],p.surplus[q]*.2,mode);rs[j]=z.closing;rfood[q]+=z.pred*p.m*.8*.1;}}
const food=qU.map((x,i)=>x*ufood+rfood[i]);out.push({year:y,recruitment_factor:k,ungulate_biomass:uBio,rodent_winter_biomass:sum(rs.map((x,i)=>x*rod[i].m)),minimum_quarter_food:Math.min(...food),annual_food:sum(food),shortfall:sum(food.map(v=>Math.max(0,need-v))),ungulate_density:sum(us.map(sum)),rodent_density:sum(rs),food,ungulate_stocks:us.map(a=>a.slice()),rodent_stocks:rs.slice()});}return out;}
return {ung,rod,q,need,yieldEff,annual:sum(q),stock:sum(ung.map(x=>x.stock)),rodStock:sum(rod.map(x=>x.stock)),otherUngulateQuarter:qU.map(x=>x*uq/.35*.65),otherRodentQuarter:rq.map(x=>9*x),sim:{normal:sim("adaptive",[]),fixed:sim("fixed",[2,3]),adaptive:sim("adaptive",[2,3])}}}
const result=run(audit.inputs.ungulates,audit.inputs.rodents);
assert.deepEqual(result,audit.model);
assert.ok(result.sim.normal.every(y=>y.shortfall<1e-8));
assert.equal(result.sim.fixed[2].rodent_winter_biomass,0);
assert.ok(result.sim.adaptive[7].shortfall<1e-8);
console.log(JSON.stringify({status:'passed',effective_yield:result.yieldEff,annual_yield:result.annual,forest_area_sq_mi:audit.forest.area_sq_mi},null,2));
