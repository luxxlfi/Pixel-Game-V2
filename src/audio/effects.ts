/** Short sounds, made on the spot. */

export type EffectName = 'click' | 'open' | 'swing' | 'cast' | 'splash' | 'bite' | 'hit' | 'miss' | 'catch' | 'lost' | 'coin' | 'door' | 'eat' | 'dig' | 'plant' | 'water' | 'chop' | 'fall' | 'level' | 'poof' | 'talk';

interface Tone {
  /** Seconds after the start. */
  at?: number;
  /** Hertz at the start and at the end. */
  from: number;
  to?: number;
  length: number;
  volume: number;
  type?: OscillatorType;
}

/** Water and air: noise through a filter that wanders from one pitch to another. */
interface Noise {
  at?: number;
  from: number;
  to: number;
  length: number;
  volume: number;
  filter: BiquadFilterType;
}

const EFFECTS: Record<EffectName, { tones?: Tone[]; noise?: Noise[] }> = {
  click: { tones: [{ from: 620, to: 880, length: 0.06, volume: 0.16, type: 'triangle' }] },
  open: { tones: [{ from: 523, length: 0.1, volume: 0.14, type: 'triangle' }, { at: 0.06, from: 784, length: 0.14, volume: 0.14, type: 'triangle' }] },
  swing: { noise: [{ from: 500, to: 1900, length: 0.13, volume: 0.17, filter: 'bandpass' }] },
  // The rod first goes back.
  cast: { noise: [{ at: 0.24, from: 700, to: 2600, length: 0.26, volume: 0.22, filter: 'bandpass' }] },
  splash: { noise: [{ from: 2400, to: 420, length: 0.4, volume: 0.3, filter: 'lowpass' }], tones: [{ from: 420, to: 170, length: 0.16, volume: 0.16 }] },
  bite: { tones: [0, 0.11, 0.22].map((at) => ({ at, from: 988, to: 1175, length: 0.09, volume: 0.1, type: 'square' as const })) },
  hit: { tones: [{ from: 784, to: 1047, length: 0.13, volume: 0.22 }] },
  miss: { tones: [{ from: 233, to: 147, length: 0.2, volume: 0.24, type: 'triangle' }] },
  catch: { tones: [659, 784, 988, 1319].map((from, index) => ({ at: index * 0.09, from, length: index === 3 ? 0.42 : 0.16, volume: 0.18, type: 'triangle' as const })) },
  lost: { tones: [392, 330, 262].map((from, index) => ({ at: index * 0.13, from, length: 0.24, volume: 0.17, type: 'triangle' as const })) },
  coin: { tones: [{ from: 988, length: 0.08, volume: 0.09, type: 'square' }, { at: 0.07, from: 1319, length: 0.3, volume: 0.09, type: 'square' }] },
  door: { noise: [{ from: 500, to: 160, length: 0.16, volume: 0.35, filter: 'lowpass' }], tones: [{ from: 150, to: 92, length: 0.2, volume: 0.26, type: 'triangle' }] },
  dig: { noise: [{ from: 900, to: 240, length: 0.16, volume: 0.42, filter: 'lowpass' }], tones: [{ from: 140, to: 70, length: 0.12, volume: 0.28, type: 'triangle' }] },
  chop: { noise: [{ from: 2200, to: 500, length: 0.07, volume: 0.36, filter: 'bandpass' }], tones: [{ from: 260, to: 120, length: 0.1, volume: 0.34, type: 'triangle' }] },
  fall: { noise: [{ from: 700, to: 120, length: 0.34, volume: 0.42, filter: 'lowpass' }], tones: [{ from: 96, to: 48, length: 0.3, volume: 0.36, type: 'triangle' }] },
  plant: { noise: [0, 0.07].map((at) => ({ at, from: 700, to: 380, length: 0.07, volume: 0.2, filter: 'lowpass' as const })), tones: [{ from: 392, to: 523, length: 0.12, volume: 0.13, type: 'triangle' }] },
  water: { noise: [0.05, 0.16, 0.27].map((at) => ({ at, from: 3200, to: 1500, length: 0.17, volume: 0.13, filter: 'bandpass' as const })) },
  level: { tones: [523, 659, 784, 1047, 784, 1047, 1319].map((from, index) => ({ at: [0, 0.1, 0.2, 0.3, 0.46, 0.56, 0.66][index], from, length: index === 6 ? 0.8 : 0.2, volume: 0.18, type: 'triangle' as const })) },
  poof: { noise: [{ from: 420, to: 1700, length: 0.22, volume: 0.2, filter: 'bandpass' }], tones: [{ from: 330, to: 880, length: 0.16, volume: 0.13, type: 'triangle' }] },
  // One of the many in a sentence, so it is short and quiet.
  talk: { tones: [{ from: 370, to: 440, length: 0.045, volume: 0.07, type: 'triangle' }] },
  eat: { noise: [0.3, 0.46, 0.62].map((at) => ({ at, from: 1500, to: 520, length: 0.08, volume: 0.3, filter: 'bandpass' as const })) },
};

let hiss: AudioBuffer | null = null;

function noiseFor(context: BaseAudioContext): AudioBuffer {
  if (hiss?.sampleRate === context.sampleRate) return hiss;
  hiss = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
  return hiss;
}

function fade(context: BaseAudioContext, output: AudioNode, volume: number, at: number, length: number): GainNode {
  const level = context.createGain();
  level.gain.setValueAtTime(0, at);
  level.gain.linearRampToValueAtTime(volume, at + 0.006);
  level.gain.exponentialRampToValueAtTime(0.0004, at + length);
  level.connect(output);
  return level;
}

export function playEffect(context: BaseAudioContext, output: AudioNode, name: EffectName, start = context.currentTime): void {
  const { tones = [], noise = [] } = EFFECTS[name];
  for (const { at = 0, from, to = from, length, volume, type = 'sine' } of tones) {
    const voice = context.createOscillator();
    voice.type = type;
    voice.frequency.setValueAtTime(from, start + at);
    voice.frequency.exponentialRampToValueAtTime(to, start + at + length);
    voice.connect(fade(context, output, volume, start + at, length));
    voice.start(start + at);
    voice.stop(start + at + length + 0.02);
  }
  for (const { at = 0, from, to, length, volume, filter } of noise) {
    const [source, sieve] = [context.createBufferSource(), context.createBiquadFilter()];
    source.buffer = noiseFor(context);
    sieve.type = filter;
    sieve.frequency.setValueAtTime(from, start + at);
    sieve.frequency.exponentialRampToValueAtTime(to, start + at + length);
    source.connect(sieve).connect(fade(context, output, volume, start + at, length));
    source.start(start + at, Math.random() * 0.4, length + 0.02);
  }
}
