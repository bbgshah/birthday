"""CSCL identity, grade-aware endpoint graph and conservative obstacle screening."""

import math
from collections import Counter, defaultdict

import numpy as np
import shapely as s

from inputs import SIZE, TR, coords, nearby, origin, project, require, terrain

KINDS = {1, 2, 3, 5, 6, 7, 8, 9, 10, 13}
# Flags are exclusions / evidence needs. Zero does NOT grant pedestrian access.
UNKNOWN, DUPLICATE, BUILDING, OFF_LAND, WATER, GRADE, BRIDGE, STATUS, LEVEL = [1 << i for i in range(9)]


def components(edges):
    graph = defaultdict(set)
    for u, v in edges:
        graph[u].add(v)
        graph[v].add(u)
    seen, sizes = set(), []
    for root in sorted(graph):
        if root in seen:
            continue
        queue = [root]
        seen.add(root)
        for u in queue:
            for v in graph[u]:
                if v not in seen:
                    seen.add(v)
                    queue.append(v)
        sizes.append(len(queue))
    return graph, sorted(sizes, reverse=True)


def levels(row):
    return tuple(int(row.get(k, 0)) for k in ("from_level_code", "to_level_code"))


def endpoints(row):
    lines = row["the_geom"]["coordinates"]
    if any(a[-1] != b[0] for a, b in zip(lines, lines[1:])):
        return None
    lo, hi = levels(row)
    if not (lo and hi) or 99 in (lo, hi):
        return None
    return (*lines[0][0], lo), (*lines[-1][-1], hi)


def junctions(rows):
    edges, skipped = [], 0
    by_xy = defaultdict(set)
    for r in rows:
        pair = endpoints(r)
        if not pair or r.get("status") != "2":
            skipped += 1
            continue
        edges.append(pair)
        for lon, lat, level in pair:
            by_xy[lon, lat].add(level)
    nodes, sizes = components(edges)
    return dict(
        skipped=skipped,
        components=len(sizes),
        largest_nodes=max(sizes, default=0),
        nodes=len(nodes),
        degree_one=sum(len(x) == 1 for x in nodes.values()),
        grade_separated_xy=sum(len(x) > 1 for x in by_xy.values()),
    )


def lines(g):
    if g.geom_type == "LineString":
        if g.length > 0.5:
            yield g
    elif hasattr(g, "geoms"):
        for child in g.geoms:
            yield from lines(child)


def lookup(records, tiles):
    """Replay ONLY the v1 clipping/quantization keys, without rebuilding map assets."""
    indexed = defaultdict(lambda: defaultdict(list))
    seen = set()
    for row in records:
        kind = int(row["rw_type"])
        uid = int(row["objectid"])
        require(uid not in seen, "duplicate CSCL objectid")
        seen.add(uid)
        if kind not in KINDS:
            continue
        for part, line in enumerate(project(row).geoms):
            if line.length <= 0.5:
                continue
            require(part < 63, "multipart limit")
            left, top, right, bottom = [math.floor(v / SIZE) for v in line.bounds]
            for j in range(top, bottom + 1):
                for i in range(left, right + 1):
                    tid = f"{i},{j}"
                    if tid not in tiles:
                        continue
                    x, z = origin(tid)
                    clip = line.intersection(s.box(x, z, x + SIZE, z + SIZE))
                    for sub, seg in enumerate(lines(clip)):
                        key = tuple(
                            round((a - b) * 10) for p in seg.simplify(0.3).coords for a, b in zip(p, (x, z))
                        )
                        indexed[tid][row.get("full_street_name", "").strip(), kind, key].append(
                            (uid, part, sub, row, seg)
                        )
    return indexed


def clearance(g, land, tree, water):
    # Slightly above the game's .32 m radius, including chord approximation.
    tube = g.buffer(0.35)
    flags = BUILDING if len(nearby(tree, tube)) else 0
    if not land.covers(g):
        flags |= OFF_LAND
    if len(nearby(water, tube)):
        flags |= WATER
    return flags


def peak_grade(g, tiles):
    # Exactly split on grid lines and the NW-SE diagonals used by tileHeight.
    worst = 0.0
    points = list(g.coords)
    for (x, z), (u, v) in zip(points, points[1:]):
        span = math.hypot(u - x, v - z)
        if span < 1e-8:
            continue
        knots = {0.0, 1.0}
        for a, b in ((x, u), (z, v), (x - z, u - v)):
            for k in range(math.floor(min(a, b) / 32) + 1, math.ceil(max(a, b) / 32)):
                knots.add((32 * k - a) / (b - a))
        last = None
        for t in sorted(knots):
            h = terrain(tiles, x + (u - x) * t, z + (v - z) * t)
            if h is None:
                return None
            if last and t - last[0] > 1e-8:
                worst = max(worst, abs(h - last[1]) / ((t - last[0]) * span))
            last = t, h
    return worst


