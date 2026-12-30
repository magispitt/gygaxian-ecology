"""R25 conditional terrestrial resource capacities. Keep every R24 row.
Production removal, protected replacement and actual delivery are distinct."""
import collections as C, copy, csv, gzip, hashlib, heapq, json, math, runpy, sys, contextlib, io
from pathlib import Path
from scipy.optimize import linprog
from physical_supply_v120x import candidate,materials
from compile_terrestrial_candidate_v120k import stages,phase
R=Path('research/reconciliation')
def read(n):
 p=R/n;return json.loads(gzip.decompress(p.read_bytes()) if n.endswith('.gz') else p.read_bytes())
def sha(n):return hashlib.sha256((R/n).read_bytes()).hexdigest()
def packed(x):return gzip.compress(json.dumps(x,sort_keys=True,separators=(',',':'),allow_nan=False).encode(),mtime=0)
def close(a,b):return math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-4)
# Reuse exact predecessor geometry and its exclusions, not a new map or free area.
argv=sys.argv[:];sys.argv=[argv[0]]
with contextlib.redirect_stdout(io.StringIO()):old=runpy.run_path('scripts/compile_giant_resources_v121f.py')
sys.argv=argv
P=read('v121f_giant_detail.json.gz');E=old['E'];T=old['T'];G=old['G'];B=old['C20'];pops=old['pops'];gp=old['gp'];tiles=old['tiles'];cat=old['cat']
area,sub,inter,dist,maxdist=map(old.get,['area','subtract','intersection','dist','maxdist'])
used=old['used'];free=old['free'];M,F,K,I=map(old.get,['M','F','K','I']);MJ=old['MJ'];DAYS=old['DAYS']
def q(r):return int(r['period'][-1])-1
rows=[]
for p in P['rows_register']:
 r={k:p[k] for k in ('id','profile','name','population_id','tile','region','plane','period','source_page')}
 r.update(resource=p['resource'],parent_resource=p['resource'],parent_kg=p['remaining_kg'],demand_delta_MJ=0.,credit_kg=0.,remaining_kg=p['remaining_kg'],allocations=[],prior_origin=p['origin'])
 rows.append(r)
# Explicit printed wyvern ration (p366): once daily a man-sized to large
# animal. Non-sapient livestock reference 50kg live x .65 edible; adults
# conservative all mandatory members unless separate stage known.
# Roc (p303) carries large ungulates, 60ft length; deliberately broad
# large bird reference 100kg live/day not a measured source ration.
adjust={'S0483':(50.,[35.,150.],366,'adult consumes man-sized to large prey daily; sheep/pig equivalent, edible fraction 65%'),
        'S0389':(100.,[50.,400.],303,'large prey, repeated hunting sorties; provisional non-sapient animal equivalent, not literal successful captures')}
cal=[]
for pr,(live,band,page,note) in adjust.items():
 rr=[r for r in rows if r['profile']==pr]
 for pid in sorted({r['population_id'] for r in rr}):
  for j in range(4):
   rs=[r for r in rr if r['population_id']==pid and q(r)==j]
   if not rs:continue
   p=next(x for x in E['global_population_periods'] if x['population_id']==pid and int(x['period'][-1])-1==j)
   before=sum(x['parent_kg']*MJ[x['resource']] for x in rs)
   full=p['reference_known_food_proxy_MJ'];supply=max(0,full-before)
   N=pops[pid]['quantity'];ref=N*DAYS[j]*live*.65*6
   up=max(0,ref-supply-before)
   if up:
    r=next(x for x in rs if x['resource']==M);r['remaining_kg']+=up/6;r['demand_delta_MJ']+=up
   cal.append(dict(profile=pr,pool=pid,period=rs[0]['period'],n=N,full_inherited_MJ=full,prior_provision_MJ=supply,reference_full_MJ=ref,range_full_MJ=[N*DAYS[j]*v*.65*6 for v in band],delta_MJ=up,page=page,evidence=note))
# Source-scoped categories. Positive ordinary residual row != source
# requiring that exact resource. Do not retype specialised or aquatic diets.
underground={'V49A005','S0279','S0385','S0330','S0466','V7A012','S0043','S0152','S0153','S0154','S0155','S0156','S0218','S0335','S0556','S0345','S0346','S0347','S0348','S0363'}
planar={'S0191','S0192','S0164'}
special_words=('slime','fungus','jelly','beholder','gargoyle','margoyle','mold man','plant,','dryad','undead','vampire','ghost','spectre','wraith','elemental','golem','genie','demon','devil','lich','rust monster','aurumvorax','velvet ant','leech','termite','swarm','stirge','dragon','sphinx','lammasu','peryton','lycanthrope','neogi','carrion crawler','mimic','trapper','lurker','xorn','ooze','pudding','hulk','piercer','gas spore','doppelganger','doppleganger','gremlin','unicorn','pixie','sprite','atomie','grig','nymph','satyr','will-o','spirit','revenant','invisible stalker','water weird','salamander','ogre mage')
# Named ordinary cases take precedence over generic caution.
named={'S0141','S0181','S0186','S0227','S0243','S0358','S0389','S0483','S0042','S0089','V7A019','S0311'}
# Source-backed diet class (table where previously image verified). Avoid
# assuming vegetative or fish calories for obligate land carnivores.
def classify(r):
 pr=r['profile'];c=cat[pr];nm=r['name'].lower();loc=gp[r['population_id']];layer=loc.get('layer') or '';tile=tiles.get(r['tile'],{})
 diet=(c.get('diet_value') or c.get('diet') or '').lower();hab=(c.get('habitat_value') or c.get('climate_terrain') or '').lower()
 if pr in planar or layer.startswith('plane:'):return 'deferred_planar'
 if pr in underground or layer=='subsurface':return 'deferred_subterranean'
 if pr not in named and any(w in nm for w in special_words):
  return 'held_specialized_source_mechanism'
 if pr not in named and ('blood' in diet or 'scavenger' in diet):return 'held_specialized_diet'
 if pr not in named and (tile.get('medium')=='marine' or 'ocean' in hab or 'saltwater' in hab):return 'deferred_aquatic'
 if not tile:return 'held_unplaced'
 if pr not in named and layer=='water_or_shore':return 'held_aquatic_or_amphibious_diet'
 if pr not in named and not any(x in diet for x in ('carnivor','herbivor','omnivor')):return 'held_diet_evidence'
 return 'R25_ordinary'
