// Logo et photo d'en-tête : redimensionnement local (retire aussi les métadonnées EXIF/GPS), envoi dans le bucket privé,
// URL signées pour l'affichage. Les chemins sont mémorisés dans app_settings (clé « branding »).
import { BRANDING } from '../config/theme.config.js';
import { esc } from './escape-html.js';

export const BRANDING_KINDS = {
  logo: { max: BRANDING.logoMaxPx, type: 'image/png', ext: 'png', quality: 1 },
  hero: { max: BRANDING.heroMaxPx, type: 'image/jpeg', ext: 'jpg', quality: BRANDING.heroQuality }
};

export function fitSize(width, height, max) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function parseBranding(raw) {
  try {
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const ok = path => typeof path === 'string' && /^[a-z0-9._-]{1,120}$/i.test(path) ? path : null;
    return { logo: ok(value?.logo), hero: ok(value?.hero) };
  } catch { return { logo: null, hero: null }; }
}

export async function resizeImage(file, kind) {
  const spec = BRANDING_KINDS[kind];
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Format accepté : PNG, JPEG ou WebP.');
  const bitmap = await createImageBitmap(file);
  const { width, height } = fitSize(bitmap.width, bitmap.height, spec.max);
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (spec.type === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height); }
  ctx.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, spec.type, spec.quality));
  if (!blob) throw new Error('Image illisible.');
  return blob;
}

export async function loadBranding(supabase) {
  const { data } = await supabase.from('app_settings').select('value').eq('key', BRANDING.settingKey).maybeSingle();
  const paths = parseBranding(data?.value);
  const sign = async path => {
    if (!path) return null;
    const { data: signed, error } = await supabase.storage.from(BRANDING.bucket).createSignedUrl(path, BRANDING.signedUrlSeconds);
    return error ? null : signed?.signedUrl || null;
  };
  const [logoUrl, heroUrl] = await Promise.all([sign(paths.logo), sign(paths.hero)]);
  return { paths, logoUrl, heroUrl };
}

export function applyBranding({ logoUrl, heroUrl }, staffName = 'Staff') {
  const root = document.documentElement;
  applyAppIcons(logoUrl, getComputedStyle(root).getPropertyValue('--green').trim() || '#173f82');
  if (heroUrl) root.style.setProperty('--hero-image', `url("${heroUrl}")`); else root.style.removeProperty('--hero-image');
  root.classList.toggle('has-hero', Boolean(heroUrl));
  showBrandMark(logoUrl, staffName);
}

// Emblème de la barre et de l'écran de lancement : logo envoyé, sinon logo par défaut, sinon première lettre du nom.
export function showBrandMark(logoUrl, staffName = 'Staff') {
  const url = logoUrl || BRANDING.defaultMark;
  document.querySelectorAll('.brand-mark').forEach(mark => {
    mark.classList.toggle('has-logo', Boolean(url));
    if (!url) { mark.textContent = (staffName.trim()[0] || 'S').toLocaleUpperCase('fr-BE'); return; }
    if (mark.querySelector('img')?.getAttribute('src') === url) return;
    const img = document.createElement('img');
    img.src = url; img.alt = ''; img.className = 'brand-logo';
    mark.replaceChildren(img);
  });
}

// Logo complet des écrans d'accueil. Chaîne vide si le staff n'en a pas.
export const fullLogoMarkup = (logoUrl, staffName) => {
  const url = logoUrl || BRANDING.defaultLogo;
  return url ? `<img src="${esc(url)}" alt="Logo ${esc(staffName)}" class="full-logo">` : '';
};

// Envoie une nouvelle image, met à jour le réglage puis supprime l'ancienne. Renvoie les chemins à jour.
export async function uploadBranding(supabase, userId, kind, file, current) {
  const spec = BRANDING_KINDS[kind];
  const blob = await resizeImage(file, kind);
  const path = `${kind}-${Date.now()}.${spec.ext}`;
  const { error } = await supabase.storage.from(BRANDING.bucket).upload(path, blob, { contentType: spec.type, upsert: false });
  if (error) throw new Error(error.message);
  return saveBrandingPaths(supabase, userId, { ...current, [kind]: path }, current[kind]);
}

export async function removeBranding(supabase, userId, kind, current) {
  return saveBrandingPaths(supabase, userId, { ...current, [kind]: null }, current[kind]);
}

async function saveBrandingPaths(supabase, userId, paths, oldPath) {
  const { error } = await supabase.from('app_settings').upsert({ key: BRANDING.settingKey, value: JSON.stringify(paths), updated_by: userId }, { onConflict: 'key' });
  if (error) throw new Error(error.message);
  if (oldPath && !Object.values(paths).includes(oldPath)) await supabase.storage.from(BRANDING.bucket).remove([oldPath]);
  return paths;
}

// ── Icône du site et de l'app ──────────────────────────────────────────────────
// Génère favicon, icône iOS (apple-touch-icon) et manifest (icônes Android) depuis le logo téléversé.
// Sans logo, remet les icônes par défaut. L'icône d'un raccourci DÉJÀ installé sur l'écran d'accueil ne change pas
// toute seule (décision du système) : il faut réinstaller le raccourci.
const DEFAULT_ICONS = { icon: null, apple: null, manifest: null };

async function logoToIcon(logoUrl, size, background) {
  const response = await fetch(logoUrl);
  const bitmap = await createImageBitmap(await response.blob());
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background; ctx.fillRect(0, 0, size, size);
  const inner = size * 0.7, scale = Math.min(inner / bitmap.width, inner / bitmap.height);
  const w = bitmap.width * scale, h = bitmap.height * scale;
  ctx.drawImage(bitmap, (size - w) / 2, (size - h) / 2, w, h);
  return canvas.toDataURL('image/png');
}

function setLink(rel, href, sizes) {
  let link = document.querySelector(`link[rel="${rel}"]`);
  if (!link) { link = document.createElement('link'); link.rel = rel; document.head.append(link); }
  if (DEFAULT_ICONS[rel] === undefined || DEFAULT_ICONS[rel] === null) DEFAULT_ICONS[rel] = link.getAttribute('href');
  link.setAttribute('href', href);
  if (sizes) link.setAttribute('sizes', sizes);
}

export async function applyAppIcons(logoUrl, background) {
  try {
    if (!logoUrl) {
      for (const rel of ['icon', 'apple-touch-icon']) if (DEFAULT_ICONS[rel]) document.querySelector(`link[rel="${rel}"]`)?.setAttribute('href', DEFAULT_ICONS[rel]);
      if (DEFAULT_ICONS.manifest) document.querySelector('link[rel="manifest"]')?.setAttribute('href', DEFAULT_ICONS.manifest);
      return;
    }
    const [i32, i180, i192, i512] = await Promise.all([32, 180, 192, 512].map(size => logoToIcon(logoUrl, size, background)));
    document.querySelectorAll('link[rel="icon"]').forEach((link, i) => { if (i) link.remove(); });
    setLink('icon', i32, '32x32');
    setLink('apple-touch-icon', i180, '180x180');
    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (!manifestLink) return;
    if (!DEFAULT_ICONS.manifest) DEFAULT_ICONS.manifest = manifestLink.getAttribute('href');
    const base = await (await fetch(DEFAULT_ICONS.manifest)).json();
    const here = new URL('./', location.href).href;
    const manifest = { ...base, start_url: here, scope: here, theme_color: background, icons: [
      { src: i192, sizes: '192x192', type: 'image/png' }, { src: i512, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] };
    manifestLink.setAttribute('href', URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' })));
  } catch { /* icônes par défaut conservées */ }
}
