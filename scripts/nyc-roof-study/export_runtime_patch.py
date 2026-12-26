"""Offline, fail-closed exporter for exactly three approved 2017 roof meshes."""
import argparse
import ctypes as C
import ctypes.util
import gzip
import hashlib
import json
import math
from pathlib import Path

PACK = "row-+01-00.bin"
TILE = "7,4"
ORIGIN = (3584, 2048)
OFFSET, LENGTH = 16757, 28997
PACK_SHA = "2ed5ad348c67aee7fde41b10a3d905e2afe35ade3153b169e47c3e482173e46b"
SLICE_SHA = "20ab9d9840bb7c92f3ab39b1aa4575b212bfc50a7c23922262e0497a0302a4a8"
PREVIEW_SHA = "5c3a15665f1f4116fe8ec743f2b3e87d9564f2b4994cf7b80e3288a38409db30"
# BIN: exact DOITT, exact compact runtime tuple SHA, fine triangle/vertex counts.
MATCHES = {
    1011862: (698069, "3cd511e6ec72baa7b039a3b7dad0d1ac0c7748a951f36283fb5c5869447fa478", 218, 137),
    1011753: (441233, "47d8ed5a446c3cdddd0c0674ff1a62430f8ffded8b4312acc371b86e9b92180e", 84, 63),
    1011855: (814614, "3cc2adc7bf3fc4138e2e44244ea923d65cf9b42608cf56f79a619a94a301fe06", 74, 54),
}
P, I, D, U, B = C.c_void_p, C.c_int, C.c_double, C.c_uint, C.c_char


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def compact(obj):
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=True, allow_nan=False).encode()


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def read_inputs(pack, preview):
    require(len(pack) == 428754 and digest(pack) == PACK_SHA, "pack mismatch")
    chunk = pack[OFFSET:OFFSET + LENGTH]
    require(digest(chunk) == SLICE_SHA, "compressed tile mismatch")
    require(digest(preview) == PREVIEW_SHA, "approved preview mismatch")
    return json.loads(gzip.decompress(chunk)), json.loads(preview)


def selected(tile, preview):
    require(tile.get("id") == TILE and tile.get("v") == 1, "tile identity")
    require(preview.get("schema") == 1, "preview schema")
    roofs = preview["buildings"]
    require(len(roofs) == len(MATCHES) and {r["bin"] for r in roofs} == set(MATCHES),
            "missing, duplicate or unexpected preview BIN")
    for r in sorted(roofs, key=lambda r: r["bin"]):
        bin_id = r["bin"]
        doitt, fingerprint, nt, nv = MATCHES[bin_id]
        unique = [b for b in tile["b"] if b[3] == bin_id]
        require(len(unique) == 1, "missing or duplicate tile BIN")
        b = unique[0]
        require(digest(compact(b)) == fingerprint, "building tuple mismatch")
        h, base, year, _, approx, _ = b
        require(r["doitt_id"] == doitt and year == r["construction_year"] and year <= 2017
                and approx == 0 and abs(base / 10 - r["footprint_base_m"]) <= .051
                and abs(h / 10 - r["footprint_roof_height_m"]) <= .051, "building metadata mismatch")
        yield b, r, fingerprint, nt, nv


