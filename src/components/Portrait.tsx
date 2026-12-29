import { useEffect, useState } from 'react';
import { spriteGroups, worldPictureUrl } from '../data/world';

const { people } = spriteGroups;
/** How much of them is in the picture, from the top down. */
const HEIGHT = { seller: 100, smith: 78 };

/** One picture of somebody, by its name in assets/world/people.json. */
function PersonPicture({ sprite, frame, height }: { sprite: keyof typeof people; frame: number; height?: number }) {
  const [x, y, width, whole] = people[sprite].frames[frame];
  return <span className="portrait-picture" aria-hidden="true" style={{ width, height: height ?? whole, backgroundImage: `url("${worldPictureUrl('people')}")`, backgroundPosition: `${-x}px ${-y}px` }} />;
}

/** Somebody from the village, who blinks now and then. */
export function Portrait({ person }: { person: keyof typeof HEIGHT }) {
  const [blinks, setBlinks] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setBlinks(!blinks), blinks ? 130 : 2600);
    return () => clearTimeout(timer);
  }, [blinks]);
  return <PersonPicture sprite={`${person}-front`} frame={blinks ? 2 : 0} height={HEIGHT[person]} />;
}

/** Blue's face, with the mouth open or closed. */
export const BluePortrait = ({ speaks }: { speaks: boolean }) => <PersonPicture sprite="blue-portrait" frame={speaks ? 1 : 0} />;
