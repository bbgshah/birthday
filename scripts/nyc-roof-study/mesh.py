"""Offline roof surface study; never changes the runtime or assigns survey accuracy."""
import argparse
import hashlib
import json
import math
from pathlib import Path

import numpy as np
from laspy.copc import Bounds, CopcReader
from pyproj import Transformer
from shapely import contains_xy
from shapely.geometry import Point, Polygon, box, shape
from shapely.ops import transform
import sample

FOOTPRINT_SHA = "f2adfa43b568f1728f6dd4e63a8ba2dd8c7c6941ab37e07a822852a976bfa4c7"
FOOTPRINT_URL = "https://data.cityofnewyork.us/resource/5zhs-2jue.geojson"
THETA = math.atan2(24, 112)
MARGIN = 2.75
GRID = 2.0
STUDY = box(3653.01, 2116.01, 3902.99, 2365.99)
MAX_OUTPUT = 250_000


def site(x,z):
    c,s = math.cos(THETA), math.sin(THETA)
    return 3778+(x-18)*c+(z-5)*s, 2241-(x-18)*s+(z-5)*c


INSERTION = Polygon([site(0,-14),site(36,-14),site(36,28),site(0,28)]).union(
    Polygon([site(15.8,28),site(20.2,28),site(20.2,33),site(15.8,33)]))
EXCLUSION = INSERTION.buffer(MARGIN)
PROJECT = Transformer.from_crs(4326,32618,always_xy=True)


def project_geometry(g):
    def ll(lon,lat):
        e,n = PROJECT.transform(lon,lat,errcheck=True)
        return np.asarray(e)-sample.ORIGIN_X,sample.ORIGIN_N-np.asarray(n)
    return transform(ll,shape(g))


def read_footprints(path):
    path=Path(path)
    if path.stat().st_size>2_000_000:
        raise ValueError("footprint snapshot exceeds budget")
    raw=path.read_bytes()
    if len(raw)>2_000_000 or hashlib.sha256(raw).hexdigest()!=FOOTPRINT_SHA:
        raise ValueError("source snapshot differs; repin/review explicitly")
    data=json.loads(raw)
    if data.get("type")!="FeatureCollection" or not 0<len(data["features"])<500:
        raise ValueError("not the bounded complete footprint snapshot")
    return data["features"]


def read_points():
    # Combined study budget: 20 MB; reserve up to 2 MB for the footprint data.
    sample.MAX_BYTES=18_000_000
    lo,hi=sample.bounds();stream=sample.RangeReader()
    with CopcReader.open(stream) as reader:
        crs=reader.header.parse_crs()
        if crs is None or [x.to_epsg() for x in crs.sub_crs_list]!=[6347,5703]:
            raise ValueError("unexpected lidar CRS")
        p=reader.query(bounds=Bounds(lo,hi),resolution=sample.RESOLUTION)
        x,z=sample.to_scene(np.asarray(p.x),np.asarray(p.y))
        return {"x":x,"z":z,"h":np.asarray(p.z),"cls":np.asarray(p.classification),
                "withheld":np.asarray(p.withheld),"returns":np.asarray(p.number_of_returns),
                "return_num":np.asarray(p.return_number)},stream.bytes,stream.calls


def candidate(feature):
    p=feature["properties"]
    try:
        if int(p["feature_code"])!=2100 or p["geom_source"]!="Photogrammetric":
            return None
        year=int(p["construction_year"])
        if not 1700<=year<=2016 or p["last_status_type"] in (
                "Demolition","Marked For Demolition","Marked for Construction"):
            return None
        ground=float(p["ground_elevation"])*.3048
        height=float(p["height_roof"])*.3048
        if not (-8<=ground<=100 and 5<=height<=100):
            return None
        g=project_geometry(feature["geometry"])
        if g.geom_type=="MultiPolygon" and len(g.geoms)==1:
            g=g.geoms[0]
    except (KeyError,TypeError,ValueError):
        return None
    # Do not repair broken shapes or build over the fictional lot or entrance.
    if (g.geom_type!="Polygon" or not g.is_valid or g.area<65 or
            not STUDY.covers(g.buffer(8)) or g.intersects(EXCLUSION) or
            g.distance(INSERTION)>100):
        return None
    inner=g.buffer(-MARGIN)
    if inner.is_empty or inner.geom_type!="Polygon" or inner.area<24:
        return None
    return g,inner,ground,height


