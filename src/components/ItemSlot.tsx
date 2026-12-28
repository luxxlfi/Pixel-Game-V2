import type { ButtonHTMLAttributes, PointerEvent } from 'react';
import { isSameSlot, type Slots, type Place, type SlotRef, type Stack } from '../data/inventory';
import { itemPictureUrl, labelOf } from '../data/items';
import type { Sorting } from '../hooks/useSorting';

export const PLACE_NAMES: Record<Place, string> = { bag: 'Tas', bar: 'Bar bawah', chest: 'Kotak', chest2: 'Kotak kedua', rack: 'Rak' };

interface ItemSlotProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  at: SlotRef;
  stack: Stack | null;
}

/** One place for one kind of item, with how many there are. */
export function ItemSlot({ at, stack, className = '', children, ...button }: ItemSlotProps) {
  const label = stack ? `${labelOf(stack.id)}${stack.count > 1 ? ` ${stack.count}` : ''}` : 'kosong';
  return (
    <button type="button" className={`slot-box ${className}`} data-slot={`${at.place}:${at.index}`} data-item={stack?.id} aria-label={`${PLACE_NAMES[at.place]} ${at.index + 1}: ${label}`} title={stack ? labelOf(stack.id) : undefined} {...button}>
      {stack && <img src={itemPictureUrl(stack.id)} alt="" draggable={false} />}
      {stack && stack.count > 1 && <b className="count">{stack.count}</b>}
      {children}
    </button>
  );
}

/** What a slot needs so that its things can be moved. */
export const sortable = (slot: SlotRef, { chosen, dragged, press, grab, unfit }: Sorting) => ({
  className: [isSameSlot(chosen, slot) && 'chosen', isSameSlot(dragged, slot) && 'dragged', unfit(slot) && 'unfit'].filter(Boolean).join(' '),
  'aria-pressed': isSameSlot(chosen, slot),
  onClick: () => press(slot),
  onPointerDown: (event: PointerEvent) => grab(slot, event),
});

interface SlotGridProps {
  place: Place;
  slots: Slots;
  sorting: Sorting;
}

export function SlotGrid({ place, slots, sorting }: SlotGridProps) {
  return (
    <div className={`slot-grid ${place}`} role="group" aria-label={PLACE_NAMES[place]}>
      {slots.map((stack, index) => {
        const { className, ...use } = sortable({ place, index }, sorting);
        return <ItemSlot key={index} at={{ place, index }} stack={stack} {...use} className={`${place === 'rack' ? 'framed' : ''} ${className}`} />;
      })}
    </div>
  );
}
