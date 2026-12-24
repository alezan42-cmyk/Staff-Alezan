// Simulateur de pilotis : tous les réglages sont ici (autre staff / autre année : modifie seulement ce fichier).
// Longueurs en mètres. Les valeurs viennent du carnet « Comment construire son pilotis » et des plans 2016-2023.
export const PILOTIS = {
  title: 'Simulateur de pilotis',
  // Lettre du nom de chaque perche selon sa direction : V01, H01, T01…
  prefixes: { vertical: 'V', x: 'H', y: 'T', oblique: 'T' }, // x = gauche-droite, y = avant-arrière, oblique = en biais
  prefixLabels: { V: 'Verticales (poteaux)', H: 'Horizontales (gauche-droite)', T: 'Transversales (avant-arrière et en biais)' },
  surfacePrefixes: { tent: 'TE', roof: 'B', slope: 'B', wall: 'B', floor: 'P', weave: 'L', dish: 'VA' },
  defaults: {
    module: 2,          // côté d'un carré
    height: 2.2,        // hauteur du plancher
    burial: 0.45,       // profondeur du poteau en terre
    above: 0.3,         // dépassement du poteau au-dessus du plancher (poteau de 2,95 m : deux tiennent dans une perche de 6 m)
    overhang: 0.1,      // dépassement à chaque bout pour le brelage : 4,20 m pour deux carrés de 2 m
    span: 'pair',       // horizontales : 'pair' = une perche pour deux carrés ; 'square' = une par carré ; 'long' = la plus longue possible
    splice: false,      // true = accepter des poteaux en deux morceaux quand les perches reçues sont trop courtes
    spacing: 1,         // écart entre deux transversales
    infill: true,       // transversales intermédiaires (lits, plancher)
    tension: true,      // structure pour les tendeurs, le long des tentes posées sur un plancher
    tensionReach: 1,    // … à X m des côtés de la tente
    diameter: 0.1       // diamètre moyen d'une perche
  },
  maxHeight: 2.2,       // hauteur de plancher autorisée : avertissement au-delà
  floorGap: 2.2,        // hauteur ajoutée par un nouvel étage
  topFloor: 8,          // hauteur maximale d'un étage dans l'outil
  maxCantilever: 1.3,   // une perche qui dépasse de plus de X m après son dernier appui est signalée
  // Seulement si « poteaux en deux morceaux » est accepté : deux morceaux bout à bout, tenus par deux attelles, au-dessus d'un plancher.
  splice: { above: 0.55, splint: 1 },
  grid: { cols: 8, rows: 6 },
  snaps: [2, 1, 0.5, 0.1],
  defaultStock: [{ length: 5, qty: null }], // qty null = quantité inconnue : l'outil dit combien commander
  orderLengths: [4, 5, 6, 7],               // longueurs comparées dans « Que commander ? »
  kerf: 0.01,           // bois perdu par trait de scie
  usefulOffcut: 1,      // une chute d'au moins X m est réutilisable
  // Tentes : dimensions au sol, hauteur du faîte (ridge) et des côtés (wall), avancée du double toit (fly).
  // Alpino : fiche du fabricant. T-Event : mâts de 2,10 m d'après sa fiche ; côtés non indiqués, repris du modèle Europ équivalent (60 cm).
  tents: [
    { id: 'alpino4', name: 'Alpino 4 × 4 m', width: 4, length: 4, ridge: 2.2, wall: 0.7, fly: 0, color: '#2f6b46' },
    { id: 'alpino6', name: 'Alpino 4 × 6 m (chambre 4 m)', width: 4, length: 4, ridge: 2.2, wall: 0.7, fly: 2, color: '#2f6b46' },
    { id: 'tevent4', name: 'T-Event 4 × 4 m', width: 4, length: 4, ridge: 2.1, wall: 0.6, fly: 0, color: '#8d7440' },
    { id: 'tevent6', name: 'T-Event 4 × 6 m (chambre 4 m)', width: 4, length: 4, ridge: 2.1, wall: 0.6, fly: 2, color: '#8d7440' }
  ],
  // Grandes tentes, montées au sol avec leurs propres mâts en métal (rien à couper).
  // hip = recul du faîte à chaque bout (toit à quatre pans ; 0 = deux pans), open = sans murs, masts = mâts, posts = poteaux de côté, owned = nombre en stock.
  // Chapiteau : le contrat de location compte 3 mâts, 20 poteaux et 20 sardines, comme la fiche T-Event du 10 × 5 m (le 16 × 6 m en a 4, 30 et 26).
  // Shelters : dimensions données par le staff, 2 mâts et 8 poteaux d'après le contrat ; hauteurs estimées sur photo, à mesurer.
  bigTents: [
    { id: 'chapiteau10', name: 'Chapiteau 10 × 5 m', width: 5, length: 10, ridge: 3.5, wall: 1.9, fly: 0, hip: 2.5, open: false, masts: 3, posts: 20, owned: 1, color: '#b7a27a' },
    { id: 'shelter68', name: 'Shelter 6 × 8 m', width: 6, length: 8, ridge: 2.7, wall: 1.3, fly: 0, hip: 0, open: true, masts: 2, posts: 8, owned: 1, color: '#4d5f45' },
    { id: 'shelter56', name: 'Shelter 5 × 6 m', width: 5, length: 6, ridge: 2.7, wall: 1.3, fly: 0, hip: 0, open: true, masts: 2, posts: 8, owned: 2, color: '#4d5f45' }
  ],
  bigTentDoor: 2,       // largeur de la porte du chapiteau, au milieu du côté avant
  // Véhicules : pour l'échelle et l'implantation. shape = dessin utilisé (car, van ou trailer).
  vehicles: [
    { id: 'car', name: 'Voiture', shape: 'car', w: 1.8, l: 4.4, h: 1.5, color: '#3f6f9f' },
    { id: 'van', name: 'Camionnette', shape: 'van', w: 2, l: 5.4, h: 2.4, color: '#e8e8e4' },
    { id: 'trailer', name: 'Remorque', shape: 'trailer', w: 1.6, l: 3.4, h: 1.5, color: '#5b6063' }
  ],
  vehiclePrefix: 'C',
  vehicleColors: ['#3f6f9f', '#a8322c', '#e8e8e4', '#5b6063', '#1f2325', '#3e6b45'],
  campMargin: 16,       // on peut poser tentes et véhicules jusqu'à X m autour de la grille
  guySpacing: 1,        // un tendeur tous les X m sur les côtés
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
    dish: { name: 'Vaisselier', w: 2, l: 1, h: 1 },                   // tablette tissée contre un « mur » (deux poteaux), tenue par une perche en biais de chaque côté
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
  colors: { V: '#e4572e', H: '#f2b544', T: '#5aa2d6', tent: '#2f6b46', roof: '#2f5d3a', slope: '#4f7fc4', wall: '#7fb0ea', floor: '#c9935e', weave: '#e9d9a6', selected: '#e11d74', flying: '#ff1010' },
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
