// Opens the built dist/ in Chromium and checks it against the real live stream.
// Playwright is not a dependency of the site. Point PLAYWRIGHT at the index.mjs of an installed copy:
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs npm run test:browser [-- folder for screenshots]
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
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
await Promise.all([['desktop 1440', { viewport: { width: 1440, height: 900 } }], ['phone 390', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }]].map(async ([name, opt]) => {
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
}));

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
// 3. Layout: nothing that floats may cover something else, with and without an open card, while a war is announced
const SAY = { k: 'say', a: 0, b: 7, text: 'MIST, the wood is noted. Echomere fell while we traded gifts. Now we march on Skyvo’s town together, or we talk no more.' }, WAR = { k: 'war', a: 4, b: 1, text: 'declares war on' };
const SAYS = [SAY, { ...SAY, a: 7, b: 0, text: SAY.text.replace('MIST', 'FABLE') }];
// The last line of the feed can be reached: swiped up if the feed is longer than its place, it is on top there
const lastLine = async (p, c, touch) => {
  const at = await p.evaluate(() => { const f = document.querySelector('#feed'), r = f.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, more: f.scrollHeight - f.clientHeight }; });
  if (at.more > 0) { if (touch) { const s = await c.newCDPSession(p); const send = (type, y) => s.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: at.x, y }] }); for (let i = 0; i < 4; i++) { await send('touchStart', at.y); for (let d = 10; d <= 120; d += 10) { await send('touchMove', at.y - d); await wait(16); } await send('touchEnd'); await wait(100); } } else { await p.mouse.move(at.x, at.y); await p.mouse.wheel(0, 2000); } await wait(250); }
  return p.evaluate(() => { const f = document.querySelector('#feed'), li = [...f.children].filter(e => e.checkVisibility()).pop(), g = document.createRange(); g.selectNodeContents(li); const r = [...g.getClientRects()].pop(), t = document.elementFromPoint(r.left + 3, r.top + r.height / 2), ok = !!t && li.contains(t); f.scrollTop = 0; return ok; });
};
const overlaps = () => {
  const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, all = new Map(); for (const s of ['header', '#rank', '#feed', '#card', '#ages', '#side']) { const e = document.querySelector(s); if (e.checkVisibility()) all.set(s, box(e)); }
  const big = document.querySelector('#big'); if (big.classList.contains('on') && big.checkVisibility({ visibilityProperty: true })) { const r = document.createRange(); r.selectNodeContents(big); all.set('#big', box(r)); }
  const k = [...all], bad = []; k.forEach(([n, a], i) => { if (a[0] < 0 || a[2] > innerWidth || a[3] > innerHeight) bad.push(`${n} leaves the screen`); for (const [m, b] of k.slice(i + 1)) if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > .5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > .5) bad.push(`${n} on ${m}`); });
  for (const e of document.querySelectorAll('#ages b, #ages button, #ctl button')) { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!(t && (e.contains(t) || t.contains(e)))) bad.push(`${e.textContent || e.title} is covered`); } return bad;
};
const SIZES = [[821, 720], [912, 720], [1024, 768], [1047, 768], [1101, 800], [1167, 800], [1440, 900], [320, 568], [320, 700], [351, 700], [375, 667], [390, 600], [390, 667], [390, 844], [768, 1024], [568, 320], [740, 360], [667, 375], [812, 375], [844, 390]];
await Promise.all([0, 1, 2, 3, 4, 5].map(async lane => {
  for (const [width, height] of SIZES.filter((_, i) => i % 6 === lane)) {
    const { p, c } = await open({ viewport: { width, height }, hasTouch: width < 850, isMobile: width < 850 }); await joined(p); const say = l => p.evaluate(l => __w.w.events.push(...l), l);
    await say([SAY, WAR]); await wait(700); const bad = await p.evaluate(overlaps); await snap(p, `layout-${width}x${height}`);
    const long = async when => { await say(SAYS); await wait(700); bad.push(...(await p.evaluate(overlaps)).map(b => `${b} with two messages${when}`)); await snap(p, `layout-${width}x${height}-messages${when && '-card'}`); if (!await lastLine(p, c, width < 850)) bad.push(`the end of the feed cannot be read${when}`); }; await long('');
    await p.evaluate(() => { const m = __w.w.minds[4]; m.thought = 'The river crossing is lost and my stores are thin. If I strike alone I lose two towns. With a friend beside me the north falls before winter.'; m.plan = 'Gather wood for two days, ask for archers, then march at dawn and hold the town.'; [...document.querySelectorAll('#rank button')].find(b => b.textContent.startsWith('GEMMA')).click(); });
    await say([SAY, WAR]); await wait(700); bad.push(...(await p.evaluate(overlaps)).map(b => `${b} with a card open`)); await snap(p, `layout-${width}x${height}-card`); await long(' with a card open');
    // With GEMMA open, another tribe is one press away
    const next = p.locator('#rank button:visible', { hasText: 'MIST' }), at = await next.boundingBox(); if (at) { await p.mouse.click(at.x + at.width / 2, at.y + at.height / 2); if (await p.locator('#card h2').innerText() !== 'MIST') bad.push('MIST cannot be pressed'); }
    check(`layout ${width} by ${height}: nothing is covered`, !bad.length, bad.join(', ')); await c.close();
  }
}));

