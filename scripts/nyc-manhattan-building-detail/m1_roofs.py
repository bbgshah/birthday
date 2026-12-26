"""M1: bounded, repeatable 2017 LiDAR extension, never new inferred roof faces."""
import argparse
from collections import Counter
import gzip
import hashlib
import json
import math
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
ROOF = ROOT / "scripts/nyc-roof-study"
sys.path.insert(0, str(ROOF))
import numpy as np
from laspy.copc import Bounds, CopcReader
from shapely.geometry import Polygon
import mesh
import sample
import export_runtime_patch as cap

PINS = {
    "public/nyc-data/manifest.json": "356b74e0b7354d2ed1a96736c9e6e8c1c09afce2",
    "public/nyc-data/row-+01-00.bin": "5b706545379039e5fb7e0a65c103a0d5a9c442e9",
    "scripts/nyc-roof-study/sample.py": "a23a5ef833c0361ac1c364aea15c3477e0313051",
    "scripts/nyc-roof-study/mesh.py": "32ba89c8902a0dade2ccc1d6a4c50afa7cf90e4b",
    "scripts/nyc-roof-study/mesh-preview.json": "3a64a0829feb488fcedda5fb2c79572ff88000c0",
    "scripts/nyc-roof-study/export_runtime_patch.py": "e9c6e41788241f2e15b572d657ac1ebe99dc147a",
    "scripts/nyc-roof-study/roof-runtime-patch-preview.json": "42efe6e94f88744ac2c95e2b54aad9657a2143c5",
    "scripts/nyc-typology-study/typology-preview.json": "056908fa84cbb26094abe82cc856a755d0592c04",
}
# The approved exact extraction trace, including the decoder's repeated read.
RANGES = [
    (0, 227, 'ee39030759ddfc53c646737f914acb2304b7a86a4778bb883e3c14d9f3970f8d'),
    (227, 1289, 'f05b3a7401761ffcb43bbbd3d8f0c066cecb445aa28f6ae58197bef3b6be17d5'),
    (62847501, 11456, '60d8820efa2824c44e0f41543a9ea20ca64d664b235c1153912444eca62ef19c'),
    (62847501, 11456, '60d8820efa2824c44e0f41543a9ea20ca64d664b235c1153912444eca62ef19c'),
    (39443885, 522555, '8f0bc40c8c3a08a8a68d07c1ebec964e77691ac473ebba8882b4ab76892aa00b'),
    (40468650, 557834, 'b6118b26d4de8b207f0966cf024c7e029a736d572cfa93ce5232d3a88b358db3'),
    (41507432, 541575, 'fa48b705af0aa9c33142c987036aa4697586b203f4f2ef1b7f03856794768f30'),
    (42516820, 526829, '28a0d6e5f18f2becbe2a9196aba033c885ea93bc0e2415304380a0875287d5a4'),
    (46224431, 3783315, 'd2b726655ee1f62c30d7425fdb3f0faa2c46e885085d0932068d2c909e7636b0'),
    (54975142, 3680636, '78e94acc429aed94610b854ce60ea0cdfc6ab4c236e1ae346b36d15e611b5820'),
    (60741019, 2104834, 'becdeb9f594f9aa4b70c52ccdc77ff74f184d811b1c8b5b82cf6ac0cd8d5b7c7'),
]
EXISTING = {1011753,1011855,1011862}
TILE_ORIGIN = (3584,2048)


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def compact(x):
    return (json.dumps(x,sort_keys=True,separators=(",",":"),allow_nan=False)+"\n").encode()


def git_blob(raw):
    return hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()


def load_pins(root):
    data={p:(root/p).read_bytes() for p in PINS}
    for p,raw in data.items():
        require(git_blob(raw)==PINS[p],"pin mismatch: "+p)
    manifest=json.loads(data["public/nyc-data/manifest.json"])
    pack=data["public/nyc-data/row-+01-00.bin"]
    name,offset,length,*_=manifest["tiles"]["7,4"]
    require((name,offset,length)==("row-+01-00.bin",16757,28997),"tile reference")
    require(sha(pack)==cap.PACK_SHA and sha(pack[offset:offset+length])==cap.SLICE_SHA,"pack/member hash")
    tile=json.loads(gzip.decompress(pack[offset:offset+length]))
    require(tile["v"]==1 and tile["id"]=="7,4","tile identity")
    old=json.loads(data["scripts/nyc-roof-study/mesh-preview.json"])
    patch=data["scripts/nyc-roof-study/roof-runtime-patch-preview.json"]
    require(cap.generate(pack,data["scripts/nyc-roof-study/mesh-preview.json"])==patch,"prior cap regression")
    typ=json.loads(data["scripts/nyc-typology-study/typology-preview.json"])
    return tile,old,typ


