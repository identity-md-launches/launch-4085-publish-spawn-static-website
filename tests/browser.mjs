// Opens the built dist/ in Chromium and checks it against the real live stream.
// Playwright is not a dependency of the site. Point PLAYWRIGHT at the index.mjs of an installed copy:
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs npm run test:browser [-- folder for screenshots]
import { createServer } from 'node:http';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { serve } from '../scripts/preview.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT ? pathToFileURL(process.env.PLAYWRIGHT).href : 'playwright');
const LIVE = 'https://spawnoneth.xyz/api/world', shots = process.argv[2] ?? null; if (shots) await mkdir(shots, { recursive: true });
let failed = 0; const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more === '' ? '' : ` (${more})`}`); };
const site = await serve(0), base = `http://127.0.0.1:${site.address().port}/`;
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } : undefined, browser = await chromium.launch({ proxy });
const snap = (p, n) => shots && p.screenshot({ path: `${shots}/${n}.png` }), wait = ms => new Promise(r => setTimeout(r, ms));
async function open(opt, before) { const c = await browser.newContext(opt), p = await c.newPage(), errors = [], hosts = new Set(); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); p.on('pageerror', e => errors.push(String(e))); p.on('request', q => { if (!q.url().startsWith(base)) hosts.add(q.url()); }); await before?.(p); await p.goto(base); return { p, c, errors, hosts }; }
const joined = p => p.waitForFunction(() => window.__w && document.querySelector('#load').hidden, null, { timeout: 60000 });

