// Parcours d'un nouveau chef : une question par écran. Chaque étape est enregistrée tout de suite ;
// quitter en route ne perd donc rien (la carte « Tes premiers pas » de l'accueil prend le relais).
import { esc } from '../lib/escape-html.js';
import { icon } from '../components/icons.js';
import { WELCOME } from '../config/onboarding.config.js';

// Étapes utiles pour cette personne et cet appareil.
export const flowSteps = ({ canNotify, roles }) => ['welcome', 'identity', 'season', ...(roles.length ? ['roles'] : []), ...(canNotify ? ['notify'] : []), 'finish'];

export function identityErrors(values) {
  return ['first_name', 'last_name', 'totem'].filter(key => !String(values[key] || '').trim());
}

const choice = (name, value, label, hint = '', checked = false) => `<label class="choice"><input type="checkbox" name="${name}" value="${esc(value)}"${checked ? ' checked' : ''}><span><strong>${esc(label)}</strong>${hint ? `<small>${esc(hint)}</small>` : ''}</span></label>`;
const field = (name, label, value, extra = '') => `<label class="flow-field"><span>${label}</span><input class="field" name="${name}" value="${esc(value || '')}" ${extra}></label>`;

function stepMarkup(step, { staffName, logo, profile, seasons, roles }) {
  if (step === 'welcome') return `<div class="flow-logo">${logo}</div><h2>Bienvenue dans le staff ${esc(staffName)}</h2><p>Quelques questions pour préparer ton espace. Une minute suffit, et tout reste modifiable dans ton profil.</p>`;
  if (step === 'identity') return `<h2>Comment t’appelles-tu ?</h2><p>Les autres chefs te reconnaîtront à ton totem.</p><div class="flow-fields">${field('totem', 'Totem', profile.totem, 'autocomplete="off" required')}${field('first_name', 'Prénom', profile.first_name, 'autocomplete="given-name" required')}${field('last_name', 'Nom', profile.last_name, 'autocomplete="family-name" required')}${field('contact', 'Téléphone (facultatif)', profile.contact, 'type="tel" autocomplete="tel"')}</div><p class="flow-note">${icon('lock', 16)}Visible uniquement par les chefs du staff.</p>`;
  if (step === 'season') return `<h2>Quand fais-tu partie du staff ?</h2><p>Choisis une ou deux saisons.</p><div class="choices">${seasons.map((season, i) => choice('season', season, season, i ? 'Saison prochaine' : 'Saison en cours', i === 0)).join('')}</div>`;
  if (step === 'roles') return `<h2>De quoi t’occupes-tu ?</h2><p>Chaque rôle ouvre sa propre page. Tu peux en prendre plusieurs, ou choisir plus tard.</p><div class="choices">${roles.map(role => choice('role', role.id, role.name, role.owners || 'Personne pour l’instant', role.mine)).join('')}</div>`;
  if (step === 'notify') return `<div class="flow-art">${icon('bell', 64)}</div><h2>Être prévenu au bon moment</h2><p>Une notification quand le programme d’une réunion est posté. Rien d’autre, et tu peux l’arrêter dans ton profil.</p>`;
  return `<h2>Tout est prêt</h2><p>Trois choses à savoir pour commencer.</p><div class="flow-cards">${WELCOME.finish.map(([name, title, text, view]) => `<button type="button" class="flow-card" data-finish="${esc(view)}"><span class="icon-tile">${icon(name, 24)}</span><span><strong>${esc(title)}</strong><small>${esc(text)}</small></span></button>`).join('')}</div>`;
}

const LABELS = { welcome: 'Commencer', notify: 'Me prévenir', finish: 'Aller à l’accueil' };
const SKIP = { roles: 'Plus tard', notify: 'Pas maintenant' };

