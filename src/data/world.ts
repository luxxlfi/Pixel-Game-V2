import animals from '../../assets/world/animals.json';
import cabin from '../../assets/world/cabin.json';
import cottage from '../../assets/world/cottage.json';
import farm from '../../assets/world/farm.json';
import crops from '../../assets/world/crops.json';
import fishing from '../../assets/world/fishing.json';
import garden from '../../assets/world/garden.json';
import home from '../../assets/world/home.json';
import house from '../../assets/world/house.json';
import people from '../../assets/world/people.json';
import plants from '../../assets/world/plants.json';
import plot from '../../assets/world/plot.json';
import plotWater from '../../assets/world/plot-water.json';
import river from '../../assets/world/river.json';
import shop from '../../assets/world/shop.json';
import smithy from '../../assets/world/smithy.json';
import trees from '../../assets/world/trees.json';
import village from '../../assets/world/village.json';
import chopping from '../../assets/world/chopping.json';
import wolf from '../../assets/world/wolf.json';
import type { Direction } from '../types/character';
import type { Tier } from './farm';

const pictureUrls = import.meta.glob('../../assets/world/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

type Point = [number, number];
type Box = [number, number, number, number];

/** A picture of something in the world, or the pictures of its animation. Distances are in world pixels, from the foot. */
export interface WorldSprite {
  frames: Box[];
  /** The spot in the picture that stands on the map. */
  foot: Point;
  /** The parts of the ground that it takes up. */
  solid: Box[];
  /** Ellipses: x, y, radius x, radius y. For things that do not move they are part of the ground. */
  shadow: Box[];
  /** Pictures per second. */
  rate?: number;
  /** Where smoke comes out. */
  chimney?: Point;
  /** Where the sails of the windmill turn. */
  hub?: Point;
  /** Where the line is tied to a rod. */
  tip?: Point;
}

export type MapName = 'plot' | 'village';

/** A way to another map. */
export interface Passage {
  to: MapName;
  arrive: Point;
  facing: Direction;
}

/** Something the player can do in a part of the map. */
export interface WorldAction {
  kind: 'door' | 'wardrobe' | 'rack' | 'chest' | 'axe' | 'wolf' | 'land' | 'shop' | 'smith';
  box: Box;
  label: string;
  /** Only there while the plot is below this level. */
  until?: number;
  /** Which garden the sign sells. */
  tier?: Tier;
}

/** The house of the player, which is drawn by House.ts. Its furniture is among the things of the map. */
export interface HouseSite {
  /** The foot of the house. */
  x: number;
  y: number;
  /** The parts of the ground where the roof opens up. */
  inside: Box[];
  /** Nobody can walk here while the door is closed. */
  door: Box;
  /** Where the rods stand, from the simplest to the best. */
  rack: Point[];
  chest: Point;
}

/** A part of the player's land that opens with the level of the plot. */
export interface LandArea {
  box: Box;
  level: number;
  /** The message for a player who stands in front of it while it is closed. */
  text: string;
  /** What grows there until it opens. */
  cover: [string, number, number][];
}

export interface WorldMap {
  width: number;
  height: number;
  start: Point;
  /** x is its middle, top its back edge. It is higher in the middle than at its ends. */
  bridge: { x: number; top: number; length: number; depth: number; rise: number } | null;
  /** Walking into a box leads to a spot on another map. */
  exits: ({ box: Box } & Passage)[];
  house: HouseSite | null;
  /** The block in which the first axe is stuck. */
  axe: Point | null;
  actions: WorldAction[];
  /** Messages that show while the player is in a box. */
  notices: { box: Box; text: string }[];
  areas: LandArea[];
  /** The upper left corners of the gardens, by their tier. */
  gardens: Point[];
  /** Width of the squares in solid. */
  step: number;
  /** Name of a sprite and the spot where it stands, from the top of the map to the bottom. */
  things: [string, number, number][];
  /** On the water, below everything else. */
  floating: [string, number, number][];
  /** The rounds that fish swim: the middle, and how far they go to the sides and up and down. */
  fish: Box[];
  /** Kind, and the part of the map where it walks around. */
  animals: [string, ...Box][];
  butterflies: [string, number, number][];
  /** Rows of squares, four to a hexadecimal digit. 1 means that nobody can walk there. */
  solid: string[];
  /** The same squares: 1 is open water, where a float can lie. Empty on a map without water. */
  water: string[];
}

export const worldMaps = { plot, village } as unknown as Record<MapName, WorldMap>;
/** The sprites in every picture file of assets/world. */
export const spriteGroups = { trees, plants, cabin, cottage, farm, garden, river, 'plot-water': plotWater, house, home, fishing, chopping, animals, wolf, shop, smithy, crops, people } as unknown as Record<string, Record<string, WorldSprite>>;

export function worldPictureUrl(name: string): string {
  const url = pictureUrls[`../../assets/world/${name}.png`];
  if (!url) throw new Error(`Missing world picture: ${name}`);
  return url;
}
