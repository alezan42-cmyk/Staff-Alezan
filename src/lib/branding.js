// Logo et photo d'en-tête : redimensionnement local (retire aussi les métadonnées EXIF/GPS), envoi dans le bucket privé,
// URL signées pour l'affichage. Les chemins sont mémorisés dans app_settings (clé « branding »).
import { BRANDING } from '../config/theme.config.js';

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
  if (heroUrl) root.style.setProperty('--hero-image', `url("${heroUrl}")`); else root.style.removeProperty('--hero-image');
  root.classList.toggle('has-hero', Boolean(heroUrl));
  const mark = document.querySelector('.brand-mark');
  if (!mark) return;
  mark.classList.toggle('has-logo', Boolean(logoUrl));
  if (logoUrl) {
    const img = document.createElement('img');
    img.src = logoUrl; img.alt = `Logo ${staffName}`; img.className = 'brand-logo';
    mark.replaceChildren(img);
  } else mark.textContent = (staffName.trim()[0] || 'S').toLocaleUpperCase('fr-BE');
}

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
