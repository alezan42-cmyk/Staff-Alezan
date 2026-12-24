// Plans 2D du pilotis en SVG : implantation au sol, un plan par plancher, vues de face et de côté.
// Même dessin à l'écran et dans le PDF. Entrée : le modèle calculé par buildModel().
import { PILOTIS } from '../config/pilotis.config.js';
import { esc } from './escape-html.js';
import { metres, OBJECT_NAMES, regionsOf, surfaceQuads } from './pilotis.js';
import { figure } from './pilotis-lessons.js';
import { areaText, borderOf, surfaceOf, terrainCenter } from './pilotis-terrain.js';
import { bigTentFrame, isBig, tentAxes, vehicleName, vehicleShape } from './pilotis-camp.js';

const S = 80; // pixels par mètre
const n1 = v => Math.round(v * S * 10) / 10;
const INK = '#24302a', SOFT = '#7a8780';

const text = (x, y, value, { size = 13, anchor = 'middle', color = INK, weight = 700, rotate = 0 } = {}) => `<text x="${n1(x)}" y="${n1(y)}" font-size="${size}" text-anchor="${anchor}" fill="${color}" font-weight="${weight}" dominant-baseline="central" stroke="#fff" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke"${rotate ? ` transform="rotate(${rotate} ${n1(x)} ${n1(y)})"` : ''}>${value}</text>`;
const line = (x1, y1, x2, y2, color, width, extra = '') => `<line x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}" stroke="${color}" stroke-width="${width}" ${extra}/>`;
const svg = (box, body, title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n1(box.x0)} ${n1(box.y0)} ${n1(box.x1 - box.x0)} ${n1(box.y1 - box.y0)}" role="img" aria-label="${title}" font-family="'DM Sans',Arial,sans-serif">${body}</svg>`;

// Cotes : un trait par intervalle et le total, le long de x (vertical = false) ou de y.
function dimensions(values, at, vertical, outward = 1, gap = 0.35) {
  const v = [...new Set(values.map(n => Math.round(n * 100) / 100))].sort((a, b) => a - b);
  if (v.length < 2) return '';
  const row = (points, offset) => points.slice(1).map((p, i) => {
    const q = points[i], o = at + offset * outward, tick = 0.06;
    const seg = vertical ? line(o, q, o, p, SOFT, 1.2) + line(o - tick, q, o + tick, q, SOFT, 1.2) + line(o - tick, p, o + tick, p, SOFT, 1.2) : line(q, o, p, o, SOFT, 1.2) + line(q, o - tick, q, o + tick, SOFT, 1.2) + line(p, o - tick, p, o + tick, SOFT, 1.2);
    return seg + (vertical ? text(o, (p + q) / 2, metres(p - q), { size: 12, color: '#4c5a52', rotate: -90 }) : text((p + q) / 2, o, metres(p - q), { size: 12, color: '#4c5a52' }));
  }).join('');
  return row(v, 0) + (v.length > 2 ? row([v[0], v[v.length - 1]], gap) : '');
}

// Emprise au sol d'une surface, avancée du double toit comprise.
const reachOf = f => { const x = f.fly && f.axis === 'x' ? f.fly : 0, y = f.fly && f.axis === 'y' ? f.fly : 0; const gx = (f.guys || []).map(g => g.b[0]), gy = (f.guys || []).map(g => g.b[1]); return { ...f, x0: Math.min(f.x0 + Math.min(0, x), ...gx), x1: Math.max(f.x1 + Math.max(0, x), ...gx), y0: Math.min(f.y0 + Math.min(0, y), ...gy), y1: Math.max(f.y1 + Math.max(0, y), ...gy) }; };

function bounds(poles, list, ax, ay, margin) {
  const surfaces = list.map(reachOf);
  const xs = [...poles.flatMap(p => [p.a[ax], p.b[ax]]), ...surfaces.flatMap(f => (ax === 0 ? [f.x0, f.x1] : [f.y0, f.y1]))], ys = [...poles.flatMap(p => [p.a[ay], p.b[ay]]), ...surfaces.flatMap(f => (ay === 1 ? [f.y0, f.y1] : [f.z, f.z2]))];
  if (!xs.length) { xs.push(0, 4); ys.push(0, 4); }
  return { x0: Math.min(...xs) - margin, x1: Math.max(...xs) + margin, y0: Math.min(...ys) - margin, y1: Math.max(...ys) + margin };
}

