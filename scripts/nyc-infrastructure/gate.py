"""A physical clearance study, with no inferred crossing or access rights."""

import math
from collections import deque

import numpy as np
import shapely as s

from inputs import APRON, LOT, SPAWN, estate, nearby, project, require, terrain
from network import peak_grade

WINDOW = s.box(3700, 2200, 3860, 2310)
RADIUS = 0.36


def route(area, start, target, step=0.5):
    """Bounded visibility shortcut of a four-neighbour search. Recheck every leg."""
    # Use an inward offset for the search and verify the actual swept volume below.
    safe = area.buffer(-RADIUS)
    s.prepare(safe)
    if not safe.covers(s.Point(start)):
        return None
    n = math.ceil(85 / step)
    axis = np.arange(-n, n + 1) * step
    mask = s.contains_xy(safe, start[0] + axis[None, :], start[1] + axis[:, None])

    def xy(p):
        return start[0] + p[0] * step, start[1] + p[1] * step

    def visible(a, b):
        return safe.covers(s.LineString([xy(a), xy(b)]))

    queue, prev = deque([(0, 0)]), {(0, 0): None}
    while queue:
        here = x, z = queue.popleft()
        for p in ((x - 1, z), (x + 1, z), (x, z - 1), (x, z + 1)):
            if p not in prev and max(map(abs, p)) <= n and mask[n + p[1], n + p[0]] and visible(here, p):
                queue.append(p)
                prev[p] = here
    end = min(prev, key=lambda p: math.dist(xy(p), target))
    if end == (0, 0) or math.dist(xy(end), target) > 2:
        return None
    reverse = []
    while end is not None:
        reverse.append(end)
        end = prev[end]
    path = [reverse.pop()]
    while reverse:
        j = next(i for i, p in enumerate(reverse) if visible(path[-1], p))
        path.append(reverse[j])
        del reverse[j:]
    # Candidate points are ultimately encoded in whole centimetres.
    g = s.LineString([(round(x, 2), round(z, 2)) for x, z in map(xy, path)])
    if not area.covers(g.buffer(0.34)):
        return None
    return g


def study(source, tiles, layers, tree, water):
    spawn = s.Point(SPAWN)
    walks = [project(r) for r in source["walk"] if r["sub_code"] == "380000"]
    block = [g for g in walks if g.contains(spawn)]
    require(len(block) == 1, "ambiguous ROW at exit")
    roads = s.union_all([project(r) for r in source["road"]]).intersection(WINDOW)
    dcm = [
        r
        for r in source["dcm"]
        if r["street_nm"] == "Charles Street"
        and r.get("feat_type") == "Mapped_St"
        and r.get("feat_statu") == "City_St"
        and r.get("build_stat") == "Improved"
    ]
    street = min(dcm, key=lambda r: project(r).distance(spawn))
    pavement = next(r for r in source["city"] if r["physicalid"] == "643")
    t = layers["7,4"]
    obstacles = nearby(tree, WINDOW)
    exclusions = s.union_all([*obstacles, *nearby(water, WINDOW), roads, LOT])
    # Permit only the existing fictional apron as a connector to the base land mask.
    dry = t["land"].union(APRON).intersection(project(source["boundary"][0]))
    area = block[0].intersection(WINDOW).intersection(dry).difference(exclusions)
    planned = []
    for direction, street_name in [("west", "WASHINGTON STREET"), ("east", "GREENWICH STREET")]:
        ramps = [
            (r["rampid"], project(r))
            for r in source["ramp"]
            if {r["stname1"], r["stname2"]} == {street_name, "CHARLES STREET"}
        ]
        rid, point = min(ramps, key=lambda p: (p[1].distance(area), p[0]))
        g = route(area, SPAWN, (point.x, point.y))
        row = dict(side=direction, ramp=rid, target=[round(point.x, 2), round(point.y, 2)])
        if g is not None:
            grade = peak_grade(g, tiles)
            require(grade is not None and grade <= 0.2, "terrain screen")
            row.update(
                length_m=round(g.length, 2),
                stops_short_m=round(point.distance(s.Point(g.coords[-1])), 2),
                ground_grade_permille=round(grade * 1000),
                cm=[[round(x * 100), round(z * 100)] for x, z in g.coords],
            )
        planned.append(row)
    game_walk = s.union_all(t["walk"]).intersection(WINDOW)
    row_walk = s.union_all(walks).intersection(WINDOW)
    game_road = s.union_all(t["roads"]).intersection(WINDOW)
    gate = s.LineString([estate(17, 28), estate(17, 30), SPAWN])
    require(not len(nearby(tree, gate.buffer(0.34))) and dry.covers(gate), "gate clearance")
    result = dict(
        gate_m=list(gate.coords),
        spawn_m=list(SPAWN),
        spawn_grid_y_m=round(terrain(tiles, *SPAWN), 3),
        approach_y_m=4.9,
        gate_segment_m=round(gate.length, 2),
        cscl_pavement_ft=pavement["streetwidth"],
        dcm_mapped_width_raw=street["streetwidt"],
        cscl_distance_m=round(project(pavement).distance(spawn), 3),
        dcm_distance_m=round(project(street).distance(spawn), 3),
        roadbed_distance_m=round(roads.distance(spawn), 3),
        window_m=list(WINDOW.bounds),
        row_area_m2=round(row_walk.area, 1),
        game_walk_area_m2=round(game_walk.area, 1),
        walk_iou=round(row_walk.intersection(game_walk).area / row_walk.union(game_walk).area, 4),
        road_iou=round(roads.intersection(game_road).area / roads.union(game_road).area, 4),
        routes=planned,
    )
    return result, (row_walk, roads, obstacles, game_walk, area)
