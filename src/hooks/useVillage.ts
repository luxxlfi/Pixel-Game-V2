import { type RefObject, useEffect, useRef, useState } from 'react';
import type { Look, Person } from '../../server/src/protocol';
import { worldUrl } from '../data/server';
import type { WorldScene } from '../game/WorldScene';
import { SELF } from '../game/WorldScene';
import { Village, type Connection } from '../online/village';
import { loadMuted, saveMuted } from '../storage/mutedStorage';
import type { CharacterAppearance } from '../types/character';

export type Neighbour = Pick<Person, 'id' | 'who' | 'name' | 'level'>;
export interface ChatLine {
  key: number;
  /** null: it is a word of the game itself. */
  name: string | null;
  text: string;
  isOwn: boolean;
}
export interface Bubble { key: number; id: string; name: string; text: string }

/** Lines that can be read again. */
const LINES = 50;
/** Milliseconds that a bubble stays, for itself and for every letter in it. */
const [STAYS, PER_LETTER] = [3500, 60];
const NAMELESS = 'Tanpa nama';
const UNSAID = { fast: 'Pelan-pelan, ya. Pesanmu yang barusan belum kekirim.', login: 'Login dulu, ya, biar bisa ngobrol.' };

const lookOf = ({ gender, height, cosmetics, hairColor, hairHighlight, skinColor }: CharacterAppearance): Look => ({ gender, height, cosmetics: { ...cosmetics }, hairColor, hairHighlight, skinColor });

export interface VillageLife {
  /** off: the player is not in the village, or the game has no server for it. */
  connection: Connection | 'off';
  mayTalk: boolean;
  people: Neighbour[];
  lines: ChatLine[];
  bubbles: Bubble[];
  muted: string[];
  say: (text: string) => void;
  mute: (who: string, isMuted: boolean) => void;
}

/** The other people in the village, and what is said there. isThere: whether the player is in the village. */
export function useVillage(isThere: boolean, appearance: CharacterAppearance, level: number, scene: RefObject<WorldScene | null>): VillageLife & { village: RefObject<Village | null> } {
  const [connection, setConnection] = useState<Connection | 'off'>('off');
  const [mayTalk, setMayTalk] = useState(false);
  const [people, setPeople] = useState<Neighbour[]>([]);
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [muted, setMuted] = useState(loadMuted);
  const village = useRef<Village | null>(null);
  const count = useRef(0);
  /** What the connection needs to know at any time, without starting anew for it. */
  const now = useRef({ people, muted, appearance, level });
  now.current = { people, muted, appearance, level };

  useEffect(() => {
    const url = worldUrl();
    if (!isThere || !url) return;
    let self = '';
    const nameOf = (name: string) => name || NAMELESS;
    const addLine = (line: Omit<ChatLine, 'key'>) => {
      count.current += 1;
      const key = count.current;
      setLines((before) => [...before, { ...line, key }].slice(-LINES));
      return key;
    };
    const { appearance: worn, level: reached } = now.current;
    const connected = new Village(url, { name: worn.name, level: reached, look: lookOf(worn) }, {
      onConnection: setConnection,
      onHere: (here, you, may) => {
        self = you;
        setMayTalk(may);
        setPeople(here);
        setBubbles([]);
        scene.current?.crowd?.clear();
        for (const person of here) scene.current?.crowd?.add(person);
      },
      onJoin: (person) => {
        setPeople((before) => [...before.filter(({ id }) => id !== person.id), person]);
        scene.current?.crowd?.add(person);
      },
      onLeave: (id) => {
        setPeople((before) => before.filter((one) => one.id !== id));
        setBubbles((before) => before.filter((one) => one.id !== id));
        scene.current?.crowd?.remove(id);
      },
      onStep: (id, step) => scene.current?.crowd?.hear(id, step),
      onLevel: (id, next) => setPeople((before) => before.map((one) => (one.id === id ? { ...one, level: next } : one))),
      onSay: (id, text) => {
        const isOwn = id === self;
        const speaker = now.current.people.find((one) => one.id === id);
        if (!isOwn && (!speaker || now.current.muted.includes(speaker.who))) return;
        const name = nameOf(isOwn ? now.current.appearance.name : speaker!.name);
        const key = addLine({ name, text, isOwn });
        const bubble = { key, id: isOwn ? SELF : id, name, text };
        setBubbles((before) => [...before.filter((one) => one.id !== bubble.id), bubble]);
        setTimeout(() => setBubbles((before) => before.filter((one) => one.key !== key)), STAYS + PER_LETTER * text.length);
      },
      onUnsaid: (why) => addLine({ name: null, text: UNSAID[why], isOwn: false }),
    });
    village.current = connected;
    return () => {
      village.current = null;
      connected.close();
      setConnection('off');
      setLines([]);
    };
  }, [isThere, scene]);

  useEffect(() => village.current?.level(level), [level]);

  return {
    connection, mayTalk, lines, bubbles, muted, village,
    people: people.map(({ id, who, name, level: reached }) => ({ id, who, name: name || NAMELESS, level: reached })),
    say: (text) => village.current?.say(text),
    mute: (who, isMuted) => {
      const list = [...muted.filter((one) => one !== who), ...(isMuted ? [who] : [])];
      saveMuted(list);
      setMuted(list);
      if (isMuted) setBubbles((before) => before.filter(({ id }) => people.find((one) => one.id === id)?.who !== who));
    },
  };
}
