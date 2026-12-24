// Zones : des emplacements nommés sur le terrain (pilotis d'une patrouille, cuisine, jeux…), sans rien modéliser.
// Une zone est un rectangle : x, y = centre ; angle en degrés ; h = hauteur indicative (0 = à plat).
import { PILOTIS } from '../config/pilotis.config.js';

const round = n => { const r = Math.round(n * 1000) / 1000; return r === 0 ? 0 : r; };
export const zoneAt = (id, x, y, cfg = PILOTIS) => { const m = cfg.zones.find(z => z.id === id); return { name: m.name, x: round(x), y: round(y), w: m.w, l: m.l, h: m.h, angle: 0, color: m.color }; };
// « Pilotis patrouille », puis « Pilotis patrouille 2 »…
export function zoneName(project, name) { const taken = new Set(project.zones.map(z => z.name)); if (!taken.has(name)) return name; let n = 2; while (taken.has(`${name} ${n}`)) n++; return `${name} ${n}`; }
export function zoneCorners(z) { const a = z.angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = i * z.w / 2, v = j * z.l / 2; return [round(z.x + u * c - v * s), round(z.y + u * s + v * c)]; }); }
export function zoneModel(project, cfg = PILOTIS) {
  return (project.zones || []).map((z, i) => { const corners = zoneCorners(z), xs = corners.map(p => p[0]), ys = corners.map(p => p[1]); return { ...z, key: `z:${z.id}`, label: cfg.zonePrefix + String(i + 1).padStart(2, '0'), corners, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), z: 0, z2: z.h }; });
}
export function normalizeZones(list, keepId, num, text, cfg = PILOTIS) {
  return list.map(z => ({ id: keepId(z.id), name: text(z.name, 40).trim() || 'Zone', x: num(z.x, -400, 400, 0), y: num(z.y, -400, 400, 0), w: num(z.w, 0.5, 300, 5), l: num(z.l, 0.5, 300, 5), h: num(z.h, 0, 12, 0), angle: num(z.angle, -180, 180, 0), color: /^#[0-9a-f]{6}$/i.test(z.color || '') ? z.color : cfg.zones[0].color }));
}
