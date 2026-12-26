import copy
import json
from pathlib import Path
import tempfile
import unittest
from m1_roofs import ROOT, RANGES, ExactCache, select_candidates, partition, load_pins

class RoofTests(unittest.TestCase):
    def test_source_range_budget_and_rejection(self):
        self.assertEqual(len(RANGES),11)
        self.assertEqual(sum(r[1] for r in RANGES),11742006)
        with tempfile.TemporaryDirectory() as d:
            cache=ExactCache(d)
            with self.assertRaisesRegex(ValueError,"sequence"):
                cache.read(2)
            path=Path(d)/"0-227.bin"
            path.write_bytes(b"0"*227)
            with self.assertRaisesRegex(ValueError,"changed"):
                cache.read(227)

    def test_rank_scope_stable(self):
        _,_,typ=load_pins(ROOT)
        a=select_candidates(typ)
        self.assertEqual(len(a),12)
        self.assertEqual(a,select_candidates(dict(typ,records=list(reversed(typ["records"])))))
        self.assertTrue(all(r["confidence"]=="unique_single_building_lot" and r["tileYear"]<=2017 for r in a))
        dup=copy.deepcopy(typ)
        dup["records"][1]=dup["records"][0]
        with self.assertRaises(ValueError):
            select_candidates(dup)

    def test_hole_and_nonoverlap_partition(self):
        b=[100,50,1900,123,0,[[0,0,120,0,120,120,0,120],[40,40,40,80,80,80,80,40]]]
        measured={"vertices":[[3585,15.1,2049],[3585,15.0,2051],[3587,15.2,2049]],
                  "triangles":[[0,1,2]],"vertex_support":[[6,.1],[8,.1],[9,.2]]}
        roof={"lod2m":measured,"lod4m":measured}
        lod=partition(b,roof)
        self.assertAlmostEqual(lod["lod2m"]["measuredAreaM2"],2)
        self.assertAlmostEqual(lod["lod2m"]["fallbackAreaM2"],126)
        self.assertTrue(all(v[1]==15 for v in lod["lod2m"]["fallback"]["vertices"]))
        bad=copy.deepcopy(roof);bad["lod2m"]["vertex_support"][0][0]=5
        with self.assertRaisesRegex(ValueError,"support"):
            partition(b,bad)

    def test_checkpoint_no_fake_surfaces(self):
        p=json.loads((ROOT/"offline/nyc-building-detail/m1-roofs.json").read_bytes())
        self.assertEqual(p["acceptedBins"],[])
        self.assertEqual(len(p["candidateBins"]),12)
        self.assertEqual(len(p["records"]),20)
        self.assertTrue(all(r["status"]=="unknown" and r["reason"] for r in p["records"]))
        self.assertEqual(p["priorMeasuredBins"],[1011753,1011855,1011862])

if __name__=="__main__":
    unittest.main()
