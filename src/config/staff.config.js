// Point unique de réglage d'une instance. Pour un autre staff : change les variables
// d'environnement (.env) ; les constantes ci-dessous ne changent que si l'organisation diffère.
const env = import.meta.env ?? {};

// Seul réglage repris par la page publique des pilotis : rien d'autre ne doit y partir.
export const STAFF_NAME = env.VITE_STAFF_NAME || 'Staff';

export const config = {
  url: env.VITE_SUPABASE_URL || '',
  key: env.VITE_SUPABASE_ANON_KEY || '',
  staffName: STAFF_NAME,
  season: env.VITE_SEASON || '',
  googleClientId: env.VITE_GOOGLE_CLIENT_ID || '',
  googleApiKey: env.VITE_GOOGLE_API_KEY || '',
  googleAppId: env.VITE_GOOGLE_APP_ID || '',
  googleDriveFolderId: env.VITE_GOOGLE_DRIVE_FOLDER_ID || '',
  privacyContact: env.VITE_PRIVACY_CONTACT || '',
  retentionYears: Number(env.VITE_RETENTION_YEARS) || 3,
  appVersion: env.VITE_APP_VERSION || 'dev'
};

// Nom du rôle « tout le staff » (tâches communes) dans la table staff_roles.
export const STAFF_WIDE_ROLE_NAME = env.VITE_STAFF_WIDE_ROLE || 'Staff';

// Vues principales : clé interne -> segment d'URL.
export const VIEW_PATHS = {
  'Accueil': 'accueil', 'Mes tâches': 'mes-taches', 'Équipe': 'equipe', 'Patrouilles': 'patrouilles',
  'TODO': 'todo', 'Récurrences': 'recurrences', 'Calendrier': 'calendrier', 'Documents': 'documents',
  'Outils': 'outils', 'Paramètres': 'parametres', 'Mon profil': 'profil', 'Vie privée': 'vie-privee', 'Web developer': 'web-developer'
};

// Menu du haut (ordinateur). « @roles » = menu déroulant des rôles de la personne connectée.
// Change l'ordre ou déplace une page d'un groupe à l'autre ici ; les noms sont les clés de VIEW_PATHS.
export const NAV_MAIN = ['Accueil', 'Mes tâches', 'Calendrier', 'Équipe', 'Patrouilles', '@roles', 'TODO', 'Documents', 'Outils'];
export const NAV_MANAGE = ['Récurrences', 'Paramètres', 'Vie privée'];
export const NAV_MANAGE_LABEL = 'Gestion';

// Modèles d'horaire proposés dans le formulaire d'événement (modifiables par staff).
// { id, label, start: 'HH:MM', end: 'HH:MM' } ou { id, label, allDay: true }.
export const EVENT_PRESETS = [
  { id: 'classic', label: 'Réunion classique', start: '14:00', end: '17:30' },
  { id: 'allday', label: 'Grande journée', allDay: true }
];

// Garde-fou : nombre maximal d'occurrences créées en une fois pour un événement récurrent.
export const MAX_EVENT_REPEATS = 60;

// ── Intendance : plan de camp ────────────────────────────────────────────────
// Créneaux de repas d'une journée. `category` = catégorie de recette (role_recipes.category)
// proposée en premier dans la liste. Modifiable : l'ordre est celui de l'affichage et des exports.
// `default: true` : un plat vide est préparé d'office pour ce repas (on peut en ajouter d'autres).
export const MEAL_SLOTS = [
  { id: 'matin', label: 'Petit-déjeuner', category: 'petit dej', default: true },
  { id: 'midi', label: 'Dîner', category: 'diner', default: true },
  { id: 'gouter', label: 'Goûter', category: 'gouter', default: true },
  { id: 'soir', label: 'Souper', category: 'souper', default: true },
  { id: 'autre', label: 'Autre (5e bouffe…)', category: '5e bouffe' }
];

