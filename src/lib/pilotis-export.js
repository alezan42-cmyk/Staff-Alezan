// Exports du simulateur de pilotis : dossier imprimable (PDF) et classeur Excel.
import { esc } from './escape-html.js';
import { frameText } from './pilotis-camp.js';
import { guyText, metres, OBJECT_NAMES, SURFACE_NAMES } from './pilotis.js';
import { groundPlan, levelPlans, elevation, squareCheck, compactLabels } from './pilotis-plans.js';
import { PILOTIS } from '../config/pilotis.config.js';

export const guyLines = model => model.surfaces.filter(f => f.guys?.length).map(f => `${f.label} : ${[frameText(f), guyText(f.guys)].filter(Boolean).join(' · ')}`);
export const usageOf = p => (p.splint ? 'Attelle de poteau' : p.rail ? 'Perche de tendeurs' : p.object ? OBJECT_NAMES[p.object] : p.direction === 'vertical' ? 'Poteau' : p.direction === 'oblique' ? (p.prefix === 'H' || Math.abs(p.a[2] - p.b[2]) < 0.6 * Math.hypot(p.a[0] - p.b[0], p.a[1] - p.b[1]) ? 'En pente' : 'En biais') : p.level ? `Plancher ${metres(p.level)}` : 'Ajoutée');

export const whereOf = n => (n.joint ? 'Joint d’un poteau' : n.object ? OBJECT_NAMES[n.object] : n.post ? 'Sur un poteau' : 'Entre perches');
export const surfaceName = f => (f.object === 'dish' ? 'Tissage du vaisselier' : null) || f.name || (f.object ? `${SURFACE_NAMES[f.type]} · ${OBJECT_NAMES[f.object]}` : SURFACE_NAMES[f.type]);

// Perches identiques regroupées : « 9 × 3,00 m : V01–V09 ».
export function groupByLength(poles) {
  const groups = new Map();
  for (const p of poles) { const k = `${p.prefix}${p.length.toFixed(2)}`; if (!groups.has(k)) groups.set(k, { prefix: p.prefix, length: p.length, labels: [] }); groups.get(k).labels.push(p.label); }
  const order = 'VHT';
  return [...groups.values()].sort((a, b) => order.indexOf(a.prefix) - order.indexOf(b.prefix) || b.length - a.length);
}

// Dessin d'une perche découpée, à l'échelle de la plus longue.
export function cutBar(bar, longest, colors = PILOTIS.colors, W = 1000) {
  const k = W / longest; let x = 0;
  const parts = bar.items.map(p => { const w = p.length * k, out = `<rect x="${x.toFixed(1)}" y="1" width="${w.toFixed(1)}" height="32" fill="${colors[p.prefix]}" stroke="#24302a"/>${w > 40 ? `<text x="${(x + w / 2).toFixed(1)}" y="17" font-size="${w > 105 ? 14 : 11}" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="#14201a">${p.label}${w > 105 && !p.bare ? ` · ${metres(p.length)}` : ''}</text>` : ''}`; x += w; return out; }).join('');
  const rest = bar.stock * k - x;
  return `<svg viewBox="0 0 ${W} 34" role="img" aria-label="${esc(bar.items.map(p => (p.bare ? p.label : `${p.label} ${metres(p.length)}`)).join(', '))}" font-family="'DM Sans',Arial,sans-serif">${parts}${rest > 0.5 ? `<rect x="${x.toFixed(1)}" y="1" width="${rest.toFixed(1)}" height="32" fill="#f4f4f1" stroke="#9aa49d" stroke-dasharray="4 3"/>${rest > 55 ? `<text x="${(x + rest / 2).toFixed(1)}" y="17" font-size="12" text-anchor="middle" dominant-baseline="central" fill="#66726a">${rest > 125 ? 'chute ' : ''}${metres(bar.offcut)}</text>` : ''}` : ''}</svg>`;
}

