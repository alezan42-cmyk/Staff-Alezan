import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vite';

function getCommitVersion() {
  const commit = process.env.CF_PAGES_COMMIT_SHA
    || process.env.GITHUB_SHA
    || (() => {
      try {
        return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
      } catch {
        return '';
      }
    })();
  return commit ? commit.slice(0, 7) : 'dev';
}

export default defineConfig({
  build: { rollupOptions: { input: { main: 'index.html', horaires: 'horaires.html' } } },
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(getCommitVersion())
  }
});
