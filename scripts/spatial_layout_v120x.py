"""R16 explicitly larger, ocean-rich latitude allocation. No uncredited ocean production."""
import math
# Ordinary seasonal latitude comparator. Wider ocean, narrower middle-latitude land
# than R14. Chosen round budget for credibility and geographical slack, not a minimum.
SURFACE=26_000_000.
EDGES=[-90,-65,-48,-25,-15,15,25,48,65,90]
# Independent reserve land inside local farm districts. No harvest until a
# separate producer/area/access certificate. Existing ag claims conserved.
def annex_area(scope,area):
    if scope=="R12:other_forest":return 14000. # meat-area lower bound and finite reserve
    if scope=="R12:wetland":return 4000. # ordinary animal-food and hay bound
    if scope=="R4:owner":return 500. # no additional owner humans
    if scope in ("R6:ag_unassigned","R11:city"):return 0. # existing compact tile swap
    return max(50.,area*.12)
def climate_envelope(required,old):
    names=["polarS","coldS","tempS","warmS","tropic","warmN","tempN","coldN","polarN"]
    rows={}
    for n,a,b in zip(names,EDGES,EDGES[1:]):
        f=(math.sin(math.radians(b))-math.sin(math.radians(a)))/2
        cap=f*SURFACE
        assert cap>=required[n]
        rows[n]=dict(latitude_deg=[a,b],fraction=f,required_km2=required[n],reference_capacity_km2=old*f,necessary_surface_km2=required[n]/f,capacity_km2=cap,slack_km2=cap-required[n])
    return dict(reference_surface_km2=old,bands=rows,conditional_surface_km2=SURFACE,uncredited_ocean_km2=SURFACE-old,climate_certified=False)
