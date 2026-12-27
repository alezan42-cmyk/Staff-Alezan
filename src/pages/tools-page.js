import { esc } from '../lib/escape-html.js';
import { icon } from '../components/icons.js';
import { toolArt } from '../components/tool-art.js';

export function toolsPage({ tools }) {
  return `<ul class="tool-cards">${tools.map(tool => `<li><a class="tool-cardlink" href="${esc(tool.href)}" data-view="tool:${esc(tool.slug)}">${toolArt(tool.slug)}<span class="tool-body">${tool.moment ? `<span class="tool-moment">${esc(tool.moment)}</span>` : ''}<strong>${esc(tool.title)}</strong><span>${esc(tool.summary)}</span><span class="tool-open">Ouvrir ${icon('chevron', 16)}</span></span></a></li>`).join('')}</ul>`;
}
