// Personnage à l'échelle en 3D. Repère local : x = devant lui, y = hauteur, z = sa largeur.
import * as THREE from 'three';

export function personMesh(p, bin, glow = null) {
  const group = new THREE.Group(), keep = x => { bin.push(x); return x; }, h = p.h, mat = color => keep(new THREE.MeshStandardMaterial({ color: glow || color, roughness: 0.8 }));
  const shirt = mat(p.color), legs = mat('#4a5560'), skin = mat('#e3b792'), shoes = mat('#2a2622'), hair = mat('#4b3524');
  const add = (geo, m, x, y, z, tilt = 0) => { const mesh = new THREE.Mesh(keep(geo), m); mesh.position.set(x * h, y * h, z * h); mesh.rotation.x = tilt; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh; };
  const limb = (r, l) => new THREE.CapsuleGeometry(r * h, (l - 2 * r) * h, 4, 10);
  for (const s of [1, -1]) {
    add(limb(0.045, 0.47), legs, 0, 0.27, s * 0.05); add(new THREE.BoxGeometry(0.15 * h, 0.04 * h, 0.06 * h), shoes, 0.025, 0.02, s * 0.05);
    add(limb(0.028, 0.36), shirt, 0, 0.64, s * 0.135, -s * 0.1); add(new THREE.SphereGeometry(0.028 * h, 10, 8), skin, 0, 0.45, s * 0.155);
  }
  const chest = add(limb(0.085, 0.38), shirt, 0, 0.645, 0); chest.scale.set(0.75, 1, 1.25);
  add(new THREE.CylinderGeometry(0.03 * h, 0.03 * h, 0.06 * h, 10), skin, 0, 0.845, 0);
  const head = add(new THREE.SphereGeometry(0.0675 * h, 18, 14), skin, 0, 0.92, 0); head.scale.y = 1.12;
  const top = add(new THREE.SphereGeometry(0.0695 * h, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), hair, -0.008, 0.922, 0); top.scale.y = 1.122;
  group.position.set(p.x, p.z, p.y); group.rotation.y = -p.dir * Math.PI / 2;
  return group;
}
