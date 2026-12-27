import { esc } from '../lib/escape-html.js';
import { icon } from '../components/icons.js';
import { WELCOME, PASSWORD_MIN } from '../config/onboarding.config.js';

// Première visite sur cet appareil : le logo, une phrase, deux choix.
export function welcomePage({ staffName, logo }) {
  return `<section class="login-wrap"><div class="hello"><div class="hello-logo">${logo}</div><h1>Le staff ${esc(staffName)}</h1><p>${esc(WELCOME.tagline)}</p><div class="hello-actions"><button type="button" class="button" data-start="login">Se connecter</button><button type="button" class="button secondary" data-start="signup">Créer un compte</button></div><p class="hello-note">${icon('lock', 16)}Réservé aux chefs</p></div></section>`;
}

export function authPage({ staffName, season, message = '', configured, logo = '' }) {
  return `<section class="login-wrap"><div class="login-card">${logo ? `<div class="login-logo">${logo}</div>` : ''}<span class="eyebrow">${esc(staffName)}${season ? ` · ${esc(season)}` : ''}</span><h1 id="auth-title">Connexion</h1><p id="auth-intro">Retrouve les tâches, le calendrier et les documents du staff.</p><div class="segmented auth-tabs" role="group" aria-label="Connexion ou inscription"><button type="button" data-auth-mode="login" aria-pressed="true">Connexion</button><button type="button" data-auth-mode="signup" aria-pressed="false">Créer un compte</button></div><form id="login-form"><label for="email">Adresse e-mail</label><input class="field" id="email" type="email" inputmode="email" autocomplete="username" spellcheck="false" autocapitalize="none" required><label for="display-name" id="display-name-label" hidden>Nom affiché</label><input class="field" id="display-name" autocomplete="name" hidden><label for="staff-code" id="staff-code-label" hidden>Code du staff</label><input class="field" id="staff-code" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="staff-code-hint" hidden><small class="field-hint" id="staff-code-hint" hidden>Demande-le à un chef. Sans code, un chef devra valider ton inscription.</small><label for="password">Mot de passe</label><div class="password-row"><input class="field" id="password" type="password" autocomplete="current-password" minlength="${PASSWORD_MIN}" aria-describedby="password-hint" required><button type="button" class="icon-button" id="password-toggle" aria-pressed="false" aria-label="Afficher le mot de passe" title="Afficher le mot de passe">${icon('eye', 20)}</button></div><small class="field-hint" id="password-hint" hidden>${PASSWORD_MIN} caractères minimum</small><button class="button" id="auth-submit" type="submit">Se connecter</button><div class="notice" id="login-notice" role="status">${esc(message)}</div><button class="text-button" id="forgot-password" type="button">Mot de passe oublié ?</button></form>${!configured ? '<div class="setup">Supabase n’est pas encore configuré. Renseigne <b>VITE_SUPABASE_URL</b> et <b>VITE_SUPABASE_ANON_KEY</b> dans un fichier .env.local pour activer la connexion.</div>' : '<p class="auth-pending-note">Accès réservé aux chefs. Ce portail contient des données personnelles : n’enregistre pas ton mot de passe sur un appareil partagé.</p>'}</div></section>`;
}

export function bindPasswordField(root) {
  const input = root.querySelector('#password'), toggle = root.querySelector('#password-toggle'), hint = root.querySelector('#password-hint');
  toggle.onclick = () => {
    const visible = input.type === 'password', label = visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe';
    input.type = visible ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(visible)); toggle.setAttribute('aria-label', label); toggle.title = label;
  };
  input.addEventListener('input', () => hint.classList.toggle('is-ok', input.value.length >= PASSWORD_MIN));
}
