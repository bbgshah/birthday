"""Reusable facade geometry: disjoint coplanar templates on exact map edges."""
import math
from inventory import area2,edges,lengths,intersects,inside,require
PROFILE={
"neutral":(3.2,.21,.23),"residential":(2.5,.26,.20),"walkup":(2.8,.23,.17),"elevator":(3.2,.20,.20),
"mixed":(3.3,.22,.21),"commercial":(3.8,.14,.18),"industrial":(4.2,.24,.27),"civic":(3.6,.21,.22),"utility":(4.2,.30,.30),"plain":(4,.5,.5)}
USES={"00":"neutral","01":"residential","02":"walkup","03":"elevator","04":"mixed","05":"commercial","06":"industrial","07":"utility","08":"civic","09":"plain","10":"plain","11":"plain"}
MAX_CELLS=256
def rect(mat,a,b,c,d):
    require(c>a and d>b,"nonpositive cell");return [mat,a,b,c,d]
def border(mat,a,b,c,d,x,y,z,w):
    return [rect(mat,a,b,c,y),rect(mat,a,w,c,d),rect(mat,a,y,x,w),rect(mat,z,y,c,w)]
def template(profile,lod):
    if profile=="plain" or lod==2:return [rect("wall",0,0,1,1)]
    _,u,v=PROFILE[profile]
    body=border("wall",0,0,1,1,u,v,1-u,1-v)
    if lod==1:return body+[rect("glazing",u,v,1-u,1-v)]
    a,b,c,d=u+.045,v+.045,1-u-.045,1-v-.045
    return body+border("trim",u,v,1-u,1-v,a,b,c,d)+[
       rect("glazing",a,b,.485,d),rect("trim",.485,b,.515,d),rect("glazing",.515,b,c,d)]
TEMPLATES={(p,l):template(p,l) for p in PROFILE for l in (0,1,2)}
def template_asset():
    out={}
    for p in PROFILE:
        out[p]={}
        for lod in range(3):
            vs=[];fs=[];ms=[]
            for mat,a,b,c,d in TEMPLATES[p,lod]:
                k=len(vs);vs.extend([[a,b],[c,b],[c,d],[a,d]]);fs.extend([[k,k+1,k+2],[k,k+2,k+3]]);ms.extend([mat,mat])
            out[p][str(lod)]={"verticesUv":vs,"triangles":fs,"materialSlots":ms}
    return {"schema":1,"templates":out,"meaning":"procedural planar detail partition; replace original wall face, not an overlay",
            "roof":{"fallback":"existing flat footprint cap, holes preserved by original renderer",
                    "appearance":"neutral edge/roughness variation in original cap only; no invented roof volume",
                    "measured":"prior exact historical sidecar reference; never overlap original complete cap"}}
def parcels(site,tid):
    tx,tz=map(int,tid.split(","));c,s=math.cos(site["theta"]),math.sin(site["theta"])
    def transform(x,z):
        return ((site["x"]+(x-18)*c+(z-5)*s-tx*512)*10,(site["z"]-(x-18)*s+(z-5)*c-tz*512)*10)
    a,d,b,e=site["lot"]
    return [[transform(x,z) for x,z in [(x0,z0),(x1,z0),(x1,z1),(x0,z1)]] for x0,x1,z0,z1 in [(a,d,b,e),(15.7,20.3,27.8,33.3)]]
def contact(rs,p):
    r=rs[0];xs=[v[0] for v in r];zs=[v[1] for v in r];px=[v[0] for v in p];pz=[v[1] for v in p]
    if max(xs)<min(px) or min(xs)>max(px) or max(zs)<min(pz) or min(zs)>max(pz):return False
    return any(intersects(a,b,c,d) for a,b in edges(r) for c,d in edges(p)) or inside(r[0],p) or inside(p[0],r)
def recipe(b,rs,source,parcel=False):
    h=b[0];profile=USES[source["use"]]
    if rs is None or h<=0 or parcel:
        return {"mode":"original_fallback","reason":"parcel_contact" if parcel else "invalid_shape_or_height",
                "profile":"plain","bands":0,"bays":[],"triangles":[0,0,0],"floorHint":None}
    ls=lengths(rs);n=len(ls)
    def plain(reason):
        return {"mode":"plain_cap_and_wall","reason":reason,"profile":"plain","bands":1,"bays":[0]*n,"triangles":[2*n]*3,"floorHint":None}
    if b[4] or h<22 or profile=="plain":return plain("estimated_height" if b[4] else "short_or_plain_category")
    bays=[min(16,max(1,round(w/PROFILE[profile][0]))) if w>=1.4 else 0 for w in ls]
    for _ in range(5):
        if sum(bays)<=128:break
        bays=[(n+1)//2 for n in bays]
    if not any(bays) or sum(bays)>128:return plain("short_edges_or_budget")
    hint=source["floors"];default=max(1,min(120,round(h/10/3.3)))
    bands=max(1,min(hint or default,40,MAX_CELLS//sum(bays)))
    simple=sum(n==0 for n in bays)
    counts=[2*simple+sum(bays)*bands*22,2*simple+sum((n+1)//2 for n in bays)*max(1,min(12,(bands+1)//2))*10,2*len(bays)]
    return {"mode":"procedural_partition","reason":None,"profile":profile,"bands":bands,"bays":bays,"triangles":counts,"floorHint":hint}
def verify_recipe(b,rs,r):
    if r["mode"]=="original_fallback":require(r["triangles"]==[0,0,0],"fallback geometry");return
    ls=lengths(rs)
    require(len(ls)==len(r["bays"]) and all(x>0 and math.isfinite(x) for x in ls),"edge shape")
    require(1<=r["bands"]<=40 and all(type(n) is int and 0<=n<=16 for n in r["bays"]) and sum(r["bays"])*r["bands"]<=MAX_CELLS,"cell budget")
    require(r["profile"] in PROFILE and r["triangles"][2]==2*len(ls) and 0<r["triangles"][2]<=r["triangles"][1]<=r["triangles"][0]<=2*(MAX_CELLS*11+len(ls)),"triangle budget")
    require(all(not n or w>=1.4 and w/n>=.7 for w,n in zip(ls,r["bays"])),"degenerate cell")
def facade_quads(b,rs,r,lod):
    if r["mode"]=="original_fallback":return
    h,base=b[0]/10,b[1]/10;idx=0
    for ri,ring in enumerate(rs):
        reverse=(area2(ring)>0)==(ri==0)
        for a,c in edges(ring):
            n,bands=r["bays"][idx],r["bands"];idx+=1
            p=r["profile"]
            if lod==2 or not n or p=="plain":n,bands,p,L=1,1,"plain",2
            elif lod==1:n,bands,L=(n+1)//2,max(1,min(12,(bands+1)//2)),1
            else:L=0
            def point(u,v):return ((a[0]+(c[0]-a[0])*u)/10,base+h*v,(a[1]+(c[1]-a[1])*u)/10)
            for j in range(bands):
                for k in range(n):
                    for mat,u,v,w,z in TEMPLATES[p,L]:
                        u,w=(k+u)/n,(k+w)/n;v,z=(j+v)/bands,(j+z)/bands
                        q=[point(u,v),point(w,v),point(w,z),point(u,z)]
                        yield mat,q[::-1] if reverse else q