const isPost = p => p.direction === 'vertical' && !p.object && p.a[2] <= 0.05;
// Morceau de poteau au-dessus d'un joint, ou attelle : visible sur les vues de face et de côté.
const isUpper = p => p.direction === 'vertical' && p.key.startsWith('g:') && !isPost(p);
const front = box => text((box.x0 + box.x1) / 2, box.y1 - 0.15, 'AVANT', { size: 12, color: SOFT });

// Implantation : où creuser, quelle perche dans quel trou, et les diagonales pour vérifier l'équerre.
export function groundPlan(model, project, cfg = PILOTIS) {
  const posts = model.poles.filter(isPost), xs = posts.map(p => p.a[0]), ys = posts.map(p => p.a[1]);
  const box = bounds(posts, [], 0, 1, 1.1);
  const cells = [...new Map(project.squares.map(q => [`${q.i},${q.j}`, q])).values()].map(q => { const m = project.settings.module; return `<rect x="${n1(q.i * m)}" y="${n1(q.j * m)}" width="${n1(m)}" height="${n1(m)}" fill="#f1f5ee" stroke="#c9d4cb" stroke-width="1" stroke-dasharray="5 4"/>`; }).join('');
  const dots = posts.map(p => `<circle cx="${n1(p.a[0])}" cy="${n1(p.a[1])}" r="${n1(0.07)}" fill="${cfg.colors.V}" stroke="${INK}" stroke-width="1"/>` + text(p.a[0] + 0.12, p.a[1] - 0.17, p.label, { anchor: 'start' }) + text(p.a[0] + 0.12, p.a[1] + 0.17, metres(p.length), { anchor: 'start', size: 11, color: '#5b6860', weight: 500 })).join('');
  const dims = posts.length ? dimensions(xs, Math.min(...ys) - 0.5, false, -1) + dimensions(ys, Math.min(...xs) - 0.5, true, -1) : '';
  return svg(box, cells + dims + dots + front(box), 'Plan d’implantation des poteaux');
}

// Diagonales de contrôle : un carré et l'ensemble des poteaux.
export function squareCheck(model, project) {
  const posts = model.poles.filter(isPost), m = project.settings.module;
  if (posts.length < 4) return [];
  const span = i => Math.max(...posts.map(p => p.a[i])) - Math.min(...posts.map(p => p.a[i])), w = span(0), l = span(1);
  return [{ w: m, l: m, d: m * Math.SQRT2 }, { w, l, d: Math.hypot(w, l) }].filter((x, i) => i === 0 || Math.abs(x.d - m * Math.SQRT2) > 0.01);
}

const levelOf = (p, floors) => {
  if (p.object) return 'objects';
  const top = Math.max(p.a[2], p.b[2]);
  const z = p.level ?? floors.find(f => Math.abs(top - f) <= 0.3 && Math.abs(p.a[2] - p.b[2]) < 0.05);
  return z === undefined ? 'other' : z;
};

// Une perche vue de dessus, avec son nom écrit dans son sens.
function topPole(p, d, cfg, faded) {
  const [ax, ay] = p.a, [bx, by] = p.b, len = Math.hypot(bx - ax, by - ay);
  if (p.direction === 'vertical') return `<circle cx="${n1(ax)}" cy="${n1(ay)}" r="${n1(d / 2)}" fill="${faded ? '#d5dbd6' : cfg.colors.V}" stroke="${INK}" stroke-width=".8"/>`;
  return line(ax, ay, bx, by, INK, d * S + 1.6) + line(ax, ay, bx, by, cfg.colors[p.prefix], d * S - 0.4);
}
function topLabel(p) {
  if (p.direction === 'vertical') return text(p.a[0] + 0.09, p.a[1] - 0.12, p.label, { size: 11, anchor: 'start' });
  const [ax, ay] = p.a, [bx, by] = p.b, len = Math.hypot(bx - ax, by - ay);
  // Écrit là où les perches ne se croisent pas : entre deux transversales, ou entre deux horizontales.
  const t = p.direction === 'x' ? Math.min(0.5, 0.65 / len) : p.direction === 'y' ? Math.min(0.5, 0.65 / len) : 0.5;
  let angle = Math.atan2(by - ay, bx - ax) * 180 / Math.PI; if (angle > 89 || angle < -90) angle -= 180;
  return text(ax + (bx - ax) * t, ay + (by - ay) * t, p.label, { size: 12, rotate: Math.round(angle) });
}

