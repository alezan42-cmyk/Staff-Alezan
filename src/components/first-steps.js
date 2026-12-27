import { esc } from '../lib/escape-html.js';

export function firstStepsMarkup(steps) {
  const done = steps.filter(step => step.done).length;
  if (done === steps.length) return '';
  const next = steps.find(step => !step.done);
  return `<section class="card first-steps" aria-labelledby="first-steps-title"><div class="card-title"><h2 id="first-steps-title">Tes premiers pas</h2><span class="tag">${done} / ${steps.length}</span></div><ol>${steps.map(step => `<li class="${step.done ? 'is-done' : ''}"><span class="step-state ${step.done ? 'done' : ''}" aria-hidden="true">${step.done ? '✓' : ''}</span><div><strong>${esc(step.label)}</strong><span>${step.done ? 'Fait' : esc(step.hint)}</span></div>${step === next ? `<button type="button" class="button small" data-view="${esc(step.view)}">${esc(step.action)}</button>` : ''}</li>`).join('')}</ol></section>`;
}