for r in rows:
 r['scope']=classify(r)
 # Energy-conserving retyping only table-supported conventional diet,
 # no aquatic fish proxy change unless terrestrial obligatory meat is known.
 if r['scope']=='R25_ordinary' and r['remaining_kg']>1e-7:
  c=cat[r['profile']];diet=(c.get('diet_value') or c.get('diet') or '').lower();hab=(c.get('habitat_value') or c.get('climate_terrain') or '').lower()
  oldres=r['resource'];res=oldres
  if 'carnivor' in diet and oldres in (K,F) and r['profile'] not in ('S0243',):res=M
  if 'herbivor' in diet and oldres in (M,I):res=F
  # fish requirement in mixed/fishing species held if not explicitly resolved.
  if res!=oldres:
   r['remaining_kg']*=MJ[oldres]/MJ[res];r['resource']=res;r['diet_evidence']=f"MM table p{r['source_page']} {diet}; preserving energy, ordinary diet proxy only"
def need(rr,res=None):return [sum(r['remaining_kg'] for r in rr if q(r)==j and (res is None or r['resource']==res)) for j in range(4)]
def sel(pr,res=None):return [r for r in rows if r['profile']==pr and r['remaining_kg']>1e-7 and (res is None or r['resource']==res)]
def credit(m,rr,res,amount):
 for j,kg in enumerate(amount):
  rs=[r for r in rr if q(r)==j and r['resource']==res];total=sum(r['remaining_kg'] for r in rs);assert kg<=total+1e-4,(m['id'],j,kg,total)
  for r in rs:
   z=kg*r['remaining_kg']/total if total else 0
   if z:r['credit_kg']+=z;r['remaining_kg']=max(0,r['remaining_kg']-z);r['allocations'].append(dict(id=m['id'],kg=z,interval=pops[r['population_id']]['census_interval']))
# Spatial route graph with actual edge midpoints. Passage is not a production
# right; never consume existing assigned farm, lake or shelf. Add coastal
# land only to unassigned marine reserve. Source climate bands retained for
# resident habitat; production from compatible adjacent milder land allowed.
adj=C.defaultdict(list)
for e in G['edges']:
 if e['interface'] in ('land','shore_or_mouth'):
  adj[e['a']].append((e['b'],e['mid_a'],e['mid_b'],e['interface']))
  adj[e['b']].append((e['a'],e['mid_b'],e['mid_a'],e['interface']))
def eligible(t,allowed=None):
 if allowed is not None:return t['tile_id'] in allowed and t['owner']=='H:reserved' and t['medium']=='land'
 h=str(t.get('habitat',''))
 return t['owner']=='H:reserved' and t['medium']=='land' and not any(s in h for s in ('uncredited_reservation','buffer','aarakocra_hunt','sprite_wood','elf_support'))
def route_nodes(tid,pt,limit):
 h=[(0.,tid,tuple(pt),[])];best={}
 while h:
  off,t,p,path=heapq.heappop(h)
  if off>=limit or t in best:continue
  best[t]=(off,p,path)
  for v,a,b,link in adj[t]:
   if tiles[v]['medium']!='land' or v in best:continue
   heapq.heappush(h,(off+dist(p,a),v,tuple(b),path+[dict(a=t,b=v,from_point=a,to_point=b,interface=link)]))
 return best
def rect_options(tid,pt,limit,allowed=None,annex=True):
 out=[];best=route_nodes(tid,pt,limit)
 def record(t,b,p,off,path,ann=False,edge=None):
  out.append(dict(tile=t,box=b,anchor=list(p),offset=off,max_km=off+maxdist(b,p),path=path,annex=ann,coast=edge))
 def collect(t,b,p,off,path,depth=0):
  if off+maxdist(b,p)<=limit+1e-7:record(t,b,p,off,path);return
  near=[min(max(p[0],b[0]),b[2]),min(max(p[1],b[1]),b[3])]
  if off+dist(near,p)>=limit or depth>=10 or area(b)<.2:return
  x,y,X,Y=b
  if dist([x,y],[X,y])>=dist([x,y],[x,Y]):
   z=(x+X)/2;bs=([x,y,z,Y],[z,y,X,Y])
  else:z=(y+Y)/2;bs=([x,y,X,z],[x,z,X,Y])
  for k in bs:collect(t,k,p,off,path,depth+1)
 for t,(off,p,path) in best.items():
  v=tiles[t]
  if eligible(v,allowed):
   for b in free(t):collect(t,b,p,off,path)
 # Use exactly an edge-touching rectangle clipped to actual reachable coast.
 # Whole annex rectangle is charged, and slack never produces food.
 if annex:
  for e in G['edges']:
   if e['interface']!='coast':continue
   for at,sea,ent,p in [(e['a'],e['b'],e['mid_a'],e['mid_b']),(e['b'],e['a'],e['mid_b'],e['mid_a'])]:
    if at not in best or tiles[sea]['owner']!='R14:uncredited' or tiles[sea]['medium']!='marine_reserve':continue
    if allowed is not None and at not in allowed:continue
    off0,a,path=best[at];off=off0+dist(a,ent)
    if off>=limit:continue
    da=(limit-off)/(2*G['radius_km']);la=math.asin(2*p[1]-1)
    dx=da/(2*math.pi*max(.1,math.cos(la-da),math.cos(la+da)))
    clip=[p[0]-dx,(math.sin(max(-math.pi/2,la-da))+1)/2,p[0]+dx,(math.sin(min(math.pi/2,la+da))+1)/2]
    for b in free(sea):
     k=inter(b,clip)
     if not k or off+maxdist(k,p)>limit+1e-7:continue
     # Contact with actual coastline, not an unlinked offshore rectangle.
     axis=0 if e['axis']=='meridian' else 1
     if not any(abs(k[z]-p[axis])<1e-10 for z in (axis,axis+2)):continue
     par=1-axis
     if min(k[par+2],e['hi'])-max(k[par],e['lo'])<=1e-12:continue
     record(sea,k,p,off,path+[dict(a=at,b=sea,from_point=ent,to_point=p,interface='new_land_coast_contact')],True,dict(a=at,b=sea,axis=e['axis'],lo=e['lo'],hi=e['hi'],point=p))
 return sorted(out,key=lambda x:(x['annex'],x['max_km'],x['tile'],x['box']))
