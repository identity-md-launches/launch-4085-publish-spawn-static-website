# Validation

Worker's own report, 1 January 2027, on the final source and export. Node 22, Chromium through Playwright 1.66, Linux.

## Scope and assumptions

- One page: the live map, tribe, town and robot cards, feed, Chronicle, About, and the banner for a stream that is down. Source in `site/`, export in `dist/`.
- The owner's stack was kept: no framework and no bundler. A build is a checked copy.
- `sim.js`, `live.js` and `art.js` are byte for byte the files downloaded from the owner's site. The build verifies their SHA-256.
- The owner's look was kept. Findings about it were fixed only where the change does not alter its character.

## Commands and results

| Command | Result |
| --- | --- |
| `npm run build` | 17 files, 440 KiB. Every reference is relative and present, and the stream is the only address contacted |
| `npm run typecheck` | No errors. Strict on `stream.js`; `main.js` and the owner's modules are parsed and resolved, not type checked |
| `npm test` | 6 of 6 passed |
| `npm run test:browser` | 37 of 37 passed, against the real stream |
| `taste.mjs` (design probe) | 16 of 16 passed at 320, 390 and 1440 |

The browser check covers 1440 by 900 and a 390 by 844 touch phone:

- The map is painted, robots move, and the year and robot count match the stream.
- A tribe opens its card with the name of its AI model, and the card closes.
- About and Chronicle open, close with the button and with Escape, and give focus back.
- Nothing but the stream is contacted, and the console shows no error.

Two more parts put a relay between the page and the real stream:

- Stream down at the start: banner and text appear, retries continue, and the page joins when the stream returns.
- Stream cut later: the world stands still, the banner returns, and the page recovers without a reload with the card still open.
- HTML placed in every text field: shown as text, never run.

Also run by hand: 320 by 568, 667 by 375, 768 by 1024, 844 by 390 and 1024 by 768; keyboard order with a visible focus ring at all 11 stops; serving from a subpath such as `/ipfs/abc/`.

## Better Interface coverage

| Domain | Status | Evidence |
| --- | --- | --- |
| Accessibility | Checked | Keyboard order, focus ring, focus return, names, target sizes, reduced motion. Not verified: a screen reader |
| Layout | Checked | Seven viewports, overlap measured. Not verified: 200% zoom, right-to-left, a real notched phone |
| Writing | Checked | Requested texts used as given; the rest is the owner's wording |
| Typography | Checked | Rendered sizes and weights measured by the probe |
| Colors | Checked | Contrast computed from source values. Text over the moving map cannot be measured exactly |
| UI | Checked | Hover, press, pressed state, transitions |

## Findings and fixes

| Severity | Finding | Fix |
| --- | --- | --- |
| High | Event texts and robot, town and new tribe names went into the page unescaped | `site/main.js:34`, `:41`, `:47`, `:48`: escaped |
| High | A lost connection reloaded the page every four seconds | `site/stream.js`, `site/main.js:3-6`, `:43-45` |
| Medium | The card's Close button was rebuilt with every update, so slow presses and keyboard focus were lost | `site/main.js:40-41`: only the facts are replaced |
| Medium | On a phone held sideways the ages bar ran under the controls | `site/style.css:23-24` |
| Medium | At 320px tribe names were cut off and the card covered the controls | `site/style.css:21-22` |
| Medium | A long card could run off the screen | `site/style.css:14`, `:21`: it scrolls |
| Low | Text at 11.5px, a weight of 900 that no font supplies, hover stuck after a tap, no safe area at the bottom, clipped focus ring on tribes | `site/style.css:8`, `:10`, `:21` |
| Low | No `h1`; the maps had no role, the small map no name | `site/index.html` |

Contrast on the panels is at least 4.5:1 for all interface text. With a pure white map behind a panel, a few tribe colours drop to between 3.2:1 and 4.4:1: red (also 4.1:1 on the plain panel), blue, brown and magenta. A tribe in exile is faded to 45% opacity by the original design and falls below 4.5:1 as well. They are the owner's tribe colours and the name is always next to other readable text, so they were left.

## Remaining limitations

- The owner's type sizes sit close together (12.5 to 15px). They pass the probe and were kept.
- On very small or low screens an open card covers part of the feed or the tribes until it is closed.
- The map and the small map respond to pointers and to the arrow and plus or minus keys. Robots and towns on the map can only be selected with a pointer; tribes can be opened with the keyboard.
- Auto camera moves the view even when reduced motion is requested. Its button stops it.
- `banner.jpg` is 1280 by 426. Some networks crop share images to about 2:1, which would cut its sides.
- While the stream is down, the browser itself logs the failed request in the console. A page cannot prevent that.
- Safari and Firefox were not tested. Nor was the published address, which does not exist before publication.

Completion: complete for the stated scope, with the limitations above.
