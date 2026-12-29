"""V120u R13: reversible spherical equal-area placement, local route tests.
All identities/flows remain in V120t. No changes to active ledger."""
import collections as C, gzip, hashlib, json, math, sys
from pathlib import Path
R=Path("research/reconciliation")
R15="--r15-layout" in sys.argv # R14 topology, original surface (no slack ocean)
R17="--r17-layout" in sys.argv
R16="--r16-layout" in sys.argv or R17
R14="--r14-layout" in sys.argv or R15 or R16 # opt-in layout reuse; default V120u unchanged
def read(x):
    p=R/x
    return json.load(gzip.open(p,"rt") if str(p).endswith(".gz") else open(p))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def close(a,b,rel=1e-8):assert abs(a-b)<=1e-7+rel*max(1,abs(a),abs(b)),(a,b)
L=read("v120t_resource_closure_ledger.json.gz"); M=read("v120t_resource_closure.json")
K=read("v120k_terrestrial_candidate.json");J=read("v120j_marine_candidate.json")
G=read("v119r_geographic_constraints.json");S=read("v120s_constructive_candidate.json");Q=read("v120q_missing_supplies.json")
F={x["id"]:x for x in L["ownership"]["faces"]}; H={x["id"]:x for x in L["habitats"]}
claims={c["id"]:c for c in L["ownership"]["claims"]};P={x["id"]:x for x in L["populations"]};A={x["id"]:x for x in L["accounts"]}
surface_med={"land","marine","marine_reserve","freshwater"}
def area(c):return c["end"]-c["start"]
# Exactly 0.25% extra unproductive construction corridor per charged
# agricultural lot: the cross-grid road dimensions are checked below.
# Candidate infrastructure only; no material/labour availability implied.
ag=C.defaultdict(list);parts=[];plane=C.defaultdict(list);shaft=[]
for c in claims.values():
    med=F[c["face_id"]]["medium"]
    if med=="planar":plane[c["owner"]].append(c)
    elif med=="subsurface_cross_section":shaft.append(c)
    elif c["purpose"] in ("crop:cereal","crop:pulse","crop:oilseed","pasture","water","housing","timber") or c["habitat_id"].endswith(":support_housing"):
        ag[c["owner"]].append(c)
    else:parts.append(c)
def item(c,n=None,offset=None):
    return dict(id=c["id"],claim=c["id"],face=c["face_id"],habitat=c["habitat_id"],owner=c["owner"],purpose=c["purpose"],medium=F[c["face_id"]]["medium"],area=area(c) if n is None else n,offset=c["start"] if offset is None else offset)
road_factor=.0025
# Use bounded subsets of the two explicit ring-fenced uncredited
# reservations for provisional opening housing. Original claim and owner
# intact, no agricultural or opening capital credit.
housing_assumptions=[]
for owner,hab,n in [
    ("R4:owner","surface:face:temperate_mixed:ringfenced_human:uncredited_reservation",16396000),
    ("R4:farm","conditional:free_farm:uncredited_reservation",5050)]:
    c=next(x for x in parts if x["habitat_id"]==hab);h=n*30/1e6
    assert h<area(c);parts.remove(c)
    cc={**c,"end":c["start"]+h,"purpose":"candidate_opening_housing"}
    ag[owner].append(cc);parts.append({**c,"start":c["start"]+h})
    housing_assumptions.append(dict(owner=owner,claim=c["id"],persons=n,area=h,m2_per_person=30,capital_unverified=True))
def agitem(owner,cc,planar=False):
    a=sum(area(c) for c in cc);rd=a*road_factor
    return dict(id=owner,kind="farm",area=a+rd,medium="planar" if planar else "land",children=[item(c) for c in cc],road_area=rd)
ags={s:agitem(s,c) for s,c in sorted(ag.items())}
planes={s:agitem(s,c,True) for s,c in sorted(plane.items())}
# R16 local annexes are distinct uncredited land, not original producer claims.
# Pack the annex beside the original mosaic; same committed land and road area.
annex_total=0.
if R16:
    from spatial_layout_v120x import annex_area
    for s,a in ags.items():
        n=annex_area(s,a["area"])
        if R17 and s=="R12:desert":n=max(n,5000.) # 555t/y broad meat demand; bounded local production candidate
        if n:
            q=dict(id="R16:annex:"+s,face="R16:annex:"+s,habitat="R16:annex:"+s,owner="R16:annex:"+s,purpose="conditional reserve only",medium="land",area=n)
            if R17 and s in ("R6:mountain_settlements","R11:mountain_settlements","R6:orc_city","R11:orc_city","R6:cold_settlements"):
                q["purpose"]="R17:distributed support reserve"
                # Keep the original road fraction across the enlarged mosaic; the extra
                # support road area is charged inside the reserve by its own LP.
                ags[s]={**a,"area":a["area"]+n,"children":a["children"]+[q]}
            else:ags[s]=dict(id=s,kind="annex_district",area=a["area"]+n,medium="land",children=[a,q])
            annex_total+=n
# Surface groups; all boxes are area-proportional, x longitude turns,
# y=(sin(latitude)+1)/2. Explicit groups, no overlapping geographies.
bands=C.defaultdict(list);forest=next(c for c in parts if c["face_id"]=="gibberling_forest");parts.remove(forest)
def add(b,i):bands[b].append(i)
def split(c,b1,b2):
    n=area(c)/2;add(b1,item(c,n));add(b2,item(c,area(c)-n,c["start"]+n))
def band_for_ag(s):
    if "cold" in s:return "coldN"
    if "desert" in s:return "warmN" # warm moist field inset, not dry desert
    if s in ("R4:owner","R4:farm","R6:free_wild","R11:free_farm","R6:ag_unassigned","R6:free_urban","R11:free_urban"):return "tempS"
    return "tempN"
clusters=C.defaultdict(list)
for s,a in ags.items():
    key=next((key for key,names in [
      ("cold",["R6:cold_settlements","R11:cold_settlements","R12:cold_land"]),
      ("wet",["R11:wetland_settlements","R12:wetland"]),
      ("mountain",["R6:mountain_settlements","R11:mountain_settlements","R12:mountain","R11:city"]),
      ("orc",["R6:orc_city","R11:orc_city"]),
      ("urban",["R6:free_urban","R11:free_urban"]),
      ("free_farm",["R4:farm","R11:free_farm"])] if s in names),s)
    clusters[band_for_ag(s),key].append(a)
# Keep the gravity spring and city in a single mountain district, with
# exact source reservation and no additional water credit.
spring=next((c for c in parts if "city_spring" in c["face_id"] or "city_gravity_spring" in c["habitat_id"]),None)
if spring:
    parts.remove(spring)
    for xs in clusters.values():
        if ags["R11:city"] in xs:
            i=xs.index(ags["R11:city"]);a=xs[i];q=item(spring)
            xs[i]=dict(id="city_spring_district",kind="ag_district",area=a["area"]+q["area"],medium="land",children=[a,q])
            if R16:
                n=300.
                ann=dict(id="R16:annex:R11:city",face="R16:annex:R11:city",habitat="R16:annex:R11:city",owner="R16:annex:R11:city",purpose="conditional reserve only",medium="land",area=n)
                xs[i]=dict(id="city_spring_district_with_annex",kind="annex_district",area=xs[i]["area"]+n,medium="land",children=[xs[i],ann]);annex_total+=n
for (band,key),xs in clusters.items():
    add(band,dict(id="ag_district:"+key,kind="ag_district",area=sum(x["area"] for x in xs),medium="land",children=xs) if len(xs)>1 else xs[0])
for c in parts:
    f=c["face_id"];med=F[f]["medium"]
    if f.startswith("arctic_"):split(c,"polarN","polarS")
    elif f.startswith("subarctic_"):split(c,"coldN","coldS")
    elif f.startswith(("R6:cold:","R9:fish:cold_","R12:fish:cold_")):add("coldN",item(c))
    elif f=="temperate_sea" or f=="R6:warm_marine_extension":split(c,"tempN","tempS")
    elif f=="subtropical_sea":split(c,"warmN","warmS")
    elif f=="subtropical_volcanic":split(c,"warmN","warmS")
    elif f=="subtropical_desert":split(c,"warmN","warmS")
    elif f.startswith(("tropical_","mold_wood")):add("tropic",item(c))
    elif f=="marine_unassigned_reserve":split(c,"tempN","tempS")
    elif f in ("temperate_mixed","R6:free_wild_extension","banshee_buffer","githzerai_buffer","legacy_other"):add("tempS",item(c))
    else:add("tempN",item(c))
if R17:
    # A local managed-food producer alongside the actual forest claim.
    xs=bands["tempN"];a=next(z for z in xs if z["id"]=="R12:other_forest")
    woods=max((z for z in xs if z.get("face")=="other_forest"),key=lambda z:z["area"])
    xs.remove(a);xs.remove(woods)
    xs.append(dict(id="R17:forest_food_district",kind="forest_food_district",area=a["area"]+woods["area"],medium="land",children=[a,woods]))
# Balance the two temperate halves using whole disjoint R3 herd territories.
forest_areas=C.Counter();forests=C.defaultdict(list);offset=forest["start"]
for g in sorted(K["forest"]["groups"],key=lambda g:-g["area_km2"]):
    band=min(("tempN","tempS"),key=lambda b:sum(x["area"] for x in bands[b])+forest_areas[b])
    n=g["area_km2"];forest_areas[band]+=n
    forests[band].append(dict(id=g["id"],kind="herd",area=n,group=g,claim=forest["id"],face=forest["face_id"],habitat=forest["habitat_id"],owner=forest["owner"],purpose=forest["purpose"],medium="land",offset=offset));offset+=n
close(offset,forest["end"])
for b,gg in forests.items():add(b,dict(id="forest:"+b,kind="herd_district",area=forest_areas[b],children=gg,medium="land"))
if R16:
    # Distinct main freshwater extension; no prior basin harvest credited.
    add("tempN",dict(id="R16:main_lake_extension",face="R16:main_lake_extension",habitat="R16:main_lake_extension",owner="R16:fish",purpose="new separate freshwater productive column, conditional",medium="freshwater",area=400.))
    annex_total+=400.
