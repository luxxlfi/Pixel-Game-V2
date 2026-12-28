import animals from '../../assets/world/animals.json';
import cabin from '../../assets/world/cabin.json';
import cottage from '../../assets/world/cottage.json';
import farm from '../../assets/world/farm.json';
import garden from '../../assets/world/garden.json';
import plants from '../../assets/world/plants.json';
import plot from '../../assets/world/plot.json';
import plotWater from '../../assets/world/plot-water.json';
import river from '../../assets/world/river.json';
import trees from '../../assets/world/trees.json';
import village from '../../assets/world/village.json';
import type { Direction } from '../types/character';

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
}

export type MapName = 'plot' | 'village';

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
  exits: { box: Box; to: MapName; arrive: Point; facing: Direction }[];
  /** Messages that show while the player is in a box. */
  notices: { box: Box; text: string }[];
  areas: LandArea[];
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
}

export const worldMaps = { plot, village } as unknown as Record<MapName, WorldMap>;
/** The sprites in every picture file of assets/world. */
export const spriteGroups = { trees, plants, cabin, cottage, farm, garden, river, 'plot-water': plotWater, animals } as unknown as Record<string, Record<string, WorldSprite>>;

export function worldPictureUrl(name: string): string {
  const url = pictureUrls[`../../assets/world/${name}.png`];
  if (!url) throw new Error(`Missing world picture: ${name}`);
  return url;
}
