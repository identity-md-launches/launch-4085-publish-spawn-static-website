# SPAWN website

The public screen of SPAWN, a live AI game to watch. This is a static site for `spawn-world.imd.site`. The world and the AI models run on the project's own server; this page only reads the public stream `https://spawnoneth.xyz/api/world` and draws it.

## Install, preview, rebuild

Needs Node 20 or newer. The site itself has no dependencies; TypeScript is installed only for the type check.

```sh
npm ci              # install the type checker
npm run build       # check site/ and copy it to dist/
npm run preview     # serve dist/ at http://127.0.0.1:4173/
```

Publish the folder `dist/`. All its asset paths are relative, so it also works under a gateway subpath. Do not commit `node_modules`.

## Files

| Path | What it is |
| --- | --- |
| `site/` | The source: plain HTML, CSS and ES modules |
| `site/sim.js`, `live.js`, `art.js` | The owner's simulation, stream reader and art. Unchanged; the build stops if they differ from the original |
| `site/main.js` | The owner's client, with the changes listed below |
| `site/stream.js` | The connection to the live stream and its retries |
| `dist/` | The finished export, committed |
| `scripts/` | Build and preview |
| `tests/` | Connection tests and the browser check |
| `DESIGN.md`, `VALIDATION.md` | The design as built, and what was checked |

## Changes to the original client

- The stream comes from the absolute address, and fonts load from `fonts/`.
- Retries wait 2, 3.2, 5.1, 8.2, 13.1, 21 and then 30 seconds. The wait starts small again after ten steady seconds. If the device comes back online or the tab is shown again, it tries at once.
- When the connection is lost later, the world stands still and "Signal lost. Trying again" appears. After four seconds the banner returns. The new world is then taken over in place, without a page reload.
- New About button and dialog, and share tags with the address of this site.
- All text from the stream is escaped, including event texts and the names of robots, towns and new tribes, which the original put in the page as they came.
- Dates in the Chronicle are always in English.
- The card's Close button is no longer rebuilt several times a second, so a slow press works.
- Layout fixes for narrow, low, mid-width and notched screens. Panels make room for each other as the world grows, and the feed scrolls when its messages need more room than there is.
- The portraits in the strip of ages are real buttons: 24 by 24 pixels, named, and reachable with the keyboard.
- While a card is open, big announcements stay in the feed only, so they do not cover the card.
- Tribe names in panels use a lighter mix of the tribe colour, so they can be read.

## Checks

```sh
npm run typecheck   # strict on stream.js, syntax and imports on the rest
npm test            # retry logic, with a stand-in for the stream
PLAYWRIGHT=/path/to/playwright/index.mjs npm run test:browser
```

`test:browser` opens `dist/` in Chromium against the real stream, so it needs the network and a copy of Playwright installed elsewhere. Results and limits are in `VALIDATION.md`.

Result on 1 January 2027: build, type check, 6 of 6 connection tests, 67 of 67 browser checks and 16 of 16 design probe checks passed.