total=sum(x["area"] for xs in bands.values() for x in xs);base=M["planetary_surface_km2"];rd=sum((x["children"][0] if x.get("kind")=="annex_district" else x)["road_area"] for x in ags.values());close(total,base+rd+annex_total)
climate_design=None
if R14 and not R15:
    if R16:from spatial_layout_v120x import climate_envelope
    else:from spatial_layout_v120v import climate_envelope
    climate_design=climate_envelope({k:sum(x["area"] for x in v) for k,v in bands.items()},total)
    total=climate_design["conditional_surface_km2"]
    for k,row in climate_design["bands"].items():
        extra=row["slack_km2"]
        if extra>1e-7:
            add(k,dict(id="R14:latitude_slack:"+k,face="R14:latitude_slack:"+k,habitat="R14:uncredited_ocean",owner="R14:uncredited",purpose="no production or population credit",medium="marine_reserve",area=extra,conditional_latitude_slack=True))
rad=math.sqrt(total/(4*math.pi))
def lat(y):return math.asin(max(-1,min(1,2*y-1)))
def size(b,planar=False):
    x,y,X,Y=b
    if planar:return X-x,Y-y
    # maximum parallel width and exact meridional length
    cy=max(0,min(1,.5 if y<=.5<=Y else (Y if Y<.5 else y)))
    return (X-x)*2*math.pi*rad*math.cos(lat(cy)),(lat(Y)-lat(y))*rad
def ba(b,planar=False):return (b[2]-b[0])*(b[3]-b[1])*(1 if planar else total)
def center(b):return [(b[0]+b[2])/2,(b[1]+b[3])/2]
def path(a,b,planar=False):
    if planar:return abs(a[0]-b[0])+abs(a[1]-b[1])
    # meridian + parallel within allowed rectangle instead of great circle
    return rad*(abs(lat(a[1])-lat(b[1]))+2*math.pi*abs(a[0]-b[0])*max(math.cos(lat(a[1])),math.cos(lat(b[1]))))
def cut(b,axis,f):
    x,y,X,Y=b
    if axis==0:
        p=x+(X-x)*f;return [x,y,p,Y],[p,y,X,Y]
    p=y+(Y-y)*f;return [x,y,X,p],[x,p,X,Y]
def pack(xs,b,fn,planar=False):
    if not xs:return
    close(sum(x["area"] for x in xs),ba(b,planar))
    if len(xs)==1:fn(xs[0],b);return
    xs=sorted(xs,key=lambda z:(-z["area"],z["id"]));s=sum(x["area"] for x in xs)
    k=min(range(1,len(xs)),key=lambda k:abs(sum(x["area"] for x in xs[:k])-s/2))
    a,c=cut(b,0 if size(b,planar)[0]>=size(b,planar)[1] else 1,sum(x["area"] for x in xs[:k])/s)
    pack(xs[:k],a,fn,planar);pack(xs[k:],c,fn,planar)
tiles=[];farms=[];territories=[];prides=[];districts=[];lakes=[]
def plain(i,b):
    close(i["area"],ba(b));tiles.append({**{k:v for k,v in i.items() if k!="group"},"box":b})
def farm(i,b,planar=False):
    close(i["area"],ba(b,planar));w,h=size(b,planar);ny=max(1,math.ceil(h/3.5))
    # meridionally equal rows, varying longitude count; use each cell's
    # actual area as weight (not equal head counts at different latitude).
    t=1-math.sqrt(1-i["road_area"]/i["area"])
    x,y,X,Y=b
    ys=[y+(Y-y)*j/ny if planar else (math.sin(lat(y)+(lat(Y)-lat(y))*j/ny)+1)/2 for j in range(ny+1)];ys[0]=y;ys[-1]=Y
    rows=[];n=0;maxw=maxh=maxdist=length=0;mintrack=1e99
    for a,c in zip(ys,ys[1:]):
        ww,hh=size([x,a,X,c],planar);nx=max(1,math.ceil(ww/3.5))
        mid=(a+c)/2;half=hh/2 if planar else rad*max(lat(mid)-lat(a),lat(c)-lat(mid))
        maxdist=max(maxdist,ww/nx/2+half)
        mw=ww/nx if planar else (X-x)*2*math.pi*rad*min(math.cos(lat(a)),math.cos(lat(c)))/nx
        mintrack=min(mintrack,1000*t*min(mw,hh))
        maxw=max(maxw,ww/nx);maxh=max(maxh,hh);n+=nx;length+=nx*(ww/nx+hh)
        rows.append(dict(y0=a,y1=c,nx=nx,cell_area=ba([x,a,X,c],planar)/nx))
    fr=[{**c,"fraction_of_parent":c["area"]/i["area"]} for c in i["children"]]
    farms.append(dict(id=i["id"],plane=planar,box=b,area=i["area"],road_area=i["road_area"],children=fr,rows=rows,cells=n,cell_max_width_km=maxw,cell_max_height_km=maxh,max_collection_km=maxdist,track_fraction=t,min_track_width_m=mintrack,track_length_upper_km=length,local_depot_rule="centre of each cell; original claim strips in four productive quadrants, same proportions of actual cell area; roads cross, no production on cross",food_and_worker_distribution="area-proportional recurring cells, only for dispersed eligible populations; fixed cities separately screened"))
    if not planar:tiles.append(dict(id="mosaic:"+i["id"],kind="mosaic",medium="land",owner=i["id"],area=i["area"],box=b))
def herd(i,b):
    # Four 2-row cycles, widths 12,12,12,10, joined by edge swaps.
    # No changed area, no changed 92-day access target. Explicit cell centre
    # path is calculated for every herd. Return 92 locations compactly encoded.
    g=i["group"];w,h=size(b);rot=h>w
    def point(u,v):
        if rot:u,v=v,u
        return [b[0]+(b[2]-b[0])*u,b[1]+(b[3]-b[1])*v]
    counts=[12,12,12,10];cent=[];adj=C.defaultdict(set);bands0=[];v0=0
    for m in counts:
        hh=2*m/92;ids=[]
        for row in range(2):
            ids.append([])
            for col in range(m):ids[-1].append(len(cent));cent.append(point((col+.5)/m,v0+hh*(row+.5)/2))
        seq=ids[0]+ids[1][::-1]
        for a,c in zip(seq,seq[1:]+seq[:1]):adj[a].add(c);adj[c].add(a)
        bands0.append(ids);v0+=hh
    for a,c in zip(bands0,bands0[1:]):
        aa=a[1][:2];cc=c[0][:2]
        for x,y in (aa,cc):adj[x].remove(y);adj[y].remove(x)
        for x,y in zip(aa,cc):adj[x].add(y);adj[y].add(x)
    loop=[0];prev=None
    while True:
        nxt=min(x for x in adj[loop[-1]] if x!=prev)
        if nxt==0:break
        prev=loop[-1];loop.append(nxt);assert len(loop)<=92
    assert len(loop)==92 and len(set(loop))==92
    maxleg=max(path(cent[a],cent[c]) for a,c in zip(loop,loop[1:]+loop[:1]))
    territories.append(dict(id=g["id"],interval=g["interval"],n=g["n"],claim=i["claim"],offset=i["offset"],box=b,area=i["area"],rotate=rot,cell_counts=counts,loop=loop,centres=cent,max_leg_km=maxleg,night_limit_km=20,movement_screen=maxleg<=20,refuge_floor_m2=2*g["n"],refuge_volume_m3=4*g["n"],refuge_air_m3_s=.01*g["n"],refuge_status="conditional void at each cell centre; actual geology, air pressure and hunting search unverified"))
    plain(i,b)
def dispatch(i,b):
    if i.get("kind")=="annex_district":
        a,c=i["children"];axis=0 if size(b)[0]>=size(b)[1] else 1
        if R17 and i["id"]=="R11:cold_settlements":
            left,right=cut(b,0,c["area"]/i["area"]);plain(c,left);dispatch(a,right)
        else:
            left,right=cut(b,axis,a["area"]/i["area"])
            dispatch(a,left);plain(c,right)
    elif i.get("kind")=="forest_food_district":
        a,woods=i["children"]
        axis=0 if size(b)[0]>=size(b)[1] else 1
        prod,forest=cut(b,axis,a["area"]/i["area"])
        farm0,ann=a["children"];left,right=cut(prod,axis,farm0["area"]/a["area"])
        dispatch(farm0,left);plain(ann,right);plain(woods,forest)
    elif i.get("kind")=="farm":farm(i,b)
    elif i.get("kind")=="herd_district":pack(i["children"],b,herd)
    elif i.get("kind")=="ag_district":pack(i["children"],b,dispatch)
    elif i.get("kind")=="feed_district":
        wet,wn=i["children"];axis=0 if size(b)[0]>=size(b)[1] else 1
        wprod,wr=cut(b,axis,wet["area"]/i["area"]);dispatch(wn,wr)
        donor=next(z for z in wet["children"] if z["id"]=="R11:wetland_settlements");other=next(z for z in wet["children"] if z is not donor)
        a0,a1=cut(wprod,axis,other["area"]/wet["area"]);dispatch(other,a0);dispatch(donor,a1)
    elif i.get("kind")=="water_pair":pack(i["children"],b,dispatch)
    elif i.get("kind")=="lake_district":lakeframe(i["children"],b)
    elif i.get("face")=="wemic_range":
        t=next(t for t in K["wemic"]["tribes"] if t["habitat"]==i["habitat"])
        children=[dict(id=p,area=i["area"]/len(t["prides"])) for p in t["prides"]]
        def f(x,c):
            w,h=size(c);prides.append(dict(id=x["id"],claim=i["claim"],box=c,area=x["area"],max_manhattan_km=w+h,access_assumptions=K["wemic"]["access"],actual_daily_access_verified=False))
        pack(children,b,f);plain(i,b)
    else:plain(i,b)
def stream(xs,rects):
    # Pack sequential equal-area slices into non-overlapping frame pieces.
    queue=[dict(x) for x in xs];j=0
    for b in rects:
        rem=ba(b);ww=b
        while rem>1e-6:
            assert queue,"ring underfilled"
            i=queue[0];n=min(rem,i["area"])
            if rem-n<1e-6:n=rem
            left,right=cut(ww,0,n/rem) if rem>n+1e-6 else (ww,None)
            x=dict(i);x["area"]=n;dispatch(x,left)
            if abs(i["area"]-n)<1e-6:queue.pop(0)
            else:i["area"]-=n;i["offset"]+=n
            rem-=n;ww=right
    assert not queue or sum(x["area"] for x in queue)<1e-5
