"""Shared R28 stage and fishery capacity equations. Extracted unchanged for R31 reuse."""
import math
from compile_terrestrial_candidate_v120k import stages, phase
DAYS=[91,91,91,92]
def near(a,b):return math.isclose(a,b,abs_tol=1e-4,rel_tol=1e-8)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
# Quarterly small-stock replacement (rabbit/rodent/insect proxy) and annual
# large stock. Feed peak, including conservative extra annual carryover.
# Fractional stages are aggregate expectations; N is whole breeding units.
# .7 maximum focal share; .2 reserved to other consumers; rest not credited.
PARAM={
 'rabbit':([.8,1.],[.4,2.0],[.65,.82],1.7,4,.065,.15,2500,.35),
 'rodent':([.8,1.],[.10,.35],[.65,.82],2.0,4,.10,.20,1500,.65),
 'ungulate':([.45,1.],[25.,100.],[.80,.90],.65,1,.025,.05,4500,.10),
 'insect':([4.,1.],[.002,.01],[.60,.80],6.,4,.08,.08,2000000,1.),
 'large_insect':([4.,1.],[.025,.10],[.60,.80],6.,4,.08,.08,2000000,1.),
 # Note nonmandatory animals only; blood branch uses no remainder credit.
 'donor':([.45,1.],[60.,300.],[.80,.90],.65,1,.025,.05,4500,.10),
}
# Each cohort is separated from existing producers and recipients. Seasonal
# feed is balanced via inherited support LP incl its own food, worker-day,
# storage, house, water, replacement, capital. Dedicated prey floor/range
# is separate from feed-producing parcels. Native productive soil/temperature
# are explicit conditional district axioms, not uses of historical land.
def renewal(kind,output,eff):
 st,ma,sur,rec,cycles,feedrate,drinkrate,density,crop_share=PARAM[kind]
 pre,nat,prod=stages(st,ma,sur,rec);surplus=[x-y for x,y in zip(pre,st)];assert min(surplus)>0
 per=dot(surplus,ma)*.7;live=[x/eff for x in output];N=math.ceil((max(live) if cycles==4 else sum(live))/per)
 sc=lambda v:[x*N for x in v]
 cycle=[]
 for live_kg in (live if cycles==4 else [sum(live)]):
  focal=[x*live_kg/dot(surplus,ma) for x in surplus]
  assert all(a<=b*.7+1e-6 for a,b in zip(focal,sc(surplus)))
  cycle.append(phase(sc(st),sc(pre),sc(st),ma,prod*N,nat*N,sc(surplus),[0.]*len(st),sc([x*.2 for x in surplus]),focal))
 peak=dot(sc(pre),ma);bank=live[0] if cycles==1 else 0.;ends=[]
 for j,n in enumerate(live):
  if cycles==1 and j==1:bank+=sum(live)
  if cycles==1:bank-=n
  ends.append(bank);assert bank>=-1e-4
 assert near(ends[-1],live[0] if cycles==1 else 0)
 # Separate bank allowance in addition to peak reproduction. Feed includes
 # a gross-growth input bound for insects rather than only maintenance.
 growth=[cycle[0]['production']*f for f in [.15,.35,.35,.15]] if cycles==1 else [x['production'] for x in cycle]
 peak_cost=peak+(sum(live) if cycles==1 else 0)
 feed=[peak_cost*feedrate*d+(5*g if crop_share==1 else 0) for d,g in zip(DAYS,growth)]
 drink=[peak_cost*drinkrate*d+(5*f if crop_share==1 else 0) for d,f in zip(DAYS,feed)]
 count_q=[sum(cycle[0]['focal'])*x/sum(live) for x in live] if cycles==1 else [sum(x['focal']) for x in cycle]
 return dict(kind=kind,stage_target=st,mass=ma,survival=sur,recruits_per_unit=rec,pulses_per_year=cycles,units=N,cycles=cycle,live_kg_q=live,live_open_kg=live[0] if cycles==1 else 0.,live_close_kg_q=ends,efficiency=eff,peak_live_kg=peak,charged_peak_kg=peak_cost,density_kg_km2=density,range_km2=peak_cost/density,feed_kg_q=feed,drink_l_q=drink,crop_share=crop_share,feed_rate=feedrate,drink_rate=drinkrate,capture_count_q=count_q,growth_kg_q=growth)
def fishery(output,eff=.54):
 # Reuse R26 fish stage assumptions, feed cost, water-quality limits,
 # no free ocean biomass. For marine settings natural tidal exchange is
 # an explicitly bounded water flow; nursery must be placed in R29.
 st=[2.,1.];ma=[.15,.8];sur=[.6,.85];rec=3.5
 pre,nat,prod=stages(st,ma,sur,rec);diff=[a-b for a,b in zip(pre,st)]
 live=[x/eff for x in output];N=math.ceil(sum(live)/(dot(diff,ma)*.7));sc=lambda a:[x*N for x in a]
 focal=[x*sum(live)/dot(diff,ma) for x in diff]
 s=phase(sc(st),sc(pre),sc(st),ma,prod*N,nat*N,sc(diff),[0.,0.],sc([x*.2 for x in diff]),focal)
 peak=dot(sc(pre),ma)+sum(live);feed=[s['production']*2.5*f+peak*.003*d for f,d in zip([.15,.35,.35,.15],DAYS)]
 oxygen=[x*.6 for x in feed];water=[max(o/.003,peak*.1*d,f*.04/.002) for o,d,f in zip(oxygen,DAYS,feed)]
 bank=live[0];ends=[]
 for j,l in enumerate(live):
  if j==1:bank+=sum(live)
  bank-=l;ends.append(bank)
 return dict(stage=s,units=N,live_kg_q=live,live_open_kg=live[0],live_close_kg_q=ends,efficiency=eff,peak_kg=peak,volume_m3=peak,feed_kg_q=feed,oxygen_kg_q=oxygen,water_m3_q=water,nitrogen_kg_q=[f*.04 for f in feed],phosphorus_kg_q=[f*.006 for f in feed],nursery_km2=peak/2e6,stage_target=st,mass=ma,survival=sur,recruits_per_unit=rec)
