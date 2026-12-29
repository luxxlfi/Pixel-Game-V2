/** Everything that belongs to a player, as it is in the storage of the browser. Sound and zoom belong to the device instead. */
export interface GameSave {
  progress: unknown;
  /** The characters by the number of their slot. */
  characters: Record<string, unknown>;
  lastSlot: string | null;
}

export const PROGRESS_KEY = 'pixel-world:progress';
export const CHARACTER_SLOT_PREFIX = 'pixel-world:character-slot:';
export const LAST_SLOT_KEY = 'pixel-world:last-character-slot';
const SLOTS = ['1', '2', '3'];

const listeners = new Set<() => void>();
/** Goes up when another save takes the place of this one. Whoever still has the old one on the screen must not write any more. */
let edition = 0;
export const editionOfSave = () => edition;

/** Calls back after every change of the save. */
export function watchSave(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Changes a part of the save. Throws if the browser does not allow it. */
export function store(key: string, value: string): void {
  window.localStorage.setItem(key, value);
  for (const listener of listeners) listener();
}

function parse(key: string): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

export function readSave(): GameSave {
  const characters = Object.fromEntries(SLOTS.map((slot) => [slot, parse(CHARACTER_SLOT_PREFIX + slot)]).filter(([, character]) => character !== null));
  return { progress: parse(PROGRESS_KEY), characters, lastSlot: window.localStorage.getItem(LAST_SLOT_KEY) };
}

/** Puts another save in the place of this one. Null starts all over. What is on the screen has to be read again afterwards. */
export function replaceSave(save: GameSave | null): void {
  edition += 1;
  const put = (key: string, value: string | null) => (value === null ? window.localStorage.removeItem(key) : window.localStorage.setItem(key, value));
  const json = (value: unknown) => (value === null || value === undefined ? null : JSON.stringify(value));
  put(PROGRESS_KEY, json(save?.progress));
  for (const slot of SLOTS) put(CHARACTER_SLOT_PREFIX + slot, json(save?.characters?.[slot]));
  put(LAST_SLOT_KEY, typeof save?.lastSlot === 'string' ? save.lastSlot : null);
}

/** Nobody has played yet: the game starts with making a character. */
export const isBlank = (save: GameSave | null) => !save || Object.keys(save.characters ?? {}).length === 0;