// Échelle : une seule étiquette à côté, les échelons étant trop serrés pour être nommés un par un.
function ladderLabels(poles) {
  const ladders = new Map();
  for (const p of poles) if (p.object === 'ladder') ladders.set(p.objectId, [...(ladders.get(p.objectId) || []), p]);
  return [...ladders.values()].map(list => { const xs = list.flatMap(p => [p.a[0], p.b[0]]), ys = list.flatMap(p => [p.a[1], p.b[1]]); return text(Math.max(...xs) + 0.12, (Math.min(...ys) + Math.max(...ys)) / 2, compactLabels(list.map(p => p.label)), { size: 11, anchor: 'start' }); }).join('');
}

// Tissage : cordes croisées dans le cadre du lit.
function weaving(x, y, w, h, color) {
  let out = `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" fill="${color}" fill-opacity=".3" stroke="#b08f35" stroke-width="1.2"/>`;
  for (let a = 0.2; a < w - 0.05; a += 0.2) out += line(x + a, y, x + a, y + h, '#b08f35', 0.7);
  for (let a = 0.2; a < h - 0.05; a += 0.2) out += line(x, y + a, x + w, y + a, '#b08f35', 0.7);
  return out;
}
// Faîte, arêtes, mâts et poteaux d'une grande tente.
function bigTentLines(f) {
  const { a0, a1, b0, b1, c, r0, r1, P } = tentAxes(f), frame = bigTentFrame(f), seg = (p, q) => line(p[0], p[1], q[0], q[1], f.color, 1.6), dot = ([x, y], r) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" fill="${INK}"/>`;
  return seg(P(r0, c, 0), P(r1, c, 0)) + (f.hip > 0 ? [[a0, r0], [a1, r1]].flatMap(([a, r]) => [b0, b1].map(b => seg(P(a, b, 0), P(r, c, 0)))).join('') : '') + frame.masts.map(m => dot(m[0], 5)).join('') + frame.posts.map(p => dot(p.line[0], 2.5)).join('');
}
// Véhicule vu de dessus : le pare-brise montre le sens.
function vehicleTop(v) {
  const w = v.x1 - v.x0, h = v.y1 - v.y0, long = v.dir % 2 ? h : w, at = (0.5 + (v.dir < 2 ? 1 : -1) * 0.2) * long, mark = v.dir % 2 ? line(v.x0 + 0.15, v.y0 + at, v.x1 - 0.15, v.y0 + at, INK, 3) : line(v.x0 + at, v.y0 + 0.15, v.x0 + at, v.y1 - 0.15, INK, 3);
  return `<rect x="${n1(v.x0)}" y="${n1(v.y0)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(0.25)}" fill="${v.color}" fill-opacity=".35" stroke="${INK}" stroke-width="1.6"/>` + (vehicleShape(v) === 'trailer' ? '' : mark) + text(v.x, v.y, `${v.label} · ${vehicleName(v)}`, { size: 13, rotate: v.dir % 2 ? -90 : 0 });
}
function tentTop(f, x, y, w, h) {
  const along = f.axis === 'x', back = Math.min(0, f.fly), ahead = Math.max(0, f.fly), rx = along ? x + back : x, ry = along ? y : y + back, rw = along ? w + ahead - back : w, rh = along ? h : h + ahead - back;
  const guys = (f.guys || []).map(g => line(g.a[0], g.a[1], g.b[0], g.b[1], INK, 1, g.kind === 'rail' ? '' : 'stroke-dasharray="4 3"') + (g.kind === 'rail' ? `<circle cx="${n1(g.b[0])}" cy="${n1(g.b[1])}" r="3" fill="${INK}"/>` : `<path d="M${n1(g.b[0] - 0.06)} ${n1(g.b[1] - 0.06)}L${n1(g.b[0] + 0.06)} ${n1(g.b[1] + 0.06)}M${n1(g.b[0] + 0.06)} ${n1(g.b[1] - 0.06)}L${n1(g.b[0] - 0.06)} ${n1(g.b[1] + 0.06)}" stroke="${INK}" stroke-width="1.6"/>`)).join('');
  return guys + `<rect x="${n1(rx)}" y="${n1(ry)}" width="${n1(rw)}" height="${n1(rh)}" fill="${f.color}" fill-opacity=".16" stroke="${f.color}" stroke-width="1.2" stroke-dasharray="7 4"/><rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" fill="none" stroke="${f.color}" stroke-width="2.2"/>`
    + (isBig(f) ? bigTentLines(f) : along ? line(rx, y + h / 2, rx + rw, y + h / 2, f.color, 1.6) : line(x + w / 2, ry, x + w / 2, ry + rh, f.color, 1.6)) + text(x + w / 2, y + h / 2 + 0.3, `${f.label} · ${metres(f.width, 0)} × ${metres(f.length, 0)}`, { size: 14, color: f.color });
}

