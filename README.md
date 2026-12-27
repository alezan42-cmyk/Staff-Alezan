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

## Apparence et menu

- Couleurs, logo et photo : Paramètres › Apparence (aucun code).
- Logo par défaut, visible avant la connexion : `public/logo.svg`, `public/logo-mark.svg` et `public/app-icon-*.png` (ou `VITE_STAFF_LOGO`, `VITE_STAFF_LOGO_MARK`).
- Textes de bienvenue : `src/config/onboarding.config.js`.
- Menu, onglets du téléphone et icônes des pages, rôles et outils : `src/config/navigation.config.js`.
- Règles visuelles et rédactionnelles : [`DESIGN.md`](DESIGN.md).
- Le portail est exclu des moteurs de recherche (`public/_headers`, `index.html`) : à conserver, il contient des données de mineurs.

## Aperçu beta immédiat (sans compte ni configuration)

Le site connecté se lance en local avec `npm install`, puis `npm run dev`. Les comptes, tâches, rôles, scouts et événements sont alors lus et enregistrés dans Supabase. L’adresse locale `http://localhost:5173` ne rend pas le site public et ne nécessite pas Cloudflare.

## Configuration locale

Prérequis : Node.js 20+.

```sh
npm install
cp .env.example .env.local
npm run dev
```

Renseigne `.env.local` avant de te connecter : la valeur `YOUR_PROJECT` est un exemple et doit être remplacée par l’URL réelle du projet (pour Alezan : `https://coxkepingoqtdgyeznwn.supabase.co`) ainsi que sa clé publishable. Sans cela, le navigateur tentera de joindre un hôte inexistant.

| Variable | Obligatoire | Valeur |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Oui | URL du projet Supabase |
| `VITE_SUPABASE_ANON_KEY` | Oui | Clé publishable (ou ancienne clé `anon`) |
| `VITE_STAFF_NAME` | Non | Nom affiché; par défaut `Alezan Staff` |
| `VITE_SEASON` | Non | Saison de départ, par exemple `2026-2027`. Une fois l'assistant utilisé (Paramètres → « Passer à la saison »), la saison active est enregistrée en base et prime sur cette variable |
| `VITE_GOOGLE_CLIENT_ID` | Pour Drive | ID OAuth de l’application Web Google |
| `VITE_GOOGLE_API_KEY` | Pour Drive | Clé API limitée à Picker et Drive API |
| `VITE_GOOGLE_APP_ID` | Pour Drive | Numéro du projet Google Cloud |
| `VITE_GOOGLE_DRIVE_FOLDER_ID` | Non | ID d’un dossier Drive déjà sélectionné/configuré |

Les variables `VITE_*` sont publiques dans le navigateur. N’y mets jamais une clé privée, un secret OAuth client, une clé Supabase `service_role` ou un jeton de rafraîchissement.

## Préparer Supabase

1. Crée le projet dans le compte/organisation qui doit le posséder à long terme.
2. Exécute `supabase/schema.sql` dans le SQL Editor. Il crée les tables, les règles RLS et la table de paramètres partagés. Il ne contient pas les données propres à une troupe.
3. Pour initialiser Alezan, exécute ensuite `supabase/seed_alezan.sql`. Ne lance pas ce fichier pour une autre troupe. L’import apporte les 17 tâches observées dans la feuille actuelle et les 9 patrouilles de la capture (sans les Colibris); les numéros de téléphone ne sont pas importés. Il ne crée aucun membre du staff, compte ou profil : chaque chef crée son compte, un chef déjà validé approuve l'inscription (Équipe), puis il complète son profil et choisit ses saisons dans « Mon profil ». Une personne = un profil ; il n'existe plus de fiche de staff séparée.
4. Pour créer un compte depuis l’application, active **Authentication → Sign In / Providers → Allow new users to sign up**. Le déclencheur SQL crée automatiquement un profil `member` et conserve son adresse e-mail pour la demande d’accès.
5. Un chef déjà autorisé ouvre **Équipe → Inscriptions à valider** et clique sur **Valider l’inscription**. Il n’est plus nécessaire de modifier le statut dans le SQL Editor. Les comptes en attente ne peuvent pas lire les données du staff.

Après son autorisation et sa connexion, le chef ouvre **Mon profil** depuis le bouton de profil en haut à gauche et complète son prénom, nom, totem, date de naissance et contact. Sa fiche `staff_members` est créée à l’enregistrement du profil : aucune fiche ne doit être préparée à l’avance. Si cette personne figure déjà dans le listing d’Alezan, elle peut facultativement relier son compte à cette fiche. Elle indique ensuite ses saisons de participation puis coche ses rôles. **Mes rôles** n’affiche que les rôles choisis par la personne connectée pour la saison actuelle. L’historique des saisons passées est conservé. Le lien compte ↔ fiche staff est conservé dans `profiles.staff_member_id`, les coordonnées de staff dans `staff_members`, les années dans `staff_seasons`, et les rôles dans `role_assignments`.

La connexion au portail se fait par adresse e-mail et mot de passe. Les boutons de connexion Google et Apple ont été retirés. L’autorisation Google pour l’intégration Drive reste séparée et ne sert qu’à choisir, rechercher ou déposer des documents.

## Créer Supabase avant Cloudflare

Tu peux créer Supabase et initialiser les tables sans avoir encore le domaine Cloudflare. Pour essayer l’application en local, lance `npm run dev`, puis dans **Authentication → URL Configuration** utilise `http://localhost:5173` comme **Site URL** et autorise `http://localhost:5173/**` dans les URL de redirection. Après le déploiement Cloudflare, remplace la Site URL par le domaine final et ajoute les domaines Cloudflare de production et de prévisualisation aux URL autorisées. Supabase utilise ces réglages pour les retours des courriels d’invitation, de confirmation et de réinitialisation.

Les opérations sur les données sont vérifiées par RLS côté Supabase. L’interface seule ne constitue pas la protection.

### Changer l’adresse propriétaire

Transfère les ressources dans leurs services respectifs plutôt que de changer les adresses dans le code : GitHub permet de transférer le dépôt à un autre compte/organisation; Supabase et Cloudflare permettent d’ajouter des administrateurs et de déplacer le projet vers la bonne organisation selon les accès disponibles. Avant de retirer l’ancien compte, vérifie que le nouveau compte peut déployer le site, gérer les variables, inviter un chef et modifier la base. Garde au moins deux administrateurs de confiance.

