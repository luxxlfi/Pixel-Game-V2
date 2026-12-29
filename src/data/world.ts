import animals from '../../assets/world/animals.json';
import cabin from '../../assets/world/cabin.json';
import cottage from '../../assets/world/cottage.json';
import farm from '../../assets/world/farm.json';
import crops from '../../assets/world/crops.json';
import fishing from '../../assets/world/fishing.json';
import garden from '../../assets/world/garden.json';
import guide from '../../assets/world/guide.json';
import home from '../../assets/world/home.json';
import house from '../../assets/world/house.json';
import people from '../../assets/world/people.json';
import plants from '../../assets/world/plants.json';
import plot from '../../assets/world/plot.json';
import plotWater from '../../assets/world/plot-water.json';
import widePlot from '../../assets/world/plot-2.json';
import widePlotWater from '../../assets/world/plot-2-water.json';
import river from '../../assets/world/river.json';
import shed from '../../assets/world/shed.json';
import shop from '../../assets/world/shop.json';
import smithy from '../../assets/world/smithy.json';
import stone from '../../assets/world/stone.json';
import trees from '../../assets/world/trees.json';
import village from '../../assets/world/village.json';
import chopping from '../../assets/world/chopping.json';
import wolf from '../../assets/world/wolf.json';
import type { Direction } from '../types/character';
import type { Tier } from './farm';
import { STONE_HOUSE } from './house';
import type { FarmToolId } from './items';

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

/** Something the player can do in a part of the map. */
export interface WorldAction {
  kind: 'door' | 'wardrobe' | 'rack' | 'chest' | 'axe' | 'wolf' | 'land' | 'house' | 'shop' | 'smith' | 'shed' | 'blue' | 'fill';
  box: Box;
  label: string;
  /** Only there while the plot is below this level. */
  until?: number;
  /** Which garden the sign sells. */
  tier?: Tier;
}

/** The house of the player or the shed of the farm, which are drawn by House.ts. Their furniture is among the things of the map. */
export interface HouseSite {
  /** The first part of the names of its sprites. */
  look: string;
  /** The rooms are larger than the roof, so they only show while that is see-through. */
  wideRooms: boolean;
  /** The foot of the house. */
  x: number;
  y: number;
  /** The parts of the ground where the roof opens up. */
  inside: Box[];
  /** Nobody can walk here while the door is closed. */
  door: Box;
  /** The places of the rack, from the left. */
  rack: Point[];
  /** What shows while a chest is open, one for each chest: name of the sprite and its spot. */
  lids: [string, number, number][];
  /** Where the tools for the farm are to be seen while they are kept here. */
  tools: [FarmToolId, number, number][];
  /** Fades away together with the roof. */
  fading: [string, number, number][];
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
  /** The first part of the names of the pictures of its ground. */
  ground: string;
  width: number;
  height: number;
  start: Point;
  /** x is its middle, top its back edge. It is higher in the middle than at its ends. */
  bridge: { x: number; top: number; length: number; depth: number; rise: number } | null;
  /** Walking into a box leads to another map. */
  exits: { box: Box; to: MapName; facing: Direction }[];
  /** Where the player stands who comes from another map. */
  arrivals: Partial<Record<MapName, Point>>;
  /** The houses that open up when the player goes in. The first is where the player lives. */
  houses: HouseSite[];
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

const maps = { plot, village, widePlot } as unknown as Record<MapName | 'widePlot', WorldMap>;
/** A map as it is while the player's house has this level: around the larger house, the plot is wider. */
export const mapOf = (name: MapName, houseLevel: number): WorldMap => maps[name === 'plot' && houseLevel >= STONE_HOUSE.level ? 'widePlot' : name];

/** The sprites in every picture file of assets/world. */
export const spriteGroups = { trees, plants, cabin, cottage, farm, garden, river, 'plot-water': plotWater, 'plot-2-water': widePlotWater, house, home, fishing, chopping, animals, wolf, shop, smithy, stone, shed, crops, people, guide } as unknown as Record<string, Record<string, WorldSprite>>;
/** These picture files belong to some grounds only, and are not loaded for the others. */
export const ONLY_ON: Partial<Record<string, string[]>> = { 'plot-water': ['plot'], 'plot-2-water': ['plot-2'], stone: ['plot-2'], shed: ['plot', 'plot-2'] };

export function worldPictureUrl(name: string): string {
  const url = pictureUrls[`../../assets/world/${name}.png`];
  if (!url) throw new Error(`Missing world picture: ${name}`);
  return url;
}
