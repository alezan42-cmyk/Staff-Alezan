// Lecture d'un export Google Contacts (CSV) et rattachement aux scouts. Tout se passe dans le navigateur :
// rien n'est envoyé tant que l'utilisateur n'a pas validé l'aperçu.
import { parseCsvMatrix } from './csv.js';

const fold = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const clean = value => String(value || '').replace(/[​-‍﻿]/g, '').trim();
const STOP_WORDS = new Set(['de', 'du', 'des', 'la', 'le', 'van', 'von', 'der', 'den', 'et', 'di', 'da']);
const EMAIL = /^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/;

const words = value => fold(value).replace(/\(.*?\)/g, ' ').split(/[^a-z0-9]+/).filter(Boolean);
const keyWords = value => words(value).filter(word => word.length >= 3 && !STOP_WORDS.has(word));
// Dans « CAPELLE Valentina (maman) », le nom de famille est écrit en MAJUSCULES : on évite ainsi de confondre un prénom avec le nom d'un autre scout.
function surnameWords(name) {
  const tokens = clean(name).replace(/\(.*?\)/g, ' ').split(/\s+/).filter(Boolean);
  const upper = tokens.filter(token => /[A-Za-zÀ-ÿ]{2,}/.test(token) && token === token.toLocaleUpperCase('fr-BE'));
  return new Set(keyWords((upper.length ? upper : tokens).join(' ')));
}

export function contactRelationship(name) {
  const text = fold(name);
  if (/\b(maman|mere|mama|mom|mamy)\b/.test(text)) return 'maman';
  if (/\b(papa|pere|dad|papy)\b/.test(text)) return 'papa';
  return 'np';
}

// Nom affiché sans l'indication « (maman) », « (papa 2) »…
export const contactDisplayName = name => clean(name).replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();

export function parseGoogleContacts(text) {
  const matrix = parseCsvMatrix(text);
  if (matrix.length < 2) throw new Error('Le CSV ne contient aucun contact.');
  const headers = matrix[0].map(header => fold(clean(header)).replace(/\s+/g, ' '));
  const index = name => headers.indexOf(name);
  const emailColumns = headers.map((header, i) => (/^e-?mail \d+ - value$/.test(header) ? i : -1)).filter(i => i >= 0);
  if (!emailColumns.length || index('labels') < 0) throw new Error('Ce fichier ne ressemble pas à un export Google Contacts (colonnes « Labels » et « E-mail 1 - Value » attendues).');
  const nameColumns = ['first name', 'middle name', 'last name'].map(index).filter(i => i >= 0);
  const contacts = [];
  matrix.slice(1).forEach((row, i) => {
    const name = clean(nameColumns.map(c => row[c]).filter(Boolean).join(' ')) || clean(row[index('file as')]);
    const labels = clean(row[index('labels')]).split(':::').map(label => fold(label.trim())).filter(Boolean);
    const emails = emailColumns.flatMap(c => String(row[c] || '').split(/[;\s]+/)).map(clean).filter(email => EMAIL.test(email));
    contacts.push({ line: i + 2, name, labels, emails: emails.map(email => email.toLowerCase()), hasEmail: emails.length > 0 });
  });
  return contacts;
}

// Rattache un contact aux scouts : d'abord par totem exact, sinon par nom de famille (frères et sœurs inclus).
export function matchScouts(contact, scouts) {
  const fullName = fold(contactDisplayName(contact.name)).trim();
  const byTotem = scouts.filter(scout => scout.totem && fold(scout.totem).trim() === fullName);
  if (byTotem.length) return { scouts: byTotem, reason: 'totem' };
  const contactWords = surnameWords(contact.name);
  if (!contactWords.size) return { scouts: [], reason: 'none' };
  const bySurname = scouts.filter(scout => {
    const lastWords = keyWords(scout.last_name);
    return lastWords.length > 0 && lastWords.every(word => contactWords.has(word));
  });
  // Un contact « VIELVOYE CROUFER » doit aussi retrouver un scout « Vielvoye » : on teste l'inclusion dans les deux sens.
  const loose = bySurname.length ? bySurname : scouts.filter(scout => {
    const lastWords = keyWords(scout.last_name);
    return lastWords.length > 0 && lastWords.some(word => contactWords.has(word));
  });
  return loose.length ? { scouts: loose, reason: 'nom' } : { scouts: [], reason: 'none' };
}

// Construit l'aperçu : un élément par adresse (dédupliquée), avec type papa/maman/NP et scouts proposés.
export function buildContactPreview(contacts, scouts, { label } = {}) {
  const wanted = label ? fold(label) : null;
  const seen = new Set();
  const items = [], skipped = { otherSeason: 0, noEmail: 0, duplicate: 0, staff: 0 };
  for (const contact of contacts) {
    if (wanted && !contact.labels.includes(wanted)) { skipped.otherSeason++; continue; }
    if (!contact.hasEmail) { skipped.noEmail++; continue; }
    if (/(^|[\s-])chef\s*$/i.test(contactDisplayName(contact.name))) { skipped.staff++; continue; } // adresse d'un chef : vient du site, pas du listing parents
    const match = matchScouts(contact, scouts);
    for (const email of contact.emails) {
      if (seen.has(email)) { skipped.duplicate++; continue; }
      seen.add(email);
      items.push({ line: contact.line, name: contactDisplayName(contact.name), email, relationship: contactRelationship(contact.name), scoutIds: match.scouts.map(scout => scout.id), reason: match.reason });
    }
  }
  return { items, skipped };
}

// Lignes à écrire dans parent_contacts : un contact × chaque scout rattaché.
export function toParentContactRows(items, season, userId) {
  return items.flatMap(item => item.scoutIds.map(scoutId => ({
    scout_id: scoutId, season, parent_name: item.name || item.email.split('@')[0], email: item.email,
    relationship: item.relationship, created_by: userId
  })));
}