class ExactCache:
    """Only the prior bounded read sequence, even offline; no full COPC file."""
    def __init__(self,path):
        self.path=Path(path)
        self.pos=0
        self.calls=0
        self.bytes=0
    def seek(self,offset,whence=0):
        require(whence==0 and 0<=offset<=sample.SIZE,"seek")
        self.pos=offset
        return offset
    def tell(self):
        return self.pos
    def read(self,n):
        if n==0:
            return b""
        require(self.calls<len(RANGES),"read count")
        start,size,h=RANGES[self.calls]
        require((self.pos,n)==(start,size),"range sequence differs")
        raw=(self.path/f"{start}-{size}.bin").read_bytes()
        require(len(raw)==size and sha(raw)==h,"range bytes changed")
        self.calls+=1
        self.bytes+=size
        self.pos+=size
        return raw
    def close(self):
        pass


def decode(cache):
    lo,hi=sample.bounds()
    require(lo.tolist()==[583653,4509634] and hi.tolist()==[583903,4509884],"source bounds")
    stream=ExactCache(cache)
    with CopcReader.open(stream) as reader:
        require([i.to_epsg() for i in reader.header.parse_crs().sub_crs_list]==[6347,5703],"source CRS")
        p=reader.query(bounds=Bounds(lo,hi),resolution=sample.RESOLUTION)
        e,n=np.asarray(p.x),np.asarray(p.y)
        mask=(e>=lo[0])&(e<hi[0])&(n>=lo[1])&(n<hi[1])
        x,z=sample.to_scene(e[mask],n[mask])
        pts={"x":x,"z":z,"h":np.asarray(p.z)[mask],"cls":np.asarray(p.classification)[mask],
             "withheld":np.asarray(p.withheld)[mask],"returns":np.asarray(p.number_of_returns)[mask],
             "return_num":np.asarray(p.return_number)[mask]}
    require(stream.bytes==11_742_006 and stream.calls==11 and len(e)==774706 and int(mask.sum())==774669,
            "prior bounded extraction differs")
    return pts


def select_candidates(typology):
    records=typology["records"]
    require(len(records)==20 and len({r["bin"] for r in records})==20,"typology identity")
    eligible=[r for r in records if r["confidence"]=="unique_single_building_lot" and
              r["tileYear"]<=2017 and r["bin"] not in EXISTING and not r["tileApprox"]]
    return sorted(eligible,key=lambda r:(r["distanceM"],r["bin"]))[:12]


def runtime_poly(b):
    rings=cap.footprint_rings(b[5])
    return Polygon(rings[0],rings[1:])


def partition(b,roof):
    """Both supported LODs have their own exact uncovered flat fallback."""
    local=runtime_poly(b)
    require(local.is_valid and local.area>0,"invalid runtime footprint")
    out={}
    for level in ("lod2m","lod4m"):
        src=roof[level]
        vertices=[[x-3584,y,z-2048] for x,y,z in src["vertices"]]
        require(len(vertices)==len(src["vertex_support"]) and all(s[0]>=6 for s in src["vertex_support"]),"support")
        faces=[[(vertices[i][0],vertices[i][2]) for i in f] for f in src["triangles"]]
        require(all(len(f)==3 and len(set(f))==3 and all(0<=i<len(vertices) for i in f) for f in src["triangles"]),"indices")
        require(all(math.isfinite(q) for v in vertices for q in v),"nonfinite")
        with cap.Geometry() as g:
            fp=g.parse(cap.polygon(cap.footprint_rings(b[5])))
            covered,area=cap.checked_union(g,faces,fp)
            fallback,fa=cap.fallback(g,fp,covered,(b[0]+b[1])/10)
            require(abs(g.area(fp)-area-fa)<=max(1e-5,1e-7*g.area(fp)),"partition area")
            out[level]={"measured":{"vertices":vertices,"triangles":src["triangles"],"vertex_support":src["vertex_support"]},
                        "fallback":fallback,"measuredAreaM2":round(area,8),"fallbackAreaM2":round(fa,8),
                        "footprintAreaM2":round(g.area(fp),8)}
    return out


