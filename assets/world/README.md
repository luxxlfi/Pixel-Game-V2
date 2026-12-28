# The world

There are three maps: `plot`, the land of the player with the house and the pond, `home`, the inside of that house, and `village`. The road out of the gate leads to the village.

Everything in this folder is drawn by the scripts in `scripts/world/`, in the style of the reference pictures. Do not edit the PNG or JSON files by hand: change a script and run it again from the project folder.

| Script | Draws |
| --- | --- |
| `trees.mjs` | trees |
| `plants.mjs` | bushes, flowers, grass, mushrooms, stones, and wood |
| `cabin.mjs` | the log cabin and its door that opens, smoke, firewood, crates, and sacks |
| `house.mjs` | the furniture inside the house |
| `fishing.mjs` | the rods in the player's hand, floats, the stand of the fish buyer, and the pictures of rods and fish in `assets/items/` |
| `cottage.mjs` | the cottage, the well, lamps, signs, benches, barrels, and flower pots |
| `farm.mjs` | the barn, the silo, the windmill, hay, and farm tools |
| `garden.mjs` | crops, fences, scarecrows, market stalls, and baskets |
| `river.mjs` | the bridge, sparkles and ripples on the water, and fish, splashes and butterflies |
| `animals.mjs` | the animals |
| `wood.mjs`, `room.mjs` | nothing by themselves: logs, boards and stone walls for the buildings, and the floor and walls of the house for `map.mjs` |
| `map.mjs` | for each map the ground (`plot-ground-0` to `plot-ground-8`) and a list of what stands where (`plot.json`), and with `waves.mjs` the moving water of the pond (`plot-water`) |

- **To move, add, or remove something:** edit `scripts/world/plot.mjs`, `scripts/world/home.mjs` or `scripts/world/village.mjs`, then run `node scripts/world/map.mjs`. Positions are in cells of 48 pixels, from the top left.
- **To change a picture:** edit its script, run it, for example `node scripts/world/trees.mjs`, and then run `map.mjs`, because the map holds the shadows and the parts of the ground that are blocked.

## Levels of the plot

`areas` in `plot.mjs` are the parts of the land that open with a level. Until then they are covered with bushes and nobody can walk there. The current level is `START_LEVEL` in `src/App.tsx`: every player is at level 1 until upgrades are built.

## The house, fishing, and selling

`actions` in the map scripts are the places where the player can do something: open the door, take the rod, or talk to Pak Jala. The button only shows while the player stands in the box.

Prices, chances, and how hard each fish is to land are in `src/data/items.ts`. How the line is thrown and pulled in is in `src/game/Fishing.ts`, and the game with the bar in `src/components/FishingGame.tsx`. Coins, fish, and rods are only saved in the browser, by `src/storage/progressStorage.ts`.

## Sizes and sprites

Sizes follow the character, who is 116 pixels tall in the world at medium height: a third of the size in the creator. Doors are a little higher than that.

Every sprite in a JSON file has a `foot`, the spot in the picture that stands on the map, and `solid`, the parts of the ground that nobody can walk through, measured from that foot.

The walking pictures of the character are not stored here. `src/game/walkFrames.ts` bends the standing pictures from the creator into steps when the player enters the world, so new hair and clothes can walk right away.
