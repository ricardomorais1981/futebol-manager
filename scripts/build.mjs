// Build do protótipo de navegador: bundle de src/ui/main.tsx -> dist/
import { build } from 'esbuild';
import { mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

await build({
  entryPoints: [join(root, 'src/ui/main.tsx')],
  bundle: true,
  outfile: join(dist, 'main.js'),
  format: 'iife', // iife para abrir via file:// sem servidor
  target: 'es2020',
  jsx: 'automatic',
  loader: { '.png': 'dataurl' }, // sprites embutidos no bundle: abre via file:// sem tainted canvas (smoke lê pixels)
  minify: process.argv.includes('--minify'),
  sourcemap: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'info',
});
copyFileSync(join(root, 'index.html'), join(dist, 'index.html'));
copyFileSync(join(root, 'src/ui/styles.css'), join(dist, 'styles.css'));
console.log('build ok -> dist/');
