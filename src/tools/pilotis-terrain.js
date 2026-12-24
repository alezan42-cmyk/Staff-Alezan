// Terrain : téléchargement de la photo aérienne et du relief, et photos gardées dans ce navigateur.
import { PILOTIS as CFG } from '../config/pilotis.config.js';
import { isImageData } from '../lib/pilotis.js';
import { gridFor, imageSources, imageUrl, reliefPoints, reliefSources, tileOf } from '../lib/pilotis-terrain.js';

const LIMIT = 20000, images = new Map();

// Raison lisible d'un échec : elle est montrée à l'écran.
const reason = e => (e.name === 'AbortError' ? 'trop lent' : e instanceof TypeError ? 'connexion bloquée' : e.message || 'illisible');
async function get(url) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), LIMIT);
  try { const r = await fetch(url, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(`erreur ${r.status}`); return r; } finally { clearTimeout(timer); }
}
function draw(bitmap, max) {
  const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bitmap.width * k)); c.height = Math.max(1, Math.round(bitmap.height * k));
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bitmap, 0, 0, c.width, c.height); return { canvas: c, context: x };
}
// Hors de la zone couverte, les serveurs rendent une image unie.
function blank({ canvas, context }) {
  let low = 255, high = 0;
  for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const [r, g, b] = context.getImageData(Math.floor(canvas.width * i / 12), Math.floor(canvas.height * j / 12), 1, 1).data, v = (r + g + b) / 3; low = Math.min(low, v); high = Math.max(high, v); }
  return high - low < 6;
}
// Les vues prises en hiver sont sombres et bleutées : on les rapproche d'une prairie de jour.
function brighten({ canvas, context }) {
  const data = context.getImageData(0, 0, canvas.width, canvas.height), d = data.data, sum = [0, 0, 0]; let n = 0;
  for (let i = 0; i < d.length; i += 164) { n++; for (let k = 0; k < 3; k++) sum[k] += d[i + k]; }
  const gain = [112, 122, 88].map((want, k) => Math.min(2.2, Math.max(1, 1 + 0.75 * (want / Math.max(1, sum[k] / n) - 1))));
  if (gain.every(g => g < 1.08)) return;
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, d[i + k] * gain[k]);
  context.putImageData(data, 0, 0);
}
const encode = canvas => { let q = 0.8, url = canvas.toDataURL('image/jpeg', q); while (url.length > 1200000 && q > 0.35) { q -= 0.12; url = canvas.toDataURL('image/jpeg', q); } return url; };

async function aerial(at, w, h, problems) {
  for (const source of imageSources(at)) {
    try { const picture = draw(await createImageBitmap(await (await get(imageUrl(source, at, w, h))).blob()), CFG.terrain.pixels[1]); if (!blank(picture)) { brighten(picture); return { url: encode(picture.canvas), credit: source.credit }; } problems.push(`${source.name} : pas de photo ici`); } catch (e) { problems.push(`${source.name} : ${reason(e)}`); }
  }
  return null;
}
async function measure(source, points) {
  if (source.type === 'arcgis') {
    const out = new Array(points.length), xs = points.map(p => p[0]), ys = points.map(p => p[1]), extent = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].join(',');
    let next = 0;
    // Huit demandes à la fois, pour ménager le serveur public.
    await Promise.all(Array.from({ length: 8 }, async () => {
      while (next < points.length) {
        const k = next++, url = `${source.url}?geometry=${points[k].join(',')}&geometryType=esriGeometryPoint&sr=3857&layers=all&tolerance=0&mapExtent=${extent}&imageDisplay=600,600,96&returnGeometry=false&f=json`, r = await (await get(url).catch(() => get(url))).json();
        const value = Object.values(r.results?.[0]?.attributes || {}).map(v => Number.parseFloat(v)).find(Number.isFinite); if (value === undefined || Math.abs(value) > 9000) throw new Error('relief absent'); out[k] = value;
      }
    }));
    return out;
  }
  const tiles = new Map(), at = points.map(p => tileOf(p, source.zoom));
  for (const t of at) { const id = `${t.x}/${t.y}`; if (!tiles.has(id)) tiles.set(id, draw(await createImageBitmap(await (await get(source.url.replace('{z}', source.zoom).replace('{x}', t.x).replace('{y}', t.y))).blob(), { colorSpaceConversion: 'none' }), 256).context); }
  return at.map(t => { const [r, g, b] = tiles.get(`${t.x}/${t.y}`).getImageData(t.px, t.py, 1, 1).data; return r * 256 + g + b / 256 - 32768; });
}
async function relief(at, w, h, problems) {
  const points = reliefPoints(at, w, h, gridFor(w, h));
  for (const source of reliefSources(at)) { try { return { heights: await measure(source, points), coarse: Boolean(source.coarse), credit: source.credit }; } catch (e) { problems.push(`relief ${source.name} : ${reason(e)}`); } }
  return null;
}

// { at, w, h, border } → { image, photo, terrain, problems } ; terrain = null si rien n'a répondu.
export async function downloadTerrain({ at, w, h, border }) {
  const problems = [], [photo, ground] = await Promise.all([aerial(at, w, h, problems), relief(at, w, h, problems)]);
  if (!photo && !ground) return { terrain: null, problems };
  return { problems, image: photo ? keepImage(photo.url) : '', photo: Boolean(photo), terrain: { ...at, w, h, ...(border ? { border } : {}), x: 0, y: 0, angle: 0, heights: ground?.heights || null, coarse: ground?.coarse || false, relief: false, credit: [photo?.credit, ground?.credit].filter(Boolean).join(' · ') } };
}
export async function readPicture(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Choisis une image JPG, PNG ou WebP.');
  const { canvas } = draw(await createImageBitmap(file), 1400); return { url: encode(canvas), ratio: canvas.height / canvas.width };
}

// ── Photos : une clé par image, partagée entre les copies d'un même modèle ──
export function keepImage(url) {
  if (!isImageData(url)) return '';
  let n = 7; for (let i = 0; i < url.length; i += 13) n = (Math.imul(n, 31) + url.charCodeAt(i)) >>> 0;
  const id = `${url.length.toString(36)}-${n.toString(36)}`; images.set(id, url);
  try { localStorage.setItem(CFG.terrainKey + id, url); } catch { return id; }
  return id;
}
export function imageOf(id) {
  if (!id) return '';
  if (!images.has(id)) { let saved = null; try { saved = localStorage.getItem(CFG.terrainKey + id); } catch { /* stockage bloqué */ } if (!isImageData(saved)) return ''; images.set(id, saved); }
  return images.get(id);
}
// Supprime du navigateur les photos qu'aucun modèle n'utilise plus. Elles restent en mémoire jusqu'à la fermeture, pour « Annuler ».
export function forgetImages(used) {
  try { for (const key of Object.keys(localStorage)) if (key.startsWith(CFG.terrainKey) && !used.has(key.slice(CFG.terrainKey.length))) localStorage.removeItem(key); } catch { /* stockage bloqué */ }
}
export function restoreImage(id) { if (id && images.has(id)) try { localStorage.setItem(CFG.terrainKey + id, images.get(id)); } catch { /* plus de place */ } }
