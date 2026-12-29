/** Whether this page is the whole page on a phone. The frame that it puts the game into, tablets and computers are not. */
export const isPhone = () => window.frameElement === null
  && window.matchMedia('(pointer: coarse)').matches
  && Math.min(window.screen.width, window.screen.height) <= 600;
