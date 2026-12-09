import katex from 'katex';
import 'katex/dist/katex.min.css';

const mathPattern = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\]|(?<!\\)\$(?!\$)[^$\n]+?(?<!\\)\$)/g;
const linkPattern = /\\url\{(https?:\/\/[^}\s]+)\}|(https?:\/\/[^\s<>"'.,;:!?)}\]]+)/gi;

function renderPlainText(value, escapeHtml) {
  const source = String(value ?? '');
  let html = '';
  let offset = 0;
  for (const match of source.matchAll(linkPattern)) {
    const index = match.index ?? 0;
    const url = match[1] || match[2];
    html += escapeHtml(source.slice(offset, index));
    html += `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>`;
    offset = index + match[0].length;
  }
  return (html + escapeHtml(source.slice(offset))).replace(/\r?\n/g, '<br>');
}

/** Render plain text and common LaTeX math delimiters to safe KaTeX markup. */
export function renderLatexDescription(value, escapeHtml) {
  const source = String(value ?? '');
  if (!source) return '';

  let html = '';
  let offset = 0;
  for (const match of source.matchAll(mathPattern)) {
    const token = match[0];
    const index = match.index ?? 0;
    html += renderPlainText(source.slice(offset, index), escapeHtml);

    const display = token.startsWith('$$') || token.startsWith('\\[');
    const expression = token.startsWith('$$') || token.startsWith('\\[')
      ? token.slice(2, -2)
      : token.startsWith('\\(') ? token.slice(2, -2) : token.slice(1, -1);
    try {
      html += katex.renderToString(expression, {
        displayMode: display,
        throwOnError: false,
        trust: false,
        strict: 'ignore'
      });
    } catch {
      html += renderPlainText(token, escapeHtml);
    }
    offset = index + token.length;
  }
  return html + renderPlainText(source.slice(offset), escapeHtml);
}

export function extractLatexExpressions(value) {
  return [...String(value ?? '').matchAll(mathPattern)].map(match => match[0]);
}