// Perches découpées de la même façon : « 6 × 5,00 m → 2,95 m + 1,20 m ». Deux morceaux de même longueur sont interchangeables.
export function cutGroups(cuts) {
  const groups = new Map();
  for (const bar of cuts.bars) {
    const items = [...bar.items].sort((a, b) => b.length - a.length || a.prefix.localeCompare(b.prefix)), key = `${bar.stock}|${items.map(p => p.length.toFixed(2)).join('+')}`;
    if (!groups.has(key)) groups.set(key, { stock: bar.stock, offcut: bar.offcut, items: items.map(p => ({ length: p.length, prefix: p.prefix })), bars: [], names: new Map() });
    const g = groups.get(key); g.bars.push(bar.number); for (const p of items) { const k = p.length.toFixed(2); g.names.set(k, [...(g.names.get(k) || []), p.label]); }
  }
  return [...groups.values()].map(g => ({ ...g, count: g.bars.length, names: [...g.names].map(([l, labels]) => ({ length: Number(l), labels: compactLabels(labels) })) })).sort((a, b) => b.count - a.count || b.items[0].length - a.items[0].length);
}
export const groupBar = (g, longest) => cutBar({ ...g, items: g.items.map(p => ({ ...p, label: metres(p.length), bare: true })) }, longest, PILOTIS.colors, 380);
export const groupNames = g => g.names.map(n => `${metres(n.length)} : ${n.labels}`).join(' · ');

const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
export function cutSummary(cuts, cfg = PILOTIS) {
  const useful = cuts.bars.filter(b => b.offcut >= cfg.usefulOffcut);
  return [
    cuts.used.filter(u => u.count).map(u => `${plural(u.count, 'perche')} de ${metres(u.length)}${u.left === null ? '' : ` (il en reste ${u.left})`}`).join(', ') || 'Aucune perche utilisée',
    `${Math.round(cuts.yield * 100)} % du bois utilisé, ${metres(cuts.offcuts, 1)} de chutes`,
    useful.length ? `${plural(useful.length, 'chute')} d’au moins ${metres(cfg.usefulOffcut, 0)} à garder pour les tables et armoires` : ''
  ].filter(Boolean);
}
export function cutProblems(cuts) {
  const out = [], names = list => compactLabels(list.map(p => p.label));
  if (cuts.tooLong.length) out.push(`Trop longues pour tes perches : ${names(cuts.tooLong)}.`);
  if (cuts.unplaced.length) out.push(`Il manque du bois pour ${names(cuts.unplaced)} : ajoute ${cuts.missing.map(m => `${plural(m.count, 'perche')} de ${metres(m.length)}`).join(' et ')}.`);
  return out;
}

export const surfaceText = f => `${metres(f.width)} × ${metres(f.length)}${f.type === 'tent' ? `, faîte à ${metres(f.z2 - f.z)}${f.fly ? `, avancée de ${metres(Math.abs(f.fly))}` : ''}` : ''}`;

const STYLES = `@page{size:A4 landscape;margin:11mm}*{box-sizing:border-box}body{font:11px/1.45 "DM Sans",Arial,sans-serif;color:#17231d;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}h1{font-size:24px;margin:0}h2{font-size:16px;margin:0 0 6px}.sub{color:#51605a;margin:2px 0 8px}section{break-before:page}section.first{break-before:auto}.fig svg,.fig img{display:block;width:100%;height:auto;max-height:165mm;margin:auto}.shots{display:grid;grid-template-columns:1fr 1fr;gap:8px}.shots img{width:100%;border:1px solid #d5dcd6}.hero img{display:block;height:118mm;margin:auto;max-width:100%}table{border-collapse:collapse;width:100%}th,td{border:1px solid #c9d4cd;padding:3px 6px;text-align:left}th{background:#e6ece7}tr{break-inside:avoid}.cols{columns:2;column-gap:14px}.cols table{break-inside:auto}.cuts{columns:2;column-gap:16px}.bar{display:grid;grid-template-columns:74px 1fr;gap:1px 8px;align-items:center;break-inside:avoid;margin:0 0 6px}.bar small{grid-column:2;color:#51605a;font-size:9.5px;line-height:1.25}.warn{border:1.5px solid #b8493d;color:#8c2f25;padding:6px 9px;border-radius:5px;margin:6px 0}.facts{display:flex;gap:22px;flex-wrap:wrap;margin:8px 0}.facts b{font-size:16px;display:block}`;