function flatSurfaces(surfaces) {
  return surfaces.map(f => {
    const x = Math.min(f.x0, f.x1), y = Math.min(f.y0, f.y1), w = Math.abs(f.x1 - f.x0), h = Math.abs(f.y1 - f.y0);
    const shape = f.type === 'wall' ? line(f.x0, f.y0, f.x1, f.y1, f.color, 5, 'stroke-dasharray="9 5"') : `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" fill="${f.color}" fill-opacity=".28" stroke="${f.color}" stroke-width="1.5"/>`;
    if (f.type === 'weave') return weaving(x, y, w, h, f.color) + text(x + w / 2, y + h / 2 + 0.3, f.label, { size: 13, color: '#7a5f1d' });
    if (f.type === 'tent') return tentTop(f, x, y, w, h);
    const ridge = f.type !== 'roof' ? '' : f.axis === 'x' ? line(x, y + h / 2, x + w, y + h / 2, f.color, 1.5, 'stroke-dasharray="6 4"') : line(x + w / 2, y, x + w / 2, y + h, f.color, 1.5, 'stroke-dasharray="6 4"');
    return shape + ridge + text(x + w / 2 + 0.25, y + h / 2 + 0.3, f.label, { size: 14, color: f.color });
  }).join('');
}

// Numéros des nœuds d'un plancher, sur la structure en gris.
function nodePlan(model, project, z, poles, posts, cfg) {
  const nodes = model.nodes.filter(n => !n.object && Math.abs(n.point[2] - z) < 0.35), box = bounds([...posts, ...poles], [], 0, 1, 0.8), w = project.settings.diameter * S;
  const frame = poles.map(p => line(p.a[0], p.a[1], p.b[0], p.b[1], '#d3dad5', w)).join('') + posts.map(p => `<circle cx="${n1(p.a[0])}" cy="${n1(p.a[1])}" r="${n1(0.05)}" fill="#a9b3ad"/>`).join('');
  const marks = nodes.map(n => `<rect x="${n1(n.point[0] - 0.24)}" y="${n1(n.point[1] - 0.13)}" width="${n1(0.48)}" height="${n1(0.26)}" rx="8" fill="${n.post ? cfg.nodeColor : '#fff'}" stroke="${cfg.nodeColor}" stroke-width="1.5"/><text x="${n1(n.point[0])}" y="${n1(n.point[1])}" font-size="13" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="${n.post ? '#fff' : cfg.nodeColor}">${n.label}</text>`).join('');
  return { title: `Nœuds du plancher à ${metres(z)}`, note: 'Fond bleu : nœud sur un poteau. Fond blanc : perches brêlées entre elles.', svg: svg(box, frame + marks + front(box), 'Numéros des nœuds') };
}

