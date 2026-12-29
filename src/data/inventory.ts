import { isCrop, isSeed } from './farm';
import { AXES, isFarmTool, isRod, RODS, stackLimit, type AxeId, type ItemId, type RodId } from './items';

export interface Stack {
  id: ItemId;
  count: number;
}
/** A row of slots of a fixed length. null: nothing in it. */
export type Slots = (Stack | null)[];

/** The larger house has the second chest. */
export type Chest = 'chest' | 'chest2';
export const CHESTS: Chest[] = ['chest', 'chest2'];
/** The bag, the bar at the bottom of the screen, the chests and the rack for rods in the house, and the shed of the farm. Only what lies in the bar can be held. */
export type Place = 'bag' | 'bar' | Chest | 'rack' | 'shed';
/** What can be opened to put things in. */
export type Store = Exclude<Place, 'bag' | 'bar'>;
export type Places = Record<Place, Slots>;
export const SLOT_COUNT: Record<Place, number> = { bag: 12, bar: 5, chest: 20, chest2: 20, rack: 3, shed: 20 };
export const ALL_PLACES = Object.keys(SLOT_COUNT) as Place[];
/** Only rods stand on the rack, and only what belongs to the farm goes into the shed. */
export const accepts = (place: Place, id: ItemId) => (place === 'rack' ? isRod(id) : place !== 'shed' || isFarmTool(id) || isSeed(id) || isCrop(id));

export interface SlotRef {
  place: Place;
  index: number;
}
export const isSameSlot = (one: SlotRef | null, other: SlotRef | null) => one !== null && other !== null && one.place === other.place && one.index === other.index;

export const emptySlots = (place: Place): Slots => Array.from({ length: SLOT_COUNT[place] }, () => null);
export const usedSlots = (slots: Slots) => slots.filter(Boolean).length;

/** What the player carries. New things go into the bag first, and into the bar when the bag is full. */
export const CARRIED: Place[] = ['bag', 'bar'];
/** Rods, axes, seeds and the tools of the farm go where the player can take them in the hand. */
export const TOOLS_FIRST: Place[] = ['bar', 'bag'];

/** How many of an item are in these places. */
export const countItem = (places: Places, id: ItemId, where: Place[] = CARRIED) =>
  where.reduce((sum, place) => places[place].reduce((all, stack) => all + (stack?.id === id ? stack.count : 0), sum), 0);

/** The rods in these places, from the simplest to the best. */
export const rodsIn = (places: Places, where: Place[] = CARRIED): RodId[] => RODS.map(({ id }) => id).filter((id) => countItem(places, id, where) > 0);

export const axesIn = (places: Places, where: Place[] = CARRIED): AxeId[] => AXES.map(({ id }) => id).filter((id) => countItem(places, id, where) > 0);

/** Adds things to the first of these places that has room: on top of the same item, or else in a free slot. left: how many did not fit. */
export function addItem<T extends Places>(places: T, { id, count }: Stack, where: Place[] = CARRIED): { places: T; left: number } {
  const next = { ...places };
  let left = count;
  for (const onTop of [true, false]) {
    for (const place of where) {
      if (!accepts(place, id)) continue;
      next[place] = next[place].map((stack) => {
        if (left === 0 || (onTop ? stack?.id !== id : stack !== null)) return stack;
        const added = Math.min(left, stackLimit(id) - (stack?.count ?? 0));
        left -= added;
        return { id, count: (stack?.count ?? 0) + added };
      });
    }
  }
  return { places: next, left };
}

export const hasRoom = (places: Places, id: ItemId, where: Place[] = CARRIED) => addItem(places, { id, count: 1 }, where).left === 0;

/** Takes things away, from the last slot to the first. */
export function removeItem<T extends Places>(places: T, { id, count }: Stack, where: Place[] = CARRIED): T {
  const next = { ...places };
  let left = count;
  for (const place of where) {
    next[place] = [...next[place]].reverse().map((stack) => {
      if (left === 0 || stack?.id !== id) return stack;
      const taken = Math.min(left, stack.count);
      left -= taken;
      return stack.count > taken ? { id, count: stack.count - taken } : null;
    }).reverse();
  }
  return next;
}

/** What the player holds is a slot of the bar. */
export interface Inventory extends Places {
  hand: number | null;
}

const withSlot = <T extends Places>(places: T, { place, index }: SlotRef, stack: Stack | null): T => ({ ...places, [place]: places[place].map((old, at) => (at === index ? stack : old)) });
/** Nobody holds an empty slot. */
export const settle = <T extends Inventory>(inventory: T): T => (inventory.hand !== null && !inventory.bar[inventory.hand] ? { ...inventory, hand: null } : inventory);

/** Moves a stack to another slot: on top of the same item, or in exchange for what lies there. The hand keeps what it holds as long as that stays in the bar. */
export function moveStack<T extends Inventory>(inventory: T, from: SlotRef, to: SlotRef): T {
  const [moved, there] = [from, to].map(({ place, index }) => inventory[place][index]);
  if (!moved || isSameSlot(from, to)) return inventory;
  if (there?.id === moved.id && stackLimit(moved.id) > 1) {
    const added = Math.min(moved.count, stackLimit(moved.id) - there.count);
    const rest = moved.count > added ? { ...moved, count: moved.count - added } : null;
    return settle(withSlot(withSlot(inventory, to, { ...there, count: there.count + added }), from, rest));
  }
  if (!accepts(to.place, moved.id) || (there && !accepts(from.place, there.id))) return inventory;
  const held = (ref: SlotRef) => ref.place === 'bar' && ref.index === inventory.hand;
  const next = held(from) ? to : held(to) ? from : null;
  const hand = next === null ? inventory.hand : next.place === 'bar' ? next.index : null;
  return settle({ ...withSlot(withSlot(inventory, to, moved), from, there), hand });
}

/** Moves a stack to another place, as much of it as fits there. */
export function sendStack<T extends Inventory>(inventory: T, from: SlotRef, to: Place[]): T {
  const stack = inventory[from.place][from.index];
  if (!stack) return inventory;
  const { places, left } = addItem(inventory, stack, to);
  return settle(withSlot(places, from, left ? { ...stack, count: left } : null));
}

/** Moves everything from one place to another, as far as there is room. */
export const sendAll = <T extends Inventory>(inventory: T, from: Place, to: Place): T =>
  inventory[from].reduce<T>((now, _stack, index) => sendStack(now, { place: from, index }, [to]), inventory);