def put(opts,n):
 # Transactional, no partial claim on failure. Intersections of candidate
 # annex options via different access points are removed before selecting.
 out=[];local=C.defaultdict(list);left=n
 for o in opts:
  b=o['box'];pieces=[b]
  for a in local[o['tile']]:pieces=[z for k in pieces for z in sub(k,a)]
  for b in pieces:
   if left<=1e-6:break
   if o['annex']:
    e=o['coast'];axis=0 if e['axis']=='meridian' else 1
    if not any(abs(b[z]-e['point'][axis])<1e-10 for z in (axis,axis+2)):continue
    if min(b[(1-axis)+2],e['hi'])-max(b[1-axis],e['lo'])<=1e-12:continue
   a=b.copy();want=min(left,area(b))
   if not o['annex']:a[2]=a[0]+(a[2]-a[0])*want/area(b)
   if o['annex']:
    # Trim normal to shore, preserving physical coast touch and route.
    z=axis;f=want/area(b)
    if abs(b[z]-e['point'][z])<1e-10:a[z+2]=a[z]+(a[z+2]-a[z])*f
    else:a[z]=a[z+2]-(a[z+2]-a[z])*f
   out.append(dict(o,box=a,area_km2=area(a),productive_claim_km2=want,max_km=o['offset']+maxdist(a,o['anchor'])));local[o['tile']].append(a);left-=want
  if left<=1e-6:break
 if left>1e-4:return None
 for t,bs in local.items():used[t].extend(bs)
 return out
def undo(fs):
 for x in fs:used[x['tile']].remove(x['box'])
def split_components(m,amounts,fs):
 assert close(sum(amounts.values()),sum(x['productive_claim_km2'] for x in fs))
 bs=[dict(x) for x in fs];out=[]
 for purpose,n in amounts.items():
  while n>1e-6:
   x=bs.pop(0);b=x['box'];k=min(n,area(b));a=b.copy();a[2]=a[0]+(a[2]-a[0])*k/area(b)
   out.append(dict(purpose=purpose,tile=x['tile'],box=a,area_km2=area(a),annex=x['annex']));n-=k
   bs[:0]=[dict(x,box=z) for z in sub(b,a)]
 for x in bs:out.append(dict(purpose='uncredited_slack',tile=x['tile'],box=x['box'],area_km2=area(x['box']),annex=x['annex']))
 m['subparcels']=out
# Compact disjoint candidate territory squares, actual terrain and optional
# origin pool; membership exactly same Option A intervals. Not active move.
enc={}
for f in sorted(R.glob('v119w_groups_*.json')):
 for x in read(f.name)['scope_groups']:
  if x['scope']==x['profile']+':encounter':
   enc[x['profile']]=[dict(group_id=x['scope']+':'+str(g['size']),size=g['size'],members=[dict(pool=x['pool_dictionary'][s[0]],start=s[1],n=s[2]) for s in g['slots']]) for i,g in enumerate(x['groups'])]
def center(b):return [(b[0]+b[2])/2,(b[1]+b[3])/2]
def local_box(tids,n,maxrad=None):
 for t in tids:
  for b in sorted(free(t),key=area,reverse=True):
   if area(b)<n:continue
   x,y,X,Y=b;side=math.sqrt(n);la=math.asin(y+Y-1)
   du=side/(G['radius_km']*2*math.pi*max(.05,math.cos(la)));dv=n/G['surface_km2']/du
   if du>X-x or dv>Y-y:continue
   a=[x,y,x+du,y+dv];pt=center(a)
   if maxrad and maxdist(a,pt)>maxrad:continue
   used[t].append(a)
   return dict(tile=t,box=a,area_km2=area(a),productive_claim_km2=area(a),anchor=pt,offset=0.,max_km=maxdist(a,pt),path=[],annex=False,coast=None)
 return None
models=[]
def support_solve(id,external,service,cart,factor=1.):
 return candidate(id,external,service,cart,1e9,factor)
def selected(m,fs,amounts,rr):
 m['footprint']=fs;m['status']='conditional_numeric_and_local_placement';split_components(m,amounts,fs)
 for res,n in m['required'].items():credit(m,rr,res,n)
def report(m):
 models.append(m);print(m['id'],m['status'],round(sum(sum(a) for a in m['required'].values())/1000,2),round(m.get('required_area_km2',0),1),round(m.get('available_km2',0),1),flush=True)
def factor(tid):
 return .65 if tiles[tid]['band'].startswith(('cold','polar')) else .8
def service_route(gross,km):
 return [math.ceil(x/180)*max(1,math.ceil(2*km/20)) for x in gross]
def agriculture(id,rr,tid,pt,limit=250,allowed=None,fresh=False,annex=True):
 req={r:need(rr,r) for r in (M,F,K) if sum(need(rr,r))>1e-7}
 if not req:return
 gross=[sum(n[j]/.9 for n in req.values()) for j in range(4)]
 # Fresh intact vegetables have separately modelled fields and water,
 # never dried hay. Other generic herbivores receive suitable hay/browse.
 field=0;water=[0.]*4;plantgross=[0.]*4;season=[.08,.37,.40,.15]
 if fresh:
  assert set(req)=={F}
  plantgross=[x/.25/.85 for x in req[F]]
  field=max(x/.85/(120000*s*.65) for x,s in zip(req[F],season))
  water=[field*100e6*s for s in season];gross=plantgross
 cart=service_route(gross,limit);track=limit*100/25/4+limit*10/4
 service=[2*cart[j]+track+(plantgross[j]/80+water[j]/1e6 if fresh else 0) for j in range(4)]
 ex=[dict(other_meat=req.get(M,[0]*4)[j]/.9,other_crop=req.get(K,[0]*4)[j]/.9,other_forage=(req.get(F,[0]*4)[j]/.9 if not fresh else 0)+cart[j]*8,other_water=cart[j]*40+water[j]) for j in range(4)]
 z=support_solve(id,ex,service,cart,factor(tid));m=dict(id=id,mode='fresh_plant' if fresh else 'managed_food',profiles=sorted({x['profile'] for x in rr}),tile=tid,point=pt,required=req,route_limit_km=limit,route_days_q=cart,route_gross_kg_q=gross,support=z,footprint=[],field_km2=field,field_seasons=season,field_water_l_q=water,field_gross_wet_kg_q=plantgross)
 if not z.get('area_pass'):m['status']='held_support_solver';report(m);return
 amounts=dict(z['own_area_components'])
 if fresh:amounts['fresh_food_fields']=field
 a=sum(amounts.values());opts=rect_options(tid,pt,limit,allowed,annex);m.update(required_area_km2=a,available_km2=sum(area(x['box']) for x in opts))
 fs=put(opts,a)
 if fs:selected(m,fs,amounts,rr)
 else:m['status']='held_additional_suitable_area_or_route';m['minimum_additional_accessible_area_km2']=max(0,a-m['available_km2'])
 report(m)
