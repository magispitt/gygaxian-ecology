// Reproduce V119m: node scripts/v119m_spatial_forest.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
// Optional M3 adapter: exact area, explicit census herds, finite grid, and
// per-patch renewable prey quota callback. Defaults retain V119m exactly.
export function simulate(c,input,options={}) {
  const sizes=options.sizes??Array.from({length:361},(_,i)=>i+40),n=sizes.length,days=91,mi=2.589988110336;
  const side=Math.ceil(Math.sqrt(input.areaKm2*c.areaFactor/100)),cells=side*side;
  const cell=options.exactArea?input.areaKm2*c.areaFactor/cells:100,area=cells*cell;
  let rng=c.seed>>>0; function random(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296;}
  const next=new Int32Array(cells*4);for(let i=0;i<cells;i++){let x=i%side,y=Math.floor(i/side);next[4*i]=options.finiteGrid&&x===side-1?i:y*side+(x+1)%side;next[4*i+1]=options.finiteGrid&&x===0?i:y*side+(x+side-1)%side;next[4*i+2]=options.finiteGrid&&y===side-1?i:((y+1)%side)*side+x;next[4*i+3]=options.finiteGrid&&y===0?i:((y+side-1)%side)*side+x;}
  const active=new Uint8Array(cells);let activeCount=0;for(let i=0;i<cells;i++){active[i]=random()>=c.blocked?1:0;activeCount+=active[i];}
  assert.ok(activeCount>0&&(options.allowSharedStarts||activeCount>=n),'not enough active cells for starting herds');
  options.seasonModel?.init({active,cell,side});
  const pos=new Int32Array(n),occupied=new Set(),home=new Int32Array(n),homes=new Map();for(let i=0;i<n;i++){let p;const key=options.homeKeys?.[i];if(key&&homes.has(key))p=homes.get(key);else{do{p=Math.floor(random()*cells)}while(!active[p]||(!options.allowSharedStarts&&occupied.has(p)));if(key)homes.set(key,p);}pos[i]=p;home[i]=p;occupied.add(p);}
  options.seasonModel?.positions?.({active,pos,next,sizes,cell});
  const stock=new Float64Array(cells),last=new Int32Array(cells),seen=new Int32Array(cells),order=sizes.map((_,i)=>i);
  let stamp=0,rate=0,cap=0,expired=0,harvest=0,local=null,perPatchHarvest=null,classStock=null,classHarvest=null,rodentLeft=0,groupClassFed=null,groupIndex=0;const results=[],groupSummary=sizes.map(size=>({size,requested:0,fed:0,minimumQuarterFraction:1}));let prevEnd=0;
  function update(p,t){if(!active[p])return;
    if(classStock){let total=0;for(let k=0;k<2;k++){const r=local.quotasByClass[k][p]/days,limit=r*c.window,raw=classStock[k][p]+(t-last[p])*r;classStock[k][p]=Math.min(raw,limit);expired+=Math.max(0,raw-limit);total+=classStock[k][p];}stock[p]=total;last[p]=t;return;}
    const r=local?local.quotas[p]/days:rate,limit=local?r*c.window:cap;const raw=stock[p]+(t-last[p])*r;stock[p]=Math.min(raw,limit);expired+=Math.max(0,raw-limit);last[p]=t;}
  function collect(p,t,want){if(!active[p]||seen[p]===stamp)return 0;seen[p]=stamp;update(p,t);
    if(classStock){let got=0;for(let k=0;k<2;k++){const take=Math.min(want-got,classStock[k][p],k===1?rodentLeft:Infinity);classStock[k][p]-=take;classHarvest[k][p]+=take;groupClassFed[k][groupIndex]+=take;if(k===1)rodentLeft-=take;got+=take;}stock[p]-=got;harvest+=got;perPatchHarvest[p]+=got;return got;}
    const take=Math.min(want,stock[p]);stock[p]-=take;harvest+=take;if(perPatchHarvest)perPatchHarvest[p]+=take;return take;}
  const years=[input.normal,...(c.shock?input.adaptive.slice(0,c.years):Array.from({length:c.years},()=>input.normal))];
  let maxResidual=0;
  for(let y=0;y<years.length;y++){let yearDemand=0,yearFed=0,full=0,minGroup=1;const quarters=[];
    for(let q=0;q<4;q++){const start=prevEnd,end=start+days;let opening=0;for(let p=0;p<cells;p++)if(active[p])opening+=stock[p];
      expired=0;harvest=0;rate=years[y][q]*cell/days;cap=rate*c.window;
      local=options.seasonModel?.begin({year:y,quarter:q})??null;perPatchHarvest=local?new Float64Array(cells):null;classStock=local?.quotasByClass?[new Float64Array(cells),new Float64Array(cells)]:null;classHarvest=classStock?[new Float64Array(cells),new Float64Array(cells)]:null;groupClassFed=classStock?[new Float64Array(n),new Float64Array(n)]:null;
      for(let p=0;p<cells;p++)if(active[p]){const limit=local?0:cap;if(stock[p]>limit){expired+=stock[p]-limit;stock[p]=limit;}last[p]=start;}
      const fed=new Float64Array(n);let qFull=0;const individualDaily=input.demand/((options.sizes?sizes.reduce((a,b)=>a+b,0):79420)*4*days);const needDaily=i=>options.groupDailyDemandKg?.[i]??individualDaily*sizes[i];
      for(let day=start+1;day<=end;day++){
        for(let i=n-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
        for(const i of order){stamp++;const want=needDaily(i);groupIndex=i;rodentLeft=(options.groupRodentEdibleCapKg?.[i]??Infinity);let got=0,p=options.homeKeys?.[i]?home[i]:pos[i];
          for(let s=0;s<=c.steps;s++){if(s){const dir=Math.floor(random()*4),dest=next[p*4+dir];if(active[dest])p=dest;}
            if(got<want)got+=collect(p,day,want-got);
            if(c.breadth&&got<want){const offset=Math.floor(random()*4);for(let j=0;j<4&&got<want;j++)got+=collect(next[p*4+(offset+j)%4],day,want-got);}
          }pos[i]=p;fed[i]+=got;if(got>=want-1e-7)qFull++;
        }
      }
      let closing=0;for(let p=0;p<cells;p++)if(active[p]){update(p,end);closing+=stock[p];}
      // A biological quota is not stored meat: no quota carry to next period.
      if(local){expired+=closing;closing=0;stock.fill(0);}
      const generated=local?local.quotas.reduce((a,b)=>a+b,0):activeCount*rate*days,residual=opening+generated-harvest-expired-closing;maxResidual=Math.max(maxResidual,Math.abs(residual));if(Math.abs(residual)>1e-5*Math.max(1,generated))throw Error("mass balance");
      let qMin=1,requested=input.demand/4;
      for(let i=0;i<n;i++){const need=needDaily(i)*days,ratio=fed[i]/need;qMin=Math.min(qMin,ratio);if(y){groupSummary[i].requested+=need;groupSummary[i].fed+=fed[i];groupSummary[i].minimumQuarterFraction=Math.min(groupSummary[i].minimumQuarterFraction,ratio);}}
      const totalFed=fed.reduce((a,v)=>a+v,0);if(Math.abs(totalFed-harvest)>1e-5*Math.max(1,harvest))throw Error("harvest mismatch");
      quarters.push({quarter:q+1,supplyKg:generated,openingKg:opening,closingKg:closing,expiredOpportunityKg:expired,harvestKg:harvest,requiredKg:requested,fedFraction:totalFed/requested,minimumGroupFraction:qMin,fullGroupDaysFraction:qFull/(n*days),balanceResidualKg:residual,
        ...(local?{groupFedKg:Array.from(fed),...(classStock?{classFedKg:groupClassFed.map(a=>Array.from(a)),classQuotaKg:local.quotasByClass.map(a=>a.reduce((s,x)=>s+x,0))}:{}),biology:options.seasonModel.end({harvest:perPatchHarvest,...(classStock?{harvestByClass:classHarvest}:{}),year:y,quarter:q,groupFedKg:Array.from(fed),home,positions:pos})}:{} )});
      yearDemand+=requested;yearFed+=totalFed;full+=qFull;minGroup=Math.min(minGroup,qMin);prevEnd=end;
    }
    results.push({year:y, warmup:y===0, fedFraction:yearFed/yearDemand,minimumQuarterGroupFraction:minGroup,fullGroupDaysFraction:full/(4*n*days),quarters});
  }
  return {config:c,grid:{side,patches:cells,activePatches:activeCount,areaKm2:area,areaSqMi:area/mi,activeFraction:activeCount/cells},years:results,groupSummary:groupSummary.map(x=>({...x,fedFraction:x.fed/x.requested})),maximumBalanceResidualKg:maxResidual,meanNormalFedFraction:results[1].fedFraction,minimumNormalGroupQuarter:results[1].minimumQuarterGroupFraction,worstPostWarmupYearFedFraction:Math.min(...results.slice(1).map(x=>x.fedFraction)),worstPostWarmupGroupQuarter:Math.min(...results.slice(1).map(x=>x.minimumQuarterGroupFraction))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
const a=JSON.parse(readFileSync(new URL('../research/reconciliation/v119m_spatial_forest.json',import.meta.url),'utf8'));
for(let i=0;i<a.configs.length;i++){const r=simulate(a.configs[i],a.input);assert.deepEqual(r,a.results[i]);assert.ok(r.maximumBalanceResidualKg<.1);}
console.log(JSON.stringify({passed:a.configs.length,scenarios:a.world_scenarios},null,2));

}
