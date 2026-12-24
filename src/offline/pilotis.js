// Page autonome du simulateur de pilotis : aucun compte, aucune connexion, un seul fichier HTML.
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-600.css';
import '@fontsource/dm-sans/latin-700.css';
import '../../styles.css';
import './pilotis.css';
import { PILOTIS } from '../config/pilotis.config.js';
import { renderPilotis, mountPilotis } from '../tools/pilotis.js';

const root = document.querySelector('#tool'), status = document.querySelector('#status'), online = location.protocol.startsWith('http');
document.title = PILOTIS.title;
document.querySelector('h1').textContent = PILOTIS.title;
// La même page sert à deux adresses : celle du staff (hors ligne) et celle des scouts, sans lien vers le site du staff.
const scouts = document.documentElement.hasAttribute('data-scouts'), page = scouts ? PILOTIS.scoutPage : PILOTIS.offlinePage;
root.innerHTML = renderPilotis({ offline: true, scouts });
mountPilotis(root, { scouts });

if (!online) status.textContent = 'Fichier local : fonctionne sans wifi';
else {
  if (!scouts) document.querySelector('#back').hidden = false;
  // Le service worker garde cette page (et rien d'autre du site) pour la rouvrir sans réseau.
  if ('serviceWorker' in navigator && 'caches' in window) {
    (async () => {
      await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const cached = await caches.match(`/${page}`) || await (await caches.open('pilotis-hors-ligne')).add(`/${page}`).then(() => true);
      if (cached) status.textContent = 'Prêt à fonctionner sans wifi';
    })().catch(() => { status.textContent = navigator.onLine ? 'Impossible de garder la page sur cet appareil : télécharge plutôt l’outil' : ''; });
  }
}