def build(root,footprint_path,cache):
    tile,old,typ=load_pins(root)
    features=mesh.read_footprints(footprint_path)
    require(len(features)==143,"footprint record count")
    pts=decode(cache)
    require(mesh.generate(features,pts)==old["buildings"],"prior three measured geometries drifted")
    candidates=select_candidates(typ)
    chosen={r["bin"] for r in candidates}
    bins=Counter(b[3] for b in tile["b"])
    fb=Counter(int(f["properties"]["bin"]) for f in features if f["properties"].get("bin"))
    doitt=Counter(int(f["properties"]["doitt_id"]) for f in features)
    output=[]
    accepted=[]
    for r in typ["records"]:
        bid=r["bin"]
        rec={"bin":bid,"distanceM":r["distanceM"],"tupleSha256":r["tupleSha256"],
             "status":"unknown","reason":None}
        if bid in EXISTING:
            rec["reason"]="already_measured"
        elif r["confidence"]!="unique_single_building_lot":
            rec["reason"]="typology_identity_ambiguous"
        elif r["tileYear"]>2017:
            rec["reason"]="post_2017"
        elif r["tileApprox"]:
            rec["reason"]="approximate_tile_height"
        elif bid not in chosen:
            rec["reason"]="outside_12_candidate_limit"
        elif bins[bid]!=1 or fb[bid]!=1:
            rec["reason"]="missing_or_duplicate_bin"
        else:
            b=next(b for b in tile["b"] if b[3]==bid)
            f=next(f for f in features if int(f["properties"].get("bin") or 0)==bid)
            p=f["properties"]
            rec["doittId"]=int(p["doitt_id"])
            if (doitt[rec["doittId"]]!=1 or rec["doittId"]!=r["doittId"] or
                int(p["construction_year"])!=b[2] or p["last_status_type"]!="Constructed" or
                sha(json.dumps(b,separators=(",",":")).encode())!=r["tupleSha256"] or
                abs(b[1]/10-float(p["ground_elevation"])*.3048)>.051 or
                abs(b[0]/10-float(p["height_roof"])*.3048)>.051):
                rec["reason"]="identity_or_dimension_mismatch"
            elif mesh.candidate(f) is None:
                rec["reason"]="prior_footprint_inset_or_history_gate"
            else:
                g,inner,ground,height=mesh.candidate(f)
                if any(g.intersection(mesh.project_geometry(other["geometry"])).area>1e-8
                       for other in features if other is not f and
                       mesh.project_geometry(other["geometry"]).is_valid):
                    rec["reason"]="overlapping_official_footprint"
                elif mesh.ground_check(pts,g,ground) is None:
                    rec["reason"]="insufficient_ground_alignment"
                else:
                    cells,count=mesh.cell_support(pts,inner,ground,height)
                    support,plane=mesh.robust_plane(cells,ground+height)
                    rec.update(eligibleReturns=count,coherentCells=len(cells),planeCells=len(support))
                    roof=mesh.build_feature(f,pts)
                    if roof is None:
                        rec["reason"]="insufficient_prior_surface_support"
                    else:
                        try:
                            local=runtime_poly(b)
                            require(local.is_valid,"runtime polygon")
                            for other in tile["b"]:
                                if other is b:
                                    continue
                                op=runtime_poly(other)
                                if local.bounds[0]<=op.bounds[2] and op.bounds[0]<=local.bounds[2] and local.bounds[1]<=op.bounds[3] and op.bounds[1]<=local.bounds[3]:
                                    require(op.is_valid and local.intersection(op).area<=1e-8,"overlapping runtime footprint")
                            with cap.Geometry() as geo:
                                fp=geo.parse(cap.polygon(cap.footprint_rings(b[5])))
                                require(all(geo.area(geo.op("Intersection",fp,geo.parse(e)))<=1e-8 for e in cap.exclusion()),"runtime parcel overlap")
                            lod=partition(b,roof)
                        except (ValueError,ArithmeticError):
                            rec["reason"]="runtime_partition_or_overlap_gate"
                        else:
                            rec.update(status="accepted",reason=None,footprintRecordSha256=roof["footprint_record_sha256"],
                                       groundCheck=roof["ground_check"],plane=plane,lods=lod)
                            accepted.append(bid)
        output.append(rec)
    result={"schema":1,"tileId":"7,4","tileOriginM":list(TILE_ORIGIN),"inputPins":PINS,
            "source":{"url":sample.URL,"etag":sample.ETAG,"crs":"EPSG:6347 to EPSG:32618; NAVD88 EPSG:5703 unchanged",
                      "boundsHalfOpen":[[583653,4509634],[583903,4509884]],"rangeBytes":11742006,
                      "rangeRequests":11,"rangeSha256":RANGES,"sourcePointsDecoded":774706,"sourcePointsInBounds":774669,
                      "footprintSha256":mesh.FOOTPRINT_SHA,"footprintRows":143,"footprintBytes":98704},
            "candidateLimit":12,"candidateBins":[r["bin"] for r in candidates],
            "acceptedBins":accepted,"priorMeasuredBins":sorted(EXISTING),
            "records":output,"meaning":"historic supported surfaces only; unknowns retain original flat cap"}
    raw=compact(result)
    require(len(raw)<=150_000,"preview exceeds 150 KB")
    return raw


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root",type=Path,default=ROOT)
    p.add_argument("--footprints",type=Path,required=True)
    p.add_argument("--cache",type=Path,required=True)
    p.add_argument("--output",type=Path,required=True)
    a=p.parse_args()
    a.output.write_bytes(build(a.root,a.footprints,a.cache))
