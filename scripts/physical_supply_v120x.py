"""R16 scoped incremental food and capital/crew solver, using R4/R6 LP.
Parameters are conditional design analogues; inherited stocks not harvested."""
import math
from compile_integrated_candidate_v120n import augmented
from compile_constructive_feasibility_v120s import housing,work,tech,empty
from compile_agriculture_candidate_v120l import solve,DAYS
STAGE=25
# Historic England 25-2012 and ADS experimental bounds: variable yields.
# Conservative illustrative finished iron process, NOT proven local ore/skill.
ORE=15.;CHARCOAL=25.;WOOD_PER_CHARCOAL=5.;WOOD_YIELD=50000.
def materials(openwood,openiron,renewwood,renewiron,housewood=0):
    # Opening fleet manufactured in final 10 years; renewal charged throughout
    # (conservative against loss of partially completed infrastructure).
    iron=renewiron+openiron/10
    ore=iron*ORE;charcoal=iron*CHARCOAL
    dry=renewwood+openwood/10+housewood/STAGE+charcoal*WOOD_PER_CHARCOAL
    harvest=dry/150;process=ore/50+charcoal/100+iron/2 # mining, kiln tending, bloom/forge labour
    return dict(annual_finished_iron_kg=iron,annual_ore_kg=ore,annual_charcoal_kg=charcoal,annual_dry_wood_kg=dry,woodland_km2=dry/WOOD_YIELD,annual_material_days=harvest+process,ore_reserve_100yr_kg=ore*100,ore_lot_km2=max(.01,ore*100/1e6),annual_waste_ore_plus_charcoal_kg=ore+charcoal-iron,material_rate_status="conditional; deposits, ore grade, kiln/forge skills and air quality not certified")
def candidate(scope,external,service,extra_cart_days,available_area,factor=1.):
    cfg=tech|dict(id="R16:"+scope,yields=[x*factor for x in tech["yields"]],forage_yield=tech["forage_yield"]*factor)
    fuel=3 if factor<1 else 2
    def trial(b):
        local=dict(demand=external,work=empty)
        c0,_,d,s=augmented(local,b,False)
        if not c0["workers"]:return None
        c=housing(c0,c0["adults"]+c0["children"],fuel);w0=work(c)
        # Self-fund local roads, opening shelter timber, carts/tools and replacement.
        # Iterate the finite cost bound; no credit from unbuilt facilities.
        own=0.;extra_area=0.
        for j in range(7):
            wk={k:list(v) for k,v in w0.items()}
            for q in range(4):
                wk["general"][q]-=service[q]+own
                wk["reap_window"][q]=min(wk["reap_window"][q],max(0,wk["general"][q]))
            if min(wk["general"])<0:return None
            z=solve(d,wk,cfg,{},1e3,force_work=1)
            if not z["success"]:return None
            land=z["land"]["total"]+c["wood_km2"]+c["housing_km2"]
            carts=math.ceil(max((x["freight_days"]+extra_cart_days[q])/DAYS[q] for q,x in enumerate(z["quarters"])))
            wood=carts*30+c["workers"]*5;iron=carts*3+c["workers"]*2
            mat=materials(wood,iron,wood/10,iron/10,c["opening_structure_kg"])
            road=(land+mat["woodland_km2"]+mat["ore_lot_km2"])*1.0025*2/3.5*1.1
            # Distinct opening structures, roads and cart/tool assembly.
            build=c["opening_construction_days"]+road*100
            shop=carts*15+c["workers"]*2
            newown=(road*10+build/STAGE+shop/10+shop/10+mat["annual_material_days"])/4
            area=(land+mat["woodland_km2"]+mat["ore_lot_km2"])*1.0025
            if newown<=own+1e-5:
                return dict(scope=scope,cohort=c,config=cfg,demand=d,support_demand=s,work=wk,result=z,service_days=service,own_conditional_days_q=own,own_required_days_q=newown,own_capital=mat|dict(road_km=road,opening_build_days=build,opening_shop_days=shop,peak_handcart_fleet=carts,opening_wood_kg=wood,opening_iron_kg=iron),exclusive_area_km2=area,area_cap_km2=available_area,own_area_components=dict(crops=z["land"]["crop"],pasture=z["land"]["pasture"],catchment=z["land"]["water"],housing=c["housing_km2"],household_woodland=c["wood_km2"],capital_woodland=mat["woodland_km2"],ore_lot=mat["ore_lot_km2"],tracks=area/1.0025*.0025),births=b,area_pass=area<=available_area+1e-7)
            own=max(own,newown*1.04)
        return None
    lo,hi=0,16
    while hi<=65536 and trial(hi) is None:lo,hi=hi,hi*2
    if hi>65536:return dict(scope=scope,status="bounded_LP_failed",service_days=service,external=external)
    while hi-lo>1:
        mid=(hi+lo)//2
        if trial(mid) is None:lo=mid
        else:hi=mid
    z=trial(math.ceil(hi*1.15));assert z
    return z|dict(status="conditional_stage_and_periodic_LP" if z["area_pass"] else "conditional_LP_area_failed")
