// Rend repliables les sections (.card avec un titre h2/h3) d'une page ; l'état ouvert/fermé est mémorisé par navigateur.
// - Une carte qui contient d'autres cartes n'est pas repliée : ce sont ses sous-parties qui le sont.
// - data-fold-default="closed" : section fermée tant que l'utilisateur ne l'a pas ouverte.
// - Les cartes masquées (hidden) ou sans titre sont laissées telles quelles.
const KEY = 'staff-fold:';
export function makeFoldable(root, prefix = '') {
  [...root.querySelectorAll('section.card')].forEach(section => {
    if (!section.isConnected || section.hidden || section.querySelector('section.card')) return;
    const title = section.querySelector('h2, h3');
    if (!title || title.closest('section.card') !== section) return;
    const id = KEY + prefix + title.textContent.trim().toLowerCase();
    const details = document.createElement('details');
    for (const { name, value } of [...section.attributes]) details.setAttribute(name, value);
    details.classList.add('fold');
    let open = section.dataset.foldDefault !== 'closed';
    try { const saved = localStorage.getItem(id); if (saved) open = saved === 'open'; } catch { /* stockage indisponible */ }
    details.open = open;
    const summary = document.createElement('summary');
    summary.append(title);
    details.append(summary, ...section.childNodes);
    details.addEventListener('toggle', () => { try { localStorage.setItem(id, details.open ? 'open' : 'closed'); } catch { /* ignoré */ } });
    section.replaceWith(details);
  });
}
