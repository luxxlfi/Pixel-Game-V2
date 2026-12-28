const ZOOM_KEY = 'pixel-world:zoom';

/** How large the world is drawn, from the widest view to the closest. 1 is the usual one: two steps go out from there, and two go in. */
export const ZOOMS = [0.64, 0.8, 1, 1.25, 1.6] as const;
const USUAL = ZOOMS.indexOf(1);

/** The step of ZOOMS in which the player saw the world last. */
export function loadZoom(): number {
  try {
    const step = JSON.parse(localStorage.getItem(ZOOM_KEY) ?? String(USUAL)) as unknown;
    return typeof step === 'number' && step in ZOOMS ? step : USUAL;
  } catch {
    return USUAL;
  }
}

export function saveZoom(step: number): void {
  try {
    localStorage.setItem(ZOOM_KEY, String(step));
  } catch {
    // Without storage the next visit starts with the usual view.
  }
}
