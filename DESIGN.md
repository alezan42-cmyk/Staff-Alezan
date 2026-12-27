# Direction visuelle du portail

À lire avant de modifier l'apparence. Les valeurs vivent dans `styles.css` (`:root` et la section « Direction visuelle ») et `src/config/theme.config.js`.

## Principes
0. **Des repères déjà connus.** Les grandes applications ont inspiré les principes (recherche en premier, une prochaine action claire, menu groupé, cartes à faire glisser, onglets flottants), jamais leur identité : ni logo, ni couleurs, ni illustrations.
1. **Utilisable par n'importe quel chef dès le premier jour.** Une page = une question. Le plus utile en haut.
2. **Le menu ne bouge pas.** Barre latérale sur ordinateur (réductible), onglets flottants et feuille « Plus » sur téléphone. Une seule liste pour les deux : `src/config/navigation.config.js` (groupes, onglets, icônes).
3. **Une page de rôle commence par l'outil du rôle** (`src/roles/<slug>.js`), puis tâches, Drive, documents et notes de transmission.
4. **Des aplats.** Pas de dégradé décoratif ni de halo. Seules exceptions : la photo d'en-tête choisie par le staff et les malles du matériel.

5. **Tout se trouve par la recherche** (Ctrl K, ou en haut de l'écran). Elle travaille dans le navigateur sur les données déjà chargées : rien n'est envoyé ni mémorisé.
6. **L'accueil répond à « que dois-je faire ? »** : une tâche mise en avant, la suite sur une ligne du temps, puis les rendez-vous.

7. **Une question par écran** pour un nouveau chef (`src/pages/welcome-flow.js`) : progression visible, retour possible, « Plus tard » quand c'est facultatif, enregistrement à chaque étape. Ne demander que le nécessaire. Textes : `src/config/onboarding.config.js`.
8. **On filtre d'un doigt** : pastilles avec le nombre de résultats plutôt que des listes déroulantes.
9. **On avance ensemble.** L'accueil montre un feu par échéance, le même pour tout le staff ; une tâche faite y reste et le fait grandir (`src/config/team-goal.config.js`) : jamais de classement, de score ni de comparaison entre chefs.
10. **Les fiches se lisent par groupes** : lignes sur fond blanc, fermer à gauche, enregistrer à droite (`src/components/modal-head.js`). Les listes de choix courtes sont des pastilles, pas des menus déroulants.
11. **Les personnes ont un visage** : `avatarMarkup` affiche la photo ou, à défaut, les initiales. La photo reste facultative.

12. **Une tâche, une seule fiche.** Un clic l'ouvre directement ; pas de panneau intermédiaire. L'échéance est une date ou un événement du calendrier.

## Logo
`public/logo.svg` (complet : connexion, bienvenue) et `public/logo-mark.svg` (sans le texte : barre, lancement, icônes `app-icon-*.png`). Toujours en noir sur blanc, sans déformation. Un logo envoyé dans Paramètres › Apparence passe devant.

## Couleurs
| Jeton | Rôle |
|---|---|
| `--green` | Couleur principale du staff (bleu par défaut) : en-tête, titres, bouton principal |
| `--lime` | Accent du staff (orange par défaut) : logo, filet, avancement |
| `--on-accent` | Texte posé sur l'accent, calculé pour rester lisible quel que soit le thème |
| `--accent-dark`, `--accent-mid`, `--tint` | Déclinaisons de l'accent |
| `--ink`, `--ink-soft`, `--muted` | Texte principal, secondaire, discret |
| `--ok`, `--bad` et leurs fonds `-bg` | Réussite, retard ou suppression |

Les deux couleurs du staff se changent dans Paramètres › Apparence, sans toucher au code. Les noms `--green` et `--lime` sont historiques. Ne pas écrire de gris en dur : utiliser `--muted`.

## Texte
- Police système, sinon DM Sans et Manrope (`--font-ui`, `--font-display`).
- 12 px minimum (11 px pour les onglets du téléphone), 14 px pour le contenu, 18 px pour un titre de carte.
- Contraste d'au moins 4,5:1.
- Tutoiement. Un bouton dit ce qu'il fait (« Publier une annonce »). Un état vide dit quoi faire ensuite. Une erreur donne la marche à suivre.

## Composants
- Rayons : 28 px pour l'accueil et la connexion, 22 px pour une carte, 18 px pour une petite carte, pilule pour les boutons. Une seule ombre : `--shadow-1`.
- Icônes : `src/components/icons.js`, trait de 1,8 sur une grille de 24. Pas d'émoji.
- Une seule action principale (bouton plein) par carte ; les autres en `secondary` ou `text-button`.
- Tout champ a un libellé visible ou un `aria-label`.
- Un lien vers une page est un `<a>` ; une action est un `<button>`.
- Zones tactiles d'au moins 44 px sur téléphone.

## Vie privée
Portail privé contenant des données de mineurs : aucune page ne doit être indexée (`public/_headers`, `index.html`). Pas d'outil de mesure d'audience, pas de police ni de script de suivi externe.
