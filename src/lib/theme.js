// Thème : validation, application via variables CSS, mémorisation locale (évite un flash au chargement).
import { DEFAULT_THEME, THEME_STORAGE_KEY } from '../config/theme.config.js';

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = value => typeof value === 'string' && HEX.test(value);

export function luminance(hex) {
  const channel = i => { const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}
export function contrast(a, b) { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); }

// Renvoie un thème valide ou null. La couleur principale porte du texte blanc : on exige un contraste lisible (≥ 4,5).
export function sanitizeTheme(raw) {
  const t = typeof raw === 'string' ? safeJson(raw) : raw;
  if (!t || !isHex(t.primary) || !isHex(t.accent)) return null;
  if (contrast(t.primary, '#ffffff') < 4.5) return null;
  return { primary: t.primary.toLowerCase(), accent: t.accent.toLowerCase() };
}
function safeJson(text) { try { return JSON.parse(text); } catch { return null; } }

// Couleur du texte posé sur l'accent (logo, initiales) : la principale si elle est lisible, sinon noir ou blanc.
export function textOnAccent({ primary, accent }) {
  if (contrast(primary, accent) >= 4.5) return primary;
  return contrast('#000000', accent) >= contrast('#ffffff', accent) ? '#000000' : '#ffffff';
}

export function applyTheme(theme) {
  const t = sanitizeTheme(theme) || DEFAULT_THEME;
  const root = document.documentElement.style;
  root.setProperty('--green', t.primary);
  root.setProperty('--lime', t.accent);
  root.setProperty('--on-accent', textOnAccent(t));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.primary);
  try { localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(t)); } catch { /* stockage indisponible */ }
  return t;
}

export function loadCachedTheme() {
  try { return sanitizeTheme(localStorage.getItem(THEME_STORAGE_KEY)); } catch { return null; }
}