// Catégories de produits du récapitulatif d'achats, dans l'ordre d'affichage.
// Un ingrédient est rangé selon son nom : d'abord les expressions de plusieurs mots (« lait de coco »),
// puis chaque mot de gauche à droite (« sauce tomate » → « sauce »). Sans correspondance : catégorie de repli.
// Ajoute des mots-clés (sans accent, au singulier) selon vos recettes ; le plan permet aussi de reclasser un produit à la main.
export const SHOPPING_CATEGORIES = [
  { id: 'viande', label: 'Viandes et poissons (boucherie)', keywords: ['viande', 'hache', 'saucisse', 'lardon', 'jambon', 'serrano', 'poulet', 'dinde', 'boulette', 'burger', 'chipolata', 'knacki', 'francfort', 'thon', 'americain', 'steak', 'bacon', 'lard', 'poisson', 'saumon'] },
  { id: 'pain', label: 'Pain et boulangerie', keywords: ['pain', 'baguette', 'sandwich', 'wrap', 'tortilla', 'brioche', 'biscotte', 'viennoiserie', 'croissant'] },
  { id: 'laitier', label: 'Produits laitiers et œufs', keywords: ['lait', 'yaourt', 'yogourt', 'fromage', 'mozzarella', 'mozza', 'parmesan', 'cheddar', 'creme', 'beurre', 'oeuf', 'mascarpone', 'feta', 'ricotta', 'skyr'] },
  { id: 'fruits-legumes', label: 'Fruits et légumes', keywords: ['fruit', 'legume', 'tomate', 'concombre', 'carotte', 'oignon', 'echalote', 'ail', 'poivron', 'aubergine', 'courgette', 'salade', 'roquette', 'pomme', 'banane', 'orange', 'kiwi', 'ananas', 'melon', 'peche', 'citron', 'champignon', 'persil', 'menthe', 'haricot', 'brocoli', 'chou', 'epinard', 'mais', 'raisin', 'poire', 'fraise'] },
  { id: 'feculents', label: 'Féculents et céréales', keywords: ['pate', 'riz', 'semoule', 'boulgour', 'couscous', 'pomme de terre', 'pdt', 'patate', 'cereale', 'muesli', 'granola', 'crunchy', 'flocon', 'farine', 'quinoa', 'lentille'] },
  { id: 'epicerie', label: 'Épicerie et divers (Colruyt)', keywords: ['sauce', 'huile', 'vinaigre', 'balsamique', 'sel', 'poivre', 'epice', 'sucre', 'confiture', 'choco', 'miel', 'ketchup', 'mayo', 'mayonnaise', 'moutarde', 'compote', 'conserve', 'soupe', 'bouillon', 'biscuit', 'caper', 'cornichon', 'olive', 'tabasco', 'curry', 'paprika', 'ravioli', 'pesto', 'lait de coco', 'coco'] }
];
export const SHOPPING_FALLBACK_CATEGORY = 'epicerie';

// Hike : tout s'achète à la boucherie, à la boulangerie ou chez Colruyt (le reste va dans la dernière catégorie).
export const HIKE_CATEGORIES = [
  { ...SHOPPING_CATEGORIES.find(c => c.id === 'viande'), label: 'Boucherie' },
  { ...SHOPPING_CATEGORIES.find(c => c.id === 'pain'), label: 'Boulangerie' },
  { id: SHOPPING_FALLBACK_CATEGORY, label: 'Colruyt', keywords: [] }
];

// Groupes d'année (scouts.year_group) comptés dans le plan de camp : « 4e uniquement » puis « tout le monde ».
export const CAMP_FOURTH_YEAR_GROUPS = ['ECLAI-4'];
export const CAMP_ALL_YEAR_GROUPS = ['ECLAI-1', 'ECLAI-2', 'ECLAI-3', 'ECLAI-4'];

// Garde-fou : durée maximale d'un camp en jours (la base refuse au-delà de 61 jours).
export const MAX_CAMP_DAYS = 61;

// Séparateur utilisé quand on copie une liste d'adresses e-mail (Outlook/Apple Mail : '; ' — Gmail accepte aussi ', ').
export const EMAIL_LIST_SEPARATOR = '; ';

// Import des contacts parents depuis un export Google Contacts (CSV).
// Étiquette Google (colonne « Labels ») qui regroupe les parents d'une saison, ex. « parents 2026-2027 ».
export const PARENT_CONTACT_LABEL = season => `Parents ${season}`;
// Types de parent proposés (valeur stockée → libellé). 'np' = non précisé.
export const PARENT_KINDS = { papa: 'Papa', maman: 'Maman', np: 'NP' };