// Un plan par plancher, puis les perches à d'autres hauteurs, les aménagements et les bâches.
export function levelPlans(model, project, cfg = PILOTIS, terrainImage = '') {
  const d = project.settings.diameter, posts = model.poles.filter(isPost), floors = [...new Set(project.squares.map(q => q.z))];
  // Un étage dessiné à la main compte aussi : on le reconnaît à ses planchers et à ses lits.
  for (const f of project.surfaces) if ((f.type === 'floor' || f.type === 'weave') && f.z > 0.3 && !floors.some(z => Math.abs(z - f.z) <= 0.3)) floors.push(f.z);
  floors.sort((a, b) => a - b);
  const groups = new Map();
  for (const p of model.poles) { if (isPost(p) || isUpper(p)) continue; const k = levelOf(p, floors); groups.set(k, [...(groups.get(k) || []), p]); }
  const flats = model.surfaces.filter(f => !f.object && (f.type === 'floor' || f.type === 'weave')), covers = model.surfaces.filter(f => f.object), tarps = model.surfaces.filter(f => !flats.includes(f) && !f.object);
  const vehicles = model.vehicles || [], land = project.terrain, zones = model.zones || [], border = borderOf(project), camp = vehicles.length > 0 || zones.length > 0 || Boolean(land) || tarps.some(isBig);
  const footprint = [...new Map(project.squares.map(q => [`${q.i},${q.j}`, q])).values()].map(q => { const m = project.settings.module; return `<rect x="${n1(q.i * m)}" y="${n1(q.j * m)}" width="${n1(m)}" height="${n1(m)}" fill="#fff" fill-opacity=".45" stroke="${cfg.colors.V}" stroke-width="2.5"/>`; }).join('');
  // Photo aérienne sous le plan, et flèche du nord.
  const photo = () => { if (!land || !terrainImage) return ''; const [cx, cy] = terrainCenter(project); return `<image href="${terrainImage}" x="${n1(cx - land.w / 2)}" y="${n1(cy - land.h / 2)}" width="${n1(land.w)}" height="${n1(land.h)}" preserveAspectRatio="none" opacity=".8" transform="rotate(${land.angle} ${n1(cx)} ${n1(cy)})"/>`; };
  // Zones et contour : le nom est écrit à la taille du plan.
  const areas = k => (border ? `<polygon points="${border.map(([x, y]) => `${n1(x)},${n1(y)}`).join(' ')}" fill="none" stroke="#fff" stroke-width="${5 * k}"/><polygon points="${border.map(([x, y]) => `${n1(x)},${n1(y)}`).join(' ')}" fill="none" stroke="${cfg.nodeColor}" stroke-width="${2.5 * k}" stroke-dasharray="${10 * k} ${6 * k}"/>` : '') + zones.map(z => `<polygon points="${z.corners.map(([x, y]) => `${n1(x)},${n1(y)}`).join(' ')}" fill="${z.color}" fill-opacity=".32" stroke="${z.color}" stroke-width="${2 * k}"/>`).join('');
  const names = k => zones.map(z => `<g stroke-width="${3.5 * k}">` + text(z.x, z.y - 0.09 * k, esc(z.name), { size: 13 * k, color: '#1d2622' }).replace('stroke-width="3.5"', '') + text(z.x, z.y + 0.11 * k, `${metres(z.w, z.w % 1 ? 1 : 0)} × ${metres(z.l, z.l % 1 ? 1 : 0)}`, { size: 10 * k, color: '#4c5a52', weight: 500 }).replace('stroke-width="3.5"', '') + '</g>').join('');
  // Sur un grand terrain, les pilotis, grandes tentes et feuillées sont aussi nommés à la taille du plan.
  const marks = k => {
    if (k <= 4) return '';
    const m = project.settings.module, mid = (list, a) => (Math.min(...list) + Math.max(...list) + a) / 2, spots = [...regionsOf([...new Map(project.squares.map(q => [`${q.i},${q.j}`, q])).values()]).map(r => ({ x: mid(r.map(q => q.i), 1) * m, y: (Math.max(...r.map(q => q.j)) + 1) * m, name: 'Pilotis' })), ...tarps.filter(isBig).map(f => ({ x: (f.x0 + f.x1) / 2, y: f.y1, name: f.name.split(' ')[0] })), ...project.objects.filter(o => o.type === 'latrine').map(o => ({ x: o.x, y: o.y + o.l / 2, name: OBJECT_NAMES.latrine }))];
    return spots.map(s => `<g stroke-width="${3.5 * k}">${text(s.x, s.y + 0.13 * k, esc(s.name), { size: 12 * k }).replace('stroke-width="3.5"', '')}</g>`).join('');
  };
  const north = (box, k) => (land?.lat === undefined ? '' : `<g transform="translate(${n1(box.x1 - 0.6 * k)} ${n1(box.y0 + 0.6 * k)}) rotate(${land.angle}) scale(${k})"><circle r="34" fill="#fff" fill-opacity=".85"/><path d="M0 -26L9 8L0 2L-9 8Z" fill="${INK}"/><text y="22" font-size="15" font-weight="700" text-anchor="middle" fill="${INK}">N</text></g>`);
  const draw = (title, poles, surfaces, cars = [], whole = false) => {
    const sorted = [...poles].sort((p, q) => Math.max(p.a[2], p.b[2]) - Math.max(q.a[2], q.b[2])), all = [...posts, ...poles], box = bounds(all, [...surfaces, ...cars, ...(whole ? zones : []), ...(whole && border ? [{ x0: Math.min(...border.map(p => p[0])), x1: Math.max(...border.map(p => p[0])), y0: Math.min(...border.map(p => p[1])), y1: Math.max(...border.map(p => p[1])) }] : [])], 0, 1, whole && land ? 5 : 1.15), full = Math.max(1, (box.x1 - box.x0) / 12), zoom = Math.min(2.6, Math.max(1, (box.x1 - box.x0) / 12));
    const xs = posts.map(p => p.a[0]), ys = posts.map(p => p.a[1]);
    const inner = { x: Math.min(...all.flatMap(p => [p.a[0], p.b[0]]), ...[...surfaces.map(reachOf), ...cars].flatMap(f => [f.x0, f.x1])), y: Math.min(...all.flatMap(p => [p.a[1], p.b[1]]), ...[...surfaces.map(reachOf), ...cars].flatMap(f => [f.y0, f.y1])) };
    const dims = posts.length ? dimensions(xs, inner.y - 0.4, false, -1, 0.3 * zoom + 0.05) + dimensions(ys, inner.x - 0.4, true, -1, 0.3 * zoom + 0.05) : '';
    // Plan large : textes et cotes grandissent avec lui pour rester lisibles.
    const grow = s => (zoom === 1 ? s : s.replace(/(font-size)="([\d.]+)"/g, (_, k, v) => `${k}="${Math.round(v * zoom)}"`));
    return { title, wide: whole && camp, svg: svg(box, (whole ? photo() + areas(full) + footprint : '') + grow((full > 4 ? '' : dims) + sorted.map(p => topPole(p, d, cfg)).join('') + flatSurfaces(surfaces) + cars.map(vehicleTop).join('') + posts.map(p => topPole(p, d, cfg, true)).join('') + poles.filter(p => p.object !== 'ladder').map(topLabel).join('') + ladderLabels(poles) + front(box)) + (whole ? marks(full) + names(full) + north(box, full) : ''), title) };
  };
  const out = [];
  for (const z of floors) {
    out.push(draw(floors.length > 1 ? `Étage ${floors.indexOf(z) + 1} : plancher à ${metres(z)}` : `Plancher à ${metres(z)}`, groups.get(z) || [], flats.filter(f => Math.abs(f.z - z) < 0.3)));
    out.push(nodePlan(model, project, z, groups.get(z) || [], posts, cfg));
  }
  if (groups.get('other')) out.push(draw('Perches à d’autres hauteurs', groups.get('other'), []));
  if (groups.get('objects')) out.push(draw('Préfabriqués (échelles, tables, paliers…)', groups.get('objects'), covers));
  const lost = flats.filter(f => !floors.some(z => Math.abs(f.z - z) < 0.3));
  if (tarps.length || lost.length || camp) out.push({ ...draw(camp ? 'Plan du camp' : 'Tentes et bâches (vue de dessus)', model.poles.filter(p => p.rail), [...(camp ? flats : lost), ...tarps], vehicles, true), note: [tarps.some(f => f.guys) ? 'Point : tendeur attaché à la structure. Croix : tendeur attaché au sol.' : '', border ? `Terrain de ${areaText(surfaceOf(border))}.` : '', land?.credit || ''].filter(Boolean).join(' ') });
  return out;
}

