// Navigation du site : une seule liste pour la barre latérale (ordinateur) et la feuille « Plus » (téléphone).
// Déplace une page d'un groupe à l'autre ou change l'ordre ici. Les noms sont les clés de VIEW_PATHS (staff.config.js).
// « @roles » = les rôles de la personne connectée, « @otherRoles » = les autres rôles qu'elle peut ouvrir (Web developer) ; `webDeveloper` = entrées réservées au Web developer.
export const NAV_GROUPS = [
  { label: '', items: ['Accueil', 'Mes tâches', 'Calendrier'] },
  { label: 'Mes rôles', items: ['@roles'] },
  { label: 'Staff', items: ['Équipe', 'Patrouilles', 'TODO', 'Documents', 'Outils'] },
  { label: 'Gestion', items: ['Récurrences', 'Paramètres', 'Vie privée'], webDeveloper: ['Web developer'] },
  { label: 'Autres rôles', items: ['@otherRoles'] }
];

// Barre d'onglets du téléphone : [page, libellé court]. Quatre au maximum, le cinquième onglet est « Plus ».
export const MOBILE_TABS = [['Accueil', 'Accueil'], ['Mes tâches', 'Tâches'], ['Calendrier', 'Agenda'], ['Équipe', 'Équipe']];

// Icône de chaque page (noms définis dans src/components/icons.js).
export const VIEW_ICONS = {
  'Accueil': 'home', 'Mes tâches': 'tasks', 'Calendrier': 'calendar', 'Équipe': 'team', 'Patrouilles': 'flag', 'TODO': 'list', 'Documents': 'folder',
  'Outils': 'tool', 'Récurrences': 'repeat', 'Paramètres': 'settings', 'Vie privée': 'lock', 'Mon profil': 'person', 'Web developer': 'code'
};

// Icône d'un rôle selon son slug. Un rôle absent de la liste reçoit l'icône « star ».
export const ROLE_ICONS = {
  'presence': 'check', 'communication': 'mail', 'intendance': 'meal', 'reseau-sociaux': 'share', 'site': 'globe',
  'centrale-matos': 'box', 'photos': 'camera', 'badges': 'badge', 'tresorerie': 'wallet'
};

// Icône d'un outil selon son slug (src/tools/registry.js).
export const TOOL_ICONS = { 'pilotis': 'tent', 'coureur-des-bois': 'compass', 'bourse': 'chart' };
