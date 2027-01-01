// @ts-check
// The one connection of this site: the public, read-only stream of the world.
// It owns retrying, so the page never has to reload to get back to the live world.

/** Seconds of patience, in milliseconds: 2, 3.2, 5.1, 8.2, 13.1, 21 and then 30 for ever.
 * @param {number} n how many attempts have failed in a row */
export const backoff = n => Math.min(30000, Math.round(2000 * 1.6 ** n));

/**
 * @typedef {{ m: string } & Record<string, any>} Message
 * @typedef {object} Handlers
 * @property {(m: Message) => unknown} message one message; return false when the world no longer matches and has to be sent again
 * @property {(failed: number, wait: number) => void} lost the stream is down; the next attempt starts in `wait` milliseconds
 */

/**
 * Opens the stream and keeps it open. Every connection has to start with an "init" message.
 * @param {string} url
 * @param {Handlers} on
 * @param {{ Source?: typeof EventSource, wait?: (n: number) => number, hello?: number, silence?: number, steady?: number }} [opt]
 *   hello: longest wait for the first message, silence: longest gap after it,
 *   steady: how long a connection must work before the delay starts small again
 */
export function connect(url, on, { Source = EventSource, wait = backoff, hello = 20000, silence = 15000, steady = 10000 } = {}) {
  /** @type {EventSource | null} */ let es = null;
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let timer;
  let failed = 0;
  const lost = () => {
    if (!es) return;
    es.onmessage = es.onerror = null; es.close(); es = null; clearTimeout(timer);
    const ms = wait(failed++); timer = setTimeout(open, ms); on.lost(failed, ms);
  };
  const open = () => {
    clearTimeout(timer); timer = setTimeout(lost, hello);
    let since = 0; es = new Source(url); es.onerror = lost;
    es.onmessage = e => {
      clearTimeout(timer); timer = setTimeout(lost, silence);
      let fine = false;
      try { const m = JSON.parse(e.data); fine = (since > 0 || m.m === 'init') && on.message(m) !== false; } catch { /* a broken message: ask for the whole world again */ }
      if (!fine) return lost();
      if (!since) since = Date.now(); else if (Date.now() - since > steady) failed = 0;
    };
  };
  open();
  return { /** Try now instead of waiting, for example when the device is online again. */ retry() { if (!es) open(); } };
}
