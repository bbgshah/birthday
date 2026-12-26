"""Deterministic per-tile recipe generation, bounded resumable batches."""
import argparse,gzip,io,json
from collections import Counter,defaultdict
from pathlib import Path
from inventory import PACK_PINS,load_map,validate_poly,tuple_hash,compact,sha,git_blob,require,tile_key
from metadata import source_rows,Join,GROUPS
from detail_geometry import recipe,verify_recipe,template_asset,parcels,contact
M1_SHA="f995ead0a47f72d7613498fa754e61a8d8267fb5f4c519a643320167e59b75e0"
PRIOR_PATH="scripts/nyc-roof-study/roof-runtime-patch-preview.json"
PRIOR_GIT="42efe6e94f88744ac2c95e2b54aad9657a2143c5"
FIELDS=["partIndex","bin","tupleSha256","doittId","bbl","class","landUse","confidence","metadataReason","dimensions","footprintEditedYear","footprintAreaM2","geometryReason","facadeRecipe","roofPolicy"]
MAX_TILE=131072
def zip_data(b):
    f=io.BytesIO()
    with gzip.GzipFile(filename="",fileobj=f,mode="wb",compresslevel=6,mtime=0) as z:z.write(b)
    return f.getvalue()
def prior(root):
    data=(root/"offline/nyc-building-detail/m1-roofs.json").read_bytes()
    require(sha(data)==M1_SHA and not json.loads(data)["acceptedBins"],"M1 pin")
    p=(root/PRIOR_PATH).read_bytes()
    require(git_blob(p)==PRIOR_GIT,"prior patch pin")
    r=json.loads(p)
    require(r["schema"]==1 and r["tileId"]=="7,4" and len(r["buildings"])==3,"prior patch shape")
    return {b["bin"]:b["tupleSha256"] for b in r["buildings"]},sha(p)
def counters(c,rec):
    c["parts"]+=1
    for k,i in [("use",6),("metadata",8),("dimensions",9),("age",10),("shape",12),("roof",14)]:
        c[k+":"+str(rec[i] if rec[i] is not None else ("matched" if k=="metadata" else "valid" if k=="shape" else "unknown"))]+=1
    r=rec[13];c["recipe:"+r["mode"]]+=1;c["recipeReason:"+str(r["reason"] or "none")]+=1
    for l,n in enumerate(r["triangles"]):c["facadeTrianglesLod"+str(l)]+=n
def tile_output(tid,t,site,join,roofs):
    exclusion=parcels(site,tid);parts=[];counts=Counter(parts=0)
    for i,b in enumerate(t["b"]):
        meta=join.associate(b);poly,err=validate_poly(b[5]);rs,area=poly if poly else (None,None)
        overlap=bool(rs and any(contact(rs,p) for p in exclusion))
        plan=recipe(b,rs,meta,overlap);verify_recipe(b,rs,plan);fp=tuple_hash(b)
        roof="original_flat_cap"
        if b[3] in roofs:
            require(tid=="7,4" and roofs[b[3]]==fp and rs and not overlap,"prior roof identity")
            roof="prior_historic_patch"
        elif err or overlap:roof="unchanged_original_fallback"
        rec=[i,b[3],fp,meta["doittId"],meta["bbl"],meta["class"],meta["use"],meta["confidence"],
             meta["reason"],meta["dimensions"],meta["editedYear"],area,err,plan,roof]
        parts.append(rec);counters(counts,rec)
    raw=compact({"schema":1,"tileId":tid,"partCount":len(parts),"parts":parts})
    z=zip_data(raw);require(len(z)<=MAX_TILE,"tile exceeds size limit")
    require(json.loads(gzip.decompress(z))["parts"]==parts,"sidecar decode")
    return z,{"length":len(z),"compressedSha256":sha(z),"decodedSha256":sha(raw),"counts":dict(counts)}