def lakeframe(xs,b):
    # All members in this district are actual single claims, no agriculture
    # mosaic is split. Enclosed freshwater and an explicit outlet on east.
    water=[x for x in xs if x["medium"]=="freshwater"];land=[x for x in xs if x["medium"]=="land"]
    river=next((x for x in water if "river" in x["face"]),None);core=[x for x in water if x is not river]
    if not core:pack(xs,b,dispatch);return
    hip=[z for z in core if z["id"].startswith("R11:hippocampus:")]
    if hip:core=[z for z in core if z not in hip]+[dict(id="hippocampus_pair",kind="water_pair",children=hip,area=sum(i["area"] for i in hip),medium="freshwater")]
    x,y,X,Y=b;ar=ba(b);f=sum(z["area"] for z in core)/ar;g=math.sqrt(f)
    # centred lake rectangle, exact normalized area
    lx=x+(X-x)*(1-g)/2;LX=X-(X-x)*(1-g)/2;ly=y+(Y-y)*(1-g)/2;LY=Y-(Y-y)*(1-g)/2
    lake=[lx,ly,LX,LY]
    # Reserve the named lake on the outlet-facing side rather than allow
    # packing to put an unrelated extension between it and its own river.
    named=next((z for z in core if river and z.get("face","").endswith("_lake")),None)
    if named and len(core)>1:
        rest,edge=cut(lake,0,1-named["area"]/sum(z["area"] for z in core))
        pack([z for z in core if z is not named],rest,dispatch);dispatch(named,edge)
    else:pack(core,lake,dispatch)
    rects=[[x,y,lx,Y],[lx,y,LX,ly],[lx,LY,LX,Y]]
    if river:
        rh=river["area"]/(total*(X-LX));ry=(ly+LY-rh)/2;RY=ry+rh
        assert ry>=ly and RY<=LY
        rb=[LX,ry,X,RY];dispatch(river,rb);rects.extend([[LX,y,X,ry],[LX,RY,X,Y]])
        length=path([LX,(ry+RY)/2],[X,(ry+RY)/2]);width=river["area"]/length
    else:rects.append([LX,y,X,Y]);rb=None;length=None;width=None
    stream(sorted(land,key=lambda z:z["id"]),rects)
    lakes.append(dict(id="lake:"+core[0]["id"],box=lake,core_claims=[c["id"] for z in core for c in (z["children"] if z.get("kind")=="water_pair" else [z])],outlet=river["id"] if river else None,outlet_box=rb,length_km=length,mean_width_km=width,head_m=10 if river else None,slope=10/(length*1000) if river else None,hydrology="enclosed geographic basin; assumed recharge and outlet head, no calibrated watershed water balance"))
def islandframe(xs,b):
    island=next(x for x in xs if x["face"]=="tropical_island");o=[x for x in xs if x is not island]
    x,y,X,Y=b;g=math.sqrt(island["area"]/ba(b));lx=x+(X-x)*(1-g)/2;LX=X-(X-x)*(1-g)/2;ly=y+(Y-y)*(1-g)/2;LY=Y-(Y-y)*(1-g)/2
    dispatch(island,[lx,ly,LX,LY]);stream(o,[[x,y,lx,Y],[lx,y,LX,ly],[lx,LY,LX,Y],[LX,y,X,Y]])
def marine(xs,b):
    near=[x for x in xs if x.get("habitat") not in ("marine_deep","marine_reserve") and not (R14 and x.get("conditional_latitude_slack"))]
    deep=[x for x in xs if x not in near]
    # place coastal/shelf to west, deep to east; connected meridian corridor.
    if near and deep:
        a,c=cut(b,0,sum(x["area"] for x in near)/sum(x["area"] for x in xs))
    else:a=b;c=None
    # spanning strips along latitude so each nearshore claim touches land and deep
    def strips(z,rect):
        if not z:return
        f=sum(x["area"] for x in z);v=rect[1]
        for i,k in enumerate(z):
            end=rect[3] if i==len(z)-1 else v+(rect[3]-rect[1])*k["area"]/f
            dispatch(k,[rect[0],v,rect[2],end]);v=end
    isl=next((x for x in near if x.get("face")=="tropical_island"),None)
    if isl and len(near)>1:
        others=[x for x in near if x is not isl]
        # reserve adequate surrounding ocean using one shelf claim
        host=max(others,key=lambda x:x["area"]);rest=[i for i in others if i is not host]
        # island plus one shelf block in slice, actual island enclosed
        z=isl["area"]+host["area"];f=z/sum(x["area"] for x in near)
        ib,rem=cut(a,1,f);islandframe([isl,host],ib);strips(rest,rem)
    else:
        # Named temperate shelf spanning the entire coast, so every
        # coastal land/river segment has a real named sea interface.
        coast=next((z for z in near if R14 and z.get("face")=="temperate_sea"),None)
        if coast and len(near)>1:
            cb,rem=cut(a,0,coast["area"]/sum(z["area"] for z in near))
            dispatch(coast,cb);strips([z for z in near if z is not coast],rem)
        else:strips(near,a)
    if deep:strips(deep,c or b)
    districts.append(dict(id="marine:"+str(len(districts)),box=b,shore_x=b[0],shelf_boundary_x=a[2],kind="ocean"))
order=["polarS","coldS","tempS","warmS","tropic","warmN","tempN","coldN","polarN"];latbands=[];y=0
for name in order:
    xs=bands[name];a=sum(x["area"] for x in xs);Y=y+a/total;b=[0,y,1,Y]
    if R14 and not R15:
        Y=(math.sin(math.radians(climate_design["bands"][name]["latitude_deg"][1]))+1)/2
        b=[0,y,1,Y];close(a,ba(b))
    latbands.append(dict(id=name,box=b,area=a,latitude_deg=[math.degrees(lat(y)),math.degrees(lat(Y))],climate=name.rstrip("NS"),conditional_climate=True))
    if R17 and name in ("coldN","coldS","polarN","polarS"):
        # Concentrate the actual obligations in maritime islands at the
        # indicated latitude. The remaining area stays unproductive ocean.
        lo,hi={"coldN":(54,57.5),"coldS":(-59,-56),"polarN":(78,85),"polarS":(-85,-78)}[name]
        l,h=[(math.sin(math.radians(z))+1)/2 for z in (lo,hi)]
        slack=next(z for z in xs if z.get("conditional_latitude_slack"))
        occupied=[z for z in xs if z is not slack]
        for j,(aa,bb) in enumerate([(y,l),(h,Y)]):
            if bb>aa:plain({**slack,"id":slack["id"]+":"+str(j),"area":(bb-aa)*total},[0,aa,1,bb])
        b=[0,l,1,h];a=ba(b);rem=a-sum(z["area"] for z in occupied)
        assert rem>0,(name,rem)
        xs=occupied+[{**slack,"area":rem}]
    o=[x for x in xs if x["medium"] in ("marine","marine_reserve") or x.get("face")=="tropical_island"];land=[x for x in xs if x not in o]
    lb,ob=cut(b,0,sum(x["area"] for x in land)/a)
    # Freshwater lake frame beside ocean, explicit land ring. Mountain
    # lake shares temperate district but retains distinct claim; separate
    # outlet and lake identities are retained even if not all basin split solved.
    if name=="tempN":
        mountain=[x for x in land if x.get("face") in ("mountain_lake_water","mountain_south","mountain_west","mountain_east")]
        land=[x for x in land if x not in mountain]+[dict(id="separate_mountain_lake",kind="lake_district",children=mountain,area=sum(x["area"] for x in mountain),medium="land")]
    fresh=[x for x in land if x["medium"]=="freshwater"]
    around=[x for x in land if "claim" in x and x["medium"]=="land" and (("wetland" in x["face"] or x["face"] in ("mountain_north","mountain_south")) if name=="tempN" else (("subarctic" in x["face"]) if name=="coldN" else ("tropical_shore" in x["face"] or x["face"]=="tropical_plain")))]
    if R14 and name=="tempN":
        mn=next(z for z in land if z.get("face")=="mountain_north")
        ma=next(z for z in land if z["id"]=="ag_district:mountain")
        oc=next(z for z in land if z["id"]=="ag_district:orc")
        wet=next(z for z in land if z["id"]=="ag_district:wet")
        wn=next(z for z in land if z.get("face")=="temperate_wetland_north")
        # Separate catchments adjacent to actual reserved recipient land.
        mountain=[mn,ma,oc]
        feed=[wet,wn];group=fresh+[z for z in around if z is not wn and z is not mn]
        rest=[z for z in land if z not in mountain+feed+group]
        wanted=sum(z["area"] for z in mountain+group)
        west,coast=cut(lb,0,1-wanted/ba(lb))
        # The coast districts span the named shelf, including the river mouth.
        mb,wb=cut(coast,1,sum(z["area"] for z in mountain)/wanted)
        # Contiguous mountain frame around a compact producer block,
        # preserving intervals and the real outer coastline.
        producers=ma["children"]+oc["children"];x0,y0,x1,y1=mb
        scale=math.sqrt(sum(z["area"] for z in producers)/ba(mb))
        u=x0+(x1-x0)*(1-scale)/2;U=x1-(x1-x0)*(1-scale)/2
        v=y0+(y1-y0)*(1-scale)/2;V=y1-(y1-y0)*(1-scale)/2
        pack(producers,[u,v,U,V],dispatch)
        offset=mn["offset"]
        frame=[[x0,y0,u,y1],[U,y0,x1,y1],[u,y0,U,v],[u,V,U,y1]]
        for j,b0 in enumerate(frame):
            n=ba(b0);dispatch({**mn,"area":n,"offset":offset},b0);offset+=n
        close(offset,mn["offset"]+mn["area"])
        lakeframe(group,wb)
        # Use compact recursive packing instead of a longitude-thin
        # full-height strip for the wetland producer/recipient district.
        f0=dict(id="wetland_feed_district",kind="feed_district",area=wet["area"]+wn["area"],medium="land",children=[wet,wn])
        pack(rest+[f0],west,dispatch)
    elif R14 and name=="coldN":
        cold=next(z for z in land if z["id"]=="ag_district:cold")
        wood=next(z for z in land if z.get("face")=="subarctic_wood")
        group=fresh+[z for z in around if z is not wood]
        rest=[z for z in land if z not in group+[cold,wood]]
        rem,cb=cut(lb,0,sum(z["area"] for z in rest+group)/ba(lb))
        if rest:
            a0,a1=cut(rem,0,sum(z["area"] for z in rest)/ba(rem));pack(rest,a0,dispatch);lakeframe(group,a1)
        else:lakeframe(group,rem)
        a0,a1=cut(cb,0,cold["area"]/ba(cb));dispatch(wood,a1)
        donor=next(z for z in cold["children"] if z["id"]=="R11:cold_settlements")
        prod,db=cut(a0,0,1-donor["area"]/ba(a0));pack([z for z in cold["children"] if z is not donor],prod,dispatch);dispatch(donor,db)
    elif fresh and around:
        group=fresh+around;rest=[x for x in land if x not in group]
        if rest:
            left,right=cut(lb,0,sum(x["area"] for x in rest)/sum(x["area"] for x in land));pack(rest,left,dispatch)
        else:right=lb
        lakeframe(group,right)
    else:pack(land,lb,dispatch)
    if o:marine(o,ob)
    y=Y
