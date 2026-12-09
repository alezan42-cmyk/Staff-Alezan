# Staff Portal

Portail web réutilisable pour une équipe scoute : tâches, calendrier, suivi des scouts et espace de fichiers Google Drive. L’application est conçue pour être clonée par une autre troupe et reliée à ses propres services.

## Changer le nom ou reprendre le projet

Le nom affiché, la saison, l’adresse de Supabase et les identifiants Google sont des réglages, pas des valeurs liées au compte de l’auteur du dépôt. Pour une nouvelle troupe :

1. Utilise **Use this template** sur GitHub si le dépôt est configuré comme modèle, ou crée un fork/clone dans le compte GitHub de la troupe.
2. Crée un projet Supabase et un projet Pages Cloudflare appartenant à la troupe.
3. Configure les variables d’environnement décrites ci-dessous avec les identifiants de ses projets.
4. Exécute `supabase/schema.sql` dans le SQL Editor de son Supabase, puis importe ses propres données avec un fichier SQL séparé. `supabase/seed_alezan.sql` est uniquement l’exemple de données Alezan.
5. Configure ses comptes chefs, son dossier Google Drive et ses URL de connexion.
6. Change `VITE_STAFF_NAME` et `VITE_SEASON`. Le nom de l’onglet du navigateur reprend automatiquement le nom du staff.

Il n’y a pas de compte personnel ni d’adresse e-mail du fondateur codés dans l’application. Le dépôt GitHub, le projet Supabase et le projet Cloudflare sont trois ressources séparées : pour transférer le projet à l’adresse de l’Alezan, transfère le dépôt à son compte/organisation GitHub, ajoute son compte comme propriétaire/admin de l’organisation Supabase et Cloudflare, puis reconnecte Pages au dépôt. Dans Supabase, invite d’abord le nouveau chef, donne-lui le rôle chef, vérifie sa connexion, puis retire l’ancien administrateur. Les comptes d’authentification sont rattachés à des utilisateurs, pas à l’adresse du créateur du site.

## Aperçu beta immédiat (sans compte ni configuration)

Le site connecté se lance en local avec `npm install`, puis `npm run dev`. Les comptes, tâches, rôles, scouts et événements sont alors lus et enregistrés dans Supabase. L’adresse locale `http://localhost:5173` ne rend pas le site public et ne nécessite pas Cloudflare.

## Configuration locale

Prérequis : Node.js 20+.

```sh
npm install
cp .env.example .env.local
npm run dev
```

Renseigne `.env.local` avant de te connecter :

| Variable | Obligatoire | Valeur |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Oui | URL du projet Supabase |
| `VITE_SUPABASE_ANON_KEY` | Oui | Clé publishable (ou ancienne clé `anon`) |
| `VITE_STAFF_NAME` | Non | Nom affiché, par exemple `Alezan` |
| `VITE_SEASON` | Non | Saison, par exemple `2026-2027` |
| `VITE_GOOGLE_CLIENT_ID` | Pour Drive | ID OAuth de l’application Web Google |
| `VITE_GOOGLE_API_KEY` | Pour Drive | Clé API limitée à Picker et Drive API |
| `VITE_GOOGLE_APP_ID` | Pour Drive | Numéro du projet Google Cloud |
| `VITE_GOOGLE_DRIVE_FOLDER_ID` | Non | ID d’un dossier Drive déjà sélectionné/configuré |

Les variables `VITE_*` sont publiques dans le navigateur. N’y mets jamais une clé privée, un secret OAuth client, une clé Supabase `service_role` ou un jeton de rafraîchissement.

## Préparer Supabase

