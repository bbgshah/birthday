"""Bounded NOAA COPC study for the fictional West Village property."""
import argparse
import json
import math
from pathlib import Path

import numpy as np
import requests
from laspy.copc import Bounds, CopcReader
from pyproj import Transformer

URL = "https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/laz/geoid18/9306/20170504_980205.copc.laz"
ETAG = '"b5724365e1c0e084ece1ccbba90f6fe4-8"'
SIZE = 62_866_214
MAX_BYTES = 20_000_000
MAX_REQUESTS = 250
CENTER = (-74.00782490647022, 40.73450810818671)
HALF = 125
RESOLUTION = 1.0
ORIGIN_X, ORIGIN_N = 580000.0, 4512000.0


class RangeReader:
    """Seekable range reader; refuse full-file replies and enforce transfer caps."""
    def __init__(self, session=None):
        self.session = session or requests.Session()
        self.pos = self.bytes = self.calls = 0

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        if whence != 0 or not 0 <= offset <= SIZE:
            raise ValueError("invalid seek")
        self.pos = offset
        return offset

    def read(self, n):
        if n == 0:
            return b""
        if n < 0 or self.pos+n > SIZE or self.bytes+n > MAX_BYTES or self.calls >= MAX_REQUESTS:
            raise ValueError("range exceeds bounded study budget")
        start, end = self.pos, self.pos+n-1
        headers = {"Range": f"bytes={start}-{end}", "If-Match": ETAG,
                   "Accept-Encoding": "identity"}
        self.calls += 1
        # Some proxies ignore range or cache the first range irrespective of
        # Range; never treat a nonmatching response as valid point data.
        with self.session.get(URL, headers=headers, stream=True, timeout=(15,30),
                              allow_redirects=False) as resp:
            if resp.status_code != 206 or resp.headers.get("Content-Range") != f"bytes {start}-{end}/{SIZE}":
                raise ValueError(f"unexpected HTTP range response {resp.status_code}")
            if resp.headers.get("ETag") != ETAG:
                raise ValueError("COPC entity changed")
            raw = resp.raw.read(n+1)
        self.bytes += len(raw)
        if len(raw) != n:
            raise ValueError("short/oversize range response")
        self.pos += n
        return raw

    def close(self):
        self.session.close()


def to_scene(e, n):
    """Transform NAD83(2011) UTM horizontal coordinates to game WGS84 UTM."""
    tx = Transformer.from_crs(6347, 32618, always_xy=True)
    x, north = tx.transform(e, n, errcheck=True)
    return np.asarray(x)-ORIGIN_X, ORIGIN_N-np.asarray(north)


def bounds():
    e,n = Transformer.from_crs(4326, 6347, always_xy=True).transform(*CENTER,errcheck=True)
    return np.array([round(e)-HALF,round(n)-HALF]), np.array([round(e)+HALF,round(n)+HALF])


def summarize(x,y,z,classification,withheld):
    lo, hi = bounds()
    mask = (~withheld.astype(bool)) & np.isfinite(x) & np.isfinite(y) & np.isfinite(z)
    mask &= (x>=lo[0]) & (y>=lo[1]) & (x<hi[0]) & (y<hi[1])
    x,y,z,classification = [v[mask] for v in (x,y,z,classification)]
    if not len(x):
        raise ValueError("no valid sample points")
    unique,counts = np.unique(classification,return_counts=True)
    scene_x,scene_z = to_scene(x,y)
    # Class 1 is UNCLASSIFIED (roofs, foliage, other non-ground returns).
    # Grid reports candidate surface quantiles, never inferred roof meshes.
    candidate = classification == 1
    cells = {}
    for e,n,height in zip(x[candidate],y[candidate],z[candidate]):
        ij=(math.floor((e-lo[0])/2),math.floor((n-lo[1])/2))
        cells.setdefault(ij,[]).append(float(height))
    grid = [[i,j,len(h),round(float(np.quantile(h,0.9)),3)]
            for (i,j),h in sorted(cells.items()) if len(h)>=3]
    ground=z[classification==2]
    return {"point_count":int(len(x)),"class_counts":{str(int(k)):int(v) for k,v in zip(unique,counts)},
            "bounds_epsg_6347":[lo.tolist(),hi.tolist()],
            "scene_xz_bounds":[[round(float(scene_x.min()),3),round(float(scene_z.min()),3)],
                               [round(float(scene_x.max()),3),round(float(scene_z.max()),3)]],
            "navd88_z_bounds_m":[round(float(z.min()),3),round(float(z.max()),3)],
            "ground_z_bounds_m": [round(float(ground.min()),3),round(float(ground.max()),3)] if len(ground) else None,
            "candidate_grid_cells":len(grid),"grid":grid}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--local", type=Path, help="read a previously downloaded COPC file offline")
    parser.add_argument("--output", type=Path, default=Path("sample.json"))
    args = parser.parse_args()
    lo,hi = bounds()
    if args.local:
        if args.local.stat().st_size != SIZE:
            raise ValueError("local file length differs from the pinned source")
        stream = args.local.open("rb")
    else:
        stream = RangeReader()
    with CopcReader.open(stream) as reader:
        crs=reader.header.parse_crs()
        if crs is None or len(crs.sub_crs_list)!=2 or crs.sub_crs_list[0].to_epsg()!=6347 or crs.sub_crs_list[1].to_epsg()!=5703:
            raise ValueError(f"unexpected COPC CRS: {crs}")
        points=reader.query(bounds=Bounds(lo,hi),resolution=RESOLUTION)
        data=summarize(np.asarray(points.x),np.asarray(points.y),np.asarray(points.z),
                       np.asarray(points.classification),np.asarray(points.withheld))
        data.update(source=URL,source_etag=None if args.local else ETAG,source_size=SIZE,
                    input_mode="local-unverified" if args.local else "verified-http-range",
                    bytes_read=None if args.local else stream.bytes,
                    range_requests=None if args.local else stream.calls,resolution_m=RESOLUTION)
    args.output.write_text(json.dumps(data,indent=2)+"\n")
    print(json.dumps({k:v for k,v in data.items() if k!="grid"},indent=2))


if __name__=="__main__":
    main()
