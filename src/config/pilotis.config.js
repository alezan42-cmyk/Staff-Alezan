// Simulateur de pilotis : tous les réglages sont ici (autre staff / autre année : modifie seulement ce fichier).
// Longueurs en mètres. Les valeurs viennent du carnet « Comment construire son pilotis » et des plans 2016-2023.
export const PILOTIS = {
  title: 'Simulateur de pilotis',
  // Lettre du nom de chaque perche selon sa direction : V01, H01, T01…
  prefixes: { vertical: 'V', x: 'H', y: 'T', oblique: 'T' }, // x = gauche-droite, y = avant-arrière, oblique = en biais
  prefixLabels: { V: 'Verticales (poteaux)', H: 'Horizontales (gauche-droite)', T: 'Transversales (avant-arrière et en biais)' },
  surfacePrefixes: { tent: 'TE', roof: 'B', slope: 'B', wall: 'B', floor: 'P', weave: 'L', dish: 'VA', pit: 'TR' },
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
    tentPost: 1,        // sous une tente, les poteaux dépassent du plancher de X m pour y attacher ceux de la tente
    tentPosts: 'ridge', // 'ridge' = les poteaux sous le faîte ; 'all' = tous les poteaux sous la tente
    diameter: 0.1       // diamètre moyen d'une perche
  },
  maxHeight: 2.2,       // hauteur de plancher autorisée : avertissement au-delà
  floorGap: 2.2,        // hauteur ajoutée par un nouvel étage
  topFloor: 8,          // hauteur maximale d'un étage dans l'outil
  maxCantilever: 1.3,   // une perche qui dépasse de plus de X m après son dernier appui est signalée
  // Seulement si « poteaux en deux morceaux » est accepté : deux morceaux bout à bout, tenus par deux attelles, au-dessus d'un plancher.
  splice: { above: 0.55, splint: 1 },
  grid: { cols: 8, rows: 6 },
  maxGrid: 60,          // taille maximale de la grille, en cases
  gridReach: 5,         // un clic jusqu'à X cases à côté de la grille l'agrandit
  // Terrain importé. box = zone couverte [lat min, lng min, lat max, lng max]. Un nouveau serveur doit aussi être autorisé dans index.html et pilotis-hors-ligne.html (connect-src).
  terrain: {
    sizes: [100, 200, 400, 600], size: 200, // côté du carré chargé, en mètres
    postStep: 0.1,                         // sur une pente, les poteaux s'allongent par pas de X m, pour couper en série
    max: 600,                              // plus grand côté accepté, en mètres
    detail: 0.18, pixels: [1100, 2000],    // image : 18 cm par pixel, entre 1100 et 2000 px de côté
    grid: 9, wideGrid: 13,                 // relief : 9 × 9 mesures, 13 × 13 au-delà de 150 m
    center: { lat: 50.3, lng: 4.9, zoom: 9 }, // vue de départ de la carte
    // Fonds de carte : {z}/{x}/{y}. Le dernier de la liste passe au-dessus.
    plans: [
      { credit: '© IGN France', max: 18, url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/png' },
      { credit: '© IGN Belgique', max: 17, box: [49.45, 2.5, 51.55, 6.45], url: 'https://cartoweb.wmts.ngi.be/1.0.0/topo/default/3857/{z}/{y}/{x}.png' }
    ],
    // Recherche d'un lieu par son nom : tous sont interrogés, dans cet ordre d'affichage.
    places: [
      { type: 'arcgis', field: 'NAME', region: 'Wallonie', url: 'https://geoservices.wallonie.be/arcgis/rest/services/DONNEES_BASE/FDC_SPW_ANNOTATIONS/MapServer/6/query?where={where}&outFields=NAME&outSR=4326&resultRecordCount=1000&f=geojson' },
      { type: 'nominatim', url: 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=4&countrycodes=be,fr,lu,nl,de&accept-language=fr&q={q}' },
      { type: 'geojson', url: 'https://data.geopf.fr/geocodage/search?limit=3&q={q}' }
    ],
    images: [
      { name: 'Wallonie', box: [49.45, 2.8, 50.82, 6.45], credit: 'Orthophoto © SPW', url: 'https://geoservices.wallonie.be/arcgis/rest/services/IMAGERIE/ORTHO_LAST/MapServer/export?bbox={bbox}&bboxSR=3857&imageSR=3857&size={w},{h}&format=jpg&f=image' },
      { name: 'Flandre et Bruxelles', box: [50.65, 2.5, 51.52, 5.95], credit: 'Orthophoto © Digitaal Vlaanderen', url: 'https://geo.api.vlaanderen.be/OMWRGBMRVL/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=Ortho&STYLES=&CRS=EPSG:3857&BBOX={bbox}&WIDTH={w}&HEIGHT={h}&FORMAT=image/jpeg' },
      { name: 'France', box: [41.3, -5.2, 51.1, 9.6], credit: 'Orthophoto © IGN', url: 'https://data.geopf.fr/wms-r?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ORTHOIMAGERY.ORTHOPHOTOS&STYLES=&CRS=EPSG:3857&BBOX={bbox}&WIDTH={w}&HEIGHT={h}&FORMAT=image/jpeg' }
    ],
    reliefs: [
      { name: 'Wallonie', type: 'arcgis', box: [49.45, 2.8, 50.82, 6.45], credit: 'relief lidar © SPW', url: 'https://geoservices.wallonie.be/arcgis/rest/services/RELIEF/WALLONIE_MNT_2021_2022/MapServer/identify' },
      { name: 'Monde', type: 'terrarium', coarse: true, zoom: 14, credit: 'relief Terrain Tiles', url: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png' }
    ]
  },
  snaps: [2, 1, 0.5, 0.1],
  defaultStock: [{ length: 8, qty: null }], // qty null = quantité inconnue : l'outil dit combien commander
  orderLengths: [4, 5, 6, 7, 8],            // longueurs comparées dans « Que commander ? »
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
  // arch = tente à armature (SNJ) : pas de mât, des arceaux, pignons ouverts ou fermés. Elles se touchent pour s'assembler.
  // Senior et Polyservice : dimensions du revendeur. T-Event 5 × 5,5 m : hauteurs non indiquées, reprises de la SNJ Castor de même taille.
  bigTents: [
    { id: 'chapiteau10', name: 'Chapiteau 10 × 5 m', width: 5, length: 10, ridge: 3.5, wall: 1.9, fly: 0, hip: 2.5, open: false, masts: 3, posts: 20, owned: 1, color: '#b7a27a' },
    { id: 'shelter68', name: 'Shelter 6 × 8 m', width: 6, length: 8, ridge: 2.7, wall: 1.3, fly: 0, hip: 0, open: true, masts: 2, posts: 8, owned: 1, color: '#4d5f45' },
    { id: 'shelter56', name: 'Shelter 5 × 6 m', width: 5, length: 6, ridge: 2.7, wall: 1.3, fly: 0, hip: 0, open: true, masts: 2, posts: 8, owned: 2, color: '#4d5f45' },
    { id: 'snjsenior', name: 'SNJ Senior 5 × 5,25 m', width: 5, length: 5.25, ridge: 3, wall: 1.85, fly: 0, hip: 0, open: false, arch: true, masts: 0, posts: 6, owned: null, color: '#46593c' },
    { id: 'snjpoly', name: 'SNJ Polyservice 5 × 5 m', width: 5, length: 5, ridge: 2.5, wall: 1.8, fly: 0, hip: 0, open: false, arch: true, masts: 0, posts: 6, owned: null, color: '#46593c' },
    { id: 'snj55', name: 'SNJ 5 × 5,5 m (T-Event, Castor)', width: 5, length: 5.5, ridge: 2.5, wall: 1.8, fly: 0, hip: 0, open: false, arch: true, masts: 0, posts: 6, owned: null, color: '#46593c' }
  ],
  bigTentDoor: 2,       // largeur de la porte du chapiteau, au milieu du côté avant
  // Véhicules : pour l'échelle et l'implantation. shape = dessin utilisé (car, van ou trailer).
  vehicles: [
    { id: 'car', name: 'Voiture', shape: 'car', w: 1.8, l: 4.4, h: 1.5, color: '#3f6f9f' },
    { id: 'van', name: 'Camionnette', shape: 'van', w: 2, l: 5.4, h: 2.4, color: '#e8e8e4' },
    { id: 'trailer', name: 'Remorque', shape: 'trailer', w: 1.6, l: 3.4, h: 1.5, color: '#5b6063' }
  ],
  // Personnages à l'échelle (h = taille en mètres) : on peut en ajouter ou changer leur taille ici.
  people: [
    { id: 'chef', name: 'Chef', h: 1.8, color: '#1f4e8c' },
    { id: 'scout', name: 'Scout', h: 1.65, color: '#3e7d4f' }
  ],
  // Page des scouts : pilotis de base en cases, nombre d'étages, et nombre de cases construites autour. null = sans limite.
  scoutLimits: { core: [2, 2], floors: 1, extras: 2 },
  vehiclePrefix: 'C',
  // Zones : emplacements nommés, sans perches. h = hauteur du volume indicatif.
  zones: [
    { id: 'patrol', name: 'Pilotis patrouille', w: 6, l: 6, h: 3.5, color: '#d9622b' },
    { id: 'kitchen', name: 'Cuisine', w: 8, l: 6, h: 0, color: '#c79a1e' },
    { id: 'fire', name: 'Feu de camp', w: 10, l: 10, h: 0, color: '#b3322a' },
    { id: 'games', name: 'Terrain de jeu', w: 40, l: 20, h: 0, color: '#2f7d4f' },
    { id: 'wood', name: 'Coupe du bois', w: 8, l: 6, h: 0, color: '#7a5532' },
    { id: 'parking', name: 'Parking', w: 15, l: 10, h: 0, color: '#4d5a66' },
    { id: 'free', name: 'Zone', w: 5, l: 5, h: 0, color: '#6a4c9c' }
  ],
  zonePrefix: 'Z',
  zoneColors: ['#d9622b', '#c79a1e', '#b3322a', '#2f7d4f', '#7a5532', '#4d5a66', '#6a4c9c', '#2d6fb3'],
  vehicleColors: ['#3f6f9f', '#a8322c', '#e8e8e4', '#5b6063', '#1f2325', '#3e6b45'],
  campMargin: 16,       // on peut poser tentes et véhicules jusqu'à X m autour de la grille
  guySpacing: 1,        // un tendeur tous les X m sur les côtés
  // Préfabriqués : w = largeur, l = profondeur, h = hauteur. Tout se modifie ensuite sur l'objet posé.
  prefabs: {
    ladder: { name: 'Échelle', w: 0.5, l: 0.6 },
    landing: { name: 'Palier', w: 1.2, l: 1.2 },                       // h = moitié de l'étage
    rail: { name: 'Garde-corps', w: 2, l: 0.1, h: 1 },
    brace: { name: 'Croix de stabilité', w: 2, l: 0.1 },              // h = hauteur de l'étage
    bunk: { name: 'Lit superposé', w: 2, l: 1, h: 1 },
    nook: { name: 'Coin coussins', w: 2, l: 2, h: 0.75 },              // un seul tissage de 2 × 2 m, sans séparation
    pitch: { name: 'Toit en pente', w: 4, l: 4, h: 2.5, slope: 15 },   // slope = pente en %, pour que l'eau coule ; se glisse sous une terrasse s'il y en a une
    table: { name: 'Table et bancs', w: 2.5, l: 0.9, h: 0.8 },
    bench: { name: 'Banc', w: 2, l: 0.3, h: 0.45 },
    fire: { name: 'Table à feu', w: 1.2, l: 0.8, h: 0.5 },
    dish: { name: 'Vaisselier', w: 2, l: 0.6, h: 1 },                 // tablette tissée contre un « mur » (deux poteaux), tenue par une perche en biais de chaque côté
    shelf: { name: 'Armoire', w: 1.2, l: 0.6, h: 1.6, shelves: 3 },
    latrine: { name: 'Feuillées', w: 2, l: 1.4, h: 2 },               // assise à 48 cm et bâches tendues, d'après les débriefings
    gate: { name: 'Portique d’entrée', w: 2, l: 0.1, h: 3 }
  },
  latrineSeat: 0.48,    // hauteur de l'assise des feuillées
  ladder: { step: 0.2, lean: 0.27, above: 0.5 },
  bench: { height: 0.45, gap: 0.45 },
  lightBurial: 0.4,     // profondeur des pieds de meubles posés au sol
  roofRise: 1.4,        // hauteur du faîte au-dessus du bas de la bâche
  maxPick: 1.6,         // en dessinant une perche, on s'accroche à celles qui sont à moins de X m de la hauteur de travail
  postReach: 1.2,       // un poteau trop court monte de X m au plus pour atteindre la perche dessinée au-dessus de lui
  lashReach: 1.3,       // deux perches à moins de X diamètres d'axe à axe se touchent : elles sont brêlées
  nodeMerge: 0.25,      // brelages à moins de X m, avec une perche commune = un seul nœud
  nodeColor: '#1f4fa3',
  scoutPage: 'pilotis',              // adresse publique pour les scouts : seulement cet outil, sans compte ni lien vers le site du staff
  offlinePage: 'pilotis-hors-ligne', // page autonome, utilisable sans connexion (vite.offline.config.js)
  colors: { V: '#e4572e', H: '#f2b544', T: '#5aa2d6', tent: '#2f6b46', roof: '#2f5d3a', slope: '#4f7fc4', wall: '#7fb0ea', floor: '#c9935e', weave: '#e9d9a6', pit: '#3a2a1c', selected: '#e11d74', flying: '#ff1010' },
  tarpColors: ['#2f5d3a', '#4f7fc4', '#7fb0ea', '#e3c22b', '#b8493d', '#8a8f94'],
  // Modèles de départ : carrés [colonne, rangée]. La rangée la plus grande est l'avant du pilotis.
  templates: [
    { id: 'base', name: 'Pilotis de patrouille 4 × 4 m (9 poteaux)', cols: 4, rows: 4, squares: [[1, 1], [2, 1], [1, 2], [2, 2]] },
    { id: 'staff', staffOnly: true, name: 'Pilotis staff en U, d’après les plans 2016-2023 (29 poteaux)', cols: 8, rows: 6, squares: [[1, 1], [2, 1], [1, 2], [2, 2], [1, 3], [2, 3], [5, 1], [6, 1], [5, 2], [6, 2], [5, 3], [6, 3], [3, 3], [4, 3], [3, 4], [4, 4]] }
  ],
  undoMax: 60,
  modelsKey: 'staff-pilotis-modeles-v1', // les autres modèles gardés dans ce navigateur
  terrainKey: 'staff-pilotis-terrain-',  // une photo de terrain par clé
  storageKey: 'staff-pilotis-v1', // sauvegarde de ce navigateur (aucune donnée personnelle)
  fileFormat: 'staff-pilotis'
};