1. Crée le projet dans le compte/organisation qui doit le posséder à long terme.
2. Exécute `supabase/schema.sql` dans le SQL Editor. Il crée les tables, les règles RLS et la table de paramètres partagés. Il ne contient pas les données propres à une troupe.
3. Pour initialiser Alezan, exécute ensuite `supabase/seed_alezan.sql`. Ne lance pas ce fichier pour une autre troupe. L’import apporte les 8 fiches de roster et les 17 tâches observées dans la feuille actuelle; les numéros de téléphone ne sont pas importés. Il ne crée aucun compte ni profil de connexion. Les profils de connexion apparaissent uniquement lorsqu’un compte est créé dans Auth.
4. Pour créer un compte depuis l’application, active **Authentication → Sign In / Providers → Allow new users to sign up**. Le déclencheur SQL crée automatiquement un profil `member` et conserve son adresse e-mail pour la demande d’accès.
5. Un chef déjà autorisé ouvre **Équipe → Inscriptions à valider** et clique sur **Valider l’inscription**. Il n’est plus nécessaire de modifier le statut dans le SQL Editor. Les comptes en attente ne peuvent pas lire les données du staff.

Après son autorisation et sa connexion, le chef ouvre **Mon profil** depuis le bouton de profil en haut à gauche, associe son compte à une fiche staff (ou en crée une), indique les saisons auxquelles il participe — saison actuelle et prochaine — puis coche ses rôles pour chacune. **Mes rôles** n’affiche que les rôles choisis par la personne connectée pour la saison actuelle. S’il retire la saison actuelle de son profil, ses rôles de cette saison sont retirés; l’historique des saisons passées est conservé. Le lien compte ↔ fiche staff est conservé dans `profiles.staff_member_id`, les années dans `staff_seasons`, et les rôles dans `role_assignments`.

### Connexion Google et Apple

Les boutons utilisent Supabase Auth OAuth (`google` et `apple`). L’authentification sociale est incluse au forfait Supabase Free, dans ses quotas. Active les fournisseurs dans **Authentication → Sign In / Providers** et ajoute dans **URL Configuration** les URL locales, Cloudflare Production et Preview autorisées.

- **Google** : crée un client OAuth de type Web dans Google Cloud; dans Supabase, renseigne le client ID et le secret. Configure comme URL de redirection autorisée du client Google le callback affiché par Supabase (format `https://<project-ref>.supabase.co/auth/v1/callback`).
- **Apple** : configure un Services ID, un Team ID et une clé Sign in with Apple dans Apple Developer, puis renseigne les identifiants demandés par Supabase. Le programme Apple Developer coûte actuellement 99 USD par an; l’authentification elle-même n’ajoute pas de frais Supabase. Le secret client Apple doit être renouvelé tous les six mois. Apple ne renvoie pas le nom complet lors de ce flux web : le profil commence avec l’adresse e-mail et reste modifiable dans le site.

Pour les deux fournisseurs, ajoute aussi `http://localhost:5173` et le domaine Cloudflare dans les URLs de redirection autorisées par Supabase.

## Créer Supabase avant Cloudflare

Tu peux créer Supabase et initialiser les tables sans avoir encore le domaine Cloudflare. Pour essayer l’application en local, lance `npm run dev`, puis dans **Authentication → URL Configuration** utilise `http://localhost:5173` comme **Site URL** et autorise `http://localhost:5173/**` dans les URL de redirection. Après le déploiement Cloudflare, remplace la Site URL par le domaine final et ajoute les domaines Cloudflare de production et de prévisualisation aux URL autorisées. Supabase utilise ces réglages pour les retours des courriels d’invitation, de confirmation et de réinitialisation.

Les opérations sur les données sont vérifiées par RLS côté Supabase. L’interface seule ne constitue pas la protection.

### Changer l’adresse propriétaire

Transfère les ressources dans leurs services respectifs plutôt que de changer les adresses dans le code : GitHub permet de transférer le dépôt à un autre compte/organisation; Supabase et Cloudflare permettent d’ajouter des administrateurs et de déplacer le projet vers la bonne organisation selon les accès disponibles. Avant de retirer l’ancien compte, vérifie que le nouveau compte peut déployer le site, gérer les variables, inviter un chef et modifier la base. Garde au moins deux administrateurs de confiance.