# Offline system GEOS C ABI: no Python package or network needed.
# Own all allocated geometries for this short-lived, bounded export; borrowed rings
# and collection components are never destroyed individually.
class Geometry:
    def __enter__(self):
        self.lib = C.CDLL(ctypes.util.find_library("geos_c") or "libgeos_c.so.1")
        sigs = {
            "init": (P, []), "finish": (None, [P]),
            "WKTReader_create": (P, [P]), "WKTReader_destroy": (None, [P, P]),
            "WKTReader_read": (P, [P, P, C.c_char_p]),
            "Geom_destroy": (None, [P, P]), "isValid": (B, [P, P]),
            "Area": (I, [P, P, C.POINTER(D)]), "Covers": (B, [P, P, P]),
            "Intersection": (P, [P, P, P]), "Difference": (P, [P, P, P]),
            "UnaryUnion": (P, [P, P]), "ConstrainedDelaunayTriangulation": (P, [P, P]),
            "GetNumGeometries": (I, [P, P]), "GetGeometryN": (P, [P, P, I]),
            "GeomTypeId": (I, [P, P]), "GetExteriorRing": (P, [P, P]),
            "Geom_getCoordSeq": (P, [P, P]), "CoordSeq_getSize": (I, [P, P, C.POINTER(U)]),
            "CoordSeq_getXY": (I, [P, P, U, C.POINTER(D), C.POINTER(D)]),
        }
        for name, (rs, args) in sigs.items():
            f = getattr(self.lib, f"GEOS{'_' if name in ('init', 'finish') else ''}{name}_r")
            f.restype, f.argtypes = rs, args
            setattr(self, name, f)
        self.ctx = self.init()
        require(self.ctx, "GEOS init failed")
        self.reader = self.WKTReader_create(self.ctx)
        require(self.reader, "GEOS WKT reader failed")
        self.owned = []
        return self

    def __exit__(self, *_):
        for g in reversed(self.owned):
            self.Geom_destroy(self.ctx, g)
        self.WKTReader_destroy(self.ctx, self.reader)
        self.finish(self.ctx)

    def own(self, g):
        require(g, "GEOS operation failed")
        self.owned.append(g)
        return g

    def parse(self, wkt):
        g = self.own(self.WKTReader_read(self.ctx, self.reader, wkt.encode()))
        return g

    def op(self, name, *args):
        return self.own(getattr(self, name)(self.ctx, *args))

    def valid(self, g):
        return self.isValid(self.ctx, g) == b"\x01"

    def covers(self, a, b):
        return self.Covers(self.ctx, a, b) == b"\x01"

    def area(self, g):
        result = D()
        require(self.Area(self.ctx, g, C.byref(result)), "GEOS area failed")
        return result.value

    def triangles(self, g):
        # GEOS CDT returns a collection of triangular polygons (possibly empty).
        n = self.GetNumGeometries(self.ctx, g)
        require(n >= 0, "GEOS collection failed")
        for i in range(n):
            p = self.GetGeometryN(self.ctx, g, i)
            require(p and self.GeomTypeId(self.ctx, p) == 3, "nonpolygon CDT face")
            seq = self.Geom_getCoordSeq(self.ctx, self.GetExteriorRing(self.ctx, p))
            num = U()
            require(seq and self.CoordSeq_getSize(self.ctx, seq, C.byref(num))
                    and num.value == 4, "nontriangle CDT face")
            ring = []
            for j in range(3):
                x, z = D(), D()
                require(self.CoordSeq_getXY(self.ctx, seq, j, C.byref(x), C.byref(z)), "coordinate read")
                ring.append((x.value, z.value))
            yield ring


def polygon(rings):
    def ring(points):
        return "(" + ",".join(f"{x:.12g} {z:.12g}" for x, z in [*points, points[0]]) + ")"
    return "POLYGON(" + ",".join(ring(r) for r in rings) + ")"


def cross(a, b, c):
    return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])


def footprint_rings(raw):
    rings = []
    for r in raw:
        require(len(r) >= 6 and len(r) % 2 == 0 and all(type(v) is int for v in r), "invalid ring")
        points = [(r[i] / 10, r[i+1] / 10) for i in range(0, len(r), 2)]
        if points[0] == points[-1]:
            points.pop()
        require(len(points) == len(set(points)) and len(points) >= 3, "duplicate ring vertex")
        rings.append(points)
    require(rings, "missing exterior")
    return rings


def exclusion():
    theta = math.atan2(24, 112)
    c, s = math.cos(theta), math.sin(theta)
    def transform(x, z):
        return (3778 + (x-18)*c + (z-5)*s - ORIGIN[0],
                2241 - (x-18)*s + (z-5)*c - ORIGIN[1])
    return [polygon([[transform(x, z) for x, z in [(a,b),(d,b),(d,e),(a,e)]]])
            for a, b, d, e in [(0,-14,36,28),(15.7,27.8,20.3,33.3)]]


def measured(r, nt, nv):
    m = r["lod2m"]
    v, f, support = m["vertices"], m["triangles"], m["vertex_support"]
    require(len(v) == len(support) == nv and len(f) == nt, "measured count mismatch")
    require(all(len(p) == 3 and all(math.isfinite(x) for x in p) for p in v), "nonfinite vertex")
    require(all(len(s) == 2 and type(s[0]) is int and s[0] > 0
                and math.isfinite(s[1]) and s[1] >= 0 for s in support), "unsupported vertex")
    local = [[x - ORIGIN[0], y, z - ORIGIN[1]] for x, y, z in v]
    xy = [(p[0], p[2]) for p in local]
    require(len(set(xy)) == nv and all(0 <= x <= 512 and 0 <= z <= 512 for x,z in xy),
            "invalid or duplicate vertex")
    faces = []
    for face in f:
        require(len(face) == 3 and len(set(face)) == 3 and
                all(type(i) is int and 0 <= i < nv for i in face), "invalid face index")
        tri = [xy[i] for i in face]
        require(cross(*tri) == -4 and all(math.dist(tri[i], tri[(i+1)%3]) <= math.sqrt(8)+1e-10
                for i in range(3)), "non-upward, degenerate or unsupported face")
        faces.append(tri)
    require(len({tuple(sorted(f)) for f in f}) == nt and set(i for f in f for i in f) == set(range(nv)),
            "duplicate face or unused vertices")
    require(m["area_m2"] == 2*nt, "measured area mismatch")
    return {"vertices": local, "triangles": f, "vertex_support": support}, faces