// Regroupe « V01, V02, V03, V07 » en « V01–V03, V07 ».
export function compactLabels(labels) {
  const runs = [];
  for (const label of [...labels].sort()) { const run = runs[runs.length - 1], prefix = label.replace(/\d+$/, ''), n = Number(label.slice(prefix.length)); if (run && run.prefix === prefix && run.last === n - 1) { run.last = n; run.to = label; } else runs.push({ prefix, from: label, to: label, last: n }); }
  return runs.map(r => (r.from === r.to ? r.from : `${r.from}–${r.to}`)).join(', ');
}

// Vue de face (depuis l'avant) ou de côté (depuis la droite, avant à gauche).
export function elevation(model, project, side, cfg = PILOTIS) {
  const d = project.settings.diameter, X = side === 'front' ? p => p[0] : p => -p[1], Y = p => -p[2], depth = side === 'front' ? p => p[1] : p => p[0];
  const poles = model.poles.map(p => ({ ...p, a: [X(p.a), Y(p.a), 0], b: [X(p.b), Y(p.b), 0], far: (depth(p.a) + depth(p.b)) / 2, top: Math.max(p.a[2], p.b[2]), low: Math.min(p.a[2], p.b[2]) })).sort((p, q) => p.far - q.far);
  // Les grandes tentes et les véhicules cacheraient le pilotis : ils sont sur le plan du camp.
  const own = model.surfaces.filter(f => !isBig(f)), shapes = own.map(f => {
    const [h0, h1] = side === 'front' ? [f.x0, f.x1] : [-f.y0, -f.y1], along = side === 'front' ? 'x' : 'y', flat = f.type === 'floor' || f.type === 'weave';
    let pts;
    if (f.type === 'tent') {
      const s = side === 'front' ? 1 : -1, e = -(f.z + Math.min(f.wall, f.z2 - f.z));
      pts = f.axis === along ? [[h0, -f.z], [h1, -f.z], [h1, e], [h1 + s * Math.max(0, f.fly), e], [h1 + s * Math.max(0, f.fly), -f.z2], [h0 + s * Math.min(0, f.fly), -f.z2], [h0 + s * Math.min(0, f.fly), e], [h0, e]] : [[h0, -f.z], [h0, e], [(h0 + h1) / 2, -f.z2], [h1, e], [h1, -f.z]];
    } else if (flat) pts = [[h0, -f.z], [h1, -f.z]];
    else if (f.type === 'wall') { const quads = surfaceQuads(f), P = p => [side === 'front' ? p[0] : -p[1], -p[2]]; pts = [P(quads[0][0]), P(quads[quads.length - 1][1]), ...quads.slice().reverse().flatMap(q => [P(q[2]), P(q[3])])]; }
    else if (f.axis === along) pts = [[h0, -f.z], [h1, -f.z], [h1, -f.z2], [h0, -f.z2]];
    else if (f.type === 'roof') pts = [[h0, -f.z], [(h0 + h1) / 2, -f.z2], [h1, -f.z]];
    else pts = [[h0, -f.z], [h1, -f.z2]];
    const closed = pts.length > 2;
    return { pts, body: `<${closed ? 'polygon' : 'polyline'} points="${pts.map(([x, y]) => `${n1(x)},${n1(y)}`).join(' ')}" fill="${closed ? f.color : 'none'}" fill-opacity=".25" stroke="${f.color}" stroke-width="${closed ? 1.5 : 4}"/>` + text(pts.reduce((n, p) => n + p[0], 0) / pts.length, pts.reduce((n, p) => n + p[1], 0) / pts.length, f.label, { color: f.color, size: 12 }) };
  });
  // Personnages debout près du pilotis, pour l'échelle.
  const people = model.people || [];
  const guys = own.flatMap(f => f.guys || []).map(g => [X(g.a), Y(g.a), X(g.b), Y(g.b)]);
  const xs = [...guys.flatMap(g => [g[0], g[2]]), ...poles.flatMap(p => [p.a[0], p.b[0]]), ...shapes.flatMap(s => s.pts.map(p => p[0])), ...people.flatMap(h => [X([h.x, h.y]) - 0.3, X([h.x, h.y]) + 0.3])], ys = [...poles.flatMap(p => [p.a[1], p.b[1]]), ...shapes.flatMap(s => s.pts.map(p => p[1])), ...people.map(h => -h.z - h.h), 0];
  if (!xs.length) { xs.push(0, 4); ys.push(-3); }
  // Les perches cachées l'une derrière l'autre partagent une étiquette ; les noms des poteaux s'empilent au-dessus.
  const same = new Map();
  for (const p of poles) { if (p.object || (p.direction !== 'vertical' && p.direction !== (side === 'front' ? 'x' : 'y'))) continue; const k = p.direction === 'vertical' ? `V${p.a[0].toFixed(1)}` : `${p.prefix}${p.top.toFixed(1)}:${Math.round(p.a[0] + p.b[0])}:${Math.round(p.length)}`; same.set(k, [...(same.get(k) || []), p]); }
  const stacks = [...same.values()].map(list => {
    const p = list[0];
    if (p.direction !== 'vertical') { const names = compactLabels(list.map(q => q.label)).split(', '); return { x: (p.a[0] + p.b[0]) / 2, y: p.a[1], below: names.reduce((rows, l, i) => { if (i % 3) rows[rows.length - 1] += `, ${l}`; else rows.push(l); return rows; }, []) }; }
    return { x: p.a[0], y: Math.min(...list.map(q => Math.min(q.a[1], q.b[1]))), lines: compactLabels(list.map(q => q.label)).split(', ') };
  });
  const tall = Math.max(0, ...stacks.map(s => s.lines?.length || 0));
  const box = { x0: Math.min(...xs) - 0.5, x1: Math.max(...xs) + 1.6, y0: Math.min(...ys) - 0.35 - tall * 0.19, y1: Math.max(...ys) + 0.35 };
  const heights = [...new Set(project.squares.map(q => q.z))].sort((a, b) => a - b), right = Math.max(...xs) + 0.35;
  const cote = (z, i) => line(right + i * 0.45, 0, right + i * 0.45, -z, SOFT, 1.2) + line(right + i * 0.45 - 0.07, -z, right + i * 0.45 + 0.07, -z, SOFT, 1.2) + line(right + i * 0.45 - 0.07, 0, right + i * 0.45 + 0.07, 0, SOFT, 1.2) + text(right + i * 0.45, -z / 2, metres(z), { size: 12, color: '#4c5a52', rotate: -90 });
  const top = Math.max(0, ...model.poles.map(p => Math.max(p.a[2], p.b[2])));
  const marks = [...new Set([...heights, Math.round(top * 100) / 100])].filter(Boolean).map(cote).join('');
  const body = `<rect x="${n1(box.x0)}" y="0" width="${n1(box.x1 - box.x0)}" height="${n1(box.y1)}" fill="#ece5d6"/>` + line(box.x0, 0, box.x1, 0, '#8c7a58', 2)
    + poles.map(p => (Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) < 0.02 ? `<circle cx="${n1(p.a[0])}" cy="${n1(p.a[1])}" r="${n1(d / 2)}" fill="${cfg.colors[p.prefix]}" stroke="${INK}" stroke-width=".8"/>` : line(p.a[0], p.a[1], p.b[0], p.b[1], INK, d * S + 1.6) + line(p.a[0], p.a[1], p.b[0], p.b[1], cfg.colors[p.prefix], d * S - 0.4))).join('')
    + guys.map(g => line(...g, INK, 1)).join('') + shapes.map(s => s.body).join('') + people.map(h => figure(X([h.x, h.y]) * S, -h.z * S, h.h * S, h.color)).join('') + marks;
  // Noms des horizontales sous la perche, entre deux poteaux.
  const labels = stacks.filter(s => s.below).map(s => s.below.map((l, i) => text(s.x, s.y + 0.24 + i * 0.19, l, { size: 11 })).join('')).join('')
    + stacks.filter(s => s.lines).map(s => s.lines.map((l, i) => text(s.x, s.y - 0.18 - (s.lines.length - 1 - i) * 0.19, l, { size: 11 })).join('')).join('');
  return svg(box, body + labels, side === 'front' ? 'Vue de face' : 'Vue de côté');
}
