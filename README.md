# STORMCHART

[![best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/c/best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/caizhaoqing1028-hash/stormchart/rank.svg)](https://make.fun/c/best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/caizhaoqing1028-hash/stormchart/reward.svg)](https://make.fun/c/best-spot-the-difference-game-20261216-0400)

**The storm moved the harbour in the night. Chart every change before the ships come in.**

A spot the difference game for the make.fun bounty
[Make the best spot the difference game](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400).

- **THE CHART** (left) is the harbour as it was. **TONIGHT** (right) is the harbour after the storm.
- Ships sail in from the open sea along courses drawn on the water. Every change the storm made lies on
  some ship's course: if she sails past it before you chart it, she strikes it — the change is lost for
  good and the harbour counts a wreck. Three wrecks and the harbour master closes the port.
  So the next ship's course tells you where to look first.
- Click a change in either panel to chart it: a marker buoy drops, the bell rings, and the harbour log
  writes down what changed ("the stack of crates: 3 → 2").
- A click on nothing is a false sighting: every ship surges three seconds closer.
- **H** burns lamp oil: the lighthouse swings its beam onto the change in most danger (a pool of light,
  never the exact spot). **S** runs up the pilot's flag, once a chart: the ship closest to striking
  drops anchor for six seconds. **Z** or the right button: the twin loupe. **P** pause, **M** sound.

20 rendered 3D harbour views (three coasts — cove, lagoon, snowy fjord — by day, at dusk and by night),
528 distinct storm changes rendered and pixel-checked, dealt into 816 changes across 96 charts in eight sets — Calm Water, Fresh Breeze, Squall, Gale, Storm, Fog, Hurricane, Black Night —
from 5 to 12 changes a chart, by day, at dusk and by night, with less lamp oil and less time for each
change as the sets go on. Twelve kinds of change, shown in the Storm Almanac with real examples.

## Fair differences

Each harbour is a 3D scene built and rendered in Blender by `art/`. Every storm change is rendered on
its own and kept only where its pixels changed; TONIGHT is THE CHART with the dealt patches laid on it,
so outside them the two panels are identical pixels. Open the game with `?proof=fairness` to check every
change and every chart in the browser.

## Run

```
node serve.ts        # then open http://localhost:8080
```

Static files under `game/`, no build step and no network request.

## Hand-in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licence. Art and sound are made by this repository's own code (see `ASSETS.md`).