def batch(root,source,start,count,out):
    m,tiles,ids,_=load_map(root);foot,pluto,_=source_rows(source);join=Join(foot,pluto,ids);roofs,_=prior(root)
    tids=sorted(tiles,key=tile_key);end=min(start+count,len(tids))
    require(0<=start<end,"batch bounds")
    buf=bytearray();ix={}
    for tid in tids[start:end]:
        ref,t=tiles[tid];z,info=tile_output(tid,t,m["site"],join,roofs)
        # Repeat the full offline tile generation independently.
        z2,info2=tile_output(tid,t,m["site"],join,roofs)
        require(z2==z and info2==info,"deterministic tile drift")
        ix[tid]=dict(info,pack="detail-"+ref[0],batchOffset=len(buf));buf.extend(z)
    out.mkdir(parents=True,exist_ok=True)
    b=bytes(buf);(out/f"batch-{start:03d}.bin").write_bytes(b)
    (out/f"batch-{start:03d}.json").write_bytes(compact({"start":start,"end":end,"sha256":sha(b),"tiles":ix})+b"\n")
    print("verified batch",start,end,"parts",sum(x["counts"]["parts"] for x in ix.values()),"bytes",len(b),flush=True)
def assemble(root,source,batches,out):
    m,tiles,ids,pack_hash=load_map(root);foot,pluto,e=source_rows(source);roofs,prior_hash=prior(root)
    out.mkdir(parents=True,exist_ok=True);packs=defaultdict(bytearray);index={};total=Counter();expected=0
    tids=sorted(tiles,key=tile_key)
    for p in sorted(batches.glob("batch-*.json")):
        x=json.loads(p.read_bytes());b=p.with_suffix(".bin").read_bytes()
        require(x["start"]==expected and sha(b)==x["sha256"],"batch identity");expected=x["end"]
        require(set(x["tiles"])==set(tids[x["start"]:x["end"]]),"batch tile ids")
        for tid in tids[x["start"]:x["end"]]:
            t=x["tiles"][tid];o=t.pop("batchOffset");l=t["length"];z=b[o:o+l]
            require(len(z)==l and sha(z)==t["compressedSha256"],"batch member")
            path=t["pack"];t["offset"]=len(packs[path]);packs[path].extend(z);index[tid]=t;total.update(t["counts"])
    require(expected==334 and len(index)==334 and total["parts"]==45168 and total["roof:prior_historic_patch"]==3,"full coverage")
    pt={}
    for p,bb in packs.items():
        b=bytes(bb);(out/p).write_bytes(b);pt[p]={"bytes":len(b),"sha256":sha(b)}
    template=compact(template_asset())+b"\n";(out/"facade-templates.json").write_bytes(template)
    total_bytes=sum(x["bytes"] for x in pt.values());source_bytes=sum(p.stat().st_size for p in source.iterdir() if p.is_file())
    bins={int(f["b"]) for f in foot};cov={"schema":1,"tileSizeM":512,"partCount":45168,"tileCount":334,"uniqueMappedBins":len(ids),
        "sourceFootprintRows":len(foot),"sourcePlutoRows":len(pluto),"sourceOnlyBins":sorted(bins-set(ids)),"tileOnlyBins":sorted(set(ids)-bins),
        "duplicateMappedBins":{str(k):v for k,v in ids.items() if v>1},"baseGitPins":PACK_PINS,"inputPackSha256":pack_hash,
        "sourceEvidenceSha256":sha((source/"evidence.json").read_bytes()),"metadataRequests":e["metadataRequestsIncludingM1"],"metadataBytes":e["metadataBytesIncludingM1"],
        "noaaRequests":11,"noaaBytes":11742006,"useCodes":{k:v[1] for k,v in GROUPS.items()}|{"00":"unknown"},
        "counts":dict(total),"fields":FIELDS,"templates":{"file":"facade-templates.json","bytes":len(template),"sha256":sha(template)},
        "roofRefs":{"priorPatch":PRIOR_PATH,"priorPatchSha256":prior_hash,"priorMeasuredBins":sorted(roofs),"m1":"m1-roofs.json","m1Sha256":M1_SHA,"additionalMeasuredBins":[]},
        "packs":pt,"tiles":index,"genericCompressedBytes":total_bytes,"maxGenericTileBytes":max(t["length"] for t in index.values()),
        "sourceCompressedBytes":source_bytes,"meaning":"offline footprint-bound procedural facade recipes; source-backed tax-lot attributes are not observed current use or appearance",
        "status":"complete_offline"}
    raw=compact(cov)+b"\n";require(total_bytes+source_bytes+len(raw)+len(template)<=10_000_000,"aggregate cap")
    (out/"coverage-manifest.json").write_bytes(raw)
    print("assembled",total["parts"],"parts",len(index),"tiles",total_bytes,"bytes, max tile",cov["maxGenericTileBytes"],flush=True)
