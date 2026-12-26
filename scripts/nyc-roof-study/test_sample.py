import unittest
from unittest.mock import Mock
import numpy as np
from sample import bounds, to_scene, summarize, RangeReader, MAX_BYTES, MAX_REQUESTS, SIZE, ETAG


class ProjectionTests(unittest.TestCase):
    def test_mansion_origin(self):
        lo,hi=bounds()
        self.assertEqual(lo.tolist(),[583653,4509634])
        self.assertEqual(hi.tolist(),[583903,4509884])
        x,z=to_scene(583778,4509759)
        self.assertAlmostEqual(float(x),3778,places=2)
        self.assertAlmostEqual(float(z),2241,places=2)

    def test_south_is_positive_scene_z(self):
        _,a=to_scene(583778,4509759)
        _,b=to_scene(583778,4509758)
        self.assertAlmostEqual(float(b-a),1,places=3)

    def test_candidate_quantile_not_roof_label(self):
        # Three unclassified returns in one cell; one ground return;
        # withheld, out-of-bounds and upper-edge samples rejected.
        x=np.array([583654,583654,583654,583654,583654,583652,583903])
        y=np.full(len(x),4509635)
        z=np.array([10,20,30,2,999,999,999])
        classification=np.array([1,1,1,2,1,1,1])
        withheld=np.array([0,0,0,0,1,0,0])
        a=summarize(x,y,z,classification,withheld)
        b=summarize(x[::-1],y[::-1],z[::-1],classification[::-1],withheld[::-1])
        self.assertEqual(a,b)
        self.assertEqual(a["class_counts"],{"1":3,"2":1})
        self.assertEqual(a["grid"],[[0,0,3,28.0]])
        self.assertEqual(a["ground_z_bounds_m"],[2.0,2.0])


class RangeTests(unittest.TestCase):
    def reader(self, status, content_range, etag=ETAG, raw=b"abc"):
        response=Mock()
        response.status_code=status
        response.headers={"Content-Range":content_range,"ETag":etag}
        response.raw.read.return_value=raw
        ctx=Mock()
        ctx.__enter__=Mock(return_value=response)
        ctx.__exit__=Mock(return_value=False)
        session=Mock()
        session.get.return_value=ctx
        return RangeReader(session),response

    def test_valid_range(self):
        s,r=self.reader(206,f"bytes 0-2/{SIZE}")
        self.assertEqual(s.read(3),b"abc")
        self.assertEqual((s.tell(),s.bytes,s.calls),(3,3,1))
        r.raw.read.assert_called_once_with(4)

    def test_refuse_full_and_wrong_range(self):
        for status,rng in [(200,""),(206,f"bytes 1-3/{SIZE}")]:
            s,r=self.reader(status,rng)
            with self.assertRaises(ValueError): s.read(3)
            r.raw.read.assert_not_called()

    def test_refuse_changed_etag(self):
        s,r=self.reader(206,f"bytes 0-2/{SIZE}",etag='"different"')
        with self.assertRaises(ValueError): s.read(3)
        r.raw.read.assert_not_called()

    def test_refuse_budget_before_http(self):
        s,_=self.reader(206,"")
        s.bytes=MAX_BYTES
        with self.assertRaises(ValueError):s.read(1)
        s.bytes=0;s.calls=MAX_REQUESTS
        with self.assertRaises(ValueError):s.read(1)
        s.session.get.assert_not_called()


if __name__=="__main__":
    unittest.main()
