import type { PointerEvent } from 'react';

interface WalkPadProps {
  /** -1, 0 or 1 to the right and down. Both are 0 when the player lets go. */
  onWalk: (x: number, y: number) => void;
}

/** Arrows for touch screens. A finger can slide from one direction to the next without letting go. */
export function WalkPad({ onWalk }: WalkPadProps) {
  const steer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = ((event.clientY - box.top) / box.height) * 2 - 1;
    if (Math.hypot(x, y) < 0.2) return onWalk(0, 0);
    const turn = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * (Math.PI / 4);
    onWalk(Math.round(Math.cos(turn)), Math.round(Math.sin(turn)));
  };
  const stop = () => onWalk(0, 0);
  return (
    <div
      className="walk-pad"
      role="group"
      aria-label="Tombol jalan"
      onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); steer(event); }}
      onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) steer(event); }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onContextMenu={(event) => event.preventDefault()}
    >
      {['up', 'right', 'down', 'left'].map((side) => <span key={side} className={`walk-arrow ${side}`} aria-hidden="true" />)}
    </div>
  );
}