## Tâches, rôles et calendrier

Le site remplace la feuille : tâches, événements, scouts, rôles et affectations sont conservés dans Supabase. La vue TODO suit l’équipe, les responsables, l’urgence, l’échéance, le lieu et l’avancement.

Les rôles sont indépendants des personnes et leurs affectations sont plusieurs-à-plusieurs, comme la colonne de rôles du tableau : une personne peut avoir plusieurs rôles et un rôle peut avoir plusieurs responsables. Les chefs s’inscrivent aux rôles dans **Mon profil**. Le menu déroulant **Mes rôles** n’affiche que les rôles choisis par la personne connectée pour la saison active. Chaque rôle ouvre son espace avec les responsables actifs, les activités, le lien Drive, les documents et les notes affichées en haut de page. Les rôles et les pages sont des données de Supabase présentées par des composants réutilisables, afin qu’une autre troupe puisse créer ses propres rôles. Dans l’onglet **TODO**, les sous-onglets regroupent la liste des tâches et les **Récurrences** : un modèle annuel associé à un rôle génère les tâches de la saison et évite les doublons. Les tâches déjà créées restent dans l’historique de leur saison.

Les descriptions de rôles documentées s’appuient sur le carnet de bord Alezan 2026-2027. Elles s’affichent dans les espaces de rôle et dans les panneaux des tâches liées au rôle. Les rôles sans description dans le carnet restent à compléter par le staff.

Chaque tâche dispose d’un **Panneau** accessible depuis la liste TODO par les chefs connectés. Il contient la description, le lien et le nom du fichier Drive, des TODO regroupés par mois (avec état et description) et un fil de notes horodatées avec leur auteur. Les TODO mensuels et les notes sont stockés dans `task_monthly_todos` et `task_notes`, liés à la ligne `tasks` correspondante.

L’onglet **Équipe** reprend les colonnes du CSV disponible : prénom, totem, contact, patrouille(s), rôles, tâches urgentes, à faire, en cours, terminées, total et avancement. « Urgente » est un indicateur qui peut se superposer à « à faire » ou « en cours »; le pourcentage d’une ligne correspond aux tâches finies sur le total de ses tâches. Une tâche partagée apparaît dans le suivi de chacun de ses responsables. Le tableau source contient aussi la ligne « TOUT le monde » pour les tâches du staff; la moyenne affichée reprend les membres et cette ligne. Les contacts ne sont pas inclus dans le seed d’exemple afin de ne pas publier de numéros personnels dans le code.

L’agenda permet de préciser la date et les heures, le lieu ou lien de visioconférence, les chefs responsables, les notes et le lien vers un document Drive (ordre du jour, compte rendu, etc.). Le seed Alezan facilite la transition; vérifie les données importées avant d’archiver le tableur.

## Google Drive

L’onglet **Documents** regroupe la recherche et les dépôts Google Drive, le registre Supabase et le tableau **Liste scout**. Le tableau scout peut être téléchargé et réimporté en CSV; les colonnes acceptées sont `Nom`, `Patrouille`, `Source`, `Statut` et `Notes`. Le CSV exporté comprend aussi un identifiant pour réimporter des modifications. Les autres liens Drive peuvent être classés par catégorie, saison et rôle. Les uploads depuis le site sont ajoutés automatiquement au registre. Le dossier sélectionné est enregistré dans `app_settings` pour tous les chefs. Chaque chef autorise son propre compte Google; ce compte doit déjà avoir accès au dossier partagé.

Les nouveaux fichiers envoyés sont renommés automatiquement selon le format `AAAA-MM-JJ_NomDuStaff_NomDuFichier.ext` (accents et espaces normalisés), pour faciliter le tri et les recherches. Le fichier d’origine sur l’ordinateur n’est pas renommé.

Pour activer l’intégration pour une troupe :