## Tâches, rôles et calendrier

Le site remplace la feuille : tâches, événements, scouts, rôles et affectations sont conservés dans Supabase. Une tâche peut viser une ou plusieurs équipes, une ou plusieurs personnes, ou les deux. Elle n’existe qu’une fois et son état (« à faire », « en cours », « terminée ») est partagé par toutes les personnes concernées. L’entrée **Mes tâches**, juste après Accueil, filtre les tâches liées à tes rôles ou à ton nom/totem. Les modèles annuels de l’onglet « Tâches » génèrent les tâches récurrentes de la saison.

Les rôles sont indépendants des personnes et leurs affectations sont plusieurs-à-plusieurs, comme la colonne de rôles du tableau : une personne peut avoir plusieurs rôles et un rôle peut avoir plusieurs responsables. Les chefs s’inscrivent aux rôles dans **Mon profil**. Le menu déroulant **Mes rôles** n’affiche que les rôles choisis par la personne connectée pour la saison active. Chaque rôle ouvre son espace avec les responsables actifs, les activités, le lien Drive, les documents et les notes affichées en haut de page. Les rôles et les pages sont des données de Supabase présentées par des composants réutilisables, afin qu’une autre troupe puisse créer ses propres rôles. Dans l’onglet **TODO**, les sous-onglets regroupent la liste des tâches et les **Récurrences** : un modèle annuel associé à un rôle génère les tâches de la saison et évite les doublons. Les tâches déjà créées restent dans l’historique de leur saison.

Les descriptions de rôles documentées s’appuient sur le carnet de bord Alezan 2026-2027. Elles s’affichent dans les espaces de rôle et dans les panneaux des tâches liées au rôle. Les rôles sans description dans le carnet restent à compléter par le staff.

Les descriptions de rôle acceptent les formules LaTeX : `$E=mc^2$` pour une formule dans une phrase, ou `$$\sum_{i=1}^{n} i$$` sur une ligne séparée pour une formule centrée. Tout le staff voit les formules rendues; seul un compte **Web developer** peut en créer, modifier ou supprimer. Les responsables d’un rôle peuvent toujours modifier le texte en conservant ses formules existantes. Les URL `https://…` (ou `\url{https://…}`) deviennent des liens cliquables.

Chaque tâche dispose d’un **Panneau** accessible depuis la liste TODO par les chefs connectés. Il contient la description, le lien et le nom du fichier Drive, des TODO regroupés par mois (avec état et description) et un fil de notes horodatées avec leur auteur. Les TODO mensuels et les notes sont stockés dans `task_monthly_todos` et `task_notes`, liés à la ligne `tasks` correspondante.

L’onglet **Équipe** reprend les colonnes du CSV disponible : prénom, totem, contact, patrouille(s), rôles, tâches urgentes, à faire, en cours, terminées, total et avancement. « Urgente » est un indicateur qui peut se superposer à « à faire » ou « en cours »; le pourcentage d’une ligne correspond aux tâches finies sur le total de ses tâches. Une tâche partagée apparaît dans le suivi de chacun de ses responsables. Le tableau source contient aussi la ligne « TOUT le monde » pour les tâches du staff; la moyenne affichée reprend les membres et cette ligne. Les contacts ne sont pas inclus dans le seed d’exemple afin de ne pas publier de numéros personnels dans le code.

L’agenda permet de préciser la date et les heures, le lieu ou lien de visioconférence, les chefs responsables, les notes et le lien vers un document Drive (ordre du jour, compte rendu, etc.). **Télécharger le calendrier (.ics)** exporte les événements afin de les ajouter dans Google Calendar, Apple Calendar ou un autre agenda. Le seed Alezan facilite la transition; vérifie les données importées avant d’archiver le tableur.

Dans **Équipe**, la section **Adresses e-mail du staff** liste les adresses des chefs de la saison en cours. Tu peux copier les adresses pour les coller dans le champ Cci de Gmail ou ouvrir un nouveau message.

Dans **Patrouilles**, la troupe s’affiche en colonnes colorées inspirées du tableau de référence. Les chefs peuvent créer, renommer et retirer des patrouilles, ajouter des scouts et changer leurs affectations. La liste est conservée dans les tables `scouts` et `patrols`. Les saisons actuelle et suivante ont chacune leur vue. **Passer à l’année suivante** fait avancer les libellés de type `Pio1` vers `Pio2` et déplace les fiches de la saison choisie vers la suivante; les nouveaux scouts peuvent ensuite être ajoutés et répartis manuellement.

L’import XLSX se fait dans le navigateur : choisis la feuille, la ligne des en-têtes, puis les colonnes correspondant au nom/prénom, à l’année, à la date de naissance et aux coordonnées. Un filtre permet de limiter l’import à une valeur de colonne (par exemple `Pio2` en colonne C). Un aperçu est affiché avant confirmation. Les lignes absentes du fichier ne sont jamais supprimées. Le lecteur XLSX est chargé depuis le CDN officiel SheetJS au moment de l’import/export; une connexion Internet est donc nécessaire pour ces actions.

## Rappel automatique des programmes de réunion

Chaque jour à 07:00 UTC (08:00 en hiver, 09:00 en été à Bruxelles), `pg_cron` appelle la fonction `remind-programs` (JWT désactivé, authentifiée par le secret `cron_secret` stocké dans `public.app_secrets`). Les responsables d'une réunion dans les 7 jours dont le programme (nom ou lien du fichier) n'est pas indiqué reçoivent « Vous avez « réunion » du … à préparer » ; une seule fois par réunion, et déplacer la réunion réarme le rappel. Il suppose le système de notifications Web Push (table `push_subscriptions`, clés `push_config`).

Mise en place : appliquer `supabase/migrations/20270101_program_reminders.sql`, déployer `supabase/functions/remind-programs`, puis renseigner l'adresse de la fonction :

```sql
insert into public.app_secrets values ('functions_url','https://<ref>.supabase.co/functions/v1/remind-programs')
on conflict (name) do update set value = excluded.value;
```

## Code d'accès du staff

