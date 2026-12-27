// Page « Vie privée » : information, conservation, droits d'accès/effacement et journal d'audit.
export function privacyPage({ staffName, contact, retentionYears, scouts, season, esc }) {
  const options = scouts
    .slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'fr-BE'))
    .map(s => `<option value="${esc(s.id)}">${esc(s.name)} · ${esc(s.season || season)}</option>`).join('');
  const contactLine = contact
    ? `Contact pour exercer vos droits : <strong>${esc(contact)}</strong>.`
    : 'Aucun contact RGPD n’est configuré (variable <code>VITE_PRIVACY_CONTACT</code>).';
  return `<section class="card"><span class="eyebrow">Vie privée et RGPD</span><h2>Données personnelles</h2>
<p><strong>${esc(staffName)}</strong> traite des données de scouts, dont des mineurs (identité, date de naissance, coordonnées, coordonnées des parents, présences) pour organiser les activités. L’accès est réservé aux chefs approuvés. Chaque modification est journalisée (qui, quoi, quand — jamais le contenu).</p>
<p>La photo de profil d’un chef est facultative. Elle est réduite et débarrassée de ses métadonnées avant l’envoi, visible uniquement par les chefs, et chacun peut la retirer dans « Mon profil ».</p>
<p>Si tu actives les notifications, l’adresse technique de ton appareil (fournie par ton navigateur) est conservée pour t’envoyer les alertes du staff ; tu peux la supprimer à tout moment dans « Mon profil », et elle disparaît avec ton compte.</p>
<p>${contactLine}</p></section>
<section class="card"><h3>Droits d’une personne</h3>
<p>Droit d’accès (export JSON) et droit à l’effacement. L’effacement supprime la fiche et tout ce qui y est rattaché (parents, présences, historique).</p>
<div class="page-actions"><select class="field" id="gdpr-scout" aria-label="Scout concerné"><option value="">Choisir un scout…</option>${options}</select>
<button class="button secondary" id="gdpr-export">Exporter (JSON)</button><button class="button danger" id="gdpr-erase">Effacer</button></div>
<div class="notice" id="gdpr-notice" aria-live="polite"></div></section>
<section class="card"><h3>Durée de conservation</h3>
<p>Les fiches dont la dernière saison date de plus de <strong>${esc(retentionYears)} an(s)</strong> sont à supprimer. Rien n’est supprimé automatiquement : vérifie d’abord le nombre concerné.</p>
<div class="page-actions"><button class="button secondary" id="gdpr-purge-check">Compter les fiches expirées</button><button class="button danger" id="gdpr-purge-apply" hidden>Supprimer les fiches expirées</button></div>
<div class="notice" id="gdpr-purge-notice" aria-live="polite"></div></section>
<section class="card" data-fold-default="closed"><h3>Journal d’audit (50 derniers événements)</h3><div id="audit-rows" class="empty">Chargement…</div></section>`;
}
