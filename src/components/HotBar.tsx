import type { Slots } from '../data/inventory';
import { labelOf } from '../data/items';
import type { Sorting } from '../hooks/useSorting';
import { ItemSlot, sortable } from './ItemSlot';

interface HotBarProps {
  slots: Slots;
  hand: number | null;
  /** While the bag or the chest is open, a press moves things. Otherwise it takes them in the hand. */
  sorting: Sorting | null;
  /** The slot that the player should press now. */
  hint: number | null;
  onUse: (index: number) => void;
}

/** The five slots at the bottom of the screen. */
export function HotBar({ slots, hand, sorting, hint, onUse }: HotBarProps) {
  return (
    <div className={`hot-bar ${sorting ? 'sorting' : ''}`} role="group" aria-label="Bar bawah">
      {slots.map((stack, index) => {
        const at = { place: 'bar' as const, index };
        const held = hand === index;
        const { className, ...use } = sorting ? sortable(at, sorting) : { className: '', 'aria-pressed': held, onClick: () => onUse(index), ...(stack && { 'aria-label': `${held ? 'Lepas' : 'Pegang'} ${labelOf(stack.id)}` }) };
        return <ItemSlot key={index} at={at} stack={stack} {...use} className={`framed ${held ? 'held' : ''} ${hint === index ? 'hint' : ''} ${className}`}><kbd>{index + 1}</kbd></ItemSlot>;
      })}
    </div>
  );
}
