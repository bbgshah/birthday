import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  ShapeUtils,
  Vector2,
  Vector3,
} from 'three';

type Point = [x: number, y: number, z: number];
type Finish = (normal: Vector3, height: number) => Color;

const scale = 0.41;
const wheelCenters = [-1.43, 1.43];
const tireRadius = 0.345;
const archRadius = 0.378;
const archFlare = 0.032;

// Bake reflections into the paint and glass so they read under the city's
// night lighting. The entire car still uses one mesh and one material.
const solid = (hex: number): Finish => {
  const color = new Color(hex);
  return () => color;
};
let teal = new Color(0x008f79);
const sky = new Color(0x83cec9);
const paint: Finish = (normal, height) => {
  const up = Math.max(0, normal.y);
  const horizon = Math.exp(-Math.pow((normal.y - 0.19) / 0.16, 2));
  const light = 0.52 + 0.30 * up + 0.16 * Math.max(0, normal.x) + 0.09 * height;
  return teal.clone().multiplyScalar(light).lerp(sky, 0.25 * horizon + 0.15 * up);
};
const glass: Finish = (normal, height) => new Color(0x101c25)
  .lerp(sky, Math.max(0, height - 0.95) * 0.26 + Math.max(0, normal.y) * 0.12);

const rubber = solid(0x12161a);
const carbon = solid(0x141b20);
const shadow = solid(0x070d10);
const trim = solid(0x344349);
const alloy = solid(0x697780);
const headlight = solid(0xe7fbff);
const tailLight = solid(0xff3047);

class CarGeometry {
  private positions: number[] = [];
  private colors: number[] = [];

  add(geometry: BufferGeometry, finish: Finish) {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const index = geometry.getIndex();
    const direction = new Vector3();
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i++) {
      const vertex = index ? index.getX(i) : i;
      const height = position.getY(vertex);
      this.positions.push(position.getX(vertex) * scale, height * scale, position.getZ(vertex) * scale);
      direction.set(normal.getX(vertex), normal.getY(vertex), normal.getZ(vertex));
      const color = finish(direction, height);
      this.colors.push(color.r, color.g, color.b);
    }
    geometry.dispose();
  }

  surface(points: Point[], indices: number[], finish: Finish) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(points.flat()), 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    this.add(geometry, finish);
  }

  // Join two rails with a strip of triangles.
  strip(first: Point[], second: Point[], finish: Finish, reverse = false) {
    const points = first.flatMap((point, i) => [point, second[i]]);
    const indices: number[] = [];
    for (let i = 0; i < points.length - 2; i += 2) {
      indices.push(...(reverse ? [i, i + 1, i + 2, i + 1, i + 3, i + 2]
        : [i, i + 2, i + 1, i + 1, i + 2, i + 3]));
    }
    this.surface(points, indices, finish);
  }

  panel(outline: [number, number][], position: (u: number, v: number) => Point, finish: Finish) {
    const indices = ShapeUtils.triangulateShape(outline.map(([u, v]) => new Vector2(u, v)), []).flat();
    this.surface(outline.map(([u, v]) => position(u, v)), indices, finish);
  }

  box([x, y, z]: Point, [width, height, depth]: Point, finish: Finish, angle = 0) {
    const box = new BoxGeometry(width, height, depth);
    box.rotateZ(angle).translate(x, y, z);
    this.add(box, finish);
  }

  wheelDisc(x: number, z: number, radius: number, width: number, finish: Finish) {
    const disc = new CylinderGeometry(radius, radius, width, 18);
    disc.rotateX(Math.PI / 2).translate(x, tireRadius, z);
    this.add(disc, finish);
  }

  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

// x, half-width at the shoulder, center height, shoulder height.
const body = [
  [-2.37, 0.82, 0.81, 0.73], [-2.19, 0.92, 0.95, 0.85],
  [-1.50, 0.97, 0.98, 0.87], [-0.71, 0.92, 0.94, 0.83],
  [0.49, 0.92, 0.96, 0.85], [1.22, 0.97, 0.96, 0.86],
  [1.83, 0.96, 0.89, 0.81], [2.13, 0.92, 0.84, 0.75],
  [2.37, 0.83, 0.76, 0.69],
];
// x, half-width at the window sill, sill height, half-width at the roof, roof height.
const cabin = [
  [-1.66, 0.77, 0.93, 0.56, 0.98], [-1.28, 0.78, 0.93, 0.61, 1.24],
  [-0.88, 0.78, 0.92, 0.65, 1.42], [-0.48, 0.78, 0.91, 0.66, 1.47],
  [0.09, 0.77, 0.92, 0.63, 1.46], [0.40, 0.76, 0.93, 0.61, 1.39],
  [0.73, 0.75, 0.94, 0.57, 1.23], [1.07, 0.73, 0.94, 0.51, 0.98],
];

