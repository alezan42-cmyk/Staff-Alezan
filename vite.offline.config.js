// Construit dist/pilotis-hors-ligne.html : le simulateur de pilotis dans un seul fichier (code, styles, polices), ouvrable sans connexion.
// Lancé après la construction du site : `npm run build`.
import { defineConfig } from 'vite';
import { PILOTIS } from './src/config/pilotis.config.js';

const page = `${PILOTIS.offlinePage}.html`;
const singleFile = {
  name: 'single-file', enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle[page], files = Object.values(bundle).filter(f => f !== html), code = files.filter(f => f.type === 'chunk'), css = files.filter(f => f.fileName.endsWith('.css'));
    if (!html || code.length !== 1 || files.length !== code.length + css.length) this.error(`La page hors ligne doit tenir en un seul fichier : ${files.map(f => f.fileName).join(', ')}`);
    const script = `<script type="module">${code[0].code.replace(/__VITE_PRELOAD__/g, 'void 0').replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')}</script>`, style = `<style>${css.map(f => f.source).join('\n')}</style>`;
    html.source = String(html.source).replace(/\s*<script type="module"[^>]*><\/script>/, '').replace(/\s*<link rel="stylesheet"[^>]*>/g, '').replace('</head>', () => `${style}</head>`).replace('</body>', () => `${script}</body>`);
    for (const f of files) delete bundle[f.fileName];
  }
};

export default defineConfig({
  publicDir: false,
  plugins: [singleFile],
  build: { emptyOutDir: false, assetsInlineLimit: () => true, cssCodeSplit: false, modulePreload: false, chunkSizeWarningLimit: 2000, rollupOptions: { input: page, output: { inlineDynamicImports: true } } }
});