close(y,1)
if R14:
    # Exchange the very thin unassigned producer rectangle for an equal
    # compact subrectangle of a generic same-band legacy reservation.
    # Move the exact displaced claim fragment into the old footprint;
    # no added productive area, no occupation of ring-fenced human land.
    small=next(t for t in tiles if t.get("owner")=="R6:ag_unassigned")
    donor=next(t for t in tiles if t.get("face")=="legacy_other" and t["area"]>small["area"])
    b=donor["box"];x0,y0,x1,y1=b;n=small["area"]
    half=math.sqrt(n)/rad
    Y=(math.sin(lat(y0)+half)+1)/2;X=x0+n/(total*(Y-y0))
    assert X<x1 and Y<y1
    tiles.remove(small);tiles.remove(donor)
    farms.remove(next(f for f in farms if f["id"]=="R6:ag_unassigned"))
    farm(ags["R6:ag_unassigned"],[x0,y0,X,Y])
    raw={k:w for k,w in donor.items() if k!="box"};offset=raw["offset"]
    for b0 in [small["box"],[X,y0,x1,Y],[x0,Y,x1,y1]]:
        ar=ba(b0);plain({**raw,"area":ar,"offset":offset},b0);offset+=ar
    close(offset,raw["offset"]+raw["area"])
# Separate Limbo local metric geometry. No Prime area. Distinct capital/fortress.
off=0;planar_city_sites=[]
for owner,i in planes.items():
    housing=next(x for x in i["children"] if x["purpose"]=="housing")
    prod={**i,"area":i["area"]-housing["area"],"children":[x for x in i["children"] if x is not housing]}
    if R14 and owner=="R11:capital":
        w=math.sqrt(i["area"]);side=math.sqrt(housing["area"]);lo=(w-side)/2;hi=(w+side)/2
        site=[off+lo,lo,off+hi,hi]
        boxes=[[off,0,off+w,lo],[off,hi,off+w,w],[off,lo,off+lo,hi],[off+hi,lo,off+w,hi]]
        segments=[]
        for b0 in boxes:
            n=ba(b0,True);sub={**prod,"area":n,"road_area":prod["road_area"]*n/prod["area"],"children":[]}
            farm(sub,b0,True);segments.append(farms.pop())
        f={**segments[0],"box":[off,0,off+w,w],"area":prod["area"],"road_area":prod["road_area"],"children":[{**c,"fraction_of_parent":c["area"]/prod["area"]} for c in prod["children"]],"segments":segments}
        for k in ("cells","track_length_upper_km"):f[k]=sum(x[k] for x in segments)
        for k in ("cell_max_width_km","cell_max_height_km","max_collection_km"):f[k]=max(x[k] for x in segments)
        f["min_track_width_m"]=min(x["min_track_width_m"] for x in segments)
        f["rows"]=[];farms.append(f)
        off+=w+5
    else:
        w=math.sqrt(prod["area"]);farm(prod,[off,0,off+w,w],True)
        side=math.sqrt(housing["area"]);site=[off+w,(w-side)/2,off+w+side,(w+side)/2];off+=w+side+5
    planar_city_sites.append(dict(owner=owner,claim=housing["claim"],area=housing["area"],box=site,point=center(site),native_terrain_unverified=True))
# Flatten original claim allocation: geometry fragments and mosaic child parts.
assert len(tiles)>0
# Surface interfaces: exact positive length, including the longitude seam.
# This is the graph of the actual tile boxes, not an area-only adjacency.
eps=1e-10
def touch(a,b):
    x,y,X,Y=a;u,v,U,V=b
    lo,hi=max(y,v),min(Y,V)
    if hi-lo>eps and (abs(X-u)<eps or abs(U-x)<eps or abs(X-1)<eps and abs(u)<eps or abs(U-1)<eps and abs(x)<eps):
        p=X if abs(X-u)<eps or abs(X-1)<eps and abs(u)<eps else x
        pp=u if abs(X-u)<eps or abs(X-1)<eps and abs(u)<eps else U
        return dict(axis="meridian",fixed=p,other_fixed=pp,lo=lo,hi=hi,length_km=rad*(lat(hi)-lat(lo)),mid_a=[p,(lo+hi)/2],mid_b=[pp,(lo+hi)/2])
    lo,hi=max(x,u),min(X,U)
    if hi-lo>eps and (abs(Y-v)<eps or abs(V-y)<eps):
        p=Y if abs(Y-v)<eps else y
        return dict(axis="parallel",fixed=p,other_fixed=p,lo=lo,hi=hi,length_km=2*math.pi*rad*math.cos(lat(p))*(hi-lo),mid_a=[(lo+hi)/2,p],mid_b=[(lo+hi)/2,p])
    return None
origfaces={x["id"]:x for x in G["faces"]};fmap=C.defaultdict(list);hmap=C.defaultdict(list);farmmap={f["id"]:f for f in farms};tmap={}
for k,t in enumerate(tiles):
    tid=f"tile:{k:04d}";t["tile_id"]=tid;tmap[tid]=t
    if t.get("kind")=="mosaic":
        f=farmmap[t["owner"]];f["tile_id"]=tid
        for c in f["children"]:fmap[c["face"]].append(tid);hmap[c["habitat"]].append(tid)
        t["terrain"]=["crop","pasture","housing","water_catchment","wood","earth_tracks"]
        t["elevation_m"]=[250,450] if R17 and "cold" in t["owner"] else [80,350] if "mountain" in t["owner"] or t["owner"]=="R11:city" else [10,100]
    else:
        fmap[t["face"]].append(tid);hmap[t["habitat"]].append(tid)
        t["terrain"]=origfaces.get(t["face"],{}).get("terrain",[]) or ([t["medium"]] if t["medium"]!="land" else ["land"])
        t["elevation_m"]=[800,2200] if "mountain" in t["face"] and t["medium"]=="land" else [1,30] if t["medium"]=="land" and "shore" in t["face"] else ([10,500] if t["medium"]=="land" else None)
    t["band"]=next(x["id"] for x in latbands if x["box"][1]-eps<=center(t["box"])[1]<=x["box"][3]+eps)
    t["terrain_authority"]="conditional design, inherited source-tagged habitat clauses not physical survey"
    if t["medium"] in ("freshwater","marine"):
        h=({"depth_m":30,"oxygenated_depth_m":15,"productive_depth_m":10} if R16 and t["habitat"]=="R16:main_lake_extension" else H[t["habitat"]])
        # R11 hippocampus explicit littoral/deep capacity stored separately.
        if t["owner"]=="R11:hippocampus":
            d=5 if t["purpose"]=="littoral" else 30
            o=d;prod=5 if d==5 else 0
        else:d=h.get("depth_m");o=h.get("oxygenated_depth_m");prod=h.get("productive_depth_m")
        t["depth_m"]=d;t["oxygenated_depth_m"]=o;t["productive_depth_m"]=prod
        for k,v in (("volume_m3",d),("oxygenated_volume_m3",o),("productive_volume_m3",prod)):
            t[k]=t["area"]*v*1e6 if v is not None else None
edges=[];graph=C.defaultdict(list)
for ai,a in enumerate(tiles):
    for b in tiles[ai+1:]:
        e=touch(a["box"],b["box"])
        if e and e["length_km"]>1e-8:
            am,bm=a["medium"],b["medium"];medium="marine" if am in ("marine","marine_reserve") and bm in ("marine","marine_reserve") else "freshwater" if am==bm=="freshwater" else "land" if am==bm=="land" else "coast" if "land" in (am,bm) and any(m in ("marine","marine_reserve") for m in (am,bm)) else "shore_or_mouth"
            r={**e,"a":a["tile_id"],"b":b["tile_id"],"interface":medium};edges.append(r);graph[r["a"]].append((r["b"],r,False));graph[r["b"]].append((r["a"],r,True))
def conn(ids,medium):
    if not ids:return []
    allowed={x["tile_id"] for x in tiles if x["medium"] in medium};seen=set();stack=[ids[0]]
    while stack:
        t=stack.pop()
        if t in seen or t not in allowed:continue
        seen.add(t);stack.extend(x[0] for x in graph[t])
    return sorted(seen)
def direct(a,b):
    return next((e for v,e,rev in graph[a] if v==b),None)
def interface(a,b):
    return [e for t in sorted(set(a)) for v,e,_ in graph[t] if v in set(b)]
def tile_for_face(f):return max(fmap[f],key=lambda x:tmap[x]["area"]) if fmap[f] else None
def at(t):return center(tmap[t]["box"])
# Real candidate water geometry and volume. Check the R2 allocation area,
# preserve legacy stored volume fields as historical discrepancy rather than
# silently accepting an obsolete volume from the pre-R2 area.
water_geometry=[]
for h,hh in H.items():
    ts=[t for t in tiles if t.get("habitat")==h and t["medium"] in ("marine","freshwater")]
    if not ts:continue
    if not all(x.get("depth_m") is not None for x in ts):continue
    row=dict(habitat=h,tiles=[x["tile_id"] for x in ts],area=sum(x["area"] for x in ts),total_volume_m3=sum(x["volume_m3"] for x in ts),oxygenated_volume_m3=sum(x["oxygenated_volume_m3"] for x in ts if x["oxygenated_volume_m3"] is not None),productive_volume_m3=sum(x["productive_volume_m3"] for x in ts if x["productive_volume_m3"] is not None),historical_total_volume_m3=hh.get("total_volume_m3"),historical_usable_volume_m3=hh.get("usable_volume_m3"),historical_productive_volume_m3=hh.get("productive_volume_m3"))
    row["area_matches_habitat"]=hh.get("area_km2") is not None and abs(row["area"]-hh["area_km2"])<1e-4
    water_geometry.append(row)