function profile(rows: number[][], x: number) {
  const next = rows.findIndex(row => x <= row[0]);
  if (next === 0) return rows[0];
  if (next < 0) return rows[rows.length - 1];
  const [left, right] = [rows[next - 1], rows[next]];
  const t = (x - left[0]) / (right[0] - left[0]);
  return left.map((value, i) => value + t * (right[i] - value));
}

function sample(rows: number[][], start: number, end: number, extra: number[] = []) {
  return [...new Set([start, end, ...rows.map(row => row[0]), ...extra])]
    .filter(x => x >= start && x <= end).sort((a, b) => a - b);
}

const nose = (z: number) => 2.37 - 0.25 * z * z;
const rear = (z: number) => -2.37 + 0.17 * z * z;

function shell(car: CarGeometry) {
  const arches = wheelCenters.flatMap(center => [
    center - archRadius - archFlare,
    ...Array.from({ length: 13 }, (_, i) => center - archRadius * Math.cos(i * Math.PI / 12)),
    center + archRadius + archFlare,
  ]);
  const sections = sample(body, -2.37, 2.37, arches);

  for (const side of [-1, 1]) {
    const rows = sections.map(x => {
      const [, width, top, shoulder] = profile(body, x);
      const wheelOffset = Math.min(...wheelCenters.map(center => Math.abs(center - x)));
      const lower = wheelOffset <= archRadius
        ? tireRadius + Math.sqrt(archRadius ** 2 - wheelOffset ** 2)
        : 0.18 + (tireRadius - 0.18) * Math.max(0, 1 - (wheelOffset - archRadius) / archFlare);
      const hood = Math.max(0, 1 - Math.abs(x - 1.42) / 0.57);
      const point = (y: number, z: number): Point => [
        x + (nose(z) - 2.37) * Math.max(0, (x - 1.8) / 0.57)
          + (rear(z) + 2.37) * Math.max(0, (-x - 1.9) / 0.47),
        y, side * z,
      ];
      return [
        point(top, 0), point(top - 0.014 + 0.016 * hood, width * 0.47),
        point(top - 0.046 - 0.016 * hood, width * 0.80),
        point(shoulder, width), point(shoulder - (shoulder - lower) * 0.46, width - 0.014),
        point(lower + 0.021, width - 0.035), point(lower, width - 0.053),
        point(lower, width - 0.17),
      ];
    });
    for (let rail = 0; rail < 7; rail++) {
      car.strip(rows.map(row => row[rail]), rows.map(row => row[rail + 1]),
        rail === 6 ? carbon : paint, side === 1);
    }
    for (const row of [rows[0], rows[rows.length - 1]]) {
      car.strip(row.slice(0, 7), row.slice(0, 7).map(([x, y]) => [x, y, 0]), paint);
    }
    for (const x of wheelCenters) {
      car.wheelDisc(x, side * 0.816, tireRadius, 0.22, rubber);
      car.wheelDisc(x, side * 0.927, 0.256, 0.013, trim);
      car.wheelDisc(x, side * 0.935, 0.224, 0.010, shadow);
      for (let spoke = 0; spoke < 10; spoke++) {
        const a = spoke * Math.PI / 5;
        car.box([x + 0.145 * Math.cos(a), tireRadius + 0.145 * Math.sin(a), side * 0.943],
          [0.181, 0.023, 0.012], alloy, a + 0.08);
      }
      car.wheelDisc(x, side * 0.946, 0.083, 0.022, alloy);
      car.wheelDisc(x, side * 0.959, 0.039, 0.009, trim);
    }
    car.box([0, 0.174, side * 0.875], [1.99, 0.060, 0.074], carbon);
  }
}

