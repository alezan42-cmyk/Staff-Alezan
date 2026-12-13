// Plan de la centrale : géométrie sur une grille (cols × rows). Logique pure, testable sans DOM.
// Une zone est un rectangle (x, y, w, h en cases). Une porte / fenêtre est collée à un mur (side) :
//   murs haut/bas  → position x, longueur w ;  murs gauche/droite → position y, longueur h.

export const SIDES = ['top', 'right', 'bottom', 'left'];
export const KIND_LABEL = { zone: 'Zone', door: 'Porte', window: 'Fenêtre' };

const int = (value, fallback = 0) => { const n = Math.trunc(Number(value)); return Number.isFinite(n) ? n : fallback; };
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function clampRect(rect, grid) {
  const w = clamp(int(rect.w, 1), 1, grid.cols), h = clamp(int(rect.h, 1), 1, grid.rows);
  return { ...rect, w, h, x: clamp(int(rect.x), 0, grid.cols - w), y: clamp(int(rect.y), 0, grid.rows - h) };
}

// Ouverture : on ne garde que ce qui compte sur le mur choisi.
export function clampOpening(op, grid) {
  const side = SIDES.includes(op.side) ? op.side : 'right';
  const horizontal = side === 'top' || side === 'bottom';
  const length = clamp(int(horizontal ? op.w : op.h, 2), 1, horizontal ? grid.cols : grid.rows);
  const start = clamp(int(horizontal ? op.x : op.y), 0, (horizontal ? grid.cols : grid.rows) - length);
  return horizontal ? { ...op, side, x: start, w: length, y: side === 'top' ? 0 : grid.rows - 1, h: 1 } : { ...op, side, y: start, h: length, x: side === 'left' ? 0 : grid.cols - 1, w: 1 };
}

// Déplacement / redimensionnement en nombre de cases, toujours contenu dans la pièce.
export const moveRect = (rect, dx, dy, grid) => clampRect({ ...rect, x: rect.x + dx, y: rect.y + dy }, grid);
// Redimensionner agrandit vers la droite / le bas sans jamais déplacer le coin haut-gauche.
export const resizeRect = (rect, dw, dh, grid) => ({ ...rect, w: clamp(rect.w + dw, 1, grid.cols - rect.x), h: clamp(rect.h + dh, 1, grid.rows - rect.y) });

// Pixels → cases (arrondi) pour un glisser-déposer qui « accroche » à la grille.
export const cellsFromPixels = (pixels, cellSize) => (cellSize > 0 ? Math.round(pixels / cellSize) : 0);

export function overlap(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export const roomZones = zones => zones.filter(z => z.kind === 'zone');
export const openings = zones => zones.filter(z => z.kind !== 'zone');

export function trunksInZone(trunks, zone) {
  return trunks.filter(t => t.zone_id === zone.id).sort((a, b) => (a.position - b.position) || String(a.name).localeCompare(String(b.name), 'fr'));
}

export function unplacedTrunks(trunks, zones) {
  const known = new Set(roomZones(zones).map(z => z.id));
  return trunks.filter(t => !t.zone_id || !known.has(t.zone_id));
}

// Valeurs d'une zone prêtes à enregistrer (bornées, textes nettoyés).
export function zoneRow(values, grid) {
  const kind = ['zone', 'door', 'window'].includes(values.kind) ? values.kind : 'zone';
  const base = { kind, name: String(values.name || '').trim().slice(0, 120), color: /^#[0-9a-f]{6}$/i.test(values.color || '') ? values.color : null, notes: String(values.notes || '').trim().slice(0, 500) || null };
  if (!base.name) throw new Error('Donne un nom.');
  if (kind === 'zone') return { ...base, side: null, ...(({ x, y, w, h }) => ({ x, y, w, h }))(clampRect(values, grid)) };
  const o = clampOpening(values, grid);
  return { ...base, side: o.side, x: o.x, y: o.y, w: o.w, h: o.h };
}
