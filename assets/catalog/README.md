# Cosmetic PNG folders

These directories are reserved for future catalog PNGs. The project currently has no PNG items for these categories, so the corresponding creator and catalog panels show an empty state.

| Folder | Manifest category |
| --- | --- |
| `face/` | `face` |
| `skin-tone/` | `skinTone` |
| `shirt/` | `shirt` |
| `pants/` | `pants` |
| `shoes/` | `shoes` |
| `hat/` | `hat` |
| `glasses/` | `glasses` |
| `accessory/` | `accessory` |

To add an item, put its PNG in the matching folder and add an entry under that category in `src/data/character-assets.json`. Each entry records an ID, label, asset path, preview anchor, and the directions supported by that PNG. A PNG is treated as a single image unless its own manifest entry explicitly defines a body layout; there is no automatic four-direction assumption.

The character bodies are in `assets/characters/body-sheets/`. The game uses the two `-v2` sheets. The first pair is kept but switched off: set `bodySet` in `src/data/character-assets.json` to `old` to bring it back, or to `new` for the `-v2` pair.

Draw clothes on top of the `-v2` sheets, where two sheet pixels are one preview pixel. Shirts, pants, shoes, and accessories stretch with the body when the height changes. The head and everything worn on it keep their size.

The current shared hair, eye, and mouth PNGs stay in `assets/characters/shared/`. The man has his own eyes there, the `male-` files. They are listed under `male` in each eye's manifest entry, and `node scripts/generate-male-eyes.mjs` redraws them.
