// Rend repliables les sections (.card avec un <h2>) d'une page ; l'état ouvert/fermé est mémorisé par navigateur.
const KEY = 'staff-fold:';
export function makeFoldable(root, prefix = '') {
  root.querySelectorAll(':scope section.card').forEach(section => {
    const title = section.querySelector('h2');
    if (!title || section.closest('details.fold')) return;
    const id = KEY + prefix + title.textContent.trim().toLowerCase();
    const details = document.createElement('details');
    details.className = `${section.className} fold`;
    if (section.id) details.id = section.id;
    let open = true;
    try { open = localStorage.getItem(id) !== 'closed'; } catch { /* stockage indisponible */ }
    details.open = open;
    const summary = document.createElement('summary');
    summary.append(title);
    details.append(summary, ...section.childNodes);
    details.addEventListener('toggle', () => { try { localStorage.setItem(id, details.open ? 'open' : 'closed'); } catch { /* ignoré */ } });
    section.replaceWith(details);
  });
}
