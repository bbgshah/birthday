"""Bounded recovery with compact field aliases; persistent exact projected pages."""
import argparse,datetime,gzip,hashlib,json
from pathlib import Path
import requests
from urllib.parse import urlencode
LIMIT=6000
PREVIOUS_REQUESTS=17
PREVIOUS_BYTES=16837865
MAX_REQUESTS=40
MAX_BYTES=30000000
SPECS={
 "foot":("5zhs-2jue","bin as b,doitt_id as d,base_bbl as a,mappluto_bbl as m,construction_year as y,last_status_type as s,last_edited_date as e,height_roof as h,ground_elevation as g","bin > 1000000 and bin < 2000000","bin,doitt_id","Mon, 21 Dec 2026 03:00:09 GMT"),
 "pluto":("64uk-42ks","bbl as b,bldgclass as c,landuse as l,numbldgs as n,yearbuilt as y,version as v,numfloors as f","bbl > 1000000000 and bbl < 2000000000","bbl","Mon, 23 Nov 2026 20:31:37 GMT")
}
def sha(raw):return hashlib.sha256(raw).hexdigest()
def check(ok,reason):
 if not ok:raise ValueError(reason)
def params(kind,i):
 dataset,fields,where,order,revision=SPECS[kind]
 return {"$select":fields,"$where":where,"$order":order,"$limit":LIMIT,"$offset":i*LIMIT}
def uint(v):
 s=str(v);a,_,b=s.partition(".")
 check(a.isdigit() and (not b or set(b)=={"0"}),"invalid numeric source identifier")
 return int(a)
def rowkey(kind,row):
 return (uint(row["b"]),uint(row["d"])) if kind=="foot" else (uint(row["b"]),)
def validate(kind,raw,meta):
 dataset,fields,where,order,revision=SPECS[kind]
 allowed=set(f.split(" as ")[1] for f in fields.split(","))
 check(meta["dataset"]==dataset and meta["url"]==f"https://data.cityofnewyork.us/resource/{dataset}.json?"+urlencode(params(kind,meta["page"])),"source query identity")
 rows=json.loads(raw)
 check(meta["sha256"]==sha(raw) and meta["bytes"]==len(raw) and meta["rows"]==len(rows)<=LIMIT and meta["lastModified"]==revision,"source hash or revision mismatch")
 check(all(set(r)<=allowed and ((1000000<uint(r["b"])<2000000) if kind=="foot" else (1000000000<uint(r["b"])<2000000000 and r.get("v")=="26v3")) for r in rows),"source projection or Manhattan range")
 check([rowkey(kind,r) for r in rows]==sorted(rowkey(kind,r) for r in rows),"source ordering")
 return rows
def run(root,kind,start,end):
 root.mkdir(parents=True,exist_ok=True)
 # Count both the lost successful original acquisition and any retained pages.
 entries=[json.loads(p.read_bytes()) for p in root.glob("*-meta.json")]
 attempts=len(list(root.glob("*.requested")))
 requests_used=PREVIOUS_REQUESTS+max(len(entries),attempts)
 bytes_used=PREVIOUS_BYTES+sum(e["bytes"] for e in entries)
 for i in range(start,end):
  name=f"{kind}-{i:03d}"
  dest=root/(name+".json.gz");path=root/(name+"-meta.json");intent=root/(name+".requested")
  if dest.exists() and path.exists():
   raw=gzip.decompress(dest.read_bytes());meta=json.loads(path.read_bytes());rows=validate(kind,raw,meta)
  else:
   check(not intent.exists(),"interrupted source request; no retry")
   check(requests_used<MAX_REQUESTS and bytes_used<MAX_BYTES,"metadata budget exhausted")
   intent.write_text("requested\n")
   dataset=SPECS[kind][0];url=f"https://data.cityofnewyork.us/resource/{dataset}.json"
   with requests.get(url,params=params(kind,i),headers={"Accept":"application/json","Accept-Encoding":"identity"},allow_redirects=False,stream=True,timeout=(15,35)) as r:
    check(r.status_code==200,f"metadata HTTP {r.status_code}")
    data=bytearray()
    for block in r.iter_content(65536):
     data.extend(block);check(bytes_used+len(data)<=MAX_BYTES and len(data)<=2_000_000,"metadata byte budget")
    raw=bytes(data);rows=json.loads(raw)
    meta={"kind":kind,"page":i,"dataset":dataset,"url":r.url,"bytes":len(raw),"rows":len(rows),"sha256":sha(raw),"lastModified":r.headers.get("Last-Modified"),"retrievedAt":datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
   validate(kind,raw,meta)
   c=gzip.compress(raw,compresslevel=6,mtime=0)
   meta.update(file=dest.name,compressedBytes=len(c),compressedSha256=sha(c))
   dest.write_bytes(c);path.write_text(json.dumps(meta,separators=(",",":"),sort_keys=True)+"\n")
   requests_used+=1;bytes_used+=len(raw)
  print(kind,i,len(rows),len(raw),requests_used,bytes_used,flush=True)
  if len(rows)<LIMIT:break
if __name__=="__main__":
 p=argparse.ArgumentParser(description=__doc__)
 p.add_argument("--cache",type=Path,required=True);p.add_argument("--kind",choices=SPECS,required=True)
 p.add_argument("--start",type=int,required=True);p.add_argument("--end",type=int,required=True)
 a=p.parse_args();run(a.cache,a.kind,a.start,a.end)
