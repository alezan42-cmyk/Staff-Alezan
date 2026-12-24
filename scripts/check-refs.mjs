import { parseAst } from 'rollup/parseAst';
import fs from 'node:fs';
// Détecte les références à des identifiants jamais définis (fonction supprimée mais encore appelée).
// Usage : node scripts/check-refs.mjs  (analyse tout src/)
import path from 'node:path';
const walkDir = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walkDir(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []);
const files = process.argv.length > 2 ? process.argv.slice(2) : walkDir('src');
const GLOBALS = new Set('caches TypeError ResizeObserver Int32Array Float32Array cancelAnimationFrame createImageBitmap getComputedStyle BroadcastChannel document window Promise Intl Date Number String Array Object JSON Math URL Blob console navigator Notification Uint8Array Uint32Array DataView ArrayBuffer atob Set Map Boolean undefined Error location fetch encodeURIComponent decodeURIComponent FormData setTimeout clearTimeout setInterval confirm alert prompt parseInt parseFloat isNaN history structuredClone File URLSearchParams Symbol RegExp Uint8Array Event google gapi arguments NaN Infinity TextDecoder TextEncoder FileReader requestAnimationFrame localStorage sessionStorage HTMLElement CustomEvent AbortController btoa atob crypto queueMicrotask Response Headers CSS'.split(' '));
function pat(p, f) { if (!p) return; if (p.type === 'Identifier') f(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(x => pat(x.value || x.argument, f)); else if (p.type === 'ArrayPattern') p.elements.forEach(x => pat(x, f)); else if (p.type === 'AssignmentPattern') pat(p.left, f); else if (p.type === 'RestElement') pat(p.argument, f); }
function walk(n, cb, parent) { if (!n || typeof n.type !== 'string') return; cb(n, parent); for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && typeof x.type === 'string' && walk(x, cb, n)); else if (v && typeof v.type === 'string') walk(v, cb, n); } }
let bad = 0;
for (const f of files) {
  const ast = parseAst(fs.readFileSync(f, 'utf8'));
  const declared = new Set(); const refs = new Set();
  walk(ast, (n, parent) => {
    if (n.type === 'ImportDeclaration') n.specifiers.forEach(s => declared.add(s.local.name));
    if (n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression') { n.params.forEach(p => pat(p, x => declared.add(x))); if (n.id) declared.add(n.id.name); }
    if (n.type === 'VariableDeclarator') pat(n.id, x => declared.add(x));
    if (n.type === 'ClassDeclaration' && n.id) declared.add(n.id.name);
    if (n.type === 'CatchClause' && n.param) pat(n.param, x => declared.add(x));
    if (n.type === 'Identifier') {
      const isKey = parent && ((parent.type === 'MemberExpression' && parent.property === n && !parent.computed) || (parent.type === 'Property' && parent.key === n && !parent.computed && !parent.shorthand) || (parent.type === 'ExportSpecifier') || (parent.type === 'ImportSpecifier') || (parent.type === 'LabeledStatement') || parent.type === 'MethodDefinition' || (parent.type === 'PropertyDefinition' && parent.key === n));
      if (!isKey) refs.add(n.name);
    }
  });
  const un = [...refs].filter(r => !declared.has(r) && !GLOBALS.has(r) && !(/\.config\.js$/.test(f) && ['import', 'meta'].includes(r)));
  if (un.length) { bad++; console.log('UNRESOLVED in', f, un.join(', ')); }
}
console.log(bad ? 'FAIL' : 'all references resolved');
process.exit(bad ? 1 : 0);
