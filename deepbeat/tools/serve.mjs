// Local preview: node tools/serve.mjs [port]
import { createServer } from 'node:http'; import { readFileSync } from 'node:fs';
const port = +process.argv[2] || 5173; createServer((q, r) => { if (q.url.split('?')[0] !== '/') { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(readFileSync(new URL('../dist/index.html', import.meta.url))); }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
