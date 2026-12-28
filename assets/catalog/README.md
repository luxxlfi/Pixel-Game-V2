# Cosmetic PNG folders

Each folder holds the PNGs of one manifest category. The player finds them at the wardrobe in the house. The character creator is only for hair, skin color, eyes, and mouth. Glasses share a page with the accessories. A category without items shows an empty state there.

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

To add an item, put its PNGs in a folder of its own inside the matching folder, and add an entry under that category in `src/data/character-assets.json`. An entry has an ID, a label, a preview `anchor`, the `directions` it can be seen from, and `asset`, the front. List the other views under `directionalAssets` (`right`, `left`, `back`) and a square picture for the button under `iconAsset`. A direction that is listed without its own picture shows the front.

With `"gender": "male"` or `"gender": "female"`, only that character is offered the item and wears it. This works for hair, clothes, hats, glasses, and accessories, not for eyes and mouths, which are always offered to both. Every hairstyle belongs to one of the two characters. The first one in the list is what that character starts with.

The two bodies differ, so clothes that both can wear are drawn twice. The entry lists the woman's pictures, and `male` inside it lists the man's: his own `asset`, `directionalAssets`, and `iconAsset`. Everything that is not repeated under `male` is the same for him. Hats need only one set, because the two heads have the same shape.

A hairstyle with `scalp` has skin between its braids. `scalp` is the color of that skin in the artwork. It takes the chosen skin color, and the hair color leaves it alone.

A hat with `"coversHair": true` is pulled over the hair: the game hides all hair above the hat's lower edge, in every hairstyle and color, and lets the rest hang out from under it. Without it, the hat lies on top of the whole hairstyle.

The character bodies are in `assets/characters/body-sheets/`. The game uses the two `-v2` sheets. The first pair is kept but switched off: set `bodySet` in `src/data/character-assets.json` to `old` to bring it back, or to `new` for the `-v2` pair. Items with `"bodySet": "new"` were drawn for the `-v2` pair and are not offered while the first pair is in use.

Draw clothes on top of the `-v2` sheets, where two sheet pixels are one preview pixel. Shirts, pants, shoes, and accessories stretch with the body when the height changes. The head and everything worn on it keep their size.

Three scripts hold the shapes and colors of most clothes and of the hats and draw their pictures:

- `node scripts/generate-male-clothes.mjs`: what the man wears.
- `node scripts/generate-female-clothes.mjs`: what the woman wears.
- `node scripts/generate-hats.mjs`: hats, for both.

The blue set, `sweater-97`, `jeans-rantai`, and `sneakers-biru`, was taken over from pictures. Its PNGs are the originals, no script redraws them. The left view of the sweater and the jeans is a picture of its own, because a mirrored 97 could not be read.

Every picture of clothes, except the square button pictures, shows the same frame, the body from the neck to the feet: anchor `x` -75.5, `y` 133, 151 x 206 preview pixels, so 302 x 412 PNG pixels. Use this frame for new clothes too, then they line up with the body and with each other at every height. Hats have a frame around the head: anchor `x` -83.5, `y` -31, 167 x 124 preview pixels, so 334 x 248 PNG pixels.

New characters wear `kaos-hitam`, `celana-hitam`, and `sandal-jepit`. `STARTER_CLOTHES` in `src/storage/characterStorage.ts` lists them. They need a cut for each character.

The current shared hair, eye, and mouth PNGs stay in `assets/characters/shared/`. The man has his own eyes there, the `male-` files. They are listed under `male` in each eye's manifest entry, and `node scripts/generate-male-eyes.mjs` redraws them.
