import Phaser from 'phaser';
import { bedOf, cropOfSeed, getCrop, isSeed, LANDS, type CropId, type Farm, type Work } from '../data/farm';
import { CAN_SIZE, FISH, getAxe, isAxe, isRod, itemPictureUrl, type AxeId, type FarmToolId, type FishId, type ItemId, type RodId } from '../data/items';
import type { Speaker } from '../data/greetings';
import type { SwingKind } from '../data/swings';
import { FINISHED, goalOn } from '../data/tutorial';
import { mapOf, ONLY_ON, spriteGroups, worldPictureUrl, type LandArea, type MapName, type WorldAction, type WorldMap, type WorldSprite } from '../data/world';
import type { CharacterAppearance, Direction } from '../types/character';
import type { Step } from '../../server/src/protocol';
import { CharacterPreviewScene } from './CharacterPreviewScene';
import { drawColumn, handAt, topOf, WALK_COLUMNS, WALK_FRAMES, type CharacterLayers } from './walkFrames';
import { Animal, type Surroundings } from './Animal';
import { AtWork } from './AtWork';
import { Crowd } from './Crowd';
import { FarmField, type FieldDeed } from './FarmField';
import { Fishing, type FishingStage } from './Fishing';
import { Guide } from './Guide';
import { House } from './House';
import { drawMiniature } from './miniature';
import { Outfits } from './Outfits';
import { Paths, type Spot } from './path';
import { PoseBook } from './PoseBook';
import { Villager } from './Villager';
import { Wolf } from './Wolf';
import { closedAreas, isInside, isSolid, isWater, PLAYER_FOOT } from './ground';

/** Where the player stands, so that coming back to the world continues there. */
export interface WorldSpot {
  map: MapName;
  x: number;
  y: number;
  facing: Direction;
}

/** Work on a bed of a garden. */
export interface FarmAction extends FieldDeed {
  kind: 'farm';
  /** null while there is nothing to do but wait. */
  label: string | null;
  /** How the plant can be taken away. */
  removal: 'pull' | 'chop' | null;
}

interface WorldSceneOptions {
  appearance: CharacterAppearance;
  spot: WorldSpot | null;
  /** The level of the player's plot, which decides how much of its land is open. */
  plotLevel: number;
  /** The level of the player's house, which decides how wide the plot is. */
  houseLevel: number;
  /** The lesson of the tutorial that comes next. */
  lesson: number;
  /** The player does not know Blue yet: he only comes with callBlue. */
  meetsBlue: boolean;
  onReady: () => void;
  /** Called with the zoom at which the map fills the screen: a smaller one changes nothing. */
  onFit: (leastZoom: number) => void;
  /** Called with a small picture of every map that the player comes to. */
  onMap: (name: MapName, map: WorldMap, picture: string) => void;
  /** Called while the player walks, and once when it stops. */
  onMove: (spot: WorldSpot, walking: boolean) => void;
  /** Called with what there is to say about the place where the player is, or null. */
  onNotice: (text: string | null) => void;
  /** Called with what the player can do here, or null. */
  onAction: (action: WorldAction | FarmAction | null) => void;
  /** Called when the player taps a cell of the garden. */
  onField: (cell: string) => void;
  /** Called when a tool swings through the air. */
  onSwing: () => void;
  /** Called when the axe hits a tree of the garden, and when that tree lies on the ground. */
  onChop: () => void;
  onFelled: (cell: string, axe: AxeId) => void;
  /** fish: what hangs on the line, once the player has to land it. */
  onFishing: (stage: FishingStage, fish: FishId | null) => void;
  /** Called when a tap on the water does nothing, with the reason. */
  onNoCast: (reason: 'no-rod' | 'far' | 'full' | 'far-cell') => void;
  /** Called when the player taps the water with the watering can in the hand. */
  onFill: () => void;
  /** Called when Blue has come to the player and can start to talk. */
  onBlue: () => void;
  /** Called with who is close enough to say something to the player, or null. leads: it is Blue, who wants the player to follow him. */
  onSpeaker: (speaker: Speaker | null, leads: boolean) => void;
  /** Called all the time while somebody is close, with where their head is on the screen, from 0 to 1, and whether the player is above it. */
  onHead: (x: number, y: number, inTheWay: boolean) => void;
  /** Called every frame with where the player is and how fast it walks, for the other people. */
  onStep: (step: Step) => void;
  /** Called when the player touches somebody, or with null next to everybody. */
  onPerson: (id: string | null) => void;
  /** Called every frame with where the heads are that watchHeads asked for, like onHead. Without a spot, somebody is not to be seen. */
  onHeadOf: (id: string, x: number, y: number) => void;
  /** Called a few times every second with where the other people are. */
  onPlaces: (places: [id: string, x: number, y: number][]) => void;
}

/** The player, among the names of the other people. */
export const SELF = 'me';

/** The things of the player, as far as they matter in the world. */
export interface Gear {
  holding: ItemId | null;
  /** What stands in each place of the rack. */
  onRack: (RodId | null)[];
  /** The first axe is in its block in front of the house. */
  axeAtHome: boolean;
  /** The tools for the farm that are kept in the shed. */
  inShed: FarmToolId[];
  /** How many beds the water in the can is still enough for. */
  water: number;
  /** There is no room for another fish. */
  full: boolean;
  farm: Farm;
  /** Whether one more of this harvest fits. */
  hasRoom: (crop: CropId) => boolean;
}

/** The colour behind the world and between two maps, as in WorldScreen. */
const DARK = [28, 42, 34] as const;
const DIRECTIONS: Direction[] = ['front', 'right', 'back', 'left'];
const GROUND_PIECES = 9;
/** World pixels per second. */
const SPEED = 172;
const ANIMAL_FOOT = { halfWidth: 8, depth: 6 };
/** Pictures of the player per direction: standing, breathing out, and the steps of the walk. */
const HERO_FRAMES = WALK_COLUMNS;
const [HERO_WIDTH, HERO_HEIGHT, HERO_FEET] = [125, 146, 143];
/** A thing that is higher than this turns see-through while the player is behind it. */
const TALL = 130;
/** Milliseconds in which the screen gets dark on the way to another map, and light again. */
const FADE = 220;
/** How close to closed land its message shows. */
const NEAR = 34;
/** The pictures of a fish: one for every direction in which it can swim. */
const FISH_TURNS = 16;
/** The canvas gets at most about this many pixels when the picture has to be made smaller or larger. */
const MOST_PIXELS = 6.5e6;
/** How far away the water can be to fill the watering can, in world pixels. */
const FILL_REACH = 80;
const CHAT: WorldAction = { kind: 'blue', box: [0, 0, 0, 0], label: 'Ngobrol sama Blue' };
/** How close the player has to be to talk to Blue. */
const CHAT_REACH = 84;
/** From how far away somebody says something to the player, and how far it has to go until they are quiet again. */
const [HEARD, QUIET] = [150, 185];
/** World pixels above a head that a bubble takes up at most. */
const BUBBLE = 110;
/** From how far away Blue calls the player after him. */
const CALLS = 420;
/** Where Blue is to be found in the village after the tutorial. */
const HANGOUT = { x: 1690, y: 1200 };
const FILL: WorldAction = { kind: 'fill', box: [0, 0, 0, 0], label: 'Isi air' };
/** The way ahead. */
const AHEAD: Record<Direction, [number, number]> = { front: [0, 1], right: [1, 0], back: [0, -1], left: [-1, 0] };
/** Milliseconds and strength with which the picture shakes: when the axe hits, and when the tree is down. */
const [HIT_SHAKE, FALL_SHAKE] = [[90, 0.0011], [180, 0.0018]] as const;
/** Seconds between two looks at where the others are on the small map. */
const LOOKS = 0.2;
const HOUSES = ['cabin', 'smithy', 'shop', 'barn', 'silo', 'windmill', 'stall-green', 'stall-red'];

