// Conditional seasonal aquatic model. Accounting is GE-RESOURCE-1, not a competing ledger.
import assert from 'node:assert/strict';
import {sealQuarter} from './seal_demography_v120c.mjs';
import {validateResourceLedger} from './resource_ledger.mjs';
export const seasons=['winter','spring','summer','autumn'], days=[91,91,91,92];
export const resources={z:'zooplankton_live',f:'fish_live',s:'squid_live',m:'seal_live',F:'fish_edible',S:'squid_edible',Z:'plankton_edible',M:'marine_mammal_edible',U:'aquatic_diet_unresolved'};
const rid=k=>'RES:'+resources[k];
const pv=['MODEL','HIST'];
const parameterSpec={area:['area multiplier',1,2],productivity:['production multiplier',1,2],competition:['fraction of recruited biomass',.15,.5],oxygen:['oxygenated/photic depth multiplier',0,1],deep_factor:['deep productivity multiplier',.25,1],shock:['spring recruitment multiplier; 0 denotes no shock',0,1],migration:['fraction of compartment standing biomass per season',0,.05],fish_density_kg_m3:['kg_live_wet/m3',0,null],squid_density_kg_m3:['kg_live_wet/m3',0,null],fish_edible:['kg_edible_wet/kg_live_wet',0,1],squid_edible:['kg_edible_wet/kg_live_wet',0,1],giant_length:['ft',100,400],mammal_share:['fraction of orca prey energy',0,.1],seal_index:['historical cohort scenario index',0,2],access_factor:['seasonal capture multiplier',1,2]};
export function runAquatic({id,habitats,consumers,seal,parameters,holds=[],sources,censusRef,years=2,cycle=null}){
 const l={schema:'GE-RESOURCE-1',scenario_id:id,exclusive_set:'V119y-aquatic',census_ref:censusRef,sources,
 regions:[...new Set(habitats.map(h=>h.region_id))].map(id=>({id,provenance:pv})),
 habitats:habitats.map(h=>({...h,provenance:sources.some(s=>s.id==='GEO')?[...pv,'GEO']:pv})),
 populations:consumers.map(c=>({id:c.id,role:c.role,quantity:c.n,unit:c.stock_class==='living_individual'||['individual','living_individual','individual_identity'].includes(c.unit)?'individual':'unit',census_unit:c.unit||'individual',habitat_id:c.h, membership_ref:c.source,provenance:['CENSUS','MODEL'],original_region:c.region,original_site:c.site})),
 resources:Object.keys(resources).map(k=>({id:rid(k),unit:'zfsm'.includes(k)?'kg_live_wet':'kg_edible_wet',kind:'physical',provenance:pv})),
 accounts:[],access:[],parameters:Object.entries(parameters).filter(([,v])=>typeof v==='number').map(([id,value])=>({id,unit:parameterSpec[id]?.[0]||'dimensionless',status:'provisional',lower:parameterSpec[id]?.[1]??null,value,upper:parameterSpec[id]?.[2]??null,provenance:pv})),
 dependencies:[],holds:holds.map(h=>({...h,provenance:pv,status:'unresolved'})),periods:[]};
 const acc=(h,k)=>h+'/'+k, key=(h,k)=>'access:'+h+'/'+k;
 const live=habitats.filter(h=>h.area_km2!==null&&h.area_km2>0&&h.productive);
 const targets=new Map(), state=new Map();
 for(const h of live){
  for(const k of ['z','f','s','F','S','Z',...(h.id===seal?.h?['m','M']:[])]){
   const a=acc(h.id,k);l.accounts.push({id:a,resource_id:rid(k),habitat_id:h.id,population_id:k==='m'?seal.id:null,stock_key:'V119y:'+a,provenance:pv});
   const t=k==='f'?Math.min(h.fish_biomass_kg_km2*h.area_km2,h.usable_volume_m3*parameters.fish_density_kg_m3):k==='s'?Math.min(h.squid_biomass_kg_km2*h.area_km2,h.usable_volume_m3*parameters.squid_density_kg_m3):k==='m'?seal.mass:0;
   targets.set(a,t);state.set(a,cycle?.phases[a]?.[0].opening_kg??(k==='m'&&cycle?cycle.seal[0].opening.reduce((v,n,i)=>v+n*seal.vitals.mass[i],0):t));
   if('FSZM'.includes(k))l.access.push({id:key(h.id,k),from_habitat:h.id,to_habitat:h.id,resource_id:rid(k),status:'provisional',capacity_per_period:null,provenance:pv});
  }
 }
 for(const h of live){
  for(const k of ['z','f','s']){
   const amount=k==='z'?null:state.get(acc(h.id,k));
   l.populations.push({id:'SUPPORT:'+h.id+':'+resources[k],role:'additional_support_biomass_not_individual_census',quantity:amount,unit:'kg_live_wet',habitat_id:h.id,provenance:pv});
   l.accounts.find(a=>a.id===acc(h.id,k)).population_id='SUPPORT:'+h.id+':'+resources[k];
  }
 }
 if(seal){l.populations.push({id:seal.id,role:'additional_support_population',quantity:cycle?cycle.seal[0].opening.reduce((a,b)=>a+b,0):seal.n,unit:'individual',habitat_id:seal.h,provenance:pv});l.dependencies.push({id:'seal-fish',population_id:seal.id,resource_id:rid('F'),status:'provisional',note:'Seal maintenance and renewal depend on actual fish allocation; no upstream proxy also charged.',provenance:pv});}
 for(const c of consumers)for(const k of Object.keys(c.diet))l.dependencies.push({id:c.id+'/'+k,population_id:c.id,resource_id:rid(k),status:c.diet[k]===null?'unresolved':'provisional',note:'Annual conditional food demand; original census site unchanged.',provenance:pv});
 const route=(a,b,k)=>'migration:'+a+':'+b+':'+k;
 const sh=live.find(h=>h.id==='marine_shelf'), de=live.find(h=>h.id==='marine_deep');
 if(sh&&de)for(const [a,b] of [[sh,de],[de,sh]])for(const k of ['f','s'])l.access.push({id:route(a.id,b.id,k),from_habitat:a.id,to_habitat:b.id,resource_id:rid(k),status:'provisional',capacity_per_period:Math.min(targets.get(acc(a.id,k)),targets.get(acc(b.id,k)))*parameters.migration,provenance:pv});
 const diagnostics=[];
 let stages=seal?.age_model?(cycle?cycle.seal[0].opening.slice():seal.age_stocks.map(x=>x.n)):null;
 for(let t=0;t<years*4;t++){
  const q=t%4, day=days[q], frac=day/365, period={id:'Y'+(1+Math.floor(t/4))+':'+seasons[q],ordinal:t,season:seasons[q],days:day,stocks:[],demands:[],allocations:[],conversions:[],transfers:[]};
  const rows=new Map(l.accounts.map(a=>[a.id,{id:a.id,opening:state.get(a.id),production:0,production_ref:null,losses:[],closing:0,provenance:pv}]));
  let seq=0;const flow=()=>period.id+':'+(++seq);
  const production=(a,v)=>{rows.get(a).production+=v;rows.get(a).production_ref=period.id+':production:'+a;state.set(a,state.get(a)+v);};
  const loss=(a,v,reason)=>{v=Math.min(state.get(a),Math.max(0,v));if(v>0){rows.get(a).losses.push({amount:v,reason});state.set(a,state.get(a)-v);}};
  const convert=(h,a,b,input,yieldRatio)=>{const from=acc(h,a),to=acc(h,b);input=Math.min(state.get(from),Math.max(0,input));if(!input)return;const output=input*yieldRatio;state.set(from,state.get(from)-input);state.set(to,state.get(to)+output);period.conversions.push({id:flow(),from,to,input,output,yield:yieldRatio,basis:l.resources.find(r=>r.id===rid(b)).unit+'/'+l.resources.find(r=>r.id===rid(a)).unit,provenance:pv});};
  const quota=new Map();
  const wants=(h,k)=>consumers.filter(c=>c.h===h).reduce((s,c)=>s+(c.diet[k]||0)*frac,0)+(k==='F'&&seal?.h===h?(cycle?cycle.seal[q].fish_kg:seal.fish*frac):0);
  for(const h of live){
   // One plankton flux, split between direct grazers and fish/squid recruitment.
   const z=h.area_km2*h.plankton_kg_km2*parameters.productivity*[.15,.35,.30,.20][q]*(parameters.shock&&q===1?parameters.shock:1)*h.production_depth_factor;
   production(acc(h.id,'z'),z);
   const direct=z*.2;
   for(const [k,share,eff] of [['f',h.fish_share,.06],['s',1-h.fish_share,1/15]]){
    const a=acc(h.id,k), target=targets.get(a), before=state.get(a);
    const input=z*.8*share, plan=cycle?.phases[a]?.[q], potential=plan?plan.gross_kg:Math.min(input*eff, h.area_km2*(k==='f'?h.fish_recruit_cap:h.squid_recruit_cap)*[.15,.35,.30,.20][q],Math.max(0,target*1.25-before));
    if(plan){
      assert.ok(Math.abs(before-plan.opening_kg)<1e-4,'cycle opening');
      assert.ok(potential<=Math.min(input*eff,h.area_km2*(k==='f'?h.fish_recruit_cap:h.squid_recruit_cap)*[.15,.35,.30,.20][q])+1e-4,'cycle production cap');
      loss(a,plan.carry_loss_kg,'finite prior-quarter surplus mortality');
    }
    // conversion uses only plankton actually needed; unconverted residue is protected/expired.
    convert(h.id,'z',k,potential/eff,eff);
    // Protected competition and mortality draw from shared prey before focal capture.
    const competition=h.competition??parameters.competition;
    loss(a,potential*competition,'competing predators (protected)');
    loss(a,plan?plan.background_loss_kg:potential*.25,plan?'background mortality / protected stock turnover':'background mortality');
    quota.set(a,plan?Math.max(0,plan.available_live_kg-plan.migration_net_kg):Math.max(0,potential*(1-competition-.25)));
   }
   convert(h.id,'z','Z',Math.min(direct*h.access[q],wants(h.id,'Z')),1);
   loss(acc(h.id,'z'),state.get(acc(h.id,'z')),'unallocated plankton/seasonal turnover');
  }
  if(sh&&de&&cycle){
   const amt=cycle.phases[acc(de.id,'s')][q].migration_net_kg;
   if(amt>0){const from=acc(sh.id,'s'),to=acc(de.id,'s');
    assert.ok(amt<=Math.min(targets.get(from),targets.get(to))*parameters.migration+1e-4);
    state.set(from,state.get(from)-amt);state.set(to,state.get(to)+amt);
    quota.set(from,quota.get(from)-amt);quota.set(to,quota.get(to)+amt);
    period.transfers.push({id:flow(),from,to,amount:amt,access_id:route(sh.id,de.id,'s'),provenance:pv});
   }
  }else if(sh&&de){const [a,b]=q===0||q===3?[de,sh]:[sh,de];for(const k of ['f','s']){
   const from=acc(a.id,k),to=acc(b.id,k), amt=Math.min(Math.max(0,state.get(from)-targets.get(from)*.9),quota.get(from)*.2,Math.min(targets.get(from),targets.get(to))*parameters.migration,Math.max(0,targets.get(to)*1.25-state.get(to)));
   if(amt>0){state.set(from,state.get(from)-amt);state.set(to,state.get(to)+amt);quota.set(from,quota.get(from)-amt);quota.set(to,quota.get(to)+amt);period.transfers.push({id:flow(),from,to,amount:amt,access_id:route(a.id,b.id,k),provenance:pv});}
  }}
  for(const h of live)for(const [k,b,y] of [['f','F',parameters.fish_edible],['s','S',parameters.squid_edible]]){
   const a=acc(h.id,k);
   const plan=cycle?.phases[a]?.[q];
   if(plan){
     assert.ok(Math.abs(wants(h.id,b)/y-plan.harvest_live_kg)<1e-4);
     assert.ok(plan.harvest_live_kg<=quota.get(a)*h.access[q]+1e-4);
     assert.ok(plan.harvest_live_kg<=state.get(a)-plan.core_kg+1e-4);
     convert(h.id,k,b,plan.harvest_live_kg,y);
   }else convert(h.id,k,b,Math.min(wants(h.id,b)/y,quota.get(a)*h.access[q],Math.max(0,state.get(a)-targets.get(a)*.9)),y);
  }
  const ds=[];
  for(const c of consumers)if(c.h)for(const [k,v] of Object.entries(c.diet)){ds.push({id:period.id+':'+c.id+':'+k,population_id:c.id,habitat_id:c.h,resource_id:rid(k),required:v===null?null:v*frac,satisfied:0,unmet:v===null?null:v*frac,provenance:['MODEL','HIST','CENSUS'],k});}
  if(seal)ds.push({id:period.id+':seal-feed',population_id:seal.id,habitat_id:seal.h,resource_id:rid('F'),required:cycle?cycle.seal[q].fish_kg:seal.fish*frac,satisfied:0,unmet:cycle?cycle.seal[q].fish_kg:seal.fish*frac,k:'F',provenance:pv});
  function allocate(h,k){
   const a=acc(h,k);if(!state.has(a))return;
   const d=ds.filter(d=>d.habitat_id===h&&d.k===k&&d.required!==null), total=d.reduce((s,x)=>s+x.required,0), available=state.get(a), scale=total?Math.min(1,available/total):0;
   for(const x of d){const amount=x.required*scale;x.satisfied=amount;x.unmet=x.required-amount;if(amount>0){state.set(a,state.get(a)-amount);period.allocations.push({id:flow(),account_id:a,demand_id:x.id,amount,access_id:key(h,k),provenance:pv});}}
   // avoid floating negation after proportional allocation
   if(state.get(a)<0&&state.get(a)>-1e-5)state.set(a,0);
  }
  for(const h of live)for(const k of ['F','S','Z'])allocate(h.id,k);
  if(seal){
   const d=ds.find(d=>d.population_id===seal.id), feed=d.satisfied/d.required, a=acc(seal.h,'m'), start=state.get(a);
   if(seal.age_model){
    const wanted=ds.filter(x=>x.habitat_id===seal.h&&x.k==='M').reduce((s,x)=>s+(x.required||0),0);
    if(cycle)assert.ok(feed>=1-1e-10,'seal food prerequisite');
    const z=sealQuarter(seal,stages,feed,cycle?(q===1?1:0):frac,wanted);
    if(cycle)assert.ok(z.closing.every((n,i)=>Math.abs(n-cycle.seal[q].closing[i])<1e-5),'seal stage cycle');
    production(a,z.production);loss(a,z.natural,'seal age-specific natural mortality');loss(a,z.stress,'provisional food-stress mortality bracket');
    convert(seal.h,'m','M',z.harvest_live,seal.vitals.edible);stages=z.closing;
    if(Math.abs(state.get(a)-z.closing_kg)>1e-5+1e-9*z.closing_kg)throw Error('seal age-stage biomass mismatch');
    allocate(seal.h,'M');diagnostics.push({period:period.id,seal_feed_fraction:feed,seal_opening_kg:start,seal_closing_kg:state.get(a),age_transition:z});
   }else{
   // Historical stationary cohort renewal, only realized in proportion to actual maintenance food.
   // No seal mass created by conversion of fish; physiology/growth explicitly declared conditional production.
   production(a,seal.gross_renewal*frac*feed*Math.min(1,start/seal.mass));
   loss(a,seal.natural_loss*frac*Math.min(1,start/seal.mass),'seal natural mortality / age turnover');
   const mammalWanted=ds.filter(x=>x.habitat_id===seal.h&&x.k==='M').reduce((s,x)=>s+(x.required||0),0);
   convert(seal.h,'m','M',Math.min(mammalWanted/.65,Math.max(0,state.get(a)-start),seal.harvest_live*frac*feed),.65);
   allocate(seal.h,'M');diagnostics.push({period:period.id,seal_feed_fraction:feed,seal_opening_kg:start,seal_closing_kg:state.get(a)});
   }
  }
  for(const h of live)for(const k of ['F','S','Z','M']){const a=acc(h.id,k);if(state.has(a))loss(a,state.get(a),'unallocated edible opportunity expires (no future harvest credit)');}
  for(const h of live)for(const k of ['f','s']){const a=acc(h.id,k),plan=cycle?.phases[a]?.[q];
   if(plan){
     assert.ok(Math.abs(state.get(a)-plan.closing_kg-plan.expiry_kg)<1e-4,'cycle closing before expiry');
     loss(a,Math.max(0,state.get(a)-plan.closing_kg),'unharvested surplus expiry / density turnover');
   }else loss(a,Math.max(0,state.get(a)-targets.get(a)*1.1),'density-dependent export/turnover');}
  period.stocks=[...rows.values()].map(r=>({...r,closing:state.get(r.id)}));period.demands=ds.map(({k,...d})=>d);l.periods.push(period);
 }
 const validation=validateResourceLedger(l);
 return {ledger:l,validation,diagnostics};
}
