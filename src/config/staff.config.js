// Point unique de réglage d'une instance. Pour un autre staff : change les variables
// d'environnement (.env) ; les constantes ci-dessous ne changent que si l'organisation diffère.
const env = import.meta.env ?? {};

export const config = {
  url: env.VITE_SUPABASE_URL || '',
  key: env.VITE_SUPABASE_ANON_KEY || '',
  staffName: env.VITE_STAFF_NAME || 'Staff',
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
  'Paramètres': 'parametres', 'Mon profil': 'profil', 'Vie privée': 'vie-privee', 'Web developer': 'web-developer'
};
