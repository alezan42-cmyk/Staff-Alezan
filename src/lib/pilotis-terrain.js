// Terrain importé sous le pilotis : coordonnées, photo aérienne et relief (calculs seulement, aucun accès réseau ici).
// Repère de l'image avant rotation : x = est, y = sud, centre au milieu de la grille + (x, y).
import { PILOTIS } from '../config/pilotis.config.js';

const round = (n, d = 2) => { const f = 10 ** d, r = Math.round(n * f) / f; return r === 0 ? 0 : r; };
const R = 6378137, RAD = Math.PI / 180;

// « 50.4072, 5.3978 », « 50°24'26.0"N 5°23'52.0"E » ou un lien Google Maps.
export function parseCoordinates(text) {
  const s = String(text || '').trim().replace(/^\((.*)\)$/, '$1').replace(/%2C/gi, ','), ok = (lat, lng) => (Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? { lat: round(lat, 6), lng: round(lng, 6) } : null), n = '(-?\\d{1,3}(?:\\.\\d+)?)';
  for (const r of [new RegExp(`!3d${n}!4d${n}`), new RegExp(`@${n},${n}`), new RegExp(`[?&](?:q|query|ll|destination)=${n},\\+?${n}`)]) { const m = s.match(r); if (m) return ok(Number(m[1]), Number(m[2])); }
  if (/^https?:/i.test(s)) return null;
  const dms = [...s.matchAll(/(\d{1,3}(?:[.,]\d+)?)\s*°\s*(?:(\d{1,2})\s*['’′]\s*)?(?:(\d{1,2}(?:[.,]\d+)?)\s*(?:"|”|″|'')\s*)?([NSEOW])/gi)];
  if (dms.length === 2) { const v = dms.map(m => (Number(m[1].replace(',', '.')) + Number(m[2] || 0) / 60 + Number((m[3] || '0').replace(',', '.')) / 3600) * (/[SOW]/i.test(m[4]) ? -1 : 1)); return /[NS]/i.test(dms[0][4]) ? ok(v[0], v[1]) : ok(v[1], v[0]); }
  const m = s.match(/^(-?\d{1,3}\.\d+)°?\s*[,; ]\s*(-?\d{1,3}\.\d+)°?$/) || s.match(/^(-?\d{1,3},\d+)\s*[; ]\s*(-?\d{1,3},\d+)$/);
  return m ? ok(Number(m[1].replace(',', '.')), Number(m[2].replace(',', '.'))) : null;
}

// Web Mercator (EPSG:3857) : un mètre au sol y mesure 1 / cos(latitude).
export const toMercator = ({ lat, lng }) => [R * lng * RAD, R * Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2))];
export const fromMercator = ([x, y]) => ({ lat: round((2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) / RAD, 6), lng: round(x / R / RAD, 6) });
export function boundsOf({ lat, lng }, w, h = w) { const [x, y] = toMercator({ lat, lng }), k = 2 * Math.cos(lat * RAD); return [x - w / k, y - h / k, x + w / k, y + h / k].map(v => round(v)); }
// Les coins cliqués sur la carte → le rectangle à charger, avec un peu de marge, et le contour en mètres autour de son centre.
export function areaOf(points, cfg = PILOTIS) {
  const p = points.map(toMercator), xs = p.map(v => v[0]), ys = p.map(v => v[1]), c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], at = fromMercator(c), k = Math.cos(at.lat * RAD);
  const span = v => (Math.max(...v) - Math.min(...v)) * k, pad = Math.max(8, 0.06 * Math.max(span(xs), span(ys))), size = v => Math.max(30, Math.ceil(span(v) + 2 * pad));
  return { at, w: size(xs), h: size(ys), border: p.map(v => [round((v[0] - c[0]) * k), round((c[1] - v[1]) * k)]), tooBig: Math.max(size(xs), size(ys)) > cfg.terrain.max };
}
export const surfaceOf = border => Math.abs(border.reduce((n, [x, y], i) => { const [u, v] = border[(i + 1) % border.length]; return n + x * v - u * y; }, 0)) / 2;
export const areaText = m2 => (m2 >= 10000 ? `${(m2 / 10000).toFixed(2).replace('.', ',')} ha` : `${Math.round(m2)} m²`);
const inside = ({ lat, lng }, [a, b, c, d]) => lat >= a && lat <= c && lng >= b && lng <= d;
export const imageSources = (at, cfg = PILOTIS) => cfg.terrain.images.filter(s => inside(at, s.box));
export const reliefSources = (at, cfg = PILOTIS) => cfg.terrain.reliefs.filter(s => !s.box || inside(at, s.box));
export function imageUrl(source, at, w, h, cfg = PILOTIS) { const { detail, pixels: [low, high] } = cfg.terrain, long = Math.max(w, h), k = Math.min(high, Math.max(low, long / detail)) / long; return fill(source.url, boundsOf(at, w, h), Math.round(w * k), Math.round(h * k)); }
const fill = (url, box, w, h) => url.replace('{bbox}', box.join(',')).replace('{w}', w).replace('{h}', h);
// La même source en carreaux transparents, pour la carte.
export function tileUrl(source, { x, y, z }, px = 256) { const w = 2 * Math.PI * R, s = w / 2 ** z, a = x * s - w / 2, b = w / 2 - y * s; return fill(source.url.replace('format=jpg', 'format=png32&transparent=true').replace('FORMAT=image/jpeg', 'FORMAT=image/png&TRANSPARENT=TRUE'), [a, b - s, a + s, b].map(v => round(v)), px, px); }
export const gridFor = (w, h, cfg = PILOTIS) => (Math.max(w, h) > 150 ? cfg.terrain.wideGrid : cfg.terrain.grid);
// Points de mesure du relief, du nord-ouest au sud-est, ligne par ligne (Mercator).
export function reliefPoints(at, w, h, n) { const [x0, y0, x1, y1] = boundsOf(at, w, h); return Array.from({ length: n * n }, (_, k) => [round(x0 + (x1 - x0) * (k % n) / (n - 1)), round(y1 - (y1 - y0) * Math.floor(k / n) / (n - 1))]); }
export function tileOf([x, y], zoom) { const w = 2 * Math.PI * R, k = 2 ** zoom, u = (x / w + 0.5) * k, v = (0.5 - y / w) * k; return { x: Math.floor(u), y: Math.floor(v), px: Math.floor(u % 1 * 256), py: Math.floor(v % 1 * 256) }; }

export function normalizeTerrain(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const num = (v, min, max, fallback) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? round(Math.min(max, Math.max(min, Number(v)))) : fallback);
  const heights = Array.isArray(raw.heights) && raw.heights.length >= 4 && raw.heights.length <= 1089 && Number.isInteger(Math.sqrt(raw.heights.length)) && raw.heights.every(h => Number.isFinite(h) && Math.abs(h) < 9000) ? raw.heights.map(h => round(h)) : null;
  const at = Number.isFinite(raw.lat) && Number.isFinite(raw.lng) && Math.abs(raw.lat) <= 85 && Math.abs(raw.lng) <= 180 ? { lat: round(raw.lat, 6), lng: round(raw.lng, 6) } : {};
  const border = Array.isArray(raw.border) && raw.border.length >= 3 && raw.border.length <= 80 && raw.border.every(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && Math.abs(v) <= 1000)) ? raw.border.map(p => p.map(v => round(v))) : null;
  return { image: /^[\w-]{1,40}$/.test(raw.image || '') ? raw.image : '', ...at, w: num(raw.w, 5, 1000, 100), h: num(raw.h, 5, 1000, 100), x: num(raw.x, -500, 500, 0), y: num(raw.y, -500, 500, 0), angle: num(raw.angle, -360, 360, 0), heights, coarse: raw.coarse === true, relief: raw.relief === true && Boolean(heights), credit: String(raw.credit || '').slice(0, 160), ...(border ? { border } : {}) };
}
export const terrainCenter = project => [project.cols * project.settings.module / 2 + project.terrain.x, project.rows * project.settings.module / 2 + project.terrain.y];

