import json
import tempfile
import unittest
from pathlib import Path

import numpy as np
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
import mesh


def cells(width=5,height=5):
    return {(i,j):(20.,8,.1) for i in range(width) for j in range(height)}


def face_polygons(m):
    return [Polygon([(m["vertices"][i][0],m["vertices"][i][2]) for i in f])
            for f in m["triangles"]]


class GridTests(unittest.TestCase):
    def test_square_mesh_and_coarse_subset(self):
        g=box(0,0,10,10);c=cells()
        fine=mesh.grid_mesh(c,g);coarse=mesh.grid_mesh(c,g,2)
        self.assertEqual(len(fine["triangles"]),32)
        self.assertEqual(len(coarse["triangles"]),8)
        self.assertEqual(fine["area_m2"],64)
        self.assertEqual(coarse["area_m2"],64)
        self.assertEqual(set(map(tuple,coarse["vertices"]))-set(map(tuple,fine["vertices"])),set())

    def test_hole_not_bridged_by_coarse(self):
        c=cells();del c[1,1]
        fine=mesh.grid_mesh(c,box(0,0,10,10));coarse=mesh.grid_mesh(c,box(0,0,10,10),2)
        self.assertEqual(len(coarse["triangles"]),6)
        self.assertTrue(unary_union(face_polygons(fine)).covers(unary_union(face_polygons(coarse))))

    def test_footprint_and_hole_clip(self):
        g=Polygon([(0,0),(10,0),(10,10),(0,10)],holes=[[(4,4),(6,4),(6,6),(4,6)]])
        m=mesh.grid_mesh(cells(),g)
        self.assertTrue(m["triangles"])
        self.assertTrue(all(g.covers(t) for t in face_polygons(m)))

    def test_no_steep_quad(self):
        c=cells(2,2);c[0,1]=(50,8,.1)
        self.assertFalse(mesh.grid_mesh(c,box(0,0,4,4))["triangles"])

    def test_deterministic_order_and_winding(self):
        c=cells()
        a=mesh.grid_mesh(c,box(0,0,10,10))
        b=mesh.grid_mesh(dict(reversed(list(c.items()))),box(0,0,10,10))
        self.assertEqual(a,b)
        for face in a["triangles"]:
            v=np.array([a["vertices"][i] for i in face])
            self.assertGreater(np.cross(v[1]-v[0],v[2]-v[0])[1],0)

    def test_plane_rejects_outlier_and_insufficient(self):
        c=cells();c[2,2]=(29,8,.1)
        kept,stats=mesh.robust_plane(c,20)
        self.assertEqual(len(kept),24)
        self.assertNotIn((2,2),kept)
        self.assertEqual(stats["rms_residual_m"],0)
        self.assertEqual(mesh.robust_plane(cells(2,2),20),({},None))

    def test_vegetation_and_withheld_rejection(self):
        x=np.full(25,1.1);z=x.copy()
        h=np.array([20]*8+[30]*8+[20]*9,dtype=float)
        cls=np.array([1]*16+[2]*3+[1]*6)
        withheld=np.array([0]*19+[1]*3+[0]*3)
        returns=np.array([1]*22+[2]*3)
        p={"x":x,"z":z,"h":h,"cls":cls,"withheld":withheld,
           "returns":returns,"return_num":np.ones(25)}
        c,n=mesh.cell_support(p,box(0,0,4,4),2,18)
        self.assertEqual(n,8)
        self.assertEqual(c,{(0,0):(20.0,8,0.0)})
        # Large vertical spread within a cell is rejected, not flattened.
        p["h"][:8]=[17,17,18,19,20,20,21,21]
        c,_=mesh.cell_support(p,box(0,0,4,4),2,18)
        self.assertFalse(c)

    def test_snapshot_hash_fail_closed(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"f.json";p.write_text('{"type":"FeatureCollection","features":[]}')
            with self.assertRaises(ValueError):
                mesh.read_footprints(p)


class PreviewTests(unittest.TestCase):
    def test_verified_preview_structure(self):
        p=Path(__file__).with_name("mesh-preview.json")
        raw=p.read_bytes();self.assertLessEqual(len(raw),mesh.MAX_OUTPUT)
        d=json.loads(raw)
        self.assertEqual(d["source"]["footprint_sha256"],mesh.FOOTPRINT_SHA)
        self.assertLess(d["source"]["range_bytes"],18_000_000)
        self.assertEqual(len(d["buildings"]),3)
        polys=[]
        for b in d["buildings"]:
            g=mesh.project_geometry(b["footprint_geojson"])
            self.assertFalse(g.intersects(mesh.EXCLUSION))
            self.assertTrue(g.is_valid)
            inner=g.buffer(-mesh.MARGIN)
            fine,coarse=b["lod2m"],b["lod4m"]
            self.assertGreater(len(fine["triangles"]),len(coarse["triangles"]))
            self.assertTrue(b["ground_check"]["points"]>=20)
            self.assertLessEqual(abs(b["ground_check"]["difference_from_footprint_base_m"]),2)
            self.assertGreaterEqual(b["fine_coverage_of_inset"],.3)
            for lod in (fine,coarse):
                self.assertEqual(len(lod["vertex_support"]),len(lod["vertices"]))
                self.assertTrue(all(n>=6 and spread<=.85 for n,spread in lod["vertex_support"]))
                for f in lod["triangles"]:
                    self.assertEqual(len(set(f)),3)
                    self.assertTrue(all(0<=i<len(lod["vertices"]) for i in f))
                    v=np.array([lod["vertices"][i] for i in f])
                    self.assertTrue(np.isfinite(v).all())
                    self.assertGreater(np.cross(v[1]-v[0],v[2]-v[0])[1],0)
                face=face_polygons(lod)
                self.assertTrue(all(inner.covers(t) for t in face))
                union=unary_union(face)
                self.assertAlmostEqual(sum(t.area for t in face),union.area,places=6)
                self.assertAlmostEqual(union.area,lod["area_m2"],places=6)
            self.assertTrue(unary_union(face_polygons(fine)).covers(unary_union(face_polygons(coarse))))
            polys.append(unary_union(face_polygons(fine)))
        for i,a in enumerate(polys):
            for b in polys[i+1:]:
                self.assertEqual(a.intersection(b).area,0)


if __name__=="__main__":
    unittest.main()
