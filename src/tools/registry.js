// Liste des outils de la section « Outils ». Pour en ajouter un : créer src/tools/<nom>.js (render + mount) et l'ajouter ici.
import { renderCoureurDesBois, mountCoureurDesBois } from './coureur-des-bois.js';
import { renderBourse, mountBourse, renderBourseScreen, mountBourseScreen } from './bourse.js';
import { renderPilotis, mountPilotis } from './pilotis.js';

export const TOOLS = [
  { slug: 'pilotis', title: 'Simulateur de pilotis', summary: 'Construire en 3D, poser perches et bâches, sortir les plans, la liste des perches et la découpe qui économise le bois.', render: renderPilotis, mount: mountPilotis },
  { slug: 'coureur-des-bois', title: 'Coureur des bois', summary: 'Codes secrets du badge correspondant (morse, avocat, samouraï…), coder et décoder, et mémo du carnet.', render: renderCoureurDesBois, mount: mountCoureurDesBois },
  { slug: 'bourse', title: 'Bourse des patrouilles', summary: 'Jeu de bourse : les épreuves donnent des liquidités, les achats et ventes font bouger les cours des sections. Écran des cours pour le projecteur.', render: renderBourse, mount: mountBourse },
  // Écran plein écran ouvert depuis la bourse (non listé dans le menu des outils).
  { slug: 'bourse-ecran', title: 'Cours de la bourse', hidden: true, bare: true, render: renderBourseScreen, mount: mountBourseScreen }
];
export const findTool = slug => TOOLS.find(tool => tool.slug === slug);
