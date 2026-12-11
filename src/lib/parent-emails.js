// Liste dédupliquée des adresses e-mail des parents (parent_email_1 / parent_email_2), sans doublon ni valeur invalide.
const EMAIL = /^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/;

export function collectParentEmails(scouts) {
  const seen = new Map();
  for (const scout of scouts || []) {
    for (const raw of [scout.parent_email_1, scout.parent_email_2]) {
      // Une cellule peut contenir plusieurs adresses séparées par ; , ou espace.
      for (const part of String(raw || '').split(/[;,\s]+/)) {
        const email = part.trim();
        if (EMAIL.test(email) && !seen.has(email.toLowerCase())) seen.set(email.toLowerCase(), email);
      }
    }
  }
  return [...seen.values()];
}
