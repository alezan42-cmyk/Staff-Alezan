// Tutoriel du simulateur : chaque étape a un outil à ouvrir, une vérification (`done`) et un exemple dessiné par le simulateur lui-même.
// Pour adapter le tuto : changer les textes ici. Les noms entre guillemets sont ceux des boutons.
import { PILOTIS } from '../config/pilotis.config.js';
import { addTerrace, buildModel, fillBeds, fromTemplate, ladderAt, nextId, surfaceQuads, tentAt } from './pilotis.js';
import { netAt } from './pilotis-roofs.js';
import { personAt } from './pilotis-people.js';
import { limitText, sizeOf } from './pilotis-limits.js';

const has = (p, ...types) => p.objects.some(o => types.includes(o.type));
const put = (p, type, x, y, dir, z = 0, more = {}) => { const d = PILOTIS.prefabs[type]; p.objects.push({ id: nextId(p), type, x, y, dir, z, h: d.h || PILOTIS.defaults.height, w: d.w, l: d.l, ...more }); };
const H = PILOTIS.defaults.height, M = PILOTIS.defaults.module;

export function lessonsFor(limits, scouts = false) {
  return [
    { id: 'view', title: 'Se repérer', text: ['Glisse sur la vue pour la tourner. Zoome avec la molette, ou avec deux doigts sur un téléphone.', '« Dessus », « Face » et « Côté » donnent les vues droites. « Plein écran » agrandit tout.', 'Une erreur ? « Annuler » revient en arrière, autant de fois que tu veux.'] },
    { id: 'base', title: `Monter la base de ${limits.core[0] * M} × ${limits.core[1] * M} m`, tool: 'square', template: 'base', text: ['Choisis « Carré », puis clique dans quatre cases qui se touchent. Les poteaux et les perches se placent seuls.', 'Plus rapide : quand le plan est vide, le bouton « Pilotis de patrouille » monte tout d’un coup.', `Orange = poteaux (V), jaune = horizontales (H), bleu = transversales (T).`], ...(scouts ? { rule: `Tu as droit à ${limitText(limits, M)}.` } : { rule: `Sur leur page, les scouts sont limités à ${limitText(limits, M)}.` }), done: p => p.squares.length >= limits.core[0] * limits.core[1], build: () => {} },
    { id: 'beds', title: 'Tisser les lits', tool: 'bed', text: ['Choisis « Lit (tissage) » et clique entre deux transversales. Un deuxième clic retire le lit.', '« Remplir de lits » tisse tout l’étage d’un coup.'], done: p => p.surfaces.some(f => f.type === 'weave'), build: p => fillBeds(p, H) },
    { id: 'tent', title: 'Poser la tente', tool: `tent:${PILOTIS.tents[0].id}`, text: ['Dans « Tentes et lits », choisis ta tente et clique au milieu du pilotis.', 'La touche R (ou « Sens du faîte ») la tourne. Les poteaux sous le faîte s’allongent et les tendeurs s’accrochent aux perches.'], done: p => p.surfaces.some(f => f.type === 'tent'), build: p => p.surfaces.push({ id: nextId(p), ...tentAt(PILOTIS.tents[0], 2 * M, 2 * M, H) }) },
    { id: 'extras', title: 'Ajouter une avancée', tool: 'terrace', text: ['Une avancée est une case construite à côté de la base. « Terrasse » pose le carré, le plancher et les garde-corps.', '« Toit en pente » et « Coin coussins » font aussi une avancée. Les deux dans la même case ne comptent que pour une.'], ...(scouts ? { rule: `Maximum : ${limits.extras} avancées.` } : {}), done: p => sizeOf(p, limits).extras > 0,
      build: p => { addTerrace(p, 2, 3, H); for (const type of ['pitch', 'nook']) p.objects.push({ id: nextId(p), ...netAt(p, type, [5, 1], H, 0, { cols: 1, rows: 1, dir: 2, slope: PILOTIS.prefabs.pitch.slope }, PILOTIS) }); } },
    { id: 'safe', title: 'Monter et rester en sécurité', tool: 'ladder', text: ['« Échelle » : clique près d’un bord, elle s’appuie toute seule.', '« Croix de stabilité » : au moins une sur deux côtés qui se suivent, pour que le pilotis ne penche pas.', '« Garde-corps » : sur chaque côté ouvert où quelqu’un peut tomber.'], rule: 'Avant de monter dessus, un chef vérifie toujours le vrai pilotis.', done: p => has(p, 'ladder') && has(p, 'brace'),
      build: p => { put(p, 'brace', 2, 5, 3); put(p, 'brace', 3, 6, 0); p.objects.push({ id: nextId(p), ...ladderAt(buildModel(p), p, 6.2, 3, H) }); } },
    { id: 'camp', title: 'Installer la table et le vaisselier', tool: 'table', text: ['« Table et bancs » : clique dans une case sous le pilotis. Elle s’accroche aux poteaux et économise des pieds.', '« Vaisselier » : clique près d’un bord, du côté où la tablette doit dépasser. Deux vaisseliers sur des bords voisins font un coin.'], done: p => has(p, 'table', 'dish'), build: p => { put(p, 'dish', 2, 3, 1); put(p, 'dish', 3, 2, 0); put(p, 'table', 5, 7, 1, 0, { w: M }); } },
    { id: 'tarp', title: 'Tendre les bâches', tool: 'wall', text: ['« Bâche verticale » : clique au début du mur, puis à la fin. Sous un toit en pente, elle suit la pente.', '« Bâche plate » et « Bâche à deux pans » : clique sur deux coins opposés.'], done: p => p.surfaces.some(f => ['wall', 'roof', 'slope'].includes(f.type)), build: p => { for (const [x0, y0, x1, y1] of [[4, 0, 6, 0], [4, 0, 4, 2]]) p.surfaces.push({ id: nextId(p), type: 'wall', x0, y0, x1, y1, z: 0, z2: H, axis: x0 === x1 ? 'y' : 'x', color: PILOTIS.colors.wall }); } },
    { id: 'people', title: 'Vérifier la taille', tool: `person:${PILOTIS.people[1]?.id || PILOTIS.people[0].id}`, text: [`Dans « Personnages », choisis ${PILOTIS.people.map(k => `« ${k.name} »`).join(' ou ')} et clique où il doit se tenir.`, 'Pour le mettre sur le plancher, choisis d’abord la hauteur dans « Étage de travail ».', 'Clique ensuite dessus avec « Choisir » : tu vois la place qui reste au-dessus de sa tête.'], done: p => p.people.length > 0,
      build: p => { const m = buildModel(p); for (const [k, x, y, w, d] of [[0, 7.2, 5, 0, 1], [1, 5, 7, H, 1]]) p.people.push({ id: nextId(p), ...personAt(p, m, (PILOTIS.people[k] || PILOTIS.people[0]).id, x, y, w, d) }); } },
    { id: 'check', title: 'Contrôler que tout tient', text: ['Les messages au-dessus de la vue disent ce qui ne va pas : une perche en rouge ne tient à rien.', 'Quand tout est bon, tu lis « ✓ Rien ne flotte ».'], done: (p, m) => m.poles.length > 0 && m.coherent },
    { id: 'cuts', title: 'Compter et couper les perches', tab: 'cuts', text: ['« Perches » donne la liste de tout ce qu’il faut, avec le nom de chaque perche.', '« Découpe » montre comment couper les perches reçues sans gaspiller. Indique leur longueur et leur nombre.', '« Plans 2D » donne les plans à suivre pendant le montage.'] },
    { id: 'send', title: scouts ? 'Envoyer ton plan au staff' : 'Garder et partager le plan', text: ['Donne un nom au projet : celui de ta patrouille, sans nom de famille.', `« Télécharger le projet » crée un fichier. ${scouts ? 'Envoie-le à ton staff : il l’ouvre et le voit comme toi.' : '« Ouvrir un projet » le recharge n’importe où.'}`, '« Dossier PDF » donne les plans à imprimer. Ton travail reste seulement sur cet appareil : télécharge-le avant d’en changer.'], done: p => Boolean(p.name) }
  ];
}
// Exemple de chaque étape : la base, puis tout ce que les étapes d'avant ont ajouté.
export function lessonExamples(lessons) {
  const p = { ...fromTemplate('base'), name: '' }; return lessons.map(l => { l.build?.(p); return l.build ? JSON.parse(JSON.stringify(p)) : null; });
}

