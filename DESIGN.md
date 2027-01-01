# SPAWN design

Taken from the final source: `site/index.html`, `site/style.css`, `site/main.js`. The site keeps the owner's existing visual identity. There is no design token file: the values below are written directly in `site/style.css`.

## Overview

SPAWN is a screen to watch, not a page to read. The live pixel map fills the whole window and everything else floats on it in flat, dark indigo panels with hard edges. One gold accent marks the brand, the current state and dialogs. Every tribe has its own colour, and that colour is the only way panels are coded.

## Colors

| Value | Job |
| --- | --- |
| `#0d0d2b` | Page and banner background |
| `#12112f` | Dialogs. With alpha (`e8`, `f2`) the floating panels: header, tribe list, feed, ages, card |
| `#16153a` | Buttons, small map frame, text on gold |
| `#0a0a22` | Lower edge of buttons |
| `#24225a` | Button hover (`#34326b` on a portrait in the strip of ages) |
| `#ffd94a` / `#b8892a` | Gold accent and its lower edge: name plate, pressed toggle, reached ages, dialog top |
| `#ffffff` | Main text, focus ring |
| `#c9c6f0`, `#b9b6e6`, `#a9a6da` | Secondary text: card prose, tribe status, labels and times |
| `#8f8cc4` on `#34326b` edge | Ages not reached yet |
| `#7c1735ee` | Feed entry for war, betrayal and other dramatic news |
| `#080820cc` | Dialog backdrop |

Tribe colours come from `TRIBES` in `site/sim.js` and reach the CSS as `--k` on `#rank button`, `#feed li` and `#card`. Names written by `span()` in `site/main.js` carry their own `--k`. Do not copy the colours into the stylesheet.

The pure tribe colour is for edges, bars, the card title, the announcement and the map. Small tribe names (`#rank b`, `#feed b`, `#logl b`, `#card dd b`) use `color-mix(in srgb, var(--k) 70%, white)`, which keeps every tribe at 4.8:1 or better on its panel, even over a white map. In the dark red `.hot` feed entries names are white.

## Typography

Local WOFF2 files in `site/fonts/`, declared at the top of `site/style.css`:

- `Ch` (Chakra Petch 600, 700): names, numbers, buttons, headings, quotes, canvas labels.
- `Ba` (Barlow 500, 600): running text, labels, times. Default is `500 15px/1.35`.
- `Bc` (Barlow Condensed 600, 800) is part of the owner's client and is declared, but no rule uses it, so browsers do not download it.

| Role | Size |
| --- | --- |
| Labels, tribe status, times | 12.5px (12px on narrow screens) |
| Small buttons, feed, ages | 13 to 14.5px |
| Body, buttons | 15px, About text 16px with line height 1.5 |
| Numbers and quotes | 16 to 17px |
| Name plate, card title | 20px, 24px |
| Dialog title, banner text | 28px |
| Announcement (`#big`) | `clamp(24px, 3.4vw, 46px)` |

The header uses tabular numbers because its values change all the time. Long statuses end in an ellipsis; the card shows the full text. Tribe names are never shortened: every name the simulation can form fits on one line from 320px up, and a longer one wraps.

## Layout

All panels are `position: fixed` on top of `canvas#c`. Edge margin is 16px, or 8px at 820px and below. Gaps inside a group are 4 to 6px.

| Area | Desktop | 820px and below |
| --- | --- | --- |
| `header` | top left | top left, viewer count hidden |
| `#rank` | column of 212px at the left | 4 by 2 grid under the header, 3 by 3 below 390px; status line hidden |
| `#feed` | 290px, top right, up to 6; ends above the controls and scrolls | under the tribes, newest 2, newest 1 below 390px; beside the card when one is open; ends above the controls and scrolls |
| `#card` | 250px, right of the tribes | bottom left, at most 210px, never higher than the tribes |
| `#side` | 216px, bottom right | 148px, above the ages |
| `#dock` | centred at the bottom | full width at the bottom; an age with tribes in it is three times as wide |
| `#big` | between the tribes and the feed | under the feed |

