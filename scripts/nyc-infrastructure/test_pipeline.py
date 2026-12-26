"""Focused synthetic geometry and full pinned release replay."""

import gzip
import tempfile
import unittest
from pathlib import Path

import shapely as s

from build import build, compress, local_shapes
from gate import route
from inputs import (
    DATA,
    INV,
    SPAWN,
    check_grid,
    estate,
    height,
    origin,
    polygon,
    project,
    tile_id,
    verified,
)
from network import (
    BUILDING,
    OFF_LAND,
    WATER,
    clearance,
    junctions,
    node_map,
    peak_grade,
    ports,
)


def street(i, a, b, level=13, status="2"):
    return dict(
        objectid=str(i),
        rw_type="1",
        status=status,
        from_level_code=str(level),
        to_level_code=str(level),
        the_geom=dict(type="MultiLineString", coordinates=[[a, b]]),
    )


class Checks(unittest.TestCase):
    def test_frame(self):
        self.assertEqual(tile_id(-0.01, -512), "-1,-1")
        self.assertEqual(origin("7,4"), (3584, 2048))
        lon, lat = INV.transform(580000 + SPAWN[0], 4512000 - SPAWN[1])
        self.assertAlmostEqual(lon, -74.0077591, 6)
        self.assertAlmostEqual(lat, 40.7342609, 6)
        self.assertEqual(estate(18, 5), (3778, 2241))
        with self.assertRaises(ValueError):
            project(street(1, [40.735, -74], [40.736, -74]))

    def test_grade_boundaries(self):
        grid = [0] * 289
        grid[18] = 160
        self.assertEqual(height(grid, 16, 8), 4)
        self.assertEqual(height(grid, 8, 16), 4)
        self.assertAlmostEqual(peak_grade(s.LineString([(0, 16), (64, 16)]), {"0,0": {"grid": grid}}), 0.5)
        self.assertIsNone(peak_grade(s.LineString([(0, 16), (520, 16)]), {"0,0": {"grid": grid}}))
        seams = {}
        check_grid(grid, (0, 0), seams)
        grid[0] = 1
        with self.assertRaisesRegex(ValueError, "crack"):
            check_grid(grid, (512, 0), seams)

    def test_no_invented_turn(self):
        a, b, c = [-74.009, 40.73], [-74.008, 40.73], [-74.007, 40.73]
        first = street(11, a, b)
        rows = [first, street(12, b, c, 17), street(13, b, c, status="5")]
        graph = junctions(rows)
        self.assertEqual((graph["components"], graph["skipped"], graph["grade_separated_xy"]), (2, 1, 1))
        self.assertNotEqual(node_map(rows)[11][1], node_map(rows)[12][0])
        self.assertEqual(junctions([first, street(12, b, c)])["components"], 1)
        self.assertEqual(ports([11, 0, 0, 0, 13, 13, None, 1], [0, 0, 5, 5], (0, 0), node_map(rows)), [0, 0])

    def test_seams_and_holes(self):
        block = s.box(500, 20, 550, 60).difference(s.box(520, 30, 540, 40))
        tree = s.STRtree([block])
        a, n = local_shapes(tree, (0, 0))
        b, m = local_shapes(tree, (512, 0))
        self.assertEqual(n + m, 0)
        self.assertEqual(len(b[0][1]), 2)
        for result, border in ((a, 51200), (b, 0)):
            r = result[0][1][0]
            self.assertEqual({y for x, y in zip(r[::2], r[1::2]) if x == border}, {2000, 6000})
        self.assertFalse(polygon([[0, 0, 10, 10, 0, 10, 10, 0]], (0, 0)).is_valid)

    def test_swept_barriers(self):
        g = s.LineString([(0, 0), (10, 0)])
        land = s.box(-1, -1, 9, 1)
        tree = s.STRtree([s.box(3, 0.3, 4, 0.5)])
        river = s.STRtree([s.box(5, -1, 6, 1)])
        self.assertEqual(clearance(g, land, tree, river), BUILDING | WATER | OFF_LAND)
        self.assertIsNone(route(s.box(-1, -2, 11, 2).difference(s.box(5, -3, 5.01, 3)), (0, 0), (10, 0)))

    def test_tamper(self):
        with self.assertRaises(ValueError):
            verified(DATA / "sources.json", "0" * 64)
        self.assertEqual(gzip.decompress(compress(b"abc")), b"abc")

    def test_full_replay(self):
        with tempfile.TemporaryDirectory() as tmp:
            expected = DATA / "v1"
            build(Path(tmp))
            self.assertEqual(
                sorted(p.name for p in expected.iterdir()), sorted(p.name for p in Path(tmp).iterdir())
            )
            for p in expected.iterdir():
                self.assertEqual(p.read_bytes(), (Path(tmp) / p.name).read_bytes(), p.name)


if __name__ == "__main__":
    unittest.main()
