import { VIEW_PATHS } from './config/staff.config.js';

const byPath = Object.fromEntries(Object.entries(VIEW_PATHS).map(([view, path]) => [path, view]));

// vue interne -> hash (« role:<id> » devient « #/roles/<slug> »).
export function viewToHash(view, roles = []) {
  if (view.startsWith('tool:')) return `#/outils/${view.slice(5)}`;
  if (view.startsWith('camp:')) return `#/camp/${view.slice(5)}`;
  if (view.startsWith('role:')) {
    const role = roles.find(r => r.id === view.slice(5));
    return role ? `#/roles/${role.slug}` : '#/accueil';
  }
  return `#/${VIEW_PATHS[view] || 'accueil'}`;
}

// hash -> vue interne, ou null si l'adresse n'est pas une route (ex. jeton d'authentification).
export function hashToView(hash, roles = []) {
  const match = /^#\/([^/?]+)(?:\/([^/?]+))?/.exec(hash || '');
  if (!match) return null;
  if (match[1] === 'outils' && match[2]) return `tool:${match[2]}`;
  if (match[1] === 'camp') return match[2] ? `camp:${match[2]}` : 'Accueil';
  if (match[1] === 'roles') {
    const role = roles.find(r => r.slug === match[2]);
    return role ? `role:${role.id}` : 'Accueil';
  }
  return byPath[match[1]] || 'Accueil';
}

export function syncHash(view, roles) {
  const next = viewToHash(view, roles);
  if (location.hash !== next) history.pushState(null, '', next);
}

export function listenHash(onChange) {
  const handler = () => onChange();
  window.addEventListener('popstate', handler);
  window.addEventListener('hashchange', handler);
}
