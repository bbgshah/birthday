"""Runtime-ready sidecar tests against the exact committed offline fixtures."""
import copy
import json
import math
from pathlib import Path
import unittest

from export_runtime_patch import (
    Geometry, MATCHES, ORIGIN, PACK, PACK_SHA, PREVIEW_SHA, TILE, SLICE_SHA,
    checked_union, compact, cross, digest, exclusion, export, fallback,
    footprint_rings, generate, measured, polygon, read_inputs, selected,
)

HERE = Path(__file__).resolve().parent
PACK_PATH = HERE.parents[1] / "public" / "nyc-data" / PACK


class PatchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pack = PACK_PATH.read_bytes()
        cls.preview_bytes = (HERE / "mesh-preview.json").read_bytes()
        cls.tile, cls.preview = read_inputs(cls.pack, cls.preview_bytes)
        cls.output = json.loads(generate(cls.pack, cls.preview_bytes))

    def test_pinned_sources(self):
        self.assertEqual(digest(self.pack), PACK_SHA)
        self.assertEqual(digest(self.pack[16757:45754]), SLICE_SHA)
        self.assertEqual(digest(self.preview_bytes), PREVIEW_SHA)
        for input_a, input_b in [(self.pack[:-1], self.preview_bytes),
                                 (self.pack, self.preview_bytes + b" ")]:
            with self.assertRaises(ValueError):
                read_inputs(input_a, input_b)

    def test_tile_id_and_version_fail_closed(self):
        for key, value in [("id", "7,5"), ("v", 2)]:
            t = copy.deepcopy(self.tile)
            t[key] = value
            with self.assertRaisesRegex(ValueError, "tile identity"):
                list(selected(t, self.preview))

    def test_duplicate_missing_and_altered_tuples(self):
        bin_id = 1011862
        for action in ("duplicate", "missing", "alter"):
            t = copy.deepcopy(self.tile)
            b = next(b for b in t["b"] if b[3] == bin_id)
            if action == "duplicate":
                t["b"].append(b)
            elif action == "missing":
                t["b"].remove(b)
            else:
                b[5][0][0] += 1
            with self.assertRaises(ValueError):
                list(selected(t, self.preview))

    def test_duplicate_missing_and_wrong_preview_matches(self):
        for action in ("duplicate", "missing", "wrong_bin", "wrong_doitt", "year"):
            p = copy.deepcopy(self.preview)
            if action == "duplicate":
                p["buildings"][1] = p["buildings"][0]
            elif action == "missing":
                p["buildings"].pop()
            else:
                key = {"wrong_bin": "bin", "wrong_doitt": "doitt_id", "year": "construction_year"}[action]
                p["buildings"][0][key] += 1
            with self.assertRaises(ValueError):
                list(selected(self.tile, p))

    def test_exact_measured_faces_and_support(self):
        self.assertEqual(self.output["schema"], 1)
        self.assertEqual(self.output["tileId"], TILE)
        self.assertEqual(self.output["tileOriginM"], list(ORIGIN))
        roofs = {r["bin"]: r["lod2m"] for r in self.preview["buildings"]}
        self.assertEqual({b["bin"] for b in self.output["buildings"]}, set(MATCHES))
        total = 0
        for b in self.output["buildings"]:
            m = b["measured"]
            r = roofs[b["bin"]]
            self.assertEqual(m["vertices"], [[x-3584,y,z-2048] for x,y,z in r["vertices"]])
            self.assertEqual(m["triangles"], r["triangles"])
            self.assertEqual(m["vertex_support"], r["vertex_support"])
            self.assertEqual(b["tupleSha256"], MATCHES[b["bin"]][1])
            self.assertEqual(b["doittId"], MATCHES[b["bin"]][0])
            total += len(m["triangles"])
        self.assertEqual(total, 376)

    def test_all_faces_partition_footprint_and_flat_cap(self):
        with Geometry() as g:
            previous = []
            for b in self.output["buildings"]:
                raw = next(t for t in self.tile["b"] if t[3] == b["bin"])
                footprint = g.parse(polygon(footprint_rings(raw[5])))
                for other in [*previous, *(g.parse(p) for p in exclusion())]:
                    self.assertLessEqual(g.area(g.op("Intersection", footprint, other)), 1e-8)
                previous.append(footprint)
                unions = []
                areas = []
                for key in ("measured", "fallback"):
                    mesh = b[key]
                    vs = mesh["vertices"]
                    if key == "fallback":
                        self.assertTrue(all(q[1] == (b["baseDm"]+b["heightDm"])/10 for q in vs))
                    faces = [[(vs[i][0],vs[i][2]) for i in f] for f in mesh["triangles"]]
                    self.assertTrue(all(cross(*f) < 0 for f in faces))
                    u, area = checked_union(g, faces, footprint)
                    unions.append(u)
                    areas.append(area)
                self.assertLessEqual(g.area(g.op("Intersection", *unions)), 1e-8)
                self.assertAlmostEqual(sum(areas), g.area(footprint), places=6)
                self.assertAlmostEqual(areas[0], b["areaM2"]["measured"], places=7)
                self.assertAlmostEqual(areas[1], b["areaM2"]["fallback"], places=7)

    def test_hole_is_preserved(self):
        with Geometry() as g:
            rings = [[(0,0),(12,0),(12,12),(0,12)], [(4,4),(4,8),(8,8),(8,4)]]
            foot = g.parse(polygon(rings))
            support, area = checked_union(g, [[(1,1),(1,3),(3,1)]], foot)
            cap, cap_area = fallback(g, foot, support, 8.0)
            self.assertAlmostEqual(area + cap_area, 128.0)
            vs = cap["vertices"]
            faces = [[(vs[i][0],vs[i][2]) for i in f] for f in cap["triangles"]]
            union, _ = checked_union(g, faces, foot)
            hole = g.parse(polygon([rings[1]]))
            self.assertEqual(g.area(g.op("Intersection", union, hole)), 0)
            with self.assertRaisesRegex(ValueError, "outside footprint"):
                checked_union(g, [[(3,3),(3,9),(9,3)]], foot)

    def test_reject_overlap_degenerate_nonfinite_and_outside(self):
        with Geometry() as g:
            foot = g.parse(polygon([[(0,0),(8,0),(8,8),(0,8)]]))
            valid = [(1,1),(1,5),(5,1)]
            for faces in [[valid,valid], [valid,[(2,2),(2,5),(5,2)]],
                          [[(1,1),(1,2),(1,3)]], [[(1,1),(1,3),(math.nan,2)]],
                          [[(7,7),(7,9),(9,7)]]]:
                with self.assertRaises(ValueError):
                    checked_union(g, faces, foot)

    def test_reject_bad_measured_support_and_faces(self):
        source = self.preview["buildings"][0]
        nt, nv = MATCHES[source["bin"]][2:]
        for action in ("nonfinite", "support", "degenerate", "bad_index", "reverse", "bridge", "overlap"):
            r = copy.deepcopy(source)
            m = r["lod2m"]
            if action == "nonfinite":
                m["vertices"][0][1] = math.inf
            elif action == "support":
                m["vertex_support"][0][0] = 0
            elif action == "degenerate":
                m["triangles"][0][0] = m["triangles"][0][1]
            elif action == "bad_index":
                m["triangles"][0][0] = nv
            elif action == "reverse":
                m["triangles"][0].reverse()
            elif action == "bridge":
                m["vertices"][m["triangles"][0][0]][0] += 10
            else:
                m["triangles"][1] = m["triangles"][0].copy()
            with self.assertRaises(ValueError, msg=action):
                measured(r, nt, nv)

    def test_deterministic_committed_preview(self):
        one = generate(self.pack, self.preview_bytes)
        two = generate(self.pack, self.preview_bytes)
        self.assertEqual(one, two)
        self.assertEqual(one, (HERE / "roof-runtime-patch-preview.json").read_bytes())
        self.assertLessEqual(len(one), 80000)
        self.assertEqual(one, compact(export(self.tile, self.preview)) + b"\n")


if __name__ == "__main__":
    unittest.main()
