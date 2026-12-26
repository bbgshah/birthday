"""Metric vector preview, cropped to the plate. No basemap or runtime assets."""

from gate import WINDOW
from inputs import LOT, SPAWN


def draw(dest, gate, view):
    row, roads, buildings, game_walk, area = view
    svg = [
        """<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="920" viewBox="0 0 1080 920">
<title>Charles Street · Network clearance study</title>
<rect width="1080" height="920" fill="#102637"/>
<g font-family="DejaVu Sans,sans-serif" fill="#fcfaf2">
<text x="40" y="45" font-size="25" font-weight="bold">Charles Street  /  Mansion gate</text>
<text x="40" y="75" font-size="16" fill="#bad5de">West Village   ·   NYC planimetrics and game footprints   ·   UTM grid north up</text>
<svg x="40" y="100" width="1000" height="687.5" viewBox="0 0 160 110" overflow="hidden">
<rect width="160" height="110" fill="#f7f3e9"/>"""
    ]

    def xy(p):
        return f"{p[0] - 3700:.2f},{p[1] - 2200:.2f}"

    def polygon(g, fill, edge="none", w=0.1):
        if g.is_empty:
            return
        if hasattr(g, "geoms"):
            for part in g.geoms:
                polygon(part, fill, edge, w)
        elif g.geom_type == "Polygon":
            d = "".join("M" + " ".join(map(xy, r.coords)) + "Z" for r in [g.exterior, *g.interiors])
            svg.append(f'<path fill-rule="evenodd" d="{d}" fill="{fill}" stroke="{edge}" stroke-width="{w}"/>')

    def line(points, color, width):
        d = " ".join(map(xy, points))
        svg.append(
            f'<polyline points="{d}" stroke="{color}" fill="none" stroke-width="{width}" stroke-linecap="round"/>'
        )

    polygon(roads, "#bcc9d0")
    polygon(row, "#87d7c0")
    polygon(game_walk, "none", "#046261", 0.17)
    for b in buildings:
        polygon(b.intersection(WINDOW), "#42576a", "#ffffff", 0.13)
    polygon(LOT, "#1c3d56")
    svg.append('<text x="78" y="42" text-anchor="middle" font-weight="bold" font-size="2.5">MANSION</text>')
    line(gate["gate_m"], "#ff5b28", 0.78)
    for r in gate["routes"]:
        if "cm" in r:
            line([(x / 100, z / 100) for x, z in r["cm"]], "#cc3913", 0.62)
        x, z = r["target"]
        svg.append(
            f'<circle cx="{x - 3700}" cy="{z - 2200}" r=".86" fill="#102637" stroke="white" stroke-width=".28"/>'
        )
    svg.append(
        f'<circle cx="{SPAWN[0] - 3700}" cy="{SPAWN[1] - 2200}" r=".95" stroke="#a42e0b" stroke-width=".3"/>'
    )
    svg.append("""<text transform="translate(66 79) rotate(-12)" font-size="2.35" fill="#193449" letter-spacing=".32">CHARLES ST</text>
<rect x="4" y="100" width="31" height="7" fill="#102637"/>
<path d="M6 102v2h20v-2" stroke="white" stroke-width=".3" fill="none"/>
<text x="27" y="104.5" font-size="2.2">20 m</text></svg>
<g font-size="16"><rect x="40" y="818" width="18" height="14" fill="#87d7c0"/>
<text x="68" y="831">Mapped ROW sidewalk</text>
<path d="M294 824h25" stroke="#38a49c" stroke-width="3"/>
<text x="329" y="831">Game sidewalk edge</text>
<path d="M540 824h27" stroke="#ff6437" stroke-width="5"/>
<text x="577" y="831">Clearance candidate</text>
<circle cx="800" cy="824" r="6" stroke="white" fill="#102637"/>
<text x="816" y="831">DOT ramp point</text></g>
<text x="40" y="867" font-size="15" fill="#bad5de">Grey pavement · Slate building obstacles · No inferred street crossings or present-day access</text>
<text x="40" y="893" font-size="14" fill="#bad5de">NYC Open Data / OTI, DOT   ·   Fictional property and approach   ·   Diagnostic only</text></g></svg>""")
    (dest / "gate.svg").write_text("\n".join(svg) + "\n")