def checked_union(g, faces, footprint):
    require(faces, "empty face set")
    total = 0.0
    for face in faces:
        require(all(math.isfinite(v) for p in face for v in p) and cross(*face) < -1e-10,
                "nonfinite, non-upward or degenerate face")
        p = g.parse(polygon([face]))
        require(g.valid(p) and g.covers(footprint, p), "face outside footprint or crossing hole")
        total += g.area(p)
    collection = g.parse("GEOMETRYCOLLECTION(" + ",".join(polygon([face]) for face in faces) + ")")
    union = g.op("UnaryUnion", collection)
    require(g.valid(union) and abs(total-g.area(union)) <= 1e-8, "positive-area face overlap")
    return union, total


def fallback(g, footprint, measured_union, y):
    remainder = g.op("Difference", footprint, measured_union)
    require(g.valid(remainder), "invalid uncovered footprint")
    raw = g.op("ConstrainedDelaunayTriangulation", remainder)
    faces = []
    for p in g.triangles(raw):
        if cross(*p) > 0:
            p[1], p[2] = p[2], p[1]
        # Canonical face order and start vertex, not a coordinate perturbation.
        k = p.index(min(p))
        faces.append(p[k:] + p[:k])
    faces.sort()
    union, area = checked_union(g, faces, footprint)
    require(g.area(g.op("Intersection", measured_union, union)) <= 1e-8, "fallback overlays measured surface")
    tolerance = max(1e-5, 1e-7*g.area(footprint))
    require(abs(area-g.area(remainder)) <= tolerance and
            g.area(g.op("Difference", remainder, union)) <= tolerance,
            "uncovered cap area not conserved")
    verts = sorted({p for f in faces for p in f})
    indices = {p: i for i, p in enumerate(verts)}
    return {"vertices": [[x,y,z] for x,z in verts],
            "triangles": [[indices[p] for p in f] for f in faces]}, area


def export(tile, preview):
    buildings = []
    with Geometry() as g:
        excluded = [g.parse(x) for x in exclusion()]
        previous = []
        for b, r, fingerprint, nt, nv in selected(tile, preview):
            h, base, year, bin_id, approx, raw = b
            footprint = g.parse(polygon(footprint_rings(raw)))
            require(g.valid(footprint) and g.area(footprint) > 0, "invalid footprint")
            require(all(g.area(g.op("Intersection", footprint, other)) <= 1e-8
                        for other in [*excluded, *previous]), "parcel or building overlap")
            previous.append(footprint)
            mesh, faces = measured(r, nt, nv)
            union, area = checked_union(g, faces, footprint)
            cap_y = (base+h)/10
            cap, cap_area = fallback(g, footprint, union, cap_y)
            full_area = g.area(footprint)
            require(abs(full_area-area-cap_area) <= max(1e-5, 1e-7*full_area), "area not conserved")
            buildings.append({"bin": bin_id, "doittId": r["doitt_id"], "tupleSha256": fingerprint,
                              "baseDm": base, "heightDm": h, "year": year, "approx": approx,
                              "measured": mesh, "fallback": cap,
                              "areaM2": {"footprint": round(full_area, 8), "measured": round(area, 8),
                                         "fallback": round(cap_area, 8)}})
    require(len(buildings) == 3, "three building matches required")
    return {"schema": 1, "tileId": TILE, "tileOriginM": list(ORIGIN),
            "coordinateSystem": "tile-local x/east,z/south metres; y NAVD88 metres",
            "source": {"pack": PACK, "offset": OFFSET, "length": LENGTH, "packSha256": PACK_SHA,
                       "compressedSha256": SLICE_SHA, "previewSha256": PREVIEW_SHA,
                       "surveyYear": 2017, "footprintSha256": preview["source"]["footprint_sha256"]},
            "buildings": buildings}


def generate(pack, preview):
    raw = compact(export(*read_inputs(pack, preview))) + b"\n"
    require(len(raw) <= 80000, "output exceeds 80 KB")
    return raw


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pack", type=Path)
    parser.add_argument("preview", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.write_bytes(generate(args.pack.read_bytes(), args.preview.read_bytes()))
