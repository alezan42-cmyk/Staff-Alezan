// Thème du site. Par défaut : couleurs du badge des éclaireurs (Les Scouts) : bleu profond + orange feu de camp.
// Chaque staff peut les changer dans Paramètres › Apparence (réglage enregistré en base, clé « theme »)
// ou fixer ses valeurs par défaut ici / via VITE_THEME_PRIMARY et VITE_THEME_ACCENT.
const env = import.meta.env ?? {};

export const DEFAULT_THEME = {
  primary: env.VITE_THEME_PRIMARY || '#173f82', // bleu : en-tête, titres, boutons
  accent: env.VITE_THEME_ACCENT || '#f28c28'    // orange feu de camp : pastilles, soulignements, accents
};

// Propositions rapides affichées dans Paramètres › Apparence.
export const THEME_PRESETS = [
  { name: 'Éclaireurs (bleu + feu de camp)', primary: '#173f82', accent: '#f28c28' },
  { name: 'Vert forêt (ancien thème)', primary: '#173d35', accent: '#d8e86c' },
  { name: 'Bordeaux + or', primary: '#6b1f2e', accent: '#e8b923' }
];

export const THEME_STORAGE_KEY = 'staff-theme';
export const THEME_SETTING_KEY = 'theme';

// Logo et photo d'en-tête (bucket Storage privé « branding », réglage app_settings « branding »).
export const BRANDING = {
  // Logo par défaut, visible aussi avant la connexion. Pour un autre staff : remplace public/logo.svg (complet) et
  // public/logo-mark.svg (version simplifiée pour les petites tailles), plus les icônes public/app-icon-*.png.
  // VITE_STAFF_LOGO="" et VITE_STAFF_LOGO_MARK="" : pas de logo, la première lettre du nom est affichée.
  // Un logo envoyé dans Paramètres › Apparence passe devant celui-ci une fois connecté.
  defaultLogo: env.VITE_STAFF_LOGO ?? 'logo.svg',
  defaultMark: env.VITE_STAFF_LOGO_MARK ?? 'logo-mark.svg',
  bucket: 'branding',
  settingKey: 'branding',
  logoMaxPx: 256,     // le logo est redimensionné (PNG, transparence conservée)
  heroMaxPx: 1920,    // la photo est redimensionnée (JPEG) : plus légère, métadonnées EXIF/GPS supprimées
  heroQuality: 0.82,
  signedUrlSeconds: 3600
};
