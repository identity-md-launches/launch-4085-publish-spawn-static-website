import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { backoff, connect } from '../site/stream.js';

/** A stand-in for EventSource that the test drives by hand. */
function setup(opt = {}) {
  const made = [], said = [], lost = [];
  class Source { constructor(url) { this.url = url; made.push(this); } close() { this.closed = true; } }
  let good = true;
  const line = connect('https://example.test/world', { message: m => { said.push(m); return good; }, lost: (n, ms) => lost.push(ms) }, { Source, ...opt });
  return { made, said, lost, line, refuse: () => { good = false; }, now: () => made.at(-1), send: m => made.at(-1).onmessage({ data: typeof m === 'string' ? m : JSON.stringify(m) }) };
}
const clock = t => { mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 }); t.after(() => mock.timers.reset()); };

test('the delay grows and stops at 30 seconds', () => {
  const d = Array.from({ length: 12 }, (_, i) => backoff(i));
  assert.equal(d[0], 2000); assert.equal(d.at(-1), 30000);
  d.forEach((x, i) => assert.ok(!i || x > d[i - 1] || x === 30000));
});
test('keeps trying, one connection at a time, with the growing delay', t => {
  clock(t); const s = setup();
  for (let i = 0; i < 9; i++) { assert.equal(s.made.length, i + 1); s.now().onerror(); assert.ok(s.now().closed); mock.timers.tick(backoff(i) - 1); assert.equal(s.made.length, i + 1); mock.timers.tick(1); }
  assert.deepEqual(s.lost, Array.from({ length: 9 }, (_, i) => backoff(i)));
});
test('a server that says hello and hangs up does not cause a fast loop', t => {
  clock(t); const s = setup();
  for (let i = 0; i < 4; i++) { s.send({ m: 'init' }); s.now().onerror(); mock.timers.tick(backoff(i)); }
  assert.deepEqual(s.lost, [0, 1, 2, 3].map(backoff));
});
test('the delay starts small again after a steady connection', t => {
  clock(t); const s = setup(); s.now().onerror(); mock.timers.tick(2000); s.now().onerror(); mock.timers.tick(3200);
  s.send({ m: 'init' }); for (let i = 0; i < 12; i++) { mock.timers.tick(1000); s.send({ m: 'tick' }); }
  s.now().onerror(); assert.equal(s.lost.at(-1), 2000);
});
test('silence, broken JSON, a missing init and a world out of step all reconnect', t => {
  clock(t);
  const quiet = setup(); quiet.send({ m: 'init' }); mock.timers.tick(15000); assert.equal(quiet.lost.length, 1);
  const mute = setup(); mock.timers.tick(20000); assert.equal(mute.lost.length, 1);
  const broken = setup(); broken.send('{"m":'); assert.equal(broken.lost.length, 1);
  const late = setup(); late.send({ m: 'tick' }); assert.equal(late.lost.length, 1); assert.equal(late.said.length, 0);
  const off = setup(); off.send({ m: 'init' }); off.refuse(); off.send({ m: 'tick' }); assert.equal(off.lost.length, 1);
});
test('retry skips the wait, and does nothing while connected', t => {
  clock(t); const s = setup(); s.line.retry(); assert.equal(s.made.length, 1); s.now().onerror(); s.line.retry(); assert.equal(s.made.length, 2); mock.timers.tick(2000); assert.equal(s.made.length, 2);
});