// 4. Names, contrast, the strip of ages, and a short loss of the signal
{
  const { S1, S2 } = await (async () => { const t = await readFile(new URL('../site/sim.js', import.meta.url), 'utf8'), l = n => [...t.match(new RegExp(`${n} = \\[([^\\]]+)\\]`))[1].matchAll(/'(\w+)'/g)].map(m => m[1]); return { S1: l('S1'), S2: l('S2') }; })(), names = S1.flatMap(a => S2.map(b => a + b));
  const { p, c, errors } = await open({ viewport: { width: 390, height: 844 } }, p => p.addInitScript(() => { const Real = EventSource; window.EventSource = class extends Real { constructor(u) { super(u); window.__last = this; } }; })); await joined(p); await wait(1200);
  for (const width of [320, 351, 389, 390]) { await p.setViewportSize({ width, height: 700 }); const cut = await p.evaluate(names => { const b = document.querySelector('#rank button b'), old = b.textContent, one = (b.textContent = 'A', b.offsetHeight), bad = names.filter(n => (b.textContent = n, b.scrollWidth > b.clientWidth || b.offsetHeight > one)); b.textContent = old; return bad; }, names); check(`names: all ${names.length} possible tribe names fit on one line at ${width}`, !cut.length, cut.join()); }
  await p.setViewportSize({ width: 390, height: 844 });
  const low = await p.evaluate(async () => {
    const { TRIBES } = await import('./sim.js'), rgb = s => { const n = s.match(/[\d.]+/g).map(Number); return (s.startsWith('color(') ? n.slice(0, 3).map(v => v * 255).concat(n[3] ?? 1) : [n[0], n[1], n[2], n[3] ?? 1]); }, over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])), lum = c => c.slice(0, 3).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0), ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((a, b) => b - a); return (x + .05) / (y + .05); };
    const li = document.createElement('li'); li.innerHTML = '<b>X</b>'; const out = [], see = (n, el, box, c) => { el.style.setProperty('--k', c); const r = ratio(rgb(getComputedStyle(el).color), over(rgb(getComputedStyle(box).backgroundColor), [255, 255, 255])); el.style.removeProperty('--k'); out.push([r, n, c]); };
    const row = document.querySelector('#rank button'); for (const t of TRIBES) { const b = row.querySelector('b'); see('ranking', b, row, t.color); for (const [n, list, box] of [['feed', '#feed', li], ['war in the feed', '#feed', li], ['Chronicle', '#logl', document.querySelector('#logd')]]) { li.className = n.startsWith('war') ? 'hot' : ''; document.querySelector(list).append(li); see(n, li.firstChild, box, t.color); li.remove(); } }
    return out.sort((a, b) => a[0] - b[0])[0]; });
  check('contrast: every tribe colour as text, over a white map', low[0] >= 4.5, `lowest ${low[0].toFixed(2)}:1, ${low[1]}, ${low[2]}`);
  const size = await p.evaluate(() => [...document.querySelectorAll('#ages button')].map(b => { const r = b.getBoundingClientRect(); return [r.width, r.height, b.getAttribute('aria-label')]; })); check('ages: every portrait is a named button of 24 by 24', size.length > 0 && size.every(([w, h, n]) => w >= 24 && h >= 24 && n), `${size.length} portraits`);
  await p.locator('#rank button:visible').last().focus(); await p.keyboard.press('Tab'); const on = () => p.evaluate(() => document.activeElement.closest('#ages') && document.activeElement.getAttribute('aria-label')), face = await on(); await p.keyboard.press('Enter'); check('ages: a portrait opens its tribe with the keyboard and gets focus back', face && await p.locator('#card h2').innerText() === face && (await p.locator('#card button').press('Enter'), await on() === face), face ?? 'not in the tab order');
  const out = await p.evaluate(() => { const b = document.querySelector('#rank button'); b.classList.add('out'); const o = [b, ...b.children].map(e => getComputedStyle(e).opacity); b.classList.remove('out'); return o; }); check('exile: only the portrait fades', out[1] < 1 && out.every((o, i) => i === 1 || o === '1'), out.join());
  await p.evaluate(() => { const old = __w.w; window.__last.onerror(new Event('error')); window.__back = new Promise(ok => { const t = setInterval(() => { if (__w.w !== old) { clearInterval(t); ok(document.querySelector('#big').className); } }, 10); }); }); await wait(300); const warned = await p.locator('#big').evaluate(e => `${e.className}: ${e.textContent}`), after = await p.evaluate(() => window.__back); check('short loss: the warning shows, and goes as soon as the world is back', warned === 'on signal: Signal lost. Trying again' && !after, `${warned}; then "${after}"`);
  check('part 4: no console errors', !errors.length, errors.join(' | ')); await c.close();
}
await browser.close(); relay.closeAllConnections(); relay.close(); site.close(); console.log(failed ? `${failed} failed` : 'All passed'); process.exit(failed ? 1 : 0);
