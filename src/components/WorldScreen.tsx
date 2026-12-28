import { useEffect, useRef, useState, type PointerEvent } from 'react';
import Phaser from 'phaser';
import bagUrl from '../../assets/ui/panels/bag.png';
import coinUrl from '../../assets/ui/panels/coin.png';
import { CharacterPreviewScene } from '../game/CharacterPreviewScene';
import { WorldScene, type WorldSpot } from '../game/WorldScene';
import type { FishingStage } from '../game/Fishing';
import { FISH, getFish, getRod, isRod, itemPictureUrl, type FishId, type ItemId } from '../data/items';
import { countItem, hasRoom, RODS_FIRST, rodsIn } from '../data/inventory';
import type { WorldAction } from '../data/world';
import { canCarryAnyFish, heldItem, heldRod, ownedRods, type ProgressActions } from '../hooks/useProgress';
import { useSorting } from '../hooks/useSorting';
import type { Progress } from '../storage/progressStorage';
import type { CharacterAppearance } from '../types/character';
import { BagPanel } from './BagPanel';
import { ChestPanel } from './ChestPanel';
import { FishingGame } from './FishingGame';
import { HotBar } from './HotBar';
import { PixelIcon } from './PixelIcon';
import { RackPanel } from './RackPanel';
import { ShopPanel } from './ShopPanel';
import { WalkPad } from './WalkPad';

/** Keys by their place on the keyboard, with the way they lead: right and down are 1. */
const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};

/** Milliseconds that a message stays. */
const MESSAGE = 3600;

interface Message {
  text: string;
  picture?: ItemId;
}

interface WorldScreenProps {
  appearance: CharacterAppearance;
  /** Where the player was when it left the world, or null for the first visit. */
  spot: WorldSpot | null;
  onSpotChange: (spot: WorldSpot) => void;
  plotLevel: number;
  progress: Progress;
  actions: ProgressActions;
  onBack: () => void;
  /** Called when the player opens the wardrobe to change clothes. */
  onWardrobe: () => void;
}

