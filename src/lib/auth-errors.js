// Messages de connexion en français, avec la marche à suivre (Supabase répond en anglais).
const RULES = [
  [/invalid login credentials/i, 'Adresse e-mail ou mot de passe incorrect. Vérifie les deux, ou utilise « Mot de passe oublié ? ».'],
  [/email not confirmed/i, 'Ton adresse n’est pas encore confirmée. Ouvre le lien reçu par e-mail (regarde aussi dans les indésirables), puis reconnecte-toi.'],
  [/already registered|already been registered/i, 'Un compte existe déjà avec cette adresse. Passe sur « Connexion ».'],
  [/password should be at least|weak password/i, 'Mot de passe trop faible. Choisis-en un plus long, avec des lettres et des chiffres.'],
  [/rate limit|too many requests|security purposes/i, 'Trop de tentatives. Attends quelques minutes avant de réessayer.'],
  [/invalid.*email|validate email/i, 'Cette adresse e-mail n’est pas valide. Vérifie-la.'],
  [/failed to fetch|network|load failed/i, 'Connexion au serveur impossible. Vérifie ton réseau, puis réessaie.']
];

export function authErrorMessage(error) {
  const text = String(error?.message || error || '');
  return RULES.find(([pattern]) => pattern.test(text))?.[1] || text || 'Une erreur est survenue. Réessaie.';
}
