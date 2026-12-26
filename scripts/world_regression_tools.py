"""Browser-independent fixture, metric and screenshot comparison helpers."""
import json, math, statistics
from pathlib import Path
from urllib.parse import urlsplit

def local_origin(url):
    parts=urlsplit(url)
    if parts.scheme not in ("http","https") or parts.hostname not in ("127.0.0.1","localhost","::1") or parts.username or parts.password or parts.path not in ("","/") or parts.query or parts.fragment:
        raise ValueError("Verification requires a loopback origin, not a live or external site.")
    return f"{parts.scheme}://{parts.netloc}"

def valid_save(save):
    return isinstance(save,dict) and all(isinstance(save.get(k),(int,float)) and math.isfinite(save[k]) for k in ("x","z","floor","yaw"))

def load_cases(path):
    raw=json.loads(Path(path).read_text())
    if raw.get("schema")!=1 or not isinstance(raw.get("rooms"),list):
        raise ValueError("Unknown route fixture schema.")
    ids=set()
    for case in raw["rooms"]:
        room=case["id"]
        if not room or room in ids:raise ValueError(f"Duplicate room fixture: {room}")
        ids.add(room)
        if case["cold"] is not None and not valid_save(case["cold"]):raise ValueError(f"Invalid cold seed: {room}")
        warm=case["warm"]
        if not valid_save(warm["save"]) or warm["key"] not in ("w","a","s","d") or not isinstance(warm["from"],str):
            raise ValueError(f"Invalid warm route: {room}")
    return raw["rooms"]

def numeric(value):
    return isinstance(value,(int,float)) and math.isfinite(value) and value>=0

def summarize(samples):
    if not samples:raise ValueError("No frame samples.")
    def values(key):return [sample[key] for sample in samples if numeric(sample.get(key))]
    def median(key):return round(statistics.median(values(key)),2) if values(key) else None
    def peak(key):return max(values(key),default=None)
    fps=median("fps")
    # Room draws cover triangles in the shipping scene, plus actual post/
    # shadow/output work. Reject legacy zero draw counters rather than
    # pretending a reset/idle poll was a zero-cost completed frame.
    rendered=[s for s in samples if numeric(s.get("drawCalls")) and not isinstance(s["drawCalls"],bool) and s["drawCalls"]>0]
    draw_values=[s["drawCalls"] for s in rendered]
    tris=[s["triangles"] for s in rendered if numeric(s.get("triangles")) and not isinstance(s["triangles"],bool)]
    return {
        "samples":len(samples), "fpsMedian":fps,"frameMsMedian":round(1000/fps,2) if fps else None,
        "worstFrameMs":peak("worstMs"),"simulationMsMedian":median("simulationMs"),
        "submissionMsMedian":median("submissionMs"),"gpuFrameMsMedian":median("gpuFrameMs"),
        "queueMsPeak":peak("queueMs"),"drawCallsMedian":round(statistics.median(draw_values),2) if draw_values else None,
        "trianglesMedian":round(statistics.median(tris),2) if tris else None,
        "drawMetricsSamples":len(rendered),"renderInvocationsMedian":median("renderInvocations"),
        "textureBytesPeak":peak("textureBytes"),"geometryBytesPeak":peak("geometryBytes"),
        "trackedBytesPeak":peak("trackedBytes"),"attachmentBytesPeak":peak("estimatedAttachmentBytes"),
        "drawSerialEnd":peak("drawSerial"),"renderRecoveryCount":peak("restored"),"backend":samples[-1].get("backend"),
    }

def regressions(current,baseline,relative=.2):
    """Use same-profile baselines with a relative threshold and small absolute slack."""
    metrics={"frameMsMedian":3,"simulationMsMedian":2,"submissionMsMedian":2,"gpuFrameMsMedian":2,
             "drawCallsMedian":12,"trianglesMedian":15000,"textureBytesPeak":4*1024*1024,
             "trackedBytesPeak":6*1024*1024,"attachmentBytesPeak":2*1024*1024}
    return [f"{key}: {current[key]} > {baseline[key]:.2f} baseline (+{relative:.0%} + {slack})"
            for key,slack in metrics.items() if numeric(current.get(key)) and numeric(baseline.get(key))
            and current[key]>baseline[key]*(1+relative)+slack]

def screenshot_difference(current,baseline,threshold=24):
    """Compare actual same-size canvas images; tolerate minor AA/driver noise."""
    from PIL import Image,ImageChops
    with Image.open(current) as left,Image.open(baseline) as right:
        left=left.convert("RGB");right=right.convert("RGB")
        if left.size!=right.size:raise ValueError(f"Screenshot dimensions differ: {left.size} vs {right.size}")
        delta=ImageChops.difference(left,right)
        hist=delta.histogram()
        count=left.width*left.height
        mean=sum((i%256)*n for i,n in enumerate(hist))/(count*3)
        r,g,b=delta.split()
        maximum=ImageChops.lighter(ImageChops.lighter(r,g),b)
        changed=sum(maximum.histogram()[threshold+1:])/count
        return {"meanColorError":round(mean,3),"changedPixelFraction":round(changed,5),"threshold":threshold}


WORLD_DIAG_PREFIX="__birthday_world_diag__"
WORLD_DIAG_STAGES=("context","navigation","runtime-ready","renderer-identity","registry","room-zone","room-geometry","room-first-frame","lift-arrival","door-clearance","warm-movement","settle","frame-sampling","snapshot","screenshot","baseline")
def parse_world_diagnostic(text):
    """Accept only the bounded test telemetry fields, never arbitrary log text."""
    if not isinstance(text,str) or not text.startswith(WORLD_DIAG_PREFIX) or len(text)>1024:return None
    try:raw=json.loads(text[len(WORLD_DIAG_PREFIX):])
    except (ValueError,TypeError):return None
    if not isinstance(raw,dict):return None
    result={}
    for key in ("dom","room","shared","canvas","blackCleared","recovering"):
        if isinstance(raw.get(key),bool):result[key]=raw[key]
    for key in ("drawSerial","fps","elapsedMs"):
        value=raw.get(key)
        if numeric(value) and not isinstance(value,bool) and value<=1e12:result[key]=round(value,2)
    if raw.get("backend") in ("webgl2","webgpu"):result["backend"]=raw["backend"]
    return result or None

def world_failure_trace(trace):
    stage=trace.get("stage")
    result={"stage":stage if stage in WORLD_DIAG_STAGES else "context"}
    if isinstance(trace.get("last"),dict):result["lastDiagnostic"]=trace["last"]
    measured=trace.get("measured")
    if isinstance(measured,dict) and numeric(measured.get("readyMs")) and not isinstance(measured["readyMs"],bool):
        values=measured.get("metrics")
        if isinstance(values,dict):
            # Only known numerical metrics; never copy a raw page object.
            allow=set(summarize([{}]))-{"backend"}
            metrics={k:v for k,v in values.items() if k in allow and (v is None or (numeric(v) and not isinstance(v,bool)))}
            backend=values.get("backend")
            if backend in ("webgl2","webgpu"):metrics["backend"]=backend
            result["verifiedMeasurements"]={"readyMs":measured["readyMs"],"metrics":metrics}
    errors=trace.get("errors",[])
    result["runtimeErrorKinds"]=sorted({x for x in errors if x in ("uncaught-page-error","page-crash","renderer-console-error")})
    return result
