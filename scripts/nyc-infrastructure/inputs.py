"""Read only pinned inputs. Coordinates here are metres east and SOUTH."""

import hashlib
import json
import lzma
import math
import sys
from collections import Counter
from pathlib import Path

import numpy as np
import shapely as s
from pyproj import Transformer
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "offline/nyc-infrastructure"
BASE = ROOT / "public/nyc-data"
SIZE = 512
STEP = 32
ORIGIN = (580000, 4512000)
TR = Transformer.from_crs(4326, 32618, always_xy=True)
INV = Transformer.from_crs(32618, 4326, always_xy=True)
ANGLE = math.atan2(24, 112)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def compact(value):
    return json.dumps(value, sort_keys=True, allow_nan=False, separators=(",", ":")).encode()


def verified(path, digest):
    raw = path.read_bytes()
    require(sha(raw) == digest, f"input changed: {path}")
    return raw


def read():
    pins = json.loads((DATA / "sources.json").read_bytes())
    for path, digest in pins["inputs"].items():
        verified(ROOT / path, digest)
    # Reuse the read-only game reader, including exact contiguous byte-range checks.
    sys.path.insert(0, str(ROOT / "scripts/nyc-manhattan-building-detail"))
    import inventory

    manifest, raw, bins, _ = inventory.load_map(ROOT)
    require(manifest["unit"] == "decimetres" and manifest["gridStep"] == STEP, "units")
    site = manifest["site"]
    require([site[k] for k in ("x", "z", "y", "theta")] == [3778, 2241, 4.9, ANGLE], "site")
    tiles = {tid: t for tid, (_, t) in raw.items()}
    detail = json.loads((ROOT / "offline/nyc-building-detail/coverage-manifest.json").read_bytes())
    patches = json.loads((ROOT / "scripts/nyc-roof-study/roof-runtime-patch-preview.json").read_bytes())
    require(detail["partCount"] == sum(bins.values()) and set(detail["tiles"]) == set(tiles), "sidecar")
    tuples = {inventory.tuple_hash(b) for b in tiles[patches["tileId"]]["b"]}
    require(all(b["tupleSha256"] in tuples for b in patches["buildings"]), "roof anchors")
    source = {}
    for name, digest in pins["archives"].items():
        payload = verified(DATA / name, digest)
        if name == "lidar.json":
            source["lidar"] = json.loads(payload)
            continue
        block = lzma.decompress(payload, memlimit=64 << 20)
        for key, spec in pins["sources"].items():
            if spec["archive"] != name:
                continue
            start = spec["offset"]
            data = block[start : start + spec["bytes"]]
            require(sha(data) == spec["sha256"], key)
            source[key] = json.loads(data)
            require(len(source[key]) == spec["records"], key)
    return manifest, tiles, source, len(patches["buildings"])


def origin(tid):
    x, z = map(int, tid.split(","))
    return x * SIZE, z * SIZE


def tile_id(x, z):
    return f"{math.floor(x / SIZE)},{math.floor(z / SIZE)}"


def estate(x, z):
    c, a = math.cos(ANGLE), math.sin(ANGLE)
    return 3778 + (x - 18) * c + (z - 5) * a, 2241 - (x - 18) * a + (z - 5) * c


SPAWN = estate(18, 33)
LOT = s.Polygon([estate(x, z) for x, z in [(0, -14), (36, -14), (36, 28), (0, 28)]])
APRON = s.Polygon([estate(x, z) for x, z in [(15.8, 28), (20.2, 28), (20.2, 33), (15.8, 33)]])


def project(record):
    g = shape(record.get("the_geom") or record["multipolygon"])
    x, y, xx, yy = g.bounds
    require(-74.3 < x <= xx < -73.6 and 40.4 < y <= yy < 41 and g.is_valid, "bad NYC geometry")

    if g.geom_type == "Point":
        e, n = TR.transform(g.x, g.y, errcheck=True)
        return s.Point(e - ORIGIN[0], ORIGIN[1] - n)

    def transform(lon, lat):
        e, n = TR.transform(lon, lat, errcheck=True)
        return e - ORIGIN[0], ORIGIN[1] - n

    return s.transform(g, transform, interleaved=False)


