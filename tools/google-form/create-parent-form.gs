/**
 * Crée le Google Forms « mise à jour des coordonnées » envoyé aux parents.
 * Mode d'emploi : tools/google-form/README.md (coller ce fichier dans https://script.google.com, exécuter createParentForm).
 *
 * Rien n'est lié à un compte : le formulaire est créé dans TON Google Drive.
 * Pour un autre staff / une autre année : modifie uniquement le bloc CONFIG ci-dessous.
 */
const CONFIG = {
  STAFF_NAME: "Troupe de l'Alezan",
  SEASON: '2026-2027',
  CONTACT_EMAIL: 'alezan42@gmail.com',      // adresse où les parents peuvent exercer leurs droits RGPD
  RETENTION_YEARS: 3,                      // même valeur que VITE_RETENTION_YEARS du site
  MAX_CHILDREN: 4,                         // nombre maximum d'enfants par formulaire
  YEAR_GROUPS: ['ECLAI-1', 'ECLAI-2', 'ECLAI-3', 'ECLAI-4', 'CHEF (animateur)', 'Je ne sais pas'],
  PARENT_LINKS: ['Maman', 'Papa', 'Autre'],   // « Autre » est classé NP dans le site
  ALLOW_EDIT_AFTER_SUBMIT: true            // les parents peuvent corriger leur réponse via le lien reçu
};

// Une ou plusieurs adresses e-mail séparées par « ; » ou « , ».
const EMAIL_LIST_PATTERN = '^[^\\s@;,]+@[^\\s@;,]+\\.[^\\s@;,]+(\\s*[;,]\\s*[^\\s@;,]+@[^\\s@;,]+\\.[^\\s@;,]+)*$';

