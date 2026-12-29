import type { Progress } from '../storage/progressStorage';
import { LANDS } from './farm';
import { ALL_PLACES, CARRIED, countItem, rodsIn } from './inventory';
import { FARM_TOOLS, FISH, isRod } from './items';
import { levelOf } from './level';
import type { WorldMap } from './world';

/** The places that the tutorial leads to. */
type Place = 'house' | 'pier' | 'wolf' | 'sign' | 'shed' | 'garden';

interface Lesson {
  /** What to do, for the note on the screen and the bubble above Blue's head. */
  goal: string;
  /** What Blue says about it. */
  says: string[];
  /** null: it can be done anywhere. */
  place: Place | null;
  /** Whether the player has just done it. */
  isDone: (now: Progress, before: Progress) => boolean;
}

const fishOf = (progress: Progress) => FISH.reduce((sum, { id }) => sum + countItem(progress, id, ALL_PLACES), 0);

/** Blue's first words, before the first lesson. He says "aku" and "kamu", and he never talks about levels. */
export const HELLO = [
  'Eh, kamu juga orang luar yang masuk dunia ini, ya?',
  'Akhirnya aku ada teman! Aku Blue, orang pertama yang nyasar ke sini.',
  'Sini, aku tunjukin beberapa hal biar kamu nggak bosan di sini.',
];

/** What Blue shows to a new player, one after the other. */
export const LESSONS: Lesson[] = [
  {
    goal: 'Ambil Pancing Kayu di rak dalam rumah',
    says: ['Pertama, ambil Pancing Kayu di rak dalam rumah kamu. Dekati pintunya, terus buka.'],
    place: 'house',
    isDone: (now) => rodsIn(now).length > 0,
  },
  {
    goal: 'Pegang pancingnya: tekan kotaknya di bar bawah',
    says: ['Nah, itu dia pancingnya! Sekarang tekan kotaknya di bar bawah, biar kamu pegang.'],
    place: null,
    isDone: ({ bar, hand }) => hand !== null && isRod(bar[hand]?.id ?? 'wood'),
  },
  {
    goal: 'Tangkap 1 ikan di kolam',
    says: ['Sip! Sekarang ke dermaga di kolam, terus tekan airnya buat lempar kail.', 'Pas ikannya nyambar, tekan waktu garisnya ada di hijau. Coba tangkap satu!'],
    place: 'pier',
    isDone: (now) => fishOf(now) > 0,
  },
  {
    goal: 'Kasih ikannya ke Serigala Putih di kampung',
    says: ['Mantap, dapat ikan! Bawa ke Serigala Putih di kampung. Ikutin aja jalan ke bawah.', 'Jangan takut, dia baik kok. Tiap dikasih ikan, dia ngasih kamu koin.'],
    place: 'wolf',
    isDone: (now, before) => fishOf(now) < fishOf(before) && now.coins > before.coins,
  },
  {
    goal: 'Pancing beberapa ikan lagi di kolam',
    says: ['Gampang, kan? Kamu pancing beberapa ikan dulu biar terbiasa, nanti aku kasih hadiah!'],
    place: 'pier',
    isDone: ({ xp }) => levelOf(xp) >= LANDS[0].needs,
  },
  {
    goal: 'Baca papan di halaman rumah, terus buka Kebun Tier 1',
    says: ['Wih, kamu udah jago mancing! Hadiah dari aku udah masuk, ya.', 'Sekarang baca papan di halaman rumah kamu, terus buka Kebun Tier 1.'],
    place: 'sign',
    isDone: ({ level }) => level >= LANDS[0].level,
  },
  {
    goal: 'Ambil cangkul sama penyiram di gudang',
    says: ['Kebunnya kebuka! Sekarang ambil cangkul sama penyiram di gudang di atas kebun.'],
    place: 'shed',
    isDone: (now) => FARM_TOOLS.every(({ id }) => countItem(now, id, CARRIED) > 0),
  },
  {
    goal: 'Cangkul 1 petak, tanam bibitnya, terus siram',
    says: ['Pegang cangkulnya buat nyangkul tanah, terus pegang bibitnya buat nanam.', 'Habis itu pegang penyiramnya, terus siram. Tanaman cuma tumbuh kalau tanahnya basah.'],
    place: 'garden',
    isDone: ({ farm }) => Object.values(farm).some(({ crop, wet }) => crop !== null && wet !== null),
  },
];
/** progress.tutorial of a player who has done or skipped them all. */
export const FINISHED = LESSONS.length;

