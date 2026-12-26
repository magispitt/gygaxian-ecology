// V119z M3 Prompt 11 only. GE-RESOURCE-1 seasonal forest/warm-land resource screen.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {preyIds} from './lib/gibberling_prey_v119x.mjs';
import {runForest,scalePrey,openingBiomass,edible,sum,DAYS,Q} from './lib/forest_ecology_v119z.mjs';
import {forest13B,mixPrey,idealPrey,targetBiomass,dryRations,allocateForestPlants} from './lib/forest_trophic_v120d.mjs';
import {SCHEMA,validateResourceLedger} from './lib/resource_ledger.mjs';
const root=new URL('../',import.meta.url),rec='research/reconciliation/',read=p=>JSON.parse(readFileSync(new URL(p,root))),sha=p=>createHash('sha256').update(readFileSync(new URL(p,root))).digest('hex');
const revised=process.argv.includes('--forest-v120d'),version=revised?'V120d':'V119z',stem=version.toLowerCase();
const write=process.argv.includes('--write'),output=(p,v)=>{const b=Buffer.isBuffer(v)?v:Buffer.from(v),u=new URL(p,root);if(write)writeFileSync(u,b);else{assert(existsSync(u),'Missing artifact; use --write');assert(readFileSync(u).equals(b),'Artifact discrepancy '+p);}};
const W=read(rec+'v119w_mandatory_census.json'),K=read(rec+'v119k_species_forest.json'),I=read(rec+'v119i_predator_audit.json'),J=read(rec+'v119j_forest_food_web.json'),G=read(rec+'v119r_geographic_constraints.json'),V=read(rec+'v119v_identity_ledger.json'),oldFood=read(rec+'v119b_reference_food_detail.json'),oldAssign=read(rec+'v119b_nutrition_assignments.json'),x=read(rec+'v119x_gibberling_ecology.json'),y=read(rec+'v119y_aquatic_ecology.json'),moldStudy=I.mold_man,MI=2.589988110336;
const parts=W.parts.filter(p=>p.pools||p.obligations||p.routes||p.path.endsWith('v119w_groups_3.json')||p.path.endsWith('v119w_scoped_requirements.json'));for(const p of parts)assert.equal(sha(p.path),p.sha256);
const pools=new Map(parts.filter(p=>p.pools).flatMap(p=>read(p.path).pools).map(p=>[p.id,p]));
const scope=p=>p.region==='forest'||p.region==='warm_land'||p.id==='ENCOUNTER/V6A001:encounter';
const base=[...pools.values()].filter(scope);assert.equal(base.filter(p=>p.profile==='V6A001').length,1);
const gib=read(rec+'v119w_groups_3.json').scope_groups.find(g=>g.profile==='V6A001');assert.equal(gib.groups.length,361);assert.equal(sum(gib.groups.map(g=>g.size)),79420);
const moldCases=read(rec+'v119u_membership_cases_4.json').cases.filter(c=>['mold_scope','thorny'].includes(c.family));assert.equal(moldCases.length,6);
const vparts=V.partitions.filter(p=>p.cases||p.holds||p.edges),vidx=[];for(const p of vparts){assert.equal(sha(p.path),p.sha256);const d=read(p.path);for(const [key,rows] of Object.entries(d))if(Array.isArray(rows))for(const r of rows)if(/S0324|S0379|mold_tribe|mold_both|thorny_subgroups|thorny_whole/.test(JSON.stringify(r)))vidx.push({part:p.path,kind:key,id:r.id||r.case_id||r.relationship_id||null});}
const alternatives={};for(const s of W.scenarios){const path=rec+'v119w_alternative_'+s.id+'.json',a=read(path),p=a.patches.find(p=>p.path.includes('_pools_'));if(p){assert.equal(sha(p.path),p.sha256);const copy=new Map(pools);for(const o of read(p.path).operations){if(o.op==='remove')copy.delete(o.id);else copy.set(o.id,o.value);}const selected=[...copy.values()].filter(scope);const baseMap=new Map(base.map(p=>[p.id,p]));const changed=selected.filter(p=>!baseMap.has(p.id)||JSON.stringify(baseMap.get(p.id))!==JSON.stringify(p));const remove=base.filter(p=>!copy.has(p.id)).map(p=>p.id);if(changed.length||remove.length)alternatives[s.id]={path,patch:p.path,remove,upserts:changed.map(p=>({id:p.id,n:p.n,profile:p.profile})),pools:selected};}}
const sources=[
 {id:'V119w',ref:rec+'v119w_mandatory_census.json',evidence:'immutable disjoint conditional pool allocations and exclusive patches'},
 {id:'V119u/v',ref:rec+'v119u_membership_cases_4.json; '+rec+'v119v_identity_ledger.json',evidence:'alternative source/identity cases, not new census decisions'},
 {id:'V119b',ref:rec+'v119b_reference_food_detail.json; '+rec+'v119b_nutrition_assignments.json',evidence:'inherited per-individual dietary proxies; dry plants, wet animal; not source rates'},
 {id:'V119i',ref:rec+'v119i_predator_audit.json',evidence:'geometric height and mammalian proxy, not fungal metabolism'},
 {id:'V119j/k',ref:rec+'v119j_forest_food_web.json; '+rec+'v119k_species_forest.json',evidence:'historical warm biomass/carrion and temperate functional cohort assumptions'},
 {id:'V119x',ref:rec+'v119x_gibberling_ecology.json',evidence:'prior forest failure and same prey/spatial engine; not additive production'},
 {id:'V119y',ref:rec+'v119y_aquatic_ecology.json',evidence:'historical aquatic failure, no aquatic credit'},
 {id:'GEO',ref:rec+'v119r_geographic_constraints.json; '+rec+'v119q_regional_atlas.json',evidence:'conditional reference face and anchor geometry, not actual access'},
 {id:'MM2E',ref:'AD&D 2e MM TSR2140 third printing (1994), pp108–109,120,255–256,293,295,328–330,340; SHA256 '+W.source_sha256,evidence:'fresh extracted prose at pp108–109,120,256,293,295,328–330,340; inherited image checks, p255 russet extracted prose also reviewed; no fresh image verification'},
 {id:'MODEL',ref:'scripts/lib/forest_ecology_v119z.mjs; docs/FOREST_ECOLOGY_V119Z.md',evidence:'explicit provisional seasonal, physiological, forage/carrion and access assumptions'},
 {id:'ANALOG:fungi',ref:'https://inr.oregonstate.edu/sites/inr.oregonstate.edu/files/2021-06/ca-fu-all-fungi-04-2020.pdf',evidence:'fresh retrieved conservation assessment: decomposition substrate varies; not mold man metabolism'},
 {id:'ANALOG:tropical',ref:'https://media.rufford.org/media/project_reports/Conservation%20Biology%2C%20Volume%20%2C%20No.%20%E2%80%93.pdf',evidence:'fresh retrieved study summary 39/22 kg/km2/year estimated primary/secondary forest human harvest; not fantasy prey availability'},
 {id:'ANALOG:forage',ref:'https://www.msudeer.msstate.edu/forest-management.php',evidence:'fresh retrieved qualitative deer forage dependence on light, space, nutrients; no quantitative rate inferred'}
];
if(revised)sources.push(
 {id:'V120d',ref:'docs/FOREST_TROPHIC_V120D.md; scripts/lib/forest_trophic_v120d.mjs',evidence:'p149 fresh extracted prose; conditional diet-lane, renewable stage and per-night capture screens, no additional source ecology quantities'},
 {id:'ANALOG:rodent_density',ref:'https://www.ibs.bialowieza.pl/g2/pdf/1366.pdf',evidence:'fresh retrieved typical 6-15/ha spring, 11-155/ha autumn; historical density plausible as a conditional footprint-wide extrapolation, not observed local density'},
 {id:'ANALOG:ungulate_biomass',ref:'https://www.britishecologicalsociety.org/applied-ecology-resources/document/19950601991/',evidence:'fresh retrieved exploited 1000-1654 and pristine 1104-3338 kg live biomass/km2 winter; habitat dependent'},
 {id:'ANALOG:rodent_energy',ref:'https://rcin.org.pl/Content/25635; https://pubmed.ncbi.nlm.nih.gov/15855393/',evidence:'bank vole diet energy intake 0.505-1.090 kcal/g/day; field energy scales with body size; provisional effective dry diet energy 10 MJ/kg'},
 {id:'ANALOG:ungulate_intake',ref:'https://www.saskatchewan.ca/business/agriculture-natural-resources-and-industry/agribusiness-farmers-and-ranchers/livestock/domestic-game-farms/pasture-and-forage-for-white-tailed-deer; https://extension.umd.edu/resource/4-pillars-managing-deer-damage-eb-2024-0740',evidence:'seasonal adult deer dry matter intake ~1.7 winter, 2.6-3.3 percent summer; not all ungulate/boar rates measured'},
 {id:'ANALOG:browse_mast',ref:'https://www.ontario.ca/files/2025-05/guide-whitetail-deer.pdf; https://www.nationalacademies.org/read/5370/chapter/6',evidence:'woody browse annual growth 15-80 dry kg/ha in example stands; 16.4 t/km2 average seed crop (basis not converted); mixed eligible plant yields uncertain'},
 {id:'ANALOG:predation',ref:'https://ibs.bialowieza.pl/g2/pdf/1356.pdf; https://www.researchgate.net/publication/277683488_Rodent_population_dynamics_in_a_primeval_deciduous_forest_Bialowieza_National_Park_in_relation_to_weather_seed_crop_and_predation',evidence:'wolves share annual ungulate production; average overwinter vole/mouse mortality 77/86% inclusive of predation; do not add it to natural losses; retained conditional vital rates'}
);
const pv=revised?['V119j/k','MODEL','V120d']:['V119j/k','MODEL'],cv=['V119w','V119b','MODEL'],moldMass=moldStudy.geometric_mass_kg_by_HD,moldMJ=moldStudy.mammal_proxy_MJ_day_by_HD;
const rate=n=>sum(n.map((v,i)=>v*moldMJ[i]))*DAYS/6, mass=n=>sum(n.map((v,i)=>v*moldMass[i]));
const ordinary=n=>moldStudy.ordinary_shares.map(f=>n*f).concat([0,0]);
const moldRoleCounts=(c)=>{if(c.id.endsWith('300_total'))return [146,73,37,37,6,1];if(c.id.endsWith('base_plus_roles'))return [150,75,37+30,38+8,6,1];if(c.id.endsWith('nested_roles')){const n=ordinary(45000-756-3780);n[2]+=3780;n[4]+=756;return n;}const n=ordinary(45000);n[2]+=3780;n[4]+=756;return n;};
const moldComparisons=moldCases.filter(c=>c.family==='mold_scope').map(c=>{const hd=moldRoleCounts(c);assert.equal(sum(hd),sum(c.pools.map(p=>p.n)));return {case_id:c.id,n:sum(hd),hd_counts:hd,live_kg:mass(hd),annual_edible_kg:rate(hd),status:c.id.endsWith('300_total')?'selected reference':'exclusive conditional comparison; no M2 revision'};});
const siteMap={'surface:anchor:temperate_forest':'other_forest','surface:anchor:tropical_forest':'mold_wood','surface:anchor:remote_tropical_island':'tropical_island','surface:anchor:extinct_volcano':'subtropical_volcanic','surface:anchor:warm_hill':'subtropical_volcanic','oak forest':'other_forest'};
const fids=['gibberling_forest','other_forest','mold_wood','tropical_island','subtropical_volcanic'],held='forest_unassigned';
const hs=id=>id===held?'conditional:forest_unassigned':'surface:face:'+id;
const areas=Object.fromEntries(fids.map(id=>[id,G.faces.find(f=>f.id===id).area_sq_mi*MI]));
const oldRate=(p,c)=>{let diet={animal:0,forage:0,crop:0,managed:0},note='',basis=null,unknown=false,biomass=null;
 if(p.profile==='V6A001'){diet.animal=I.gibberling.annual_animal_food_kg*(revised?DAYS/365:1);return {diet,note:revised?'V119i 365-day appetite normalized to 364 native days; global extra day restores exact annual rate':'exact V119x annual food',unknown:false,biomass:45*p.n};}
 if(p.profile==='S0324'){
  let hn;if(p.id.endsWith('/ordinary'))hn=p.id.includes('300_total')?[146,73,37,37,0,0]:ordinary(p.n);else if(p.id.endsWith('/subchiefs'))hn=[0,0,0,0,p.n,0];else if(p.id.endsWith('/chief'))hn=[0,0,0,0,0,p.n];else hn=[0,0,3780,0,756,0];
  assert.equal(sum(hn),p.n);diet.animal=rate(hn)*c.moldIntake;biomass=mass(hn);return {diet,note:'V119i HD-specific geometric mass and mammalian energy analogue; dry substrate/host needs unknown',hd_counts:hn,unknown:false,biomass};
 }
 // Use an old diet row for the SAME pool's taxon, never associated creature
 // budget with its parent's profile. No old counts or summed local cases.
 let a=oldAssign.filter(a=>a.profile===p.profile&&a.n>0&&a.kind!=='associated_individuals');
 let rows=a.map(v=>({v,r:oldFood.find(x=>x.id===v.id&&x.n>0)})).filter(x=>x.r);
 if(!p.profile||!rows.length||p.site?.startsWith('plane:'))return {diet,unknown:true,note:'No credible per-individual terrestrial diet or current plane; unknown, not zero',biomass:null};
 const energy=r=>(r.annual.crop*14+r.annual.forage*7+(r.annual.wild+r.annual.managed)*6)/r.n;
 rows.sort((a,b)=>energy(b.r)-energy(a.r));const {v,r}=rows.find(x=>x.v.id===p.profile)||rows[0];basis=v.id;
 const ratio=p.n/r.n*DAYS/365;
 diet={animal:r.annual.wild*ratio,forage:r.annual.forage*ratio,crop:r.annual.crop*ratio,managed:r.annual.managed*ratio};
 const sd=v.source_diet||'',E=6*(diet.animal+diet.managed)+7*diet.forage+14*diet.crop;
 if(/soil|water|see below|special|energy|none|unknown/i.test(sd)&&!/omnivor/i.test(sd)){diet={animal:0,forage:0,crop:0,managed:0};unknown=true;note='Nonstandard/no verified diet; terrestrial proxy not credited';}
 else if(/carnivor|meat|blood/i.test(sd)&&!(/omnivor/.test(sd))){diet={animal:E/6,forage:0,crop:0,managed:0};note='Source carnivore; inherited energy proxy reallocated to wet animal food';}
 else if(/herbivor|vegetarian|plant/i.test(sd)){diet={animal:0,forage:E/7,crop:0,managed:0};note='Source plant diet; inherited energy proxy allocated to dry forage; specific edible plants unresolved';}
 else note='Same-profile historical dietary vector (one row, not sum); source eligibility/physiology uncertain';
 if(['S0448','S0431','S0433','S0434'].includes(p.profile)&&!unknown){
  const heights={S0448:2.5,S0431:2.5,S0433:.8,S0434:1.5},height=heights[p.profile],m=65*(height/5.5)**3;
  const scale=(m/(v.mass_kg||50))**.734;biomass=m*p.n;
  for(const j of Object.keys(diet))diet[j]*=scale;
  note+='; illustrative geometric mass from stature, not source body weight';
  if(p.profile==='S0448'&&c.tasloiMeat){const en=6*(diet.animal+diet.managed)+7*diet.forage+14*diet.crop;diet={animal:en*.5/6,forage:en*.5/7,crop:0,managed:0};note+='; 50% meat energy sensitivity';}
 }
 if(c.managedWild){diet.animal+=diet.managed;diet.managed=0;}
 if(Object.values(diet).every(v=>v===0))unknown=true;
 return {diet,note,basis,unknown,biomass};
};
const historicCfgs=[
 {id:'reference'}, {id:'shared_gibberling_forest',shared:true}, {id:'mold_large_encounters',alt:'mold_duergar_large_encounters',disperseMold:true},
 {id:'thorny_whole_packs',alt:'whales_two_oceans_distinct'}, {id:'better_access',steps:4,window:60,carrionRadius:2},
 {id:'fragmented_shock',blocked:.25,shockYears:[1],warmStock:400,forageScale:.5},
 {id:'higher_mold_intake',moldIntake:2,tasloiMeat:true}, {id:'lower_mold_intake_no_carrion',moldIntake:.5,carrionFraction:0},
 {id:'productive_warm',warmStock:1200,forageScale:2,carrionFraction:.42}, {id:'elf_managed_wild',managedWild:true,alt:'demographic_ranks_additive'}
].map(c=>({seed:119,steps:2,breadth:1,blocked:0,window:30,shareFactor:1,retentionCap:1.1,shockYears:[],warmStock:800,forageScale:1,carrionFraction:.35,carrionRadius:1,moldIntake:1,...c}));
const cfgs=revised?[
 {id:'mixed_revised_reference',ungScale:1,rodScale:.65},
 {id:'small_prey_dominant',ungScale:.5,rodScale:1.5},
 {id:'larger_herbivore',ungScale:1.5,rodScale:.25},
 {id:'favourable_mosaic',gibCarrionFraction:.10,ungScale:1.25,rodScale:.65,forageScale:2,steps:2,shareFactor:1.5,trophic:{...forest13B,rodentCapturePerMemberNight:30,browseAccess:[.75,.90,.90,.80],mastAccess:[.65,.85,.90,.85]}}
].map(c=>({seed:119,steps:1,breadth:0,blocked:0,window:30,shareFactor:1,retentionCap:1.1,shockYears:[],warmStock:800,forageScale:1,carrionFraction:.35,carrionRadius:1,moldIntake:1,trophic:forest13B,separatePreyClasses:true,strictReplacement:true,...c})):historicCfgs;
const forestK=(c,warm)=>{const mixed=revised?mixPrey(K,c.ungScale,c.rodScale):K;return warm?scalePrey(mixed,c.warmStock):mixed;};
const resourceDefs=[...preyIds.map(id=>['RES:live:'+id,'kg_live_wet','physical']),['RES:animal_edible','kg_edible_wet','physical'],['RES:prey_opportunity','kg_edible_opportunity','opportunity'],['RES:forage_dry','kg_dry','physical'],['RES:crop_dry','kg_dry','physical'],['RES:managed_animal_edible','kg_edible_wet','physical'],['RES:forest_diet_unresolved','kg_edible_wet','physical'],['RES:fungal_substrate_dry','kg_dry','physical']];
const resourceFor={animal:'RES:animal_edible',forage:'RES:forage_dry',crop:'RES:crop_dry',managed:'RES:managed_animal_edible',unknown:'RES:forest_diet_unresolved',substrate:'RES:fungal_substrate_dry'};
const support=(f,z)=>f==='gibberling_forest'?'SUPPORT:forest:'+preyIds[z]:'SUPPORT:'+f+':'+preyIds[z];
const account=(f,k)=>f==='gibberling_forest'?'STOCK:forest:'+k:'STOCK:'+f+':'+k;
const sk=(f,k)=>f==='gibberling_forest'?'forest/'+(preyIds.includes(k)?'live/'+k:k):f+'/'+(preyIds.includes(k)?'live/'+k:k);
const route=(f,r)=>'ACCESS:'+f+':'+r;
const register=(p,c)=>{const d=oldRate(p,c);let f=p.profile==='V6A001'?'gibberling_forest':siteMap[p.site]||held;
 if(c.shared&&f==='other_forest')f='gibberling_forest';
 return {...d,pool_id:p.id,n:p.n,profile:p.profile,taxon:p.taxon,role:p.role,unit:p.unit,original_site:p.site,original_region:p.region,source:p.source,f,mold:p.profile==='S0324'};
};
function groupify(r,c){
 if(r.profile==='V6A001')return gib.groups.map(g=>{const [idx,start,n]=g.slots[0];assert.equal(gib.pool_dictionary[idx],r.pool_id);return {...r,id:g.scope+':'+g.size,start,n,diet:{animal:r.diet.animal*n/r.n,forage:0,crop:0,managed:0},homeKey:null};});
 const out=[],caseRecord=moldCases.find(v=>r.pool_id.startsWith(v.id+'/')),localPool=r.pool_id.split('/').at(-1);
 const spans=[];
 if(caseRecord){
   for(const g of caseRecord.groups||[])for(const slot of g.slots)if(slot.pool===localPool)spans.push({start:slot.start,n:slot.n,id:g.id,source_group:g.id});
   // Explicit distinct rank intervals for additive large-range branch; never
   // add nested guard membership to an ordinary group.
   if(r.mold&&localPool==='extra_roles')for(const role of caseRecord.roles)for(const slot of role.slots)if(slot.pool===localPool)spans.push({start:slot.start,n:slot.n,id:r.pool_id+':'+role.id,rankHD:role.id.endsWith(':subchiefs')?5:3});
   if(r.profile==='S0379'&&localPool==='additional_packs')for(const role of caseRecord.roles)for(const slot of role.slots)if(slot.pool===localPool)spans.push({start:slot.start,n:slot.n,id:r.pool_id+':'+role.id});
 }
 spans.sort((a,b)=>a.start-b.start);
 const partition=[];let end=0;const gap=(start,stop)=>{for(let s=start;s<stop;s+=100)partition.push({start:s,n:Math.min(100,stop-s),id:r.pool_id+':forage:'+s});};
 for(const z of spans){assert(z.start>=end&&z.start+z.n<=r.n,'source group interval overlap');gap(end,z.start);partition.push(z);end=z.start+z.n;}gap(end,r.n);
 for(const z of partition){
  const {start,n}=z,diet=Object.fromEntries(Object.entries(r.diet).map(([k,v])=>[k,v*n/r.n]));let hd_counts=null;
  if(r.mold&&r.pool_id.includes('300_total/ordinary')){hd_counts=Array(6).fill(0);for(const role of caseRecord.roles.filter(v=>/^HD[1-4]$/.test(v.id))){const x=role.slots[0];hd_counts[Number(role.id.slice(2))-1]=Math.max(0,Math.min(start+n,x.start+x.n)-Math.max(start,x.start));}assert.equal(sum(hd_counts),n);diet.animal=rate(hd_counts)*c.moldIntake;}
  if(z.rankHD){hd_counts=Array(6).fill(0);hd_counts[z.rankHD-1]=n;diet.animal=rate(hd_counts)*c.moldIntake;}
  out.push({...r,...z,diet,hd_counts:hd_counts||undefined,homeKey:r.mold&&!c.disperseMold?'mold_tribe_lair':null});
 }
 for(const key of Object.keys(r.diet))assert(Math.abs(sum(out.map(g=>g.diet[key]))-r.diet[key])<1e-6*Math.max(1,r.diet[key]));
 return out;
}
const profiles=new Set(base.map(p=>p.profile).filter(Boolean)),inheritedHolds=parts.filter(p=>p.obligations).flatMap(p=>read(p.path).obligations.filter(o=>(o.refs||[]).some(r=>profiles.has(r)||[...profiles].some(id=>String(r).startsWith(id+':')||String(r).startsWith(id+'/')))).map(o=>({...o,part:p.path})));
const fungalAssociates=[...pools.values()].filter(p=>['S0153','V6A006','S0330'].includes(p.profile)).map(p=>({pool_id:p.id,n:p.n,profile:p.profile,unit:p.unit,site:p.site,note:'Separate V119w pool, not allocated to mold man lair, no food or identity credit'}));
const scopeO=read('data/scoped_requirements_v119o.json'),scopeORefs=Object.fromEntries(Object.entries(scopeO).filter(([,v])=>Array.isArray(v)).map(([key,v])=>[key,v.filter(a=>profiles.has(a.profile))]));
const analytical=[];
if(revised){
 // Full-food target balance first. Perfect pooling ignores density feedback and access.
 for(const c of cfgs){
  const rows=base.map(p=>register(p,c)),groups=rows.flatMap(r=>groupify(r,c));
  for(const f of fids){
   const warm=!['gibberling_forest','other_forest'].includes(f),k=forestK(c,warm),regionArea=areas[f],wildArea=regionArea*(f==='other_forest'?.99:1),gs=groups.filter(g=>g.f===f),ideal=idealPrey(k,c.shareFactor),pred=gs.filter(g=>g.diet.animal>0);
   const quarters=Array.from({length:4},(_,q)=>{
    const support=dryRations(targetBiomass(k,q).map(v=>v*wildArea),q,c.trophic),plant=allocateForestPlants(support,gs.map(g=>g.diet.forage/4),(warm?60000:15000)*c.forageScale*wildArea,q,c.trophic);
    const large=sum(ideal.filter(v=>v.class==='large').map(v=>v.quarter_edible_quota_kg[q]))*wildArea,small=sum(ideal.filter(v=>v.class==='small').map(v=>v.quarter_edible_quota_kg[q]))*wildArea,need=sum(pred.map(g=>g.diet.animal/4)),captureCap=sum(pred.map(g=>g.n))*c.trophic.rodentCapturePerMemberNight*c.trophic.rodentCapEdibleKgPerCapture*Q,accessible=Math.min(small,captureCap)+large;
    return {q,food_required_kg:need,large_ideal_kg:large,small_ideal_kg:small,small_capture_ceiling_kg:captureCap,perfect_pooled_capture_ceiling_kg:accessible,necessary_extra_kg:Math.max(0,need-accessible),support_target_dry_kg:sum(support),crop_demand_kg:sum(gs.map(g=>g.diet.crop/4)),forage_lane_required_kg:plant.needs,forage_lane_capacity_kg:plant.capacity,forage_lane_unmet_kg:plant.needs.map((v,i)=>Math.max(0,v-plant.capacity[i])),min_target_feed_fraction:Math.min(...plant.feedFactors)};
   });
   analytical.push({scenario:c.id,habitat:f,area_km2:wildArea,opening_density_large_kg_km2:sum(ideal.filter(v=>v.class==='large').map(v=>v.opening_kg)),opening_density_small_kg_km2:sum(ideal.filter(v=>v.class==='small').map(v=>v.opening_kg)),opening_large_count_km2:sum(ideal.filter(v=>v.class==='large').map(v=>v.opening_count)),opening_small_count_km2:sum(ideal.filter(v=>v.class==='small').map(v=>v.opening_count)),species_ideal_per_km2:ideal,quarters,qualifier:'Full feeding and annual target stages, ideal production and perfect pooled access; no carrion or other face/underground credit. Rodent cap conditional.'});
  }
 }
 for(const x of analytical.filter(x=>x.habitat==='gibberling_forest'))console.log('analytical',x.scenario,'annual winter-target food lane deficits t',x.quarters.map(q=>Math.round(sum(q.forage_lane_unmet_kg)/1000)),'ideal harvest ceiling t',Math.round(sum(x.quarters.map(q=>q.perfect_pooled_capture_ceiling_kg))/1000));
}
const scenarios=[];
for(const c of cfgs){
 const rows=(c.alt?alternatives[c.alt].pools:base).map(p=>register(p,c)).sort((a,b)=>a.pool_id.localeCompare(b.pool_id)),groups=rows.flatMap(r=>groupify(r,c));
 const led={schema:SCHEMA,scenario_id:version+':'+c.id,exclusive_set:version+'_forest',census_ref:c.alt?alternatives[c.alt].path:rec+'v119w_mandatory_census.json',sources,regions:['forest','warm_land','unassigned_forest'].map(id=>({id,provenance:pv})),habitats:[],populations:[],resources:resourceDefs.map(([id,unit,kind])=>({id,unit,kind,provenance:pv})),accounts:[],access:[],parameters:[],dependencies:[],holds:[],periods:Array.from({length:8},(_,ordinal)=>({id:'Y'+Math.floor(ordinal/4)+'Q'+(ordinal%4+1),ordinal,season:['winter','spring','summer','autumn'][ordinal%4],days:Q,stocks:[],conversions:[],transfers:[],demands:[],allocations:[]}))};
 const addHold=(id,note)=>led.holds.push({id,status:'unresolved',note,provenance:['V119w','GEO','MODEL']});
 if(revised){addHold('V120d:forage','Browse/mast dry-mass partition, edible energy density, local access, food storage and actual species diet unresolved; no new producer credit.');addHold('V120d:hunt','Class-specific capture cap is illustrative only; nocturnal random cell movement no verified distance, hunting success, route, territorial or lair separation; no verified carcass freshness or timing; favourable only 10% of natural large-prey deaths at final cell; no mandatory corpses or underground yield.');addHold('V120d:prey_replacement','Per-taxon target replacement and recruitment constrained by least-fed diet lane; real juvenile survival, growth under food stress and population dynamics uncalibrated.');}
 for(const [i,o] of inheritedHolds.entries())addHold('V119w:'+o.id+':'+i,o.reason||o.status);
 for(const [id,note] of Object.entries({placement:'Conditional group movement and site mapping do not prove real occupancy; no corridor credit.',subsurface:'Mold lair and pixie caves, shrieker/russet substrate, humidity, hosts and woodland-to-underground routes unverified; no production from underground.',fungal:'Mold is carnivorous; associated fungi/shriekers/seed-bud plants have unquantified substrate/oxygen/water/reproduction constraints, not free biomass.',prey:'Support cohorts not reconciled to mandatory wildlife; prey suitability, regional vital rates, named competitors and after-starvation survival unresolved.',crop:'Conditional 1% crop partition of other forest only; no established agriculture, stores or livestock.',managed:'V119b managed meat not supplied or credited; animal husbandry/feed deferred.',diets:'Source-proxy rates and specialized food unresolved; finite allocations not ecological proof.',other:'V119x and V119y failed; exclusive ledgers replace local accounting only, never add prey, production or area credit.'}))addHold(id,note);
 for(const [id,value,unit] of [['steps',c.steps,'attempts/day'],['window',c.window,'day'],['blocked',c.blocked,'fraction'],['warm_stock',c.warmStock,'kg_live_wet/km2'],['forage_scale',c.forageScale,'ratio'],['carrion_fraction',c.carrionFraction,'fraction'],['carrion_radius',c.carrionRadius,'patches'],['mold_intake',c.moldIntake,'ratio']])led.parameters.push({id,unit,value,status:'provisional',lower:null,upper:null,provenance:pv});
 for(const g of groups){led.populations.push({id:g.id,role:g.role,quantity:g.n,unit:'individual',habitat_id:hs(g.f),census_interval:{pool_id:g.pool_id,start:g.start,n:g.n},original_site:g.original_site,original_region:g.original_region,source_group:g.source_group||null,hd_counts:g.hd_counts||null,provenance:cv});
  for(const [key,val] of Object.entries(g.diet))if(val>0)led.dependencies.push({id:g.id+':'+key,population_id:g.id,resource_id:resourceFor[key],status:'conditional',note:g.note,provenance:cv});
  if(g.unknown)led.dependencies.push({id:g.id+':unknown',population_id:g.id,resource_id:resourceFor.unknown,status:'unresolved',note:g.note,provenance:cv});
  if(g.f===held||g.unknown)addHold(g.id+':hold',g.note+'; no verified food route or diet');
 }
 const diagnostics=[],compartments=[];
 for(const f of [...fids,held]){
  const gs=groups.filter(g=>g.f===f),area=areas[f]??null,region=f===held?'unassigned_forest':f==='gibberling_forest'||f==='other_forest'?'forest':'warm_land';
  led.habitats.push({id:hs(f),region_id:region,area_km2:area,physical_placement_verified:false,productive:f!==held&&gs.length>0,provenance:['GEO','MODEL']});
  const ac=(k,r,pop=null)=>led.accounts.push({id:account(f,k),resource_id:r,habitat_id:hs(f),population_id:pop,stock_key:sk(f,k),provenance:pv});
  const addDemand=(period,pop,key,required,satisfied,acct=null)=>{const id=period.id+':'+pop+':'+key;period.demands.push({id,population_id:pop,habitat_id:hs(f),resource_id:resourceFor[key],required,satisfied,unmet:required===null?null:Math.max(0,required-satisfied),provenance:cv});if(satisfied>0)period.allocations.push({id:id+':allocation',account_id:acct,demand_id:id,amount:satisfied,access_id:route(f,resourceFor[key]),provenance:pv});};
  const addHeld=(period,g)=>{for(const [key,n] of Object.entries(g.diet))if(n>0)addDemand(period,g.id,key,n/4,0);if(g.unknown)addDemand(period,g.id,'unknown',null,0);if(g.mold)addDemand(period,g.id,'substrate',null,0);};
  if(f===held||!gs.length){for(const period of led.periods)for(const g of gs)addHeld(period,g);continue;}
  const warm=region==='warm_land',k=forestK(c,warm),cropFraction=f==='other_forest'?.01:(c.shared&&f==='gibberling_forest'?.01*areas.other_forest/area:0);
  const run=runForest({id:f,area,groups:gs,k,cfg:{...c,allowSharedStarts:f!=='gibberling_forest'},cropFraction,forageYield:(warm?60000:15000)*c.forageScale,cropYield:warm?25000:10000,plantSeason:warm?[.15,.30,.35,.20]:[.10,.35,.35,.20]});
  const qs=run.result.years.flatMap(y0=>y0.quarters),first=qs[0].biology;
  for(let z=0;z<7;z++){const id=support(f,z);led.populations.push({id,role:warm?'additional_expected_functional_analogue_not_literal_species':'conditional_non_catalogue_analogue_support',quantity:first.prey[z].openingCount,unit:'individual',habitat_id:hs(f),provenance:pv});ac(preyIds[z],'RES:live:'+preyIds[z],id);led.dependencies.push({id:id+':forage',population_id:id,resource_id:resourceFor.forage,status:'conditional',note:'Dry forage demand from opening live biomass; recruitment scaled by actual feeding.',provenance:pv});}
  ac('edible',resourceFor.animal);ac('quota','RES:prey_opportunity');ac('forage',resourceFor.forage);ac('crop',resourceFor.crop);
  for(const k of ['animal','forage','crop'])led.access.push({id:route(f,resourceFor[k]),from_habitat:hs(f),to_habitat:hs(f),resource_id:resourceFor[k],status:'provisional',capacity_per_period:null,provenance:pv});
  for(let t=0;t<8;t++){
   const q=qs[t],period=led.periods[t],b=q.biology,pl=b.plants;
   function stock(k,opening,production,closing,losses=[]){period.stocks.push({id:account(f,k),opening,production,production_ref:period.id+':'+f+':'+k,closing,losses,provenance:pv});}
   for(let z=0;z<7;z++){
    const s=b.prey[z],raw=b.naturalCarrionRawKg[z];stock(preyIds[z],s.openingKg,s.productionKg,s.closingKg,[{reason:'natural_loss_not_collected_as_carrion',amount:Math.max(0,s.naturalMortalityKg-raw)},{reason:'protected_other_predators',amount:s.otherPredatorKg},{reason:'other_surplus_loss',amount:s.otherMortalityKg},{reason:'uncredited_turnover',amount:s.densityTurnoverKg}]);
    for(const [tag,v] of [['hunt',s.actualFocalRawKg],['natural_carrion',raw]])if(v>0)period.conversions.push({id:period.id+':'+f+':'+preyIds[z]+':'+tag,from:account(f,preyIds[z]),to:account(f,'edible'),input:v,output:v*edible(z),yield:edible(z),basis:'kg_edible_wet/kg_live_wet',provenance:pv});
    addDemand(period,support(f,z),'forage',pl.supportReq[z],pl.supportFed[z],account(f,'forage'));
   }
   stock('edible',0,0,0);stock('quota',q.openingKg,q.supplyKg,q.closingKg,[{reason:'expired opportunity not physical mortality',amount:q.expiredOpportunityKg},{reason:'exercised opportunity not second food',amount:q.harvestKg}]);
   stock('forage',0,pl.forageProd,0,[{reason:'unallocated seasonal plant turnover',amount:Math.max(0,pl.forageProd-sum(pl.forageFed)-sum(pl.supportFed))}]);stock('crop',0,pl.cropProd,0,[{reason:'unallocated seasonal crop turnover',amount:Math.max(0,pl.cropProd-sum(pl.cropFed))}]);
   const hunt=new Map(run.hunting.map((g,i)=>[g.id,{direct:q.groupFedKg[i],carrion:b.carrionFedKg[i]}]));
   for(let i=0;i<gs.length;i++){
    const g=gs[i],a=hunt.get(g.id);if(a)addDemand(period,g.id,'animal',g.diet.animal/4,a.direct+a.carrion,account(f,'edible'));
    for(const [key,arr] of [['forage',pl.forageFed],['crop',pl.cropFed]])if(g.diet[key]>0)addDemand(period,g.id,key,g.diet[key]/4,arr[i],account(f,key));
    if(g.diet.managed>0)addDemand(period,g.id,'managed',g.diet.managed/4,0);
    if(g.unknown)addDemand(period,g.id,'unknown',null,0);if(g.mold)addDemand(period,g.id,'substrate',null,0);
   }
   if(revised){
    const detail={habitat:f,classes:q.classQuotaKg,groups:run.hunting.map((g,i)=>({id:g.id,large_kg:q.classFedKg[0][i],small_kg:q.classFedKg[1][i],carrion_kg:b.carrionFedKg[i]})),lanes:pl.lanes,target_rations:pl.targetRations,prey:b.prey};
    (period.forest_trophic_diagnostics??=[]).push(detail);
   }
   diagnostics.push({habitat:f,period:period.id,ordinal:t,foodQuotaKg:q.supplyKg,directHarvestKg:q.harvestKg,carrionKg:sum(b.carrionFedKg),expiredKg:q.expiredOpportunityKg,preyOpeningKg:sum(b.prey.map(s=>s.openingKg)),preyClosingKg:sum(b.prey.map(s=>s.closingKg)),preyOpeningN:sum(b.prey.map(s=>s.openingCount)),preyClosingN:sum(b.prey.map(s=>s.closingCount)),preyForageRequiredKg:sum(pl.supportReq),preyForageFedKg:sum(pl.supportFed),plantProductionKg:pl.forageProd,cropProductionKg:pl.cropProd,feedFactor:pl.feedFactor,worstHuntGroup:q.minimumGroupFraction,moldHuntSummary:(()=>{const a=run.hunting.flatMap((g,i)=>g.mold?[{required:g.diet.animal/4,direct:q.groupFedKg[i],carrion:b.carrionFedKg[i]}]:[]);return {required:sum(a.map(x=>x.required)),direct:sum(a.map(x=>x.direct)),carrion:sum(a.map(x=>x.carrion)),worst_fraction:a.length?Math.min(...a.map(x=>(x.direct+x.carrion)/x.required)):null};})(),activeArea:pl.activeArea,...(revised?{targetRationsKg:sum(pl.targetRations),lane_gross_kg:pl.lanes.gross,lane_capacity_kg:pl.lanes.capacity,lane_requirement_kg:pl.lanes.needs,lane_delivered_kg:pl.lanes.delivered,largeQuotaKg:q.classQuotaKg[0],smallQuotaKg:q.classQuotaKg[1],largeHarvestKg:sum(q.classFedKg[0]),smallHarvestKg:sum(q.classFedKg[1]),prey_stage_shortfalls:b.prey.map(v=>({id:v.id,openingCount:v.openingCount,closingCount:v.closingCount,targetCount:v.targetCount,belowTargetPatchStages:v.belowTargetPatchStages})),worstGroup:(()=>{const a=run.hunting.map((g,i)=>({group_id:g.id,n:g.n,required:g.diet.animal/4,delivered:q.groupFedKg[i]+b.carrionFedKg[i]})).sort((a,b)=>a.delivered/a.required-b.delivered/b.required)[0];return {...a,fraction:a.delivered/a.required};})(),...(t===0?{initial_group_patches:run.hunting.map((g,i)=>({id:g.id,patch:b.initialGroupPatches[i]})),component_count:b.componentCount}:{} )}:{})});
  }
  compartments.push({id:f,area_km2:area,crop_fraction:cropFraction,wild_area_km2:run.wildArea,grid:run.result.grid,opening_support_biomass_kg:sum(first.prey.map(s=>s.openingKg)),opening_support_expected_count:sum(first.prey.map(s=>s.openingCount)),prey_scale_warm:warm?c.warmStock:null});
 }
 const validation=validateResourceLedger(led),totals={};
 for(const p of led.periods)for(const d of p.demands){const key=[Math.floor(p.ordinal/4),d.habitat_id,d.resource_id,d.population_id.startsWith('SUPPORT:')?'support':'mandatory'].join('|');const b=totals[key]??={required:0,satisfied:0,unmet:0,unknown:0,minFraction:1};if(d.required===null)b.unknown++;else{b.required+=d.required;b.satisfied+=d.satisfied;b.unmet+=d.unmet;if(d.required>0)b.minFraction=Math.min(b.minFraction,d.satisfied/d.required);}}
 const bounds=compartments.map(h=>{const ds=diagnostics.filter(d=>d.habitat===h.id&&d.ordinal>=4),animal=totals['1|'+hs(h.id)+'|'+resourceFor.animal+'|mandatory']?.required||0,quota=sum(ds.map(s=>s.foodQuotaKg)),yieldKg=quota/h.wild_area_km2,harvest=sum(ds.map(d=>d.directHarvestKg+d.carrionKg));return {habitat:h.id,annual_animal_required_kg:animal,annual_direct_quota_kg:quota,annual_harvest_kg:harvest,ideal_direct_kg_km2:yieldKg,conditional_annual_direct_area_km2:yieldKg?animal/yieldKg:null,seasonal_direct_area_km2:ds.some(d=>d.foodQuotaKg===0&&animal>0)?null:Math.max(...ds.map(d=>d.foodQuotaKg>0?(animal/4)*h.wild_area_km2/d.foodQuotaKg:0)),needed_capture_fraction_at_fixed_direct_quota:quota?animal/quota:null,qualifier:'Fixed observed renewable direct quota yield, ideal access; does not assume local group access or credit carrion, a conditional direct-only bound, not minimum feasible area'};});
 const out=rec+stem+'_ledger_'+c.id+'.json.gz';output(out,gzipSync(Buffer.from(JSON.stringify(led))));
 const living=sum(rows.map(r=>r.n)),finite=Object.entries(totals).filter(([k])=>k.startsWith('1|')&&k.endsWith('|mandatory')&&k.includes('|RES:animal_edible|')).map(([,b])=>b);
 const s={id:c.id,config:c,ledger:out,sha256:sha(out),scope_pools:rows.length,scope_living:living,compartments,totals,diagnostics,bounds,validation,conditional_pass:validation.all_finite_demands_met&&led.holds.length===0};
 scenarios.push(s);console.log(c.id,'scope',living,'animal t demand/fed',Math.round(sum(finite.map(v=>v.required))/1000),Math.round(sum(finite.map(v=>v.satisfied))/1000),'pass',s.conditional_pass);
}
const regs=base.map(p=>register(p,cfgs[0]));
const inputs=[...parts.map(p=>p.path),...vparts.map(p=>p.path),...Object.values(alternatives).flatMap(a=>[a.path,a.patch]),'data/scoped_requirements_v119o.json',...['v119w_mandatory_census','v119u_membership_cases_4','v119v_identity_ledger','v119i_predator_audit','v119j_forest_food_web','v119k_species_forest','v119b_reference_food_detail','v119b_nutrition_assignments','v119r_geographic_constraints','v119q_regional_atlas','v119x_gibberling_ecology','v119y_aquatic_ecology'].map(x=>rec+x+'.json')];
const manifest={version:'V119z',scope:'M3 Prompt 11 only; forest, warm land and gibberling food parcel. All alternatives exclusive; no physical placement or census revision.',sources,source_sha256:W.source_sha256,inputs:[...new Set(inputs)].map(path=>({path,sha256:sha(path)})),reference_register:regs,reference_areas_km2:areas,mold_scope_cases:moldComparisons,mold_mass_and_renewal:{height_formula_ft:'1.5+0.5*HD',mass_anchor:'45 kg at HD6 / 4.5 ft; geometrically scaled; unknown density/shape',mass_density_multiplier_range:[.5,1.5],reference_live_mass_range_kg:[.5*moldComparisons[0].live_kg,1.5*moldComparisons[0].live_kg],intake_multiplier_range:[.5,2],food_energy_proxy_MJ_per_kg_edible_wet:6,illustrative_replacement_rates:[.05,.1,.25].map(f=>({annual_fraction:f,budding_HD1_count:300*f,bud_live_kg:300*f*moldMass[0],mature_equivalent_live_kg:f*moldComparisons[0].live_kg})),scope:'Illustrative replacement outputs only, not natal rates or feasible production. No food-to-body assimilation yield, host consumption, plant substrate or fungus reproduction quantified; unknown requirements explicit.'},thorny_cases:moldCases.filter(c=>c.family==='thorny').map(c=>({id:c.id,pools:c.pools,assumptions:c.assumptions})),v119v_relevant_indexes:vidx,v119w_alternative_deltas:Object.fromEntries(Object.entries(alternatives).map(([id,{pools,...rest}])=>[id,rest])),all_v119w_alternatives:W.scenarios.map(s=>s.id),inherited_holds:inheritedHolds,scopeORefs,external_fungal_associates:fungalAssociates,source_obligations:['Mold 6–24 or 30–300, rank and guard roles, tribe-specific chief, thorny troops and resident packs; no new membership','Shriekers and russet mold lair vicinity unquantified; myconid association optional; no M2 allocation','Spore-created and budding mold man routes host/food dependent; no production or host credit','Plant detritus/moisture/soil and seed-bud propagation unquantified; no food built from speculative fungal substrate'],scenarios,physical_placement_verified:false,global_census_changed:false,resource_credit_authorized:false,area_credit_authorized:false,prior_forest_failure_preserved:true,prior_aquatic_failure_preserved:true,stop_before_prompt_12:true};
if(revised){
 const parent=rec+'v119z_forest_ecology.json',active=rec+'v120c_global_resource.json',old=read(parent),ref=old.scenarios.find(s=>s.id==='reference');
 const hist=JSON.parse((await import('node:zlib')).gunzipSync(readFileSync(new URL(ref.ledger,root))));
 const priorPop=hist.populations.filter(p=>p.id.startsWith('SUPPORT:'));
 const priorStock=hist.periods[0].stocks;
 const audit=priorPop.map(p=>{const a=hist.accounts.find(a=>a.population_id===p.id),st=priorStock.find(s=>s.id===a.id);return {id:p.id,habitat:p.habitat_id,count:p.quantity,opening_kg:st.opening};});
 const gibAnnual=I.gibberling.annual_animal_food_kg, daily=gibAnnual/(79420*365);
 const energyAudit={gibberling_count:79420,groups:361,inherited_proxy_daily_kg:daily,inherited_proxy_daily_MJ:I.gibberling.daily_MJ,provisional_mass_kg:45,edible_energy_MJ_per_kg:6,annual_365_required_kg:gibAnnual,native_364_required_kg:gibAnnual*DAYS/365,annual_365_intake_sensitivity_kg:[.75*gibAnnual,1.25*gibAnnual],small_prey_at_25g_80pct_edible_per_member_day:daily/.02,small_prey_at_20g_80pct_edible_per_member_day:daily/.016,rodent_dry_per_live_kg_per_day:{reference:.75*4.184/10,analytical_low:.505*4.184/14,analytical_high:1.09*4.184/7},historical_rodent_dry_per_live_kg_per_day:.1,qualifier:'V119i physiological analogy not source metric; calorie-to-mass conversion and native calendar explicit. Energy density sensitivity not biological confidence interval.'};
 const spatialAudit=scenarios.map(s=>{const h=s.compartments.find(x=>x.id==='gibberling_forest'),g=h.grid,patch=Math.sqrt(g.areaKm2/g.patches),points=s.diagnostics.find(x=>x.habitat==='gibberling_forest'&&x.ordinal===0).initial_group_patches.map(x=>[x.patch%g.side,Math.floor(x.patch/g.side)]),nearest=points.map(([x,y],i)=>Math.min(...points.flatMap(([a,b],j)=>i===j?[]:[Math.hypot(a-x,b-y)*patch]))).sort((a,b)=>a-b);return {id:s.id,cell_width_km:patch,initial_separation_min_km:nearest[0],initial_separation_median_km:nearest[Math.floor(nearest.length/2)],maximum_daily_grid_move_km:patch*s.config.steps,qualifier:'Random distinct initial cells only; no territory, lair, route or within-cell access certification.'};});
 const selected={version,scope:'M3 Prompt 13B only; four exclusive forest trophic diagnostics, no census/area revision',sources,source_sha256:W.source_sha256,inputs:[...new Set([...inputs,parent,ref.ledger,active])].map(path=>({path,sha256:sha(path)})),reference_areas_km2:areas,prior_support_audit:audit,energyAudit,spatialAudit,selected_reference_id:cfgs[0].id,selection_note:'Provisional mixed diagnostic with 0.65 historical rodent density, revised diet eligibility, nocturnal cap and strict prey stage replacement; no owner decision or new capacity credit.',all_v119w_alternatives:W.scenarios.map(s=>s.id),v119z_alternative_deltas:old.v119w_alternative_deltas,analytical,scenarios,historical_failures:old.scenarios.filter(s=>!s.conditional_pass).map(s=>s.id),physical_placement_verified:false,global_census_changed:false,resource_credit_authorized:false,area_credit_authorized:false,stop_before_13C_and_M4:true};
 output(rec+'v120d_forest_trophic.json',JSON.stringify(selected)+'\n');
}else output(rec+'v119z_forest_ecology.json',JSON.stringify(manifest,null,2)+'\n');