# Prey nursery capacity: one annual reproduction pulse with stage
# replacement; distinct final harvest and competition. Year-round peak feed
# deliberately conservative. Roofed breeding refuges and finite release
# separate flying predation from protected stock. Native terrestrial game
# uses robust fencing / refuge and release, no owner animal consumption.
prey_params={
 'horse':([.36,.30,.26,1.],[80.,180.,250.,400.],[.85,.92,.95,.92],.42),
 'ungulate':([.45,1.],[25.,100.],[.8,.9],.65),
 'large':([.45,1.],[60.,300.],[.8,.9],.65),
 'small':([.8,1.],[.8,2.5],[.65,.8],1.8),
 'wet':([1.2,2.],[.5,1.3],[.65,.8],3.2)
}
# Feed all breeding stages; for aerial threat cut-and-carry forage, not
# exposed grazing. Harvest carryover never harvested again on paper.
def herd_lp(feed,water,peak,rate,season,runoff,covered):
 ub=[];bu=[];eq=[];be=[]
 for j in range(4):
  z=[0.]*13;z[0]=-rate*season[j]*.65;z[1+j]=1;z[5+j]=1;ub.append(z);bu.append(0.)
  z=[0.]*13;z[1+j]=1;ub.append(z);bu.append(0 if covered else feed[j])
  z=[0.]*13;z[9+j]=1;z[9+(j-1)%4]=-.95;z[5+j]=-.8;z[1+j]=-1;eq.append(z);be.append(-feed[j])
  z=[0.]*13;z[0]=-runoff*1e6*.1*season[j];ub.append(z);bu.append(-water[j])
  z=[0.]*13;z[0]=-rate*.30;z[9+j]=1;ub.append(z);bu.append(0)
 sol=linprog([1.]+[0.]*12,A_ub=ub,b_ub=bu,A_eq=eq,b_eq=be,bounds=[(peak/4500,None)]+[(0,None)]*12,method='highs');assert sol.success
 a,*v=map(float,sol.x);return a,v[:4],v[4:8],v[8:]
# source-specified groups. Distinct explicit site partitions for every
# griffon/hippogriff group; owlbear qualified group not all breeding pairs.
def island_district(pr,a,live,forage,season,limit):
 groups=enc[pr];N=sum(g['size'] for g in groups)
 # Explicit independent temperate/warm offshore landform; no allocated ocean
 # converted. Forest and grass clearings, rocky aeries / uplands assumed,
 # locally funded transport. All unverified climate and relocation holds persist.
 req=[]
 for g in groups:
  n=g['size'];peak=max(live)*n/N/13
  A={'S0243':40*2.589988,'S0358':2*2.589988*math.ceil(n/2),'S0483':(25*1.609344)**2*n,'S0389':256*n,'S0227':max(100.,peak/1000)}[pr]
  if pr=='S0243':
   assert all(x*n/N<=A*60000*y*.65+1e-5 for x,y in zip(forage,season))
  assert peak<=4500*A
  req.append((g,A,peak))
 total=a+sum(x[1] for x in req)
 tids=['tile:0205','tile:0239'] if pr=='S0389' else ['tile:0496','tile:0200']
 # A single island is contiguous in the equal-area atlas: length and
 # width both checked; independent group territories are rectangles.
 avail=sum(area(b) for t in tids for b in free(t))
 for t in tids:
  for b in sorted(free(t),key=area,reverse=True):
   if area(b)<total:continue
   x,y,X,Y=b
   for u in [y+(Y-y)*f for f in (.25,.5,.75)]:
    lat=math.asin(2*u-1);side=math.sqrt(total);du=side/(G['radius_km']*2*math.pi*max(.05,math.cos(lat)));dv=total/G['surface_km2']/du
    if du>X-x or u+dv>Y:continue
    bx=[x,u,x+du,u+dv];pt=center(bx)
    if 2*maxdist(bx,pt)>limit:continue
    # separate production and hunting strips, hunting strips divided into
    # compact roughly-square sites by splitting rows of equal-width bands.
    pos=bx[0]+du*a/total;sites=[];ok=True
    # Put territory on last strip; use each group entire strip width
    # and height chosen by area. Use actual source 20mi flight from
    # central release within site, not distance to breeding nursery.
    ty=u;tw=du*(total-a)/total
    for g,A,peak in req:
     dv0=A/(G['surface_km2']*tw);sb=[pos,ty,pos+tw,ty+dv0];ty+=dv0
     center0=center(sb)
     # Large group sectors may include unused perimeter; release and
     # lair paired at centre. In source-defined wyvern case group
     # area buys one nonoverlapping member-sized subparcel per head.
     if pr=='S0227' and peak>1000*math.pi*min(20*1.609344,math.sqrt(A/math.pi))**2+1e-5:ok=False;break
     sites.append(dict(group=g,site=dict(tile=t,box=sb,area_km2=area(sb),anchor=center0),release_peak_kg=peak,forage_kg_q=[v*g['size']/N for v in forage],source_range='separate source-sized group territory; local release and lair; historical landform/relocation held'))
    if not ok:continue
    used[t].append(bx)
    f=dict(tile=t,box=bx,area_km2=area(bx),productive_claim_km2=total,anchor=pt,offset=0.,max_km=maxdist(bx,pt),path=[],annex=True,coast=None,island=True)
    return [f],sites,dict(area_km2=total,available_km2=avail)
 return None,[],dict(reason='contiguous island geometry/flight radius',required_km2=total,available_km2=avail)
