// Relie chaque <label> isolé au champ qui le suit : le libellé devient cliquable et lu par les lecteurs d'écran.
let counter = 0;
export function linkLabels(root) {
  for (const label of root.querySelectorAll('label:not([for])')) {
    if (label.querySelector('input,select,textarea')) continue;
    const field = label.nextElementSibling;
    if (!field?.matches?.('input,select,textarea') || field.type === 'hidden') continue;
    if (!field.id) field.id = `champ-${++counter}`;
    label.htmlFor = field.id;
  }
}
