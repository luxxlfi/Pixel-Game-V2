/** Letters that people write in another way to get past a list. */
const DISGUISES: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
/** Hidden wherever they are in a word, and only if they are the whole word. */
const ANYWHERE = ['anjing', 'bangsat', 'bajingan', 'kontol', 'ngentot', 'jembut', 'goblok', 'tolol', 'jancok', 'jancuk', 'bokep', 'colmek', 'pelacur', 'fuck', 'bitch', 'porn', 'nigger', 'nigga', 'faggot'];
const WHOLE = ['memek', 'pepek', 'perek', 'lonte', 'entot', 'sange', 'ngewe', 'shit', 'cunt', 'rape', 'slut', 'whore'];

/** The letters of a word, each of them as often as somebody likes. */
const stretched = (word: string) => word.replace(/(.)\1/g, '$1{2,}').replace(/[a-z](?!\{)/g, '$&+');
const BAD = new RegExp(`${ANYWHERE.map(stretched).join('|')}|^(?:${WHOLE.map(stretched).join('|')})$`);
const LINK = /(?:https?:\/\/|www\.)\S+|\b[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|id|io|me|gg|ly|co|xyz|link|site|online|app|dev|info|tv|to)\b\S*/giu;
/** Long enough for the number of a phone, also with spaces or dashes in it. */
const PHONE = /\+?\d(?:[\s().-]*\d){7,}/g;
const HIDDEN = '***';

const plain = (word: string) => [...word.normalize('NFKD').toLowerCase()].map((letter) => DISGUISES[letter] ?? letter).join('').replace(/[^a-z]/g, '');

/** In one line, without what cannot be seen, and not longer than this. */
const inOneLine = (value: unknown, longest: number) => (typeof value === 'string' ? [...value.slice(0, longest * 8).replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim()].slice(0, longest).join('').trim() : '');
const withoutBadWords = (text: string) => text.split(' ').map((word) => (BAD.test(plain(word)) ? HIDDEN : word)).join(' ');

/** What everybody gets to read. Links and the numbers of phones are hidden, too: nobody should be led away from the game. */
export const tidyTalk = (value: unknown, longest: number) => withoutBadWords(inOneLine(value, longest).replace(LINK, HIDDEN).replace(PHONE, HIDDEN));

/** Empty for a name that nobody has to read. */
export function tidyName(value: unknown, longest: number): string {
  const name = inOneLine(value, longest);
  return BAD.test(plain(name)) || tidyTalk(name, longest) !== name ? '' : name;
}