function createParentForm() {
  const form = FormApp.create('Coordonnées des parents ' + CONFIG.SEASON + ' - ' + CONFIG.STAFF_NAME);
  form.setDescription(
    'Bonjour,\n\n' +
    'Nous avons constaté en consultant le listing que certaines informations étaient manquantes, ou méritaient plus de précision. ' +
    'Afin de savoir à qui on s\'adresse et donc communiquer au mieux les informations de l\'année (réunions, camp, urgences), ' +
    'merci de remplir ce formulaire une seule fois pour toute la famille. Il compte ' + CONFIG.MAX_CHILDREN +
    ' enfants au maximum ; si vous en avez plus, remplissez-le une seconde fois.\n\n' +
    'Ce formulaire a pour but d\'automatiser la mise à jour de nos données (listing, contacts, e-mails) et d\'éviter les erreurs de recopie.\n\n' +
    'Nous ne demandons AUCUNE information médicale ici (les fiches santé sont à jour et faites à part).\n\n' +
    'Vos données : utilisées uniquement par le staff de ' + CONFIG.STAFF_NAME + ' pour l\'organisation des activités, ' +
    'visibles seulement des animateurs concernés, conservées ' + CONFIG.RETENTION_YEARS + ' ans après le dernier passage de l\'enfant ' +
    'puis effacées. Vous pouvez à tout moment les consulter, les corriger ou demander leur effacement : ' + CONFIG.CONTACT_EMAIL + '.'
  );
  form.setConfirmationMessage('Merci ! Vos coordonnées ont bien été enregistrées. Un doute ? Écrivez à ' + CONFIG.CONTACT_EMAIL + '.');
  form.setAllowResponseEdits(CONFIG.ALLOW_EDIT_AFTER_SUBMIT);
  form.setCollectEmail(false);
  form.setShowLinkToRespondAgain(false);
  form.setProgressBar(true);

  // --- Consentement ---
  form.addCheckboxItem()
    .setTitle('Protection des données')
    .setHelpText('J\'ai lu les informations ci-dessus et j\'accepte que ces données soient utilisées par le staff pour les besoins de l\'animation.')
    .setChoiceValues(['J\'accepte'])
    .setRequired(true);

  // --- Parents / responsables : parent 1 (obligatoire) et parent 2 (facultatif), chacun avec son lien ---
  form.addPageBreakItem().setTitle('Vos coordonnées').setHelpText('Parent 1 est obligatoire (maman, papa ou autre responsable, par exemple si l\'enfant a deux mamans ou deux papas). Parent 2 est facultatif. Plusieurs adresses e-mail possibles pour une même personne, séparées par « ; ».');
  addParentBlock_(form, 'Parent 1', true);
  addParentBlock_(form, 'Parent 2', false);

  // --- Enfants ---
  let previousQuestion = null;
  for (let i = 1; i <= CONFIG.MAX_CHILDREN; i++) {
    const page = form.addPageBreakItem().setTitle('Enfant ' + i);
    if (previousQuestion) linkAnotherChild_(previousQuestion, page);
    form.addTextItem().setTitle('Enfant ' + i + ' : prénom').setRequired(true);
    form.addTextItem().setTitle('Enfant ' + i + ' : nom de famille').setRequired(true);
    form.addDateItem().setTitle('Enfant ' + i + ' : date de naissance').setRequired(true);
    form.addTextItem().setTitle('Enfant ' + i + ' : totem (si déjà reçu)');
    form.addMultipleChoiceItem()
      .setTitle('Enfant ' + i + ' : section en ' + CONFIG.SEASON)
      .setChoiceValues(CONFIG.YEAR_GROUPS)
      .setHelpText('ECLAI-X : X correspond à l\'année (ECLAI-1 = 1re année, ECLAI-2 = 2e année, …). Choisis « CHEF (animateur) » si l\'enfant est lui-même chef de la troupe.')
      .setRequired(true);
    form.addTextItem().setTitle('Enfant ' + i + ' : GSM de l\'enfant (facultatif)');
    if (i < CONFIG.MAX_CHILDREN) {
      previousQuestion = form.addMultipleChoiceItem().setTitle('Avez-vous un autre enfant à déclarer ?').setRequired(true);
      previousQuestion.setChoiceValues(['Oui', 'Non']); // les liens sont posés à la création de la page suivante
    }
  }

  // Réponses dans un classeur privé du même Drive.
  const sheet = SpreadsheetApp.create('Réponses - Coordonnées des parents ' + CONFIG.SEASON);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());

  Logger.log('Formulaire à envoyer aux parents : ' + form.getPublishedUrl());
  Logger.log('Modifier le formulaire : ' + form.getEditUrl());
  Logger.log('Réponses (garde ce classeur PRIVÉ) : ' + sheet.getUrl());
}

function addParentBlock_(form, label, required) {
  form.addSectionHeaderItem().setTitle(label);
  form.addMultipleChoiceItem()
    .setTitle(label + ' : lien avec l\'enfant')
    .setChoiceValues(CONFIG.PARENT_LINKS)
    .setRequired(required);
  form.addTextItem().setTitle(label + ' : si « Autre », précisez (ex. grand-mère, beau-père, tuteur)');
  form.addTextItem().setTitle(label + ' : prénom et nom').setRequired(required);
  addEmailItem_(form, label + ' : adresse(s) e-mail', required);
  form.addTextItem().setTitle(label + ' : GSM');
}

function addEmailItem_(form, title, required) {
  const item = form.addTextItem().setTitle(title).setHelpText('Plusieurs adresses possibles, séparées par « ; »').setRequired(required);
  item.setValidation(FormApp.createTextValidation().setHelpText('Adresse(s) e-mail invalide(s).').requireTextMatchesPattern(EMAIL_LIST_PATTERN).build());
  return item;
}

// « Oui » → page suivante, « Non » → envoi du formulaire.
function linkAnotherChild_(question, nextPage) {
  question.setChoices([
    question.createChoice('Oui', nextPage),
    question.createChoice('Non', FormApp.PageNavigationType.SUBMIT)
  ]);
}
