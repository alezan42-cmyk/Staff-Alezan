import katex from 'katex';
import 'katex/dist/katex.min.css';

const mathPattern = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\]|(?<!\\)\$(?!\$)[^$\n]+?(?<!\\)\$)/g;

/** Render plain text and common LaTeX math delimiters to safe KaTeX markup. */
export function renderLatexDescription(value, escapeHtml) {
  const source = String(value ?? '');
  if (!source) return '';

  let html = '';
  let offset = 0;
  for (const match of source.matchAll(mathPattern)) {
    const token = match[0];
    const index = match.index ?? 0;
    html += escapeHtml(source.slice(offset, index)).replace(/\r?\n/g, '<br>');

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
      html += escapeHtml(token);
    }
    offset = index + token.length;
  }
  return html + escapeHtml(source.slice(offset)).replace(/\r?\n/g, '<br>');
}

export function extractLatexExpressions(value) {
  return [...String(value ?? '').matchAll(mathPattern)].map(match => match[0]);
}