/** The pictures that the player needs to work with this. */
function kindsFor(item: ItemId | null): SwingKind[] {
  if (item === null) return [];
  if (isRod(item)) return ['cast', 'wait', 'pull', 'land'];
  if (isAxe(item)) return ['chop'];
  return item === 'hoe' ? ['till'] : item === 'watering-can' ? ['pour', 'fill'] : [];
}

export interface Thing {
  image: Phaser.GameObjects.Sprite;
  sprite: WorldSprite;
  /** Moves and fades with the thing, such as the sails of the windmill. */
  sails: Phaser.GameObjects.Sprite | null;
  hides: 'box' | 'crown' | null;
}

/** The world: draws the map the player is on, moves the player over it, and lets the animals walk around. */
export class WorldScene extends Phaser.Scene {
  private readonly sprites = new Map<string, { group: string; sprite: WorldSprite }>();
  private things: Thing[] = [];
  private animals: Animal[] = [];
  private puffs: { image: Phaser.GameObjects.Image; x: number; y: number; age: number }[] = [];
  private butterflies: { image: Phaser.GameObjects.Sprite; x: number; y: number; phase: number }[] = [];
  private fish: { image: Phaser.GameObjects.Sprite; round: [number, number, number, number]; phase: number; pace: number }[] = [];
  /** Seconds until a fish comes to the surface. */
  private untilSplash = 2;
  private hero: Phaser.GameObjects.Sprite | null = null;
  private heroShadow: Phaser.GameObjects.Image | null = null;
  private readonly spot: WorldSpot;
  private wish = { x: 0, y: 0 };
  private walking = false;
  private map: WorldMap;
  private level: number;
  private houseLevel: number;
  private closed: LandArea[] = [];
  /** What grows on the closed parts of the land. */
  private covers: { area: LandArea; things: Thing[]; shadows: Phaser.GameObjects.Image[] }[] = [];
  /** What stands on the map without moving, for the small map. */
  private still: Phaser.GameObjects.GameObject[] = [];
  private gardens: FarmField[] = [];
  private villagers: Villager[] = [];
  private travelling = false;
  private notice: string | null = null;
  private clock = 0;
  private fishing: Fishing | null = null;
  private atWork: AtWork | null = null;
  private poses: PoseBook | null = null;
  /** The other people on this map, once the player can be seen. */
  crowd: Crowd | null = null;
  private outfits: Outfits | null = null;
  private heads: string[] = [];
  private untilLook = 0;
  private axeInBlock: Phaser.GameObjects.Sprite | null = null;
  private gear: Gear = { holding: null, onRack: [], axeAtHome: false, inShed: [], water: 0, full: false, farm: {}, hasRoom: () => true };
  private houses: House[] = [];
  private wolf: Wolf | null = null;
  private guide: Guide | null = null;
  private lesson: number;
  private meetsBlue: boolean;
  /** Blue wants to tell the player something. */
  private blueCalled = false;
  private paths: Paths | null = null;
  private speaker: Speaker | null = null;
  /** The speaker is Blue, who wants the player to follow him. */
  private leads = false;
  private action: WorldAction | FarmAction | null = null;
  private stretch = 1;
  /** World pixels from the player's feet to the top of the head. */
  private tall = 118;
  /** The pixels of the screen, and how large the player wants to see the world: 1 is the usual size. */
  private view = { width: 1, height: 1, zoom: 1 };

  constructor(private readonly options: WorldSceneOptions) {
    super({ key: 'WorldScene' });
    this.level = options.plotLevel;
    this.houseLevel = options.houseLevel;
    this.lesson = options.lesson;
    this.meetsBlue = options.meetsBlue;
    const [x, y] = mapOf('plot', this.houseLevel).start;
    this.spot = { ...(options.spot ?? { map: 'plot', x, y, facing: 'front' }) };
    this.map = mapOf(this.spot.map, this.houseLevel);
    for (const [group, sprites] of Object.entries(spriteGroups)) {
      for (const [name, sprite] of Object.entries(sprites)) this.sprites.set(name, { group, sprite });
    }
  }

  preload(): void {
    // Phaser skips the pictures that it already has from an earlier map.
    const pieces = Array.from({ length: GROUND_PIECES }, (_, piece) => this.groundPiece(piece));
    const groups = Object.keys(spriteGroups).filter((group) => ONLY_ON[group]?.includes(this.map.ground) ?? true);
    for (const name of [...groups, ...pieces]) if (!this.textures.exists(name)) this.load.image(name, worldPictureUrl(name));
    for (const { id } of FISH) if (!this.textures.exists(`item-${id}`)) this.load.image(`item-${id}`, itemPictureUrl(id));
  }