// save : { identity(values), seasons(liste), roles(ids, saisons), notify() } ; une erreur levée s'affiche dans l'écran.
export function openWelcomeFlow({ staffName, logo, profile, seasons, roles, canNotify, save, onLogout, onDone }) {
  if (document.querySelector('.flow')) return;
  const steps = flowSteps({ canNotify, roles }), answers = { seasons: [seasons[0]] };
  const dialog = document.createElement('dialog');
  dialog.className = 'flow';
  dialog.setAttribute('aria-labelledby', 'flow-title');
  document.body.append(dialog);
  let index = 0;
  const finish = view => { dialog.close(); dialog.remove(); onDone(view); };
  const show = () => {
    const step = steps[index], dots = steps.length - 1;
    dialog.innerHTML = `<form class="flow-screen is-${step}" novalidate><header>${index && step !== 'finish' ? `<button type="button" class="round-button flow-back" data-back aria-label="Étape précédente">${icon('chevron', 20)}</button>` : '<span></span>'}<div class="flow-dots" role="img" aria-label="Étape ${index + 1} sur ${steps.length}">${Array.from({ length: dots + 1 }, (_, i) => `<i class="${i <= index ? 'on' : ''}"></i>`).join('')}</div>${SKIP[step] ? `<button type="button" class="text-button" data-skip>${SKIP[step]}</button>` : step === 'welcome' ? '<button type="button" class="text-button" data-logout>Se déconnecter</button>' : '<span></span>'}</header><div class="flow-body">${stepMarkup(step, { staffName, logo, profile, seasons, roles })}<p class="notice" role="alert"></p></div><footer><button class="button">${LABELS[step] || 'Continuer'}</button></footer></form>`;
    const title = dialog.querySelector('h2'), form = dialog.querySelector('form'), notice = dialog.querySelector('.notice');
    title.id = 'flow-title'; title.tabIndex = -1; title.focus({ preventScroll: true });
    if (step === 'season' && answers.saved) form.querySelectorAll('[name=season]').forEach(box => { box.checked = answers.seasons.includes(box.value); });
    const next = () => { index += 1; show(); };
    dialog.querySelector('[data-back]')?.addEventListener('click', () => { index -= 1; show(); });
    dialog.querySelector('[data-skip]')?.addEventListener('click', next);
    dialog.querySelector('[data-logout]')?.addEventListener('click', () => { dialog.close(); dialog.remove(); onLogout(); });
    dialog.querySelectorAll('[data-finish]').forEach(card => { card.onclick = () => finish(card.dataset.finish); });
    form.oninput = event => { event.target.removeAttribute('aria-invalid'); notice.textContent = ''; };
    form.onsubmit = async event => {
      event.preventDefault();
      if (step === 'finish') return finish('Accueil');
      if (step === 'welcome') return next();
      const data = new FormData(form), button = form.querySelector('footer .button');
      notice.textContent = ''; button.disabled = true;
      try {
        if (step === 'identity') {
          const values = Object.fromEntries(data), missing = identityErrors(values);
          form.querySelectorAll('input').forEach(input => input.setAttribute('aria-invalid', String(missing.includes(input.name))));
          if (missing.length) { form.elements[missing.includes('totem') ? 'totem' : missing[0]].focus(); throw new Error('Il manque ton totem, ton prénom ou ton nom.'); }
          await save.identity(values); Object.assign(profile, values);
        } else if (step === 'season') {
          answers.seasons = data.getAll('season').map(String);
          if (!answers.seasons.length) throw new Error('Choisis au moins une saison.');
          await save.seasons(answers.seasons); answers.saved = true;
        } else if (step === 'roles') {
          const ids = data.getAll('role').map(String);
          await save.roles(ids, answers.seasons);
          roles.forEach(role => { role.mine = ids.includes(role.id); });
        } else if (step === 'notify') await save.notify();
        next();
      } catch (error) { notice.textContent = error.message || 'Enregistrement impossible. Réessaie.'; button.disabled = false; }
    };
  };
  dialog.addEventListener('cancel', event => event.preventDefault());
  dialog.showModal();
  show();
}
