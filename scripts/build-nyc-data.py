#!/usr/bin/env python3
"""Compile verified NYC Open Data snapshots into original Manhattan scene packs.
No network access: pass the selected public records directory. Requires numpy,
scipy, shapely 2.x and pyproj. Coordinate system UTM18N (EPSG:32618), metres.
"""
from pathlib import Path
from collections import defaultdict, Counter
import argparse,gzip,hashlib,json,math,sys
import numpy as np
from scipy.spatial import cKDTree
from shapely import transform, make_valid, union_all
from shapely.geometry import shape, box, Polygon, MultiPolygon, GeometryCollection, Point, LineString
from shapely.strtree import STRtree
from pyproj import Transformer

TILE=512; STEP=32; ORIGIN_X=580000.; ORIGIN_N=4512000.
TR=Transformer.from_crs(4326,32618,always_xy=True)
SITE_X=3778.; SITE_Z=2241.; SITE_Y=4.9
THETA=math.atan2(24,112)
C,S=math.cos(THETA),math.sin(THETA)
def site(x,z):return(SITE_X+(x-18)*C+(z-5)*S,SITE_Z-(x-18)*S+(z-5)*C)
LOT=Polygon([site(0,-14),site(36,-14),site(36,28),site(0,28)])
APPROACH=Polygon([site(15.8,28),site(20.2,28),site(20.2,33),site(15.8,33)])
INSERTION=LOT.union(APPROACH)

def ll(x,y):
    e,n=TR.transform(x,y)
    return np.asarray(e)-ORIGIN_X,ORIGIN_N-np.asarray(n)
def project(g):return transform(shape(g),ll,interleaved=False)
def valid(g):
    return make_valid(g) if not g.is_valid else g
def polygons(g):
    if g.is_empty:return []
    if g.geom_type=="Polygon":return [g] if g.area>.15 else []
    if hasattr(g,"geoms"):return [p for sub in g.geoms for p in polygons(sub)]
    return []
def lines(g):
    if g.is_empty:return []
    if g.geom_type=="LineString":return [g] if g.length>.5 else []
    if hasattr(g,"geoms"):return [p for sub in g.geoms for p in lines(sub)]
    return []
def f(v,d=0):
    try: n=float(v);return n if math.isfinite(n) else d
    except (ValueError,TypeError):return d
def packed(v):return json.dumps(v,separators=(",",":"),ensure_ascii=False,allow_nan=False).encode()
def read_pages(path,prefix):
    files=sorted(path.glob(prefix+"*.json.gz"))
    if not files:raise ValueError("missing "+prefix)
    output=[]
    for p in files:output+=json.load(gzip.open(p,"rt"))
    return output
def xy_int(x,z,ax,az):return [round((x-ax)*10),round((z-az)*10)]
def ring(r,ax,az):
    result=[]
    for x,z in list(r.coords)[:-1]:
        p=xy_int(x,z,ax,az)
        if not result or result[-2:]!=p:result.extend(p)
    return result if len(result)>=6 else []
def encode_poly(p,ax,az):
    ext=ring(p.exterior,ax,az)
    if not ext:return None
    return [ext]+[v for r in p.interiors if (v:=ring(r,ax,az))]
def encode_shape(g,ax,az,tol=.18):
    return [v for p in polygons(valid(g).simplify(tol,preserve_topology=True)) if (v:=encode_poly(p,ax,az))]
def encode_line(line,ax,az,tol=.3):
    return [v for x,z in line.simplify(tol).coords for v in xy_int(x,z,ax,az)]

