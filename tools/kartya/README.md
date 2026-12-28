# /kartya – 3D munkautasítás-galaxis

A `kartya/` mappa innen épül. A Blender-modell és az animáció forrása a `build_card.py`, a nézőé a `src/`.

```bash
pip install bpy pillow && npm ci
PYTHON=python3 node build.mjs --models   # modellek + oldal
node build.mjs                           # csak az oldal
```

A 2D nézet (`src/flat.js`, a rajz: `src/board.js`) ugyanebből a `layout.json`-ból készül, külön rajz nem kell hozzá.
A pipák és a hibanapló csak a böngészőben (localStorage) tárolódnak.

## Új termék
1. `products/<id>/layout.json`: méretek (mm, középponttól), csatlakozók, IC-k, furatok.
2. `products/<id>/content.json`: lépések, utasítások, alkatrészek, eszközök. A lépések `id`-ja a `build_card.py` idővonalára hivatkozik.
3. Az `<id>` kerüljön be a `products/catalog.json` listájába. A galaxisban a következő „Hamarosan” helyet foglalja el.

A repó és az oldal nyilvános: ide csak kitalált vagy közzétehető adat kerülhet. Belső anyaghoz külön, repón kívüli
mappa és egyfájlos kimenet való: `node build.mjs --products <mappa> --models --inline <fájl.html>`.
