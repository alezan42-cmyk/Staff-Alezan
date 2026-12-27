// `moment` : quand l'outil sert (affiché sur sa carte). Dessin : src/components/tool-art.js.
// Liste des outils de la section « Outils ». Pour en ajouter un : créer src/tools/<nom>.js (render + mount) et l'ajouter ici.
import { renderCoureurDesBois, mountCoureurDesBois } from './coureur-des-bois.js';
import { renderBourse, mountBourse, renderBourseScreen, mountBourseScreen } from './bourse.js';
import { renderPilotis, mountPilotis } from './pilotis.js';

export const TOOLS = [
  { slug: 'pilotis', title: 'Simulateur de pilotis', moment: 'Avant le camp', summary: 'Construis en 3D, puis sors les plans, la liste des perches et la découpe.', render: renderPilotis, mount: mountPilotis },
  { slug: 'coureur-des-bois', title: 'Coureur des bois', moment: 'En réunion', summary: 'Code et décode les messages du badge correspondant, avec le mémo du carnet.', render: renderCoureurDesBois, mount: mountCoureurDesBois },
  { slug: 'bourse', title: 'Bourse des patrouilles', moment: 'Grand jeu', summary: 'Les patrouilles gagnent, achètent et vendent. Les cours s’affichent au projecteur.', render: renderBourse, mount: mountBourse },
  // Écran plein écran ouvert depuis la bourse (non listé dans le menu des outils).
  { slug: 'bourse-ecran', title: 'Cours de la bourse', hidden: true, bare: true, render: renderBourseScreen, mount: mountBourseScreen }
];
export const findTool = slug => TOOLS.find(tool => tool.slug === slug);
