# Assets

Every picture in `game/harbours/` was rendered for STORMCHART by the scripts in `art/`, in Blender 5.3
(Cycles, run headless). The harbours, houses, boats, buoys, people and props are built from code
(`art/kit3d.py`, `art/props.py`, `art/harbour.py`); the stone, roof tiles, planks, water, rock, snow and
foliage are procedural shader textures; the sky is Blender's physical sky. No third-party model,
texture, HDRI, font or sound is used. The sounds are synthesised at run time with Web Audio
(`game/src/feel/harbourSounds.js`).

Rebuild the art:

```
sh art/bake_all.sh <path to blender>
node art/pack_views.mjs
```
