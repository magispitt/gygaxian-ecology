// Reproduce V119m: node scripts/v119m_spatial_forest.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
function simulate(c,input) {
  const sizes=Array.from({length:361},(_,i)=>i+40),n=sizes.length,days=91,cell=100,mi=2.589988110336;
  const side=Math.ceil(Math.sqrt(input.areaKm2*c.areaFactor/cell)),cells=side*side,area=cells*cell;
  let rng=c.seed>>>0; function random(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296;}
  const next=new Int32Array(cells*4);for(let i=0;i<cells;i++){let x=i%side,y=Math.floor(i/side);next[4*i]=y*side+(x+1)%side;next[4*i+1]=y*side+(x+side-1)%side;next[4*i+2]=((y+1)%side)*side+x;next[4*i+3]=((y+side-1)%side)*side+x;}
  const active=new Uint8Array(cells);let activeCount=0;for(let i=0;i<cells;i++){active[i]=random()>=c.blocked?1:0;activeCount+=active[i];}
  const pos=new Int32Array(n),occupied=new Set();for(let i=0;i<n;i++){let p;do{p=Math.floor(random()*cells)}while(!active[p]||occupied.has(p));pos[i]=p;occupied.add(p);}
  const stock=new Float64Array(cells),last=new Int32Array(cells),seen=new Int32Array(cells),order=sizes.map((_,i)=>i);
  let stamp=0,rate=0,cap=0,expired=0,harvest=0;const results=[],groupSummary=sizes.map(size=>({size,requested:0,fed:0,minimumQuarterFraction:1}));let prevEnd=0;
  function update(p,t){if(!active[p])return;const raw=stock[p]+(t-last[p])*rate;stock[p]=Math.min(raw,cap);expired+=Math.max(0,raw-cap);last[p]=t;}
  function collect(p,t,want){if(!active[p]||seen[p]===stamp)return 0;seen[p]=stamp;update(p,t);const take=Math.min(want,stock[p]);stock[p]-=take;harvest+=take;return take;}
  const years=[input.normal,...(c.shock?input.adaptive.slice(0,c.years):Array.from({length:c.years},()=>input.normal))];
  let maxResidual=0;
  for(let y=0;y<years.length;y++){let yearDemand=0,yearFed=0,full=0,minGroup=1;const quarters=[];
    for(let q=0;q<4;q++){const start=prevEnd,end=start+days;let opening=0;for(let p=0;p<cells;p++)if(active[p])opening+=stock[p];
      expired=0;harvest=0;rate=years[y][q]*cell/days;cap=rate*c.window;
      for(let p=0;p<cells;p++)if(active[p]){if(stock[p]>cap){expired+=stock[p]-cap;stock[p]=cap;}last[p]=start;}
      const fed=new Float64Array(n);let qFull=0;const individualDaily=input.demand/(79420*4*days);
      for(let day=start+1;day<=end;day++){
        for(let i=n-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
        for(const i of order){stamp++;const want=individualDaily*sizes[i];let got=0,p=pos[i];
          for(let s=0;s<=c.steps;s++){if(s){const dir=Math.floor(random()*4),dest=next[p*4+dir];if(active[dest])p=dest;}
            if(got<want)got+=collect(p,day,want-got);
            if(c.breadth&&got<want){const offset=Math.floor(random()*4);for(let j=0;j<4&&got<want;j++)got+=collect(next[p*4+(offset+j)%4],day,want-got);}
          }pos[i]=p;fed[i]+=got;if(got>=want-1e-7)qFull++;
        }
      }
      let closing=0;for(let p=0;p<cells;p++)if(active[p]){update(p,end);closing+=stock[p];}
      const generated=activeCount*rate*days,residual=opening+generated-harvest-expired-closing;maxResidual=Math.max(maxResidual,Math.abs(residual));if(Math.abs(residual)>1e-5*Math.max(1,generated))throw Error("mass balance");
      let qMin=1,requested=input.demand/4;
      for(let i=0;i<n;i++){const need=individualDaily*sizes[i]*days,ratio=fed[i]/need;qMin=Math.min(qMin,ratio);if(y){groupSummary[i].requested+=need;groupSummary[i].fed+=fed[i];groupSummary[i].minimumQuarterFraction=Math.min(groupSummary[i].minimumQuarterFraction,ratio);}}
      const totalFed=fed.reduce((a,v)=>a+v,0);if(Math.abs(totalFed-harvest)>1e-5*Math.max(1,harvest))throw Error("harvest mismatch");
      quarters.push({quarter:q+1,supplyKg:generated,openingKg:opening,closingKg:closing,expiredOpportunityKg:expired,harvestKg:harvest,requiredKg:requested,fedFraction:totalFed/requested,minimumGroupFraction:qMin,fullGroupDaysFraction:qFull/(n*days),balanceResidualKg:residual});
      yearDemand+=requested;yearFed+=totalFed;full+=qFull;minGroup=Math.min(minGroup,qMin);prevEnd=end;
    }
    results.push({year:y, warmup:y===0, fedFraction:yearFed/yearDemand,minimumQuarterGroupFraction:minGroup,fullGroupDaysFraction:full/(4*n*days),quarters});
  }
  return {config:c,grid:{side,patches:cells,activePatches:activeCount,areaKm2:area,areaSqMi:area/mi,activeFraction:activeCount/cells},years:results,groupSummary:groupSummary.map(x=>({...x,fedFraction:x.fed/x.requested})),maximumBalanceResidualKg:maxResidual,meanNormalFedFraction:results[1].fedFraction,minimumNormalGroupQuarter:results[1].minimumQuarterGroupFraction,worstPostWarmupYearFedFraction:Math.min(...results.slice(1).map(x=>x.fedFraction)),worstPostWarmupGroupQuarter:Math.min(...results.slice(1).map(x=>x.minimumQuarterGroupFraction))};
}
const a=JSON.parse(readFileSync(new URL('../research/reconciliation/v119m_spatial_forest.json',import.meta.url),'utf8'));
for(let i=0;i<a.configs.length;i++){const r=simulate(a.configs[i],a.input);assert.deepEqual(r,a.results[i]);assert.ok(r.maximumBalanceResidualKg<.1);}
console.log(JSON.stringify({passed:a.configs.length,scenarios:a.world_scenarios},null,2));
