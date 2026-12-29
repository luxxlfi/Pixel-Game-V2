import { lazy, type PointerEvent, Suspense, useEffect, useLayoutEffect, useRef, useState, type WheelEvent } from 'react';
import Phaser from 'phaser';
import bagUrl from '../../assets/ui/panels/bag.png';
import coinUrl from '../../assets/ui/panels/coin.png';
import { CharacterPreviewScene } from '../game/CharacterPreviewScene';
import { WorldScene, type FarmAction, type WorldSpot } from '../game/WorldScene';
import type { FishingStage } from '../game/Fishing';
import { GREETINGS, type Speaker } from '../data/greetings';
import { FINISHED, FOLLOW, goalOn, GOODBYE, HELLO, LESSONS, SKIPPED, TIPS } from '../data/tutorial';
import { coinText } from '../data/coins';
import { cropOfSeed, deedFor, getCrop, getLand, grown, isSeed, isWork, secondsLeft, type Tier, type Work } from '../data/farm';
import { CAN_SIZE, FARM_TOOLS, FIRST_AXE, FISH, getFish, isAxe, isRod, itemPictureUrl, labelOf, type AxeId, type FarmToolId, type FishId, type ItemId } from '../data/items';
import { levelOf } from '../data/level';
import { ALL_PLACES, axesIn, CHESTS, countItem, hasRoom, rodsIn, type Chest } from '../data/inventory';
import { STONE_HOUSE } from '../data/house';
import type { MapName, WorldAction, WorldMap } from '../data/world';
import { canCarryAnyFish, canCarryWood, canHarvest, woodFor, heldItem, heldRod, type ProgressActions } from '../hooks/useProgress';
import { useSorting } from '../hooks/useSorting';
import { useVillage } from '../hooks/useVillage';
import type { EffectName } from '../audio/effects';
import { playSound } from '../audio/sound';
import type { Progress } from '../storage/progressStorage';
import { loadZoom, saveZoom, ZOOMS } from '../storage/zoomStorage';
import type { CharacterAppearance } from '../types/character';
import { BagPanel } from './BagPanel';
import { Chat } from './Chat';
import { ChestPanel } from './ChestPanel';
import { FishingGame } from './FishingGame';
import { GoalNote } from './GoalNote';
import { GuidePanel } from './GuidePanel';
import { HotBar } from './HotBar';
import { HousePanel } from './HousePanel';
import { CanWater } from './ItemSlot';
import { LandPanel } from './LandPanel';
import { LevelPanel } from './LevelPanel';
import { LevelPlate } from './LevelPlate';
import { LevelUp } from './LevelUp';
import { MiniMap, moveMiniMap, placePeople } from './MiniMap';
import { ChatBubble, PersonCard } from './People';
import { PixelIcon } from './PixelIcon';
import { RackPanel } from './RackPanel';
import { SettingsPanel } from './SettingsPanel';
import { ShopPanel } from './ShopPanel';
import { SmithPanel } from './SmithPanel';
import { moveBubble, SpeechBubble } from './SpeechBubble';
import { TalkBox } from './TalkBox';
import { WolfPanel } from './WolfPanel';
import { WalkPad } from './WalkPad';
import { WorldMenu } from './WorldMenu';

/** Free coins and the like, only while the game runs with "npm run dev". A build for players leaves it out. */
const TestPanel = import.meta.env.DEV ? lazy(() => import('./TestPanel')) : null;

/** Keys by their place on the keyboard, with the way they lead: right and down are 1. */
const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};

/** Milliseconds that a message stays. */
const MESSAGE = 3600;
/** Milliseconds that the news of a new level stays. */
const LEVEL_UP = 5500;

/** Milliseconds until Blue comes to a new player, and after something that he asked for. */
const [FIRST_VISIT, VISIT] = [900, 700];
/** Milliseconds that he needs until he speaks: the first time, he waves before. */
const WAVES = 1500;

/** Milliseconds in which the second press has to come that pulls out a plant. */
const SURE = 3000;

/** How far a wheel has to turn for one step of the zoom, in pixels of the screen: a notch of a mouse. Touchpads send many small turns. */
const NOTCH = 90;
/** Milliseconds after which a wheel starts again. */
const WHEEL_PAUSE = 250;

const WORK_SOUNDS: Record<Work, EffectName> = { till: 'dig', plant: 'plant', water: 'water', harvest: 'catch' };

interface Talk {
  lines: string[];
  /** Milliseconds until Blue begins. */
  delay: number;
}

interface Message {
  text: string;
  picture?: ItemId;
}

interface WorldScreenProps {
  appearance: CharacterAppearance;
  /** Where the player was when it left the world, or null for the first visit. */
  spot: WorldSpot | null;
  onSpotChange: (spot: WorldSpot) => void;
  progress: Progress;
  actions: ProgressActions;
  /** Called when the player goes back to the start menu. */
  onTitle: () => void;
  /** Called when the player opens the wardrobe to change clothes. */
  onWardrobe: () => void;
}

