// Adresses e-mail des parents, rattachées aux scouts via public.parent_contacts (une ligne par adresse et par scout, avec un type).
// Types : maman, papa, np (non précisé). Un parent peut avoir plusieurs adresses. Les anciennes colonnes
// scouts.parent_email_1/2 ne servent plus que de repli pour les archives (fiches d'une saison passée).
export const PARENT_KIND_ORDER = ['maman', 'papa', 'np'];
const EMAIL = /^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/;

// « a@x.be ; b@x.be, c@x.be » → ['a@x.be','b@x.be','c@x.be'] (valides, en minuscules, sans doublon).
export function parseEmailList(text) {
  const seen = new Set();
  for (const part of String(text || '').split(/[;,\s]+/)) { const email = part.trim().toLowerCase(); if (EMAIL.test(email)) seen.add(email); }
  return [...seen];
}

const normalizeKind = kind => (PARENT_KIND_ORDER.includes(kind) ? kind : 'np');

// Adresses d'un scout (ou d'un chef : son id est alors celui de staff_contacts), classées. Un même e-mail n'apparaît qu'une fois : le classement papa/maman l'emporte sur « np ».
// Repli sur les anciennes colonnes parent_email_1/2 (toujours « np ») pour les archives et les saisons non chargées.
export function parentsForScout(scout, contacts = [], { loadedSeasons = null } = {}) {
  const groups = { maman: [], papa: [], np: [] }, kinds = new Map();
  const add = (email, kind) => {
    const key = email.toLowerCase(), known = kinds.get(key);
    if (known === undefined) { kinds.set(key, kind); return; }
    if (known === 'np' && kind !== 'np') kinds.set(key, kind);
  };
  for (const contact of contacts || []) if ((contact.scout_id || contact.staff_contact_id) === scout.id && contact.season === scout.season) for (const email of parseEmailList(contact.email)) add(email, normalizeKind(contact.relationship));
  const useLegacy = scout.snapshot || (loadedSeasons && !loadedSeasons.includes(scout.season));
  if (useLegacy) for (const email of parseEmailList(`${scout.parent_email_1 || ''} ${scout.parent_email_2 || ''}`)) add(email, 'np');
  for (const [email, kind] of kinds) groups[kind].push(email);
  return groups;
}

// Ce qu'il faut écrire pour passer de l'existant (lignes parent_contacts du scout) à la saisie {maman:[…], papa:[…], np:[…]} :
// lignes à ajouter, lignes dont le type change (le nom du contact est conservé) et lignes à supprimer.
export function diffParentEmails(existing, desired) {
  const wanted = new Map();
  for (const kind of PARENT_KIND_ORDER) for (const email of parseEmailList((desired[kind] || []).join(' '))) if (!wanted.has(email)) wanted.set(email, kind);
  const inserts = [], updates = [], deletes = [], kept = new Set();
  for (const row of existing || []) {
    const email = String(row.email || '').toLowerCase();
    if (!wanted.has(email) || kept.has(email)) { deletes.push(row.id); continue; }
    kept.add(email);
    if (normalizeKind(row.relationship) !== wanted.get(email)) updates.push({ id: row.id, relationship: wanted.get(email) });
  }
  for (const [email, relationship] of wanted) if (!kept.has(email)) inserts.push({ email, relationship });
  return { inserts, updates, deletes };
}

// Toutes les adresses à copier, éventuellement filtrées par type (« all », « maman », « papa », « np »).
export function collectParentEmails(scouts, contacts = [], { kind = 'all' } = {}) {
  const found = new Map();
  for (const scout of scouts || []) {
    const groups = parentsForScout(scout, contacts);
    for (const k of PARENT_KIND_ORDER) for (const email of groups[k]) if (!found.has(email) || found.get(email) === 'np') found.set(email, k);
  }
  return [...found].filter(([, k]) => kind === 'all' || k === kind).map(([email]) => email);
}
