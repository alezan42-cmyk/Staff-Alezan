import { presenceRolePage } from './presence-page.js';
import { communicationRolePage } from './communication-page.js';

const pages = new Map([
  ['présence', presenceRolePage],
  ['communication', communicationRolePage]
]);

export function roleSpecificPage(roleName) {
  return pages.get(String(roleName || '').trim().toLocaleLowerCase('fr-BE')) || null;
}
