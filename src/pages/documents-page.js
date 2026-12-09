import { esc } from '../lib/escape-html.js';
import { scoutTable } from './patrols-page.js';

export function documentsPage({ drive, catalog, scouts }) {
  return `${drive}${catalog}${scouts}`;
}

export function scoutRegisterPage({ scouts = [], patrols = [], esc }) {
  return `<section class="card scout-register"><div class="list-head"><div><h2>Listing des scouts</h2><p class="subheading" style="margin-top:5px">Même listing que dans Patrouilles, pour garder une seule référence aux données.</p></div></div>${scoutTable(scouts, patrols, esc, { filters: true })}</section>`;
}
