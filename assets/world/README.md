# The village

Everything in this folder is drawn by the scripts in `scripts/world/`, in the style of the reference pictures. Do not edit the PNG or JSON files by hand: change a script and run it again from the project folder.

| Script | Draws |
| --- | --- |
| `trees.mjs` | trees |
| `plants.mjs` | bushes, flowers, grass, mushrooms, stones, and wood |
| `cabin.mjs` | the log cabin, smoke, firewood, crates, and sacks |
| `cottage.mjs` | the cottage, the well, lamps, signs, benches, barrels, and flower pots |
| `farm.mjs` | the barn, the silo, the windmill, hay, and farm tools |
| `garden.mjs` | crops, fences, scarecrows, market stalls, and baskets |
| `river.mjs` | the bridge, sparkles and ripples on the water, and butterflies |
| `animals.mjs` | the animals |
| `map.mjs` | the ground (`ground-0` to `ground-8`) and `map.json`, which lists what stands where |

- **To move, add, or remove something:** edit `scripts/world/village.mjs`, then run `node scripts/world/map.mjs`. Positions are in cells of 48 pixels, from the top left.
- **To change a picture:** edit its script, run it, for example `node scripts/world/trees.mjs`, and then run `map.mjs`, because the map holds the shadows and the parts of the ground that are blocked.

Sizes follow the character, who is 116 pixels tall in the village at medium height: a third of the size in the creator. Doors are a little higher than that.

Every sprite in a JSON file has a `foot`, the spot in the picture that stands on the map, and `solid`, the parts of the ground that nobody can walk through, measured from that foot.

The walking pictures of the character are not stored here. `src/game/walkFrames.ts` bends the standing pictures from the creator into steps when the player enters the village, so new hair and clothes can walk right away.
