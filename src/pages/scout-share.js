import { scoutFeedUrl, toWebcal } from '../lib/scout-schedule.js';

// Carte « Agenda des scouts » : lien d'abonnement calendrier à envoyer aux scouts (aucune page, aucune connexion).
export function scoutShareMarkup() {
  return `<details class="card feed-card" id="scout-share-card"><summary><strong>Agenda des scouts</strong> <span class="muted">lien à envoyer, sans connexion</span></summary>
<div class="feed-body">
<p>Les scouts (et leurs parents) s’abonnent avec un lien et reçoivent les événements cochés <em>« Pour les scouts »</em> directement dans leur agenda : type, date, heure, lieu et note, rien d’autre.</p>
<div class="page-actions"><button type="button" class="button" id="scout-copy-apple" disabled>Copier le lien iPhone / Mac</button><button type="button" class="button secondary" id="scout-copy-google" disabled>Copier le lien Google / Outlook</button><button type="button" class="button secondary" id="scout-share-rotate" disabled>Régénérer le lien</button></div>
<p class="muted"><small><strong>iPhone / Mac :</strong> ouvrir le lien, puis « S’abonner ». <strong>Google Agenda :</strong> Autres agendas → À partir de l’URL → coller le lien. Toute personne qui a le lien voit ces informations : s’il circule trop, régénère-le (l’ancien cesse de fonctionner, les scouts doivent se réabonner).</small></p>
<div class="notice" id="scout-share-notice" aria-live="polite"></div></div></details>`;
}

export function bindScoutShare({ supabase, baseUrl }) {
  const card = document.querySelector('#scout-share-card');
  if (!card) return;
  const apple = card.querySelector('#scout-copy-apple'), google = card.querySelector('#scout-copy-google'), rotate = card.querySelector('#scout-share-rotate'), notice = card.querySelector('#scout-share-notice');
  let url = '', loaded = false;
  const show = token => { url = scoutFeedUrl(baseUrl, token); apple.disabled = google.disabled = rotate.disabled = false; };
  const copy = async (text, done) => {
    try { await navigator.clipboard.writeText(text); notice.textContent = done; }
    catch { notice.textContent = text; }
  };
  card.addEventListener('toggle', async () => {
    if (!card.open || loaded) return;
    loaded = true;
    const { data, error } = await supabase.rpc('get_scout_share_token');
    if (error) { notice.textContent = error.message; loaded = false; return; }
    show(data);
  });
  apple.onclick = () => copy(toWebcal(url), 'Lien iPhone / Mac copié.');
  google.onclick = () => copy(url, 'Lien Google / Outlook copié.');
  rotate.onclick = async () => {
    if (!confirm('Régénérer le lien ? L’ancien lien cessera immédiatement de fonctionner : les scouts devront se réabonner.')) return;
    const { data, error } = await supabase.rpc('rotate_scout_share_token');
    if (error) { notice.textContent = error.message; return; }
    show(data);
    notice.textContent = 'Nouveau lien créé. Renvoie-le aux scouts : l’ancien ne marche plus.';
  };
}