export default function WorldScreen({ appearance, spot, plotLevel, progress, actions, onSpotChange, onBack, onWardrobe }: WorldScreenProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<WorldScene | null>(null);
  // The world is built once, with what it is given at that moment.
  const entry = useRef({ appearance, spot, plotLevel, onSpotChange });
  const [ready, setReady] = useState(false);
  // Whoever comes back knows how to walk.
  const [walked, setWalked] = useState(spot !== null);
  const [notice, setNotice] = useState<string | null>(null);
  const [action, setAction] = useState<WorldAction | null>(null);
  const [panel, setPanel] = useState<'bag' | 'shop' | 'rack' | 'chest' | null>(null);
  const [fishing, setFishing] = useState<{ stage: FishingStage; fish: FishId | null }>({ stage: 'ready', fish: null });
  const [message, setMessage] = useState<Message | null>(null);
  const { bar, hand, rack } = progress;
  const [rods, holding, rod] = [rodsIn(progress), heldItem(progress), heldRod(progress)];
  /** The bag or the chest is open, and things can be moved, also in the bar. */
  const sortingOpen = panel === 'bag' || panel === 'chest';
  const sorting = useSorting(progress, actions, panel === 'chest');

  const noCast = useRef((_reason: 'no-rod' | 'far' | 'full') => {});
  noCast.current = (reason) => {
    const inBar = bar.findIndex((stack) => stack !== null && isRod(stack.id));
    const noRod = inBar >= 0 ? `Pegang pancingnya dulu: tekan kotak ${inBar + 1} di bawah.` : rods.length ? 'Pancingnya masih di tas. Pindahin dulu ke bar bawah.' : 'Kamu nggak bawa pancing. Ambil dulu di rak dalam rumah.';
    setMessage({ text: { far: 'Kejauhan. Dekati airnya dulu.', full: 'Tas sama bar kamu penuh. Jual ikannya, atau simpan di kotak dalam rumah.', 'no-rod': noRod }[reason] });
  };

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), MESSAGE);
    return () => clearTimeout(timer);
  }, [message]);

  /** The only rod of the player goes to the rack and back without asking which one. */
  const onlyRod = ownedRods(progress).length === 1 ? (rack[0] ?? rods[0] ?? null) : null;
  const act = () => {
    if (fishing.stage === 'waiting') sceneRef.current?.reelIn();
    else if (action?.kind === 'door') sceneRef.current?.openDoor();
    else if (action?.kind === 'wardrobe') onWardrobe();
    else if (action?.kind === 'rack' && onlyRod) {
      const { label } = getRod(onlyRod);
      if (rack.length && !hasRoom(progress, onlyRod, RODS_FIRST)) {
        setMessage({ text: 'Tas sama bar kamu penuh. Kosongin satu kotak dulu.' });
      } else if (rack.length) {
        const slot = bar.indexOf(null);
        actions.takeRod(onlyRod);
        setMessage({ text: slot < 0 ? `${label} masuk ke tas.` : `${label} ada di bar bawah. Tekan kotak ${slot + 1} buat megang.`, picture: onlyRod });
      } else {
        actions.putRod(onlyRod);
        setMessage({ text: `${label} ditaruh lagi di rak.`, picture: onlyRod });
      }
    } else if (action?.kind === 'rack' || action?.kind === 'chest' || action?.kind === 'shop') setPanel(action.kind);
  };
  /** The line is out and something happens on it: the rod stays in the hand and the bag stays closed. */
  const engaged = fishing.stage === 'casting' || fishing.stage === 'bite';
  /** Takes what lies in this slot of the bar in the hand, or lets it go. An empty slot empties the hand. */
  const use = (index: number) => { if (!engaged) actions.hold(hand === index || !bar[index] ? null : index); };
  const closePanel = () => {
    sorting.clear();
    setPanel(null);
  };
  const openBag = () => {
    if (engaged) return;
    sceneRef.current?.reelIn();
    setPanel('bag');
  };
  const endCatch = (caught: boolean) => {
    const { fish } = fishing;
    if (!fish) return;
    sceneRef.current?.landFish(caught);
    if (!caught) {
      setMessage({ text: 'Yah, ikannya lepas. Coba lagi!' });
      return;
    }
    const first = progress.coins === 0 && FISH.every(({ id }) => countItem(progress, id, ['bag', 'bar', 'chest']) === 0);
    actions.catchFish(fish);
    setMessage({ text: `Dapat ${getFish(fish).label}!${first ? ' Jual ke Pak Jala di pasar kampung.' : ''}`, picture: fish });
  };
  /** Whether the keys belong to something in front of the world. */
  const covered = panel !== null || (fishing.stage === 'bite' && fishing.fish !== null);
  /** The number keys: with something chosen in an open bag, they say to which slot of the bar it goes. */
  const pressNumber = (index: number) => {
    if (!covered) use(index);
    else if (sortingOpen && sorting.chosen) sorting.press({ place: 'bar', index });
  };
  const keys = useRef({ act, pressNumber, openBag, closePanel, covered, panel });
  keys.current = { act, pressNumber, openBag, closePanel, covered, panel };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new WorldScene({
      appearance: entry.current.appearance,
      spot: entry.current.spot,
      plotLevel: entry.current.plotLevel,
      onNotice: setNotice,
      onAction: setAction,
      onFishing: (stage, fish) => {
        host.dataset.fishing = stage;
        setFishing({ stage, fish });
      },
      onNoCast: (reason) => noCast.current(reason),
      onReady: () => setReady(true),
      onMove: (place, walking) => {
        Object.assign(host.dataset, { map: place.map, x: String(Math.round(place.x)), y: String(Math.round(place.y)), facing: place.facing, walking: String(walking) });
        entry.current.onSpotChange({ ...place });
        if (walking) setWalked(true);
      },
    });
    sceneRef.current = scene;
    // The canvas has as many pixels as the screen, also where the browser enlarges pages.
    const size = () => ({ width: Math.max(1, Math.round(host.clientWidth * window.devicePixelRatio)), height: Math.max(1, Math.round(host.clientHeight * window.devicePixelRatio)) });
    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      ...size(),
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
    const observer = new ResizeObserver(() => {
      const { width, height } = size();
      if (game.isBooted && (width !== game.scale.width || height !== game.scale.height)) game.scale.resize(width, height);
    });
    observer.observe(host);
    return () => {
      sceneRef.current = null;
      observer.disconnect();
      game.destroy(true);
    };
  }, []);

  const full = !canCarryAnyFish(progress);
  useEffect(() => sceneRef.current?.setGear({ holding, onRack: rack, full }), [holding, rack, full]);
  useEffect(() => sceneRef.current?.setChest(panel === 'chest'), [panel]);

  useEffect(() => {
    const held = new Set<string>();
    const steer = () => {
      const ways = [...held].map((key) => KEYS[key]);
      sceneRef.current?.walk(Math.sign(ways.reduce((sum, [x]) => sum + x, 0)), Math.sign(ways.reduce((sum, [, y]) => sum + y, 0)));
    };
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const { act, pressNumber, openBag, closePanel, covered, panel } = keys.current;
      if (event.code === 'Escape' || (event.code === 'KeyI' && panel && !event.repeat)) closePanel();
      else if (event.code === 'KeyI' && !covered && !event.repeat) openBag();
      const number = /^(?:Digit|Numpad)([1-5])$/.exec(event.code);
      if (number && !event.repeat) pressNumber(Number(number[1]) - 1);
      if (covered) return;
      if (event.code === 'KeyE' && !event.repeat) act();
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

  // Whoever opens the bag while walking stops.
  useEffect(() => {
    if (covered) window.dispatchEvent(new Event('world-covered'));
  }, [covered]);

  const tapWorld = (event: PointerEvent<HTMLDivElement>) => {
    const canvas = event.currentTarget.querySelector('canvas');
    if (!canvas || event.button !== 0) return;
    const box = canvas.getBoundingClientRect();
    sceneRef.current?.tap(((event.clientX - box.left) / box.width) * canvas.width, ((event.clientY - box.top) / box.height) * canvas.height);
  };
  const offer = fishing.stage === 'waiting' ? 'Tarik kail' : fishing.stage !== 'ready' ? null : action?.kind === 'rack' && onlyRod ? (rack.length ? 'Ambil pancing' : 'Taruh pancing') : action?.label;

  return (
    <section className="world" aria-label="Dunia">
      <div className="world-host" ref={hostRef} data-ready={ready} onPointerDown={tapWorld} />
      <button type="button" className="button wood world-back" onClick={onBack}><PixelIcon name="back" />Kembali</button>
      {ready && (
        <div className="world-status">
          <span className="world-coins" aria-label={`Koin: ${progress.coins}`}><img src={coinUrl} alt="" />{progress.coins}</span>
          <button type="button" className="bag-button" aria-label="Tas" title="Tas (I)" onClick={openBag}><img src={bagUrl} alt="" /><kbd>I</kbd></button>
        </div>
      )}
      {ready && <HotBar slots={bar} hand={hand} sorting={sortingOpen ? sorting : null} onUse={use} />}
      {ready && offer && !covered && <button type="button" className="button green world-action" onClick={act}><kbd>E</kbd>{offer}</button>}
      {message && !covered && <p className="world-message" role="status">{message.picture && <img src={itemPictureUrl(message.picture)} alt="" />}{message.text}</p>}
      {(!ready || !walked || notice) && !covered && (
        <p className="world-note" role="status">
          {notice && walked ? notice : ready ? <><span className="with-keys">Jalan pakai tombol panah atau WASD.</span><span className="with-touch">Tahan tombol panah buat jalan.</span></> : 'Memuat…'}
        </p>
      )}
      {ready && <WalkPad onWalk={(x, y) => sceneRef.current?.walk(x, y)} />}
      {fishing.stage === 'bite' && fishing.fish && rod && <FishingGame fish={fishing.fish} rod={rod} onEnd={endCatch} />}
      {panel === 'bag' && <BagPanel progress={progress} actions={actions} sorting={sorting} onClose={closePanel} />}
      {panel === 'rack' && <RackPanel progress={progress} actions={actions} onClose={closePanel} />}
      {panel === 'chest' && <ChestPanel progress={progress} actions={actions} sorting={sorting} onClose={closePanel} />}
      {panel === 'shop' && <ShopPanel progress={progress} actions={actions} onClose={closePanel} />}
      {sorting.ghost && <img className="slot-ghost" src={itemPictureUrl(sorting.ghost.id)} alt="" style={{ left: sorting.ghost.x, top: sorting.ghost.y }} />}
    </section>
  );
}
