# The world

There are two maps: `plot`, the land of the player with the house and the pond, and `village`. The road out of the gate leads to the village. The plot has a second version, `plot-2`, which is wider: it takes the place of the first one when the player buys the stone house.

Everything in this folder is made by the scripts in `scripts/world/`. Most of it is drawn there, in the style of the reference pictures. The trees, bushes, rocks and dead wood, the ground, the plants of the garden, the harvest, the people of the village, the stone house, and the shed for the farm are cut out of the owner's asset pictures: the clean pieces are in `scripts/world/art/`, and `art.mjs` hands them out. Do not edit the PNG or JSON files by hand: change a script and run it again from the project folder.

| Script | Draws |
| --- | --- |
| `trees.mjs` | trees, from the owner's picture |
| `plants.mjs` | bushes, ferns, grass, mushrooms, rocks, and dead wood from the owner's picture. The flower beds, reeds, and water lilies are not in it and are drawn |
| `cabin.mjs` | the log cabin, the parts of the player's cabin that opens up, smoke, firewood, crates, and sacks |
| `house.mjs` | the furniture inside the house |
| `fishing.mjs` | the rods in the player's hand and at work, floats, the wolf's crate of coins and its sign, and the pictures of rods and fish in `assets/items/` |
| `chopping.mjs` | the axes in the player's hand and at work, the smith's rack, the wood that jumps out of a felled tree, and the pictures of axes and wood in `assets/items/` |
| `people.mjs` | the woman of the shop, the smith, and Blue: how they breathe and close their eyes, Blue's walk, the light on his glasses, and his face for the dialogue |
| `guide.mjs` | the cloud in which Blue turns up in front of a new player, and the arrow above the next goal |
| `cottage.mjs` | the well, lamps, signs, benches, barrels, and flower pots |
| `smithy.mjs` | the smith's house, on the left in the village |
| `shop.mjs` | the shop "Toko Sanverse", on the right in the village, and its wagon |
| `farm.mjs` | the barn, the silo, the windmill, hay, and farm tools |
| `crops.mjs` | the plants of the garden in every step, tilled earth, crates of vegetables, the signs at the closed lands and in front of the house, the hoe, the watering can, and the pictures of seeds, harvest and farm tools in `assets/items/` |
| `garden.mjs` | fences, scarecrows, market stalls, and baskets |
| `river.mjs` | the bridge, sparkles and ripples on the water, and fish, splashes and butterflies |
| `animals.mjs` | the animals |
| `room.mjs` | the floor and the walls inside the cabin (`home.png`) |
| `stone.mjs` | the stone house, taken apart into the outside, the rooms, the door, and its shed (`stone.png`), and its small picture for the panel |
| `shed.mjs` | the shed for the farm above the first garden: outside, room and door (`shed.png`) |
| `doors.mjs` | nothing by itself: takes the door out of the picture of a house |
| `swings.mjs` | nothing by itself: how the tools are held at work, and the trails that they leave in the air |
| `wood.mjs` | nothing by itself: logs, boards and stone walls for the buildings |
| `ground.mjs`, `tiles.mjs` | nothing by itself: grass, earth, and paving for the maps |
| `map.mjs` | for each map the ground (`plot-ground-0` to `plot-ground-8`) and a list of what stands where (`plot.json`), and with `waves.mjs` the moving water of the pond (`plot-water`). The same for `plot-2` |

`wolf.png` is the exception: the wolf was cut out of a picture and its poses were made from that, so no script here draws it.

- **To move, add, or remove something:** edit `scripts/world/plot.mjs` or `scripts/world/village.mjs`, then run `node scripts/world/map.mjs`. Positions are in cells of 48 pixels, from the top left.
- **To change a picture:** edit its script, run it, for example `node scripts/world/trees.mjs`, and then run `map.mjs`, because the map holds the shadows and the parts of the ground that are blocked.

## Level of the player

