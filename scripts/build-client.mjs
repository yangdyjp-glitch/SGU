import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

const options = { bundle: true, minify: true, target: 'es2022', outdir: '.build' };
await Promise.all([
  build({ ...options, entryPoints: ['public/app.js', 'public/workspace.css'], format: 'esm' }),
  build({ ...options, entryPoints: ['public/workspace-start.js'], format: 'iife' }),
]);

// Start the authenticated data request as soon as the portal document arrives.
// The server pins this exact compiled script in its Content Security Policy.
const html = await readFile('public/index.html', 'utf8');
const startup = await readFile('.build/workspace-start.js', 'utf8');
const tag = '<script type="module" src="./workspace-start.js"></script>';
if (!html.includes(tag)) throw new Error('Workspace startup tag missing');
await writeFile('.build/index.html', html.replace(tag, () => `<script>${startup}</script>`));
