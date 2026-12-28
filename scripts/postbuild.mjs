import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const dist = resolve(process.cwd(), 'dist');
const indexPath = resolve(dist, 'index.html');

if (!existsSync(indexPath)) {
  console.error('dist/index.html is missing — run vite build first.');
  process.exit(1);
}

// GitHub Pages serves 404.html for unknown paths. A copy of the app shell lets the client-side router resolve deep links.
copyFileSync(indexPath, resolve(dist, '404.html'));
// Stops GitHub Pages from running Jekyll over the build output.
writeFileSync(resolve(dist, '.nojekyll'), '');
