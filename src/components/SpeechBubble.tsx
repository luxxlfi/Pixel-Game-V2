import type { Ref } from 'react';

/** Puts the bubble above a head, in parts of the world from 0 to 1, and lets the player shine through. Called all the time, so it does not go through React. */
export function moveBubble(element: HTMLElement | null, x: number, y: number, inTheWay: boolean) {
  element?.classList.toggle('faint', inTheWay);
  element?.style.setProperty('--head-x', `${x * 100}%`);
  element?.style.setProperty('--head-y', `${y * 100}%`);
}

/** What somebody says when the player comes close. */
export function SpeechBubble({ name, text, ref }: { name: string; text: string; ref: Ref<HTMLDivElement> }) {
  return <div className="speech" role="status" ref={ref}><div className="speech-box"><b className="name-tag">{name}</b><p>{text}</p></div></div>;
}
