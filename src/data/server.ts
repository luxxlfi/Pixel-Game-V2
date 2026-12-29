/**
 * The Supabase project that keeps the progress of players who log in. Both values are meant to be public: they are in every copy of the game,
 * and the rules in supabase/setup.sql decide what somebody can do with them. Secret keys and the password of the database never belong in here.
 * Without them, the game has no login and keeps everything in the browser.
 */
const PROJECT_URL = 'https://kvlrnrlkjhkzmmejcike.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_4dZinuwoVZ6sqg1EOdWNwg_5UDpCY3-';

/** The tests build the game with an address of their own. */
export const SERVER = {
  url: (import.meta.env.VITE_SUPABASE_URL as string | undefined) || PROJECT_URL,
  key: (import.meta.env.VITE_SUPABASE_KEY as string | undefined) || PUBLISHABLE_KEY,
};
