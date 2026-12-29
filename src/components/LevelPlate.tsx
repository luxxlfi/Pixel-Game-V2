import { useEffect, useRef, useState } from 'react';
import { standing } from '../data/level';
import { XpBar } from './XpBar';

/** The level of the player beside the menu button. What the player just learned rises next to it. */
export function LevelPlate({ xp, onOpen }: { xp: number; onOpen: () => void }) {
  const { level, done, size } = standing(xp);
  const before = useRef(xp);
  const [gain, setGain] = useState({ count: 0, xp: 0 });
  useEffect(() => {
    const more = xp - before.current;
    before.current = xp;
    if (more > 0) setGain(({ count }) => ({ count: count + 1, xp: more }));
  }, [xp]);
  return (
    <button type="button" className="level-plate" aria-label={`Level ${level}, ${size === null ? 'paling tinggi' : `${done} dari ${size} EXP`}`} title="Level kamu" onClick={onOpen}>
      <XpBar xp={xp} />
      {gain.count > 0 && <b key={gain.count} className="xp-gain" aria-hidden="true">+{gain.xp} EXP</b>}
    </button>
  );
}
