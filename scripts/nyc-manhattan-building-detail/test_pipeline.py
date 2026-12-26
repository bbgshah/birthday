"""Synthetic geometry/identity tests and exact full-area asset replay."""
import copy,gzip,json,math,os,tempfile,unittest
from pathlib import Path
from collections import Counter
from inventory import validate_poly,load_map,sha,tuple_hash
from metadata import Join,source_rows,category
from detail_geometry import TEMPLATES,template_asset,recipe,verify_recipe,facade_quads,parcels,contact
from generate import verify,prior

ROOT=Path(os.environ.get("NYC_DETAIL_ROOT",Path(__file__).resolve().parents[2]))
SOURCE=Path(os.environ.get("NYC_DETAIL_SOURCE",ROOT/"offline/nyc-building-detail/source-metadata"))
OUTPUT=Path(os.environ.get("NYC_DETAIL_OUTPUT",ROOT/"offline/nyc-building-detail"))

def synthetic():
    b=[105,50,1900,1000001,0,[[0,0,120,0,120,120,0,120],[40,40,40,80,80,80,80,40]]]
    foot={"b":"1000001","d":"1","a":"1000000001","m":"1000000001","y":"1900","s":"Constructed","e":"2020-01-01","h":str(10.5/.3048),"g":str(5/.3048)}
    lot={"b":"1000000001.00000000","c":"A4","l":"1","n":"1","y":"1900","v":"26v3","f":"3"}
    return b,foot,lot

class GeometryTests(unittest.TestCase):
    def test_template_partitions_and_index_meshes(self):
        data=template_asset()
        for (p,lod),rects in TEMPLATES.items():
            self.assertAlmostEqual(sum((c-a)*(d-b) for _,a,b,c,d in rects),1)
            for i,(_,a,b,c,d) in enumerate(rects):
                self.assertTrue(0<=a<c<=1 and 0<=b<d<=1)
                for _,x,y,z,w in rects[i+1:]:
                    self.assertLessEqual(max(0,min(c,z)-max(a,x))*max(0,min(d,w)-max(b,y)),1e-12)
            t=data["templates"][p][str(lod)]
            self.assertEqual(len(t["triangles"]),2*len(rects))
            self.assertTrue(all(len(f)==3 and len(set(f))==3 and max(f)<len(t["verticesUv"]) for f in t["triangles"]))
    def test_holes_and_geometry_validity(self):
        b,_,_=synthetic()
        (rs,area),err=validate_poly(b[5]);self.assertIsNone(err);self.assertEqual(area,128)
        for bad in [[[0,0,10,10,0,10,10,0]],[[0,0,5,0,5,0,0,5]],[[0,0,10,0,10,10,0,10],[9,9,11,9,11,11,9,11]],
                    [[0,0,10,0,10,10,0,10],[0,1,2,1,2,3,0,3]],[[0,0,10,0,10,10,float("nan"),10]]]:
            self.assertIsNone(validate_poly(bad)[0])
    def test_actual_facade_lods_in_bounds_and_finite(self):
        b,foot,lot=synthetic();rs=validate_poly(b[5])[0][0]
        m=Join([foot],[lot],Counter({b[3]:1})).associate(b);r=recipe(b,rs,m)
        verify_recipe(b,rs,r)
        for lod in range(3):
            quads=list(facade_quads(b,rs,r,lod))
            self.assertEqual(2*len(quads),r["triangles"][lod])
            for _,q in quads:
                self.assertTrue(all(math.isfinite(v) for p in q for v in p))
                self.assertTrue(all(5<=p[1]<=15.50000001 and 0<=p[0]<=12 and 0<=p[2]<=12 for p in q))
                self.assertTrue(len(set(q))==4)
                # Each rectangle lies on an exact outer or courtyard boundary plane.
                self.assertTrue(any(all(abs(p[axis]-v)<1e-9 for p in q) for axis in (0,2) for v in (0,4,8,12)))
                u=[q[1][i]-q[0][i] for i in range(3)];v=[q[2][i]-q[0][i] for i in range(3)]
                normal=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
                self.assertGreater(math.hypot(normal[0],normal[2]),0)
                self.assertAlmostEqual(normal[1],0)
                # Outward normal on the outside, inward into a hole.
                x,z=q[0][0],q[0][2]
                for axis,coord,n in [(0,x,normal[0]),(2,z,normal[2])]:
                    if all(abs(p[axis]-coord)<1e-9 for p in q):
                        expected={0:-1,4:1,8:-1,12:1}[round(coord)]
                        self.assertGreater(n*expected,0)
    def test_parcel_and_estimated_fallback(self):
        b,f,p=synthetic();rs=validate_poly(b[5])[0][0];m=Join([f],[p],Counter({b[3]:1})).associate(b)
        self.assertTrue(contact(rs,[(0,0),(20,0),(20,20),(0,20)]))
        self.assertFalse(contact(rs,[(200,200),(210,200),(210,210),(200,210)]))
        self.assertEqual(recipe(b,rs,m,True)["mode"],"original_fallback")
        b[4]=1;self.assertEqual(recipe(b,rs,m)["mode"],"plain_cap_and_wall")
    def test_large_building_budget(self):
        b=[4000,50,1900,1000001,0,[[0,0,4000,0,4000,4000,0,4000]]]
        rs=validate_poly(b[5])[0][0];r=recipe(b,rs,{"use":"05","floors":100})
        verify_recipe(b,rs,r);self.assertLessEqual(r["bands"]*sum(r["bays"]),256)

