import { shareUrl } from '../lib/scout-schedule.js';

// Carte « Lien pour les scouts » : page publique sans connexion, protégée par un lien secret.
export function scoutShareMarkup() {
  return `<details class="card feed-card" id="scout-share-card"><summary><strong>Lien pour les scouts</strong> <span class="muted">horaires sans connexion</span></summary>
<div class="feed-body">
<p>Envoie ce lien aux scouts et aux parents : ils voient les événements cochés <em>« Pour les scouts »</em> (type, date, heure, lieu, note), rien d’autre. Aucune connexion nécessaire.</p>
<div class="page-actions"><a class="button" id="scout-share-open" href="#" target="_blank" rel="noopener" aria-disabled="true">Ouvrir la page</a><button type="button" class="button secondary" id="scout-share-copy" disabled>Copier le lien</button><button type="button" class="button secondary" id="scout-share-rotate" disabled>Régénérer le lien</button></div>
<p class="muted"><small>Toute personne qui a le lien peut voir ces horaires. S’il circule trop, régénère-le : l’ancien lien cesse aussitôt de fonctionner et il faut renvoyer le nouveau.</small></p>
<div class="notice" id="scout-share-notice" aria-live="polite"></div></div></details>`;
}

export function bindScoutShare({ supabase }) {
  const card = document.querySelector('#scout-share-card');
  if (!card) return;
  const open = card.querySelector('#scout-share-open'), copy = card.querySelector('#scout-share-copy'), rotate = card.querySelector('#scout-share-rotate'), notice = card.querySelector('#scout-share-notice');
  let url = '', loaded = false;
  const show = token => {
    url = shareUrl(location.href, token);
    open.href = url; open.removeAttribute('aria-disabled');
    copy.disabled = rotate.disabled = false;
  };
  card.addEventListener('toggle', async () => {
    if (!card.open || loaded) return;
    loaded = true;
    const { data, error } = await supabase.rpc('get_scout_share_token');
    if (error) { notice.textContent = error.message; loaded = false; return; }
    show(data);
  });
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(url); notice.textContent = 'Lien copié.'; }
    catch { notice.textContent = url; }
  };
  rotate.onclick = async () => {
    if (!confirm('Régénérer le lien ? L’ancien lien cessera immédiatement de fonctionner.')) return;
    const { data, error } = await supabase.rpc('rotate_scout_share_token');
    if (error) { notice.textContent = error.message; return; }
    show(data);
    notice.textContent = 'Nouveau lien créé. Renvoie-le aux scouts : l’ancien ne marche plus.';
  };
}
