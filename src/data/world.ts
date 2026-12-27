import animals from '../../assets/world/animals.json';
import cabin from '../../assets/world/cabin.json';
import cottage from '../../assets/world/cottage.json';
import farm from '../../assets/world/farm.json';
import garden from '../../assets/world/garden.json';
import map from '../../assets/world/map.json';
import plants from '../../assets/world/plants.json';
import river from '../../assets/world/river.json';
import trees from '../../assets/world/trees.json';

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

export interface WorldMap {
  width: number;
  height: number;
  start: Point;
  /** x is its middle, top its back edge. It is higher in the middle than at its ends. */
  bridge: { x: number; top: number; length: number; depth: number; rise: number };
  /** Width of the squares in solid. */
  step: number;
  /** Name of a sprite and the spot where it stands, from the top of the map to the bottom. */
  things: [string, number, number][];
  /** On the water, below everything else. */
  floating: [string, number, number][];
  /** Kind, and the part of the map where it walks around. */
  animals: [string, ...Box][];
  butterflies: [string, number, number][];
  /** Rows of squares, four to a hexadecimal digit. 1 means that nobody can walk there. */
  solid: string[];
}

export const worldMap = map as unknown as WorldMap;
/** The sprites in every picture file of assets/world. */
export const spriteGroups = { trees, plants, cabin, cottage, farm, garden, river, animals } as unknown as Record<string, Record<string, WorldSprite>>;

export function worldPictureUrl(name: string): string {
  const url = pictureUrls[`../../assets/world/${name}.png`];
  if (!url) throw new Error(`Missing world picture: ${name}`);
  return url;
}