function greenhouse(car: CarGeometry) {
  for (const side of [-1, 1]) {
    const point = (x: number, t: number): Point => {
      const [, baseWidth, baseHeight, topWidth, topHeight] = profile(cabin, x);
      return [x, baseHeight + (topHeight - baseHeight) * t, side * (baseWidth + (topWidth - baseWidth) * t)];
    };
    const sections = sample(cabin, -1.66, 1.07);
    const reverse = side === 1;
    const sideStrip = (start: number, end: number, low: number, high: number, finish: Finish) => {
      const xs = sample(cabin, start, end);
      car.strip(xs.map(x => point(x, high)), xs.map(x => point(x, low)), finish, reverse);
    };
    const roofStrip = (start: number, end: number, finish: Finish) => {
      const xs = sample(cabin, start, end);
      const edge = xs.map(x => point(x, 1));
      car.strip(xs.map(x => {
        const [, y] = point(x, 1);
        return [x, y + 0.041, 0];
      }), edge, finish, reverse);
    };
    roofStrip(-1.66, -1.49, paint);
    roofStrip(-1.49, -0.89, glass);
    roofStrip(-0.89, 0.41, carbon);
    roofStrip(0.41, 0.98, glass);
    roofStrip(0.98, 1.07, paint);

    car.strip(sections.map(x => point(x, 0.11)), sections.map(x => point(x, 0)), paint, reverse);
    car.strip(sections.map(x => point(x, 1)), sections.map(x => point(x, 0.94)), paint, reverse);
    sideStrip(-1.66, -1.43, 0.11, 0.94, paint);
    sideStrip(-1.43, -0.39, 0.11, 0.94, glass);
    sideStrip(-0.39, -0.29, 0.11, 0.94, carbon);
    sideStrip(-0.29, 0.87, 0.11, 0.94, glass);
    sideStrip(0.87, 1.07, 0.11, 0.94, paint);

    car.box([0.67, 1.03, side * 0.80], [0.10, 0.049, 0.13], carbon);
    const mirrorTop: Point[] = [[0.74, 1.095, side * 0.81], [0.76, 1.11, side * 0.96],
      [0.69, 1.127, side * 1.05], [0.55, 1.108, side * 1.02], [0.52, 1.069, side * 0.88]];
    const mirrorBottom: Point[] = mirrorTop.map(([x, y, z]) => [x, y - 0.065, z * 0.985]);
    car.strip([...mirrorTop, mirrorTop[0]], [...mirrorBottom, mirrorBottom[0]], paint, reverse);
    car.surface(mirrorTop, [0, 2, 1, 0, 3, 2, 0, 4, 3], paint);
    car.strip(mirrorTop.slice(3).map(([x, y, z]) => [x - 0.006, y - 0.008, z]),
      mirrorBottom.slice(3).map(([x, y, z]) => [x - 0.006, y + 0.007, z]), glass);
    for (const x of [-1.09, -0.22]) {
      const [, width] = profile(body, x);
      car.box([x, 0.802, side * width], [0.14, 0.021, 0.035], trim);
    }
    for (const x of [-0.99, -0.34, 0.91]) {
      const [, width, , shoulder] = profile(body, x);
      const low = 0.22;
      const high = shoulder - 0.018;
      car.box([x, (high + low) / 2, side * (width - 0.022)],
        [0.014, high - low, 0.03], trim, x === 0.91 ? 0.08 : -0.05);
    }
  }
}