def prey(id,rr,tid,pt,kind='ungulate',limit=250,covered=False,pr=None,allowed=None,delivery='fresh_game',annex=True,native_rate=None,regional=None):
 n=regional['required'] if regional else need(rr,M);f=need(rr,F) if pr=='S0243' else [0.]*4
 if not sum(n):return
 st,mass,surv,recr=prey_params[kind];pre,nat,prod=stages(st,mass,surv,recr);delta=[a-b for a,b in zip(pre,st)]
 assert min(delta)>0
 # 20% reserve to competing consumers, 10% residual unused, 85% capture /
 # delivered edible; all release losses debited, not returned as stock.
 eff=.85;cap=[x*.7 for x in delta];other=[x*.2 for x in delta]
 edible=.65*.95*eff
 per=sum(x*y for x,y in zip(cap,mass))*edible;N=math.ceil(sum(n)/per);peak=sum(x*y for x,y in zip(pre,mass))*N
 live=[x/edible for x in n];focal=[x*sum(live)/sum(a*b for a,b in zip(cap,mass)) for x in cap]
 sc=lambda a:[x*N for x in a]
 stage=phase(sc(st),sc(pre),sc(st),mass,prod*N,nat*N,sc(delta),[0.]*len(st),sc(other),focal)
 bank=live[0];ends=[]
 for j in range(4):
  if j==1:bank+=sum(live)
  bank-=live[j];ends.append(bank)
 assert close(ends[-1],live[0]) and min(ends)>-1e-5
 band=tiles[tid]['band']
 if native_rate:rate,season,runoff=native_rate
 elif band.startswith('polar'):rate,season,runoff=1500,[.02,.40,.56,.02],35
 elif band.startswith('cold'):rate,season,runoff=12000,[.05,.39,.48,.08],75
 elif band.startswith('warm') and ('desert' in str(tiles[tid].get('habitat','')) or tid=='tile:0234'):rate,season,runoff=35000,[.15,.35,.30,.20],40
 elif band=='tropic':rate,season,runoff=85000,[.23,.28,.27,.22],150
 else:rate,season,runoff=100000,[.08,.37,.40,.15],100
 # Managed meadows 1 t/ha gross vs R24 .6, not native biomass. Warm
 # dryland coastal/savanna 0.35 t/ha gross; no universal desert constant.
 feed=[peak*.025*d for d in DAYS];drink=[peak*.05*d for d in DAYS]
 pasture,grazed,cut,hay=herd_lp(feed,drink,peak,rate,season,runoff,covered)
 # Aerial refuge: all peak stage biomass housed in roofed stables or
 # sheltered pens, pasture harvested (no exposed breeders). Terrestrial
 # robust fenced reserve, enclosed night shelter and gated release.
 peakheads=sum(sc(pre));floor=peakheads*(8 if covered and kind in ('horse','large') else 3 if covered else 1.5 if kind=='ungulate' else .2)
 timber=floor*(60 if covered else 30);stone=floor*(150 if covered else 100)
 mat=materials(timber,0,timber*.03,0)
 quarry=(stone/25+stone*.02)*100/1e6
 # Explicit paid handling, forage crop, transport and workforce water.
 # For hunting animals: released live stock, moved before people leave.
 # For sentient/ordinary food receivers: human-paid trap/dispatch, not
 # extra unbudgeted recipient time. Predator hunts tested separately.
 cart=service_route(live,limit);trip=max(1,math.ceil(limit/10))
 track=limit*100/25/4+limit*10/4
 capitaldays=(mat['annual_material_days']+stone/25/250+stone*.02/250+floor/25+floor*.04)/4
 service=[peakheads*DAYS[j]/80+cut[j]/300+live[j]/40+cart[j]*2+track+capitaldays for j in range(4)]
 ex=[dict(other_forage=live[j]*.025*trip+cart[j]*8,other_water=live[j]*.05*trip+cart[j]*40) for j in range(4)]
 z=support_solve(id,ex,service,cart,factor(tid))
 m=dict(id=id,geography_assumption='conditional suitable producer microclimate; actual rain-fed fields, soils and access must be reconciled; no desert-core yield assumed',mode='renewable_live_or_fresh_game',delivery=delivery,profiles=sorted({r['profile'] for r in rr}),tile=tid,point=pt,required={M:n,**({F:f} if sum(f) else {})},kind=kind,covered_breeders=covered,stage=stage,adult_stock=N,peak_heads=peakheads,peak_live_kg=peak,live_release_kg_q=live,live_surplus_open_kg=live[0],live_surplus_close_kg_q=ends,edible_conversion=.65*.95,capture_or_delivery_efficiency=eff,feed_kg_q=feed,drink_l_q=drink,forage_rate_kg_km2_y=rate,season=season,runoff_mm=runoff,pasture_km2=pasture,grazed_kg_q=grazed,hay_cut_kg_q=cut,hay_close_kg_q=hay,refuge_floor_m2=floor,opening_timber_kg=timber,opening_stone_kg=stone,capital_materials=mat,quarry_km2=quarry,capital_days_q=capitaldays,route_limit_km=limit,route_days_q=cart,support=z,footprint=[],territory_sites=[])
 if not z.get('area_pass'):m['status']='held_support_solver';report(m);return
 amounts=dict(z['own_area_components']);amounts.update(prey_feed_and_range=pasture,breeding_refuge=floor/1e6,refuge_timberland=mat['woodland_km2'],refuge_quarry=quarry+mat['ore_lot_km2'])
 a=sum(amounts.values())
 fs_sites=[];sites=[];island=None
 if pr in ('S0227','S0243','S0358','S0389','S0483'):
  island,sites,why=island_district(pr,a,live,f,season,limit)
  if island is None:
   m.update(status='held_hunting_territories',required_area_km2=why['required_km2'],site_failure=why);report(m);return
  m['territory_sites']=sites;m['production_origin_tile']=island[0]['tile'];m['production_origin_point']=island[0]['anchor']
  # Conditional local habitats: fit all producer and game parcels in
  # one contiguous island and use actual local route distances.
  m['required_area_km2']=why['area_km2'];m['available_km2']=why['available_km2'];m['relocation_hold']='conditional source-compatible new island; reconcile inherited anchors and earlier provision routes at global physical gate'
  amounts['mandatory_hunting_territories']=sum(s['site']['area_km2'] for s in sites)
 else:
  opts=rect_options(tid,pt,limit-(regional['camp_spread_km'] if regional else 0),allowed,annex)
  m.update(required_area_km2=a,available_km2=sum(area(x['box']) for x in opts),production_origin_tile=tid,production_origin_point=pt)
 # Consumer capture model with explicit bounded time and energetic burden:
 # 1 successful release prey / hunter-day; count stage proportions,
 # or paid trap/capture workers for fresh edible dispatch. No new free
 # predator labour. Assumed one-half member-days eligible (qualified ages
 # unknown); R20 named group budgets checked separately below.
 heads=sum(pops[k]['quantity'] for k in {r['population_id'] for r in rr})
 captures_q=[sum(stage['focal'])*x/sum(live) for x in live]
 avail=[heads*d*.5 for d in DAYS];capture_days=[x for x in captures_q]
 # Large packs hunt cooperatively; bound successful takes by 2 members
 # spending a half-day per take. For paid trap/dispatch, charge all collection
 # from service workers; recipient pickup at cache 200kg/day.
 if delivery=='fresh_game':capture_days=[x/200 for x in n]
 if pr=='S0389':
  # Source p303 several hunting sorties/day; two successful takes per
  # eligible day is a bounded high-access release comparator.
  capture_days=[.5*x for x in captures_q]
 if pr in ('S0042','S0089','V7A019'):
  keys={'S0042':['bully-'],'S0089':['dog-'],'V7A019':['kreen']}[pr]
  avail=[sum(max(0,w['available_days']-w['new_work_days']) for w in B['work'] if w['quarter']==j and any(w['region'].startswith(k) for k in keys)) for j in range(4)]
  # Bullywug already depletes areas; provider leaves game at isolated
  # water-edge caches, no cooperation or voluntary harvest restraint.
  # Thri-kreen and death-dog hunt from constrained release lanes; no
  # assumption that unattended carcasses acceptable to death dogs.
 if regional:
  avail=regional['work_available'];m['regional_certificate']=regional
  # Each group receives and spends labour in proportion to its explicit
  # sector residual; compare separately, no cross-group time pooling.
  m['group_work_checks']=[]
  for j,w in enumerate(regional['work']):
   for g in w['group_work']:
    d=max(0,g['available_days']-g['new_days']);share=g['n']/regional['n']
    t=capture_days[j]*share
    m['group_work_checks'].append(dict(quarter=j,pool=g['pool'],start=g['start'],n=g['n'],required_days=t,available_days=d))
  if any(x['required_days']>x['available_days']+1e-5 for x in m['group_work_checks']):
   m.update(status='held_group_capture_workforce',capture_days_q=capture_days,capture_days_available_q=avail,required_area_km2=a);report(m);return
 if pr=='S0042':
  m['bully_sector_holds']=[dict(region=w['region'],quarter=w['quarter'],historical_kg=w['demand_kg'][M]-w['credit_kg'][M],days_left=max(0,w['available_days']-w['new_work_days']),group_work=w['group_work']) for w in B['work'] if w['region'].startswith('bully-')]
  m['alternative_delivery_condition']='Producer-paid direct game delivery to isolated camps (no recipient collection journey), or verified productivity improvement replacing prior hunting days; hostile recipients and actual acceptance/sector allocation are held. No new food credited.'
 m['capture_days_q']=capture_days;m['capture_days_available_q']=avail;m['capture_bound_status']='conditional; age/behaviour and actual local activity held'
 if any(x>y+1e-5 for x,y in zip(capture_days,avail)):
  undo(island or fs_sites);m.update(status='held_capture_workforce',capture_shortfall_days_q=[max(0,x-y) for x,y in zip(capture_days,avail)]);report(m);return
 if pr=='S0089' and regional is None:
  # Existing disjoint remote group not reachable from one local nursery.
  m['status']='held_distributed_group_delivery';m['site_failure']=dict(reason='local and remote R20 group routes must be separately funded',regions=['dog-local','dog-remote']);report(m);return
 fs=island or put(opts,a)
 if fs:
  selected(m,fs,amounts,rr)
 else:
  undo(fs_sites);m['status']='held_additional_suitable_area_or_route';m['minimum_additional_accessible_area_km2']=max(0,m['required_area_km2']-m['available_km2'])
 report(m)
