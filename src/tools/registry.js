// Liste des outils de la section « Outils ». Pour en ajouter un : créer src/tools/<nom>.js (render + mount) et l'ajouter ici.
import { renderCoureurDesBois, mountCoureurDesBois } from './coureur-des-bois.js';

export const TOOLS = [
  { slug: 'coureur-des-bois', title: 'Coureur des bois', summary: 'Codes secrets du badge correspondant (morse, avocat, samouraï…), coder et décoder, et mémo du carnet.', render: renderCoureurDesBois, mount: mountCoureurDesBois }
];
export const findTool = slug => TOOLS.find(tool => tool.slug === slug);