export default function WorldScreen({ appearance, spot, progress, actions, onSpotChange, onTitle, onWardrobe }: WorldScreenProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<WorldScene | null>(null);
  // The world is built once, with what it is given at that moment.
  const entry = useRef({ appearance, spot, plotLevel: progress.level, houseLevel: progress.house, lesson: progress.tutorial, meetsBlue: progress.tutorial === 0 && spot === null, onSpotChange });
  const [ready, setReady] = useState(false);
  // Whoever comes back knows how to walk.
  const [walked, setWalked] = useState(spot !== null);
  const [notice, setNotice] = useState<string | null>(null);
  const [action, setAction] = useState<WorldAction | FarmAction | null>(null);
  const [panel, setPanel] = useState<'bag' | 'wolf' | 'rack' | 'chest' | 'shed' | 'land' | 'house' | 'shop' | 'smith' | 'level' | 'menu' | 'guide' | 'settings' | 'test' | null>(null);
  const [fishing, setFishing] = useState<{ stage: FishingStage; fish: FishId | null }>({ stage: 'ready', fish: null });
  const [message, setMessage] = useState<Message | null>(null);
  /** What Blue is saying. */
  const [talk, setTalk] = useState<Talk | null>(null);
  /** The lesson that Blue explained last. Whoever comes back finds him at the next goal. */
  const told = useRef(entry.current.meetsBlue ? -1 : progress.tutorial);
  const tip = useRef(0);
  /** Counts how often Blue could not come. */
  const [missed, setMissed] = useState(0);
  const [speaker, setSpeaker] = useState<{ who: Speaker; visit: number; leads: boolean } | null>(null);
  const visits = useRef<Partial<Record<Speaker, number>>>({});
  const bubbleRef = useRef<HTMLDivElement>(null);
  /** Where the head of the speaker is right now. */
  const headRef = useRef<[number, number, boolean]>([0.5, 0.5, false]);
  /** The levels between which the player just rose. */
  const [rise, setRise] = useState<{ from: number; to: number } | null>(null);
  /** The garden that the open sign sells. */
  const [landTier, setLandTier] = useState<Tier>(1);
  const [chosenChest, setChosenChest] = useState<Chest>('chest');
  /** The bed whose plant goes out with the next press. */
  const [pulling, setPulling] = useState<string | null>(null);
  const [miniature, setMiniature] = useState<{ name: MapName; map: WorldMap; picture: string } | null>(null);
  const [zoom, setZoom] = useState(loadZoom);
  /** For the world, which is only built once. */
  const zoomRef = useRef(zoom);
  /** Where the map already fills the screen, every zoom below this looks the same. */
  const [leastZoom, setLeastZoom] = useState(0);
  const fitRef = useRef(() => {});
  const wheel = useRef({ turned: 0, at: 0 });
  const miniMapRef = useRef<HTMLElement>(null);
  /** Where the player is right now. */
  const placeRef = useRef({ x: 0, y: 0 });
  const { bar, hand, rack, farm, level, house, water, xp, tutorial: lesson } = progress;
  useLayoutEffect(() => moveMiniMap(miniMapRef.current, placeRef.current), [miniature, ready, lesson, talk]);
  const playerLevel = levelOf(xp);
  const [rods, holding, rod] = [rodsIn(progress), heldItem(progress), heldRod(progress)];
  /** The first axe: with the player, or not taken yet. Else it lies in the chest. */
  const [axeCarried, axeAtHome] = [countItem(progress, FIRST_AXE) > 0, countItem(progress, FIRST_AXE, ALL_PLACES) === 0];
  const chest = house > 1 ? chosenChest : 'chest';
  const store = panel === 'chest' ? chest : panel === 'rack' || panel === 'shed' ? panel : null;
  /** Something with slots is open, and things can be moved, also in the bar. */
  const sortingOpen = panel === 'bag' || store !== null;
  const sorting = useSorting(progress, actions, store);
  const isInVillage = ready && miniature?.name === 'village';
  const { village, ...life } = useVillage(isInVillage, appearance, playerLevel, sceneRef);
  const [chatting, setChatting] = useState(false);
  /** The person whose name the player wants to know. */
  const [person, setPerson] = useState<string | null>(null);
  const neighbour = life.people.find(({ id }) => id === person);

  const noCast = useRef((_reason: 'no-rod' | 'far' | 'full' | 'far-cell') => {});
  noCast.current = (reason) => {
    const inBar = bar.findIndex((stack) => stack !== null && isRod(stack.id));
    const noRod = inBar >= 0 ? `Pegang pancingnya dulu: tekan kotak ${inBar + 1} di bawah.` : rods.length ? 'Pancingnya masih di tas. Pindahin dulu ke bar bawah.' : 'Kamu nggak bawa pancing. Ambil dulu di rak dalam rumah.';
    setMessage({ text: { far: 'Kejauhan. Dekati airnya dulu.', 'far-cell': 'Kejauhan. Dekati tanahnya dulu.', full: 'Tas sama bar kamu penuh. Kasih makan serigala di pasar kampung, atau simpan di kotak dalam rumah.', 'no-rod': noRod }[reason] });
  };

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), MESSAGE);
    return () => clearTimeout(timer);
  }, [message]);

  const reached = useRef(playerLevel);
  useEffect(() => {
    const from = reached.current;
    reached.current = playerLevel;
    if (playerLevel <= from) return;
    playSound('level');
    setRise({ from, to: playerLevel });
  }, [playerLevel]);
  useEffect(() => {
    if (!rise) return;
    const timer = setTimeout(() => setRise(null), LEVEL_UP);
    return () => clearTimeout(timer);
  }, [rise]);
  // It does not cover what the player opens.
  useEffect(() => {
    if (panel) setRise(null);
  }, [panel]);

  useEffect(() => {
    if (!pulling) return;
    const timer = setTimeout(() => setPulling(null), SURE);
    return () => clearTimeout(timer);
  }, [pulling]);

  /** Says how the player gets this tool into the hand. */
  const askFor = (tool: FarmToolId, name: string) => {
    const inBar = bar.findIndex((stack) => stack?.id === tool);
    const text = inBar >= 0 ? `Pegang ${name}nya dulu: tekan kotak ${inBar + 1} di bawah.` : countItem(progress, tool) ? `${labelOf(tool)}nya masih di tas. Pindahin dulu ke bar bawah.` : `Butuh ${name}. Ambil dulu di ${countItem(progress, tool, ['shed']) ? 'gudang di atas kebun' : 'kotak dalam rumah'}.`;
    setMessage({ text, picture: tool });
  };
  const DRY: Message = { text: 'Airnya habis! Bawa penyiramnya ke kolam, terus tekan airnya buat ngisi.', picture: 'watering-can' };
  /** Fills the watering can in the hand of a player beside the water. */
  const fill = () => {
    if (water >= CAN_SIZE) return setMessage({ text: 'Penyiramnya masih penuh.', picture: 'watering-can' });
    sceneRef.current?.fill(() => {
      playSound('splash');
      actions.fillCan();
      setMessage({ text: `Penyiramnya penuh! Cukup buat ${CAN_SIZE} kali siram.`, picture: 'watering-can' });
    });
  };
  const fillRef = useRef(fill);
  fillRef.current = fill;

  /** Works on a bed of a garden, or tells why that does not go. */
  const work = (cell: string) => {
    // What the player holds can have changed since the button came up.
    const deed = deedFor(farm, cell, holding, water, canHarvest(progress), Date.now());
    const patch = farm[cell] && grown(farm[cell], Date.now());
    if (isWork(deed)) {
      sceneRef.current?.work(deed, cell, patch?.crop ?? null, () => {
        playSound(WORK_SOUNDS[deed]);
        actions.work(cell);
        if (deed === 'water' && water === 1) setMessage(DRY);
      });
      return;
    }
    const left = patch ? secondsLeft(patch, Date.now()) : null;
    if (deed === 'growing' && patch?.crop && left !== null) setMessage({ text: `${getCrop(patch.crop).label} lagi tumbuh, tunggu ${left >= 60 ? `${Math.ceil(left / 60)} menit` : `${Math.ceil(left)} detik`} lagi.` });
    if (deed === 'other-tier' && isSeed(holding)) {
      const { label, tier } = cropOfSeed(holding);
      const land = getLand(tier);
      setMessage({ text: `${label} itu tanaman tier ${tier}. Tanam di ${land.label}${level < land.level ? ', lahannya belum kamu buka' : ''}.`, picture: holding });
    }
    if (deed === 'no-hoe') askFor('hoe', 'cangkul');
    if (deed === 'no-can') askFor('watering-can', 'penyiram');
    if (deed === 'dry-can') setMessage(DRY);
    if (deed === 'full') setMessage({ text: 'Tas sama bar kamu penuh. Jual panennya di Toko Sanverse, atau simpan di kotak dalam rumah.' });
    if (deed === 'no-seed') {
      const inBar = bar.findIndex((stack) => stack !== null && isSeed(stack.id));
      setMessage({ text: inBar >= 0 ? `Pegang bibitnya dulu: tekan kotak ${inBar + 1} di bawah.` : progress.bag.some((stack) => stack !== null && isSeed(stack.id)) ? 'Bibitnya masih di tas. Pindahin dulu ke bar bawah.' : 'Kamu belum punya bibit. Beli di Toko Sanverse di kampung.' });
    }
  };
  /** One swing at a tree, or why that does not go. */
  const chop = (cell: string) => {
    if (holding === null || !isAxe(holding)) {
      const inBar = bar.findIndex((stack) => stack !== null && isAxe(stack.id));
      setMessage({ text: inBar >= 0 ? `Pegang kapaknya dulu: tekan kotak ${inBar + 1} di bawah.` : axesIn(progress).length ? 'Kapaknya masih di tas. Pindahin dulu ke bar bawah.' : `Butuh kapak buat nebang. Ambil dulu di ${axeAtHome ? 'tunggul depan rumah' : 'kotak dalam rumah'}.`, picture: FIRST_AXE });
    } else if (!canCarryWood(progress, woodFor(farm, cell, holding, Date.now()))) setMessage({ text: 'Tas sama bar kamu penuh. Jual kayunya ke Pandai Besi di kampung, atau simpan di kotak dalam rumah.' });
    else sceneRef.current?.chop(cell);
  };
  const felled = useRef((_cell: string, _axe: AxeId) => {});
  felled.current = (cell, axe) => {
    const wood = woodFor(farm, cell, axe, Date.now());
    playSound('fall');
    actions.fell(cell, axe);
    setMessage({ text: `Pohonnya tumbang! Dapat ${wood} ${labelOf('wood')}.`, picture: 'wood' });
  };
  const useAxeBlock = () => {
    if (axeCarried) {
      playSound('chop');
      actions.returnAxe();
    } else if (!hasRoom(progress, FIRST_AXE)) setMessage({ text: 'Tas sama bar kamu penuh.' });
    else {
      playSound('open');
      actions.takeAxe();
      setMessage({ text: `Dapat ${labelOf(FIRST_AXE)}! Buat nebang pohon di Kebun Tier 3.`, picture: FIRST_AXE });
    }
  };
  const workRef = useRef(work);
  workRef.current = work;

  const learning = lesson < FINISHED;
  const chat = () => {
    sceneRef.current?.holdBlue();
    setTalk({ lines: learning ? LESSONS[lesson].says : [TIPS[tip.current % TIPS.length]], delay: 0 });
    if (learning) told.current = lesson;
    else tip.current += 1;
  };
  const endTalk = () => {
    setTalk(null);
    sceneRef.current?.sendBlue();
  };
  const skipTutorial = () => {
    told.current = FINISHED;
    actions.skipTutorial();
    setTalk({ lines: SKIPPED, delay: 0 });
  };
  /** Blue comes with the next lesson as soon as nothing else happens. */
  const isFree = ready && panel === null && talk === null && fishing.stage === 'ready';
  /** Blue is beside the player and tells what comes next. If the player is busy by now, he comes again later. */
  const tell = useRef(() => {});
  tell.current = () => {
    if (!isFree || told.current === lesson) return;
    const isFirst = told.current < 0;
    const says = learning ? LESSONS[lesson].says : GOODBYE;
    setTalk({ lines: isFirst ? [...HELLO, ...says] : says, delay: isFirst ? WAVES : 0 });
    told.current = lesson;
  };
  const nextTalk = useRef(() => {});
  nextTalk.current = () => {
    if (!sceneRef.current?.callBlue()) setMissed(missed + 1);
    else if (told.current < 0) {
      playSound('poof');
      tell.current();
    }
  };
  useEffect(() => {
    if (!isFree || told.current === lesson) return;
    const timer = setTimeout(() => nextTalk.current(), told.current < 0 ? FIRST_VISIT : VISIT);
    return () => clearTimeout(timer);
  }, [isFree, lesson, missed]);

  const act = () => {
    if (fishing.stage === 'waiting') sceneRef.current?.reelIn();
    // With the line out, there is nothing else to do.
    else if (fishing.stage !== 'ready') return;
    else if (action?.kind === 'door') {
      playSound('door');
      sceneRef.current?.openDoor();
    } else if (action?.kind === 'wardrobe') {
      playSound('door');
      onWardrobe();
    } else if (action?.kind === 'axe') {
      if (axeCarried || axeAtHome) useAxeBlock();
    } else if (action?.kind === 'rack' || action?.kind === 'chest' || action?.kind === 'shed' || action?.kind === 'wolf' || action?.kind === 'land' || action?.kind === 'house' || action?.kind === 'shop' || action?.kind === 'smith') {
      playSound(action.kind === 'chest' || action.kind === 'shed' ? 'door' : 'open');
      if (action.kind === 'land') setLandTier(action.tier ?? 1);
      setPanel(action.kind);
    } else if (action?.kind === 'blue') chat();
    else if (action?.kind === 'fill') fill();
    else if (action?.kind === 'farm') work(action.cell);
  };
  /** The line is out and something happens on it: the rod stays in the hand and the bag stays closed. */
  const engaged = fishing.stage === 'casting' || fishing.stage === 'bite';
  /** Takes what lies in this slot of the bar in the hand, or lets it go. An empty slot empties the hand. */
  const use = (index: number) => { if (!engaged) actions.hold(hand === index || !bar[index] ? null : index); };
  const fed = useRef(false);
  const closePanel = () => {
    if (fed.current) sceneRef.current?.thankPlayer();
    fed.current = false;
    sorting.clear();
    setPanel(null);
  };
  const openPanel = (name: 'bag' | 'menu' | 'level') => {
    if (engaged) return;
    sceneRef.current?.reelIn();
    playSound('open');
    setPanel(name);
  };
  const openBag = () => openPanel('bag');
  /** Esc closes what is open, and opens the menu if nothing is. */
  const escape = () => {
    if (talk) endTalk();
    else if (panel) closePanel();
    else if (chatting) setChatting(false);
    else if (neighbour) setPerson(null);
    else openPanel('menu');
  };
  const openLand = () => {
    const { gift, label } = getLand(landTier);
    playSound('catch');
    actions.openLand();
    closePanel();
    setMessage({ text: `${label} kebuka! Kamu dapat ${gift.count} ${labelOf(gift.id)}.${landTier === 1 ? ' Cangkul sama penyiramnya ada di gudang di atas kebun.' : ''}`, picture: gift.id });
  };
  const upgradeHouse = () => {
    playSound('catch');
    actions.upgradeHouse();
    closePanel();
    setMessage({ text: `Rumah kamu naik ke level ${STONE_HOUSE.level}! Masuk aja, sekarang ada 2 kotak penyimpanan.` });
  };
  const removal = action?.kind === 'farm' && fishing.stage === 'ready' ? action.removal : null;
  /** Takes a plant away. The axe has to hit a tree several times. Else the first press asks, and the second pulls the plant out. */
  const remove = () => {
    if (action?.kind !== 'farm' || !removal) return;
    const { cell } = action;
    if (removal === 'chop') return chop(cell);
    if (pulling !== cell) return setPulling(cell);
    sceneRef.current?.work('pull', cell, null, () => {
      playSound('dig');
      actions.pull(cell);
    });
    setPulling(null);
  };
  const endCatch = (caught: boolean) => {
    const { fish } = fishing;
    if (!fish) return;
    sceneRef.current?.landFish(caught);
    playSound(caught ? 'catch' : 'lost');
    if (!caught) {
      setMessage({ text: 'Yah, ikannya lepas. Coba lagi!' });
      return;
    }
    const first = progress.coins === 0 && FISH.every(({ id }) => countItem(progress, id, ALL_PLACES) === 0);
    actions.catchFish(fish);
    setMessage({ text: `Dapat ${getFish(fish).label}!${first ? ' Kasih ke serigala di pasar kampung, nanti dapat koin.' : ''}`, picture: fish });
  };
  /** Whether the keys belong to something in front of the world. */
  const covered = panel !== null || talk !== null || (fishing.stage === 'bite' && fishing.fish !== null);
  /** The number keys: with something chosen in an open bag, they say to which slot of the bar it goes. */
  const pressNumber = (index: number) => {
    if (!covered) use(index);
    else if (sortingOpen && sorting.chosen) sorting.press({ place: 'bar', index });
  };
  const canZoomOut = zoom > 0 && ZOOMS[zoom] > leastZoom;
  /** Makes the world larger with 1, and smaller with -1. */
  const zoomBy = (steps: 1 | -1) => {
    if (steps < 0) {
      if (canZoomOut) setZoom(zoom - 1);
      return;
    }
    const larger = ZOOMS.findIndex((one, index) => index > zoom && one > leastZoom);
    if (larger > 0) setZoom(larger);
  };
  const turnWheel = ({ deltaY, deltaMode, ctrlKey, timeStamp }: WheelEvent) => {
    // With Ctrl the browser enlarges the page.
    if (ctrlKey || covered) return;
    const { turned, at } = wheel.current;
    const sum = (timeStamp - at > WHEEL_PAUSE || turned * deltaY < 0 ? 0 : turned) + deltaY * (deltaMode === 0 ? window.devicePixelRatio : NOTCH / 3);
    wheel.current = { turned: Math.abs(sum) < NOTCH ? sum : 0, at: timeStamp };
    if (Math.abs(sum) >= NOTCH) zoomBy(sum < 0 ? 1 : -1);
  };
  const canChat = life.connection !== 'off' && !covered;
  const isChatting = chatting && canChat;
  const openChat = () => {
    if (!canChat) return;
    window.dispatchEvent(new Event('world-covered'));
    setPerson(null);
    setChatting(true);
  };
  // Whatever covers the world, and the way home, end the talk.
  useEffect(() => { if (!canChat) setChatting(false); }, [canChat]);
  const keys = useRef({ act, remove, pressNumber, openBag, closePanel, escape, zoomBy, openChat, covered, panel });
  keys.current = { act, remove, pressNumber, openBag, closePanel, escape, zoomBy, openChat, covered, panel };
  const heads = [...life.bubbles.map(({ id }) => id), ...(neighbour ? [neighbour.id] : [])].join();
  useEffect(() => sceneRef.current?.watchHeads(heads ? heads.split(',') : []), [heads]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new WorldScene({
      appearance: entry.current.appearance,
      spot: entry.current.spot,
      plotLevel: entry.current.plotLevel,
      houseLevel: entry.current.houseLevel,
      lesson: entry.current.lesson,
      meetsBlue: entry.current.meetsBlue,
      onNotice: setNotice,
      onAction: setAction,
      onField: (cell) => workRef.current(cell),
      onSwing: () => playSound('swing'),
      onChop: () => playSound('chop'),
      onFelled: (cell, axe) => felled.current(cell, axe),
      onFishing: (stage, fish) => {
        host.dataset.fishing = stage;
        if (stage === 'casting') playSound('cast');
        else if (stage === 'waiting') playSound('splash');
        else if (stage === 'bite' && !fish) playSound('bite');
        setFishing({ stage, fish });
      },
      onNoCast: (reason) => noCast.current(reason),
      onFill: () => fillRef.current(),
      onBlue: () => tell.current(),
      onSpeaker: (who, leads) => {
        if (!who) return setSpeaker(null);
        const visit = visits.current[who] ?? 0;
        if (!leads) visits.current[who] = visit + 1;
        setSpeaker({ who, visit, leads });
      },
      onHead: (...head) => {
        headRef.current = head;
        moveBubble(bubbleRef.current, ...head);
      },
      onStep: (step) => village.current?.step(step),
      onPerson: setPerson,
      onHeadOf: (id, x, y) => {
        for (const element of host.parentElement?.querySelectorAll<HTMLElement>(`[data-head="${id}"]`) ?? []) {
          element.classList.toggle('away', x < 0 || x > 1 || y < 0 || y > 1.1);
          moveBubble(element, x, y, false);
        }
      },
      onPlaces: (places) => {
        if (!places.length) return;
        placePeople(miniMapRef.current, places);
        moveMiniMap(miniMapRef.current, placeRef.current);
      },
      onReady: () => setReady(true),
      onFit: setLeastZoom,
      onMap: (name, map, picture) => setMiniature({ name, map, picture }),
      onMove: (place, walking) => {
        Object.assign(host.dataset, { map: place.map, x: String(Math.round(place.x)), y: String(Math.round(place.y)), facing: place.facing, walking: String(walking) });
        placeRef.current = place;
        moveMiniMap(miniMapRef.current, place);
        entry.current.onSpotChange({ ...place });
        if (walking) setWalked(true);
      },
    });
    sceneRef.current = scene;
    // In the pixels of the screen, also where the browser enlarges pages.
    const fit = () => scene.setView(Math.max(1, Math.round(host.clientWidth * window.devicePixelRatio)), Math.max(1, Math.round(host.clientHeight * window.devicePixelRatio)), ZOOMS[zoomRef.current]);
    fitRef.current = fit;
    fit();
    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: host,
      backgroundColor: '#1c2a22',
      pixelArt: true,
      antialias: false,
      banner: false,
      audio: { noAudio: true },
      // The keys are handled below: Phaser's listeners would keep a closed world in memory.
      input: { mouse: false, touch: false, keyboard: false, gamepad: false },
      scene: [scene, new CharacterPreviewScene()],
    });
    const observer = new ResizeObserver(fit);
    observer.observe(host);
    return () => {
      sceneRef.current = null;
      observer.disconnect();
      game.destroy(true);
    };
  }, []);

  useEffect(() => {
    zoomRef.current = zoom;
    fitRef.current();
    saveZoom(zoom);
  }, [zoom]);

  const full = !canCarryAnyFish(progress);
  useEffect(() => sceneRef.current?.setGear({ holding, onRack: rack.map((stack) => (stack && isRod(stack.id) ? stack.id : null)), axeAtHome, inShed: FARM_TOOLS.map(({ id }) => id).filter((id) => countItem(progress, id, ['shed']) > 0), water, full, farm, hasRoom: canHarvest(progress) }), [holding, rack, axeAtHome, water, full, farm, progress]);
  useEffect(() => sceneRef.current?.setLevel(level), [level]);
  useEffect(() => sceneRef.current?.setHouse(house), [house]);
  useEffect(() => sceneRef.current?.setLesson(lesson), [lesson]);
  useEffect(() => sceneRef.current?.setChest(panel === 'chest' ? CHESTS.indexOf(chest) : null), [panel, chest]);

  useEffect(() => {
    const held = new Set<string>();
    const steer = () => {
      const ways = [...held].map((key) => KEYS[key]);
      sceneRef.current?.walk(Math.sign(ways.reduce((sum, [x]) => sum + x, 0)), Math.sign(ways.reduce((sum, [, y]) => sum + y, 0)));
    };
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const { act, remove, pressNumber, openBag, closePanel, escape, zoomBy, openChat, covered, panel } = keys.current;
      if (event.code === 'Escape' && !event.repeat) escape();
      else if (event.code === 'KeyI' && panel && !event.repeat) closePanel();
      else if (event.code === 'KeyI' && !covered && !event.repeat) openBag();
      const number = /^(?:Digit|Numpad)([1-5])$/.exec(event.code);
      if (number && !event.repeat) pressNumber(Number(number[1]) - 1);
      if (covered) return;
      // A button that was reached with the keyboard keeps its Enter.
      if (event.key === 'Enter' && !event.repeat && !(event.target as Element).matches('button:focus-visible')) {
        event.preventDefault();
        openChat();
      }
      if (event.code === 'KeyE' && !event.repeat) act();
      if (event.code === 'KeyQ' && !event.repeat) remove();
      if (event.key === '+' || event.key === '=') zoomBy(1);
      if (event.key === '-' || event.key === '_') zoomBy(-1);
      if (!KEYS[event.code]) return;
      event.preventDefault();
      held.add(event.code);
      steer();
    };
    const release = (event: KeyboardEvent) => {
      if (held.delete(event.code)) steer();
    };
    // Keys that are let go while another window is in front are never reported.
    const letGo = () => {
      held.clear();
      steer();
    };
    window.addEventListener('keydown', press);
    window.addEventListener('keyup', release);
    window.addEventListener('blur', letGo);
    window.addEventListener('world-covered', letGo);
    return () => {
      window.removeEventListener('keydown', press);
      window.removeEventListener('keyup', release);
      window.removeEventListener('blur', letGo);
      window.removeEventListener('world-covered', letGo);
    };
  }, []);

  const earned = useRef(progress.coins);
  useEffect(() => {
    if (progress.coins !== earned.current) playSound('coin');
    earned.current = progress.coins;
  }, [progress.coins]);

  // Whoever opens the bag while walking stops.
  useEffect(() => {
    if (covered) window.dispatchEvent(new Event('world-covered'));
  }, [covered]);

  const tapWorld = (event: PointerEvent<HTMLDivElement>) => {
    const canvas = event.currentTarget.querySelector('canvas');
    if (!canvas || event.button !== 0) return;
    setChatting(false);
    const box = canvas.getBoundingClientRect();
    sceneRef.current?.tap(((event.clientX - box.left) / box.width) * canvas.width, ((event.clientY - box.top) / box.height) * canvas.height);
  };
  const offer = fishing.stage === 'waiting' ? 'Tarik kail' : fishing.stage !== 'ready' ? null : action?.kind !== 'axe' ? action?.label : axeCarried ? 'Taruh kapak' : axeAtHome ? action.label : null;

  const speech = speaker && ready && !covered && fishing.stage === 'ready' ? { who: speaker.who, name: GREETINGS[speaker.who].name, text: speaker.leads ? FOLLOW : speaker.who === 'blue' && learning ? LESSONS[lesson].calls : GREETINGS[speaker.who].lines[speaker.visit % GREETINGS[speaker.who].lines.length] } : null;
  useLayoutEffect(() => moveBubble(bubbleRef.current, ...headRef.current), [speech?.who]);
  /** The first thing that Blue asks for is only known after he said hello. */
  const goal = learning && told.current >= 0 ? miniature && goalOn(miniature.map, lesson) : null;
  const hint = learning && LESSONS[lesson].place === null ? bar.findIndex((stack) => stack !== null && isRod(stack.id)) : null;

  return (
    <CanWater value={water}>
      {/* A button that was pressed with the mouse must not hear the next Enter, which belongs to the chat. */}
      <section className="world" aria-label="Dunia" onMouseDown={(event) => { if ((event.target as Element).closest('button')) event.preventDefault(); }}>
        <div className="world-host" ref={hostRef} data-ready={ready} data-zoom={ZOOMS[zoom]} onPointerDown={tapWorld} onWheel={turnWheel} />
        {/* Below everything else: what they cover is in the list of the chat, too. */}
        {!covered && life.bubbles.map((bubble) => bubble.id !== neighbour?.id && <ChatBubble {...bubble} key={bubble.key} />)}
        <button type="button" className="menu-button" aria-label="Menu" title="Menu (Esc)" aria-expanded={panel === 'menu'} aria-controls="world-menu" onClick={() => openPanel('menu')}><PixelIcon name="menu" /></button>
        {ready && <LevelPlate xp={xp} onOpen={() => openPanel('level')} />}
        {ready && (
          <div className="world-corner">
            <div className="world-map">
              {miniature && <MiniMap {...miniature} goal={goal && goal.at} people={life.people.map(({ id }) => id)} ref={miniMapRef} />}
              <button type="button" className="zoom-button out" aria-label="Zoom out" title="Zoom out (-)" disabled={!canZoomOut} onClick={() => zoomBy(-1)}><PixelIcon name="minus" /></button>
              <button type="button" className="zoom-button in" aria-label="Zoom in" title="Zoom in (+)" disabled={zoom === ZOOMS.length - 1} onClick={() => zoomBy(1)}><PixelIcon name="plus" /></button>
            </div>
            <div className="world-status">
              <span className="world-coins" aria-label={`Koin: ${progress.coins}`}><img src={coinUrl} alt="" />{coinText(progress.coins)}</span>
              <button type="button" className="bag-button" aria-label="Tas" title="Tas (I)" onClick={openBag}><img src={bagUrl} alt="" /><kbd>I</kbd></button>
            </div>
          </div>
        )}
        {ready && <HotBar slots={bar} hand={hand} sorting={sortingOpen ? sorting : null} hint={hint} onUse={use} />}
        {speech && <SpeechBubble key={speech.who} {...speech} ref={bubbleRef} />}
        {neighbour && !covered && <PersonCard {...neighbour} key={neighbour.id} isMuted={life.muted.includes(neighbour.who)} onMute={life.mute} />}
        {canChat && <Chat life={life} open={isChatting} onOpen={openChat} onClose={() => setChatting(false)} />}

        {ready && !covered && (offer || removal) && (
          <div className="world-actions">
            {removal && action?.kind === 'farm' && <button type="button" className="button wood" onClick={remove}><kbd>Q</kbd>{removal === 'chop' ? 'Tebang' : pulling === action.cell ? 'Yakin cabut?' : 'Cabut'}</button>}
            {offer && <button type="button" className="button green world-action" onClick={act}><kbd>E</kbd>{offer}</button>}
          </div>
        )}
        {rise && <LevelUp key={rise.to} {...rise} />}
        {message && (!covered || talk) && <p className="world-message" role="status">{message.picture && <img src={itemPictureUrl(message.picture)} alt="" />}{message.text}</p>}
        {(!ready || !walked || notice) && !covered && (
          <p className="world-note" role="status">
            {notice && walked ? notice : ready ? <><span className="with-keys">Jalan pakai tombol panah atau WASD.</span><span className="with-touch">Tahan tombol panah buat jalan.</span></> : 'Memuat…'}
          </p>
        )}
        {ready && learning && told.current >= 0 && <GoalNote lesson={lesson} onAsk={() => { if (isFree) chat(); }} />}
        {ready && <WalkPad onWalk={(x, y) => sceneRef.current?.walk(x, y)} />}
        {fishing.stage === 'bite' && fishing.fish && rod && <FishingGame fish={fishing.fish} rod={rod} onEnd={endCatch} />}
        {talk && <TalkBox key={talk.lines[0]} {...talk} onEnd={endTalk} onSkip={learning ? skipTutorial : undefined} />}
        {panel === 'bag' && <BagPanel progress={progress} actions={actions} sorting={sorting} onClose={closePanel} />}
        {panel === 'rack' && <RackPanel progress={progress} actions={actions} sorting={sorting} onClose={closePanel} />}
        {panel === 'chest' && <ChestPanel progress={progress} actions={actions} sorting={sorting} chest={chest} onChest={setChosenChest} onClose={closePanel} />}
        {panel === 'shed' && <ChestPanel progress={progress} actions={actions} sorting={sorting} chest="shed" onChest={setChosenChest} onClose={closePanel} />}
        {panel === 'menu' && <WorldMenu onClose={closePanel} onGuide={() => setPanel('guide')} onSettings={() => setPanel('settings')} onTest={TestPanel ? () => setPanel('test') : undefined} onTitle={onTitle} />}
        {panel === 'level' && <LevelPanel xp={xp} onClose={closePanel} />}
        {panel === 'guide' && <GuidePanel onClose={closePanel} />}
        {panel === 'settings' && <SettingsPanel onClose={closePanel} />}
        {TestPanel && panel === 'test' && <Suspense><TestPanel progress={progress} actions={actions} onClose={closePanel} /></Suspense>}
        {panel === 'wolf' && <WolfPanel progress={progress} actions={actions} onFed={() => { fed.current = true; }} onClose={closePanel} />}
        {panel === 'land' && <LandPanel land={getLand(landTier)} level={level} coins={progress.coins} xp={xp} onOpen={openLand} onClose={closePanel} />}
        {panel === 'house' && <HousePanel coins={progress.coins} xp={xp} onUpgrade={upgradeHouse} onClose={closePanel} />}
        {panel === 'shop' && <ShopPanel progress={progress} actions={actions} onClose={closePanel} />}
        {panel === 'smith' && <SmithPanel progress={progress} actions={actions} onClose={closePanel} />}
        {sorting.ghost && <img className="slot-ghost" src={itemPictureUrl(sorting.ghost.id)} alt="" style={{ left: sorting.ghost.x, top: sorting.ghost.y }} />}
      </section>
    </CanWater>
  );
}
