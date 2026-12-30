# ste

Portfolio site, https://richardatkari.hu: plain HTML, CSS and JavaScript, no build step.
After editing `css/`, `js/`, `assets/cosmos/` or `assets/room/` run `node tests/tools/stamp.mjs`.

## The journey after the footer

`js/zoom.js` turns scrolling into a moment of the journey, `js/cosmos.js` (WebGL2) draws it from `assets/cosmos/`:

- `k0`-`k10.webp`, `journey.bin`: stills of a room and of Debrecen rendered in Blender with their depth and cameras, and the result of a small gravity simulation (the cosmic web). City model based on data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright); textures from [Poly Haven](https://polyhaven.com) (CC0).
- `day`, `nc`, `europe`, `moon.webp`: Blue Marble, Black Marble, clouds and the Moon by NASA.
- `galaxy.webp`: generated.

## The way in

Hidden, announced nowhere: keep scrolling up at the very top of the page (or press ArrowUp, or hold the full stop of
"codes." on a phone) and the page falls into one pixel, then code, a chip, silicon, an atom and quantum foam, which is the
multiverse of the way out; from there it flies home. `js/inner.js` is the gesture and the overlay, the scenes are in
`js/cosmos.js`, and nothing is downloaded before the gesture. The code flying past is invented: `tests/inner.spec.mjs`
fails if a line of it appears in any file of the site.

## Debrecen as it is right now

`js/cosmos.js` works out the height of the Sun over the city and loads one of three sets of the same views from
`assets/cosmos/`: `d*` by day, `s*` around sunrise and sunset, `k*` at night. In December it snows, and all of 20 August is
an evening with fireworks. `tests/sky.spec.mjs` checks dates, sets and weight.

## Hidden and beckoning things

`js/secrets.js` is the only part that is always loaded. It fetches a script (and its stylesheet) when it is needed,
from the `data-*` links on its own tag, and lets one run at a time:

| What | How | Files |
| --- | --- | --- |
| Slingshot | pull the full stop of the title and let go (it leans back by itself now and then); held still it is the way in | `js/dot.js` |
| Paper plane | throw the sheet of paper beside the address: it lands on the desk and opens the e-mail | `js/plane.js` |
| Black hole | hold the logo for a second | `js/hole.js`, also behind `404.html` with `js/lost.js` |
| Terminal | type `sudo`, or tap the copyright line five times | `js/term.js` |
| Lights out | forty seconds without touching anything | `js/dark.js` |
| The room | click the monitor in the room of the journey | `js/room.js`, `assets/room/` |

All of it needs motion to be allowed, except the terminal. Everything the terminal prints is invented or already on the page.
