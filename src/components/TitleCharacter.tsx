import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { CharacterPreviewScene, PREVIEW_HEIGHT, PREVIEW_WIDTH } from '../game/CharacterPreviewScene';
import { drawPose, type Picture } from '../game/walkFrames';
import type { CharacterAppearance } from '../types/character';

/** The part of the preview that a character fills, with the highest hair and hat on the tallest body. */
const VIEW = { x: 68, y: 36, width: 240, height: 404 };
/** Milliseconds between two pictures. The character breathes in for two of them and out for one, like in the world. */
const BREATH = 640;

/** The character that the player made, standing on the meadow of the start menu. */
export function TitleCharacter({ appearance }: { appearance: CharacterAppearance }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let timer = 0;
    // Dresses the character off the page. Once its pictures are taken there is nothing left to do for Phaser.
    const scene = new CharacterPreviewScene(() => {
      const layers = scene.takeLayers('front');
      const [still, out] = [0, 3].map((breath) => drawPose(layers, 'front', null, scene.bodyShape, breath));
      game.destroy(true);
      const canvas = canvasRef.current;
      const context = canvas?.getContext('2d');
      if (!canvas || !context) return;
      const show = ({ data, width, height }: Picture) => context.putImageData(new ImageData(data, width, height), -VIEW.x, -VIEW.y);
      show(still);
      canvas.dataset.ready = 'true';
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      let count = 0;
      timer = window.setInterval(() => {
        count = (count + 1) % 3;
        show(count === 2 ? out : still);
      }, BREATH);
    });
    scene.setAppearance(appearance);
    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      width: PREVIEW_WIDTH,
      height: PREVIEW_HEIGHT,
      parent: null,
      transparent: true,
      pixelArt: true,
      antialias: false,
      banner: false,
      audio: { noAudio: true },
      input: { mouse: false, touch: false, keyboard: false, gamepad: false },
      scene,
    });
    return () => {
      window.clearInterval(timer);
      game.destroy(true);
    };
  }, [appearance]);

  return <canvas className="title-character" ref={canvasRef} width={VIEW.width} height={VIEW.height} role="img" aria-label="Karakter kamu" />;
}
