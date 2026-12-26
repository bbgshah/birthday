"""Pinned city map reader and exact integer planar footprint validation."""
from collections import Counter
import gzip,hashlib,io,json,math
from pathlib import Path
PACK_PINS = {
"manifest.json":"356b74e0b7354d2ed1a96736c9e6e8c1c09afce2",
"row-+00-00.bin":"6653551e286d05c23701e7d10e34b76365eeba45","row-+01-00.bin":"5b706545379039e5fb7e0a65c103a0d5a9c442e9",
"row-+01-01.bin":"a66b1572b81f27d7181124c364720294fcd810fd","row-+02-00.bin":"7dc73919bd2dcc1c8ad24c37713383cff0d8b375",
"row-+03-00.bin":"b5999cd0db6752e2ecdc45ad19b04fff858517a8","row--01-00.bin":"42841916b9a6dd487bdda14ed5859f51c770a057",
"row--01-01.bin":"573492f123695c2c300d6e78793442ecee62cbfa","row--02-00.bin":"99b4883856ea427c9216dbb4f109b530d4342729",
"row--02-01.bin":"2e75ae7325335e3211de9e559c89beec934f2353","row--03-00.bin":"a3926de0e755632f36ba4452714526ae78f3344a",
"row--03-01.bin":"9d8c2c91745db3439ac7e46e48c48b2a194c2150","row--04-00.bin":"3320bf7bba883daff1cc02fa273c8fb014aebb36",
"row--05-00.bin":"a829111b810e704bd91a49c5700d71f7585455b2","row--06-00.bin":"0d6755a9e61546c5685fb0c8f2334631afa7b734",
"row--07-00.bin":"e5770d1d36aa227f34ffc0c5041b3b6d6fd9e6e2"}
def require(ok,msg):
    if not ok: raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def git_blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def compact(x):return json.dumps(x,sort_keys=True,separators=(",",":"),allow_nan=False).encode()
def tuple_hash(b):return sha(json.dumps(b,separators=(",",":"),allow_nan=False).encode())
def tile_key(tid):
    x,z=map(int,tid.split(","));return z,x
def unzip_member(b):
    require(b[:2]==b"\x1f\x8b","gzip signature")
    with gzip.GzipFile(fileobj=io.BytesIO(b)) as f: raw=f.read(4_000_001)
    require(len(raw)<=4_000_000,"tile decode limit")
    return json.loads(raw)
def load_map(root):
    d=root/"public/nyc-data";raw={p:(d/p).read_bytes() for p in PACK_PINS}
    require(all(git_blob(v)==PACK_PINS[p] for p,v in raw.items()),"map pin mismatch")
    m=json.loads(raw.pop("manifest.json"))
    require(m["version"]==1 and m["tileSize"]==512 and m["gridStep"]==32 and
            len(m["tiles"])==334 and set(m["packSizes"])==set(raw),"manifest")
    require(sum(map(len,raw.values()))==3688027 and all(m["packSizes"][p]==len(v) for p,v in raw.items()),"pack size")
    ranges={p:[] for p in raw};tiles={};ids=Counter()
    for tid,r in sorted(m["tiles"].items(),key=lambda x:tile_key(x[0])):
        p,o,l,nb,nt=r
        require(p in raw and all(type(x) is int for x in (o,l,nb,nt)) and 0<=o<o+l<=len(raw[p]),"range")
        ranges[p].append((o,o+l));t=unzip_member(raw[p][o:o+l])
        require(t["id"]==tid and t["v"]==1 and len(t["grid"])==289 and len(t["b"])==nb and len(t["trees"])==nt,"tile count")
        for b in t["b"]:
            require(type(b) is list and len(b)==6 and all(type(x) is int for x in b[:5]) and type(b[5]) is list,"tuple")
            ids[b[3]]+=1
        tiles[tid]=(r,t)
    for p,rr in ranges.items():
        rr.sort();require(rr[0][0]==0 and rr[-1][1]==len(raw[p]) and all(a[1]==b[0] for a,b in zip(rr,rr[1:])),"pack overlaps/gaps")
    require(sum(ids.values())==45168,"part count")
    return m,tiles,ids,{k:sha(v) for k,v in raw.items()}
def cross(a,b,c):return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
def on(a,b,p):return cross(a,b,p)==0 and min(a[0],b[0])<=p[0]<=max(a[0],b[0]) and min(a[1],b[1])<=p[1]<=max(a[1],b[1])
def intersects(a,b,c,d):
    if max(a[0],b[0])<min(c[0],d[0]) or max(c[0],d[0])<min(a[0],b[0]) or max(a[1],b[1])<min(c[1],d[1]) or max(c[1],d[1])<min(a[1],b[1]):return False
    u,v,w,z=cross(a,b,c),cross(a,b,d),cross(c,d,a),cross(c,d,b)
    return ((u>0>v or v>0>u) and (w>0>z or z>0>w)) or on(a,b,c) or on(a,b,d) or on(c,d,a) or on(c,d,b)
def edges(r):return list(zip(r,r[1:]+r[:1]))
def area2(r):return sum(a[0]*b[1]-a[1]*b[0] for a,b in edges(r))
def ring(raw):
    if type(raw) is not list or len(raw)<6 or len(raw)%2 or not all(type(v) is int for v in raw):return None
    p=list(zip(raw[::2],raw[1::2]))
    if p[0]==p[-1]:p.pop()
    return p if len(p)>=3 else None
def simple(r):
    if len(set(r))!=len(r) or area2(r)==0:return False
    es=edges(r);n=len(r)
    for i,(a,b) in enumerate(es):
        c=r[(i+2)%n]
        if cross(a,b,c)==0 and (b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])<=0:return False
        for j in range(i+2,n):
            if i==0 and j==n-1:continue
            if intersects(a,b,*es[j]):return False
    return True
def inside(p,r):
    hit=False
    for a,b in edges(r):
        if on(a,b,p):return False
        if (a[1]>p[1])!=(b[1]>p[1]) and (cross(a,b,p)>0)==(b[1]>a[1]):hit=not hit
    return hit
def rings_intersect(a,b):return any(intersects(p,q,r,s) for p,q in edges(a) for r,s in edges(b))
def validate_poly(poly):
    if not poly:return None,"missing_footprint"
    rs=[ring(r) for r in poly]
    if any(r is None or not simple(r) for r in rs):return None,"invalid_ring"
    outer=rs[0]
    for i,hole in enumerate(rs[1:]):
        if not inside(hole[0],outer) or rings_intersect(outer,hole):return None,"hole_outside_or_touching"
        for other in rs[1:i+1]:
            if rings_intersect(hole,other) or inside(hole[0],other) or inside(other[0],hole):return None,"overlapping_holes"
    a=abs(area2(outer))-sum(abs(area2(h)) for h in rs[1:])
    if a<=0:return None,"nonpositive_area"
    return (rs,a/200),None
def lengths(rs):return [math.hypot(a[0]-b[0],a[1]-b[1])/10 for r in rs for a,b in edges(r)]
