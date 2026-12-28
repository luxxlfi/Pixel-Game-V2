import { useEffect, useState } from 'react';
import { spriteGroups, worldPictureUrl } from '../data/world';

const { people } = spriteGroups;
/** How much of them is in the picture, from the top down. */
const HEIGHT = { seller: 100, smith: 78 };

/** Somebody from the village, who blinks now and then. */
export function Portrait({ person }: { person: keyof typeof HEIGHT }) {
  const [blinks, setBlinks] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setBlinks(!blinks), blinks ? 130 : 2600);
    return () => clearTimeout(timer);
  }, [blinks]);
  const [x, y, width] = people[`${person}-front`].frames[blinks ? 2 : 0];
  return <span className="portrait-picture" aria-hidden="true" style={{ width, height: HEIGHT[person], backgroundImage: `url("${worldPictureUrl('people')}")`, backgroundPosition: `${-x}px ${-y}px` }} />;
}
