import { esc } from '../lib/escape-html.js';

// En-tête commun des fenêtres : fermer à gauche, titre au centre, enregistrer à droite. Reste visible quand on fait défiler.
export const modalHead = (title, { id = 'modal-title', submit = 'Enregistrer' } = {}) => `<header class="modal-head"><button type="button" class="modal-close" data-cancel aria-label="Fermer sans enregistrer" title="Fermer"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button><h2 id="${id}">${esc(title)}</h2>${submit ? `<button class="button modal-save">${esc(submit)}</button>` : '<span class="modal-blank"></span>'}</header>`;
