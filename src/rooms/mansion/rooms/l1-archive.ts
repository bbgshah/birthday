// @ts-nocheck
// L1 bedroom and birthday balcony geometry recovered from 0e2e18d.
import * as THREE from "three";

export function buildOriginalL1(scene: THREE.Group) {
  const RBC = {},
    GC = {},
    U = new THREE.SphereGeometry(1, 18, 12);
  const M = (color, options = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...options });
  const PT = (
    geometry,
    material,
    x,
    y,
    z,
    group = scene,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    (group || scene).add(mesh);
    return mesh;
  };
  const RB = (
    w,
    h,
    d,
    x,
    y,
    z,
    material,
    group,
    r = Math.min(0.022, 0.35 * Math.min(w, h, d)),
  ) => PT(rbg(w, h, d, r), material, x, y, z, group);
  // Keep the archive furniture static. The original drawer fronts and pulls are retained.
  const DR = (p, x, y, z, w, h, thickness, mat, length, handleY, depth) => {
    RB(w, h, thickness, x, y, z, mat, p);
    PT(
      cyl(0.008, 0.008, length, 8),
      metalM,
      x,
      y + handleY,
      z + 0.03,
      p,
      0,
      0,
      Math.PI / 2,
    );
  };
  const woodM = M(0x75513b, { map: grainTex(), roughness: 0.55 });
  const wallPattern = mkWall(256);
  wallPattern.colorSpace = THREE.SRGBColorSpace;
  wallPattern.repeat.set(4, 2);
  const wallM = M(0xffffff, { map: wallPattern });
  const metalM = M(0xdcdbe0, { metalness: 0.72, roughness: 0.3 });
  const darkM = M(0x2b232c, { roughness: 0.5 });

  const floor = PT(
    new THREE.PlaneGeometry(8, 8),
    M(0xffffff, { map: plankTex(), roughness: 0.48 }),
    0,
    0,
    0,
    scene,
    -Math.PI / 2,
  );
  floor.name = "Original L1 plank floor";
  const ceiling = M(0xe9b8c9);
  const silver = M(0xd6dce2, { metalness: 0.74, roughness: 0.32 });
  const glass = M(0xb4c4d8, {
    transparent: true,
    opacity: 0.26,
    roughness: 0.28,
  });
  const sky = new THREE.MeshBasicMaterial({
    map: archiveSky(),
    side: THREE.DoubleSide,
  });
  RB(0.18, 3.2, 8, -4, 1.6, 0, wallM);
  RB(0.18, 3.2, 1.1, 4, 1.6, -3.45, wallM);
  RB(0.18, 3.2, 4.9, 4, 1.6, 1.55, wallM);
  RB(0.18, 1.0, 2.0, 4, 2.7, -1.9, wallM);
  for (const z of [-2.9, -0.9]) RB(0.17, 2.24, 0.055, 4, 1.12, z, silver);
  RB(0.17, 0.055, 2.09, 4, 2.21, -1.9, silver);

  for (const x of [-3.05, 3.05]) RB(1.9, 3.2, 0.18, x, 1.6, -4, wallM);
  RB(4.2, 0.85, 0.18, 0, 0.425, -4, wallM);
  RB(4.2, 0.45, 0.18, 0, 2.975, -4, wallM);
  PT(new THREE.PlaneGeometry(4.2, 1.9), sky, 0, 1.8, -4.11).name =
    "Original north window";
  for (const x of [-2.1, 0, 2.1]) RB(0.06, 1.9, 0.12, x, 1.8, -3.94, silver);
  RB(4.32, 0.085, 0.35, 0, 0.85, -3.92, silver);
  RB(8, 0.16, 8, 0, 3.22, 0, ceiling);

  // The lift opens into an empty landing. Turn right at the inner opening
  // to pass the original desk without moving its furniture.
  RB(5.2, 0.16, 2.2, 0, -0.08, 5.1, wallM);
  RB(5.2, 0.15, 2.2, 0, 3.2, 5.1, ceiling);
  for (const x of [-2.6, 2.6]) RB(0.16, 3.2, 2.2, x, 1.6, 5.1, wallM);
  RB(4, 3.2, 0.18, -2, 1.6, 4, wallM);
  RB(1.6, 3.2, 0.18, 3.2, 1.6, 4, wallM);
  RB(2.4, 0.48, 0.18, 1.2, 2.96, 4, wallM);
  for (const x of [-1.82, 1.82]) RB(1.58, 3.2, 0.2, x, 1.6, 6.2, wallM);
  RB(2.1, 0.49, 0.2, 0, 2.96, 6.2, wallM);

  const tiles = M(0x6a6072);
  RB(4.2, 0.14, 4.7, 6.1, -0.071, -1.85, tiles).name = "Original L1 balcony";
  for (const [x, z, width, depth] of [
    [6.1, -4.2, 4.2, 0.05],
    [6.1, 0.5, 4.2, 0.05],
    [8.2, -1.85, 0.05, 4.7],
  ]) {
    RB(width, 0.044, depth, x, 1.08, z, silver);
    RB(width, 0.9, Math.max(0.018, depth - 0.025), x, 0.53, z, glass);
    for (const t of [-0.46, -0.15, 0.15, 0.46])
      RB(
        0.044,
        1.08,
        0.044,
        x + (width > depth ? t * width : 0),
        0.54,
        z + (depth > width ? t * depth : 0),
        silver,
      );
  }
  PT(
    new THREE.PlaneGeometry(18, 10),
    sky,
    9.2,
    2.6,
    -1.85,
    scene,
    0,
    -Math.PI / 2,
  ).name = "Balcony evening vista";
  PT(new THREE.PlaneGeometry(10, 8), sky, 6.2, 2.4, -5.3).name =
    "Balcony north vista";
  PT(new THREE.PlaneGeometry(10, 8), sky, 6.2, 2.4, 1.5).name =
    "Balcony south vista";
  buildBalconyCake();

  buildBed();
  buildBench();
  PT(
    new THREE.CylinderGeometry(1.4, 1.4, 0.02, 96),
    M(0xffb3cc),
    0,
    0.011,
    0.3,
  ).name = "Pink rug border";
  PT(
    new THREE.CylinderGeometry(0.9, 0.9, 0.02, 96),
    M(0xfff4e4),
    0,
    0.021,
    0.3,
  );
  const rug = PT(
    new THREE.PlaneGeometry(1, 1),
    M(0xffffff, {
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    0,
    0.034,
    0.3,
    scene,
    -Math.PI / 2,
    0,
    Math.PI / 2,
  );
  rug.name = "Original Hello Kitty rug";
  rug.visible = false;
  new THREE.TextureLoader().load(
    new URL("../../../assets/l1-rug.png", import.meta.url).href,
    (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      rug.material.map = texture;
      rug.material.needsUpdate = true;
      rug.scale.set(
        1.35,
        (1.35 * texture.image.height) / texture.image.width,
        1,
      );
      rug.visible = true;
    },
  );
  const desk = new THREE.Group();
  desk.position.set(-1, 0, 3.6);
  desk.rotation.y = Math.PI;
  scene.add(desk);
  buildDesk(desk);
  RB(0.36, 0.015, 0.24, 0, 0.79, 0.03, darkM, desk);
  const laptop = RB(0.36, 0.232, 0.012, 0, 0.916, -0.09, darkM, desk);
  laptop.rotation.x = -0.18;
  buildChair(desk);
  const tv = new THREE.Group();
  tv.position.set(-3.72, 0, 0.5);
  tv.rotation.y = Math.PI / 2;
  scene.add(tv);
  buildTV(tv);
  function rbg(w, h, d, r) {
    r = Math.min(r, 0.49 * w, 0.49 * h, 0.49 * d);
    var key = [w, h, d, r]
      .map(function (v) {
        return v.toFixed(4);
      })
      .join();
    if (RBC[key]) return RBC[key];
    var i,
      ix,
      iy,
      iz,
      a,
      b,
      c,
      l,
      g = new THREE.BoxGeometry(2, 2, 2, 6, 6, 6),
      p = g.attributes.position,
      nr = g.attributes.normal,
      CC = [-1, -1, -1, 0, 1, 1, 1],
      OO = [-1, -0.5, 0, 0, 0, 0.5, 1],
      ax = w / 2 - r,
      ay = h / 2 - r,
      az = d / 2 - r;
    for (i = 0; i < p.count; i++) {
      ix = Math.round(3 * (p.getX(i) + 1));
      iy = Math.round(3 * (p.getY(i) + 1));
      iz = Math.round(3 * (p.getZ(i) + 1));
      a = OO[ix];
      b = OO[iy];
      c = OO[iz];
      l = Math.sqrt(a * a + b * b + c * c) || 1;
      a /= l;
      b /= l;
      c /= l;
      p.setXYZ(
        i,
        CC[ix] * ax + a * r,
        CC[iy] * ay + b * r,
        CC[iz] * az + c * r,
      );
      nr.setXYZ(i, a, b, c);
    }
    return (RBC[key] = g);
  }
  function cyl(rt, rb, h, n) {
    var k = [rt, rb, h, n].join();
    return GC[k] || (GC[k] = new THREE.CylinderGeometry(rt, rb, h, n || 16));
  }
  function lathe(pts, n) {
    return new THREE.LatheGeometry(
      pts.map(function (p) {
        return new THREE.Vector2(p[0], p[1]);
      }),
      n || 24,
    );
  }
  function smoothN(g) {
    var i,
      k,
      a,
      x,
      y,
      z,
      l,
      p = g.attributes.position,
      n = g.attributes.normal,
      map = {};
    for (i = 0; i < p.count; i++) {
      k =
        Math.round(2e3 * p.getX(i)) +
        "," +
        Math.round(2e3 * p.getY(i)) +
        "," +
        Math.round(2e3 * p.getZ(i));
      (map[k] || (map[k] = [])).push(i);
    }
    for (k in map) {
      a = map[k];
      if (!(a.length < 2)) {
        x = y = z = 0;
        for (i = 0; i < a.length; i++) {
          x += n.getX(a[i]);
          y += n.getY(a[i]);
          z += n.getZ(a[i]);
        }
        l = Math.hypot(x, y, z) || 1;
        for (i = 0; i < a.length; i++) n.setXYZ(a[i], x / l, y / l, z / l);
      }
    }
    return g;
  }
  function softGeo(w, h, d, o) {
    o = o || {};
    var i,
      X,
      Y,
      Z,
      k,
      yy,
      e = o.e || 0.5,
      pn = o.pinch || 0,
      wr = o.wr || 0,
      g = new THREE.SphereGeometry(1, o.sx || 28, o.sy || 18),
      p = g.attributes.position;
    function sp(v) {
      return Math.sign(v) * Math.pow(Math.abs(v), e);
    }
    for (i = 0; i < p.count; i++) {
      X = sp(p.getX(i));
      Y = sp(p.getY(i));
      Z = sp(p.getZ(i));
      k = 1 - pn * Math.pow(Math.abs(X * Z), 1.5);
      yy = Y * k;
      wr &&
        Y > 0 &&
        (yy +=
          wr *
          (Math.sin(7.3 * X + 3.1 * Z) * Math.sin(6.1 * Z - 2.3 * X) +
            0.5 * Math.sin(13 * X + 11 * Z)));
      p.setXYZ(i, (X * w) / 2, (yy * h) / 2, (Z * d) / 2);
    }
    g.computeVertexNormals();
    return smoothN(g);
  }
  function texFrom(sz, fn, rep) {
    var c = document.createElement("canvas");
    c.width = c.height = sz;
    fn(c.getContext("2d"), sz);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep, rep);
    t.anisotropy = 8;
    return t;
  }
  function grainTex() {
    return texFrom(
      256,
      function (x, n) {
        x.fillStyle = "#e2e2e2";
        x.fillRect(0, 0, n, n);
        for (var i = 0; i < 150; i++) {
          var g = (150 + 90 * Math.random()) | 0;
          x.strokeStyle = "rgb(" + g + "," + g + "," + g + ")";
          x.lineWidth = 0.6 + 1.8 * Math.random();
          x.beginPath();
          var y = Math.random() * n;
          x.moveTo(0, y);
          x.bezierCurveTo(
            0.3 * n,
            y + 6 * (Math.random() - 0.5),
            0.6 * n,
            y + 6 * (Math.random() - 0.5),
            n,
            y + 4 * (Math.random() - 0.5),
          );
          x.stroke();
        }
      },
      1,
    );
  }
  function plankTex() {
    var c = document.createElement("canvas");
    c.width = c.height = 512;
    var k,
      j,
      l,
      x = c.getContext("2d"),
      n = 8,
      ph = 512 / n;
    for (k = 0; k < n; k++) {
      var off = 512 * Math.random();
      for (j = 0; j < 2; j++) {
        var x0 = j ? off % 512 : 0,
          x1 = j ? 512 : off % 512;
        if (!(x1 <= x0)) {
          l = 44 + 10 * Math.random();
          x.fillStyle = "hsl(20,38%," + l + "%)";
          x.fillRect(x0, k * ph, x1 - x0, ph);
          for (var q = 0; q < 26; q++) {
            x.strokeStyle =
              "hsla(18,45%," + (l - 10 + 8 * Math.random()) + "%,.35)";
            x.lineWidth = 0.6 + 1.2 * Math.random();
            x.beginPath();
            var yy = k * ph + Math.random() * ph;
            x.moveTo(x0, yy);
            x.bezierCurveTo(
              x0 + 0.3 * (x1 - x0),
              yy + 5 * (Math.random() - 0.5),
              x0 + 0.6 * (x1 - x0),
              yy + 5 * (Math.random() - 0.5),
              x1,
              yy + 3 * (Math.random() - 0.5),
            );
            x.stroke();
          }
          x.fillStyle = "rgba(30,12,8,.75)";
          x.fillRect(x0, k * ph, x1 - x0, 1.5);
          x.fillRect(x0, k * ph, 1.5, ph);
        }
      }
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    t.anisotropy = 8;
    return t;
  }
  function drapeGeo(a, b, top, floor) {
    var r,
      j,
      TS = 14,
      SS = 40,
      NT = 200,
      R = TS + SS,
      g = new THREE.BufferGeometry(),
      pos = new Float32Array((R + 1) * (NT + 1) * 3),
      idx = [],
      n = 8,
      sm = function (e0, e1, x) {
        x = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
        return x * x * (3 - 2 * x);
      };
    for (r = 0; r <= R; r++)
      for (j = 0; j <= NT; j++) {
        var x,
          y,
          z,
          th = (j / NT) * Math.PI * 2,
          c = Math.cos(th),
          sn = Math.sin(th),
          ex = a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n),
          ez = b * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n),
          o = 3 * (r * (NT + 1) + j);
        if (r <= TS) {
          var t = r / TS;
          x = ex * t;
          z = ez * t;
          y =
            top +
            0.035 * (1 - t * t) +
            0.012 *
              Math.sin(7.3 * x + 3.1 * z) *
              Math.sin(6.1 * z - 2.3 * x) *
              t +
            0.008 * Math.sin(13 * x + 11 * z) * t;
        } else {
          var q = (r - TS) / SS,
            nx = ex / (a * a),
            nz = ez / (b * b),
            nl = Math.hypot(nx, nz) || 1;
          nx /= nl;
          nz /= nl;
          var out =
            0.04 * (1 - Math.exp(16 * -q)) +
            0.075 * q +
            (0.03 * Math.sin(24 * th + 2 * Math.sin(3 * th)) +
              0.012 * Math.sin(61 * th)) *
              Math.pow(q, 0.8) +
            0.03 * sm(0.9, 1, q) * q;
          ez > 0 && (nz *= 1 - sm(0.55, 0.95, ez / b));
          x = ex + nx * out;
          z = ez + nz * out;
          y = top + 0 - q * (top - floor);
        }
        pos[o] = x;
        pos[o + 1] = y;
        pos[o + 2] = z;
      }
    for (r = 0; r < R; r++)
      for (j = 0; j < NT; j++) {
        var A = r * (NT + 1) + j,
          Bq = A + 1,
          Cq = A + NT + 1,
          D = Cq + 1;
        idx.push(A, Bq, Cq, Bq, D, Cq);
      }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return smoothN(g);
  }
  function buildBed() {
    const pil = M(0xfff8ea, { roughness: 0.92 }),
      sheet = M(0xffffff, { map: mkWall(256), roughness: 1 });
    sheet.map.colorSpace = THREE.SRGBColorSpace;
    RB(1.5, 0.18, 2, 3.2, 0.21, 2.95, woodM, null, 0.04);
    [
      [-0.68, -0.93],
      [0.68, -0.93],
      [-0.68, 0.93],
      [0.68, 0.93],
    ].forEach(function (q) {
      PT(cyl(0.04, 0.028, 0.12, 14), woodM, 3.2 + q[0], 0.06, 2.95 + q[1]);
    });
    PT(drapeGeo(0.8, 1.02, 0.54, 0.012), sheet, 3.2, 0, 2.91);
    RB(1.58, 0.98, 0.09, 3.2, 0.78, 3.95, woodM, null, 0.05);
    PT(
      softGeo(0.74, 0.2, 0.44, {
        e: 0.5,
        pinch: 0.55,
        sx: 40,
        sy: 20,
        wr: 0.05,
      }),
      pil,
      3.2,
      0.665,
      3.64,
      null,
      -0.1,
      0,
      0,
    );
  }
  function buildDesk(dk) {
    RB(2.4, 0.05, 0.8, 0, 0.755, 0, woodM, dk, 0.02);
    RB(2.3, 0.07, 0.7, 0, 0.7, 0, woodM, dk, 0.015);
    [
      [1.1, -0.32],
      [1.1, 0.32],
    ].forEach(function (q) {
      PT(cyl(0.032, 0.02, 0.72, 12), woodM, q[0], 0.36, q[1], dk);
    });
    RB(0.46, 0.64, 0.68, -0.85, 0.35, 0, woodM, dk, 0.02);
    [0.5, 0.24].forEach(function (y) {
      DR(dk, -0.85, y, 0.345, 0.42, 0.24, 0.02, woodM, 0.12, 0, 0.45, 0.27);
    });
  }
  function buildChair(dk) {
    var i,
      a,
      fabric = M(0xd0bfaa, { roughness: 0.85 });
    PT(cyl(0.025, 0.025, 0.3, 12), metalM, 0, 0.3, 0.8, dk);
    PT(cyl(0.045, 0.055, 0.12, 14), darkM, 0, 0.17, 0.8, dk);
    for (i = 0; i < 5; i++) {
      a = 1.2566 * i;
      var lg = RB(
        0.26,
        0.03,
        0.045,
        0.13 * Math.sin(a),
        0.07,
        0.8 + 0.13 * Math.cos(a),
        darkM,
        dk,
        0.012,
      );
      lg.rotation.y = a + Math.PI / 2;
      PT(
        U,
        metalM,
        0.25 * Math.sin(a),
        0.035,
        0.8 + 0.25 * Math.cos(a),
        dk,
      ).scale.set(0.03, 0.03, 0.03);
    }
    PT(
      softGeo(0.5, 0.1, 0.48, { e: 0.55, sx: 30, sy: 14 }),
      fabric,
      0,
      0.5,
      0.8,
      dk,
    );
    RB(0.04, 0.3, 0.04, 0, 0.64, 0.98, darkM, dk, 0.012);
    PT(
      softGeo(0.48, 0.46, 0.1, { e: 0.55, sx: 30, sy: 16 }),
      fabric,
      0,
      0.82,
      1.03,
      dk,
      -0.1,
      0,
      0,
    );
    [-1, 1].forEach(function (sd) {
      RB(0.03, 0.17, 0.03, 0.26 * sd, 0.6, 0.82, darkM, dk, 0.01);
      RB(0.06, 0.04, 0.3, 0.26 * sd, 0.7, 0.84, darkM, dk, 0.015);
    });
  }
  function buildTV(tg) {
    var door = woodM;
    RB(3.2, 0.3, 0.5, 0, 0.25, 0, woodM, tg, 0.03);
    RB(3.24, 0.03, 0.52, 0, 0.405, 0, woodM, tg, 0.012);
    [
      [-1.5, -0.18],
      [1.5, -0.18],
      [-1.5, 0.18],
      [1.5, 0.18],
    ].forEach(function (q) {
      PT(cyl(0.035, 0.025, 0.1, 12), woodM, q[0], 0.05, q[1], tg);
    });
    [-1.05, 0, 1.05].forEach(function (x) {
      DR(tg, x, 0.25, 0.254, 1, 0.24, 0.015, door, 0.14, 0.06, 0.38, 0.32);
    });
    RB(2.32, 1.31, 0.06, 0, 1.2, 0, darkM, tg, 0.012);
    RB(1.9, 1, 0.08, 0, 1.2, -0.07, darkM, tg, 0.02);
    RB(0.2, 0.15, 0.06, 0, 0.5, -0.04, darkM, tg, 0.015);
    RB(1.1, 0.02, 0.3, 0, 0.43, 0.04, darkM, tg, 0.008);
    RB(1.5, 0.06, 0.1, 0, 0.46, 0.2, darkM, tg, 0.025);
    RB(
      0.5,
      0.06,
      0.28,
      1,
      0.45,
      0.06,
      M(15329776, { roughness: 0.35 }),
      tg,
      0.025,
    );
  }
  function buildBench() {
    var i,
      door = woodM,
      cush = M(0xd0bfaa, { roughness: 0.9 }),
      btn = M(14969498, { roughness: 0.5 });
    RB(3.6, 0.4, 0.6, 0, 0.25, -3.7, woodM, null, 0.035);
    [
      [-1.7, -3.5],
      [1.7, -3.5],
      [-1.7, -3.9],
      [1.7, -3.9],
    ].forEach(function (q) {
      PT(cyl(0.035, 0.025, 0.05, 12), woodM, q[0], 0.025, q[1]);
    });
    [-1.2, 0, 1.2].forEach(function (x) {
      DR(null, x, 0.26, -3.395, 1.1, 0.26, 0.015, door, 0.14, 0.06, 0.42, 0.34);
    });
    PT(
      softGeo(3.5, 0.14, 0.56, { e: 0.5, sx: 56, sy: 16, wr: 0.015 }),
      cush,
      0,
      0.52,
      -3.7,
    );
    for (i = -5; i <= 5; i++)
      PT(U, btn, 0.3 * i, 0.585, -3.7).scale.set(0.016, 0.01, 0.016);
    PT(
      softGeo(0.5, 0.4, 0.16, { e: 0.5, pinch: 0.6, sx: 32, sy: 20 }),
      M(16773365, { roughness: 0.9 }),
      -1.2,
      0.79,
      -3.82,
      null,
      0,
      0,
      0.15,
    );
    PT(
      softGeo(0.5, 0.4, 0.16, { e: 0.5, pinch: 0.6, sx: 32, sy: 20 }),
      M(0xd0bfaa, { roughness: 0.9 }),
      1,
      0.79,
      -3.82,
      null,
      0,
      0,
      -0.12,
    );
  }

  function archiveSky() {
    const art = document.createElement("canvas");
    art.width = 512;
    art.height = 256;
    const c = art.getContext("2d");
    const dusk = c.createLinearGradient(0, 0, 0, 256);
    for (const [stop, color] of [
      [0, "#34416b"],
      [0.55, "#9d819e"],
      [0.72, "#edb3a7"],
      [1, "#303753"],
    ])
      dusk.addColorStop(stop, color);
    c.fillStyle = dusk;
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = "#fff3d9";
    c.beginPath();
    c.arc(355, 76, 20, 0, 2 * Math.PI);
    c.fill();
    c.fillStyle = "#35405b";
    c.fillRect(0, 219, 512, 37);
    for (let i = 0; i < 27; i++) {
      const h = 10 + ((i * 31) % 26);
      c.fillRect(i * 21, 224 - h, 17, h);
    }
    const texture = new THREE.CanvasTexture(art);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  function hrt(c, x, y, r) {
    c.beginPath();
    c.moveTo(x, y + 0.35 * r);
    c.bezierCurveTo(
      x - 0.9 * r,
      y - 0.35 * r,
      x - 0.45 * r,
      y - 0.95 * r,
      x,
      y - 0.45 * r,
    );
    c.bezierCurveTo(
      x + 0.45 * r,
      y - 0.95 * r,
      x + 0.9 * r,
      y - 0.35 * r,
      x,
      y + 0.35 * r,
    );
    c.fill();
  }
  function mkWall(sz) {
    var c = document.createElement("canvas");
    c.width = c.height = sz;
    var x = c.getContext("2d");
    x.scale(sz / 256, sz / 256);
    x.fillStyle = "#eeb0c8";
    x.fillRect(0, 0, 256, 256);
    x.fillStyle = "#f9cadb";
    hrt(x, 64, 70, 20);
    hrt(x, 192, 198, 20);
    x.fillStyle = "#f6bdd2";
    hrt(x, 192, 70, 13);
    hrt(x, 64, 198, 13);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function buildBalconyCake() {
    const BX = 6.1,
      BZ = -1.9,
      TY = 0.762,
      grainT = grainTex();
    const LM = (material) => material;
    !(function () {
      var tw = M(8014380, { map: grainT, roughness: 0.45 });
      PT(
        lathe(
          [
            [0, 0],
            [0.075, 0],
            [0.075, 0.03],
            [0.05, 0.06],
            [0.045, 0.12],
            [0.035, 0.2],
            [0.04, 0.36],
            [0.032, 0.5],
            [0.04, 0.6],
            [0.06, 0.66],
            [0.07, 0.71],
            [0, 0.71],
          ],
          72,
        ),
        tw,
        BX,
        0,
        BZ,
      );
      for (var k = 0; k < 3; k++) {
        var a = 2.094 * k + 0.5,
          ft = new THREE.Mesh(
            new THREE.TubeGeometry(
              new THREE.QuadraticBezierCurve3(
                new THREE.Vector3(0, 0.13, 0),
                new THREE.Vector3(0.17, 0.07, 0),
                new THREE.Vector3(0.31, 0.018, 0),
              ),
              32,
              0.022,
              20,
            ),
            tw,
          );
        ft.position.set(BX, 0, BZ);
        ft.rotation.y = a;
        ft.userData.st = 1;
        scene.add(ft);
        PT(
          U,
          tw,
          BX + 0.31 * Math.cos(a),
          0.018,
          BZ - 0.31 * Math.sin(a),
        ).scale.set(0.03, 0.018, 0.03);
      }
      PT(
        lathe(
          (function () {
            var p = [
                [0, 0],
                [0.52, 0],
              ],
              i,
              a;
            for (i = 0; i <= 12; i++) {
              a = -Math.PI / 2 + (Math.PI * i) / 12;
              p.push([0.542 + 0.02 * Math.cos(a), 0.02 + 0.02 * Math.sin(a)]);
            }
            p.push([0, 0.04]);
            return p;
          })(),
          192,
        ),
        tw,
        BX,
        0.71,
        BZ,
      );
    })();
    var clothM = LM(
      M(15245500, { roughness: 1, metalness: 0, side: THREE.DoubleSide }),
      0.1,
    );
    clothM.userData.mOn = 0;
    clothM.userData.mOff = 0;
    clothM.userData.eiL = 0.9;
    var skirt;
    !(function () {
      var P = [],
        i,
        a,
        t,
        YT = 0.762,
        YB = 0.42,
        rT = 0.585,
        th = 0.009,
        rc = 0.02,
        cx = rT - rc,
        cy = YT - rc,
        N = 24;
      function rw(t) {
        return rT + 0.045 * t * t + 0.012 * t;
      }
      function wy(t) {
        return cy - (cy - YB) * t;
      }
      P.push([0, YT - th], [0.5, YT - th]);
      for (i = 0; i <= 8; i++) {
        a = ((Math.PI / 2) * i) / 8;
        P.push([cx + (rc - th) * Math.sin(a), cy + (rc - th) * Math.cos(a)]);
      }
      for (i = 1; i <= N; i++) {
        t = i / N;
        P.push([rw(t) - th, wy(t)]);
      }
      for (i = 1; i <= 8; i++) {
        a = Math.PI * (1 - i / 8);
        P.push([
          rw(1) - th / 2 + (th / 2) * Math.cos(a),
          YB - (th / 2) * Math.sin(a),
        ]);
      }
      for (i = N - 1; i >= 0; i--) {
        t = i / N;
        P.push([rw(t), wy(t)]);
      }
      for (i = 1; i <= 8; i++) {
        a = (Math.PI / 2) * (1 - i / 8);
        P.push([cx + rc * Math.sin(a), cy + rc * Math.cos(a)]);
      }
      P.push([0, YT]);
      var g = lathe(P, 192),
        pp = g.attributes.position,
        nn = g.attributes.normal,
        k,
        x,
        z,
        y,
        an,
        w,
        tx,
        tz,
        nx,
        nz,
        l;
      for (k = 0; k < pp.count; k++) {
        y = pp.getY(k);
        if (y > cy) continue;
        x = pp.getX(k);
        z = pp.getZ(k);
        an = Math.atan2(x, z);
        w = Math.min(1, (cy - y) / 0.12);
        w = w * w * (3 - 2 * w);
        tx = Math.cos(an);
        tz = -Math.sin(an);
        l = 0.3 * Math.sin(14 * an + 0.8 * Math.sin(3 * an)) * w;
        nx = nn.getX(k) + tx * l;
        nz = nn.getZ(k) + tz * l;
        var ny = nn.getY(k),
          q = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nn.setXYZ(k, nx / q, ny / q, nz / q);
      }
      nn.needsUpdate = !0;
      skirt = new THREE.Mesh(g, clothM);
      skirt.position.set(BX, 0, BZ);
      skirt.userData.st = 0;
      scene.add(skirt);
    })();
    var i,
      j,
      TAU = 2 * Math.PI,
      R = 0.17,
      H = 0.16,
      SH = 0.09,
      y0 = TY + SH,
      ZK = 0.07,
      UT = 0.28,
      TH0 = 0.32,
      TWID = 0.03;
    function rnd(a) {
      var q = 43758.5453 * Math.sin(127.1 * a + 311.7);
      return q - Math.floor(q);
    }
    var standM = LM(
      M(15527152, { roughness: 0.3, side: THREE.DoubleSide }),
      0.18,
    );
    standM.userData.eiL = 0.75;
    PT(
      lathe(
        [
          [0, 0],
          [0.088, 0],
          [0.092, 0.004],
          [0.09, 0.011],
          [0.06, 0.016],
          [0.032, 0.024],
          [0.022, 0.036],
          [0.02, 0.05],
          [0.026, 0.062],
          [0.05, 0.068],
          [0.18, 0.072],
          [0.238, 0.078],
          [0.248, 0.083],
          [0.246, 0.088],
          [0.2, 0.09],
          [0, 0.09],
        ],
        72,
      ),
      standM,
      BX,
      TY,
      BZ,
    );
    var ck = new THREE.Group();
    ck.position.set(BX, y0, BZ);
    scene.add(ck);
    var sideM = LM(M(16774886, { roughness: 0.72 }), 0.4),
      topM = LM(M(16775409, { roughness: 0.55 }), 0.3),
      botM = M(16774886);
    sideM.userData.eiL = 0.72;
    topM.userData.eiL = 0.72;
    var cake = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 72, 1), [
      sideM,
      topM,
      botM,
    ]);
    cake.position.y = H / 2;
    ck.add(cake);
    var bow = new THREE.Group();
    bow.rotation.y = -Math.PI / 2;
    ck.add(bow);
    var bowM = LM(
      M(15906251, { roughness: 0.55, side: THREE.DoubleSide }),
      0.35,
    );
    bowM.userData.eiL = 0.7;
    var pearlM = LM(M(16777215, { roughness: 0.25 }), 0.12);
    pearlM.userData.eiL = 0.9;
    var pearlG = new THREE.SphereGeometry(1, 10, 8);
    function surf(fn, nu, nv) {
      var g = new THREE.BufferGeometry(),
        pos = [],
        idx = [],
        a,
        b,
        V = new THREE.Vector3();
      for (a = 0; a <= nu; a++)
        for (b = 0; b <= nv; b++) {
          fn(a / nu, -1 + (2 * b) / nv, V);
          pos.push(V.x, V.y, V.z);
        }
      for (a = 0; a < nu; a++)
        for (b = 0; b < nv; b++) {
          var i0 = a * (nv + 1) + b,
            i1 = i0 + 1,
            i2 = i0 + nv + 1,
            i3 = i2 + 1;
          idx.push(i0, i2, i1, i1, i2, i3);
        }
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    }
    function tailFn(s) {
      var ax = s * Math.cos(TH0),
        az = -Math.sin(TH0),
        ex = (R + 0.0035) * Math.sin(TH0),
        ez = (R + 0.0035) * Math.cos(TH0);
      return function (u, v, V) {
        var f, g, th, hw, r, y;
        if (u < UT) {
          f = u / UT;
          V.set(
            s * 0.012 + (s * ex - s * 0.012) * f + ax * v * TWID,
            H +
              0.0035 +
              0.0405 * Math.pow(1 - f, 2) +
              0.003 * Math.sin(5 * v) * f,
            ZK + (ez - ZK) * f + az * v * TWID,
          );
        } else {
          g = (u - UT) / (1 - UT);
          th = s * (TH0 + 0.5 * Math.pow(g, 1.1));
          hw = (TWID + 0.075 * g) / R;
          th += s * v * hw;
          r = Math.max(
            R + 0.0012,
            R +
              0.0035 +
              0.0065 *
                Math.pow(g, 0.7) *
                Math.sin(7.5 * v + 1.3 * s + 2.2 * g) +
              0.004 * g * Math.pow(Math.abs(v), 3),
          );
          y =
            H + 0.0035 - g * H * 0.82 - Math.pow(g, 3) * 0.03 * (0.5 + 0.5 * v);
          V.set(r * Math.sin(th), y, r * Math.cos(th));
        }
      };
    }
    var TF = [tailFn(-1), tailFn(1)];
    TF.forEach(function (fn) {
      bow.add(new THREE.Mesh(surf(fn, 40, 16), bowM));
    });
    var IBL = 0.5,
      ibM = LM(
        M(16777215, {
          roughness: 0.5,
          side: THREE.DoubleSide,
          alphaTest: 0.5,
          emissive: 16777215,
          emissiveIntensity: 0.35,
        }),
        0.35,
      );
    ibM.userData.eiL = 0.6;
    var ib = new THREE.Mesh(new THREE.BufferGeometry(), ibM);
    ib.visible = !1;
    ib.rotation.x = -IBL;
    ib.position.set(
      0,
      H + 0.03 + 0.15 * Math.cos(IBL),
      ZK - 0.02 - 0.15 * Math.sin(IBL),
    );
    bow.add(ib);
    var rbM = LM(
      M(14031659, { roughness: 0.38, side: THREE.DoubleSide }),
      0.35,
    );
    rbM.userData.eiL = 0.8;
    var rkM = LM(M(10620448, { roughness: 0.45, side: THREE.DoubleSide }), 0.3);
    rkM.userData.eiL = 0.78;
    (function () {
      var bg = new THREE.Group();
      bg.position.set(
        0,
        H + 0.03 + 0.15 * Math.cos(IBL),
        ZK - 0.02 - 0.15 * Math.sin(IBL),
      );
      bg.rotation.x = -IBL;
      bg.scale.setScalar(0.85);
      bow.add(bg);
      function ex(sh, d, bt, bs, m) {
        var g = new THREE.ExtrudeGeometry(sh, {
          depth: d,
          bevelEnabled: !0,
          bevelThickness: bt,
          bevelSize: bs,
          bevelSegments: 10,
          curveSegments: 24,
        });
        g.translate(0, 0, -d / 2);
        smoothN(g);
        return new THREE.Mesh(g, m);
      }
      var lb = new THREE.Shape();
      lb.moveTo(0, 0.016);
      lb.bezierCurveTo(-0.05, 0.035, -0.11, 0.105, -0.158, 0.085);
      lb.bezierCurveTo(-0.19, 0.065, -0.19, -0.065, -0.158, -0.085);
      lb.bezierCurveTo(-0.11, -0.105, -0.05, -0.035, 0, -0.016);
      lb.closePath();
      [-1, 1].forEach(function (s) {
        var m = ex(lb, 0.012, 0.02, 0.012, rbM);
        m.scale.x = -s;
        m.rotation.z = 0.12 * s;
        m.position.set(0.005 * s, 0.0, 0);
        bg.add(m);
        var f = ex(
          (function () {
            var q = new THREE.Shape();
            q.moveTo(0, 0.008);
            q.bezierCurveTo(-0.04, 0.02, -0.09, 0.055, -0.125, 0.045);
            q.bezierCurveTo(-0.145, 0.03, -0.145, -0.03, -0.125, -0.045);
            q.bezierCurveTo(-0.09, -0.055, -0.04, -0.02, 0, -0.008);
            q.closePath();
            return q;
          })(),
          0.004,
          0.006,
          0.004,
          rkM,
        );
        f.scale.x = -s;
        f.rotation.z = 0.12 * s;
        f.position.set(0.005 * s, 0, 0.026);
        bg.add(f);
      });
      var kn = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), rkM);
      kn.scale.set(0.034, 0.044, 0.034);
      kn.position.z = 0.006;
      bg.add(kn);
      var tl = new THREE.Shape();
      tl.moveTo(-0.02, 0);
      tl.lineTo(0.02, 0);
      tl.lineTo(0.034, -0.115);
      tl.lineTo(0, -0.092);
      tl.lineTo(-0.034, -0.115);
      tl.closePath();
      [-1, 1].forEach(function (s) {
        var t = ex(tl, 0.004, 0.008, 0.006, rbM);
        t.position.set(0.012 * s, -0.03, -0.012);
        t.rotation.z = 0.34 * s;
        bg.add(t);
      });
      var sy = bg.position.y - 0.014,
        sz = bg.position.z - 0.026,
        ey = H - 0.02,
        sk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.005, 0.0065, sy - ey, 14),
          rbM,
        );
      sk.position.set(0, (sy + ey) / 2, sz);
      bow.add(sk);
    })();
    (function () {
      var cw = 1400,
        chh = 384,
        cv = document.createElement("canvas");
      cv.width = cw;
      cv.height = chh;
      var cx = cv.getContext("2d"),
        fam =
          '"Snell Roundhand","Apple Chancery","Segoe Script","Brush Script MT",cursive',
        fs = 300;
      cx.textAlign = "center";
      cx.textBaseline = "middle";
      cx.font = "italic 600 " + fs + "px " + fam;
      var mw = cx.measureText("Zaina").width;
      if (mw > 0.86 * cw) {
        fs *= (0.86 * cw) / mw;
        cx.font = "italic 600 " + fs + "px " + fam;
      }
      cx.lineJoin = "round";
      cx.strokeStyle = "#9c0f1f";
      cx.lineWidth = 0.035 * fs;
      cx.strokeText("Zaina", cw / 2, chh / 2 + 0.02 * fs);
      cx.fillStyle = "#d6172b";
      cx.fillText("Zaina", cw / 2, chh / 2 + 0.02 * fs);
      var tx = new THREE.CanvasTexture(cv);
      tx.anisotropy = 8;
      var nm = LM(
        M(16777215, {
          map: tx,
          alphaTest: 0.35,
          roughness: 0.4,
          side: THREE.DoubleSide,
          emissive: 16777215,
          emissiveMap: tx,
          emissiveIntensity: 0.25,
          polygonOffset: !0,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
        0.25,
      );
      nm.userData.eiL = 0.85;
      var NU = 48,
        NV = 4,
        r0 = 0.182,
        r1 = 0.24,
        A = 0.5,
        pos = [],
        uvs = [],
        nor = [],
        idx = [],
        a,
        b;
      for (a = 0; a <= NU; a++)
        for (b = 0; b <= NV; b++) {
          var ph = (a / NU - 0.5) * 2 * A,
            r = r0 + (b / NV) * (r1 - r0),
            sy = r <= 0.2 ? 0.09 : 0.09 - (0.002 * (r - 0.2)) / 0.046;
          pos.push(-r * Math.cos(ph), TY + sy + 0.0012, r * Math.sin(ph));
          uvs.push(a / NU, 1 - b / NV);
          nor.push(0, 1, 0);
        }
      for (a = 0; a < NU; a++)
        for (b = 0; b < NV; b++) {
          var i0 = a * (NV + 1) + b,
            i1 = i0 + 1,
            i2 = i0 + NV + 1,
            i3 = i2 + 1;
          idx.push(i0, i1, i2, i1, i3, i2);
        }
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      g.setIndex(idx);
      var nmh = new THREE.Mesh(g, nm);
      nmh.position.set(BX, 0, BZ);
      nmh.renderOrder = 2;
      scene.add(nmh);
    })();
    var V1 = new THREE.Vector3(),
      V2 = new THREE.Vector3(),
      V3 = new THREE.Vector3(),
      V4 = new THREE.Vector3(),
      NV = new THREE.Vector3(),
      RF = new THREE.Vector3();
    function pearl(fn, u, v, r) {
      var e = 0.004;
      fn(u, v, V1);
      fn(u + e, v, V2);
      fn(u - e, v, V3);
      V2.sub(V3);
      fn(u, v + e, V3);
      fn(u, v - e, V4);
      V3.sub(V4);
      NV.crossVectors(V2, V3).normalize();
      RF.set(V1.x, 0, V1.z).normalize();
      u < UT && (RF.y = 1);
      NV.dot(RF) < 0 && NV.negate();
      var pe = new THREE.Mesh(pearlG, pearlM);
      pe.scale.setScalar(r);
      pe.position.copy(V1).addScaledVector(NV, 0.6 * r);
      bow.add(pe);
    }
    [-1, 1].forEach(function (s, si) {
      var ft = TF[si];
      for (j = 0; j < 10; j++)
        pearl(
          ft,
          0.12 + 0.8 * rnd(j + 5.9 * s + 40),
          -0.8 + 1.6 * rnd(2.3 * j + 4.7 * s + 9),
          0.0028 + 0.0028 * rnd(j + 13 * s + 3),
        );
    });
    var CC = [16752580, 16777215, 12171775, 16769162, 13084927],
      flameM = new THREE.MeshBasicMaterial({ color: 16773816 }),
      wickM = M(2761256);
    [
      [-0.105, 0.09],
      [-0.078, 0.118],
      [0.078, 0.118],
      [0.105, 0.09],
    ].forEach(function (pp, k) {
      var cg = new THREE.Group();
      cg.position.set(pp[0], H, pp[1]);
      bow.add(cg);
      var cb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0075, 0.0075, 0.075, 10),
        M(CC[k % 5], { roughness: 0.6 }),
      );
      cb.position.y = 0.0375;
      cg.add(cb);
      var wk = new THREE.Mesh(
        new THREE.BoxGeometry(0.0025, 0.012, 0.0025),
        wickM,
      );
      wk.position.y = 0.081;
      cg.add(wk);
      var fl = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 10, 8), flameM);
      fl.position.y = 0.0975;
      fl.scale.set(0.8, 1.8, 0.8);
      cg.add(fl);
    });

    ck.name = "Original L1 birthday cake";
  }
}
