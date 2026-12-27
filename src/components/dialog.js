// Fenêtre modale légère partagée par les pages de rôle (mêmes styles .modal que le reste du site).
// onSave(values) reçoit les champs du formulaire ; une erreur levée s'affiche dans la fenêtre.
import { esc } from '../lib/escape-html.js';
import { linkLabels } from '../lib/form-labels.js';

export function openDialog({ title, fields, onSave, onDone = () => {}, submit = 'Enregistrer' }) {
  const backdrop = document.createElement('div'), previousFocus = document.activeElement;
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `<form class="modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><h2 id="dialog-title">${esc(title)}</h2><div class="form-grid">${fields}</div><div class="notice" data-modal-error role="alert"></div><div class="modal-actions"><button type="button" class="button secondary" data-cancel>Annuler</button><button class="button">${esc(submit)}</button></div></form>`;
  linkLabels(backdrop);
  document.body.append(backdrop);
  const close = () => { document.removeEventListener('keydown', onKey); backdrop.remove(); if (previousFocus?.isConnected) previousFocus.focus?.(); };
  const onKey = event => { if (event.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  backdrop.querySelector('[data-cancel]').onclick = close;
  backdrop.onclick = event => { if (event.target === backdrop) close(); };
  backdrop.querySelector('input:not([type=radio]),textarea,select')?.focus();
  backdrop.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const button = event.target.querySelector('.modal-actions .button:not(.secondary)');
    button.disabled = true;
    try { await onSave(Object.fromEntries(new FormData(event.target))); close(); await onDone(); }
    catch (error) { backdrop.querySelector('[data-modal-error]').textContent = error.message || 'Enregistrement impossible.'; button.disabled = false; }
  };
}
