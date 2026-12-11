// Chiffrement du coffre des réseaux sociaux, entièrement dans le navigateur (WebCrypto).
// La phrase secrète ne quitte jamais l'appareil : la base ne stocke que du texte chiffré, un sel et un « vérificateur ».
// Clé : PBKDF2-SHA256 (VAULT_ITERATIONS tours) → AES-GCM 256 bits, nouveau vecteur d'initialisation à chaque chiffrement.

export const VAULT_ITERATIONS = 600000;
export const VAULT_MIN_PASSPHRASE = 12;
const CHECK_TEXT = 'staff-vault-ok';
const enc = new TextEncoder();
const dec = new TextDecoder();

const toB64 = bytes => btoa(String.fromCharCode(...bytes));
const fromB64 = text => Uint8Array.from(atob(text), ch => ch.charCodeAt(0));

export function passphraseProblem(passphrase) {
  const value = String(passphrase || '');
  if (value.length < VAULT_MIN_PASSPHRASE) return `La phrase secrète doit faire au moins ${VAULT_MIN_PASSPHRASE} caractères.`;
  if (new Set(value.toLowerCase()).size < 6) return 'La phrase secrète est trop répétitive.';
  return '';
}

export async function deriveKey(passphrase, saltB64, iterations = VAULT_ITERATIONS) {
  const material = await crypto.subtle.importKey('raw', enc.encode(String(passphrase)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(saltB64), iterations }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encryptText(key, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
  return toB64(new Uint8Array([...iv, ...data]));
}

export async function decryptText(key, payload) {
  const bytes = fromB64(payload);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
  return dec.decode(plain);
}

export const encryptJson = (key, value) => encryptText(key, JSON.stringify(value));
export const decryptJson = async (key, payload) => JSON.parse(await decryptText(key, payload));

// Nouveau coffre : sel aléatoire + vérificateur (permet de refuser une mauvaise phrase sans rien déchiffrer d'autre).
export async function createVaultKey(passphrase, iterations = VAULT_ITERATIONS) {
  const salt = toB64(crypto.getRandomValues(new Uint8Array(16)));
  const key = await deriveKey(passphrase, salt, iterations);
  return { key, meta: { salt, iterations, verifier: await encryptText(key, CHECK_TEXT) } };
}

// Renvoie la clé si la phrase est la bonne, sinon null.
export async function unlockVault(passphrase, meta) {
  try {
    const key = await deriveKey(passphrase, meta.salt, meta.iterations);
    return (await decryptText(key, meta.verifier)) === CHECK_TEXT ? key : null;
  } catch {
    return null;
  }
}

// Mot de passe aléatoire (caractères sans ambiguïté), tiré avec un générateur cryptographique.
export function generatePassword(length = 20) {
  const alphabet = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!#$%&*+-=?';
  const limit = 256 - (256 % alphabet.length);
  let out = '';
  while (out.length < length) for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) { if (byte < limit && out.length < length) out += alphabet[byte % alphabet.length]; }
  return out;
}
