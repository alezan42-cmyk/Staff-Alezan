// Simulateur de pilotis : tous les réglages sont ici (autre staff / autre année : modifie seulement ce fichier).
// Longueurs en mètres. Les valeurs viennent du carnet « Comment construire son pilotis » et des plans 2016-2023.
export const PILOTIS = {
  title: 'Simulateur de pilotis',
  // Lettre du nom de chaque perche selon sa direction : V01, H01, T01…
  prefixes: { vertical: 'V', x: 'H', y: 'T', oblique: 'T' }, // x = gauche-droite, y = avant-arrière, oblique = en biais
  prefixLabels: { V: 'Verticales (poteaux)', H: 'Horizontales (gauche-droite)', T: 'Transversales (avant-arrière et en biais)' },
  surfacePrefixes: { roof: 'B', slope: 'B', wall: 'B', floor: 'P', weave: 'L' },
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
  grid: { cols: 8, rows: 6 },
  snaps: [2, 1, 0.5, 0.1],
  defaultStock: [{ length: 5, qty: null }], // qty null = quantité inconnue : l'outil dit combien commander
  orderLengths: [4, 5, 6, 7],               // longueurs comparées dans « Que commander ? »
  kerf: 0.01,           // bois perdu par trait de scie
  usefulOffcut: 1,      // une chute d'au moins X m est réutilisable
  ladder: { width: 0.5, rung: 0.7, step: 0.2, lean: 0.27, above: 0.5 },
  table: { length: 2.5, width: 0.9, height: 0.8, bench: 0.45, benchGap: 0.45, burial: 0.4 },
  fireTable: { length: 1.2, width: 0.8, height: 0.5 },
  roofRise: 1.4,        // hauteur du faîte au-dessus du bas de la bâche
  lashReach: 1.3,       // deux perches à moins de X diamètres d'axe à axe se touchent : elles sont brêlées
  nodeMerge: 0.25,      // brelages à moins de X m, avec une perche commune = un seul nœud
  nodeColor: '#1f4fa3',
  offlinePage: 'pilotis-hors-ligne', // page autonome, utilisable sans connexion (vite.offline.config.js)
  colors: { V: '#d9622b', H: '#c9a36a', T: '#7f9d5f', roof: '#2f5d3a', slope: '#4f7fc4', wall: '#7fb0ea', floor: '#9b6a3c', weave: '#d8c38a', selected: '#e11d74' },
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
