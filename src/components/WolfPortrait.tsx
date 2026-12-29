import { useEffect, useState } from 'react';
import { coinText } from '../data/coins';
import { itemPictureUrl, type FishId } from '../data/items';
import { spriteGroups, worldPictureUrl } from '../data/world';
import { PixelIcon } from './PixelIcon';

/** What the wolf was given last. count goes up with every meal. */
export interface Meal {
  count: number;
  fish: FishId;
  coins: number;
}

/** Room around the foot of the wolf: to the left, to the right, and up. */
const [LEFT, RIGHT, UP] = [48, 30, 100];
/** How often it wags its tail happily before it is calm again. */
const WAGS = 8;
const { wolf: pictures } = spriteGroups;

/** The wolf in its panel: it eats what it gets, and is happy about it. */
export function WolfPortrait({ meal }: { meal: Meal | null }) {
  const [{ mood, step }, setPose] = useState({ mood: 'wolf', step: 0 });
  const { frames, foot, rate = 6 } = pictures[mood];

  useEffect(() => {
    if (meal) setPose({ mood: 'wolf-eat', step: 0 });
  }, [meal]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (mood === 'wolf-eat' && step + 1 === frames.length) setPose({ mood: 'wolf-happy', step: 0 });
      else if (mood === 'wolf-happy' && step + 1 === frames.length * WAGS) setPose({ mood: 'wolf', step: 0 });
      else setPose({ mood, step: step + 1 });
    }, 1000 / rate);
    return () => clearTimeout(timer);
  }, [mood, step, frames.length, rate]);

  const [x, y, width, height] = frames[step % frames.length];
  return (
    <div className="wolf-portrait" style={{ width: LEFT + RIGHT, height: UP }} aria-hidden="true">
      <span style={{ left: LEFT - foot[0], top: UP - foot[1], width, height, backgroundImage: `url("${worldPictureUrl('wolf')}")`, backgroundPosition: `${-x}px ${-y}px` }} />
      {meal && <img key={`fish-${meal.count}`} className="wolf-snack" src={itemPictureUrl(meal.fish)} alt="" />}
      {meal && <b key={`coins-${meal.count}`} className="wolf-reward">+{coinText(meal.coins)}<PixelIcon name="coin" /></b>}
    </div>
  );
}