ocean_ids=[t["tile_id"] for t in tiles if t["medium"] in ("marine","marine_reserve")]
ocean_comp=conn(ocean_ids,{"marine","marine_reserve"})
shelf=hmap["marine_shelf"];deep=hmap["marine_deep"];shelf_edges=interface(shelf,deep)
# Seal haul-out in an original H:reserved land parcel, never productive
# cropland or fish. 20 m²/peak head, bounded local reserved subrectangle.
peak_seals=max(sum(x["feeding_stages"]) for x in J["seal_cycle"])
seal_need=peak_seals*20/1e6
seal=None
for e in edges:
    a,b=tmap[e["a"]],tmap[e["b"]];land,wat=(a,b) if a["medium"]=="land" else (b,a)
    if land.get("owner")!="H:reserved" or land["area"]<seal_need or wat.get("habitat")!="marine_shelf" or wat["band"] not in ("tempN","tempS") or e["length_km"]<.25:continue
    # A rectangle along the real shared boundary with exact area; choose
    # small strip (not additional surface). No other allocation changed.
    box=land["box"];x,y,X,Y=box
    if e["axis"]=="meridian":
        h=min(e["hi"]-e["lo"],.004);m=(e["lo"]+e["hi"])/2;dy=h;dx=seal_need/(total*dy)
        fixed=e["fixed"] if land is a else e["other_fixed"]
        nx=[fixed-dx,m-dy/2,fixed,m+dy/2] if abs(fixed-X)<eps else [fixed,m-dy/2,fixed+dx,m+dy/2]
    else:
        w=min(e["hi"]-e["lo"],.004);m=(e["lo"]+e["hi"])/2;dy=seal_need/(total*w);fixed=e["fixed"]
        nx=[m-w/2,fixed-dy,m+w/2,fixed] if abs(fixed-Y)<eps else [m-w/2,fixed,m+w/2,fixed+dy]
    if nx[0]>=x-eps and nx[1]>=y-eps and nx[2]<=X+eps and nx[3]<=Y+eps:
        seal=dict(tile=land["tile_id"],claim=land["claim"],box=nx,area=seal_need,peak_heads=peak_seals,space_m2_per_head=20,water_tile=wat["tile_id"],status="conditional reserved haul-out subset, no productive area credit; slope, disturbance and pupping conditions held")
        break
# Sahuagin actual node in warm-temperate saltwater at 50 km offshore,
# choose latitude 30° if contained; do not impose the whole fish producer
# rectangle at source distance. Capital capacity and water flow held.
sah=next(t for t in tiles if t.get("habitat")=="R6:sahuagin:analytical_reserve")
sx,sy,SX,SY=sah["box"];yy=min(SY-eps,max(sy+eps,(math.sin(math.radians(30))+1)/2))
dx=50/(2*math.pi*rad*math.cos(lat(yy)));shore=sx
if R14:shore=next(d["shore_x"] for d in districts if d["box"][0]<=sx+eps and d["box"][1]<=yy<=d["box"][3])
sp=[shore+dx,yy];width_at_lat=(SX-sx)*2*math.pi*rad*math.cos(lat(yy))
sahuagin=dict(tile=sah["tile_id"],point=sp,latitude_deg=math.degrees(lat(yy)),offshore_km=50,inside=sx<sp[0]<SX,section_width_km=width_at_lat,source_depth_m=[30.48,457.2],candidate_base_depth_m=100,canyon_candidate_depth_m=200,canyon_area_km2=1,canyon_extra_volume_m3=1e8,canyon_status="conditional local depression, no extra producer area or population capacity; source p306-307; real relief/oxygen/structure held",source_warm_temperate_latitude_screen=20<=math.degrees(lat(yy))<=45)
# Test conservative conventional latitudinal analogue rather than present
# chosen broad bands as physics. Exact area outside ±23.44–66.56.
def overlap_lat(box,l0,l1):
    y=(math.sin(math.radians(l0))+1)/2;Y=(math.sin(math.radians(l1))+1)/2
    return total*(box[2]-box[0])*max(0,min(box[3],Y)-max(box[1],y))
temp_tiles=[t for t in tiles if t["band"].startswith("temp")]
temp_out=sum(t["area"]-overlap_lat(t["box"],-66.56,-23.44)-overlap_lat(t["box"],23.44,66.56) for t in temp_tiles)
# Historical anchor projections. Retain historical site even where R11
# primary habitat supersedes it; exact interface status is computed.
anchors=[];anchor_by={}
for a in G["historical_anchors"]:
    face=a["host_face"];host=tile_for_face(face);point=at(host) if host else None
    secondary=a.get("secondary_face");secondary_hit=None
    if secondary:
        es=interface(fmap[face],fmap[secondary]);secondary_hit=bool(es)
        if es:
            e=es[0];host=e["a"] if e["a"] in fmap[face] else e["b"];point=e["mid_a"] if host==e["a"] else e["mid_b"]
    if R17 and face=="other_forest" and not secondary:
        hit=next((e for t in fmap["R16:annex:R12:other_forest"] if (e:=direct(host,t))),None)
        if hit:point=hit["mid_a"] if hit["a"]==host else hit["mid_b"]
    if a["id"]=="sahuagin_capital":host=sahuagin["tile"];point=sp
    if a["id"]=="orc_city":
        host=farmmap["R11:orc_city"]["tile_id"];point=at(host)
        if R14:
            de=direct(host,farmmap["R6:orc_city"]["tile_id"])
            if de:point=de["mid_a"] if de["a"]==host else de["mid_b"]
    if a["id"]=="illithid_city":host=farmmap["R11:city"]["tile_id"];point=at(host)
    if R14 and a["id"] in ("mount_nevermind","svirfneblin_city","orc_mine"):
        owner="R6:mountain_settlements" if a["id"]!="orc_mine" else "R6:orc_city"
        z=farmmap[owner]["tile_id"];hits=[t for t in fmap[face] if direct(t,z)]
        if hits:
            other=farmmap["R11:mountain_settlements" if a["id"]!="orc_mine" else "R11:orc_city"]["tile_id"]
            host=max(hits,key=lambda t:(direct(t,other) is not None,direct(t,z)["length_km"]))
        e=direct(host,z)
        if e:
            point=e["mid_a"] if e["a"]==host else e["mid_b"]
            if a["id"]=="svirfneblin_city":point=[point[0],(point[1]+e["lo"])/2] if e["axis"]=="meridian" else [(point[0]+e["lo"])/2,point[1]]
    if R14 and a["id"]=="orc_fort":
        host=farmmap["R6:orc_city"]["tile_id"];point=at(host)
    r=dict(id=a["id"],historical_host=face,layer=a["layer"],historical_climate=a["climate"],tile=host,point=point,secondary_face=secondary,positive_shared_interface=secondary_hit,placement_status="candidate horizontal projection; capacity held" if a["layer"]!="surface" else "candidate surface point; occupancy held",source=a["source"])
    anchors.append(r);anchor_by[r["id"]]=r
# Site projections and exact identity references. Never assign an unbounded
# pool invented quantities. For fish-dependent historic terrestrial labels,
# explicitly place only the source-screened recipients at candidate waterside
# sites without changing their identities or historical habitat IDs.
fish_recipients=C.defaultdict(set)
for per in L["periods"]:
    ds={d["id"]:d for d in per["demands"]}
    for a in per["allocations"]:
        d=ds[a["demand_id"]];acc=A[a["account_id"]]
        if a["amount"]>1e-7 and d["resource_id"]=="RES:fish_edible" and acc["habitat_id"]!=d["habitat_id"]:
            fish_recipients[d["population_id"]].add(acc["habitat_id"])
def getanchor(p):
    v=p["id"].lower()
    if R14 and "orc_distinct_sites/fort" in v:return "orc_fort"
    names=[("tinker_gnome_nested/named","mount_nevermind"),("orc_distinct_sites/city","orc_city"),("orc_distinct_sites/mine","orc_mine"),("owner/illithid","illithid_city"),("owner/human/city_captives","illithid_city"),("svirfneblin","svirfneblin_city")]
    explicit=next((a for k,a in names if k in v),None)
    if explicit:return explicit
    for z in (p.get("original_site"),p.get("site")):
        if z:
            name=z.split(":")[-1]
            if name in anchor_by:return name
    return None
T={x["id"]:x for x in territories};W={x["id"]:x for x in prides}
fixed_sites={x["owner"]:x for x in planar_city_sites}
recovered_forage_ids=set()
if R14:
    for p0 in L["periods"]:
        ds0={d["id"]:d for d in p0["demands"]}
        for tr in p0["allocations"]:
            d=ds0[tr["demand_id"]];a=A[tr["account_id"]]
            if d["resource_id"]=="RES:forage_dry" and d["habitat_id"]!=a["habitat_id"]:recovered_forage_ids.add(d["population_id"])