Blue shows new players around. `src/data/tutorial.ts` has his lessons: what he says, what the note on the screen says, what the player has to do, how the game sees that it is done, and where Blue and the arrow stand on each map (`goalOn`). `tutorial` in the saved progress is the lesson that comes next. Players who had already done something before there was a tutorial have finished it. `src/game/Guide.ts` moves Blue: only the first time he turns up in a cloud. After that he walks. He leads the player to the next goal, waits for whoever falls behind, comes back for whoever goes somewhere else, and walks up to the player when the next lesson begins. In front of a closed house he waits until the player opens the door. `src/game/path.ts` finds his way around everything that stands on the map. `src/components/TalkBox.tsx` is the dialogue and `GoalNote.tsx` the note with the next goal. After the tutorial he stands in the village and gives tips. Blue talks like somebody who lives there and never mentions levels or what to press: that is in the note.

`src/data/greetings.ts` has the names of everybody in the village and what they say above their heads when the player comes close, one line per visit. `listen` in `WorldScene.ts` finds out who is close, and `src/components/SpeechBubble.tsx` is the bubble.

Fishing, work in the gardens, harvests, and felling trees give experience (`xp`). `src/data/level.ts` says how much every level needs and how many coins it brings: 1000 for level 2, as many as the first garden costs, then 2000, 5000, and 10,000 for level 5. `src/data/coins.ts` writes coins short from a thousand on (1k, 1,5k). What a fish or a harvest gives is in `items.ts` and `farm.ts`. `needs` in `farm.ts`, `house.ts`, and `items.ts` is the level that the player needs for buying a land, the stone house, a rod, or an axe, and `src/data/unlocks.ts` lists all of them for the panel and for the news of a new level. A save from before there were levels starts at the level that the player's things need. The levels of the plot and of the house are something else: they are bought.

## Levels of the plot

`areas` in `plot.mjs` are the parts of the land that open with a level. Until then they are covered with bushes and nobody can walk there. A new player is at level 1. A sign stands at each land that is for sale: levels 2, 3 and 4 are the gardens for the plants of tier 1, 2 and 3, and they open in this order. The land to the right of the house is kept for animals.

## Levels of the house

The sign in front of the cabin sells the stone house for the price in `src/data/house.ts`; `src/components/HousePanel.tsx` is what opens. The stone house needs more room, so `plot-2.mjs` takes the layout of `plot.mjs` and moves it apart: 3 cells wider to the left of the house, 5 to the right of the road, and 5 higher. The gardens, the pond, and the forest stay as they are. After a change in `plot.mjs`, run `map.mjs` for both. The player also gets a second chest (`chest2`).

## The gardens

`src/data/farm.ts` holds the rules: the price of the land, how long every plant takes, what its seeds cost, and what the harvest gives. A plant needs water for every step, and goes on growing while the game is closed. `LANDS` says how many beds each garden has and how far apart they are, and `gardens` in `plot.mjs` where their upper left corners lie.

| Garden | Level | Beds | Plants |
| --- | --- | --- | --- |
| Tier 1 | 2 | 80 cells, which the player tills | one harvest of one piece |
| Tier 2 | 3 | 16 cells with two free ones between them | stay, 3 pieces per harvest |
| Tier 3 | 4 | 12 places of 2 by 2 cells | trees, stay, 5 pieces per harvest |

A bed only takes the plants of its own tier. Plants that stay can be pulled out. A young tree too, but a grown one has to be felled with an axe: `wood` in `farm.ts` says how much wood each step gives, and `hits` in `src/data/items.ts` how often an axe has to hit. After that the bed is free for another tree. `FarmField.ts` lets the tree fall. The first axe is stuck in the block in front of the player's house (`axe` in `plot.mjs`). The smith in front of the forge in the village buys the wood and sells better axes, which need fewer blows and give extra wood: see `src/components/SmithPanel.tsx`. The trees of the forest cannot be felled.

Tilling needs the hoe in the hand, and watering the watering can. One filling is enough for 10 beds (`CAN_SIZE` in `items.ts`): then the player taps the water of the pond with the can in the hand, or presses E beside it. Both tools are kept in the shed above the first garden, which has 20 slots and only takes tools, seeds, and harvest. `scripts/world/shed-home.mjs` says what is where in it, as `home.mjs` does for the cabin.

