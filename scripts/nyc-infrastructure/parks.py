"""Physical candidates clipped to managed park properties."""

import math
from collections import defaultdict
import shapely as s
from inputs import coords, origin, project
from network import components


def park_study(source, records, tiles, layers):
    """Screen only named at-grade path fragments inside mapped Parks property."""
    # M144 has a self-intersecting source ring. Quarantine it without repair.
    features = source["central"] + [p for p in source["parks2"] if p["gispropnum"] != "M144"]
    parks = [project(f) for f in features]
    for g in parks:
        s.prepare(g)
    by_id = {int(r["objectid"]): r for r in source["city"]}
    # Reject even neighbouring-tile deck corridors. Radius includes the
    # v1 surfaceAt half-width and a margin for round-buffer tessellation.
    decks = s.STRtree(
        [
            s.LineString(coords(ring, origin(tid))).buffer(max(2.5, width / 20) + 0.08, quad_segs=32)
            for tid, t in tiles.items()
            for _, width, _, _, ring in t["bridges"]
        ]
    )
    selected = defaultdict(list)
    for tid, rec in records.items():
        rec["parkStudy"] = []
        pavement = s.union_all(layers[tid]["parks"])
        s.prepare(pavement)
        for i, row in enumerate(rec["edges"]):
            name, kind, _, ring = tiles[tid]["centers"][i]
            if kind != 6 or row[7] or not all(row[9:]) or by_id[row[0]].get("nonped"):
                continue
            if not (name.endswith(" PATH") or name == "RESERVOIR LOOP") or any(
                word in name for word in ("BRIDLE", "BRIDGE", "BIKE", "BICYCLE")
            ):
                continue
            g = s.LineString(coords(ring, origin(tid)))
            # Keep partial paths cut exactly at a tile border. Require clearance
            # across the adjoining tile as well. Do not treat road buffers as paths.
            tube = g.buffer(0.35)
            if len(decks.query(tube, predicate="intersects")) or not pavement.covers(g):
                continue
            a, b, c, d = [math.floor(v / 512) for v in tube.bounds]
            cover = s.union_all(
                [
                    p
                    for j in range(b, d + 1)
                    for k in range(a, c + 1)
                    for p in layers.get(f"{k},{j}", {}).get("parks", [])
                ]
            )
            if not cover.covers(tube):
                continue
            match = [f["gispropnum"] for f, poly in zip(features, parks) if poly.covers(tube)]
            if len(match) != 1:
                continue
            x, z = origin(tid)
            ports_xy = [(node, x * 10 + u, z * 10 + v) for node, (u, v) in zip(row[9:], (ring[:2], ring[-2:]))]
            selected[match[0]].append((ports_xy, g.length))
            rec["parkStudy"].append([i, match[0]])
    output = {}
    for ref, paths in selected.items():
        graph, sizes = components([p for p, _ in paths])
        output[ref] = dict(
            fragments=len(paths),
            metres=round(sum(n for _, n in paths), 1),
            components=len(sizes),
            largest_nodes=sizes[0],
            ends=sum(len(n) == 1 for n in graph.values()),
        )
    return output
