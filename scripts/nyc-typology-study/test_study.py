"""Synthetic edge cases and exact offline public-data replay."""
import copy
from collections import Counter
import json
from pathlib import Path
import tempfile
import unittest

from study import INPUTS, SOURCE_SPECS, bbl, build, git_blob, join, read_game, select, sha, uint

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PREVIEW = HERE / "typology-preview.json"


def fixture():
    candidate = {"bin": 1000001, "tileYear": 1900, "tileApprox": 0,
                 "distanceM": 30, "tupleSha256": "0"*64}
    foot = {"bin":"1000001", "doitt_id":"1", "base_bbl":"1000000001",
            "mappluto_bbl":"1000000001", "construction_year":"1900",
            "last_status_type":"Constructed", "last_edited_date":"2020-01-01T00:00:00Z"}
    lot = {"bbl":"1000000001.00000000", "bldgclass":"A4", "landuse":"1",
           "numbldgs":"1", "yearbuilt":"1900", "version":"26v3"}
    return [candidate], [foot], [lot]


class SyntheticTests(unittest.TestCase):
    def test_normalization_without_float_rounding(self):
        self.assertEqual(bbl("1000000001.00000000"), "1000000001")
        self.assertEqual(bbl(1000000001), "1000000001")
        for value in ("1.000000001e9", "1000000001.00000001", "2000000001", None, "bad", True):
            self.assertIsNone(bbl(value))
        self.assertEqual(uint("02"), 2)

    def test_exact_join(self):
        r = join(*fixture())[0]
        self.assertEqual(r["typology"], "one_two_family")
        self.assertEqual(r["confidence"], "unique_single_building_lot")
        self.assertEqual(r["plutoLandUse"], "01")
        self.assertIsNone(r["reason"])

    def test_missing_duplicate_footprints_or_pluto(self):
        for which in (1,2):
            for variant in ("missing","duplicate"):
                args = list(fixture())
                args[which] = [] if variant == "missing" else args[which]*2
                r = join(*args)[0]
                self.assertIsNone(r["typology"])
                self.assertEqual(r["confidence"], "unknown")
                self.assertEqual(r["reason"], ("missing_" if variant=="missing" else "nonunique_")+
                                 ("footprint" if which==1 else "pluto"))

    def test_ambiguous_or_missing_lot_links(self):
        for changes, reason in [
            ({"mappluto_bbl":"1000000002"}, "base_vs_mappluto_lot_ambiguity"),
            ({"mappluto_bbl":""}, "missing_lot_identity"),
            ({"doitt_id":"0"}, "missing_or_duplicate_doitt"),
            ({"construction_year":"1901"}, "footprint_status_or_year_mismatch"),
            ({"last_status_type":"Demolished"}, "footprint_status_or_year_mismatch"),
        ]:
            c,f,p = fixture()
            f[0].update(changes)
            self.assertEqual(join(c,f,p)[0]["reason"], reason)
        c,f,p = fixture()
        f.append(dict(f[0], bin="1000000002", doitt_id="2"))
        self.assertEqual(join(c,f,p)[0]["reason"], "shared_lot_link")
        f[1]["doitt_id"] = "1"
        self.assertEqual(join(c,f,p)[0]["reason"], "missing_or_duplicate_doitt")

    def test_lot_ambiguity_and_conflicts(self):
        for changes, reason in [
            ({"numbldgs":"2"}, "multi_or_unknown_building_lot"),
            ({"numbldgs":""}, "multi_or_unknown_building_lot"),
            ({"yearbuilt":"1999"}, "pluto_year_or_version_mismatch"),
            ({"version":"26v2"}, "pluto_year_or_version_mismatch"),
            ({"bldgclass":"ZZ"}, "unknown_class"),
            ({"landuse":"4"}, "class_land_use_conflict"),
            ({"landuse":None}, "class_land_use_conflict"),
        ]:
            c,f,p = fixture()
            p[0].update(changes)
            r = join(c,f,p)[0]
            self.assertIsNone(r["typology"])
            self.assertEqual(r["reason"], reason)

    def test_sample_limits(self):
        c,f,p=fixture()
        with self.assertRaisesRegex(ValueError, "invalid sample"):
            join(c*2,f,p)
        with self.assertRaisesRegex(ValueError, "invalid sample"):
            join([dict(c[0],bin=i) for i in range(21)],f,p)


class RealSnapshotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = PREVIEW.read_bytes()
        cls.out = json.loads(cls.raw)
        cls.sources = cls.out["sources"]

    def test_game_pins_and_selection(self):
        for path, expected in INPUTS.items():
            self.assertEqual(git_blob((ROOT/path).read_bytes()),expected)
        manifest,tile = read_game(ROOT)
        a,b = select(manifest,tile), select(manifest,dict(tile,b=list(reversed(tile["b"]))))
        self.assertEqual(a,b)
        self.assertEqual(len(a),20)
        self.assertEqual([c["bin"] for c in a],[r["bin"] for r in self.out["records"]])
        self.assertEqual(len(set(c["bin"] for c in a)),20)

    def test_source_projections_and_pins(self):
        for kind, source in self.sources.items():
            rows=json.loads(source["response"])
            spec=SOURCE_SPECS[kind]
            self.assertEqual(sha(source["response"].encode()),spec[2])
            self.assertEqual(len(source["response"].encode()),spec[3])
            self.assertTrue(all(set(r)<=set(spec[1].split(",")) for r in rows))
        self.assertEqual(sum(s["rows"] for s in self.sources.values()),39)
        self.assertEqual(sum(s["bytes"] for s in self.sources.values()),6087)

    def test_deterministic_replay_exact_fixture(self):
        self.assertEqual(build(ROOT,self.sources),self.raw)
        self.assertEqual(build(ROOT,self.sources),self.raw)
        self.assertLessEqual(len(self.raw),30000)
        counts=Counter(r["typology"] for r in self.out["records"])
        self.assertEqual(counts,{"one_two_family":7,"walkup_multifamily":3,
                                 "mixed_residential_commercial":3,"commercial_office":1,
                                 "elevator_multifamily":1,"parking":1,None:4})
        self.assertEqual(Counter(r["reason"] for r in self.out["records"] if not r["typology"]),
                         {"base_vs_mappluto_lot_ambiguity":3,"multi_or_unknown_building_lot":1})

    def test_source_drift_or_privacy_field_fails(self):
        for kind in self.sources:
            modified=copy.deepcopy(self.sources)
            modified[kind]["response"]+=" "
            with self.assertRaisesRegex(ValueError,"source snapshot mismatch"):
                build(ROOT,modified)
        modified=copy.deepcopy(self.sources)
        modified["pluto"]["url"]+="&unrequested=1"
        with self.assertRaisesRegex(ValueError,"source snapshot mismatch"):
            build(ROOT,modified)

    def test_game_drift_fails(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            for p in INPUTS:
                dst=root/p;dst.parent.mkdir(parents=True,exist_ok=True)
                dst.write_bytes((ROOT/p).read_bytes()+(b" " if p.endswith("manifest.json") else b""))
            with self.assertRaisesRegex(ValueError,"pinned game dependency mismatch"):
                read_game(root)


if __name__ == "__main__":
    unittest.main()
