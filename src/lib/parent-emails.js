// Adresses e-mail des parents : colonnes parent_email_1/2 des fiches scout + contacts classés (parent_contacts).
// Une adresse n'apparaît qu'une fois. Les adresses sans classement sont « np » (non précisé).
const EMAIL = /^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/;

export function collectParentEmails(scouts, contacts = [], { kind = 'all' } = {}) {
  const found = new Map(); // adresse en minuscules → { email, kind }
  const add = (raw, rawKind) => {
    // Une cellule peut contenir plusieurs adresses séparées par ; , ou espace.
    for (const part of String(raw || '').split(/[;,\s]+/)) {
      const email = part.trim(), key = email.toLowerCase();
      if (!EMAIL.test(email)) continue;
      const known = found.get(key);
      if (!known) found.set(key, { email, kind: rawKind || 'np' });
      else if (rawKind && known.kind === 'np') known.kind = rawKind; // un classement papa/maman l'emporte sur « np »
    }
  };
  for (const contact of contacts || []) add(contact.email, contact.relationship);
  for (const scout of scouts || []) { add(scout.parent_email_1); add(scout.parent_email_2); }
  return [...found.values()].filter(item => kind === 'all' || item.kind === kind).map(item => item.email);
}
