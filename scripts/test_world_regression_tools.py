import tempfile, unittest
from pathlib import Path
from world_regression_tools import local_origin,load_cases,summarize,regressions,screenshot_difference,parse_world_diagnostic,world_failure_trace
class VerificationToolTests(unittest.TestCase):
 def test_loopback_only(self):
  self.assertEqual(local_origin("http://127.0.0.1:4296"),"http://127.0.0.1:4296")
  for url in ("https://example.com","http://localhost.evil.test","http://user@localhost","http://localhost/path","file:///tmp/test"):
   with self.assertRaises(ValueError):local_origin(url)
 def test_cases_and_metric_tolerance(self):
  self.assertGreaterEqual(len(load_cases(Path(__file__).with_name("world-regression-cases.json"))),17)
  samples=[{"fps":30,"drawCalls":10,"textureBytes":100,"gpuFrameMs":None},
           {"fps":29,"drawCalls":12,"textureBytes":99,"gpuFrameMs":5}]
  m=summarize(samples)
  self.assertEqual(m["fpsMedian"],29.5)
  self.assertEqual(m["drawCallsMedian"],11)
  self.assertEqual(m["textureBytesPeak"],100)
  self.assertEqual(m["gpuFrameMsMedian"],5)
  self.assertEqual(regressions({"drawCallsMedian":20},{"drawCallsMedian":10}),[])
  self.assertTrue(regressions({"drawCallsMedian":30},{"drawCallsMedian":10}))
 def test_zero_or_unavailable_draw_metrics_are_never_treated_as_measured_zero_frames(self):
  m=summarize([{"fps":10,"drawCalls":0,"triangles":0},{"fps":12,"drawCalls":None,"triangles":None}])
  self.assertIsNone(m["drawCallsMedian"])
  self.assertIsNone(m["trianglesMedian"])
  self.assertEqual(m["drawMetricsSamples"],0)
  m=summarize([{"fps":10,"drawCalls":0,"triangles":0},{"fps":12,"drawCalls":8,"triangles":42,"renderInvocations":2}])
  self.assertEqual(m["drawCallsMedian"],8)
  self.assertEqual(m["trianglesMedian"],42)
  self.assertEqual(m["drawMetricsSamples"],1)
  self.assertEqual(m["renderInvocationsMedian"],2)
 def test_world_diagnostic_allowlist(self):
  import json
  raw={"room":True,"canvas":False,"drawSerial":7,"fps":0,"backend":"webgl2","private":"secret","username":"@hidden","url":"private-url"}
  data=parse_world_diagnostic("__birthday_world_diag__"+json.dumps(raw))
  self.assertEqual(data,{"room":True,"canvas":False,"drawSerial":7,"fps":0,"backend":"webgl2"})
  self.assertIsNone(parse_world_diagnostic("arbitrary external log"))
  self.assertIsNone(parse_world_diagnostic("__birthday_world_diag__"+("x"*1024)))
  self.assertIsNone(parse_world_diagnostic("__birthday_world_diag__"+json.dumps({"fps":-1,"backend":"private"})))
  self.assertEqual(world_failure_trace({"stage":"room-first-frame","last":data,"errors":["page-crash","private-url","page-crash"]}),{"stage":"room-first-frame","lastDiagnostic":data,"runtimeErrorKinds":["page-crash"]})
 def test_measurements_survive_screenshot_timeout(self):
  trace={"stage":"screenshot","measured":{"readyMs":4000,"metrics":{"fpsMedian":17,"drawSerialEnd":126,"backend":"webgl2","private":"no","textureBytesPeak":None,"samples":2}}}
  result=world_failure_trace(trace)
  self.assertEqual(result["stage"],"screenshot")
  self.assertEqual(result["verifiedMeasurements"],{"readyMs":4000,"metrics":{"fpsMedian":17,"drawSerialEnd":126,"backend":"webgl2","textureBytesPeak":None,"samples":2}})
  self.assertNotIn("verifiedMeasurements",world_failure_trace({"stage":"runtime-ready","measured":{"readyMs":-1,"metrics":{}}}))
 def test_pixel_tolerance(self):
  from PIL import Image
  with tempfile.TemporaryDirectory() as folder:
   a=Path(folder)/"a.png";b=Path(folder)/"b.png"
   Image.new("RGB",(10,10),(100,100,100)).save(a)
   image=Image.new("RGB",(10,10),(105,105,105));image.putpixel((0,0),(200,0,0));image.save(b)
   diff=screenshot_difference(a,b)
   self.assertEqual(diff["changedPixelFraction"],.01)
   self.assertLess(diff["meanColorError"],8)
   Image.new("RGB",(9,10)).save(b)
   with self.assertRaises(ValueError):screenshot_difference(a,b)
if __name__=="__main__":unittest.main()