placements=[]
for p in P.values():
    pid=p["id"];h=p["habitat_id"];anc=getanchor(p);tile=None;point=None;layer="surface";status="unplaced source or capacity hold";mode=None
    if pid in T:
        r=T[pid];point=r["centres"][0];tile=next(t["tile_id"] for t in tiles if t.get("id")==pid);status="herd territory and refuge projection";mode="territory"
    elif pid in W:
        r=W[pid];point=center(r["box"]);tile=next(t["tile_id"] for t in tiles if t.get("claim")==r["claim"]);status="pride-use area; movement access held";mode="territory"
    elif h=="uncredited:plane:Limbo":
        owner="R11:fortress" if "fortress" in pid else "R11:capital"
        if p.get("role","").startswith("conditional_additional"):
            point=center(farmmap[owner]["segments"][0]["box"] if R14 and farmmap[owner].get("segments") else farmmap[owner]["box"]);mode="producer_grid"
        else:point=fixed_sites[owner]["point"];mode="planar_city"
        layer="Limbo";status="conditional planar local metric site; native ground/renewal held"
    elif h.startswith("uncredited:plane:") or h=="uncredited:wildspace":
        layer=h.split(":",1)[1];status="separate native plane, capacity and connections unknown"
    elif h=="S0392_conflict":
        tile=sahuagin["tile"];point=sp;layer="water";status="source-corrected warm-temperate saltwater point; social/physical capacity held";mode="sahuagin"
    elif h=="cold_freshwater_unallocated":
        tile=tile_for_face("R6:cold:analytical_reserve");point=at(tile);layer="water";status="conditional cold freshwater lake"
    elif pid in fish_recipients:
        water=sorted(fish_recipients[pid]);ts=[z for h0 in water for z in hmap[h0]]
        # For the terrestrial bookkeeping labels, choose an actual
        # freshwater shoreline, not a hypothetical fish truck/import.
        es=[(e,t,v,rev) for t in ts for v,e,rev in graph[t] if tmap[v]["medium"]=="land"]
        if es:
            e,t,v,rev=max(es,key=lambda x:x[0]["length_km"]);tile=t;point=e["mid_b"] if rev else e["mid_a"]
        else:tile=ts[0];point=at(tile)
        layer="water_or_shore";status="candidate local natural forager; seasonal accessible quota/site compatibility held";mode="water_access"
    elif R14 and h in ("uncredited:wetland","uncredited:cold_land") and pid in recovered_forage_ids:
        owner,face=("R11:wetland_settlements","temperate_wetland_north") if h=="uncredited:wetland" else ("R11:cold_settlements","subarctic_wood")
        fr=farmmap[owner]["tile_id"]
        ts=[t for t in fmap[face] if direct(fr,t)]
        if ts:
            tile=ts[0];e=direct(fr,tile);others=sorted(x for x in recovered_forage_ids if P[x]["habitat_id"]==h)
            v=e["lo"]+(e["hi"]-e["lo"])*(others.index(pid)+.5)/len(others)
            fixed=e["fixed"] if e["a"]==tile else e["other_fixed"]
            point=[fixed,v] if e["axis"]=="meridian" else [v,fixed]
            status="conditional distinct boundary delivery point on reserved habitat; full territory and access held";mode="local_forage_recipient"
    elif anc and anchor_by[anc]["tile"] is not None:
        ar=anchor_by[anc];tile=ar["tile"];point=ar["point"];layer=ar["layer"];status=ar["placement_status"];mode="source_anchor"
    else:
        ts=sorted(set(hmap[h]))
        if not ts:
            fallback={"uncredited:mountain":"mountain_north","uncredited:cold_land":"subarctic_wood","uncredited:desert":"subtropical_desert","uncredited:legacy_core":"legacy_other","uncredited:wetland":"temperate_wetland_north","surface:face:mold_wood":"mold_wood","surface:face:tropical_island":"tropical_island","surface:face:subtropical_volcanic":"subtropical_volcanic"}.get(h)
            if fallback:ts=list(fmap[fallback])
        if ts:
            # Use a producer's own farm lot if its account explicitly owns it.
            own=next((f for f in farms if not f["plane"] and (pid.startswith("SUPPORT:") and any(x["population_id"]==pid and x["scope"]==f["id"] for x in A.values()))),None)
            tile=own["tile_id"] if own else max(ts,key=lambda x:tmap[x]["area"])
            point=at(tile);layer="water" if tmap[tile]["medium"] in ("marine","freshwater") else "surface";mode="producer_grid" if tmap[tile].get("kind")=="mosaic" else "provisional_habitat"
            if R17 and tmap[tile].get("face")=="other_forest":
                hit=next((e for t in fmap["R16:annex:R12:other_forest"] if (e:=direct(tile,t))),None)
                if hit:point=hit["mid_a"] if hit["a"]==tile else hit["mid_b"]
            status="habitat-level candidate point; no group-level room/territory proof"
    placements.append(dict(id=pid,habitat_id=h,census_interval=p.get("census_interval"),quantity=p["quantity"],role=p["role"],tile=tile,point=point,layer=layer,mode=mode,anchor=anc,status=status,water_source_habitats=sorted(fish_recipients[pid])))
place={p["id"]:p for p in placements}
# Explicit local cave comparators: retain prior shaft area and seasonal
# flows; air pressure, actual rock and detailed dwelling conditions held.
cave=[]
for key,a,people in [("city","illithid_city",4000),("cavemen","underground",5005)]:
    rec=next(x for x in Q["air"] if x["id"]==key)
    if key=="city":tile=farmmap["R11:city"]["tile_id"]
    else:tile=farmmap["R6:mountain_settlements"]["tile_id"]
    b=tmap[tile]["box"];ct=center(b);floor=people*4;side=math.sqrt(floor)/1000
    # footprint on meridian/longitude chart, dimensions selected at centre;
    # exact area from normalized chart rather than equatorial estimate
    ddy= (math.sin(lat(ct[1])+side/(2*rad))-math.sin(lat(ct[1])-side/(2*rad)))/2
    ddx=floor/1e6/(total*ddy);foot=[ct[0]-ddx/2,ct[1]-ddy/2,ct[0]+ddx/2,ct[1]+ddy/2]
    assert ba(foot)>0
    cave.append(dict(id=key,host_tile=tile,point=ct,footprint=foot,people=people,floor_m2=floor,height_m=3,volume_m3=floor*3,roof_depth_m=50,ramp_length_km=1,ramp_grade=.05,inlet_m2=rec["inlet_m2"],outlet_m2=rec["outlet_m2"],airflow_m3_s=rec["flow_m3_s"],inlet_velocity_m_s=rec["flow_m3_s"]/rec["inlet_m2"],stack_head_m=10,physical_pressure_unverified=True,groundwater_flooding_unverified=True,actual_scope="human/caveman ventilation comparator only; other species, separate city/elder brain/source capacities not implied"))
# Site-specific bounded freight checks. All inherited physical resource
# transactions conserved unchanged; sidecar tests only eligibility/capacity.
import heapq
def landpath(start,end):
    if start==end:return ([start],0,[])
    if start is None or end is None:return None
    if tmap[start]["medium"]!="land" or tmap[end]["medium"]!="land":return None
    dist={start:0};parents={};queue=[(0,start)]
    while queue:
        d,u=heapq.heappop(queue)
        if d!=dist[u]:continue
        if u==end:break
        for v,e,rev in graph[u]:
            if e["interface"]!="land":continue
            aa,bb=(e["mid_b"],e["mid_a"]) if rev else (e["mid_a"],e["mid_b"])
            w=path(at(u),aa)+path(bb,at(v));dd=d+w
            if dd<dist.get(v,math.inf):dist[v]=dd;parents[v]=(u,aa,bb);heapq.heappush(queue,(dd,v))
    if end not in dist:return None
    seq=[end];points=[]
    while seq[-1]!=start:
        u,aa,bb=parents[seq[-1]];seq.append(u);points.append([aa,bb])
    return seq[::-1],dist[end],points[::-1]
def cell_iter(f):
    if R14 and f.get("segments"):
        for s in f["segments"]:yield from cell_iter(s)
        return
    x,y,X,Y=f["box"]
    for r in f["rows"]:
        ny=(r["y0"]+r["y1"])/2;nx=r["nx"]
        for j in range(nx):yield [x+(X-x)*(j+.5)/nx,ny],r["cell_area"]
def mean_hub(f,target):
    weighted=0.;mx=0.;total_area=f["area"]
    for pt,a in cell_iter(f):
        d=path(pt,target,f["plane"]);weighted+=d*a/total_area;mx=max(mx,d)
    return weighted,mx
def cart_days(kg,d):
    # 180kg handcart, 2.5 km/h, 1h combined load/unload, 8h work day.
    # Continuous trips as lower bound (no return credit beyond explicit RT).
    return kg/180*(1+2*d/2.5)/8
# Fixed source obligations remain single destination: cannot dilute a 2M
# city into independent farm cells. For ordinary food conversions from
# animal energy, compute exact mass using the actual quarter's conversions.
fixed_ids={}
for p in P.values():
    a=getanchor(p);pid=p["id"]
    if a in ("orc_city","mount_nevermind","illithid_city","svirfneblin_city","orc_mine") or R14 and a=="orc_fort" or p["habitat_id"]=="uncredited:plane:Limbo" and ("capital" in pid or "fortress" in pid) and p.get("census_interval"):
        fixed_ids[pid]=a or ("fortress" if "fortress" in pid else "capital")
# Place known city recipients at explicit single sites, overriding a
# general source-anchor map only for their logistics calculation. All
# other uncertain settlement footprints remain separately held.
fixed_hubs={}
for pid,kind in fixed_ids.items():
    if kind=="capital" or kind=="fortress":
        f=fixed_sites["R11:"+kind];fixed_hubs[pid]=dict(plane=True,point=f["point"],tile=None)
    else:
        a=anchor_by[kind]
        fixed_hubs[pid]=dict(plane=False,point=a["point"],tile=a["tile"],underground=kind in ("illithid_city","orc_mine","svirfneblin_city"))
workacc=C.defaultdict(list)
for a in A.values():
    if a["resource_id"]=="RES:ag_worker_day":workacc[a["scope"]].append(a)