`--ages`, `--rank`, `--feed` and `--side` on the root hold the measured heights of those four parts. A `ResizeObserver` at the end of `site/main.js` keeps them current. At 820px and below `body` derives `--top` (where the tribes end), `--low` (where the strip of ages starts) and `--card` (card width) from them. Place new panels with these, not with fixed numbers. The feed has a `max-height` from them in every layout: to 8px above the controls where it stands over them, and to the strip of ages where it stands left of them.

Other breakpoints:

- 1199px and below: the announcement sits exactly between the tribes and the feed.
- 1100px and below: narrower ages.
- 821 to 1047px and 1101 to 1167px: a centred strip would run under the buttons, so it stands 16px to their left.
- 820px and below, 521 to 700px high: the announcement stands left of the controls, because a full feed brings it down to their height.
- 389px and below: three columns of tribes. At 640px high and below as well, the feed stands left of the buttons, there is no announcement, and an open card hides the small map.
- 520px high and below (a phone held sideways): the small map and its buttons sit side by side above the ages, and the card scrolls. Together with 820px and below, the feed shows one entry left of the controls, and an open card hides the small map; together with 640px and below, there is no announcement.

Bottom panels add `env(safe-area-inset-bottom)` at 820px and below and in the low layout. The card never grows past the window; it scrolls.

## Elevation & Depth

Flat. No shadows or blur on panels. Depth comes from panel opacity over the map and from the 4px lower edge of buttons, which shrinks to 2px when pressed. Only `#big` has a text shadow, to stay readable on the map. Stacking is DOM order, then `#load` (`z-index: 9`), then native dialogs in the top layer.

## Shapes

Square corners everywhere. A 4px coloured left edge marks tribe-owned panels, a 4px top edge marks an age, a 6px gold top edge marks a dialog. Images and canvases use `image-rendering: pixelated`.

## Components

- **Button**: the plain `button` element. 44px high, hover only where the device can hover, 3px white focus ring. A toggle sets `aria-pressed` and turns gold. The card's Close button is the one compact size, 32px high.
- **Tribe button**: built in `rows` in `site/main.js`. Portrait, name, robots, status and a 3px bar for progress to the next age. Opens the card. `.out` fades only the portrait of a tribe in exile, the text stays readable. Its focus ring is drawn inside because the list can scroll.
- **Portrait** (`#ages button`): built in `faces`. A 24 by 24px button around the portrait, named after the tribe. Opens the same card as the tribe button. Portraits wrap inside their age.
- **Card** (`#card`): one container for tribe, town and robot, filled by `card()`. Only the facts are replaced while it is open; the Close button stays in place, and closing with it returns focus to the tribe button or portrait that opened it. Escape closes it too.
- **Feed**: newest entry first. It scrolls with a thin gold scrollbar, like the Chronicle, and a new entry does not move what is being read.
- **Feed entry and announcement**: `feed()` and `shout()` in `site/main.js`. Both take HTML, so every value from the stream goes through `esc()` or `span()` first. The announcement is hidden while a card is open, because the feed carries the same event. "Signal lost" has the class `signal`: it shows even then, on a solid panel, and goes as soon as the world is back.
- **Dialog**: native `dialog` with an `h2`, content and a `form method="dialog"` with Close. Styled once on the element. Used by `#logd` (Chronicle) and `#aboutd` (About). Closes with the button, Escape or a click outside.
- **Banner** (`#load`): "Joining the world" at first, "The world is out of reach. Trying again" while the stream is down. Everything behind it is `inert`.

## Motion

The world is drawn on canvas every frame. CSS transitions exist only on `#big` (opacity) and on the tribe progress bar (transform), and both stop under `prefers-reduced-motion`, as does the camera shake. Auto camera can be switched off with its button.

## Do's and Don'ts

- Use `#12112f` panels, square corners and the plain `button`. Do not add shadows, rounded corners or a second accent.
- Gold means brand, active or reached. Do not use it for decoration.
- For another dialog, copy the `#aboutd` markup, add a button to `#ctl`, and open it with `showModal()`.
- Put anything from the stream into the page with `textContent`, or through `esc()`.
- Use the art in `site/art.js` for robots and portraits. Do not redraw it.