def tile_edges(t, tiles, layer, tree, water, index, totals, seams, used):
    tid = t["id"]
    o = origin(tid)
    land = layer["land"]
    s.prepare(land)
    bridge = {(name, tuple(r)): (lo, hi) for name, _, lo, hi, r in t["bridges"]}
    found = set()
    paths = [tuple(coords(r, o)) for _, _, _, r in t["centers"]]
    repeated = Counter(min(p, p[::-1]) for p in paths)
    gs = [s.LineString(p) for p in paths]
    rows = []
    for i, ((name, kind, width, r), g) in enumerate(zip(t["centers"], gs)):
        require(all(0 <= v <= 5120 for v in r) and 0 < width <= 1000, "way bounds")
        candidates = index.get((name, kind, tuple(r)), [])
        flags = clearance(g, land, tree, water)
        key = name, tuple(r)
        if key in bridge and kind in (2, 3, 9):
            found.add(key)
            flags |= BRIDGE
        if repeated[min(paths[i], paths[i][::-1])] > 1:
            flags |= DUPLICATE
        uid = part = sub = physical = lo = hi = 0
        measured = None
        if len(candidates) == 1:
            uid, part, sub, src, raw = candidates[0]
            used.add(uid)
            physical = int(src["physicalid"])
            lo, hi = levels(src)
            if src["status"] != "2":
                flags |= STATUS
            if key in bridge and kind in (2, 3, 9):
                if (lo, hi) != bridge[key]:
                    totals["bridge_level_mismatch"] += 1
                    flags |= UNKNOWN
            w = float(src.get("streetwidth", 0)) * 0.3048
            if 1 <= w <= 100:
                measured = round(w * 1000)
                require(round(w * 10) == width, "width mismatch")
            error = s.hausdorff_distance(g, raw, densify=0.25)
            totals["max_sampled_deviation_mm"] = max(totals["max_sampled_deviation_mm"], round(error * 1000))
            for point in (paths[i][0], paths[i][-1]):
                if any(a % SIZE == 0 for a in point):
                    seams[point, uid].add(tid)
        else:
            flags |= UNKNOWN
        if (lo, hi) != (13, 13):
            flags |= LEVEL
        grade = None if flags & (BRIDGE | LEVEL) else peak_grade(g, tiles)
        if grade is not None and grade > 0.20:
            totals["steep_ground"] += 1
        if grade is None or grade > 0.20:
            flags |= GRADE
        for bit, label in enumerate(
            (
                "unknown",
                "duplicate",
                "building",
                "outside_land",
                "water",
                "grade_or_unknown",
                "bridge",
                "status",
                "level_or_unknown",
            )
        ):
            if flags & (1 << bit):
                totals[label] += 1
        if not measured:
            totals["width_unknown"] += 1
        if kind in (5, 6, 7):
            totals["path"] += 1
            if not flags:
                totals["path_clear_screen_only"] += 1
        if flags & BRIDGE and flags & (OFF_LAND | WATER):
            totals["crossing_candidates"] += 1
        rows.append(
            [uid, part, sub, physical, lo, hi, measured, flags, None if grade is None else round(grade * 1000)]
        )
    require(found == set(bridge), "bridge missing its centre")
    if gs:
        a, b = s.STRtree(gs).query(gs, predicate="crosses")
        totals["interior_crossing_pairs"] += int(np.sum(a < b))
        tips = [s.Point(x) for p in paths for x in (p[0], p[-1])]
        a, b = s.STRtree(tips).query(tips, predicate="dwithin", distance=0.75)
        totals["near_miss_pairs"] += sum(
            1 for i, j in zip(a, b) if i < j and i // 2 != j // 2 and not tips[i].equals(tips[j])
        )
    return rows


def node_map(source):
    """A source end has one ID per exact lon/lat/level. Never weld on rounded XY."""
    mapping = {}
    rows = {}
    for r in source:
        pair = endpoints(r)
        if int(r["rw_type"]) not in KINDS or not pair or r["status"] != "2":
            continue
        uid = int(r["objectid"])
        rows[uid] = r
        for side, node in enumerate(pair):
            mapping[node] = min(mapping.get(node, 2 * uid + side), 2 * uid + side)
    result = {}
    for uid, row in rows.items():
        a, b = endpoints(row)
        result[uid] = (mapping[a], mapping[b], row["the_geom"]["coordinates"])
    return result


def ports(row, ring, o, nodes):
    uid, part = row[:2]
    if uid not in nodes or row[7] & (DUPLICATE | UNKNOWN | STATUS):
        return [0, 0]
    u, v, original = nodes[uid]
    result = []
    for side, (x, z) in enumerate((ring[:2], ring[-2:])):
        # Interior cuts continue only on this source part at the same absolute dm.
        e, n = TR.transform(*original[part][-side])
        if (round((e - 580000 - o[0]) * 10), round((4512000 - n - o[1]) * 10)) != (x, z):
            key = -(uid * 128 + part)
        elif not side and not part:
            key = u
        elif side and part == len(original) - 1:
            key = v
        else:
            key = -(uid * 128 + 64 + part + side)
        result.append(key)
    return result