# Exact scope freight reservations from the existing ledger, with physical
# food flows (crop wet/dry, managed meat, and energy-derived physical inputs).
# Don't charge conversion/raw storage flows twice or use litres as dry kg.
farm_screens=[];fixed_rows=[];route_cache={}
for f in farms:
    owner=f["id"];qs=[];city_k=C.defaultdict(lambda:[0.]*8)
    local_capacity_kg_day=min(360,180*8/(1+2*f["max_collection_km"]/2.5))
    for qi,p in enumerate(L["periods"]):
        ds={d["id"]:d for d in p["demands"]};ss={s["id"]:s for s in p["stocks"]}
        work=sum(d["satisfied"] for d in p["demands"] if d["scope"]==owner and d["resource_id"]=="RES:ag_worker_day" and d["id"].endswith(":task:freight"))
        # explicit actual unused work; not a new worker or cross-scope credit
        slack=sum(x["amount"] for a in workacc[owner] for x in ss[a["id"]]["losses"] if x["reason"]=="unused seasonal worker-days")
        mass=0.;fixedmass=0.;extra=0.;blocked=[]
        energy=C.defaultdict(float);energy_m=C.defaultdict(float)
        for c in p["conversions"]:
            a=A[c["from"]];b=A[c["to"]]
            if a["scope"]==owner and b["resource_id"]=="RES:V120l_human_animal_energy":energy_m[b["id"]]+=c["input"];energy[b["id"]]+=c["output"]
        for alloc in p["allocations"]:
            a=A[alloc["account_id"]];d=ds[alloc["demand_id"]]
            if a["scope"]!=owner:continue
            r=d["resource_id"]
            if r.startswith("RES:V120l_crop:") or r=="RES:managed_animal_edible":kg=alloc["amount"]
            elif r=="RES:V120l_human_animal_energy" and energy[a["id"]]>0:kg=alloc["amount"]*energy_m[a["id"]]/energy[a["id"]]
            elif r=="RES:forage_dry" and d["population_id"] in P and P[d["population_id"]].get("census_interval") and d["scope"]==owner:kg=alloc["amount"]
            else:continue
            mass+=kg
            if d["population_id"] in fixed_hubs:
                pid=d["population_id"];target=fixed_hubs[pid];fixedmass+=kg;city_k[pid][qi]+=kg
                cache=(owner,pid)
                if cache not in route_cache:
                    if target["plane"]!=f["plane"]:route_cache[cache]=None
                    elif f["plane"]:route_cache[cache]=(*mean_hub(f,target["point"]),[owner,pid],0)
                    elif target["tile"]==f["tile_id"]:route_cache[cache]=(*mean_hub(f,target["point"]),[target["tile"]],1 if target.get("underground") else 0)
                    elif R14 and direct(f["tile_id"],target["tile"]):
                        e=direct(f["tile_id"],target["tile"]);pt=target["point"];v=max(e["lo"],min(e["hi"],pt[1] if e["axis"]=="meridian" else pt[0]))
                        fixed=e["fixed"] if e["a"]==f["tile_id"] else e["other_fixed"]
                        fixed2=e["other_fixed"] if e["a"]==f["tile_id"] else e["fixed"]
                        a0=[fixed,v] if e["axis"]=="meridian" else [v,fixed]
                        a1=[fixed2,v] if e["axis"]=="meridian" else [v,fixed2]
                        d0=path(a1,pt)+(1 if target.get("underground") else 0)
                        avg,mx=mean_hub(f,a0);route_cache[cache]=(avg+d0,mx+d0,[f["tile_id"],target["tile"]],d0)
                    else:
                        pp=landpath(f["tile_id"],target["tile"])
                        if pp is None:route_cache[cache]=None
                        else:
                            # first travel to grid hub, then actual tile adjacency path.
                            avg,mx=mean_hub(f,center(f["box"]))
                            d0=pp[1]+path(at(target["tile"]),target["point"])+(1 if target.get("underground") else 0)
                            route_cache[cache]=(avg+d0,mx+d0,pp[0],d0)
                route=route_cache[cache]
                if route is None:blocked.append(pid)
                else:
                    avg,mx,seq,over=route
                    # Additional labour compared to baseline local 360 kg/day.
                    extra+=max(0,cart_days(kg/.95,avg+(over if target.get("underground") and seq==[target["tile"]] else 0))-kg/.95/360)
        # Existing labour freight booking covers 5% handling loss where
        # source model charged it. Fuel/water/animal service are separate.
        # Retain already booked freight as lower bound for comparison.
        local_days=mass/.95/local_capacity_kg_day
        maintenance=f["track_length_upper_km"]*10/4
        carts=math.ceil(max(work,local_days+extra)/p["days"])
        cartmaint=carts*2/4
        need=max(work,local_days)+extra+maintenance+cartmaint
        qs.append(dict(period=p["id"],food_payload_kg=mass,fixed_payload_kg=fixedmass,booked_freight_days=work,unused_worker_days=slack,local_cart_days=local_days,fixed_extra_days=extra,road_maintenance_days=maintenance,cart_maintenance_days=cartmaint,carts=carts,total_service_days=need,additional_days=max(0,need-work),labour_gap=max(0,need-work-slack),blocked_fixed_recipients=sorted(set(blocked))))
    cap=max(q["carts"] for q in qs)
    fr=dict(owner=owner,planar=f["plane"],local_capacity_kg_day=local_capacity_kg_day,track_width_pass=f["min_track_width_m"]>=1.5,collection_distance_pass=f["max_collection_km"]<=3.75,quarters=qs,peak_handcarts=cap,opening_cart_wood_kg=cap*30,opening_cart_metal_kg=cap*3,annual_cart_wood_replacement_kg=cap*30/10,annual_cart_metal_replacement_kg=cap*3/10,opening_road_build_days=f["track_length_upper_km"]*100,annual_road_maintenance_days=f["track_length_upper_km"]*10,opening_capital_unfunded=True,seasonal_track_grade_and_drainage_unverified=True)
    farm_screens.append(fr)
    for pid,v in city_k.items():
        r=route_cache.get((owner,pid))
        fixed_rows.append(dict(owner=owner,population_id=pid,quarter_payload_kg=v,route_path=r[2] if r else None,mean_distance_km=r[0] if r else None,max_distance_km=r[1] if r else None,real_interdistrict_corridor_unverified=bool(r and len(r[2])>1),status="finite route comparison only; no credited extra capacity" if r else "no compatible route"))
# Cross-habitat resource flows: preserve every transaction, aggregate only
# for the geographic audit. No new resource is produced or consumed here.
cross={};AC={a["id"]:a for a in L["access"]}
for qi,per in enumerate(L["periods"]):
    ds={d["id"]:d for d in per["demands"]}
    for tr in per["allocations"]+per["transfers"]:
        src=A[tr.get("account_id",tr.get("from"))]
        dst=ds[tr["demand_id"]] if "demand_id" in tr else A[tr["to"]]
        h1,h2=src["habitat_id"],dst["habitat_id"]
        if h1==h2 or tr["amount"]<=0:continue
        k=(h1,h2,src["resource_id"])
        r=cross.setdefault(k,dict(source=h1,target=h2,resource=src["resource_id"],amounts=[0.]*8,access_ids=set(),recipients=set()))
        r["amounts"][qi]+=tr["amount"];r["access_ids"].add(tr["access_id"])
        if dst.get("population_id"):r["recipients"].add(dst["population_id"])
crossrows=[]
for k,r in sorted(cross.items()):
    h1,h2,res=k;r["access_ids"]=sorted(r["access_ids"]);r["recipients"]=sorted(r["recipients"])
    r["source_tiles"]=sorted(set(hmap[h1]));r["target_tiles"]=sorted(set(hmap[h2]))
    if h2 in ("S0392_conflict","cold_freshwater_unallocated"):
        r["target_tiles"]=r["source_tiles"];r["status"]="same conditional aquatic habitat; local feeding and occupancy held"
    elif h1=="marine_shelf" and h2=="marine_deep":
        r["shared_interface_km"]=sum(e["length_km"] for e in shelf_edges)
        r["status"]="positive physical shelf/deep interface; seasonal quota retained, migration/oxygen held"
    elif res=="RES:fish_edible":
        r["target_tiles"]=sorted({place[p]["tile"] for p in r["recipients"] if place[p]["tile"]})
        r["status"]="shore access projection; producer-basin shares and actual local catch allocations held"
    elif res=="RES:forage_dry":
        r["status"]="finite cart access assessed below; transfer not spatially certified"
    elif h1=="R9:city_gravity_spring":
        r["target_tiles"]=[farmmap["R11:city"]["tile_id"]]
        e=direct(r["source_tiles"][0],r["target_tiles"][0]) if r["source_tiles"] else None
        r["shared_interface_km"]=e["length_km"] if e else 0
        r["status"]="spring and city geographic adjacency assessed; gradient, conduit materials and recharge held"
    else:r["status"]="local atmospheric or specialized connection; physical infrastructure/capacity held"
    crossrows.append(r)
# Actual R12 forage pickup: uniform harvest cell shares; trips to a boundary depot.
# No claim of onward haul or consumed labour beyond existing GE-R1 ledger.
plan=read("v120t_resource_closure_plan.json.gz")
forage_routes=[]
screens={s["owner"]:s for s in farm_screens}
for src,dst in [("R11:wetland_settlements","R12:wetland"),("R11:cold_settlements","R12:cold_land")]:
    f,g=farmmap[src],farmmap[dst];e=direct(f["tile_id"],g["tile_id"]);route=landpath(f["tile_id"],g["tile_id"])
    for qi,p in enumerate(L["periods"]):
        trs=[x for x in plan["transfers"] if x["scope"]==src and x["period"]==p["id"]]
        raw=sum(x["raw_kg"] for x in trs);delivered=sum(x["delivered_kg"] for x in trs);booked=sum(x["work_days"] for x in trs)
        # All eligible actual harvested raw mass (already allocated) is the
        # conservative uniform distribution: no credit to other expiry.
        lb=0.;dist=0.
        if e:
            rev=e["a"]!=f["tile_id"];mid=e["mid_b"] if rev else e["mid_a"]
            dist=sum(path(pt,mid)*a/f["area"] for pt,a in cell_iter(f))
            lb=cart_days(raw,dist)+raw/900
        elif route:
            dist0,_=mean_hub(f,center(f["box"]));dist=dist0+route[1];lb=cart_days(raw,dist)+raw/900
        else:lb=None
        slack=max(0,screens[src]["quarters"][qi]["unused_worker_days"]-screens[src]["quarters"][qi]["additional_days"])
        forage_routes.append(dict(source=src,target=dst,period=p["id"],raw_kg=raw,delivered_kg=delivered,booked_days=booked,mean_source_cell_to_border_or_hub_km=dist if lb is not None else None,conditional_cart_and_cut_days=lb,additional_days=max(0,lb-booked) if lb is not None else None,remaining_unused_days=slack,labour_gap=max(0,lb-booked-slack) if lb is not None else None,shared_boundary_km=e["length_km"] if e else 0,route=route[0] if route else None,physical_status="uniform stock distribution comparison; actual harvest locations, road connection and recipient leg held"))
# Geometry only: water allocations stay in source units and are not cart loads.
water_use=[]
for f in farms:
    qs=[]
    for p in L["periods"]:
        n=sum(a["amount"] for a in p["allocations"] if A[a["account_id"]]["scope"]==f["id"] and A[a["account_id"]]["resource_id"]=="RES:potable_water")
        qs.append(dict(period=p["id"],allocated_litre=n,litre_per_day=n/p["days"],mean_litre_per_cell_day=n/p["days"]/f["cells"]))
    water_use.append(dict(scope=f["id"],quarters=qs,status="local catchment accounting only; gradients, wells, storage and piping held"))
