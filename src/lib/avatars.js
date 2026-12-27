// Photos de profil : recadrage dans le navigateur, envoi dans le dossier de la personne, adresses signées temporaires.
import { AVATAR } from '../config/avatar.config.js';

const urls = new Map();
export const avatarUrl = id => urls.get(id) || null;
export const initialsOf = name => String(name || '').trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toLocaleUpperCase('fr-BE') || '?';

// Carré centré le plus grand possible dans l'image.
export function centerSquare(width, height) {
  const side = Math.min(width, height);
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), side };
}

// Une erreur (migration pas encore appliquée, réseau) laisse simplement les initiales.
export async function loadAvatars(supabase) {
  const { data, error } = await supabase.from('profiles').select('id,avatar_path').not('avatar_path', 'is', null);
  const rows = (data || []).filter(row => row.avatar_path);
  urls.clear();
  if (error || !rows.length) return;
  const { data: signed } = await supabase.storage.from(AVATAR.bucket).createSignedUrls(rows.map(row => row.avatar_path), AVATAR.signedUrlSeconds);
  const byPath = new Map((signed || []).filter(item => item.signedUrl).map(item => [item.path, item.signedUrl]));
  rows.forEach(row => { if (byPath.has(row.avatar_path)) urls.set(row.id, byPath.get(row.avatar_path)); });
}

async function toSquareJpeg(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choisis une photo JPEG, PNG ou WebP.');
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('Photo illisible. Essaie avec une autre image.'); });
  const { x, y, side } = centerSquare(bitmap.width, bitmap.height), size = Math.min(AVATAR.sizePx, side);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
  ctx.drawImage(bitmap, x, y, side, side, 0, 0, size, size);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', AVATAR.quality));
  if (!blob) throw new Error('Photo illisible. Essaie avec une autre image.');
  return blob;
}

async function currentPath(supabase, userId) {
  const { data, error } = await supabase.from('profiles').select('avatar_path').eq('id', userId).single();
  if (error) throw new Error('Les photos de profil ne sont pas encore activées dans la base (migration 20270123_profile_photos.sql).');
  return data.avatar_path;
}
async function savePath(supabase, userId, path, old) {
  const bucket = supabase.storage.from(AVATAR.bucket);
  const { error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', userId);
  if (error) { if (path) await bucket.remove([path]); throw new Error(error.message); }
  if (old) await bucket.remove([old]);
  await loadAvatars(supabase);
}

export async function uploadAvatar(supabase, userId, file) {
  const old = await currentPath(supabase, userId), blob = await toSquareJpeg(file), path = `${userId}/${Date.now()}.jpg`;
  const { error } = await supabase.storage.from(AVATAR.bucket).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error(error.message);
  await savePath(supabase, userId, path, old);
}
export async function removeAvatar(supabase, userId) {
  await savePath(supabase, userId, null, await currentPath(supabase, userId));
}
