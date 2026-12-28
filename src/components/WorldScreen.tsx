import { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { CharacterPreviewScene } from '../game/CharacterPreviewScene';
import { WorldScene, type WorldSpot } from '../game/WorldScene';
import type { CharacterAppearance } from '../types/character';
import { PixelIcon } from './PixelIcon';
import { WalkPad } from './WalkPad';

/** Keys by their place on the keyboard, with the way they lead: right and down are 1. */
const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};

interface WorldScreenProps {
  appearance: CharacterAppearance;
  /** Where the player was when it left the world, or null for the first visit. */
  spot: WorldSpot | null;
  onSpotChange: (spot: WorldSpot) => void;
  plotLevel: number;
  onBack: () => void;
}

export default function WorldScreen({ appearance, spot, plotLevel, onSpotChange, onBack }: WorldScreenProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<WorldScene | null>(null);
  // The world is built once, with what it is given at that moment.
  const entry = useRef({ appearance, spot, plotLevel, onSpotChange });
  const [ready, setReady] = useState(false);
  const [walked, setWalked] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new WorldScene({
      appearance: entry.current.appearance,
      spot: entry.current.spot,
      plotLevel: entry.current.plotLevel,
      onNotice: setNotice,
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

  useEffect(() => {
    const held = new Set<string>();
    const steer = () => {
      const ways = [...held].map((key) => KEYS[key]);
      sceneRef.current?.walk(Math.sign(ways.reduce((sum, [x]) => sum + x, 0)), Math.sign(ways.reduce((sum, [, y]) => sum + y, 0)));
    };
    const press = (event: KeyboardEvent) => {
      if (!KEYS[event.code] || event.ctrlKey || event.metaKey || event.altKey) return;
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
    return () => {
      window.removeEventListener('keydown', press);
      window.removeEventListener('keyup', release);
      window.removeEventListener('blur', letGo);
    };
  }, []);

  return (
    <section className="world" aria-label="Dunia">
      <div className="world-host" ref={hostRef} data-ready={ready} />
      <button type="button" className="button wood world-back" onClick={onBack}><PixelIcon name="back" />Kembali</button>
      {(!ready || !walked || notice) && (
        <p className="world-note" role="status">
          {notice && walked ? notice : ready ? <><span className="with-keys">Jalan pakai tombol panah atau WASD.</span><span className="with-touch">Tahan tombol panah buat jalan.</span></> : 'Memuat…'}
        </p>
      )}
      {ready && <WalkPad onWalk={(x, y) => sceneRef.current?.walk(x, y)} />}
    </section>
  );
}
