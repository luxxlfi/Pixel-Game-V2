# Pixel World V2 Migration Audit

## Repository state

- The V2 folder contained one standalone `index.html` and an `assets/` tree.
- No `package.json`, Vite config, TypeScript config, React source, Phaser integration, test setup, or Git repository was present.
- The existing UI and behavior were implemented in inline CSS and plain JavaScript in `index.html`.
- `node` v24.10.0, `npm` 11.6.1, and Git 2.56.1 are available in the workspace.

## Existing UI and behavior

- Two screens: character creator and a catalog placeholder.
- Body choice: female or male.
- Direction buttons: front, right profile, back, left profile.
- Height buttons: short, medium, tall; the preview scales vertically.
- Hair, eyes, and mouth each have four PNG-backed choices. Nose is absent.
- Save/load uses three local browser slots.
- Catalog categories shown: hat, shirt, pants, shoes, accessory. No item PNGs are present for those categories.
- Styling is a responsive dark fantasy/pixel studio layout with custom colors, typography, spacing, and CSS-only stage decorations.

## LocalStorage format

The existing keys are `pixel-world:character-slot:1`, `pixel-world:character-slot:2`, and `pixel-world:character-slot:3`. Each key stores JSON with `gender`, `height`, `selections` (`hair`, `eyes`, `mouth`), and `equipped`. Direction is not currently persisted. Migration must continue to read these keys and preserve fields when adding a schema version.

## PNG inventory

All 17 files are PNGs with RGBA transparency (PNG color type 6; top-left pixel alpha is 0). Their dimensions and current roles:

| File | Dimensions | Role |
| --- | ---: | --- |
| `assets/characters/body-sheets/female-body-sheet.png` | 1246 × 1263 | Female body; visibly arranged as front, profile, back, profile in a 2×2 sheet |
| `assets/characters/body-sheets/male-body-sheet.png` | 1239 × 1269 | Male body; visibly arranged as front, profile, back, profile in a 2×2 sheet |
| `assets/characters/shared/hair/hair-options-sheet.png` | 1262 × 1246 | Hair option source sheet, 2×2 |
| `assets/characters/shared/hair/{short,bob,long,ponytail}.png` | 631 × 623 each | Individual hair option cells from the source sheet |
| `assets/characters/shared/eyes/eyes-options-sheet.png` | 1536 × 1024 | Eye option source sheet, 2×2 |
| `assets/characters/shared/eyes/{calm,bright,sparkle,sleepy}.png` | 768 × 512 each | Individual eye option cells from the source sheet |
| `assets/characters/shared/mouth/mouth-options-sheet.png` | 1261 × 1247 | Mouth option source sheet, 2×2 |
| `assets/characters/shared/mouth/{smile,neutral,open,frown}.png` | 630 × 623 each | Individual mouth option cells from the source sheet |

The body PNGs are the only files that visibly contain four character views. They are not animation sheets. Their dimensions differ, so the renderer must derive each cell's source rectangle from that asset's width and height. The hair, eye, and mouth option files are transparent single-option cells; they do not provide alternate directions or animation frames. No files were found for skin tones, face presets, shirts, pants, shoes, hats, glasses, or accessories.

## Migration constraints

- Keep the current `index.html` implementation and original asset files intact in a pre-migration backup.
- Preserve existing keys and legacy JSON readability.
- Keep the existing UI styles and responsive layout; Tailwind must not inject a reset that changes them.
- Phaser will own preview rendering; React will own controls and appearance state.
- Catalog registration will use a JSON manifest and only list assets that exist.
