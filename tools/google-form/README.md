# Formulaire Google pour les parents (mise à jour de la base)

Un seul formulaire par famille (le parent 1 est obligatoire, le parent 2 facultatif) : consentement RGPD, coordonnées du parent 1 (obligatoire) et du parent 2 (facultatif), chacun avec son lien Maman / Papa / Autre (deux mamans ou deux papas possibles) et plusieurs adresses e-mail possibles, puis 1 à 4 enfants (nom, prénom, date de naissance, totem, section). **Aucune donnée médicale.**

## Créer le formulaire (2 minutes)
1. Ouvre <https://script.google.com> → **Nouveau projet**.
2. Colle le contenu de `create-parent-form.gs`, puis adapte le bloc `CONFIG` en haut (nom du staff, saison, adresse de contact RGPD, durée de conservation).
3. Choisis la fonction `createParentForm` → **Exécuter** → accepte les autorisations (Forms, Sheets).
4. Dans le journal d'exécution, copie le lien « Formulaire à envoyer aux parents ». Les réponses arrivent dans un classeur créé dans ton Drive (**garde-le privé**).

Le script ne contient aucune donnée personnelle : il est réutilisable chaque année et par un autre staff.

## Correspondance avec la base du site
| Question du formulaire | Colonne du site |
|---|---|
| Enfant : prénom / nom / date de naissance / totem | `scouts.first_name` / `last_name` / `birth_date` / `totem` |
| Enfant : section | `scouts.year_group` (ECLAI-1 à ECLAI-4, X = année) ; « CHEF (animateur) » = chef de la troupe (carte « Chefs et leurs parents ») |
| Enfant : GSM | `scouts.scout_phone` |
| Parent 1 / Parent 2 : e-mail(s) + lien | `parent_contacts` : type **maman**, **papa** ou **NP** (lien « Autre ») |
| Parent 1 : GSM / Parent 2 : GSM | `scouts.contact_1` / `contact_2` |

## Bonnes pratiques RGPD
- N'envoie le lien qu'aux parents (liste Cci), jamais sur un groupe public.
- Après l'import dans le site, **supprime le classeur de réponses** (ou restreins-le au strict minimum) : les données vivent dans le site.
- Mentionne dans l'e-mail d'envoi qui est responsable du traitement et comment exercer ses droits (adresse `CONTACT_EMAIL`).
