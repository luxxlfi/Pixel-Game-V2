import { playEffect, type EffectName } from './effects';
import { playMusic } from './music';

export const SOUND_KEY = 'pixel-world:sound';

/** Volumes go from 0 to 1. They stay as they are while the sound is off. */
export interface SoundSettings {
  musicOn: boolean;
  music: number;
  effectsOn: boolean;
  effects: number;
}

const START: SoundSettings = { musicOn: true, music: 0.5, effectsOn: true, effects: 0.7 };
/** How loud the loudest setting is. */
const LOUDEST = { music: 1.6, effects: 1.8 };

function readSettings(): SoundSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(SOUND_KEY) ?? '{}') as Partial<Record<keyof SoundSettings, unknown>>;
    const volume = (value: unknown, usual: number) => (typeof value === 'number' && value >= 0 && value <= 1 ? value : usual);
    return { musicOn: saved.musicOn !== false, music: volume(saved.music, START.music), effectsOn: saved.effectsOn !== false, effects: volume(saved.effects, START.effects) };
  } catch {
    return START;
  }
}

let settings = readSettings();
const listeners = new Set<() => void>();
/** Exists from the first press on, because browsers keep a page silent until then. */
let player: { context: AudioContext; music: GainNode; effects: GainNode; stopMusic: (() => void) | null } | null = null;

function apply(): void {
  if (!player) return;
  const { context, music, effects } = player;
  const playing = settings.musicOn && settings.music > 0;
  // What the ear takes for half as loud is much less than half.
  music.gain.setTargetAtTime(playing ? settings.music ** 1.6 * LOUDEST.music : 0, context.currentTime, 0.05);
  effects.gain.setTargetAtTime(settings.effectsOn ? settings.effects ** 1.6 * LOUDEST.effects : 0, context.currentTime, 0.02);
  if (playing) player.stopMusic ??= playMusic(context, music);
  else {
    player.stopMusic?.();
    player.stopMusic = null;
  }
}

function wake(): void {
  if (document.hidden) return;
  if (!player) {
    if (typeof AudioContext === 'undefined') return;
    const context = new AudioContext();
    const [music, effects, limit] = [context.createGain(), context.createGain(), context.createDynamicsCompressor()];
    for (const part of [music, effects]) {
      part.gain.value = 0;
      part.connect(limit);
    }
    limit.connect(context.destination);
    player = { context, music, effects, stopMusic: null };
    apply();
  }
  if (player.context.state !== 'running') void player.context.resume().catch(() => {});
}

/** Call once. The sound starts with the first press and pauses while the page is not in front. */
export function startSound(): void {
  for (const press of ['pointerup', 'keydown'] as const) window.addEventListener(press, wake, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void player?.context.suspend().catch(() => {});
    else if (player) wake();
  });
}

export function playSound(name: EffectName): void {
  if (!player || player.context.state !== 'running' || !settings.effectsOn || settings.effects === 0) return;
  playEffect(player.context, player.effects, name);
}

export const readSound = () => settings;

export function changeSound(change: Partial<SoundSettings>): void {
  settings = { ...settings, ...change };
  // Turned on again, it can be heard.
  if (change.musicOn && settings.music === 0) settings.music = START.music;
  if (change.effectsOn && settings.effects === 0) settings.effects = START.effects;
  try {
    localStorage.setItem(SOUND_KEY, JSON.stringify(settings));
  } catch { /* It still counts until the page is closed. */ }
  apply();
  listeners.forEach((listener) => listener());
}

export function watchSound(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
