import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { accepts, CARRIED, isSameSlot, SLOT_COUNT, TOOLS_FIRST, type Place, type SlotRef, type Stack, type Store } from '../data/inventory';
import { isCrop } from '../data/farm';
import type { ItemId } from '../data/items';
import type { Progress } from '../storage/progressStorage';
import type { ProgressActions } from './useProgress';

/** Pixels that a finger or the mouse has to move before a press becomes a drag. */
const DRAG = 8;

export interface Sorting {
  /** The slot that was pressed first: the next press says where its things go. */
  chosen: SlotRef | null;
  chosenStack: Stack | null;
  /** The slot from which something is being dragged. */
  dragged: SlotRef | null;
  /** What hangs on the pointer, and where that is on the screen. */
  ghost: { id: ItemId; x: number; y: number } | null;
  press: (slot: SlotRef) => void;
  grab: (slot: SlotRef, event: PointerEvent) => void;
  /** Where the things in a slot go without choosing a place: from the bag to the bar and back, or in and out of a chest, the rack or the shed. */
  shortcut: (slot: SlotRef) => Place[];
  /** Whether that place does not take what lies in the slot. */
  unfit: (slot: SlotRef) => boolean;
  clear: () => void;
}

const slotAt = (x: number, y: number): SlotRef | null => {
  const [place, index] = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot]')?.dataset.slot?.split(':') ?? [];
  return place && place in SLOT_COUNT ? { place: place as Place, index: Number(index) } : null;
};

/** Moving things between slots: press one and then the other, press the same one twice, or drag. store: what is open in the house or the shed. */
export function useSorting(progress: Progress, actions: ProgressActions, store: Store | null): Sorting {
  const [choice, setChoice] = useState<SlotRef | null>(null);
  const [drag, setDrag] = useState<{ from: SlotRef; x: number; y: number } | null>(null);
  /** The browser reports a click right after a drag as well, which does not count. */
  const wasDragged = useRef(false);
  const stop = useRef(() => {});
  useEffect(() => () => stop.current(), []);

  const stackIn = ({ place, index }: SlotRef) => progress[place][index];
  const chosen = choice && stackIn(choice) ? choice : null;
  const shortcut = (slot: SlotRef): Place[] => {
    const { place } = slot;
    // Tools and seeds from the shed are for the hand, the harvest is not.
    if (place === 'rack' || (place === 'shed' && !isCrop(stackIn(slot)?.id))) return TOOLS_FIRST;
    if (place !== 'bag' && place !== 'bar') return CARRIED;
    return store ? [store] : place === 'bag' ? ['bar'] : ['bag'];
  };
  const unfit = (slot: SlotRef) => {
    const stack = stackIn(slot);
    return stack !== null && !accepts(shortcut(slot)[0], stack.id);
  };

  const press = (slot: SlotRef) => {
    if (wasDragged.current) return;
    if (chosen && isSameSlot(chosen, slot)) actions.send(slot, shortcut(slot));
    else if (chosen) actions.move(chosen, slot);
    setChoice(!chosen && stackIn(slot) ? slot : null);
  };

  const grab = (from: SlotRef, event: PointerEvent) => {
    wasDragged.current = false;
    if (event.button !== 0 || !stackIn(from)) return;
    stop.current();
    const { pointerId, clientX, clientY } = event;
    const move = (now: globalThis.PointerEvent) => {
      if (now.pointerId !== pointerId || (!wasDragged.current && Math.hypot(now.clientX - clientX, now.clientY - clientY) < DRAG)) return;
      wasDragged.current = true;
      setDrag({ from, x: now.clientX, y: now.clientY });
    };
    const drop = (now: globalThis.PointerEvent) => {
      if (now.pointerId !== pointerId) return;
      stop.current();
      const to = now.type === 'pointerup' && wasDragged.current ? slotAt(now.clientX, now.clientY) : null;
      if (to) actions.move(from, to);
      if (!wasDragged.current) return;
      setChoice(null);
      setTimeout(() => { wasDragged.current = false; });
    };
    stop.current = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
      setDrag(null);
      stop.current = () => {};
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
  };

  const inDrag = drag && stackIn(drag.from);
  return {
    chosen,
    chosenStack: chosen && stackIn(chosen),
    dragged: inDrag ? drag.from : null,
    ghost: inDrag ? { id: inDrag.id, x: drag.x, y: drag.y } : null,
    press,
    grab,
    shortcut,
    unfit,
    clear: () => {
      stop.current();
      setChoice(null);
    },
  };
}
