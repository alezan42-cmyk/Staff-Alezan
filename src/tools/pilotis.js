// Outil « Simulateur de pilotis » : construire en 3D, lire les plans 2D, compter les perches et préparer la découpe.
// Réglages : src/config/pilotis.config.js. Calculs testés : src/lib/pilotis*.js. Rien n'est envoyé : sauvegarde locale + fichier de projet.
import './pilotis.css';
import { PILOTIS as CFG } from '../config/pilotis.config.js';
import { STAFF_NAME } from '../config/staff.config.js';
import { esc } from '../lib/escape-html.js';
import { cleanFilePart, downloadText } from '../lib/files.js';
import { downloadXlsx } from '../lib/xlsx-writer.js';
import { printCamp } from '../lib/camp-export.js';
import { buildModel, freshProject, fromTemplate, normalizeProject, parseProject, parseImage, serializeProject, toggleSquare, setPoleEnds, removePole, stretched, distance, nextId, metres, previewObject, ladderAt, guyText, tentGuys, postsFor, clashOf, floorBelow, moveFloor, removeFloor, copyFloor, addFloor, nextFloor, bedAt, turnSquare, turnFloor, tentTurn, setTentTurn, toggleBed, fillBeds, addTerrace, tentAt, OBJECT_NAMES } from '../lib/pilotis.js';
import { headroom, personAt, personName, sizeText } from '../lib/pilotis-people.js';
import { limitText, refusal, sizeOf } from '../lib/pilotis-limits.js';
import { lessonExamples, lessonsFor, sketch } from '../lib/pilotis-lessons.js';
import { frameText, isBig, vehicleAt, vehicleBox, vehicleName, vehicleShape } from '../lib/pilotis-camp.js';
import { mergeModel, modelSize } from '../lib/pilotis-merge.js';
import { SIDES, gridCenter, gridRoom, growTo, hasCamp, keepCamp, nearGrid, resizeGrid, slideCamp, trimGrid, turnTerrain, usedCells } from '../lib/pilotis-grid.js';
import { addRails, drawn, isUpright, pitchOf, mergeUprights } from '../lib/pilotis-joints.js';
import { snapSeat } from '../lib/pilotis-prefabs.js';
import { NETS, mergeRoofs, netAt, onGrid, resizeNet } from '../lib/pilotis-roofs.js';
import { zoneAt, zoneName } from '../lib/pilotis-zones.js';
import { areaText, borderOf, groundOf, parseCoordinates, slopeOf, surfaceOf, terrainCenter } from '../lib/pilotis-terrain.js';
import { downloadTerrain, forgetImages, imageOf, keepImage, readPicture, restoreImage } from './pilotis-terrain.js';
import { optimizeCuts, orderOptions } from '../lib/pilotis-cuts.js';
import { groundPlan, levelPlans, elevation, squareCheck, compactLabels } from '../lib/pilotis-plans.js';
import { pilotisPrintHtml, pilotisSheets, groupByLength, cutGroups, groupBar, groupNames, cutSummary, cutProblems, guyLines, surfaceText, surfaceName, usageOf, whereOf } from '../lib/pilotis-export.js';

const TABS = [['build', 'Construire'], ['plans', 'Plans 2D'], ['poles', 'Perches'], ['cuts', 'Découpe'], ['settings', 'Réglages'], ['guide', 'Mode d’emploi']];
const PREFABS = Object.keys(CFG.prefabs), EDGE = ['rail', 'brace', 'bunk', 'dish'], FURNITURE = ['table', 'bench', 'fire', 'shelf', 'gate', 'landing', 'latrine'], FREE_HEIGHT = ['post', 'pole', 'roof', 'slope', 'wall', 'floor'];
const TOOL_GROUPS = [
  ['Zones', CFG.zones.map(z => [`zone:${z.id}`, z.id === 'free' ? 'Zone libre' : z.name])],
  ['Structure', [['square', `Carré ${CFG.defaults.module} × ${CFG.defaults.module}`], ['turn', 'Tourner une séparation'], ['post', 'Poteau'], ['pole', 'Perche']]],
  ['Tentes et lits', [...CFG.tents.map(t => [`tent:${t.id}`, t.name]), ['bed', 'Lit (tissage)'], ['bunk', CFG.prefabs.bunk.name]]],
  ['Préfabriqués', [['terrace', 'Terrasse'], ...PREFABS.filter(k => k !== 'bunk').map(k => [k, CFG.prefabs[k].name])]],
  ['Grandes tentes', CFG.bigTents.map(t => [`tent:${t.id}`, t.name])],
  ['Personnages', CFG.people.map(k => [`person:${k.id}`, `${k.name} (${sizeText(k.h)})`])],
  ['Véhicules', [...CFG.vehicles.map(v => [`vehicle:${v.id}`, v.name])]],
  ['Bâches et planchers', [['roof', 'Bâche à deux pans'], ['slope', 'Bâche plate'], ['wall', 'Bâche verticale'], ['floor', 'Plancher']]]
];
const HELP = {
  select: 'Clique sur un élément pour le modifier. Reclique pour prendre ce qui est derrière, par exemple un lit sous la tente. Maj + clic pour en choisir plusieurs. Glisse pour tourner la vue.',
  square: 'Clique dans une case pour ajouter un carré avec ses poteaux et ses perches. Clique à nouveau pour le retirer. Un clic à côté de la grille l’agrandit.',
  grid: 'Tire un bord avec les poignées bleues pour agrandir ou réduire. Ce que tu as construit ne change pas.',
  turn: 'Clique dans un carré pour tourner sa perche de séparation. Ses lits tournent avec elle.',
  dish: 'Clique près du bord d’un carré, du côté où la tablette doit dépasser. Elle s’accroche aux deux poteaux, qui servent de mur. Un deuxième sur le bord voisin fait un coin.',
  post: 'Clique à l’endroit du poteau. Dans le prolongement d’un poteau déjà là, les deux n’en font qu’un.',
  pole: 'Clique au début, puis à la fin. Le dépassement pour le brelage est ajouté à chaque bout. Clique sur une perche déjà posée pour partir de sa hauteur ou y arriver : la pente se fait toute seule. Les perches se rangent seules à côté des poteaux et les unes sur les autres.',
  tent: 'Clique au centre de la tente. Place le faîte sur une rangée de poteaux : ils s’allongent pour tenir la tente. La tente se tourne vers les perches de tendeurs ; touche R pour changer.',
  bed: 'Clique entre deux transversales pour tisser un lit. Clique à nouveau pour le retirer.',
  bunk: 'Clique près du bord d’un carré, du côté où le lit doit s’étendre. Il s’accroche aux deux poteaux.',
  terrace: 'Clique dans une case : carré, plancher et garde-corps sur les côtés libres.',
  ladder: 'Clique près d’un bord : l’échelle s’appuie sur la perche du bord, le pied vers l’extérieur.',
  rail: 'Clique près du bord d’un carré.', brace: 'Clique près du bord d’un carré : la croix se pose entre les deux poteaux, sous le plancher.',
  vehicle: 'Clique au centre du véhicule. Il donne l’échelle et la place à garder ; il ne compte pas dans les perches.',
  person: 'Clique à l’endroit où il se tient. Pour le mettre sur un plancher, choisis d’abord sa hauteur dans « Étage de travail ». Il montre la taille et ne compte pas dans les perches.',
  zone: 'Clique au centre de la zone. Tu changes ensuite son nom, sa taille et son sens. Elle réserve la place, sans perches.',
  latrine: 'Clique au centre. Le trou est sous les deux planches, l’entrée du côté ouvert.',
  shift: 'Clique à la nouvelle place.', anchor: 'Clique sur le terrain, là où doit se trouver le pilotis. Zones, feuillées, grandes tentes et véhicules restent en place.',
  model: 'Clique à l’endroit où poser une copie de ce modèle. Ses perches s’ajoutent aux tiennes.',
  nook: 'Clique dans une case : un seul tissage de 2 × 2 m, à 75 cm de haut, accroché aux poteaux.',
  pitch: 'Choisis le nombre de cases, puis clique au milieu. Sous une terrasse, le toit se glisse juste en dessous de l’étage choisi ; ailleurs, son côté haut est à cette hauteur. Deux toits côte à côte n’en font qu’un.',
  table: 'Clique dans une case : la table repose sur deux traverses, et les bancs sont deux perches sur les bords. Elle se sert des poteaux déjà là et ne plante un pied que là où il en manque.',
  bench: 'Clique près du bord d’un carré : le banc est une perche d’un poteau à l’autre. Il ne plante un pied que là où il manque un poteau.',
  landing: 'Clique au centre du palier : il se pose à mi-hauteur de l’étage choisi.',
  roof: 'Clique sur deux coins opposés.', slope: 'Clique sur deux coins opposés. Au-dessus de perches en pente, la bâche prend leur pente.', wall: 'Clique au début, puis à la fin du mur.', floor: 'Clique sur deux coins opposés.'
};
const bigOf = tool => CFG.bigTents.find(t => `tent:${t.id}` === tool);
const helpOf = tool => (bigOf(tool) ? `Clique au centre, à côté du pilotis. La tente se monte au sol avec ses propres mâts.${bigOf(tool).owned ? ` En stock : ${bigOf(tool).owned}.` : ''}` : null) || HELP[tool.split(':')[0]] || 'Clique au centre.';
const SETTINGS = [
  ['height', 'Hauteur du plancher (m)', 0.05], ['module', 'Côté d’un carré (m)', 0.1], ['burial', 'Profondeur en terre (m)', 0.05], ['above', 'Poteau au-dessus du plancher (m)', 0.05],
  ['overhang', 'Dépassement à chaque bout (m)', 0.05], ['spacing', 'Écart entre transversales (m)', 0.1], ['diameter', 'Diamètre des perches (m)', 0.01], ['tensionReach', 'Distance entre la tente et ses perches de tendeurs (m)', 0.1], ['tentPost', 'Poteau au-dessus du plancher, sous une tente (m)', 0.1]
];
const field = (label, attrs, value, step = 0.05) => `<label>${label}<input class="field" type="number" inputmode="decimal" step="${step}" value="${value}" ${attrs}></label>`;
const r2 = n => Math.round(n * 100) / 100;