  create(): void {
    const worldMap = this.map;
    this.closed = closedAreas(worldMap, this.level);
    this.paths = null;
    this.puffs = [];
    this.hero = null;
    this.fishing = null;
    this.atWork = null;
    this.crowd?.clear();
    this.crowd = null;
    this.cutFrames();
    for (let piece = 0; piece < GROUND_PIECES; piece += 1) {
      this.add.image((piece % 3) * (worldMap.width / 3), Math.floor(piece / 3) * (worldMap.height / 3), this.groundPiece(piece)).setOrigin(0).setDepth(-2);
    }
    worldMap.floating.forEach(([name, x, y], index) => {
      const image = this.addSprite(name, x, y).setDepth(-1);
      if (image.anims.exists(name)) image.play({ key: name, startFrame: index % 4 });
    });
    this.fish = worldMap.fish.map((round, index) => ({ image: this.addSprite('fish-0', round[0], round[1]).setDepth(-1.5).setAlpha(0.7), round, phase: index * 2.1, pace: (index % 2 ? -1 : 1) * (0.3 + index * 0.03) }));
    this.things = worldMap.things.map(([name, x, y]) => this.addThing(name, x, y));
    const wolf = this.things[worldMap.things.findIndex(([name]) => name === 'wolf')];
    this.wolf = wolf ? new Wolf(this, wolf.image) : null;
    this.villagers = ['seller', 'smith'].flatMap((name) => {
      const thing = this.things[worldMap.things.findIndex(([sprite]) => sprite === `${name}-front`)];
      return thing ? [new Villager(this, name, thing.image)] : [];
    });
    this.covers = this.closed.map((area) => ({
      area,
      things: area.cover.map(([name, x, y]) => this.addThing(name, x, y)),
      shadows: area.cover.flatMap(([name, x, y]) => this.spriteInfo(name).shadow.map(([left, top, radiusX, radiusY]) => this.addShadow(radiusX, radiusY).setPosition(x + left, y + top).setDepth(-0.5))),
    }));
    this.things.push(...this.covers.flatMap(({ things }) => things));
    this.gardens = [];
    this.layGardens();
    this.houses = worldMap.houses.map((site) => new House(this, site, this.addSmoke(`${site.look}-open`, site.x, site.y), this.spot));
    this.fillHouses();
    this.axeInBlock = worldMap.axe && this.addSprite('axe-in-block', ...worldMap.axe).setDepth(worldMap.axe[1] + 0.05).setVisible(this.gear.axeAtHome);
    const growing = new Set(this.gardens.flatMap(({ images }) => images));
    this.still = this.children.list.filter((object) => !growing.has(object) && !this.houses.some(({ room }) => room === object));
    this.drawMap();
    this.animals = worldMap.animals.map(([kind, ...area], index) => new Animal(this, kind, area, index));
    this.butterflies = worldMap.butterflies.map(([color, x, y], index) => ({ image: this.addSprite(`butterfly-${color}`, x, y).play({ key: `butterfly-${color}`, startFrame: index % 4 }), x, y, phase: index * 1.7 }));
    this.guide = new Guide(this, this.options.onBlue);
    if (!this.meetsBlue) this.bringBlue(this.guide);
    this.cameras.main.fadeIn(FADE, ...DARK);
    this.fitView();

    this.travelling = false;
    if (this.textures.exists('player')) {
      this.placePlayer();
      return;
    }
    // The character is dressed on the stage of the creator, which stays invisible here.
    const stage = this.scene.get('CharacterPreviewScene') as CharacterPreviewScene;
    stage.setAppearance(this.options.appearance);
    stage.events.once(Phaser.Scenes.Events.CREATE, () => {
      this.addPlayer(stage);
      // It dresses the other people, too.
      this.scene.sleep(stage);
      this.options.onReady();
    });
    this.scene.launch(stage);
    this.scene.setVisible(false, stage);
  }

  /** Sets where the player wants to go: -1, 0 or 1 to the right and down. */
  walk(x: number, y: number): void {
    this.wish = { x, y };
  }

  setView(width: number, height: number, zoom: number): void {
    this.view = { width, height, zoom };
    // Before the map is there, create does it.
    if (this.sys.isActive()) this.fitView();
  }

  setGear(gear: Gear): void {
    this.gear = gear;
    this.fishing?.setItem(gear.holding);
    this.poses?.ask(kindsFor(gear.holding));
    this.fillHouses();
    this.axeInBlock?.setVisible(gear.axeAtHome);
    for (const garden of this.gardens) garden.set(gear.farm);
  }

  /** Shows what the player keeps in the houses. */
  private fillHouses(): void {
    for (const house of this.houses) {
      house.setRods(this.gear.onRack);
      house.setTools(this.gear.inShed);
    }
  }

  /** The house whose door is the closest. */
  private get nextHouse(): House | undefined {
    return [...this.houses].sort((one, other) => one.distance(this.spot) - other.distance(this.spot))[0];
  }

  /** Opens the land that belongs to this level: what grows there fades away. */
  setLevel(level: number): void {
    if (level === this.level) return;
    this.level = level;
    // Before the map is there, create does the rest.
    if (!this.covers.length && !this.hero) return;
    this.closed = closedAreas(this.map, level);
    this.paths = null;
    const opened = this.covers.filter(({ area }) => !this.closed.includes(area));
    this.covers = this.covers.filter((cover) => !opened.includes(cover));
    const gone = new Set(opened.flatMap(({ things }) => things));
    this.things = this.things.filter((thing) => !gone.has(thing));
    this.layGardens();
    const images = opened.flatMap(({ things, shadows }) => [...things.map(({ image }) => image), ...shadows]);
    if (!images.length) return;
    this.tweens.add({ targets: images, alpha: 0, duration: 900, ease: 'Sine.easeInOut', onComplete: () => {
      for (const image of images) image.destroy();
      this.drawMap();
    } });
  }

  /** The house has this level now: update brings the player to the plot that belongs to it. */
  setHouse(level: number): void {
    this.houseLevel = level;
  }

  /**
   * The player works on a bed of a garden. crop: what is harvested.
   * onDone: called in the moment in which the work is done, right away without a tool.
   */
  work(deed: Work | 'pull', cell: string, crop: CropId | null, onDone: () => void): void {
    const garden = this.gardenOf(cell);
    if (!garden || !this.atWork || this.busy || this.travelling) return;
    const finish = () => {
      garden.show(deed, cell, this.spot, crop);
      onDone();
    };
    if (garden.aim(this.spot) !== cell) this.turnTo(garden.middle(cell));
    if (deed === 'till') this.atWork.start('till', 'hoe', finish);
    else if (deed === 'water') this.atWork.start('pour', 'watering-can', finish);
    else finish();
  }

  /** One swing of the axe at a tree of the garden. */
  chop(cell: string): void {
    const { holding } = this.gear;
    const garden = this.gardenOf(cell);
    if (!garden || !this.atWork || this.busy || this.travelling || holding === null || !isAxe(holding)) return;
    this.turnTo(garden.middle(cell));
    this.atWork.start('chop', holding, () => {
      garden.chop(cell, { ...this.spot }, getAxe(holding), () => {
        this.shake(FALL_SHAKE);
        this.options.onFelled(cell, holding);
      });
      this.shake(HIT_SHAKE);
      this.options.onChop();
    });
  }