# Explicit new polar peninsula from existing arctic to subarctic belt.
# Special mixed-region producer; no 'arctic grain farm'. Use R24's native
# live quota stages, construct land across unassigned reserve cells 0001/0005.
def frost():
 rr=sel('S0181');n=need(rr,M);c=need(rr,K);id='R25:frost-connected-peninsula'
 # reindeer comparator native browse, one spring recruitment, 20%
 # competing surplus. Large cold-season sheltered breeding stock.
 st,mass,surv,recr=prey_params['ungulate'];pre,nat,prod=stages(st,mass,surv,recr);delta=[x-y for x,y in zip(pre,st)];cap=[x*.7 for x in delta];other=[x*.2 for x in delta]
 ef=.65*.95*.85;N=math.ceil(sum(n)/(sum(x*y for x,y in zip(cap,mass))*ef));peak=sum(x*y for x,y in zip(pre,mass))*N;sc=lambda a:[v*N for v in a]
 live=[v/ef for v in n];focal=[x*sum(live)/sum(a*b for a,b in zip(cap,mass)) for x in cap];phase0=phase(sc(st),sc(pre),sc(st),mass,prod*N,nat*N,sc(delta),[0.,0.],sc(other),focal)
 rate=1500.;season=[.02,.40,.56,.02];runoff=35.;feed=[peak*.025*d for d in DAYS];drink=[peak*.05*d for d in DAYS]
 a,g,h,hay=herd_lp(feed,drink,peak,rate,season,runoff,False)
 # Land strip uses full lat extent toward the cold shore, width chosen
 # from analytical grazing area + corridor, no overlap old occupied sea.
 polar=tiles['tile:0001']['box'];cold=tiles['tile:0005']['box'];width=a/(G['surface_km2']*(polar[3]-polar[1]));width=max(width,.0103)
 b=[0,polar[1],width,polar[3]]
 # At northern tip of the peninsula a cold supplier base connects to
 # original cold land and polar herd. Full worst-distance trip charged.
 # Pastoralists camp in polar range, forage cut and transport charged.
 b2=[0,cold[1],width,cold[3]];pt=gp[rr[0]['population_id']]['point'];km=max(maxdist(b,pt),maxdist(b2,pt))+50
 # Dried meat allowed by source, but use live drive for indigenous meat;
 # human crop/housing of producers entirely in subarctic belt.
 cart=service_route([c[j]/.9+live[j] for j in range(4)],km)
 floor=sum(sc(pre))*1.5;timber=floor*30;stone=floor*100;mat=materials(timber,0,timber*.03,0);quarry=(stone/25+stone*.02)*100/1e6
 capdays=(mat['annual_material_days']+stone/25/250+stone*.02/250+floor/25+floor*.04)/4
 svc=[sum(sc(pre))*DAYS[j]/80+h[j]/300+live[j]/40+cart[j]*2+km*100/25/4+km*10/4+capdays for j in range(4)]
 ex=[dict(other_crop=c[j]/.9,other_forage=cart[j]*8+live[j]*.025*math.ceil(km/10),other_water=cart[j]*40+live[j]*.05*math.ceil(km/10)) for j in range(4)]
 z=support_solve(id,ex,svc,cart,.6);bank=live[0];ends=[]
 for j in range(4):
  if j==1:bank+=sum(live)
  bank-=live[j];ends.append(bank)
 m=dict(id=id,refuge_floor_m2=floor,opening_timber_kg=timber,opening_stone_kg=stone,capital_materials=mat,quarry_km2=quarry,capital_days_q=capdays,mode='polar_pasture_and_subarctic_supply',profiles=['S0181'],tile='tile:0002',point=pt,required={M:n,K:c},kind='ungulate',delivery='fresh_game',stage=phase0,adult_stock=N,peak_heads=sum(sc(pre)),peak_live_kg=peak,live_release_kg_q=live,live_surplus_open_kg=live[0],live_surplus_close_kg_q=ends,edible_conversion=.65*.95,capture_or_delivery_efficiency=.85,feed_kg_q=feed,drink_l_q=drink,forage_rate_kg_km2_y=rate,season=season,runoff_mm=runoff,pasture_km2=a,grazed_kg_q=g,hay_cut_kg_q=h,hay_close_kg_q=hay,route_limit_km=km,route_days_q=cart,support=z,footprint=[],territory_sites=[],geography_assumption='connected polar to subarctic coastal peninsula; cold supplier economy, charged winter transit, no crop in polar parcel')
 if not z.get('area_pass'):m['status']='held_support_solver';report(m);return
 # If cold support > connecting width, extend independently within reserve.
 camp_land=a+floor/1e6
 # Full polar strip and cold suppliers' material source land separately.
 if area(b)+1e-6<camp_land:
  width=camp_land/(G['surface_km2']*(polar[3]-polar[1]));b[2]=width
 cold_amounts=dict(z['own_area_components']);cold_amounts.update(refuge_timberland=mat['woodland_km2'],refuge_quarry=quarry+mat['ore_lot_km2'])
 cold_land=sum(cold_amounts.values());coldwidth=max(width,cold_land/(G['surface_km2']*(cold[3]-cold[1])));b2[2]=coldwidth
 if max(maxdist(b,pt),maxdist(b2,pt))>km:
  m.update(status='held_peninsula_route',required_area_km2=camp_land+cold_land,site_failure=dict(reason='extended peninsula exceeds paid transport route',required_route_km=max(maxdist(b,pt),maxdist(b2,pt))));report(m);return
 # charge full peninsular geometry, producer land + unused corridor slack.
 fs=[]
 for t,bx,claim in [('tile:0001',b,camp_land),('tile:0005',b2,cold_land)]:
  if bx[2]>1 or any(inter(bx,v) for v in used[t]):m.update(status='held_peninsula_conflict',required_area_km2=camp_land+cold_land);report(m);return
  fs.append(dict(tile=t,box=bx,area_km2=area(bx),productive_claim_km2=claim,anchor=pt,offset=0.,max_km=maxdist(bx,pt),path=[],annex=True,coast=None,peninsula=True))
 # Dedicated transport corridor explicit: all slack in cold/polar strip
 # counted once; physical soil/snow/road profile remains conditional.
 for f in fs:used[f['tile']].append(f['box'])
 m.update(required_area_km2=camp_land+cold_land,available_km2=sum(f['area_km2'] for f in fs))
 # actual distinct source climate component placement (polar pasture,
 # cold support); no sequential cross-climate subparcel mixing.
 m['footprint']=fs;m['status']='conditional_numeric_and_local_placement';subs=[]
 split_components(m,dict(polar_pasture=a,breeding_refuge=floor/1e6),[fs[0]]);subs+=m['subparcels']
 split_components(m,cold_amounts,[fs[1]]);subs+=m['subparcels'];m['subparcels']=subs
 for res,vals in m['required'].items():credit(m,rr,res,vals)
 report(m)
