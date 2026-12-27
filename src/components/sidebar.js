import { esc } from '../lib/escape-html.js';
import { icon } from './icons.js';
import { isCurrent } from '../lib/navigation.js';

const KEY = 'staff-menu';
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export function sidebarMarkup({ groups, activeView, href }) {
  return `<nav class="side-nav" aria-label="Menu principal">${groups.map(group => `<div class="side-group">${group.label ? `<p class="side-label">${esc(group.label)}</p>` : ''}${group.items.map(item => {
    const current = isCurrent(item.view, activeView);
    return `<a href="${esc(href(item.view))}" data-view="${esc(item.view)}" class="side-link" title="${esc(item.label)}"${current ? ' aria-current="page"' : ''}>${icon(item.icon, 20)}<span>${esc(item.label)}</span></a>`;
  }).join('')}</div>`).join('')}</nav><button type="button" class="side-link side-toggle" id="side-toggle">${icon('panel', 20)}<span></span></button>`;
}

// Menu réduit aux icônes : choix de la personne, sinon automatique sur petit écran et pour les outils qui ont besoin de place.
export function bindSidebar(root, { wide }) {
  const button = root.querySelector('#side-toggle');
  const apply = () => {
    const choice = saved(), compact = choice ? choice === 'compact' : wide || window.innerWidth < 1080;
    document.documentElement.classList.toggle('side-compact', compact);
    const label = compact ? 'Agrandir le menu' : 'Réduire le menu';
    button.title = label; button.querySelector('span').textContent = label; button.setAttribute('aria-expanded', String(!compact));
  };
  button.onclick = () => { const next = document.documentElement.classList.contains('side-compact') ? 'open' : 'compact'; try { localStorage.setItem(KEY, next); } catch { /* stockage indisponible */ } apply(); };
  apply();
  root.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
}
