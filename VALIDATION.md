# Validation

Worker's own report, 1 January 2027, on the final source and export, after the two revisions described below. Node 22, Chromium through Playwright 1.66, Linux.

## Scope and assumptions

- One page: the live map, tribe, town and robot cards, feed, Chronicle, About, and the banner for a stream that is down. Source in `site/`, export in `dist/`.
- The owner's stack was kept: no framework and no bundler. A build is a checked copy.
- `sim.js`, `live.js` and `art.js` are byte for byte the files downloaded from the owner's site. The build verifies their SHA-256.
- The owner's look was kept. Findings about it were fixed only where the change does not alter its character.

## Commands and results

| Command | Result |
| --- | --- |
| `npm run build` | 17 files, 442 KiB. Every reference is relative and present, and the stream is the only address contacted |
| `npm run typecheck` | No errors. Strict on `stream.js`; `main.js` and the owner's modules are parsed and resolved, not type checked |
| `npm test` | 6 of 6 passed |
| `npm run test:browser` | 67 of 67 passed, against the real stream |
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

The rest covers layout and reading:

- 20 window sizes from 320 by 568 to 1440 by 900, upright and sideways, with a long message and a war announced, then with two long messages, each without and with a long card open: no panel covers another, all six ages and all controls can be seen, the last line of the feed can be reached with touch swipes or the mouse wheel, and a second tribe can be pressed while a card is open.
- All 216 names the simulation can form, at 320, 351, 389 and 390: on one line, not cut.
- Contrast of all 16 tribe colours as text in the tribe list, feed, war entries and Chronicle, calculated from the rendered colours with a white map behind: lowest 4.82:1.
- Portraits in the strip of ages: size, name, Tab, Enter, and focus back.
- A short loss of the stream: the warning shows, and is gone when the world is back.

Measured separately with six extra portraits added to one age: nothing overlaps at 320 by 700, 375 by 667, 390 by 844, 667 by 375, 812 by 375, 844 by 390, 821 by 720 and 1440 by 900.

Checked by hand in the first round only, and not repeated: the focus ring at every stop, and serving from a subpath such as `/ipfs/abc/`.

## Better Interface coverage

| Domain | Status | Evidence |
| --- | --- | --- |
| Accessibility | Checked | Keyboard order, focus ring, focus return, names, target sizes, reduced motion. Not verified: a screen reader |
| Layout | Checked | 20 viewports, overlap measured. Not verified: 200% zoom, right-to-left, a real notched phone |
| Writing | Checked | Requested texts used as given; the rest is the owner's wording |
| Typography | Checked | Rendered sizes and weights measured by the probe |
| Colors | Checked | Tribe names computed from rendered colours over a white map, other text from source values. Text directly on the moving map cannot be measured exactly |
| UI | Checked | Hover, press, pressed state, transitions |

## Findings and fixes

| Severity | Finding | Fix |
| --- | --- | --- |
| High | Event texts and robot, town and new tribe names went into the page unescaped | `site/main.js:34`, `:41`, `:47`, `:48`: escaped |
| High | A lost connection reloaded the page every four seconds | `site/stream.js`, `site/main.js:3-6`, `:43-45` |
| Medium | The card's Close button was rebuilt with every update, so slow presses and keyboard focus were lost | `site/main.js:40-41`: only the facts are replaced |
| Medium | On a phone held sideways the ages bar ran under the controls | `site/style.css:27-31` |
| Medium | At 320px tribe names were cut off and the card covered the controls | `site/style.css:23-26` |
| Medium | A long card could run off the screen | `site/style.css:14`, `:23`: it scrolls |
| Low | Text at 11.5px, a weight of 900 that no font supplies, hover stuck after a tap, no safe area at the bottom, clipped focus ring on tribes | `site/style.css:8`, `:10`, `:23` |
| Low | No `h1`; the maps had no role, the small map no name | `site/index.html` |

## Revision after independent review

All eight reported findings were real. The three overlaps were measured again on the previous export before anything was changed; the others were confirmed in the source and are now covered by `tests/browser.mjs`.

| Severity | Finding | Fix |
| --- | --- | --- |
| High | Between 821 and 1047px and between 1101 and 1167px the strip of ages ran under the buttons, which hid the Neon age | `site/style.css:22` |
| High | On a phone held sideways an open card covered tribe buttons | `site/style.css:23`: the card ends below the tribes |
| High | A war announcement was painted over the card and the feed | `site/style.css:15`, `:20`, `:23`, `:29`: hidden while a card is open, otherwise beside or under the feed. On phones the feed stands beside an open card |
| Medium | Red and other tribe names were hard to read | `site/style.css:10-11`, `site/main.js:47`: a 70% mix with white, white in war entries. The feed panel is as solid as the tribe list |
| Medium | A tribe in exile was faded as a whole | `site/style.css:10`: only its portrait |
| Medium | Portraits in the strip of ages were tiny and had no keyboard access | `site/main.js:36`, `:40`, `site/style.css:17`, `:23`: buttons of 24 by 24px |
| Medium | Longer tribe names were cut off below 390px | `site/style.css:23`, `:25`: three columns, no ellipsis |
| Medium | "Signal lost" stayed for up to four seconds after the world was back | `site/main.js:6`, `:47` |

The bigger portraits make the strip of ages taller, so the panels around it now follow its measured height (end of `site/main.js`).

## Second revision

One finding was reported, and it was real: beside an open card on a phone, a long feed ran under the small map, or over the strip of ages on a phone held sideways. Measured on the previous export, two messages at 390 by 667 ended at y 430 with the small map starting at 374.

A sweep of 38 window sizes, with and without a card and with one to six messages, showed the same cause in more places: with no card open, in low and sideways layouts, and on wide low windows once several entries are in the feed.

| Severity | Finding | Fix |
| --- | --- | --- |
| High | The feed had no height limit and ran under the controls or over the ages | `site/style.css:11`, `:23`, `:26`, `:28`, `:29`: it ends above what stands below it and scrolls. `site/main.js:76` measures the controls |
| Medium | Between 641 and 820px wide and at most 520px high, a single message ran under the controls | `site/style.css:29`: the feed stands left of them. An open card hides the small map there, as it already did at 640px and below |
| Low | At 390 by 600 an announcement under a full feed ran over the small map | `site/style.css:24`: it stands left of the controls |

After the fix the feed ends at y 366 at 390 by 667 and at y 243 at 568 by 320, and no case of the sweep has an overlap or a last line out of reach. Touch swipes were sent as touch events in Chromium, not made on a real phone.

## Remaining limitations

- The owner's type sizes sit close together (12.5 to 15px). They pass the probe and were kept.
- On low screens an open card is short, about 140px at 812 by 375 and 83px at 568 by 320, and has to be scrolled. So has a long message beside it: at 568 by 320 about four lines are visible at once.
- On phones below 390px the feed shows one entry instead of two.
- The map and the small map respond to pointers and to the arrow and plus or minus keys. Robots and towns on the map can only be selected with a pointer; tribes can be opened with the keyboard.
- Auto camera moves the view even when reduced motion is requested. Its button stops it.
- `banner.jpg` is 1280 by 426. Some networks crop share images to about 2:1, which would cut its sides.
- While the stream is down, the browser itself logs the failed request in the console. A page cannot prevent that.
- Safari and Firefox were not tested. Nor was the published address, which does not exist before publication.

Completion: complete for the stated scope, with the limitations above.
