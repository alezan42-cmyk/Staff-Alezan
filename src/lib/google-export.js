// Export CSV au format Google Contacts : un contact par parent (ou groupe de parents) avec toutes ses adresses,
// nommé « NOM Prénom (Totem) - Maman » ; plusieurs enfants : « NOM Prénom1 (Totem1) et Prénom2 - Papa ».
// Étiquette Google : « Parents 20XX-20XX ». Tout est calculé dans le navigateur, le fichier est téléchargé tel quel.
import { PARENT_KIND_ORDER, parentsForScout } from './parent-emails.js';

const KIND_LABEL = { maman: 'Maman', papa: 'Papa', np: 'NP' };
const HEADER = ['First Name', 'Middle Name', 'Last Name', 'Phonetic First Name', 'Phonetic Middle Name', 'Phonetic Last Name', 'Name Prefix', 'Name Suffix', 'Nickname', 'File As', 'Organization Name', 'Organization Title', 'Organization Department', 'Birthday', 'Notes', 'Photo', 'Labels'];
const collator = new Intl.Collator('fr-BE', { sensitivity: 'base' });

const given = person => `${String(person.first_name || '').trim()}${person.totem ? ` (${String(person.totem).trim()})` : ''}`.trim();
const family = person => String(person.last_name || '').trim().toLocaleUpperCase('fr-BE');
const joinNames = list => (list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} et ${list[list.length - 1]}`);

// Nom de l'enfant ou des enfants : « DUPONT Anna (Loutre) et Paul », ou un nom complet par enfant si les noms de famille diffèrent.
export function childrenLabel(persons) {
  const sorted = [...persons].sort((a, b) => collator.compare(family(a), family(b)) || collator.compare(a.first_name || '', b.first_name || ''));
  const families = new Set(sorted.map(family));
  if (families.size === 1) return `${[...families][0]} ${joinNames(sorted.map(given))}`.trim();
  return joinNames(sorted.map(person => `${family(person)} ${given(person)}`.trim()));
}

// Regroupe les adresses : une adresse partagée par des frères et sœurs donne un seul contact ; les adresses d'un même type
// et des mêmes enfants sont réunies dans ce contact (E-mail 1, 2, 3…).
export function buildParentExport(persons, contacts, { includeOwnEmails = false } = {}) {
  const byEmail = new Map(); // adresse → { kind, ids:Set }
  for (const person of persons) {
    const groups = parentsForScout(person, contacts);
    for (const kind of PARENT_KIND_ORDER) for (const email of groups[kind]) {
      const entry = byEmail.get(email) || { kind, ids: new Set() };
      if (PARENT_KIND_ORDER.indexOf(kind) < PARENT_KIND_ORDER.indexOf(entry.kind)) entry.kind = kind;
      entry.ids.add(person.id);
      byEmail.set(email, entry);
    }
  }
  const grouped = new Map();
  for (const [email, entry] of byEmail) {
    const key = `${entry.kind}|${[...entry.ids].sort().join(',')}`;
    const group = grouped.get(key) || { kind: entry.kind, ids: [...entry.ids], emails: [] };
    group.emails.push(email);
    grouped.set(key, group);
  }
  const byId = new Map(persons.map(person => [person.id, person]));
  const rows = [...grouped.values()].map(group => ({ name: `${childrenLabel(group.ids.map(id => byId.get(id)))} - ${KIND_LABEL[group.kind]}`, emails: group.emails.sort() }));
  if (includeOwnEmails) {
    for (const person of persons.filter(item => item.isStaff && item.email)) rows.push({ name: `${childrenLabel([person])} - Chef`, emails: [String(person.email).trim().toLowerCase()] });
  }
  return rows.sort((a, b) => collator.compare(a.name, b.name));
}

const cell = value => (/[",\r\n]/.test(value) ? `"${String(value).replace(/"/g, '""')}"` : String(value));

export function serializeGoogleContacts(rows, label) {
  const emailCount = Math.max(1, ...rows.map(row => row.emails.length));
  const header = [...HEADER];
  for (let i = 1; i <= emailCount; i++) header.push(`E-mail ${i} - Label`, `E-mail ${i} - Value`);
  const lines = rows.map(row => {
    const values = [row.name, ...Array(HEADER.length - 2).fill(''), `${label} ::: * myContacts`];
    for (let i = 0; i < emailCount; i++) values.push(row.emails[i] ? '* ' : '', row.emails[i] || '');
    return values.map(cell).join(',');
  });
  return `${header.join(',')}\r\n${lines.join('\r\n')}\r\n`;
}