// 1. The real stream, desktop and phone
for (const [name, opt] of [['desktop 1440', { viewport: { width: 1440, height: 900 } }], ['phone 390', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }]]) {
  const { p, c, errors, hosts } = await open(opt); await joined(p); await wait(2500);
  const one = await p.evaluate(() => ({ at: __w.w.bots.map(b => [b.id, b.x, b.y]), year: document.querySelector('#year').textContent, pop: document.querySelector('#pop').textContent, t: __w.w.t })); await snap(p, `${name}-first`); await wait(4000);
  const two = await p.evaluate(() => { const c = document.querySelector('#c'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set(); for (let i = 0; i < d.length; i += 4004) seen.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return { colours: seen.size, at: Object.fromEntries(__w.w.bots.map(b => [b.id, [b.x, b.y]])), pop: __w.w.bots.length, year: 1 + Math.floor(__w.w.t * __w.w.k / 1800), wide: document.documentElement.scrollWidth <= innerWidth }; });
  check(`${name}: the map is painted`, two.colours > 20, `${two.colours} colours sampled`);
  const moved = one.at.filter(([id, x, y]) => two.at[id] && Math.hypot(two.at[id][0] - x, two.at[id][1] - y) > .05).length; check(`${name}: robots move`, moved > 0, `${moved} moved in 4 s`);
  check(`${name}: year and robots come from the stream`, one.year === `Year ${two.year}` && Math.abs(parseInt(one.pop) - two.pop) < 6, `${one.year}, ${one.pop}`);
  check(`${name}: no sideways scroll`, two.wide);
  const tribe = p.locator('#rank button:visible').first(), press = l => opt.hasTouch ? l.tap() : l.click(); await press(tribe);
  const lead = await p.evaluate(() => [document.querySelector('#card h2').textContent, document.querySelector('#card p b').textContent, __w.w.minds?.some(m => m?.lead === document.querySelector('#card p b').textContent)]);
  check(`${name}: a tribe opens its card with its AI model`, await p.locator('#card').isVisible() && lead[2], lead.slice(0, 2).join(', ')); await wait(1800); await snap(p, `${name}-card`);
  await press(p.locator('#card button')); check(`${name}: the card closes`, await p.locator('#card').isHidden());
  await p.evaluate(() => { const b = __w.w.bots[0]; __w.follow(b); }); const mark = await p.evaluateHandle(() => document.querySelector('#card button')); await wait(1500); check(`${name}: a robot card keeps its Close button while it updates`, await mark.evaluate(b => b.isConnected)); await snap(p, `${name}-robot`); await press(p.locator('#card button'));
  for (const [b, d] of [['#about', '#aboutd'], ['#log', '#logd']]) {
    await press(p.locator(b)); await wait(300); check(`${name}: ${b} opens`, await p.locator(d).isVisible(), (await p.locator(d).innerText()).split('\n')[0]); await snap(p, `${name}-${d.slice(1)}`);
    await press(p.locator(`${d} form button`)); check(`${name}: ${b} closes with its button`, await p.locator(d).isHidden());
    await p.locator(b).focus(); await p.keyboard.press('Enter'); await p.keyboard.press('Escape'); check(`${name}: ${b} closes with Escape and gives focus back`, await p.locator(d).isHidden() && await p.evaluate(b => document.activeElement === document.querySelector(b), b));
  }
  check(`${name}: only the live stream is contacted`, [...hosts].join() === LIVE, [...hosts].join()); check(`${name}: no console errors`, !errors.length, errors.join(' | ')); await c.close();
}

// 2. Outages and hostile text: a relay between the page and the real stream that can be cut and can add messages
let up = false, calls = 0, edit = null; const clients = new Set();
const relay = createServer(async (q, r) => {
  calls++; if (!up) return void r.socket.destroy(); const stop = new AbortController(); clients.add(r); r.on('close', () => { clients.delete(r); stop.abort(); });
  try { const f = await fetch(LIVE, { signal: stop.signal }); r.writeHead(200, { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' }); let rest = ''; for await (const k of f.body.pipeThrough(new TextDecoderStream())) { const a = (rest + k).split('\n\n'); rest = a.pop(); for (const m of a) r.write((edit && m.startsWith('data: ') ? 'data: ' + JSON.stringify(edit(JSON.parse(m.slice(6)))) : m) + '\n\n'); } } catch { r.destroy(); }
});
await new Promise(r => relay.listen(0, '127.0.0.1', r)); const cut = () => { up = false; for (const r of clients) r.destroy(); };
const swap = p => p.addInitScript(([live, to]) => { const Real = EventSource; window.EventSource = class extends Real { constructor(u) { if (u !== live) throw Error(u); super(to); } }; }, [LIVE, `http://127.0.0.1:${relay.address().port}/`]);
{
  const { p, c } = await open({ viewport: { width: 390, height: 844 } }, swap); let loads = 0; p.on('load', () => loads++); await wait(6500);
  check('unreachable: banner and text', await p.locator('#load img').isVisible() && await p.locator('#load p').innerText() === 'The world is out of reach. Trying again', `${calls} attempts in 6.5 s`); await snap(p, 'out-of-reach');
  up = true; await joined(p); check('unreachable: joins by itself when the world is back', true);
  await p.evaluate(() => { window.__same = 1; document.querySelector('#rank button').click(); }); cut(); await wait(700); const t = await p.evaluate(() => __w.w.t); await wait(800);
  check('lost later: says so and the world stands still', await p.locator('#big').innerText() === 'Signal lost. Trying again' && t === await p.evaluate(() => __w.w.t)); await wait(4200);
  check('lost later: banner and text return', await p.locator('#load').isVisible() && await p.evaluate(() => document.querySelector('header').inert)); up = true; await joined(p); await wait(2500);
  check('lost later: back in place without a reload, the card still open', await p.evaluate(() => window.__same === 1 && __w.w.t > 0) && !loads && await p.locator('#card').isVisible()); await c.close();
}
{
  const bad = '<img src=x onerror="window.__hit=1"><s>x</s>'; edit = m => { if (m.m === 'init') { for (const b of m.bots) { b[1] = bad; if (b[6]) b[6] = [bad, bad]; } for (const v of m.towns) v[4] = bad; for (const n of m.news) n.text = bad; for (const t of m.tribes) if (t[6] !== undefined) t[6] = bad; for (const q of m.minds) if (q) q.lead = q.thought = q.plan = q.focus = bad; } else { if (m.minds) for (const q of m.minds) if (q) q.lead = q.thought = q.plan = q.focus = bad; m.ev.push(...['say', 'war', 'ally', 'revolt', 'capture', 'gone', 'age'].map(k => ({ k, t: m.t, a: 0, b: 1, n: [bad, bad], text: bad, x: 100, y: 100 }))); } return m; };
  const { p, c, errors } = await open({ viewport: { width: 1440, height: 900 } }, swap); await joined(p); await wait(2500); const found = [];
  for (const [n, go] of [['chief card', () => document.querySelector('#rank button').click()], ['robot card', () => __w.follow(__w.w.bots.find(b => b.kin))], ['town card', () => __w.card(__w.w.villages[0])], ['chronicle', () => document.querySelector('#log').click()]]) { await p.evaluate(go); await wait(300); if (await p.evaluate(() => document.querySelectorAll('#card s, #logl s, #feed s, #big s, #rank s, #card img, #logl img, #feed img, #big img').length)) found.push(n); }
  check('markup in the stream is shown as text, never run', !found.length && await p.evaluate(() => !window.__hit && document.querySelector('#logl').textContent.includes('<img') && document.querySelector('#feed').textContent.includes('<img')), found.join()); check('hostile text: no console errors', !errors.length, errors.join(' | ')); await c.close();
}
await browser.close(); relay.closeAllConnections(); relay.close(); site.close(); console.log(failed ? `${failed} failed` : 'All passed'); process.exit(failed ? 1 : 0);