def coords(r, o):
    require(len(r) >= 4 and len(r) % 2 == 0 and all(type(x) is int for x in r), "dm coordinates")
    return [(o[0] + x / 10, o[1] + z / 10) for x, z in zip(r[::2], r[1::2])]


def polygon(rings, o):
    require(rings and all(len(r) >= 6 for r in rings), "ring length")
    outer, *holes = [coords(r, o) for r in rings]
    return s.Polygon(outer, holes)


def height(grid, x, z):
    require(0 <= x <= SIZE and 0 <= z <= SIZE, "outside tile")
    i, j = min(15, int(x // STEP)), min(15, int(z // STEP))
    u, v = x / STEP - i, z / STEP - j
    k = j * 17 + i
    a, b, c, d = (grid[k + l] / 10 for l in (0, 1, 18, 17))
    return a + (b - a) * u + (c - b) * v if u >= v else a + (c - d) * u + (d - a) * v


def terrain(tiles, x, z):
    tid = tile_id(x, z)
    a, b = origin(tid)
    return height(tiles[tid]["grid"], x - a, z - b) if tid in tiles else None


def check_grid(grid, o, seams):
    require(len(grid) == 289 and all(type(h) == int and -80 <= h <= 1000 for h in grid), "grid")
    for i, h in enumerate(grid):
        x, z = i % 17, i // 17
        if x in (0, 16) or z in (0, 16):
            key = o[0] + x * STEP, o[1] + z * STEP
            require(seams.setdefault(key, h) == h, "terrain crack")
    g = np.reshape(grid, (17, 17))
    a, b, c, d = g[:-1, :-1], g[:-1, 1:], g[1:, 1:], g[1:, :-1]
    return np.maximum(np.hypot(b - a, c - b), np.hypot(c - d, d - a)) / 320


def layers(tiles):
    """Never discard invalid obstacles. Bound them above, land below."""
    from inventory import validate_poly

    counts, invalid, seams = Counter(), Counter(), {}
    obstacles, buildings, result = [], {}, {}
    for tid, t in tiles.items():
        o = x, z = origin(tid)
        for b in t["b"]:
            g = polygon(b[5], o)
            if not validate_poly(b[5])[0] or not g.is_valid:
                invalid["b"] += 1
                g = g.envelope
            obstacles.append(g)
            buildings[b[3]] = g
        counts["b"] += len(t["b"])
        counts["trees"] += len(t["trees"])
        slopes = check_grid(t["grid"], o, seams)
        idx = t["land"]
        require(len(set(idx)) == len(idx) and all(0 <= i < 256 for i in idx), "mask")
        masks = [
            s.box(x + i % 16 * 32, z + i // 16 * 32, x + i % 16 * 32 + 32, z + i // 16 * 32 + 32) for i in idx
        ]
        layer = {"slopes": slopes}
        for name in ("coast", "roads", "walk", "path", "parks"):
            features = []
            for rings in t[name]:
                require(all(0 <= v <= 5120 for r in rings for v in r), "polygon outside tile")
                g = polygon(rings, o)
                if not g.is_valid:
                    invalid[name] += 1
                    features.extend(
                        p for p in s.get_parts(s.make_valid(g)) if p.geom_type in ("Polygon", "MultiPolygon")
                    )
                else:
                    features.append(g)
            layer[name] = features
            counts[name] += len(t[name])
        layer["land"] = s.union_all(masks + layer["coast"])
        result[tid] = layer
    return result, s.STRtree(obstacles), buildings, counts, invalid


def nearby(tree, geom):
    return tree.geometries.take(tree.query(geom, predicate="intersects"))


def overlap_stats(tree, geometries):
    if not geometries:
        return 0, 0
    a, b = tree.query(geometries, predicate="intersects")
    areas = s.area(s.intersection(np.take(geometries, a), tree.geometries.take(b)))
    return int(np.count_nonzero(areas > 0.01)), float(areas[areas > 0.01].sum())