# Compare R2 compartment density/volume with the mapped areas. Distinct
# protein stocks share the same water column; no additive volume credit.
marine_check=[]
for h,required in zip(("marine_shelf","marine_deep"),J["selected"]["areas_km2"]):
    wg=next(w for w in water_geometry if w["habitat"]==h)
    ts=[tmap[t] for t in wg["tiles"]]
    checks=[]
    for kind,density in [("f",.0001),("s",.00002)]:
        peak=max(x["peak_bound_kg"] for x in J["selected"]["phases"][h+"/"+kind])
        need=peak/density
        checks.append(dict(stock=kind,peak_kg=peak,required_oxygenated_volume_m3=need,volume_screen=wg["oxygenated_volume_m3"]>=need))
    marine_check.append(dict(habitat=h,required_area_km2=required,mapped_area_km2=wg["area"],total_volume_m3=wg["total_volume_m3"],oxygenated_volume_m3=wg["oxygenated_volume_m3"],productive_volume_m3=wg["productive_volume_m3"],density_screens=checks,productive_50m_screen=wg["productive_volume_m3"]>=required*50e6-1,actual_nursery_and_feeding_access_verified=False))
# Freshwater split: quantify how much of the prior aggregate accessible
# harvest would belong to the isolated mountain lake under uniform rates.
# This is a local allocation obligation, not a newly granted transfer.
fresh_ts=hmap["freshwater_temperate"]
fresh_components=[];seen=set()
for t in fresh_ts:
    if t in seen:continue
    component=set(conn([t],{"freshwater"}));selected=sorted(component.intersection(fresh_ts));seen.update(selected)
    freshwater_area=sum(tmap[i]["area"] for i in selected)
    fresh_components.append(dict(tiles=selected,area_km2=freshwater_area))
fresh_total=sum(r["area_km2"] for r in fresh_components)
fresh_split=[]
for f0 in M["fishReuse"]:
    phase=f0["phase"];fresh_split.append(dict(period=f0["period"],aggregate_accessible_live_kg=phase["accessible_live_kg"],aggregate_harvest_live_kg=phase["harvest_live_kg"],basins=[dict(tiles=b["tiles"],conditional_accessible_live_kg=phase["accessible_live_kg"]*b["area_km2"]/fresh_total,conditional_harvest_live_kg=phase["harvest_live_kg"]*b["area_km2"]/fresh_total) for b in fresh_components]))
# Keep every source chamber and its unknowns in the existing V119s ledger;
# add its actual candidate horizontal point, not a fabricated cavity.
legacy_chambers=[]
for c in read("v119s_subsurface_ledger.json")["chambers"]:
    a=anchor_by.get(c["anchor_id"])
    legacy_chambers.append(dict(id=c["id"],anchor_id=c["anchor_id"],tile=a["tile"] if a else None,point=a["point"] if a else None,floor_area_ft2=c["floor_area_ft2"],usable_cavity_volume_ft3=c["usable_cavity_volume_ft3"],physical_capacity_verified=False))
# Cross-source placement index; preserve the complete parent residual index
# by checksum, not a fresh assessment of its ecological assumptions.
parent_files=["v120t_resource_closure.json","v120t_resource_closure_plan.json.gz","v120t_resource_closure_ledger.json.gz","v120t_resource_closure_residual.json.gz","v120j_marine_candidate.json","v120k_terrestrial_candidate.json","v119r_geographic_constraints.json","v119s_capacity_ledgers.json","v119s_subsurface_ledger.json","v120q_missing_supplies.json","v120s_constructive_candidate.json"]
parent_files=[x for x in parent_files if (R/x).exists()]
geometry=dict(version="V120u",parent="V120t",active="V120h",source_hashes={x:sha(R/x) for x in parent_files},surface_km2=total,radius_km=rad,base_surface_km2=base,additional_road_km2=rd,planar_area_km2=sum(i["area"] for i in planes.values()),planar_road_km2=sum(i["road_area"] for i in planes.values()),latitude_bands=latbands,tiles=tiles,edges=edges,farms=farms,herds=territories,prides=prides,water_geometry=water_geometry,lakes=lakes,ocean_districts=districts,ocean_component=ocean_comp,seal_haulout=seal,sahuagin=sahuagin,anchors=anchors,placements=placements,planar_city_sites=planar_city_sites,shaft_claims=shaft,cave=cave,housing_assumptions=housing_assumptions,farm_freight=farm_screens,fixed_freight=fixed_rows,cross_habitat_routes=crossrows,forage_routes=forage_routes,water_use=water_use,marine_checks=marine_check,freshwater_components=fresh_components,freshwater_basin_screens=fresh_split,historical_chambers=legacy_chambers,temperate_area_outside_earth_analogue_km2=temp_out)
summary=dict(version="V120u",parent="V120t",geometry="research/reconciliation/v120u_spatial_geometry.json.gz",surface_km2=total,radius_km=rad,base_surface_km2=base,additional_road_km2=rd,planar_area_km2=geometry["planar_area_km2"],planar_road_km2=geometry["planar_road_km2"],surface_components=dict(C.Counter({m:sum(t["area"] for t in tiles if t["medium"]==m) for m in surface_med})),tile_count=len(tiles),edge_count=len(edges),original_claim_count=len(claims),anchor_count=len(anchors),anchor_points=sum(a["point"] is not None for a in anchors),anchor_secondary_failures=[a["id"] for a in anchors if a["positive_shared_interface"] is False],population_records=len(placements),population_points=sum(a["point"] is not None for a in placements),herds=len(territories),refuges=sum(len(x["centres"]) for x in territories),herd_movement_pass=sum(x["movement_screen"] for x in territories),longest_herd_leg_km=max(x["max_leg_km"] for x in territories),prides=len(prides),farm_mosaics=len(farms),farm_cells=sum(x["cells"] for x in farms),track_width_failures=[s["owner"] for s in farm_screens if not s["track_width_pass"]],collection_distance_failures=[s["owner"] for s in farm_screens if not s["collection_distance_pass"]],cart_labour_gap_scopes=[s["owner"] for s in farm_screens if any(q["labour_gap"]>1e-6 for q in s["quarters"])],annualized_cart_labour_gap_by_scope={s["owner"]:sum(q["labour_gap"] for q in s["quarters"])/2 for s in farm_screens},blocked_fixed_recipients=sorted({p for s in farm_screens for q in s["quarters"] for p in q["blocked_fixed_recipients"]}),cross_habitat_routes=len(crossrows),connected_ocean_tiles=len(ocean_comp),ocean_tiles=len(ocean_ids),shelf_deep_interface_km=sum(e["length_km"] for e in shelf_edges),sahuagin=sahuagin,seal_haulout=seal,temperate_area_outside_earth_analogue_km2=temp_out,ordinary_annual_deficits_t={n: M["residual_by_resource_identity"].get("RES:"+r+"|mandatory",{}).get("finite_unmet",0)/1000 for n,r in [("forage","forage_dry"),("animal","animal_edible"),("crops","crop_dry"),("fish","fish_edible"),("managed_meat","managed_animal_edible")]},source_residual_index=M["residual_index"],physical_accommodation="UNVERIFIED: conditional geometry only, infrastructure/route labour/source capacities and global resource deficits remain",global_resource_feasibility="FAIL unchanged",minimum_proven=False)
# Write an honest schematic of the actual chart, not an invented map.
def svg():
    import html
    w,h=1200,640;scale=1200;ys=540
    def rect(b,fill,stroke="#263746",sw=.35):
        x,y,X,Y=b;return f'<rect x="{x*scale:.4f}" y="{(1-Y)*ys+48:.4f}" width="{(X-x)*scale:.4f}" height="{(Y-y)*ys:.4f}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'
    colors={"marine":"#6ba4ca","marine_reserve":"#375f86","freshwater":"#41bfc0","land":"#b9bea0"}
    z=['<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="640" viewBox="0 0 1200 640">','<rect width="1200" height="640" fill="#f8faf8"/>','<text x="18" y="28" font-family="sans-serif" font-size="20">V120u — conditional equal-area spatial arrangement (not a feasible world certificate)</text>']
    for t in tiles:
        color="#6d9c59" if t.get("kind")=="herd" else "#d5ac59" if t.get("kind")=="mosaic" else "#d1bc87" if t.get("face")=="wemic_range" else colors[t["medium"]]
        z.append(rect(t["box"],"#ccdbe6" if R14 and t.get("conditional_latitude_slack") else color))
    for a in latbands:
        x,y,X,Y=a["box"];z.append(f'<text x="4" y="{(1-(y+Y)/2)*ys+50:.2f}" font-family="sans-serif" font-size="9" fill="#142735">{html.escape(a["id"])}</text>')
    for name in ["orc_city","illithid_city","mount_nevermind","sahuagin_capital"]:
        a=anchor_by[name]
        if a["point"]:
            x,y=a["point"];z.append(f'<circle cx="{x*scale:.2f}" cy="{(1-y)*ys+48:.2f}" r="3" fill="#952e36"/><text x="{x*scale+4:.2f}" y="{(1-y)*ys+44:.2f}" font-family="sans-serif" font-size="10">{html.escape(name)}</text>')
    z.append('<text x="18" y="609" font-family="sans-serif" font-size="12">Green: herd territories • Gold: agricultural cells • Tan: wemic territories • Teal: freshwater • Blue: saltwater • Dark blue: marine reserve</text>')
    z.append('<text x="18" y="628" font-family="sans-serif" font-size="11">Longitude wraps; vertical coordinate is sin(latitude). Limbo and subterranean volumes excluded. Climate, route capital and occupancy remain conditional.</text></svg>')
    return "\n".join(z)+"\n"
if __name__=="__main__":
    payload=gzip.compress(json.dumps(geometry,sort_keys=True,separators=(",",":"),allow_nan=False).encode(),mtime=0)
    summary["geometry_sha256"]=hashlib.sha256(payload).hexdigest()
    data=json.dumps(summary,indent=2,sort_keys=True,allow_nan=False)+"\n"
    if "--write" in sys.argv:
        (R/"v120u_spatial_geometry.json.gz").write_bytes(payload);(R/"v120u_spatial_candidate.json").write_text(data);(R/"v120u_spatial_candidate.svg").write_text(svg())
    else:
        assert (R/"v120u_spatial_geometry.json.gz").read_bytes()==payload
        assert (R/"v120u_spatial_candidate.json").read_text()==data
        assert (R/"v120u_spatial_candidate.svg").read_text()==svg()
    print(json.dumps({k:v for k,v in summary.items() if k not in ("seal_haulout","sahuagin","annualized_cart_labour_gap_by_scope")},indent=2))