def main():
    ap=argparse.ArgumentParser();ap.add_argument("data",type=Path);ap.add_argument("out",type=Path)
    a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    braw=read_pages(a.data,"buildings-");sraw=read_pages(a.data,"streets-")
    for raw,n in [(braw,"building"),(sraw,"street")]:
        assert len({r["objectid"] for r in raw})==len(raw),n+" duplicate source IDs"
    print("actual source",len(braw),len(sraw),flush=True)
    land=union_all([valid(project(x["the_geom"])) for x in json.load(open(a.data/"land.json"))])
    land=land.simplify(.25,preserve_topology=True)
    parks=[valid(project(x["the_geom"])) for x in json.load(open(a.data/"parks.json")) if x.get("the_geom")]
    parks_index=STRtree(parks)
    # Real ground elevation at building bases, in U.S. survey feet. Terrain
    # between observation sites is an inverse-distance approximation, not a DEM.
    obs=[]; heights=[]; builds=defaultdict(list); tall=defaultdict(list)
    counts=Counter(); replaced=[]
    def key(x,z):return (math.floor(x/TILE),math.floor(z/TILE))
    for r in braw:
        if not r.get("the_geom"):continue
        g=valid(project(r["the_geom"])); h=f(r.get("height_roof"))*.3048
        gy=f(r.get("ground_elevation"),float("nan"))*.3048; year=round(f(r.get("construction_year")))
        c=g.representative_point()
        if math.isfinite(gy) and -8<=gy<=100:obs.append((c.x,c.y)); heights.append(gy)
        if g.intersects(INSERTION):
            overlap=g.intersection(INSERTION).area
            if overlap>.1:
                replaced.append({"bin":r["bin"],"clipped_m2":round(overlap,1)})
                g=g.difference(INSERTION)
        for p in polygons(g):
            p=p.simplify(.15,preserve_topology=True)
            if p.area<1:continue
            cx,cz=p.centroid.x,p.centroid.y;k=key(cx,cz)
            if h<.5:counts["unknown_roof_height_parts"]+=1; use_h=3.0;approx=1
            else:use_h=max(.5,min(530,h));approx=0
            base=gy if math.isfinite(gy) and -8<=gy<=100 else 0.
            if not math.isfinite(gy):counts["unknown_base_parts"]+=1
            poly=encode_poly(p,k[0]*TILE,k[1]*TILE)
            if not poly:continue
            builds[k].append([round(use_h*10),round(base*10),year,int(r["bin"]),approx,poly])
            if use_h>=55:
                x1,z1,x2,z2=p.bounds
                tall[k].append([round(cx*10),round(cz*10),round((x2-x1)*10),round((z2-z1)*10),round(use_h*10),round(base*10)])
    # Actual road centerlines and recorded pavement widths. Buffer only where
    # roadbed polygons aren't available. Sidewalk strip widths are illustrative.
    street_count=Counter(); street_data=[]; street_geoms=[]
    for r in sraw:
        g=project(r["the_geom"]);kind=round(f(r.get("rw_type")));name=r.get("full_street_name","").strip()
        if kind not in {1,2,3,5,6,7,8,9,10,13}:street_count["omitted_non_surface"]+=1;continue
        width=f(r.get("streetwidth"))*.3048
        if not 1<=width<=100:
            width=max(2., f(r.get("number_total_lanes"),2.)*3.1) if kind in (1,2,3,9,13) else 2.7
            street_count["estimated_width"]+=1
        low=round(f(r.get("from_level_code"),13));high=round(f(r.get("to_level_code"),13))
        for line in lines(g):
            street_geoms.append(line)
            street_data.append((line,name,kind,width,low,high))
    streets_index=STRtree(street_geoms)
    # Street trees are optional official points, no made-up survey coordinates.
    tree_records=[]
    for pf in sorted(a.data.glob("trees*.json.gz")):
        tree_records+=json.load(gzip.open(pf,"rt"))
    tree_tiles=defaultdict(list)
    for r in tree_records:
        try:
            x,z=ll(float(r["longitude"]),float(r["latitude"]));x=float(x);z=float(z)
            if not INSERTION.covers(Point(x,z)):tree_tiles[key(x,z)].append((x,z,round(f(r.get("tree_dbh"),10))))
        except (KeyError,ValueError,TypeError):continue
    print("trees",len(tree_records),"retained",sum(map(len,tree_tiles.values())),flush=True)
    # Tree data is separate from the ground elevation interpolation.
    kd=cKDTree(np.asarray(obs));ev=np.asarray(heights)
    def elev(points):
        p=np.asarray(points);dist,ix=kd.query(p,k=6)
        weights=1/np.maximum(dist,2)**1.7
        return np.sum(ev[ix]*weights,axis=1)/np.sum(weights,axis=1)
    # Accurate coastline clipped to each tile; cell edges are exact.
    terrain_land=land.difference(INSERTION)
    b=land.bounds
    candidates=set(builds)|set(tree_tiles)
    for tx in range(math.floor(b[0]/TILE)-1,math.floor(b[2]/TILE)+2):
        for tz in range(math.floor(b[1]/TILE)-1,math.floor(b[3]/TILE)+2):
            sq=box(tx*TILE,tz*TILE,(tx+1)*TILE,(tz+1)*TILE)
            if land.intersects(sq) or any(street_data[int(i)][2]==3 for i in streets_index.query(sq,predicate="intersects")):candidates.add((tx,tz))
    packages=defaultdict(bytearray); pack_part=defaultdict(int); tile_index={}; overview=[];streetnames=set()
    for k in sorted(candidates):
        tx,tz=k;ax=tx*TILE;az=tz*TILE;sq=box(ax,az,ax+TILE,az+TILE)
        clipped=terrain_land.intersection(sq)
        # Entire tile grid sample ensures exact shared terrain seams.
        points=[(ax+ix*STEP,az+iz*STEP) for iz in range(TILE//STEP+1) for ix in range(TILE//STEP+1)]
        grid=[round(float(y)*10) for y in elev(points)]
        mask=[];coast=[]
        if not clipped.is_empty:
            for iz in range(TILE//STEP):
                for ix in range(TILE//STEP):
                    cell=box(ax+ix*STEP,az+iz*STEP,ax+(ix+1)*STEP,az+(iz+1)*STEP)
                    if clipped.covers(cell):mask.append(iz*(TILE//STEP)+ix)
                    elif clipped.intersects(cell):coast.extend(encode_shape(clipped.intersection(cell),ax,az,.12))
        roads=[];walk=[];path=[];bridges=[];centers=[]
        for i in streets_index.query(sq.buffer(70),predicate="intersects"):
            line,name,kind,width,lo,hi=street_data[int(i)]
            l=line.intersection(sq)
            for seg in lines(l):
                flat=encode_line(seg,ax,az)
                if len(flat)>=4:
                    centers.append([name,kind,round(width*10),flat]);streetnames.add(name)
                    if kind==1 and name:overview.append([round(ax/5),round(az/5),[round(v/50) for v in flat]])
            if kind==3 or (kind in {2,9} and max(lo,hi)>13 and max(lo,hi)<17):
                # Grade class is ordinal; deck elevations are illustrative only.
                for seg in lines(l):
                    flat=encode_line(seg,ax,az)
                    if len(flat)>=4:bridges.append([name,round(width*10),lo,hi,flat])
                continue
            if kind in {5,6,7}:
                path.append(line.buffer(width*.5,join_style=2,cap_style=2).intersection(sq))
            else:
                roads.append(line.buffer(width*.5,join_style=2,cap_style=2).intersection(sq))
                if kind in {1,8,10}:
                    walk.append(line.buffer(width*.5+2.1,join_style=2,cap_style=2).intersection(sq))
        road_geom=union_all(roads).intersection(clipped) if roads else GeometryCollection()
        sidewalk_geom=union_all(walk).intersection(clipped).difference(road_geom) if walk else GeometryCollection()
        path_geom=union_all(path).intersection(clipped).difference(road_geom) if path else GeometryCollection()
        park_geom=union_all([parks[int(i)].intersection(sq) for i in parks_index.query(sq,predicate="intersects")]).intersection(clipped).difference(road_geom) if parks else GeometryCollection()
        record={"v":1,"id":f"{tx},{tz}","grid":grid,"land":mask,"coast":coast,
                "b":builds.get(k,[]),"roads":encode_shape(road_geom,ax,az,.15),
                "walk":encode_shape(sidewalk_geom,ax,az,.17),"path":encode_shape(path_geom,ax,az,.18),
                "parks":encode_shape(park_geom,ax,az,.3),"centers":centers,"bridges":bridges,
                "trees":[[*xy_int(x,z,ax,az),dbh] for x,z,dbh in tree_tiles.get(k,[])]}
        data=gzip.compress(packed(record),compresslevel=9,mtime=0)
        band=math.floor(tz/4);part=pack_part[band]
        pack=f"row-{band:+03d}-{part:02d}.bin"
        if len(packages[pack])+len(data)>450_000 and packages[pack]:
            part+=1;pack_part[band]=part;pack=f"row-{band:+03d}-{part:02d}.bin"
        assert len(data)<=450_000, "single city tile exceeds static pack size"
        buf=packages[pack];offset=len(buf);buf.extend(data)
        tile_index[record["id"]]=[pack,offset,len(data),len(record["b"]),len(record["trees"])]
        if len(tile_index)%40==0:print("compiled tiles",len(tile_index),flush=True)
    for old in a.out.glob("row-*.bin"):old.unlink()
    for name,data in packages.items():(a.out/name).write_bytes(data)
    # Lightweight world overview and real-height coarse far skyline.
    mapdata={"land":encode_shape(land,0,0,4),"roads":overview}
    (a.out/"map.json.gz").write_bytes(gzip.compress(packed(mapdata),mtime=0))
    manifest={"version":1,"tileSize":TILE,"gridStep":STEP,"unit":"decimetres","bounds":[round(v) for v in b],
              "site":{"x":SITE_X,"z":SITE_Z,"y":SITE_Y,"theta":THETA,"lot":[0,36,-14,28],"note":"Fictional custom glass residence inserted into real Charles Street block"},
              "tiles":tile_index,"skyline":{f"{k[0]},{k[1]}":v for k,v in tall.items()},
              "packSizes":{k:len(v) for k,v in packages.items()},
              "stats":{"building_source_count":len(braw),"street_source_count":len(sraw),"building_parts":sum(map(len,builds.values())),
                       "terrain_observations":len(obs),"source_tree_count":len(tree_records),"rendered_tree_count":sum(map(len,tree_tiles.values())),
                       "tile_count":len(tile_index),"packed_bytes":sum(map(len,packages.values())),**counts,**street_count}}
    (a.out/"manifest.json").write_bytes(packed(manifest))
    provenance={"retrieved":"2026-12-26","coordinate_reference":"EPSG:32618 shifted UTM18N, metres; quantized 0.1m","source_policy":"NYC public Open Data, informational as-is; https://cityofnewyork.github.io/opendatatsm/publicpolicies.html",
      "datasets":[{"name":"Building Footprints (BUILDING)","id":"5zhs-2jue","agency":"NYC OTI","filter":"bin between 1000000 and 1999999","records":len(braw)},
                  {"name":"Street Centerline (CSCL)","id":"inkn-q76z","agency":"NYC OTI/DCP","filter":"boroughcode=1","records":len(sraw)},
                  {"name":"Borough Boundaries (land)","id":"gthc-hcne","agency":"NYC DCP","filter":"Manhattan"},
                  {"name":"Parks Properties","id":"enfh-gkve","agency":"NYC Parks","filter":"borough=M","records":len(parks)}],
      "transforms":["cropped Manhattan borough, UTM metres, geometry simplification and quantization; measured roof/base heights in feet converted to metres","terrain interpolated between measured building-base elevation observations; not a surveyed continuous DEM","road surfaces approximated by buffer of official centerlines and recorded street widths (width estimated where missing); sidewalk geometry inferred","bridge centerline geometry authentic, deck altitude/structure illustrative from vertical grade classes; not surveyed bridge models","building wall/window/roof finishes original procedural materials; not street imagery","fictional private glass mansion replaces only overlapping footprint polygons inside custom 36 x 42m lot plus entrance path, Charles Street block"],
      "custom_property":{"center_lonlat":[-74.00782490647022,40.73450810818671],"lot_clipped_footprints":replaced},
      "source_sha256":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(a.data.glob("*.json*"))},
      "stats":manifest["stats"]}
    if tree_records:provenance["datasets"].append({"name":"2015 Street Tree Census","id":"uvpi-gqnh","agency":"NYC Parks","filter":"boroname=Manhattan AND status=Alive (2015 census)","records":len(tree_records)})
    (a.out/"credits.json").write_text(json.dumps(provenance,indent=2)+"\n")
    print(json.dumps(manifest["stats"],indent=2),flush=True)
if __name__=="__main__":main()
