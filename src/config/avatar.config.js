// Photos de profil des chefs (bucket Storage privé « avatars »).
export const AVATAR = {
  bucket: 'avatars',
  sizePx: 320,          // photo recadrée en carré ; les métadonnées (lieu, date) sont retirées
  quality: 0.85,
  signedUrlSeconds: 7200
};
