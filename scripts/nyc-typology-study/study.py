"""Offline, exact-input NYC building-use study, not a facade survey."""
import argparse
from collections import Counter, defaultdict
from datetime import datetime
import gzip
import hashlib
import json
import math
from pathlib import Path
import re
from urllib.parse import urlencode

TILE = "7,4"
PACK = "row-+01-00.bin"
INPUTS = {
    "public/nyc-data/manifest.json": "356b74e0b7354d2ed1a96736c9e6e8c1c09afce2",
    "public/nyc-data/row-+01-00.bin": "5b706545379039e5fb7e0a65c103a0d5a9c442e9",
    "src/nyc/model.ts": "5d1beb730f78cca448367db21d90535087386036",
    "docs/nyc-exterior.md": "479c67a09a49d625132328e240d6996474405770",
}
PACK_SHA = "2ed5ad348c67aee7fde41b10a3d905e2afe35ade3153b169e47c3e482173e46b"
TILE_SHA = "20ab9d9840bb7c92f3ab39b1aa4575b212bfc50a7c23922262e0497a0302a4a8"
SOURCE_SPECS = {
    "footprint": ("5zhs-2jue", "bin,doitt_id,base_bbl,mappluto_bbl,construction_year,last_status_type,last_edited_date",
                  "24b16c8caf83d2dfb9d3d32ec61218c36e0f69a511ac8f033e7be5e55ea1daf2", 3938),
    "pluto": ("64uk-42ks", "bbl,bldgclass,landuse,numbldgs,yearbuilt,version",
              "c43098072e23f4fc9e9a1824e3cca1b6911c92a045f11d2f82c4c941351a4b4c", 2149),
}
# Intentionally closed mapping: only classes present in this bounded sample and
# cross-checked against DCP's Appendix D. Unknown codes stay unknown.
CLASSES = {
    "A4": ("01", "one_two_family"), "B1": ("01", "one_two_family"),
    "C0": ("02", "walkup_multifamily"), "C1": ("02", "walkup_multifamily"),
    "C6": ("02", "walkup_multifamily"), "R1": ("02", "walkup_multifamily"),
    "D4": ("03", "elevator_multifamily"), "C7": ("04", "mixed_residential_commercial"),
    "S2": ("04", "mixed_residential_commercial"), "S3": ("04", "mixed_residential_commercial"),
    "RM": ("04", "mixed_residential_commercial"), "K1": ("05", "commercial_office"),
    "G1": ("10", "parking"),
}


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def compact(value):
    return json.dumps(value, separators=(",", ":"), sort_keys=True, ensure_ascii=True, allow_nan=False).encode()


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def git_blob(raw):
    return hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()


def read_game(root):
    """Only pinned dependencies. Fail closed if any byte changes."""
    data = {p: (root / p).read_bytes() for p in INPUTS}
    for p, expected in INPUTS.items():
        require(git_blob(data[p]) == expected, f"pinned game dependency mismatch: {p}")
    manifest = json.loads(data["public/nyc-data/manifest.json"])
    pack = data["public/nyc-data/" + PACK]
    require(manifest["version"] == 1 and manifest["tileSize"] == 512 and sha(pack) == PACK_SHA,
            "manifest/pack identity")
    name, offset, length, expected_count, _ = manifest["tiles"][TILE]
    require((name, offset, length) == (PACK, 16757, 28997) and manifest["packSizes"][name] == len(pack),
            "tile member identity")
    chunk = pack[offset:offset+length]
    require(sha(chunk) == TILE_SHA, "compressed tile mismatch")
    tile = json.loads(gzip.decompress(chunk))
    require(tile["v"] == 1 and tile["id"] == TILE and len(tile["b"]) == expected_count, "tile shape mismatch")
    return manifest, tile


