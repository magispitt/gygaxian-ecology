"""R14 geometric bounds (no physical climate or productive area credit)."""
import math
def climate_envelope(required,old):
    # Latitude comparators, not universal climate zones. Use deliberately
    # disjoint transition bands, not repeated credit for shared latitudes.
    edges=[-90,-66.56,-60,-30,-23.44,23.44,30,60,66.56,90]
    names=["polarS","coldS","tempS","warmS","tropic","warmN","tempN","coldN","polarN"]
    rows={}
    for n,a,b in zip(names,edges,edges[1:]):
        f=(math.sin(math.radians(b))-math.sin(math.radians(a)))/2
        rows[n]=dict(latitude_deg=[a,b],fraction=f,required_km2=required[n],reference_capacity_km2=old*f,necessary_surface_km2=required[n]/f)
    temp=required["tempS"]+required["tempN"]
    broad=math.sin(math.radians(66.56))-math.sin(math.radians(23.44))
    # pad by numerical epsilon only, no arbitrary rounding expansion
    total=max(v["necessary_surface_km2"] for v in rows.values())+1e-6
    for row in rows.values():
        row["capacity_km2"]=row["fraction"]*total
        row["slack_km2"]=max(0,row["capacity_km2"]-row["required_km2"])
    return dict(reference_surface_km2=old,broad_temperate_required_km2=temp,broad_temperate_fraction=broad,broad_reference_capacity_km2=old*broad,broad_minimum_surface_km2=temp/broad,bands=rows,conditional_surface_km2=total,uncredited_ocean_km2=total-old,climate_certified=False)
