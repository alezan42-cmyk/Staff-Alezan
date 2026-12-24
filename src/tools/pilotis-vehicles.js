// Véhicules dessinés en 3D aux dimensions choisies. Repère local : x = vers le nez, y = hauteur, z = largeur.
import * as THREE from 'three';

export function vehicleMesh(v, shape, bin, glow = null) {
  const group = new THREE.Group(), keep = x => { bin.push(x); return x; };
  const mat = (color, roughness = 0.6, metalness = 0, more = {}) => keep(new THREE.MeshStandardMaterial({ color: glow || color, roughness, metalness, ...more }));
  const paint = keep(new THREE.MeshPhysicalMaterial({ color: glow || v.color, roughness: 0.42, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 }));
  const glass = mat('#141b20', 0.08, 0.2), rubber = mat('#17181a', 0.9), alloy = mat('#b9bec2', 0.35, 0.8), trim = mat('#22262a', 0.7), white = mat('#f7f4e8', 0.2, 0, { emissive: '#4a473c' }), red = mat('#9c1d17', 0.3), canvas = mat('#4a4f47', 0.9);
  const { l: L, w: W, h: H } = v, wr = Math.min(0.33, H * 0.23);
  const add = (geo, m, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(keep(geo), m); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh; };
  const box = (l, h, w, m, x, y, z = 0) => add(new THREE.BoxGeometry(l, h, w), m, x, y, z);
  // Profil vu de côté, étiré sur la largeur.
  const slab = (pts, width, m, bevel = 0.05, arches = []) => {
    const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    for (const x of arches) { s.lineTo(x + wr * 1.2, pts[0][1]); s.absarc(x, pts[0][1], wr * 1.2, 0, Math.PI, false); }
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 }); geo.translate(0, 0, -(width - 2 * bevel) / 2);
    return add(geo, m);
  };
  const wheel = x => { for (const s of [1, -1]) { const z = s * (W / 2 - 0.12), t = add(new THREE.CylinderGeometry(wr, wr, 0.22, 24), rubber, x, wr, z), r = add(new THREE.CylinderGeometry(wr * 0.62, wr * 0.62, 0.235, 10), alloy, x, wr, z); t.rotation.x = r.rotation.x = Math.PI / 2; } };
  const lights = (x0, x1, y) => { for (const s of [1, -1]) { box(0.08, 0.13, W * 0.2, white, x1, y, s * W * 0.36); box(0.06, 0.16, W * 0.13, red, x0, y + 0.06, s * W * 0.4); } };
  const axle = L * 0.3, low = wr * 0.78;
  if (shape === 'trailer') {
    const B = L * 0.74, x = -L / 2 + B / 2, floor = wr * 1.7;
    box(B, H * 0.3, W * 0.84, paint, x, floor + H * 0.15); box(B * 0.98, H - floor - H * 0.3, W * 0.8, canvas, x, (H + floor + H * 0.3) / 2);
    box(L - B, 0.07, 0.09, trim, L / 2 - (L - B) / 2, floor); box(0.07, floor, 0.07, trim, L / 2 - 0.12, floor / 2); wheel(x); lights(-L / 2, -L / 2 + 0.02, floor + 0.1);
  } else if (shape === 'van') {
    const n = L / 2 - 0.05, r = -L / 2 + 0.05, nose = L * 0.17, hood = H * 0.47;
    slab([[r, low], [r, H - 0.12], [r + 0.1, H - 0.05], [n - nose - L * 0.1, H - 0.05], [n - nose, hood + 0.05], [n - 0.08, hood - 0.1], [n, H * 0.3], [n, low]], W * 0.97, paint, 0.05, [-axle, axle]);
    const a = [n - nose - L * 0.093, H * 0.93], b = [n - nose + 0.03, hood + 0.1], pane = box(Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.86, 0.04, W * 0.82, glass, (a[0] + b[0]) / 2 + 0.03, (a[1] + b[1]) / 2 + 0.02); pane.rotation.z = Math.atan2(a[1] - b[1], a[0] - b[0]) - Math.PI;
    for (const s of [1, -1]) { slab([[n - nose - L * 0.25, H * 0.53], [n - nose - L * 0.25, H * 0.84], [n - nose - L * 0.1, H * 0.84], [n - nose - 0.05, H * 0.53]], 0.03, glass, 0.008).position.z = s * W * 0.485; box(0.06, 0.2, 0.14, trim, n - nose - 0.02, H * 0.55, s * (W / 2 + 0.03)); }
    box(0.1, 0.22, W * 0.9, trim, n + 0.02, low + 0.12); box(0.1, 0.16, W * 0.9, trim, r - 0.02, low + 0.08); wheel(axle); wheel(-axle); lights(r - 0.05, n + 0.03, H * 0.33);
  } else {
    const n = L / 2 - 0.05, r = -L / 2 + 0.05, belt = H * 0.6, roof = [[r + L * 0.15, H - 0.045], [n - L * 0.42, H - 0.045]];
    slab([[r, low], [r - 0.02, belt * 0.75], [r + 0.06, belt], [n - L * 0.27, belt], [n - 0.15, belt * 0.84], [n, belt * 0.62], [n, low]], W * 0.96, paint, 0.06, [-axle, axle]);
    // Habitacle vitré, toit et montants de la couleur de la carrosserie.
    slab([[r + 0.1, belt], roof[0], roof[1], [n - L * 0.26, belt]], W * 0.8, glass, 0.04);
    slab([[roof[0][0] - 0.06, H - 0.055], [roof[0][0] + 0.06, H - 0.02], [roof[1][0] - 0.1, H - 0.02], [roof[1][0] + 0.06, H - 0.055]], W * 0.79, paint, 0.03);
    const pillar = (p, q) => { for (const s of [1, -1]) { const m = box(Math.hypot(p[0] - q[0], p[1] - q[1]), 0.07, 0.03, paint, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, s * W * 0.402); m.rotation.z = Math.atan2(q[1] - p[1], q[0] - p[0]); } };
    pillar([r + 0.12, belt], roof[0]); pillar([n - L * 0.27, belt], roof[1]); pillar([-L * 0.09, belt], [-L * 0.08, H - 0.05]);
    for (const s of [1, -1]) { box(0.16, 0.11, 0.12, paint, n - L * 0.3, belt + 0.07, s * (W / 2 + 0.02)); for (const x of [-L * 0.17, L * 0.06]) box(0.16, 0.025, 0.02, trim, x, belt * 0.86, s * W * 0.485); }
    box(0.08, 0.16, W * 0.6, trim, n + 0.05, low + 0.13); box(L * 0.44, 0.09, W * 0.95, trim, 0, low); wheel(axle); wheel(-axle); lights(r - 0.05, n + 0.02, belt * 0.7);
  }
  group.position.set(v.x, 0, v.y); group.rotation.y = -v.dir * Math.PI / 2;
  return group;
}
