// Carte « Apparence » (Paramètres) : choix des deux couleurs du site, avec propositions et retour au thème par défaut.
export function themeCard({ theme, presets, esc }) {
  return `<section class="card" id="theme-card"><div class="list-head"><div><h2>Apparence</h2><p class="subheading" style="margin-top:5px">Couleurs du site, partagées par tout le staff. Par défaut : le bleu et le feu de camp du badge des éclaireurs.</p></div></div>
  <div class="form-grid"><div><label for="theme-primary">Couleur principale (en-tête, titres, boutons)</label><input id="theme-primary" type="color" value="${esc(theme.primary)}"></div>
  <div><label for="theme-accent">Couleur d’accent (pastilles, soulignements)</label><input id="theme-accent" type="color" value="${esc(theme.accent)}"></div></div>
  <div class="page-actions" style="margin-top:12px">${presets.map((p, i) => `<button class="button secondary small" data-theme-preset="${i}">${esc(p.name)}</button>`).join('')}</div>
  <div class="page-actions" style="margin-top:12px"><button class="button" id="theme-save">Enregistrer les couleurs</button><button class="button secondary" id="theme-reset">Revenir au thème par défaut</button></div>
  <div class="notice" id="theme-notice" aria-live="polite"></div></section>`;
}
