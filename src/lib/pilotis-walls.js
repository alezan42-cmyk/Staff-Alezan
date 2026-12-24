// Bâche verticale sous un toit : son bord du haut suit la pente au lieu de traverser le toit.
const MARGIN = 0.06, RISE = 0.3; // bord du toit toléré ; jusqu'où la bâche monte pour rejoindre un toit un peu plus haut qu'elle
const mix = (a, b, t) => a + (b - a) * t;

// Hauteur d'un toit (à un ou deux pans) au-dessus d'un point.
export function heightAt(f, x, y) {
  const t = f.axis === 'x' ? (y - f.y0) / (f.y1 - f.y0) : (x - f.x0) / (f.x1 - f.x0);
  return f.type === 'roof' ? mix(f.z, f.z2, 1 - Math.abs(2 * t - 1)) : mix(f.z, f.z2, t);
}
// Rend la bâche avec `parts` = [{ t0, t1, z0, z1 }] : hauteur du haut, d'un bout à l'autre. Sans toit au-dessus, elle reste un rectangle.
export function cutWall(f, surfaces) {
  if (f.type !== 'wall') return f;
  const X = t => mix(f.x0, f.x1, t), Y = t => mix(f.y0, f.y1, t), low = Math.min(f.z, f.z2), high = Math.max(f.z, f.z2), roofs = surfaces.filter(r => r.type === 'slope' || r.type === 'roof'), stops = [0, 1];
  const crossAt = (a, b, v) => { if (Math.abs(b - a) > 1e-6) { const t = (v - a) / (b - a); if (t > 0.001 && t < 0.999) stops.push(t); } };
  for (const r of roofs) {
    for (const v of [r.x0 - MARGIN, r.x1 + MARGIN, ...(r.type === 'roof' && r.axis === 'y' ? [(r.x0 + r.x1) / 2] : [])]) crossAt(f.x0, f.x1, v);
    for (const v of [r.y0 - MARGIN, r.y1 + MARGIN, ...(r.type === 'roof' && r.axis === 'x' ? [(r.y0 + r.y1) / 2] : [])]) crossAt(f.y0, f.y1, v);
  }
  stops.sort((a, b) => a - b); const parts = []; let cut = false;
  for (let i = 1; i < stops.length; i++) {
    const t0 = stops[i - 1], t1 = stops[i], x = X((t0 + t1) / 2), y = Y((t0 + t1) / 2); if (t1 - t0 < 1e-4) continue;
    const over = roofs.filter(r => x > r.x0 - MARGIN && x < r.x1 + MARGIN && y > r.y0 - MARGIN && y < r.y1 + MARGIN).map(r => ({ r, h: heightAt(r, x, y) })).filter(({ h }) => h > low + RISE && h < high + RISE).sort((a, b) => a.h - b.h)[0];
    if (over) cut = true; parts.push(over ? { t0, t1, z0: heightAt(over.r, X(t0), Y(t0)), z1: heightAt(over.r, X(t1), Y(t1)) } : { t0, t1, z0: high, z1: high });
  }
  return cut ? { ...f, z: low, z2: high, parts } : f;
}
export const wallQuads = f => (f.parts || [{ t0: 0, t1: 1, z0: f.z2, z1: f.z2 }]).map(p => { const at = (t, z) => [mix(f.x0, f.x1, t), mix(f.y0, f.y1, t), z]; return [at(p.t0, f.z), at(p.t1, f.z), at(p.t1, p.z1), at(p.t0, p.z0)]; });
// Longueur, plus grande hauteur, et surface à prévoir.
export function wallSize(f) {
  const width = Math.hypot(f.x1 - f.x0, f.y1 - f.y0); if (!f.parts) { const height = Math.abs(f.z2 - f.z); return { width, length: height, area: width * height }; }
  return { width, length: Math.max(...f.parts.flatMap(p => [p.z0, p.z1])) - f.z, area: width * f.parts.reduce((n, p) => n + (p.t1 - p.t0) * ((p.z0 + p.z1) / 2 - f.z), 0) };
}