`src/game/FarmField.ts` shows one garden, `src/components/LandPanel.tsx` is the sign, and `src/components/ShopPanel.tsx` the shop in the village, where `src/game/Villager.ts` moves the woman. She buys only the harvest, the wolf takes only fish, and the smith only wood.

A plant starts as `<name>-0` in `crops.mjs`. `steps` in `farm.ts` says which picture belongs to which step, and `back` to which step it returns after a harvest.

## The player at work

`src/data/swings.json` holds every kind of work, moment by moment: `chop`, `till`, `pour`, `fill`, and for the rod `cast`, `wait`, `pull` and `land`. `until` says when each moment ends, in seconds. A moment says where the hand is, where the tool points, how far the second hand is along the tool, and how the body leans, sinks, and stands. The left side is the right one turned around.

- `src/game/arms.ts` takes the arms off the dressed character and draws them again so that the hands reach the tool. It works with all clothes.
- `src/game/PoseBook.ts` keeps these pictures. `poseWorker.ts` draws them in a thread of its own as soon as the player holds a tool.
- `src/game/AtWork.ts` shows them with the tool and its trail. The tree or the bed only changes in the moment of the hit (`HIT` in `src/data/swings.ts`).

After a change in `swings.json`, run `chopping.mjs`, `crops.mjs`, and `fishing.mjs`, which draw the tools and the trails for it.

## The house, fishing, and the wolf

The inside of the house lies on the plot, below the roof. `src/game/House.ts` lets the roof and the front fade away while the player is inside. `scripts/world/home.mjs` says where the furniture stands, in pixels of the picture of the cabin. After a change there, run `cabin.mjs`, `room.mjs`, and `map.mjs`. `stone-home.mjs` does the same for the stone house, whose furniture is part of the picture of its rooms: run `stone.mjs` and `map.mjs`.

`actions` in `home.mjs`, `stone-home.mjs`, `shed-home.mjs`, `plot.mjs`, and `village.mjs` are the places where the player can do something: open the door, use the wardrobe, the rack, or the chest, take the axe, read the sign, go shopping, talk to the smith, or feed the wolf. With `until`, a place is only there below that level. The button only shows while the player stands in the box.

Prices, chances, and how hard each fish is to land are in `src/data/items.ts`. How the line is thrown and pulled in is in `src/game/Fishing.ts`, and the game with the bar in `src/components/FishingGame.tsx`.

The wolf gives coins for fish and sells rods: `src/game/Wolf.ts` moves it on the map, `src/components/WolfPanel.tsx` is what opens.

The bag has 12 slots, the bar at the bottom of the screen 5, each chest 20, the shed 20, and the rack 3, only for rods (`SLOT_COUNT` in `src/data/inventory.ts`). Ten fish of a kind fit into one slot, and twenty seeds or pieces of the harvest (`stackLimit` in `src/data/items.ts`). Only what lies in the bar can be held. Coins and things are only saved in the browser, by `src/storage/progressStorage.ts`, which also reads the saves from before there were slots.

The small round map in the corner is drawn once for each map from everything that stands on it (`src/game/miniature.ts`). `src/components/MiniMap.tsx` moves it so that the player stays in the middle.

The frames, ribbons, and buttons of the panels in `assets/ui/panels/` are drawn by `node scripts/generate-ui.mjs`.

The start menu has three pictures in `assets/ui/title/`: `scene.png` (the valley), `front.png` (the same without sky and far mountains, so that birds pass behind the trees) and `logo.png`. Leaves and birds are drawn in `src/game/scenery.ts`. Music and effects are made in `src/audio/`, without sound files.

## Sizes and sprites

Sizes follow the character, who is 116 pixels tall in the world at medium height: a third of the size in the creator. Doors are a little higher than that.

Every sprite in a JSON file has a `foot`, the spot in the picture that stands on the map, and `solid`, the parts of the ground that nobody can walk through, measured from that foot.

The walking pictures of the character are not stored here. `src/game/walkFrames.ts` bends the standing pictures from the creator into steps when the player enters the world, so new hair and clothes can walk right away.
