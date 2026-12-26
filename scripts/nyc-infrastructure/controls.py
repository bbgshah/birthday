"""Independent NYC layer comparisons. Distances are diagnostics, never access flags."""

import numpy as np
import shapely as s
from pyproj import Transformer

from inputs import (
    INV,
    SPAWN,
    TR,
    coords,
    nearby,
    origin,
    project,
    require,
    terrain,
    tile_id,
)
from network import KINDS, components, endpoints, junctions

# Explicit approximate cross-datum comparison. Never feed these samples to terrain.
TO_UTM = Transformer.from_crs(6347, 32618, always_xy=True)


def stats(values):
    return [round(float(a), 3) for a in np.percentile(values, [0, 50, 95, 100])] if values else []


def lidar(records, tiles, bridge):
    result = {}
    for key, r in records.items():
        ground = r["las_class"] == 2
        medians, diffs, distances = [], [], []
        for e, n, count, lo, mid, hi in r["cells"]:
            require(count >= 5 and lo <= mid <= hi, "lidar order")
            east, north = TO_UTM.transform(e, n)
            x, z = east - 580000, 4512000 - north
            medians.append(mid / 100)
            if ground:
                diffs.append(terrain(tiles, x, z) - mid / 100)
            else:
                distances.append(bridge.distance(s.Point(x, z)))
        result[key] = dict(
            classification=r["las_class"],
            cells=len(medians),
            median_z_m=stats(medians),
            grid_minus_ground_m=stats(diffs),
            distance_to_ped_line_m=stats(distances),
        )
    return result


def check_bridge(source, tiles, tree):
    def ped(row):
        return "BROOKLYN BR" in row.get("full_street_name", "") and "PED" in row["full_street_name"]

    full = [r for r in source["brooklyn"] if ped(r)]
    local = [r for r in source["city"] if ped(r)]
    graph, _ = components([endpoints(r) for r in full])
    approaches = []
    for p in sorted(graph):
        if len(graph[p]) == 1:
            e, n = TR.transform(*p[:2])
            x, z = e - 580000, 4512000 - n
            approaches.append(
                dict(
                    lon_lat_level=p,
                    xy_m=[round(x, 2), round(z, 2)],
                    tile=tile_id(x, z),
                    present=tile_id(x, z) in tiles,
                )
            )
    official = s.union_all([project(r) for r in full])
    deck = project(source["structure"][0])
    packed = s.union_all(
        [
            s.LineString(coords(r, origin(tid)))
            for tid, t in tiles.items()
            for name, _, _, _, r in t["bridges"]
            if "BROOKLYN BR" in name and "PED" in name
        ]
    )
    return dict(
        source=junctions(full),
        manhattan=junctions(local),
        endpoints=approaches,
        full_records=len(full),
        manhattan_records=len(local),
        full_network_m=round(official.length, 2),
        packed_bridge_m=round(packed.length, 2),
        source_outside_packed_05m=round(official.difference(packed.buffer(0.5)).length, 2),
        packed_outside_structure_m=round(packed.difference(deck).length, 2),
        building_xy_contacts=len(nearby(tree, packed)),
        deck_profile=None,
        game_marker_distance_m=round(official.distance(s.Point(4737, 5384)), 2),
    ), official


def compare(source, tiles, layers, tree, buildings):
    ref = project(source["boundary"][0])
    land = s.union_all([v["land"] for v in layers.values()])
    bb, line = check_bridge(source, tiles, tree)
    parks = s.union_all([g for layer in layers.values() for g in layer["parks"]])
    central = project(source["central"][0])
    shore = project(source["water"][0]).intersection(s.box(3300, 2050, 3650, 2500))
    require(not shore.is_empty, "Hudson shoreline")
    points = s.get_coordinates(s.segmentize(shore, 10))
    distances = s.distance(land.boundary, s.points(points))
    bins = {}
    for r in source["tower"]:
        g = project(r)
        b = buildings[int(r["bin"])]
        bins[r["bin"]] = dict(
            centroid_error_m=round(g.centroid.distance(b.centroid), 3),
            iou=round(g.intersection(b).area / g.union(b).area, 4),
        )
    targets = {}
    for label, x, z in [
        ("Mansion", *SPAWN),
        ("Times Square", 5633, -388),
        ("Central Park South", 6680, -1133),
        ("Hudson riverfront", 3528, 2311),
        ("Inwood", 10843, -12630),
        ("Brooklyn Bridge", 4737, 5384),
    ]:
        p = s.Point(x, z)
        lon, lat = INV.transform(580000 + x, 4512000 - z)
        targets[label] = dict(
            lon_lat=[round(lon, 7), round(lat, 7)],
            game_land=land.covers(p),
            dcp_land=ref.covers(p),
            building=bool(len(nearby(tree, p))),
            shoreline_m=round(shore.distance(p), 2) if label.startswith("Hudson") else None,
        )
    return dict(
        markers=targets,
        buildings=bins,
        brooklyn=bb,
        grid_lidar=lidar(source["lidar"], tiles, line),
        central_park_source_m2=round(central.area),
        central_park_covered_fraction=round(parks.intersection(central).area / central.area, 4),
        hudson_samples=len(points),
        hudson_land_edge_m=stats(distances.tolist()),
        game_land_m2=round(land.area),
        dcp_land_m2=round(ref.area),
        land_disagreement_m2=round(land.symmetric_difference(ref).area),
        source_graph=junctions([r for r in source["city"] if int(r["rw_type"]) in KINDS]),
    )