class JoinTests(unittest.TestCase):
    def test_exact_unique_join_and_class(self):
        b,f,p=synthetic();r=Join([f],[p],Counter({b[3]:1})).associate(b)
        self.assertEqual(r["use"],"01");self.assertEqual(r["dimensions"],"official_match")
        self.assertEqual(r["floors"],3);self.assertEqual(category("C7"),"04")
        self.assertIsNone(category("R0"))
    def test_ambiguous_and_mismatched(self):
        b,f,p=synthetic();ids=Counter({b[3]:1})
        variants=[([f,f],[p],ids,"duplicate_footprint"),([f],[p,p],ids,"duplicate_pluto"),
                  ([dict(f,m="1000000002")],[p],ids,"billing_lot_mismatch"),
                  ([f],[p],Counter({b[3]:2}),"duplicate_game_bin"),([f],[dict(p,n="2")],ids,"multi_or_unknown_buildings"),
                  ([f],[dict(p,l="4")],ids,"class_landuse_conflict"),([f],[dict(p,c="R0")],ids,"unknown_class"),
                  ([dict(f,h="80")],[p],ids,"dimension_unverified")]
        for fs,ps,ii,why in variants:
            r=Join(fs,ps,ii).associate(b);self.assertEqual(r["use"],"00");self.assertEqual(r["reason"],why)
    def test_source_pinned_and_age(self):
        f,p,e=source_rows(SOURCE);self.assertEqual((len(f),len(p)),(45169,42550))
        self.assertEqual(e["metadataRequestsIncludingM1"],33);self.assertLess(e["metadataBytesIncludingM1"],30_000_000)
        self.assertTrue(all(set(x)<={"b","d","a","m","y","s","e","h","g"} for x in f))
        self.assertTrue(all(set(x)<={"b","c","l","n","y","v","f"} for x in p))
    def test_source_hash_fail_closed(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);e=json.loads((SOURCE/"evidence.json").read_bytes());(root/"evidence.json").write_bytes((SOURCE/"evidence.json").read_bytes())
            p=e["pages"][0]["file"];(root/p).write_bytes((SOURCE/p).read_bytes()+b"x")
            with self.assertRaisesRegex(ValueError,"compressed page"):source_rows(root)

class ActualCoverageTests(unittest.TestCase):
    def test_exact_full_area_and_sizes(self):
        verify(ROOT,SOURCE,OUTPUT)
        m=json.loads((OUTPUT/"coverage-manifest.json").read_bytes())
        self.assertEqual(m["partCount"],45168);self.assertEqual(len(m["tiles"]),334)
        self.assertEqual(m["counts"]["metadata:matched"],33182)
        self.assertEqual(m["counts"]["recipe:procedural_partition"],44875)
        self.assertEqual(m["counts"]["roof:prior_historic_patch"],3)
        self.assertEqual(m["sourceOnlyBins"],[1078248,1088425])
        self.assertEqual(m["duplicateMappedBins"],{"1011845":2})
        self.assertLessEqual(m["maxGenericTileBytes"],131072)
        self.assertLessEqual(m["genericCompressedBytes"]+m["sourceCompressedBytes"]+m["templates"]["bytes"]+(OUTPUT/"coverage-manifest.json").stat().st_size,10_000_000)
    def test_representative_real_profiles_generate_lods(self):
        m,tiles,_,_=load_map(ROOT)
        cov=json.loads((OUTPUT/"coverage-manifest.json").read_bytes())
        seen=set()
        for tid,(_,tile) in tiles.items():
            t=cov["tiles"][tid];pack=(OUTPUT/t["pack"]).read_bytes()
            raw=gzip.decompress(pack[t["offset"]:t["offset"]+t["length"]])
            for r,b in zip(json.loads(raw)["parts"],tile["b"]):
                plan=r[13];p=plan["profile"]
                if plan["mode"]=="original_fallback" or p in seen:continue
                seen.add(p);rs=validate_poly(b[5])[0][0]
                for lod in range(3):
                    qs=list(facade_quads(b,rs,plan,lod));self.assertEqual(len(qs)*2,plan["triangles"][lod])
                    self.assertTrue(all(math.isfinite(v) for _,q in qs for xy in q for v in xy))
                if len(seen)>=10:break
            if len(seen)>=10:break
        self.assertGreaterEqual(len(seen),9)
    def test_existing_measured_identity(self):
        p,h=prior(ROOT);self.assertEqual(set(p),{1011753,1011855,1011862})

if __name__=="__main__":unittest.main()