  /** The player looks at a spot, unless it more or less does already. */
  private turnTo({ x, y }: { x: number; y: number }): void {
    const [dx, dy] = [x - this.spot.x, y - this.spot.y];
    const [aheadX, aheadY] = AHEAD[this.spot.facing];
    if (dx * aheadX + dy * aheadY > Math.hypot(dx, dy) * 0.5) return;
    this.spot.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'back' : 'front';
    this.options.onMove(this.spot, false);
  }

  private shake([duration, strength]: readonly [number, number]): void {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) this.cameras.main.shake(duration, strength);
  }

  /** The player has both hands full and cannot walk. */
  private get busy(): boolean {
    return Boolean(this.fishing?.busy || this.atWork?.busy || this.gardens.some((garden) => garden.busy));
  }

  /** Opens the door in front of the player. */
  openDoor(): void {
    this.nextHouse?.open();
  }

  /** Opens this chest, counted from 0, or closes them all. */
  setChest(open: number | null): void {
    for (const house of this.houses) house.setChest(open);
  }

  /** The lesson of the tutorial that comes next. The arrow shows where. */
  setLesson(lesson: number): void {
    const isNew = lesson !== this.lesson;
    this.lesson = lesson;
    if (!this.guide || this.meetsBlue) return;
    this.guide.goal = goalOn(this.map, lesson);
    if (isNew) this.guide.pause();
  }

  /** Blue comes to the player, and calls onBlue when he is there. He turns up at once in front of somebody who does not know him yet. false: not now. */
  callBlue(): boolean {
    if (!this.hero || !this.guide || this.travelling) return false;
    if (this.meetsBlue) this.guide.appear(this.besidePlayer());
    else this.guide.come();
    this.blueCalled = true;
    return true;
  }

  /** Blue stands still and talks. */
  holdBlue(): void {
    this.guide?.stay();
  }

  /** Blue has said everything, and goes on. */
  sendBlue(): void {
    if (!this.guide) return;
    this.blueCalled = false;
    this.meetsBlue = false;
    this.guide.goal = goalOn(this.map, this.lesson);
    this.leadOn(this.guide);
  }

  /** Blue is on this map from the start: he has come along with the player. After the tutorial he is to be found in the village. */
  private bringBlue(guide: Guide): void {
    guide.goal = goalOn(this.map, this.lesson);
    if (this.lesson < FINISHED || this.blueCalled) guide.place(this.besidePlayer());
    else if (this.spot.map === 'village') guide.place(this.freeSpot(HANGOUT.x, HANGOUT.y));
    if (this.blueCalled) guide.come();
    else if (this.lesson < FINISHED) this.leadOn(guide);
  }

  /** Blue walks ahead to where the player has to go. After the tutorial he goes to his place in the village. */
  private leadOn(guide: Guide): void {
    if (this.lesson < FINISHED) {
      if (guide.goal) guide.lead(this.spot);
      else guide.stay();
      return;
    }
    const isThere = this.spot.map === 'village';
    const [left, top, width, height] = this.map.exits[0].box;
    guide.leave(isThere ? this.freeSpot(HANGOUT.x, HANGOUT.y) : { x: left + width / 2, y: top + height / 2 }, !isThere);
  }

  private besidePlayer(): Spot {
    const { x, y, facing } = this.spot;
    return this.freeSpot(x + (facing === 'right' ? -56 : 56), y + 40, this.roomAt(x, y));
  }

  /** The way that Blue takes. A closed door does not stop him. */
  wayTo(from: Spot, to: Spot): Spot[] {
    this.paths ??= new Paths(this.map, (x, y) => !isSolid(this.map, x, y, PLAYER_FOOT) && !this.isClosed(x, y));
    return this.paths.find(from, to);
  }

  /** Blue opens the door that is in his way here. */
  openDoorAt(x: number, y: number): void {
    this.houses.find((house) => house.blocks(x, y))?.open();
  }

  /** Whether the door of this house is open. */
  isOpen(room: number): boolean {
    return this.houses[room]?.opened ?? false;
  }

  /** The house on the map that this spot is in. */
  roomAt(x: number, y: number): number {
    return this.map.houses.findIndex(({ inside }) => inside.some((box) => isInside(box, x, y)));
  }

  /** The closest spot to this one where somebody can stand, in this house or outside. */
  freeSpot(x: number, y: number, room = -1): Spot {
    const free = (atX: number, atY: number) => !isSolid(this.map, atX, atY, PLAYER_FOOT) && !this.isClosed(atX, atY) && !this.houses.some((house) => house.blocks(atX, atY)) && this.roomAt(atX, atY) === room;
    for (let away = 0; away <= 160; away += 10) {
      for (let turn = 0; turn < (away ? 16 : 1); turn += 1) {
        const spot = { x: Math.round(x + Math.cos((turn / 8) * Math.PI) * away), y: Math.round(y + Math.sin((turn / 8) * Math.PI) * away) };
        if (free(spot.x, spot.y) && Math.hypot(spot.x - this.spot.x, spot.y - this.spot.y) > 44) return spot;
      }
    }
    return { x, y };
  }

  /** Tells who is close to the player, and where their head is. */
  private listen(): void {
    const people: [Speaker, Phaser.GameObjects.Sprite][] = this.villagers.map(({ name, image }) => [name as Speaker, image]);
    if (this.wolf) people.push(['wolf', this.wolf.image]);
    if (this.guide?.isHere) people.push(['blue', this.guide.blue.image]);
    const room = this.roomAt(this.spot.x, this.spot.y);
    const heard = people
      .filter(([, { x, y }]) => this.roomAt(x, y) === room)
      .map(([name, image]) => {
        const head = image.y - image.displayOriginY - 6;
        return { name, x: image.x, head, onScreen: this.onScreen(image.x, head), leads: name === 'blue' && this.guide!.isLeading, far: Math.hypot(image.x - this.spot.x, image.y - this.spot.y) };
      })
      .filter(({ name, far, leads, onScreen: [x, y] }) => (leads ? far < CALLS && x > 0.08 && x < 0.92 && y > 0.14 && y < 0.95 : far < (name === this.speaker ? QUIET : HEARD)))
      // Whoever is speaking goes on, so that two of them do not take turns. Blue leaves the word to everybody else while he leads.
      .sort((one, other) => Number(one.leads) - Number(other.leads) || Number(other.name === this.speaker) - Number(one.name === this.speaker) || one.far - other.far)[0];
    const speaker = heard && !this.travelling ? heard.name : null;
    const leads = speaker !== null && heard.leads;
    if (speaker !== this.speaker || leads !== this.leads) this.options.onSpeaker(speaker, leads);
    this.speaker = speaker;
    this.leads = leads;
    if (speaker) this.options.onHead(...heard.onScreen, Math.abs(this.spot.x - heard.x) < 160 && this.spot.y < heard.head + 30 && this.spot.y > heard.head - BUBBLE);
  }

  /** Where a spot of the map is on the screen, from 0 to 1. */
  private onScreen(x: number, y: number): [number, number] {
    const { main } = this.cameras;
    const [wide, high] = [main.width / main.zoom, main.height / main.zoom];
    return [(x - (main.scrollX + (main.width - wide) / 2)) / wide, (y - (main.scrollY + (main.height - high) / 2)) / high];
  }

  /** Above whose heads something is shown from now on. */
  watchHeads(ids: string[]): void {
    this.heads = ids;
  }

  private moveCrowd(seconds: number): void {
    if (!this.crowd || !this.hero) return;
    this.outfits?.update();
    this.crowd.update(seconds);
    for (const id of this.heads) {
      const head = id === SELF ? { x: this.hero.x, y: this.hero.y - this.tall - 6 } : this.crowd.headOf(id);
      const [x, y] = head ? this.onScreen(head.x, head.y) : [-9, -9];
      this.options.onHeadOf(id, x, y);
    }
    this.untilLook -= seconds;
    if (this.untilLook > 0) return;
    this.untilLook = LOOKS;
    this.options.onPlaces(this.crowd.places);
  }

  /** The wolf has eaten. */
  thankPlayer(): void {
    this.wolf?.thank();
  }

  /** Tells what the player hits by touching the picture at a spot of the canvas. */
  tap(canvasX: number, canvasY: number): void {
    if (!this.hero || !this.fishing || this.travelling) return;
    const { x, y } = this.cameras.main.getWorldPoint(canvasX, canvasY);
    const person = this.crowd?.at(x, y) ?? null;
    this.options.onPerson(person);
    if (person || this.busy || this.fishing.isWaiting) return;
    const [garden, cell] = this.findBed((one) => one.bedAt(x, y));
    if (garden && cell) {
      if (garden.isNear(cell, this.spot)) this.options.onField(cell);
      else this.options.onNoCast('far-cell');
      return;
    }
    if (!isWater(this.map, x, y, 2)) return;
    if (this.gear.holding === 'watering-can') {
      if (this.waterNear()) this.options.onFill();
      else this.options.onNoCast('far');
      return;
    }
    if (!this.fishing.hasRod || this.gear.full) {
      this.options.onNoCast(this.fishing.hasRod ? 'full' : 'no-rod');
      return;
    }
    const facing = this.fishing.cast(this.spot, x, y);
    if (!facing) {
      this.options.onNoCast('far');
      return;
    }
    this.spot.facing = facing;
    this.options.onMove(this.spot, false);
  }

  /** The closest open water that the player can reach with the watering can. */
  private waterNear(): { x: number; y: number } | null {
    const { x, y } = this.spot;
    for (let away = 16; away <= FILL_REACH; away += 8) {
      for (let turn = 0; turn < 16; turn += 1) {
        const spot = { x: Math.round(x + Math.cos((turn / 8) * Math.PI) * away), y: Math.round(y + Math.sin((turn / 8) * Math.PI) * away) };
        if (isWater(this.map, spot.x, spot.y)) return spot;
      }
    }
    return null;
  }

  /** The player dips the watering can into the water. onFull: called when the can is full. */
  fill(onFull: () => void): void {
    const water = this.waterNear();
    if (!water || !this.atWork || this.busy || this.travelling) return;
    this.turnTo(water);
    this.atWork.start('fill', 'watering-can', () => {
      this.splash(water.x, water.y);
      onFull();
    });
  }

  reelIn(): void {
    if (this.fishing?.isWaiting) this.fishing.reelIn();
  }

  /** Ends the game with the fish on the line. */
  landFish(caught: boolean): void {
    this.fishing?.land(caught);
  }

  /** Drops that jump up and rings that run away. */
  splash(x: number, y: number): void {
    this.playOnce('splash', x, y).setDepth(-0.9);
  }

  /** The picture of a fish that swims this way. */
  fishPicture(dx: number, dy: number): string {
    const turn = Math.round((Math.atan2(dy * 1.3, dx) / (Math.PI * 2)) * FISH_TURNS);
    return `fish-${(turn + FISH_TURNS) % FISH_TURNS}`;
  }

  update(_time: number, delta: number): void {
    // After a pause, for example in another browser tab, nothing may jump.
    const seconds = Math.min(delta, 50) / 1000;
    this.clock += seconds;
    if (this.hero && !this.travelling) this.movePlayer(this.hero, seconds);
    // In front of a new house, the player looks at it.
    if (this.hero && !this.travelling && this.map !== mapOf(this.spot.map, this.houseLevel)) this.goTo('plot', () => this.map.start, 'back');
    if (this.hero) {
      // Before the player is shown at work: that is another picture of it.
      const hand = this.hand(this.hero);
      const working = this.atWork?.update(seconds, this.hero, this.spot.facing) ?? false;
      this.fishing?.update(seconds, hand, this.hero, this.spot.facing, working);
    }
    const surroundings: Surroundings = { player: this.hero ? this.spot : null, isSolid: (x, y) => isSolid(this.map, x, y, ANIMAL_FOOT) };
    for (const animal of this.animals) animal.update(seconds, surroundings);
    for (const house of this.houses) house.update(seconds, this.spot, this.guide?.isHere ? this.guide.spot : null);
    this.wolf?.update(seconds, surroundings.player);
    for (const villager of this.villagers) villager.update(seconds, surroundings.player);
    for (const garden of this.gardens) garden.update(seconds);
    if (!this.travelling) this.guide?.update(seconds, surroundings.player);
    this.moveAir(seconds);
    this.moveFish(seconds);
    this.lookAtPlayer();
    this.moveCrowd(seconds);
    this.listen();
    this.fadeAndCull(seconds);
  }

  /** Lays the gardens that the plot has the level for and that are not there yet. */
  private layGardens(): void {
    const corners = this.map.gardens;
    for (const [index, land] of LANDS.entries()) if (corners[index] && land.level <= this.level && !this.gardens[index]) this.gardens.push(new FarmField(this, land, ...corners[index]));
    for (const garden of this.gardens) garden.set(this.gear.farm);
  }

  private gardenOf(bed: string): FarmField | undefined {
    return this.gardens[bedOf(bed).tier - 1];
  }

  /** The first garden in which look finds a bed, and that bed. */
  private findBed(look: (garden: FarmField) => string | null): [FarmField, string] | [null, null] {
    for (const garden of this.gardens) {
      const bed = look(garden);
      if (bed) return [garden, bed];
    }
    return [null, null];
  }

  private drawMap(): void {
    const { width, height } = this.map;
    // What is out of view is hidden, see fadeAndCull, but belongs on the map.
    for (const { image } of [...this.things, ...this.gardens.flatMap(({ things }) => things)]) image.visible = true;
    this.options.onMap(this.spot.map, this.map, drawMiniature([...this.still.filter((object) => object.active), ...this.gardens.flatMap(({ images }) => images)], width, height));
  }

  private groundPiece(piece: number): string {
    return `${this.map.ground}-ground-${piece}`;
  }

  /** Where the player's hand is in this picture of the walk. */
  private hand(hero: Phaser.GameObjects.Sprite): { x: number; y: number } {
    const column = Number(hero.frame.name.split('-')[1]);
    const { x, y } = handAt(this.spot.facing, column < 2 ? null : column - 2, this.stretch, column === 1 ? 3 : 0);
    return { x: hero.x + x, y: hero.y + y };
  }

  /** Tells Phaser where every sprite is in its picture file, and makes the animations. Once is enough for each file. */
  private cutFrames(): void {
    for (const [name, { group, sprite }] of this.sprites) {
      if (!this.textures.exists(group) || this.textures.get(group).has(`${name}-0`)) continue;
      sprite.frames.forEach(([x, y, width, height], index) => this.textures.get(group).add(`${name}-${index}`, 0, x, y, width, height));
      if (sprite.frames.length === 1) continue;
      this.anims.create({ key: name, frames: sprite.frames.map((_, index) => ({ key: group, frame: `${name}-${index}` })), frameRate: sprite.rate ?? 6, repeat: -1 });
    }
  }

  /** Adds a sprite with its foot on a spot of the map. */
  addSprite(name: string, x: number, y: number): Phaser.GameObjects.Sprite {
    const found = this.sprites.get(name);
    if (!found) throw new Error(`Missing world sprite: ${name}`);
    return this.add.sprite(x, y, found.group, `${name}-0`).setDisplayOrigin(...found.sprite.foot).setDepth(y);
  }

  /** Shows an effect once. */
  playOnce(name: string, x: number, y: number): Phaser.GameObjects.Sprite {
    const image = this.addSprite(name, x, y).play({ key: name, repeat: 0 });
    image.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => image.destroy());
    return image;
  }

  /** Gives an image the picture of another sprite. turned: the other way around, with the foot in the same spot. */
  lookLike(image: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image, name: string, { frame = 0, turned = false } = {}): void {
    const found = this.sprites.get(name);
    if (!found) throw new Error(`Missing world sprite: ${name}`);
    const [x, y] = found.sprite.foot;
    image.setTexture(found.group, `${name}-${frame}`).setFlipX(turned);
    // Phaser turns a picture around in its place.
    image.setDisplayOrigin(turned ? image.width - 1 - x : x, y);
  }

  spriteInfo(name: string): WorldSprite {
    const found = this.sprites.get(name);
    if (!found) throw new Error(`Missing world sprite: ${name}`);
    return found.sprite;
  }

  /** A shadow for something that moves. The picture is made once for every size. */
  addShadow(radiusX: number, radiusY: number): Phaser.GameObjects.Image {
    const key = `shadow-${radiusX}-${radiusY}`;
    if (!this.textures.exists(key)) {
      const texture = this.textures.createCanvas(key, radiusX * 2, radiusY * 2);
      if (!texture) throw new Error('Could not draw a shadow.');
      texture.context.fillStyle = '#1c3a34';
      for (let row = 0; row < radiusY * 2; row += 1) {
        const half = Math.round(radiusX * Math.sqrt(1 - ((row + 0.5) / radiusY - 1) ** 2));
        texture.context.fillRect(radiusX - half, row, half * 2, 1);
      }
      texture.refresh();
    }
    return this.add.image(0, 0, key).setAlpha(0.32);
  }

  /** Puffs above the chimney of a house, if it has one. */
  private addSmoke(name: string, x: number, y: number): Phaser.GameObjects.Image[] {
    const { chimney } = this.spriteInfo(name);
    if (!chimney) return [];
    const puffs = [0, 0.34, 0.67].map((age) => ({ image: this.addSprite('smoke', 0, 0).setDepth(y), x: x + chimney[0], y: y + chimney[1], age }));
    this.puffs.push(...puffs);
    return puffs.map(({ image }) => image);
  }

  private addThing(name: string, x: number, y: number): Thing {
    const image = this.addSprite(name, x, y);
    if (image.anims.animationManager.exists(name)) image.play(name);
    const sprite = this.spriteInfo(name);
    this.addSmoke(name, x, y);
    const sails = sprite.hub ? this.addSprite('windmill-sails', x + sprite.hub[0], y + sprite.hub[1]).setDepth(y + 0.1).play('windmill-sails') : null;
    return { image, sprite, sails, hides: HOUSES.includes(name) ? 'box' : image.height > TALL && !name.startsWith('bridge') ? 'crown' : null };
  }

  /** Makes the pictures of the walking player from what the character wears. */
  private addPlayer(stage: CharacterPreviewScene): void {
    const sheet = this.textures.createCanvas('player', HERO_WIDTH * HERO_FRAMES, HERO_HEIGHT * DIRECTIONS.length);
    if (!sheet) throw new Error('Could not draw the player.');
    const worn = Object.fromEntries(DIRECTIONS.map((direction) => [direction, stage.takeLayers(direction)])) as Record<Direction, CharacterLayers>;
    DIRECTIONS.forEach((direction, row) => {
      const layers = worn[direction];
      for (let column = 0; column < HERO_FRAMES; column += 1) {
        const { width, height, data } = drawColumn(layers, direction, column, stage.bodyShape);
        sheet.context.putImageData(new ImageData(data, width, height), column * HERO_WIDTH, row * HERO_HEIGHT);
        sheet.add(`${direction}-${column}`, 0, column * HERO_WIDTH, row * HERO_HEIGHT, HERO_WIDTH, HERO_HEIGHT);
      }
      const frames = (columns: number[]) => columns.map((column) => ({ key: 'player', frame: `${direction}-${column}` }));
      this.anims.create({ key: `stand-${direction}`, frames: frames([0, 0, 1]), frameRate: 1.6, repeat: -1 });
      this.anims.create({ key: `walk-${direction}`, frames: frames(Array.from({ length: WALK_FRAMES }, (_, step) => step + 2)), frameRate: 16, repeat: -1 });
    });
    sheet.refresh();
    this.tall = HERO_FEET - topOf(sheet.context.getImageData(0, 0, HERO_WIDTH, HERO_HEIGHT));
    this.stretch = stage.bodyShape.stretch;
    const poses = new PoseBook(this.textures, worn, stage.bodyShape, [HERO_WIDTH, HERO_HEIGHT]);
    this.poses = poses;
    const outfits = new Outfits(this.textures, stage, [HERO_WIDTH, HERO_HEIGHT, HERO_FEET]);
    this.outfits = outfits;
    this.game.events.once(Phaser.Core.Events.DESTROY, () => {
      poses.close();
      outfits.close();
    });
    poses.ask(kindsFor(this.gear.holding));
    this.placePlayer();
  }

  private placePlayer(): void {
    this.heroShadow = this.addShadow(24, 8);
    this.hero = this.add.sprite(this.spot.x, this.spot.y, 'player', `${this.spot.facing}-0`).setDisplayOrigin(Math.floor(HERO_WIDTH / 2), HERO_FEET);
    if (!this.poses || !this.outfits) throw new Error('The player is not drawn yet.');
    this.crowd = new Crowd(this, this.outfits, [HERO_WIDTH, HERO_FEET]);
    this.atWork = new AtWork(this, this.poses, this.options.onSwing);
    this.fishing = new Fishing(this, this.atWork, { isWater: (x, y) => isWater(this.map, x, y), onStage: this.options.onFishing });
    this.fishing.setItem(this.gear.holding);
    this.movePlayer(this.hero, 0);
  }

  private movePlayer(hero: Phaser.GameObjects.Sprite, seconds: number): void {
    const { spot, wish } = this;
    const before = { ...spot };
    const wants = (wish.x !== 0 || wish.y !== 0) && !this.busy;
    if (wants) {
      if (this.fishing?.isWaiting) this.fishing.reelIn();
      this.atWork?.stop();
      const pace = (SPEED * seconds) / Math.hypot(wish.x, wish.y);
      this.step(wish.x * pace, wish.y * pace);
      // Walking diagonally, the player keeps looking the way it did.
      const sideways: Direction = wish.x < 0 ? 'left' : 'right';
      const upright: Direction = wish.y < 0 ? 'back' : 'front';
      if (!wish.y || (wish.x && spot.facing !== upright)) spot.facing = sideways;
      else spot.facing = upright;
    }
    const walking = Math.hypot(spot.x - before.x, spot.y - before.y) > SPEED * seconds * 0.2 && wants;
    hero.play(`${walking ? 'walk' : 'stand'}-${spot.facing}`, true);
    const [x, y] = [Math.round(spot.x), Math.round(spot.y) - Math.round(this.heightOfBridge(spot.x, spot.y))];
    hero.setPosition(x, y).setDepth(spot.y);
    this.heroShadow?.setPosition(x + 4, y - 2).setDepth(spot.y - 0.1);
    if (walking || this.walking || seconds === 0 || spot.facing !== before.facing) this.options.onMove(spot, walking);
    this.walking = walking;
    const speed = (way: number) => (walking && seconds ? Math.round(way / seconds) : 0);
    this.options.onStep({ x: Math.round(spot.x), y: Math.round(spot.y), vx: speed(spot.x - before.x), vy: speed(spot.y - before.y), facing: spot.facing });
    this.lookAround();
  }

  /** Whether the player has reached another map, or something there is to say about. */
  private lookAround(): void {
    const { x, y } = this.spot;
    const exit = this.map.exits.find(({ box }) => isInside(box, x, y));
    if (exit) {
      const { to, facing } = exit;
      const from = this.spot.map;
      this.goTo(to, () => this.map.arrivals[from] ?? this.map.start, facing);
      return;
    }
    const closed = this.closed.find(({ box: [left, top, width, height] }) => isInside([left - NEAR, top - NEAR, width + NEAR * 2, height + NEAR * 2], x, y));
    const text = closed?.text ?? this.map.notices.find(({ box }) => isInside(box, x, y))?.text ?? null;
    if (text !== this.notice) this.options.onNotice(text);
    this.notice = text;
    const action = this.map.actions.find(({ kind, box, until = Infinity }) => isInside(box, x, y) && this.level < until && !(kind === 'door' && this.nextHouse?.opened)) ?? null;
    this.setAction(action ?? this.farmAction() ?? this.chatAction() ?? this.fillAction());
  }

  private chatAction(): WorldAction | null {
    const { guide, spot } = this;
    return guide?.isHere && !guide.isWalking && this.roomAt(guide.spot.x, guide.spot.y) === this.roomAt(spot.x, spot.y) && Math.hypot(guide.spot.x - spot.x, guide.spot.y - spot.y) < CHAT_REACH ? CHAT : null;
  }

  /** Beside the water, a can that is not full can be filled. */
  private fillAction(): WorldAction | null {
    return this.gear.holding === 'watering-can' && this.gear.water < CAN_SIZE && this.waterNear() ? FILL : null;
  }

  /** What the player can do with the bed in front of it. */
  private farmAction(): FarmAction | null {
    const { holding } = this.gear;
    const [garden, cell] = this.findBed((one) => one.aim(this.spot));
    if (!garden || !cell || garden.busy) return null;
    const deed = garden.deed(cell, this.gear);
    const removal = garden.removal(cell, this.spot);
    if (deed === 'growing' && !removal) return null;
    const seed = isSeed(holding) ? `Tanam ${cropOfSeed(holding).label}` : 'Tanam bibit';
    const ripe = this.gear.farm[cell]?.crop;
    const harvest = `Panen ${ripe ? getCrop(ripe).produce : ''}`;
    return { kind: 'farm', cell, deed, removal, label: { till: 'Cangkul', 'no-hoe': 'Cangkul', plant: seed, 'other-tier': seed, 'no-seed': seed, water: 'Siram', 'no-can': 'Siram', 'dry-can': 'Siram', harvest, full: harvest, growing: null }[deed] };
  }

  private setAction(action: WorldAction | FarmAction | null): void {
    const [now, before] = [action, this.action].map((one) => (one?.kind === 'farm' ? `${one.cell} ${one.deed} ${one.label} ${one.removal}` : one));
    if (now !== before) this.options.onAction(action);
    this.action = action;
  }

  /** Gets dark, and comes back on this map. spot: where the player stands there. */
  private goTo(name: MapName, spot: () => [number, number], facing: Direction): void {
    this.travelling = true;
    this.setAction(null);
    this.fishing?.reelIn();
    this.cameras.main.fadeOut(FADE, ...DARK);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.map = mapOf(name, this.houseLevel);
      const [x, y] = spot();
      Object.assign(this.spot, { map: name, x, y, facing });
      this.scene.restart();
    });
  }

  /** Whether this is on land that the player has not opened yet. */
  private isClosed(x: number, y: number): boolean {
    return this.closed.some(({ box: [left, top, width, height] }) => isInside([left - PLAYER_FOOT.halfWidth, top, width + PLAYER_FOOT.halfWidth * 2, height + PLAYER_FOOT.depth], x, y));
  }

  /** Moves the player, sliding along walls and slipping around their corners. */
  private step(dx: number, dy: number): void {
    const { spot } = this;
    const free = (x: number, y: number) => !isSolid(this.map, x, y, PLAYER_FOOT) && !this.isClosed(x, y) && !this.houses.some((house) => house.blocks(x, y)) && !this.gardens.some((garden) => garden.blocks(spot, x, y)) && !this.animals.some((animal) => animal.blocks(spot, x, y, PLAYER_FOOT.halfWidth));
    const goesX = dx !== 0 && free(spot.x + dx, spot.y);
    if (goesX) spot.x += dx;
    const goesY = dy !== 0 && free(spot.x, spot.y + dy);
    if (goesY) spot.y += dy;
    if (goesX || goesY || (dx !== 0 && dy !== 0)) return;
    const pace = Math.abs(dx + dy);
    for (const side of [-1, 1]) {
      for (let reach = 6; reach <= 24; reach += 6) {
        const [x, y] = dx ? [spot.x, spot.y + side * reach] : [spot.x + side * reach, spot.y];
        if (!free(x, y) || !free(x + dx, y + dy)) continue;
        const [toX, toY] = dx ? [spot.x, spot.y + side * pace] : [spot.x + side * pace, spot.y];
        if (free(toX, toY)) [spot.x, spot.y] = [toX, toY];
        return;
      }
    }
  }

  heightOfBridge(x: number, y: number): number {
    const { bridge } = this.map;
    if (!bridge) return 0;
    const side = Math.abs(x - bridge.x) / (bridge.length / 2);
    return side < 1 && y > bridge.top && y < bridge.top + bridge.depth ? bridge.rise * (1 - side * side) : 0;
  }

  /** Smoke and butterflies. */
  private moveAir(seconds: number): void {
    for (const puff of this.puffs) {
      puff.age = (puff.age + seconds / 3.4) % 1;
      puff.image.setFrame(`smoke-${Math.min(4, Math.floor(puff.age * 5))}`);
      puff.image.setPosition(Math.round(puff.x + Math.sin(puff.age * 5) * 5 + puff.age * 16), Math.round(puff.y - puff.age * 84));
    }
    for (const { image, x, y, phase } of this.butterflies) {
      const time = this.clock + phase;
      image.setPosition(Math.round(x + Math.sin(time * 0.7) * 52 + Math.sin(time * 2.3) * 12), Math.round(y - 30 + Math.sin(time * 1.1) * 22 + Math.sin(time * 4.1) * 5)).setDepth(y + 30);
    }
  }

  /** Fish swim their rounds, and now and then one of them comes to the surface. */
  private moveFish(seconds: number): void {
    for (const { image, round: [middleX, middleY, reachX, reachY], phase, pace } of this.fish) {
      const spotAt = (time: number) => ({ x: middleX + Math.cos(time * pace + phase) * reachX, y: middleY + Math.sin(time * pace * 2 + phase) * reachY * 0.5 + Math.sin(time * pace + phase) * reachY * 0.5 });
      const [now, soon] = [spotAt(this.clock), spotAt(this.clock + 0.2)];
      const frame = image.anims.currentFrame?.index ?? 1;
      const name = this.fishPicture(soon.x - now.x, soon.y - now.y);
      if (image.anims.getName() !== name) image.play({ key: name, startFrame: frame - 1 }).setDisplayOrigin(...this.spriteInfo(name).foot);
      image.setPosition(Math.round(now.x), Math.round(now.y));
    }
    if (!this.fish.length) return;
    this.untilSplash -= seconds;
    if (this.untilSplash > 0) return;
    this.untilSplash = Phaser.Math.FloatBetween(2.5, 5);
    const { x, y } = Phaser.Math.RND.pick(this.fish).image;
    this.splash(x, y);
  }

  /**
   * One world pixel always covers a whole number of pixels of the canvas, so that nothing tears or flickers. In the usual size
   * these are the pixels of the screen. In every other size the canvas has more or fewer of them, and the browser fits it to the screen.
   */
  private fitView(): void {
    const { width, height, zoom } = this.view;
    const usual = Math.max(1, Math.round(Math.min(width / 600, height / 900)), Math.round(window.devicePixelRatio * 0.65));
    // Zooming out ends where the map fills the screen.
    const least = Math.min(usual, Math.max(width / this.map.width, height / this.map.height));
    const scale = Math.max(usual * zoom, least);
    this.options.onFit(least / usual);
    let whole = Math.ceil(scale);
    while (whole > 1 && whole !== scale && width * height * (whole / scale) ** 2 > MOST_PIXELS) whole -= 1;
    const [wide, high] = [width, height].map((size) => Math.max(1, Math.round((size * whole) / scale)));
    if (wide !== this.scale.width || high !== this.scale.height) this.scale.resize(wide, high);
    this.game.canvas.style.imageRendering = whole === scale ? '' : 'auto';
    this.cameras.main.setZoom(whole);
    this.lookAtPlayer();
  }

  private lookAtPlayer(): void {
    const { main } = this.cameras;
    // Up to the edges of the map. A map that is smaller than the screen stays in the middle.
    const along = (spot: number, size: number, shown: number) => (size <= shown ? size / 2 : Math.max(shown / 2, Math.min(size - shown / 2, spot)));
    main.centerOn(Math.round(along(Math.round(this.spot.x), this.map.width, main.width / main.zoom)), Math.round(along(Math.round(this.spot.y) - 50, this.map.height, main.height / main.zoom)));
  }

  /** Lets the player shine through what it is behind, and skips what is out of view. */
  private fadeAndCull(seconds: number): void {
    const { x, y } = this.spot;
    const view = this.cameras.main.worldView;
    for (const { image, sails, hides } of [...this.things, ...this.gardens.flatMap(({ things }) => things)]) {
      const [left, top] = [image.x - image.displayOriginX, image.y - image.displayOriginY];
      image.visible = left < view.right + 80 && left + image.width > view.x - 80 && top < view.bottom + 80 && top + image.height > view.y - 80;
      if (!hides || !image.visible) continue;
      const covered = y < image.y && [85, 36].some((above) => {
        const [u, v] = [((x - left) / image.width) * 2 - 1, (y - above - top) / image.height];
        return hides === 'box' ? Math.abs(u) < 0.94 && v > 0.12 && v < 1 : (u / 0.95) ** 2 + ((v - 0.38) / 0.4) ** 2 < 1;
      });
      image.alpha += ((covered ? 0.38 : 1) - image.alpha) * Math.min(1, seconds * 9);
      if (image.alpha > 0.99) image.alpha = 1;
      sails?.setAlpha(image.alpha);
    }
  }
}
