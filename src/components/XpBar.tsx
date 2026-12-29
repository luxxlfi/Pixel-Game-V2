import { standing } from '../data/level';

const inWords = (xp: number) => xp.toLocaleString('id-ID');

/** The badge with the level of the player, and how much experience there is until the next one. */
export function XpBar({ xp }: { xp: number }) {
  const { level, done, size } = standing(xp);
  return (
    <>
      <b className="level-badge">{level}</b>
      <span className="xp">
        <span><b>EXP</b>{size === null ? 'MAX' : `${inWords(done)}/${inWords(size)}`}</span>
        <span className="xp-bar"><i style={{ width: `${size === null ? 100 : (done / size) * 100}%` }} /></span>
      </span>
    </>
  );
}
