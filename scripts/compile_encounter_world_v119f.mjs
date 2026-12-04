export function compile(raw){
const [A,L,C,R,F,N,B,D,...W]=raw.map(JSON.parse),P=W.flatMap(x=>x.profiles);let checks=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};ok(P.length===693&&R.length===693&&C.length===271,"coverage");
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const unique=a=>[...new Set(a)].sort((a,b)=>a-b);
function dice(s){let m=s.trim().match(/^(\d+)d(\d+)(?:\s*([+x×*])\s*(\d+))?$/i);if(!m)return null;let a=range(+m[1],+m[1]*+m[2]);return a.map(v=>m[3]==="+"?v+ +m[4]:m[3]?v*+m[4]:v)}
function tokens(s){return unique([...s.matchAll(/\b(\d+)(?:\s*-\s*(\d+))?\b/g)].flatMap(m=>m[2]?range(+m[1],+m[2]):[+m[1]]))}
const qualifiedOverrides={
S0019:{out:range(1,12),note:"Lair 1–30 excluded from all-encounter enumeration; max lair retained in existing claims where present; verify separately."},
S0330:{out:range(1,12),note:"Lair 20–200 excluded from encounter enumeration; colony maximum retained."},
S0118:{out:range(1,8),note:"Nest alternative provisionally included, percent is not a count; scope and age membership unverified."},
S0375:{out:range(1,4),note:"Percentages excluded; union of stated sizes."},
S0462:{out:range(1,6),note:"Percentage excluded; union of stated sizes."},
S0399:{out:unique([1,...dice("2d4")]),note:"Union of solitary and 2d4; scope unverified."},
S0304:{out:[1],hold:true,note:"See below qualification unresolved."},
S0478:{out:range(2,12),hold:true,note:"Parenthetic 1/1% not resolved; base range only."},
S0190:{out:range(20,40),hold:true,note:"Ship crew alternative unresolved; wildspace."},
S0124:{out:unique([...range(2,9),...range(201,300)]),hold:true,note:"Provisionally include both printed alternatives; larger range may be settlement rather than encounter."},
S0324:{out:unique([...range(6,24),...range(30,300)]),hold:true,note:"Both alternatives reserved provisionally; larger scope needs source audit."},
V49A007:{out:unique([...range(1,2),...range(10,40)]),hold:true,note:"Parenthetical context unresolved."},
S0344:{out:unique([...range(1,4),...range(5,30)]),hold:true,note:"Parenthetical context unresolved."},
V7A011:{out:range(1,100),hold:true,note:"Parenthetical context unresolved; union already within first range."},
S0191:{out:range(2,8),note:"Away from lair; Prime encounter candidate, native Astral separate."},
S0192:{out:range(2,8),note:"Away from lair; Prime encounter candidate, Limbo separate."}
};
function support(p){let s=p.encounter_raw??"",status=p.encounter_status;let out=[],hold=false,note="";
if(status==="range_unspecified_distribution"||status==="point")out=tokens(s);
else if(status==="printed_dice")out=dice(s)??[];
else if(status==="range_with_consistent_dice"){const m=s.match(/\(([^)]+)\)/);out=dice(m?.[1]??"")??[];ok(out.length>0&&Math.max(...out)===p.encounter_target,"dice "+p.profile);}
else if(status==="qualified_or_alternative"){let q=qualifiedOverrides[p.profile];if(q){out=q.out;hold=!!q.hold;note=q.note;}else{out=tokens(s);note="Provisional union of stated numeric alternatives; context/age/lair membership not yet adjudicated.";} }
else if(status==="one_sided_bound"){out=[p.encounter_target];hold=true;note="Unbounded support, finite lower reference only; no finite solution asserted.";}
else if(status==="contradictory_range_dice"){hold=true;out=range(5,50);note="Printed range 5–50 provisionally budgeted; dice 5d6 contradicts; not resolved.";}
else if(status==="malformed"){hold=true;out=range(1,24);note="Malformed field; conservative union of apparent 2–24 and 1–6, not verified.";}
else if(status==="nonindividual_count"||status==="corrected_scoped_capacity"){hold=true;note="Nonindividual/scoped count kept separate, not enumerated as individuals.";}
else if(status==="context_reference"){hold=true;note="Prose/context outcome support unresolved; existing claims retained.";}
else if(status==="not_applicable"){note="Reference only.";}
else {hold=true;note="Unparsed.";}
out=unique(out);ok(out.every(x=>Number.isInteger(x)&&x>0),"positive support "+p.profile);if(!out.length&&status!=="not_applicable")hold=true;return {out,hold,note,status};}
const rm=new Map(R.map(r=>[r.profile,r])),lm=new Map(L.map(r=>[r.profile,r])),cm=new Map(C.map(c=>[c.id,c])),fm=new Map(F.map(f=>[f.id,f])),nm=new Map(N.map(n=>[n.id,n]));
const allowed=new Set(["own_group","own_settlement","own_demographic_subset","unique_entity"]);
const scenario=D.scenarios[1],b=B.scenarios[1],unit=2.589988110336;
const regions=Object.fromEntries(Object.entries(A.area_budgets).map(([k,v])=>[k,v]));const addRegion={},areaResource={},byStatus={},rows=[];let addedPrime=0,addedOther=0,groupCount=0,rawSlots=0,rawMax=0,held=0,priced=0,unpriced=0,credited=0,existingProfileSlots=0,creditClaimSlots=0,preySlots=0;
const habitatToBudget={wetland_west:"wetland",wetland_east:"wetland",legacy_core:"temperate_land",wemic_steppe:"temperate_land"};
const usedClaim=new Set();
for(const p of P){const r=rm.get(p.profile),l=lm.get(p.profile),q=support(p),sum=q.out.reduce((a,b)=>a+b,0);ok(r&&l,"join");groupCount+=q.out.length;rawSlots+=sum;rawMax+=q.out.at(-1)??0;if(q.hold)held++;byStatus[q.status]=(byStatus[q.status]??0)+1;
let capacity=0,source=null,creditType=null,claimHold=null;
const existing=nm.get(p.profile);
if(existing&&r.included){capacity=existing.n;source=p.profile;creditType="existing_encounter_or_presence_reservation";}
// Only use inherited reuse candidate, not speculative unrelated claim pools. Exclude associated, young, captive and mixed species.
const c=cm.get(r.reuse_candidate);
if(!existing&&c&&c.disposition==="separate_reservation"&&allowed.has(c.semantic)&&!/young|cubs|females|all residents|captiv|associated|thunderherders|attendant/i.test(c.unit)&&c.profile===p.profile&&!usedClaim.has(c.id)){
capacity=c.n;source=c.id;creditType="conditional_inherited_claim_membership";usedClaim.add(c.id);
}else if(!existing&&c){claimHold="Inherited reuse not accepted for expanded support; stock maintained, new full budget conservative.";}
if(["C0100","C0101"].includes(p.profile)){capacity=Math.floor(scenario.standing_prey_count/2);source="V119d_shared_prey";creditType="conditional_existing_prey_pool";}
// Qualified alternate group size is preserved as conditional support; do not invent missing outcome sizes.
const add=r.included?Math.max(0,sum-capacity):0,credit=Math.min(sum,capacity);credited+=credit;if(creditType==="existing_encounter_or_presence_reservation")existingProfileSlots+=credit;if(creditType==="conditional_inherited_claim_membership")creditClaimSlots+=credit;if(creditType==="conditional_existing_prey_pool")preySlots+=credit;
let remaining=capacity,groups=q.out.map(n=>{const reuse=Math.min(remaining,n);remaining-=reuse;return {size:n,existing_slots:reuse,new_slots:n-reuse}});ok(groups.reduce((s,g)=>s+g.new_slots,0)===add,"group allocation "+p.profile);
let plane=r.region==="planar"||r.region==="wildspace",detail=null,cost={},area=0,region=null,proxy=null;
if(add>0){if(plane){addedOther+=add;unpriced++;}
else{addedPrime+=add;
// Reuse current per-capita V119b budget, including source-linked claim proxy if necessary; not a new ecology calibration.
proxy=fm.get(p.profile)??fm.get(r.reuse_candidate)??F.find(f=>f.profile===p.profile&&f.n>0);
if(proxy&&proxy.n>0){region=proxy.region;detail={};for(const [k,v] of Object.entries(proxy.annual))detail[k]=v/proxy.n*add;
for(const [k,v] of Object.entries(proxy.cost)){cost[k]=v/proxy.n*add;area+=cost[k];areaResource[k]=(areaResource[k]??0)+cost[k];}
addRegion[region]=(addRegion[region]??0)+area;priced++;
}else{unpriced++;claimHold=(claimHold??"")+" No Prime nutrition proxy available; additional stock unpriced.";}
}}
rows.push({profile:p.profile,name:p.name,raw:p.encounter_raw,status:q.status,hold:q.hold,note:q.note,group_count:q.out.length,encounter_sum:sum,existing_capacity:capacity,credited:credit,credit_source:source,credit_type:creditType,additional_slots:add,plane:plane?r.plane:"Prime",site:l.site,habitat_region:l.region??null,supply_region:region,proxy_id:proxy?.id??null,annual_extra:detail,area_extra_sq_mi:area,resource_cost:cost,claim_hold:claimHold,groups});
}
ok(rows.length===693&&rows.reduce((s,r)=>s+r.additional_slots,0)===addedPrime+addedOther,"stock balance");ok(credited+addedPrime+addedOther===rawSlots,"support balance");
for(const [reg,v] of Object.entries(addRegion)){const k=reg==="underground"?"temperate_land":reg;ok(k in regions,"region "+reg);regions[k]+=v;}
const land=Object.entries(regions).filter(([k])=>!["ocean","cold_ocean","freshwater"].includes(k)).reduce((s,[k,v])=>s+v,0),marine=regions.ocean+regions.cold_ocean,fresh=regions.freshwater,total=land+marine+fresh,delta=total-A.area_sq_mi;
ok(Math.abs(delta-Object.values(addRegion).reduce((a,b)=>a+b,0))<1e-6,"area balance");
// Repack macro parcels, keeping exact old regional areas plus new resource requirements. Existing site coordinates mapped by fractional positions.
const width=Math.sqrt(total),height=total/width,seaW=marine/height,landW=width-seaW;let y=0,rects=[];
function band(id,area){let h=area/landW;rects.push({id,medium:"land",box:[0,y,landW,y+h],area_sq_mi:area});y+=h}
for(const id of ["cold_land","forest","mountain"])band(id,regions[id]);let wh=(regions.wetland+fresh)/landW,lw=fresh/wh,left=(landW-lw)/2;for(const [id,x0,x1,medium] of [["wetland_west",0,left,"land"],["freshwater",left,left+lw,"freshwater"],["wetland_east",left+lw,landW,"land"]])rects.push({id,medium,box:[x0,y,x1,y+wh],area_sq_mi:(x1-x0)*wh});y+=wh;for(const id of ["legacy_core","temperate_land","wemic_steppe","desert","warm_land"])band(id,regions[id]);const ch=regions.cold_ocean/seaW;rects.push({id:"cold_ocean",medium:"marine",box:[landW,0,width,ch],area_sq_mi:regions.cold_ocean},{id:"ocean",medium:"marine",box:[landW,ch,width,height],area_sq_mi:regions.ocean});
ok(Math.abs(y-height)<1e-7,"atlas extent");for(const r of rects)ok(Math.abs((r.box[2]-r.box[0])*(r.box[3]-r.box[1])-r.area_sq_mi)<1e-6,"parcel "+r.id);
const oldRect=new Map(A.rectangles.map(x=>[x.id,x])),newRect=new Map(rects.map(x=>[x.id,x]));const sites=A.sites.map(s=>{let a=oldRect.get(s.region).box,z=newRect.get(s.region).box;return {...s,coordinate:[z[0]+(s.coordinate[0]-a[0])/(a[2]-a[0])*(z[2]-z[0]),z[1]+(s.coordinate[1]-a[1])/(a[3]-a[1])*(z[3]-z[1])]};});
const top=rows.filter(r=>r.additional_slots>0).sort((a,b)=>b.area_extra_sq_mi-a.area_extra_sq_mi).slice(0,20).map(({groups,...r})=>r);
const topCounts=rows.filter(r=>r.additional_slots>0).sort((a,b)=>b.additional_slots-a.additional_slots).slice(0,20).map(({groups,...r})=>r);
return {version:"V119f",scope:"Option A provisional encounter support and incremental reference-world area. Exact finite straightforward range/dice supports; qualified outcomes provisionally unioned except explicit lair ranges; malformed, contradictory, unbounded and contextual entries held, not solved. All groups are disjoint slot partitions within each profile, not actual individual identities or physical placements. Only prior profile reservations, explicitly inherited same-profile claim candidates with compatible unit, and wemic prey pools credited; conditional claim membership not validated. Other possible cross-profile/role and settlement overlap deliberately not deducted. New encounter slots may overcount occupations, life stages and alternate contexts. V119b per-capita nutrition proxy scaled linearly, old V119d shared allocations unchanged, no additional shared credit; extra special/planar demands unpriced; no local capacity or resilience proof. Extra underground residence space/depth not recalculated; retained earlier volumes only. All previous claims and atlas sites preserved; rectangular area-equivalent repack, not a literal world map. No new primary source verification.",summary:{profiles:693,claims:271,groups:groupCount,raw_encounter_slots:rawSlots,raw_maxima:rawMax,credited_slots:credited,credit_existing_profile_slots:existingProfileSlots,credit_claim_slots:creditClaimSlots,credit_prey_slots:preySlots,additional_prime_slots:addedPrime,additional_nonplanetary_slots:addedOther,held_profiles:held,priced_additional_profiles:priced,unpriced_additional_profiles:unpriced,tests:checks,physical_placement_verified:0,global_census:null,prime_area:null},prior_area_sq_mi:A.area_sq_mi,area_sq_mi:total,delta_sq_mi:delta,change_pct:100*delta/A.area_sq_mi,land_sq_mi:land,marine_sq_mi:marine,freshwater_sq_mi:fresh,radius_mi:Math.sqrt(total/(4*Math.PI)),width_mi:width,height_mi:height,area_budgets:regions,extra_area_by_region:addRegion,extra_area_by_resource:areaResource,rectangles:rects,sites,planes:A.planes,flows:A.flows,top_area_drivers:top,top_count_drivers:topCounts,rows};
}
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const p=["research/reconciliation/v119e_world_atlas.json","research/reconciliation/v119e_profile_placements.json","research/reconciliation/v119e_claim_placements.json","research/reconciliation/v119a_world_roster.json","research/reconciliation/v119b_reference_food_detail.json","research/reconciliation/v119b_nutrition_assignments.json","research/reconciliation/v119b_world_food_summary.json","research/reconciliation/v119d_shared_prey.json","research/reconciliation/v116c_encounter_witnesses_1.json","research/reconciliation/v116c_encounter_witnesses_2.json","research/reconciliation/v116c_encounter_witnesses_3.json","research/reconciliation/v116c_encounter_witnesses_4.json"];console.log(JSON.stringify(compile(p.map(f=>fs.readFileSync(f,'utf8'))),null,2));}
