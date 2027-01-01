// Bundles everything (code, CSS, fonts) into one self-contained dist/index.html
import { build, context } from 'esbuild';
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function make({ entry = 'src/main.js', out = 'dist/index.html', minify = true } = {}) {
  const r = await build({ entryPoints: [path.join(root, entry)], bundle: true, write: false, minify, format: 'iife', target: 'es2022', loader: { '.woff2': 'base64', '.css': 'text' }, legalComments: 'none' });
  const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const html = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8').replace('<!--JS-->', () => `<script>${js}</script>`);
  fs.mkdirSync(path.dirname(path.join(root, out)), { recursive: true }); fs.writeFileSync(path.join(root, out), html);
  return html.length;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log('dist/index.html', ((await make()) / 1024) | 0, 'KB');
  if (process.argv.includes('--serve')) http.createServer(async (q, s) => { await make({ minify: false }); s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(fs.readFileSync(path.join(root, 'dist/index.html'))); }).listen(5180, () => console.log('http://localhost:5180'));
}
