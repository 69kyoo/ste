# ste

Portfolio site, https://richardatkari.hu: plain HTML, CSS and JavaScript, no build step.
After editing `css/`, `js/` or `assets/cosmos/` run `node tests/tools/stamp.mjs`.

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
