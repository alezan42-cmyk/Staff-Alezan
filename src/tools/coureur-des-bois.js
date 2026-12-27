// Outil « Coureur des bois » : codes du badge correspondant (coder / décoder) + mémo du carnet (pilote, intendant).
// Les textes du mémo sont ici (et seulement ici) : adapte-les d'une année à l'autre sans toucher à la logique.
import { CODES, MORSE_MNEMONICS, MORSE, everyNthWord, firstLetters, parseReference, ssccoouutt } from '../lib/scout-codes.js';

const MEMO = [
  { title: 'Pilote · carte et boussole', items: [
    'Parcours fléché : la première case montre le Nord et le départ ; on arrive toujours par le chemin du bas ; un point noir = destination. Regarde la case suivante, mais aussi 1 ou 2 avant ET après.',
    'Courbes de niveau : tous les 5 m sur une carte au 1/20 000e. Passer d\'une courbe à l\'autre = monter ou descendre de 5 m. Point culminant de la Belgique : Signal de Botrange, 694 m.',
    'Marche à la boussole : on règle l\'angle (en degrés par rapport au nord) puis on marche. La visée (viser un objet, l\'atteindre, recommencer) est précise ; la boussole en main est plus rapide mais moins précise, obligatoire s\'il n\'y a rien à viser.' ] },
  { title: 'Intendant · allumer le feu', items: [
    'Endroit : dégagé, jamais à la base des arbres ni sous des branches, de préférence sur sable, roche ou terre franche (jamais sur la terre noire ou l\'humus), à l\'abri du vent.',
    'Nettoyer l\'emplacement et au-delà ; creuser un trou à la pelle (si on trouve des racines, on change d\'endroit) ; délimiter avec des roches, pas de pierres de cours d\'eau (elles éclatent).',
    'Bois : bouleau, pin, sapin, peuplier pour démarrer (flammes vives, brûlent vite) ; chêne, hêtre, frêne pour un feu de qualité.',
    'Démarrer façon trappeur : écorce de bouleau, foin, herbe sèche, paille, amadou ou pommes de pin ; pyramide de brindilles aérée avec une ouverture ; une allumette ; ne pas souffler au début ; grossir peu à peu les branches puis « booster » par souffles longs.' ] },
  { title: 'Intendant · cuisine trappeur', items: [
    'Matériel autorisé : opinel, gamelle, petite cuillère, papier aluminium.',
    'Trois cuissons : à la broche, à l\'étuvée (aliment enveloppé d\'aluminium dans les braises), sur pierre (grosse pierre plate au-dessus d\'un feu toujours ventilé).',
    'Pomme de terre : la creuser, y vider un œuf, emballer dans l\'aluminium, cuire à l\'étuvée. Saucisse : tailler une branche, embrocher, cuire à la broche. Banane : couper en deux dans la longueur, tartiner de chocolat, emballer, réchauffer à l\'étuvée.' ] },
  { title: 'Correspondant · à retenir', items: [
    'Morse : deux symboles seulement ; sur papier, lettres séparées par « / » et mots par « // ». Si un code inconnu n\'a que deux symboles, c\'est souvent du morse.',
    'Alphabet chinois : une lettre peut s\'écrire de plusieurs façons (K = ●| ou ○||||||, etc.) ; on peut jouer sur la géométrie pour embrouiller.',
    'Ssccoouutt : fonctionne avec n\'importe quel mot de 5 lettres différentes ; le Z n\'existe pas.',
    'Code par référence : cacher le message dans un texte (un mot sur 3, première lettre de chaque mot) ou donner « page-ligne-lettre » (50-6-10 = page 50, 6e ligne, 10e lettre).' ] }
];

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderCoureurDesBois() {
  return `<section class="card tool-card" id="cdb-root">
    <div class="tabs" role="tablist"><button class="button small" role="tab" data-tab="codes" aria-selected="true">Codes</button><button class="button secondary small" role="tab" data-tab="memo" aria-selected="false">Mémo du carnet</button></div>
    <div data-panel="codes">
      <p class="subheading">Badge correspondant : tape un message et choisis le code. Les accents sont retirés et tout est mis en majuscules.</p>
      <fieldset class="segmented"><legend class="sr-only">Sens</legend><label><input type="radio" name="cdb-mode" value="encode" checked><span>Coder</span></label><label><input type="radio" name="cdb-mode" value="decode"><span>Décoder</span></label></fieldset>
      <div class="form-grid">
        <fieldset class="wide chip-fieldset"><legend>Quel code ?</legend><div class="chip-group">${CODES.map((code, i) => `<label class="chip-choice"><input type="radio" name="cdb-code" value="${code.id}" ${i ? '' : 'checked'}><span>${esc(code.title)}</span></label>`).join('')}</div></fieldset>
        <label id="cdb-key-label">Clé<input class="field" id="cdb-key" maxlength="30" autocomplete="off" spellcheck="false"></label>
        <label id="cdb-visual-label"><input type="checkbox" id="cdb-visual"> Dessiner avec des barres | et –</label>
        <label class="wide">Message<textarea class="field" id="cdb-input" rows="3" placeholder="Rendez-vous à minuit"></textarea></label>
      </div>
      <p class="subheading" id="cdb-hint"></p>
      <label class="wide">Résultat<textarea class="field tool-output" id="cdb-output" rows="3" readonly></textarea></label>
      <div class="page-actions"><button class="button secondary" type="button" id="cdb-copy">Copier le résultat</button><button class="button secondary" type="button" id="cdb-swap">Utiliser le résultat comme message</button></div>
      <div class="notice" id="cdb-notice" aria-live="polite"></div>
      <details class="tool-extra"><summary>Morse : aide-mémoire (syllabe avec « O » = « - », les autres = « . »)</summary><div class="tool-table">${Object.keys(MORSE_MNEMONICS).map(letter => `<span><strong>${letter}</strong> <code>${esc(MORSE[letter])}</code> ${esc(MORSE_MNEMONICS[letter])}</span>`).join('')}</div></details>
      <details class="tool-extra" id="cdb-grid-details"><summary>Ssccoouutt : tableau de la clé</summary><div id="cdb-grid"></div></details>
      <details class="tool-extra"><summary>Code par rapport à une référence</summary>
        <div class="form-grid"><label class="wide">Texte de référence<textarea class="field" id="cdb-ref-text" rows="3"></textarea></label><label>Un mot sur<input class="field" id="cdb-ref-n" type="number" min="1" value="3"></label><label>En commençant au mot<input class="field" id="cdb-ref-start" type="number" min="1" value="1"></label></div>
        <p><strong>Un mot sur N :</strong> <span id="cdb-ref-words">—</span></p><p><strong>Première lettre de chaque mot :</strong> <span id="cdb-ref-letters">—</span></p>
        <label>Référence page-ligne-lettre<input class="field" id="cdb-ref-code" placeholder="50-6-10"></label><p id="cdb-ref-parsed">—</p></details>
    </div>
    <div data-panel="memo" hidden>${MEMO.map(section => `<h3>${esc(section.title)}</h3><ul>${section.items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`).join('')}<p class="subheading">Source : carnet Coureur des bois du staff (schémas et symboles de carte : voir le carnet papier).</p></div>
  </section>`;
}

export function mountCoureurDesBois(root) {
  const $ = selector => root.querySelector(selector);
  const code = () => CODES.find(item => item.id === root.querySelector('input[name="cdb-code"]:checked').value);
  const mode = () => root.querySelector('input[name="cdb-mode"]:checked').value;

  function refreshCode() {
    const current = code();
    $('#cdb-key-label').hidden = !current.needs;
    $('#cdb-visual-label').hidden = !current.visual || mode() === 'decode';
    if (current.needs) { $('#cdb-key-label').firstChild.textContent = current.needs === 'letter' ? 'Lettre qui remplace A' : 'Mot clé'; if (!$('#cdb-key').value || $('#cdb-key').dataset.for !== current.id) { $('#cdb-key').value = current.defaultKey; $('#cdb-key').dataset.for = current.id; } }
    $('#cdb-hint').textContent = current.hint;
    $('#cdb-grid-details').hidden = current.id !== 'ssccoouutt';
    run();
  }

  function run() {
    const current = code(), output = $('#cdb-output');
    try {
      output.value = current.run($('#cdb-input').value, $('#cdb-key').value, mode() === 'decode', $('#cdb-visual').checked);
      $('#cdb-notice').textContent = '';
    } catch (error) { output.value = ''; $('#cdb-notice').textContent = error.message; }
    if (current.id === 'ssccoouutt') {
      try {
        const key = $('#cdb-key').value.toUpperCase(), rows = ['ABCDE', 'FGHIJ', 'KLMNO', 'PQRST', 'UVWXY'];
        ssccoouutt(key, 'A');
        $('#cdb-grid').innerHTML = `<table class="data-table"><thead><tr><th></th>${[...key].map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((row, r) => `<tr><th>${esc(key[r])}</th>${[...row].map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      } catch { $('#cdb-grid').textContent = 'Clé invalide : 5 lettres différentes.'; }
    }
  }

  function runReference() {
    const text = $('#cdb-ref-text').value;
    try { $('#cdb-ref-words').textContent = everyNthWord(text, $('#cdb-ref-n').value, $('#cdb-ref-start').value) || '—'; } catch (error) { $('#cdb-ref-words').textContent = error.message; }
    $('#cdb-ref-letters').textContent = firstLetters(text) || '—';
    const reference = $('#cdb-ref-code').value;
    try { const parsed = reference ? parseReference(reference) : null; $('#cdb-ref-parsed').textContent = parsed ? `Page ${parsed.page}, ligne ${parsed.line}, lettre ${parsed.letter}` : '—'; } catch (error) { $('#cdb-ref-parsed').textContent = error.message; }
  }

  root.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => {
    root.querySelectorAll('[data-tab]').forEach(item => { const on = item === button; item.setAttribute('aria-selected', String(on)); item.classList.toggle('secondary', !on); });
    root.querySelectorAll('[data-panel]').forEach(panel => { panel.hidden = panel.dataset.panel !== button.dataset.tab; });
  }));
  root.querySelectorAll('input[name="cdb-mode"], input[name="cdb-code"]').forEach(radio => radio.addEventListener('change', refreshCode));
  for (const id of ['#cdb-input', '#cdb-key', '#cdb-visual']) $(id).addEventListener('input', run);
  for (const id of ['#cdb-ref-text', '#cdb-ref-n', '#cdb-ref-start', '#cdb-ref-code']) $(id).addEventListener('input', runReference);
  $('#cdb-copy').onclick = async () => { try { await navigator.clipboard.writeText($('#cdb-output').value); $('#cdb-notice').textContent = 'Copié.'; } catch { $('#cdb-notice').textContent = 'Copie impossible : sélectionne le texte à la main.'; } };
  $('#cdb-swap').onclick = () => { $('#cdb-input').value = $('#cdb-output').value; run(); };
  refreshCode(); runReference();
}