// Dessin en perspective simple, sans 3D : il s'imprime et s'affiche partout.
export function sketch(project, cfg = PILOTIS) {
  const model = buildModel(project), S = 46, n = v => Math.round(v * 10) / 10, at = ([x, y, z]) => [n((x * 0.86 - y * 0.5) * S), n(((x * 0.5 + y * 0.86) * 0.42 - z * 0.9) * S)], deep = pts => pts.reduce((s, p) => s + p[0] * 0.5 + p[1] * 0.86 + p[2] * 0.25, 0) / pts.length;
  const items = [], seen = [], pts = list => list.map(p => { const q = at(p); seen.push(q); return q.join(','); }).join(' ');
  for (const f of model.surfaces) for (const quad of surfaceQuads(f)) items.push({ d: deep(quad) - (f.type === 'weave' || f.type === 'floor' ? 0.4 : 0), svg: `<polygon points="${pts(quad)}" fill="${f.color}" fill-opacity="${f.type === 'weave' || f.type === 'floor' ? 0.85 : 0.35}" stroke="${f.color}" stroke-width="1"/>` });
  for (const p of model.poles) { const w = p.object && !p.heavy ? 3.4 : 4.6, line = pts([p.a.map((v, i) => (i === 2 ? Math.max(0, v) : v)), p.b.map((v, i) => (i === 2 ? Math.max(0, v) : v))]); items.push({ d: deep([p.a, p.b]), svg: `<polyline points="${line}" stroke="#17231d" stroke-width="${w + 1.6}"/><polyline points="${line}" stroke="${cfg.colors[p.prefix]}" stroke-width="${w}"/>` }); }
  for (const h of model.people) { const [x, y] = at([h.x, h.y, h.z]), k = h.h * 0.9 * S; seen.push([x, y - k]); items.push({ d: deep([[h.x, h.y, h.z + 1]]), svg: figure(x, y, k, h.color) }); }
  const xs = seen.map(p => p[0]), ys = seen.map(p => p[1]), x0 = Math.min(...xs) - 10, y0 = Math.min(...ys) - 10;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x0)} ${n(y0)} ${n(Math.max(...xs) - x0 + 10)} ${n(Math.max(...ys) - y0 + 10)}" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${items.sort((a, b) => a.d - b.d).map(i => i.svg).join('')}</svg>`;
}
// Silhouette debout en (x, y), haute de k.
export function figure(x, y, k, color) {
  const n = v => Math.round(v * 100) / 100, P = (a, b) => `${n(x + a * k)} ${n(y - b * k)}`;
  return `<g stroke="#17231d" stroke-width="${n(k * 0.012)}" stroke-linejoin="round"><path d="M${P(-0.085, 0)}L${P(-0.09, 0.48)}L${P(0.09, 0.48)}L${P(0.085, 0)}L${P(0.015, 0)}L${P(0, 0.4)}L${P(-0.015, 0)}Z" fill="#4a5560"/><path d="M${P(-0.09, 0.46)}L${P(-0.15, 0.44)}L${P(-0.13, 0.8)}L${P(0, 0.84)}L${P(0.13, 0.8)}L${P(0.15, 0.44)}L${P(0.09, 0.46)}Z" fill="${color}"/><circle cx="${n(x)}" cy="${n(y - 0.925 * k)}" r="${n(0.075 * k)}" fill="#e3b792"/></g>`;
}
