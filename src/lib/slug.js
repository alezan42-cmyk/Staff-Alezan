// Identifiant stable d'un rôle (« Pharmacie - infirmerie » -> « pharmacie-infirmerie »).
export function slugify(value) {
  return String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
