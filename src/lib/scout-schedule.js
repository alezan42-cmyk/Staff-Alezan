// Abonnement agenda des scouts : même jeton secret que le partage, servi par la fonction Edge calendar-feed.
// Le calendrier ne contient que : type, dates, heure, lieu et note pour les scouts.
export function scoutFeedUrl(baseUrl, token) {
  return `${baseUrl}/functions/v1/calendar-feed?token=${encodeURIComponent(token)}&audience=scouts`;
}
// iPhone / Mac : le schéma webcal:// propose « S'abonner » (https:// n'importerait les événements qu'une seule fois).
export const toWebcal = url => url.replace(/^https?:/, 'webcal:');
