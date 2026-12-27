import { icon } from './icons.js';
import { TOOL_ICONS } from '../config/navigation.config.js';

// Illustration de chaque outil, aux couleurs du thème. Un nouvel outil sans dessin reçoit son icône en grand.
const ART = {
  'pilotis': '<path class="art-soft" d="M0 128h320v32H0Z"/><path class="art-fill" d="M104 62 160 22l56 40Z"/><path class="art-line" d="M96 62h128M96 92h128M110 62v68M210 62v68M160 62v68M110 130l50-38M210 130l-50-38"/><path class="art-accent" d="M236 130V92M252 130V92M236 102h16M236 112h16M236 122h16"/>',
  'coureur-des-bois': '<circle class="art-soft" cx="160" cy="80" r="62"/><circle class="art-line" cx="160" cy="80" r="44"/><path class="art-fill" d="m178 48-10 40-34 24 10-40Z"/><path class="art-accent" d="M28 60h22M62 60h1M28 80h1M42 80h22M28 100h22M62 100h22M236 60h1M250 60h22M236 80h22M270 80h22M236 100h1M250 100h1M264 100h22"/>',
  'bourse': '<path class="art-soft" d="M0 160V118l60-18 60 12 60-44 60 14 80-52v130Z"/><path class="art-line" d="m0 118 60-18 60 12 60-44 60 14 80-52"/><path class="art-accent" d="m0 74 60 20 60-34 60 26 60-48 80 14"/><circle class="art-fill" cx="180" cy="68" r="7"/><circle class="art-fill" cx="60" cy="100" r="7"/>'
};
export const toolArt = slug => ART[slug]
  ? `<svg class="tool-art" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[slug]}</svg>`
  : `<span class="tool-art is-icon">${icon(TOOL_ICONS[slug], 56)}</span>`;
