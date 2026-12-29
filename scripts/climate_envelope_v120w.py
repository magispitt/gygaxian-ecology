"""R15 finite zonal energy/moisture screen; not a circulation or yield model."""
import math
import numpy as np
from scipy.linalg import solve_banded

# Equal-area finite-volume cells, annual orbit and 12 implicit monthly steps.
# Budyko/Sellers linear OLR, reference A=210,B=2,D=.55 (Rose teaching EBM).
# A,D and obliquity/eccentricity alternatives are design parameters, not canon.
PARAMS=[
 dict(id="earth_reference",tilt=23.44,ecc=.0167,A=210,D=.55),
 dict(id="low_tilt",tilt=5,ecc=.06,A=205,D=1.1),
 dict(id="synchronous_moderate_transport",tilt=0,ecc=.06,A=205,D=1.5),
 dict(id="synchronous_strong_transport",tilt=0,ecc=.06,A=202,D=2.2),
 dict(id="synchronous_strong_season",tilt=0,ecc=.1,A=202,D=2.2),
 dict(id="synchronous_cooler",tilt=0,ecc=.06,A=210,D=2.2),
 dict(id="synchronous_mild_season",tilt=0,ecc=.02,A=202,D=2.2),
 dict(id="synchronous_warm_mild",tilt=0,ecc=.035,A=200,D=2.2),
]
N=180; DAYS=365; DT=DAYS*86400/12; B=2.; S=1361.
X=-1+(np.arange(N)+.5)*2/N
EDGES=np.linspace(-1.,1.,N+1)
def forcing(p):
    # Eccentricity is exact Keplerian in time; perihelion = mid northern summer
    # for all branches, summer thermal lag emerges from storage. 24 samples/month.
    a=np.radians(p["tilt"]);e=p["ecc"];F=[]
    for m in range(12):
        z=[]
        for j in range(24):
            mean=2*np.pi*((m+(j+.5)/24)/12-.5)
            E=mean
            for _ in range(10):E-= (E-e*np.sin(E)-mean)/(1-e*np.cos(E))
            true=2*np.arctan2(np.sqrt(1+e)*np.sin(E/2),np.sqrt(1-e)*np.cos(E/2))
            dec=np.arcsin(np.sin(a)*np.cos(true))
            lat=np.arcsin(X);h=np.arccos(np.clip(-np.tan(lat)*np.tan(dec),-1,1))
            z.append(S/(1-e*np.cos(E))**2/np.pi*(h*X*np.sin(dec)+np.cos(lat)*np.cos(dec)*np.sin(h)))
        F.append(np.mean(z,axis=0))
    return np.array(F)
def model(p,ocean_frac):
    I=forcing(p)
    # Effective land/air reservoir 2e7 J/m²/K, 10m water 4.18e7;
    # no implicit infinite ocean reservoir. Fixed .30 albedo; polar
    # ice feedback not established, deliberately an optimistic screen.
    C=2e7*(1-ocean_frac)+4.18e7*ocean_frac
    k=p["D"]*(1-EDGES**2)/(2/N)**2
    M=np.zeros((3,N));M[0,1:]=-k[1:-1];M[2,:-1]=-k[1:-1];M[1]=C/DT+B+k[:-1]+k[1:]
    T=np.full(N,14.); annual=None
    for yr in range(300):
        opening=T.copy();rows=[]
        for q in range(12):
            T=solve_banded((1,1),M,C/DT*T+.7*I[q]-p["A"]);rows.append(T.copy())
        if np.max(np.abs(T-opening))<1e-9:annual=np.array(rows);break
    assert annual is not None
    heat=np.diff(annual,axis=1)*k[1:-1]*(2/N) # W/m² normalized integrated flux
    global_balance=.7*I.mean()-p["A"]-B*annual.mean()
    assert abs(global_balance)<1e-7
    return dict(parameters=p,monthly_temperature=annual,monthly_shortwave=I,years=yr+1,global_radiative_residual_W_m2=float(global_balance),peak_meridional_integrated_flux_W_m2=float(np.max(np.abs(heat))),annual_mean_temperature_C=float(annual.mean()),annual_absorbed_W_m2=float(.7*I.mean()))
def overlap(t):
    lo,hi=2*t["box"][1]-1,2*t["box"][3]-1
    return np.maximum(0,np.minimum(hi,EDGES[1:])-np.maximum(lo,EDGES[:-1]))/(hi-lo)
def climate(t):
    b=t["band"]
    return "tropical" if b=="tropic" else "temperate" if b.startswith("temp") else "warm" if b.startswith("warm") else "cold" if b.startswith("cold") else "polar"
