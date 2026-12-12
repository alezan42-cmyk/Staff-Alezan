// Défi vélo « ALEZAN 42 » (site vélo, autre projet Supabase). Valeurs PUBLIQUES (clé publishable = celle du widget public).
// Pour un autre staff : change ces valeurs (ou les variables VITE_CYCLING_*). Vide = carte masquée.
const env = import.meta.env ?? {};

export const CYCLING = {
  supabaseUrl: env.VITE_CYCLING_URL ?? 'https://civblymnwigeayfecujp.supabase.co',
  publishableKey: env.VITE_CYCLING_KEY ?? 'sb_publishable_Rs7_eLIv_g7FcK2R1Hz8cw_rc6qLJfs',
  siteUrl: env.VITE_CYCLING_SITE ?? 'https://alezan42-cycling.lesscoutsdemoustier.be',
  title: 'Défi vélo ALEZAN 42',
  validationFunction: 'staff-validate-km', // Edge Function du site vélo (vérifie la permission « cycling_validation »)
  permission: 'cycling_validation',
  roleSlug: 'site',                        // page de rôle qui contient la validation
  topN: 5
};
