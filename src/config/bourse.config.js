// Bourse des patrouilles : tous les réglages du jeu sont ici (autre staff / autre année : modifie seulement ce fichier).
export const BOURSE = {
  title: 'La bourse des patrouilles',
  // Une action par section : id (3 lettres), nom affiché, cours d'ouverture (€), couleur.
  stocks: [
    { id: 'ALZ', name: 'Alezan', price: 100, color: '#176b4a' },
    { id: 'BAL', name: 'Baladins', price: 80, color: '#d28d2f' },
    { id: 'LVT', name: 'Louveteaux', price: 120, color: '#6279a8' },
    { id: 'PIO', name: 'Pionniers', price: 60, color: '#bd5648' }
  ],
  // Patrouilles proposées au départ (renommables dans le jeu) et leurs couleurs.
  teamNames: ['Cougars', 'Jaguars', 'Bisons', 'Condors', 'Faucons', 'Lynx', 'Gazelles', 'Girafes', 'Marmottes'],
  teamColors: ['#176b4a', '#d28d2f', '#6279a8', '#bd5648', '#8e6ab3', '#4296a0', '#bc7750', '#748e44', '#cc6688'],
  startBudget: 1000,          // liquidités de départ par patrouille (€)
  marketStepPct: 4,           // boutons « + / − »
  randomMovesPct: [-10, -6, -3, 3, 6, 10],
  shockRangePct: 8,           // choc de marché : variation aléatoire de −X % à +X %
  impactPctPer100Eur: 1,      // un achat / une vente fait varier le cours de X % par 100 € échangés…
  maxImpactPct: 10,           // …plafonné à X % par transaction
  historyMax: 40,             // nombre de points gardés pour la courbe
  undoMax: 25,
  logMax: 50,
  storageKey: 'alz-scout-v4'  // sauvegarde locale du navigateur (aucune donnée personnelle)
};