def bounds(temp,kind,ag=False,water=False):
    lo=temp.min(axis=0);hi=temp.max(axis=0)
    # Transparent approximate thermal classes only. Dry climates have separate
    # moisture requirements. For marine, test ice limit and warm/cold envelope,
    # not air Köppen classification. No proxy for sea surface circulation.
    if water:
        if kind=="polar":ok=(hi<=10)&(lo>=-1.8)
        elif kind=="cold":ok=(hi<=15)&(lo>=-1.8)
        elif kind=="tropical":ok=(lo>=18)&(hi<=32)
        elif kind=="warm":ok=(lo>=10)&(hi<=32)&(hi>=18)
        else:ok=(lo>=-1.8)&(hi>=10)&(hi<=28)
    elif kind=="polar":ok=hi<10
    elif kind=="cold":ok=(lo<=0)&(hi>=10)&(hi<=20)
    elif kind=="tropical":ok=(lo>=18)&(hi<=35)
    elif kind=="warm":ok=(lo>=8)&(hi>=18)&(hi<=35)
    else:ok=(lo>=-3)&(lo<18)&(hi>=10)&(hi<=30)
    # Agricultural 4 months at >=10 C and no month above 32.
    # Crop calendar alignment matters separately; no automatic crop yield.
    if ag:ok=ok&(np.sum(temp>=10,axis=0)>=4)&(hi<=32)
    return ok
def reservoir_temperature(temp,kind,medium):
    # 30m mixed-water reservoir (1.254e8 J/m²/K), effective exchange
    # 12 W/m²/K; monthly implicit integration to a periodic solution.
    # Cold freshwater uses the oxygenated deeper water, not an ice-free surface.
    C=4.18e6*30; k=12.; z=temp.mean(axis=0)
    for _ in range(25):
        rows=[]
        for row in temp:
            z=(C/DT*z+k*row)/(C/DT+k);rows.append(z.copy())
    floor=0. if medium=="freshwater" else -1.8
    return np.maximum(np.array(rows),floor)

def screen(tiles,farms,p):
    frac=np.zeros(N)
    for t in tiles:
        if t["medium"]!="land":frac+=overlap(t)*t["area"]
    # Exact area of each zonal bin (one Nth planet).
    frac/=sum(t["area"] for t in tiles)/N
    r=model(p,frac);T=r.pop("monthly_temperature");I=r.pop("monthly_shortwave");out=[]
    for t in tiles:
        w=overlap(t);ix=np.where(w>1e-12)[0];temp=T[:,ix];kind=climate(t)
        iswater=t["medium"]!="land";ag=t.get("kind")=="mosaic"
        e=t.get("elevation_m")
        # Uniform representative elevation on each tile; existing bounds
        # retained; on a farm use 0–500m lowland analogue, not assigned relief.
        options=[0.] if iswater else sorted(set([float(e[0]),float(e[-1])]+[float(x) for x in range(math.ceil(e[0]/100)*100,math.floor(e[-1]/100)*100+1,100)])) if e else list(range(0,501,100))
        # Lower elevations for crop lanes; source mountain conditions are held.
        if ag and not e:options=[0,100,200,300,400,500]
        # best uniform-height tile witness, no per-month terrain tuning.
        best=None
        for h in options:
            z=temp-.0065*h
            if p.get("r17_reservoir") and iswater and kind in ("cold","polar") and t["medium"]!="marine_reserve":
                z=reservoir_temperature(z,kind,t["medium"])
            ok=bounds(z,kind,ag,iswater)
            if p.get("r17_reservoir") and ag:
                cal=np.roll(z,-6,axis=0) if t["band"].endswith("S") else z
                ok=ok & (np.sum(cal[3:9]>=10,axis=0)>=4)
            fine=float(np.dot(w[ix],ok))*t["area"]
            cand=(fine,-h,z,ok)
            if best is None or cand[:2]>best[:2]:best=cand
        fine,neg_h,z,ok=best
        crop_ok=(np.sum(z>=10,axis=0)>=4)&(z.max(axis=0)<=32)
        # Same global ledger warm quarters: April–September must have
        # >=4 months >=10 C; no shifting southern production without replay.
        growing_calendar=(np.sum(z[3:9]>=10,axis=0)>=4)&(z[3:9].max(axis=0)<=32)
        out.append(dict(tile=t["tile_id"],kind=kind,medium=t["medium"],area_km2=t["area"],thermal_fit_km2=fine,thermal_gap_km2=max(0,t["area"]-fine),elevation_m=-neg_h,minimum_month_C=float(z.min()),maximum_month_C=float(z.max()),area_weighted_month_C=[float(np.dot(w[ix],u)) for u in z],at_least_4_months_10C_fit_km2=float(np.dot(w[ix],crop_ok))*t["area"] if ag else None,calendar_fit_km2=float(np.dot(w[ix],growing_calendar))*t["area"] if ag else None))
    r["monthly_zonal_temperature_C"]=T.tolist();r["monthly_zonal_insolation_W_m2"]=I.tolist();r["ocean_fraction_by_zone"]=frac.tolist()
    r["tiles"]=out;r["mismatch_km2"]=sum(x["thermal_gap_km2"] for x in out)
    return r