def select(manifest, tile):
    """20 nearest *unique* established Manhattan BINs; stable ties by BIN.
    Distance to fictional site centre uses mean outer-ring vertex coordinates
    in the existing simplified tile footprint, not a geocoded address.
    """
    require(tile["id"] == TILE, "wrong tile")
    counts = Counter(b[3] for b in tile["b"])
    site = manifest["site"]
    ox, oz = (int(i)*manifest["tileSize"] for i in TILE.split(","))
    ranked = []
    for b in tile["b"]:
        h, base, year, bin_id, approx, poly = b
        if type(bin_id) is not int or not 1000000 < bin_id < 2000000 or counts[bin_id] != 1:
            continue
        ring = poly[0]
        require(len(ring) >= 6 and len(ring) % 2 == 0 and
                all(type(v) is int for v in ring), "invalid tile footprint")
        x, z = sum(ring[::2])/len(ring[::2])/10+ox, sum(ring[1::2])/len(ring[1::2])/10+oz
        ranked.append((math.hypot(x-site["x"], z-site["z"]), bin_id, b))
    ranked.sort(key=lambda p: (p[0], p[1]))
    require(len(ranked) >= 20, "not enough unique mapped buildings")
    return [{"bin": bin_id, "tileYear": b[2], "tileApprox": b[4],
             "distanceM": round(distance, 2),
             "tupleSha256": sha(json.dumps(b, separators=(",", ":"), allow_nan=False).encode())}
            for distance, bin_id, b in ranked[:20]]


def uint(value):
    s = str(value)
    return int(s.split(".")[0]) if re.fullmatch(r"[0-9]+(?:\.0+)?", s) else None


def bbl(value):
    n = uint(value)
    return str(n) if n is not None and 1000000000 < n < 2000000000 else None


def index(rows, field, convert):
    indexed = defaultdict(list)
    for row in rows:
        k = convert(row.get(field))
        if k is not None:
            indexed[k].append(row)
    return indexed


def join(candidates, footprints, pluto):
    """Tax-lot classifications with exact cross-source identity, not observed uses."""
    ids = [c["bin"] for c in candidates]
    require(len(ids) <= 20 and len(ids) == len(set(ids)), "invalid sample")
    ft = index(footprints, "bin", uint)
    lots = index(pluto, "bbl", bbl)
    doitt_counts = Counter(uint(r.get("doitt_id")) for r in footprints)
    linked = Counter(bbl(r.get("mappluto_bbl")) for r in footprints)
    records = []
    for c in candidates:
        out = dict(c, confidence="unknown", typology=None, reason=None)
        matches = ft[c["bin"]]
        if len(matches) != 1:
            out["reason"] = "missing_footprint" if not matches else "nonunique_footprint"
            records.append(out)
            continue
        f = matches[0]
        did = uint(f.get("doitt_id"))
        base, mapped = bbl(f.get("base_bbl")), bbl(f.get("mappluto_bbl"))
        out.update(doittId=did, baseBbl=base, mapPlutoBbl=mapped, footprintYear=uint(f.get("construction_year")),
                   footprintStatus=f.get("last_status_type"), footprintEditedAt=f.get("last_edited_date"))
        if not did or doitt_counts[did] != 1:
            out["reason"] = "missing_or_duplicate_doitt"
        elif out["footprintStatus"] != "Constructed" or not c["tileYear"] or out["footprintYear"] != c["tileYear"]:
            out["reason"] = "footprint_status_or_year_mismatch"
        elif not base or not mapped:
            out["reason"] = "missing_lot_identity"
        elif base != mapped:
            out["reason"] = "base_vs_mappluto_lot_ambiguity"
        elif linked[mapped] != 1:
            out["reason"] = "shared_lot_link"
        elif len(lots[mapped]) != 1:
            out["reason"] = "missing_pluto" if not lots[mapped] else "nonunique_pluto"
        else:
            p = lots[mapped][0]
            land = uint(p.get("landuse"))
            land = f"{land:02d}" if land is not None else None
            cls = p.get("bldgclass")
            code = CLASSES.get(cls)
            out.update(plutoClass=cls, plutoLandUse=land, plutoYear=uint(p.get("yearbuilt")),
                       plutoBuildingCount=uint(p.get("numbldgs")), plutoVersion=p.get("version"))
            if out["plutoBuildingCount"] != 1:
                out["reason"] = "multi_or_unknown_building_lot"
            elif out["plutoYear"] != c["tileYear"] or out["plutoVersion"] != "26v3":
                out["reason"] = "pluto_year_or_version_mismatch"
            elif not code:
                out["reason"] = "unknown_class"
            elif code[0] != land:
                out["reason"] = "class_land_use_conflict"
            else:
                out.update(confidence="unique_single_building_lot", typology=code[1], reason=None)
        records.append(out)
    return records


