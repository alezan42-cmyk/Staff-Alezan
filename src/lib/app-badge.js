// Pastille chiffrée sur l'icône de l'application installée : nombre de tâches en retard ou urgentes, aucun autre détail.
export function setAppBadge(count) {
  try { (count ? navigator.setAppBadge?.(count) : navigator.clearAppBadge?.())?.catch?.(() => {}); } catch { /* non pris en charge */ }
}
