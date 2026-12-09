import { esc } from '../lib/escape-html.js';

export function profilePage({ description, season, formMarkup }) {
  return `<section class="card profile-card"><div class="list-head"><div><h2>Mon profil staff</h2><p class="subheading" style="margin-top:6px">${esc(description)}</p></div><span class="tag">${esc(season)}</span></div>${formMarkup}</section>`;
}
