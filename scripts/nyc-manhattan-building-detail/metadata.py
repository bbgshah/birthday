"""Strict public administrative joins from retained exact projected response pages."""
from collections import Counter,defaultdict
import gzip,json,re,math
from inventory import sha,require
from recover_metadata import validate,rowkey,LIMIT
GROUPS={
"01":("A* B* Z0","one_two_family"),"02":("C0 C1 C2 C3 C4 C5 C6 C8 C9 CM R1 R2 R3 R6","walkup_multifamily"),
"03":("D0 D1 D2 D3 D4 D5 D8 D9 H6 H7 R4 RD","elevator_multifamily"),"04":("C7 D6 D7 K4 O8 R8 R9 RM RR RX RZ S*","mixed_residential_commercial"),
"05":("G8 GU GW H1 H2 H3 H4 H5 H9 HB HH HR HS J* K1 K2 K3 K5 K6 K7 K8 K9 O1 O2 O3 O4 O5 O6 O7 O9 P1 R5 R7 RB RC RH RI RK RS","commercial_office"),
"06":("E* F* L* RW","industrial"),"07":("G2 G3 G4 G5 G9 T* U* Y6 Y7 Y8 Y9","transport_utility"),
"08":("H8 I* M* N* P2 P3 P5 P7 P8 P9 RA W* Y1 Y2 Y3 Y4 Z1 Z3 Z4 Z5","public_institution"),
"09":("P4 P6 Q* Z8","open_space"),"10":("G0 G1 G6 G7 RG RP Z2","parking"),"11":("V*","vacant")}
CLASSES={code:k for k,(codes,_) in GROUPS.items() for code in codes.split()}
def uint(v):
    s=str(v);return int(s.split(".")[0]) if re.fullmatch(r"[0-9]+(?:\.0+)?",s) else None
def bbl(v):
    x=uint(v);return x if x and 1000000000<x<2000000000 else None
def finite(v):
    try:x=float(v);return x if math.isfinite(x) else None
    except (ValueError,TypeError):return None
def category(c):
    if not isinstance(c,str) or not re.fullmatch(r"[A-Z][A-Z0-9]",c):return None
    return CLASSES.get(c) or CLASSES.get(c[0]+"*")
def source_rows(src):
    e=json.loads((src/"evidence.json").read_bytes())
    require(e["metadataRequestsIncludingM1"]==17+len(e["pages"])<=40 and e["metadataBytesIncludingM1"]==16837865+sum(p["bytes"] for p in e["pages"])<=30_000_000,"source budget")
    out=defaultdict(list);prev={};expected={}
    for p in e["pages"]:
        k,i=p["kind"],p["page"]
        require(i==expected.get(k,0),"page order");expected[k]=i+1
        b=(src/p["file"]).read_bytes();require(sha(b)==p["compressedSha256"] and len(b)==p["compressedBytes"],"compressed page")
        rs=validate(k,gzip.decompress(b),p)
        if rs:
            require(k not in prev or rowkey(k,rs[0])>prev[k],"page boundary")
            prev[k]=rowkey(k,rs[-1])
        out[k].extend(rs)
    for k,n in [("foot",45169),("pluto",42550)]:
        pages=[p for p in e["pages"] if p["kind"]==k]
        require(len(out[k])==n and pages[-1]["rows"]<LIMIT and all(p["rows"]==LIMIT for p in pages[:-1]),"incomplete source")
    return out["foot"],out["pluto"],e
class Join:
    def __init__(self,foot,pluto,ids):
        self.f=defaultdict(list);self.p=defaultdict(list);self.ids=ids
        self.doitt=Counter(uint(r.get("d")) for r in foot);self.links=Counter(bbl(r.get("m")) for r in foot)
        for r in foot:self.f[uint(r.get("b"))].append(r)
        for r in pluto:self.p[bbl(r.get("b"))].append(r)
    def associate(self,b):
        h,base,year,bid,approx,_=b
        r={"use":"00","class":None,"confidence":"unknown","reason":None,"dimensions":"unknown","doittId":None,"bbl":None,"floors":None,"editedYear":None}
        fs=self.f[bid]
        if len(fs)!=1:r["reason"]="missing_footprint" if not fs else "duplicate_footprint";return r
        f=fs[0];d=uint(f.get("d"));bb,mp=bbl(f.get("a")),bbl(f.get("m"));gh,rh=finite(f.get("g")),finite(f.get("h"))
        r["doittId"]=d;date=f.get("e","");r["editedYear"]=int(date[:4]) if isinstance(date,str) and date[:4].isdigit() else None
        if approx:r["dimensions"]="original_estimate"
        elif gh is not None and rh is not None:r["dimensions"]="official_match" if abs(h/10-rh*.3048)<=.051 and abs(base/10-gh*.3048)<=.051 else "official_conflict"
        if self.ids[bid]!=1:r["reason"]="duplicate_game_bin"
        elif not d or self.doitt[d]!=1:r["reason"]="ambiguous_doitt"
        elif f.get("s")!="Constructed" or not year or uint(f.get("y"))!=year:r["reason"]="footprint_status_or_year"
        elif not bb or not mp:r["reason"]="missing_bbl"
        elif bb!=mp:r["reason"]="billing_lot_mismatch"
        elif self.links[mp]!=1:r["reason"]="shared_bbl"
        elif r["dimensions"]!="official_match":r["reason"]="dimension_unverified"
        elif len(self.p[mp])!=1:r["reason"]="missing_pluto" if not self.p[mp] else "duplicate_pluto"
        else:
            p=self.p[mp][0];r["bbl"]=mp
            cat=category(p.get("c"));land=uint(p.get("l"))
            if uint(p.get("n"))!=1:r["reason"]="multi_or_unknown_buildings"
            elif uint(p.get("y"))!=year or p.get("v")!="26v3":r["reason"]="pluto_year_or_version"
            elif cat is None:r["reason"]="unknown_class"
            elif land is None or cat!=f"{land:02d}":r["reason"]="class_landuse_conflict"
            else:
                r.update(use=cat,**{"class":p["c"]},confidence="unique_single_building_lot")
                floors=uint(p.get("f"))
                if floors and 2.1<=h/10/floors<=6:r["floors"]=floors
        return r
