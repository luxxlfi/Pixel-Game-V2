const MUTED_KEY = 'pixel-world:muted';
/** Whoever was muted before all of these can be heard again. */
const MOST = 200;

/** The marks of the accounts whose talk the player does not want to see. */
export function loadMuted(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(MUTED_KEY) ?? '[]') as unknown;
    return Array.isArray(list) ? list.filter((who): who is string => typeof who === 'string') : [];
  } catch {
    return [];
  }
}

export function saveMuted(list: string[]): void {
  try {
    localStorage.setItem(MUTED_KEY, JSON.stringify(list.slice(-MOST)));
  } catch { /* It lasts until the page is closed. */ }
}