/** What Blue calls while he walks ahead. */
export const FOLLOW = 'Sini, ikutin aku!';
export const GOODBYE = [
  'Keren! Udah, segitu dulu dari aku. Sisanya kamu pasti bisa sendiri.',
  'Kalau tanamannya udah gede, panen, terus jual ke Toko Sanverse di kampung.',
  'Aku nongkrong di kampung, ya. Mampir aja kalau mau ngobrol!',
];
export const SKIPPED = ['Oke, jelajahi sendiri aja dulu! Kalau butuh apa-apa, aku nongkrong di kampung.'];
/** What Blue says after the tutorial, one each time. */
export const TIPS = [
  'Makin bagus pancingnya, makin sering ikan langka nyambar. Serigala Putih jual, lho.',
  'Rajin-rajin nyiram, ya. Tanaman cuma tumbuh kalau tanahnya basah.',
  'Pohon pisang sama kelapa yang udah gede bisa ditebang. Kayunya laku di Pandai Besi.',
  'Tas kamu penuh? Simpan barangnya di kotak dalam rumah.',
  'Coba tekan bar EXP di kiri atas. Di situ kelihatan apa aja yang bakal kebuka.',
];

/** Goes on to the next lesson that the player has not done yet. */
export function follow(now: Progress, before: Progress): Progress {
  let step = now.tutorial;
  while (step < FINISHED && LESSONS[step].isDone(now, before)) step += 1;
  return step === now.tutorial ? now : { ...now, tutorial: step };
}

type Point = [number, number];
/** A spot on a map, and how high above it the arrow is. */
interface Target {
  at: Point;
  lift: number;
}
export interface GoalSpot extends Target {
  /** Where the arrow is once the player is in the house: the parts of its floor, and the thing in it. */
  indoors: (Target & { floor: WorldMap['houses'][number]['inside']; blue: Point }) | null;
  /** Where Blue leads the player. In front of a house he waits for the player to open the door, and then goes on to his place inside. */
  blue: Point;
}

const middleOf = ([left, top, width, height]: readonly number[]): Point => [left + width / 2, top + height / 2];

/** Where the player has to go for a lesson. On the other map, that is the road which leads there. */
export function goalOn(map: WorldMap, step: number): GoalSpot | null {
  const place = LESSONS[step]?.place;
  if (!place) return null;
  const { houses, actions, floating, gardens, exits } = map;
  const beside = ([x, y]: Point, right: number, down: number): Point => [Math.round(x + right), Math.round(y + down)];
  const house = place === 'house' ? houses[0] : place === 'shed' ? houses.find(({ look }) => look === 'shed') : null;
  const inside = actions.find(({ kind }) => kind === (place === 'house' ? 'rack' : 'shed'));
  if (house && inside) {
    const [left, top, width, height] = house.door;
    const at: Point = [left + width / 2, top + height];
    const thing = middleOf(inside.box);
    return { at, lift: place === 'house' ? 156 : 112, indoors: { at: thing, lift: 100, floor: house.inside, blue: place === 'house' ? beside(thing, -152, 62) : beside(thing, 128, 70) }, blue: beside(at, place === 'house' ? -62 : 84, 40) };
  }
  const jetty = place === 'pier' && floating.find(([name]) => name === 'jetty');
  if (jetty) return { at: [jetty[1], jetty[2] + 74], lift: 34, indoors: null, blue: [jetty[1] - 112, jetty[2] - 34] };
  const action = actions.find(({ kind, tier }) => (place === 'wolf' && kind === 'wolf') || (place === 'sign' && kind === 'land' && tier === 1));
  if (action) {
    const at = middleOf(action.box);
    return place === 'wolf' ? { at: [at[0] - 38, at[1] - 24], lift: 112, indoors: null, blue: beside(at, 178, 52) } : { at: [at[0], at[1] - 70], lift: 100, indoors: null, blue: beside(at, 92, 6) };
  }
  if (place === 'garden' && gardens[0]) {
    const [{ columns, rows }, [left, top]] = [LANDS[0], gardens[0]];
    return { at: [left + columns * 24, top + rows * 24], lift: 20, indoors: null, blue: [left + columns * 24 + 120, top + rows * 48 + 52] };
  }
  if (!exits.length) return null;
  const at = middleOf(exits[0].box);
  return { at, lift: 30, indoors: null, blue: beside(at, 78, at[1] < map.height / 2 ? 136 : -96) };
}
