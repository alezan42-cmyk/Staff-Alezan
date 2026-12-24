// Rendu réaliste du simulateur de pilotis : ciel, prairie, bois, toile et cordes.
// Tout est dessiné par le code (aucune image à charger), donc utilisable sans wifi.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HAZE = '#c3d3dc', SUN = new THREE.Vector3(0.52, 0.62, 0.58).normalize();
const seeded = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Variation douce entre 0 et 1, pour la prairie.
const wave = (x, y) => 0.5 + 0.17 * Math.sin(x * 0.21 + Math.sin(y * 0.13) * 2) + 0.17 * Math.sin(y * 0.27 + x * 0.06) + 0.16 * Math.sin((x - y) * 0.55 + Math.sin(x * 0.31) * 2);

export function createReality(renderer) {
  const made = [], keep = x => { made.push(x); return x; };
  function texture(w, h, paint, color = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
    const t = keep(new THREE.CanvasTexture(c)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (color) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const speck = (x, w, h, count, rnd, draw) => { for (let i = 0; i < count; i++) draw(x, rnd() * w, rnd() * h, rnd); };

  // ── Matières ──
  const bark = seed => texture(256, 512, (x, w, h) => {
    const r = seeded(seed); x.fillStyle = '#9b7a55'; x.fillRect(0, 0, w, h);
    speck(x, w, h, 1500, r, (c, a, b) => { const l = 20 + r() * 150, d = r(); c.strokeStyle = d < 0.45 ? `rgba(62,42,25,${0.08 + r() * 0.25})` : d < 0.8 ? `rgba(214,182,138,${0.08 + r() * 0.22})` : `rgba(120,112,100,${r() * 0.25})`; c.lineWidth = 0.6 + r() * 2.2; c.beginPath(); c.moveTo(a, b); c.bezierCurveTo(a + r() * 4 - 2, b + l / 3, a + r() * 4 - 2, b + l * 0.66, a + r() * 5 - 2.5, b + l); c.stroke(); });
    speck(x, w, h, 11, r, (c, a, b) => { const s = 5 + r() * 7; for (let k = 4; k; k--) { c.fillStyle = `rgba(${52 + k * 10},${32 + k * 8},${18 + k * 5},.55)`; c.beginPath(); c.ellipse(a, b, s * k / 4, s * k / 3, 0, 0, 7); c.fill(); } });
  });
  const barks = [11, 23, 37].map(bark);
  const rings = texture(128, 128, x => { const r = seeded(5); x.fillStyle = '#d8b98a'; x.fillRect(0, 0, 128, 128); for (let k = 62; k > 1; k -= 3 + r() * 2.5) { x.strokeStyle = `rgba(120,78,40,${0.25 + r() * 0.35})`; x.lineWidth = 1 + r(); x.beginPath(); x.ellipse(64 + r(), 64 + r(), k, k * 0.97, 0, 0, 7); x.stroke(); } });
  const grass = texture(1024, 1024, (x, w, h) => {
    const r = seeded(77), tones = ['100,116,56', '128,140,72', '78,96,46', '156,152,94', '110,124,62', '68,86,42']; x.fillStyle = '#6a7b40'; x.fillRect(0, 0, w, h);
    speck(x, w, h, 26000, r, (c, a, b) => { const g = r() * 6.3, l = 4 + r() * 13; c.strokeStyle = `rgba(${tones[Math.floor(r() * 6)]},${0.35 + r() * 0.45})`; c.lineWidth = 0.7 + r() * 1.3; c.beginPath(); c.moveTo(a, b); c.lineTo(a + Math.cos(g) * l, b + Math.sin(g) * l); c.stroke(); });
  });
  const cloth = texture(512, 512, (x, w, h) => {
    const r = seeded(9); x.fillStyle = '#f1eee6'; x.fillRect(0, 0, w, h);
    speck(x, w, h, 26, r, (c, a, b) => { const s = 60 + r() * 120, g = c.createRadialGradient(a, b, 0, a, b, s), d = r() < 0.6 ? '88,80,60' : '255,255,250'; g.addColorStop(0, `rgba(${d},.05)`); g.addColorStop(1, `rgba(${d},0)`); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    x.strokeStyle = 'rgba(60,54,40,.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(3, 0); x.lineTo(3, h); x.stroke(); x.setLineDash([5, 4]); x.lineWidth = 1; x.beginPath(); x.moveTo(12, 0); x.lineTo(12, h); x.stroke();
  });
  const weaveBump = texture(128, 128, x => { for (let i = 0; i < 128; i += 4) for (let j = 0; j < 128; j += 4) { x.fillStyle = (i + j) / 4 % 2 ? '#9a9a9a' : '#6a6a6a'; x.fillRect(i, j, 4, 4); } }, false);
  const planks = texture(512, 512, (x, w, h) => { const r = seeded(31); for (let k = 0; k < 6; k++) { const y = k * h / 6, t = 0.85 + r() * 0.3; x.fillStyle = `rgb(${176 * t},${136 * t},${92 * t})`; x.fillRect(0, y, w, h / 6); for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(80,52,28,${r() * 0.25})`; const b = y + r() * h / 6; x.beginPath(); x.moveTo(r() * w, b); x.lineTo(r() * w, b + r() * 3); x.stroke(); } x.fillStyle = 'rgba(30,18,8,.85)'; x.fillRect(0, y, w, 4); } });
  const net = texture(128, 128, x => { x.clearRect(0, 0, 128, 128); for (const [dark, o] of [['#6e5730', 0], ['#d9c08a', -3]]) { x.strokeStyle = dark; x.lineWidth = dark === '#6e5730' ? 26 : 15; x.beginPath(); x.moveTo(64 + o, 0); x.lineTo(64 + o, 128); x.moveTo(0, 64 + o); x.lineTo(128, 64 + o); x.stroke(); } });
  const std = o => keep(new THREE.MeshStandardMaterial({ roughness: 0.9, ...o }));
  const endGrain = std({ map: rings }), rope = std({ color: '#cdb684' }), twine = std({ color: '#ddd5bd' }), metal = std({ color: '#6c7471', roughness: 0.45, metalness: 0.75 }), netting = std({ map: net, alphaTest: 0.4, side: THREE.DoubleSide }), pane = std({ color: '#e9e2c8', roughness: 0.4 });
  const woods = new Map();
  // L'écorce garde la même taille sur une perche de 50 cm et sur une de 6 m.
  function wood(length, seed, tint = '#ffffff') {
    const rep = Math.max(1, Math.round(length)), k = seed % 3, id = `${rep}|${k}|${tint}`;
    if (!woods.has(id)) { const map = keep(barks[k].clone()); map.repeat.set(1, rep * 0.7); map.offset.y = k * 0.37; woods.set(id, [std({ map, bumpMap: map, bumpScale: 1.4, color: tint }), tint === '#ffffff' ? endGrain : std({ map: rings, color: tint }), tint === '#ffffff' ? endGrain : std({ color: tint })]); }
    return woods.get(id);
  }
  // Perche : un peu conique et irrégulière.
  const poleGeo = keep(new THREE.CylinderGeometry(0.46, 0.52, 1, 14, 10));
  { const p = poleGeo.attributes.position, n = p.count; for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.035 * Math.sin(3 * a + y * 9) + 0.025 * Math.sin(y * 21 + a); p.setX(i, x * k); p.setZ(i, z * k); } poleGeo.computeVertexNormals(); }
  // Une toile de coton est moins vive que sa couleur sur le schéma.
  const canvas = (color, bin, alert = false) => { const faded = new THREE.Color(color), grey = (faded.r + faded.g + faded.b) / 3; faded.lerp(new THREE.Color(grey, grey, grey * 0.85), alert ? 0 : 0.4); const m = new THREE.MeshStandardMaterial({ color: faded, map: cloth, bumpMap: weaveBump, bumpScale: 0.25, roughness: 0.95, side: THREE.DoubleSide }); bin.push(m); return m; };

  // Toile tendue : elle se creuse un peu entre ses bords.
  function clothMesh(quads, material, bin, sag = 0.05) {
    const pos = [], uv = [], idx = [], N = 10;
    for (const quad of quads) {
      const [a, b, c, d] = quad.map(p => new THREE.Vector3(p[0], p[2], p[1])), normal = b.clone().sub(a).cross(d.clone().sub(a)).normalize(), flat = Math.abs(normal.y), lu = a.distanceTo(b), lv = b.distanceTo(c), first = pos.length / 3;
      const down = normal.y > 0 ? -1 : 1, depth = Math.min(sag, Math.min(lu, lv) * 0.03) * (flat > 0.2 ? 1 : 0.5);
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
        const u = i / N, v = j / N, p = a.clone().lerp(b, u).lerp(d.clone().lerp(c, u), v).addScaledVector(normal, down * depth * (Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + 0.12 * Math.sin(u * lu * 4) * Math.sin(Math.PI * v) * Math.sin(Math.PI * u)));
        pos.push(p.x, p.y, p.z); uv.push(u * lu / 1.5, v * lv / 1.5);
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = first + i * (N + 1) + j; idx.push(k, k + N + 1, k + N + 2, k, k + N + 2, k + 1); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); bin.push(geo);
    const mesh = new THREE.Mesh(geo, material); mesh.castShadow = mesh.receiveShadow = true; return mesh;
  }
  const boxUv = (f, size) => { const w = Math.abs(f.x1 - f.x0), l = Math.abs(f.y1 - f.y0); return [w / size, l / size, w, l]; };
  function deck(f, bin, tint = '#ffffff') {
    const [u, v, w, l] = boxUv(f, 1.1), geo = new THREE.BoxGeometry(w, 0.03, l), map = planks.clone(), m = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1, roughness: 0.85, color: tint }); map.repeat.set(u, v); bin.push(geo, map, m);
    const mesh = new THREE.Mesh(geo, m); mesh.position.set((f.x0 + f.x1) / 2, f.z + 0.015, (f.y0 + f.y1) / 2); mesh.castShadow = mesh.receiveShadow = true; return mesh;
  }
  function weave(f, bin, tint = null) {
    const [u, v, w, l] = boxUv(f, 0.09), geo = new THREE.PlaneGeometry(w, l, 8, 8), uv = geo.attributes.uv, p = geo.attributes.position; bin.push(geo);
    for (let i = 0; i < uv.count; i++) { p.setZ(i, -0.05 * Math.cos(p.getX(i) / w * Math.PI) * Math.cos(p.getY(i) / l * Math.PI)); uv.setXY(i, uv.getX(i) * Math.round(u), uv.getY(i) * Math.round(v)); }
    geo.computeVertexNormals(); let m = netting; if (tint) { m = netting.clone(); m.color.set(tint); bin.push(m); }
    const mesh = new THREE.Mesh(geo, m); mesh.rotation.x = -Math.PI / 2; mesh.position.set((f.x0 + f.x1) / 2, f.z + 0.02, (f.y0 + f.y1) / 2); mesh.castShadow = mesh.receiveShadow = true; return mesh;
  }

  // ── Répétitions (brelages, cordes, sardines, herbe, arbres) ──
  const UP = new THREE.Vector3(0, 1, 0), dummy = new THREE.Object3D();
  function repeat(geo, material, list, place, bin) { const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, list.length)); mesh.count = list.length; list.forEach((x, i) => { dummy.position.set(0, 0, 0); dummy.quaternion.identity(); dummy.scale.set(1, 1, 1); place(dummy, x, i, mesh); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); }); mesh.raycast = () => {}; mesh.frustumCulled = false; bin.push(mesh); return mesh; }
  const stick = keep(new THREE.CylinderGeometry(1, 1, 1, 6)), coil = keep(new THREE.TorusGeometry(0.55, 0.075, 5, 14).rotateX(Math.PI / 2));
  const V = p => new THREE.Vector3(p[0], p[2], p[1]);
  function sticks(segments, radius, material, bin) {
    const mesh = repeat(stick, material, segments, (o, [a, b, r]) => { const p = V(a), q = V(b), d = q.clone().sub(p); o.scale.set(r || radius, d.length(), r || radius); o.position.copy(p).add(q).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); }, bin); mesh.castShadow = true; return mesh;
  }
  // Cordes enroulées autour de chaque perche d'un nœud.
  function lashings(model, radiusOf, bin) {
    const by = new Map(model.poles.map(p => [p.label, p])), turns = [];
    for (const n of model.nodes) for (const label of n.poles) {
      const p = by.get(label); if (!p) continue;
      const a = V(p.a), d = V(p.b).sub(a), l = d.length(), at = V(n.point), t = Math.min(l - 0.05, Math.max(0.05, at.clone().sub(a).dot(d) / l)), c = a.clone().addScaledVector(d, t / l); if (c.distanceTo(at) > 0.4) continue;
      d.normalize(); for (const k of p.direction === 'vertical' ? [-3.5, -2.5, -1.5, 1.5, 2.5, 3.5] : [-2, -1, 0, 1, 2]) turns.push([c.clone().addScaledVector(d, k * 0.017), d, radiusOf(p)]);
    }
    return repeat(coil, rope, turns, (o, [c, d, r]) => { o.position.copy(c); o.quaternion.setFromUnitVectors(UP, d); o.scale.set(r, r * 1.6, r); }, bin);
  }
  function guys(list, bin) {
    const pegs = list.filter(g => g.b[2] < 0.05).map(g => { const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], n = Math.hypot(dx, dy) || 1; return [[g.b[0] - dx / n * 0.03, g.b[1] - dy / n * 0.03, -0.1], [g.b[0] + dx / n * 0.05, g.b[1] + dy / n * 0.05, 0.12]]; });
    return [sticks(list.map(g => [g.a, g.b]), 0.006, twine, bin), sticks(pegs, 0.012, metal, bin)];
  }
  const frame = (f, bin) => sticks([...f.rafters.map(r => [...r, 0.024]), ...f.masts.map(([a, b]) => [a, [b[0], b[1], b[2] + 0.15], 0.03]), ...(f.ridge ? [[...f.ridge, 0.03]] : []), ...f.posts.map(p => [p.line[0], [p.line[1][0], p.line[1][1], p.line[1][2] + 0.1], 0.013])], 0.013, metal, bin);

  // ── Décor ──
  const world = new THREE.Group();
  const skyMat = keep(new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, haze: { value: new THREE.Color(HAZE) } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun, haze;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      void main(){ vec3 r = normalize(d); float y = max(r.y, 0.0);
        vec3 c = mix(haze * 1.05, vec3(0.16, 0.36, 0.68), pow(y, 0.55)); float s = max(dot(r, sun), 0.0);
        c += vec3(1.0, 0.86, 0.62) * (pow(s, 12.0) * 0.16 + pow(s, 900.0) * 4.0);
        vec2 p = r.xz / (y + 0.16) * 1.35; float k = smoothstep(0.5, 0.78, fbm(p + 3.0)) * smoothstep(0.03, 0.25, y);
        c = mix(c, mix(vec3(0.72, 0.76, 0.82), vec3(1.12, 1.1, 1.06), smoothstep(0.35, 0.75, fbm(p * 1.7 + sun.xz))), k * 0.85);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(1800, 32, 20)), skyMat); sky.raycast = () => {}; world.add(sky);
  const field = keep(new THREE.PlaneGeometry(420, 420, 140, 140)); field.rotateX(-Math.PI / 2);
  { const p = field.attributes.position, col = new Float32Array(p.count * 3), r = seeded(3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), far = Math.max(0, Math.hypot(x, z) - 48), k = wave(x, z) * 0.45 + 0.68 + r() * 0.05; p.setY(i, far * far * 0.0006 * (0.6 + 0.8 * wave(x * 0.12 + 9, z * 0.12))); col.set([k * 1.03, k, k * 0.86], i * 3); } field.setAttribute('color', new THREE.BufferAttribute(col, 3)); field.computeVertexNormals(); }
  const flat = field.attributes.position.array.slice(), moved = []; // moved : herbe et arbres, à replacer quand le terrain change
  grass.repeat.set(110, 110);
  const ground = new THREE.Mesh(field, std({ map: grass, vertexColors: true, roughness: 1 })); ground.receiveShadow = true; ground.position.y = -0.01; ground.raycast = () => {}; world.add(ground);
  const small = window.matchMedia?.('(pointer: coarse)').matches ? 0.45 : 1;
  // Touffes : cinq brins croisés, plus serrés près du camp.
  const tuft = (() => { const pos = [], r = seeded(13); for (let k = 0; k < 6; k++) { const a = r() * 6.28, lean = 0.25 + r() * 0.5, w = 0.05, cx = (r() - 0.5) * 0.5, cz = (r() - 0.5) * 0.5, dx = Math.cos(a), dz = Math.sin(a), t = 0.6 + r() * 0.5; pos.push(cx - dz * w, 0, cz + dx * w, cx + dz * w, 0, cz - dx * w, cx + dx * lean, t, cz + dz * lean); } const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const up = new Float32Array(pos.length); for (let i = 1; i < up.length; i += 3) up[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(up, 3)); return g; })();
  { const r = seeded(21), spots = Array.from({ length: Math.round(42000 * small) }, () => { const a = r() * 6.2832, d = 42 * Math.pow(r(), 0.75); return [Math.cos(a) * d, Math.sin(a) * d, r(), r()]; }), tint = new THREE.Color();
    const sow = (o, [x, z, a, b], g = 0) => { const s = 0.07 + 0.1 * b * wave(x, z) * 1.4; o.position.set(x, g - 0.012, z); o.rotation.y = a * 6.28; o.scale.set(s, s, s); };
    const blades = repeat(tuft, std({ side: THREE.DoubleSide, roughness: 1 }), spots, (o, s, i, mesh) => { const [x, z, a, b] = s; sow(o, s); mesh.setColorAt(i, tint.setHSL(0.2 + a * 0.05, 0.3 + b * 0.1, 0.27 + wave(x, z) * 0.11 + a * 0.06)); }, made); blades.receiveShadow = true; world.add(blades); moved.push({ mesh: blades, list: spots, place: (o, s, h) => sow(o, s, h(s[0], s[1])) }); }
  // Lisière : chaque arbre est un bouquet de petites cartes de feuillage, éclairées comme une boule.
  { const r = seeded(55);
    const foliage = needles => texture(256, 256, (x, w, h) => { x.clearRect(0, 0, w, h); const q = seeded(needles ? 41 : 42);
      for (let k = 0; k < (needles ? 620 : 330); k++) { const a = q() * 6.283, d = Math.pow(q(), 0.62) * 112, cx = 128 + Math.cos(a) * d, cy = 128 + Math.sin(a) * d * (needles ? 0.62 : 1), t = 0.55 + q() * 0.45; x.fillStyle = `rgb(${215 * t},${225 * t},${200 * t})`; x.save(); x.translate(cx, cy); x.rotate(needles ? Math.PI / 2 + (cx - 128) / 128 * -0.9 + q() * 0.5 : q() * 6.283); x.beginPath(); x.ellipse(0, 0, needles ? 15 : 9 + q() * 4, needles ? 2.2 : 5.5, 0, 0, 7); x.fill(); x.restore(); } });
    const tree = (count, spot) => { const parts = [], m = new THREE.Matrix4(), e = new THREE.Euler(); for (let k = 0; k < count; k++) { const { x, y, z, s, up } = spot(r, k / count), g = new THREE.PlaneGeometry(s, s); m.makeRotationFromEuler(e.set((r() - 0.5) * 1.3, r() * 6.283, (r() - 0.5) * 0.5)); g.applyMatrix4(m); g.translate(x, y, z); const n = new THREE.Vector3(x, (y - up) * 0.8 + 0.12, z).normalize(), shade = 0.5 + 0.62 * Math.min(1, Math.max(0, (y - 0.2) / 0.75)) * (0.8 + r() * 0.3), normal = g.attributes.normal, c = new Float32Array(12); for (let i = 0; i < 4; i++) { normal.setXYZ(i, n.x, n.y, n.z); c.set([shade, shade, shade], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(g); } const out = keep(mergeGeometries(parts)); parts.forEach(g => g.dispose()); return out; };
    const fir = tree(95, (q, t) => { const a = q() * 6.283, y = 0.12 + t * 0.84, d = (1 - t) * 0.19 * (0.55 + q() * 0.5); return { x: Math.cos(a) * d, y, z: Math.sin(a) * d, s: 0.1 + (1 - t) * 0.2, up: y - 0.06 }; });
    const oak = tree(120, q => { const a = q() * 6.283, b = Math.acos(2 * q() - 1), d = 0.55 + 0.45 * q(); return { x: Math.sin(b) * Math.cos(a) * 0.3 * d, y: 0.62 + Math.cos(b) * 0.33 * d, z: Math.sin(b) * Math.sin(a) * 0.3 * d, s: 0.2 + q() * 0.1, up: 0.6 }; });
    const trunk = keep(new THREE.CylinderGeometry(0.009, 0.02, 0.6, 7).translate(0, 0.3, 0));
    const spots = Array.from({ length: Math.round(300 * (small < 1 ? 0.6 : 1)) }, () => { const a = r() * 6.2832, d = 60 + 34 * r() + 7 * Math.sin(a * 3), far = d - 48; return { x: Math.cos(a) * d, z: Math.sin(a) * d, y: far * far * 0.0004, h: 11 + r() * 8, a: r() * 6.28, t: r(), fir: Math.sin(a * 2.3 + 1) + r() * 1.2 > 0.6 }; }), tint = new THREE.Color();
    const place = (o, s) => { o.position.set(s.x, s.y, s.z); o.rotation.y = s.a; o.scale.set(s.h * (0.85 + s.t * 0.4), s.h, s.h * (0.85 + s.t * 0.4)); }, leaves = needles => std({ map: foliage(needles), alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 1 });
    // Une carte vue de dos garde la lumière de la face avant.
    const both = m => { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); }; return m; };
    const wood3 = [repeat(fir, both(leaves(true)), spots.filter(s => s.fir), (o, s, i, m) => { place(o, s); m.setColorAt(i, tint.setHSL(0.32 + s.t * 0.05, 0.27, 0.27 + s.t * 0.07)); }, made), repeat(oak, both(leaves(false)), spots.filter(s => !s.fir), (o, s, i, m) => { place(o, s); m.setColorAt(i, tint.setHSL(0.23 + s.t * 0.07, 0.34, 0.34 + s.t * 0.1)); }, made), repeat(trunk, std({ color: '#4a3a2b' }), spots, place, made)];
    world.add(...wood3); [spots.filter(s => s.fir), spots.filter(s => !s.fir), spots].forEach((list, k) => moved.push({ mesh: wood3[k], list, place: (o, s, h, wide) => { place(o, s); o.position.set(s.x * wide, (wide > 1 ? 0 : s.y) + h(s.x * wide, s.z * wide), s.z * wide); } })); }
  const fog = new THREE.Fog(HAZE, 55, 210);
  // Prairie et arbres suivent le relief ; la lisière recule derrière la photo du terrain.
  let last = '';
  function settle(land) {
    const wide = land ? Math.max(1, (land.reach + 4) / 52) : 1, h = land?.ground ? (x, z) => land.ground(x + land.x, z + land.y) : () => 0, tag = land ? [wide, land.x, land.y, ...[0, 1, 2, 3, 4].map(k => h(k * 9 - 18, 14 - k * 11))].join() : ''; if (tag === last) return; last = tag;
    const p = field.attributes.position; for (let i = 0; i < p.count; i++) { const x = flat[i * 3] * wide, z = flat[i * 3 + 2] * wide; p.setXYZ(i, x, h(x, z) + (land ? -0.05 : flat[i * 3 + 1]), z); } p.needsUpdate = true; field.computeVertexNormals(); grass.repeat.set(110 * wide, 110 * wide);
    for (const { mesh, list, place } of moved) { list.forEach((s, i) => { dummy.position.set(0, 0, 0); dummy.quaternion.identity(); dummy.scale.set(1, 1, 1); place(dummy, s, h, wide); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); }); mesh.instanceMatrix.needsUpdate = true; }
    fog.near = 55 * wide; fog.far = 210 * wide;
  }
  // Le ciel éclaire aussi les objets.
  const pmrem = new THREE.PMREMGenerator(renderer), probe = new THREE.Scene(), dome = new THREE.Mesh(sky.geometry, skyMat), floor = new THREE.Mesh(keep(new THREE.CircleGeometry(690, 24).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: '#56682f' }))); floor.position.y = -2; probe.add(dome, floor);
  const target = pmrem.fromScene(probe, 0, 0.1, 900); pmrem.dispose();

  return { world, environment: target.texture, fog, settle, sun: SUN, wood, poleGeo, canvas, clothMesh, deck, weave, lashings, guys, frame, pane,
    dispose() { made.forEach(x => x.dispose()); target.dispose(); } };
}
