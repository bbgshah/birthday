"""Deterministic offline v1 infrastructure supplement. No runtime imports or writes."""

import argparse
import gzip
import json
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapely as s

from controls import compare
from gate import study
from inputs import (
    BASE,
    DATA,
    SIZE,
    compact,
    layers,
    origin,
    overlap_stats,
    project,
    read,
    require,
    sha,
    tile_id,
)
from network import lookup, node_map, ports, tile_edges
from parks import park_study

PACK_CAP = 450_000
MEMBER_CAP = 256_000


def polygons(geom):
    if geom.geom_type == "Polygon" and not geom.is_empty:
        yield geom
    elif hasattr(geom, "geoms"):
        for g in geom.geoms:
            yield from polygons(g)


def local_shapes(index, o):
    """No simplification. Clip in world space before rounding. Reject quantization failures."""
    x, z = o
    box = s.box(x, z, x + SIZE, z + SIZE)
    shapes, rejected = [], 0
    for i in sorted(index.query(box, predicate="intersects")):
        for poly in polygons(index.geometries[i].intersection(box)):
            rings = [
                [(round((a - x) * 100), round((b - z) * 100)) for a, b in r.coords[:-1]]
                for r in [poly.exterior, *poly.interiors]
            ]
            if not s.Polygon(rings[0], rings[1:]).is_valid:
                rejected += 1
                continue
            shapes.append([int(i), [[n for p in ring for n in p] for ring in rings]])
    return shapes, rejected


def compress(raw):
    # Stable gzip OS byte, no timestamp, filename or environment-dependent metadata.
    buf = bytearray(gzip.compress(raw, compresslevel=9, mtime=0))
    buf[9] = 255
    return bytes(buf)


def write_tiles(dest, records):
    packs = [bytearray()]
    refs = {}
    peak = 0
    for tid, record in records.items():
        raw = compact(record)
        member = compress(raw)
        require(len(member) <= PACK_CAP and len(raw) <= MEMBER_CAP, "size cap " + tid)
        if len(packs[-1]) + len(member) > PACK_CAP:
            packs.append(bytearray())
        refs[tid] = [len(packs) - 1, len(packs[-1]), len(member), len(raw), sha(member), sha(raw)]
        packs[-1].extend(member)
        peak = max(peak, len(raw))
    sizes = {}
    for i, data in enumerate(packs):
        name = f"infra-{i}.bin"
        (dest / name).write_bytes(data)
        sizes[name] = [len(data), sha(data)]
    index = compact(dict(v=1, sources=sha((DATA / "sources.json").read_bytes()), packs=sizes, tiles=refs))
    (dest / "index.json").write_bytes(index)
    return dict(
        max_decoded=peak,
        packs=sum(map(len, packs)),
        index=len(index),
        index_sha256=sha(index),
        max_member=max(x[2] for x in refs.values()),
    )


def build(dest):
    require(not dest.exists() or not any(dest.iterdir()), "use a fresh output directory")
    dest.mkdir(parents=True, exist_ok=True)
    manifest, tiles, source, roof_count = read()
    layers_by_tile, tree, buildings, counts, invalid = layers(tiles)
    water = s.STRtree([project(r) for r in source["river"] + source["hydro"]])
    walk = s.STRtree([project(r) for r in source["walk"]])
    road = s.STRtree([project(r) for r in source["road"]])
    print("Validated", len(tiles), "tiles", flush=True)
    stats = compare(source, tiles, layers_by_tile, tree, buildings)
    gate, view = study(source, tiles, layers_by_tile, tree, water)
    stats["gate"] = gate
    records = {}
    idx = lookup(source["city"], tiles)
    nodes = node_map(source["city"])
    totals, seams, used = Counter(), defaultdict(set), set()
    incidences, contacts = defaultdict(list), Counter()
    points = defaultdict(list)
    for key in ("ramp", "wpaa"):
        for i, r in enumerate(source[key]):
            g = project(r)
            tid = tile_id(g.x, g.y)
            if tid in tiles:
                x, z = origin(tid)
                points[tid].append([key, i, round((g.x - x) * 100), round((g.y - z) * 100)])
    print("Compared source geometry", flush=True)
    raw_packs = {p: (BASE / p).read_bytes() for p in manifest["packSizes"]}
    for tid, t in tiles.items():
        o = origin(tid)
        layer = layers_by_tile[tid]
        rows = tile_edges(t, tiles, layer, tree, water, idx[tid], totals, seams, used)
        for i, row in enumerate(rows):
            r = t["centers"][i][-1]
            pair = ports(row, r, o, nodes)
            row.extend(pair)
            for side, (node, (x, z)) in enumerate(zip(pair, (r[:2], r[-2:]))):
                if node:
                    incidences[node, o[0] * 10 + x, o[1] * 10 + z].append((tid, i, side))
        for name in ("roads", "walk", "path"):
            pairs, area = overlap_stats(tree, layer[name])
            contacts[name + "_pairs"] += pairs
            contacts[name + "_pair_m2"] += area
        slopes = layer["slopes"].flatten()
        steep = [int(i) for i in np.where(slopes > 0.2)[0]]
        shapes, missed = local_shapes(walk, o)
        hydro, gaps = local_shapes(water, o)
        pavement, rejected = local_shapes(road, o)
        totals["rejected_polygons"] += missed + gaps + rejected
        totals["row_or_interior_fragments"] += len(shapes)
        totals["hydro_fragments"] += len(hydro)
        counts["centers"] += len(rows)
        counts["bridges"] += len(t["bridges"])
        counts["steep_grid_cells"] += len(steep)
        pack, start, size = manifest["tiles"][tid][:3]
        rec = dict(
            v=1,
            id=tid,
            base=sha(raw_packs[pack][start : start + size]),
            edges=rows,
            steep=steep,
            points=points[tid],
            walk=shapes,
            road=pavement,
            water=hydro,
            unknown=[missed, gaps, rejected],
        )
        if tid == "7,4":
            rec["study_cm"] = [
                [[x - o[0] * 100, z - o[1] * 100] for x, z in r["cm"]] for r in gate["routes"] if "cm" in r
            ]
        records[tid] = rec
    for (node, x, z), links in incidences.items():
        if node < 0 and len(links) != 2:
            totals["unpaired_internal_ports"] += len(links)
            for tid, i, side in links:
                edge = records[tid]["edges"][i]
                edge[9 + side] = 0
    stats["quarantined_park"] = "M144"
    stats["park_study"] = park_study(source, records, tiles, layers_by_tile)
    stats.update(
        tiles=len(tiles),
        counts=counts,
        invalid=invalid,
        historical_roofs=roof_count,
        contacts={k: round(v, 2) for k, v in contacts.items()},
        flags=totals,
        seam_same_object_tiles=Counter(map(len, seams.values())),
        matched_source_objects=len(used),
        source_objects=len(source["city"]),
        grid_range_dm=[
            min(min(t["grid"]) for t in tiles.values()),
            max(max(t["grid"]) for t in tiles.values()),
        ],
        grid_max_slope=round(max(float(l["slopes"].max()) for l in layers_by_tile.values()), 4),
        bounds=manifest["bounds"],
        storage=write_tiles(dest, records),
    )
    from preview import draw

    draw(dest, gate, view)
    stats["preview_sha256"] = sha((dest / "gate.svg").read_bytes())
    (dest / "coverage.json").write_text(json.dumps(stats, indent=2, sort_keys=True, allow_nan=False) + "\n")
    print("Coverage", sha((dest / "coverage.json").read_bytes()), flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("out", type=Path)
    build(ap.parse_args().out)
