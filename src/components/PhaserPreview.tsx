import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { CharacterPreviewScene, PREVIEW_HEIGHT, PREVIEW_WIDTH } from '../game/CharacterPreviewScene';
import type { CharacterAppearance } from '../types/character';

interface PhaserPreviewProps {
  appearance: CharacterAppearance;
}

export function PhaserPreview({ appearance }: PhaserPreviewProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<CharacterPreviewScene | null>(null);

  useEffect(() => {
    const parent = mountRef.current;
    if (!parent) return;

    const scene = new CharacterPreviewScene();
    sceneRef.current = scene;
    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      width: PREVIEW_WIDTH,
      height: PREVIEW_HEIGHT,
      parent,
      transparent: true,
      pixelArt: true,
      antialias: false,
      banner: false,
      // Nothing in the preview can be clicked. Phaser's listeners would keep closed previews in memory.
      input: { mouse: false, touch: false, keyboard: false, gamepad: false },
      scene,
    });

    return () => {
      sceneRef.current = null;
      game.destroy(true);
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setAppearance(appearance);
  }, [appearance]);

  return <div className="phaser-host" ref={mountRef} aria-label="Preview karakter Phaser" />;
}