1. Crée un projet Google Cloud appartenant à l’organisation de la troupe.
2. Active **Google Drive API** et **Google Picker API**.
3. Configure l’écran de consentement OAuth et crée un identifiant **OAuth client ID → Web application**. Ajoute le domaine Cloudflare de production et le domaine de prévisualisation aux origines JavaScript autorisées.
4. Crée une clé API limitée à Google Picker API et Google Drive API; autorise `docs.google.com` et les domaines Cloudflare dans les restrictions HTTP de la clé.
5. Dans Cloudflare Pages, renseigne `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_API_KEY` et `VITE_GOOGLE_APP_ID`, puis redéploie.
6. Dans le site, connecte-toi comme chef, ouvre **Documents → Choisir le dossier**, autorise le compte Google et sélectionne le dossier partagé de la troupe.

Le projet Google Cloud peut être créé sans frais. Pour les appels REST Drive utilisés par cette application, Google annonce un niveau Standard gratuit avec quotas; il n’est pas nécessaire de souscrire à l’essai Cloud pour commencer. Les quotas et règles peuvent évoluer, donc vérifie la console avant une utilisation importante. L’essai général Cloud est distinct : nouveaux clients éligibles, 300 $ de crédit pendant 90 jours, sans facturation durant l’essai; il peut demander un moyen de paiement pour vérification. La création du projet Cloud ne veut pas dire que tu dois activer des services payants.

L’application demande la portée `drive.file`, qui donne un accès limité aux fichiers choisis/utilisés avec l’application. Le Picker permet de sélectionner un dossier; selon les droits Google Drive du compte, les fichiers enfants peuvent nécessiter que le dossier ou les fichiers soient explicitement accessibles à l’application. Si la liste du dossier reste vide, partage les documents concernés avec le compte Google utilisé et réessaie. Pour chercher arbitrairement dans tout un Drive, il faudrait demander une portée Drive plus large et faire vérifier l’application Google; ce n’est pas le mode retenu.

Les fichiers envoyés sont détenus par le compte Google qui autorise et effectue l’envoi. Pour conserver l’accès lors d’un changement d’adresse, utilise un Drive partagé appartenant à l’organisation, et assure-toi que chaque chef autorisé a accès à ce Drive avant d’uploader.

## Déploiement Cloudflare Pages

1. Dans Cloudflare **Workers & Pages → Create → Pages → Connect to Git**, connecte le dépôt de la troupe.
2. Choisis Vite; commande `npm run build`; dossier de sortie `dist`.
3. Ajoute toutes les variables `VITE_*` requises dans les environnements Production et Preview. Les variables doivent être définies avant chaque compilation.
4. Dans Supabase **Authentication → URL Configuration**, définis le domaine Pages de production comme **Site URL**, puis ajoute les URL de production et de prévisualisation dans **Redirect URLs**.
5. Déploie. Les prochains commits sur la branche principale déclenchent un nouveau déploiement.

## Structure

- `src/main.js` : interface, accès Supabase et espace Drive.
- `styles.css` : présentation responsive.
- `supabase/schema.sql` : schéma générique, sécurité RLS, saisons, rôles, documents et paramètres de staff.
- `supabase/migrations/20261209_staff_seasons_roles_documents.sql`, `20261210_staff_wide_templates.sql` puis `20261211_social_auth_approvals_scout_source.sql` : à exécuter dans cet ordre sur une base Alezan déjà initialisée. Elles ajoutent les saisons, les espaces par rôle, le registre de documents, les modèles annuels, l’adresse des profils pour les validations et la source des pistes scout.
- `src/pages/` : vues séparées de l’accueil, du profil, de l’équipe, des tâches, des récurrences, du calendrier, des documents, de la connexion et des espaces de rôle.
- `src/components/` et `src/lib/` : éléments communs et utilitaires CSV / HTML.
- `index.html`, `src/main.js`, `styles.css` : structure, orchestration de l’application et présentation responsive.
- `supabase/seed_alezan.sql` : exemple d’import Alezan, à ne pas utiliser tel quel par une autre troupe.