const scoutUrl = () => new URL(`/${CFG.scoutPage}`, location.origin.startsWith('http') ? location.origin : 'https://exemple.invalid').href;
// offline = true dans la page autonome (src/offline/pilotis.js), qui n'a pas besoin de proposer sa propre copie.
// scouts = true sur la page publique des scouts : sans l'onglet Réglages ni les modèles réservés au staff.
export function renderPilotis({ offline = false, scouts = false } = {}) {
  const tabs = TABS.filter(([id]) => !(scouts && id === 'settings'));
  return `<section class="card pil" id="pil-root">
  <div class="pil-models"><label>Modèle ouvert<select class="field" data-p="models"></select></label><div class="pil-actions"><button class="button secondary small" type="button" data-do="undo">Annuler</button><button class="button secondary small" type="button" data-do="redo">Rétablir</button><button class="button secondary small" type="button" data-do="open">Ouvrir un projet</button><button class="button small" type="button" data-do="save">Télécharger le projet</button><button class="button secondary small" type="button" data-do="pdf">Dossier PDF</button><button class="button secondary small" type="button" data-do="xlsx">Excel</button></div></div>
  <details class="pil-project"><summary>Nom, copies et partage</summary><div class="pil-head"><label class="pil-name">Nom du projet<input class="field" data-p="name" maxlength="80" placeholder="Camp 2027"></label><label>Année<input class="field" data-p="season" maxlength="20" placeholder="2026-2027"></label>
    <div class="pil-actions"><button class="button secondary small" type="button" data-do="model-new">Nouveau modèle</button><button class="button secondary small" type="button" data-do="model-copy">Dupliquer</button><button class="button secondary small" type="button" data-do="model-delete">Supprimer</button></div>
    ${offline ? '' : `<details class="pil-offline"><summary>Lien pour les scouts</summary><div><p>Cette adresse ouvre seulement le simulateur, sans compte ni profil. Rien du site du staff n’y est visible.</p><input class="field" data-p="scoutlink" readonly aria-label="Adresse pour les scouts" value="${esc(scoutUrl())}"><button class="button small" type="button" data-do="scout-copy">Copier le lien</button><p>Leurs plans restent sur leur appareil. Pour te les envoyer : « Télécharger le projet », puis tu l’ouvres ici avec « Ouvrir un projet ».</p></div></details><details class="pil-offline"><summary>Utiliser sans wifi</summary><div><p><strong>Sur un ordinateur</strong> : télécharge l’outil, puis ouvre le fichier d’un double-clic. Rien à installer.</p><a class="button secondary small" href="${CFG.offlinePage}" download="${CFG.offlinePage}.html">Télécharger l’outil</a>
      <p><strong>Sur un téléphone ou une tablette</strong> : ouvre la page une fois avec du réseau, puis choisis « Ajouter à l’écran d’accueil » dans le menu du navigateur.</p><a class="button secondary small" href="${CFG.offlinePage}" target="_blank" rel="noopener">Ouvrir la page hors ligne</a>
      <p>Tes projets restent sur chaque appareil : passe de l’un à l’autre avec « Télécharger le projet » et « Ouvrir un projet ».</p></div></details>`}
    <input type="file" data-p="file" accept=".json,application/json" hidden></div></details>
  <div class="pil-tabs" role="tablist">${tabs.map(([id, name]) => `<button type="button" role="tab" id="pil-tab-${id}" aria-controls="pil-panel-${id}" data-tab="${id}">${name}</button>`).join('')}</div>
  <div class="pil-warnings" data-p="warnings" role="status"></div>
  ${tabs.map(([id]) => (id === 'build' ? `<div role="tabpanel" id="pil-panel-build" aria-labelledby="pil-tab-build" class="pil-build">
    <div class="pil-tools" role="toolbar" aria-label="Outils"><button type="button" data-tool="select">Choisir</button><button type="button" data-tool="grid">Agrandir ou déplacer la grille</button>${TOOL_GROUPS.map(([group, tools], i) => `<details name="pil-tools"${group === 'Structure' ? ' open' : ''}><summary>${group}</summary>${tools.map(([t, name]) => `<button type="button" data-tool="${t}">${esc(name)}</button>`).join('')}</details>`).join('')}<details name="pil-tools" data-p="others" hidden></details></div>
    <div class="pil-stage"><div class="pil-canvas" data-p="canvas" tabindex="0" aria-label="Vue 3D du pilotis"><p class="pil-loading">Chargement de la 3D…</p></div>
      <div class="pil-views">${[['iso', '3D'], ['top', 'Dessus'], ['front', 'Face'], ['side', 'Côté'], ['back', 'Arrière'], ['land', 'Terrain']].map(([v, name]) => `<button type="button" data-look="${v}"${v === 'land' ? ' hidden' : ''}>${name}</button>`).join('')}</div><div class="pil-views pil-render" role="group" aria-label="Rendu"><button type="button" data-render="plain" aria-pressed="true">Schéma</button><button type="button" data-render="real" aria-pressed="false">Réaliste</button><button type="button" data-do="undo" class="pil-only-full">Annuler</button><button type="button" data-do="panels" class="pil-only-full" aria-pressed="true">Panneaux</button><button type="button" data-do="full" aria-pressed="false">Plein écran</button></div></div>
    <aside class="pil-side"><p class="pil-help" data-p="help" aria-live="polite"></p><div data-p="options"></div><div data-p="selection"></div><details class="pil-land" data-p="landbox" open><summary>Terrain : photo aérienne et relief</summary><div data-p="land"></div><input type="file" data-p="picture" accept="image/jpeg,image/png,image/webp" hidden></details></aside></div>` : `<div role="tabpanel" id="pil-panel-${id}" aria-labelledby="pil-tab-${id}" data-panel="${id}" hidden></div>`)).join('')}
  <div class="notice" data-p="notice" role="status" aria-live="polite"></div></section>`;
}

