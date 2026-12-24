// Vue 3D du simulateur de pilotis (three.js, chargé seulement à l'ouverture de l'outil).
// Repère du modèle (x, y, z en hauteur) → three.js (x, z, y).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { surfaceQuads } from '../lib/pilotis.js';

const V = p => new THREE.Vector3(p[0], p[2], p[1]);
const UP = new THREE.Vector3(0, 1, 0);

export function createViewer(host, { colors, nodeColor = '#1f4fa3', onClick, onHover }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  host.append(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#e9efe9');
  scene.add(new THREE.HemisphereLight('#ffffff', '#9aa58f', 2.1));
  const sun = new THREE.DirectionalLight('#fff6e0', 1.9); sun.position.set(6, 14, 10); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 1.5; controls.maxDistance = 80;
  const poleGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14), materials = new Map(), textures = new Map();
  const material = color => { if (!materials.has(color)) materials.set(color, new THREE.MeshLambertMaterial({ color })); return materials.get(color); };
  const world = new THREE.Group(), base = new THREE.Group(), labels = new THREE.Group(), ghost = new THREE.Group();
  scene.add(base, world, labels, ghost);
  let owned = [], ghostOwned = [], baseOwned = [], area = { w: 16, l: 12 }, plane = 0, frame = 0, placing = false, workGrid = null;

  const draw = () => { frame = 0; renderer.render(scene, camera); };
  const invalidate = () => { if (!frame) frame = requestAnimationFrame(draw); };
  controls.addEventListener('change', invalidate);

  function poleMesh(a, b, diameter, mat) {
    const mesh = new THREE.Mesh(poleGeo, mat), from = V(a), to = V(b), dir = to.clone().sub(from), len = dir.length();
    mesh.scale.set(diameter, len, diameter); mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
    return mesh;
  }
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
  function labelSprite(value, node = false) {
    if (!textures.has(value)) {
      const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 128; c.height = 56;
      x.font = '700 38px "DM Sans",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = node ? nodeColor : 'rgba(255,255,255,.9)'; const w = x.measureText(value).width + 16; x.fillRect(64 - w / 2, 4, w, 48); x.fillStyle = node ? '#fff' : '#1d2a23'; x.fillText(value, 64, 30);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
      textures.set(value, new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }));
    }
    const s = new THREE.Sprite(textures.get(value)); s.scale.set(0.5, 0.22, 1); s.renderOrder = 5; return s;
  }
  const clear = (group, bin) => { group.clear(); bin.forEach(x => x.dispose()); return []; };

  // Terrain, quadrillage au sol et quadrillage de la hauteur de travail.
  function setGround({ cols, rows, module, height }) {
    baseOwned = clear(base, baseOwned); area = { w: cols * module, l: rows * module }; plane = height;
    const add = (geo, mat) => { baseOwned.push(geo, mat); return mat; };
    const g = new THREE.PlaneGeometry(area.w + 4, area.l + 4), gm = new THREE.MeshLambertMaterial({ color: '#b7c9a4' }); add(g, gm);
    const ground = new THREE.Mesh(g, gm); ground.rotation.x = -Math.PI / 2; ground.position.set(area.w / 2, -0.01, area.l / 2); base.add(ground);
    const grid = (z, color, opacity) => {
      const pts = [];
      for (let i = 0; i <= cols; i++) pts.push(V([i * module, 0, z]), V([i * module, area.l, z]));
      for (let j = 0; j <= rows; j++) pts.push(V([0, j * module, z]), V([area.w, j * module, z]));
      const geo = new THREE.BufferGeometry().setFromPoints(pts), mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity }); add(geo, mat); return new THREE.LineSegments(geo, mat);
    };
    base.add(grid(0.005, '#6f8263', 0.7));
    workGrid = null;
    if (height > 0.01 && placing) { workGrid = grid(height, '#2f62c9', 0.45); base.add(workGrid); }
    invalidate();
  }
  const setPlacing = on => { placing = on; renderer.domElement.style.cursor = on ? 'crosshair' : 'grab'; };

  function setModel(model, { diameter, selected, hot = selected, showLabels, showSurfaces, showNodes }) {
    owned = clear(world, owned); labels.clear();
    for (const p of model.poles) {
      const mesh = poleMesh(p.a, p.b, diameter * (p.object ? 0.75 : 1), material(hot.has(p.key) ? colors.selected : colors[p.prefix])); mesh.userData.key = p.key; world.add(mesh);
      if (showLabels || selected.has(p.key)) { const s = labelSprite(p.label), t = p.direction === 'vertical' ? 1 : p.direction === 'x' ? Math.min(0.5, 0.75 / p.length) : p.direction === 'y' ? Math.min(0.5, 1.15 / p.length) : 0.5; s.position.copy(V(p.a.map((v, i) => v + (p.b[i] - v) * t))); s.position.y += 0.16; labels.add(s); }
    }
    if (showNodes) for (const n of model.nodes) { const s = labelSprite(n.label, true); s.position.copy(V(n.point)); labels.add(s); }
    if (showSurfaces) for (const f of model.surfaces) {
      const key = f.key, lit = hot.has(key), mesh = surfaceMesh(f, lit ? colors.selected : f.color, f.type === 'floor' ? 1 : f.type === 'weave' ? 0.55 : f.type === 'tent' ? 0.5 : 0.62, owned); mesh.userData.key = key; world.add(mesh);
      if (f.type === 'weave') { const cords = weaveLines(f, owned); cords.userData.key = key; world.add(cords); }
      if ((showLabels && !f.object) || (lit && !f.object)) { const s = labelSprite(f.label), pts = surfaceQuads(f).flat(); s.position.copy(V([0, 1, 2].map(i => pts.reduce((n, q) => n + q[i], 0) / pts.length))); s.position.y += 0.2; labels.add(s); }
    }
    invalidate();
  }

  // Aperçu de ce qui va être posé.
  function setGhost(shape) {
    ghostOwned = clear(ghost, ghostOwned);
    if (shape) {
      const mat = new THREE.MeshBasicMaterial({ color: colors.selected, transparent: true, opacity: 0.55 }); ghostOwned.push(mat);
      if (shape.point) { const geo = new THREE.SphereGeometry(0.1, 12, 8); ghostOwned.push(geo); const m = new THREE.Mesh(geo, mat); m.position.copy(V(shape.point)); ghost.add(m); }
      for (const [a, b] of shape.poles || []) ghost.add(poleMesh(a, b, 0.1, mat));
      for (const f of shape.surfaces || []) ghost.add(surfaceMesh(f, colors.selected, 0.4, ghostOwned));
    }
    invalidate();
  }

  const ray = new THREE.Raycaster();
  function locate(event) {
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((event.clientX - r.left) / r.width * 2 - 1, 1 - (event.clientY - r.top) / r.height * 2), camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -plane), new THREE.Vector3());
    const inside = hit && hit.x > -3 && hit.z > -3 && hit.x < area.w + 3 && hit.z < area.l + 3;
    return { point: inside ? [hit.x, hit.z, plane] : null, keys: placing ? [] : [...new Set(ray.intersectObjects(world.children).map(h => h.object.userData.key).filter(Boolean))], shift: event.shiftKey || event.ctrlKey || event.metaKey };
  }
  // Un clic pose ou choisit ; un glissement tourne la vue.
  let down = null;
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', e => { down = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null; });
  canvas.addEventListener('pointerup', e => { if (down && e.isPrimary && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) onClick(locate(e)); down = null; });
  canvas.addEventListener('pointermove', e => { if (placing && !e.buttons) onHover(locate(e).point); });
  canvas.addEventListener('pointerleave', () => onHover(null));

  function frameBox() {
    const box = new THREE.Box3().setFromObject(world);
    if (box.isEmpty()) box.set(new THREE.Vector3(0, 0, 0), new THREE.Vector3(area.w, 2, area.l));
    return { center: box.getCenter(new THREE.Vector3()), radius: Math.max(2, box.getSize(new THREE.Vector3()).length() / 2) };
  }
  const DIRECTIONS = { iso: [0.75, 0.62, 1], back: [-0.8, 0.6, -1], front: [0, 0.12, 1], side: [1, 0.12, 0], top: [0, 1, 0.001] };
  function aim(cam, name) {
    const { center, radius } = frameBox(), fov = cam.fov * Math.PI / 360, d = radius / Math.sin(Math.min(fov, Math.atan(Math.tan(fov) * cam.aspect))) * 0.92;
    cam.position.copy(center).add(new THREE.Vector3(...DIRECTIONS[name]).normalize().multiplyScalar(d)); cam.lookAt(center); cam.updateProjectionMatrix();
    return center;
  }
  const look = name => { controls.target.copy(aim(camera, name)); controls.update(); invalidate(); };

  function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); invalidate(); }
  const observer = new ResizeObserver(resize); observer.observe(host); resize();

  // Image de la scène pour le PDF, sans toucher à la vue en cours.
  function snapshot(name, width = 1500, height = 950) {
    const cam = new THREE.PerspectiveCamera(36, width / height, 0.1, 300), background = scene.background, ratio = renderer.getPixelRatio();
    aim(cam, name); scene.background = new THREE.Color('#ffffff'); ghost.visible = false; if (workGrid) workGrid.visible = false;
    renderer.setPixelRatio(1); renderer.setSize(width, height, false); renderer.render(scene, cam);
    const url = renderer.domElement.toDataURL('image/jpeg', 0.9);
    scene.background = background; ghost.visible = true; if (workGrid) workGrid.visible = true; renderer.setPixelRatio(ratio); renderer.setSize(host.clientWidth || width, host.clientHeight || height); invalidate();
    return url;
  }

  function dispose() {
    observer.disconnect(); controls.dispose(); if (frame) cancelAnimationFrame(frame);
    clear(world, owned); clear(ghost, ghostOwned); clear(base, baseOwned); poleGeo.dispose(); materials.forEach(m => m.dispose()); textures.forEach(m => { m.map.dispose(); m.dispose(); });
    renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
  }
  return { setGround, setModel, setGhost, setPlacing, look, snapshot, dispose };
}
