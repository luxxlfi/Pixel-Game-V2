import { createClient, isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';
import { SERVER } from '../data/server';

export type Server = SupabaseClient;
export { isAuthRetryableFetchError };

/** Browsers finish requests up to this size also when the page is closed at once. */
const LAST_WORDS = 60_000;

export const createServer = (): Server => createClient(SERVER.url, SERVER.key, {
  // The answer of the login is read in account.ts: on a phone it arrives at the page around the game.
  auth: { flowType: 'pkce', detectSessionInUrl: false },
  global: {
    fetch: (input, init) => fetch(input, { ...init, keepalive: document.hidden && typeof init?.body === 'string' && init.body.length < LAST_WORDS }),
  },
});