def cell_support(points,inner,ground,height):
    x,z,h=points["x"],points["z"],points["h"]
    finite=np.isfinite(x)&np.isfinite(z)&np.isfinite(h)&~points["withheld"].astype(bool)
    # A single return alone is not proof of a roof. Require coherent local
    # heights and robust plane support in addition to footprint and height checks.
    mask=(finite&(points["cls"]==1)&(points["returns"]==1)&(points["return_num"]==1)&
          (h>=max(ground+4,ground+height-6))&(h<=ground+height+1.5)&
          contains_xy(inner,x,z))
    samples={}
    for xx,zz,hh in zip(x[mask],z[mask],h[mask]):
        key=(math.floor(xx/GRID),math.floor(zz/GRID))
        samples.setdefault(key,[]).append(float(hh))
    cells={}
    for key,heights in sorted(samples.items()):
        xx,zz=centre(key)
        if len(heights)<6 or not inner.contains(Point(xx,zz)):
            continue
        q10,median,q90=np.quantile(heights,[.1,.5,.9])
        if q90-q10<=.85:
            cells[key]=(round(float(median),3),len(heights),round(float(q90-q10),3))
    return cells,int(mask.sum())


def centre(key):
    return (key[0]+.5)*GRID,(key[1]+.5)*GRID


def robust_plane(cells,expected):
    keys=sorted(cells)
    if len(keys)<12:
        return {},None
    pos=np.array([centre(k) for k in keys]);heights=np.array([cells[k][0] for k in keys])
    middle=pos.mean(axis=0);design=np.column_stack((pos-middle,np.ones(len(pos))))
    active=np.abs(heights-np.median(heights))<=.7
    for _ in range(4):
        if active.sum()<12 or np.linalg.matrix_rank(design[active])<3:
            return {},None
        coef=np.linalg.lstsq(design[active],heights[active],rcond=None)[0]
        residual=np.abs(design@coef-heights)
        active=residual<=.4
    if active.sum()<12 or active.mean()<.65 or np.linalg.norm(coef[:2])>.35:
        return {},None
    if abs(np.median(heights[active])-expected)>4:
        return {},None
    rms=float(np.sqrt(np.mean(residual[active]**2)))
    if rms>.25:
        return {},None
    return {k:cells[k] for k,keep in zip(keys,active) if keep},{
        "slope":round(float(np.linalg.norm(coef[:2])),4),
        "rms_residual_m":round(rms,4),"support_fraction":round(float(active.mean()),4)}


def quad_supported(cells,inner,i,j,stride):
    keys=[(i,j),(i+stride,j),(i+stride,j+stride),(i,j+stride)]
    neighbors=[(i+di,j+dj) for di in range(stride+1) for dj in range(stride+1)]
    return (all(k in cells for k in neighbors) and
            inner.covers(Polygon([centre(k) for k in keys])) and
            max(cells[k][0] for k in neighbors)-min(cells[k][0] for k in neighbors)<=stride)


def grid_mesh(cells,inner,stride=1):
    """Only wholly supported grid quads; coarse quads require all fine nodes."""
    faces=[]
    for i,j in sorted(cells):
        if i%stride or j%stride:
            continue
        keys=[(i,j),(i+stride,j),(i+stride,j+stride),(i,j+stride)]
        if not quad_supported(cells,inner,i,j,stride):
            continue
        if stride>1 and not all(quad_supported(cells,inner,i+di,j+dj,1)
                                for di in range(stride) for dj in range(stride)):
            continue
        # Positive Y winding in game (x, elevation, z).
        faces.extend([(keys[0],keys[2],keys[1]),(keys[0],keys[3],keys[2])])
    keys=sorted({k for face in faces for k in face})
    indexes={k:n for n,k in enumerate(keys)}
    vertices=[[round(centre(k)[0],3),cells[k][0],round(centre(k)[1],3)] for k in keys]
    return {"vertices":vertices,"triangles":[[indexes[k] for k in f] for f in faces],
            "vertex_support":[[cells[k][1],cells[k][2]] for k in keys],
            "area_m2":round(len(faces)*GRID*GRID*stride*stride/2,3)}


