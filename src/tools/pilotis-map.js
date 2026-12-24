// Carte plein écran : cliquer les coins de la prairie pour choisir le terrain. Fonds publics (IGN Belgique et France, orthophotos régionales).
import { Map as LeafletMap, TileLayer, Marker, Polygon, Polyline, DivIcon } from 'leaflet/dist/leaflet-src.esm.js';
import 'leaflet/dist/leaflet.css';
import { PILOTIS as CFG } from '../config/pilotis.config.js';
import { esc } from '../lib/escape-html.js';
import { areaOf, areaText, parseCoordinates, placeKey, placeWhere, rankPlaces, surfaceOf, tileUrl } from '../lib/pilotis-terrain.js';

const boxOf = b => (b ? [[b[0], b[1]], [b[2], b[3]]] : undefined);
const Aerial = TileLayer.extend({ initialize(source, options) { this.source = source; TileLayer.prototype.initialize.call(this, '', options); }, getTileUrl(c) { return tileUrl(this.source, c); } });

async function findPlace(text) {
  const at = parseCoordinates(text); if (at) return [{ name: 'Coordonnées', ...at }];
  const lists = await Promise.all(CFG.terrain.places.map(async s => {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 6000);
    try {
      if (s.type === 'arcgis' && placeKey(text).length < 2) return [];
      const url = s.url.replace('{q}', encodeURIComponent(text)).replace('{where}', s.type === 'arcgis' ? encodeURIComponent(placeWhere(text, s.field)) : '');
      const r = await fetch(url, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin' }); if (!r.ok) return [];
      const raw = await r.json();
      if (s.type === 'nominatim') return raw.map(p => ({ name: p.display_name, lat: Number(p.lat), lng: Number(p.lon) }));
      const found = (raw.features || []).map(f => ({ name: s.type === 'arcgis' ? f.properties[s.field] : `${f.properties.label}, France`, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }));
      return s.type === 'arcgis' ? rankPlaces(text, found).slice(0, 5).map(p => ({ ...p, name: `${p.name}, ${s.region}` })) : found;
    } catch { return []; } finally { clearTimeout(timer); }
  }));
  return lists.flat().filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng)).slice(0, 9);
}

// start : { lat, lng } du terrain déjà choisi, ou null. onPick reçoit { at, w, h, border }. Rend une fonction qui ferme la carte.
export function openMap({ start, onPick, onClose }) {
  const box = document.createElement('div'), back = document.activeElement; box.className = 'pil pil-map'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Choisir le terrain sur la carte');
  box.innerHTML = `<form class="pil-map-bar" data-m="search"><input class="field" data-m="text" maxlength="600" placeholder="Village, coordonnées ou lien Google Maps" aria-label="Chercher un lieu"><button class="button small" type="submit">Chercher</button><button class="button secondary small" type="button" data-m="photo" aria-pressed="true">Photo</button><button class="button secondary small" type="button" data-m="close">Fermer</button></form>
    <div class="pil-map-found" data-m="found" role="status"></div><div class="pil-map-view" data-m="view"></div>
    <div class="pil-map-bar"><p data-m="info" role="status"></p><button class="button secondary small" type="button" data-m="undo">Retirer le dernier coin</button><button class="button small" type="button" data-m="ok">Charger ce terrain</button></div>`;
  document.body.append(box);
  const m = name => box.querySelector(`[data-m="${name}"]`), { center, plans, images } = CFG.terrain;
  const map = new LeafletMap(m('view'), { maxZoom: 21, zoomSnap: 0.5, doubleClickZoom: false }).setView(start ? [start.lat, start.lng] : [center.lat, center.lng], start ? 17 : center.zoom);
  map.attributionControl.setPrefix(false);
  plans.forEach((p, i) => new TileLayer(p.url, { maxNativeZoom: p.max, maxZoom: 21, bounds: boxOf(p.box), attribution: esc(p.credit), zIndex: i + 1 }).addTo(map));
  const photos = [...images].reverse().map((s, i) => new Aerial(s, { minZoom: 14, maxNativeZoom: 20, maxZoom: 21, bounds: boxOf(s.box), attribution: esc(s.credit), zIndex: 10 + i }).addTo(map));
  let corners = [], shape = null;
  const icon = n => new DivIcon({ className: 'pil-corner', html: String(n), iconSize: [26, 26] });
  function draw() {
    const pts = corners.map(c => c.getLatLng()), area = pts.length > 2 ? areaOf(pts) : null;
    shape?.remove(); shape = pts.length > 2 ? new Polygon(pts, { color: '#ffd400', weight: 3, fillOpacity: 0.12, interactive: false }).addTo(map) : pts.length ? new Polyline(pts, { color: '#ffd400', weight: 3, interactive: false }).addTo(map) : null;
    m('undo').disabled = !pts.length; m('ok').disabled = !area || area.tooBig;
    m('info').textContent = !pts.length ? (map.getZoom() < 15 ? 'Zoome sur ta prairie, puis clique chacun de ses coins.' : 'Clique chaque coin du terrain, en suivant le bord.') : !area ? 'Continue : il faut au moins trois coins.' : area.tooBig ? `Trop grand : ${CFG.terrain.max} m de côté au maximum.` : `${areaText(surfaceOf(area.border))}. Glisse un coin pour le corriger.`;
    return area;
  }
  map.on('click', e => { if (corners.length >= 40) return; const c = new Marker(e.latlng, { draggable: true, icon: icon(corners.length + 1), keyboard: false }).addTo(map); c.on('drag', draw); corners.push(c); draw(); });
  map.on('zoomend', () => draw());
  const go = p => { map.setView([p.lat, p.lng], 17); m('found').textContent = ''; };
  function close() { document.removeEventListener('keydown', onKey, true); map.remove(); box.remove(); back?.focus?.(); onClose?.(); }
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  m('search').addEventListener('submit', async e => {
    e.preventDefault(); const text = m('text').value.trim(); if (!text) return;
    m('found').textContent = 'Recherche…'; const list = await findPlace(text); if (!box.isConnected) return;
    if (list.length === 1) go(list[0]);
    else if (list.length) { m('found').innerHTML = list.map((p, i) => `<button type="button" data-go="${i}">${esc(p.name)}</button>`).join(''); m('found').onclick = ev => { const b = ev.target.closest('[data-go]'); if (b) go(list[Number(b.dataset.go)]); }; }
    else m('found').textContent = 'Rien trouvé. Déplace la carte à la main, ou colle les coordonnées copiées dans Google Maps.';
  });
  m('photo').addEventListener('click', () => { const on = m('photo').getAttribute('aria-pressed') !== 'true'; m('photo').setAttribute('aria-pressed', on); photos.forEach(l => (on ? l.addTo(map) : l.remove())); });
  m('close').addEventListener('click', close);
  m('undo').addEventListener('click', () => { corners.pop()?.remove(); draw(); });
  m('ok').addEventListener('click', () => { const area = draw(); if (area && !area.tooBig) { close(); onPick(area); } });
  draw(); m('text').focus(); requestAnimationFrame(() => map.invalidateSize());
  return close;
}
