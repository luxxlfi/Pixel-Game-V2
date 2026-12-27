# Pixel World V2 Migration Report

## 1. Original project audit

Before migration, `V2` consisted of one standalone `index.html` with inline CSS and JavaScript, plus 17 PNG files under `assets/`. It had no `package.json`, framework configuration, test setup, or Git repository. The detailed pre-migration inventory is in [MIGRATION-AUDIT.md](./MIGRATION-AUDIT.md).

The original HTML was preserved at `migration-backup/index.html`. Original PNG files remain at their original paths. Git was initialized locally before the migration.

## 2. New folder architecture

```text
src/
  App.tsx
  main.tsx
  components/
    CatalogScreen.tsx
    CharacterCreator.tsx
    PhaserPreview.tsx
    StudioHeader.tsx
  data/
    assetCatalog.ts
    character-assets.json
  game/
    CharacterPreviewScene.ts
  hooks/
    useCharacterCreator.ts
  storage/
    characterStorage.ts
  types/
    character.ts
  styles.css
assets/
  characters/body-sheets/
  characters/shared/
  catalog/ (reserved category directories)
docs/
  MIGRATION-AUDIT.md
  MIGRATION-REPORT.md
migration-backup/
  index.html
tests/e2e/
  character-creator.spec.ts
```

## 3. Dependencies added

- Runtime: React, React DOM, Phaser 3.
- Development/build: Vite, TypeScript, React Vite plugin, Tailwind CSS 3, PostCSS, Autoprefixer.
- Browser checks: Playwright.

Tailwind is configured without its preflight reset. The existing CSS remains the styling source, with a small utility used where it matches the existing style.

## 4. Existing assets and compatibility

- Both original body sheets remain unchanged and are loaded by Phaser.
- Their actual dimensions differ: female 1246 × 1263, male 1239 × 1269. The visible art has a 2×2 arrangement of front, profile, back, profile. The scene derives cell bounds from each image and accounts for odd dimensions.
- Hair, eyes, and mouth PNGs remain unchanged and are registered through the JSON manifest. Each current option is explicitly marked as front-facing only, so the preview hides those layers on other body views.
- The manifest and Vite PNG glob make new PNGs discoverable after adding an entry to `src/data/character-assets.json`.
- Face presets, skin tones, shirts, pants, shoes, hats, glasses, and accessories have no item PNGs yet. Their creator/catalog panels show empty states; no replacement artwork was added.

## 5. UI migration and features preserved

The prior responsive visual design was carried into `src/styles.css`: colors, typography, panels, spacing, preview stage, and breakpoints are retained. React components now own the header, creator screen, catalog screen, and controls.

The creator retains female/male selection, four body views, height choices, four hair/eye/mouth options, and three save slots. Randomize, reset, confirm-to-catalog, and empty catalog categories are also available. Nose remains removed.

## 6. Phaser integration

React owns appearance state and UI. `CharacterPreviewScene` loads PNGs, derives body-view frames, composes the selected available layers, and applies direction and height. The `PhaserPreview` component creates one game instance for the active screen and destroys it on unmount; state changes call the existing scene instead of creating another game.

## 7. LocalStorage migration

The original slot keys remain unchanged: `pixel-world:character-slot:1`, `:2`, and `:3`. The reader supports the previous JSON shape (`gender`, `height`, `selections`, `equipped`) and resolves saved display labels such as `Bob` and `Berkilau` to manifest IDs. Missing direction defaults to `front`. New saves add schema version 2 and direction/cosmetic fields while retaining the `equipped` object, including unknown keys. Invalid data is not deleted automatically.

Browser storage is origin-scoped. If an old save was created while opening the former page as `file://`, a Vite page at `http://localhost:5173` cannot read that separate origin's storage. Same-origin legacy slots are supported and tested.

## 8. Build and test results

- `npm run dev`: starts the Vite development server at `http://127.0.0.1:5173/`.
- `npm run typecheck`: passed.
- `npm run build`: passed; Vite emitted the production bundle and copied all manifest-discovered PNGs.
- `npm run test:e2e`: 11 tests passed before the latest preview fix. The hair preview check covers all available styles across all four directions.
- Eleven hair entries are registered, including the four new styles, with front/left/back/right PNGs, catalog icons, and behind-head layers where needed.

Vite reports that the generated JavaScript chunk is about 1.52 MB minified (about 443 kB gzip), primarily due to Phaser. This is a bundle-size warning, not a build failure.

## 9. Remaining technical work

- Add real PNGs for the empty cosmetic categories and register their anchors/directions in the manifest.
- Hair supports the registered styles with left, right, and back PNG variants; the manifest and Phaser preview select the matching variant when the character turns.
- Eye and mouth PNGs remain front-view only, so those layers are hidden while facing left, right, or back.
- Height currently scales the preview; no separate height-specific body art exists.
- No map, world, NPCs, backend, or payment features were added.
