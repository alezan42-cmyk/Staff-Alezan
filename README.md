# Alezan Staff

Base d’un portail privé pour les chefs : tableau de bord, suivi TODO, liste scout et calendrier.

## Données de départ

Le fichier « TODO Alezan 26-27 - Staff.csv » sert de référence pour les colonnes d’état des tâches et les informations de l’équipe. Il donne des totaux par chef, pas les intitulés individuels des tâches. Le SQL importe les noms, totems, patrouilles, rôles et compteurs disponibles; il ne fabrique pas de tâches détaillées et n’importe pas les numéros de téléphone. Le CSV original reste inchangé.

## Ce qu’il te faut

- Un compte GitHub ayant accès au dépôt privé Staff-Alezan.
- Un compte Cloudflare avec accès à Pages.
- Un compte Supabase et un nouveau projet Supabase (région proche de la Belgique conseillée).
- Node.js 20 ou plus récent pour développer sur ton ordinateur.
- L’URL du projet Supabase et sa clé publishable (ou ancienne clé anon). La clé service_role ne doit jamais être utilisée dans le site.

## Préparer Supabase

1. Crée un projet Supabase et garde son URL et sa clé publishable sous la main.
2. Dans SQL Editor, exécute le fichier supabase/schema.sql du dépôt. Il crée les tables, les règles d’accès et importe les membres et compteurs du CSV.
3. Invite les chefs dans Authentication → Users. La création publique de comptes n’est pas prévue.
4. Chaque nouveau profil a par défaut le rôle member et ne peut pas consulter les données. Pour accorder l’accès chef après l’invitation, lance cette requête en remplaçant l’adresse :

    update public.profiles set role = 'chef' where id = (select id from auth.users where email = 'adresse@exemple.be');

Les règles RLS de la base imposent le rôle chef côté serveur. La clé publishable/anon est prévue pour le navigateur; la sécurité repose sur ces règles et les mots de passe des comptes chefs.

## Lancer sur ton ordinateur

1. Clone le dépôt, puis place-toi dans son dossier.
2. Lance npm install.
3. Copie .env.example vers .env.local et renseigne VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY.
4. Lance npm run dev et ouvre l’adresse locale indiquée par Vite.

## Mise en ligne sur Cloudflare Pages

1. Dans Cloudflare, ouvre Workers & Pages → Create → Pages → Connect to Git et choisis Gauthierbdlt/Staff-Alezan.
2. Configure le preset Vite, la commande de build npm run build et le dossier de sortie dist.
3. Dans les variables d’environnement du projet Pages, ajoute VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY pour la production et les aperçus de branche.
4. Après le premier déploiement, copie le domaine Pages fourni par Cloudflare dans Supabase → Authentication → URL Configuration : règle le Site URL sur le domaine de production et ajoute les domaines de production et de prévisualisation à Redirect URLs.
5. Redéploie le site. Les prochains push sur GitHub déclencheront automatiquement un nouveau déploiement.

Les variables VITE_* sont intégrées au code navigateur lors de la compilation; elles ne doivent contenir que l’URL et la clé publishable/anon, jamais de secret serveur.

## Périmètre actuel

- Seuls les comptes dont le rôle Supabase vaut chef peuvent consulter et modifier le contenu.
- TODO : créer une tâche, filtrer par état ou responsable, marquer terminée.
- Scouts : créer une piste, mettre à jour statut et notes.
- Calendrier : consulter les événements mensuels et en ajouter.
- Les événements sont à la journée pour cette première version.