def query_url(kind, ids):
    dataset, fields, _, _ = SOURCE_SPECS[kind]
    field, order = ("bin", "bin,doitt_id") if kind == "footprint" else ("bbl", "bbl")
    query = urlencode({"$select":fields, "$where":field+" in ("+",".join(map(str, sorted(ids)))+")",
                       "$order":order, "$limit":101})
    return f"https://data.cityofnewyork.us/resource/{dataset}.json?"+query


def validate_source(kind, snapshot, expected_ids):
    dataset, fields, expected_hash, expected_size = SOURCE_SPECS[kind]
    require(set(snapshot) == {"dataset","url","retrievedAt","bytes","sha256","rows","etag","lastModified","response"},
            "source metadata keys mismatch")
    raw = snapshot["response"].encode()
    require(snapshot["dataset"] == dataset and snapshot["url"] == query_url(kind, expected_ids)
            and snapshot["sha256"] == sha(raw) == expected_hash
            and snapshot["bytes"] == len(raw) == expected_size, "source snapshot mismatch")
    require(snapshot["retrievedAt"].endswith("Z") and datetime.fromisoformat(snapshot["retrievedAt"]).year == 2026,
            "source retrieval date")
    rows = json.loads(raw)
    allowed = set(fields.split(","))
    require(type(rows) is list and len(rows) == snapshot["rows"] < 101, "source row limit")
    key, convert = ("bin", uint) if kind == "footprint" else ("bbl", bbl)
    require(all(type(r) is dict and set(r) <= allowed and convert(r.get(key)) in expected_ids for r in rows),
            "unrequested source fields or IDs")
    return rows


def build(root, sources):
    manifest, tile = read_game(root)
    candidates = select(manifest, tile)
    ids = {c["bin"] for c in candidates}
    foot = validate_source("footprint", sources["footprint"], ids)
    bb = {bbl(r.get("mappluto_bbl")) for r in foot} - {None}
    lots = validate_source("pluto", sources["pluto"], bb)
    require(sum(s["bytes"] for s in sources.values()) <= 1000000, "source byte budget")
    records = join(candidates, foot, lots)
    output = {"schema":1, "tileId":TILE, "tileOriginM":[3584,2048], "gameInputs":INPUTS,
              "packSha256":PACK_SHA, "compressedTileSha256":TILE_SHA, "sampleSize":len(records),
              "selection":"nearest unique Manhattan BIN by simplified outer-ring vertex mean to fictional site centre",
              "meaning":"official tax-lot classification only; not current occupancy or observed facade attributes",
              "sources":sources, "records":records}
    raw = compact(output)+b"\n"
    require(len(raw) <= 30000, "sidecar exceeds 30 KB")
    return raw


def main():
    here = Path(__file__).resolve().parent
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root", type=Path, default=here.parents[1])
    p.add_argument("--snapshot", type=Path, default=here/"typology-preview.json")
    p.add_argument("--output", type=Path, required=True)
    args = p.parse_args()
    args.output.write_bytes(build(args.root, json.loads(args.snapshot.read_bytes())["sources"]))


if __name__ == "__main__":
    main()
