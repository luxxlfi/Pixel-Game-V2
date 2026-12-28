# The world

There are two maps: `plot`, the land of the player with the house and the pond, and `village`. The road out of the gate leads to the village.

Everything in this folder is drawn by the scripts in `scripts/world/`, in the style of the reference pictures. Do not edit the PNG or JSON files by hand: change a script and run it again from the project folder.

| Script | Draws |
| --- | --- |
| `trees.mjs` | trees |
| `plants.mjs` | bushes, flowers, grass, mushrooms, stones, and wood |
| `cabin.mjs` | the log cabin, the parts of the player's cabin that opens up, smoke, firewood, crates, and sacks |
| `house.mjs` | the furniture inside the house |
| `fishing.mjs` | the rods in the player's hand, floats, the wolf's crate of coins and its sign, and the pictures of rods and fish in `assets/items/` |
| `cottage.mjs` | the well, lamps, signs, benches, barrels, and flower pots |
| `smithy.mjs` | the smith's house, on the left in the village |
| `shop.mjs` | the shop "Toko Sanverse", on the right in the village, and its wagon |
| `farm.mjs` | the barn, the silo, the windmill, hay, and farm tools |
| `garden.mjs` | crops, fences, scarecrows, market stalls, and baskets |
| `river.mjs` | the bridge, sparkles and ripples on the water, and fish, splashes and butterflies |
| `animals.mjs` | the animals |
| `room.mjs` | the floor and the walls inside the house (`home.png`) |
| `wood.mjs` | nothing by itself: logs, boards and stone walls for the buildings |
| `map.mjs` | for each map the ground (`plot-ground-0` to `plot-ground-8`) and a list of what stands where (`plot.json`), and with `waves.mjs` the moving water of the pond (`plot-water`) |

`wolf.png` is the exception: the wolf was cut out of a picture and its poses were made from that, so no script here draws it.

- **To move, add, or remove something:** edit `scripts/world/plot.mjs` or `scripts/world/village.mjs`, then run `node scripts/world/map.mjs`. Positions are in cells of 48 pixels, from the top left.
- **To change a picture:** edit its script, run it, for example `node scripts/world/trees.mjs`, and then run `map.mjs`, because the map holds the shadows and the parts of the ground that are blocked.

## Levels of the plot

`areas` in `plot.mjs` are the parts of the land that open with a level. Until then they are covered with bushes and nobody can walk there. The current level is `START_LEVEL` in `src/App.tsx`: every player is at level 1 until upgrades are built.

## The house, fishing, and the wolf

The inside of the house lies on the plot, below the roof. `src/game/House.ts` lets the roof and the front fade away while the player is inside. `scripts/world/home.mjs` says where the furniture stands, in pixels of the picture of the cabin. After a change there, run `cabin.mjs`, `room.mjs`, and `map.mjs`.

`actions` in `home.mjs` and `village.mjs` are the places where the player can do something: open the door, use the wardrobe, the rack, or the chest, or feed the wolf. The button only shows while the player stands in the box.

Prices, chances, and how hard each fish is to land are in `src/data/items.ts`. How the line is thrown and pulled in is in `src/game/Fishing.ts`, and the game with the bar in `src/components/FishingGame.tsx`.

The wolf gives coins for fish and sells rods: `src/game/Wolf.ts` moves it on the map, `src/components/WolfPanel.tsx` is what opens.

The bag has 12 slots, the bar at the bottom of the screen 5, the chest 20, and the rack 3, only for rods (`SLOT_COUNT` in `src/data/inventory.ts`). Ten fish of a kind fit into one slot (`stackLimit` in `src/data/items.ts`). Only what lies in the bar can be held. Coins and things are only saved in the browser, by `src/storage/progressStorage.ts`, which also reads the saves from before there were slots.

The small round map in the corner is drawn once for each map from everything that stands on it (`src/game/miniature.ts`). `src/components/MiniMap.tsx` moves it so that the player stays in the middle.

The frames, ribbons, and buttons of the panels in `assets/ui/panels/` are drawn by `node scripts/generate-ui.mjs`.

The start menu has three pictures in `assets/ui/title/`: `scene.png` (the valley), `front.png` (the same without sky and far mountains, so that birds pass behind the trees) and `logo.png`. Leaves and birds are drawn in `src/game/scenery.ts`. Music and effects are made in `src/audio/`, without sound files.

## Sizes and sprites

Sizes follow the character, who is 116 pixels tall in the world at medium height: a third of the size in the creator. Doors are a little higher than that.

Every sprite in a JSON file has a `foot`, the spot in the picture that stands on the map, and `solid`, the parts of the ground that nobody can walk through, measured from that foot.

The walking pictures of the character are not stored here. `src/game/walkFrames.ts` bends the standing pictures from the creator into steps when the player enters the world, so new hair and clothes can walk right away.