def verify(root,source,out):
    m,tiles,ids,_=load_map(root);cov=json.loads((out/"coverage-manifest.json").read_bytes());require(set(cov["tiles"])==set(tiles),"coverage")
    foot,pluto,_=source_rows(source);join=Join(foot,pluto,ids);roofs,_=prior(root)
    require(cov["sourceEvidenceSha256"]==sha((source/"evidence.json").read_bytes()),"source hash")
    packs={p:(out/p).read_bytes() for p in cov["packs"]};rr=defaultdict(list);total=Counter()
    for p,b in packs.items():require(sha(b)==cov["packs"][p]["sha256"] and len(b)==cov["packs"][p]["bytes"],"pack digest")
    for tid,(_,tile) in tiles.items():
        t=cov["tiles"][tid];p,o,l=t["pack"],t["offset"],t["length"]
        require(0<=o<o+l<=len(packs[p]) and l<=MAX_TILE,"range")
        rr[p].append((o,o+l));z=packs[p][o:o+l];raw=gzip.decompress(z)
        require(sha(z)==t["compressedSha256"] and sha(raw)==t["decodedSha256"],"tile digest")
        data=json.loads(raw);require(data["tileId"]==tid and data["partCount"]==len(tile["b"])==len(data["parts"]),"tile shape")
        count=Counter(parts=0);exclusion=parcels(m["site"],tid)
        for i,(r,b) in enumerate(zip(data["parts"],tile["b"])):
            require(r[:3]==[i,b[3],tuple_hash(b)],"tuple fingerprint");poly,err=validate_poly(b[5])
            require(err==r[12],"geometry reason")
            actual=join.associate(b)
            require(r[3:11]==[actual["doittId"],actual["bbl"],actual["class"],actual["use"],actual["confidence"],actual["reason"],actual["dimensions"],actual["editedYear"]],"source join drift")
            rs,area=poly if poly else (None,None)
            require(r[11]==area,"footprint area drift")
            overlap=bool(rs and any(contact(rs,p) for p in exclusion))
            require(r[13]==recipe(b,rs,actual,overlap),"recipe drift")
            roof="prior_historic_patch" if tid=="7,4" and roofs.get(b[3])==r[2] else "unchanged_original_fallback" if err or overlap else "original_flat_cap"
            require(r[14]==roof,"roof policy drift")
            verify_recipe(b,rs,r[13]);counters(count,r)
        require(dict(count)==t["counts"],"tile totals");total.update(count)
    for p,r in rr.items():
        r.sort();require(r[0][0]==0 and r[-1][1]==len(packs[p]) and all(a[1]==b[0] for a,b in zip(r,r[1:])),"pack partition")
    require(dict(total)==cov["counts"],"city totals")
    print("verified all",total["parts"],"parts",len(tiles),"tiles",flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root",type=Path,required=True);p.add_argument("--source",type=Path,required=True)
    p.add_argument("--batches",type=Path,required=True);p.add_argument("--output",type=Path,required=True)
    p.add_argument("--start",type=int);p.add_argument("--count",type=int,default=24)
    p.add_argument("--assemble",action="store_true");p.add_argument("--verify",action="store_true")
    a=p.parse_args()
    if a.start is not None:batch(a.root,a.source,a.start,a.count,a.batches)
    if a.assemble:assemble(a.root,a.source,a.batches,a.output)
    if a.verify:verify(a.root,a.source,a.output)
