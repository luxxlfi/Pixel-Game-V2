import { takeLoginAnswer } from './account/loginAnswer';
import './phoneFrame.css';

/**
 * The game always lies on its side on a phone, also when the phone is held upright or does not turn its screen.
 * It runs in a frame, which an upright phone shows turned by a quarter. In there, sizes, styles and touches are those of a screen
 * on its side, and the game goes on when the phone is turned, because only the frame changes.
 */
export function showOnItsSide(root: HTMLElement) {
  const frame = document.createElement('iframe');
  frame.title = 'Sanverse';
  // Browsers do not like a page inside itself, so the address is a little different.
  const address = new URL(window.location.href);
  address.searchParams.set('layar', 'miring');
  frame.src = address.href;
  // Google leads back to this page, but the login goes on in the frame.
  takeLoginAnswer(window);
  frame.addEventListener('load', () => frame.contentWindow?.focus());
  root.append(frame);
}
