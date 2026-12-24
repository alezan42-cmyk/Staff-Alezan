// Simulateur de pilotis : tous les réglages sont ici (autre staff / autre année : modifie seulement ce fichier).
// Longueurs en mètres. Les valeurs viennent du carnet « Comment construire son pilotis » et des plans 2016-2023.
export const PILOTIS = {
  title: 'Simulateur de pilotis',
  // Lettre du nom de chaque perche selon sa direction : V01, H01, T01…
  prefixes: { vertical: 'V', x: 'H', y: 'T', oblique: 'T' }, // x = gauche-droite, y = avant-arrière, oblique = en biais
  prefixLabels: { V: 'Verticales (poteaux)', H: 'Horizontales (gauche-droite)', T: 'Transversales (avant-arrière et en biais)' },
  surfacePrefixes: { tent: 'TE', roof: 'B', slope: 'B', wall: 'B', floor: 'P', weave: 'L' },
  defaults: {
    module: 2,          // côté d'un carré
    height: 2.2,        // hauteur du plancher
    burial: 0.45,       // profondeur du poteau en terre
    above: 0.3,         // dépassement du poteau au-dessus du plancher (poteau de 2,95 m : deux tiennent dans une perche de 6 m)
    overhang: 0.1,      // dépassement à chaque bout pour le brelage : une perche fait 2,20 m pour un carré de 2 m
    span: 'square',     // 'square' = une perche par carré ; 'long' = la plus longue perche possible
    spacing: 1,         // écart entre deux transversales
    infill: true,       // transversales intermédiaires (lits, plancher)
    tension: false,     // structure pour les tendeurs de la tente
    tensionReach: 1,    // … qui dépasse de X m devant et derrière
    diameter: 0.1       // diamètre moyen d'une perche
  },
  maxHeight: 2.2,       // hauteur de plancher autorisée : avertissement au-delà
  floorGap: 2.2,        // hauteur ajoutée par un nouvel étage
  topFloor: 8,          // hauteur maximale d'un étage dans l'outil
  // Poteau plus long que les perches reçues : deux morceaux bout à bout, tenus par deux attelles, au-dessus d'un plancher.
  splice: { above: 0.55, splint: 1 },
  grid: { cols: 8, rows: 6 },
  snaps: [2, 1, 0.5, 0.1],
  defaultStock: [{ length: 5, qty: null }], // qty null = quantité inconnue : l'outil dit combien commander
  orderLengths: [4, 5, 6, 7],               // longueurs comparées dans « Que commander ? »
  kerf: 0.01,           // bois perdu par trait de scie
  usefulOffcut: 1,      // une chute d'au moins X m est réutilisable
  // Tentes : dimensions au sol, hauteur du faîte et des côtés, avancée du double toit (fly). Descriptif Alpino du Drive ;
  // `wall` est une estimation : mesure une tente et corrige ici si besoin.
  tents: [
    { id: 'europ4', name: 'Tente 4 × 4 m (Europ)', width: 4, length: 4, ridge: 2.2, wall: 0.9, fly: 0, color: '#2f6b46' },
    { id: 'europ6', name: 'Tente 4 × 4 m, double toit 6 m', width: 4, length: 4, ridge: 2.2, wall: 0.9, fly: 2, color: '#2f6b46' }
  ],
  tentPost: 0.9,        // les poteaux sous le faîte dépassent du plancher de X m pour tenir ceux de la tente (carnet : 70 cm à 1 m)
  // Préfabriqués : w = largeur, l = profondeur, h = hauteur. Tout se modifie ensuite sur l'objet posé.
  prefabs: {
    ladder: { name: 'Échelle', w: 0.5, l: 0.6 },
    landing: { name: 'Palier', w: 1.2, l: 1.2 },                       // h = moitié de l'étage
    rail: { name: 'Garde-corps', w: 2, l: 0.1, h: 1 },
    brace: { name: 'Croix de stabilité', w: 2, l: 0.1 },              // h = hauteur de l'étage
    bunk: { name: 'Lit superposé', w: 2, l: 1, h: 1 },
    table: { name: 'Table et bancs', w: 2.5, l: 0.9, h: 0.8 },
    bench: { name: 'Banc', w: 2, l: 0.3, h: 0.45 },
    fire: { name: 'Table à feu', w: 1.2, l: 0.8, h: 0.5 },
    dish: { name: 'Vaisselier', w: 1.5, l: 0.7, h: 1.1, shelves: 2 },
    shelf: { name: 'Armoire', w: 1.2, l: 0.6, h: 1.6, shelves: 3 },
    gate: { name: 'Portique d’entrée', w: 2, l: 0.1, h: 3 }
  },
  ladder: { step: 0.2, lean: 0.27, above: 0.5 },
  bench: { height: 0.45, gap: 0.45 },
  lightBurial: 0.4,     // profondeur des pieds de meubles posés au sol
  roofRise: 1.4,        // hauteur du faîte au-dessus du bas de la bâche
  lashReach: 1.3,       // deux perches à moins de X diamètres d'axe à axe se touchent : elles sont brêlées
  nodeMerge: 0.25,      // brelages à moins de X m, avec une perche commune = un seul nœud
  nodeColor: '#1f4fa3',
  offlinePage: 'pilotis-hors-ligne', // page autonome, utilisable sans connexion (vite.offline.config.js)
  colors: { V: '#d9622b', H: '#c9a36a', T: '#7f9d5f', tent: '#2f6b46', roof: '#2f5d3a', slope: '#4f7fc4', wall: '#7fb0ea', floor: '#9b6a3c', weave: '#d8c38a', selected: '#e11d74' },
  tarpColors: ['#2f5d3a', '#4f7fc4', '#7fb0ea', '#e3c22b', '#b8493d', '#8a8f94'],
  // Modèles de départ : carrés [colonne, rangée]. La rangée la plus grande est l'avant du pilotis.
  templates: [
    { id: 'base', name: 'Pilotis de patrouille 4 × 4 m (9 poteaux)', cols: 4, rows: 4, squares: [[1, 1], [2, 1], [1, 2], [2, 2]] },
    { id: 'staff', name: 'Pilotis staff en U, d’après les plans 2016-2023 (29 poteaux)', cols: 8, rows: 6, squares: [[1, 1], [2, 1], [1, 2], [2, 2], [1, 3], [2, 3], [5, 1], [6, 1], [5, 2], [6, 2], [5, 3], [6, 3], [3, 3], [4, 3], [3, 4], [4, 4]] }
  ],
  undoMax: 60,
  storageKey: 'staff-pilotis-v1', // sauvegarde de ce navigateur (aucune donnée personnelle)
  fileFormat: 'staff-pilotis'
};