// Altitude brute sous un point du pilotis (prolongée à plat au-delà du bord).
function altitude(project) {
  const t = project.terrain, n = Math.sqrt(t.heights.length), [cx, cy] = terrainCenter(project), c = Math.cos(t.angle * RAD), s = Math.sin(t.angle * RAD);
  return (x, y) => {
    const dx = x - cx, dy = y - cy, u = Math.min(1, Math.max(0, (dx * c + dy * s) / t.w + 0.5)) * (n - 1), v = Math.min(1, Math.max(0, (dy * c - dx * s) / t.h + 0.5)) * (n - 1);
    const i = Math.min(n - 2, Math.floor(u)), j = Math.min(n - 2, Math.floor(v)), a = u - i, b = v - j, H = t.heights;
    return (H[j * n + i] * (1 - a) + H[j * n + i + 1] * a) * (1 - b) + (H[(j + 1) * n + i] * (1 - a) + H[(j + 1) * n + i + 1] * a) * b;
  };
}
const corners = project => { const m = project.settings.module; return project.squares.length ? project.squares.flatMap(q => [[q.i, q.j], [q.i + 1, q.j], [q.i, q.j + 1], [q.i + 1, q.j + 1]].map(([i, j]) => [i * m, j * m])) : [[project.cols * m / 2, project.rows * m / 2]]; };
// Hauteur du sol, comptée depuis le poteau le plus haut (0) : les autres poteaux s'allongent. null = terrain plat.
// Contour du terrain, dans le repère du pilotis.
export function borderOf(project) { const t = project.terrain; if (!t?.border) return null; const [cx, cy] = terrainCenter(project), c = Math.cos(t.angle * RAD), s = Math.sin(t.angle * RAD); return t.border.map(([x, y]) => [round(cx + x * c - y * s), round(cy + x * s + y * c)]); }
export function groundOf(project) {
  if (!project.terrain?.relief || !project.terrain.heights) return null;
  const at = altitude(project), base = Math.max(...corners(project).map(p => at(...p)));
  return (x, y) => round(at(x, y) - base, 3);
}
// Pente moyenne du terrain et dénivelé sous le pilotis.
export function slopeOf(project) {
  if (!project.terrain?.heights) return null;
  const at = altitude(project), under = corners(project).map(p => at(...p)), [cx, cy] = corners(project).reduce((s, p, _, l) => [s[0] + p[0] / l.length, s[1] + p[1] / l.length], [0, 0]), e = 10;
  const gx = (at(cx + e, cy) - at(cx - e, cy)) / (2 * e), gy = (at(cx, cy + e) - at(cx, cy - e)) / (2 * e);
  return { percent: Math.round(Math.hypot(gx, gy) * 100), under: round(Math.max(...under) - Math.min(...under)), range: round(Math.max(...project.terrain.heights) - Math.min(...project.terrain.heights), 1) };
}

// Recherche d'un village sans se soucier des accents, traits d'union, majuscules ou du code postal.
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
export const placeKey = text => fold(String(text || '').split(',').find(p => /[a-zà-ÿ]/i.test(p)));
// Tout ce qui peut porter un accent devient « _ » (un caractère quelconque) ; rien d'autre que des lettres ne passe.
export const placeWhere = (text, field) => `UPPER(${field}) LIKE '%${placeKey(text).toUpperCase().replace(/[^BDF-HJ-MP-TV-X]/g, '_')}%'`;
export function rankPlaces(text, list) {
  const key = placeKey(text), score = p => { const n = fold(p.name); return n === key ? 0 : n.startsWith(key) ? 1 : n.includes(key) ? 2 : 3; };
  return list.map(p => [score(p), p]).filter(([n]) => n < 3).sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name, 'fr')).map(([, p]) => p);
}
