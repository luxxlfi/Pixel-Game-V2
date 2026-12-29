import { isPhone } from './isPhone';

const root = document.getElementById('root');
if (!root) throw new Error('Root element was not found.');

// Only one of the two is loaded: on a phone, the game itself starts in the frame.
if (isPhone()) void import('./phoneFrame').then(({ showOnItsSide }) => showOnItsSide(root));
else void import('./start').then(({ startGame }) => startGame(root));
