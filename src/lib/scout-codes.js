// Codes scouts du badge Coureur des bois (carnet, badge correspondant) : coder / décoder.
// Port du script Python du staff. Les accents sont retirés et tout est mis en majuscules.
// Chaque fonction a un paramètre `decode` (false = coder, true = décoder).
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const normalize = text => String(text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const splitWords = text => text.trim().split(/\s*\/+\s*/);
const letters = text => [...normalize(text)].filter(c => ALPHA.includes(c));

// --- A vaut K (l'avocat) : décalage de l'alphabet --------------------------------
export function aVaut(phrase, letter, decode = false) {
  const key = normalize(letter);
  if (key.length !== 1 || !ALPHA.includes(key)) throw new Error('Choisis une seule lettre de A à Z.');
  const shift = (decode ? -1 : 1) * ALPHA.indexOf(key);
  return [...normalize(phrase)].map(c => (ALPHA.includes(c) ? ALPHA[(ALPHA.indexOf(c) + shift + 26) % 26] : c)).join('');
}

// --- Morse ---------------------------------------------------------------------
export const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
const MORSE_INV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
// Mots-repères du carnet pour retenir chaque lettre (syllabe avec « O » = « - », les autres = « . »).
export const MORSE_MNEMONICS = { A: 'Arnold', B: 'Bonaparte', C: 'Coca-Cola', D: 'Docile', E: 'Et', F: 'Farandole', G: 'Gondole', H: 'Hilarité', I: 'Ici', J: 'Jablonovo', K: 'Kohinor', L: 'Limonade', M: 'Moto', N: 'Noël', O: 'Oporto', P: 'Philosophie', Q: 'Cocorico', R: 'Ramoneur', S: 'Sardine', T: 'Thon', U: 'Union', V: 'Valparesso', W: 'Wagons Post', X: 'Monsieur X a des lunettes', Y: 'Yoshimoto', Z: 'Zoroastre' };

export function morse(phrase, decode = false) {
  if (decode) return splitWords(phrase).map(word => word.split(/\s+/).filter(Boolean).map(s => MORSE_INV[s] || '?').join('')).join(' ');
  return normalize(phrase).split(/\s+/).filter(Boolean).map(word => [...word].filter(c => MORSE[c]).map(c => MORSE[c]).join(' ')).join(' / ');
}

// --- Nokia : chiffre répété = position de la lettre sur la touche ---------------
export const NOKIA = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ' };

export function nokia(phrase, decode = false) {
  if (decode) {
    return splitWords(phrase).map(word => word.split(/\s+/).filter(Boolean).map(group => {
      const key = group[0], keys = NOKIA[key];
      return keys && group === key.repeat(group.length) && group.length <= keys.length ? keys[group.length - 1] : '?';
    }).join('')).join(' ');
  }
  return normalize(phrase).split(/\s+/).filter(Boolean).map(word => [...word].map(c => {
    const key = Object.keys(NOKIA).find(k => NOKIA[k].includes(c));
    return key ? key.repeat(NOKIA[key].indexOf(c) + 1) : '';
  }).filter(Boolean).join(' ')).join(' / ');
}

// --- Vigenère avec mot clé (ex. SCOUT) : la clé n'avance que sur les lettres ---------
export function vigenere(key, phrase, decode = false) {
  const word = letters(key);
  if (!word.length) throw new Error('La clé doit contenir au moins une lettre.');
  let i = 0;
  return [...normalize(phrase)].map(c => {
    if (!ALPHA.includes(c)) return c;
    const shift = ALPHA.indexOf(word[i++ % word.length]) * (decode ? -1 : 1);
    return ALPHA[(ALPHA.indexOf(c) + shift + 26) % 26];
  }).join('');
}

// --- Alphabet chinois : | = 1, ○ = 5, ● = 10 -------------------------------------
const chineseLetter = c => { let n = ALPHA.indexOf(c) + 1; const tens = Math.floor(n / 10); n %= 10; const fives = Math.floor(n / 5); return '●'.repeat(tens) + '○'.repeat(fives) + '|'.repeat(n % 5); };

export function chinois(phrase, decode = false) {
  if (decode) {
    return splitWords(phrase).map(word => word.split(/\s+/).filter(Boolean).map(group => {
      const n = [...group].reduce((sum, c) => sum + (c === '●' ? 10 : c === '○' ? 5 : c === '|' ? 1 : 0), 0);
      return n >= 1 && n <= 26 ? ALPHA[n - 1] : '?';
    }).join('')).join(' ');
  }
  return normalize(phrase).split(/\s+/).filter(Boolean).map(word => [...word].filter(c => ALPHA.includes(c)).map(chineseLetter).join(' ')).join(' / ');
}

// --- Ssccoouutt : tableau à double entrée (clé de 5 lettres différentes), pas de Z ------
function grid(key) {
  const k = normalize(key);
  if (k.length !== 5 || new Set(k).size !== 5 || ![...k].every(c => ALPHA.includes(c))) throw new Error('La clé doit faire 5 lettres différentes (ex. SCOUT).');
  const pool = ALPHA.replace('Z', '');
  return { key: k, rows: Array.from({ length: 5 }, (_, r) => pool.slice(r * 5, r * 5 + 5)) };
}

export function ssccoouutt(key, phrase, decode = false) {
  const { key: k, rows } = grid(key);
  if (decode) {
    return splitWords(phrase).map(word => word.split(/\s+/).filter(Boolean).map(pair => (pair.length === 2 && k.includes(pair[0]) && k.includes(pair[1]) ? rows[k.indexOf(pair[0])][k.indexOf(pair[1])] : '?')).join('')).join(' ');
  }
  const text = normalize(phrase);
  if (text.includes('Z')) throw new Error('Le Z n’existe pas dans ce code.');
  return text.split(/\s+/).filter(Boolean).map(word => [...word].map(c => {
    const r = rows.findIndex(row => row.includes(c));
    return r < 0 ? '' : k[r] + k[rows[r].indexOf(c)];
  }).filter(Boolean).join(' ')).join(' / ');
}

// --- Samouraï : barres verticales (rang de la voyelle) + barres horizontales -------------
const VOWELS = 'AEIOUY';

// Pour une lettre : [barres verticales, barres horizontales]. Le Z suit le Y (6 verticales + 1 horizontale).
export function samouraiBars(c) {
  if (VOWELS.includes(c)) return [VOWELS.indexOf(c) + 1, 0];
  let i = ALPHA.indexOf(c);
  while (!VOWELS.includes(ALPHA[i])) i--;
  return [VOWELS.indexOf(ALPHA[i]) + 1, ALPHA.indexOf(c) - i];
}

export function samourai(phrase, { decode = false, visual = false } = {}) {
  if (decode) {
    return phrase.trim().split(/\s*\/\/+\s*/).map(word => word.split(';').map(group => {
      const m = /(\d+)\s*V\D*(\d+)\s*H/i.exec(group);
      if (!m) return group.trim() ? '?' : '';
      const v = Number(m[1]), h = Number(m[2]);
      if (v < 1 || v > 6) return '?';
      const idx = ALPHA.indexOf(VOWELS[v - 1]) + h;
      return idx >= 0 && idx < 26 ? ALPHA[idx] : '?';
    }).join('')).join(' ');
  }
  return normalize(phrase).split(/\s+/).filter(Boolean).map(word => [...word].filter(c => ALPHA.includes(c)).map(c => {
    const [v, h] = samouraiBars(c);
    return visual ? '|'.repeat(v) + '–'.repeat(h) : `${c}: ${v}V ${h}H`;
  }).join(visual ? ' / ' : ' ; ')).join('  //  ');
}

// --- Code par rapport à une référence : un mot sur N, première lettre de chaque mot ---------
export function everyNthWord(text, n, offset = 1) {
  const step = Math.floor(Number(n)), start = Math.floor(Number(offset));
  if (!(step >= 1) || !(start >= 1)) throw new Error('N et le premier mot doivent être des nombres à partir de 1.');
  return String(text).split(/\s+/).filter(Boolean).filter((_, i) => i + 1 >= start && (i + 1 - start) % step === 0).join(' ');
}
export const firstLetters = text => String(text).split(/\s+/).filter(Boolean).map(word => [...word.replace(/^[^\p{L}\p{N}]+/u, '')][0] || '').join('');
// « 50-6-10 » = page 50, ligne 6, lettre 10 : décompose la référence.
export function parseReference(reference) {
  const m = /^\s*(\d+)\D+(\d+)\D+(\d+)\s*$/.exec(String(reference));
  if (!m) throw new Error('Format attendu : page-ligne-lettre, par exemple 50-6-10.');
  return { page: Number(m[1]), line: Number(m[2]), letter: Number(m[3]) };
}

// Liste des codes proposés dans l'outil (ordre d'affichage). `needs` : champ de clé demandé.
export const CODES = [
  { id: 'avocat', title: 'A vaut K (l’avocat)', needs: 'letter', defaultKey: 'K', hint: 'Toutes les lettres avancent de 10 rangs : A = K, B = L… Choisis une autre lettre pour changer le décalage.', run: (text, key, decode) => aVaut(text, key, decode) },
  { id: 'morse', title: 'Morse', hint: 'Lettres séparées par un espace, mots par « / ». Seulement deux symboles : si un code inconnu en contient deux, c’est souvent du morse.', run: (text, key, decode) => morse(text, decode) },
  { id: 'nokia', title: 'Nokia', hint: 'Le chiffre répété donne la position de la lettre sur la touche (222 = C).', run: (text, key, decode) => nokia(text, decode) },
  { id: 'vigenere', title: 'Vigenère', needs: 'word', defaultKey: 'SCOUT', hint: 'Chaque lettre est décalée selon la lettre du mot clé (ex. SCOUT).', run: (text, key, decode) => vigenere(key, text, decode) },
  { id: 'chinois', title: 'Alphabet chinois', hint: '| vaut 1, ○ vaut 5, ● vaut 10 ; le total donne le rang de la lettre (A = 1 … Z = 26).', run: (text, key, decode) => chinois(text, decode) },
  { id: 'ssccoouutt', title: 'Ssccoouutt', needs: 'word', defaultKey: 'SCOUT', hint: 'Tableau à double entrée (ligne puis colonne) numéroté par un mot de 5 lettres différentes. Pas de Z.', run: (text, key, decode) => ssccoouutt(key, text, decode) },
  { id: 'samourai', title: 'Samouraï', hint: 'Voyelles : barres verticales selon le rang dans A E I O U Y. Consonnes : voyelle précédente + barres horizontales. En décodage : « 3V 3H ; 1V 0H ».', run: (text, key, decode, visual) => samourai(text, { decode, visual }), visual: true }
];
