import { FINISHED, LESSONS } from '../data/tutorial';
import { PixelIcon } from './PixelIcon';

/** What the player has to do next in the tutorial. A press calls Blue, who tells it again. */
export function GoalNote({ lesson, onAsk }: { lesson: number; onAsk: () => void }) {
  return (
    <button type="button" className="goal-note" key={lesson} title="Tanya Blue lagi" onClick={onAsk}>
      <PixelIcon name="flag" />
      <span><small>Tutorial {lesson + 1}/{FINISHED}</small>{LESSONS[lesson].goal}</span>
    </button>
  );
}
