// A small static server for dist/. Usage: npm run preview [-- port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
/** @param {number} port */
export const serve = port => new Promise((ok, no) => {
  const s = createServer(async (q, r) => {
    try {
      const path = normalize(decodeURIComponent(new URL(q.url ?? '/', 'http://x').pathname)), file = join(dist, path.endsWith('/') ? path + 'index.html' : path);
      const body = await readFile(file); r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch { r.writeHead(404).end('Not found'); }
  });
  s.once('error', no); s.listen(port, '127.0.0.1', () => ok(s));
});
if (process.argv[1] === fileURLToPath(import.meta.url)) { const port = Number(process.argv[2] ?? 4173); await serve(port); console.log(`http://127.0.0.1:${port}/`); }