# Highest impact named models first, after solving full demand.
# Source protected horse breeding and actual lair footprint.
for pr,kind,limit,cover,delivery in [('S0227','horse',300,True,'live_release'),('S0243','ungulate',350,True,'live_release'),('S0483','large',500,True,'live_release'),('S0358','ungulate',180,False,'live_release'),('S0389','large',350,True,'live_release')]:
 rr=sel(pr);loc=gp[rr[0]['population_id']];prey('R25:'+pr,rr,loc['tile'],loc['point'],kind,limit,cover,pr,delivery=delivery)
frost()
rr=sel('S0186',F);loc=gp[rr[0]['population_id']];agriculture('R25:stone-fresh-vegetation',rr,loc['tile'],loc['point'],350,allowed={'tile:0481','tile:0482','tile:0483','tile:0484','tile:0485','tile:0486','tile:0249','tile:0250','tile:0251','tile:0252'},fresh=True)
# Elf hunting food (separate restored lane); locally managed forest
# game preserve, sustainably harvested and paid delivery, not credit
# from mandatory game or duplicate earlier managed food.
for pr,kind,lim,delivery,rate in [('S0141','ungulate',350,'fresh_game',None),('S0042','ungulate',400,'fresh_game',(75000,[.1,.35,.35,.2],120)),('S0311','ungulate',250,'fresh_game',(35000,[.15,.35,.30,.20],40))]:
 rr=sel(pr,M);loc=gp[rr[0]['population_id']]
 prey('R25:'+pr,rr,loc['tile'],loc['point'],kind,lim,False,pr,delivery=delivery,native_rate=rate)
# R20 local/remote dog and kreen: exact sector residual is compatible
# with the R24 pool-period demand. Preserve group IDs and fund each route.
for pr,keys in [('S0089',['dog-local','dog-remote']),('V7A019',['kreen'])]:
 rr=sel(pr,M);tot=need(rr,M);work={k:sorted([w for w in B['work'] if w['region']==k],key=lambda w:w['quarter']) for k in keys}
 rem={k:[w['demand_kg'][M]-w['credit_kg'][M] for w in work[k]] for k in keys}
 for j in range(4):assert close(sum(rem[k][j] for k in keys),tot[j])
 for k in keys:
  reg=B['regions'][k];tid=reg['tile'];members=reg['members'];pts=[center(g['camp_box']) for g in members];pt=[sum(p[i] for p in pts)/len(pts) for i in range(2)];spread=max(dist(pt,p) for p in pts)
  cert=dict(region=k,required=rem[k],members=members,n=sum(g['n'] for g in members),camp_spread_km=spread,work_available=[max(0,w['available_days']-w['new_work_days']) for w in work[k]],work=work[k])
  # routes have a fixed full capacity calculated from worst camp spread,
  # plus 200km local production catchment; smaller than distant imports
  prey('R25:'+pr+':'+k,rr,tid,pt,'ungulate',max(250,spread+200),False,pr,delivery='live_release',native_rate=(35000,[.15,.35,.30,.20],40),regional=cert)
# Remaining ordinary rows: regional food lanes rather than 250 independent
# producer ecosystems. Explicit known trophic class, separate herbivory,
# generalist game prey and small/insect prey; avoid feeding specialist diets
# by generic meat. Existing pool points remain; no assumed teleportation.
remaining=C.defaultdict(list)
for r in rows:
 if r['remaining_kg']<=1e-7 or r['scope']!='R25_ordinary' or r['profile'] in named:continue
 loc=gp[r['population_id']]
 if r['resource']==I:
  r['scope']='held_fish_specific_diet_or_access';continue
 name=r['name'].lower();diet=(cat[r['profile']].get('diet_value') or cat[r['profile']].get('diet') or '').lower()
 if r['resource'] in (F,K):lane='plant'
 elif any(w in name for w in ('bat','lizard','toad','frog','bird','spider','insect','snake','centipede','scorpion','muckdweller','grippli','ettercap')):
  r['scope']='held_small_prey_or_insect_trophic_class';continue
 elif 'carnivor' in diet and not any(w in name for w in ('troll','bugbear','hobgoblin','goblin','orc','kenku','tabaxi','aarakocra','harpy','yuan-ti')):lane='wild_live'
 else:lane='game'
 # Group only genuinely co-located points. Coordinate identical for
 # shared regional catchments; no aggregation over unrelated receivers.
 remaining[(r['tile'],tuple(loc['point']),lane)].append(r)