def ground_check(points,g,ground):
    ring=g.buffer(8).difference(g.buffer(1))
    finite=np.isfinite(points["h"])
    mask=(finite&(points["cls"]==2)&~points["withheld"].astype(bool)&
          contains_xy(ring,points["x"],points["z"]))
    h=points["h"][mask]
    if len(h)<20:
        return None
    median=float(np.median(h))
    if abs(median-ground)>2:
        return None
    return {"points":int(len(h)),"median_navd88_m":round(median,3),
            "difference_from_footprint_base_m":round(median-ground,3)}


def build_feature(f,points):
    c=candidate(f)
    if c is None:
        return None
    g,inner,ground,height=c
    check=ground_check(points,g,ground)
    if check is None:
        return None
    cells,count=cell_support(points,inner,ground,height)
    support,plane=robust_plane(cells,ground+height)
    if plane is None:
        return None
    fine,coarse=grid_mesh(support,inner),grid_mesh(support,inner,2)
    if (len(fine["triangles"])<12 or len(coarse["triangles"])<2 or
            fine["area_m2"]/inner.area<.30):
        return None
    p=f["properties"]
    return {"doitt_id":int(p["doitt_id"]),"bin":int(p["bin"]),
            "construction_year":int(p["construction_year"]),"geom_source":p["geom_source"],
            "last_edited_date":p.get("last_edited_date"),"last_status_type":p.get("last_status_type"),
            "footprint_geojson":f["geometry"],
            "footprint_record_sha256":hashlib.sha256(json.dumps(f,sort_keys=True,separators=(",",":")).encode()).hexdigest(),
            "footprint_area_m2":round(g.area,3),
            "inset_area_m2":round(inner.area,3),"distance_from_mansion_m":round(g.distance(INSERTION),3),
            "footprint_base_m":round(ground,3),"footprint_roof_height_m":round(height,3),
            "ground_check":check,"eligible_returns":count,"local_coherent_cells":len(cells),
            "plane_supported_cells":len(support),"support_plane":plane,
            "fine_coverage_of_inset":round(fine["area_m2"]/inner.area,4),
            "lod2m":fine,"lod4m":coarse}


def generate(features,points):
    ids=[f["properties"].get("doitt_id") for f in features]
    if None in ids or len(set(ids))!=len(ids):
        raise ValueError("ambiguous official footprint identity")
    accepted=[]
    for feature in features:
        result=build_feature(feature,points)
        if result is not None:
            accepted.append(result)
    accepted.sort(key=lambda x:(x["distance_from_mansion_m"],x["doitt_id"]))
    selected=[]
    for result in accepted:
        g=project_geometry(result["footprint_geojson"])
        if any(g.intersection(project_geometry(other["footprint_geojson"])).area>.001 for other in selected):
            continue
        selected.append(result)
        if len(selected)==3:
            break
    if not selected:
        raise ValueError("no footprint with sufficient verified mesh support")
    return selected


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--footprints",required=True,type=Path)
    parser.add_argument("--output",required=True,type=Path)
    args=parser.parse_args()
    features=read_footprints(args.footprints)
    points,nbytes,calls=read_points()
    buildings=generate(features,points)
    preview={"schema":1,"description":"2017 LiDAR-supported partial roof surfaces; not surveyed polygons or current roofs",
             "source":{"copc":sample.URL,"etag":sample.ETAG,"vertical":"EPSG:5703 NAVD88 metres",
                       "horizontal":"EPSG:6347 to scene EPSG:32618; shifted UTM x/east,z/south",
                       "source_bounds_epsg6347":[x.tolist() for x in sample.bounds()],
                       "footprint":FOOTPRINT_URL,"footprint_sha256":FOOTPRINT_SHA,
                       "footprint_rows_updated_at":1797822010,"footprint_records":len(features),
                       "range_bytes":nbytes,"range_requests":calls,"source_points":len(points["x"])},
             "inset_margin_m":MARGIN,"buildings":buildings}
    raw=(json.dumps(preview,separators=(",",":"),sort_keys=True,allow_nan=False)+"\n").encode()
    if len(raw)>MAX_OUTPUT:
        raise ValueError("preview exceeds scope budget")
    args.output.write_bytes(raw)
    print(len(raw),hashlib.sha256(raw).hexdigest(),[(b["doitt_id"],len(b["lod2m"]["triangles"]),len(b["lod4m"]["triangles"])) for b in buildings])


if __name__=="__main__":
    main()
