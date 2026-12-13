// @ts-nocheck
// The original L1 furniture geometry, recovered from the pre-mansion room.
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
  const wallM = M(0xd4c6b2);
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
  for (const x of [-4, 4]) RB(0.18, 3.2, 8, x, 1.6, 0, wallM);
  RB(1.6, 3.2, 0.18, -3.2, 1.6, -4, wallM);
  RB(1.6, 3.2, 0.18, 3.2, 1.6, -4, wallM);
  RB(4.8, 0.78, 0.18, 0, 0.39, -4, wallM);
  RB(4.8, 0.23, 0.18, 0, 3.085, -4, wallM);
  const lightWell = new THREE.MeshBasicMaterial({ color: 0x99abba });
  RB(4.8, 2.19, 0.035, 0, 1.875, -4.08, lightWell);
  for (const x of [-2.4, 0, 2.4]) RB(0.06, 2.2, 0.12, x, 1.875, -3.94, metalM);
  RB(4.95, 0.085, 0.35, 0, 0.78, -3.92, metalM);
  RB(8, 0.16, 8, 0, 3.22, 0, M(0xd4c6b2));
  for (const x of [-2.54, 2.54]) RB(2.92, 3.2, 0.18, x, 1.6, 4, wallM);
  RB(2.16, 0.48, 0.18, 0, 2.96, 4, wallM);

  buildBed();
  buildBench();
  const rug = new THREE.TextureLoader().load(
    new URL("../../../assets/l1-rug.png", import.meta.url).href,
  );
  rug.colorSpace = THREE.SRGBColorSpace;
  PT(
    new THREE.PlaneGeometry(3.2, 2.4),
    M(0xffffff, { map: rug }),
    0.3,
    0.012,
    0.1,
    scene,
    -Math.PI / 2,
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
      sheet = M(0xf6f2e8, { roughness: 1 });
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
}