À l'inscription (ou sur l'écran « Inscription en attente »), saisir le **code du staff** ouvre l'accès tout de suite : la fonction `join_staff` passe le profil en chef si le code est bon (5 erreurs maximum par 15 minutes). Le code est stocké côté serveur (`public.app_secrets`), visible et modifiable uniquement par un chef dans **Paramètres → Code d'accès du staff** ; à changer à chaque renouvellement d'équipe. Sans code, un chef peut toujours valider l'inscription à la main (page Équipe). Migration : `supabase/migrations/20270103_staff_join_code.sql` (suppose `app_secrets`, créée par la migration des rappels).

## Plan de camp (Intendance)

Dans l'espace de rôle **Intendance**, « Plans de camp » permet de préparer un camp : dates, intendants de l'année (téléphone facultatif), effectifs par jour, repas par créneau (recettes existantes ou texte libre) et produits en plus. Les quantités à acheter sont calculées à partir des recettes (quantités par personne) et récapitulées par catégorie, par jour et pour tout le camp. Tout s'enregistre automatiquement ; l'export PDF passe par l'impression du navigateur (« Enregistrer au format PDF ») et l'export LaTeX produit un fichier `.tex`.

Pour un autre staff : les créneaux de repas et les catégories d'achat (avec mots-clés) se règlent dans `src/config/staff.config.js` (`MEAL_SLOTS`, `SHOPPING_CATEGORIES`). Migration : `supabase/migrations/20270104_camp_plans.sql`. Les téléphones d'intendants sont supprimés avec le plan : supprime les plans de camp périmés comme les autres données personnelles.

## Réseaux sociaux (coffre chiffré)

Dans l’espace de rôle **Réseaux sociaux** (distinct de Communication, qui gère e-mails et listings), le coffre stocke le lien de chaque compte, l'adresse e-mail et le mot de passe. Les identifiants sont **chiffrés dans le navigateur** (AES-GCM 256, clé dérivée de la phrase secrète par PBKDF2-SHA256, 600 000 tours, `src/lib/vault.js`) : la base ne contient que du texte chiffré, ni Supabase, ni le développeur, ni les autres chefs ne peuvent les lire sans la phrase secrète. Elle n'est enregistrée nulle part : **si elle est perdue, les mots de passe sont irrécupérables** (il faut alors supprimer le coffre et ressaisir les comptes). Seuls les chefs inscrits au rôle Réseaux sociaux cette saison (et les web developers) peuvent lire/écrire ces tables (RLS, `private.can_manage_role`). Le coffre se verrouille seul après 5 minutes, les mots de passe affichés se masquent après 15 s et le presse-papiers est vidé après 30 s. Passation annuelle : le responsable sortant transmet la phrase, le nouveau peut la changer (« Changer la phrase secrète »). Réglages : constantes en tête de `src/pages/social-vault-page.js`. Migration : `supabase/migrations/20270108_social_vault.sql`.

## Fusionner un export Google Contacts (Communication)

