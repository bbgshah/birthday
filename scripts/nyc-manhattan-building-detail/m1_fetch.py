"""Optional bounded acquisition of exact historical source bytes; cache first."""
import argparse
import hashlib
import pathlib
import requests
from m1_roofs import RANGES, mesh, sample

QUERY = {
    "$select": "the_geom,doitt_id,bin,construction_year,feature_code,geom_source,ground_elevation,height_roof,last_edited_date,last_status_type",
    "$where": "intersects(the_geom, 'POLYGON ((-74.00932176 40.73336946, -74.00632800 40.73336946, -74.00632800 40.73564674, -74.00932176 40.73564674, -74.00932176 40.73336946))')",
    "$limit": 500,
    "$order": "doitt_id",
}


def sha(b):
    return hashlib.sha256(b).hexdigest()


def fetch(cache, footprints):
    cache.mkdir(parents=True, exist_ok=True)
    # Refuse an existing changed snapshot instead of fetching around it.
    if footprints.exists():
        raw=footprints.read_bytes()
    else:
        with requests.get(mesh.FOOTPRINT_URL,params=QUERY,stream=True,
                          allow_redirects=False,timeout=45) as r:
            if r.status_code!=200:
                raise ValueError("footprint request failed")
            chunks=[]
            count=0
            for chunk in r.iter_content(8192):
                count+=len(chunk)
                if count>98704:
                    raise ValueError("footprint response exceeds fixed size")
                chunks.append(chunk)
            raw=b"".join(chunks)
        if len(raw)!=98704 or sha(raw)!=mesh.FOOTPRINT_SHA:
            raise ValueError("footprint snapshot changed")
        footprints.write_bytes(raw)
    if len(raw)!=98704 or sha(raw)!=mesh.FOOTPRINT_SHA:
        raise ValueError("footprint snapshot differs")
    sample.MAX_BYTES=11_742_006
    sample.MAX_REQUESTS=11
    reader=sample.RangeReader()
    try:
        for offset,n,h in RANGES:
            path=cache/f"{offset}-{n}.bin"
            if path.exists():
                b=path.read_bytes()
            else:
                reader.seek(offset)
                b=reader.read(n)
                if len(b)!=n or sha(b)!=h:
                    raise ValueError("range source changed")
                path.write_bytes(b)
            if len(b)!=n or sha(b)!=h:
                raise ValueError("cached range changed")
    finally:
        reader.close()
    print("Exact cached ranges and footprint verified; new range requests",reader.calls,"bytes",reader.bytes)


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--cache",type=pathlib.Path,required=True)
    p.add_argument("--footprints",type=pathlib.Path,required=True)
    args=p.parse_args()
    fetch(args.cache,args.footprints)
