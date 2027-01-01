// The site has no bundler: a build is a checked copy of site/ to dist/.
import { createHash } from 'node:crypto';
import { cp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { dirname, join, posix, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), from = join(root, 'site'), to = join(root, 'dist');
const fail = m => { console.error(`Build stopped: ${m}`); process.exit(1); };

// The owner's simulation, stream reader and art are never edited here.
const OWNED = {
  'sim.js': 'dfcefa66f969bed672fb07dfe37fe1d46a34ff815f55f093a22e931c41b70211',
  'live.js': 'efb4467c7505eb0fd4b4b637b9e528135fab9dd13ae36fd89125385a18d6d51f',
  'art.js': '7d6c34f7989837b5660e6d31fdbdddc5162f91a965762bc751643c63f27797a2',
};
for (const [f, sum] of Object.entries(OWNED)) if (createHash('sha256').update(await readFile(join(from, f))).digest('hex') !== sum) fail(`${f} differs from the original client`);

const files = (await readdir(from, { recursive: true, withFileTypes: true })).filter(e => e.isFile()).map(e => relative(from, join(e.parentPath ?? e.path, e.name)).split(sep).join('/')).sort();

// Every file the site asks for is relative and present. The only address it contacts at run time is the live stream.
const used = new Set(['index.html']), ask = (by, ref) => { if (/^([a-z]+:|\/)/i.test(ref)) fail(`${by} loads "${ref}", which is not a relative file`); const f = posix.join(posix.dirname(by), ref); if (!files.includes(f)) fail(`${by} asks for ${f}, which is missing`); used.add(f); };
for (const f of files) {
  if (!/\.(html|css|js)$/.test(f)) continue;
  const text = await readFile(join(from, f), 'utf8');
  if (f.endsWith('.html')) { for (const m of text.matchAll(/<(?:link(?![^>]*canonical)|script|img)[^>]*?(?:href|src)="([^"]+)"/g)) ask(f, m[1]); for (const m of text.matchAll(/(?:og|twitter):image" content="https:\/\/spawn-world\.imd\.site\/([^"]+)"/g)) ask(f, m[1]); }
  if (f.endsWith('.css')) for (const m of text.matchAll(/url\(["']?([^"')]+)/g)) ask(f, m[1]);
  if (f.endsWith('.js')) { for (const m of text.matchAll(/^import .*?;/gm)) for (const q of m[0].matchAll(/from '([^']+)'/g)) ask(f, q[1]); for (const m of text.matchAll(/import [^;]*? from '([^']+)'/g)) ask(f, m[1]); for (const m of text.matchAll(/https?:\/\/[^'"`\s]+/g)) if (m[0] !== 'https://spawnoneth.xyz/api/world') fail(`${f} names ${m[0]}`); }
}
const spare = files.filter(f => !used.has(f)); if (spare.length) fail(`nothing uses ${spare.join(', ')}`);

await rm(to, { recursive: true, force: true });
await cp(from, to, { recursive: true });
let size = 0; for (const f of files) size += (await stat(join(to, f))).size;
console.log(`dist/: ${files.length} files, ${(size / 1024).toFixed(0)} KiB`);
