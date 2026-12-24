// Vue 3D du simulateur de pilotis (three.js, chargé seulement à l'ouverture de l'outil).
// Repère du modèle (x, y, z en hauteur) → three.js (x, z, y).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { surfaceQuads } from '../lib/pilotis.js';
import { bigTentFrame, isBig, tentAxes } from '../lib/pilotis-camp.js';
import { createReality } from './pilotis-real.js';
import { vehicleMesh } from './pilotis-vehicles.js';
import { personMesh } from './pilotis-people.js';

const V = p => new THREE.Vector3(p[0], p[2], p[1]);
const UP = new THREE.Vector3(0, 1, 0);

export function createViewer(host, { colors, vehicleShape, nodeColor = '#1f4fa3', onClick, onHover, onGrip }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  host.append(renderer.domElement);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#f4f7f9');
  const fill = new THREE.HemisphereLight('#ffffff', '#c9cfd4', 2), plain = scene.background; scene.add(fill);
  const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; scene.add(sun, sun.target);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 3000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 1.5; controls.maxDistance = 900;
  // Contour foncé autour de chaque perche : le même cylindre, un peu plus gros, dont on ne voit que l'arrière.
  const outline = new THREE.MeshBasicMaterial({ color: '#1c2422', side: THREE.BackSide }), OUTLINE = 0.022;
  const poleGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 16), materials = new Map(), textures = new Map();
  const material = color => { if (!materials.has(color)) materials.set(color, new THREE.MeshLambertMaterial({ color })); return materials.get(color); };
  const world = new THREE.Group(), base = new THREE.Group(), labels = new THREE.Group(), ghost = new THREE.Group(), rims = new THREE.Group(), field = new THREE.Group(), areas = new THREE.Group(), grips = new THREE.Group();
  scene.add(field, areas, rims, base, world, labels, ghost, grips);
  let areaOwned = [], owned = [], ghostOwned = [], baseOwned = [], area = { w: 16, l: 12 }, plane = 0, frame = 0, margin = 4, placing = false, workGrid = null, reality = null, real = false, terrain = null, preset = null, land = null, landOwned = [], photo = { href: '' };

  const draw = () => { frame = 0; const near = Math.max(0.1, camera.position.distanceTo(controls.target) / 80); if (Math.abs(near - camera.near) > camera.near * 0.2) { camera.near = near; camera.updateProjectionMatrix(); } arrangeLabels(camera, host.clientWidth, host.clientHeight); arrangeGrips(); renderer.render(scene, camera); };
  const invalidate = () => { if (!frame) frame = requestAnimationFrame(draw); };
  controls.addEventListener('change', invalidate); controls.addEventListener('start', () => { preset = null; });

  function poleMesh(a, b, diameter, mat) {
    const mesh = new THREE.Mesh(poleGeo, mat), from = V(a), to = V(b), dir = to.clone().sub(from), len = dir.length();
    mesh.scale.set(diameter, len, diameter); mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
    return mesh;
  }
  function outlineOf(mesh) { const o = new THREE.Mesh(poleGeo, outline); o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.set(mesh.scale.x + OUTLINE, mesh.scale.y + OUTLINE, mesh.scale.z + OUTLINE); return o; }
  function lines(points, color, bin, opacity = 1) { const geo = new THREE.BufferGeometry().setFromPoints(points.map(V)), mat = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }); bin.push(geo, mat); return new THREE.LineSegments(geo, mat); }
  // Arêtes d'une toile, pour en lire la forme même transparente.
  const edgesOf = f => surfaceQuads(f).flatMap(([a, b, c, d]) => [a, b, b, c, c, d, d, a]);
  function surfaceMesh(f, color, opacity, bin) {
    const points = surfaceQuads(f).flatMap(([a, b, c, d]) => [a, b, c, a, c, d]).map(V);
    const geo = new THREE.BufferGeometry().setFromPoints(points); geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity >= 1 });
    bin.push(geo, mat);
    return new THREE.Mesh(geo, mat);
  }
  // Cordes d'un lit tissé.
  function weaveLines(f, bin) {
    const pts = [], step = 0.12, z = f.z + 0.015;
    for (let x = f.x0 + step; x < f.x1 - 0.02; x += step) pts.push(V([x, f.y0, z]), V([x, f.y1, z]));
    for (let y = f.y0 + step; y < f.y1 - 0.02; y += step) pts.push(V([f.x0, y, z]), V([f.x1, y, z]));
    const geo = new THREE.BufferGeometry().setFromPoints(pts), mat = new THREE.LineBasicMaterial({ color: '#6d5316' }); bin.push(geo, mat);
    return new THREE.LineSegments(geo, mat);
  }
  // Étiquette de taille constante à l'écran, bordée de la couleur de l'élément.
  function labelSprite(value, color, node = false) {
    const id = `${value}|${color}|${node}`;
    if (!textures.has(id)) {
      const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 144; c.height = 64;
      x.font = '700 40px "DM Sans",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const w = Math.min(136, x.measureText(value).width + 26); x.beginPath(); x.roundRect(72 - w / 2, 6, w, 52, 14); x.fillStyle = node ? nodeColor : '#ffffff'; x.fill(); x.lineWidth = 5; x.strokeStyle = node ? '#ffffff' : color; x.stroke();
      x.fillStyle = node ? '#ffffff' : '#10201a'; x.fillText(value, 72, 34);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
      textures.set(id, new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, sizeAttenuation: false }));
    }
    const s = new THREE.Sprite(textures.get(id)); s.renderOrder = 5; return s;
  }
  // Nom d'une zone, de la longueur du texte.
  function nameSprite(value, color) {
    const id = `n|${value}|${color}`;
    if (!textures.has(id)) {
      const c = document.createElement('canvas'), x = c.getContext('2d'), font = '700 38px "DM Sans",Arial,sans-serif'; x.font = font; const w = Math.ceil(Math.min(900, x.measureText(value).width + 40)); c.width = w; c.height = 64; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.beginPath(); x.roundRect(3, 6, w - 6, 52, 14); x.fillStyle = color; x.fill(); x.lineWidth = 4; x.strokeStyle = '#ffffff'; x.stroke(); x.fillStyle = '#ffffff'; x.fillText(value, w / 2, 34, w - 24);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const m = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, sizeAttenuation: false, toneMapped: false, fog: false }); m.userData.ratio = w / 64; textures.set(id, m);
    }
    const s = new THREE.Sprite(textures.get(id)); s.renderOrder = 6; s.userData.ratio = s.material.userData.ratio; s.userData.first = true; return s;
  }
  // Garde les étiquettes lisibles : 22 px de haut, et la plus proche gagne quand deux se chevauchent.
  function arrangeLabels(cam, width, height, px = 22) {
    if (!width || !height || !labels.visible) return;
    const h = px / height * 2 * Math.tan(cam.fov * Math.PI / 360), taken = [], p = new THREE.Vector3();
    cam.updateMatrixWorld();
    labels.children.map(s => ({ s, d: s.position.distanceTo(cam.position) - (s.userData.first ? 1e4 : 0) })).sort((a, b) => a.d - b.d).forEach(({ s }) => {
      const ratio = s.userData.ratio || 1.75; s.scale.set(h * (s.userData.ratio || 144 / 64), h, 1); p.copy(s.position).project(cam);
      const x = (p.x + 1) / 2 * width, y = (1 - p.y) / 2 * height, free = p.z < 1 && !taken.some(([a, b, r]) => Math.abs(a - x) < px * (ratio + r) / 2 && Math.abs(b - y) < px * 0.85);
      s.visible = free; if (free) taken.push([x, y, ratio]);
    });
  }
  // ── Poignées de la grille : taille constante à l'écran, tirées à la souris ou au doigt ──
  const GRIP = 42;
  function gripSprite(id) {
    const key = `g|${id}`;
    if (!textures.has(key)) {
      const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 96;
      x.beginPath(); x.arc(48, 48, 42, 0, 7); x.fillStyle = nodeColor; x.fill(); x.lineWidth = 6; x.strokeStyle = '#ffffff'; x.stroke(); x.lineWidth = 7; x.lineCap = x.lineJoin = 'round';
      for (const a of id === 'move' ? [0, 1, 2, 3] : [0, 2]) { x.save(); x.translate(48, 48); x.rotate(a * Math.PI / 2); x.beginPath(); x.moveTo(id === 'move' ? 0 : 7, 0); x.lineTo(27, 0); x.moveTo(18, -9); x.lineTo(27, 0); x.lineTo(18, 9); x.stroke(); x.restore(); }
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; textures.set(key, new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, sizeAttenuation: false, toneMapped: false, fog: false }));
    }
    const s = new THREE.Sprite(textures.get(key)); s.renderOrder = 9; s.userData.id = id; return s;
  }
  const onScreen = p => { const v = p.clone().project(camera); return { x: (v.x + 1) / 2 * host.clientWidth, y: (1 - v.y) / 2 * host.clientHeight, front: v.z < 1 }; };
  function arrangeGrips() {
    const unit = 2 * Math.tan(camera.fov * Math.PI / 360) / (host.clientHeight || 1);
    // Vue de loin : les bords se toucheraient, on ne garde que la croix pour déplacer.
    const spot = Object.fromEntries(grips.children.map(s => [s.userData.id, onScreen(s.position)])), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), tight = spot.move && Math.min(gap(spot.left, spot.right), gap(spot.back, spot.front)) < 2.2 * GRIP;
    for (const s of grips.children) { s.visible = !tight || s.userData.id === 'move'; s.scale.setScalar(GRIP * unit); if (s.userData.axis) { const a = onScreen(s.position), b = onScreen(s.position.clone().add(s.userData.axis)); s.material.rotation = Math.atan2(a.y - b.y, b.x - a.x); } }
    for (const s of ghost.children) if (s.isSprite) s.scale.set(26 * unit * s.userData.ratio, 26 * unit, 1);
  }
  // list : [{ id, x, y, axis? }], axis = direction dans laquelle le bord se tire.
  function setGrips(list) { grips.clear(); for (const g of list || []) { const s = gripSprite(g.id); s.position.copy(V([g.x, g.y, level(g.x, g.y) + 0.1])); if (g.axis) s.userData.axis = V([...g.axis, 0]); grips.add(s); } invalidate(); }
  let pull = null;
  const gripAt = e => { const r = renderer.domElement.getBoundingClientRect(), reach = e.pointerType === 'touch' ? 34 : 24; let best = null; for (const s of grips.children.filter(x => x.visible)) { const p = onScreen(s.position), d = Math.hypot(e.clientX - r.left - p.x, e.clientY - r.top - p.y); if (p.front && d < reach && (!best || d < best.d)) best = { s, d }; } return best?.s; };
  function groundAt(e, height) { const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera); const hit = ray.ray.intersectPlane(new THREE.Plane(UP, -height), new THREE.Vector3()); return hit && hit.distanceTo(camera.position) < 2500 ? hit : null; }
  // Écoutées avant la rotation de la vue : tirer une poignée ne fait pas tourner la caméra.
  function pullStart(e) {
    if (pull) { e.stopPropagation(); return; }
    const s = grips.children.length && e.isPrimary && e.button === 0 && gripAt(e), from = s && groundAt(e, s.position.y); if (!from) return;
    e.stopPropagation(); e.preventDefault(); pull = { id: s.userData.id, height: s.position.y, from, by: [0, 0], pointer: e.pointerId }; try { host.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
  }
  function pullMove(e) {
    if (!pull) { if (grips.children.length && !e.buttons) { const on = Boolean(gripAt(e)); renderer.domElement.style.cursor = on ? 'move' : 'grab'; } return; }
    e.stopPropagation(); if (e.pointerId !== pull.pointer) return;
    const at = groundAt(e, pull.height); if (at) { pull.by = [at.x - pull.from.x, at.z - pull.from.z]; onGrip(pull.id, pull.by, false); }
  }
  function pullEnd(e) { if (!pull) return; e.stopPropagation(); if (e.pointerId !== pull.pointer) return; const { id, by } = pull; pull = null; onGrip(id, e.type === 'pointerup' ? by : [0, 0], true); }
  host.addEventListener('pointerdown', pullStart, true); host.addEventListener('pointermove', pullMove, true); host.addEventListener('pointerup', pullEnd, true); host.addEventListener('pointercancel', pullEnd, true);
  // Fait glisser la caméra : ce qui n'a pas bougé sur la prairie reste au même endroit de l'écran.
  function pan(dx, dy) { if (!dx && !dy) return; for (const v of [camera.position, controls.target]) { v.x += dx; v.z += dy; } preset = null; controls.update(); invalidate(); }

  const clear = (group, bin) => { group.clear(); bin.forEach(x => x.dispose()); return []; };

  // Passe du schéma au rendu réaliste. Le décor est créé à la première demande.
  function setRealistic(on) {
    if (on === real) return; real = on;
    if (on) { reality ||= createReality(renderer); scene.add(reality.world); } else scene.remove(reality.world);
    scene.background = on ? null : plain; scene.environment = on ? reality.environment : null; scene.environmentIntensity = 0.75; scene.fog = on ? reality.fog : null;
    fill.intensity = on ? 0.25 : 2; sun.color.set(on ? '#fff0d4' : '#ffffff'); sun.intensity = on ? 3.4 : 2;
    renderer.toneMapping = on ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; renderer.toneMappingExposure = 0.95;
    const size = on ? 4096 : 2048; if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; } sun.shadow.normalBias = on ? 0.05 : 0;
    if (terrain) setGround(terrain);
    if (preset === 'iso') look('iso');
  }
  // L'ombre couvre tout ce qui est posé, sans perdre en finesse.
  function fitShadow() {
    const { box, center } = frameBox(), reach = Math.max(6, box.getSize(new THREE.Vector3()).length() / 2 + 1), cam = sun.shadow.camera, dir = real ? reality.sun : new THREE.Vector3(0.32, 0.82, 0.46).normalize();
    sun.target.position.copy(center); sun.position.copy(center).addScaledVector(dir, reach + 12); Object.assign(cam, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 2 * reach + 24 }); cam.updateProjectionMatrix();
  }

  // Terrain, quadrillage au sol et quadrillage de la hauteur de travail.
  function setGround(size) {
    const { cols, rows, module, height, margin: around = 4 } = size; terrain = size;
    if (size.land !== undefined) land = size.land;
    baseOwned = clear(base, baseOwned); area = { w: cols * module, l: rows * module }; plane = height; margin = around;
    const add = (geo, mat) => { baseOwned.push(geo, mat); return mat; };
    const g = new THREE.PlaneGeometry(area.w + 2 * margin, area.l + 2 * margin), gm = new THREE.MeshLambertMaterial({ color: '#dfe5d8' }); add(g, gm);
    const ground = new THREE.Mesh(g, gm); ground.rotation.x = -Math.PI / 2; ground.position.set(area.w / 2, -0.01, area.l / 2); ground.receiveShadow = true; if (land) ground.position.y = -0.06; if (land?.ground) ground.visible = false; if (real) reality.world.position.set(area.w / 2, 0, area.l / 2); else base.add(ground);
    const grid = (z, color, opacity) => {
      const pts = [];
      for (let i = 0; i <= cols; i++) pts.push(V([i * module, 0, z]), V([i * module, area.l, z]));
      for (let j = 0; j <= rows; j++) pts.push(V([0, j * module, z]), V([area.w, j * module, z]));
      const geo = new THREE.BufferGeometry().setFromPoints(pts), mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity }); add(geo, mat); return new THREE.LineSegments(geo, mat);
    };
    if (!real || placing) base.add(grid(0.015, real ? '#f3f6ea' : '#8d9a86', real ? 0.35 : 0.8));
    showLand();
    workGrid = null;
    if (height > 0.01 && placing) { workGrid = grid(height, '#2f62c9', 0.55); base.add(workGrid); }
    invalidate();
  }
  // Photo aérienne posée sur le relief, tournée et décalée comme demandé.
  function showLand() {
    landOwned = clear(field, landOwned);
    if (real) reality.settle(land ? { ground: land.ground, x: area.w / 2, y: area.l / 2, reach: Math.hypot(land.w, land.h) / 2 + Math.hypot(land.x - area.w / 2, land.y - area.l / 2) } : null);
    if (land?.border) { const line = lines(drape(land.border, 0.07), '#ffd400', landOwned); line.raycast = () => {}; field.add(line); }
    if (!land?.href) return;
    if (photo.href !== land.href) { photo.map?.dispose(); photo = { href: land.href, map: new THREE.TextureLoader().load(land.href, invalidate) }; photo.map.colorSpace = THREE.SRGBColorSpace; photo.map.anisotropy = 8; }
    const n = land.ground ? 72 : 1, geo = new THREE.PlaneGeometry(land.w, land.h, n, n), p = geo.attributes.position, a = land.angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    for (let i = 0; i < p.count; i++) { const lx = p.getX(i), ly = -p.getY(i), x = land.x + lx * c - ly * s, y = land.y + lx * s + ly * c; p.setXYZ(i, x, (land.ground ? land.ground(x, y) : 0) - 0.02, y); }
    geo.computeVertexNormals(); const mat = real ? new THREE.MeshStandardMaterial({ map: photo.map, roughness: 1, color: '#e9efdc' }) : new THREE.MeshLambertMaterial({ map: photo.map }); landOwned.push(geo, mat);
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; field.add(mesh);
  }
  const level = (x, y) => (land?.ground ? land.ground(x, y) : 0);
  // Contour fermé qui suit le relief, en segments.
  const drape = (points, up) => points.flatMap((p, i) => { const q = points[(i + 1) % points.length], n = land?.ground ? Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3)) : 1, at = k => { const x = p[0] + (q[0] - p[0]) * k / n, y = p[1] + (q[1] - p[1]) * k / n; return [x, y, level(x, y) + up]; }; return Array.from({ length: n }, (_, k) => [at(k), at(k + 1)]).flat(); });
  function showZones(zones, hot) {
    areaOwned = clear(areas, areaOwned);
    for (const z of zones) {
      const [a, b, c, d] = z.corners, n = land?.ground ? 12 : 1, pos = [], at = (i, j) => { const u = i / n, v = j / n, x = (a[0] * (1 - u) + b[0] * u) * (1 - v) + (d[0] * (1 - u) + c[0] * u) * v, y = (a[1] * (1 - u) + b[1] * u) * (1 - v) + (d[1] * (1 - u) + c[1] * u) * v; return [x, level(x, y) + 0.04, y]; };
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) pos.push(...at(i, j), ...at(i, j + 1), ...at(i + 1, j + 1), ...at(i, j), ...at(i + 1, j + 1), ...at(i + 1, j));
      const color = hot.has(z.key) ? colors.selected : z.color, geo = new THREE.BufferGeometry(), mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); areaOwned.push(geo, mat);
      const mesh = new THREE.Mesh(geo, mat), rim = lines(drape(z.corners, 0.08), color, areaOwned), base = level(z.x, z.y); mesh.userData.key = z.key; rim.raycast = () => {}; areas.add(mesh, rim);
      if (z.h > 0) { const box = new THREE.BoxGeometry(z.w, z.h, z.l), edges = new THREE.EdgesGeometry(box), fillMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, depthWrite: false }), edgeMat = new THREE.LineBasicMaterial({ color }); areaOwned.push(box, edges, fillMat, edgeMat); for (const m of [new THREE.Mesh(box, fillMat), new THREE.LineSegments(edges, edgeMat)]) { m.position.set(z.x, base + z.h / 2, z.y); m.rotation.y = -z.angle * Math.PI / 180; m.raycast = () => {}; areas.add(m); } }
      const s = nameSprite(z.name, z.color); s.position.set(z.x, base + z.h + 0.6, z.y); labels.add(s);
    }
  }
  const setLand = next => { if (terrain) setGround({ ...terrain, land: next }); };
  // Les grandes tentes suivent le relief.
  const raised = f => (f.lift === undefined ? f : { ...f, z: f.z + f.lift - 0.6, z2: f.z2 + f.lift, wall: f.wall + 0.6 }); // murs prolongés sous terre, sans jour côté bas
  const setPlacing = on => { placing = on; renderer.domElement.style.cursor = on ? 'crosshair' : 'grab'; };

  function setModel(model, { diameter, selected, hot = selected, showLabels, showSurfaces, showNodes }) {
    owned = clear(world, owned); labels.clear(); rims.clear(); showZones(model.zones || [], hot);
    for (const v of model.vehicles || []) {
      const mesh = vehicleMesh(v, vehicleShape(v), owned, hot.has(v.key) ? colors.selected : null); mesh.position.y = v.lift || 0; mesh.traverse(m => { m.userData.key = v.key; }); world.add(mesh);
      if ((showLabels && !real) || selected.has(v.key)) { const s = labelSprite(v.label, v.color); s.position.set(v.x, v.h + 0.25 + (v.lift || 0), v.y); s.userData.first = true; labels.add(s); }
    }
    for (const p of model.people || []) {
      const mesh = personMesh(p, owned, hot.has(p.key) ? colors.selected : null); mesh.traverse(m => { m.userData.key = p.key; }); world.add(mesh);
      if ((showLabels && !real) || selected.has(p.key)) { const s = nameSprite(p.label, p.color); s.position.set(p.x, p.z + p.h + 0.25, p.y); s.userData.first = true; labels.add(s); }
    }
    if (real) { realModel(model, { diameter, hot, showSurfaces }); fitShadow(); invalidate(); return; }
    for (const p of model.poles) {
      const mesh = poleMesh(p.a, p.b, diameter * (p.object && !p.heavy ? 0.75 : 1), material(hot.has(p.key) ? colors.selected : model.flying.has(p.key) ? colors.flying : colors[p.prefix])), edge = outlineOf(mesh); mesh.userData.key = p.key; mesh.userData.pole = true; mesh.castShadow = mesh.receiveShadow = true; world.add(mesh); rims.add(edge);
      if ((showLabels && p.object !== 'ladder') || selected.has(p.key)) { const s = labelSprite(p.label, colors[p.prefix]), t = p.direction === 'vertical' ? 1 : p.direction === 'x' ? Math.min(0.5, 0.75 / p.length) : p.direction === 'y' ? Math.min(0.5, 1.15 / p.length) : 0.5; s.position.copy(V(p.a.map((v, i) => v + (p.b[i] - v) * t))); s.position.y += 0.12; s.userData.first = selected.has(p.key); labels.add(s); }
    }
    if (showNodes) for (const n of model.nodes) { const s = labelSprite(n.label, nodeColor, true); s.position.copy(V(n.point)); labels.add(s); }
    if (showSurfaces) for (const f of model.surfaces.map(raised)) {
      const key = f.key, lit = hot.has(key), mesh = surfaceMesh(f, lit ? colors.selected : model.flying.has(key) ? colors.flying : f.color, f.type === 'floor' || f.type === 'pit' ? 1 : f.type === 'weave' ? 0.6 : 0.22, owned); mesh.userData.key = key; mesh.receiveShadow = f.type === 'floor'; world.add(mesh);
      if (f.type !== 'weave') { const rim = lines(edgesOf(f), f.type === 'floor' ? '#5b3a1c' : f.color, owned); rim.raycast = () => {}; world.add(rim); }
      if (isBig(f)) { const { masts, ridge, posts, rafters } = bigTentFrame(f); for (const [a, b, r] of [...rafters.map(p => [...p, 0.05]), ...masts.map(m => [...m, 0.06]), ...(ridge ? [[...ridge, 0.06]] : []), ...posts.map(p => [...p.line, 0.035])]) { const m = poleMesh(a, b, r, material('#5d6663')); m.userData.key = key; m.castShadow = true; world.add(m); } }
      if (f.guys) { const ropes = lines(f.guys.flatMap(g => [g.a, g.b]), '#2b2f33', owned); ropes.raycast = () => {}; rims.add(ropes); }
      if (f.type === 'weave') { const cords = weaveLines(f, owned); cords.raycast = () => {}; world.add(cords); }
      if ((showLabels && !f.object) || (lit && !f.object)) { const s = labelSprite(f.label, f.color), pts = surfaceQuads(f).flat(); s.position.copy(V([0, 1, 2].map(i => pts.reduce((n, q) => n + q[i], 0) / pts.length))); s.position.y += 0.12; s.userData.first = lit || f.type === 'tent'; labels.add(s); }
    }
    fitShadow(); invalidate();
  }

  // Le même modèle en bois, toile et corde. Une sélection ou une perche qui flotte garde sa couleur d'alerte.
  function realModel(model, { diameter, hot, showSurfaces }) {
    const alert = key => (hot.has(key) ? colors.selected : model.flying.has(key) ? colors.flying : null), size = p => diameter * (p.object && !p.heavy ? 0.75 : 1), spin = new THREE.Quaternion();
    model.poles.forEach((p, i) => {
      const mesh = poleMesh(p.a, p.b, size(p), reality.wood(p.length, i, alert(p.key) || undefined)); mesh.geometry = reality.poleGeo; mesh.quaternion.multiply(spin.setFromAxisAngle(UP, i * 2.4)); mesh.userData.key = p.key; mesh.userData.pole = true; mesh.castShadow = mesh.receiveShadow = true; world.add(mesh);
    });
    rims.add(reality.lashings(model, size, owned));
    if (!showSurfaces) return;
    for (const f of model.surfaces.map(raised)) {
      const tint = alert(f.key), mesh = f.type === 'floor' ? reality.deck(f, owned, tint || undefined) : f.type === 'weave' ? reality.weave(f, owned, tint) : f.type === 'pit' ? surfaceMesh(f, tint || f.color, 1, owned) : reality.clothMesh(surfaceQuads(f), reality.canvas(tint || f.color, owned, Boolean(tint)), owned); mesh.userData.key = f.key; world.add(mesh);
      if (isBig(f)) { const parts = bigTentFrame(f); rims.add(reality.frame(parts, owned)); if (!f.open && !f.arch) windows(f).forEach(m => world.add(m)); }
      if (f.guys) rims.add(...reality.guys(f.guys, owned));
    }
  }
  // Petites fenêtres du chapiteau, sur les deux longs côtés.
  function windows(f) {
    const { a0, a1, b0, b1, eave, P } = tentAxes(f), n = Math.max(2, Math.round((a1 - a0) / 2.5)), h = eave - 0.6, geo = new THREE.BoxGeometry(...(f.axis === 'x' ? [0.5, 0.4, 0.07] : [0.07, 0.4, 0.5])); owned.push(geo);
    return [b0, b1].flatMap(b => Array.from({ length: n }, (_, i) => a0 + (a1 - a0) * (i + 0.5) / n).filter(a => b === b0 || Math.abs(a - (a0 + a1) / 2) > 1.4).map(a => { const m = new THREE.Mesh(geo, reality.pane); m.position.copy(V(P(a, b, h))); m.userData.key = f.key; return m; }));
  }

  // Aperçu de ce qui va être posé.
  function setGhost(shape) {
    ghostOwned = clear(ghost, ghostOwned);
    if (shape) {
      const mat = new THREE.MeshBasicMaterial({ color: colors.selected, transparent: true, opacity: 0.55 }); ghostOwned.push(mat);
      if (shape.point) { const geo = new THREE.SphereGeometry(0.1, 12, 8); ghostOwned.push(geo); const m = new THREE.Mesh(geo, mat); m.position.copy(V(shape.point)); ghost.add(m); }
      for (const [a, b] of shape.poles || []) ghost.add(poleMesh(a, b, 0.1, mat));
      for (const p of shape.people || []) { const mesh = personMesh(p, ghostOwned, colors.selected); mesh.traverse(m => { m.castShadow = false; }); ghost.add(mesh); }
      for (const v of shape.vehicles || []) { const geo = new THREE.BoxGeometry(v.x1 - v.x0, v.h, v.y1 - v.y0), nose = new THREE.ConeGeometry(0.3, 0.8, 4), tip = new THREE.Mesh(nose, mat), m = new THREE.Mesh(geo, mat), a = v.dir * Math.PI / 2; ghostOwned.push(geo, nose); m.position.set(v.x, v.h / 2, v.y); tip.position.set(v.x + Math.cos(a) * (v.l / 2 + 0.5), 0.3, v.y + Math.sin(a) * (v.l / 2 + 0.5)); tip.quaternion.setFromUnitVectors(UP, new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); ghost.add(m, tip); }
      if (shape.outline) {
        const { x0, y0, x1, y1, step, text } = shape.outline, at = (x, y) => [x, y, level(x, y) + 0.1], pts = [];
        for (let x = x0; x <= x1 + 0.01; x += step) pts.push(at(x, y0), at(x, y1)); for (let y = y0; y <= y1 + 0.01; y += step) pts.push(at(x0, y), at(x1, y));
        const net = lines(pts, colors.selected, ghostOwned); net.material.depthTest = false; net.renderOrder = 7; ghost.add(net);
        if (text) { const s = nameSprite(text, nodeColor); s.renderOrder = 10; s.position.copy(V(at((x0 + x1) / 2, y0))); s.position.y += 0.8; ghost.add(s); }
      }
      for (const f of shape.surfaces || []) ghost.add(surfaceMesh(f, colors.selected, 0.4, ghostOwned));
    }
    invalidate();
  }

  const ray = new THREE.Raycaster();
  function locate(event) {
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((event.clientX - r.left) / r.width * 2 - 1, 1 - (event.clientY - r.top) / r.height * 2), camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -plane), new THREE.Vector3());
    const inside = hit && hit.x > -margin && hit.z > -margin && hit.x < area.w + margin && hit.z < area.l + margin;
    // Perche sous le pointeur, pour accrocher ce qu'on dessine à sa hauteur.
    const on = placing ? ray.intersectObjects(world.children, true).find(h => h.object.userData.pole) : null;
    return { point: inside ? [hit.x, hit.z, plane] : null, on: on ? { key: on.object.userData.key, at: [on.point.x, on.point.z, on.point.y] } : null, keys: placing ? [] : [...new Set(ray.intersectObjects([...world.children, ...areas.children]).map(h => h.object.userData.key).filter(Boolean))], shift: event.shiftKey || event.ctrlKey || event.metaKey };
  }
  // Un clic pose ou choisit ; un glissement tourne la vue.
  let down = null;
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', e => { down = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null; });
  canvas.addEventListener('pointerup', e => { if (down && e.isPrimary && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) onClick(locate(e)); down = null; });
  canvas.addEventListener('pointermove', e => { if (placing && !e.buttons) { const l = locate(e); onHover(l.point, l.on); } });
  canvas.addEventListener('pointerleave', () => onHover(null));

  function frameBox(whole = false) {
    const box = new THREE.Box3().setFromObject(world); if (whole || box.isEmpty()) box.expandByObject(areas);
    if (box.isEmpty()) box.set(new THREE.Vector3(0, 0, 0), new THREE.Vector3(area.w, 2, area.l));
    return { box, center: box.getCenter(new THREE.Vector3()) };
  }
  const DIRECTIONS = { grid: [0.3, 1, 0.8], land: [0.35, 1, 0.75], eye: [0.75, 0.24, 1], iso: [0.75, 0.62, 1], back: [-0.8, 0.6, -1], front: [0, 0.16, 1], side: [1, 0.16, 0], top: [0, 1, 0.001] };
  // Recule juste assez pour que tout le pilotis remplisse l'image.
  function aim(cam, name) {
    let { box, center } = frameBox(!land); // sur un grand terrain, les vues restent sur le pilotis : « Terrain » montre l'ensemble
    if (name === 'land' && land) { const r = land.angle * Math.PI / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)), hx = (land.w * c + land.h * s) / 2, hy = (land.w * s + land.h * c) / 2; box = new THREE.Box3(new THREE.Vector3(land.x - hx, 0, land.y - hy), new THREE.Vector3(land.x + hx, 1, land.y + hy)); center = box.getCenter(new THREE.Vector3()); }
    if (name === 'grid') { const pad = 0.3 * Math.max(area.w, area.l); box = new THREE.Box3(new THREE.Vector3(-pad, 0, -pad), new THREE.Vector3(area.w + pad, 1, area.l + pad)); center = box.getCenter(new THREE.Vector3()); }
    const dir = new THREE.Vector3(...(real && name === 'iso' ? DIRECTIONS.eye : DIRECTIONS[name])).normalize(), tv = Math.tan(cam.fov * Math.PI / 360), th = tv * cam.aspect;
    cam.position.copy(center).add(dir); cam.lookAt(center); cam.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1); let d = 2;
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) { const v = new THREE.Vector3(x, y, z).sub(center); d = Math.max(d, v.dot(dir) + Math.max(Math.abs(v.dot(right)) / th, Math.abs(v.dot(up)) / tv) * 1.1); }
    cam.position.copy(center).addScaledVector(dir, d); cam.lookAt(center); cam.updateProjectionMatrix();
    return center;
  }
  const look = name => { preset = name; controls.target.copy(aim(camera, name)); controls.update(); invalidate(); };

  function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); invalidate(); }
  const observer = new ResizeObserver(resize); observer.observe(host); resize();

  // Image de la scène pour le PDF, sans toucher à la vue en cours.
  function snapshot(name, width = 1500, height = 950) {
    const cam = new THREE.PerspectiveCamera(36, width / height, 0.3, 3000), background = scene.background, ratio = renderer.getPixelRatio();
    aim(cam, name); if (!real) scene.background = new THREE.Color('#ffffff'); ghost.visible = grips.visible = false; if (workGrid) workGrid.visible = false;
    renderer.setPixelRatio(1); renderer.setSize(width, height, false); arrangeLabels(cam, width, height, height / 46); renderer.render(scene, cam);
    const url = renderer.domElement.toDataURL('image/jpeg', 0.9);
    scene.background = background; ghost.visible = grips.visible = true; if (workGrid) workGrid.visible = true; renderer.setPixelRatio(ratio); renderer.setSize(host.clientWidth || width, host.clientHeight || height); invalidate();
    return url;
  }

  function dispose() {
    observer.disconnect(); controls.dispose(); for (const [type, fn] of [['pointerdown', pullStart], ['pointermove', pullMove], ['pointerup', pullEnd], ['pointercancel', pullEnd]]) host.removeEventListener(type, fn, true); if (frame) cancelAnimationFrame(frame);
    clear(world, owned); clear(areas, areaOwned); clear(field, landOwned); photo.map?.dispose(); clear(ghost, ghostOwned); clear(base, baseOwned); reality?.dispose(); poleGeo.dispose(); outline.dispose(); sun.shadow.map?.dispose(); materials.forEach(m => m.dispose()); textures.forEach(m => { m.map.dispose(); m.dispose(); });
    renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
  }
  return { setRealistic, setLand, setGround, setModel, setGhost, setGrips, setPlacing, pan, look, snapshot, dispose };
}
