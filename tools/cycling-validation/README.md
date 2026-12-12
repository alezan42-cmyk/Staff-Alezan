# Validation des km du défi vélo depuis le portail Staff

Le site vélo (projet Supabase « Alezan cycling ») est séparé du portail. Le portail y accède ainsi :

- **Classement (Accueil)** : lecture des vues publiques du site vélo avec sa clé publishable (comme le widget). Réglages : `src/config/cycling.config.js`.
- **Validation (page du rôle Site)** : le portail appelle l'Edge Function `staff-validate-km` (fichier `staff-validate-km.ts`, déployée sur le projet vélo, `verify_jwt` désactivé) avec le jeton de l'utilisateur. La fonction demande au portail (RPC `cycling_validator`, exécutée avec ce jeton) si la personne a la permission `cycling_validation` ; sinon 403. Les décisions sont journalisées dans `staff_validations` (côté site vélo).
- **Droit** : case « Validation km vélo » dans Web developer › Accès aux données sensibles (cochée par défaut pour le rôle Site).

## Côté site vélo (déjà appliqué en production)

`set_activity_status()` laisse le `service_role` changer le statut d'une sortie (UPDATE uniquement) ; table `staff_validations` (lecture admin). Variables facultatives de la fonction : `STAFF_URL`, `STAFF_PUBLISHABLE_KEY`, `STAFF_ORIGINS` (origines autorisées, séparées par des virgules ; défaut `https://staff-alezan.pages.dev`).

Refuser une sortie la supprime (comme le refus admin du site vélo) mais n'envoie pas la notification « correction » au scout.