Dans le rôle **Communication**, « Fusionner un export Google Contacts » lit le CSV exporté de Google Contacts **dans le navigateur** (le fichier n'est jamais envoyé ni stocké). Seuls les contacts portant l'étiquette de la saison (`PARENT_CONTACT_LABEL`, par défaut « Parents 2026-2027 », la casse est ignorée à l’import) sont gardés ; le type papa / maman / NP (non précisé) est déduit du nom (« DUPONT (maman) »), puis chaque contact est rattaché aux scouts de la saison par totem exact ou nom de famille (le nom de famille est lu en MAJUSCULES, fratrie incluse). Un aperçu permet de corriger le type, de décocher ou de rattacher à la main les contacts sans correspondance, avant d'écrire dans `parent_contacts` (une ligne par adresse et par scout, protégée par la permission « parent_contacts »). Le bouton « Copier » peut alors filtrer Tous / Papas / Mamans / NP, en fusionnant ces contacts avec les adresses des fiches scout. Les adresses sont rattachées aux scouts : le tableau des scouts affiche les colonnes **E-mails maman / papa / NP** (plusieurs adresses possibles, modifiables via « Modifier le tableau » ou la fiche scout) ; les anciennes colonnes « E-mail parent 1 / 2 » ne servent plus que de repli pour les archives, leurs adresses ayant été recopiées en NP sans doublon (`20270110_parent_emails_to_contacts.sql`). Migrations : `20270109_parent_contact_kinds.sql`, `20270110_parent_emails_to_contacts.sql`. Ne commit jamais le CSV : il contient des données personnelles (`.gitignore` bloque les `*.csv` à la racine).

## Exporter vers Google Contacts (Communication)

« Exporter pour Google Contacts » (page Communication) télécharge un CSV au format Google Contacts : un contact par parent ou groupe de parents, nommé « NOM Prénom (Totem) - Maman / Papa / NP » (frères et sœurs regroupés : « NOM Prénom1 (Totem1) et Prénom2 - Maman »), avec toutes ses adresses (E-mail 1, 2, 3…) et l'étiquette de la nouvelle année (« Parents 20XX-20XX », réglable). Les chefs font partie du listing : la carte « Chefs et leurs parents » enregistre leurs parents (maman / papa / NP) et permet d'ajouter un co-staffeur sans compte (table `staff_contacts`, même permission « parent_contacts »). L'adresse du chef lui-même est exportée en « - Chef » (case à cocher) et n'est pas réimportée comme parent. Le fichier contient des données de mineurs : ne le partage pas et ne le commit jamais. Migration : `supabase/migrations/20270111_staff_contacts.sql`.

## Outils

Le menu **Outils** regroupe de petits outils pour le staff (`#/outils`). Premier outil : **Coureur des bois** (`#/outils/coureur-des-bois`) : codes du badge correspondant à coder/décoder (A vaut K et autres décalages, morse, Nokia, Vigenère, alphabet chinois, ssccoouutt, samouraï, code par référence) et mémo du carnet (pilote, intendant). La logique est dans `src/lib/scout-codes.js` (testée), l'écran et le texte du mémo dans `src/tools/coureur-des-bois.js`. Pour ajouter un outil : créer `src/tools/<nom>.js` (fonctions `render` et `mount`) puis l'ajouter à `src/tools/registry.js`. Les outils fonctionnent entièrement dans le navigateur, sans données personnelles.

### Bourse des patrouilles

Jeu de bourse (`#/outils/bourse`) : les épreuves donnent ou retirent des liquidités, les achats/ventes font bouger les cours des sections. Le bouton « Écran des cours » ouvre `#/outils/bourse-ecran` (projecteur, plein écran) dans un autre onglet du **même navigateur** : la synchronisation est en direct.

- Réglages (actions, prix, patrouilles, budget, impact des échanges) : `src/config/bourse.config.js`.
- Logique pure et testée : `src/lib/bourse.js`.
- Aucune donnée personnelle : la partie est sauvegardée dans le navigateur uniquement (localStorage), rien n'est envoyé à Supabase. L'écran des cours demande tout de même d'être connecté.

### Simulateur de pilotis

Outil `#/outils/pilotis` : des carrés de 2 × 2 m avec un plancher à 2,20 m, des perches, bâches, planchers, tissages, échelles et tables posés en 3D.

- **Noms des perches** : `V01` verticale, `H01` horizontale gauche-droite, `T01` transversale avant-arrière ou en biais. La numérotation est recalculée à chaque changement : imprime les plans quand le pilotis est terminé.
- **Longueurs** : une horizontale couvre deux carrés et fait 4,20 m, soit 10 cm à chaque bout pour le brelage. L'onglet « Réglages » permet une perche par carré (2,20 m) ou les plus longues possible. Un poteau est toujours d'un seul tenant, sauf si on accepte les poteaux en deux morceaux.
- **Cohérence** : `src/lib/pilotis-check.js` suit les brelages depuis le sol et signale en rouge ce qui n'est pas porté, ce qui tient par un seul point, un lit sans perche sur ses deux longs côtés, une tente qui dépasse du plancher ou une échelle sans appui.
- **Nœuds** : chaque endroit où des perches sont brêlées porte un numéro (`N01`, `N02`…), avec la liste des perches à attacher.
- **Personnages** (`src/lib/pilotis-people.js`) : chef de 1,80 m et scout de 1,65 m (`people` dans la config), au sol ou sur un plancher. En cliquant dessus, on lit la place qui reste au-dessus de la tête.
- **Mode d'emploi** (`src/lib/pilotis-lessons.js`) : tutoriel pas à pas, dont les dessins sont faits par le simulateur. Chaque étape ouvre le bon outil et se coche quand c'est fait.
- **Limites des scouts** (`scoutLimits` dans la config, `src/lib/pilotis-limits.js`) : sur leur page, base de 2 × 2 cases, 1 étage et 2 avancées. Une avancée est une case de plancher, de toit ou de coin coussins hors de la base. Un plan plus grand s'ouvre, mais ne peut plus grandir.
- **Lien pour les scouts** : l'adresse `/pilotis` (`scoutPage` dans la config) ouvre seulement le simulateur, sans compte, sans profil, sans onglet Réglages et sans lien vers le site. L'outil du staff a un bouton « Copier le lien ». La page est fabriquée par `vite.offline.config.js` à partir de la version sans wifi et ne reçoit du staff que son nom, imprimé sur les plans. Les plans restent sur l'appareil du scout ; il les envoie avec « Télécharger le projet ». Si l'adresse change : adapter aussi `public/sw.js`, `public/_headers` et `public/pilotis-scouts.webmanifest`.
- **Sans wifi** : `npm run build` produit aussi `pilotis-hors-ligne.html`, l'outil complet dans un seul fichier. On le télécharge depuis « Utiliser sans wifi » (ordinateur, double-clic) ou on ouvre `/pilotis-hors-ligne` une fois avec du réseau puis « Ajouter à l'écran d'accueil » (téléphone). Cette page est accessible sans compte : elle ne contient que l'outil, aucune donnée du staff.
- **Étages** : « Étage de travail » choisit la hauteur où l'on pose. On peut ajouter, copier, déplacer ou supprimer un étage.
- **Tentes** : Alpino et T-Event, 4 × 4 m ou 4 × 6 m (`tents` dans la config). Les poteaux sous le faîte dépassent de 90 cm. Les perches de tendeurs se placent à 1 m des côtés de chaque tente ; les tendeurs des coins, des bouts du faîte et de l'avancée vont au sol. Leur longueur est calculée.
- **Sens** : chaque carré a sa séparation avant-arrière ou gauche-droite (« Sens de la séparation » avant de poser, « Tourner une séparation » après, ou tout l'étage). Les lits suivent. Une tente a quatre sens, choisis avant ou après la pose.
- **Lits** : un tissage de 1 × 2 m entre deux séparations, un par un ou avec « Remplir de lits ».
- **Camp autour** : chapiteau 10 × 5 m, shelters 6 × 8 m et 5 × 6 m, trois SNJ (`bigTents` dans la config, avec le nombre en stock), voiture, camionnette et remorque (`vehicles`). Ils se posent au sol, ne comptent ni dans les perches ni dans la découpe, et figurent sur le « Plan du camp ». L'outil signale ce qui se chevauche ou dépasse le stock. Calculs : `src/lib/pilotis-camp.js`.
- **Plusieurs modèles** : la liste « Modèle ouvert » garde plusieurs projets dans le navigateur (nouveau, dupliquer, supprimer). « Poser un autre modèle » en ajoute une copie sur le terrain ouvert, par exemple un pilotis par patrouille (`src/lib/pilotis-merge.js`).
- **Zones** : emplacements nommés (pilotis de patrouille, cuisine, feu, jeux, parking…), déplaçables et orientables, sans perches. Liste de départ : `zones` dans la config ; calculs : `src/lib/pilotis-zones.js`.
- **Assemblage** : une perche dessinée à la main se pose seule à côté des poteaux et sur (ou sous) celles qu'elle croise ; deux poteaux dans le prolongement l'un de l'autre n'en font qu'un (`src/lib/pilotis-joints.js`). Sous une tente, les poteaux du faîte dépassent de 1 m (`tentPost`, réglable). Pour une pente, on clique d'une perche basse à une perche haute (ou « La fin monte de ») : la perche se pose sur ses appuis et les poteaux trop courts montent (`postReach`). Une bâche plate prend la pente des chevrons.
- **Plein écran** : bouton dans la vue 3D ou touche F ; « Panneaux » masque ou affiche les outils.
- **Grille** : elle s'agrandit quand on pose un carré juste à côté (`gridReach`), ou avec l'outil « Agrandir ou déplacer la grille » (poignées dans la vue 3D, boutons + et −). La réduire s'arrête aux carrés construits : rien n'est effacé. La croix déplace le pilotis sur le terrain (`src/lib/pilotis-grid.js`).
- **Terrain** : « Choisir le terrain sur la carte » ouvre une carte (`src/tools/pilotis-map.js`, Leaflet) où l'on clique les coins de la prairie, jusqu'à 600 m de côté. On peut aussi donner des coordonnées ou un lien Google Maps. L'outil charge la photo aérienne et le relief (Wallonie, Flandre, France ; serveurs dans `terrain` de la config). On peut aussi importer une image. « Suivre le relief » allonge les poteaux du bas par pas de 10 cm. Seul l'endroit cherché est envoyé, à l'ouverture de la carte et au chargement. En cas d'échec, la raison de chaque serveur est affichée. La photo est gardée dans le navigateur et dans le fichier du projet. Calculs : `src/lib/pilotis-terrain.js`.
- **Découpe résumée** : les perches coupées de la même façon tiennent sur une ligne ; le détail perche par perche est dans l'Excel.
- **Rendu réaliste** : bouton « Réaliste » au-dessus de la 3D. Bois, toiles, brelages, prairie et ciel sont dessinés par le code (`src/tools/pilotis-real.js`), sans image à charger. Le dossier PDF contient cette vue.
- **Toit en pente et coin coussins** (`src/lib/pilotis-roofs.js`) : nombre de cases au choix. Le toit se glisse sous la terrasse de l'étage choisi, avec sa bâche, et l'eau coule du côté choisi ; le coin coussins est un seul tissage de 2 × 2 m, à 75 cm. Un toit collé au pilotis s'appuie sur sa poutre. Les chevrons et les séparations se répartissent à égale distance, ou au plus près si une perche est sur le passage (`spread`). Une bâche verticale posée sous un toit suit sa pente (`src/lib/pilotis-walls.js`). Deux vaisseliers au même poteau et à la même hauteur font un coin rentrant ou sortant : leurs longueurs se croisent, un seul tisse le coin (`dishCorners`). Deux toits côte à côte, de même hauteur et de même sens, n'en font qu'un. Dans un carré, table et bancs n'ont pas de pieds : deux traverses et deux perches entre les poteaux ; contre le pilotis, ils ne plantent un pied que là où il manque un poteau. Deux objets voisins partagent poteaux et poutres ; ce qui traverserait une perche est refusé à la pose (`clashOf`). Les deux utilisent les poteaux déjà là et n'en ajoutent que s'il en manque.
- **Préfabriqués** : terrasse, échelle, palier, garde-corps, croix de stabilité, lit superposé, table, banc, table à feu, vaisselier, armoire, portique. Dimensions de départ : `prefabs` dans la config ; leurs perches : `src/lib/pilotis-prefabs.js`.
- **Découpe** : entre les perches reçues (longueur et nombre, plusieurs longueurs possibles), l'outil dit quel morceau couper dans quelle perche. Sans nombre, il dit combien en commander.
- **Exports** : dossier PDF (vues 3D, plans 2D, perches, découpe), Excel, et **Télécharger le projet** : un fichier `.json` à garder dans le Drive et à rouvrir une autre année avec « Ouvrir un projet ».
- Réglages et modèles de départ : `src/config/pilotis.config.js`. Calculs testés : `src/lib/pilotis.js`, `pilotis-cuts.js`, `pilotis-plans.js`, `pilotis-export.js`. La 3D (`src/tools/pilotis-3d.js`, three.js) n'est chargée qu'à l'ouverture de l'outil.
- Aucune donnée personnelle, rien n'est envoyé à Supabase : la sauvegarde automatique reste dans le navigateur.
- L'outil calcule des longueurs, pas la résistance : un chef vérifie la structure sur place.

## Changer de saison

Chaque été, un chef ouvre **Paramètres → Passer à la saison suivante** et suit les quatre étapes : préparer l'équipe (membres qui continuent et leurs rôles), faire avancer les scouts (Patrouilles, annulable), vérifier les fiches expirées (Vie privée), puis basculer. La saison active est enregistrée dans `app_settings` (clé `current_season`) : aucun redéploiement n'est nécessaire et un sélecteur permet de revenir en arrière. Les nouveaux chefs créent simplement leur compte ; un chef existant approuve la demande dans Équipe, puis les ajoute à la saison dans Paramètres.

## Google Drive

L’onglet **Documents** regroupe la recherche et les dépôts Google Drive, le registre Supabase et le tableau **Liste scout**. Le tableau scout peut être téléchargé et réimporté en CSV; les colonnes acceptées sont `Nom`, `Patrouille`, `Source`, `Statut` et `Notes`. Le CSV exporté comprend aussi un identifiant pour réimporter des modifications. Les documents portent deux étiquettes : l’année (`2026-2027`) et une catégorie calquée sur les dossiers Drive, notamment `Trésorerie`, `TODO`, `Réu de staff`, `Présences`, `Pharmacie`, `Past'Alezan`, `Logo`, `Listing`, `Jeux`, `Intendance`, `Guinguette`, `Convocations`, `Camp`, `Badges pendant l'année`, `Badges` et `24H BDC`. Les catégories restent saisissables librement. Les uploads depuis le site sont ajoutés automatiquement au registre. Le dossier sélectionné est enregistré dans `app_settings` pour tous les chefs. Chaque chef autorise son propre compte Google; ce compte doit déjà avoir accès au dossier partagé.

Les nouveaux fichiers envoyés sont renommés automatiquement selon le format `AAAA-MM-JJ_NomDuStaff_NomDuFichier.ext` (accents et espaces normalisés), pour faciliter le tri et les recherches. Le fichier d’origine sur l’ordinateur n’est pas renommé.

Pour activer l’intégration pour une troupe :

1. Crée un projet Google Cloud appartenant à l’organisation de la troupe.
2. Active **Google Drive API** et **Google Picker API**.
3. Configure l’écran de consentement OAuth et crée un identifiant **OAuth client ID → Web application**. Ajoute le domaine Cloudflare de production et le domaine de prévisualisation aux origines JavaScript autorisées.
4. Crée une clé API limitée à Google Picker API et Google Drive API; autorise `docs.google.com` et les domaines Cloudflare dans les restrictions HTTP de la clé.
5. Dans Cloudflare Pages, renseigne aussi `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` avec les identifiants du projet Supabase de la troupe. Dans Cloudflare Pages, renseigne `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_API_KEY` et `VITE_GOOGLE_APP_ID`, puis redéploie.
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
- `supabase/schema.sql` : schéma générique, sécurité RLS, saisons, rôles, documents, tâches d’équipe et suivi individuel.
- `supabase/migrations/20261209_staff_seasons_roles_documents.sql`, `20261210_staff_wide_templates.sql`, `20261211_social_auth_approvals_scout_source.sql`, puis `20261212_scout_roster_and_staff_profiles.sql` : à exécuter dans cet ordre sur une base déjà initialisée. La dernière migration ajoute les champs de profil et les tables de scouts/patrouilles.
- `src/pages/` : vues séparées de l’accueil, du profil, de l’équipe, des patrouilles, des tâches, des récurrences, du calendrier, des documents, de la connexion et des espaces de rôle.
- `src/components/` et `src/lib/` : éléments communs et utilitaires CSV / XLSX, calendrier ICS et HTML.
- `index.html`, `src/main.js`, `styles.css` : structure, orchestration de l’application et présentation responsive.
- `supabase/seed_alezan.sql` : exemple d’import Alezan, à ne pas utiliser tel quel par une autre troupe.


## Changements récents

- Le calendrier affiche les événements avec horaires, lieu, responsables et lien de fichier; export iCalendar (.ics) conservé.
- Les promotions des scouts gardent une trace par lot et peuvent être annulées. La progression reconnait Eclai-1 → Eclai-2 → Eclai-3 → Eclai-4 → Pio1, puis Pio1 → Pio2.
- Les fiches scouts ont un téléphone propre et deux contacts parents. Le listing Patrouilles peut être filtré, exporté en XLSX ou imprimé en PDF filtré.
- Les chefs de patrouille sont affectés par saison depuis le profil.
- Les notes de rôle peuvent être éditées, supprimées et déplacées. Les rôles peuvent être renommés ou supprimés (archivés pour préserver l’historique). « 24h vélo » a été fusionné dans « 24h ».
- Les tâches suivent le classeur : affectation à une équipe, à une personne ou aux deux. La vue **Mes tâches** est filtrée automatiquement; l’état reste commun à la tâche.
- Une entrée du registre scout dans Documents peut pointer vers une fiche de scout dans Patrouilles.

### Migration Supabase

La migration `20261213_roster_roles_notes.sql` a été appliquée au projet Alezan. Pour un autre staff ou un autre projet Supabase, exécute `supabase/schema.sql` dans l’éditeur SQL. Le schéma de base ajoute les colonnes de contacts, l’historique des promotions, l’affectation des chefs de patrouille par saison, la gestion des notes et l’archivage des rôles. La remise en état du listing déjà importé est une opération propre à l’instance Alezan et ne s’applique pas aux autres staffs.

## Paramètres, années scouts et présence

- Les saisons d’inscription au staff et les chefs de proximité sont réglés au même endroit dans **Paramètres**. Les profils ne gèrent plus ces deux réglages.
- Les patrouilles exigent un genre Filles/Garçons et leur couleur est générée automatiquement. Pour Alezan : Marmottes, Girafes, Gazelles et Lynx sont des patrouilles filles ; Jaguars, Bisons, Cougars, Faucons et Condors sont des patrouilles garçons.
- Le suivi annuel ne garde que les sections ECLAI-1 à ECLAI-4. Chaque changement conserve une fiche d’année dans `scout_year_records`. Eclai-4 n’est pas promu dans le listing Pio.
- Le rôle Présence possède sa page XLSX. Le rôle Communication a son répertoire des contacts parents avec import/export CSV.
- Les fiches scouts, le registre scout, les fiches des chefs, l’historique annuel, les présences et les e-mails parents ont RLS forcé et des politiques réservées aux comptes chef. Ne jamais utiliser une clé Supabase service role dans le navigateur.

Pour une nouvelle installation Alezan, exécute `supabase/schema.sql`, puis `supabase/seed_alezan.sql`. Pour le projet Alezan déjà en service, les migrations `20261214_settings_history_presence_parents.sql` et `20261215_archive_patrols.sql` sont appliquées. Les patrouilles retirées sont archivées et peuvent être réactivées sans effacer les anciens rattachements. Les rôles Présence et Communication utilisent leurs modules dans `src/pages/roles/`; les autres rôles gardent la page de base commune, avec leur propre fiche Drive, notes, tâches et documents liés par identifiant de rôle.


## Mise à jour du 16 décembre 2026

Pour ajouter les adresses e-mail des parents et les recettes d’Intendance sur une base déjà créée, exécute `supabase/migrations/20261216_parent_emails_and_recipes.sql` dans l’éditeur SQL Supabase. Cette migration ajoute deux colonnes e-mail au dossier scout et une table `role_recipes` protégée par RLS, réservée aux chefs. Pour une nouvelle base, `supabase/schema.sql` contient déjà ces changements.

Les rôles et leurs responsables se règlent désormais dans **Paramètres**. Le calendrier permet de modifier et supprimer chaque événement. Le listing scouts réutilise le même composant dans **Patrouilles** et **Documents**. La page Intendance gère les recettes et calcule les ingrédients selon le nombre de personnes.

Sur la base Alezan déjà existante, exécute `supabase/migrations/20261222_simple_task_assignments.sql` dans le SQL Editor Supabase. Pour vider toutes les tâches et les recréer à partir des 17 lignes de l’onglet « TODO » et des 11 modèles de l’onglet « Tâches », exécute ensuite `supabase/reset_tasks_alezan.sql`. Cette remise à zéro efface les tâches, leurs notes et leurs listes mensuelles; elle conserve les rôles, les scouts, le calendrier, les documents et les modèles personnalisés. Le fichier SQL est volontairement propre au staff Alezan.

## Ergonomie, exports et accès

- Un nouveau chef doit être approuvé, puis relier son compte à sa fiche staff depuis **Mon profil**. Le site ouvre cette étape avant les autres pages si aucune fiche n’est encore associée.
- La page de connexion propose « Mot de passe oublié ? ». Configure l’URL du site (localhost pour les essais et l’URL Cloudflare en production) dans les URL de redirection autorisées de Supabase Auth.
- Les fiches scouts, contacts et archives annuelles sont visibles depuis les listings Patrouilles, Documents et Communication. Le tableau propose une seule commande d’édition, avec les détails repliés par scout.
- L’export du listing scout et des contacts parents est en XLSX et permet de choisir les colonnes. L’import des e-mails parents accepte un CSV.
- Les patrouilles et les scouts à répartir sont repliables afin de garder une vue d’ensemble lisible.
- Les réunions se modifient dans Calendrier. L’accueil montre seulement les prochains rendez-vous, sans commandes de modification.
- Les ingrédients des recettes d’Intendance se saisissent dans des champs quantité, unité et ingrédient; le calcul par nombre de personnes est disponible.


## Mise à jour calendrier, recettes et exports

Pour une base existante, exécute les migrations dans l’ordre : `20261216_parent_emails_and_recipes.sql`, puis `20261217_calendar_all_day_recipe_categories.sql`. La seconde ajoute l’indicateur de journée entière aux événements et les catégories Petit dej, Diner, Souper, Gouter et 5e bouffe aux recettes. `supabase/schema.sql` intègre le schéma complet pour une nouvelle installation.

Les horaires suggérés sont 14 h–17 h 30 pour une réunion classique et toute la journée pour une grande journée. Les événements peuvent durer plusieurs jours : renseigne les dates « Du » et « Au »; l’événement apparaît dans chaque journée concernée et l’export ICS conserve cette durée. Pour une base existante, applique `supabase/migrations/20261220_calendar_event_date_range.sql`. Le listing scout conserve une mise en page tabulaire pendant l’édition; les pages Documents et Communication proposent aussi filtre et tri par patrouille. Les exports XLSX portent sur les lignes visibles et permettent de choisir les colonnes.


### Accès Web developer et gestion des rôles

Sur une base Alezan déjà installée, applique `supabase/migrations/20261218_webdeveloper_role_management.sql` dans le SQL Editor Supabase. Les migrations précédentes de calendrier et de recettes restent déjà en place. Pour une nouvelle base, `supabase/schema.sql` inclut désormais ces droits.

L’accès **Web developer** se donne par SQL à un compte déjà créé. La page affiche les deux commandes préremplies avec ton adresse : elles attribuent le statut chef puis ajoutent le compte à `public.web_developers`. Cette table n’accepte aucune attribution depuis le site; seul un administrateur Supabase peut la modifier. Le développeur voit tous les rôles.

Un chef inscrit à un rôle pendant la saison en cours peut modifier sa description/responsabilité et créer des tâches ponctuelles ou annuelles depuis la page du rôle. Il peut aussi gérer les TODO mensuels de ces tâches. Les mêmes actions sont disponibles aux Web developers. Les règles RLS Supabase appliquent les mêmes droits côté base.


### Importer les recettes d’Intendance par JSON

Dans le rôle Intendance, choisis **Importer JSON** ou télécharge le modèle avec **Modèle JSON**. L’import accepte `toutes_les_recettes.json` ou plusieurs fichiers de catégorie sélectionnés ensemble; les catégories `dejeuner` sont converties en `diner`, et les entrées dont les quantités ne sont pas connues sont gardées avec leur description et une liste d’ingrédients vide. Le format version 1 est illustré dans [`docs/format-import-recettes.json`](docs/format-import-recettes.json). Le document comporte `version: 1`, puis `recipes`; chaque recette contient `category` (`petit dej`, `diner`, `souper`, `gouter` ou `5e bouffe`), `title`, une `description` facultative et `ingredients_per_person`, une liste d’objets avec `quantity` (nombre), `unit` et `name`. Un titre existant dans ce rôle est mis à jour; un nouveau titre est ajouté.

Pour nommer le compte `baudeletgauthier@gmail.com` Web developer, après avoir exécuté la migration `20261218_webdeveloper_role_management.sql`, lance ces commandes dans le SQL Editor Supabase :

```sql
update public.profiles
set role = 'chef'
where lower(email) = lower('baudeletgauthier@gmail.com');

insert into public.web_developers (user_id)
select id from auth.users
where lower(email) = lower('baudeletgauthier@gmail.com')
on conflict (user_id) do nothing;
```


### Rôles en matrice et annonces

L’onglet Paramètres présente les rôles en colonnes et les membres actifs de la saison en lignes. Coche une case pour ajouter ou retirer immédiatement cette affectation.

Les annonces de l’accueil sont partagées avec le staff connecté; elles peuvent être créées, modifiées et supprimées, avec une couleur choisie parmi six teintes. Sur une base Supabase existante, applique `supabase/migrations/20261219_announcements.sql` avant de recharger l’application. Pour une nouvelle base, `supabase/schema.sql` contient déjà cette table et ses règles RLS.


Les six fichiers fournis dans `recettes_intendance_2026` peuvent être importés ensemble. Les doublons sont fusionnés par catégorie et titre; un import répété met à jour les recettes du rôle plutôt que de les ajouter une seconde fois.

## RGPD : vie privée, droits et conservation

La page **Vie privée** (chefs) permet d’exporter ou d’effacer les données d’un scout, de compter puis supprimer les fiches plus anciennes que `VITE_RETENTION_YEARS` (3 ans par défaut, à valider avec ton unité) et de consulter le journal d’audit (qui a modifié quoi, jamais le contenu). Aucune suppression n’est automatique. Renseigne `VITE_PRIVACY_CONTACT` avec l’adresse à contacter pour exercer ses droits. Migration à appliquer sur une base existante : `supabase/migrations/20261224_gdpr.sql`. Une politique CSP est définie dans `index.html` ; si tu ajoutes un service externe, autorise son domaine.

### Permissions par rôle (moindre privilège)

Contacts parents et présences ne sont visibles que par les chefs inscrits cette saison à un rôle qui porte la permission (page **Web developer → Accès aux données sensibles**) et par les Web developers. Par défaut : Communication → contacts parents, Présence → présences. Migration : `supabase/migrations/20261225_role_permissions.sql` (après `20261223` et `20261224`). Attention : sans cette configuration, un chef sans rôle concerné ne voit plus ces données.

### Abonnement au calendrier (iPhone, Google Agenda, Outlook)

Calendrier → **Synchroniser avec mon agenda** : un lien secret (révocable avec « Régénérer ») alimente l’agenda de chacun. Il repose sur la fonction Edge `supabase/functions/calendar-feed` (sans connexion, protégée par le jeton) et la migration `20261226_calendar_feed.sql`. Déploiement : `supabase functions deploy calendar-feed --no-verify-jwt`. Le nom affiché dans l’agenda se règle avec le secret `CALENDAR_NAME`. Le lien est lu par `calendar_feed_events`, qui ne renvoie que les colonnes utiles à l’agenda.

### Horaires et répétition des événements

Les modèles d’horaire (réunion 14 h–17 h 30, grande journée…) se règlent dans `EVENT_PRESETS` (`src/config/staff.config.js`). À la création, un événement peut être répété chaque semaine ou toutes les 2 semaines jusqu’à une date (60 occurrences maximum).

## Programme de réunion et notifications

- Le **programme** d'une réunion est le document de l'événement du calendrier (nom du fichier et/ou lien, note facultative) : le publier met à jour l'événement existant.
- Sur l'accueil, un bouton **« + Poster le programme »** n'apparaît que si le chef gère (champ « Chefs responsables ») une réunion dans les **7 prochains jours** sans programme déjà indiqué. Il choisit la réunion, indique le nom du fichier et/ou colle le lien (ou le prend dans le Drive), ajoute une note et peut prévenir le staff. L'écriture passe par `post_event_program`, qui vérifie en base que l'appelant est responsable (totem, à défaut nom affiché). La fenêtre de 7 jours se règle dans `src/lib/meeting-program.js` (`PROGRAM_WINDOW_DAYS`).
- **Notifications** : Web Push, sans service payant. Chacun les active dans « Mon profil » (ou via le bandeau de l'accueil). Sur iPhone, il faut d'abord ajouter le site à l'écran d'accueil (iOS 16.4 minimum).
- Mise en place pour un autre staff : appliquer les migrations `20261229_meeting_programs.sql`, `20261230_program_as_event_file.sql` puis `20261231_program_link_optional.sql`, puis déployer la fonction `supabase/functions/notify-program` (JWT vérifié). Les clés VAPID sont créées automatiquement au premier appel et stockées dans `public.push_config`, illisible depuis le navigateur : aucune variable à configurer.

## Thème et couleurs

Couleurs par défaut (bleu + feu de camp du badge des éclaireurs) : `src/config/theme.config.js` (ou `VITE_THEME_PRIMARY` / `VITE_THEME_ACCENT`). Chaque staff peut les changer dans **Paramètres › Apparence** : le choix est partagé (table `app_settings`, clé `theme`, modifiable par les chefs) et une couleur principale trop claire pour du texte blanc est refusée. Dans `styles.css`, tout dérive des variables `--green` (principale) et `--lime` (accent).

Les sections des pages Équipe, Documents, Vie privée, Paramètres et Web developer se replient (état mémorisé par navigateur, `src/lib/foldable.js`, liste `FOLDABLE_VIEWS` dans `main.js`).

## Défi vélo

Classement du défi vélo sur Accueil et validation des km par les responsables du rôle **Site** (permission `cycling_validation`). Détails, sécurité et déploiement : `tools/cycling-validation/README.md`.

## Rendu mobile (façon iOS) et icône de l'app

- Sur téléphone : barre d'onglets en bas (Accueil, Tâches, Agenda, Équipe, Plus), feuille « Plus » en listes groupées, titres larges qui se réduisent dans la barre du haut au défilement, formulaires en feuilles modales (glisser vers le bas pour fermer), champs de 16 px (pas de zoom iOS) et cibles tactiles de 44 px. Code : `src/components/mobile-nav.js` et la fin de `styles.css`.
- Le logo téléversé (Paramètres › Apparence) devient aussi le favicon, l'icône iOS (apple-touch-icon) et les icônes du manifest (`src/lib/branding.js`). Un raccourci déjà installé sur l'écran d'accueil garde son ancienne icône : le supprimer et le réinstaller.

## Agenda des scouts

Pas de page pour les scouts : ils s'abonnent à un calendrier. Dans le formulaire d'un événement, la section « Pour les scouts » choisit ce qui est partagé : type (liste `SCOUT_EVENT_KINDS` dans `src/config/staff.config.js`) et note ; date, heure et lieu viennent de l'événement. Calendrier › « Agenda des scouts » donne le lien d'abonnement (iPhone/Mac ou Google/Outlook) à envoyer ; « Régénérer » invalide l'ancien lien. Le flux est servi par la fonction Edge `calendar-feed` (`?audience=scouts`). Migrations : `20270115_scout_schedule.sql`, `20270116_scout_schedule_feed.sql`.

## Photos de profil et feux de l'accueil

**Photos de profil** : chaque chef ajoute ou retire la sienne dans « Mon profil » (facultatif). La photo est recadrée en carré et débarrassée de ses métadonnées dans le navigateur, puis stockée dans le bucket privé `avatars`, lisible par les chefs uniquement. Chacun n'écrit que dans son dossier ; un Web developer peut supprimer la photo d'un chef parti (Supabase → Storage → `avatars`). Réglages : `src/config/avatar.config.js`. Migration : `supabase/migrations/20270123_profile_photos.sql`. Sans elle, le site affiche les initiales.

**Feux de l'accueil** : chaque échéance a son feu (`src/lib/team-goal.js`). Une tâche liée à un événement va dans le feu de cet événement, sinon dans celui du mois de sa date. Une tâche terminée reste dans la liste, cochée, et la flamme grandit ; le feu reste allumé jusqu'à l'échéance. « + Objectif du staff » ajoute un feu qui réunit toutes les tâches avant une date, avec une façon de fêter ça (réglage `app_settings` « team_goal », sans migration). Aucun score par personne. Réglages : `src/config/team-goal.config.js`.

**Icône de l'onglet** : `public/favicon-32.png`, `public/favicon-96.png` et `public/favicon.ico`. Pour un autre staff, remplace-les avec les autres icônes ; change aussi le nom du fichier dans `index.html`, car Safari garde longtemps l'ancienne icône.

## Tâches liées à un événement

L'échéance d'une tâche est une date, ou un événement du calendrier avec un délai (« Semaine Vélo, 1 semaine avant »). Si l'événement est déplacé, la date suit. « Refaire chaque année » crée un modèle dans **Récurrences** : à la saison suivante, « Générer » recrée la tâche et la relie à l'événement du même nom (majuscules, emojis et année ignorés). S'il n'est pas encore au calendrier, la date se remplit dès qu'il est ajouté. Délais proposés : `TASK_EVENT_OFFSETS` dans `src/config/staff.config.js`. Migration : `supabase/migrations/20270124_task_event_deadline.sql`.
