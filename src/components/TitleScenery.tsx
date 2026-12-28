import { useEffect, useRef } from 'react';
import frontUrl from '../../assets/ui/title/front.png';
import sceneUrl from '../../assets/ui/title/scene.png';
import { playScenery } from '../game/scenery';

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** The valley behind the start menu, with falling leaves and passing birds. */
export function TitleScenery() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let stop = () => {};
    let gone = false;
    let images: [HTMLImageElement, HTMLImageElement] | null = null;
    const play = () => {
      if (gone || !images || !canvas.current) return;
      stop();
      stop = playScenery(canvas.current, ...images, calm.matches);
      canvas.current.dataset.ready = 'true';
    };
    void Promise.all([loadImage(sceneUrl), loadImage(frontUrl)]).then((loaded) => {
      images = loaded;
      play();
    }, () => { /* Without the picture, the sky colour of the page stays. */ });
    calm.addEventListener('change', play);
    return () => {
      gone = true;
      stop();
      calm.removeEventListener('change', play);
    };
  }, []);

  return <div className="title-scenery" aria-hidden="true"><canvas ref={canvas} /></div>;
}
