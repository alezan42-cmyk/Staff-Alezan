// Objectif commun de l'accueil. Le staff peut choisir le sien sur le site (réglage app_settings « team_goal ») ;
// sinon le site vise le prochain rendez-vous qui a des tâches à préparer.
export const TEAM_GOAL = {
  settingKey: 'team_goal',
  windowDays: 42,   // une tâche terminée compte si elle l'a été dans les N jours avant la date visée
  minTasks: 3,      // en dessous, un rendez-vous ne devient pas un objectif automatique
  helpCount: 3      // tâches proposées sous « Un coup de main ? »
};