export function mountPilotis(root, { scouts = false } = {}) {
  const q = name => root.querySelector(`[data-p="${name}"]`), section = root.querySelector('#pil-root');
  const limits = scouts ? CFG.scoutLimits : null, lessons = lessonsFor(CFG.scoutLimits || { core: [2, 2], floors: 1, extras: 2 }, scouts);
  let lesson = null, pictures = null; // étape ouverte du tutoriel, et ses dessins
  const templates = CFG.templates.filter(t => !(scouts && t.staffOnly));
  let project = load(), model, cuts = null, undo = [], redo = [], tab = 'build', tool = 'select', first = null, selected = new Set(), viewer = null, closed = false;
  let work = project.settings.height, snap = CFG.snaps[1], showLabels = true, showSurfaces = true, showNodes = false, realistic = false, onlyFloor = false, noticeTimer;
  // Autres modèles gardés dans ce navigateur : { active, list: [{ id, project }] }, project = null pour celui qui est ouvert.
  let shelf = loadShelf(), loading = false, landText = '', landSize = CFG.terrain.size, landNote = '', closeMap = null, moving = null;
  const turns = {}; // sens choisi, gardé pour chaque type d'élément

  function load() { try { const saved = localStorage.getItem(CFG.storageKey); if (saved) return normalizeProject(JSON.parse(saved)); } catch { /* sauvegarde absente ou illisible */ } return freshProject(); }
  function loadShelf() {
    try { const raw = JSON.parse(localStorage.getItem(CFG.modelsKey)), list = (Array.isArray(raw?.list) ? raw.list : []).slice(0, 60).filter(x => Number.isInteger(x?.id)).map(x => ({ id: x.id, project: x.id === raw.active ? null : normalizeProject(x.project) })); if (list.some(x => x.id === raw.active)) return { active: raw.active, list }; } catch { /* première visite */ }
    return { active: 1, list: [{ id: 1, project: null }] };
  }
  const usedImages = () => new Set([project, ...shelf.list.map(x => x.project)].map(p => p?.terrain?.image).filter(Boolean));
  function storeShelf() { try { localStorage.setItem(CFG.modelsKey, JSON.stringify(shelf)); } catch { say('Ce navigateur n’a plus de place : télécharge tes modèles, puis supprimes-en.'); } forgetImages(usedImages()); }
  const isEmpty = p => !p.squares.length && !p.poles.length && !p.objects.length && !p.surfaces.length && !p.vehicles.length && !p.people.length && !p.zones.length && !p.terrain;
  // Range le modèle ouvert et en ouvre un autre (id existant, ou nouveau projet).
  function openModel(next) {
    shelf.list.find(x => x.id === shelf.active).project = JSON.parse(JSON.stringify(project));
    let slot = typeof next === 'number' ? shelf.list.find(x => x.id === next) : null;
    if (!slot) { slot = { id: 1 + Math.max(...shelf.list.map(x => x.id)), project: next }; shelf.list.push(slot); }
    show(slot);
  }
  function show(slot) {
    project = slot.project; slot.project = null; shelf.active = slot.id; undo = []; redo = []; selected.clear(); first = null; tool = 'select'; tab = 'build'; lesson = null; work = project.settings.height; landNote = '';
    refresh(); store(); storeShelf(); viewer?.look('iso');
  }
  const modelName = (p, i) => p.name || `Modèle ${i + 1}`;
  function models() {
    q('models').innerHTML = shelf.list.map((x, i) => `<option value="${x.id}"${x.id === shelf.active ? ' selected' : ''}>${esc(modelName(x.project || project, i))}</option>`).join('');
    root.querySelector('[data-do="model-delete"]').disabled = shelf.list.length < 2;
    const others = shelf.list.map((x, i) => [x, i]).filter(([x]) => x.project && modelSize(x.project)); q('others').hidden = !others.length;
    q('others').innerHTML = `<summary>Poser un autre modèle</summary>${others.map(([x, i]) => `<button type="button" data-tool="model:${x.id}">${esc(modelName(x.project, i))}</button>`).join('')}`;
  }
  const store = () => { try { localStorage.setItem(CFG.storageKey, JSON.stringify(project)); } catch { say('Ce navigateur ne peut pas garder le projet : télécharge-le avant de quitter.'); } };
  function say(message) { const el = q('notice'); el.textContent = message; clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { el.textContent = ''; }, 6000); }
  const getCuts = () => (cuts ||= optimizeCuts(model.poles, project.stock, { kerf: project.kerf }));

  // Toute modification passe par ici : historique, recalcul, sauvegarde, affichage.
  // Rend false si rien n'a changé. Sur la page des scouts, un changement qui dépasse les limites est refusé (`free` : ouverture d'un fichier).
  function change(fn, free = false) {
    const before = JSON.stringify(project);
    if (fn(project) === false) return false;
    mergeUprights(project); mergeRoofs(project);
    if (JSON.stringify(project) === before) { refresh(); return false; }
    const why = limits && !free ? refusal(JSON.parse(before), project, limits) : null;
    if (why) { project = JSON.parse(before); refresh(); say(why); return false; }
    undo.push(before); if (undo.length > CFG.undoMax) undo.shift(); redo = [];
    refresh(); store(); return true;
  }
  function travel(from, to) { if (!from.length) return; to.push(JSON.stringify(project)); project = JSON.parse(from.pop()); restoreImage(project.terrain?.image); first = null; if (work && !project.floors.includes(work)) work = project.settings.height; refresh(); store(); }
  const replace = next => { change(p => { Object.keys(p).forEach(k => delete p[k]); Object.assign(p, next); }, true); work = project.settings.height; selected.clear(); first = null; refresh(); viewer?.look('iso'); };

  function refresh() {
    model = buildModel(project); cuts = null;
    const keys = new Set([...model.poles.map(p => p.key), ...model.surfaces.map(f => f.key), ...model.vehicles.map(v => v.key), ...model.people.map(p => p.key), ...model.zones.map(z => z.key)]);
    selected = new Set([...selected].filter(k => keys.has(k)));
    for (const k of ['name', 'season']) if (document.activeElement !== q(k)) q(k).value = project[k];
    root.querySelectorAll('[data-do="undo"]').forEach(b => { b.disabled = !undo.length; }); root.querySelector('[data-do="redo"]').disabled = !redo.length;
    q('warnings').innerHTML = model.warnings.map(w => `<p>${esc(w)}</p>`).join('');
    models(); scene(); panel(); land();
  }
  const kind = () => tool.split(':')[0], family = () => (['square', 'terrace'].includes(tool) ? 'square' : kind()), turn = () => turns[family()] || 0;
  const TURNS = { square: [['0', 'Avant-arrière'], ['1', 'Gauche-droite']], ridge: [['0', 'Gauche-droite'], ['1', 'Avant-arrière']], fly: [['0', 'Gauche-droite, avancée à droite'], ['1', 'Avant-arrière, avancée devant'], ['2', 'Gauche-droite, avancée à gauche'], ['3', 'Avant-arrière, avancée derrière']], vehicle: [['0', 'Vers la droite'], ['1', 'Vers l’avant'], ['2', 'Vers la gauche'], ['3', 'Vers l’arrière']], pitch: [['0', 'Vers l’avant'], ['1', 'Vers la droite'], ['2', 'Vers l’arrière'], ['3', 'Vers la gauche']], object: [['0', 'Face à l’avant'], ['1', 'Face à droite'], ['2', 'Face à l’arrière'], ['3', 'Face à gauche']] };
  const choice = (label, attrs, options, value) => `<label class="pil-turn">${label}<select class="field" ${attrs}>${options.map(([v, name]) => `<option value="${v}"${Number(v) === value ? ' selected' : ''}>${name}</option>`).join('')}</select></label>`;
  const tentModel = () => [...CFG.tents, ...CFG.bigTents].find(t => `tent:${t.id}` === tool);
  const onGround = () => ['vehicle', 'zone', 'shift', 'anchor', 'grid'].includes(kind()) || Boolean(bigOf(tool));
  // Un palier se pose sur le niveau du dessous ; le reste à la hauteur choisie.
  const planeOf = () => (tool === 'shift' && moving?.startsWith('h:') ? model.people.find(p => p.key === moving)?.z || 0 : tool === 'landing' || tool === 'nook' ? floorBelow(project, work) : onGround() ? 0 : work);
  function scene() {
    if (!viewer) return;
    viewer.setRealistic(realistic);
    viewer.setPlacing(tool !== 'select');
    viewer.setGround({ cols: project.cols, rows: project.rows, module: project.settings.module, height: planeOf(), margin: Math.max(CFG.campMargin, project.terrain ? Math.hypot(project.terrain.w, project.terrain.h) / 2 + Math.hypot(project.terrain.x, project.terrain.y) : 0, ...model.zones.map(z => Math.max(-z.x0, -z.y0, z.x1 - project.cols * project.settings.module, z.y1 - project.rows * project.settings.module) + 10)), land: landView() });
    root.querySelector('[data-look="land"]').hidden = !project.terrain;
    // Choisir une perche d'un préfabriqué colore tout l'objet.
    const ids = new Set(model.poles.filter(p => p.object && selected.has(p.key)).map(p => p.objectId)), hot = new Set([...selected, ...model.poles.filter(p => ids.has(p.objectId)).map(p => p.key)]);
    viewer.setModel(onlyFloor ? slice(model) : model, { diameter: project.settings.diameter, selected, hot, showLabels: showLabels && tool !== 'grid', showSurfaces, showNodes: showNodes && tool !== 'grid' }); viewer.setGhost(null); viewer.setGrips(tool === 'grid' && tab === 'build' ? gripList() : null);
  }
  // Ce qui appartient à l'étage choisi : poteaux, et tout ce qui se trouve entre ce plancher et le suivant.
  function slice(m) {
    const next = project.floors.find(z => z > work + 0.01) ?? Infinity, inside = z => z >= work - 0.35 && z < next - 0.35;
    return { ...m, poles: m.poles.filter(p => (p.direction === 'vertical' && !p.object) || inside(Math.min(p.a[2], p.b[2]))), surfaces: m.surfaces.filter(f => inside(f.z)), nodes: m.nodes.filter(n => inside(n.point[2])), people: m.people.filter(p => inside(p.z)), vehicles: work ? [] : m.vehicles };
  }

  function landView(at = project) {
    const t = at.terrain; if (!t) return null;
    const [x, y] = terrainCenter(at); return { href: imageOf(t.image), x, y, w: t.w, h: t.h, angle: t.angle, ground: groundOf(at), border: borderOf(at) };
  }

  // ── Terrain ──
  function land() {
    const t = project.terrain, slope = slopeOf(project);
    if (t && document.activeElement?.closest?.('[data-p="land"]') && document.activeElement.type === 'range') { q('landbox').querySelector('[data-p="angle"]').textContent = `${Math.round(t.angle)}°`; return; }
    const load = `<button class="button small" type="button" data-do="land-map"${loading ? ' disabled' : ''}>${loading ? 'Chargement du terrain…' : 'Choisir le terrain sur la carte'}</button><p class="pil-help">Clique les coins de ta prairie : la photo et le relief arrivent ici. Belgique et France.</p><details><summary>J’ai des coordonnées ou une image</summary><div class="pil-land-more"><label>Coordonnées ou lien Google Maps<input class="field" data-land="text" maxlength="600" placeholder="50.4072, 5.3978" value="${esc(landText)}"></label><div class="pil-fields"><label>Côté du terrain<select class="field" data-land="size">${CFG.terrain.sizes.map(s => `<option value="${s}"${s === landSize ? ' selected' : ''}>${s} m</option>`).join('')}</select></label><button class="button small" type="button" data-do="land-load"${loading ? ' disabled' : ''}>${loading ? 'Chargement…' : 'Charger'}</button></div>
      <button class="button secondary small" type="button" data-do="land-picture">Importer une image du terrain</button></div></details><p class="pil-help">Le réseau ne sert qu’à ce moment-là : seul l’endroit cherché part vers les services cartographiques publics.</p>`;
    const facts = slope ? `<p><strong>Pente de ${slope.percent} %</strong>, ${metres(slope.under)} de différence sous le pilotis, ${metres(slope.range, 1)} sur tout le terrain.${t.coarse ? ' Relief approximatif ici : vérifie sur place.' : ''}</p><label class="pil-check"><input type="checkbox" data-land="relief"${t.relief ? ' checked' : ''}> Suivre le relief : les poteaux du bas s’allongent</label>` : '';
    q('land').innerHTML = !t ? (landNote ? `<p class="pil-problem">${esc(landNote)}</p>` : '') + load : `${landNote ? `<p class="pil-problem">${esc(landNote)}</p>` : ''}${t.border ? `<p><strong>${areaText(surfaceOf(t.border))}</strong> (${metres(t.w, 0)} × ${metres(t.h, 0)} chargés)</p>` : ''}${facts}<div class="pil-actions"><button class="button secondary small" type="button" data-do="land-hand">Déplacer le pilotis à la main</button><button class="button secondary small" type="button" data-do="land-anchor">Le placer d’un clic</button></div><label>Tourner le terrain : <span data-p="angle">${Math.round(t.angle)}°</span><input type="range" min="-180" max="180" step="1" value="${t.angle}" data-land="angle"></label>
      ${t.lat === undefined ? `<div class="pil-fields">${field('Largeur réelle (m)', 'data-land="w" min="5" max="1000"', t.w, 1)}</div>` : ''}<p class="pil-help">${esc(t.credit)}</p>
      <div class="pil-actions"><button class="button secondary small" type="button" data-do="land-map">Changer de terrain</button><button class="button secondary small" type="button" data-do="land-remove">Retirer</button></div>`;
  }
  async function pickLand() {
    try { const { openMap } = await import('./pilotis-map.js'); if (closed || closeMap) return; closeMap = openMap({ start: project.terrain?.lat === undefined ? null : project.terrain, onPick: fetchLand, onClose: () => { closeMap = null; } }); } catch { landNote = 'La carte ne s’ouvre pas. Recharge la page, ou utilise des coordonnées.'; land(); }
  }
  function loadLand() {
    const at = parseCoordinates(landText);
    if (!at) { landNote = /goo\.gl/.test(landText) ? 'Ce lien court ne contient pas les coordonnées. Dans Google Maps, fais un appui long sur la prairie et copie les chiffres affichés.' : 'Coordonnées illisibles. Exemple : 50.4072, 5.3978'; land(); return; }
    fetchLand({ at, w: landSize, h: landSize });
  }
  async function fetchLand(area) {
    const id = shelf.active; loading = true; landNote = ''; land();
    const got = await downloadTerrain(area).catch(() => ({ terrain: null, problems: [] })); loading = false; if (closed) return;
    if (id !== shelf.active) { land(); return; }
    if (!got.terrain) { landNote = navigator.onLine ? `Le terrain n’a pas pu être chargé (${got.problems.join(' ; ') || 'zone non couverte'}). Réessaie, ou importe une image.` : 'Pas de réseau : importe une image du terrain, ou réessaie avec du wifi.'; land(); return; }
    landNote = !got.photo ? `Pas de photo aérienne (${got.problems.join(' ; ') || 'zone non couverte'}) : seul le relief est chargé.` : got.terrain.heights ? '' : `Photo chargée, mais sans relief (${got.problems.join(' ; ')}).`;
    change(p => { p.terrain = { ...got.terrain, image: got.image }; }); viewer?.look('land');
  }
  async function loadPicture(input) {
    const file = input.files[0]; input.value = ''; if (!file) return;
    try { const { url, ratio } = await readPicture(file); if (closed) return; const w = landSize; landNote = 'Indique la largeur réelle de l’image pour la mettre à l’échelle.'; change(p => { p.terrain = { image: keepImage(url), w, h: r2(w * ratio), x: 0, y: 0, angle: 0, heights: null, coarse: false, relief: false, credit: '' }; }); viewer?.look('land'); } catch (error) { landNote = error.message || 'Image illisible.'; land(); }
  }
  function editLand(key, value) { change(p => { const t = p.terrain; if (!t) return; if (key === 'w') { t.h = r2(t.h * value / t.w); t.w = value; } else if (key === 'angle') turnTerrain(p, value); else t[key] = value; }); }

  // ── Panneaux ──
  function panel() {
    root.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
    root.querySelector('#pil-panel-build').hidden = tab !== 'build';
    root.querySelectorAll('[data-panel]').forEach(el => { el.hidden = el.dataset.panel !== tab; if (!el.hidden) el.innerHTML = PANELS[tab](); });
    if (tab !== 'build') return;
    root.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === tool));
    q('help').textContent = first ? (tool === 'pole' ? 'Clique maintenant à la fin de la perche. Échap pour abandonner.' : 'Clique maintenant sur l’autre coin. Échap pour abandonner.') : helpOf(tool) + (tool === 'grid' && hasCamp(project) ? ' Tire la croix du milieu pour déplacer le pilotis sur le terrain ; pour aller loin, passe d’abord en vue « Terrain ».' : '');
    q('options').innerHTML = optionsHtml(); q('selection').innerHTML = selectionHtml();
  }
  function optionsHtml() {
    if (tool === 'grid') return gridHtml();
    const start = model.poles.length || model.surfaces.length || model.vehicles.length || model.people.length || model.zones.length || lesson !== null ? '' : `<div class="pil-start"><strong>Commencer</strong><p>Première fois ? Le tutoriel te guide pas à pas.</p><button class="button small" type="button" data-lesson="0">Suivre le tutoriel</button><p>Sinon, pars d’un modèle, ou choisis « Carré » et clique dans la grille.</p>${templates.map(t => `<button class="button secondary small" type="button" data-template="${t.id}">${esc(t.name)}</button>`).join('')}</div>`;
    const chip = (z, name) => `<button type="button" data-floor="${z}" aria-pressed="${Math.abs(z - work) < 0.005}">${name}</button>`, isFloor = project.floors.includes(work), up = limits && project.floors.length >= limits.floors ? null : nextFloor(project);
    const levels = `<div class="pil-floors"><strong>Étage de travail</strong><div class="pil-chips">${chip(0, 'Sol')}${project.floors.map((z, i) => chip(z, `${project.floors.length > 1 ? `${i + 1} · ` : ''}${metres(z)}`)).join('')}</div>
      <div class="pil-actions">${up ? `<button class="button secondary small" type="button" data-do="floor-add">Ajouter un étage</button>${isFloor && project.squares.some(q => q.z === work) ? '<button class="button secondary small" type="button" data-do="floor-copy">Copier au-dessus</button>' : ''}` : ''}${isFloor && project.squares.some(q => q.z === work) ? '<button class="button secondary small" type="button" data-do="fill-beds">Remplir de lits</button><button class="button secondary small" type="button" data-do="turn-floor">Tourner les séparations</button>' : ''}${isFloor && project.floors.length > 1 ? '<button class="button secondary small" type="button" data-do="floor-remove">Supprimer l’étage</button>' : ''}</div>
      ${isFloor ? field('Hauteur de cet étage (m)', `data-floor-height min="0.3" max="${CFG.topFloor}"`, work) : ''}<label class="pil-check"><input type="checkbox" data-opt="only"${onlyFloor ? ' checked' : ''}> Voir seulement ce niveau</label></div>`;
    const snaps = !['model', 'shift', 'anchor'].includes(kind()) && !['select', 'square', 'turn', 'bed', 'terrace', 'ladder', ...NETS, ...EDGE].includes(tool), free = FREE_HEIGHT.includes(tool), options = family() === 'square' ? TURNS.square : kind() === 'tent' ? (tentModel().fly ? TURNS.fly : TURNS.ridge) : ['vehicle', 'person'].includes(kind()) ? TURNS.vehicle : tool === 'pitch' ? TURNS.pitch : FURNITURE.includes(tool) ? TURNS.object : null;
    const place = `${levels}${options ? choice(`${tool === 'pitch' ? 'L’eau coule' : family() === 'square' ? 'Sens de la séparation' : kind() === 'tent' ? 'Sens du faîte' : 'Sens'} (touche R)`, 'data-opt="turn"', options, turn() % options.length) : ''}${NETS.includes(tool) ? `<div class="pil-fields">${field('Cases en largeur', 'data-net="cols" min="1" max="12"', nets[tool].cols, 1)}${field(tool === 'pitch' ? 'Cases dans la pente' : 'Cases en profondeur', 'data-net="rows" min="1" max="12"', nets[tool].rows, 1)}${tool === 'pitch' ? field('Pente (%)', 'data-net="slope" min="0" max="60"', nets.pitch.slope, 1) + field('Autre hauteur (m)', `data-opt="work" min="0" max="${CFG.topFloor}"`, r2(work)) : ''}</div>` : ''}${snaps || free ? `<div class="pil-fields">${tool === 'pole' ? field('La fin monte de (m)', 'data-opt="rise" min="-6" max="6"', rise, 0.1) : ''}${free ? field('Autre hauteur (m)', `data-opt="work" min="0" max="${CFG.topFloor}"`, r2(work)) : ''}${snaps ? `<label>Accrochage<select class="field" data-opt="snap">${CFG.snaps.map(v => `<option value="${v}"${v === snap ? ' selected' : ''}>tous les ${metres(v, v < 1 ? 1 : 0)}</option>`).join('')}</select></label>` : ''}</div>` : ''}`;
    return `${lessonHtml()}${start}${limitHtml()}${place}<div class="pil-checks"><label><input type="checkbox" data-opt="labels"${showLabels ? ' checked' : ''}> Noms des perches</label><label><input type="checkbox" data-opt="nodes"${showNodes ? ' checked' : ''}> Numéros des nœuds</label><label><input type="checkbox" data-opt="surfaces"${showSurfaces ? ' checked' : ''}> Tentes, bâches, lits, planchers</label><label><input type="checkbox" data-set="tension"${project.settings.tension ? ' checked' : ''}> Structure de tendeurs</label><label><input type="checkbox" data-set="infill"${project.settings.infill ? ' checked' : ''}> Transversales intermédiaires</label></div>
      <p class="pil-count">${model.poles.length ? Object.entries(model.totals).map(([k, n]) => `<span><i style="background:${CFG.colors[k]}"></i>${n} ${k}</span>`).join('') + `<span>${metres(model.wood, 1)} de bois</span><span>${model.nodes.length} nœuds</span>${model.beds ? `<span>${model.beds} lit${model.beds > 1 ? 's' : ''}</span>` : ''}` : ''}</p>${model.poles.length && model.coherent ? '<p class="pil-ok">✓ Rien ne flotte : tout est porté jusqu’au sol.</p>' : ''}`;
  }
  function limitHtml() {
    if (!limits) return ''; const { floors, extras } = sizeOf(project, limits), over = floors > limits.floors || extras > limits.extras, m = project.settings.module;
    return `<p class="${over ? 'pil-problem' : 'pil-limit'}">${over ? 'Ce plan dépasse la limite : ' : 'Limite : '}${limitText(limits, m)}. Avancées utilisées : ${extras} sur ${limits.extras}.</p>`;
  }
  // ── Tutoriel ── une carte dans « Construire », et toutes les étapes dans « Mode d'emploi ».
  const lessonBody = l => `${l.text.map(t => `<p>${esc(t)}</p>`).join('')}${l.rule ? `<p class="pil-rule">${esc(l.rule)}</p>` : ''}`, isDone = l => Boolean(l.done?.(project, model));
  function lessonHtml() {
    if (lesson === null) return ''; const l = lessons[lesson], last = lesson === lessons.length - 1;
    return `<div class="pil-start pil-lesson"><small>Tutoriel, étape ${lesson + 1} sur ${lessons.length}</small><strong>${esc(l.title)}</strong>${lessonBody(l)}${l.done ? `<p class="${isDone(l) ? 'pil-ok' : 'pil-help'}">${isDone(l) ? '✓ C’est fait.' : 'À toi : fais-le dans la vue.'}</p>` : ''}${l.template && isEmpty(project) ? `<button class="button secondary small" type="button" data-template="${l.template}">${esc(CFG.templates.find(t => t.id === l.template).name)}</button>` : ''}${l.tab ? `<button class="button secondary small" type="button" data-tab2="${l.tab}">Ouvrir « ${TABS.find(t => t[0] === l.tab)[1]} »</button>` : ''}<div class="pil-actions">${lesson ? `<button class="button secondary small" type="button" data-lesson="${lesson - 1}">Précédent</button>` : ''}${last ? '' : `<button class="button small" type="button" data-lesson="${lesson + 1}">Suivant</button>`}<button class="button ${last ? '' : 'secondary '}small" type="button" data-lesson="">${last ? 'Terminer' : 'Quitter'}</button></div></div>`;
  }
  function openLesson(n) {
    lesson = n; tab = 'build'; const l = lessons[n];
    if (!l) { panel(); return; }
    pickTool(l.tool || 'select'); const button = root.querySelector(`.pil-tools [data-tool="${l.tool}"]`), group = button?.closest('details'); if (group) group.open = true;
    q('options').querySelector('.pil-lesson')?.scrollIntoView({ block: 'nearest' });
  }
  function gridHtml() {
    const m = project.settings.module, step = (side, n, off) => `<button type="button" data-grid-step="${side},${n}" aria-label="${SIDES[side]} : ${n > 0 ? 'ajouter' : 'enlever'} une case"${off ? ' disabled' : ''}>${n > 0 ? '+' : '−'}</button>`;
    return `<div class="pil-floors pil-grid"><strong>Grille de ${project.cols} × ${project.rows} cases (${metres(project.cols * m, 0)} × ${metres(project.rows * m, 0)})</strong>
      <div class="pil-sides">${Object.keys(SIDES).map(side => { const room = gridRoom(project, side); return `<span>${SIDES[side]}</span>${step(side, -1, !room.less)}${step(side, 1, !room.more)}`; }).join('')}</div>
      <div class="pil-actions">${usedCells(project) ? '<button class="button secondary small" type="button" data-do="grid-trim">Ajuster au pilotis</button>' : ''}${project.terrain ? '<button class="button secondary small" type="button" data-do="land-anchor">Placer d’un clic sur le terrain</button>' : ''}<button class="button small" type="button" data-tool="select">Terminé</button></div></div>`;
  }
  const move = '<div class="pil-move" role="group" aria-label="Déplacer"><button type="button" data-move="-1,0,0">← Gauche</button><button type="button" data-move="1,0,0">Droite →</button><button type="button" data-move="0,-1,0">Arrière</button><button type="button" data-move="0,1,0">Avant</button><button type="button" data-move="0,0,1">Monter</button><button type="button" data-move="0,0,-1">Descendre</button></div>';
  const shiftButton = '<button class="button secondary small" type="button" data-do="shift">Déplacer d’un clic</button>';
  function selectionHtml() {
    const poles = model.poles.filter(p => selected.has(p.key)), surfaces = model.surfaces.filter(f => !f.object && selected.has(f.key)), cars = model.vehicles.filter(v => selected.has(v.key)), people = model.people.filter(p => selected.has(p.key)), zones = model.zones.filter(z => selected.has(z.key)), n = poles.length + surfaces.length + cars.length + people.length + zones.length;
    if (!n) return '';
    const remove = `<button class="button secondary small pil-remove" type="button" data-do="remove">Supprimer</button>`, step = `<label>Pas (m)<input class="field" type="number" min="0.01" step="0.05" value="${moveStep}" data-opt="step"></label>`;
    if (n > 1) return `<div class="pil-sel"><strong>${n} éléments : ${compactLabels([...poles, ...surfaces, ...cars, ...people, ...zones].map(p => p.label))}</strong>${step}${move}${poles.length ? slopeField(poles) + stretch : ''}${remove}</div>`;
    if (zones.length) { const z = zones[0]; return `<div class="pil-sel"><label>Nom de la zone<input class="field" data-zone="name" maxlength="40" value="${esc(z.name)}"></label><div class="pil-fields">${field('Largeur', 'data-zone="w" min="0.5" max="300"', z.w, 0.5)}${field('Longueur', 'data-zone="l" min="0.5" max="300"', z.l, 0.5)}${field('Hauteur (0 = à plat)', 'data-zone="h" min="0" max="12"', z.h, 0.5)}${field('Tournée de (°)', 'data-zone="angle" min="-180" max="180"', z.angle, 5)}</div>${colors(z, CFG.zoneColors)}${shiftButton}${step}${move}${remove}</div>`; }
    if (people.length) {
      const p = people[0], room = headroom(model, p, project.settings.diameter);
      return `<div class="pil-sel"><strong>${esc(personName(p))} · ${sizeText(p.h)}</strong><p class="${room !== null && room < 0 ? 'pil-problem' : ''}">${room === null ? 'Rien au-dessus de sa tête.' : room < 0 ? `Il se cogne : il manque ${metres(-room)}.` : `Il reste ${metres(room)} au-dessus de sa tête.`}</p><div class="pil-fields">${field('Taille (m)', 'data-person="h" min="0.8" max="2.3"', p.h)}${field('Debout à (m)', `data-person="z" min="0" max="${CFG.topFloor}"`, r2(p.z))}</div>${choice('Regarde', 'data-person="dir"', TURNS.vehicle, p.dir)}${colors(p, CFG.vehicleColors)}${shiftButton}${step}${move}${remove}</div>`;
    }
    if (cars.length) { const v = cars[0]; return `<div class="pil-sel"><strong>${v.label} · ${esc(vehicleName(v))}</strong><div class="pil-fields">${field('Longueur', 'data-vehicle="l" min="0.5" max="15"', v.l, 0.1)}${field('Largeur', 'data-vehicle="w" min="0.5" max="4"', v.w, 0.1)}${field('Hauteur', 'data-vehicle="h" min="0.3" max="4.5"', v.h, 0.1)}</div>${choice('Sens', 'data-vehicle="dir"', TURNS.vehicle, v.dir)}${colors(v, CFG.vehicleColors)}${shiftButton}${step}${move}${remove}</div>`; }
    if (surfaces.length) {
      const f = surfaces[0];
      if (f.type === 'tent') return `<div class="pil-sel"><strong>${f.label} · ${esc(f.name || 'Tente')}</strong><div class="pil-fields">${field('Largeur', 'data-tent="width" min="0.5" max="20"', r2(f.width), 0.1)}${field('Longueur (faîte)', 'data-tent="length" min="0.5" max="20"', r2(f.length), 0.1)}${field('Hauteur du faîte', 'data-tent="ridge" min="0.3" max="6"', r2(f.z2 - f.z))}${field('Hauteur des côtés', 'data-tent="wall" min="0" max="4"', f.wall)}${isBig(f) ? '' : field('Avancée du double toit', 'data-tent="fly" min="0" max="6"', Math.abs(f.fly), 0.5)}${field('Posée à', 'data-tent="z" min="0" max="8"', f.z)}</div>${isBig(f) ? `<p>${frameText(f)}</p>` : ''}${f.arch ? `<label class="pil-check"><input type="checkbox" data-tent="shut"${f.shut ? ' checked' : ''}> Pignons fermés</label>` : ''}<p><strong>Tendeurs</strong> : ${guyText(f.guys)}</p>${!isBig(f) && f.z > 0.01 && f.guys.some(g => g.kind === 'ground' && !g.awning) && project.poles.length ? '<button class="button secondary small" type="button" data-do="rails">Ajouter les perches de tendeurs</button>' : ''}${choice('Sens du faîte', 'data-tent="turn"', f.fly ? TURNS.fly : TURNS.ridge, f.fly ? tentTurn(f) : tentTurn(f) % 2)}${colors(f)}${step}${move}${remove}</div>`;
      const tall = ['roof', 'slope', 'wall'].includes(f.type);
      return `<div class="pil-sel"><strong>${f.label} · ${surfaceName(f)}</strong><p>${surfaceText(f)}, ${f.area.toFixed(1).replace('.', ',')} m²</p><div class="pil-fields">${field('Gauche', 'data-surface="x0"', f.x0)}${field('Droite', 'data-surface="x1"', f.x1)}${field('Arrière', 'data-surface="y0"', f.y0)}${field('Avant', 'data-surface="y1"', f.y1)}${field(tall ? 'Hauteur basse' : 'Hauteur', 'data-surface="z"', f.z)}${tall ? field(f.type === 'roof' ? 'Hauteur du faîte' : 'Hauteur haute', 'data-surface="z2"', f.z2) : ''}</div>
        ${f.type === 'roof' || f.type === 'slope' ? `<label>${f.type === 'roof' ? 'Sens du faîte' : 'Pente'}<select class="field" data-surface="axis"><option value="x"${f.axis === 'x' ? ' selected' : ''}>${f.type === 'roof' ? 'Gauche-droite' : 'Vers l’avant'}</option><option value="y"${f.axis === 'y' ? ' selected' : ''}>${f.type === 'roof' ? 'Arrière-avant' : 'Vers la droite'}</option></select></label>` : ''}
        ${colors(f)}${step}${move}${remove}</div>`;
    }
    const p = poles[0], object = p.object && project.objects.find(o => o.id === p.objectId);
    const single = `${field('Longueur (m)', 'data-length min="0.05"', p.length)}${slopeField([p])}${stretch}
      <details><summary>Position exacte</summary><div class="pil-fields three">${['x', 'y', 'hauteur'].map((name, i) => field(`Début ${name}`, `data-end="a${i}"`, r2(drawn(p).a[i]))).join('')}${['x', 'y', 'hauteur'].map((name, i) => field(`Fin ${name}`, `data-end="b${i}"`, r2(drawn(p).b[i]))).join('')}</div></details>`;
    if (!object) return `<div class="pil-sel"><strong>${p.label} · ${usageOf(p)}</strong>${single}${step}${move}${remove}</div>`;
    if (NETS.includes(object.type)) return netHtml(object);
    const deep = !['rail', 'brace', 'gate', 'bench', 'ladder'].includes(object.type);
    return `<div class="pil-sel"><strong>${OBJECT_NAMES[object.type]}</strong><div class="pil-fields">${field('Largeur', 'data-object="w" min="0.3" max="10"', object.w, 0.1)}${deep ? field('Profondeur', 'data-object="l" min="0.3" max="10"', object.l, 0.1) : ''}${field('Hauteur', 'data-object="h" min="0.2" max="8"', object.h)}${field('Posé à', `data-object="z" min="0" max="${CFG.topFloor}"`, object.z)}</div>${['rail', 'brace'].includes(object.type) ? '' : `<button class="button secondary small" type="button" data-do="turn">${EDGE.includes(object.type) ? 'Changer de côté' : 'Tourner'}</button>`}${step}${move}<button class="button secondary small pil-remove" type="button" data-do="remove-object">Supprimer</button>
      <details><summary>Seulement la perche ${p.label}</summary><div class="pil-sel">${single}${remove}</div></details></div>`;
  }
  const colors = (f, list = CFG.tarpColors) => `<div class="pil-colors" role="group" aria-label="Couleur">${list.map(c => `<button type="button" style="background:${c}" data-color="${c}" aria-label="Couleur ${c}" aria-pressed="${c === f.color}"></button>`).join('')}</div>`;
  let moveStep = 0.1, rise = 0;
  const size = (type, k) => Math.max(1, Math.round(CFG.prefabs[type][k] / CFG.defaults.module)), nets = Object.fromEntries(NETS.map(t => [t, { cols: size(t, 'w'), rows: size(t, 'l'), slope: CFG.prefabs[t].slope || 0 }]));
  function netHtml(o) {
    const m = project.settings.module, count = v => Math.round(v / m), roof = o.type === 'pitch';
    return `<div class="pil-sel"><strong>${OBJECT_NAMES[o.type]}</strong><div class="pil-fields">${field('Cases en largeur', 'data-net-size="w" min="1" max="12"', count(o.w), 1)}${field(roof ? 'Cases dans la pente' : 'Cases en profondeur', 'data-net-size="l" min="1" max="12"', count(o.l), 1)}${field(roof ? 'Hauteur du côté haut' : 'Hauteur', 'data-object="h" min="0.3" max="8"', o.h)}${roof ? field('Le côté bas descend de', 'data-object="fall" min="0" max="6"', o.fall) : ''}</div>
      ${roof ? `<p>Pente de ${Math.round(100 * o.fall / o.l)} %. Côté bas à ${metres(o.z + o.h - o.fall)} du sol.</p>${choice('L’eau coule', 'data-net-dir', TURNS.pitch, o.dir)}` : ''}<label>Pas (m)<input class="field" type="number" min="0.01" step="0.05" value="${moveStep}" data-opt="step"></label>${move}<button class="button secondary small pil-remove" type="button" data-do="remove-object">Supprimer</button></div>`;
  }
  const stretch = '<div class="pil-move" role="group" aria-label="Allonger"><button type="button" data-stretch="0,1">Fin +</button><button type="button" data-stretch="0,-1">Fin −</button><button type="button" data-stretch="1,0">Début +</button><button type="button" data-stretch="-1,0">Début −</button></div>';

  // Pente comptée vers la droite ou vers l'avant, quel que soit le sens dans lequel la perche a été dessinée.
  const climb = p => { const { a, b } = drawn(p), k = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 0 : 1; return b[k] >= a[k] ? b[2] - a[2] : a[2] - b[2]; };
  function slopeField(poles) {
    const list = poles.filter(p => !p.object && !isUpright(p)); if (!list.length) return '';
    const ways = new Set(list.map(p => (Math.abs(p.b[0] - p.a[0]) > Math.abs(p.b[1] - p.a[1]) ? 'La droite' : 'L’avant'))), values = new Set(list.map(p => r2(climb(p))));
    return `<label>${ways.size > 1 ? 'La droite ou l’avant' : [...ways][0]} plus haut${ways.has('La droite') && ways.size === 1 ? 'e' : ''} de (m)<input class="field" type="number" inputmode="decimal" step="0.1" value="${values.size === 1 ? [...values][0] : ''}" data-rise></label>`;
  }
  // Le côté bas (gauche ou arrière) garde sa hauteur.
  const tilted = (p, up) => { const e = drawn(p), k = Math.abs(e.b[0] - e.a[0]) > Math.abs(e.b[1] - e.a[1]) ? 0 : 1; if (e.b[k] >= e.a[k]) e.b[2] = e.a[2] + up; else e.a[2] = e.b[2] + up; return { ...e, raw: true }; };

  const empty = '<p class="pil-empty">Rien à afficher : construis d’abord un pilotis dans l’onglet « Construire ».</p>';
  const PANELS = {
    plans: () => {
      if (!model.poles.length && !model.surfaces.length && !model.vehicles.length && !model.zones.length && !project.terrain) return empty;
      const checks = squareCheck(model, project).map(c => `${metres(c.w)} × ${metres(c.l)} : diagonale ${metres(c.d)}`).join(' ; ');
      const fig = (title, svg, note = '', wide = false) => `<figure${wide ? ' class="wide"' : ''}><figcaption>${esc(title)}${note ? `<small>${esc(note)}</small>` : ''}</figcaption>${svg}</figure>`;
      return `<div class="pil-plans">${model.poles.length ? fig('Implantation des poteaux', groundPlan(model, project), checks) : ''}${levelPlans(model, project, CFG, imageOf(project.terrain?.image)).map(l => fig(l.title, l.svg, l.note, l.wide)).join('')}${model.poles.length ? fig('Vue de face', elevation(model, project, 'front')) + fig('Vue de côté', elevation(model, project, 'side'), 'L’avant est à gauche') : ''}</div>`;
    },
    poles: () => (!model.poles.length ? empty : `<h3>${model.poles.length} perches, ${metres(model.wood, 1)} de bois</h3><div class="table-wrap"><table class="pil-table"><thead><tr><th>Type</th><th>Nombre</th><th>Longueur</th><th>Noms</th></tr></thead><tbody>${groupByLength(model.poles).map(g => `<tr><td><i style="background:${CFG.colors[g.prefix]}"></i>${esc(CFG.prefixLabels[g.prefix] || g.prefix)}</td><td>${g.labels.length}</td><td>${metres(g.length)}</td><td>${compactLabels(g.labels)}</td></tr>`).join('')}</tbody></table></div>
      ${model.surfaces.length ? `<h3>Tentes, bâches, planchers et lits</h3><div class="table-wrap"><table class="pil-table"><thead><tr><th>Nom</th><th>Type</th><th>Dimensions</th><th>Surface</th></tr></thead><tbody>${model.surfaces.map(f => `<tr><td>${f.label}</td><td>${esc(surfaceName(f))}</td><td>${surfaceText(f)}</td><td>${f.area.toFixed(1).replace('.', ',')} m²</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${guyLines(model).map(t => `<p><strong>Tendeurs</strong> ${esc(t)}</p>`).join('')}
      ${model.nodes.length ? `<h3>${model.nodes.length} nœuds, ${model.lashings} brelages</h3><div class="table-wrap"><table class="pil-table"><thead><tr><th>Nœud</th><th>Perches à brêler</th><th>Où</th><th>Hauteur</th><th>Brelages</th></tr></thead><tbody>${model.nodes.map(n => `<tr><td>${n.label}</td><td>${n.poles.join(', ')}</td><td>${whereOf(n)}</td><td>${metres(n.point[2])}</td><td>${n.lashings}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <details class="pil-all"><summary>Liste complète, perche par perche</summary><div class="table-wrap"><table class="pil-table"><thead><tr><th>Nom</th><th>Longueur</th><th>Usage</th></tr></thead><tbody>${model.poles.map(p => `<tr><td>${p.label}</td><td>${metres(p.length)}</td><td>${usageOf(p)}</td></tr>`).join('')}</tbody></table></div></details>`),
    cuts: () => {
      const stock = `<div class="pil-stock"><h3>Perches reçues</h3>${project.stock.map((s, i) => `<div class="pil-stock-row">${field('Longueur (m)', `data-stock="${i}" data-k="length" min="0.5" max="20"`, s.length, 0.1)}<label>Nombre<input class="field" type="number" min="0" step="1" inputmode="numeric" placeholder="à calculer" value="${s.qty ?? ''}" data-stock="${i}" data-k="qty"></label><button class="button secondary small" type="button" data-stock-remove="${i}"${project.stock.length < 2 ? ' disabled' : ''}>Retirer</button></div>`).join('')}
        <button class="button secondary small" type="button" data-do="stock-add">Ajouter une longueur</button>${field('Trait de scie (mm)', 'data-kerf min="0" max="50"', Math.round(project.kerf * 1000), 10)}<p class="pil-help">Laisse « Nombre » vide pour savoir combien en commander. Une horizontale fait 4,20 m pour deux carrés, brelages compris${limits ? '' : ' ; ça se règle dans « Réglages »'}.</p></div>`;
      if (!model.poles.length) return `<div class="pil-cuts">${stock}<div>${empty}</div></div>`;
      const c = getCuts(), longest = Math.max(0.1, ...c.bars.map(b => b.stock));
      const options = orderOptions(model.poles, CFG.orderLengths, { kerf: project.kerf });
      return `<div class="pil-cuts">${stock}<div><h3>Plan de découpe</h3>${cutProblems(c).map(p => `<p class="pil-problem">${esc(p)}</p>`).join('')}<p class="pil-summary">${cutSummary(c).map(esc).join(' · ')}${c.optimal && c.bars.length ? ' · impossible d’utiliser moins de bois avec ces longueurs' : ''}</p>
        <div class="pil-groups">${cutGroups(c).map(g => `<div class="pil-bar"><b>${g.count} ×<small>${metres(g.stock)}</small></b><div>${groupBar(g, longest)}<small>${groupNames(g)}</small></div></div>`).join('')}</div>
        <h3>Que commander ?</h3><p class="pil-help">Pour ce plan, si toutes les perches avaient la même longueur.</p><div class="table-wrap"><table class="pil-table"><thead><tr><th>Longueur</th><th>Nombre</th><th>Bois commandé</th><th>Chutes</th><th></th></tr></thead><tbody>${options.map(o => `<tr><td>${metres(o.length, 0)}</td><td>${o.tooLong.length ? '—' : o.count}</td><td>${o.tooLong.length ? '—' : metres(o.total, 0)}</td><td>${o.tooLong.length ? '—' : metres(o.offcuts, 1)}</td><td>${o.tooLong.length ? `trop court pour ${o.tooLong.length} perche${o.tooLong.length > 1 ? 's' : ''}` : ''}</td></tr>`).join('')}</tbody></table></div></div></div>`;
    },
    guide: () => {
      pictures ||= lessonExamples(lessons).map(p => (p ? sketch(p) : ''));
      return `<div class="pil-guide"><div class="pil-guide-head"><p>${lessons.length} étapes, du premier carré au plan à imprimer. Les dessins montrent le même pilotis qui grandit.${limits ? ` Tu as droit à ${limitText(limits, project.settings.module)}.` : ''}</p><button class="button small" type="button" data-lesson="0">Suivre le tutoriel pas à pas</button></div><ol>${lessons.map((l, i) => `<li${isDone(l) ? ' class="done"' : ''}><div><h3>${i + 1}. ${esc(l.title)}${isDone(l) ? ' <span>✓ fait</span>' : ''}</h3>${lessonBody(l)}${l.tab ? `<button class="button secondary small" type="button" data-tab2="${l.tab}">Ouvrir « ${TABS.find(t => t[0] === l.tab)[1]} »</button>` : `<button class="button secondary small" type="button" data-lesson="${i}">Essayer</button>`}</div>${pictures[i]}</li>`).join('')}</ol></div>`;
    },
    settings: () => `<div class="pil-settings"><h3>Structure</h3><div class="pil-fields">${SETTINGS.map(([k, name, step]) => field(name, `data-set="${k}"`, project.settings[k], step)).join('')}</div><label class="pil-wide">Perches horizontales<select class="field" data-set="span"><option value="pair"${project.settings.span === 'pair' ? ' selected' : ''}>Une perche pour deux carrés, ou trois en fin de file (${metres(2 * project.settings.module + 2 * project.settings.overhang)})</option><option value="square"${project.settings.span === 'square' ? ' selected' : ''}>Une perche par carré (${metres(project.settings.module + 2 * project.settings.overhang)})</option><option value="long"${project.settings.span === 'long' ? ' selected' : ''}>Les plus longues possible</option></select></label><label class="pil-wide">Poteaux qui montent sous une tente<select class="field" data-set="tentPosts"><option value="ridge"${project.settings.tentPosts === 'ridge' ? ' selected' : ''}>Ceux sous le faîte</option><option value="all"${project.settings.tentPosts === 'all' ? ' selected' : ''}>Tous ceux sous la tente</option></select></label><label class="pil-check"><input type="checkbox" data-set="splice"${project.settings.splice ? ' checked' : ''}> Accepter des poteaux en deux morceaux si mes perches sont trop courtes</label><h3>Grille</h3><p class="pil-help">Réduire la grille n’efface rien : elle s’arrête à ce qui est construit.</p><div class="pil-fields">${field('Cases en largeur', 'data-grid="cols" min="1" max="${CFG.maxGrid}"', project.cols, 1)}${field('Cases en profondeur', 'data-grid="rows" min="1" max="${CFG.maxGrid}"', project.rows, 1)}</div>
      <h3>Remarques pour le dossier</h3><textarea class="field" rows="4" maxlength="2000" data-notes>${esc(project.notes)}</textarea><h3>Repartir d’un modèle</h3><p class="pil-help">Remplace le pilotis en cours, et garde le terrain, les zones et les véhicules. « Annuler » permet de revenir en arrière.</p><div class="pil-actions">${templates.map(t => `<button class="button secondary small" type="button" data-template="${t.id}">${esc(t.name)}</button>`).join('')}<button class="button secondary small" type="button" data-template="">Tout effacer</button></div></div>`
  };

  // ── Pose ──
  const snapped = ([x, y, z]) => [r2(Math.round(x / snap) * snap), r2(Math.round(y / snap) * snap), z];
  // Une perche posée entre deux points dépasse à chaque bout, pour pouvoir être brêlée.
  const withOverhang = (a, b) => { const o = project.settings.overhang, s = stretched({ a, b }, o, o); return [s.a.map(r2), s.b.map(r2)]; };
  const placed = (object, point) => ({ add: 'object', object, ...previewObject(project, object), point });
  // Sens d'une tente qu'on n'a pas tournée soi-même : celui où ses tendeurs trouvent des perches, puis où son faîte trouve des poteaux.
  function tentSense(f) {
    if (isBig(f) || f.z < 0.01) return 0;
    const score = t => { const c = { ...f }; setTentTurn(c, t); const [x, y] = [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2]; return 10 * tentGuys(c, model.poles, project).filter(g => g.kind === 'rail').length + model.poles.filter(p => p.direction === 'vertical' && !p.object && Math.abs(c.axis === 'x' ? p.a[1] - y : p.a[0] - x) < 0.06 && p.a[0] > c.x0 - 0.06 && p.a[0] < c.x1 + 0.06 && p.a[1] > c.y0 - 0.06 && p.a[1] < c.y1 + 0.06 && Math.max(p.a[2], p.b[2]) > c.z - 0.3).length; };
    return score(1) > score(0) ? 1 : 0;
  }
  // Objet accroché entre deux poteaux : le bord de carré le plus proche du clic.
  function edgeObject([x, y], z) {
    const m = project.settings.module, d = CFG.prefabs[tool], line = v => Math.round(v / m) * m, mid = v => (Math.floor(v / m) + 0.5) * m;
    const alongX = Math.abs(y - line(y)) < Math.abs(x - line(x)), cx = alongX ? mid(x) : line(x), cy = alongX ? line(y) : mid(y), base = tool === 'brace' ? floorBelow(project, z) : z;
    // Le lit superposé et le vaisselier s'étendent du côté du clic ; les autres n'ont pas de sens.
    const back = ['bunk', 'dish'].includes(tool) && (alongX ? y < cy : x < cx);
    return { type: tool, x: r2(cx), y: r2(cy), dir: (alongX ? 0 : 1) + (back ? 2 : 0), z: base, h: tool === 'brace' ? r2(z - base) : d.h, w: m, l: d.l };
  }
  const cellAt = (i, j, z) => { const m = project.settings.module; return { type: 'floor', x0: i * m, y0: j * m, x1: (i + 1) * m, y1: (j + 1) * m, z, z2: z }; };
  // Aperçu des perches de séparation d'un carré, dans le sens choisi.
  function separations(i, j, z, across) { const { module: m, spacing, infill } = project.settings, n = infill ? Math.max(1, Math.round(m / spacing)) : 1; return Array.from({ length: n - 1 }, (_, k) => { const c = (k + 1) / n * m; return across ? [[i * m, j * m + c, z], [(i + 1) * m, j * m + c, z]] : [[i * m + c, j * m, z], [i * m + c, (j + 1) * m, z]]; }); }
  // Bout d'une perche qu'on dessine : posé sur la perche visée, à sa hauteur, sinon dans la grille.
  function anchorAt(point, on, height) {
    const pole = on && model.poles.find(p => p.key === on.key); if (!pole) { const p = point && snapped(point); return p && [p[0], p[1], r2(height)]; }
    const { a, b } = drawn(pole); if (isUpright(pole)) return [r2(a[0]), r2(a[1]), r2(height)];
    const k = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 0 : 1, v = Math.min(Math.max(a[k], b[k]), Math.max(Math.min(a[k], b[k]), Math.round(on.at[k] / snap) * snap)), t = (v - a[k]) / ((b[k] - a[k]) || 1), spot = a.map((n, i) => r2(n + (b[i] - n) * t));
    return Math.abs(spot[2] - height) <= CFG.maxPick ? spot : [spot[0], spot[1], r2(height)];
  }
  function shapeAt(point, on = null) {
    if (tool === 'pole') {
      const start = anchorAt(point, on, first ? first[2] : planeOf()); if (!start) return null; if (!first) return { point: start };
      const end = rise ? [start[0], start[1], r2(first[2] + rise)] : start; return distance(first, end) < 0.05 ? { point: end } : { add: 'pole', poles: [withOverhang(first, end)], point: end };
    }
    if (!point) return null;
    const s = project.settings, m = s.module, z = planeOf();
    if (tool === 'grid') return null;
    const i = Math.floor(point[0] / m), j = Math.floor(point[1] / m), inside = nearGrid(project, i, j);
    if (tool === 'square' || tool === 'terrace') return inside ? { cell: [i, j, z, turn() % 2 ? 'x' : 'y'], surfaces: [cellAt(i, j, z)], poles: separations(i, j, z, turn() % 2 === 1) } : null;
    if (kind() === 'model') { const s = shelf.list.find(x => x.id === Number(tool.split(':')[1]))?.project, size = s && modelSize(s); if (!size) return null; const corner = (n, span) => (n < 0 ? n - Math.floor((span - 1) / 2) : Math.max(0, n - Math.floor((span - 1) / 2))), a = corner(i, size.cols), b = corner(j, size.rows); return { model: [s, a, b], surfaces: s.squares.map(c => cellAt(c.i - size.i + a, c.j - size.j + b, c.z)) }; }
    if (tool === 'turn') { const q = project.squares.find(c => c.i === i && c.j === j && c.z === z); return q ? { turned: [i, j, z], surfaces: [cellAt(i, j, z)], poles: separations(i, j, z, q.dir !== 'x') } : null; }
    if (tool === 'bed') { const bed = bedAt(project, point[0], point[1], z); return { bed, surfaces: [bed] }; }
    if (EDGE.includes(tool)) return placed(edgeObject(point, z), point);
    const p = snapped(point);
    if (tool === 'post') return { add: 'pole', poles: [[[p[0], p[1], -s.burial], [p[0], p[1], z + s.above]]], point: p };
    if (kind() === 'tent') { const f = tentAt(tentModel(), p[0], p[1], z); setTentTurn(f, turns.tent ?? tentSense(f)); return { add: 'surface', surfaces: [f], point: p }; }
    if (kind() === 'zone') { const z = zoneAt(tool.split(':')[1], p[0], p[1]); return { add: 'zone', zone: z, surfaces: [{ type: 'floor', x0: z.x - z.w / 2, x1: z.x + z.w / 2, y0: z.y - z.l / 2, y1: z.y + z.l / 2, z: 0.05, z2: 0.05 }], point: p }; }
    if (tool === 'shift' || tool === 'anchor') return { to: point, point };
    if (kind() === 'vehicle') { const v = vehicleAt(tool.split(':')[1], p[0], p[1], turn()); return { add: 'vehicle', vehicle: v, vehicles: [vehicleBox(v)], point: p }; }
    if (kind() === 'person') { const h = personAt(project, model, tool.split(':')[1], point[0], point[1], work, turn()); return { add: 'person', person: h, people: [h] }; }
    if (tool === 'ladder') return placed(ladderAt(model, project, point[0], point[1], z), p);
    if (NETS.includes(tool)) { const o = netAt(project, tool, point, work, floorBelow(project, work), { ...nets[tool], dir: tool === 'pitch' ? turn() % 4 : 0 }, CFG, model.poles); return placed(o, [o.x, o.y, z]); }
    if (PREFABS.includes(tool)) {
      const d = CFG.prefabs[tool], base = z, h = tool === 'landing' ? r2((work - z) / 2) : d.h;
      const o = snapSeat({ type: tool, x: p[0], y: p[1], dir: turn(), z: base, h, w: d.w, l: d.l }, postsFor(project), m); return placed(o, [o.x, o.y, z]);
    }
    if (!first) return { point: p };
    const [x0, x1] = [first[0], p[0]], [y0, y1] = [first[1], p[1]], wall = tool === 'wall';
    if (wall ? x0 === x1 && y0 === y1 : x0 === x1 || y0 === y1) return { point: p };
    const w = Math.abs(x1 - x0), l = Math.abs(y1 - y0), low = tool === 'roof' ? z + s.above : wall ? floorBelow(project, z) : z;
    const f = { type: tool, x0: wall ? x0 : Math.min(x0, x1), x1: wall ? x1 : Math.max(x0, x1), y0: wall ? y0 : Math.min(y0, y1), y1: wall ? y1 : Math.max(y0, y1), z: r2(low), z2: r2(tool === 'roof' ? low + CFG.roofRise : wall ? z || project.settings.height : low), axis: w >= l ? 'x' : 'y', color: CFG.colors[tool] };
    if (tool === 'slope') Object.assign(f, pitchOf(model.poles, f, s.diameter));
    return { add: 'surface', surfaces: [f], point: p };
  }
  function onClick({ point, on, keys, shift }) {
    // Recliquer au même endroit choisit l'élément suivant, derrière le premier (un lit sous une tente).
    const current = selected.size === 1 ? keys.indexOf([...selected][0]) : -1, key = keys[shift ? 0 : current + 1] ?? null;
    if (tool === 'select') { if (!shift) { selected.clear(); if (key) selected.add(key); } else if (key) { if (!selected.delete(key)) selected.add(key); } scene(); panel(); return; }
    if (tool === 'grid') return;
    const shape = shapeAt(point, on); if (!shape) { if (['square', 'terrace'].includes(tool)) say('C’est trop loin de la grille. Déplace-la d’abord avec « Agrandir ou déplacer la grille ».'); return; }
    if (shape.cell) {
      const [i, j, ...rest] = shape.cell; let by = null;
      const ok = change(p => { by = growTo(p, i, j); return by ? (tool === 'terrace' ? addTerrace : toggleSquare)(p, i + by[0], j + by[1], ...rest) : false; });
      if (by && ok) follow(by); else if (!by) say(`La grille est au maximum : ${CFG.maxGrid} cases de côté.`); return;
    }
    if (shape.turned) { change(p => turnSquare(p, ...shape.turned)); return; }
    if (shape.to) { moveTo(shape.to); return; }
    if (shape.model) { let problem = null, by = null; const [source, a, b] = shape.model, size = modelSize(source);
      const ok = change(p => { const next = JSON.parse(JSON.stringify(p)); by = growTo(next, a, b, a + size.cols - 1, b + size.rows - 1); problem = by ? mergeModel(next, source, a + by[0], b + by[1]) : `La grille est au maximum : ${CFG.maxGrid} cases de côté.`; if (problem) return false; Object.assign(p, next); return true; });
      if (problem) say(problem); else if (ok) { follow(by); tool = 'select'; panel(); scene(); } return; }
    if (shape.bed) { change(p => toggleBed(p, shape.bed)); return; }
    if (!shape.add) { if (!first) first = shape.point; panel(); return; }
    if (shape.add === 'object') { const why = clashOf(project, shape.object); if (why) { say(why); return; } }
    let key2;
    change(p => {
      const id = nextId(p);
      if (shape.add === 'pole') { p.poles.push({ id, a: shape.poles[0][0], b: shape.poles[0][1] }); key2 = `m:${id}`; }
      else if (shape.add === 'object') { p.objects.push({ id, ...shape.object }); key2 = `o:${id}:0`; }
      else if (shape.add === 'vehicle') { p.vehicles.push({ id, ...shape.vehicle }); key2 = `c:${id}`; }
      else if (shape.add === 'person') { p.people.push({ id, ...shape.person }); key2 = `h:${id}`; }
      else if (shape.add === 'zone') { p.zones.push({ id, ...shape.zone, name: zoneName(p, shape.zone.name) }); key2 = `z:${id}`; }
      else { p.surfaces.push({ id, ...shape.surfaces[0] }); key2 = `s:${id}`; }
      first = null; selected = new Set([key2]);
    });
  }
  function moveTo([x, y]) {
    if (tool === 'anchor') {
      const [cx, cy] = gridCenter(project), dx = r2(cx - x), dy = r2(cy - y);
      change(p => slideCamp(p, dx, dy)); viewer?.pan(dx, dy);
    } else change(p => { for (const o of [...p.zones.filter(z => `z:${z.id}` === moving), ...p.vehicles.filter(v => `c:${v.id}` === moving), ...p.people.filter(h => `h:${h.id}` === moving)]) { o.x = r2(x); o.y = r2(y); } });
    tool = 'select'; if (moving) selected = new Set([moving]); moving = null; panel(); scene();
  }
  // ── Grille ──
  // Des cases ajoutées à gauche ou à l'arrière décalent tout : la caméra suit, pour que rien ne bouge à l'écran.
  const follow = ([i, j]) => viewer?.pan(i * project.settings.module, j * project.settings.module);
  function gripList() {
    const m = project.settings.module, w = project.cols * m, l = project.rows * m;
    return [{ id: 'left', x: 0, y: l / 2, axis: [-1, 0] }, { id: 'right', x: w, y: l / 2, axis: [1, 0] }, { id: 'back', x: w / 2, y: 0, axis: [0, -1] }, { id: 'front', x: w / 2, y: l, axis: [0, 1] }, ...(hasCamp(project) ? [{ id: 'move', x: w / 2, y: l / 2 }] : [])];
  }
  function resize(side, n) { let k = 0; change(p => { k = resizeGrid(p, side, n); return k !== 0; }); if (k && side === 'left') follow([k, 0]); if (k && side === 'back') follow([0, k]); return k; }
  function onGrip(id, [dx, dy], done) {
    const m = project.settings.module, w = project.cols * m, l = project.rows * m;
    if (id === 'move') {
      const x = Math.round(dx * 10) / 10, y = Math.round(dy * 10) / 10;
      if (done) { viewer.setGhost(null); if (x || y) { change(p => slideCamp(p, -x, -y)); viewer.pan(-x, -y); } return; }
      viewer.setGhost({ outline: { x0: x, y0: y, x1: w + x, y1: l + y, step: m }, surfaces: project.squares.map(s => cellAt(s.i, s.j, 0.15)).map(f => ({ ...f, x0: f.x0 + x, x1: f.x1 + x, y0: f.y0 + y, y1: f.y1 + y })) }); return;
    }
    const wish = Math.round({ left: -dx, right: dx, back: -dy, front: dy }[id] / m), room = gridRoom(project, id), n = Math.max(-room.less, Math.min(room.more, wish)), pick = side => (id === side ? n * m : 0);
    if (done) { viewer.setGhost(null); if (n) resize(id, n); if (wish < n) say(usedCells(project) ? 'La grille s’arrête à ce qui est construit.' : 'Il faut garder au moins une case.'); return; }
    const cols = project.cols + (id === 'left' || id === 'right' ? n : 0), rows = project.rows + (id === 'back' || id === 'front' ? n : 0);
    viewer.setGhost({ outline: { x0: -pick('left'), y0: -pick('back'), x1: w + pick('right'), y1: l + pick('front'), step: m, text: `${cols} × ${rows} cases` } });
  }
  const onHover = (point, on) => { if (!viewer || tool === 'grid') return; const shape = shapeAt(point, on); viewer.setGhost(shape); };

  // ── Modifications de la sélection ──
  function editSelected(fn) { change(p => { for (const pole of model.poles.filter(x => selected.has(x.key))) { const e = fn(pole); if (e) setPoleEnds(p, pole.key, e.a, e.b, e.raw ? null : pole.nudge); } }); }
  function moveSelected(d) {
    const v = d.map(n => n * moveStep), plus = (n, k) => r2(n + k);
    change(p => {
      const moved = new Set();
      for (const pole of model.poles.filter(x => selected.has(x.key))) {
        if (pole.object) { if (!moved.has(pole.objectId)) { moved.add(pole.objectId); const o = p.objects.find(x => x.id === pole.objectId); o.x = plus(o.x, v[0]); o.y = plus(o.y, v[1]); o.z = Math.min(CFG.topFloor, Math.max(0, plus(o.z, v[2]))); } }
        else setPoleEnds(p, pole.key, pole.a.map((n, i) => n + v[i]), pole.b.map((n, i) => n + v[i]), pole.nudge);
      }
      for (const f of p.surfaces) if (selected.has(`s:${f.id}`)) { f.x0 = plus(f.x0, v[0]); f.x1 = plus(f.x1, v[0]); f.y0 = plus(f.y0, v[1]); f.y1 = plus(f.y1, v[1]); f.z = Math.max(0, plus(f.z, v[2])); f.z2 = Math.max(0, plus(f.z2, v[2])); }
      for (const h of p.people) if (selected.has(`h:${h.id}`)) { h.x = plus(h.x, v[0]); h.y = plus(h.y, v[1]); h.z = Math.max(0, plus(h.z, v[2])); }
      for (const c of p.vehicles) if (selected.has(`c:${c.id}`)) { c.x = plus(c.x, v[0]); c.y = plus(c.y, v[1]); }
      for (const z of p.zones) if (selected.has(`z:${z.id}`)) { z.x = plus(z.x, v[0]); z.y = plus(z.y, v[1]); }
    });
  }
  function removeSelected() { if (!selected.size) return; change(p => { for (const key of selected) { if (key.startsWith('s:')) p.surfaces = p.surfaces.filter(f => `s:${f.id}` !== key); else if (key.startsWith('h:')) p.people = p.people.filter(h => `h:${h.id}` !== key); else if (key.startsWith('c:')) p.vehicles = p.vehicles.filter(v => `c:${v.id}` !== key); else if (key.startsWith('z:')) p.zones = p.zones.filter(z => `z:${z.id}` !== key); else removePole(p, key); } dropEmptyObjects(p); }); }
  function dropEmptyObjects(p) { const keep = new Set(buildModel(p).poles.map(x => x.objectId)); p.objects = p.objects.filter(o => keep.has(o.id)); for (const k of Object.keys(p.overrides)) if (k.startsWith('o:') && !p.objects.some(o => k.startsWith(`o:${o.id}:`))) delete p.overrides[k]; }
  function setFloorHeight(from, to) { const target = r2(to); change(p => moveFloor(p, from, target)); if (work === from && project.floors.includes(target)) work = target; panel(); scene(); }
  function setSetting(key, value) {
    if (key === 'height') { setFloorHeight(project.settings.height, value); return; }
    change(p => { p.settings = normalizeProject({ ...p, settings: { ...p.settings, [key]: value } }).settings; });
  }
  // Largeur et longueur d'une tente changent autour de son centre.
  function editTent(key, value) {
    change(p => {
      const f = p.surfaces.find(x => selected.has(`s:${x.id}`)); if (!f) return;
      if (key === 'width' || key === 'length') { const k = (key === 'length') === (f.axis === 'x') ? 'x' : 'y', c = (f[`${k}0`] + f[`${k}1`]) / 2, half = Math.max(0.5, value) / 2; f[`${k}0`] = r2(c - half); f[`${k}1`] = r2(c + half); }
      else if (key === 'ridge') f.z2 = r2(f.z + Math.max(0.3, value));
      else if (key === 'z') { const z = Math.min(CFG.topFloor, Math.max(0, value)); f.z2 = r2(f.z2 + z - f.z); f.z = r2(z); }
      else if (key === 'turn') setTentTurn(f, value);
      else if (key === 'fly') f.fly = Math.min(6, Math.abs(value)) * (f.fly < 0 ? -1 : 1);
      else f.wall = Math.max(0, value);
    });
  }
  function useFloor(z) { work = z; first = null; panel(); scene(); }

  // ── Exports ──
  const fileName = ext => `${cleanFilePart(['pilotis', project.name, project.season].filter(Boolean).join(' '))}.${ext}`;
  function exportPdf() {
    if (!model.poles.length) { say('Construis d’abord un pilotis.'); return; }
    const shots = {};
    if (viewer) {
      viewer.setLand(null);
      const options = { diameter: project.settings.diameter, selected: new Set() };
      viewer.setModel(model, { ...options, showLabels: false, showSurfaces: true }); for (const v of ['iso', 'front', 'side', 'back']) shots[v] = viewer.snapshot(v);
      viewer.setModel(model, { ...options, showLabels: false, showSurfaces: false }); shots.frame = viewer.snapshot('iso');
      viewer.setRealistic(true); viewer.setLand(landView()); viewer.setModel(model, { ...options, showLabels: false, showSurfaces: true }); shots.real = viewer.snapshot('iso', 2000, 1180); viewer.setRealistic(false);
      viewer.setModel(model, { ...options, showLabels: true, showSurfaces: false }); shots.labels = viewer.snapshot('iso', 2200, 1400);
      viewer.setModel(model, { ...options, showLabels: false, showSurfaces: false, showNodes: true }); shots.nodes = viewer.snapshot('iso', 2200, 1400);
      scene();
    }
    printCamp(pilotisPrintHtml({ project, model, cuts: getCuts(), shots, staffName: STAFF_NAME, terrainImage: imageOf(project.terrain?.image) }));
  }
  // ── Plein écran ──
  // La page passe en plein écran si l'appareil le permet (pas sur iPhone) ; l'outil occupe de toute façon toute la fenêtre.
  let full = false, panels = true;
  function paintFull() {
    section.classList.toggle('pil-full', full); section.classList.toggle('pil-bare', full && !panels); document.body.classList.toggle('pil-locked', full);
    const b = section.querySelector('[data-do="full"]'); b.textContent = full ? 'Quitter le plein écran' : 'Plein écran'; b.setAttribute('aria-pressed', String(full)); section.querySelector('[data-do="panels"]').setAttribute('aria-pressed', String(panels));
  }
  function setFull(on) {
    if (on === full) return; full = on; if (on) panels = window.innerWidth > 760; paintFull();
    if (on) document.documentElement.requestFullscreen?.()?.catch(() => { /* refusé : l'outil remplit quand même la fenêtre */ }); else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  const onFull = () => { if (!document.fullscreenElement && full) setFull(false); };
  document.addEventListener('fullscreenchange', onFull);
  const ACTIONS = {
    'scout-copy': async () => { try { await navigator.clipboard.writeText(scoutUrl()); say('Lien copié : envoie-le aux scouts.'); } catch { q('scoutlink').select(); say('Sélectionné : copie le lien à la main.'); } },
    full: () => setFull(!full), panels: () => { panels = !panels; paintFull(); },
    undo: () => travel(undo, redo), redo: () => travel(redo, undo), open: () => q('file').click(), pdf: exportPdf, remove: removeSelected,
    save: () => { downloadText(serializeProject(project, CFG, new Date(), imageOf(project.terrain?.image)), fileName('json'), 'application/json'); say('Projet téléchargé. Garde ce fichier dans le Drive : « Ouvrir un projet » le recharge n’importe quelle année.'); },
    xlsx: () => { if (model.poles.length) downloadXlsx(pilotisSheets({ project, model, cuts: getCuts(), staffName: STAFF_NAME }), fileName('xlsx'), { creator: STAFF_NAME }); else say('Construis d’abord un pilotis.'); },
    'model-new': () => openModel(freshProject()), 'model-copy': () => openModel({ ...JSON.parse(JSON.stringify(project)), name: `${project.name || 'Modèle'} (copie)`.slice(0, 80) }), 'model-delete': deleteModel,
    'land-map': pickLand, 'land-hand': () => { pickTool('grid'); viewer?.look('land'); }, 'land-anchor': () => { pickTool('anchor'); viewer?.look('land'); }, shift: () => { const key = [...selected][0]; if (!key) return; moving = key; tool = 'shift'; first = null; panel(); scene(); },
    'land-load': loadLand, 'land-picture': () => q('picture').click(), 'land-remove': () => { landNote = ''; change(p => { p.terrain = null; }); viewer?.look('iso'); },
    'grid-trim': () => { let by = [0, 0]; change(p => { by = trimGrid(p); }); follow(by); viewer?.look('grid'); },
    'stock-add': () => change(p => { const length = CFG.orderLengths.find(l => !p.stock.some(s => s.length === l)) || 5; p.stock.push({ length, qty: null }); }),
    'floor-add': () => { const z = nextFloor(project); if (z) { change(p => addFloor(p, z)); useFloor(z); } },
    'floor-copy': () => { const from = work, z = project.floors.find(f => f > from + 0.01) ?? nextFloor(project); if (z) { change(p => copyFloor(p, from, z)); useFloor(z); } },
    'floor-remove': () => { const z = work; change(p => removeFloor(p, z)); useFloor(project.settings.height); },
    'fill-beds': () => change(p => fillBeds(p, work)),
    rails: () => { let n = 0; change(p => { n = addRails(p, p.surfaces.find(f => selected.has(`s:${f.id}`)), nextId); return n > 0; }); if (!n) say('Il faut au moins deux transversales accrochées aux poteaux, en travers du faîte. Vérifie le sens de la tente.'); },
    'turn-tool': () => { turns[family()] = (turn() + 1) % 4; panel(); viewer?.setGhost(null); },
    'turn-floor': () => change(p => turnFloor(p, work)),
    turn: () => objectAction(o => { o.dir = (o.dir + (EDGE.includes(o.type) ? 2 : 1)) % 4; }), 'remove-object': () => objectAction((o, p) => { p.objects = p.objects.filter(x => x !== o); dropEmptyObjects(p); })
  };
  function deleteModel() {
    if (shelf.list.length < 2 || !confirm(`Supprimer « ${modelName(project, shelf.list.findIndex(x => x.id === shelf.active))} » de ce navigateur ? Télécharge-le d’abord si tu veux le garder.`)) return;
    shelf.list = shelf.list.filter(x => x.id !== shelf.active); show(shelf.list[0]);
  }
  function objectAction(fn) { const pole = model.poles.find(p => selected.has(p.key)); if (pole?.object) change(p => fn(p.objects.find(o => o.id === pole.objectId), p)); }

  function pickTool(next) {
    tool = next; first = null; if (tool !== 'select') selected.clear();
    // Les meubles, les grandes tentes et les véhicules se posent au sol ; la structure, les tentes et les lits sur un plancher.
    if (['table', 'bench', 'fire', 'dish', 'shelf', 'gate', 'latrine'].includes(tool) || kind() === 'person' || onGround()) work = 0; else if (tool !== 'select' && !work) work = project.settings.height;
    panel(); scene(); if (tool === 'grid') viewer?.look('grid');
  }
  section.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.do) ACTIONS[d.do]();
    else if (d.tab) { tab = d.tab; first = null; panel(); scene(); }
    else if (d.gridStep) { const [side, n] = d.gridStep.split(','); resize(side, Number(n)); root.querySelector(`[data-grid-step="${d.gridStep}"]`)?.focus(); }
    else if (d.lesson !== undefined) openLesson(d.lesson === '' ? null : Number(d.lesson));
    else if (d.tab2) { tab = d.tab2; first = null; panel(); scene(); }
    else if (d.tool) pickTool(d.tool);
    else if (d.floor !== undefined) useFloor(Number(d.floor));
    else if (d.look) viewer?.look(d.look);
    else if (d.render) { realistic = d.render === 'real'; root.querySelectorAll('[data-render]').forEach(x => x.setAttribute('aria-pressed', x === b)); scene(); }
    else if (d.template !== undefined) { replace({ ...(d.template ? keepCamp(project, fromTemplate(d.template)) : freshProject()), season: project.season, stock: project.stock }); tab = 'build'; panel(); scene(); viewer?.look('iso'); }
    else if (d.move) moveSelected(d.move.split(',').map(Number));
    else if (d.stretch) { const [s, n] = d.stretch.split(',').map(v => Number(v) * moveStep); editSelected(p => (p.length + s + n > 0.05 ? stretched(p, s, n) : null)); }
    else if (d.color) change(p => { for (const x of [...p.surfaces.filter(f => selected.has(`s:${f.id}`)), ...p.vehicles.filter(v => selected.has(`c:${v.id}`)), ...p.people.filter(h => selected.has(`h:${h.id}`)), ...p.zones.filter(z => selected.has(`z:${z.id}`))]) x.color = d.color; });
    else if (d.stockRemove) change(p => { p.stock.splice(Number(d.stockRemove), 1); });
  });
  section.addEventListener('change', e => {
    const el = e.target, d = el.dataset, value = Number(el.value), valid = el.value !== '' && Number.isFinite(value);
    if (d.p === 'name' || d.p === 'season') change(p => { p[d.p] = el.value.trim(); });
    else if (d.p === 'file') openFile(el);
    else if (d.p === 'picture') loadPicture(el);
    else if (d.p === 'models') openModel(value);
    else if (d.land === 'text') landText = el.value;
    else if (d.land === 'size') landSize = value;
    else if (d.land) { if (el.type === 'checkbox') editLand(d.land, el.checked); else if (valid) editLand(d.land, el.min ? Math.min(Number(el.max), Math.max(Number(el.min), value)) : value); }
    else if (d.notes !== undefined) change(p => { p.notes = el.value; });
    else if (d.opt === 'work') { if (valid) work = Math.min(8, Math.max(0, r2(value))); panel(); scene(); }
    else if (d.opt === 'turn') { turns[family()] = value; }
    else if (d.opt === 'rise') { if (valid) rise = Math.min(6, Math.max(-6, value)); }
    else if (d.opt === 'snap') { snap = value; }
    else if (d.opt === 'only') { onlyFloor = el.checked; scene(); }
    else if (d.floorHeight !== undefined) { if (valid) setFloorHeight(work, value); }
    else if (d.tent === 'shut') change(p => { p.surfaces.find(x => selected.has(`s:${x.id}`)).shut = el.checked; });
    else if (d.tent) { if (valid) editTent(d.tent, value); }
    else if (d.zone) change(p => { const z = p.zones.find(x => selected.has(`z:${x.id}`)); if (!z) return; if (d.zone === 'name') z.name = el.value.trim() || z.name; else if (valid) z[d.zone] = Math.min(Number(el.max), Math.max(Number(el.min), value)); });
    else if (d.vehicle) { if (valid) change(p => { const v = p.vehicles.find(x => selected.has(`c:${x.id}`)); if (v) v[d.vehicle] = d.vehicle === 'dir' ? value : Math.min(Number(el.max), Math.max(Number(el.min), value)); }); }
    else if (d.person) { if (valid) change(p => { const h = p.people.find(x => selected.has(`h:${x.id}`)); if (h) h[d.person] = d.person === 'dir' ? value : Math.min(Number(el.max), Math.max(Number(el.min), value)); }); }
    else if (d.net) { if (valid) nets[tool][d.net] = Math.min(Number(el.max), Math.max(Number(el.min), Math.round(value))); }
    else if (d.netSize) { if (valid) objectAction(o => resizeNet(o, d.netSize, Math.min(12, Math.max(1, Math.round(value))), project.settings.module)); }
    else if (d.netDir !== undefined) objectAction(o => { o.dir = value; Object.assign(o, onGrid(o, project.settings.module)); });
    else if (d.object) { if (valid) objectAction(o => { o[d.object] = Math.min(Number(el.max), Math.max(Number(el.min), value)); }); }
    else if (d.opt === 'step') { if (value > 0) moveStep = value; }
    else if (d.opt === 'labels') { showLabels = el.checked; if (showLabels) showNodes = false; panel(); scene(); }
    else if (d.opt === 'nodes') { showNodes = el.checked; if (showNodes) showLabels = false; panel(); scene(); }
    else if (d.opt === 'surfaces') { showSurfaces = el.checked; scene(); }
    else if (d.set) setSetting(d.set, el.type === 'checkbox' ? el.checked : ['span', 'tentPosts'].includes(d.set) ? el.value : valid ? value : project.settings[d.set]);
    else if (d.grid) { if (valid && value !== project[d.grid]) { const n = Math.round(value) - project[d.grid]; if (resize(d.grid === 'cols' ? 'right' : 'front', n) !== n) say(n < 0 ? 'La grille s’arrête à ce qui est construit.' : `La grille est au maximum : ${CFG.maxGrid} cases de côté.`); } panel(); }
    else if (d.stock) change(p => { const s = p.stock[Number(d.stock)]; if (d.k === 'qty') s.qty = valid ? Math.max(0, Math.round(value)) : null; else if (valid) s.length = Math.min(20, Math.max(0.5, r2(value))); });
    else if (d.kerf !== undefined) change(p => { if (valid) p.kerf = Math.min(50, Math.max(0, Math.round(value / 10) * 10)) / 1000; });
    else if (d.rise !== undefined) editSelected(p => (valid && !p.object && !isUpright(p) ? tilted(p, value) : null));
    else if (d.length !== undefined) editSelected(p => (value >= 0.05 ? stretched(p, 0, value - distance(p.a, p.b)) : null));
    else if (d.end) editSelected(p => { if (!valid) return null; const out = { ...drawn(p), raw: true }; out[d.end[0]][Number(d.end[1])] = value; return out; });
    else if (d.surface) change(p => { const f = p.surfaces.find(x => selected.has(`s:${x.id}`)); if (d.surface === 'axis') f.axis = el.value; else if (valid) f[d.surface] = ['z', 'z2'].includes(d.surface) ? Math.max(0, value) : value; if (['floor', 'weave'].includes(f.type)) f.z2 = f.z; });
  });
  async function openFile(input) {
    const file = input.files[0]; input.value = ''; if (!file) return;
    try { if (file.size > 5e6) throw new Error('Ce fichier est trop gros pour un projet de pilotis.'); const text = await file.text(), next = parseProject(text), image = keepImage(parseImage(text)); if (next.terrain) next.terrain.image = image; if (isEmpty(project)) { replace(next); tab = 'build'; panel(); scene(); viewer?.look('iso'); } else openModel(next); say(`« ${project.name || file.name} » est ouvert.${limits && (sizeOf(project, limits).floors > limits.floors || sizeOf(project, limits).extras > limits.extras) ? ' Il dépasse la limite des scouts : tu peux le réduire, pas l’agrandir.' : ''}`); } catch (error) { say(error.message); }
  }
  const onKey = e => {
    if (e.target.matches?.('input:not([type=checkbox],[type=range]),select,textarea') || document.querySelector('.modal-backdrop')) return;
    const key = e.key.toLowerCase(), command = e.ctrlKey || e.metaKey;
    if (command && key === 'z') { e.preventDefault(); if (e.shiftKey) travel(redo, undo); else travel(undo, redo); return; }
    if (command && key === 'y') { e.preventDefault(); travel(redo, undo); return; }
    if (tab !== 'build' || command) return;
    if (key === 'f') { setFull(!full); return; }
    if (key === 'r' && tool !== 'select') { ACTIONS['turn-tool'](); return; }
    if (e.key === 'Escape') { if (first) first = null; else if (tool !== 'select') { tool = 'select'; moving = null; } else if (selected.size) selected.clear(); else setFull(false); panel(); scene(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && selected.size) { e.preventDefault(); removeSelected(); }
    else if (selected.size && e.key.startsWith('Arrow')) { e.preventDefault(); moveSelected({ ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: [0, -1, 0], ArrowDown: [0, 1, 0] }[e.key]); }
  };
  section.addEventListener('input', e => { if (e.target.dataset.land === 'text') landText = e.target.value; else if (e.target.dataset.land === 'angle' && viewer) { q('landbox').querySelector('[data-p="angle"]').textContent = `${e.target.value}°`; const copy = JSON.parse(JSON.stringify(project)); turnTerrain(copy, Number(e.target.value)); viewer.setLand(landView(copy)); } });
  document.addEventListener('keydown', onKey);
  refresh();
  import('./pilotis-3d.js').then(({ createViewer }) => {
    if (closed) return;
    const host = q('canvas'); host.textContent = '';
    viewer = createViewer(host, { vehicleShape, colors: CFG.colors, nodeColor: CFG.nodeColor, onClick, onHover, onGrip }); scene(); viewer.look('iso');
  }).catch(() => { if (!closed) q('canvas').innerHTML = '<p class="pil-loading">La 3D ne peut pas s’afficher sur cet appareil. Les plans, les perches et la découpe restent disponibles.</p>'; });
  return () => { closed = true; closeMap?.(); setFull(false); document.removeEventListener('fullscreenchange', onFull); document.removeEventListener('keydown', onKey); clearTimeout(noticeTimer); viewer?.dispose(); };
}
