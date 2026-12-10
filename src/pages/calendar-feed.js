// Carte « Synchroniser avec mon agenda » : lien d'abonnement secret (webcal) pour iPhone, Google Agenda, Outlook.
export function feedCardMarkup() {
  return `<details class="card feed-card" id="feed-card"><summary><strong>Synchroniser avec mon agenda</strong> <span class="muted">iPhone, Google Agenda, Outlook</span></summary>
<div class="feed-body">
<p><strong>iPhone / iPad / Mac :</strong> touche <em>Ajouter à mon agenda</em>, puis <em>S’abonner</em>. Les nouvelles réunions apparaîtront toutes seules (mise à jour automatique par Apple, parfois avec un peu de retard).</p>
<p><strong>Google Agenda :</strong> Autres agendas → <em>À partir de l’URL</em> → colle le lien copié ci-dessous.</p>
<div class="page-actions"><a class="button" id="feed-subscribe" href="#" aria-disabled="true">Ajouter à mon agenda</a><button type="button" class="button secondary" id="feed-copy" disabled>Copier le lien</button><button type="button" class="button secondary" id="feed-rotate" disabled>Régénérer le lien</button></div>
<p class="muted"><small>Ce lien est le tien : il contient les événements de tout le staff et ceux qui te sont destinés personnellement. Ne le partage pas. S’il a fuité, régénère-le : l’ancien lien cesse de fonctionner et tu dois te réabonner. Il s’arrête tout seul si ton compte est supprimé.</small></p>
<div class="notice" id="feed-notice" aria-live="polite"></div></div></details>`;
}

export function bindCalendarFeed({ supabase, baseUrl }) {
  const card = document.querySelector('#feed-card');
  if (!card) return;
  const subscribe = card.querySelector('#feed-subscribe'), copy = card.querySelector('#feed-copy'), rotate = card.querySelector('#feed-rotate'), notice = card.querySelector('#feed-notice');
  let url = '';
  const show = token => {
    url = `${baseUrl}/functions/v1/calendar-feed?token=${encodeURIComponent(token)}`;
    subscribe.href = url.replace(/^https?:/, 'webcal:');
    subscribe.removeAttribute('aria-disabled');
    copy.disabled = rotate.disabled = false;
  };
  let loaded = false;
  card.addEventListener('toggle', async () => {
    if (!card.open || loaded) return;
    loaded = true;
    const { data, error } = await supabase.rpc('get_calendar_feed_token');
    if (error) { notice.textContent = error.message; loaded = false; return; }
    show(data);
  });
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(url); notice.textContent = 'Lien copié.'; }
    catch { notice.textContent = url; }
  };
  rotate.onclick = async () => {
    if (!confirm('Régénérer le lien ? L’ancien lien cessera immédiatement de fonctionner : tu devras te réabonner.')) return;
    const { data, error } = await supabase.rpc('rotate_calendar_feed_token');
    if (error) { notice.textContent = error.message; return; }
    show(data);
    notice.textContent = 'Nouveau lien créé. Les anciens abonnements ne se mettront plus à jour : réabonne-toi.';
  };
}