function fascia(car: CarGeometry) {
  const splitter = [[-0.81, 0.20], [-0.78, 0.15], [0.78, 0.15], [0.81, 0.20], [0.67, 0.24], [-0.67, 0.24]] as [number, number][];
  car.panel(splitter, (z, y) => [nose(z) + 0.036, y, z], carbon);
  for (const side of [-1, 1]) {
    const front = (depth: number) => (z: number, y: number): Point => [nose(z) + depth, y, side * z];
    const back = (depth: number) => (z: number, y: number): Point => [rear(z) - depth, y, side * z];
    const grille: [number, number][] = [
      [0.026, 0.65], [0.093, 0.69], [0.279, 0.682], [0.352, 0.61], [0.370, 0.48],
      [0.339, 0.31], [0.272, 0.217], [0.103, 0.213], [0.045, 0.264], [0.021, 0.40],
    ];
    car.panel(grille, front(0.021), trim);
    car.panel(grille.map(([z, y]) => [0.19 + (z - 0.19) * 0.87, 0.455 + (y - 0.455) * 0.91]), front(0.029), shadow);
    for (let i = 0; i < 8; i++) {
      const y = 0.27 + i * 0.047;
      const min = 0.049 + (i === 0 ? 0.031 : 0);
      const max = [0.272, 0.30, 0.32, 0.333, 0.337, 0.329, 0.32, 0.30][i];
      car.panel([[min, y], [max, y], [max, y + 0.014], [min, y + 0.014]], front(0.035), carbon);
    }

    car.panel([[0.38, 0.611], [0.48, 0.65], [0.81, 0.696], [0.835, 0.659],
      [0.79, 0.596], [0.48, 0.559], [0.403, 0.577]], front(0.045), carbon);
    car.panel([[0.415, 0.611], [0.44, 0.619], [0.474, 0.588], [0.552, 0.598], [0.566, 0.635],
      [0.592, 0.641], [0.578, 0.586], [0.464, 0.572]], front(0.053), headlight);
    car.panel([[0.622, 0.638], [0.647, 0.644], [0.675, 0.614], [0.774, 0.63], [0.802, 0.67],
      [0.822, 0.671], [0.792, 0.615], [0.663, 0.594]], front(0.053), headlight);
    car.panel([[0.391, 0.229], [0.754, 0.231], [0.806, 0.288], [0.717, 0.420],
      [0.616, 0.395], [0.515, 0.335]], front(0.024), shadow);
    for (let i = 0; i < 3; i++) {
      const y = 0.255 + i * 0.037;
      car.panel([[0.45 + i * 0.056, y], [0.758, y], [0.751, y + 0.011],
        [0.463 + i * 0.056, y + 0.011]], front(0.032), trim);
    }

    car.panel([[0.12, 0.68], [0.21, 0.723], [0.79, 0.724], [0.83, 0.665],
      [0.69, 0.605], [0.31, 0.623]], back(0.026), shadow);
    car.panel([[0.16, 0.678], [0.27, 0.69], [0.79, 0.704], [0.796, 0.675],
      [0.68, 0.644], [0.61, 0.663], [0.27, 0.661]], back(0.034), tailLight);
    car.panel([[0, 0.19], [0.79, 0.19], [0.814, 0.285], [0.62, 0.318], [0, 0.271]], back(0.02), carbon);
    for (const z of [0.50, 0.66]) {
      const exhaust = new CylinderGeometry(0.052, 0.052, 0.11, 10);
      exhaust.rotateZ(Math.PI / 2).translate(-2.35, 0.229, side * z);
      car.add(exhaust, alloy);
      const opening = new CylinderGeometry(0.037, 0.037, 0.006, 10);
      opening.rotateZ(Math.PI / 2).translate(-2.407, 0.229, side * z);
      car.add(opening, shadow);
    }
  }
  const badge = new CylinderGeometry(0.040, 0.040, 0.012, 12);
  badge.rotateZ(-0.45).translate(2.32, 0.768, 0);
  car.add(badge, alloy);
  const center = new CylinderGeometry(0.027, 0.027, 0.016, 12);
  center.rotateZ(-0.45).translate(2.322, 0.771, 0);
  car.add(center, solid(0x70b5dc));
}

const geometries = new Map<number, BufferGeometry>();
const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });

// Paint colors the traffic cars are randomly picked from.
export const CAR_PAINTS = [
  0x008f79, 0xc4162a, 0xe9e9ec, 0x1a1c20, 0x9aa3ab, 0x1f4fb4,
  0xe5b81c, 0xe0661a, 0x6a2fa0, 0x4a525a, 0x7a1220, 0x2f8f3e,
];

// One merged geometry per paint color (paint is baked into vertex colors); shared by all cars of that color.
export function createBmwM3(hex = 0x008f79) {
  let geometry = geometries.get(hex);
  if (!geometry) {
    teal = new Color(hex);
    const car = new CarGeometry();
    shell(car);
    greenhouse(car);
    fascia(car);
    geometry = car.build();
    geometries.set(hex, geometry);
  }
  const group = new Group();
  group.name = 'BMW M3';
  group.add(new Mesh(geometry, material));
  return group;
}