export function pilotisPrintHtml({ project, model, cuts, shots = {}, staffName = '', terrainImage = '' }) {
  const title = project.name || 'Pilotis', longest = Math.max(0.1, ...cuts.bars.map(b => b.stock));
  const image = (src, alt) => (src ? `<img src="${src}" alt="${alt}">` : '');
  const problems = [...model.warnings, ...cutProblems(cuts)];
  const checks = squareCheck(model, project).map(c => `rectangle de ${metres(c.w)} × ${metres(c.l)} : diagonale ${metres(c.d)}`).join(' ; ');
  const plan = (name, svg, note = '') => `<section><h2>${esc(name)}</h2>${note ? `<p class="sub">${esc(note)}</p>` : ''}<div class="fig">${svg}</div></section>`;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${STYLES}</style></head><body>
<section class="first"><h1>${esc(title)}</h1><p class="sub">${esc([staffName, project.season].filter(Boolean).join(' · '))}</p><div class="hero">${image(shots.iso, 'Vue 3D')}</div>
<div class="facts"><span><b>${model.poles.length}</b>morceaux à couper</span><span><b>${metres(model.wood, 1)}</b>de bois</span><span><b>${cuts.bars.length}</b>perches à utiliser</span><span><b>${model.nodes.length}</b>nœuds, ${model.lashings} brelages</span><span><b>${project.floors.map(z => metres(z)).join(' et ')}</b>${project.floors.length > 1 ? 'hauteur des étages' : 'hauteur du plancher'}</span>${model.beds ? `<span><b>${model.beds}</b>${model.beds > 1 ? 'lits' : 'lit'}</span>` : ''}<span><b>${metres(project.settings.burial)}</b>en terre</span></div>${problems.map(p => `<p class="warn">${esc(p)}</p>`).join('')}${project.notes ? `<p>${esc(project.notes)}</p>` : ''}</section>
${shots.real ? `<section><h2>Rendu réaliste</h2><div class="fig">${image(shots.real, 'Rendu réaliste')}</div></section>` : ''}
<section><h2>Vues 3D</h2><div class="shots">${image(shots.front, 'Face')}${image(shots.side, 'Côté')}${image(shots.back, 'Arrière')}${image(shots.frame, 'Structure seule')}</div></section>
${shots.labels ? `<section><h2>Structure avec le nom des perches</h2><div class="fig">${image(shots.labels, 'Structure nommée')}</div></section>` : ''}
${shots.nodes ? `<section><h2>Structure avec le numéro des nœuds</h2><div class="fig">${image(shots.nodes, 'Nœuds numérotés')}</div></section>` : ''}
${plan('Implantation des poteaux', groundPlan(model, project), checks ? `Pour vérifier l’équerre — ${checks}.` : '')}
${levelPlans(model, project, PILOTIS, terrainImage).map(l => plan(l.title, l.svg, l.note)).join('')}
${plan('Vue de face', elevation(model, project, 'front'))}${plan('Vue de côté (avant à gauche)', elevation(model, project, 'side'))}
<section><h2>Perches nécessaires (${model.poles.length})</h2><table><thead><tr><th>Type</th><th>Nombre</th><th>Longueur</th><th>Noms</th></tr></thead><tbody>${groupByLength(model.poles).map(g => `<tr><td>${esc(PILOTIS.prefixLabels[g.prefix] || g.prefix)}</td><td>${g.labels.length}</td><td>${metres(g.length)}</td><td>${compactLabels(g.labels)}</td></tr>`).join('')}</tbody></table>
${model.surfaces.length ? `<h2 style="margin-top:14px">Tentes, bâches, planchers et lits</h2><table><thead><tr><th>Nom</th><th>Type</th><th>Dimensions</th><th>Surface</th></tr></thead><tbody>${model.surfaces.map(f => `<tr><td>${f.label}</td><td>${esc(surfaceName(f))}</td><td>${surfaceText(f)}</td><td>${f.area.toFixed(1).replace('.', ',')} m²</td></tr>`).join('')}</tbody></table>${guyLines(model).map(t => `<p><b>Tendeurs</b> ${esc(t)}</p>`).join('')}` : ''}</section>
${model.nodes.length ? `<section><h2>Nœuds (${model.nodes.length}), ${model.lashings} brelages</h2><div class="cols"><table><thead><tr><th>Nœud</th><th>Perches</th><th>Hauteur</th><th>Brelages</th></tr></thead><tbody>${model.nodes.map(n => `<tr><td><b>${n.label}</b></td><td>${n.poles.join(', ')}</td><td>${metres(n.point[2])}</td><td>${n.lashings}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
<section><h2>Plan de découpe</h2><p class="sub">${esc(cutSummary(cuts).join(' · '))}. Trait de scie : ${Math.round(project.kerf * 1000)} mm. Écris le nom sur chaque morceau dès qu’il est coupé ; deux morceaux de même longueur sont interchangeables.</p><div class="cuts">${cutGroups(cuts).map(g => `<div class="bar"><b>${g.count} × ${metres(g.stock)}</b>${groupBar(g, longest)}<small>${groupNames(g)}</small></div>`).join('')}</div></section>
</body></html>`;
}

export function pilotisSheets({ project, model, cuts, staffName = '' }) {
  const subtitle = [project.name, staffName, project.season].filter(Boolean).join(' · ');
  const cm = n => Math.round(n * 100) / 100, most = Math.max(1, ...cuts.bars.map(b => b.items.length));
  const sheets = [
    { title: 'Perches', subtitle, columns: [{ header: 'Nom', width: 10 }, { header: 'Longueur (m)', width: 14 }, { header: 'Usage', width: 24 }, { header: 'Coupée dans la perche n°', width: 16 }], rows: model.poles.map(p => { const bar = cuts.bars.find(b => b.items.some(i => i.label === p.label)); return [p.label, cm(p.length), usageOf(p), bar ? bar.number : { v: 'à trouver', s: 'bad' }]; }) },
    { title: 'Récapitulatif', subtitle, columns: [{ header: 'Type', width: 40 }, { header: 'Nombre', width: 10 }, { header: 'Longueur (m)', width: 14 }, { header: 'Noms', width: 60 }], rows: groupByLength(model.poles).map(g => [PILOTIS.prefixLabels[g.prefix] || g.prefix, g.labels.length, cm(g.length), compactLabels(g.labels)]) },
    { title: 'Découpe résumée', subtitle: [subtitle, ...cutSummary(cuts), ...cutProblems(cuts)].filter(Boolean).join(' · '), columns: [{ header: 'Combien', width: 10 }, { header: 'Perche (m)', width: 12 }, { header: 'À couper', width: 34 }, { header: 'Chute (m)', width: 11 }, { header: 'Noms', width: 70 }], rows: cutGroups(cuts).map(g => [g.count, cm(g.stock), g.items.map(p => metres(p.length)).join(' + '), cm(g.offcut), groupNames(g)]) },
    { title: 'Découpe', subtitle: [subtitle, ...cutSummary(cuts), ...cutProblems(cuts)].filter(Boolean).join(' · '), columns: [{ header: 'Perche n°', width: 10 }, { header: 'Longueur (m)', width: 14 }, ...Array.from({ length: most }, (_, i) => ({ header: `Morceau ${i + 1}`, width: 16 })), { header: 'Chute (m)', width: 12 }], rows: cuts.bars.map(b => [b.number, cm(b.stock), ...Array.from({ length: most }, (_, i) => (b.items[i] ? `${b.items[i].label} · ${metres(b.items[i].length)}` : '')), cm(b.offcut)]) }
  ];
  if (model.nodes.length) sheets.push({ title: 'Nœuds', subtitle, columns: [{ header: 'Nœud', width: 10 }, { header: 'Perches à brêler', width: 40 }, { header: 'Où', width: 22 }, { header: 'Hauteur (m)', width: 12 }, { header: 'Brelages', width: 10 }], rows: model.nodes.map(n => [n.label, n.poles.join(', '), whereOf(n), cm(n.point[2]), n.lashings]) });
  if (model.surfaces.length) sheets.push({ title: 'Tentes, bâches, lits', subtitle: [subtitle, ...guyLines(model)].filter(Boolean).join(' · '), columns: [{ header: 'Nom', width: 10 }, { header: 'Type', width: 26 }, { header: 'Largeur (m)', width: 14 }, { header: 'Longueur (m)', width: 14 }, { header: 'Surface (m²)', width: 14 }], rows: model.surfaces.map(f => [f.label, surfaceName(f), cm(f.width), cm(f.length), cm(f.area)]) });
  return sheets;
}