// ── Horaires partagés aux scouts ─────────────────────────────────────────────
// Types proposés quand un événement est visible par les scouts ([valeur enregistrée, libellé affiché]).
// Modifiable librement : la valeur est du texte, aucune migration n'est nécessaire.
export const SCOUT_EVENT_KINDS = [
  ['Réunion', 'Réunion'],
  ['Hike', 'Hike'],
  ['Semaine vélo', 'Semaine vélo'],
  ['Camp', 'Camp'],
  ['24h vélo', '24h vélo']
];

// ── Suggestions de plans (Intendance) d'après le calendrier ──────────────────
// [mot cherché dans le type ou le nom de l'événement (sans accents, minuscules), type de plan créé].
// Ajoute ici d'autres activités qui demandent un plan de repas (ex. ['week-end', 'camp']).
export const PLAN_SUGGESTION_RULES = [
  ['camp', 'camp'],
  ['hike', 'hike'],
  ['veillee', 'camp']
];

// ── Centrale / matos ─────────────────────────────────────────────────────────
// Slug (stable) du rôle qui affiche la page du matériel. Voir Paramètres › Rôles.
export const MATERIEL_ROLE_SLUG = 'centrale-matos';
// Types de tente proposés ([valeur enregistrée, libellé]). La valeur est du texte : aucune migration pour en ajouter.
export const TENT_KINDS = [
  ['canadienne', 'Canadienne'],
  ['t-event', 'T event']
];
// Couleurs proposées pour distinguer les malles.
export const TRUNK_COLORS = ['#173f82', '#f28c28', '#2f8f5b', '#b8323f', '#7a4fb5', '#0f8aa6', '#8a6a3b', '#4b5563'];

// Listes « à prendre » : noms proposés d'un clic à la création (rien d'obligatoire, on peut nommer une liste comme on veut).
export const PACK_LIST_SUGGESTIONS = ['24h vélo', 'Camp d’été', 'Hike', 'Week-end'];
// Plan de la centrale : taille de la grille (colonnes × lignes). Une case ≈ 50 cm si la pièce fait 12 m × 16 m.
export const MATERIEL_ROOM_GRID = { cols: 24, rows: 32 };
// Couleurs (claires) proposées pour les zones du plan.
export const ZONE_COLORS = ['#cfe8d5', '#bfe3ef', '#fbe0b8', '#f4c7c3', '#dccdf0', '#e9e3b5', '#d7dde2', '#f7d6e6'];

// ── Photos ───────────────────────────────────────────────────────────────────
export const PHOTOS_ROLE_SLUG = 'photos';
// Mois (1-12) où commence une saison : une saison « 2026-2027 » va d'août 2026 à juillet 2027.
export const SEASON_FIRST_MONTH = 8;
// Albums « permanents » : un par saison, à alimenter régulièrement. chefOnly = jamais partagé aux familles.
export const PHOTO_PERMANENT_ALBUMS = [
  { kind: 'year', label: 'Album de l’année', hint: 'Les meilleurs moments de l’année, partagés avec les familles.', chefOnly: false },
  { kind: 'chef', label: 'Album chefs uniquement', hint: 'Version complète, visible par le staff seulement.', chefOnly: true }
];
// Jours sans nouvelle photo avant que l'album permanent soit signalé « à alimenter ».
export const PHOTO_REMINDER_DAYS = 30;
// Albums par activité : [mot cherché dans le type ou le titre de l'événement, type d'album, libellé au pluriel, libellé au singulier].
export const PHOTO_EVENT_ALBUMS = [
  { kind: 'camp', word: 'camp', plural: 'Camps', singular: 'Camp' },
  { kind: 'hike', word: 'hike', plural: 'Hikes', singular: 'Hike' }
];

// ── Badges ───────────────────────────────────────────────────────────────────
export const BADGES_ROLE_SLUG = 'badges';
// Degrés à réunir pour valider un badge (les actions « rencontre avec le ou la sage » comptent d'office).
export const BADGE_TARGET_DEGREES = 360;
// Groupes d'âge suivis dans le rôle Badges (valeurs de scouts.year_group).
export const BADGE_YEAR_GROUPS = ['ECLAI-1', 'ECLAI-2', 'ECLAI-3', 'ECLAI-4'];
// Objectif par scout : un badge personnel et le badge retenu par sa patrouille.
export const BADGE_FORM_TITLE = (season, staffName) => `Badges ${staffName} ${season}`;
// Badges : à partir de ce mois (1-12) de l'année de fin de saison, le site rappelle de nettoyer les données (RGPD).
export const BADGE_CLEANUP_REMINDER_MONTH = 6;
