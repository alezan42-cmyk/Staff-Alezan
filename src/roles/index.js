import { presenceRolePage } from './presence.js';
import { communicationRolePage } from './communication.js';
import { reseauxSociauxRolePage } from './reseau-sociaux.js';
import { siteRolePage } from './site.js';
import { intendanceRolePage } from './intendance.js';
import { materielRolePage } from './materiel.js';
import { photosRolePage } from './photos.js';
import { badgesRolePage } from './badges.js';
import { MATERIEL_ROLE_SLUG, PHOTOS_ROLE_SLUG, BADGES_ROLE_SLUG } from '../config/staff.config.js';

// Registre des pages propres à un rôle, indexé par le SLUG STABLE du rôle (staff_roles.slug).
// Renommer un rôle dans Paramètres ne change pas son slug : sa page reste associée.
// Pour ajouter une page de rôle : crée src/roles/<slug>.js puis ajoute une ligne ici.
const pages = new Map([
  ['presence', presenceRolePage],
  ['communication', communicationRolePage],
  ['intendance', intendanceRolePage],
  ['reseau-sociaux', reseauxSociauxRolePage],
  ['site', siteRolePage],
  [MATERIEL_ROLE_SLUG, materielRolePage],
  [PHOTOS_ROLE_SLUG, photosRolePage],
  [BADGES_ROLE_SLUG, badgesRolePage]
]);

export function roleSpecificPage(role) {
  return pages.get(role?.slug) || null;
}
