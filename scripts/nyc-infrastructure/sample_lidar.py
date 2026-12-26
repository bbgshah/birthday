"""Optional historical spot check. No download during builds or tests."""

import json
from collections import defaultdict
from hashlib import sha256
from pathlib import Path

import numpy as np
import requests
from laspy.copc import Bounds, CopcReader

BASE = "https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/laz/geoid18/9306/"
# Entity, length, centre in EPSG:6347, LAS class (2 ground, 17 bridge deck).
SITES = {
    "980205": ("b5724365e1c0e084ece1ccbba90f6fe4-8", 62866214, 583780, 4509740, 2),
    "982197": ("1a550dcfc112a95ced868b7f32477cb6-14", 109312579, 584300, 4507060, 17),
    "982195": ("6d9fbc1716413aba646dda2fb13986ea-6", 43991904, 584575, 4506780, 17),
    "985195": ("73f2c21f5108f7cdda8b50788502ce75-5", 40811079, 584780, 4506580, 17),
}


class Source:
    def __init__(self, key):
        self.url = BASE + f"20170504_{key}.copc.laz"
        self.tag, self.size = SITES[key][:2]
        self.pos = self.total = self.calls = 0
        self.digest = sha256()
        self.session = requests.Session()

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        if whence or not 0 <= offset <= self.size:
            raise ValueError("COPC seek")
        self.pos = offset
        return offset

    def read(self, n):
        if not n:
            return b""
        if n < 0 or self.calls >= 90 or self.total + n > 4_000_000 or self.pos + n > self.size:
            raise ValueError(f"range budget {self.total} + {n}")
        span = f"{self.pos}-{self.pos + n - 1}"
        headers = {"Range": "bytes=" + span, "If-Match": f'"{self.tag}"', "Accept-Encoding": "identity"}
        with self.session.get(self.url, headers=headers, stream=True, timeout=25) as r:
            if (
                r.status_code != 206
                or r.headers.get("Content-Range") != f"bytes {span}/{self.size}"
                or r.headers.get("ETag") != headers["If-Match"]
            ):
                raise ValueError(f"unverified response {r.status_code} for {span}")
            data = r.raw.read(n + 1)
            if len(data) != n:
                raise ValueError("range length")
        self.pos += n
        self.total += n
        self.calls += 1
        self.digest.update(span.encode() + b"\n" + data)
        return data


def sample(key):
    src = Source(key)
    _, _, x, y, code = SITES[key]
    reader = CopcReader(src)
    if reader.header.parse_crs().to_2d().to_epsg() != 6347:
        raise ValueError("wrong horizontal datum")
    centre = np.array([x, y])
    points = reader.query(
        bounds=Bounds(centre - 55, centre + 55), resolution={"980205": 4.5, "982197": 8.0}.get(key, 2.5)
    )
    keep = (points.classification == code) & (points.withheld == 0)
    bins = defaultdict(list)
    step = 20 if code == 2 else 10
    for e, n, h in zip(points.x[keep], points.y[keep], points.z[keep]):
        bins[int(e // step) * step + step // 2, int(n // step) * step + step // 2].append(h)
    cells = [
        [e, n, len(z), *np.rint(np.percentile(z, [10, 50, 90]) * 100).astype(int).tolist()]
        for (e, n), z in sorted(bins.items())
        if len(z) >= 5
    ]
    result = dict(
        url=src.url,
        etag=src.tag,
        bytes=src.total,
        requests=src.calls,
        range_sha256=src.digest.hexdigest(),
        las_class=code,
        cells=cells,
    )
    print(key, len(cells), src.total, src.calls, flush=True)
    return result


if __name__ == "__main__":
    import sys

    for key in sys.argv[1:] or SITES:
        Path(key + ".json").write_text(json.dumps(sample(key), separators=(",", ":")) + "\n")