for (tid,pt,lane),rr in sorted(remaining.items(),key=lambda x:-sum(r['remaining_kg']*MJ[r['resource']] for r in x[1])):
 ident=f'R25:regional:{len(models)}:{lane}:{tid}'
 # Reserve source-compatible local producer habitats; bigger area solved
 # explicitly even if not available near current coordinates.
 if lane=='plant':agriculture(ident,rr,tid,list(pt),250)
 else:
  prey(ident,rr,tid,list(pt),'small' if lane=='small_game' else 'ungulate',250,covered=False,delivery='live_release' if lane=='wild_live' else 'fresh_game')
# A single expanded catchment option for the largest remaining inland
# gaps. Re-solve all producer self-support, feed, freight and labour
# at the increased route cost before taking any additional area.
# No attempt to fill a marine gap using terrestrial carts.
for (tid,pt,lane),rr in sorted(remaining.items(),key=lambda x:-sum(r['remaining_kg']*MJ[r['resource']] for r in x[1])):
 if tid not in ('tile:0474','tile:0475','tile:0522') or sum(r['remaining_kg'] for r in rr)<5000:continue
 rr=[r for r in rr if r['remaining_kg']>1e-7]
 if not rr:continue
 ident=f'R25:expanded:{len(models)}:{lane}:{tid}'
 if lane=='plant':agriculture(ident,rr,tid,list(pt),500)
 else:prey(ident,rr,tid,list(pt),'ungulate',500,covered=False,delivery='live_release' if lane=='wild_live' else 'fresh_game')
# Independent residual capacity comparators: no unknown = zero, no
# allocation to excluded scopes. Per-profile quantitative ordinary
# production floor and necessary additional capacity by reason.
residual=C.defaultdict(lambda:dict(kg=C.Counter(),quarters=C.defaultdict(C.Counter),rows=0,scopes=set()))
for r in rows:
 if r['remaining_kg']>1e-6:
  a=residual[r['profile']];a['kg'][r['resource']]+=r['remaining_kg'];a['quarters'][r['period']][r['resource']]+=r['remaining_kg'];a['rows']+=1;a['scopes'].add(r['scope']);a['name']=r['name']
for p,a in residual.items():
 a['scopes']=sorted(a['scopes']);a['ideal_capacity_comparator']=dict(annual_edible_meat_kg=a['kg'][M],minimum_independent_live_harvest_kg=a['kg'][M]/(.65*.95*.85),annual_plants_dry_kg=a['kg'][F]+a['kg'][K],annual_fish_edible_kg=a['kg'][I],status='mass lower bound under ordinary comparator, not a mechanism for specialist/underground/planar demand')
 a['models']=[dict(id=m['id'],status=m['status'],required_area_km2=m.get('required_area_km2'),available_km2=m.get('available_km2'),additional_area_km2=m.get('minimum_additional_accessible_area_km2'),capture_shortfall_days_q=m.get('capture_shortfall_days_q'),site_failure=m.get('site_failure')) for m in models if p in m['profiles'] and not m['footprint']]
def sums(key):
 c=C.Counter()
 for r in rows:c[r['resource']]+=r[key]
 return dict(c)
before=sum(r['parent_kg']*MJ[r['parent_resource']] for r in rows);delta=sum(r['demand_delta_MJ'] for r in rows);credited=sum(r['credit_kg']*MJ[r['resource']] for r in rows);after=sum(r['remaining_kg']*MJ[r['resource']] for r in rows)
assert close(before+delta-credited,after)
selected_models=[m for m in models if m['footprint']]
scope_before=sum(r['parent_kg']*MJ[r['parent_resource']]+r['demand_delta_MJ'] for r in rows if r['scope']=='R25_ordinary')
scope_after=sum(r['remaining_kg']*MJ[r['resource']] for r in rows if r['scope']=='R25_ordinary')
manifest=dict(version='V121g',parent='8d673949902cc455cdb99f2a0ea346e96759210a',active=False,baseline_changed=False,global_feasible=False,physical_global_verified=False,source_sha256=P['source_sha256'],input_sha256={'v121f_giant_detail.json.gz':sha('v121f_giant_detail.json.gz'),'v121e_physiology_detail.json.gz':sha('v121e_physiology_detail.json.gz'),'v121b_prey_detail.json.gz':sha('v121b_prey_detail.json.gz'),'v120y_physical_geometry.json.gz':sha('v120y_physical_geometry.json.gz'),'v119w_mandatory_census.json':sha('v119w_mandatory_census.json')},surface_km2=G['surface_km2'],radius_km=G['radius_km'],gravity_g=1,rows=len(rows),parent_MJ=before,demand_increase_MJ=delta,new_supply_MJ=credited,remaining_MJ=after,scope_before_MJ=scope_before,scope_after_MJ=scope_after,parent_kg=P['remaining_kg'],remaining_kg=sums('remaining_kg'),new_supply_kg=sums('credit_kg'),positive_after=sum(r['remaining_kg']>1e-6 for r in rows),model_count=len(models),selected_count=len(selected_models),new_residents=sum(m['support']['cohort']['residents'] for m in selected_models),new_area_km2=sum(m['required_area_km2'] for m in selected_models),gross_exclusive_footprint_km2=sum(x['area_km2'] for m in selected_models for x in m['footprint']),new_annex_land_km2=sum(x['area_km2'] for m in selected_models for x in m['footprint'] if x.get('annex')),remaining_profiles=len(residual),special_refs=P['special_refs'],physical_refs=P['physical_refs'],hold_refs=P['hold_refs'])
manifest['input_sha256'].update({f.name:sha(f.name) for f in sorted(R.glob('v119w_groups_*.json'))})
detail=dict(manifest,rows_register=rows,calibrations=cal,models=models,residual_by_profile=residual,scope_note='Conditional producer and release districts only; previous supplies retained. Source biology, actual local climate, encounter geometry where unspecified, material infrastructure and behavior remain conditional. Deferred and held ordinary proxies not silently satisfied.')
data=packed(detail);manifest['detail_sha256']=hashlib.sha256(data).hexdigest()
for n,b in [('v121g_terrestrial_detail.json.gz',data),('v121g_terrestrial_candidate.json',(json.dumps(manifest,indent=2,sort_keys=True)+'\n').encode())]:
 if '--write' in sys.argv:(R/n).write_bytes(b)
 else:assert (R/n).read_bytes()==b,n
print(json.dumps(manifest,indent=2))
